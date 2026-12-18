import test from 'node:test';
import assert from 'node:assert/strict';
import {buyWorkshopInvestment, initial, loadable, nextDay, settle} from '../src/game/market.mjs';
import {startLive, syncLiveClock} from '../src/game/live-clock.mjs';
import {actualTimestamp, gameDayStart} from '../src/game/clock-calendar.mjs';
import {assemblyPay, negotiateSalary, startingDailySalary} from '../src/game/salary-negotiation.mjs';
import {recordWorkshopShift, workshopWages} from '../src/game/workshop-wages.mjs';
import {workshopInvestment} from '../src/game/workshop-investment.mjs';
import {householdLedger} from '../src/game/status.mjs';
import {RhythmEngine} from '../src/game/rhythm/engine.js';
import {BEAT_CHARTS,makeScore,SEAT_CHART,TUTORIAL_CHART} from '../src/game/rhythm/score.js';
import {makeBacking,makeIntro,pitchRate} from '../src/game/rhythm/music.js';
import {savedFeverCharge} from '../src/game/rhythm/fever.js';

const midnight = actualTimestamp(gameDayStart(17));
const receipt = {id:'first', time:midnight-3000, chartId:'signal', pay:1500, accuracy:100, endedEarly:true};

test('combo pay reaches the first milestone at 20 and tapers to the cap at 100', async () => {
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  const state = initial();
  const engine = new RhythmEngine({getAssemblyPay:()=>assemblyPay(state),getFeverCharge:()=>0});
  engine.desk.unlock = async () => false;
  try {
    for (const [kind,first,milestone,cap] of [['good',80,800,1_600],['perfect',100,1_000,2_000]]) {
      await engine.start();
      const rewards = Array.from({length:105},()=>engine.judge({}, kind, 0, 'input').earned);
      assert.equal(rewards[0],first);
      assert.ok(rewards[9]<milestone);
      assert.equal(rewards[19],milestone);
      assert.deepEqual(rewards.slice(99),Array(6).fill(cap));
      assert.ok(rewards.slice(1,100).every((value,i)=>value>rewards[i]));
      assert.ok(rewards[1]-rewards[0]>rewards[10]-rewards[9]);
      assert.ok(rewards[10]-rewards[9]>rewards[99]-rewards[98]);
      assert.equal(engine.judge({}, 'miss', null, 'late').earned, 0);
    }
    assert.equal(engine.getState().combo,0);
    assert.equal(engine.getState().maxCombo,105);
    engine.getAssemblyPay = () => ({...assemblyPay(state),mentalBonus:.0375});
    await engine.start();
    const boosted = Array.from({length:20},()=>engine.judge({}, 'perfect', 0, 'input').earned);
    assert.ok(boosted[18]<1_000);
    assert.equal(boosted[19],1_038);
    engine.getAssemblyPay = () => assemblyPay(state);
    await engine.start();
    assert.ok(negotiateSalary(state,5,()=>0,'performance'));
    assert.equal(engine.judge({}, 'good', 0, 'input').earned, 80);
    await engine.start();
    assert.equal(engine.judge({}, 'good', 0, 'input').earned, 84);
    engine.judge({}, 'miss', null, 'late');
    assert.equal(engine.judge({}, 'perfect', 0, 'input').earned, 105);
    for (let hit = 2; hit < 99; hit++) engine.judge({}, 'perfect', 0, 'input');
    assert.ok(engine.judge({}, 'perfect', 0, 'input').earned<2_000);
    assert.equal(engine.judge({}, 'perfect', 0, 'input').earned,2_000);
    engine.getAssemblyPay = () => ({...assemblyPay(state),mentalBonus:.05});
    await engine.start();
    assert.equal(engine.judge({}, 'good', 0, 'input').earned,88);
    engine.judge({}, 'miss', null, 'late');
    assert.equal(engine.judge({}, 'perfect', 0, 'input').earned,110);
    for (let hit = 2; hit < 100; hit++) engine.judge({}, 'perfect', 0, 'input');
    assert.equal(engine.judge({}, 'perfect', 0, 'input').earned,2_100);
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('the 15-second tutorial arrangement resolves on the final press and every successful seat pays 20,000 won', async () => {
  const chart = TUTORIAL_CHART;
  const notes = makeScore(chart);
  const closingStep = notes.at(-1).beat*4;
  const backing = makeBacking(chart,notes);
  assert.equal(chart.duration,15);
  assert.equal(BEAT_CHARTS[0],SEAT_CHART);
  assert.equal(SEAT_CHART.duration,28);
  assert.ok(!BEAT_CHARTS.includes(chart));
  assert.deepEqual(makeIntro(chart),makeIntro(SEAT_CHART));
  assert.deepEqual(backing[closingStep].filter(([voice])=>voice==='stab').map(([, ,rate])=>rate),
    [57,61,64,69].map(pitch=>pitchRate(pitch)));
  assert.ok(backing.slice(closingStep+1).every(voices=>voices.length===0));

  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  const engine = new RhythmEngine({
    getAssemblyPay:()=>({perfect:160,good:130,mentalBonus:.25}),
    getPressEffects:()=>({rechargeHits:1,passChance:1})
  });
  engine.desk.unlock=async()=>false;
  try {
    await engine.start(chart);
    for (let i=0;i<55;i++) {
      const grade=i%2===0?'good':'perfect';
      const result=engine.judge({},grade,0,'input');
      assert.equal(result.earned,20_000);
      assert.equal(result.kind,grade);
      assert.equal(result.fever,false);
    }
    assert.equal(engine.judge({},'miss',null,'late').earned,0);
    assert.equal(engine.judge(null,'miss',null,'stray').kind,'miss');
    assert.equal(engine.getState().pay,1_100_000);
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

test('reducing the battery capacity preserves earned charge and triggers at the upgraded threshold', t => {
  t.mock.method(performance,'now',()=>1_000);
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  const state = initial();
  const used = [{id:'old',time:1,fever:{spent:true,recharge:119}}];
  const pending = [{id:'next',time:2,fever:{spent:false,recharge:20}}];
  const engine = new RhythmEngine({getPressEffects:()=>workshopInvestment(state),
    getFeverCharge:capacity=>savedFeverCharge(used,pending,capacity)});
  try {
    assert.equal(engine.getState().feverCharge,139);
    assert.equal(buyWorkshopInvestment(state,'recharge',0),'');
    assert.equal(engine.refreshPressEffects(),true);
    assert.equal(engine.refreshPressEffects(),false);
    assert.equal(engine.getState().rechargeHits,198);
    assert.equal(engine.getState().feverCharge,139);
    for (let i=0;i<58;i++) assert.equal(engine.judge({},'good',0,'input').fever,false);
    assert.equal(engine.judge({},'good',0,'input').fever,true);
    assert.equal(engine.getState().feverCharge,0);
    assert.equal(savedFeverCharge(used,pending,100),100);
    assert.equal(savedFeverCharge([],[],100),100);
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('letting a mouse pass retains the combo, and tapping it never starts a packing job', t => {
  let now=10_000;
  t.mock.method(performance,'now',()=>now);
  globalThis.document=new EventTarget();
  globalThis.window=new EventTarget();
  const engine=new RhythmEngine({});
  try {
    engine.mode='playing';
    engine.origin=now/1000;
    const product={beat:0,status:'pending'};
    const skippedMouse={beat:2,defective:true,status:'pending'};
    const tappedMouse={beat:4,defective:true,status:'pending'};
    engine.notes=[product,skippedMouse,tappedMouse];

    const first=engine.hit(now);
    assert.equal(first.kind,'perfect');
    now+=1500;
    engine.expire(engine.currentBeat());
    assert.equal(skippedMouse.status,'skipped');
    assert.equal(engine.getState().combo,1);
    assert.equal(engine.pay,first.earned);

    now+=500;
    const rejected=engine.hit(now);
    assert.equal(rejected.kind,'miss');
    assert.equal(rejected.reason,'defective');
    assert.equal(rejected.earned,0);
    assert.equal(engine.getState().combo,0);
    assert.equal(engine.pay,first.earned);
    assert.equal(engine.pressNote,null);
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('press protection passes missed notes, mice and stray taps without paying or breaking Fever', t => {
  let now = 10_000, roll = .00199;
  t.mock.method(performance,'now',()=>now);
  t.mock.method(Math,'random',()=>roll);
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  const receipts = [];
  const state = initial();
  assert.equal(buyWorkshopInvestment(state,'guard',0),'');
  const engine = new RhythmEngine({getPressEffects:()=>workshopInvestment(state),
    onRoundEnd:round=>receipts.push(round)});
  try {
    engine.mode = 'playing';
    engine.origin = now/1000;
    for (let i=0;i<50;i++) engine.judge({},'good',0,'input');
    const openingPay = engine.pay;
    engine.notes = [{beat:-1,status:'pending'}, {beat:0,status:'pending',defective:true}];
    engine.expire(0);
    assert.equal(engine.notes[0].status,'pass');
    assert.equal(engine.hit(now).kind,'pass');
    assert.equal(engine.notes[1].status,'pass');
    now += 110;
    assert.equal(engine.hit(now).kind,'pass');
    assert.equal(engine.combo,50);
    assert.equal(engine.pay,openingPay);
    assert.equal(engine.good+engine.perfect,50);
    assert.equal(engine.getState().pass,3);
    assert.equal(engine.getState().feverCharge,0);
    assert.ok(engine.getState().feverTime>9);
    roll = .002;
    now += 110;
    assert.equal(engine.hit(now).kind,'miss');
    assert.equal(engine.combo,0);
    assert.equal(engine.getState().feverTime,0);
    engine.finish();
    assert.equal(receipts[0].miss,0);
    assert.equal(receipts[0].stray,1);
    assert.equal(receipts[0].pass,3);
    assert.equal(receipts[0].accuracy,98);
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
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
    assert.ok(next>perfect);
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

test('partial and complete shifts pay immediately, survive reload and are not paid again at midnight', () => {
  const state = startLive(null, midnight-5000);
  const openingCash = state.cash;
  assert.ok(recordWorkshopShift(state, receipt));
  const complete = {...receipt, id:'second', pay:2400, endedEarly:false};
  const staged = {...state};
  assert.ok(recordWorkshopShift(staged, complete));
  assert.equal(state.workshopShifts.length, 1);
  assert.equal(workshopWages(state), receipt.pay);
  assert.equal(state.cash, openingCash+receipt.pay);
  assert.ok(recordWorkshopShift(staged, receipt));
  assert.equal(staged.workshopShifts.length, 2);
  assert.equal(workshopWages(staged), 3900);
  assert.equal(staged.cash, openingCash+3900);
  assert.equal(staged.cash, staged.startWealth);
  assert.ok(loadable(staged));

  const saved = JSON.parse(JSON.stringify(staged));
  const reopened = startLive(saved, midnight+1);
  assert.equal(workshopWages(reopened), 0);
  assert.equal(reopened.history[0].bill.workshopPay, 3900);
  assert.equal(reopened.history[0].bill.fixedPay, startingDailySalary);
  assert.equal(reopened.cash, openingCash+startingDailySalary+3900+reopened.history[0].bill.depositInterest);
  assert.deepEqual(householdLedger(reopened).filter(row=>row.type==='performance-pay').map(row=>row.legs[0].amount),[2400,1500]);
  assert.ok(recordWorkshopShift(reopened, receipt));
  syncLiveClock(reopened, actualTimestamp(gameDayStart(18)));
  assert.equal(reopened.history[1].bill.workshopPay, 0);
  const interest=reopened.history.reduce((sum,{bill})=>sum+bill.depositInterest,0);
  assert.equal(reopened.cash, openingCash+2*startingDailySalary+3900+interest);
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

test('older workshop receipts without a deposit still settle the original pay once', () => {
  const state = initial();
  state.workshopShifts = [{...receipt,day:state.day}];
  const originalCash = state.cash;
  const live = startLive(state, midnight-1000);
  assert.equal(workshopWages(live), receipt.pay);
  assert.equal(live.cash, originalCash);
  assert.ok(recordWorkshopShift(live, receipt));
  assert.equal(live.cash, originalCash);
  syncLiveClock(live, midnight+1000);
  const {bill} = live.history.at(-1);
  assert.equal(bill.workshopPay, receipt.pay);
  assert.equal(live.cash, originalCash+receipt.pay+bill.fixedPay+bill.depositInterest);
  assert.equal(householdLedger(live).filter(row=>row.type==='performance-pay').length,1);
});
