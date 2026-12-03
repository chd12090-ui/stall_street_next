import {useEffect,useState} from 'react';
import {firstGameDay,gameDayStart} from '../game/clock-calendar.mjs';
import {marketQuotes} from '../game/exchange-events.mjs';
import {friendActivityDays,friendActivityStart} from '../game/friend-activity.mjs';
import {getRoomSession,roomFetch} from '../game/room-session.mjs';
import {botFriendBuyPercent} from '../game/spy-snapshot.mjs';
import {testFriends} from '../game/test-friends.mjs';
import {Icon} from './controls.jsx';
import {useViewUpdate} from './exchange-controls.jsx';

function ActivityBar({buyPercent,pending=false,error=false}){
  const active=Number.isInteger(buyPercent);
  const sellPercent=100-buyPercent,buying=buyPercent>50;
  return <div className="bk-friend-mix">
    <div className="bk-friend-track" data-active={active} role={active?'img':undefined}
      aria-label={active?'매수 '+buyPercent+'%, 매도 '+sellPercent+'%':undefined}>
      {active&&<span style={{width:buyPercent+'%'}}/>}
    </div>
    {active
      ?<strong className={buying?'bk-up':'bk-down'}>{buying?'매수 '+buyPercent+'%':'매도 '+sellPercent+'%'}</strong>
      :<span className="bk-friend-empty" role="status">{pending?'불러오는 중…':error?'불러오기 실패':'거래 없음'}</span>}
  </div>;
}

function BotActivity({initial,code}){
  const state=useViewUpdate(initial,marketQuotes),openingDay=firstGameDay(state);
  const dayStart=gameDayStart(state.day);
  const minute=state.phase==='closed'?1439:Math.min(1439,state.wallMinute??state.cursor*5);
  const through=dayStart+minute*60_000;
  const from=gameDayStart(Math.max(openingDay,friendActivityStart(state.day)));
  return <ActivityBar buyPercent={botFriendBuyPercent(testFriends,code,from,through)}/>;
}

function RoomActivity({code}){
  const [result,setResult]=useState(null);
  useEffect(()=>{
    let mounted=true,timer;
    async function refresh(){
      if(!document.hidden){
        try{
          const response=await roomFetch('./api/friends/activity?symbol='+encodeURIComponent(code),{
            cache:'no-store',signal:AbortSignal.timeout(6000),
          });
          if(!response.ok)throw new Error('Friend activity unavailable');
          const {buyPercent}=await response.json();
          if(buyPercent!==null&&(!Number.isInteger(buyPercent)||buyPercent<0||buyPercent>100))
            throw new Error('Invalid friend activity ratio');
          if(mounted)setResult({buyPercent});
        }catch{
          if(mounted)setResult(previous=>({...previous,error:true}));
        }
      }
      if(mounted)timer=setTimeout(refresh,30_000);
    }
    void refresh();
    return ()=>{mounted=false;clearTimeout(timer);};
  },[code]);
  return <ActivityBar buyPercent={result?.buyPercent} pending={!result} error={result?.error}/>;
}

export function FriendActivity({initial,code}){
  const room=getRoomSession();
  return <section className="bk-friend-activity" aria-labelledby="bk-friend-activity-heading">
    <header><h2 id="bk-friend-activity-heading"><Icon name="users"/>친구 동향</h2>
      <span>최근 {friendActivityDays}일</span></header>
    {room?.mode==='multiplayer'
      ?<RoomActivity key={room.code+'/'+initial.resetId+'/'+code} code={code}/>
      :<BotActivity initial={initial} code={code}/>}
  </section>;
}
