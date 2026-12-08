import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoomGate} from '../src/ui/room-gate.mjs';
import {normalizeRoomCode} from '../src/game/room-session.mjs';
import {restorePractice} from '../src/game/field-guide-model.mjs';
import {loadJsx, renderView} from '../test-support/render-jsx.mjs';
const {RoomChoices, JoinRoom, WaitingRoom} = await loadJsx(new URL('../src/ui/landing.jsx', import.meta.url));

// The static frame the Next.js page renders before the client takes over.
const {gameFrameMarkup: html} = await import('../src/components/game-frame-markup.mjs');
const code = 'ABCD2345';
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
    roomResumeModes: () => ({guest: room?.mode === 'guest' && room.started, multiplayer: room?.mode === 'multiplayer' && room.started}),
    normalizeRoomCode,
    restoreRoom: mode => !mode || room?.mode === mode ? restore.promise : null,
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
        ? renderView(state.joining ? JoinRoom : RoomChoices, {gate, state})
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

test('the landing exposes just the solo and multiplayer choices', async t => {
  const f = fixture(t);
  await f.gate.initialize();
  assert.equal(f.state().page, 'choices');
  assert.doesNotMatch(f.view(), /<input\b/);
  assert.doesNotMatch(f.view(), /닉네임|가로 크기|기존 방으로 돌아가기/);
  const [heading,actions]=f.view().split('<div class="room-actions">');
  assert.match(heading,/게임 시작<\/h2>.*role="combobox".*aria-label="Language".*i-market-globe/);
  assert.equal((actions.match(/<button\b/g) ?? []).length, 2);
  assert.match(f.view(), /class="ico i-person"/);
  for (const label of ['혼자하기', '친구랑 함께 하기']) assert.ok(f.view().includes('>' + label + '<'), label);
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
  assert.doesNotMatch(f.view(), /기존 방으로 돌아가기/);
  assert.match(f.view(), />친구랑 함께 하기\(이어하기\)</);
  assert.match(f.view(), />혼자하기</);
  f.restore.resolve(gameRoom);
  assert.equal(f.state().page, 'choices');
});

test('the multiplayer choice makes a fresh waiting room if the previous room is gone', async t => {
  const f = fixture(t, {room: gameRoom, search: '?lobby=1'});
  await f.gate.initialize();
  f.restore.resolve(null);
  const fresh = {...waitingRoom, code: 'QWER2345'};
  f.session.enterRoom = ({action}) => { assert.equal(action, 'create'); return fresh; };
  await f.gate.admit('friend');
  assert.equal(f.state().page, 'waiting');
  assert.equal(f.state().room, fresh);
  assert.equal(f.loads(), 0);
  assert.match(f.view(), /코드나 초대 링크를 보내 줘\. 둘 이상 모이면 시작할 수 있어\./);
  assert.match(f.view(), /aria-label="방 코드 복사"/);
  assert.match(f.view(), /초대 링크 공유/);
  assert.match(f.view(), /class="ico i-room-join"/);
  assert.match(f.view(), /class="room-host-crown" role="img" aria-label="방장"/);
  assert.match(f.view(), /class="room-member-avatar"/);
  assert.match(f.view(), /class="room-own-badge">나/);
  assert.doesNotMatch(f.view(), /room-cover/);
  assert.ok(f.view().indexOf('data-room-back') < f.view().indexOf('방 대기실'));

  f.gate.join();
  assert.equal(f.state().focus, 'code');
  assert.match(f.view(), /<input[^>]*\bname="code"/);
  assert.equal(f.state().invitation, '');
  f.gate.back();
  assert.equal(f.state().room, fresh);
  assert.equal(f.state().page, 'waiting');
  f.gate.back();
  assert.equal(f.state().page, 'choices');
  assert.equal(f.state().focus, 'friend');
});

test('the multiplayer choice shows the lobby of a previously started game before entering it', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const f = fixture(t, {room: gameRoom, search: '?lobby=1'});
  await f.gate.initialize();
  f.restore.resolve(gameRoom);
  await f.gate.admit('friend');
  t.mock.timers.tick(2000);
  await Promise.resolve();
  assert.equal(f.state().page, 'waiting');
  assert.equal(f.loads(), 0);
  f.app.resolve();
  await f.gate.start();
  assert.equal(f.state().page, 'game');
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

test('the same solo button opens a saved game before and after a tutorial reset', async t => {
  const room = {...gameRoom, mode: 'guest', participants: 1};
  const checkpoint = fixture(t, {room, search: '?lobby=1'});
  await checkpoint.gate.initialize();
  assert.match(checkpoint.view(), />혼자하기\(이어하기\)</);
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
  assert.match(reset.view(), />혼자하기</);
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
  f.session.refreshRoom = () => ({...waitingRoom, participants: 2, members: [
    {number:1,nickname:'방장냥',own:true,host:true},
    {number:2,nickname:'참가냥',own:false,host:false},
  ]});
  t.mock.timers.tick(2000);
  await Promise.resolve();
  assert.equal(f.state().room.participants, 2);
  assert.ok(f.view().indexOf('방장냥') < f.view().indexOf('참가냥'));
  assert.equal((f.view().match(/class="room-own-badge"/g) ?? []).length, 1);
  assert.doesNotMatch(f.view(), /<button[^>]*data-room-play=""[^>]*disabled/);
  f.session.startRoom = () => gameRoom;
  f.app.resolve();
  await f.gate.start();
  assert.equal(f.state().page, 'game');
});

test('the host can remove another player from the waiting roster', async t => {
  const host = {number:1,nickname:'방장냥',own:true,host:true};
  const guest = {number:2,nickname:'참가냥',own:false,host:false};
  const room = {...waitingRoom, participants:2, members:[host,guest]};
  const f = fixture(t, {room});
  f.restore.resolve(room);
  await f.gate.initialize();
  assert.equal((f.view().match(/>내보내기</g) ?? []).length, 1);
  assert.match(f.view(), /aria-label="참가냥 내보내기"/);
  f.session.removeRoomMember = number => {
    assert.equal(number, guest.number);
    return {...room, participants:1, members:[host]};
  };
  await f.gate.removeMember(guest.number);
  assert.equal(f.state().page, 'waiting');
  assert.equal(f.state().room.participants, 1);
  assert.doesNotMatch(f.view(), /참가냥|>내보내기</);
  assert.match(f.view(), /<button[^>]*data-room-play=""[^>]*disabled/);
});

test('a removed guest returns to the start screen with a room notice', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const room = {...waitingRoom, host:false, participants:2};
  const f = fixture(t, {room, search:'?room=' + code});
  f.restore.resolve(room);
  f.session.refreshRoom = async () => { throw Object.assign(new Error('방장이 방에서 내보냈어.'), {status:403,reason:'room_removed'}); };
  await f.gate.initialize();
  assert.doesNotMatch(f.view(), /내보내기/);
  t.mock.timers.tick(2000);
  await Promise.resolve();
  assert.equal(f.state().page, 'choices');
  assert.equal(f.url().search, '?lobby=1');
  assert.match(f.view(), /방장이 방에서 내보냈어\./);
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

test('an expired solo save opens a fresh game on the same choice', async t => {
  const solo = {...gameRoom, mode: 'guest', participants: 1};
  const f = fixture(t, {room: solo, search: '?lobby=1'});
  const actions = [];
  f.session.enterRoom = ({action}) => { actions.push(action); return solo; };
  f.restore.resolve(null);
  f.app.resolve();
  await f.gate.initialize();
  assert.match(f.view(), />혼자하기\(이어하기\)</);
  await f.gate.admit('guest');
  assert.deepEqual(actions, ['guest']);
  assert.equal(f.state().page, 'game');
});

test('refresh after correcting an invite code restores the waiting room actually joined', async t => {
  const actual = {...waitingRoom, code: 'QWER2345', host: false, participants: 2};
  const f = fixture(t, {search: '?room=' + code});
  await f.gate.initialize();
  assert.equal(f.state().invitation, code);
  f.session.enterRoom = ({code: admitted}) => { assert.equal(admitted, actual.code); return actual; };
  await f.gate.admit('join', 'qwer 2345');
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
  const solo = {...gameRoom, mode:'guest', code:'QWER2345', participants:1};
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
  assert.equal(f.state().focus, 'primary');
  assert.match(f.view(), />친구랑 함께 하기</);

  f.session.enterRoom = () => solo;
  f.app.resolve();
  await f.gate.admit('guest');
  assert.equal(f.state().page, 'game');
  assert.equal(f.state().room, solo);
  assert.equal(f.url().search, '');
  assert.deepEqual(f.gameEntries, [true]);
  assert.equal(saved.length, 1);
});
