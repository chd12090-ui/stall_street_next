import React, {memo,useEffect,useRef,useState} from 'react';
import {characterPose,playerPoseSrc} from '../game/player-character.mjs';

const poseFrames={
  1:['home-proud','home-chin','home-lift','home-adjust','home-glint'],
  2:['home-hold','home-blink','home-watch','home-reach','home-tap'],
  3:['cat','home-glance','home-droop'],
  4:['home-sob','home-sniff','home-dab'],
  5:['home-tense','home-tremble-left','home-tremble-right'],
  6:['cat','home-bristle','home-hiss'],
};

export function HomePoseArt({pose,avatar,tail,children}){
  const url=playerPoseSrc(pose.id,avatar);
  const tailCrossesLegs=pose.id==='6';
  return <>
    <use href={url+'#'+(pose.fixture??'fixture')}/>
    <g className="pov-pet-body" style={{'--cat-support':`${pose.support[0]}px ${pose.support[1]}px`}}>
      {!tailCrossesLegs&&tail}
      {/* Held props share the cat's frames. The fixture has its own layer. */}
      <svg width={pose.width} height={pose.height} viewBox={`0 0 ${pose.width} ${pose.height}`}
        overflow="hidden" shapeRendering="crispEdges" aria-hidden="true">
        <g className="home-cat-frames">{poseFrames[pose.id].map((id,index)=>
          <use key={id} x={index*pose.width} href={url+'#'+id}/>)}</g>
      </svg>
      {tailCrossesLegs&&tail}
      {children}
    </g>
    {pose.phoneOnSeat&&<use href={url+'#phone'}/>}
  </>;
}

export const PixelArt=memo(function PixelArt({id,className='',alt='',width,height,eager=false,animated=true}) {
  const path='/art/pixel/'+id;
  const image=<img className={className} src={path+'.webp'} width={width} height={height} alt={alt}
    decoding="async" draggable={false} fetchPriority={eager?'high':undefined} loading={eager?undefined:'lazy'}/>;
  return animated?<picture className="pixel-art">
    <source media="(prefers-reduced-motion: reduce)" srcSet={path+'-still.webp'}/>
    {image}
  </picture>:image;
});

// Switching between home and the workshop shares the same real-time cooldown.
let nextMouseVisitAt=0;
export function StallMouse() {
  const sprite=useRef(null);
  useEffect(()=>{
    const image=sprite.current;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer,releaseTimer;
    function release() {
      clearTimeout(releaseTimer);
      image.hidden=true;
      image.removeAttribute('src');
    }
    function releaseAfterVisit() {
      // Release the decoded frames after the floor visit ends.
      clearTimeout(releaseTimer);
      releaseTimer=setTimeout(release,5_000);
    }
    function visit() {
      image.src='/art/pixel/stall-mouse.webp?floor';
      image.hidden=false;
      nextMouseVisitAt=performance.now()+90_000;
      schedule();
    }
    function schedule() {
      clearTimeout(timer);
      if(document.hidden || motion.matches){
        release();
        return;
      }
      timer=setTimeout(visit,Math.max(5_000,nextMouseVisitAt-performance.now()));
    }
    image.addEventListener('load',releaseAfterVisit);
    image.addEventListener('error',release);
    schedule();
    document.addEventListener('visibilitychange',schedule);
    motion.addEventListener('change',schedule);
    return ()=>{
      clearTimeout(timer);
      clearTimeout(releaseTimer);
      image.removeEventListener('load',releaseAfterVisit);
      image.removeEventListener('error',release);
      document.removeEventListener('visibilitychange',schedule);
      motion.removeEventListener('change',schedule);
    };
  },[]);
  return <img ref={sprite} className="pov-stall-mouse" width="72" height="36" alt="" draggable={false} hidden/>;
}

export function MentalBrain({value}) {
  const pose=characterPose(value);
  return <i className="mental-brain" data-brain-stage={pose.brainStage??pose.id} aria-hidden="true"/>;
}

export function MentalGauge({value,className}) {
  const segments=15,width=segments*4-2,filledSegments=Math.round(value*segments/100);
  return <svg className={className} width={width} height="18" viewBox={`0 0 ${width} 18`} shapeRendering="crispEdges" aria-hidden="true">
    {Array.from({length:segments},(_,index)=><rect key={index} x={index*4} width="2" height="18" fill={index<filledSegments?'currentColor':'#3f513f'}/>)}
  </svg>;
}

export function StallIllustration({interactive=false,avatar=0}) {
  const [checking, setChecking] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  function checkPrice() {
    clearTimeout(timer.current);
    setChecking(true);
    timer.current = setTimeout(() => setChecking(false), 1100);
  }
  return <div className="room-illustration" data-checking={interactive && checking ? '' : undefined}>
    <div className="room-scene">
      <img className="room-set" src="/art/player/landing-stall.webp" width="1728" height="1098"
        alt="반쯤 닫힌 화장실 칸의 문틈으로 휴지를 들고 우는 고양이가 보인다. 옆 칸 문에는 ‘근무시간 중 주식 금지’ 공고가 붙어 있다." />
      <div className="room-seat">
        <svg className="room-cat-shadow" viewBox="0 0 220 172" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
          <path fill="#40584b" opacity=".30" d="M5 145H15V142H77V145H96V148H106V153H94V157H19V154H6V151H1V148H5Z"/>
        </svg>
        <svg className="room-mascot" viewBox="0 0 220 172" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
          <use href={playerPoseSrc('4',avatar)+'#cat'}/><use href={playerPoseSrc('4',avatar)+'#wipe'}/>
        </svg>
        {interactive && <>
          <svg className="room-mascot room-smug" viewBox="0 0 140 172" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
            <use href={playerPoseSrc('1',avatar)+'#cat'}/><use href={playerPoseSrc('1',avatar)+'#phone'}/>
          </svg>
          <button type="button" className="room-check-price" aria-label="고양이와 몰래 시세 확인하기" onClick={checkPrice}/>
          <span className="sr-only" role="status">{checking ? '고양이가 몰래 시세를 확인하고 선글라스를 썼어.' : ''}</span>
        </>}
      </div>
      <img className="room-door" src="/art/player/landing-stall-door.webp" width="162" height="324" alt="" />
    </div>
  </div>;
}

