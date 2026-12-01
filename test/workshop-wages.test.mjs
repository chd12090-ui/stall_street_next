import test from 'node:test';
import assert from 'node:assert/strict';
import {initial, loadable, nextDay, settle} from '../src/game/market.mjs';
import {startLive, syncLiveClock} from '../src/game/live-clock.mjs';
import {actualTimestamp, gameDayStart} from '../src/game/clock-calendar.mjs';
import {assemblyPay, negotiateSalary, startingDailySalary} from '../src/game/salary-negotiation.mjs';
import {recordWorkshopShift, workshopWages} from '../src/game/workshop-wages.mjs';
import {RhythmEngine} from '../src/game/rhythm/engine.js';
import {savedFeverCharge} from '../src/game/rhythm/fever.js';

const midnight = actualTimestamp(gameDayStart(17));
const receipt = {id:'first', time:midnight-3000, chartId:'signal', pay:1500, accuracy:100, endedEarly:true};

test('combo pay rises rapidly at first and tapers to the cap at 100', async () => {
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  const state = initial();
  const engine = new RhythmEngine({getAssemblyPay:()=>assemblyPay(state),getFeverCharge:()=>0});
  engine.desk.unlock = async () => false;
  try {
    for (const [kind,first,tenth,cap] of [['good',80,800,1_600],['perfect',100,1_000,2_000]]) {
      await engine.start();
      const rewards = Array.from({length:105},()=>engine.judge({}, kind, 0, 'input').earned);
      assert.equal(rewards[0],first);
      assert.equal(rewards[9],tenth);
      assert.deepEqual(rewards.slice(99),Array(6).fill(cap));
      assert.ok(rewards.slice(1,100).every((value,i)=>value>rewards[i]));
      assert.ok(rewards[1]-rewards[0]>rewards[10]-rewards[9]);
      assert.ok(rewards[10]-rewards[9]>rewards[99]-rewards[98]);
      assert.equal(engine.judge({}, 'miss', null, 'late').earned, 0);
    }
    assert.equal(engine.getState().combo,0);
    assert.equal(engine.getState().maxCombo,105);
    assert.ok(negotiateSalary(state,5,()=>0,'performance'));
    assert.equal(engine.judge({}, 'good', 0, 'input').earned, 80);
    await engine.start();
    assert.equal(engine.judge({}, 'good', 0, 'input').earned, 84);
    engine.judge({}, 'miss', null, 'late');
    assert.equal(engine.judge({}, 'perfect', 0, 'input').earned, 105);
    for (let hit = 2; hit < 99; hit++) engine.judge({}, 'perfect', 0, 'input');
    assert.ok(engine.judge({}, 'perfect', 0, 'input').earned<2_000);
    assert.equal(engine.judge({}, 'perfect', 0, 'input').earned,2_000);
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('the 50th hit starts ten seconds of double Perfect pay, including Good hits', t => {
  let now = 1_000;
  t.mock.method(performance,'now',()=>now);
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  const engine = new RhythmEngine();
  const regular = new RhythmEngine({getFeverCharge:()=>0});
  try {
    for (let i=0;i<49;i++) {
      assert.equal(engine.judge({},'good',0,'input').fever,false);
      regular.judge({},'good',0,'input');
    }
    const note = {};
    const activation = engine.judge(note,'good',.054,'input');
    assert.equal(activation.earned,2*regular.judge({},'perfect',0,'input').earned);
    assert.equal(activation.kind,'perfect');
    assert.equal(note.fever,true);
    assert.equal(engine.getState().feverTime,10);
    assert.equal(engine.getState().feverCharge,0);
    assert.equal(engine.getState().good,49);
    assert.equal(engine.getState().perfect,1);

    now += 9_999;
    assert.equal(engine.judge({},'perfect',0,'input').earned,2*regular.judge({},'perfect',0,'input').earned);
    assert.equal(engine.getState().feverCharge,0);
    now++;
    assert.equal(engine.judge({},'good',0,'input').earned,regular.judge({},'good',0,'input').earned);
    assert.equal(engine.getState().feverTime,0);
    assert.equal(engine.getState().feverCharge,1);
  } finally {
    engine.destroy();
    regular.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('a miss cancels Fever and only 200 further successful assemblies restore the charge', t => {
  t.mock.method(performance,'now',()=>1_000);
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  const engine = new RhythmEngine();
  try {
    for (let i=0;i<50;i++) engine.judge({},'perfect',0,'input');
    assert.equal(engine.getState().feverTime,10);
    assert.equal(engine.judge(null,'miss',null,'stray').fever,false);
    assert.equal(engine.getState().feverTime,0);
    assert.equal(engine.getState().combo,0);
    for (let i=0;i<199;i++) assert.equal(engine.judge({},'good',0,'input').fever,false);
    assert.equal(engine.getState().feverCharge,199);
    engine.judge({},'miss',null,'late');
    assert.equal(engine.getState().feverCharge,199);
    assert.equal(engine.judge({},'good',0,'input').earned,80);
    assert.equal(engine.getState().feverCharge,200);
    for (let i=0;i<48;i++) assert.equal(engine.judge({},'good',0,'input').fever,false);
    assert.equal(engine.judge({},'good',0,'input').fever,true);
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('Fever charge survives separate receipts, reopening and a pending write', () => {
  const state = initial();
  assert.ok(recordWorkshopShift(state, receipt));
  assert.equal(savedFeverCharge(state.workshopShifts),200);
  const used = {...receipt,id:'fever',time:receipt.time+1,fever:{spent:true,recharge:17}};
  const next = {...receipt,id:'recharge',time:receipt.time+2,fever:{spent:false,recharge:41}};
  assert.ok(recordWorkshopShift(state,used));
  assert.equal(savedFeverCharge(state.workshopShifts,[used,next]),58);
  assert.ok(recordWorkshopShift(state,next));
  assert.ok(loadable(state));
  assert.equal(savedFeverCharge(JSON.parse(JSON.stringify(state)).workshopShifts),58);
  assert.equal(savedFeverCharge(state.workshopShifts,[{...next,id:'full',fever:{spent:false,recharge:151}}]),200);
  assert.equal(recordWorkshopShift(state,{...next,id:'invalid',fever:{spent:false,recharge:-1}}),false);
});

test('a work session keeps its score across songs while each song earns one receipt', async () => {
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  const receipts = [];
  const engine = new RhythmEngine({loop:true,onRoundEnd:round=>receipts.push(round)});
  engine.desk.unlock = async () => false;
  try {
    await engine.start();
    engine.mode = 'playing';
    const perfect = engine.judge({}, 'perfect', 0, 'input').earned;
    const good = engine.judge({}, 'good', 0, 'input').earned;
    engine.finish(false);
    assert.equal(engine.getState().mode,'transition');
    assert.equal(engine.getState().pay,perfect+good);
    assert.equal(engine.getState().combo,2);
    assert.equal(engine.roundPay,0);

    engine.pause({keepRound:true});
    await engine.resume();
    const next = engine.judge({}, 'perfect', 0, 'input').earned;
    assert.equal(next,503);
    engine.judge({}, 'miss', null, 'late');
    engine.finish(true);
    const result = engine.getState();
    assert.equal(result.pay,perfect+good+next);
    assert.equal(result.perfect+result.good,3);
    assert.equal(result.accuracy,75);
    assert.equal(result.maxCombo,3);
    assert.deepEqual(receipts.map(({pay,perfect,good,accuracy})=>({pay,perfect,good,accuracy})),[
      {pay:perfect+good,perfect:1,good:1,accuracy:100},
      {pay:next,perfect:1,good:0,accuracy:50},
    ]);
    await engine.start();
    assert.equal(engine.getState().pay,0);
    assert.equal(engine.getState().perfect,0);
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('partial and complete shifts survive reload and are paid together only at midnight', () => {
  const state = startLive(null, midnight-5000);
  const openingCash = state.cash;
  assert.ok(recordWorkshopShift(state, receipt));
  const complete = {...receipt, id:'second', pay:2400, endedEarly:false};
  const staged = {...state};
  assert.ok(recordWorkshopShift(staged, complete));
  assert.equal(state.workshopShifts.length, 1);
  assert.equal(workshopWages(state), receipt.pay);
  state.workshopShifts = staged.workshopShifts;
  assert.ok(recordWorkshopShift(state, receipt));
  assert.equal(state.workshopShifts.length, 2);
  assert.equal(workshopWages(state), 3900);
  assert.equal(state.cash, openingCash);
  assert.ok(loadable(state));

  const reopened = startLive(JSON.parse(JSON.stringify(state)), midnight+1);
  assert.equal(workshopWages(reopened), 0);
  assert.equal(reopened.history[0].bill.workshopPay, 3900);
  assert.equal(reopened.history[0].bill.fixedPay, startingDailySalary);
  assert.equal(reopened.cash, openingCash+startingDailySalary+3900);
  assert.ok(recordWorkshopShift(reopened, receipt));
  syncLiveClock(reopened, actualTimestamp(gameDayStart(18)));
  assert.equal(reopened.history[1].bill.workshopPay, 0);
  assert.equal(reopened.cash, openingCash+2*startingDailySalary+3900);
  assert.ok(loadable(reopened));
});

test('an unplayed day has no workshop pay, and invalid or closed-day claims cannot change it', () => {
  const state = initial();
  assert.equal(workshopWages(state), 0);
  for (const invalid of [{id:''},{time:-1},{chartId:''},{pay:-1},{pay:NaN},{accuracy:101},{perfect:-1}]) {
    assert.equal(recordWorkshopShift(state, {...receipt, ...invalid}), false);
  }
  settle(state);
  assert.equal(recordWorkshopShift(state, receipt), false);
  assert.equal(state.history[0].bill.workshopPay, 0);
  assert.equal(state.history[0].bill.income, startingDailySalary);
  nextDay(state);
  assert.ok(recordWorkshopShift(state, receipt));
  assert.equal(recordWorkshopShift(state, {...receipt,pay:3000}), false);
  assert.equal(workshopWages(state), receipt.pay);
  assert.equal(loadable({...state,workshopShifts:[...state.workshopShifts,...state.workshopShifts]}),false);
});

test('switching an open simulation to the live clock retains pending wages for its next payroll', () => {
  const state = initial();
  recordWorkshopShift(state, receipt);
  const live = startLive(state, midnight-1000);
  assert.equal(workshopWages(live), receipt.pay);
  assert.equal(live.cash, state.cash);
  syncLiveClock(live, midnight+1000);
  assert.equal(live.history.at(-1).bill.workshopPay, receipt.pay);
});
