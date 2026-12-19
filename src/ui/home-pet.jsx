import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {friendAvatars} from '../game/friend-avatar.mjs';
import {playerPoseSrc} from '../game/player-character.mjs';
import {playPetReactionAudio,preparePetReactionAudio,stopPetReactionAudio} from '../game/game-audio.mjs';
import {HomePoseArt} from './home-art.jsx';

const art='/art/player/home-pet.svg';
const durations={tail:2300,notice:320,gather:180,leave:1850,peek:4650,return:1650,settle:180,recover:280};
const visit=['notice','gather','leave','peek','return','settle','recover'];
// Start the sniff just before the ears clear the dock at the beginning of the peek.
const soundTiming={tail:{moving:.33,still:.18},peek:{moving:.10,still:0}};

export function useHomePetReaction(sprite){
  const [reaction,setReaction]=useState(null);
  useEffect(()=>{
    const stage=sprite.current,motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const image=new Image();
    image.src=art;
    preparePetReactionAudio();
    let timer,sequenceId=0;
    function reset(){clearTimeout(timer);stopPetReactionAudio();setReaction(null);}
    function react(event){
      if(document.hidden)return;
      clearTimeout(timer);
      preparePetReactionAudio();
      const id=++sequenceId;
      const sequence=event.detail==='visit'?(motion.matches?['peek']:visit):['tail'];
      function play(index){
        const phase=sequence[index];
        if(!phase){reset();return;}
        const duration=motion.matches?(phase==='tail'?1150:1100):durations[phase];
        setReaction({id,phase,duration});
        const cue=soundTiming[phase];
        if(cue)void playPetReactionAudio(phase,duration*(motion.matches?cue.still:cue.moving),duration);
        else stopPetReactionAudio();
        timer=setTimeout(()=>play(index+1),duration);
      }
      play(0);
    }
    function visibility(){if(document.hidden)reset();}
    stage.addEventListener('home-pet-reaction',react);
    document.addEventListener('visibilitychange',visibility);
    motion.addEventListener('change',reset);
    return ()=>{
      clearTimeout(timer);
      stopPetReactionAudio();
      stage.removeEventListener('home-pet-reaction',react);
      document.removeEventListener('visibilitychange',visibility);
      motion.removeEventListener('change',reset);
    };
  },[sprite]);
  return reaction;
}

// Each mount sits on the pose's native pixel grid. The arched cat's tail hangs down to its feet.
const tailMounts={
  1:[76,124],2:[80,124],3:[92,110],4:[58,138],5:[24,130,-90],6:[10,126],
};
const tailFrames=[
  {shape:'rest'},{shape:'in'},{shape:'out'},{shape:'pull'},{shape:'tuck'},
  {shape:'tuck',grip:[5,2],reveal:4},
  {shape:'pull',grip:[10,-2],reveal:8},
  {shape:'hold',grip:[12,-7],reveal:14},
];
const tailCell=36;

export function HomePetTail({pose,duration}){
  const [x,y,angle=0]=tailMounts[pose.id];
  const tabbyBase=pose.id==='1'?'#C3986B':'#DBB27E';
  return <g className="home-pet-tail" transform={`translate(${x} ${y}) scale(4) rotate(${angle})`}
    color={`var(--pet-fur, ${tabbyBase})`} style={{'--tail-time':duration+'ms'}} aria-hidden="true">
    {pose.id==='6'&&<use href={art+'#tail-hanging-base'}/>}
    <svg x="-5" y="-20" width={tailCell} height="30" viewBox={`-5 -20 ${tailCell} 30`} overflow="hidden">
      <g className="home-pet-tail-strip">{tailFrames.map(({shape,grip,reveal},index)=>
        <g key={index} transform={`translate(${index*tailCell} 0)`}>
          <use href={art+'#tail-'+shape}/>
          {grip&&<g transform={`translate(${grip.join(' ')}) rotate(${-angle})`}>
            <svg x="-3" y="-10" width={reveal} height="14" viewBox={`-3 -10 ${reveal} 14`} overflow="hidden">
              <use href={art+'#tail-pistol'}/>
            </svg>
            <use href={art+'#tail-tip'}/>
          </g>}
        </g>)}</g>
    </svg>
  </g>;
}

function EmptyFixture({pose,url}){
  return <>
    <g fill="#36493D" opacity=".34"><use href={url+'#pedestal-cast'}/>
      {!pose.seated&&<use href={url+'#phone-shadow'}/>}</g>
    <use href={url+'#porcelain'}/>
    <use href={url+(pose.seated?'#phone':'#dropped-phone')}/>
  </>;
}

const footFrames=['feet-a','feet-b','feet-c','feet-d'];
const strideWidth=27;

function Walker({pose,phase}){
  const anchor=useRef(null);
  const walking=phase==='leave'||phase==='return';
  const returning=phase==='return'||phase==='settle';
  useLayoutEffect(()=>{
    if(!walking)return;
    const foot=anchor.current,stage=foot.closest('.pov-stage');
    // Project the foreground doorway into the pose's own pixel grid, including the home camera zoom.
    function measure(){
      const matrix=foot.getScreenCTM();
      if(!matrix?.a||!matrix.d)return;
      const bounds=stage.getBoundingClientRect();
      const exit=new DOMPoint(bounds.left+bounds.width*.67,bounds.bottom).matrixTransform(matrix.inverse());
      foot.style.setProperty('--walk-x',exit.x+'px');
      // The whole head and tail must clear the lower edge before the close-up starts.
      foot.style.setProperty('--walk-y',(exit.y+34)+'px');
    }
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(stage.closest('#screen'));
    return ()=>observer.disconnect();
  },[walking,pose]);
  const body=art+(returning?'#back-cat':'#front-cat');
  return <g ref={anchor} transform={`translate(${pose.support.join(' ')}) scale(4)`}>
    <g className={walking?'home-pet-travel':undefined} data-return={phase==='return'||undefined}
      style={{'--floor':pose.seated?'17px':'0px','--hop':pose.seated?'-4px':'0px','--travel-time':durations[phase]+'ms'}}>
      <path fill="#36493D" opacity=".22" d="M-9 0h3v-1H6v1h4v1H6v1H-6V1h-3z"/>
      <g transform="translate(-14 -25)">
        {walking?<>
          <svg width={strideWidth} height="26" viewBox="0 0 27 26" overflow="hidden">
            <g className="home-pet-strides">{footFrames.map((id,index)=>
              <use key={id} x={index*strideWidth} href={art+'#'+id}/>)}</g>
          </svg>
          <use className="home-pet-walk-body" href={body}/>
        </>:<g transform="translate(0 5) scale(1 .8)"><use href={art+'#feet-b'}/><use href={body}/></g>}
      </g>
    </g>
  </g>;
}

export function HomePetScene({pose,avatar,phase,children}){
  const url=playerPoseSrc(pose.id,avatar);
  if(phase==='notice'||phase==='recover')return <g style={{'--shift-time':durations[phase]+'ms'}}>
    <HomePoseArt pose={pose} avatar={avatar}>{children}</HomePoseArt>
  </g>;
  return <><EmptyFixture pose={pose} url={url}/>{phase!=='peek'&&<Walker key={phase} pose={pose} phase={phase}/>}</>;
}

export function HomePetCloseUp({stage,avatar}){
  const layer=useRef(null);
  useLayoutEffect(()=>{
    if(!stage)return;
    const scene=layer.current,screen=stage.closest('#screen');
    const dock=stage.querySelector('.pov-dock'),hud=stage.querySelector('.pov-bathroom-hud');
    function frameFace(){
      const bounds=scene.getBoundingClientRect(),unit=bounds.width/32;
      const viewport=screen.getBoundingClientRect();
      const dockTop=Math.min(dock.getBoundingClientRect().top,viewport.bottom,bounds.bottom)-bounds.top;
      const hudBottom=Math.max(hud.getBoundingClientRect().bottom,viewport.top)-bounds.top;
      // Keep the nose in the open play area; first only the ears clear the dock.
      const faceTop=(hudBottom+dockTop)/2 - 17*unit;
      scene.style.setProperty('--face-top',faceTop+'px');
      scene.style.setProperty('--ear-peek',(dockTop-faceTop-4*unit)+'px');
    }
    frameFace();
    const observer=new ResizeObserver(frameFace);
    for(const element of [scene,screen,dock,hud])observer.observe(element);
    screen.addEventListener('scroll',frameFace,{passive:true});
    return ()=>{observer.disconnect();screen.removeEventListener('scroll',frameFace);};
  },[stage]);
  if(!stage)return null;
  return createPortal(<div ref={layer} className="home-pet-peek" data-home-pet-coat={avatar} role="img"
    aria-label={friendAvatars[avatar]+'이 아래에서 귀를 빼꼼 내민 뒤 얼굴을 가까이 들이민다.'}>
    <div className="home-pet-peek-rise" style={{'--peek-time':durations.peek+'ms'}}>
      <svg viewBox="0 0 32 60" shapeRendering="crispEdges" aria-hidden="true"><use href={art+'#near-face'}/></svg>
    </div>
  </div>,stage);
}
