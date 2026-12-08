import {memo,useLayoutEffect,useRef} from 'react';
import {ownershipColumns,ownershipRows,ownershipWindowPosition,ownershipWindows} from '../game/company-ownership.mjs';
import {OwnershipEntrance} from './ownership-city.jsx';

const paneWidth=5,paneHeight=4,floorPitch=6;
const bankSize=6,bankRib=2,beltFloors=15,beltHeight=3;
const facadeWidth=4+ownershipColumns*(paneWidth+1)+(ownershipColumns/bankSize-1)*bankRib;
const windowX=column=>2+column*(paneWidth+1)+Math.floor(column/bankSize)*bankRib;
const floorY=row=>row*floorPitch+Math.floor(row/beltFloors)*beltHeight;
const facadeHeight=floorY(ownershipRows-1)+floorPitch;
const markedFloors=[225,180,135,90,45,1];

// A repeated bank of dark glass is enough to paint the entire unowned facade.
function facadePattern(ctx){
  const tile=document.createElement('canvas');
  tile.width=facadeWidth;tile.height=floorY(beltFloors);
  const glass=tile.getContext('2d');
  glass.fillStyle='#1a303c';glass.fillRect(0,0,tile.width,tile.height);
  const tones=['#2c4350','#304954','#354e59','#39535c'];
  for(let column=0;column<ownershipColumns;column++){
    const x=windowX(column);
    if(column%bankSize===0){
      glass.fillStyle='#4b6268';glass.fillRect(x-2,0,1,tile.height);
    }
    for(let row=0;row<beltFloors;row++){
      const reflection=(column+Math.floor(row/2))%19;
      const tone=reflection<3?3:reflection<6?2:Math.floor(column/bankSize)%2;
      glass.fillStyle=tones[tone];
      glass.fillRect(x,row*floorPitch,paneWidth,paneHeight);
    }
  }
  const ledge=beltFloors*floorPitch;
  glass.fillStyle='#51666b';glass.fillRect(0,ledge,tile.width,1);
  glass.fillStyle='#142a35';glass.fillRect(0,ledge+1,tile.width,2);
  return ctx.createPattern(tile,'repeat');
}

function paintWindows(facade,pattern,ranges,selected){
  facade.fillStyle=pattern;facade.fillRect(0,0,facadeWidth,facadeHeight);
  for(const {id,color,start,end} of ranges){
    const intensity=selected&&id!==selected ? .18 : 1;
    for(let index=start;index<end;index++){
      const {row,column}=ownershipWindowPosition(index);
      const x=windowX(column),y=floorY(row);
      facade.fillStyle=color;
      facade.globalAlpha=intensity;
      facade.fillRect(x,y,paneWidth,paneHeight);
      facade.fillStyle='#fff1d0';
      facade.globalAlpha=.42*intensity;
      facade.fillRect(x,y,paneWidth,1);
      if((row+column*3)%5<2){
        facade.fillStyle='#253943';
        facade.globalAlpha=.48*intensity;
        facade.fillRect(x+(column%3),y+paneHeight-1,2,1);
      }
      if(selected===id){
        facade.globalAlpha=1;
        facade.fillStyle=color;
        facade.fillRect(x,y+paneHeight,paneWidth,1);
      }
    }
  }
  facade.globalAlpha=1;
}

function revealWindow(scroller,canvas,index){
  const {row}=ownershipWindowPosition(index);
  const viewport=scroller.getBoundingClientRect(),glass=canvas.getBoundingClientRect();
  const toolbar=Number.parseFloat(getComputedStyle(scroller).scrollPaddingTop)||0;
  const y=glass.top+glass.height*floorY(row)/facadeHeight;
  if(y>=viewport.top+toolbar&&y<viewport.bottom-12)return;
  scroller.scrollTo({
    top:scroller.scrollTop+y-viewport.top-toolbar-(viewport.height-toolbar)*.65,
    behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',
  });
}

function sameLights(previous,next){
  return previous.scrollRef===next.scrollRef&&previous.selection===next.selection&&previous.description===next.description&&
    previous.wideStreet===next.wideStreet&&
    previous.ranges.length===next.ranges.length&&previous.ranges.every((range,i)=>{
      const other=next.ranges[i];
      return range.id===other.id&&range.color===other.color&&range.start===other.start&&range.end===other.end;
    });
}

export const OwnershipTower=memo(function OwnershipTower({ranges,selection,description,scrollRef,wideStreet}){
  const body=useRef(null),glass=useRef(null),previousSelection=useRef(null);
  useLayoutEffect(()=>{
    const facade=body.current.getContext('2d');
    if(!facade)return;
    if(!glass.current)glass.current=facadePattern(facade);
    paintWindows(facade,glass.current,ranges,selection);
    if(previousSelection.current!==selection){
      previousSelection.current=selection;
      const range=ranges.find(({id})=>id===selection);
      if(range&&scrollRef.current)revealWindow(scrollRef.current,body.current,range.start);
    }
  },[ranges,selection,scrollRef]);
  return <figure className="ownership-tower" role="img"
    aria-label={description+' · '+ownershipColumns+'열 × '+ownershipRows+'층, 창문 '+ownershipWindows.toLocaleString('ko-KR')+'개. 오른쪽 아래부터 지분 불빛이 켜져.'}>
    <div className="tower-crown" aria-hidden="true"><i className="tower-aerial"/><i className="tower-service-roof"/></div>
    <div className="tower-shell" aria-hidden="true">
      <div className="tower-cornice"><span>{ownershipRows}F</span></div>
      <div className="tower-glazing">
        <canvas ref={body} className="tower-windows" width={facadeWidth} height={facadeHeight}/>
        {markedFloors.map(floor=><span key={floor} className="tower-floor-mark"
          style={{top:100*floorY(ownershipRows-floor)/facadeHeight+'%'}}>{floor}F</span>)}
      </div>
    </div>
    <OwnershipEntrance wide={wideStreet}/>
  </figure>;
},sameLights);
