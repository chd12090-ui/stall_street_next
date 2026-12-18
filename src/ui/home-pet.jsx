import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {friendAvatars} from '../game/friend-avatar.mjs';
import {playPetReactionAudio,preparePetReactionAudio,stopPetReactionAudio} from '../game/game-audio.mjs';
import {homeCharacterSrc} from '../game/player-character.mjs';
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

const tailFrames=[
  {curlOffset:0},{curlOffset:-1},{curlOffset:1},{shape:'pull'},{shape:'tuck'},
  {shape:'tuck',grip:[5,2],reveal:4},
  {shape:'pull',grip:[10,-2],reveal:8},
  {shape:'hold',grip:[12,-7],reveal:14},
];
const tailCell=36;

export function HomePetTail({duration}){
  return <g className="home-pet-tail" transform="translate(44 123) scale(-4 4)"
    color="var(--pet-fur,#DBB27E)" style={{'--tail-time':duration+'ms'}} aria-hidden="true">
    <svg x="-5" y="-20" width={tailCell} height="30" viewBox={`-5 -20 ${tailCell} 30`} overflow="hidden">
      <g className="home-pet-tail-strip">{tailFrames.map(({curlOffset,shape,grip,reveal},index)=>
        <g key={index} transform={`translate(${index*tailCell} 0)`}>
          {curlOffset===undefined?<use href={art+'#tail-'+shape}/>:
            <use href={homeCharacterSrc+'#reading-curl'} transform={`translate(10 ${curlOffset-30.75}) scale(-1 1)`}/>}
          {grip&&<g transform={`translate(${grip.join(' ')})`}>
            <svg x="-3" y="-10" width={reveal} height="14" viewBox={`-3 -10 ${reveal} 14`} overflow="hidden">
              <use href={art+'#tail-pistol'}/>
            </svg>
            <use href={art+'#tail-tip'}/>
          </g>}
        </g>)}</g>
    </svg>
  </g>;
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
    // Project the gap beside the desk into the sprite's own pixel grid.
    function measure(){
      const matrix=foot.getScreenCTM();
      if(!matrix?.a||!matrix.d)return;
      const bounds=stage.getBoundingClientRect();
      const exit=new DOMPoint(bounds.left+bounds.width*.30,bounds.bottom).matrixTransform(matrix.inverse());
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
      style={{'--floor':'22px','--hop':'-3px','--travel-time':durations[phase]+'ms'}}>
      <path fill="#36493D" opacity=".22" d="M-9 0h3v-1H6v1h4v1H6v1H-6V1h-3z"/>
      <g className="pov-cat-art" transform="translate(-14 -25)">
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
  if(phase==='notice'||phase==='recover')return <g style={{'--shift-time':durations[phase]+'ms'}}>
    <HomePoseArt pose={pose} avatar={avatar}>{children}</HomePoseArt>
  </g>;
  return phase==='peek'?null:<Walker key={phase} pose={pose} phase={phase}/>;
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
      <svg className="pov-cat-art" viewBox="0 0 32 60" shapeRendering="crispEdges" aria-hidden="true"><use href={art+'#near-face'}/></svg>
    </div>
  </div>,stage);
}
