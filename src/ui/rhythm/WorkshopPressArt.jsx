import {useLayoutEffect,useRef} from 'react';
import {drawWorkshopPressPreview,loadFeverCatArt} from '../../game/rhythm/stage.js';
import {feverSeconds} from '../../game/rhythm/fever.js';

const feverPreviewMs=1600;

// Native pixel coordinates keep the equipment, its controls and hit areas aligned.
function RepairBay(){
  return <g>
    <path fill="#2f3e40" d="M0 0h144v124H0z"/>
    <path fill="#243437" d="M0 0h144v7H0zM0 8h11v56H0zm132 0h12v57h-12z"/>
    <path fill="#475757" d="M6 6h133v2H6zM4 9h2v52H4zM137 8h2v55h-2z"/>
    <path fill="#394b4b" d="M12 11h119v58H12z"/>
    <path fill="#415352" d="M15 12h53v54H15zm56 0h56v54H71z"/>
    <path fill="#4d5d59" d="M16 13h51v1H16zm56 0h54v1H72z"/>
    <path fill="#384a49" d="M15 31h112v1H15zm52-20h3v53h-3z"/>
    <path fill="#718077" d="M18 17h1v1h-1zm44 0h1v1h-1zm13 0h1v1h-1zm45 0h1v1h-1z"/>
    <path fill="#263a3d" d="M0 53h15v15h9v3H12V56H0zm135-40h4v30h5v4h-9z"/>
    <path fill="#64746c" d="M0 51h17v16h7v2H15V54H0zm133-38h3v32h8v2h-11z"/>
    <path fill="#263a3d" d="M0 18h19v14H0zm125 30h19v12h-19z"/>
    <path fill="#5c6d66" d="M1 20h15v2H1zm0 4h15v2H1zm0 4h15v2H1zm126 4h17v2h-17zm0 4h17v2h-17z"/>
    <path fill="#6a6551" opacity=".36" d="M49 11h45v6h4v7h5v8h5v9h5v11h6v13H31V53h5V41h5V29h4v-9h4z"/>
    <path fill="#a39165" opacity=".15" d="M54 13h35v9h3v12h2v13H48V33h3V22h3z"/>
    <path fill="#253638" d="M51 0h2v7h-2zm40 0h2v7h-2z"/>
    <path fill="#263334" d="M46 6h52v6h-3v3H50v-2h-4z"/>
    <path fill="#75867b" d="M49 6h46v3H49z"/>
    <path fill="#e1b674" d="M50 10h44v2H50z"/>
    <path fill="#ffe4a3" d="M53 12h38v1H53z"/>
    <path fill="#2b3b3c" d="M0 64h144v6H0z"/>
    <path fill="#54625c" d="M0 70h144v33H0z"/>
    <path fill="#43544f" d="M0 72h144v2H0zm0 12h144v1H0zm0 17h144v2H0z"/>
    <path fill="#607068" d="M0 74h144v1H0zm0 11h144v1H0z"/>
    <path fill="#354541" d="M0 103h144v21H0z"/>
    <path fill="#48584e" d="M3 117h138v1H3z"/>
    <path fill="#283933" d="M15 120h26v2H15zm88 0h26v2h-26z"/>
  </g>;
}

export function WorkshopPressArt({catLevel,pressLevel,selection}){
  const canvasRef=useRef(null);
  const feverUntil=useRef(0);
  const previous=useRef({catLevel,pressLevel,guard:selection.guard,recharge:selection.recharge});
  useLayoutEffect(()=>{
    const last=previous.current;
    const inspectCat=last.recharge!==selection.recharge;
    const inspectPress=last.pressLevel!==pressLevel || last.guard!==selection.guard;
    previous.current={catLevel,pressLevel,guard:selection.guard,recharge:selection.recharge};

    const started=performance.now();
    if(catLevel>last.catLevel)feverUntil.current=started+feverPreviewMs;
    const feverStart=feverUntil.current-feverPreviewMs;
    const canvas=canvasRef.current;
    const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const part=reduceMotion?null:inspectCat?'recharge':inspectPress?'guard':null;
    let animationFrame,feverTimer,disposed=false;
    function paint(now){
      const elapsed=(now-started)/1000;
      const inspecting=part&&elapsed<.42;
      const previewingFever=now<feverUntil.current;
      const feverTime=previewingFever?feverSeconds-(now-feverStart)/1000:0;
      drawWorkshopPressPreview(canvas,inspecting?part:null,elapsed,feverTime,reduceMotion);
      if(inspecting||(previewingFever&&!reduceMotion))animationFrame=requestAnimationFrame(paint);
    }
    const feverArt=loadFeverCatArt();
    if(feverUntil.current>started){
      void feverArt.then(()=>{
        if(disposed||performance.now()>=feverUntil.current)return;
        cancelAnimationFrame(animationFrame);
        paint(performance.now());
      });
      feverTimer=setTimeout(()=>{
        feverUntil.current=0;
        cancelAnimationFrame(animationFrame);
        paint(performance.now());
      },feverUntil.current-started);
    }
    paint(started);
    return ()=>{
      disposed=true;
      cancelAnimationFrame(animationFrame);
      clearTimeout(feverTimer);
    };
  },[catLevel,pressLevel,selection.guard,selection.recharge]);

  return <>
    <svg viewBox="0 0 144 124" width="144" height="124" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      <RepairBay/>
    </svg>
    <canvas ref={canvasRef} className="press-bay-machinery" width="144" height="124" aria-hidden="true"/>
  </>;
}
