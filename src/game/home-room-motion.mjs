import {catGait,standingCat} from './home-room-gait.mjs';

const paths={
  plain:[[37,246],[75,270],[130,254],[117,239],[79,248],[42,270],[91,295],[124,285],[70,276]],
  menhera:[[66,290],[104,306],[135,288],[94,280],[51,294],[88,306]],
};
const holdDelay=460;
const turnDuration=190;
const walkSpeed=.018;
const poseInterval=32;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const perspective=y=>1+(y-265)*.0018;

function travelProgress(t){
  const ramp=.16;
  if(t<ramp)return t*t/(2*ramp*(1-ramp));
  if(t>1-ramp)return 1-(1-t)**2/(2*ramp*(1-ramp));
  return (t-ramp/2)/(1-ramp);
}

export function mountRoomCat(actor,button,skin){
  const path=paths[skin];
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const events=new AbortController();
  const {signal}=events;
  const feet=actor.querySelectorAll('.room-cat-paw');
  const torso=actor.querySelector('.room-cat-torso');
  const head=actor.querySelector('.room-cat-head');
  const tail=actor.querySelector('.room-cat-tail');
  let position=path[0],step=0,walk,frame,rest,grip,press,keyboardLift=false,skipClick=false;

  function place([x,y]){
    position=[x,y];
    const scale=perspective(y);
    actor.style.transform=`translate(calc(${x} * var(--room-pixel)),calc(${y} * var(--room-pixel))) scale(${scale})`;
    return scale;
  }
  function drawGait({body,head:rise,tail:sway,paws}){
    setSvg(torso,'transform',`translate(0 ${body})`);
    setSvg(head,'transform',`translate(0 ${rise})`);
    setSvg(tail,'transform',`translate(0 ${sway})`);
    for(const [index,[x,y]] of paws.entries())setSvg(feet[index],'transform',`translate(${x} ${y})`);
  }
  function setSvg(node,name,value){
    if(node.getAttribute(name)!==value)node.setAttribute(name,value);
  }
  function stopWalking(){
    clearTimeout(rest);
    if(!walk)return;
    cancelAnimationFrame(frame);
    walk=null;
    delete actor.dataset.walking;
    delete actor.dataset.turning;
    drawGait(standingCat);
  }
  function wanderAfter(delay){
    clearTimeout(rest);
    if(!walk&&!document.hidden&&!motion.matches&&!press&&!keyboardLift&&!button.matches(':focus-visible')){
      rest=setTimeout(wander,delay);
    }
  }
  function wander(){
    if(document.hidden||motion.matches||press||keyboardLift||button.matches(':focus-visible'))return;
    step=(step+1)%path.length;
    const [x,y]=position,[nextX,nextY]=path[step];
    const dx=nextX-x,dy=nextY-y,distance=Math.hypot(dx,dy);
    const directionScale=Math.max(1,distance);
    const facing=dx<0?'left':'right';
    const turn=facing!==(actor.dataset.facing||'right')?turnDuration:0;
    walk={x,y,dx,dy,distance,facing,turn,duration:Math.max(440,distance/walkSpeed),
      along:Math.abs(dx)/directionScale,down:dy/directionScale,nextPose:0};
    if(turn)actor.dataset.turning='';
    frame=requestAnimationFrame(move);
  }
  function move(now){
    walk.started??=now;
    const elapsed=now-walk.started;
    const {x,y,dx,dy,distance,facing,turn,duration}=walk;
    if(elapsed>=turn){
      if(!actor.hasAttribute('data-walking')){
        actor.dataset.facing=facing;
        actor.dataset.walking='';
        delete actor.dataset.turning;
      }
      const time=Math.min(1,(elapsed-turn)/duration);
      const progress=travelProgress(time);
      const scale=place([x+dx*progress,y+dy*progress]);
      if(time===1){
        stopWalking();
        wanderAfter(step%3===0?1050:540);
        return;
      }
      if(elapsed>=walk.nextPose){
        walk.nextPose=elapsed+poseInterval;
        const covered=distance*progress;
        const gain=Math.min(1,covered/3,(distance-covered)/3);
        drawGait(catGait(covered,walk.along,walk.down,scale,gain));
      }
    }
    frame=requestAnimationFrame(move);
  }

  function lift(held){
    actor.toggleAttribute('data-lifted',held);
    button.setAttribute('aria-pressed',String(held));
  }
  function pointerDown(event){
    if(!event.isPrimary||event.button!==0||press)return;
    if(keyboardLift){keyboardLift=false;lift(false);}
    skipClick=false;
    stopWalking();
    press={id:event.pointerId,x:event.clientX,y:event.clientY,origin:position,held:false};
    button.setPointerCapture(event.pointerId);
    grip=setTimeout(()=>{press.held=true;lift(true);},holdDelay);
  }
  function pointerMove(event){
    if(press?.id!==event.pointerId)return;
    const dx=event.clientX-press.x,dy=event.clientY-press.y;
    if(!press.held){
      if(Math.hypot(dx,dy)>12){clearTimeout(grip);skipClick=true;}
      return;
    }
    const pixel=actor.parentElement.clientWidth/160;
    const [x,y]=press.origin;
    place([clamp(x+dx/pixel,21,139),clamp(y+dy/pixel,skin==='menhera'?273:232,308)]);
  }
  function drop(){
    if(!press)return;
    clearTimeout(grip);
    skipClick||=press.held;
    const {id}=press;
    press=null;
    lift(false);
    if(button.hasPointerCapture(id))button.releasePointerCapture(id);
  }
  function pointerEnd(event){
    if(press?.id!==event.pointerId)return;
    drop();
    wanderAfter(850);
  }
  function activate(event){
    if(event.detail===0){
      stopWalking();
      keyboardLift=!keyboardLift;
      lift(keyboardLift);
    }else if(!skipClick)return;
    event.stopPropagation();
    event.preventDefault();
  }
  function pause(){
    stopWalking();
    drop();
    keyboardLift=false;
    lift(false);
  }
  function visibility(){
    if(document.hidden)pause();
    else wanderAfter(650);
  }

  place(position);
  wanderAfter(1800);
  button.addEventListener('pointerdown',pointerDown,{signal});
  button.addEventListener('pointermove',pointerMove,{signal});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,pointerEnd,{signal});
  button.addEventListener('click',activate,{signal});
  button.addEventListener('contextmenu',event=>event.preventDefault(),{signal});
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))stopWalking();},{signal});
  button.addEventListener('blur',()=>{if(keyboardLift)pause();if(!walk)wanderAfter(850);},{signal});
  window.addEventListener('blur',pause,{signal});
  window.addEventListener('focus',()=>wanderAfter(650),{signal});
  document.addEventListener('visibilitychange',visibility,{signal});
  motion.addEventListener('change',()=>{if(motion.matches)stopWalking();else wanderAfter(650);},{signal});
  return ()=>{
    events.abort();
    pause();
  };
}
