import React,{useCallback,useEffect,useReducer,useRef,useState} from 'react';
import {mentalFocusDailyLimit,mentalFocusHoldMs,mentalFocusStatus} from '../game/mental-rules.mjs';
import {playGameSound,prepareGameAudio} from '../game/game-audio.mjs';

function stopHold(hold){
  clearTimeout(hold.current?.finish);
  clearInterval(hold.current?.charge);
  hold.current=null;
}

export function MentalRecovery({state,onRecover}){
  const hold=useRef(null);
  const [phase,setPhase]=useState('idle');
  const [,refresh]=useReducer(value=>value+1,0);
  const {ready,remaining,gain,used,exhausted}=mentalFocusStatus(state);
  const cooling=!exhausted&&remaining>0;
  const cancel=useCallback(()=>{
    if(!hold.current)return;
    stopHold(hold);
    setPhase('idle');
  },[]);
  useEffect(()=>{
    if(!cooling)return;
    const interval=remaining<=60_000?1000:60_000;
    const timer=setTimeout(refresh,remaining%interval||interval);
    return ()=>clearTimeout(timer);
  },[cooling,remaining]);
  useEffect(()=>{if(!ready)cancel();},[ready,cancel]);
  useEffect(()=>{
    const onVisibility=()=>{if(document.hidden)cancel();};
    document.addEventListener('visibilitychange',onVisibility);
    window.addEventListener('blur',cancel);
    return ()=>{
      stopHold(hold);
      document.removeEventListener('visibilitychange',onVisibility);
      window.removeEventListener('blur',cancel);
    };
  },[cancel]);

  function start(input){
    if(!ready||phase!=='idle'||hold.current)return;
    prepareGameAudio();
    let step=0;
    playGameSound('focusCharge',step);
    hold.current={input,charge:setInterval(()=>playGameSound('focusCharge',++step),mentalFocusHoldMs/10),
      finish:setTimeout(async()=>{
        if(document.hidden){cancel();return;}
        stopHold(hold);
        setPhase('saving');
        try{await onRecover?.();}finally{setPhase('idle');}
      },mentalFocusHoldMs)};
    setPhase('holding');
  }
  const stopPointer=event=>{if(hold.current?.input===event.pointerId)cancel();};
  const minutes=Math.ceil(remaining/60_000);
  const wait=remaining<60_000?Math.ceil(remaining/1000)+'초':
    [minutes>=60&&Math.floor(minutes/60)+'시간',minutes%60&&minutes%60+'분'].filter(Boolean).join(' ');
  const points=Number(gain.toFixed(2));
  const hint=exhausted?'쉬었다가 내일 다시 해보자':cooling?'머리가 조금 맑아졌어.':!gain?'정신력이 가득 찼어.':
    ready?'3초 동안 누르면 정신력 '+points+'점이 회복돼.':'다음 날에 다시 힘을 줄 수 있어.';
  const holding=phase!=='idle'&&ready;
  const label=exhausted?'내일 다시 회복할 수 있어요':cooling?wait+' 남음':holding?'힘 주는 중...':'꾹 눌러 머리에 힘주기';
  return <>
    <div className="lab-keys">
      <button className="ui-control lab-test" type="button" data-act="character-test" aria-haspopup="dialog" aria-label="캐릭터 표정 미리보기">미리보기</button>
      <button className="ui-control lab-recover" type="button" disabled={!ready||phase==='saving'}
        data-holding={holding?'':undefined} data-cooldown={cooling?'':undefined}
        data-limit-reached={exhausted?'':undefined} aria-describedby="lab-recovery-hint"
        style={{'--lab-hold-duration':mentalFocusHoldMs+'ms'}}
        onPointerDown={event=>{
          if(event.button!==0||!event.isPrimary)return;
          event.preventDefault();
          event.currentTarget.focus({preventScroll:true});
          event.currentTarget.setPointerCapture(event.pointerId);
          start(event.pointerId);
        }}
        onPointerMove={event=>{
          if(hold.current?.input!==event.pointerId)return;
          const {left,right,top,bottom}=event.currentTarget.getBoundingClientRect();
          if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)cancel();
        }}
        onPointerUp={stopPointer} onPointerCancel={stopPointer} onLostPointerCapture={stopPointer}
        onKeyDown={event=>{
          if(event.key!==' '&&event.key!=='Enter')return;
          event.preventDefault();
          if(!event.repeat)start(event.key);
        }}
        onKeyUp={event=>{if(hold.current?.input===event.key){event.preventDefault();cancel();}}}
        onBlur={()=>{if(typeof hold.current?.input==='string')cancel();}}
        onContextMenu={event=>event.preventDefault()} onClick={event=>event.stopPropagation()}>
        {!exhausted&&!cooling&&!holding&&<i className="lab-cross" aria-hidden="true"/>}
        <span role={cooling?'timer':undefined}>{label}</span>
        <span className="lab-recover-count">({used}/{mentalFocusDailyLimit})</span>
      </button>
    </div>
    <p id="lab-recovery-hint" className="lab-remaining" role="status">{hint}</p>
  </>;
}
