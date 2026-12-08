import {tutorialRequiredPay} from '../game/tutorial-practice.mjs';

const beforePurchase=['work','invite','market','detail','buy'];
const tradeSteps=[...beforePurchase,'filled','wait','rise','news','ownership','reward'];
const trainingVersion=5;
const firstTraining=Object.freeze({version:trainingVersion,step:'work',pay:0});
function restoreTraining(draft){
  if(![4,trainingVersion].includes(draft?.version)||!tradeSteps.includes(draft.step)||!Number.isSafeInteger(draft.pay))return firstTraining;
  const pay=draft.version===4?draft.pay*10:draft.pay;
  if(!Number.isSafeInteger(pay)||pay<0||!pay&&draft.step!=='work')return firstTraining;
  const step=beforePurchase.includes(draft.step)&&pay<tutorialRequiredPay?'work':draft.step;
  return {version:trainingVersion,step,pay};
}

// The lobby and the game share the same room service, including its in-memory guest scope.
export function createRoomGate(session, {readUrl, replaceUrl, loadGame}) {
  const initialUrl = readUrl();
  const invite = initialUrl.searchParams.get('room');
  const invitation = session.normalizeRoomCode(invite);
  const invalidInvite = invite && !invitation ? '영문과 숫자로 된 방 코드 8자리를 확인해 줘.' : '';
  const initialRoom = session.getRoomSession();
  const afterReset = initialUrl.searchParams.get('tutorial') === '1';
  const lobbyKey = session.lobbyTutorialKey(afterReset && Boolean(initialRoom));
  let state = {
    page: 'loading', room: initialRoom, joining: Boolean(invite),
    invitation, pending: '', error: '', status: '', focus: '',
  };
  const listeners = new Set();
  let waitTimer, generation = 0, disposed = false, returnToWait = false;

  function update(fields) {
    if (disposed) return;
    state = {...state, ...fields};
    for (const listener of listeners) listener();
  }
  function invalidate() {
    clearTimeout(waitTimer);
    return ++generation;
  }
  const current = ticket => !disposed && ticket === generation;
  function editUrl(action, roomCode) {
    const url = readUrl();
    const previous = url.href;
    url.searchParams.delete('tutorial');
    url.searchParams.delete('removed');
    if (action === 'back' || action === 'lobby') {
      if (action === 'back') url.searchParams.delete('room');
      url.searchParams.set('lobby', '1');
      url.hash = '';
    } else {
      url.searchParams.delete('lobby');
      if (action === 'play') url.searchParams.delete('room');
      if (action === 'wait' && url.searchParams.has('room')) url.searchParams.set('room', roomCode);
    }
    if (url.href !== previous) replaceUrl(url);
  }
  function errorMessage(error) {
    return error instanceof TypeError || error?.name === 'TimeoutError'
      ? '방에 연결하지 못했어. 잠시 뒤 다시 시도해 줘.' : error.message;
  }
  async function openGame(room, manual) {
    const ticket = invalidate();
    update({room, page: 'loading', pending: '', status: ''});
    editUrl('play');
    try {
      await loadGame(manual, lobbyKey);
      if (current(ticket)) update({page: 'game', focus: manual ? 'game' : ''});
    } catch {
      if (current(ticket)) update({page: 'failed', focus: 'retry'});
    }
  }
  function startTutorial(progress, room = state.room) {
    invalidate();
    const training = restoreTraining(progress?.practice);
    session.saveGuideProgress(0, lobbyKey, training);
    update({room, page: 'tutorial', training, focus: '', pending: '', status: ''});
  }
  function chooseAfterTutorial() {
    editUrl('lobby');
    choices({focus: state.joining ? 'code' : 'primary', error: invalidInvite});
  }
  function choices({back = false, error = '', room = state.room, focus = back ? 'primary' : '', joining = !back && state.joining,
    invitation = back ? '' : state.invitation} = {}) {
    invalidate();
    if (back) editUrl('back');
    const resume = session.roomResumeModes();
    if (afterReset && initialRoom) resume[initialRoom.mode] = false;
    update({page: 'choices', joining, invitation, pending: '', focus, error, status: '', room, resume});
  }
  function wait(room) {
    const ticket = invalidate();
    editUrl('wait', room.code);
    update({room, page: 'waiting', joining: false, pending: '', focus: 'wait', status: '', error: ''});
    async function poll() {
      try {
        const next = await session.refreshRoom();
        if (!current(ticket)) return;
        if (!next) {
          choices({back: true, room: null, error: '방을 확인할 수 없어. 방 코드를 다시 확인해 줘.'});
          return;
        }
        if (next.started && !room.started) {
          await openGame(next, true);
          return;
        }
        if (next !== state.room) update({room: next});
      } catch (error) {
        if (!current(ticket)) return;
        if ([401, 403, 404].includes(error.status)) {
          choices({back: true, room: null, error: error.reason === 'room_removed'
            ? error.message : '방을 확인할 수 없어. 방 코드를 다시 확인해 줘.'});
          return;
        }
      }
      if (current(ticket)) waitTimer = setTimeout(poll, 2000);
    }
    waitTimer = setTimeout(poll, 2000);
  }
  async function enter(room, manual) {
    if (room?.started) return openGame(room, manual);
    if (room) wait(room);
    else choices({room: null});
  }
  async function initialize() {
    disposed = false;
    const ticket = invalidate();
    if (initialUrl.searchParams.get('removed') === '1') {
      choices({back:true, error:'방장이 방에서 내보냈어.'});
      return;
    }
    const progress = session.getGuideCheckpoint(lobbyKey);
    if (progress !== 'done' && (afterReset || !initialRoom || progress)) {
      startTutorial(progress);
      return;
    }
    if (afterReset) {
      chooseAfterTutorial();
      return;
    }
    if (!initialRoom || initialUrl.searchParams.has('lobby') || (invite && state.invitation !== initialRoom.code)) {
      choices({error: invalidInvite});
      return;
    }
    try {
      const room = await session.restoreRoom();
      if (!current(ticket)) return;
      if (room?.started && !progress) {
        const oldProgress = session.getGuideCheckpoint(session.guideRunKey());
        if (oldProgress !== 'done') {
          startTutorial(oldProgress, room);
          return;
        }
      }
      await enter(room, false);
    } catch (error) {
      if (!current(ticket)) return;
      if (error.reason === 'room_removed') choices({back:true, room:null, error:error.message});
      else choices({error: errorMessage(error)});
    }
  }
  async function admit(action, rawCode) {
    if (disposed || state.page !== 'choices' || state.pending || state.joining !== (action === 'join')) return;
    const code = session.normalizeRoomCode(rawCode);
    if (action === 'join' && !code) {
      update({error: '영문과 숫자로 된 방 코드 8자리를 확인해 줘.', focus: 'code'});
      return;
    }
    const ticket = invalidate();
    update({pending: action, error: '', focus: ''});
    try {
      let room;
      if (action === 'join') room = await session.enterRoom({action, code});
      else {
        const playingSolo = action === 'guest';
        room = await session.restoreRoom(playingSolo ? 'guest' : 'multiplayer');
        if (!current(ticket)) return;
        if (!room) room = await session.enterRoom({action: playingSolo ? 'guest' : 'create', code});
      }
      if (!current(ticket)) return;
      returnToWait = false;
      if (action === 'friend' && room) wait(room);
      else await enter(room, true);
    } catch (error) {
      if (current(ticket)) update({pending: '', error: errorMessage(error), focus: action === 'join' ? 'code' : ''});
    }
  }
  async function start() {
    if (state.page !== 'waiting' || state.pending) return;
    if (state.room.started) return openGame(state.room, true);
    if (!state.room.host || state.room.participants < 2) return;
    const ticket = invalidate();
    update({pending: 'start', status: ''});
    try {
      const room = await session.startRoom();
      if (current(ticket)) await enter(room, true);
    } catch (error) {
      if (!current(ticket)) return;
      // Starting and polling may race. Restart polling after a rejected start.
      wait(state.room);
      update({status: errorMessage(error)});
    }
  }
  async function removeMember(number) {
    if (state.page !== 'waiting' || state.pending || !state.room.host) return;
    const room = state.room;
    const ticket = invalidate();
    update({pending:'remove', status:''});
    try {
      const next = await session.removeRoomMember(number);
      if (!current(ticket)) return;
      if (next.started && !room.started) await openGame(next, true);
      else wait(next);
    } catch (error) {
      if (!current(ticket)) return;
      wait(room);
      update({status:errorMessage(error)});
    }
  }
  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    initialize, admit, start, removeMember,
    rememberTraining({step,pay}) {
      if (disposed || state.page !== 'tutorial') return;
      session.saveGuideProgress(0, lobbyKey, restoreTraining({version:trainingVersion,step,pay}));
    },
    finishGuide({completed = false} = {}) {
      if (disposed || state.page !== 'tutorial') return;
      session.saveGuideProgress('done', lobbyKey, completed ? {reward: true} : null);
      chooseAfterTutorial();
    },
    join() {
      if (state.page !== 'waiting' || state.pending) return;
      returnToWait = true;
      choices({joining: true, invitation: '', focus: 'code'});
    },
    back() {
      if (state.pending) return;
      if (state.page === 'choices' && returnToWait) {
        returnToWait = false;
        wait(state.room);
      } else choices({back: true, focus: 'friend'});
    },
    dispose() { disposed = true; invalidate(); },
  };
}
