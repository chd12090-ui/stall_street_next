import React, {memo,useEffect,useRef} from 'react';
import {characterPose,playerPoseSrc} from '../game/player-character.mjs';
import {mouseFrameSize,mouseAtlasColumns,mouseFrames,mouseCatchDurations} from '../game/stall-mouse-frames.mjs';
import {stallMouseInterval} from '../game/stall-mouse.mjs';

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
const [mouseWidth,mouseHeight]=mouseFrameSize;
const catchableLength=mouseFrames.slice(0,mouseFrames.findLastIndex(([,x])=>x!==undefined)+1)
  .reduce((duration,[ms])=>duration+ms,0);

export function StallMouse({availableAt,onCatch}) {
  const scene=useRef(null),art=useRef(null),target=useRef(null),catchMouse=useRef(null);
  const available=useRef(availableAt);
  // Crediting a catch advances the cooldown while its reaction is still on screen.
  useEffect(()=>{available.current=availableAt;},[availableAt]);
  useEffect(()=>{
    const sprite=scene.current,button=target.current;
    const context=art.current.getContext('2d');
    if(!context||!onCatch)return;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer,frameTimer,atlas;
    function release(){
      clearTimeout(frameTimer);
      sprite.hidden=true;
      button.hidden=true;
      if(atlas)atlas.onload=atlas.onerror=null;
      atlas=null;
      catchMouse.current=null;
    }
    function visit(){
      if(Date.now()<Math.max(available.current,nextMouseVisitAt)){schedule();return;}
      const image=atlas=new Image();
      image.onload=()=>{
        const visitAt=Date.now(),started=performance.now();
        const closesAt=started+catchableLength;
        nextMouseVisitAt=visitAt+stallMouseInterval;
        schedule();
        let index=0,changeAt=started+mouseFrames[0][0];
        sprite.hidden=false;
        button.disabled=false;
        function drawFrame(frame,x=0,y=0){
          context.clearRect(0,0,mouseWidth,mouseHeight);
          context.drawImage(image,frame%mouseAtlasColumns*mouseWidth,Math.floor(frame/mouseAtlasColumns)*mouseHeight,
            mouseWidth,mouseHeight,x,y,mouseWidth,mouseHeight);
        }
        function showCatch(pose,x,y){
          drawFrame(mouseFrames.length+pose,x-mouseWidth/2,y-mouseHeight/2);
          frameTimer=setTimeout(()=>{
            if(pose+1<mouseCatchDurations.length)showCatch(pose+1,x,y);
            else release();
          },mouseCatchDurations[pose]);
        }
        catchMouse.current=async()=>{
          if(button.hidden||button.disabled||performance.now()>=closesAt)return;
          button.disabled=true;
          clearTimeout(frameTimer);
          const [,x,y]=mouseFrames[index];
          let caught=false;
          try{
            caught=await onCatch(visitAt);
          }finally{
            if(atlas===image){
              if(caught){
                button.hidden=true;
                catchMouse.current=null;
                showCatch(0,x,y);
              }else{
                button.disabled=false;
                paint();
              }
            }
          }
        };
        function paint(){
          const now=performance.now();
          while(now>=changeAt){
            if(++index===mouseFrames.length){release();return;}
            changeAt+=mouseFrames[index][0];
          }
          const [,x,y]=mouseFrames[index];
          drawFrame(index);
          button.hidden=x===undefined;
          if(!button.hidden){
            button.style.left=x/mouseWidth*100+'%';
            button.style.top=y/mouseHeight*100+'%';
          }
          frameTimer=setTimeout(paint,Math.ceil(changeAt-now));
        }
        paint();
      };
      image.onerror=()=>{
        release();
        nextMouseVisitAt=Date.now()+stallMouseInterval;
        schedule();
      };
      image.src='/art/pixel/stall-mouse.webp?v=catch2';
    }
    function schedule(){
      clearTimeout(timer);
      if(document.hidden||motion.matches){release();return;}
      timer=setTimeout(visit,Math.max(5_000,Math.max(available.current,nextMouseVisitAt)-Date.now()));
    }
    schedule();
    document.addEventListener('visibilitychange',schedule);
    motion.addEventListener('change',schedule);
    return ()=>{
      clearTimeout(timer);
      release();
      document.removeEventListener('visibilitychange',schedule);
      motion.removeEventListener('change',schedule);
    };
  },[onCatch]);
  return <div ref={scene} className="pov-stall-mouse" hidden>
    <canvas ref={art} width={mouseWidth} height={mouseHeight} aria-hidden="true"/>
    <button type="button" className="pov-mouse-target" ref={target} aria-label="쥐 잡기" hidden
      onClick={()=>void catchMouse.current?.().catch(()=>{})}/>
  </div>;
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

export function StallIllustration({avatar=0}) {
  return <div className="room-illustration">
    <div className="room-scene">
      <img className="room-set" src="/art/player/landing-stall.webp?v=109970b1" width="1728" height="1098"
        alt="반쯤 닫힌 화장실 칸의 문틈으로 휴지를 들고 우는 고양이가 보인다. 옆 칸 문에는 ‘근무시간 중 주식 금지’ 공고가 붙어 있다." />
      <div className="room-seat">
        <svg className="room-cat-shadow" viewBox="0 0 220 172" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
          <path fill="#40584b" opacity=".30" d="M5 145H15V142H77V145H96V148H106V153H94V157H19V154H6V151H1V148H5Z"/>
        </svg>
        <svg className="room-mascot" viewBox="0 0 220 172" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
          <use href={playerPoseSrc('4',avatar)+'#cat'}/><use href={playerPoseSrc('4',avatar)+'#wipe'}/>
        </svg>
      </div>
      <img className="room-door" src="/art/player/landing-stall-door.webp?v=e06c9448" width="162" height="324" alt="" />
    </div>
  </div>;
}

