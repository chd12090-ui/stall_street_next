import {useId,useLayoutEffect,useRef} from 'react';

const tabby='/art/player/pose-3.svg';

function CatEyes({mood}){
  if(mood==='celebrate')return <>
    <path fill="#F9F8F1" d="M3 7h1V6h3v1h1v3H7v1H4v-1H3z M11 7h1V6h3v1h1v3h-1v1h-3v-1h-1z"/>
    <path fill="#423633" d="M5 7h2v3H5z M13 7h2v3h-2z"/>
    <path fill="#F9F8F1" d="M5 7h1v1H5z M13 7h1v1h-1z"/>
  </>;
  if(mood==='wait')return <>
    <path fill="#F9F8F1" d="M3 7h4v3H3z M12 7h4v3h-4z"/>
    <path fill="#423633" d="M6 7h1v2H6z M15 7h1v2h-1z"/>
  </>;
  if(mood==='success')return <path fill="#423633" d="M3 9h1V8h2v1h1v1H6V9H4v1H3z M11 9h1V8h2v1h1v1h-1V9h-2v1h-1z"/>;
  return <path fill="#423633" d="M4 7h2v2H4z M12 7h2v2h-2z"/>;
}

function CatMouth({mood}){
  return <>
    <path fill="#F1D4A2" d="M7 11h4v3H7z"/>
    {mood==='wait'?
      <path fill="#423633" d="M8 12h2v2H8z"/>:
      <path fill="#423633" d={mood==='celebrate'?
        'M6 11h1v1h4v-1h1v2h-1v1h-1v1H8v-1H7v-1H6z':
        'M6 11h1v1h4v-1h1v1h-1v1H7v-1H6z'}/>}
    {mood==='celebrate'&&<path fill="#BD8675" d="M8 14h2v1H8z"/>}
  </>;
}

function RaisedPaw(){
  return <>
    <path fill="#AC8059" d="M0 12h4V4h4V0h12v4h4v12h-4v4h-4v8H0z"/>
    <path fill="#DBB27E" d="M4 12h4V8h4V4h8v12h-4v4h-4v4H4z"/>
    <path fill="#F1D4A2" d="M8 4h12v8h-4v4H8z"/>
    <path fill="#DBB27E" d="M12 4h4v4h-4z"/>
  </>;
}

function GuideCat({mood}){
  const up=mood==='celebrate';
  return <svg className="tutorial-mascot-art" viewBox="-4 42 140 88" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <g className="tutorial-mascot-cat">
      <use href={tabby+'#torso'}/>
      {(up||mood==='invite')&&<g transform={up?'translate(83 63)':'translate(87 78)'}><RaisedPaw/></g>}
      <g transform="translate(2 51) scale(4)">
        <use href={tabby+'#face-base'}/>
        <CatEyes mood={mood}/>
        <CatMouth mood={mood}/>
      </g>
    </g>
    {up&&<g className="tutorial-mascot-spark" fill="var(--color-reward)">
      <path d="M100 45h4v4h4v4h-4v4h-4v-4h-4v-4h4z M123 62h4v4h-4z M5 45h4v4H5z"/>
    </g>}
  </svg>;
}

export function TutorialMascot({mood='invite',title,children,action,actionSound,onAction,waiting=false,overlay=true}){
  const id=useId(),heading=useRef(null);
  useLayoutEffect(()=>{
    heading.current?.focus({preventScroll:true});
  },[mood]);
  return <aside className="tutorial-mascot" data-mood={mood} data-overlay={overlay||undefined} aria-labelledby={id}>
    <div className="tutorial-mascot-card">
      <GuideCat mood={mood}/>
      <div className="tutorial-mascot-content">
        <h2 id={id} ref={heading} tabIndex={-1}>{title}</h2>
        {children&&<div className="tutorial-mascot-copy">{children}</div>}
        {action&&<button type="button" className="ui-control ui-primary" data-guide-target=""
          data-guide-sound={actionSound} onClick={onAction}>{action}</button>}
        {waiting&&<div aria-hidden="true" className="tutorial-mascot-wait"><span>...</span></div>}
      </div>
    </div>
  </aside>;
}
