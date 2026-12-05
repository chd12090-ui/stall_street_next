import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {firstGameDay} from '../game/clock-calendar.mjs';
import {companyHoldingHistory,companySharesOnDay,holdingPercent,ownershipCode,ownershipControlPercent,ownershipDistribution,ownershipWeek,ownershipWindowRanges} from '../game/company-ownership.mjs';
import {ownershipLedgerUpdates} from '../game/exchange-events.mjs';
import {equippedAvatar,friendAvatarSrc} from '../game/friend-avatar.mjs';
import {issuedCompanyShares} from '../game/market-cap.mjs';
import {getRoomSession,roomFetch} from '../game/room-session.mjs';
import {stocks,symbolIndex} from '../game/securities-data.mjs';
import {botCompanyShares} from '../game/spy-snapshot.mjs';
import {testFriends} from '../game/test-friends.mjs';
import {Icon,Sheet} from './controls.jsx';
import {OwnershipCity} from './ownership-city.jsx';
import {OwnershipTower} from './ownership-tower.jsx';

const companyIndex=symbolIndex[ownershipCode];
const botColors=['#83b8aa','#bb9dc0','#9bb6cf','#d8b374','#ce958b'];
const firstMemberColor='#bed190';
const number=new Intl.NumberFormat('ko-KR');
const ownershipApi='./api/friends/ownership';

function useRoomLedger(code,week,day,generation){
  const [result,setResult]=useState(null),[retry,setRetry]=useState(0);
  const scope=JSON.stringify([code,generation]);
  const key=JSON.stringify([scope,week,day]);
  useEffect(()=>code?ownershipLedgerUpdates.subscribe(()=>setRetry(n=>n+1)):undefined,[code]);
  useEffect(()=>{
    if(!code)return;
    let active=true,timer;
    const controller=new AbortController();
    async function load(){
      try{
        const url=ownershipApi+(week===null?'':'?week='+week);
        const response=await roomFetch(url,{cache:'no-store',signal:controller.signal});
        if(!response.ok)throw new Error();
        const data=await response.json();
        if(active)setResult(previous=>({key,scope,data,victory:data.victory,
          chair:previous?.scope===scope&&previous.chair==='claimed'?'claimed':data.chair}));
      }catch{
        if(active)setResult(previous=>({
          ...(previous?.scope===scope?previous:null),key,scope,data:previous?.key===key?previous.data:null,error:true
        }));
      }
      if(active)timer=setTimeout(load,30_000);
    }
    void load();
    return ()=>{active=false;clearTimeout(timer);controller.abort();};
  },[key,retry]);
  async function claimChair(){
    const unavailable='회장 취임을 확인하지 못했어. 다시 시도해 줘.';
    try{
      const response=await roomFetch(ownershipApi,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'claim'}),
        signal:AbortSignal.timeout(8000),
      });
      const data=await response.json();
      if(!response.ok||data.chair!=='claimed')return data.error||unavailable;
      setResult(previous=>previous?.scope===scope?{...previous,chair:'claimed'}:previous);
      return '';
    }catch{return unavailable;}
  }
  const current=result?.scope===scope?result:null;
  return {response:current?.key===key?current:null,victory:current?.victory,chair:current?.chair,claimChair,reload:()=>setRetry(n=>n+1)};
}

function OwnershipRoster({owners,active,onSelect,week}){
  return <>
      <div className="ownership-columns"><span>{week}주차 주주 순위</span><span>보유 지분</span></div>
      <ol className="ownership-roster" aria-label="보유 지분 순위">
        {owners.map(p=><li key={p.id} data-own={p.own||undefined}>
          <button type="button" data-act="dismiss" aria-pressed={active?.id===p.id} disabled={!(p.shares>0)} onClick={()=>onSelect(p.id)}>
            <span className="ownership-rank" data-first={p.rank===1||undefined} aria-label={p.rank?p.rank+'위':'순위 없음'}>{p.rank??'–'}</span>
            <span className="ownership-portrait"><img src={friendAvatarSrc(p.avatar)} alt="" width="24" height="24"/><i style={{background:p.color}}/></span>
            <span className="ownership-member">{p.name}{p.own&&<small>나</small>}</span>
            <span className="ownership-amount"><b>{p.percent}</b>{p.shares!=null&&<small>{number.format(p.shares)}주</small>}</span>
          </button>
        </li>)}
      </ol>
  </>;
}

export function OwnershipGoalSheet({attachContent}){
  return <Sheet title="승리조건" theme="ownership-goal-sheet">
    <div ref={attachContent} className="ownership-goal-content"/>
  </Sheet>;
}

function OwnershipGoalContent({victory,chair,claimChair}){
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const threshold=ownershipControlPercent+'%';
  async function appoint(){
    setPending(true);
    setError('');
    setError(await claimChair());
    setPending(false);
  }
  return <>
    {victory&&<OwnershipVictory victory={victory}/>}
    <ul className="ownership-goal-rules">
      <li className="ownership-goal-rule">
        <h3>개인 지분</h3>
        <p>한 사람이 지분을 {threshold} 이상 모으면 승리해.</p>
        <div className="ownership-goal-graph ownership-goal-threshold" style={{'--ownership-threshold':threshold}}
          role="img" aria-label={'개인 지분의 승리 기준선은 '+threshold}>
          <div className="ownership-goal-track" aria-hidden="true"><span/><span/></div>
          <div className="ownership-goal-scale" aria-hidden="true"><span>0%</span><strong>{threshold}</strong><span>100%</span></div>
        </div>
      </li>
      <li className="ownership-goal-rule">
        <h3>전체 지분</h3>
        <p>발행 주식이 모두 모이면 최다 보유자가 승리해.</p>
        <div className="ownership-goal-graph ownership-goal-shares" role="img" aria-label="지분이 40%, 35%, 25%로 모두 모인 예시에서 40% 보유자가 승리">
          <div className="ownership-goal-track" aria-hidden="true"><span/><span/><span/></div>
          <div className="ownership-goal-scale" aria-hidden="true"><strong>40% 최다</strong><span>35%</span><span>25%</span></div>
        </div>
      </li>
    </ul>
    <div className="ownership-goal-action" aria-live="polite">
      <button type="button" className="ownership-goal-claim" disabled={chair!=='available'||pending} onClick={appoint}>
        <Icon name="trophy"/>{chair==='claimed'?'회장 취임 완료':pending?'취임 중…':'회장돼서 승리하기'}
      </button>
      {error&&<p>{error}</p>}
    </div>
  </>;
}

function OwnershipVictory({victory}){
  const {rule,winners,issued}=victory;
  return <section className="ownership-goal-result" aria-label="승리 결과">
    <header className="ownership-goal-result-heading">
      <Icon name="trophy"/>
      <h3>{winners.length>1?'공동 우승':'우승자'}</h3>
      <p>{rule==='majority'?'지분 '+ownershipControlPercent+'% 이상 확보':'발행 주식 전량 확보'}</p>
    </header>
    <ul>
      {winners.map(winner=><li key={winner.id}>
        <span>{winner.name}</span><strong>{holdingPercent(winner.shares,issued)}</strong>
      </li>)}
    </ul>
  </section>;
}

export function CompanyOwnershipPage({state,openDialog}){
  const [requested,setRequested]=useState(null);
  const [selection,setSelection]=useState(null);
  const [rosterHost,setRosterHost]=useState(null);
  const [goalHost,setGoalHost]=useState(null);
  const elevation=useRef(null);
  const room=getRoomSession(),multiplayer=room?.mode==='multiplayer';
  const {response,victory,chair,claimChair,reload}=useRoomLedger(room?.code,requested,state.day,state.resetId);
  const data=multiplayer?response?.data:null,ready=!multiplayer||Boolean(data);
  const opening=data?.openingDay??firstGameDay(state);
  const period=data?.period??ownershipWeek(opening,state.day,requested,state.phase==='closed');
  const selected=selection?.week===period.week?selection.id:null;
  let people=[],issued;
  if(ready){
    const minute=period.complete||state.phase==='closed'?1439:state.wallMinute??state.cursor*5;
    issued=issuedCompanyShares(stocks[companyIndex],{clockMode:state.clockMode,day:period.day,cursor:Math.floor(minute/5),phase:'open'});
    const members=data?.members??[{number:1,own:true,nickname:room?.nickname??'나'}];
    people=members.map(m=>{
      const local=m.own&&period.day>=firstGameDay(state);
      const shares=local?(period.day===state.day?state.holdings[companyIndex]:companySharesOnDay(companyHoldingHistory(state),period.day)):m.shares;
      return {id:'member-'+m.number,name:m.nickname,avatar:m.own?equippedAvatar(state):m.avatar,own:m.own,shares,
        color:m.number===1?firstMemberColor:'hsl('+Math.round((m.number*137.508)%360)+' 40% 68%)'};
    });
    people.push(...testFriends.map((friend,i)=>({id:friend.room,name:friend.name,avatar:friend.avatar,
      shares:botCompanyShares(friend,period.day,minute),color:botColors[i]})));
  }
  const {holders}=ready?ownershipDistribution(people,issued):{holders:[]};
  const owners=holders.map(p=>({...p,percent:p.shares==null?'미집계':holdingPercent(p.shares,issued)}));
  const own=owners.find(p=>p.own);
  const active=owners.find(p=>p.id===selected);
  const highlighted=active?.shares>0?active:null;
  const reading=highlighted??own;
  const stakeName=reading&&!reading.own?reading.name+' 지분':'내 지분';
  const description=highlighted?stakeName+' '+highlighted.percent:'전체 지분 분포';
  const ranges=ownershipWindowRanges(people,issued);
  function toggle(id){
    setSelection(id&&id!==highlighted?.id?{week:period.week,id}:null);
  }
  function changeWeek(week){
    setSelection(null);
    setRequested(week);
  }
  const status=multiplayer&&response?.error?<p className="ownership-load" role="status">지분 정보를 불러오지 못했어. <button type="button" onClick={reload}>다시 시도</button></p>:
    !ready&&<p className="ownership-load" role="status">지분을 불러오는 중…</p>;
  return <div className="ownership-page">
    <header className="ownership-heading">
      <button type="button" className="detail-back" aria-label="뒤로가기" data-act="ownership-back"><Icon name="down"/></button>
      <button type="button" className="ownership-roster-open" aria-haspopup="dialog" disabled={!ready}
        onClick={event=>openDialog('ownership-roster',event.currentTarget,setRosterHost)}><Icon name="receipt"/>주주 명부</button>
      <button type="button" className="ownership-goal-button" aria-haspopup="dialog"
        onClick={event=>openDialog('ownership-goal',event.currentTarget,setGoalHost)}><Icon name="trophy"/>승리조건</button>
    </header>
    <div ref={elevation} className="ownership-elevation" role="region" aria-label="빌딩 층별 지분" aria-busy={!ready} tabIndex={0}>
      <OwnershipTower scrollRef={elevation} ranges={ranges} selection={highlighted?.id} description={description}/>
    </div>
    <OwnershipCity scrollRef={elevation}/>
    <footer className="ownership-dock">
      {status}
      {victory&&<p className="ownership-winner" role="status"><Icon name="trophy"/>
        {victory.winners.length>1?'공동 우승 · '+victory.winners.length+'명':victory.winners[0].name+' 승리'}
      </p>}
      {ready&&<button type="button" className="ownership-stake" aria-pressed={Boolean(highlighted)}
        disabled={!(reading?.shares>0)} onClick={()=>toggle(highlighted?null:own?.id)}>
        <span><i style={{background:reading?.color??firstMemberColor}} aria-hidden="true"/>{stakeName}</span>
        <b>{reading?.percent??'0%'}</b>
      </button>}
      <div className="ownership-weeks" role="group" aria-label="주차 선택">
        <button type="button" aria-label="이전 주" disabled={!ready||period.week<=1} onClick={()=>changeWeek(period.week-1)}><Icon name="down"/></button>
        <strong aria-live="polite">{period.week}주차</strong>
        <button type="button" aria-label="다음 주" disabled={!ready||period.week>=period.latest} onClick={()=>changeWeek(period.week+1>=period.latest?null:period.week+1)}><Icon name="down"/></button>
      </div>
    </footer>
    {rosterHost&&createPortal(<>{status}{ready&&<OwnershipRoster owners={owners} active={highlighted} onSelect={toggle} week={period.week}/>}</>,rosterHost)}
    {goalHost&&createPortal(<OwnershipGoalContent victory={victory} chair={chair} claimChair={claimChair}/>,goalHost)}
  </div>;
}
