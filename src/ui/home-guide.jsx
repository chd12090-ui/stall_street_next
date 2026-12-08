import {useLayoutEffect,useRef,useState} from 'react';
import {Icon} from './controls.jsx';
import {MentalBrain} from './home-art.jsx';

const hints=[
  {id:'investment',selector:'[data-pov-investment]',side:'below',column:0,icon:'market',
    label:'내 투자',description:'보유 종목과 손익을 봐.'},
  {id:'mental',selector:'[data-act="mental"]',side:'below',column:1,
    label:'정신력',description:'회복 방법과 버프를 봐.'},
  {id:'work',selector:'.pov-workshop-link',side:'right',icon:'down',
    label:'일하기',description:'변기를 조립해 성과급을 벌어.'},
  {id:'fortune',selector:'[data-act="fortune"]',side:'above',column:0,icon:'fortune-slot',
    label:'운세 뽑기',description:'정신력 소모를 줄여.'},
  {id:'report',selector:'[data-act="day-summary"]',side:'above',column:1,icon:'receipt',
    label:'하루 정산',description:'오늘 소득과 지출을 봐.'},
];

const px=value=>Math.round(value)+'px';
const clamp=(value,min,max)=>Math.max(min,Math.min(value,max));
const rectangle=(left,top,right,bottom)=>'M'+left+' '+top+'H'+right+'V'+bottom+'H'+left+'Z';

function measureGuide(guide,screen,targets){
  const bounds=guide.getBoundingClientRect();
  if(bounds.width<300||screen.clientHeight<380)return null;
  const viewport=screen.getBoundingClientRect();
  const boxes=targets.map(target=>target?.getBoundingClientRect());
  if(boxes.some(box=>!box?.width||box.top<viewport.top||box.bottom>viewport.bottom))return null;
  const [investment,mental,work,fortune,report]=boxes;
  const workCenter=work.top+work.height/2;
  if(workCenter-Math.max(investment.bottom,mental.bottom)<76||
     Math.min(fortune.top,report.top)-workCenter<88)return null;

  const gutter=parseFloat(getComputedStyle(guide).getPropertyValue('--page-gutter'));
  const half=bounds.width/2;
  const tipWidth=Math.min(154,half-gutter-5);
  const spots=boxes.map((box,index)=>{
    const {column,side}=hints[index];
    const left=box.left-bounds.left,top=box.top-bounds.top;
    const right=left+box.width,bottom=top+box.height;
    const center=left+box.width/2;
    const sideNote=side==='right';
    const min=column===1?half+5:gutter;
    const max=column===1?bounds.width-gutter-tipWidth:half-5-tipWidth;
    const noteLeft=sideNote?right+10:clamp(center-tipWidth/2,min,max);
    return {
      cutout:rectangle(left-2,top-2,right+2,bottom+2),
      style:{
        '--target-x':px(left),'--target-y':px(top),
        '--target-width':px(box.width),'--target-height':px(box.height),
        '--note-x':px(noteLeft),
        '--note-width':px(sideNote?Math.min(178,bounds.width-noteLeft-gutter):tipWidth),
        '--note-pointer':px(clamp(center-noteLeft,9,tipWidth-9)),
      },
    };
  });
  const shade=[rectangle(0,0,bounds.width,bounds.height),...spots.map(spot=>spot.cutout)];
  return {spots,clipPath:'path(evenodd, "'+shade.join(' ')+'")'};
}

export function HomeGuide(){
  const view=useRef(null);
  const [layout,setLayout]=useState(null);
  useLayoutEffect(()=>{
    const guide=view.current,screen=guide.closest('#frame').querySelector('#screen');
    const targets=hints.map(hint=>screen.querySelector(hint.selector));
    const measure=()=>setLayout(measureGuide(guide,screen,targets));
    const observer=new ResizeObserver(measure);
    for(const node of [guide,screen,...targets])if(node)observer.observe(node);
    screen.addEventListener('scroll',measure,{passive:true});
    measure();
    return ()=>{
      observer.disconnect();
      screen.removeEventListener('scroll',measure);
    };
  },[]);

  return <section ref={view} className="home-guide" role="dialog" aria-modal="true" aria-labelledby="home-guide-title"
    data-anchored={layout?'':undefined}>
    <h2 id="home-guide-title" className="pov-sr" tabIndex={-1}>홈 둘러보기</h2>
    <div className="home-guide-shade" aria-hidden="true" style={{clipPath:layout?.clipPath}}/>
    <ul className="home-guide-cues">
      {hints.map(({id,side,icon,label,description},index)=><li key={id} data-guide-tip={id} data-side={side} style={layout?.spots[index].style}>
        {layout&&<span className="home-guide-target" aria-hidden="true"/>}
        <div className="home-guide-note">
          <strong>{icon?<Icon name={icon}/>:<MentalBrain value={75}/>}<span>{label}</span></strong>
          <span>{description}</span>
        </div>
      </li>)}
    </ul>
    <footer className="home-guide-footer">
      <button type="button" className="ui-control ui-primary" data-act="dismiss">확인</button>
    </footer>
  </section>;
}
