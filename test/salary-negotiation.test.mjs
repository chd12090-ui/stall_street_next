import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,settle,nextDay,loadable,upgrade} from '../src/game/market.mjs';
import {assemblyPay,dailySalary,maxRaise,negotiateSalary,negotiationAdSeconds,salaryHistory,salaryQuote,todaysNegotiation} from '../src/game/salary-negotiation.mjs';
import {reviewValues} from '../src/game/day-report.mjs';
import {startLive,syncLiveClock} from '../src/game/live-clock.mjs';
import {actualTimestamp,gameDayStart} from '../src/game/clock-calendar.mjs';
import {watchGameAd} from '../src/game/recovery-ad.mjs';
import {recordWorkshopShift} from '../src/game/workshop-wages.mjs';
import {householdLedger} from '../src/game/status.mjs';
import {loadJsx,renderView} from '../test-support/render-jsx.mjs';

const {SalarySheet}=await loadJsx(new URL('../src/ui/salary-negotiation.jsx',import.meta.url));
const sheet=(state,modal={})=>renderView(SalarySheet,{state,modal});
const unused=()=>assert.fail('a blocked attempt must not draw a result');

test('a smaller raise improves the odds; each failure carries two points into the next game day',()=>{
  let state=initial();
  assert.deepEqual(Array.from({length:20},(_,i)=>salaryQuote(state,i+1).chance),
    [100,95,91,86,81,76,72,67,62,57,53,48,43,38,34,29,24,19,15,10]);
  assert.deepEqual(Array.from({length:10},(_,i)=>salaryQuote(state,i+1,'performance').chance),[100,90,80,70,60,50,40,30,20,10]);
  for(const rate of [0,21,1.5,'5',NaN])assert.equal(negotiateSalary(state,rate,unused),false);
  assert.equal(negotiateSalary(state,11,unused,'performance'),false);
  assert.equal(negotiateSalary(state,maxRaise,()=>0.1),true);
  assert.equal(todaysNegotiation(state).success,false);
  assert.equal(dailySalary(state),700_000);
  assert.equal(negotiateSalary(state,1,unused),false);
  assert.match(sheet(state),/협상 결렬/);
  assert.match(sheet(state),/다음 성공 확률<\/span><span[^>]*><button[^>]*aria-label="실패 보정 확률 설명"[^>]*aria-controls=/);
  assert.match(sheet(state),/id="salary-chance"[^>]*>12%/);
  assert.match(sheet(state),/role="tooltip" hidden="".*?실패 보정 확률<\/span><strong class="help-row-value">\+2%p/);
  assert.match(sheet(state),/요청한 20% 인상안이 거절됐어\.<\/p><button[^>]*disabled/);
  assert.match(sheet(state),/<input id="salary-rate"[^>]+value="20"/);
  assert.doesNotMatch(sheet(state),/이번 성공 확률|다음 협상에는|<input[^>]*disabled/);
  assert.match(sheet(state),/협상 성공 시 일 고정급<\/dt><dd>840,000원<\/dd>/);
  assert.match(sheet(state),/<button[^>]*disabled=""[^>]*>내일 다시 협상할 수 있어<\/button>/);
  assert.doesNotMatch(sheet(state),/다음 게임 날에 다시|>확인<\/button>/);
  assert.doesNotMatch(sheet(state),/data-act="salary-watch"/);
  settle(state);
  nextDay(state);
  state=upgrade(JSON.parse(JSON.stringify(state)));
  assert.ok(loadable(state));
  assert.equal(todaysNegotiation(state),null);
  assert.equal(salaryQuote(state,20).chance,12);
  assert.equal(salaryQuote(state,1).chance,100);
  assert.ok(negotiateSalary(state,20,()=>0.12));
  settle(state);nextDay(state);
  assert.equal(salaryQuote(state,20).chance,14);
  assert.ok(negotiateSalary(state,20,()=>0.13999));
  assert.equal(todaysNegotiation(state).success,true);
  assert.equal(todaysNegotiation(state).chance,14);
  assert.equal(salaryQuote(state,10).correction,0);
});

test('successful raises compound on actual daily pay from this settlement forward and survive reload',()=>{
  let state=initial();
  assert.equal(dailySalary(state),700_000);
  settle(state);
  const firstReceipt=structuredClone(state.history[0].bill);
  assert.match(sheet(state),/<button[^>]*disabled=""[^>]*>내일 다시 협상할 수 있어<\/button>/);
  assert.equal(negotiateSalary(state,4,unused),false);
  nextDay(state);
  assert.ok(negotiateSalary(state,20,()=>0));
  assert.equal(reviewValues(state).values.income,'+840,000원');
  settle(state);
  assert.equal(state.history.at(-1).bill.income,840_000);
  assert.deepEqual(state.history[0].bill,firstReceipt);
  nextDay(state);
  assert.ok(negotiateSalary(state,3,()=>0));
  state=upgrade(JSON.parse(JSON.stringify(state)));
  assert.ok(loadable(state));
  assert.equal(dailySalary(state),865_200);
  assert.match(sheet(state),/<h3 id="salary-result-title">인상 합의<\/h3>/);
  assert.match(sheet(state),/실패 보정 확률<\/span><strong class="help-row-value">\+0%p/);
  assert.match(sheet(state),/요청한 3% 인상안이 받아들여졌어\.<\/p><button[^>]*disabled/);
  assert.match(sheet(state),/<button[^>]*disabled=""[^>]*>내일 다시 협상할 수 있어<\/button>/);
  assert.match(sheet(state),/협상 성공 시 일 고정급<\/dt><dd>865,200원<\/dd>/);
  assert.equal(negotiateSalary(state,1,unused),false);
  assert.equal(loadable({...state,salaryNegotiation:{...state.salaryNegotiation,day:state.day+1}}),false);
  const draft=sheet(initial(),{raise:5});
  assert.match(draft,/id="salary-chance"[^>]*>81%<\/strong>/);
  assert.match(draft,/급여 협상<\/h2>/);
  assert.match(draft,/현재 일 고정급<\/dt><dd>700,000원<\/dd>/);
  assert.match(draft,/성공 시 일 고정급<\/dt><dd>735,000원<\/dd>/);
  assert.match(draft,/광고 보고 일 고정급 협상하기/);
  assert.doesNotMatch(draft,/연봉/);
  assert.match(draft,/data-act="salary-watch" data-value="5"/);
  assert.doesNotMatch(draft,/인상률을 낮추면|게임 하루 1회|>Day /);
  assert.match(draft,/class="sprite salary-blink" src="\/art\/pixel\/negotiation-room-blink\.webp"/);
  assert.match(draft,/class="salary-sitter pov-pet-body"/);
  assert.match(draft,/petting-hand\.svg#contact/);
  assert.match(draft,/class="sprite salary-lamp"/);
  assert.match(draft,/aria-label="협상 고양이 쓰다듬기" data-pet-target/);
  assert.match(draft,/최소 1%<\/span><span>최대 20%/);
  assert.doesNotMatch(draft,/<details|<summary|기본 성공 확률|실패마다|누적/);
  assert.doesNotMatch(draft,/확률은 최대 100%야/);
  assert.doesNotMatch(draft,/인상률 1%p (낮추기|높이기)/);
  assert.match(draft,/<div class="salary-scale"><input[^>]+type="range"[^>]+min="1"[^>]+max="20"/);
  assert.match(sheet(initial(),{raise:1}),/aria-valuetext="1% 인상"/);
  const ad=sheet(initial(),{stage:'ad',raise:5});
  assert.match(ad,/class="sheet salary-sheet salary-ad" role="dialog"/);
  assert.match(ad,/max="5"/);
  assert.doesNotMatch(ad,/salary-scene|salary-footer|salary-rate/);
});

test('history lists real game days newest first and retains one committed outcome per attempt',()=>{
  const state=initial();
  assert.match(sheet(state,{stage:'history'}),/아직 협상 기록이 없어/);
  assert.ok(negotiateSalary(state,7,()=>0.98));
  settle(state);nextDay(state);
  settle(state);nextDay(state);
  const next={...state};
  assert.ok(negotiateSalary(next,4,()=>0));
  assert.deepEqual(salaryHistory(state),[{day:0,target:'salary',raise:7,chance:72,success:false}]);
  assert.equal(negotiateSalary(next,2,unused),false);
  const restored=upgrade(JSON.parse(JSON.stringify(next)));
  assert.ok(loadable(restored));
  assert.deepEqual(salaryHistory(restored),[
    {day:0,target:'salary',raise:7,chance:72,success:false},{day:2,target:'salary',raise:4,chance:88,success:true},
  ]);
  const view=sheet(restored,{stage:'history'});
  assert.match(view,/요청 인상률<\/th><th scope="col">성공 확률<\/th><th scope="col">결과/);
  assert.match(view,/Day 3.*?\+4%<\/td><td>88%.*?성공.*?Day 1.*?\+7%<\/td><td>72%.*?실패/);
  assert.equal(loadable({...restored,salaryHistory:[{day:0,raise:7,success:false,chance:102}]}),false);
  const old=structuredClone(restored);
  delete old.salaryNegotiation.chance;
  delete old.salaryNegotiation.target;
  delete old.salaryNegotiation.previousAssemblyPay;
  for(const row of old.salaryHistory){delete row.chance;delete row.target;}
  assert.ok(loadable(old));
  assert.deepEqual(salaryHistory(old),salaryHistory(restored));
  assert.doesNotMatch(view,/Day 2/);
  const live=startLive(restored,actualTimestamp(gameDayStart(20))+1000);
  assert.ok(loadable(live));
  assert.match(sheet(live,{stage:'history'}),/Day 3.*?Day 1/);
});

test('old saves recover known raises and the last offer without treating idle days as rejections',()=>{
  const state=initial();
  delete state.startingDailySalary;
  for(const fixedPay of [312_000,312_000,312_000,327_600]){
    settle(state);
    const bill=state.history.at(-1).bill;
    state.cash+=fixedPay-bill.income;
    Object.assign(bill,{fixedPay,income:fixedPay});
    nextDay(state);
  }
  state.salaryNegotiation={day:4,raise:9,previousSalary:327_600,priorFailures:0,success:false};
  const restored=upgrade(JSON.parse(JSON.stringify(state)));
  assert.ok(loadable(restored));
  assert.equal(dailySalary(restored),546_000);
  assert.equal(todaysNegotiation(restored).chance,20);
  const expected=[
    {day:0,target:'salary',raise:4,chance:70,success:true},
    {day:3,target:'salary',raise:5,chance:null,success:true},
    {day:4,target:'salary',raise:9,chance:20,success:false},
  ];
  assert.deepEqual(salaryHistory(restored),expected);
  assert.match(sheet(restored,{stage:'history'}),/당시 성공 확률 기록 없음/);
  settle(restored);nextDay(restored);
  assert.deepEqual(restored.history.map(({bill})=>bill.fixedPay),[312_000,312_000,312_000,327_600,546_000]);
  assert.ok(negotiateSalary(restored,1,()=>0));
  assert.equal(dailySalary(upgrade(structuredClone(restored))),551_460);
  assert.deepEqual(salaryHistory(restored),[...expected,{day:5,target:'salary',raise:1,chance:100,success:true}]);
});

test('a performance offer raises assembly rates and uses the same single daily attempt as a salary offer',()=>{
  let state=initial();
  const draft=sheet(state,{target:'performance',raise:5});
  assert.match(draft,/최대 10%/);
  assert.match(draft,/id="salary-chance"[^>]*>60%<\/strong>/);
  assert.match(draft,/현재 GOOD 기본 단가<\/dt><dd>80원<\/dd>/);
  assert.match(draft,/현재 PERFECT 기본 단가<\/dt><dd>100원<\/dd>/);
  assert.match(draft,/성공 시 PERFECT 기본 단가<\/dt><dd>105원<\/dd>/);
  assert.match(draft,/data-act="salary-watch" data-value="5" data-target="performance"/);
  assert.equal(negotiateSalary(state,5,unused,'invalid'),false);
  assert.ok(negotiateSalary(state,5,()=>0,'performance'));
  assert.deepEqual(assemblyPay(state),{good:84,perfect:105});
  assert.equal(dailySalary(state),700_000);
  assert.equal(negotiateSalary(state,5,unused),false);
  assert.match(sheet(state),/<h3 id="salary-result-title">인상 합의<\/h3>/);
  assert.match(sheet(state,{stage:'history'}),/Day 1<small[^>]*>성과급/);
  assert.equal(loadable({...state,salaryNegotiation:{...state.salaryNegotiation,previousAssemblyPay:undefined}}),false);
  settle(state);nextDay(state);
  assert.ok(negotiateSalary(state,5,()=>0));
  state=upgrade(JSON.parse(JSON.stringify(state)));
  assert.ok(loadable(state));
  assert.equal(dailySalary(state),735_000);
  assert.deepEqual(assemblyPay(state),{good:84,perfect:105});
  settle(state);nextDay(state);
  assert.ok(negotiateSalary(state,10,()=>0.99,'performance'));
  assert.deepEqual(assemblyPay(state),{good:84,perfect:105});
  assert.equal(dailySalary(state),735_000);
  assert.equal(salaryQuote(state,10,'performance').chance,12);
});

test('older workshop rates rebase their negotiated raises without repricing earned wages',()=>{
  const state=initial();
  delete state.startingDailySalary;
  state.salaryNegotiation={day:0,target:'performance',previousSalary:300_000,previousAssemblyPay:{good:840,perfect:1_050},
    raise:10,priorFailures:0,success:true};
  assert.ok(recordWorkshopShift(state,{id:'legacy',chartId:'signal',time:1,pay:1_050,accuracy:100,endedEarly:true}));
  assert.ok(loadable(state));
  assert.deepEqual(todaysNegotiation(state).previousAssemblyPay,{good:84,perfect:105});
  assert.deepEqual(assemblyPay(state),{good:92,perfect:116});
  settle(state);nextDay(state);
  assert.equal(state.history[0].bill.workshopPay,1_050);
  assert.ok(negotiateSalary(state,5,()=>0,'salary'));
  assert.deepEqual(assemblyPay(upgrade(JSON.parse(JSON.stringify(state)))),{good:92,perfect:116});
});

test('an old successful offer above the new starting salary retains its raises and its original odds',()=>{
  const state=initial();
  delete state.startingDailySalary;
  state.salaryNegotiation={day:0,target:'salary',raise:10,previousSalary:600_000,
    assemblyPayVersion:2,previousAssemblyPay:{good:84,perfect:105},priorFailures:0,success:true};
  assert.ok(loadable(state));
  assert.equal(dailySalary(state),1_100_000);
  assert.equal(todaysNegotiation(state).chance,10);
  settle(state);nextDay(state);
  assert.equal(state.history[0].bill.fixedPay,1_100_000);
  assert.ok(negotiateSalary(state,20,()=>0.0999));
  const restored=upgrade(structuredClone(state));
  assert.ok(loadable(restored));
  assert.equal(dailySalary(restored),1_320_000);
  assert.deepEqual(assemblyPay(restored),{good:84,perfect:105});
  assert.deepEqual(salaryHistory(restored).map(({raise,chance})=>[raise,chance]),[[10,10],[20,10]]);
});

test('a reload across game midnight pays the agreed wage once and opens a fresh daily attempt',()=>{
  const midnight=actualTimestamp(gameDayStart(18));
  const state=startLive(null,midnight-1_000);
  assert.equal(state.day,17);
  assert.ok(negotiateSalary(state,5,()=>0));
  const reloaded=startLive(JSON.parse(JSON.stringify(state)),midnight+1000);
  assert.equal(reloaded.day,18);
  assert.equal(reloaded.history.length,1);
  assert.equal(reloaded.history[0].bill.income,735_000);
  assert.equal(todaysNegotiation(reloaded),null);
  assert.ok(negotiateSalary(reloaded,10,()=>0.99));
  syncLiveClock(reloaded,midnight+5000);
  assert.equal(reloaded.history.length,1);
  assert.equal(negotiateSalary(reloaded,1,unused),false);
});

test('a 500,000-won save keeps its original capital, negotiated pay and receipts',()=>{
  const midnight=actualTimestamp(gameDayStart(18));
  const state=startLive(null,midnight-1_000);
  delete state.startingCapital;
  delete state.startingDailySalary;
  state.cash=state.startWealth=5_000_000;
  assert.equal(dailySalary(state),500_000);
  assert.ok(negotiateSalary(state,20,()=>0));
  const saved=JSON.parse(JSON.stringify(state));
  assert.equal(saved.salaryNegotiation.salaryBase,500_000);
  assert.ok(loadable(saved));
  const restored=startLive(saved,midnight+1000);
  assert.equal(restored.cash,5_623_750);
  assert.equal(restored.history[0].bill.fixedPay,600_000);
  assert.equal(restored.history[0].bill.depositInterest,23_750);
  assert.equal(dailySalary(restored),600_000);
  const opening=householdLedger(restored).find(row=>row.type==='opening');
  assert.equal(opening.legs[0].amount,5_000_000);
  assert.ok(negotiateSalary(restored,5,()=>0));
  assert.equal(dailySalary(restored),630_000);
  assert.ok(loadable(restored));
});

test('a five-second game ad counts only visible time, can be dismissed, and completes just once',t=>{
  const doc=new EventTarget(),previous=globalThis.document;
  globalThis.document=doc;
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
  let now=0,tick,completions=0;
  t.mock.method(performance,'now',()=>now);
  t.mock.method(globalThis,'setInterval',cb=>{tick=cb;return 1;});
  t.mock.method(globalThis,'clearInterval',()=>{});
  const bar={},label={},root={querySelector:q=>q==='progress'?bar:label};
  const stop=watchGameAd(root,()=>completions++,negotiationAdSeconds);
  now=2000;tick();stop();now=9000;tick();
  assert.equal(completions,0);
  watchGameAd(root,()=>completions++,negotiationAdSeconds);
  now=10_900;doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  now=99_000;tick();
  assert.equal(bar.value,1.9);
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
  now+=3099;tick();assert.equal(completions,0);
  now+=2;tick();tick();
  assert.equal(completions,1);
  assert.equal(label.textContent,'0초');
});

test('salary slider clicks end at silence, reuse their sound and coalesce bunched input',async t=>{
  const voices=[],samples=[];
  const ctx={
    state:'running',currentTime:0,sampleRate:48000,destination:{},
    createGain:()=>({gain:{setTargetAtTime(){}},connect(){}}),
    createBuffer(_channels,frames){
      const pcm=new Float32Array(frames);
      samples.push(pcm);
      return {getChannelData:()=>pcm};
    },
    createBufferSource:()=>({connect(){},start(at){voices.push(at);}}),
  };
  const prior=globalThis.AudioContext;
  globalThis.AudioContext=class {constructor(){return ctx;}};
  t.after(()=>{if(prior)globalThis.AudioContext=prior;else delete globalThis.AudioContext;});
  const {playGameSound,muteGame}=await import('../src/game/game-audio.mjs');
  for(let i=0;i<10;i++){
    ctx.currentTime=i/120;
    playGameSound('salaryTick');
    playGameSound('salaryTick');
  }
  assert.equal(voices.length,10);
  assert.equal(samples.length,1);
  const [pcm]=samples;
  assert.equal(Math.abs(pcm[0])+Math.abs(pcm.at(-1)),0);
  assert.ok(pcm.some(x=>Math.abs(x)>.05));
  const mix=new Float32Array(6000);
  for(const at of voices){
    const start=Math.round(at*ctx.sampleRate);
    pcm.forEach((value,i)=>{mix[start+i]+=value;});
  }
  assert.ok(mix.every(x=>Math.abs(x)<.3),'rapid dragging retains headroom');
  muteGame(true);
  ctx.currentTime+=.1;
  playGameSound('salaryTick');
  assert.equal(voices.length,10);
  muteGame(false);
});
