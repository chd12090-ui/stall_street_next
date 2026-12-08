import {displayNickname,validNickname,nicknameHint} from './nickname.mjs';
import {equippedAvatar,validFriendAvatar} from './friend-avatar.mjs';
import {finishDeskCharge} from './desk-charges.mjs';
import {lastGuidePage} from './field-guide-model.mjs';
import {normalizeRoomCode} from './room-code.mjs';
import {gameApiFetch} from '../storage/game-api-client.mjs';

export {normalizeRoomCode};
export const roomRemovedEvent='stall-room-removed';

const prefix='stall-street:guest:1:';
const guestKey=prefix+'identity', currentKey=prefix+'room';
const roomForMode=mode=>currentKey+':'+mode;
const roomStorage=['sessionStorage','localStorage'];
const guestPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
let activeRoom=null,activeGuest=null,activeScope='',progressId='';
// A restored local room is allowed offline. Only a live server response can
// establish which run the member now owns when an older local save returns.
let confirmedProgressId;
export const getConfirmedRoomProgressId=()=>confirmedProgressId;
export function setRoomProgressId(id){progressId=id||'';}

function read(storage,key){
  try{return globalThis[storage]?.getItem(key);}catch{return null;}
}
function put(storage,key,value){
  try{
    if(!globalThis[storage])return false;
    if(value===null)globalThis[storage].removeItem(key);
    else globalThis[storage].setItem(key,value);
    return true;
  }catch{return false;}
}

export const gameSaveBase='stall-street:pixel-week:1';
function savedRoomGame(){
  try{return JSON.parse(read('localStorage',roomStorageKey(gameSaveBase)));}
  catch{return null;}
}
export const roomSoundEnabled=()=>savedRoomGame()?.sound!==false;
export const roomGameAvatar=()=>equippedAvatar(savedRoomGame());
const guideBase='stall-street:field-guide:v2';
const lobbyGuideBase='stall-street:lobby-tutorial:v1';
const lobbyGuideRun=lobbyGuideBase+':run';
const guideMemory=new Map();

export function guideRunKey(){
  let saved;
  try{saved=JSON.parse(read('localStorage',roomStorageKey(gameSaveBase)));}catch{}
  // An offline reset can be newer than the room server. Its pending reset owns this launch.
  const localRun=saved?.roomProgressId||saved?.resetId;
  const run=(saved?.roomProgressResets?.length?localRun:confirmedProgressId||localRun)||'initial';
  const key=roomStorageKey(guideBase)+':'+run;
  // Only an existing initial save can inherit the old device-wide completion flag.
  const legacy='stall-street:field-guide:v1';
  if(run==='initial'&&saved&&getGuideProgress(key)===null&&(read('localStorage',legacy)||read('sessionStorage',legacy)))saveGuideProgress('done',key);
  return key;
}
const isGuidePage=page=>Number.isInteger(page)&&page>=0&&page<=lastGuidePage;
const guideCompletion=value=>value==='done'||value==='done-reward';

function guideValues(key){
  return [read('localStorage',key),read('sessionStorage',key),guideMemory.get(key)];
}
function writeGuideValue(key,value){
  if(value===null)guideMemory.delete(key);
  else guideMemory.set(key,value);
  for(const store of ['localStorage','sessionStorage'])put(store,key,value);
}

export function lobbyTutorialKey(afterReset=false){
  if(afterReset){
    const run=guideRunKey();
    writeGuideValue(lobbyGuideRun,run);
    return lobbyGuideBase+':'+run;
  }
  return lobbyGuideBase+':'+(guideValues(lobbyGuideRun).find(Boolean)??'initial');
}
export function getGuideCheckpoint(key=guideRunKey()){
  const legacy=guideValues(key);
  if(legacy.some(guideCompletion))return 'done';
  for(const value of guideValues(key+':practice')){
    if(!value)continue;
    try{
      const record=JSON.parse(value);
      if(isGuidePage(record?.page))return record;
    }catch{}
  }
  const page=legacy.find(value=>/^[0-2]$/.test(value));
  return page===undefined?null:{page:Number(page),practice:null};
}
export function getGuideProgress(key=guideRunKey()){
  const record=getGuideCheckpoint(key);
  return record==='done'?'done':record?.page??null;
}
export const guideRewardEarned=(key=guideRunKey())=>guideValues(key).includes('done-reward');

export function saveGuideProgress(page,key=guideRunKey(),practice=null){
  if(page!=='done'&&!isGuidePage(page))return;
  const draftKey=key+':practice';
  if(page==='done'){
    // Independently mark completion so a simultaneous draft from another tab cannot undo it.
    const completion=practice?.reward||guideRewardEarned(key)?'done-reward':'done';
    writeGuideValue(key,completion);
    writeGuideValue(draftKey,null);
  }else if(!guideValues(key).some(guideCompletion)){
    writeGuideValue(draftKey,JSON.stringify({page,practice}));
  }
}

export function bindLobbyTutorial(lobbyKey,roomKey){
  if(!guideRewardEarned(lobbyKey)){
    saveGuideProgress('done',roomKey);
    return;
  }
  const recipientKey=lobbyKey+':recipient';
  return locked(recipientKey,()=>{
    const recipient=guideValues(recipientKey).find(Boolean);
    // Bind the share to the first game opened. The same room can retry after an interrupted load.
    if(!recipient)writeGuideValue(recipientKey,roomKey);
    saveGuideProgress('done',roomKey,{reward:!recipient||recipient===roomKey});
  });
}
function locked(key,callback){
  return globalThis.navigator?.locks?navigator.locks.request(key,callback):callback();
}

function getGuest(){
  return read('localStorage',guestKey)||read('sessionStorage',guestKey);
}
function ensureGuest(){
  return locked(guestKey,()=>{
    const current=activeGuest||getGuest();
    if(guestPattern.test(current))return current;
    const id=crypto.randomUUID();
    if(!put('localStorage',guestKey,id)&&!put('sessionStorage',guestKey,id)){
      throw new Error('게스트 정보를 보관하려면 이 사이트의 브라우저 저장 공간을 허용해 줘.');
    }
    return id;
  });
}
function parseRoom(raw){
  try{
    const data=JSON.parse(raw);
    if(!data?.code||data.code!==normalizeRoomCode(data.code))return null;
    const members=Array.isArray(data.members)?data.members.filter(person=>person&&Number.isSafeInteger(person.number)&&person.number>0)
      .map(person=>({number:person.number,nickname:displayNickname(person.nickname,person.number),
        avatar:validFriendAvatar(person.avatar)?person.avatar:0,own:person.own===true,host:person.host===true})):null;
    return {
      code:data.code,nickname:displayNickname(data.nickname),
      ...(data.avatar&&validFriendAvatar(data.avatar)?{avatar:data.avatar}:{}),
      ...(data.chatAlerts===false?{chatAlerts:false}:{}),
      ...(data.newsAlerts===false?{newsAlerts:false}:{}),
      ...(data.marketAlerts===false?{marketAlerts:false}:{}),
      mode:data.mode==='guest'?'guest':'multiplayer',
      host:data.host===true,started:data.started===true,
      participants:Number.isSafeInteger(data.participants)&&data.participants>0?data.participants:1,
      ...(members?.length?{members}:{}),
    };
  }catch{}
  return null;
}
function readRoomRecord(key){
  for(const storage of roomStorage){
    const raw=read(storage,key);
    if(raw===null)continue;
    const room=parseRoom(raw);
    if(room)return {room,raw};
    put(storage,key,null);
  }
  return null;
}
async function guestScope(guest){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(guest));
  return Array.from(new Uint8Array(digest,0,12),byte=>byte.toString(16).padStart(2,'0')).join('');
}
function rememberRoomMode(room,raw){
  for(const storage of roomStorage)put(storage,roomForMode(room.mode),raw);
}
async function rememberRoom(value,guest,previousRoom=null){
  const room=parseRoom(JSON.stringify(value));
  if(!room)throw new Error('방 정보를 확인하지 못했어. 다시 시도해 줘.');
  const scope=guest===activeGuest&&activeScope?activeScope:await guestScope(guest);
  if(previousRoom&&activeRoom!==previousRoom)return activeRoom;
  const raw=JSON.stringify({...room,scope});
  const saved=put('localStorage',currentKey,raw);
  if(!put('sessionStorage',currentKey,raw)&&!saved)throw new Error('이 기기에 방을 저장하지 못했어.');
  activeRoom=room;activeGuest=guest;activeScope=scope;confirmedProgressId=value.progressId??'';
  rememberRoomMode(room,raw);
  return room;
}
export function getRoomSession(){
  if(activeRoom)return activeRoom;
  const guest=getGuest();
  if(!guestPattern.test(guest))return null;
  const saved=readRoomRecord(currentKey);
  if(!saved)return null;
  const {room,raw}=saved;
  put('sessionStorage',currentKey,raw);
  activeRoom=room;activeGuest=guest;
  activeScope=JSON.parse(raw).scope||'';
  rememberRoomMode(room,raw);
  return room;
}

export function roomResumeModes(){
  const current=getRoomSession();
  const knownGuest=guestPattern.test(activeGuest||getGuest());
  const started=mode=>Boolean(knownGuest&&
    (current?.mode===mode?current:readRoomRecord(roomForMode(mode))?.room)?.started);
  return {guest:started('guest'),multiplayer:started('multiplayer')};
}

export function roomInviteUrl(code){
  const url=new URL(location.pathname,location.origin);
  url.searchParams.set('room',normalizeRoomCode(code));
  return url.href;
}
export function roomStorageKey(base,code=getRoomSession()?.code){
  return code?base+':room:'+code+':'+activeScope:base;
}
function roomRequest(url,init,guest,code){
  const headers=new Headers(init?.headers);
  headers.set('X-Stall-Guest',guest);
  if(code)headers.set('X-Stall-Room',code);
  if(code)headers.set('X-Stall-Progress',progressId||'initial');
  // Local mode answers in this browser; remote mode calls the Next.js API route.
  return gameApiFetch(url,{...init,headers});
}
export function roomFetch(url,init){
  const room=getRoomSession();
  if(!room)throw new Error('먼저 게임 방에 참가해 줘.');
  return roomRequest(url,init,activeGuest,room.code).then(response=>{
    if(response.headers.get('X-Stall-Room-Status')==='removed'&&activeRoom===room){
      forgetRoom(room);
      globalThis.window?.dispatchEvent(new Event(roomRemovedEvent));
    }
    return response;
  });
}
export async function resetRoomProgress(previousId,resetId,resetAt){
  const response=await roomFetch('./api/progress/reset',{
    method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({previousId,resetId,resetAt}),signal:AbortSignal.timeout(8000),
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data?.ok||data.progressId!==resetId)throw Object.assign(
    new Error(data?.error||'게임 기록 초기화를 확인하지 못했어. 연결 후 다시 시도해 줘.'),
    {reason:data?.reason,status:response.status,progressId:data?.progressId},
  );
  return data;
}
export async function repairRoomRitual(resetId,day){
  const current=await roomFetch('./api/rituals',{cache:'no-store',signal:AbortSignal.timeout(6000)});
  const page=await current.json();
  if(current.ok&&page.ritualRepairId===resetId)return {ok:true,day,repairId:resetId,usedDay:page.usedDay};
  if(!current.ok||page.usedDay!==day||!page.usedRequestId)throw new Error('오늘의 살굿 기록을 다시 확인해 줘.');
  const response=await roomFetch('./api/progress/ritual-repair',{
    method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({resetId,receiptId:page.usedRequestId,day}),signal:AbortSignal.timeout(6000),
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data?.ok||data.repairId!==resetId)throw new Error(data?.error||'이전 살굿 기록을 정리하지 못했어.');
  return data;
}
async function roomPayload(response){
  const value=await response.json().catch(()=>null);
  if(!response.ok||!value?.code){
    throw Object.assign(new Error(value?.error||'방에 연결하지 못했어. 잠시 뒤 다시 시도해 줘.'),{
      status:response.status,reason:value?.reason,
    });
  }
  return value;
}

export async function enterRoom({action,code,nickname}){
  const body={action},pendingKey=prefix+action;
  if(action==='join'){
    body.code=normalizeRoomCode(code);
    if(!body.code)throw new Error('영문과 숫자로 된 방 코드 8자리를 확인해 줘.');
  }else if(action==='create'||action==='guest'){
    const pending=read('sessionStorage',pendingKey);
    body.requestId=guestPattern.test(pending)?pending:crypto.randomUUID();
    put('sessionStorage',pendingKey,body.requestId);
  }else throw new Error('혼자 하기 또는 친구랑 함께 하기를 골라 줘.');
  const name=(nickname??'').trim().normalize('NFC');
  if(!validNickname(name))throw new Error(nicknameHint);
  if(name)body.nickname=name;
  const guest=await ensureGuest();
  const response=await roomRequest('./api/rooms',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000),
  },guest);
  const value=await roomPayload(response).catch(error=>{
    if(error.reason==='room_code_collision'&&read('sessionStorage',pendingKey)===body.requestId)
      put('sessionStorage',pendingKey,null);
    throw error;
  });
  const room=await rememberRoom(value,guest);
  put('sessionStorage',pendingKey,null);
  return room;
}

function forgetRoomRecords(key,room){
  for(const storage of roomStorage){
    if(parseRoom(read(storage,key))?.code===room.code)put(storage,key,null);
  }
}

function forgetRoom(room){
  if(activeRoom!==room)return;
  activeRoom=null;activeGuest=null;activeScope='';confirmedProgressId=undefined;
  forgetRoomRecords(currentKey,room);
  forgetRoomRecords(roomForMode(room.mode),room);
}

async function readRoomStatus(room,guest){
  const value=await roomPayload(await roomRequest('./api/rooms',{
    cache:'no-store',signal:AbortSignal.timeout(4500),
  },guest,room.code));
  if(value.code!==room.code)throw Object.assign(new Error('방 정보를 다시 확인해 줘.'),{status:404});
  return value;
}

export async function refreshRoom(){
  const room=getRoomSession();
  if(!room)return null;
  const guest=activeGuest;
  try{
    const value=await readRoomStatus(room,guest);
    if(activeRoom!==room)return activeRoom;
    const next=parseRoom(JSON.stringify(value));
    if(activeScope&&JSON.stringify(next)===JSON.stringify(room)){
      confirmedProgressId=value.progressId??'';
      return room;
    }
    return rememberRoom(value,guest,room);
  }catch(error){
    if([401,403,404].includes(error.status))forgetRoom(room);
    throw error;
  }
}

export async function saveRoomProfile(profile){
  const room=getRoomSession(),guest=activeGuest;
  const value=await roomPayload(await roomFetch('./api/rooms',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'profile',...profile}),signal:AbortSignal.timeout(8000),
  }));
  if(value.code!==room.code||activeRoom?.code!==room.code||activeGuest!==guest)
    throw new Error('설정을 열었던 방에 다시 참가해 줘.');
  return rememberRoom(value,guest,activeRoom);
}

export async function startRoom(){
  const room=getRoomSession();
  const value=await roomPayload(await roomFetch('./api/rooms',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'start'}),signal:AbortSignal.timeout(8000),
  }));
  if(value.code!==room.code||value.started!==true)throw new Error('아직 시작할 수 없는 방이야.');
  return rememberRoom(value,activeGuest);
}

export async function removeRoomMember(number){
  const room=getRoomSession(),guest=activeGuest;
  const value=await roomPayload(await roomFetch('./api/rooms',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'remove',number}),signal:AbortSignal.timeout(8000),
  }));
  if(value.code!==room.code||activeRoom?.code!==room.code||activeGuest!==guest)
    throw new Error('대기실을 다시 열어 줘.');
  return rememberRoom(value,guest,activeRoom);
}

async function restoreRoomForMode(mode){
  const previousCode=activeRoom?.code,guest=activeGuest||getGuest(),key=roomForMode(mode);
  const saved=readRoomRecord(key);
  if(!saved||!guestPattern.test(guest))return null;
  const {room,raw}=saved;
  let value;
  try{
    value=await readRoomStatus(room,guest);
  }catch(error){
    if([401,403,404].includes(error.status)){
      forgetRoomRecords(key,room);
      return null;
    }
    if(!room.started||!JSON.parse(raw).scope)throw error;
    value=room;
  }
  // Polling may update the old room's status while the selected room is loading.
  if(activeRoom&&activeRoom.code!==previousCode)return activeRoom.mode===mode?activeRoom:null;
  return rememberRoom(value,guest);
}

export async function restoreRoom(mode){
  const room=getRoomSession();
  if(mode&&room?.mode!==mode)return restoreRoomForMode(mode);
  if(!room)return null;
  try{
    return await refreshRoom();
  }catch(error){
    if(error.reason==='room_removed')throw error;
    if(activeRoom!==room)return activeRoom;
    if(room.started&&activeScope)return room;
    throw error;
  }
}

export async function migrateLegacyGame(base,isValid){
  const room=getRoomSession(),key=roomStorageKey(base);
  if(!room)return key;
  await locked(base+':room-migration',()=>{
    const marker=base+':first-room';
    const firstRoom=read('localStorage',marker);
    if(firstRoom&&firstRoom!==key)return;
    if(!firstRoom&&!put('localStorage',marker,key))return;
    if(read('localStorage',key)!==null)return;
    let saved;
    try{saved=JSON.parse(read('localStorage',base));}catch{return;}
    if(!saved||!isValid(saved))return;
    for(const [pending,charges] of [['spyPending','spyCharges'],['intimidationPending','intimidationCharges']]){
      const charge=saved[pending];
      if(charge&&Number.isFinite(charge.cost)&&charge.cost>=0)finishDeskCharge(saved,pending,charges,charge.id,false);
      else delete saved[pending];
    }
    delete saved.electionReset;
    delete saved.intimidationInbox;
    saved.electionResetVersion=1;
    for(const name of ['stall-street:friend-thread:2:bot-bid','stall-street:friend-thread:2:bot-rebound','stall-street:sample-chats:1']){
      const raw=read('localStorage',name);
      if(raw!==null&&read('localStorage',roomStorageKey(name))===null)put('localStorage',roomStorageKey(name),raw);
    }
    put('localStorage',key,JSON.stringify(saved));
  });
  return key;
}
