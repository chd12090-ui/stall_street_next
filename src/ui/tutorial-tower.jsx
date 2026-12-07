import {useMemo,useRef} from 'react';
import {ownershipWindows} from '../game/company-ownership.mjs';
import {OwnershipCity} from './ownership-city.jsx';
import {OwnershipTower} from './ownership-tower.jsx';

const lightColor='#efcf91';

export function TutorialTower({lights}){
  const scene=useRef(null);
  const count=Math.max(0,Math.min(ownershipWindows,Math.trunc(lights)));
  const ranges=useMemo(()=>count>0?[{id:'tutorial',color:lightColor,start:0,end:count}]:[],[count]);
  const percent=Math.floor(count*100/ownershipWindows);
  const first=count===1;
  const progress=count>0&&percent===0?count+'칸':percent+'%';
  return <div className="training-tower" data-lights={count} data-first-light={first||undefined}>
    <div className="training-tower-viewport" ref={scene}>
      <OwnershipTower ranges={ranges} selection={null} scrollRef={scene}
        description={'변투지주 · '+(first?'첫 창문 점등':'점등 '+progress)}/>
    </div>
    <OwnershipCity scrollRef={scene}/>
    <div className="training-tower-readout" aria-hidden="true">
      <span>변투지주</span>
      <strong>{progress}</strong>
    </div>
  </div>;
}
