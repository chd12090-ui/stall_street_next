import test from 'node:test';
import assert from 'node:assert/strict';
import {bindCandleGestures,candleWindow,liveCandleGap,maxCandles} from '../src/game/candle-gestures.mjs';

function chart(total=500,count=48){
  const canvas=new EventTarget(),scroller={scrollTop:80},captures=new Set(),picked=[];
  let offset=0;
  canvas.clientHeight=300;
  canvas.closest=()=>scroller;
  canvas.getBoundingClientRect=()=>({left:50,right:354,top:100-scroller.scrollTop,bottom:400-scroller.scrollTop});
  canvas.setPointerCapture=id=>captures.add(id);
  canvas.hasPointerCapture=id=>captures.has(id);
  canvas.releasePointerCapture=id=>captures.delete(id);
  const range=()=>({left:4,right:292,unit:288/Math.min(total,count),total,count,offset});
  const controller=bindCandleGestures(canvas,{range,change:(c,o)=>{count=c;offset=o;},point:(e,hover)=>picked.push(hover?'hover':'tap')});
  function send(type,id,x=0,y=100,{cancelable=true,...extra}={}){
    const event=new Event(type,{cancelable});
    Object.assign(event,{pointerId:id,clientX:x,clientY:y,button:0,pointerType:'touch'},extra);
    canvas.dispatchEvent(event);
    return event;
  }
  return {range,send,scroller,controller,picked};
}

test('two fingers zoom around the candle between them without selecting it',()=>{
  const c=chart(),send=c.send;
  send('pointerdown',1,158);send('pointerdown',2,238);
  send('pointermove',1,118);send('pointermove',2,278);
  assert.equal(c.range().count,24);
  assert.equal(c.range().offset,12);
  send('pointermove',1,142);send('pointermove',2,302);
  assert.equal(c.range().count,24);
  assert.equal(c.range().offset,14,'moving the midpoint also pans');
  send('pointerup',2,302);send('lostpointercapture',2);send('pointerup',1,142);
  assert.deepEqual(c.picked,[]);assert.equal(c.controller.active,false);
  c.controller.dispose();
});

test('vertical pinch zooms out to the limit; a remaining finger can pan without a tap',()=>{
  const c=chart(),send=c.send;
  send('pointerdown',1,198,30);send('pointerdown',2,198,230);
  send('pointermove',2,198,50);
  assert.equal(c.range().count,maxCandles);assert.equal(c.scroller.scrollTop,80);
  send('pointercancel',2);send('pointermove',1,258,30);send('pointerup',1,258,30);
  assert(c.range().offset>0);assert.deepEqual(c.picked,[]);assert(!c.controller.active);
  send('pointerdown',3,180,120);send('pointermove',3,182,70);send('pointerup',3,182,70);
  assert.equal(c.scroller.scrollTop,130);
  send('pointerdown',4,180);send('pointerup',4,180);assert.deepEqual(c.picked,['tap']);
  c.controller.dispose();
});

test('short histories, keyboard zoom, lost capture and unmount stay in bounds',()=>{
  const c=chart(5),send=c.send;
  send('pointerdown',1,175);send('pointerdown',2,185);send('pointerdown',3,195);
  send('pointermove',1,110);send('pointermove',2,260);
  assert.equal(c.range().count,3);
  send('lostpointercapture',1);send('pointerup',2);assert(!c.controller.active);
  const key=send('keydown',0,0,0,{key:'-'});assert(key.defaultPrevented);
  assert.equal(c.range().count,4);
  send('keydown',0,0,0,{key:'-',ctrlKey:true});assert.equal(c.range().count,4);
  send('pointerdown',1,150);send('pointerdown',2,220);send('pointermove',2,218);
  const count=c.range().count;
  c.controller.dispose();assert(!c.controller.active);
  send('pointerup',1);send('keydown',0,0,0,{key:'='});assert.equal(c.range().count,count);
  const short=chart(1);short.send('keydown',0,0,0,{key:'+'});assert.equal(short.range().count,1);
});

test('wheel zoom keeps the bar under the cursor stable and finishes one burst on unmount',()=>{
  const c=chart(),x=126,fraction=.25;
  const event=deltaY=>c.send('wheel',0,x,120,{deltaY,deltaX:0,deltaMode:0});
  const underCursor=()=>{const {total,count,offset}=c.range();return total-offset-count+count*fraction;};
  const anchor=underCursor();
  for(let i=0;i<70;i++)assert(event(-1).defaultPrevented);
  assert(c.range().count<48,'fractional trackpad inputs accumulate');
  assert(Math.abs(underCursor()-anchor)<=.5);
  const zoomed=c.range().count;
  event(40);assert(c.range().count>zoomed);assert(Math.abs(underCursor()-anchor)<=.5);
  assert(c.controller.active);
  c.controller.dispose();assert(!c.controller.active);
  assert(!event(-100).defaultPrevented,'disposed canvas releases the wheel');
});

test('line and page wheels zoom, and touch and exhausted charts keep their input',()=>{
  const c=chart();
  const wheel=(deltaY,extra={})=>c.send('wheel',0,198,120,{deltaY,deltaX:0,deltaMode:1,...extra});
  assert(!wheel(-3,{clientY:5}).defaultPrevented,'an off-plot wheel can still scroll the page');
  assert(!wheel(-3,{cancelable:false}).defaultPrevented,'a wheel already scrolling the page does not zoom');
  assert.equal(c.range().count,48);
  c.send('pointerdown',1,195);
  assert(!wheel(-3).defaultPrevented);
  c.send('pointerup',1,195);
  assert(wheel(-3).defaultPrevented);assert(c.range().count<48);
  assert(wheel(1,{deltaMode:2}).defaultPrevented);assert(c.range().count>48);
  c.controller.dispose();
  const full=chart(10,10);
  assert(!full.send('wheel',0,198,120,{deltaY:100}).defaultPrevented);
  full.controller.dispose();
  const short=chart(2,2);
  assert(!short.send('wheel',0,198,120,{deltaY:-100}).defaultPrevented);
  short.controller.dispose();
});

test('trackpad and Shift wheels pan without changing zoom',()=>{
  const c=chart(500,35),{unit}=c.range();
  const wheel=(deltaX,deltaY,shiftKey)=>c.send('wheel',0,190,120,{deltaX,deltaY,shiftKey,deltaMode:0});
  for(let i=0;i<16;i++)assert(wheel(-unit/8,0,false).defaultPrevented);
  assert.equal(c.range().offset,2);
  assert.equal(c.range().count,35);
  assert(wheel(0,-unit*3,true).defaultPrevented);
  assert.equal(c.range().offset,5);
  assert(wheel(unit*8,1,false).defaultPrevented);
  assert.equal(c.range().offset,0);
  c.controller.dispose();
  assert(!wheel(-unit*5,0,false).defaultPrevented);
});

test('panning into history fills three live slots without changing their width',()=>{
  assert.equal(liveCandleGap,3);
  const live=candleWindow(500,35,0);
  assert.deepEqual([live.start,live.end,live.count],[468,500,35]);
  const panned=candleWindow(500,35,3);
  assert.deepEqual([panned.start,panned.end,panned.count],[465,500,35]);
  const oldest=candleWindow(500,35,800);
  assert.deepEqual([oldest.start,oldest.end],[0,35]);
  const short=candleWindow(2,35,0);
  assert.deepEqual([short.start,short.end,short.count],[0,2,4]);
  const zoomed=candleWindow(500,3,0);
  assert.deepEqual([zoomed.start,zoomed.end,zoomed.count],[497,500,3]);
});
