import {lazy,Suspense,useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {prepareGameAudio,preparePaperAudio,playGameSound,stopPaperAudio} from '../game/game-audio.mjs';
import {tutorialAssemblyPay,tutorialRequiredPay} from '../game/tutorial-practice.mjs';
import {Icon} from './controls.jsx';
import {LanguageMenu} from './language-menu.jsx';
import {TopicBadge} from './news-marks.jsx';
import {TutorialMascot} from './tutorial-mascot.jsx';

const RhythmWorkshop=lazy(()=>import('./rhythm/RhythmWorkshop.jsx'));
const loadExchange=()=>import('./tutorial-exchange.jsx');
const TutorialExchange=lazy(()=>loadExchange().then(module=>({default:module.TutorialExchange})));
const loadOwnership=()=>import('./tutorial-tower.jsx');
const TutorialOwnership=lazy(()=>loadOwnership().then(module=>({default:module.TutorialOwnership})));
const won=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:0});
const payLabel=pay=>won.format(pay)+'원';

const dialogue={
  invite:{mood:'invite',title:'번 돈으로 주식을 사볼까?',action:'거래소 열기',next:'market'},
  filled:{mood:'success',title:'구매에 성공했어!',action:'주가 확인하기',next:'wait',caption:'변투지주 1주가 들어왔어.'},
  wait:{mood:'wait',title:'잠시만',caption:'주가가 바뀌고 있어.'},
  rise:{mood:'celebrate',title:'와, 주가가 5% 올랐어!',action:'상승 이유 보기',actionSound:'paper',next:'news',caption:'어떤 소식이 있었는지 볼까?'},
};

function TutorialNews({onConfirm}){
  const headline=useRef(null);
  useLayoutEffect(()=>headline.current?.focus({preventScroll:true}),[]);
  useEffect(()=>stopPaperAudio,[]);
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
    <footer className="training-news-actions">
      <p id="guide-news-impact" className="tutorial-cue">소식을 보면 주가가 왜 움직였는지 알 수 있어.</p>
      <button type="button" className="ui-control ui-primary" data-guide-target=""
        aria-describedby="guide-news-impact" onClick={onConfirm}>빌딩에서 내 지분 확인하기</button>
    </footer>
  </div>;
}

function workBalanceMessage(pay){
  const remaining=Math.ceil((tutorialRequiredPay-pay)/tutorialAssemblyPay);
  return '모은 성과급 '+payLabel(pay)+' · '+remaining+'개 더 조립해 보자.';
}

export function TutorialFlow({progress,onProgress,onFinish,onSkip=onFinish,sound=true,replay=false,canReward=true}){
  const [{step,pay},setProgress]=useState(()=>progress??{step:'work',pay:0});
  const [round,setRound]=useState(0);
  const [notice,setNotice]=useState(()=>step==='work'&&pay>0?workBalanceMessage(pay):'');
  const guide=dialogue[step];
  const quoteReview=step==='filled'||step==='wait'||step==='rise';
  const ownership=step==='ownership'||step==='reward';
  const trading=step!=='work'&&step!=='news'&&!ownership;
  const next=useCallback((step,earnings=pay)=>{
    const progress={step,pay:earnings};
    setProgress(progress);
    onProgress?.(progress);
    if(step==='rise'&&sound&&!document.hidden)playGameSound('tutorialPriceRise');
  },[pay,onProgress,sound]);

  useEffect(()=>{
    if(step==='news')void loadOwnership().catch(()=>{});
  },[step]);

  useEffect(()=>{
    if(sound&&quoteReview)preparePaperAudio();
  },[sound,quoteReview]);

  function workPlaying(playing){
    if(!playing)return;
    setNotice('');
    // Load the practice exchange during the round, after the workshop is usable.
    void loadExchange().catch(()=>{});
  }

  function finishWork(earnings){
    const total=pay+earnings;
    if(total>=tutorialRequiredPay){next('invite',total);return;}
    next('work',total);
    setRound(previous=>previous+1);
    setNotice(workBalanceMessage(total));
  }

  return <section className="training-flow" role={replay?'dialog':undefined} aria-modal={replay||undefined} aria-label="게임 튜토리얼"
    data-training-step={step} onClickCapture={event=>{
      const button=event.target.closest('button:enabled');
      if(!sound||!button)return;
      prepareGameAudio();
      if(button.dataset.guideSound!=='none')playGameSound(button.dataset.guideSound||'menu');
    }}>
    <div className="training-toolbar">
      {(step==='work'||trading)&&<LanguageMenu className="training-language ui-compact"/>}
      <button type="button" className="training-skip ui-control ui-compact" aria-label="건너뛰기 (SKIP)" onClick={onSkip}>
        <span lang="en">SKIP</span>
      </button>
    </div>
    <div className="training-view" data-trading={trading||undefined}>
      <Suspense fallback={<p className="training-loading" role="status">불러오는 중…</p>}>
        <div className="training-stage" inert={guide?true:undefined}>
          {step==='work'?<>
            <RhythmWorkshop key={round} tutorial scope="tutorial" onTutorialFinish={finishWork}
              onPlayingChange={workPlaying} onReturn={()=>setNotice('작업장을 불러오지 못했어.')}/>
            {notice&&<p className="training-work-notice" role="status">{notice}</p>}
          </>:step==='news'?<TutorialNews onConfirm={()=>next('ownership')}/>:
            ownership?<TutorialOwnership reward={step==='reward'} canReward={canReward}
              onAdvance={()=>next('reward')} onFinish={onFinish} sound={sound}/>:
            <TutorialExchange step={step==='invite'?'market':step} pay={pay} sound={sound} interactive={!guide} onStep={next}/>}
        </div>
        {guide&&<TutorialMascot key={step} mood={guide.mood} title={guide.title} action={guide.action} actionSound={guide.actionSound}
          onAction={guide.next?()=>next(guide.next):undefined} waiting={step==='wait'} overlay={!quoteReview}>
          {step==='invite'?<>작업 성과급 {payLabel(pay)}<br/>거래소에서 변투지주를 찾아보자.</>:guide.caption}
        </TutorialMascot>}
      </Suspense>
    </div>
  </section>;
}
