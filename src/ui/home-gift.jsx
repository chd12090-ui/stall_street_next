import {useEffect,useRef,useState} from 'react';
import {giftInterval,giftLifetime,homeGiftTiming} from '../game/home-gift.mjs';
import {playGameSound} from '../game/game-audio.mjs';
import {Sheet} from './controls.jsx';

const rewardArt='/art/shop/ai-glasses.webp';
const giftArt='/art/shop/gift-opening.svg';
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

export function HomeGiftSheet(){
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
  return <Sheet title="선물 상자" theme="home-gift-sheet">
    <div className="gift-reveal-stage" aria-hidden="true">
      <div className="gift-reveal-reward">
        <img className="sprite" src={rewardArt} width="64" height="64" alt=""/>
      </div>
    </div>
    <div className="gift-reveal-copy">
      <h3>AI 안경</h3><p>거래소 종목 화면에서 한 번 쓸 수 있어.</p>
    </div>
    <button ref={confirm} type="button" className="ui-control ui-primary gift-confirm" data-act="dismiss">확인</button>
  </Sheet>;
}
