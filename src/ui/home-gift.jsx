import {useEffect,useRef,useState} from 'react';
import {giftInterval,giftLifetime,homeGiftTiming,homeGiftRewards} from '../game/home-gift.mjs';
import {playGameSound} from '../game/game-audio.mjs';
import {fmtMoney} from '../game/world.mjs';
import {Icon,Sheet,TermHelp} from './controls.jsx';
import {MentalBrain} from './home-art.jsx';

const giftArt='/art/shop/gift-opening.svg';
const rewardLabels={cash:'원화',mental:'정신력 회복',glasses:'AI 안경'};
const percent=value=>value.toLocaleString('ko-KR',{maximumFractionDigits:2})+'%';
let announcedGiftAt;

export function HomeGift({gift}){
  const {startedAt,claimedAt}=gift??{};
  const [observedAt,setObservedAt]=useState(Date.now);
  useEffect(()=>{
    if(startedAt===undefined)return;
    let timer;
    function sync(){
      clearTimeout(timer);
      if(document.hidden){setObservedAt(0);return;}
      const now=Date.now();
      setObservedAt(now);
      const {nextChangeAt}=homeGiftTiming(startedAt,claimedAt,now);
      timer=setTimeout(sync,Math.min(giftInterval,nextChangeAt-now));
    }
    sync();
    document.addEventListener('visibilitychange',sync);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',sync);};
  },[startedAt,claimedAt]);
  const timing=homeGiftTiming(startedAt,claimedAt,observedAt);
  const visibleGiftAt=timing?.remaining?timing.opensAt:undefined;
  useEffect(()=>{
    if(visibleGiftAt===undefined||visibleGiftAt===announcedGiftAt||document.hidden)return;
    announcedGiftAt=visibleGiftAt;
    playGameSound('giftAppear');
  },[visibleGiftAt]);
  if(!timing?.remaining)return null;
  const {remaining,opensAt}=timing;
  const lowDelay=Math.max(0,remaining-giftLifetime*.4);
  return <button type="button" className="pov-gift" data-act="home-gift" data-id={opensAt} aria-label="선물 상자 열기" aria-haspopup="dialog">
    <svg className="gift-box-art" width="20" height="22" viewBox="0 0 20 22" shapeRendering="crispEdges" aria-hidden="true">
      <use href={giftArt+'#wrapped'}/>
    </svg>
    <span className="pov-gift-timer" key={remaining} aria-hidden="true"
      style={{'--gift-remaining':remaining+'ms','--gift-fill':remaining/giftLifetime,'--gift-low-delay':lowDelay+'ms'}}/>
  </button>;
}

const openingFrames=[
  {at:0,pose:'closed',sound:'giftArrive'},
  {at:135,pose:'left-gather',sound:'giftPull',pull:0},
  {at:205,pose:'left-draw'},
  {at:275,pose:'left-stretch'},
  {at:390,pose:'left-draw'},
  {at:445,pose:'left-gather'},
  {at:500,pose:'recoil'},
  {at:566,pose:'closed'},
  {at:620,pose:'right-gather',sound:'giftPull',pull:1},
  {at:685,pose:'right-draw'},
  {at:755,pose:'right-stretch'},
  {at:865,pose:'right-draw'},
  {at:925,pose:'right-gather'},
  {at:985,pose:'recoil'},
  {at:1045,pose:'closed'},
  {at:1095,pose:'up-gather',sound:'giftPull',pull:2},
  {at:1170,pose:'up-draw'},
  {at:1245,pose:'up-stretch'},
  {at:1370,pose:'seam-split',sound:'giftPaperRip'},
  {at:1450,pose:'opening'},
  {at:1530,pose:'open',light:true,sound:'giftReveal'},
];
const openingMs=1870;

function GiftOpening({frame}){
  return <div className="gift-opening" tabIndex={-1} role="status" aria-label="선물 상자 개봉 중">
    <svg className="gift-opening-art" width="52" height="72" viewBox="0 0 52 72" shapeRendering="crispEdges" aria-hidden="true">
      <use href={giftArt+'#'+frame.pose}/>
      {frame.light&&<use className="gift-opening-light" href={giftArt+'#light'}/>}
    </svg>
  </div>;
}

function GiftOdds(){
  const cash=homeGiftRewards.find(({kind})=>kind==='cash');
  return <>
    <span className="gift-odds" role="table" aria-label="선물 상자 보상 확률">
      <span className="gift-odds-head" role="row">
        <span role="columnheader">보상</span><span role="columnheader">지급량</span><span role="columnheader">확률</span>
      </span>
      {homeGiftRewards.map(({kind,chance,min,max})=>{
        const range=kind==='cash'?(min/10_000)+'만~'+(max/10_000)+'만 원':kind==='mental'?min+'~'+max+'%':min+'개';
        return <span key={kind} className="gift-odds-row" role="row">
          <span role="cell">{rewardLabels[kind]}</span><span role="cell">{range}</span><b role="cell">{chance}%</b>
        </span>;
      })}
    </span>
    <small className="gift-odds-unit">원화 {cash.step/10_000}만 원 단위</small>
  </>;
}

function GiftReward({reward}){
  const {kind,amount,recovered}=reward;
  const quantity=kind==='cash'?'+'+fmtMoney(amount):kind==='mental'?'+'+percent(recovered):amount+'개';
  return <div className="gift-reward" data-reward={kind}>
    <div className="gift-reward-mark" aria-hidden="true">
      {kind==='cash'?<Icon name="coin"/>:kind==='mental'?<MentalBrain value={100}/>:
        <img className="sprite" src="/art/shop/ai-glasses.webp" width="48" height="48" alt=""/>}
      <Icon name="spark" extra="gift-reward-glint"/>
    </div>
    <div className="gift-reward-copy">
      <h3>{rewardLabels[kind]}</h3>
      <strong>{quantity}</strong>
    </div>
  </div>;
}

export function HomeGiftSheet({reward}){
  const [frame,setFrame]=useState(openingFrames[0]);
  const confirm=useRef(null);
  const opened=frame===null;
  useEffect(()=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      setFrame(null);
      if(!document.hidden)playGameSound('giftReveal');
      return;
    }
    const startedAt=performance.now();
    let timer,currentIndex=-1;
    function advance(){
      const elapsed=performance.now()-startedAt;
      if(elapsed>=openingMs){setFrame(null);return;}
      const index=openingFrames.findLastIndex(({at})=>at<=elapsed);
      if(index!==currentIndex){
        currentIndex=index;
        const next=openingFrames[index];
        setFrame(next);
        if(next.sound&&!document.hidden)playGameSound(next.sound,next.pull);
      }
      const nextAt=openingFrames[index+1]?.at??openingMs;
      timer=setTimeout(advance,Math.ceil(nextAt-elapsed));
    }
    advance();
    return ()=>clearTimeout(timer);
  },[]);
  useEffect(()=>{
    if(opened)confirm.current.focus({preventScroll:true});
  },[opened]);
  if(!opened)return <GiftOpening frame={frame}/>;
  return <Sheet title="선물 상자" theme="home-gift-sheet"
    actions={<TermHelp label="보상 확률" iconOnly><GiftOdds/></TermHelp>}>
    <GiftReward reward={reward}/>
    <button ref={confirm} type="button" className="ui-control ui-primary gift-confirm" data-act="dismiss">확인</button>
  </Sheet>;
}
