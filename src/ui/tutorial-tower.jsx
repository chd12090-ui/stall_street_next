import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ownershipControlPercent,ownershipWindows} from '../game/company-ownership.mjs';
import {playGameSound,stopTutorialLightAudio} from '../game/game-audio.mjs';
import {OwnershipCity} from './ownership-city.jsx';
import {OwnershipTower} from './ownership-tower.jsx';
import {TutorialMascot} from './tutorial-mascot.jsx';

const lightColor='#efcf91';

function followLights(viewport,{bottom,facade,lights}){
  viewport.scrollTop=bottom-Math.max(0,lights-1)*facade/ownershipWindows;
}

function TutorialTower({lights}){
  const scene=useRef(null);
  const camera=useRef({bottom:0,facade:0,lights:0});
  const count=Math.max(0,Math.min(ownershipWindows,Math.trunc(lights)));
  const ranges=useMemo(()=>count>0?[{id:'tutorial',color:lightColor,start:0,end:count}]:[],[count]);
  const percent=Math.floor(count*100/ownershipWindows);
  const first=count===1;
  const progress=count>0&&percent===0?count+'칸':percent+'%';
  useLayoutEffect(()=>{
    const viewport=scene.current,glass=viewport.querySelector('.tower-windows'),street=viewport.querySelector('.tower-entrance');
    function resize(){
      const view=camera.current;
      const height=viewport.clientHeight;
      // In short windows, keep the first floor visible and let the road extend below the frame.
      const extraRoad=Math.max(0,street.clientHeight+76-height);
      view.bottom=Math.max(0,viewport.scrollHeight-height-extraRoad);
      view.facade=glass.clientHeight;
      followLights(viewport,view);
    }
    resize();
    const observer=new ResizeObserver(resize);
    observer.observe(viewport);
    observer.observe(glass);
    return ()=>observer.disconnect();
  },[]);
  useLayoutEffect(()=>{
    camera.current.lights=count;
    followLights(scene.current,camera.current);
  },[count]);
  return <div className="training-tower" data-lights={count} data-first-light={first||undefined}>
    <div className="training-tower-viewport" ref={scene}>
      <OwnershipTower ranges={ranges} selection={null} scrollRef={scene} wideStreet
        description={'변투지주 · '+(first?'첫 창문 점등':'점등 '+progress)}/>
    </div>
    <OwnershipCity scrollRef={scene}/>
    <div className="training-tower-readout" aria-hidden="true">
      <span>변투지주</span>
      <strong>{progress}</strong>
    </div>
  </div>;
}

const controlLights=Math.ceil(ownershipWindows*ownershipControlPercent/100);
const firstLightDelay=280;
const firstLightHold=2150;
const fillDuration=3800;

export function TutorialOwnership({reward,canReward,onAdvance,onFinish,sound}){
  const [lights,setLights]=useState(()=>reward?controlLights:0);
  const soundEnabled=useRef(sound);
  useEffect(()=>{
    soundEnabled.current=sound;
    if(!sound)stopTutorialLightAudio();
  },[sound]);
  useEffect(()=>{
    if(reward)return;
    let frame;
    function cue(name, detail){
      if(soundEnabled.current)playGameSound(name,detail);
    }
    function finishLights(){
      setLights(controlLights);
      cue('tutorialLight',true);
    }
    const first=setTimeout(()=>{
      setLights(1);
      cue('tutorialLight');
    },firstLightDelay);
    const sweep=setTimeout(()=>{
      if(matchMedia('(prefers-reduced-motion: reduce)').matches){
        finishLights();
        return;
      }
      const start=performance.now();
      let rollStep=0,nextNoteAt=start;
      function lightWindows(now){
        const progress=Math.max(0,(now-start)/fillDuration);
        if(progress>=1){finishLights();return;}
        const lit=1+Math.floor((controlLights-1)*progress**2.5);
        setLights(lit);
        if(lit>1&&now>=nextNoteAt){
          cue('tutorialLightRoll',{step:rollStep++,progress});
          nextNoteAt=now+132-82*progress;
        }
        frame=requestAnimationFrame(lightWindows);
      }
      frame=requestAnimationFrame(lightWindows);
    },firstLightDelay+firstLightHold);
    function stopWhenHidden(){
      if(document.hidden)stopTutorialLightAudio();
    }
    document.addEventListener('visibilitychange',stopWhenHidden);
    return ()=>{
      clearTimeout(first);
      clearTimeout(sweep);
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange',stopWhenHidden);
      stopTutorialLightAudio();
    };
  },[reward]);
  const complete=lights===controlLights;
  return <section className="training-ownership" aria-label="변투지주 지분">
    <TutorialTower lights={lights}/>
    <div className="training-ownership-guide">
      {reward?<TutorialMascot mood="success" overlay={false}
        title="주인의식을 가지라는 의미에서 변투지주 주식을 하나 줄게."
        action="이해했어" actionSound="tutorialWelcome" onAction={onFinish}>
        거래소에서 확인할 수 있어.
      </TutorialMascot>:lights>0&&<TutorialMascot mood={complete?'celebrate':'success'} overlay={false}
        title={complete?'변투지주 지분 '+ownershipControlPercent+'%를 모으면 회장이 되고 우승할 수 있어.':'첫 불을 켰네'}
        action={complete?(canReward?'다음':'이해했어'):undefined} actionSound={canReward?undefined:'tutorialWelcome'}
        onAction={canReward?onAdvance:onFinish}>
        {!complete&&'지분을 '+ownershipControlPercent+'%까지 모아볼게.'}
      </TutorialMascot>}
    </div>
  </section>;
}
