import test from 'node:test';
import assert from 'node:assert/strict';
import {initial, loadable, nextDay, settle} from '../src/game/market.mjs';
import {startLive, syncLiveClock} from '../src/game/live-clock.mjs';
import {actualTimestamp, gameDayStart} from '../src/game/clock-calendar.mjs';
import {assemblyPay, negotiateSalary, startingDailySalary} from '../src/game/salary-negotiation.mjs';
import {recordWorkshopShift, workshopWages} from '../src/game/workshop-wages.mjs';
import {RhythmEngine} from '../src/game/rhythm/engine.js';

const midnight = actualTimestamp(gameDayStart(17));
const receipt = {id:'first', time:midnight-3000, chartId:'signal', pay:1500, accuracy:100, endedEarly:true};

test('combo pay rises every ten hits and stops rising after 100, independently of negotiated rates', async () => {
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  const state = initial();
  const engine = new RhythmEngine({getAssemblyPay:()=>assemblyPay(state)});
  engine.desk.unlock = async () => false;
  try {
    await engine.start();
    const goodPay = Array.from({length:105},()=>engine.judge({}, 'good', 0, 'input').earned);
    for (const [combo,bonus] of [[1,0],[9,0],[10,100],[19,100],[20,200],[99,900],[100,1000],[101,1000],[105,1000]]) {
      assert.equal(goodPay[combo-1],800+bonus,'combo '+combo);
    }
    assert.equal(engine.judge({}, 'perfect', 0, 'input').earned, 2000);
    assert.equal(engine.judge({}, 'miss', null, 'late').earned, 0);
    const {pay, combo, maxCombo} = engine.getState();
    assert.equal(pay, goodPay.reduce((total,earned)=>total+earned,2000));
    assert.equal(combo, 0);
    assert.equal(maxCombo, 106);
    assert.ok(negotiateSalary(state,5,()=>0,'performance'));
    assert.equal(engine.judge({}, 'good', 0, 'input').earned, 800);
    await engine.start();
    assert.equal(engine.judge({}, 'good', 0, 'input').earned, 840);
    assert.equal(engine.judge({}, 'perfect', 0, 'input').earned, 1050);
    for (let hit = 3; hit < 10; hit++) engine.judge({}, 'good', 0, 'input');
    assert.equal(engine.judge({}, 'good', 0, 'input').earned, 940);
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
