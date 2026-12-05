import {lazy,Suspense,useCallback,useLayoutEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {HomePage,HomeHud,GameClockSheet,AssetsPage,MentalBody,DayReview,DaySlip,SettlementSummary} from './home.jsx';
import {HomeGiftSheet} from './home-gift.jsx';
import {MarketPage,MarketSearchSheet,NewsPage,ChartSettings} from './exchange.jsx';
import {FriendsPage,ElectionPage,FriendRanking,FriendProfileSheet,ShareBody,InviteBody} from './social.jsx';
import {AvatarPurchaseSheet,SettingsPage} from './friend-settings.jsx';
import {CompanyOwnershipPage,OwnershipGoalSheet} from './company-ownership.jsx';
import {BankPage,DeskPage,FinanceBody} from './finance.jsx';
import {FortuneBody,AdBody,CharacterPreviewDialog,ResetBody} from './extras.jsx';
import {FxBody,WalletBody,ActivityBody} from './accounts.jsx';
import {OrderScreen} from './order.jsx';
import {CalendarDaySheet} from './exchange-calendar.jsx';
import {GlassesForecastSheet,ShopSheet} from './shop.jsx';
import {RehabilitationSheet} from './rehabilitation.jsx';
import {SalarySheet} from './salary-negotiation.jsx';
import {FieldGuide} from './field-guide.jsx';
import {Icon,Sheet} from './controls.jsx';
import {dayLabel} from '../game/clock-calendar.mjs';
import {activityNames} from '../game/investment-activity.mjs';
import {fortuneRerollAdSeconds} from '../game/fortune-rules.mjs';
import {deskRerollAdSeconds} from '../game/loan-desk.mjs';
import {getRoomSession} from '../game/room-session.mjs';
import {equippedAvatar} from '../game/friend-avatar.mjs';

const RhythmWorkshop=lazy(()=>import('./rhythm/RhythmWorkshop.jsx'));
const WorkshopPressPage=lazy(()=>import('./rhythm/WorkshopPressPage.jsx').then(m=>({default:m.WorkshopPressPage})));
const SubcontractPage=lazy(()=>import('./rhythm/SubcontractPage.jsx').then(m=>({default:m.SubcontractPage})));
const roots=new WeakMap();
function commit(host,element){
  let root=roots.get(host);
  if(!root){root=createRoot(host);roots.set(host,root);}
  // The game can move focus or start canvas/lever gestures immediately after a route change.
  flushSync(()=>root.render(element));
}
export function paintNavigation(host,tabs,selected,feed){
  commit(host,tabs.map(([id,name,label])=><button key={id} className={'tab '+(id===selected?'on':'')}
    data-act="tab" data-tab={id==='news'?'news/'+feed:id} aria-current={id===selected?'page':undefined}><Icon name={name}/><span>{label}</span></button>));
}
function WorkshopHome({state,workshop,avatar}){
  const [playing,setPlaying]=useState(false);
  const {onPlayingChange}=workshop;
  const updateControls=useCallback(locked=>{
    setPlaying(locked);
    onPlayingChange(locked);
  },[onPlayingChange]);
  const finishLoading=useCallback(()=>{
    document.getElementById('frame')?.removeAttribute('data-workshop-loading');
  },[]);
  useLayoutEffect(()=>{
    document.getElementById('frame')?.setAttribute('data-workshop-loading','');
    return finishLoading;
  },[finishLoading]);
  return <Suspense fallback={null}>
    <RhythmWorkshop {...workshop} avatar={avatar} onPlayingChange={updateControls} onReady={finishLoading}>
      <HomeHud state={state} workshop playing={playing}/>
    </RhythmWorkshop>
  </Suspense>;
}
function GamePage({tab,state,options,workshop,assetsView,articleId,articleView,assetId,marketCalendar,leagueView,chatInvite,saveFriendSettings,openOwnershipDialog}){
  switch(tab){
    case 'home':return workshop
      ? <WorkshopHome key={workshop.scope} workshop={workshop} state={state} avatar={equippedAvatar(state)}/>
      : <HomePage state={state} options={options} avatar={equippedAvatar(state)}/>;
    case 'workshop-press':return <Suspense fallback={null}><WorkshopPressPage state={state}/></Suspense>;
    case 'workshop-subcontract':return <Suspense fallback={null}><SubcontractPage state={state}/></Suspense>;
    case 'assets':return <AssetsPage state={state} view={assetsView}/>;
    case 'market':return <MarketPage state={state} assetId={assetId} calendar={marketCalendar}/>;
    case 'news':case 'international':case 'ritual':return <NewsPage ritual={tab==='ritual'} state={state} world={tab==='international'} articleId={articleId} articleView={articleView}/>;
    case 'credit':return <BankPage state={state}/>;
    case 'loan-desk':return <DeskPage state={state}/>;
    case 'league':return leagueView==='ownership'?<CompanyOwnershipPage state={state} openDialog={openOwnershipDialog}/>:<FriendsPage state={state} view={leagueView} invite={chatInvite}/>;
    case 'settings':return <SettingsPage state={state} onSave={saveFriendSettings}/>;
    case 'election':return <ElectionPage state={state}/>;
  }
}
export function paintScreen(host,props){commit(host,<GamePage {...props}/>);}

function Dialog(props){
  const {modal,state,notices}=props,kind=modal.type;
  const finance=<FinanceBody kind={kind} state={state} modal={modal} intimidationView={props.intimidationView}/>;
  switch(kind){
    case 'fx':return <Sheet title="환전하기" theme="counter-sheet bank-service-sheet fx-sheet"><FxBody state={state} modal={modal}/></Sheet>;
    case 'chat-share':return <Sheet title="친구 채팅에 공유"><ShareBody modal={modal}/></Sheet>;
    case 'friend-rank':return <>
      <div className="rank-layer" inert={modal.profileKey?true:undefined}><FriendRanking state={state}/></div>
      {modal.profileKey&&<div className="rank-profile-overlay"><FriendProfileSheet state={state} personKey={modal.profileKey}/></div>}
    </>;
    case 'chat-invite':return <Sheet title="친구 초대"><InviteBody/></Sheet>;
    case 'ownership-goal':return <OwnershipGoalSheet attachContent={modal.attachContent}/>;
    case 'ownership-roster':return <Sheet title="주주 명부" theme="ownership-roster-sheet"><div ref={modal.attachContent}/></Sheet>;
    case 'desk-spy':{
      const archive=modal.stage==='archive';
      return <Sheet title={modal.report?'염탐 보고서':archive?'염탐한 보고서':'염탐하기'} theme="counter-sheet desk-service-sheet spy-sheet"
        actions={!modal.report&&<button type="button" className="ui-control ui-compact spy-view-button" data-act={archive?'spy-form':'spy-archive'}>
          {archive?'염탐하기':'염탐한 보고서'}</button>}>{finance}</Sheet>;
    }
    case 'desk-intimidation':return <>
      <img className="desk-intimidation-art" src="/art/pixel/loan-office-intimidation.webp" width="88" height="49" alt="" draggable="false"/>
      <Sheet title="협박하기" theme="counter-sheet desk-service-sheet intimidation-sheet">{finance}</Sheet>
    </>;
    case 'bank-loan':case 'bank-repay':return <Sheet title={kind==='bank-loan'?'대출하기':'대출 갚기'}
      tag={kind==='bank-repay'?'은행 창구':undefined} theme="counter-sheet loan-popup bank-loan-popup">{finance}</Sheet>;
    case 'desk-loan':return modal.reroll?
      <Sheet title="주사위 다시 굴리기" tag="게임 속 광고" theme="recovery-sheet"><AdBody state={state} duration={deskRerollAdSeconds}/></Sheet>:
      <Sheet title={state.loanDesk?.loan?'대출 갚기':'대출하기'}
      tag={state.loanDesk?.loan?'대부 창구':undefined} theme="counter-sheet loan-popup desk-loan-popup">{finance}</Sheet>;
    case 'loan-paper':return <Sheet title={modal.title} tag={modal.lender} theme={'loan-contract-sheet counter-sheet '+modal.theme}>{finance}</Sheet>;
    case 'rehabilitation':return <RehabilitationSheet state={state} modal={modal}/>;
    case 'market-calendar-day':return <CalendarDaySheet state={state} date={modal.date}/>;
    case 'market-search':return <MarketSearchSheet state={state}/>;
    case 'game-clock':return <GameClockSheet state={state}/>;
    case 'home-gift':return <HomeGiftSheet/>;
    case 'day-summary':return <DaySlip title="하루 정산" date={dayLabel(state)}><DayReview state={state}/></DaySlip>;
    case 'shop':return <ShopSheet sound={state.sound} state={state} problem={modal.problem}/>;
    case 'avatar-purchase':return <AvatarPurchaseSheet state={state} modal={modal}/>;
    case 'ai-forecast-confirm':case 'ai-forecast':return <GlassesForecastSheet state={state} modal={modal}/>;
    case 'settlement-report':return <SettlementSummary state={state} day={modal.day} notices={notices} detailed={modal.detailed}/>;
    case 'reset-save':return <Sheet title="게임 기록 초기화"><ResetBody modal={modal}/></Sheet>;
    case 'salary-negotiation':return <SalarySheet key={state.salaryNegotiation?.day??'first-offer'} state={state} modal={modal}/>;
    case 'fortune-ad':return <Sheet title="운세 다시 뽑기" tag="게임 속 광고" theme="recovery-sheet"><AdBody state={state} duration={fortuneRerollAdSeconds}/></Sheet>;
    case 'drawings':case 'studies':return <Sheet title={kind==='studies'?'지표 설정':'그리기 도구'} theme="chart-popup"><ChartSettings kind={kind}/></Sheet>;
    case 'fortune':return <section className="sheet fortune-sheet" role="dialog" aria-modal="true" aria-label="오늘의 운세" tabIndex={-1}>
      <FortuneBody state={state} modal={modal}/>
    </section>;
    case 'mental':return <MentalBody state={state} onRecover={props.recoverMental}/>;
    case 'character-test':return <CharacterPreviewDialog state={state} characterPreview={props.characterPreview} avatar={equippedAvatar(state)}/>;
    case 'trade':return <OrderScreen {...props}/>;
    case 'tutorial-replay':return <FieldGuide replay sound={state.sound} nickname={getRoomSession()?.nickname} onExit={props.closeGuide}/>;
    case 'wallet':return <Sheet title="내 지갑"><WalletBody state={state}/></Sheet>;
    case 'activity':return <Sheet title={activityNames[modal.kind]} theme="bk-activity-sheet"><ActivityBody state={state} modal={modal}/></Sheet>;
  }
}
export function paintDialog(host,props){commit(host,props?<Dialog key={props.session} {...props}/>:null);}
export function paintNotice(host,message){
  host.hidden=!message;
  commit(host,message?<><p role="status">{message}</p><button type="button" className="ui-control ui-compact ui-primary" data-act="spy-notice-ack">확인</button></>:null);
}
export function paintFeedback(host,message){commit(host,message);}
