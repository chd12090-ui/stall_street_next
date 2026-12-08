import {displayNickname,validNickname,nicknameHint} from '../game/nickname.mjs';
import {validFriendAvatar} from '../game/friend-avatar.mjs';
import {normalizeRoomCode,roomAlphabet,roomCodeLength} from '../game/room-code.mjs';
import {serveRoomProgress,repairLegacyRitual,progressChanged} from './room-progress.mjs';
import {serveRituals} from './rituals.mjs';
import {serveElections} from './elections.mjs';
import {readChatBody,serveFriendChat} from './friend-chat.mjs';
import {friendActivityPath,serveFriendActivity} from './friend-activity.mjs';
import {companyOwnershipPath,serveCompanyOwnership} from './company-ownership.mjs';
import {serveDeskReports} from './desk-reports.mjs';
import {serveDeskIntimidations} from './desk-intimidations.mjs';

const guestUuid=/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
const roomResponse=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}});
export const roomError=(error,status,reason)=>roomResponse(reason?{error,reason}:{error},status);

function membershipError(member){
  if(!member)return roomError('이 방에 먼저 참가해 줘.',403);
  if(!member.removed)return null;
  const response=roomError('방장이 방에서 내보냈어.',403,'room_removed');
  response.headers.set('X-Stall-Room-Status','removed');
  return response;
}

async function roomDigest(value){
  return new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
}

async function roomIdentity(request){
  const secret=request.headers.get('x-stall-guest');
  const account=request.headers.get('oai-authenticated-user-id');
  if(secret!==null&&!guestUuid.test(secret))return null;
  if(!secret&&!account)return null;
  const bytes=await roomDigest(secret?'guest/'+secret.toLowerCase():'account/'+account);
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}

async function roomContext(db,code,identity){
  const id='room/'+code+'/'+identity;
  // Rooms created before the start gate have no mode and were playable immediately.
  const member=await db.prepare(`SELECT m.nickname,m.avatar,m.chat_alerts AS chatAlerts,
    m.news_alerts AS newsAlerts,m.market_alerts AS marketAlerts,COALESCE(r.game_mode,'multiplayer') AS mode,
    r.host_id=m.member_id AS host,(r.game_mode IS NULL OR r.started_at IS NOT NULL) AS started,
    m.removed_at IS NOT NULL AS removed,
    COALESCE(r.started_at,r.created_at) AS openedAt,COALESCE(g.reset_id,'') AS progressId,
    COALESCE(g.ritual_floor,0) AS ritualFloor,g.ritual_repair_id AS ritualRepairId,COALESCE(g.intimidation_floor,0) AS intimidationFloor,
    COALESCE(g.spy_floor,0) AS spyFloor,
    (SELECT COUNT(*) FROM friend_room_members p WHERE p.room_code=m.room_code AND p.rowid<=m.rowid) AS number
    FROM friend_room_members m JOIN friend_rooms r ON r.code=m.room_code
    LEFT JOIN room_member_progress g ON g.member_id=m.member_id
    WHERE m.room_code=? AND m.member_id=?`).bind(code,id).first();
  return member?{
    ...member,id,code,nickname:displayNickname(member.nickname,member.number),
    host:Boolean(member.host),started:Boolean(member.started),
  }:null;
}

async function roomStatus(db,member){
  const denied=membershipError(member);
  if(denied)return denied;
  const {id,code,nickname,mode,host,started,progressId,avatar,chatAlerts,newsAlerts,marketAlerts}=member;
  let members;
  if(mode==='multiplayer'){
    const {results}=await db.prepare(`SELECT number,nickname,avatar,own,host FROM (
      SELECT row_number() OVER (ORDER BY p.rowid) AS number, p.nickname, p.avatar, p.removed_at,
        p.member_id=?1 AS own, p.member_id=r.host_id AS host
      FROM friend_room_members p JOIN friend_rooms r ON r.code=p.room_code WHERE p.room_code=?2
    ) WHERE removed_at IS NULL ORDER BY host DESC,number`).bind(id,code).all();
    members=results.map(person=>({number:person.number,nickname:displayNickname(person.nickname,person.number),
      avatar:validFriendAvatar(person.avatar)?person.avatar:0,own:Boolean(person.own),host:Boolean(person.host)}));
  }
  return roomResponse({code,nickname,mode,host,participants:members?.length??1,started,...(progressId?{progressId}:{}),
    ...(members?{members}:{}),...(avatar?{avatar}:{}),...(chatAlerts===0?{chatAlerts:false}:{}),
    ...(newsAlerts===0?{newsAlerts:false}:{}),...(marketAlerts===0?{marketAlerts:false}:{})});
}

async function updateFriendProfile(db,code,identity,body){
  const member=await roomContext(db,code,identity);
  const denied=membershipError(member);
  if(denied)return denied;
  let nickname=null;
  if(body.nickname!==undefined){
    nickname=typeof body.nickname==='string'?body.nickname.trim().normalize('NFC'):'';
    if(!nickname)return roomError('닉네임을 입력해 줘.',400);
    if(!validNickname(nickname))return roomError(nicknameHint,400);
  }
  const {avatar}=body,alerts=[body.chatAlerts,body.newsAlerts,body.marketAlerts];
  if(avatar!==undefined&&!validFriendAvatar(avatar)||alerts.some(value=>value!==undefined&&typeof value!=='boolean'))
    return roomError('아바타와 알림 설정을 확인해 줘.',400);
  if(nickname===null&&avatar===undefined&&alerts.every(value=>value===undefined))
    return roomError('변경할 설정을 확인해 줘.',400);
  await db.prepare(`UPDATE friend_room_members SET nickname=COALESCE(?,nickname),avatar=COALESCE(?,avatar),
    chat_alerts=COALESCE(?,chat_alerts),
    news_alerts=COALESCE(?,news_alerts),market_alerts=COALESCE(?,market_alerts)
    WHERE room_code=? AND member_id=? AND removed_at IS NULL`)
    .bind(nickname,avatar??null,...alerts.map(value=>value===undefined?null:Number(value)),code,member.id).run();
  return roomStatus(db,await roomContext(db,code,identity));
}

async function startGameRoom(db,code,identity,now){
  const member=await roomContext(db,code,identity);
  const denied=membershipError(member);
  if(denied)return denied;
  if(!member.host)return roomError('방장만 게임을 시작할 수 있어.',403,'host_only');
  if(member.started)return roomStatus(db,member);
  await db.prepare(`UPDATE friend_rooms SET started_at=?1
    WHERE code=?2 AND host_id=?3 AND started_at IS NULL AND game_mode='multiplayer'
      AND EXISTS (SELECT 1 FROM friend_room_members WHERE room_code=?2 AND member_id<>?3 AND removed_at IS NULL)`)
    .bind(now,code,member.id).run();
  const current=await roomContext(db,code,identity);
  if(!current.started)return roomError('친구가 한 명 이상 참가하면 시작할 수 있어.',409,'waiting_for_players');
  return roomStatus(db,current);
}

async function removeRoomMember(db,code,identity,number,now){
  const host=await roomContext(db,code,identity);
  const denied=membershipError(host);
  if(denied)return denied;
  if(!host.host||host.mode!=='multiplayer')return roomError('방장만 참가자를 내보낼 수 있어.',403,'host_only');
  if(!Number.isSafeInteger(number)||number<1||number===host.number)return roomError('내보낼 참가자를 확인해 줘.',400);
  // Keep the member's slot and history. Entering with the room code can reactivate it.
  await db.prepare(`UPDATE friend_room_members SET removed_at=?1
    WHERE room_code=?2 AND member_id<>?4 AND removed_at IS NULL
      AND rowid=(SELECT rowid FROM friend_room_members WHERE room_code=?2 ORDER BY rowid LIMIT 1 OFFSET ?3)
      AND EXISTS (SELECT 1 FROM friend_rooms WHERE code=?2 AND host_id=?4)`)
    .bind(now,code,number-1,host.id).run();
  return roomStatus(db,host);
}

async function enterGameRoom(request,db,identity,now){
  if(request.headers.get('sec-fetch-site')==='cross-site'||!request.headers.get('content-type')?.startsWith('application/json'))
    return roomError('게임에서 방에 들어가 줘.',403);
  const body=await readChatBody(request);
  if(body?.action==='start'||body?.action==='profile'||body?.action==='remove'){
    const code=normalizeRoomCode(request.headers.get('x-stall-room'));
    if(!code)return roomError('플레이할 방을 먼저 골라 줘.',403);
    if(body.action==='profile')return updateFriendProfile(db,code,identity,body);
    if(body.action==='remove')return removeRoomMember(db,code,identity,body.number,now);
    return startGameRoom(db,code,identity,now);
  }
  if(!body||!['create','join','guest'].includes(body.action))return roomError('방 만들기, 참가하기 또는 게스트 모드를 골라 줘.',400);
  const nickname=typeof body.nickname==='string'?body.nickname.trim().normalize('NFC'):(body.nickname??'');
  if(!validNickname(nickname))return roomError(nicknameHint,400);
  const create=body.action!=='join';
  const mode=body.action==='guest'?'guest':'multiplayer';
  let code;
  if(create){
    if(typeof body.requestId!=='string'||!guestUuid.test(body.requestId))return roomError('방 만들기를 다시 시도해 줘.',400);
    const bytes=await roomDigest(body.action+'/'+identity+'/'+body.requestId.toLowerCase());
    code=Array.from(bytes.subarray(0,roomCodeLength),byte=>roomAlphabet[byte&31]).join('');
  }else{
    code=normalizeRoomCode(body.code);
    if(!code)return roomError('영문과 숫자로 된 방 코드 8자리를 확인해 줘.',400);
  }
  const id='room/'+code+'/'+identity;
  const statements=[];
  if(create)statements.push(db.prepare(`INSERT INTO friend_rooms(code,host_id,created_at,game_mode,started_at)
    VALUES(?,?,?,?,?) ON CONFLICT(code) DO NOTHING`).bind(code,id,now,mode,mode==='guest'?now:null));
  statements.push(db.prepare(`INSERT INTO friend_room_members(room_code,member_id,joined_at,visited_at,nickname)
    SELECT code,?2,?3,?3,?4 FROM friend_rooms WHERE code=?1 AND host_id LIKE 'room/%'
      AND COALESCE(game_mode,'multiplayer')=?6 AND (?5=0 OR host_id=?2)
    ON CONFLICT(room_code,member_id) DO UPDATE SET visited_at=excluded.visited_at,removed_at=NULL,
      nickname=CASE WHEN excluded.nickname='' THEN friend_room_members.nickname ELSE excluded.nickname END`)
    .bind(code,id,now,nickname,create?1:0,mode));
  await db.batch(statements);
  const member=await roomContext(db,code,identity);
  if(create&&(!member?.host||member.mode!==mode))return roomError('방을 만들지 못했어. 다시 시도해 줘.',409,'room_code_collision');
  if(!member||member.mode!==mode)return roomError('방을 찾지 못했어. 코드를 확인해 줘.',404);
  return roomStatus(db,member);
}

export async function serveGameApi(request,db,now=Date.now()){
  const {pathname}=new URL(request.url);
  const rooms=pathname==='/api/rooms';
  const hasRoom=request.headers.has('x-stall-room');
  let member=null;
  if(rooms||hasRoom||request.headers.has('x-stall-guest')){
    if(!db)return roomError('게임 서버에 연결하지 못했어.',503);
    const identity=await roomIdentity(request);
    if(!identity)return roomError('게스트로 다시 입장해 줘.',401);
    if(rooms&&request.method==='POST')return enterGameRoom(request,db,identity,now);
    if(rooms&&request.method!=='GET')return roomError('지원하지 않는 요청이야.',405);
    const code=normalizeRoomCode(request.headers.get('x-stall-room'));
    if(!code)return roomError('플레이할 방을 먼저 골라 줘.',403);
    member=await roomContext(db,code,identity);
    const denied=membershipError(member);
    if(denied)return denied;
    if(rooms)return roomStatus(db,member);
    if(!member.started)return roomError('방장이 게임을 시작할 때까지 기다려 줘.',409,'room_not_started');
  }
  if(pathname==='/api/progress/ritual-repair')return repairLegacyRitual(request,db,now,member);
  if(pathname==='/api/progress/reset')return serveRoomProgress(request,db,now,member);
  if(member&&['/api/rituals','/api/elections','/api/desk-reports','/api/intimidations',friendActivityPath,companyOwnershipPath].includes(pathname)&&
    (request.headers.get('x-stall-progress')??'initial')!==(member.progressId||'initial'))return progressChanged(member.progressId);
  if(pathname===friendActivityPath)return serveFriendActivity(request,db,now,member);
  if(pathname===companyOwnershipPath)return serveCompanyOwnership(request,db,now,member);
  if(pathname==='/api/friends'||pathname.startsWith('/api/friends/'))
    return serveFriendChat(request,db,now,member);
  if(pathname==='/api/elections'||pathname.startsWith('/api/elections/'))
    return serveElections(request,db,now,member);
  if(pathname==='/api/intimidations')return serveDeskIntimidations(request,db,now,member);
  if(pathname==='/api/rituals')return serveRituals(request,db,now,member);
  if(pathname==='/api/desk-reports')return serveDeskReports(request,db,now,member);
  return roomError('요청을 찾지 못했어.',404);
}
