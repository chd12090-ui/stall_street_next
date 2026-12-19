import test from 'node:test';
import assert from 'node:assert/strict';
import {bindBotThreads,threadRows,sendBotChat,isThreadOnline,reactions} from '../src/game/friend-threads.mjs';
import {communityRoute,isChatMuted,paintChat,refreshChat,setChatMuted,shareTarget,subscribeChat} from '../src/game/community.mjs';
import {enterRoom} from '../src/game/room-session.mjs';
import {testFriends} from '../src/game/test-friends.mjs';
import {friendAvatarSrc} from '../src/game/friend-avatar.mjs';
import {botFriendBuyPercent,botTradingSnapshot} from '../src/game/spy-snapshot.mjs';
import {friendActivityStart} from '../src/game/friend-activity.mjs';
import {initial} from '../src/game/market.mjs';
import {symbolIndex} from '../src/game/securities-data.mjs';
import {actualTimestamp,gameDayStart,gameTime} from '../src/game/clock-calendar.mjs';
import {loadJsx,renderView} from '../test-support/render-jsx.mjs';
import {bindElectionCalendar,refreshElection,shortcutState,voteInElection} from '../src/game/election.mjs';

const {FriendsPage,ElectionPage,InviteBody,ShareBody}=await loadJsx(new URL('../src/ui/social.jsx',import.meta.url));
const {HomePage}=await loadJsx(new URL('../src/ui/home.jsx',import.meta.url));
const communityPage=(view,state,invite='')=>renderView(FriendsPage,{view,state,invite});

test('bot activity reports only the selected symbol’s buy percentage through the current game time',()=>{
  const day=28,first=friendActivityStart(day),from=gameDayStart(first),through=gameDayStart(day)+14*3_600_000;
  assert.equal(botFriendBuyPercent(testFriends,'MOON',from,through),54);
  assert.equal(botFriendBuyPercent(testFriends,'MOON',gameDayStart(day),through),100);
  assert.equal(botFriendBuyPercent(testFriends,'MOON',from,gameDayStart(day)+20*3_600_000),50);
  assert.equal(botFriendBuyPercent(testFriends,'MART',from,through),null);
});

test('friends retain both sides and timestamps, old messages migrate once and private reactions persist',async()=>{
  const store=new Map(),now=Date.now();
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  store.set('stall-street:sample-chats:1',JSON.stringify({
    'bot-bid':[{kind:'text',content:'저장된 내 메시지',sentAt:now-3600000}],
    'sample-wolru':[{kind:'text',content:'옛 데모',sentAt:now-3600000}],
  }));
  const room='bot-bid',seed=threadRows(room,now),state=initial();
  assert.equal(seed.filter(row=>row.content==='저장된 내 메시지').length,1);
  assert.equal(seed.at(-2).own,true);
  assert.equal(seed.at(-1).own,false);
  assert.equal(isThreadOnline(seed,now),false);
  assert.equal(isThreadOnline(threadRows('bot-rebound',now),now),false);
  assert(!store.has('stall-street:sample-chats:1'));
  assert.deepEqual(threadRows(room,now+1000),seed);
  const before=communityPage('',state);
  assert.match(before,/class="friend-presence" data-online="false" role="img" aria-label="오프라인"/);
  assert.doesNotMatch(before,/전 접속/);
  assert.doesNotMatch(before,/예시 대화|테스트 봇|정신력|월루대리|급식고래|휴지부자/);
  assert.equal(communityRoute('sample-gorae'),'');
  for(const id of Object.keys(reactions))assert((await sendBotChat(room,{kind:'reaction',content:id},now)).sent);
  const rows=threadRows(room,now);
  assert.equal(rows.length,seed.length+8);
  assert.deepEqual(rows.slice(seed.length).filter(r=>r.own).map(r=>r.content),Object.keys(reactions));
  assert.equal(isThreadOnline(rows,now+179_999),true);
  assert.equal(isThreadOnline(rows,now+180_000),false);
  const page=communityPage(room,state);
  assert.match(page,/class="friend-presence" data-online="true" role="img" aria-label="접속 중"/);
  const buttons=[...page.matchAll(/<button[^>]*data-act="friend-reaction"[^>]*>(.*?)<\/button>/g)];
  assert.deepEqual(buttons.map(match=>match[1]),['응원','축하','유감','조롱']);
  assert(page.indexOf('role="group" aria-label="감정표현"')<page.indexOf('id="friend-chat-compose"'));
  assert(!communityPage('chat',state).includes('저장된 내 메시지'));
  globalThis.localStorage.setItem=()=>{throw Error('quota exceeded');};
  const failed=await sendBotChat(room,{kind:'text',content:'다시 보낼 메시지'},now);
  assert.ok(failed.error);
  assert.ok(!failed.sent);
  assert.deepEqual(threadRows(room,now),rows);
});

test('friends show the room actions and five independent bot chats',async t=>{
  const storage=globalThis.localStorage,values=new Map();
  globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  t.after(()=>{globalThis.localStorage=storage;});
  const state=initial();
  const waiting=communityPage('',state);
  for(const [action,label,icon] of [['chat-invite','초대하기','friend-invite'],['friend-settings','설정','gear'],['friend-home','화장실 홈','home']]){
    assert.match(waiting,new RegExp('class="view-toolbar-button" data-act="'+action+'" aria-label="'+label+'"[^>]*><i aria-hidden="true" class="ico i-'+icon+'"></i></button>'));
  }
  assert.match(waiting,/data-act="friend-ownership"[^>]*aria-label="승리확률 0%, 변투지주 지분 보기"[^>]*><i[^>]*i-trophy/);
  assert.doesNotMatch(waiting,/<h1[^>]*>친구<\/h1>|i-ownership/);
  const {day,minute,cursor}=gameTime(Date.UTC(2026,11,5,3));
  const trader={...initial(),day,cursor,wallMinute:minute,clockMode:'kst'};
  trader.holdings[symbolIndex.BTJH]=20;
  assert.match(communityPage('',trader),/승리확률<\/span><strong>24%<\/strong>/);
  const tower=communityPage('ownership',trader);
  assert.match(tower,/<footer class="ownership-dock">.*ownership-roster-open[^>]*>.*주주 명부/);
  assert.doesNotMatch(tower,/주차|이전 주|다음 주/);
  assert.doesNotMatch(waiting,/주주총회|shareholder-meeting|friend-rank|순위보기/);
  assert.match(waiting,/data-act="friend-settings"[^>]*>.*?<\/button><button[^>]*data-act="friend-home"/);
  assert.doesNotMatch(waiting,/data-act="friend-(?:settings|home)"[^>]*aria-haspopup/);
  assert.match(renderView(InviteBody,{}),/data-act="change-room">친구 방 만들러 가기<\/button>/);
  assert.match(waiting,/<section class="friend-chat-list" aria-label="친구 채팅방"><ul aria-label="채팅 목록"><li/);
  assert.doesNotMatch(waiting,/friends-footwashing|friend-podium|친구 메뉴|<h2[^>]*>채팅<\/h2>/);
  assert.equal(testFriends.length,5);
  const now=Date.now();
  for(const friend of testFriends){
    assert.equal(communityRoute(friend.room),friend.room);
    assert.ok(waiting.includes('data-tab="league/'+friend.room+'"'));
    for(const page of [waiting,communityPage(friend.room,state)]){
      assert.ok(page.includes('class="community-avatar" src="'+friendAvatarSrc(friend.avatar)+'"'));
    }
    const message='주문 기록 확인 '+friend.name;
    assert.ok((await sendBotChat(friend.room,{kind:'text',content:message},now)).sent);
    assert.equal(threadRows(friend.room).at(-2).content,message);
    assert.ok(threadRows(friend.room).at(-1).content);
    assert.ok(botTradingSnapshot(friend,now).positions.every(p=>Number.isFinite(p.costKRW)));
  }
});

test('an asset share shows the same three amounts before sending and in restored private chat',async t=>{
  const {localStorage:previous}=globalThis,values=new Map();
  globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  t.after(()=>{globalThis.localStorage=previous;});
  const state=initial(),room='bot-bid';
  const totals={amount:5_007_692,assetsTotal:5_018_093,debtTotal:10_401};
  const target=shareTarget('assets','',state);
  const confirmation=renderView(ShareBody,{modal:{target,assetTotals:totals}});
  const sent=await sendBotChat(room,{kind:target.kind,content:target.content,...totals});
  assert.ok(sent.sent);
  assert.deepEqual(Object.fromEntries(Object.keys(totals).map(key=>[key,threadRows(room).at(-2)[key]])),totals);
  const oldShare=await sendBotChat(room,{kind:'assets',content:'',amount:250_000});
  assert.ok(oldShare.sent);
  const thread=communityPage(room,state);
  for(const html of [confirmation,thread]){
    assert.match(html,/내 순자산<\/small><b>5,007,692원<\/b>/);
    assert.match(html,/자산 합계<\/small><b>5,018,093원<\/b>/);
    assert.match(html,/갚을 돈 합계<\/small><b>10,401원<\/b>/);
  }
  assert.match(thread,/공유한 시점의 순자산<\/small><b>250,000원<\/b>/);
});

test('the chat list shows every other room member before anyone sends a message',async t=>{
  const storage=globalThis.localStorage;
  const values=new Map();
  globalThis.localStorage={
    getItem:key=>values.get(key)??null,
    setItem:(key,value)=>values.set(key,value),
    removeItem:key=>values.delete(key),
  };
  t.after(()=>{globalThis.localStorage=storage;});
  const code='ABCD2345';
  const members=[{number:1,nickname:'테스트 방장',own:true}];
  const messages=[{id:1,own:false,kind:'text',content:'이전 메시지',senderName:'친구'}];
  t.mock.method(globalThis,'fetch',async url=>Response.json(url==='./api/rooms'
    ? {code,nickname:members[0].nickname,mode:'multiplayer',host:true,started:true,participants:1}
    : {code,participants:members.length,members,messages,earlier:false}));
  await enterRoom({action:'create'});
  const previousLocation=globalThis.location;
  globalThis.location=new URL('https://game.example/#league');
  t.after(()=>{globalThis.location=previousLocation;});
  const invite=renderView(InviteBody,{});
  assert.ok(invite.includes('value="https://game.example/?room='+code+'"'));
  assert.match(invite,/data-act="chat-copy">초대 링크 복사<\/button>/);
  assert.equal((await refreshChat()).incoming,null);

  // Simulate the list already being open when guests join the room.
  const state=initial();
  const before=communityPage('',state);
  assert.doesNotMatch(before,/방 참가자|data-chat-member|테스트 방장/);
  const page={dataset:{thread:'',joining:'false'}};
  const root={querySelector:()=>page};
  let updates=0;
  const unsubscribe=subscribeChat(()=>updates++);
  t.after(unsubscribe);
  for(let number=2;number<=10;number++)members.push({number,nickname:'친구 '+number,own:false});
  members[1].nickname='친구<하나>';
  members[1].avatar=1;
  assert.equal((await refreshChat()).changed,true);
  assert.equal(paintChat(root,''),true);
  assert.equal(updates,1);
  const after=communityPage('',state);
  assert.equal(after.match(/<li data-chat-member=""/g).length,9);
  assert.match(after,/친구&lt;하나&gt;/);
  assert.match(after,/친구 10/);
  assert.match(after,/data-tab="league\/chat"/);
  assert.match(after,/data-tab="league\/bot-bid"/);
  assert.doesNotMatch(after,/방 참가자|테스트 방장/);
  messages.push({id:5,own:false,senderName:'친구<하나>',kind:'text',content:'새 메시지'});
  assert.equal((await refreshChat()).incoming.id,5);
  assert.ok(!(await refreshChat()).incoming);
  messages.push({id:7,own:true,kind:'text',content:'내 답장'});
  assert.ok(!(await refreshChat()).incoming);
});

test('friend subpages use the shared back control and link to their parent',()=>{
  const state=initial();
  const chatHome=/class="detail-back"[^>]*aria-label="채팅 목록으로"[^>]*data-tab="league"/;
  for(const view of ['chat','bot-bid','bot-rebound']){
    assert.match(communityPage(view,state),chatHome,view);
  }
  for(const oldView of ['rank','archive','board-spread','saved-post-57']){
    assert.equal(communityRoute(oldView),'');
    assert.equal(communityPage(oldView,state),communityPage('',state));
  }
});

test('only incoming runs show names and each run has one time beside its last bubble',async t=>{
  const previous=globalThis.localStorage,values=new Map();
  globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  t.after(()=>{globalThis.localStorage=previous;});
  const code='CHAT2356',base=Date.UTC(2026,11,8,13,33);
  const members=[{number:1,nickname:'게스트',own:true},{number:2,nickname:'치즈'},{number:3,nickname:'치즈'}];
  const messages=[2,2,3,1,1,2].map((sender,index)=>({
    id:index+1,sender,own:sender===1,senderName:members[sender-1].nickname,
    kind:'text',content:'메시지 '+index,sentAt:base+index*60_000,
  }));
  t.mock.method(globalThis,'fetch',async url=>Response.json(url==='./api/rooms'
    ? {code,nickname:members[0].nickname,mode:'multiplayer',host:true,started:true,participants:3}
    : {code,participants:members.length,members,messages,earlier:false}));
  await enterRoom({action:'create'});
  await refreshChat();
  const html=communityPage('chat',initial());
  const rows=Array.from(html.matchAll(/<article [^>]*>(.*?)<\/article>/gs),match=>match[1]);
  assert.deepEqual(rows.map(row=>[
    row.match(/^<strong class="friend-chat-byline">([^<]+)<\/strong>/)?.[1],
    row.match(/<\/p><time class="friend-chat-time"[^>]*>([^<]+)<\/time><\/div>$/)?.[1],
  ]),[
    ['치즈',undefined],[undefined,'22:34'],['치즈','22:35'],
    [undefined,undefined],[undefined,'22:37'],['치즈','22:38'],
  ]);
});

test('chat mutes are independent per conversation and per game room',async t=>{
  const previous=globalThis.localStorage,values=new Map();
  globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  t.after(()=>{globalThis.localStorage=previous;});
  let code='MUTE2345';
  t.mock.method(globalThis,'fetch',async()=>Response.json({code,mode:'multiplayer',started:true}));
  await enterRoom({action:'create'});
  assert.equal(setChatMuted('bot-scale',true),true);
  assert.equal(isChatMuted('bot-scale'),true);
  assert.equal(isChatMuted('bot-bid'),false);
  assert.equal(isChatMuted('chat'),false);
  assert.match(communityPage('bot-scale',initial()),/aria-label="이 채팅방 알림" aria-pressed="false"[^>]*>.*?i-chat-bell-muted/);
  assert.match(communityPage('chat',initial()),/aria-label="이 채팅방 알림" aria-pressed="true"[^>]*>.*?i-chat-bell"/);
  const firstRoom=code;
  code='MUTE5678';await enterRoom({action:'create'});
  assert.equal(isChatMuted('bot-scale'),false);
  setChatMuted('chat',true);
  code=firstRoom;await enterRoom({action:'join',code});
  assert.equal(isChatMuted('chat'),false);
  assert.equal(isChatMuted('bot-scale'),true);
  setChatMuted('bot-scale',false);
  assert.equal(isChatMuted('bot-scale'),false);
});


test('the React ballot shows the live candidates, records a vote and restores the saved choice',async t=>{
  let now=Date.UTC(2026,10,23,3);
  const {day}=gameTime(now);
  t.mock.method(Date,'now',()=>now);
  const at=date=>actualTimestamp(gameDayStart(date));
  const start=at(day),close=at(day+2),roundId=start+10_000;
  const rows={openingDay:day-2,ballot:null,terms:[],lastResult:null,history:[],
    nextNumber:1,nextStartsAt:start,nextEndsAt:close};
  now=at(day-1);
  const previous=globalThis.localStorage,values=new Map();
  globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  t.after(()=>{globalThis.localStorage=previous;});
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if(url==='./api/rooms')return Response.json({code:'ABCD2345',nickname:'유권자',mode:'guest',host:true,started:true,participants:1});
    assert.equal(url,'./api/elections');
    assert.equal(options.headers.get('X-Stall-Opening-Day'),String(day-2));
    if(options.method==='POST'){
      const vote=JSON.parse(options.body);
      assert.equal(vote.election,roundId);
      rows.ballot.ownVote=vote.candidate;
      rows.ballot.votes++;
    }
    return Response.json(rows);
  });
  await enterRoom({action:'guest'});
  const state={...initial(),day,openingDay:day-2,clockMode:'kst'},page=()=>renderView(ElectionPage,{state});
  const home=()=>renderView(HomePage,{state,options:{}});
  const voteDue=/data-tab="election"[^>]*data-today-action=""/;
  const electionDay=/data-tab="election"[^>]*data-election-day=""/;
  bindElectionCalendar(state);
  assert.doesNotMatch(home(),voteDue);
  await refreshElection();
  assert.equal(shortcutState(now).caption,'D-1');
  assert.doesNotMatch(home(),electionDay);
  now=start;
  assert.equal(shortcutState(now).caption,'D-Day');
  assert.equal(shortcutState(close-1).caption,'D-Day');
  assert.equal(shortcutState(close).caption,'당선결과');
  Object.assign(rows,{ballot:{startsAt:start,endsAt:close,roundId,number:1,ownVote:null,votes:0},
    nextNumber:2,nextStartsAt:at(day+14),nextEndsAt:at(day+16)});
  await refreshElection();
  assert.match(home(),voteDue);
  assert.match(home(),electionDay);
  assert.equal(page().match(/data-act="election-vote"/g).length,2);
  assert.match(page(),/aria-label="기호 1">1<\/span><h3>조현덕<\/h3>.*?aria-label="조현덕에게 한 표" data-act="election-vote" data-value="progressive"/);
  assert.match(page(),/aria-label="기호 2">2<\/span><h3>윤준오<\/h3>.*?aria-label="윤준오에게 한 표" data-act="election-vote" data-value="conservative"/);
  assert.match(page(),/후보 공약<\/summary>.*?조현덕 <span>진보<\/span>.*?윤준오 <span>보수<\/span>/);
  assert.match(page(),/<h1>제 1대 대통령 선거<\/h1>/);
  assert.match(page(),/>Day 3<\/time> ~ <time[^>]+>Day 4<\/time>/);
  assert.doesNotMatch(page(),/>Day 5<\/time> 결과 공표/);
  assert.match(page(),/class="election-paper".*class="election-ballot-box".*<h2>투표함<\/h2>/);
  assert.match(page(),/aria-label="선거 화면 닫기"><i class="ico i-close"/);
  const historyPanel=()=>page().match(/<details class="election-history">(.*?)<\/details>/)?.[1];
  assert.match(historyPanel(),/^<summary(?: [^>]*)?>이전 선거<\/summary><section class="election-presidency"><span>현 정부<\/span><b>공석<\/b><\/section><p[^>]+>첫 선거 결과 공표 대기<\/p>$/);
  assert.equal((page().match(/class="election-presidency"/g)||[]).length,1);
  assert.match(page(),/선거 규칙<\/summary>.*<details class="election-history">/);
  assert.equal(shortcutState(now).caption,'D-Day');
  assert.ok((await voteInElection('progressive')).stamped);
  await refreshElection();
  assert.doesNotMatch(home(),voteDue);
  assert.match(page(),/내가 투표한 후보 · 조현덕/);
  assert.doesNotMatch(page(),/data-act="election-vote"/);
  assert.match(home(),electionDay);
  now=at(day+1);
  assert.equal(shortcutState(now).caption,'D-Day');
  assert.match(home(),electionDay);
  now=close;
  assert.equal(shortcutState(now).caption,'당선결과');
  assert.doesNotMatch(home(),electionDay);
  rows.lastResult={number:1,startsAt:start,endsAt:at(day+2),progressive:1,conservative:0,winner:'progressive'};
  rows.history=[rows.lastResult];
  rows.terms=[{candidate:'progressive',effectiveAt:at(day+2)}];
  rows.publishedToday=true;
  rows.ballot=null;
  await refreshElection();
  assert.match(page(),/<h1>제 1대 대통령 선거<\/h1>/);
  assert.match(historyPanel(),/현 정부<\/span><b[^>]+>조현덕 대통령\(시민미래당\)<\/b>.*?조현덕 당선.*?조현덕<\/dt><dd>1표.*?윤준오<\/dt><dd>0표/);
  assert.match(page(),/결과 공표<\/span><p[^>]+><time[^>]+>Day 5<\/time>/);
  assert.equal(shortcutState(at(day+3)-1).caption,'당선결과');
  now=at(day+3);
  assert.equal(shortcutState(now).caption,'D-11');
  rows.publishedToday=false;
  await refreshElection();
  assert.match(page(),/<h1>제 2대 대통령 선거<\/h1>/);
  assert.match(page(),/>Day 17<\/time> ~ <time[^>]+>Day 18<\/time>/);
  assert.doesNotMatch(page(),/최근 개표|위에 표시된 이틀|\d+월 \d+일|[월화수목금토일]요일|\d{2}:\d{2}|KST/);
  assert.equal(shortcutState(now).caption,'D-11');
  assert.doesNotMatch(home(),voteDue);
  // A late joiner or a member who restarted sees the shared vote in their own Day labels.
  const otherCalendar=renderView(ElectionPage,{state:{...state,openingDay:day}});
  assert.match(otherCalendar,/>Day 15<\/time> ~ <time[^>]+>Day 16<\/time>/);
  assert.match(otherCalendar,/내 게임 시작일 기준/);
});


test('resetting the practice conversations drops the old transcript and rejects a queued send from that run',async t=>{
  const data=new Map(),storage=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  t.after(()=>{globalThis.localStorage=storage;});
  const room='bot-bid',before=crypto.randomUUID(),after=crypto.randomUUID();
  bindBotThreads({resetId:before,roomProgressId:before});
  await sendBotChat(room,{kind:'text',content:'예전 게임에서 보낸 메시지'});
  let pending;
  const locks=Object.getOwnPropertyDescriptor(navigator,'locks');
  Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_,callback)=>new Promise(resolve=>{pending=()=>resolve(callback());})}});
  t.after(()=>{if(locks)Object.defineProperty(navigator,'locks',locks);else delete navigator.locks;});
  const delayed=sendBotChat(room,{kind:'text',content:'늦게 도착한 메시지'});
  bindBotThreads({resetId:after,roomProgressId:after});
  pending();
  assert.equal((await delayed).sent,undefined);
  assert.equal(threadRows(room).some(row=>row.content.includes('메시지')),false);
  assert.equal([...data.values()].some(value=>value.includes('예전 게임에서 보낸 메시지')),false);
});
