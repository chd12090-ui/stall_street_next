const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export const maxCandles=192;
export const liveCandleGap=3;

function offsetLimits(total,count,gap){
  // Keep a few real prices visible when zooming in on the live edge.
  const real=Math.min(3,total-gap,count);
  return [Math.max(0,gap+real-count),Math.max(0,total-count)];
}

export function candleWindow(bars,requested,offset){
  // Right-hand slots are part of the viewport so panning keeps a constant bar width.
  const gap=Math.min(liveCandleGap,bars),total=bars+gap,count=Math.min(requested,total);
  const position=clamp(offset,...offsetLimits(total,count,gap)),edge=total-position;
  return {total,gap,count,offset:position,start:Math.max(0,edge-count),end:Math.min(bars,edge)};
}

// All distances are CSS pixels. The fractional candle under the midpoint stays
// under the fingers even when they move sideways while changing their separation.
export function bindCandleGestures(canvas,{range,change,point,dismiss}){
  const controller=new AbortController(), contacts=new Map();
  const on=(type,listener,options)=>canvas.addEventListener(type,listener,{...options,signal:controller.signal});
  const scroller=canvas.closest('#screen');
  let single=null,pinch=null,wheel=null,wheelTimer;
  const xFraction=(clientX,r)=>clamp((clientX-canvas.getBoundingClientRect().left-r.left)/(r.right-r.left),0,1);
  const middle=(a,b)=>(a.x+b.x)/2;
  const distance=(a,b)=>Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  function beginSingle(p,suppressTap){
    single={...p,offset:range().offset,scrollTop:scroller?.scrollTop??0,axis:null,suppressTap};
  }
  function zoom(r,span,anchor,fraction){
    const count=clamp(Math.round(span),Math.min(3,r.total),Math.min(maxCandles,r.total));
    const offset=clamp(Math.round(r.total-anchor-count*(1-fraction)),...offsetLimits(r.total,count,r.gap??0));
    if(count!==r.count||offset!==r.offset)change(count,offset);
  }
  function finishWheel(){
    clearTimeout(wheelTimer);
    wheel=null;
  }
  function continueWheel(){
    clearTimeout(wheelTimer);
    wheelTimer=setTimeout(finishWheel,150);
  }
  on('wheel',e=>{
    const r=range();
    if(!r||contacts.size||!e.cancelable||e.defaultPrevented)return;
    // A desktop wheel can keep the old target after the pointer leaves the plot.
    const rect=canvas.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>=rect.right||e.clientY<rect.top||e.clientY>=rect.bottom)return;
    const count=Math.min(r.count,r.total),max=Math.min(maxCandles,r.total);
    const dx=e.deltaX||0,dy=e.deltaY||0;
    if(!e.ctrlKey&&(e.shiftKey||Math.abs(dx)>Math.abs(dy))){
      const delta=dx||dy,limits=offsetLimits(r.total,count,r.gap??0);
      if(!delta||limits[0]===limits[1])return;
      if(wheel?.kind!=='pan'){finishWheel();wheel={kind:'pan',position:r.offset};}
      e.preventDefault();
      const scale=e.deltaMode===1?16:e.deltaMode===2?r.right-r.left:1;
      wheel.position=clamp(wheel.position-delta*scale/r.unit,...limits);
      const offset=Math.round(wheel.position);
      if(offset!==r.offset)change(r.count,offset);
      continueWheel();
      return;
    }
    if(r.total-(r.gap??0)<=3||!dy)return;
    if(wheel?.kind==='pan')finishWheel();
    if(!wheel&&!e.ctrlKey&&((count===3&&e.deltaY<0)||(count===max&&e.deltaY>0)))return;
    e.preventDefault();
    const fraction=xFraction(e.clientX,r);
    if(!wheel)wheel={kind:'zoom',span:count};
    if(wheel.x!==e.clientX){
      wheel.x=e.clientX;
      wheel.anchor=r.total-r.offset-count+count*fraction;
    }
    // High-resolution trackpads send sub-pixel deltas. Accumulate the fractional
    // span and round only the painted window, keeping one anchor for the burst.
    const scale=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;
    const pixels=clamp(e.deltaY*scale,-480,480);
    wheel.span=clamp(wheel.span*Math.pow(1.3,pixels/100),3,max);
    zoom(r,wheel.span,wheel.anchor,fraction);
    continueWheel();
  },{passive:false});
  on('pointerdown',e=>{
    if(e.button!==0||contacts.size>=2||!range()?.total)return;
    finishWheel();
    const p={x:e.clientX,y:e.clientY};
    contacts.set(e.pointerId,p);
    canvas.setPointerCapture(e.pointerId);
    if(contacts.size===1){beginSingle(p,false);return;}
    dismiss?.();
    const [a,b]=contacts.values(),r=range(),count=Math.min(r.count,r.total);
    pinch={distance:distance(a,b),count,anchor:r.total-r.offset-count+count*xFraction(middle(a,b),r)};
    single=null;
  });
  on('pointermove',e=>{
    const r=range();
    if(!r?.total)return;
    if(!contacts.has(e.pointerId)){
      if(!contacts.size&&e.pointerType==='mouse')point(e,true);
      return;
    }
    const p={x:e.clientX,y:e.clientY};
    contacts.set(e.pointerId,p);
    if(pinch){
      const [a,b]=contacts.values();
      zoom(r,pinch.count*pinch.distance/distance(a,b),pinch.anchor,xFraction(middle(a,b),r));
      return;
    }
    const dx=p.x-single.x,dy=p.y-single.y;
    if(!single.axis&&Math.max(Math.abs(dx),Math.abs(dy))>6){
      single.axis=Math.abs(dx)>=Math.abs(dy)?'x':'y';
      if(single.axis==='x')dismiss?.();
    }
    if(single.axis==='x'){
      const count=Math.min(r.count,r.total);
      const offset=clamp(single.offset+Math.round(dx/r.unit),...offsetLimits(r.total,count,r.gap??0));
      if(offset!==r.offset)change(r.count,offset);
    }
    else if(single.axis==='y'&&scroller&&e.pointerType!=='mouse')scroller.scrollTop=single.scrollTop-dy;
  });
  function end(e){
    if(!contacts.has(e.pointerId))return;
    if(e.type==='pointerup'&&single&&!single.axis&&!single.suppressTap)point(e,false);
    contacts.delete(e.pointerId);
    pinch=null;single=null;
    if(contacts.size)beginSingle(contacts.values().next().value,true);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(type,end);
  on('keydown',e=>{
    if(!['+','=','-'].includes(e.key)||e.ctrlKey||e.metaKey||contacts.size)return;
    const r=range();if(!r?.total)return;
    e.preventDefault();
    finishWheel();
    const count=Math.min(r.count,r.total);
    zoom(r,count*(e.key==='-'?1.3:1/1.3),r.total-r.offset-count/2,.5);
  });
  return {get active(){return contacts.size>0||!!wheel;},dispose(){
    controller.abort();
    finishWheel();
    for(const id of contacts.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    contacts.clear();
  }};
}
