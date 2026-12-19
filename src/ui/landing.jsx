import React, {useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import {createRoomGate} from './room-gate.mjs';
import {TutorialFlow} from './tutorial-flow.jsx';
import {StallIllustration} from './home-art.jsx';
import {Icon} from './controls.jsx';
import {LanguageMenu} from './language-menu.jsx';
import {bindSelectionAudio,playGameSound} from '../game/game-audio.mjs';
import {friendAvatarSrc} from '../game/friend-avatar.mjs';

function RoomCover({stage = 'entry', avatar, children}) {
  return <main id="room-lobby" data-stage={stage} aria-labelledby="room-game-title">
    <header className="room-cover">
      <div className="room-wordmark">
        <span className="room-imprint" lang="en">STALL STREET</span>
        <h1 id="room-game-title">변기투자</h1>
      </div>
      <StallIllustration avatar={avatar}/>
    </header>
    {children}
  </main>;
}

export function RoomChoices({gate, state}) {
  const {pending, error, focus, resume} = state;
  const busy = Boolean(pending);
  const solo = useRef(null);
  const friend = useRef(null);
  useLayoutEffect(() => {
    if (focus === 'primary') solo.current?.focus({preventScroll:true});
    if (focus === 'friend') friend.current?.focus({preventScroll:true});
  }, [focus]);
  return <section className="room-panel" aria-labelledby="room-heading" aria-busy={busy}>
    <div className="room-panel-heading">
      <h2 id="room-heading">게임 시작</h2>
      <LanguageMenu className="ui-compact room-key" disabled={busy}/>
    </div>
    {error && <p id="room-error" className="room-error" role="alert">{error}</p>}
    <div className="room-actions">
      <button ref={solo} type="button" className="ui-control room-key room-key-primary" data-room-guest="" disabled={busy}
        onClick={() => void gate.admit('guest')}>
        <Icon name="person"/>{pending === 'guest' ? '게임 여는 중…' : '혼자하기' + (resume?.guest ? '(이어하기)' : '')}
      </button>
      <button ref={friend} type="button" className="ui-control room-key" data-room-friend="" disabled={busy}
        onClick={() => void gate.admit('friend')}>
        <Icon name="users"/>{pending === 'friend' ? '방 여는 중…' : '친구랑 함께 하기' + (resume?.multiplayer ? '(이어하기)' : '')}
      </button>
    </div>
  </section>;
}

function RoomHall({stage, title, titleRef, gate, pending, children}) {
  return <main id="room-lobby" className="room-hall" data-stage={stage} aria-labelledby="room-hall-title">
    <header className="room-hall-header">
      <button type="button" className="ui-control ui-icon room-key room-back" data-room-back="" aria-label="뒤로가기"
        disabled={Boolean(pending)} onClick={gate.back}><Icon name="down" extra="room-back-arrow"/></button>
      <h1 id="room-hall-title" ref={titleRef} tabIndex={-1}>{title}</h1>
    </header>
    {children}
  </main>;
}

export function JoinRoom({gate, state}) {
  const {invitation, pending, error, focus} = state;
  const [code, setCode] = useState(invitation);
  const field = useRef(null);
  const busy = Boolean(pending);
  useLayoutEffect(() => {
    if (focus === 'code') field.current?.focus();
  }, [focus, error]);
  return <RoomHall stage="join" title="친구 방 참가" gate={gate} pending={pending}>
    <form id="room-form" className="room-hall-content" aria-busy={busy} onSubmit={event => {
      event.preventDefault();
      void gate.admit('join', code);
    }}>
      <div className="room-console">
        <label className="room-field" htmlFor="room-code-field">방 코드</label>
        <input id="room-code-field" ref={field} name="code" autoComplete="off" autoCapitalize="characters" enterKeyHint="go" spellCheck={false}
          maxLength={48} placeholder="영문·숫자 8자리" value={code} required disabled={busy}
          aria-invalid={Boolean(error)} aria-describedby={error ? 'room-error' : undefined} onChange={event => setCode(event.target.value)}/>
        {error && <p id="room-error" className="room-error" role="alert">{error}</p>}
        <button type="submit" className="ui-control room-key room-key-primary" disabled={busy}>
          {busy ? '참가하는 중…' : '참가하기'}
        </button>
      </div>
    </form>
  </RoomHall>;
}

function RoomInvitation({code, inviteUrl}) {
  const [panel, setPanel] = useState(null);
  const [copied, setCopied] = useState(false);
  const dialog = useRef(null);
  const field = useRef(null);
  const toastTimer = useRef(null);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  useLayoutEffect(() => {
    if (!panel) return;
    if (!dialog.current.open) dialog.current.showModal();
    if (panel.manual) { field.current?.focus(); field.current?.select(); }
  }, [panel]);

  async function copy(value, kind) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      setPanel({kind, value, manual:true});
      return;
    }
    if (!dialog.current) return;
    if (dialog.current.open) dialog.current.close();
    clearTimeout(toastTimer.current);
    setCopied(true);
    toastTimer.current = setTimeout(() => setCopied(false), 2100);
  }
  async function shareInvite() {
    const url = inviteUrl(code);
    if (navigator.share) {
      try {
        await navigator.share({title:'변기투자', url});
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    setPanel({kind:'link', value:url});
  }
  const linkPanel = panel?.kind === 'link';
  return <div className="room-invitation">
    <div className="room-ticket">
      <div><span>방 코드</span>
        <strong id="room-created-code">{code.slice(0,4)} {code.slice(4)}</strong>
      </div>
      <button type="button" className="ui-control ui-icon room-key room-copy-code" data-room-copy-code="" aria-label="방 코드 복사"
        onClick={() => void copy(code, 'code')}>
        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
          <path fillRule="evenodd" d="M2 1h9v2H4v8H2zM6 5h8v10H6zM8 7v6h4V7z"/>
        </svg>
      </button>
    </div>
    <button type="button" className="room-quiet room-share" data-room-share="" aria-haspopup="dialog" onClick={() => void shareInvite()}>
      <Icon name="share"/>초대 링크 공유
    </button>
    <dialog ref={dialog} className="room-share-dialog" aria-labelledby="room-share-title" onClose={() => setPanel(null)}>
      {panel && <>
        <header className="room-share-title">
          <h2 id="room-share-title">{linkPanel ? '초대 링크 공유' : '방 코드 복사'}</h2>
          <form method="dialog"><button type="submit" className="ui-control ui-icon ui-compact room-key" aria-label="닫기"><Icon name="close"/></button></form>
        </header>
        <input ref={field} aria-label={linkPanel ? '초대 링크' : '방 코드'} readOnly value={panel.value} onFocus={event => event.target.select()}/>
        {panel.manual ? <p>선택된 내용을 복사해 줘.</p> : <button type="button" className="ui-control room-key room-key-primary"
          onClick={() => void copy(panel.value, panel.kind)}>링크 복사</button>}
      </>}
    </dialog>
    <div className={'room-toast' + (copied ? ' show' : '')} role="status">{copied ? '복사완료!' : ''}</div>
  </div>;
}

function RoomMembers({room, pending, ready, onJoin, onRemove}) {
  const members = room.members ?? [{number:1, nickname:room.nickname, avatar:room.avatar, own:true, host:room.host}];
  const heading = useRef(null);
  return <section className="room-members" aria-label="참가자 목록">
    <header className="room-roster">
      <p id="room-member-status" className="room-member-status" role="status" data-ready={ready} ref={heading} tabIndex={-1}>
        <Icon name="users"/>참가자 {room.participants}명
      </p>
      <button type="button" className="room-quiet room-join" data-room-join="" onClick={onJoin} disabled={Boolean(pending)}>
        <Icon name="room-join"/>다른 방 참가
      </button>
    </header>
    <ul className="room-member-list" role="list">
      {members.map(person => <li key={person.number} className="room-member" data-own={person.own || undefined}>
        <span className="room-member-portrait">
          <img className="room-member-avatar" src={friendAvatarSrc(person.avatar)} width={28} height={28} alt=""/>
          {person.host && <i className="room-host-crown" role="img" aria-label="방장"/>}
        </span>
        <strong>{person.nickname}</strong>
        {person.own && <span className="room-own-badge">나</span>}
        {room.host && !person.own && !person.host && <button type="button" className="ui-control ui-compact room-remove-member"
          aria-label={person.nickname + ' 내보내기'} disabled={Boolean(pending)} onClick={async () => {
            await onRemove(person.number);
            heading.current?.focus({preventScroll:true});
          }}>내보내기</button>}
      </li>)}
    </ul>
  </section>;
}

export function WaitingRoom({gate, state, inviteUrl}) {
  const {room, pending, status} = state;
  const heading = useRef(null);
  useLayoutEffect(() => { heading.current?.focus({preventScroll:true}); }, []);
  const ready = room.started || room.participants >= 2;
  return <RoomHall stage="wait" title="방 대기실" titleRef={heading} gate={gate} pending={pending}>
    <section id="room-created" className="room-hall-content" aria-label="방 참가 및 시작" aria-busy={Boolean(pending)}>
      <div className="room-console">
        <p id="room-created-hint">코드나 초대 링크를 보내 줘. 둘 이상 모이면 시작할 수 있어.</p>
        <RoomInvitation code={room.code} inviteUrl={inviteUrl}/>
      </div>
      <RoomMembers room={room} pending={pending} ready={ready} onJoin={gate.join} onRemove={gate.removeMember}/>
      <div className="room-hall-footer">
        {status && <p className="room-error" role="alert">{status}</p>}
        {room.host || room.started ? <button type="button" className="ui-control room-key room-key-primary" data-room-play=""
          disabled={!ready || Boolean(pending)} onClick={() => void gate.start()}>{pending === 'start' ? '게임 시작 중…' : '게임 시작'}</button>
          : <p className="room-wait-note" role="status">방장이 시작하면 함께 게임에 들어가.</p>}
      </div>
    </section>
  </RoomHall>;
}

function RetryGame({avatar}) {
  const retry = useRef(null);
  useLayoutEffect(() => { retry.current?.focus(); }, []);
  return <RoomCover stage="retry" avatar={avatar}><section className="room-panel" aria-labelledby="room-retry-title">
    <h2 id="room-retry-title">게임을 불러오지 못했어</h2>
    <p>연결을 확인하고 다시 시도해 줘.</p>
    <div className="room-actions"><button ref={retry} type="button" className="ui-control room-key room-key-primary" data-room-play=""
      onClick={() => location.reload()}>다시 시도</button></div>
  </section></RoomCover>;
}

function Landing({gate, inviteUrl, roomSoundEnabled, roomGameAvatar, frame, onReady}) {
  const state = useSyncExternalStore(gate.subscribe, gate.getSnapshot, gate.getSnapshot);
  const welcomeOnArrival = useRef(false);
  useEffect(() => {
    void gate.initialize();
    return gate.dispose;
  }, [gate]);
  useLayoutEffect(() => {
    if (state.page === 'game') {
      delete frame.dataset.roomGate;
      if (state.focus === 'game') {
        const target = frame.querySelector('[role="dialog"] [tabindex="-1"]') || frame.querySelector('#screen');
        target?.focus({preventScroll: true});
      }
      onReady();
    } else {
      frame.dataset.roomGate = ['loading','tutorial'].includes(state.page) ? state.page : 'lobby';
      if(state.page==='choices'&&welcomeOnArrival.current){
        welcomeOnArrival.current=false;
        playGameSound('tutorialWelcome');
      }
    }
  }, [frame, onReady, state.page, state.focus]);
  switch (state.page) {
    case 'loading': return null;
    case 'game': return null;
    case 'tutorial': return <TutorialFlow sound={roomSoundEnabled()} progress={state.training}
      onProgress={gate.rememberTraining} onSkip={()=>gate.finishGuide()} onFinish={()=>{
        welcomeOnArrival.current=roomSoundEnabled();
        gate.finishGuide({completed:true});
      }}/>;
    case 'failed': return <RetryGame avatar={state.room?roomGameAvatar():0}/>;
    case 'waiting': return <WaitingRoom key={state.room.code} gate={gate} state={state} inviteUrl={inviteUrl}/>;
    default: return state.joining ? <JoinRoom gate={gate} state={state}/> : <RoomCover avatar={state.room?roomGameAvatar():0}>
      <RoomChoices gate={gate} state={state}/>
    </RoomCover>;
  }
}

export async function mountLanding() {
  const frame = document.getElementById('frame');
  const roomRoot = document.getElementById('room-root');
  const root = createRoot(roomRoot);
  try {
    const session = await import('../game/room-session.mjs');
    const gate = createRoomGate(session, {
      readUrl: () => new URL(location.href),
      replaceUrl: url => history.replaceState(history.state, '', url),
      loadGame: (fromLobby, lobbyKey) => {
        frame.toggleAttribute('data-lobby-play',fromLobby);
        frame.dataset.lobbyTutorial=lobbyKey;
        return import('../game/app.mjs');
      },
    });
    const unbindSelectionAudio = bindSelectionAudio(roomRoot, session.roomSoundEnabled);
    root.render(<Landing gate={gate} inviteUrl={session.roomInviteUrl} roomSoundEnabled={session.roomSoundEnabled}
      roomGameAvatar={session.roomGameAvatar} frame={frame} onReady={() => queueMicrotask(() => {
      unbindSelectionAudio();
      root.unmount();
    })} />);
  } catch {
    frame.dataset.roomGate = 'lobby';
    root.render(<RetryGame />);
  }
}
