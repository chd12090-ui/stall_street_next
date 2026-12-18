import React, {memo,useEffect,useRef} from 'react';
import {characterPose,homeCharacterSrc} from '../game/player-character.mjs';
import {mouseFrameSize,mouseAtlasColumns,mouseFrames,mouseCatchDurations} from '../game/stall-mouse-frames.mjs';
import {stallMouseInterval} from '../game/stall-mouse.mjs';

const poseFrames={
  1:['home-proud','home-chin','home-lift','home-adjust','home-glint'],
  2:['home-hold','home-blink','home-watch','home-reach','home-tap'],
  3:['home-numb','home-glance','home-droop'],
  4:['home-sob','home-sniff','home-dab'],
  5:['home-tense','home-tremble-left','home-tremble-right'],
  6:['home-glare','home-bristle','home-hiss'],
};

export function HomeDeskLighting(){
  return <svg className="pov-light-filters" width="0" height="0" aria-hidden="true" focusable="false">
    <defs>
      <filter id="home-desk-light" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="
          .97 .012 .008 0 .01
          .016 .94 .016 0 .013
          .015 .034 .91 0 .024
          0 0 0 1 0"/>
      </filter>
    </defs>
  </svg>;
}

export function HomePoseArt({pose,avatar,tail,children}){
  return <g className="pov-pet-body" style={{'--cat-support':`${pose.support[0]}px ${pose.support[1]}px`}} data-home-pet-coat={avatar}>
    {tail}
    <svg width={pose.width} height={pose.height} viewBox={`0 0 ${pose.width} ${pose.height}`}
      overflow="hidden" shapeRendering="crispEdges" aria-hidden="true">
      <g className="home-cat-frames">{poseFrames[pose.id].map((id,index)=>
        <use key={id} x={index*pose.width} href={homeCharacterSrc+'#'+id}/>)}</g>
    </svg>
    {children}
  </g>;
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
    {Array.from({length:segments},(_,index)=><rect key={index} x={index*4} width="2" height="18" fill={index<filledSegments?'currentColor':'#4c4556'}/>)}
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
          <g data-home-pet-coat={avatar} transform="translate(116 22) scale(-3.65 3.65)">
            <use href={homeCharacterSrc+'#reading-curl'}/>
            <use href={homeCharacterSrc+'#reading-body'}/>
            <use href={homeCharacterSrc+'#reading-head'}/>
            <use href={homeCharacterSrc+'#reading-whites'}/>
            <use href={homeCharacterSrc+'#reading-pupils'}/>
            <path fill="#fffaf1" d="M18 15h2v2h-2z M28 16h1v1h-1z"/>
            <path fill="#8bc1ca" d="M14 20h5v2h-2v2h-1v2h-1v-4h-1z M26 20h4v3h-2v-2h-2z"/>
            <path fill="#df8993" d="M21 22h4v1h1v2h-1v1h-4v-1h-1v-2h1z"/>
            <path fill="#592f43" d="M21 23h4v1h-4z"/>
            <g data-part="tissue">
              <path fill="#e6e2c5" d="M26 20h5v1h1v3h-1v3h-2v2h2v4h-6v-1h-1v-2h2v-3h1v-3h-1z"/>
              <path fill="#bbbda8" d="M27 21h2v2h-2z M29 28h2v2h-2z M25 31h3v1h-3z"/>
              <path fill="var(--pet-fur)" d="M17 26h5v-1h3v-1h3v1h1v3h-2v1h-6v1h-4z"/>
              <path fill="var(--pet-ear,#d49097)" d="M27 25h1v1h-1z M27 27h1v1h-1z"/>
            </g>
          </g>
        </svg>
      </div>
      <img className="room-door" src="/art/player/landing-stall-door.webp?v=e06c9448" width="162" height="324" alt="" />
    </div>
  </div>;
}

