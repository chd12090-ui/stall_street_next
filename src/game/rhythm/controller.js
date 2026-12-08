import { RhythmEngine } from './engine.js';
import { BEAT_CHARTS, SEAT_CHART, TUTORIAL_CHART, nextChart, waitingFrame } from './score.js';
import { drawStage, loadStageArt, projectSceneArea, workshopCamera, workshopCatAreas } from './stage.js';
import { pendingShifts } from './pending-shifts.js';
import { PRESS, STATION, THROW_LEAD_BEATS, pressWindow } from './motion.js';
import { feverCombo, feverSeconds, savedFeverCharge } from './fever.js';
import { isWorkshopMuted, playGameSound, prepareGameAudio, workshopMuteKey } from '../game-audio.mjs';
import { petCharacter, petDuration } from '../player-character.mjs';

function petPressure(stroke, now) {
  if (!stroke) return 0;
  const contact = ((now-stroke.startedAt)/petDuration-.16)/.84;
  return contact>0 && contact<1 ? Math.sin(contact*2*Math.PI)*(1-contact) : 0;
}

export function mountRhythmGame(root, {
  scope, onReady, onPayout, onPlayingChange, onOpenWorkshopMenu, getShifts, getAssemblyPay, getPressEffects, getAvatar=()=>0, initialFocus='primary',
  tutorial=false, onTutorialFinish,
}) {
  const $ = id => root.querySelector('#'+id);
  const listeners = new AbortController();
  const listen = (target,type,handler) => target?.addEventListener(type,handler,{signal:listeners.signal});
  let artLoaded = false;
  let painted = false;
  void loadStageArt().then(()=>{artLoaded=true;});
  const money = value => Math.round(value).toLocaleString('ko-KR') + '원';
  const beatKey = 'stall-rhythm:beat';
  const playlistKey = 'stall-rhythm:excluded-beats';
  const modal = $('dialog');
  const scene = $('scene');
  const gameScreen = $('game-screen');
  const field = $('field');
  const host = root.getRootNode().host;
  const hostScreen = host.closest('#screen');
  const returnHome = host.querySelector('.pov-workshop-link');
  const investmentCard = host.querySelector('.pov-investment');
  const petTargets = {beam:$('pet-beam'),worker:$('pet-worker')};
  const petHands = Object.fromEntries([...host.querySelectorAll('[data-workshop-cat]')]
    .map(hand=>[hand.dataset.workshopCat,hand]));
  const catStrokes = {};
  const musicToggle = $('music-toggle');
  const pauseButton = $('pause');
  const menus = root.querySelector('.header-menus');
  const workshopActions = [
    [$('pay-negotiation'),'salary-negotiation'],
    [$('press-investment'),'press-investment'],
    [$('subcontract'),'subcontract'],
  ];
  const picker = $('beat-picker');
  const musicSettings = $('music-settings');
  const beatOptions = Array.from(picker?.querySelectorAll('[data-chart]') ?? []);
  const beatToggles = Array.from(picker?.querySelectorAll('[data-playlist-chart]') ?? []);
  const primary = $('primary');
  const clock = $('round-clock');
  const startHint = $('start-hint');
  const tutorialStartHint = tutorial ? startHint.textContent : '';
  const tutorialTarget = $('tutorial-press-target');
  const combo = $('combo');
  const judgement = $('judgement');
  const battery = $('fever-battery');
  const liveStats = $('live-stats');
  const quitNext = $('quit-next');
  const nextTrack = $('next-track');
  const closeButton = $('close');
  const payoutStatus = $('payout-status');
  const retryPayout = $('retry-payout');
  const charts = new Map(BEAT_CHARTS.map(chart=>[chart.id,chart]));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const outbox = tutorial ? null : pendingShifts(scope,onPayout,getShifts,updatePaymentStatus);
  const excludedCharts = new Set();
  let selectedChart = tutorial ? TUTORIAL_CHART : SEAT_CHART;
  const waitingSince = performance.now();
  let roundKey = '';
  let registering = false;
  let playAttempt = 0;
  let controlsLocked = false;
  let status = 'idle';
  let muted = false;
  let leaving = false;
  let judgementShownAt = -Infinity;
  let judgementStamp;
  let comboRise;
  let impactShake;
  let tutorialReadiness=0;

  function playMenuClick() {
    if (muted) return;
    prepareGameAudio();
    playGameSound('menu');
  }
  function playSettlementSound(pay) {
    if (pay > 0 && !muted) playGameSound('petRecovery');
  }
  // The main game's click listener sees the shadow host in place of these buttons.
  root.addEventListener('click',event=>{
    if (root.contains(event.target) && event.target.closest?.('button:enabled:not(#primary,#sound,[data-pet-target])')) playMenuClick();
  },{capture:true,signal:listeners.signal});

  function readPreferences() {
    try {
      muted=isWorkshopMuted();
      if (tutorial) return;
      selectedChart = charts.get(localStorage.getItem(beatKey)) ?? SEAT_CHART;
      try {
        const stored = JSON.parse(localStorage.getItem(playlistKey));
        if (Array.isArray(stored)) {
          for (const id of stored) if (charts.has(id)) excludedCharts.add(id);
        }
      } catch {}
      if (excludedCharts.has(selectedChart.id)) selectedChart = nextChart(selectedChart,excludedCharts);
    } catch {}
  }

  function updatePaymentStatus() {
    if (leaving || listeners.signal.aborted) return;
    const pending = outbox.waiting > 0;
    const sending = pending && outbox.sending;
    payoutStatus.textContent = !pending ? '' : sending ? '성과급을 입금하고 있어요.' : '성과급을 입금하지 못했어요.';
    payoutStatus.hidden = !pending;
    retryPayout.hidden = !pending || sending;
  }
  if (outbox) listen(retryPayout,'click',()=>{
    void outbox.flush();
    updatePaymentStatus();
  });
  function recordResult(state) {
    if (!roundKey) return;
    outbox.add({id:roundKey,time:Date.now(),chartId:state.chart.id,pay:state.pay,
      accuracy:state.accuracy,perfect:state.perfect,good:state.good,
      miss:state.miss,stray:state.stray,pass:state.pass||undefined,maxCombo:state.maxCombo,endedEarly:state.endedEarly,fever:state.fever});
    roundKey='';
  }
  function newRoundKey() {
    return globalThis.crypto?.randomUUID?.() ?? (Date.now()+'-'+Math.random().toString(36).slice(2));
  }
  listen(window,'storage',event=>{
    if (event.key !== workshopMuteKey) return;
    muted=event.newValue==='1';
    engine.setMuted(muted);
  });

  function write(id,value) {
    const el=$(id);
    if (el.textContent!==value) el.textContent=value;
  }
  function setPicker(open,restoreFocus=false) {
    if (!picker || open===picker.hasAttribute('data-open')) return;
    if (restoreFocus) musicToggle.focus({preventScroll:true});
    picker.inert=!open;
    picker.toggleAttribute('data-open',open);
    musicToggle.setAttribute('aria-expanded',String(open));
  }
  const closeOutsidePicker=event=>{
    if (!picker.inert && !event.composedPath().includes(musicSettings)) setPicker(false);
  };
  listen(musicToggle,'click',()=>setPicker(picker.inert));
  if (!tutorial) listen(document,'pointerdown',closeOutsidePicker);

  function lockControls(locked) {
    if (controlsLocked===locked) return;
    controlsLocked=locked;
    if (!tutorial) {
      musicToggle.hidden=locked;
      musicToggle.disabled=locked;
      pauseButton.hidden=!locked;
      for (const [button] of workshopActions) button.disabled=locked;
      for (const target of Object.values(petTargets)) target.hidden=locked;
      for (const hand of Object.values(petHands)) hand.hidden=locked;
      if (locked) setPicker(false);
    }
    onPlayingChange?.(locked);
  }
  function syncFever(state) {
    const seconds = Math.min(feverSeconds,Math.ceil(state.feverTime));
    const charge = state.feverCharge;
    const capacity = state.rechargeHits;
    const active = Boolean(seconds);
    if (!active && gameScreen.hasAttribute('data-fever') && judgement.classList.contains('fever')) judgement.style.opacity='0';
    gameScreen.toggleAttribute('data-fever',active);
    battery?.setAttribute('aria-valuemax',String(active ? feverSeconds : capacity));
    battery?.setAttribute('aria-valuenow',String(active ? seconds : charge));
    battery?.setAttribute('aria-valuetext',active ? `피버 ${seconds}초 남음` : charge===capacity
      ? `충전 완료. ${feverCombo} 콤보에 피버 발동` : `${charge} / ${capacity}회 충전`);
  }
  function syncInterface(state) {
    if (leaving) return;
    const previous=status;
    status=state.mode;
    const starting=status==='starting';
    const transition=status==='transition';
    const live=isHitting() || status==='paused' || starting || transition;
    const canChoose=!live && !registering;
    lockControls(!canChoose);
    if (!tutorial && status==='playing' && !roundKey) roundKey=newRoundKey();
    clock.hidden=canChoose;
    if (!clock.hidden) {
      const remaining=live ? state.duration-state.time : selectedChart?.duration ?? 0;
      write('remaining',Math.ceil(Math.max(0,remaining))+'초');
    }
    liveStats.hidden=canChoose;
    startHint.hidden=!tutorial && !canChoose;
    if (tutorial) {
      const active=status==='playing';
      gameScreen.toggleAttribute('data-tutorial-playing',active);
      if (!active) gameScreen.removeAttribute('data-tutorial-hit');
      write('start-hint',canChoose ? tutorialStartHint : status==='paused' ?
        '이어서 하기를 눌러 남은 작업을 마쳐.' : '변기가 프레스 아래에 오면 PUSH');
    }
    primary.disabled=!live && !selectedChart;
    const paused=status==='paused';
    write('primary-label',paused?'이어서 하기':'PUSH');
    primary.setAttribute('aria-label',canChoose?'조립 작업 시작':paused?'이어서 하기':'박자에 맞춰 조립');
    if (canChoose && !tutorial) {
      const chart=selectedChart;
      const number=BEAT_CHARTS.indexOf(chart)+1;
      $('beat-number').hidden=!chart;
      write('beat-number',number ? String(number) : '');
      write('start-hint',chart ? '눌러서 작업 시작' : '곡을 하나 이상 선택해 주세요');
      musicToggle.setAttribute('aria-label',chart ? '음악 설정, '+number+'번 '+chart.beatName : '음악 설정, 선택된 곡 없음');
      for (const option of beatOptions) {
        option.disabled=excludedCharts.has(option.dataset.chart);
        option.setAttribute('aria-pressed',String(option.dataset.chart===chart?.id));
      }
      for (const toggle of beatToggles) toggle.checked=!excludedCharts.has(toggle.dataset.playlistChart);
    }
    if (!transition && previous==='transition' && root.getRootNode().activeElement===quitNext) primary.focus({preventScroll:true});
    nextTrack.hidden=!transition;
    if (transition) write('next-cue',String(state.nextCountdown));
    if (!canChoose) {
      write('session-pay','+'+money(live ? state.pay : 0));
      write('assembled',String(live ? state.perfect+state.good : 0));
    }
    syncFever(state);
    const comboText = status==='playing' && state.combo>=2 ? state.combo+' Combo!' : '';
    combo.hidden = !comboText;
    if (combo.textContent !== comboText) {
      combo.textContent = comboText;
      comboRise?.cancel();
      if (comboText && combo.animate && !reduceMotion.matches) {
        comboRise = combo.animate([
          {opacity:0, transform:'translate(-50%, calc(-100% + 10px))'},
          {opacity:1, transform:'translate(-50%, -100%)'}
        ], {duration:170,easing:'cubic-bezier(.2,.75,.35,1)'});
      }
    }
    const count=$('count-cue');
    const countdown=state.startCountdown || state.countdown;
    count.hidden=!countdown;
    if (countdown) write('count-number',String(countdown));
    updateSound(state);
    if (status==='result' && previous!=='result') {
      if (tutorial) onTutorialFinish?.(state.pay);
      else openDialog('result',state);
    }
  }
  function onJudge(judge) {
    const notice=judgement;
    notice.className='judgement '+(judge.fever?'fever':judge.kind)+(judge.accent?' accent':'');
    notice.textContent=judge.fever?'Fever!':judge.kind==='perfect'?'PERFECT!':judge.kind==='good'?'GOOD!':judge.kind.toUpperCase();
    if (judge.kind==='pass' || judge.earned || judge.reason==='defective') {
      const detail=document.createElement('small');
      detail.textContent=judge.kind==='pass' ? '콤보 유지' : judge.reason==='defective' ? '금 간 변기는 흘려보내세요'
        : (judge.kind==='good'?(judge.early?'조금 빠름':'조금 늦음')+' · ':'')+'+'+money(judge.earned);
      notice.append(detail);
    }
    notice.style.opacity='1';
    judgementShownAt=performance.now();
    judgementStamp?.cancel();
    if (!judge.earned) return;
    try { navigator.vibrate?.(10); } catch {}

    if (reduceMotion.matches) return;
    if (notice.animate) {
      const scale = judge.accent ? 1.26 : 1.15;
      judgementStamp = notice.animate([{transform:'scale('+scale+')'},{transform:'scale(1)'}],
        {duration:156,easing:'cubic-bezier(.19,.89,.31,1)'});
    }
    if (scene.animate) {
      impactShake?.cancel();
      impactShake = scene.animate([
        {transform:'translateY(0)'},
        {transform:'translateY(1px)', offset:.22},
        {transform:'translateY(-1px)', offset:.48},
        {transform:'translateY(0)'}
      ], {duration:78});
    }
  }

  readPreferences();
  const engine = new RhythmEngine({loop:!tutorial,excludedCharts,getAssemblyPay,getPressEffects,
    getFeverCharge:capacity=>tutorial ? 0 : savedFeverCharge(getShifts() ?? [],outbox.receipts,capacity),
    onChange:syncInterface,onJudge,onRoundEnd:recordResult});
  if (selectedChart) engine.prepare(selectedChart);
  function updateSound(state=engine.getState()) {
    const playbackFailed = engine.running && !state.audioAvailable;
    if (state.audioAvailable) write('announce','');
    if (tutorial) return;
    const enabled=!muted && !playbackFailed;
    const label=muted?'사운드 꺼짐':playbackFailed?'사운드 다시 켜기':'사운드 켜짐';
    const button=$('sound');
    button.setAttribute('aria-pressed',String(enabled));
    button.setAttribute('aria-label',label);
    button.title=label;
    button.querySelector('.ico').className='ico '+(enabled?'sound-ico':'mute-ico');
  }
  function setMuted(value) {
    muted=value;
    engine.setMuted(value);
    try {localStorage.setItem(workshopMuteKey,value?'1':'0');} catch {}
  }
  listen($('sound'),'click',async()=>{
    const button=$('sound');
    if (button.hasAttribute('aria-busy')) return;
    const retry=engine.running && !engine.getState().audioAvailable;
    setMuted(retry ? false : !muted);
    playMenuClick();
    if (!retry) return;
    button.setAttribute('aria-busy','true');
    try {
      if (!await engine.restoreAudio() && engine.running)
        $('announce').textContent='화면 박자로 계속 진행합니다.';
    } finally {button.removeAttribute('aria-busy');}
  });

  function selectChart(chart) {
    if (chart===selectedChart) return;
    if (status==='result') closeDialog();
    selectedChart=chart;
    if (chart) {
      engine.prepare(chart);
      try {localStorage.setItem(beatKey,chart.id);} catch {}
    }
  }
  for (const option of beatOptions) listen(option,'click',()=>{
    if (registering || picker.inert || option.disabled) return;
    setPicker(false,true);
    selectChart(charts.get(option.dataset.chart));
    syncInterface(engine.getState());
  });
  for (const toggle of beatToggles) listen(toggle,'change',()=>{
    if (registering || picker.inert) return;
    playMenuClick();
    const id=toggle.dataset.playlistChart;
    if (toggle.checked) excludedCharts.delete(id);
    else excludedCharts.add(id);
    try {localStorage.setItem(playlistKey,JSON.stringify([...excludedCharts]));} catch {}
    if (selectedChart && excludedCharts.has(selectedChart.id)) selectChart(nextChart(selectedChart,excludedCharts));
    else if (!selectedChart && toggle.checked) selectChart(charts.get(id));
    syncInterface(engine.getState());
  });

  async function play(resuming=false) {
    if (registering || (!resuming && !selectedChart)) return;
    closeDialog();
    setPicker(false);
    primary.focus({preventScroll:true});
    const attempt=++playAttempt;
    registering=true;
    primary.setAttribute('aria-busy','true');
    syncInterface(engine.getState());
    try {
      if (resuming) await engine.resume();
      else {
        if (!tutorial) roundKey=newRoundKey();
        await engine.start(selectedChart);
      }
      if (listeners.signal.aborted || playAttempt!==attempt) return;
      if (!engine.getState().audioAvailable && !muted) {
        $('announce').textContent='이 브라우저에서 소리를 시작할 수 없어 화면 박자로 진행합니다.';
      }
    } catch {
      if (listeners.signal.aborted || playAttempt!==attempt) return;
      engine.pause();
      if (!listeners.signal.aborted) write('announce','게임을 시작하지 못했어요. 다시 눌러주세요.');
    } finally {
      if (!listeners.signal.aborted && playAttempt===attempt) {
        registering=false;
        primary.removeAttribute('aria-busy');
        syncInterface(engine.getState());
      }
    }
  }
  function isHitting() {
    return status==='playing' || status==='countdown';
  }
  function hit(stamp) {
    if (isHitting()) engine.hit(stamp);
  }
  function primaryAction(stamp) {
    if (registering || primary.disabled) return;
    if (status==='idle' || status==='result' || status==='paused') {
      playMenuClick();
      play(status==='paused');
    } else hit(stamp);
  }
  function stopNext() {
    const result=engine.cancelNext();
    if (!result) return;
    playSettlementSound(result.pay);
    openDialog('result',result);
  }
  listen(quitNext,'click',stopNext);
  // Score pointer presses on contact. Keyboard clicks use the same button.
  let scoredPointer=false;
  listen(primary,'pointerdown',event=>{
    if (!event.isPrimary || event.button!==0) return;
    scoredPointer=isHitting();
    if (!scoredPointer) return;
    event.preventDefault();
    hit(event.timeStamp);
  });
  listen(primary,'click',event=>{
    const alreadyScored=scoredPointer && event.detail!==0;
    scoredPointer=false;
    if (!alreadyScored) primaryAction(event.timeStamp);
  });
  listen(field,'pointerdown',event=>{
    if (!event.isPrimary || event.button!==0) return;
    if (event.target.closest?.('button')) return;
    if (isHitting()) {event.preventDefault(); hit(event.timeStamp);}
  });
  function showPauseMenu() {
    if (!controlsLocked) return;
    if (registering) {
      playAttempt++;
      registering=false;
      primary.removeAttribute('aria-busy');
    }
    engine.pause({keepRound:true});
    if (!tutorial) openDialog('pause');
  }
  listen(pauseButton,'click',showPauseMenu);
  for (const [button,kind] of workshopActions) listen(button,'click',()=>{
    if (!controlsLocked) onOpenWorkshopMenu(kind,button);
  });

  listen(root,'keydown',event=>{
    if (event.defaultPrevented || event.target.closest?.('dialog') ||
        (modal.open && modal.dataset.view!=='result') || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key==='Escape' && picker && !picker.inert) {
      event.preventDefault();setPicker(false,true);return;
    }
    if (event.key==='Tab' && picker && !picker.inert) {
      requestAnimationFrame(()=>{
        if (picker.isConnected && !musicSettings.contains(root.getRootNode().activeElement)) setPicker(false);
      });
    }
    const isSongOption=beatOptions.includes(event.target);
    if ((event.target===musicToggle || isSongOption) && (event.key==='ArrowDown' || event.key==='ArrowUp')) {
      const direction=event.key==='ArrowDown'?1:-1;
      const enabled=beatOptions.filter(option=>!option.disabled);
      const current=isSongOption?enabled.indexOf(event.target):direction>0?-1:enabled.length;
      event.preventDefault();
      setPicker(true);
      enabled[Math.max(0,Math.min(enabled.length-1,current+direction))]?.focus();
      return;
    }
    if (event.code==='Escape' && controlsLocked) {
      event.preventDefault();event.stopPropagation();showPauseMenu();return;
    }
    if (status==='transition' || status==='starting') return;
    if (event.code!=='Space' && event.code!=='Enter') return;
    if (event.target.closest?.('button,input') && event.target!==primary) return;
    event.preventDefault();
    if (event.repeat) return;
    primaryAction(event.timeStamp);
  });

  function closeDialog() {
    if (modal.open) modal.close();
  }
  function dialogAction(label, act, alternate=false) {
    const button=document.createElement('button');
    button.className=alternate?'quiet':'action';
    button.textContent=label;
    button.addEventListener('click',act);
    $('dialog-actions').append(button);
  }
  function openDialog(which,state=engine.getState()) {
    if (leaving) return;
    if (modal.open && modal.dataset.view!==which) closeDialog();
    modal.dataset.view=which;
    $('dialog-actions').replaceChildren();
    const body=$('dialog-body');
    const pausing=which==='pause';
    write('dialog-title',pausing?'일시정지':state.endedEarly?'중간 정산':'작업 정산');
    body.innerHTML='<div class="dialog-metric"><span></span><strong>+'+money(state.pay)+'</strong></div>';
    body.querySelector('.dialog-metric span').textContent=pausing?'지금까지 번 성과급':'작업 성과급';

    if (pausing) {
      dialogAction('끝내고 정산',()=>{
        engine.finish();
        playSettlementSound(state.pay);
      },true);
      dialogAction('이어서 하기',()=>{closeDialog();play(true);});
    } else {
      const stat=(label,value)=>'<div><small>'+label+'</small><b>'+value+'</b></div>';
      body.insertAdjacentHTML('beforeend',
        '<div class="stat-grid">'+stat('결합 완료',state.perfect+state.good)+stat('정확도',state.accuracy+'%')+stat('최대 콤보',state.maxCombo)+
        stat('PERFECT',state.perfect)+stat('GOOD',state.good)+stat('MISS',state.miss+state.stray)+'</div>');
      if (state.pass) {
        const protection=document.createElement('p');
        protection.textContent=`설비 PASS로 콤보 유지 ${state.pass}회`;
        body.append(protection);
      }
      dialogAction('돌아가기',()=>{closeDialog();engine.stop();primary.focus();});
    }
    updatePaymentStatus();
    if (!modal.open) modal.showModal();
    else closeButton.focus();
  }
  listen(closeButton,'click',closeDialog);
  listen(modal,'click',event=>{
    if (event.target===modal) {
      const r=modal.getBoundingClientRect();
      if (event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) closeDialog();
    }
  });

  let previousFrame=-Infinity;
  let camera;
  function petCat(cat) {
    if (!painted || controlsLocked || modal.open || leaving) return;
    const now = performance.now();
    if (!petCharacter(petHands[cat],now)) return;
    const prior = catStrokes[cat];
    const continuing = prior && now-prior.startedAt<petDuration;
    catStrokes[cat] = {startedAt:now-(continuing ? petDuration*.29 : 0)};
    previousFrame=-Infinity;
    if (!muted) {
      prepareGameAudio();
      playGameSound('pet');
    }
  }
  function resizeScene() {
    const {clientWidth:width,clientHeight:height} = gameScreen;
    if (width>0 && height>0) {
      const fieldEnd = field.offsetTop + field.clientHeight;
      const screen = gameScreen.getBoundingClientRect();
      const arrow = returnHome?.getBoundingClientRect();
      const shortcut = arrow && {left:arrow.left-screen.left,top:arrow.top-screen.top,bottom:arrow.bottom-screen.top};
      camera = workshopCamera(width,height,fieldEnd,field.offsetTop,shortcut);
      if (tutorialTarget) {
        const half=PRESS.padHalf+PRESS.seatHalf;
        const area=projectSceneArea({
          x:STATION.x-half,y:STATION.lowerTop-21,width:2*half,height:STATION.beltTop-STATION.lowerTop+25,
        },camera,width,height);
        Object.assign(tutorialTarget.style,{
          left:area.left+'px',top:area.top+'px',width:area.width+'px',height:area.height+'px',
        });
      }
      const card = investmentCard?.getBoundingClientRect();
      const menu = menus?.getBoundingClientRect();
      for (const [cat,area] of Object.entries(workshopCatAreas)) {
        if (!petTargets[cat] || !petHands[cat]) continue;
        const target = projectSceneArea(area,camera,width,height);
        let shift = cat==='worker' ? camera.workerOffset ?? 0 : 0;
        target.left += shift*width/camera.width;
        if (cat==='beam' && card && screen.top+target.top<card.bottom && screen.top+target.top+target.height>card.top) {
          // On short screens the cat can sit farther along the beam, between the two HUD panels.
          shift = Math.max(0,Math.ceil((card.right-screen.left+2-target.left)*camera.width/width));
          camera.beamOffset = shift;
          target.left += shift*width/camera.width;
        }
        if (cat==='beam' && menu && screen.top+target.top<menu.bottom && screen.top+target.top+target.height>menu.top) {
          target.width = Math.min(target.width,Math.max(0,menu.left-screen.left-target.left));
        }
        Object.assign(petTargets[cat].style,{
          left:target.left+target.width/2+'px',
          top:target.top+target.height/2+'px',
          width:target.width+'px',
          height:target.height+'px',
        });
        const [x,y]=area.crown;
        const hand=projectSceneArea({x:x+shift-13,y:y-10,width:22,height:14},camera,width,height);
        Object.assign(petHands[cat].style,{left:hand.left+'px',top:hand.top+'px',width:hand.width+'px'});
      }
      // World y=0 is around the cat's ears. Leave room for its jump.
      const comboBottom = Math.round((camera.y-8)*height/camera.height);
      combo.style.setProperty('--combo-top',Math.max(32,comboBottom)+'px');
      combo.style.setProperty('--fever-combo-lift',Math.round(20*height/camera.height)+'px');
      previousFrame = -Infinity;
    }
  }
  const resizeObserver = window.ResizeObserver ? new ResizeObserver(resizeScene) : null;
  if (resizeObserver) {
    resizeObserver.observe(field);
    if (!tutorial) {
      resizeObserver.observe(host.querySelector('.pov-accounts'));
      resizeObserver.observe(investmentCard);
    }
  }
  else listen(window,'resize',resizeScene);
  resizeScene();

  let animationFrame;
  function animate(now) {
    animationFrame = requestAnimationFrame(animate);
    if (!artLoaded || !camera || document.hidden || (modal.open && modal.dataset.view!=='result')) return;
    const still=reduceMotion.matches;
    const pets=still?{}:{beam:petPressure(catStrokes.beam,now),worker:petPressure(catStrokes.worker,now)};
    const running=isHitting();
    const starting=status==='starting';
    const transition=status==='transition';
    const interval=running || starting || transition || pets.beam || pets.worker ? 14 : status==='paused'||still ? 150 : 32;
    if (now-previousFrame<interval) return;
    previousFrame=now;
    const waiting=status==='idle'||status==='result';
    const effectsChanged=waiting && engine.refreshPressEffects();
    const state=engine.getState();
    if (effectsChanged) syncFever(state);
    const beat=still ? .12 : (now-waitingSince)*SEAT_CHART.bpm/60000;
    const frame=waiting ? {...waitingFrame(beat),feverCharge:state.feverCharge,rechargeHits:state.rechargeHits} : state;
    if (waiting && registering) frame.notes=[];
    drawStage(scene,frame,still,camera,pets,getAvatar());
    if (!painted) {
      painted=true;
      onReady?.();
      if (!hostScreen?.inert) ($(initialFocus) ?? primary).focus({preventScroll:true});
    }
    if (now-judgementShownAt>290 || (!running && !transition)) judgement.style.opacity='0';
    primary.classList.toggle('pressed',running && state.pressAge<.088);
    if (tutorial && state.mode==='playing') {
      const hitBeats=pressWindow(state.chart)*state.chart.bpm/60;
      const next=state.notes.find(note=>note.status==='pending' && !note.defective && note.beat>=state.beat-hitBeats);
      const remaining=next?next.beat-state.beat:Infinity;
      const aligned=remaining<=hitBeats;
      const lead=Math.max(THROW_LEAD_BEATS,2*hitBeats);
      const approach=(lead-remaining)/(lead-hitBeats);
      const readiness=Math.floor(100*Math.max(0,Math.min(1,approach)));
      if (readiness!==tutorialReadiness) {
        tutorialReadiness=readiness;
        tutorialTarget.style.setProperty('--target-readiness',readiness+'%');
      }
      if (gameScreen.hasAttribute('data-tutorial-hit')!==aligned)
        gameScreen.toggleAttribute('data-tutorial-hit',aligned);
    }
    if (transition) {
      nextTrack.style.opacity=still ? '1' : String(Math.min(1,state.transitionElapsed/.16,state.nextRemaining/.11));
    }
  }
  function suspendBehindSheet() {
    if (!hostScreen?.inert) return;
    closeDialog();
    engine.pause();
  }
  const sheetObserver = new MutationObserver(suspendBehindSheet);
  if (hostScreen) sheetObserver.observe(hostScreen,{attributes:true,attributeFilter:['inert']});
  suspendBehindSheet();
  engine.setMuted(muted);
  animationFrame = requestAnimationFrame(animate);

  void outbox?.flush();
  // The host may leave via the tab bar as well as the workshop's own arrow.
  // Finish synchronously so a partial shift is queued before audio is disposed.
  function settleUnfinished() {
    if (!tutorial && engine.roundPay > 0) engine.finish(true);
  }
  listen(window,'pagehide',settleUnfinished);
  return {
    pet:petCat,
    destroy() {
      leaving=true;
      lockControls(false);
      settleUnfinished();
      listeners.abort();
      resizeObserver?.disconnect();
      sheetObserver.disconnect();
      cancelAnimationFrame(animationFrame);
      judgementStamp?.cancel();
      comboRise?.cancel();
      impactShake?.cancel();
      closeDialog();
      engine.destroy();
    }
  };
}
