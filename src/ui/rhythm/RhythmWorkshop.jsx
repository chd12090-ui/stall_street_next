'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { mountRhythmGame } from '../../game/rhythm/controller.js';
import { BEAT_CHARTS, SEAT_CHART, TUTORIAL_CHART } from '../../game/rhythm/score.js';
import { petDuration } from '../../game/player-character.mjs';
import { PetHand, PetTarget } from '../petting.jsx';

function Icon({ name }) {
  return <i className={`ico ${name}-ico`} aria-hidden="true" />;
}

function GameMenu({ negotiationDue }) {
  return (
    <nav className="header-menus" aria-label="게임 메뉴">
      <button id="sound" type="button" aria-label="사운드 켜짐" title="사운드 켜짐" aria-pressed={true}>
        <Icon name="sound" />
      </button>
      <div id="music-settings">
        <button
          id="music-toggle"
          type="button"
          aria-label={`음악 설정, 1번 ${SEAT_CHART.beatName}`}
          aria-expanded={false}
          aria-controls="beat-picker"
        >
          <Icon name="note" />
          <span id="beat-number" className="beat-number">1</span>
        </button>
        <button id="pause" type="button" aria-haspopup="dialog" aria-label="일시정지" title="일시정지" hidden>
          <Icon name="pause" />
        </button>
        <div className="dropdown-panel" id="beat-picker" role="group" aria-label="곡 선택" inert>
          {BEAT_CHARTS.map((chart, index) => (
            <div className="beat-row" key={chart.id}>
              <button
                type="button"
                data-chart={chart.id}
                aria-label={`${index + 1}번 ${chart.beatName}`}
                aria-pressed={index === 0}
              >
                <Icon name="note" />
                <span className="beat-number">{index + 1}</span>
              </button>
              <label className="beat-toggle">
                <input
                  className="sr"
                  type="checkbox"
                  defaultChecked
                  data-playlist-chart={chart.id}
                  aria-label={`${index + 1}번 ${chart.beatName} 재생 포함`}
                />
                <span className="beat-check" aria-hidden="true"><Icon name="check" /></span>
              </label>
            </div>
          ))}
        </div>
      </div>
      <button id="pay-negotiation" className="workshop-menu-action" type="button" aria-haspopup="dialog"
        data-today-action={negotiationDue?'':undefined} aria-describedby={negotiationDue?'workshop-today-action':undefined}>
        <Icon name="salary-raise" /><span>급여 협상</span>
      </button>
      <span className="sr" id="workshop-today-action">오늘 할 일</span>
      <button id="press-investment" className="workshop-menu-action" type="button">
        <Icon name="press" /><span>설비 투자</span>
      </button>
      <button id="subcontract" className="workshop-menu-action" type="button">
        <Icon name="crew" /><span>2차 하청</span>
      </button>
    </nav>
  );
}

function GameField() {
  return (
    <section className="field" id="field" aria-label="리듬 포장 게임">
      <div id="count-cue" className="count-cue cue-panel" role="status" hidden>
        <span id="count-number" className="cue-number" />
      </div>
      <section className="next-track" id="next-track" aria-label="다음 곡" hidden>
        <p id="next-cue" className="cue-panel cue-number" role="status" />
        <button id="quit-next" className="quit-next" type="button">그만하기</button>
      </section>
      <div id="judgement" className="judgement" aria-hidden="true" />
      <div id="live-stats" className="live-stats" hidden>
        <div><span>이번 성과급</span><strong id="session-pay">+0원</strong></div>
        <div><span>포장 완료</span><strong id="assembled">0</strong></div>
      </div>
    </section>
  );
}

function RoundClock({ tutorial = false }) {
  return (
    <div className={tutorial?'clock tutorial-clock':'clock'} id="round-clock" role="timer" aria-label="남은 시간" hidden>
      <Icon name="clock" />
      <span id="remaining" />
    </div>
  );
}

function WorkshopField({ options, scope, negotiationDue, tutorial }) {
  const root = useRef(null);
  const controller = useRef(null);
  useEffect(() => {
    const game = mountRhythmGame(root.current, {
      scope,
      tutorial,
      onReady: options.current.onReady,
      initialFocus: options.current.initialFocus,
      onPayout: options.current.onPayout,
      onOpenWorkshopMenu: (kind, button) => options.current.onOpenWorkshopMenu(kind, button),
      onPlayingChange: locked => options.current.onPlayingChange?.(locked),
      onTutorialFinish: pay => options.current.onTutorialFinish?.(pay),
      getShifts: () => options.current.shifts,
      getAssemblyPay: options.current.getAssemblyPay && (() => options.current.getAssemblyPay()),
      getPressEffects: () => options.current.pressEffects,
      getAvatar: () => options.current.avatar,
    });
    controller.current = game;
    return () => {
      game.destroy();
      controller.current = null;
    };
  }, [scope, options, tutorial]);
  return (
    <div className="rhythm-game" ref={root}>
      <div className="phone" id="game-screen">
        <canvas
          id="scene"
          width={144}
          height={116}
          aria-label="리듬 포장 작업장. 상품이 기계 아래로 오면 PUSH를 누르세요. 쥐가 지나갈 때는 기다리세요."
        />
        {!tutorial && <header className="topbar">
          <GameMenu negotiationDue={negotiationDue}/>
        </header>}
        {!tutorial && <slot name="home-hud"/>}
        {tutorial && <>
          <RoundClock tutorial/>
          <span id="tutorial-press-target" className="tutorial-press-target" aria-hidden="true"/>
        </>}
        <GameField />
        {!tutorial && <>
          <slot name="pet-hands" />
          <PetTarget id="pet-beam" className="workshop-pet-target" label="라벨기 위 고양이 쓰다듬기" onPet={()=>controller.current?.pet('beam')}/>
          <PetTarget id="pet-worker" className="workshop-pet-target" label="작업대 고양이 쓰다듬기" onPet={()=>controller.current?.pet('worker')}/>
          <div id="fever-battery" className="sr" role="meter" aria-label="피버 배터리" aria-valuemin={0} />
        </>}
        <p id="combo" className="combo-count" hidden />
        <footer className="control-deck">
          <div className="control-caption">
            <p className="start-hint" id="start-hint">{tutorial?`PUSH를 누르면 ${TUTORIAL_CHART.duration}초 동안 작업해.`:'눌러서 작업 시작'}</p>
            {!tutorial && <RoundClock/>}
          </div>
          <button id="primary" className="action press-control" aria-keyshortcuts="Space"
            data-tutorial-target={tutorial?'':undefined} aria-describedby={tutorial?'start-hint':undefined}>
            <span id="primary-label">PUSH</span>
          </button>
        </footer>
        <dialog id="dialog" aria-labelledby="dialog-title">
          <div className="dialog-head">
            <h2 id="dialog-title" />
            <button type="button" id="close" aria-label="닫기"><Icon name="close" /></button>
          </div>
          <div id="dialog-body" />
          <p id="payout-status" role="status" hidden />
          <button id="retry-payout" type="button" hidden>성과급 입금 다시 시도</button>
          <div id="dialog-actions" />
        </dialog>
      </div>
      <div className="sr" role="status" id="announce" />
    </div>
  );
}

// The arcade's canvas, keyboard controls and dialogs share the home frame;
// its original artwork styles are isolated from the other game screens.
export default function RhythmWorkshop({
  onReady, onReturn, onPayout, onPlayingChange, onOpenWorkshopMenu, getAssemblyPay, pressEffects, negotiationDue,
  scope, initialFocus, avatar=0, shifts = [], children, tutorial=false, onTutorialFinish
}) {
  const host = useRef(null);
  const [shadow, setShadow] = useState(null);
  const [stylesReady, setStylesReady] = useState(false);
  const options = {onReady, onPayout, onPlayingChange, onOpenWorkshopMenu, getAssemblyPay, pressEffects, avatar, shifts, initialFocus, onTutorialFinish};
  const latest = useRef(options);
  useLayoutEffect(() => { latest.current = options; });
  useLayoutEffect(() => {
    setShadow(host.current.shadowRoot || host.current.attachShadow({mode: 'open'}));
  }, []);
  return <>
    <div ref={host} className="rhythm-workshop" data-tutorial={tutorial||undefined} role="region" aria-label="리듬 포장 작업장"
      style={{display:'block',height:'100%',width:'100%',minHeight:tutorial?0:undefined}}>
      {!tutorial && children}
      {/* The slot keeps the hands in the scene while using the same animation styles as home. */}
      {!tutorial && ['beam','worker'].map(cat=><div key={cat} slot="pet-hands" className="workshop-pet-hand"
        data-workshop-cat={cat} data-pet-stage="" style={{'--pet-duration':petDuration+'ms'}}>
        <PetHand/>
      </div>)}
    </div>
    {shadow && createPortal(<>
      <link rel="stylesheet" href="/rhythm/workshop.css" onLoad={()=>setStylesReady(true)} onError={onReturn}/>
      {stylesReady&&<WorkshopField options={latest} scope={scope} negotiationDue={negotiationDue} tutorial={tutorial}/>}
    </>, shadow)}
  </>;
}
