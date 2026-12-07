import {lazy,Suspense,useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {prepareGameAudio,playGameSound} from '../game/game-audio.mjs';
import {fmtMoney} from '../game/world.mjs';
import {ownershipControlPercent,ownershipWindows} from '../game/company-ownership.mjs';
import {Icon} from './controls.jsx';
import {TopicBadge} from './news-marks.jsx';
import {TutorialMascot} from './tutorial-mascot.jsx';
import {TutorialTower} from './tutorial-tower.jsx';

const RhythmWorkshop=lazy(()=>import('./rhythm/RhythmWorkshop.jsx'));
const loadExchange=()=>import('./tutorial-exchange.jsx');
const TutorialExchange=lazy(()=>loadExchange().then(module=>({default:module.TutorialExchange})));

const dialogue={
  invite:{mood:'invite',title:'번 돈으로 주식을 사볼까?',action:'거래소 열기',next:'market'},
  filled:{mood:'success',title:'구매에 성공했어!',action:'주가 확인하기',next:'wait',caption:'변투지주 1주가 들어왔어.'},
  wait:{mood:'wait',title:'잠시만…',caption:'주가가 바뀌고 있어.'},
  rise:{mood:'celebrate',title:'와, 주가가 5% 올랐어!',action:'상승 이유 보기',next:'news',caption:'어떤 소식이 있었는지 볼까?'},
};

function TutorialNews({onConfirm}){
  const headline=useRef(null);
  useLayoutEffect(()=>headline.current?.focus({preventScroll:true}),[]);
  return <div className="training-news page nr-article">
    <header className="view-heading"><Icon name="news"/><h2>소식</h2></header>
    <div className="training-news-scroll">
      <article className="nr-paper nr-wire" lang="ko">
        <header>
          <div className="nr-paper-top"><span>기업면</span><TopicBadge story={{newsCategory:'stock',event:{}}}/></div>
          <h1 tabIndex={-1} ref={headline}>변투지주, 별세한 회장 후계자 사내 공모</h1>
        </header>
        <div className="nr-copy">
          <p className="nr-body">변투지주가 별세한 회장의 뒤를 이을 인물을 사내에서 찾는다. 회사는 직급이나 근속연수에 관계없이 지분을 확보한 직원이라면 누구나 차기 회장에 도전할 수 있다고 밝혔다.</p>
          <p className="nr-body">회사를 이끌 역량을 갖춘 인물이 <mark>새 회장으로 뽑힐 수 있다는 기대에 투자자들의 매수 주문이 몰렸다.</mark> 공모 소식이 전해진 뒤 변투지주 주가는 5% 올랐다.</p>
        </div>
      </article>
    </div>
    <button type="button" className="ui-control ui-primary" data-guide-target="" onClick={onConfirm}>빌딩에서 내 지분 확인하기</button>
  </div>;
}

const controlLights=Math.ceil(ownershipWindows*ownershipControlPercent/100);
const firstLightDelay=280;
const firstLightHold=2150;
const fillDuration=3800;

function TutorialOwnership({onFinish}){
  const [lights,setLights]=useState(0);
  useEffect(()=>{
    let frame;
    const first=setTimeout(()=>setLights(1),firstLightDelay);
    const sweep=setTimeout(()=>{
      if(matchMedia('(prefers-reduced-motion: reduce)').matches){
        setLights(controlLights);
        return;
      }
      const start=performance.now();
      function lightWindows(now){
        const fraction=Math.min(1,Math.max(0,(now-start)/fillDuration));
        setLights(1+Math.floor((controlLights-1)*fraction**2.5));
        if(fraction<1)frame=requestAnimationFrame(lightWindows);
      }
      frame=requestAnimationFrame(lightWindows);
    },firstLightDelay+firstLightHold);
    return ()=>{clearTimeout(first);clearTimeout(sweep);cancelAnimationFrame(frame);};
  },[]);
  const complete=lights===controlLights;
  return <section className="training-ownership" aria-label="변투지주 지분">
    <TutorialTower lights={lights}/>
    <div className="training-ownership-guide">
      {lights>0&&<TutorialMascot mood={complete?'celebrate':'success'} overlay={false}
        title={complete?'지분 '+ownershipControlPercent+'%를 모으면 회장이 될 수 있어.':'첫 불을 켰네'}
        action={complete?'홈에서 시작하기':undefined} onAction={onFinish}>
        {!complete&&'창문을 '+ownershipControlPercent+'%까지 켜볼게.'}
      </TutorialMascot>}
    </div>
  </section>;
}

export function TutorialFlow({progress,onProgress,onFinish,onSkip=onFinish,sound=true,replay=false}){
  const [{step,pay},setProgress]=useState(()=>progress??{step:'work',pay:0});
  const [round,setRound]=useState(0);
  const [notice,setNotice]=useState('');
  const guide=dialogue[step];
  const quoteReview=step==='filled'||step==='wait'||step==='rise';
  const next=useCallback((step,earnings=pay)=>{
    const progress={step,pay:earnings};
    setProgress(progress);
    onProgress?.(progress);
  },[pay,onProgress]);

  useEffect(()=>{
    if(step==='work')void loadExchange().catch(()=>{});
  },[step]);

  useEffect(()=>{
    if(step!=='wait')return;
    const timer=setTimeout(()=>next('rise'),1950);
    return ()=>clearTimeout(timer);
  },[next,step]);

  function finishWork(earnings){
    if(earnings>0){next('invite',earnings);return;}
    setRound(previous=>previous+1);
    setNotice('성과급 0원 · 다시 도전');
  }

  return <section className="training-flow" role={replay?'dialog':undefined} aria-modal={replay||undefined} aria-label="게임 튜토리얼"
    data-training-step={step} onClickCapture={event=>{
      const button=event.target.closest('button:enabled');
      if(!sound||!button)return;
      prepareGameAudio();
      playGameSound(button.dataset.guideSound||'menu');
    }}>
    <button type="button" className="training-skip ui-control ui-compact" aria-label="건너뛰기 (SKIP)" onClick={onSkip}>
      <span lang="en">SKIP</span>
    </button>
    <div className="training-view" data-quote-review={quoteReview||undefined}>
      <Suspense fallback={<p className="training-loading" role="status">불러오는 중…</p>}>
        <div className="training-stage" inert={guide?true:undefined}>
          {step==='work'?<>
            <RhythmWorkshop key={round} tutorial scope="tutorial" onTutorialFinish={finishWork}
              onPlayingChange={playing=>{if(playing)setNotice('');}} onReturn={()=>setNotice('작업장을 불러오지 못했어.')}/>
            {notice&&<p className="training-work-notice" role="status">{notice}</p>}
          </>:step==='news'?<TutorialNews onConfirm={()=>next('ownership')}/>:
            step==='ownership'?<TutorialOwnership onFinish={onFinish}/>:
            <TutorialExchange step={step==='invite'?'market':step} pay={pay} interactive={!guide} onStep={next}/>}
        </div>
        {guide&&<TutorialMascot key={step} mood={guide.mood} title={guide.title} action={guide.action}
          onAction={guide.next?()=>next(guide.next):undefined} overlay={!quoteReview}>
          {step==='invite'?<>작업 성과급 {fmtMoney(pay)}<br/>거래소에서 변투지주를 찾아보자.</>:guide.caption}
        </TutorialMascot>}
      </Suspense>
    </div>
  </section>;
}
