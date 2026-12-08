import {actualTimestamp,gameDayStart,gameTimestamp,realTime} from '../game/clock-calendar.mjs';
import {ownershipCode,ownershipControlPercent,ownershipWeek} from '../game/company-ownership.mjs';
import {issuedCompanyShares} from '../game/market-cap.mjs';
import {displayNickname} from '../game/nickname.mjs';
import {stocks,symbolIndex} from '../game/securities-data.mjs';
import {botCompanyShares} from '../game/spy-snapshot.mjs';
import {testFriends} from '../game/test-friends.mjs';
import {progressSql} from './room-progress.mjs';
import {readChatBody} from './friend-chat.mjs';

export const companyOwnershipPath='/api/friends/ownership';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const company=stocks[symbolIndex[ownershipCode]];
const sharesAt=day=>`(SELECT h.shares FROM friend_company_holdings h WHERE h.member_id=m.member_id AND h.day<=${day}
  ORDER BY h.day DESC LIMIT 1)`;
const endOfDay=day=>actualTimestamp(gameDayStart(day+1));

export function recordCompanyVictory(db,member,capturedAt,{sync=false}={}){
  const clock=realTime(capturedAt);
  const issued=issuedCompanyShares(company,{...clock,clockMode:'kst',phase:'open'});
  const controlShares=Math.ceil(issued*ownershipControlPercent/100);
  const bots=testFriends.map(bot=>({id:bot.room,name:bot.name,shares:botCompanyShares(bot,clock.day,clock.minute)}));
  // The snapshot, holdings, and first victory commit together when a trade syncs.
  return db.prepare(`
    WITH holdings AS (
      SELECT row_number() OVER(ORDER BY m.rowid) AS number, m.nickname AS name, ${sharesAt('?2')} AS shares
      FROM friend_room_members m WHERE m.room_code=?1 AND m.joined_at<?3
    ), people AS (
      SELECT 'member-'||number AS id, number, name, shares FROM holdings
      UNION ALL
      SELECT json_extract(value,'$.id'),NULL,json_extract(value,'$.name'),json_extract(value,'$.shares')
      FROM json_each(?4)
    ), standing AS (
      SELECT MAX(shares) AS largest, TOTAL(shares) AS held FROM people
    )
    INSERT INTO friend_company_victories(room_code,day,issued,rule,winners)
    SELECT ?1,?2,?5,CASE WHEN largest>=?6 THEN 'majority' ELSE 'all-shares' END,
      (SELECT json_group_array(json_object('id',id,'number',number,'name',name,'shares',shares))
       FROM people WHERE shares=largest)
    FROM standing
    WHERE largest>0 AND (largest>=?6 OR held>=?5)
      AND ${progressSql('?7')}=?9
      AND (?8 IS NULL OR EXISTS (SELECT 1 FROM friend_trading_snapshots WHERE member_id=?7 AND captured_at=?8))
    ON CONFLICT(room_code) DO NOTHING
  `).bind(member.code,clock.day,endOfDay(clock.day),JSON.stringify(bots),issued,controlShares,
    member.id,sync?capturedAt:null,member.progressId??'');
}

async function claimCompanyChair(request,db,member){
  if(request.headers.get('sec-fetch-site')==='cross-site'||!request.headers.get('content-type')?.startsWith('application/json'))
    return reply({error:'게임 안에서 다시 시도해 줘.'},403);
  const body=await readChatBody(request);
  if(body?.action!=='claim')return reply({error:'회장 취임 요청을 확인해 줘.'},400);
  // Store the appointment in the same record that established eligibility.
  const {meta}=await db.prepare(`
    WITH eligible AS (
      SELECT '$['||winner.key||'].claimed' AS path
      FROM friend_company_victories, json_each(winners) AS winner
      WHERE room_code=?1 AND json_extract(winner.value,'$.number')=?2
    )
    UPDATE friend_company_victories
    SET winners=json_set(winners,(SELECT path FROM eligible),1)
    WHERE room_code=?1 AND EXISTS (SELECT 1 FROM eligible) AND ${progressSql('?3')}=?4
  `).bind(member.code,member.number,member.id,member.progressId).run();
  return meta.changes?reply({chair:'claimed'}):reply({error:'회장이 될 수 있는 조건을 아직 충족하지 못했어.'},409);
}

export async function serveCompanyOwnership(request,db,now,member){
  if(!member)return reply({error:'게임 방에서 지분을 확인해 줘.'},403);
  if(request.method==='POST')return claimCompanyChair(request,db,member);
  if(request.method!=='GET')return reply({error:'지원하지 않는 요청이야.'},405);
  const raw=new URL(request.url).searchParams.get('week');
  if(raw!==null&&(!/^[1-9]\d*$/.test(raw)||!Number.isSafeInteger(Number(raw))))return reply({error:'주차를 확인해 줘.'},400);
  const capturedAt=gameTimestamp(now);
  const openingDay=realTime(gameTimestamp(member.openedAt)).day;
  const period=ownershipWeek(openingDay,realTime(capturedAt).day,raw===null?null:Number(raw));
  const [,register,outcome]=await db.batch([
    recordCompanyVictory(db,member,capturedAt),
    db.prepare(`
      SELECT m.nickname,m.avatar,m.member_id=?1 AS own,
        (SELECT COUNT(*) FROM friend_room_members n WHERE n.room_code=m.room_code AND n.rowid<=m.rowid) AS number,
        ${sharesAt('?3')} AS shares
      FROM friend_room_members m WHERE m.room_code=?2 AND m.joined_at<?4 ORDER BY m.rowid
    `).bind(member.id,member.code,period.day,endOfDay(period.day)),
    db.prepare('SELECT day,issued,rule,winners FROM friend_company_victories WHERE room_code=?').bind(member.code),
  ]);
  const result=outcome.results[0];
  const winners=result?JSON.parse(result.winners):[];
  const eligible=winners.find(winner=>winner.number===member.number);
  const chair=eligible?(eligible.claimed?'claimed':'available'):null;
  const victory=result?{...result,winners:winners.map(({id,number,name,shares})=>({id,name:displayNickname(name,number),shares}))}:null;
  return reply({openingDay,period,victory,chair,members:register.results.map(m=>({...m,own:Boolean(m.own),nickname:displayNickname(m.nickname,m.number)}))});
}
