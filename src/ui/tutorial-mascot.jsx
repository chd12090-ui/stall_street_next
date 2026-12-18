import {useId,useLayoutEffect,useRef} from 'react';
import {homeCharacterSrc} from '../game/player-character.mjs';

function GuideEyes({mood}){
  if(mood==='success')return <path fill="#F9F3E7" d="M14 18h1v-2h2v-1h3v1h2v2h1v1h-3v-2h-3v2h-3z M25 18h1v-2h1v-1h2v1h1v2h1v1h-2v-2h-2v2h-2z"/>;
  if(mood==='wait')return <>
    <path fill="#F9F3E7" d="M13 17h11v3h-1v1h-2v1h-5v-1h-2v-1h-1z M25 17h6v3h-1v1h-4v-1h-1z"/>
    <path fill="var(--pet-pupil)" d="M18 17h5v3h-1v1h-4z M28 17h2v3h-2z"/>
  </>;
  return <>
    <use href={homeCharacterSrc+'#reading-whites'}/>
    <use href={homeCharacterSrc+'#reading-pupils'}/>
    {mood==='celebrate'&&<path fill="#FFFEF4" d="M18 15h2v2h-2z M28 16h1v1h-1z"/>}
  </>;
}

function GuideCat({mood}){
  const up=mood==='celebrate';
  return <svg className="tutorial-mascot-art" data-home-pet-coat="0" viewBox="0 0 35 22" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <g className="tutorial-mascot-cat">
      <g transform="translate(0 -3) scale(.8)">
        <use href={homeCharacterSrc+'#reading-curl'} y="-4"/>
        <use href={homeCharacterSrc+'#reading-body'}/>
        <use href={homeCharacterSrc+'#reading-head'}/>
        <GuideEyes mood={mood}/>
        {up&&<path fill="var(--pet-ear)" d="M22 22h4v2h-1v1h-2v-1h-1z"/>}
        {(up||mood==='invite')&&<g transform={up?'translate(1 -5)':undefined}>
          <path fill="var(--pet-fur)" d="M25 27h3v-3h2v-3h2v-4h1v-2h5v1h1v6h-1v2h-2v2h-2v2h-2v2h-3v2h-4z"/>
          <path fill="var(--pet-ear)" d="M33 17h1v2h-1z M35 16h1v2h-1z M37 17h1v2h-1z M34 20h3v2h-3z"/>
        </g>}
      </g>
    </g>
    {up&&<g className="tutorial-mascot-spark" fill="var(--color-reward)">
      <path d="M27 1h1v1h1v1h-1v1h-1V3h-1V2h1z M33 5h1v1h-1z M6 4h1v1H6z"/>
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
