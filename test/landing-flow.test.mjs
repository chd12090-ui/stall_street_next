import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoomGate} from '../src/ui/room-gate.mjs';
import {normalizeRoomCode} from '../src/game/room-session.mjs';
import {restorePractice} from '../src/game/field-guide-model.mjs';
import {loadJsx, renderView} from '../test-support/render-jsx.mjs';
const {RoomChoices, WaitingRoom} = await loadJsx(new URL('../src/ui/landing.jsx', import.meta.url));

// The static frame the Next.js page renders before the client takes over.
const {gameFrameMarkup: html} = await import('../src/components/game-frame-markup.mjs');
const code = 'ABCD2345EFGH6789';
const gameRoom = {code, nickname: '테스트', mode: 'multiplayer', started: true, participants: 2, host: true};
const waitingRoom = {...gameRoom, started: false, participants: 1};

function fixture(t, {room = null, search = '', guide = 'done', practice = null, lobby = room ? null : 'done'} = {}) {
  let url = new URL('https://stall.example/' + search);
  const restore = Promise.withResolvers();
  const app = Promise.withResolvers();
  const appStarted = Promise.withResolvers();
  const gameEntries = [];
  const lobbyKey = 'lobby-tutorial';
  const checkpoints = new Map([[code, typeof guide === 'number' ? {page: guide, practice} : guide], [lobbyKey, lobby]]);
  const session = {
    guideRunKey: () => code,
    lobbyTutorialKey: () => lobbyKey,
    getGuideCheckpoint: key => checkpoints.get(key) ?? null,
    saveGuideProgress: (page, key, nextPractice) => checkpoints.set(key, page === 'done' ? page : {page, practice: nextPractice}),
    getRoomSession: () => room,
    normalizeRoomCode,
    restoreRoom: () => restore.promise,
    enterRoom: () => { throw new Error('unexpected admission'); },
    refreshRoom: () => room,
    startRoom: () => { throw new Error('unexpected start'); },
  };
  const gate = createRoomGate(session, {
    readUrl: () => new URL(url),
    replaceUrl: next => { url = next; },
    loadGame: fromLobby => { gameEntries.push(fromLobby); appStarted.resolve(); return app.promise; },
  });
  t.after(gate.dispose);
  function view() {
    const state = gate.getSnapshot();
    return state.page === 'waiting'
      ? renderView(WaitingRoom, {gate, state, inviteUrl: () => ''})
      : state.page === 'choices'
        ? renderView(RoomChoices, {gate, state, code: state.invitation})
        : '';
  }
  return {gate, session, lobbyKey, restore, app, appStarted, state: gate.getSnapshot, view, url: () => url, loads: () => gameEntries.length, gameEntries};
}

test('the landing stays hidden through automatic room restoration and game initialization', async t => {
  assert.match(html, /id="frame" data-room-gate="loading"/);
  assert.match(html, /id="room-loading" role="status"[\s\S]*<svg[^>]+aria-hidden="true"[\s\S]*room-loader-crash[\s\S]*게임 연결 중…/);
  assert.doesNotMatch(html, /id="room-form"/);
  const f = fixture(t, {room: gameRoom, search: '#market/0'});
  const mounted = f.gate.initialize();
  assert.equal(f.state().page, 'loading');
  f.restore.resolve(gameRoom);
  await f.appStarted.promise;
  assert.equal(f.state().page, 'loading');
  f.app.resolve();
  await mounted;
  assert.equal(f.state().page, 'game');
  assert.equal(f.url().hash, '#market/0');
  assert.deepEqual(f.gameEntries, [false]);
});

test('the landing exposes the three room choices and the screen-width picker', async t => {
  const f = fixture(t);
  await f.gate.initialize();
  assert.equal(f.state().page, 'choices');
  assert.doesNotMatch(f.view(), /<input\b/);
  assert.match(f.view(), /닉네임은 친구 탭의 설정에서 바꿀 수 있어\./);
  assert.match(f.view(), /<h2 id="room-heading">게임 시작<\/h2><label class="room-width-picker"><span>가로 크기<\/span>.*role="combobox"[^>]+aria-label="가로 크기".*>자동<\/span>/);
  for (const size of [360,390,412]) assert.ok(f.view().includes('<option value="' + size + '">' + size + 'px</option>'));
  for (const label of ['혼자 봇과 플레이하기', '방 만들기', '참가하기']) assert.ok(f.view().includes('>' + label + '<'), label);
  f.gate.join();
  assert.match(f.view(), /<input[^>]*\bname="code"/);
  assert.equal((f.view().match(/<input\b/g) ?? []).length, 1);
});

test('the landing appears after the server rejects a previously saved room', async t => {
  const f = fixture(t, {room: gameRoom});
  const mounted = f.gate.initialize();
  assert.equal(f.state().page, 'loading');
  f.restore.resolve(null);
  await mounted;
  assert.equal(f.state().room, null);
  assert.equal(f.state().page, 'choices');
});

test('an explicit landing visit exposes the choices while the old room status is pending', async t => {
  const f = fixture(t, {room: gameRoom, search: '?lobby=1'});
  await f.gate.initialize();
  assert.equal(f.state().page, 'choices');
  assert.match(f.view(), /기존 방으로 돌아가기/);
  f.restore.resolve(gameRoom);
  assert.equal(f.state().page, 'choices');
});

test('a rejected room resume clears the stale room button', async t => {
  const f = fixture(t, {room: gameRoom, search: '?lobby=1'});
  await f.gate.initialize();
  assert.match(f.view(), /기존 방으로 돌아가기/);
  f.restore.resolve(null);
  await f.gate.admit('resume');
  assert.equal(f.state().page, 'choices');
  assert.equal(f.state().room, null);
  assert.equal(f.state().focus, 'primary');
  assert.match(f.view(), /기존 방을 찾지 못했어/);
  assert.doesNotMatch(f.view(), /기존 방으로 돌아가기/);
});

test('restoring a waiting room from its invite keeps a lone host in the waiting room', async t => {
  const f = fixture(t, {room: waitingRoom, search: '?room=' + code});
  let starts = 0;
  f.session.startRoom = () => { starts++; };
  f.restore.resolve(waitingRoom);
  await f.gate.initialize();
  assert.equal(f.state().page, 'waiting');
  assert.match(f.view(), /<button[^>]*data-room-play=""[^>]*disabled/);
  await f.gate.start();
  assert.equal(starts, 0);
});

test('a returning guest enters immediately as a solo player', async t => {
  const f = fixture(t);
  const actions = [];
  f.session.enterRoom = ({action}) => {
    actions.push(action);
    return {...gameRoom, mode: 'guest', participants: 1};
  };
  await f.gate.initialize();
  f.app.resolve();
  await f.gate.admit('guest');
  assert.deepEqual(actions, ['guest']);
  assert.equal(f.state().page, 'game');
  assert.equal(f.state().focus, 'game');
});

test('a solo run can resume from the landing while a reset shows the new-game label', async t => {
  const room = {...gameRoom, mode: 'guest', participants: 1};
  const checkpoint = fixture(t, {room, search: '?lobby=1'});
  await checkpoint.gate.initialize();
  assert.match(checkpoint.view(), />봇과 플레이 이어하기</);
  checkpoint.restore.resolve(room);
  checkpoint.app.resolve();
  await checkpoint.gate.admit('guest');
  assert.equal(checkpoint.state().page, 'game');

  const reset = fixture(t, {room, search: '?tutorial=1', guide: null});
  await reset.gate.initialize();
  assert.equal(reset.state().page, 'tutorial');
  assert.equal(reset.state().training.step, 'work');
  assert.equal(reset.loads(), 0);
  reset.gate.finishGuide();
  assert.match(reset.view(), />혼자 봇과 플레이하기</);
  assert.equal(reset.url().search, '?lobby=1');
  reset.restore.resolve(room);
  reset.app.resolve();
  await reset.gate.admit('guest');
  assert.equal(reset.state().page, 'game');
});

test('the host can start after a second player joins', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const f = fixture(t, {room: waitingRoom});
  f.restore.resolve(waitingRoom);
  await f.gate.initialize();
  f.session.refreshRoom = () => ({...waitingRoom, participants: 2});
  t.mock.timers.tick(2000);
  await Promise.resolve();
  assert.equal(f.state().room.participants, 2);
  assert.doesNotMatch(f.view(), /<button[^>]*data-room-play=""[^>]*disabled/);
  f.session.startRoom = () => gameRoom;
  f.app.resolve();
  await f.gate.start();
  assert.equal(f.state().page, 'game');
});

test('an invited player stays in the lobby until the host starts the game', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const f = fixture(t, {search: '?room=' + code});
  const guest = {...gameRoom, started: false, host: false};
  f.session.enterRoom = admission => {
    assert.deepEqual(admission, {action: 'join', code});
    return guest;
  };
  await f.gate.initialize();
  assert.equal(f.state().invitation, code);
  await f.gate.admit('join', code);
  assert.equal(f.state().page, 'waiting');
  assert.doesNotMatch(f.view(), /data-room-play=/);
  f.session.refreshRoom = () => ({...guest, started: true});
  t.mock.timers.tick(2000);
  await f.appStarted.promise;
  assert.equal(f.state().page, 'loading');
  f.app.resolve();
  await new Promise(setImmediate);
  assert.equal(f.state().page, 'game');
});

test('a pending waiting-room refresh cannot open the game after choosing to go back', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const f = fixture(t, {room: waitingRoom});
  f.restore.resolve(waitingRoom);
  const response = Promise.withResolvers();
  f.session.refreshRoom = () => response.promise;
  await f.gate.initialize();
  t.mock.timers.tick(2000);
  f.gate.back();
  response.resolve(gameRoom);
  await new Promise(setImmediate);
  assert.equal(f.state().page, 'choices');
  assert.equal(f.url().searchParams.get('lobby'), '1');
});

test('loading failure after room admission exposes the retry state', async t => {
  const f = fixture(t, {room: gameRoom});
  const mounted = f.gate.initialize();
  f.restore.resolve(gameRoom);
  await f.appStarted.promise;
  f.app.reject(new Error('network'));
  await mounted;
  assert.equal(f.state().page, 'failed');
});

test('an expired solo save requires a new start choice before creating another game', async t => {
  const solo = {...gameRoom, mode: 'guest', participants: 1};
  const f = fixture(t, {room: solo, search: '?lobby=1'});
  const actions = [];
  f.session.enterRoom = ({action}) => { actions.push(action); return solo; };
  f.restore.resolve(null);
  f.app.resolve();
  await f.gate.initialize();
  assert.match(f.view(), />봇과 플레이 이어하기</);
  await f.gate.admit('guest');
  assert.deepEqual(actions, []);
  assert.match(f.view(), /이어 할 게임을 찾지 못했어/);
  assert.match(f.view(), />혼자 봇과 플레이하기</);
  await f.gate.admit('guest');
  assert.deepEqual(actions, ['guest']);
  assert.equal(f.state().page, 'game');
});

test('refresh after correcting an invite code restores the waiting room actually joined', async t => {
  const actual = {...waitingRoom, code: 'QWER2345TYUF6789', host: false, participants: 2};
  const f = fixture(t, {search: '?room=' + code});
  await f.gate.initialize();
  assert.equal(f.state().invitation, code);
  f.session.enterRoom = ({code: admitted}) => { assert.equal(admitted, actual.code); return actual; };
  await f.gate.admit('join', 'qwer 2345 tyuf 6789');
  assert.equal(f.state().page, 'waiting');
  assert.equal(f.url().searchParams.get('room'), actual.code);
  const reopened = fixture(t, {room: actual, search: f.url().search});
  reopened.restore.resolve(actual);
  await reopened.gate.initialize();
  assert.equal(reopened.state().page, 'waiting');
  assert.equal(reopened.state().room.code, actual.code);
});

test('the first visit starts the workshop before admission and skipping opens the room selection', async t => {
  const f = fixture(t, {guide: null, lobby: null});
  let admissions = 0;
  f.session.enterRoom = () => {
    admissions++;
    return {...gameRoom, mode: 'guest'};
  };
  await f.gate.initialize();
  await f.gate.admit('guest');
  assert.equal(f.state().page, 'tutorial');
  assert.equal(admissions, 0);
  assert.equal(f.loads(), 0);
  assert.deepEqual(f.state().training, {version:5,step:'work',pay:0});
  f.gate.rememberTraining({step:'work',pay:80_000});
  assert.deepEqual(f.session.getGuideCheckpoint(f.lobbyKey), {page:0,practice:{version:5,step:'work',pay:80_000}});
  f.gate.rememberTraining({step:'market',pay:160_000});
  assert.deepEqual(f.session.getGuideCheckpoint(f.lobbyKey), {page:0,practice:{version:5,step:'market',pay:160_000}});

  f.gate.finishGuide();
  f.gate.finishGuide({completed: true});
  f.gate.rememberTraining({step:'work',pay:0});
  assert.equal(f.state().page, 'choices');
  assert.equal(f.loads(), 0);
  assert.equal(f.url().search, '?lobby=1');
  assert.equal(f.session.getGuideCheckpoint(f.lobbyKey), 'done');

  f.app.resolve();
  await f.gate.admit('guest');
  assert.equal(admissions, 1);
  assert.equal(f.state().page, 'game');
  assert.deepEqual(f.gameEntries, [true]);
});

test('a first-time invite keeps its code through the tutorial and enters the game after the host starts', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const f = fixture(t, {guide: null, lobby: null, search: '?room=' + code});
  f.session.enterRoom = () => ({...waitingRoom, host: false});
  await f.gate.initialize();
  assert.equal(f.state().page, 'tutorial');
  f.gate.finishGuide({completed: true});
  assert.equal(f.state().page, 'choices');
  assert.equal(f.state().invitation, code);
  assert.equal(f.state().focus, 'code');
  assert.equal(f.url().searchParams.get('room'), code);
  await f.gate.admit('join', code);
  assert.equal(f.state().page, 'waiting');
  assert.equal(f.loads(), 0);

  f.session.refreshRoom = () => ({...gameRoom, host: false});
  f.app.resolve();
  t.mock.timers.tick(2000);
  await new Promise(setImmediate);
  assert.equal(f.state().page, 'game');
  assert.deepEqual(f.gameEntries, [true]);
});

test('unfinished legacy exercises open the new workshop and continue to room selection', async t => {
  for(const practice of [null,restorePractice({evidence:'freight'}),{evidence:'freight',qty:2,filled:true}]){
    const f=fixture(t,{guide:2,practice,room:gameRoom,search:'#market/0'});
    f.restore.resolve(gameRoom);
    await f.gate.initialize();
    assert.equal(f.state().page,'tutorial');
    assert.deepEqual(f.state().training,{version:5,step:'work',pay:0});
    assert.equal(f.url().hash,'#market/0');
    f.gate.finishGuide();
    assert.equal(f.state().page,'choices');
    assert.equal(f.url().hash,'');
  }
});

test('onboarding resumes the exchange or ownership finale and retains the earned wages',async t=>{
  for(const step of ['invite','market','detail','buy','filled','wait','rise','news','ownership','reward']){
    const practice={version:5,step,pay:180_000};
    const f=fixture(t,{guide:0,practice,room:gameRoom});
    f.restore.resolve(gameRoom);
    await f.gate.initialize();
    assert.deepEqual(f.state().training,practice);
  }
  const old=fixture(t,{guide:0,practice:{version:4,step:'buy',pay:6_000},room:gameRoom});
  old.restore.resolve(gameRoom);
  await old.gate.initialize();
  assert.deepEqual(old.state().training,{version:5,step:'work',pay:60_000});
  const stale=fixture(t,{guide:0,practice:{version:4,step:'rise',pay:0},room:gameRoom});
  stale.restore.resolve(gameRoom);
  await stale.gate.initialize();
  assert.deepEqual(stale.state().training,{version:5,step:'work',pay:0});
});

test('the saved tutorial resumes before room selection on reload', async t => {
  const practice = {version:5,step:'work',pay:80_000};
  const f = fixture(t, {lobby:{page:0,practice}});
  await f.gate.initialize();
  assert.equal(f.state().page, 'tutorial');
  assert.deepEqual(f.state().training, practice);
  assert.equal(f.loads(), 0);
});

test('finishing after reset saves the pre-room reward even when a different room is chosen', async t => {
  const f = fixture(t, {guide:null, room:gameRoom, search:'?tutorial=1#market/0'});
  await f.gate.initialize();
  const solo = {...gameRoom, mode:'guest', code:'QWER2345TYUF6789', participants:1};
  const saved = [];
  const saveGuideProgress = f.session.saveGuideProgress;
  f.session.saveGuideProgress = (page,key,value) => {
    saved.push({page,key,value});
    saveGuideProgress(page,key,value);
  };

  f.gate.finishGuide({completed:true});

  assert.deepEqual(saved, [{page:'done',key:f.lobbyKey,value:{reward:true}}]);
  assert.equal(f.state().page, 'choices');
  assert.equal(f.state().room, gameRoom);
  assert.equal(f.url().search, '?lobby=1');
  assert.equal(f.url().hash, '');
  assert.equal(f.loads(), 0);
  assert.equal(f.state().focus, 'resume');
  assert.match(f.view(), />기존 방으로 돌아가기</);

  f.session.enterRoom = () => solo;
  f.app.resolve();
  await f.gate.admit('guest');
  assert.equal(f.state().page, 'game');
  assert.equal(f.state().room, solo);
  assert.equal(f.url().search, '');
  assert.deepEqual(f.gameEntries, [true]);
  assert.equal(saved.length, 1);
});
