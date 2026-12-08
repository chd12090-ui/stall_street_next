import test from 'node:test';
import assert from 'node:assert/strict';
import {buyWorkshopInvestment,estimatedDepositInterest,initial,loadable,nextDay,settle,takeDeskLoan} from '../src/game/market.mjs';
import {actualTimestamp,gameDayStart,gameTimestamp} from '../src/game/clock-calendar.mjs';
import {startLive,syncLiveClock} from '../src/game/live-clock.mjs';
import {mentalBenefits,mentalFocusCooldownMs,mentalFocusDailyLimit,mentalFocusStatus,recoverByFocusing} from '../src/game/mental-rules.mjs';
import {workshopInvestment} from '../src/game/workshop-investment.mjs';
import {rollDeskRate} from '../src/game/loan-desk.mjs';
import {applyForRehabilitation,rehabilitationView,startRehabilitationRound,stopRehabilitationRound} from '../src/game/rehabilitation.mjs';
import {closingNetAssets,reviewValues} from '../src/game/day-report.mjs';
import {loadJsx,renderView} from '../test-support/render-jsx.mjs';
import {householdLedger,householdLedgerTotals} from '../src/game/status.mjs';
const {AssetsPage,SettlementSummary}=await loadJsx(new URL('../src/ui/home.jsx',import.meta.url));

test('mental perks scale from zero to their caps and equipment charges the latest discounted price',()=>{
  const caps={upgradeDiscount:.1,tradeDiscount:.2,fxDiscount:.2,performanceBonus:.05,depositBonus:.005};
  assert.deepEqual(mentalBenefits(100),caps);
  for(const [key,cap] of Object.entries(caps)){
    assert.equal(mentalBenefits(0)[key],0);
    assert.equal(mentalBenefits(50)[key],cap/2);
  }
  const state=initial(),before=state.cash,quoted=workshopInvestment(state).recharge;
  state.mental=100;
  const discounted=workshopInvestment(state).recharge;
  assert.equal(discounted.cost,225_000);
  assert.match(buyWorkshopInvestment(state,'recharge',quoted.level,quoted.cost),/비용이 바뀌었어/);
  assert.equal(state.cash,before);
  assert.equal(buyWorkshopInvestment(state,'recharge',discounted.level,discounted.cost),'');
  assert.equal(state.cash,before-225_000);
  assert.equal(state.workshopPurchases[0].cost,225_000);
});

test('mental focus adds up to three points and keeps its 90-minute cooldown across reload and midnight',()=>{
  const midnight=actualTimestamp(gameDayStart(10)),now=midnight-15_000;
  const state=startLive(null,now);
  const recovered=recoverByFocusing(state,now);
  assert.equal(state.mental,75);
  assert.equal(recovered.mental,78);
  assert.equal(recovered.mentalFocusReadyAt,now+90*60_000);
  assert.deepEqual(recovered.mentalFocus,{day:state.day,count:1});
  assert.equal(loadable(recovered),true);
  const legacy={...recovered};
  delete legacy.mentalFocus;
  assert.equal(loadable(legacy),true);
  assert.equal(mentalFocusStatus(legacy,now).used,1);
  const afterMidnight=startLive(JSON.parse(JSON.stringify(recovered)),midnight+1_000);
  assert.equal(afterMidnight.mental,100);
  assert.equal(afterMidnight.mentalFocusReadyAt,recovered.mentalFocusReadyAt);
  afterMidnight.mental=96;
  const end=now+mentalFocusCooldownMs;
  assert.equal(recoverByFocusing(afterMidnight,end-1),null);
  assert.deepEqual(mentalFocusStatus(afterMidnight,end),{ready:true,remaining:0,gain:3,used:0,exhausted:false});
  assert.equal(recoverByFocusing(afterMidnight,end).mental,99);
  assert.equal(recoverByFocusing({...afterMidnight,mental:99},end).mental,100);
  assert.equal(recoverByFocusing({...afterMidnight,mental:100},end),null);
  assert.equal(recoverByFocusing({...afterMidnight,phase:'closed'},end),null);
});

test('five successful focus recoveries exhaust the day across reload and reset at game midnight',()=>{
  const day=26,midnight=actualTimestamp(gameDayStart(day+1));
  const start=actualTimestamp(gameDayStart(day)+8*3_600_000);
  let state=startLive(null,start,start);
  let now=start;
  for(let count=1;count<=mentalFocusDailyLimit;count++){
    state=recoverByFocusing(state,now);
    assert.equal(state.mental,75+3*count);
    assert.equal(mentalFocusStatus(state,now).used,count);
    assert.equal(recoverByFocusing(state,now+mentalFocusCooldownMs-1),null);
    assert.equal(loadable(state),true);
    now+=mentalFocusCooldownMs;
    state=startLive(JSON.parse(JSON.stringify(state)),now,start);
  }
  assert.deepEqual(mentalFocusStatus(state,now),{ready:false,remaining:0,gain:3,used:5,exhausted:true});
  assert.equal(recoverByFocusing(state,now),null);
  assert.equal(loadable({...state,mentalFocus:{day,count:6}}),false);
  state=startLive(JSON.parse(JSON.stringify(state)),midnight,start);
  assert.equal(state.day,day+1);
  assert.equal(mentalFocusStatus(state,midnight).used,0);
  const recovered=recoverByFocusing({...state,mental:96},midnight);
  assert.deepEqual(recovered.mentalFocus,{day:day+1,count:1});
});

test('the closing won balance earns the daily deposit rate exactly once as separate income',()=>{
  const midnight=actualTimestamp(gameDayStart(10)),state=startLive(null,midnight-5000);
  state.cash=state.startWealth=20_000_000;
  state.wallets.USD=1000;
  state.mental=0;
  assert.equal(estimatedDepositInterest(state),20_000);
  state.mental=100;
  assert.equal(estimatedDepositInterest(state),120_000);
  const firstReport=renderView(SettlementSummary,{state,detailed:true});
  assert.match(firstReport,/<dt>예금 이자 입금 예정<\/dt><dd>120,000원<\/dd>/);
  const forecast=renderView(AssetsPage,{state});
  const help=forecast.match(/<header class="st-detail-heading">(.*?)<\/header>/)?.[1]??'';
  assert.match(help,/aria-label="저축 및 소득 설명"/);
  assert.deepEqual(Array.from(help.matchAll(/class="help-row-label">([^<]+)</g),match=>match[1]),
    ['예금','이자','고정급','성과급','누적 소득']);
  assert.match(help,/120,000원.*0\.6%/);
  assert.doesNotMatch(forecast,/aria-label="이자 설명"/);
  assert.match(forecast,/예금<\/span><strong>20,000,000원<\/strong>.*이자<\/dt><dd>120,000원<\/dd>.*고정급/);
  assert.equal(syncLiveClock(state,midnight).rolled,true);
  assert.equal(syncLiveClock(state,midnight+1_000).rolled,false);
  const {bill}=state.history[0];
  assert.equal(bill.fixedPay,700_000);
  assert.equal(bill.depositInterest,120_000);
  assert.equal(state.cash,20_820_000);
  assert.equal(state.wallets.USD,1000);
  const restored=startLive(JSON.parse(JSON.stringify(state)),midnight+2_000);
  assert.equal(restored.cash,state.cash);
  const rows=householdLedger(restored).filter(row=>row.type==='deposit-interest');
  assert.deepEqual(rows.map(row=>row.legs),[[{currency:'KRW',amount:120_000}]]);
  const report=renderView(SettlementSummary,{state:restored});
  assert.match(report,/<dt>소득<\/dt><dd>820,000원<\/dd>/);
  assert.doesNotMatch(report,/실시간 소비/);
});

test('saved charges are never billed again and past balances still reconcile without displaying them',()=>{
  const now=actualTimestamp(gameDayStart(9)),state=startLive(null,now);
  settle(state);
  nextDay(state);
  const previous=state.history[0],{netAssets,...withoutSnapshot}=previous;
  const amount=530,at=actualTimestamp(gameDayStart(state.day));
  state.cash-=amount;
  state.startWealth-=amount;
  state.liveSpending={day:state.day,at,step:state.cursor,seq:++state.cashSequence,total:amount,count:1,
    recent:[{at,gameAt:gameTimestamp(at),amount,mental:state.mental,wealth:state.cash+amount}]};
  assert.equal(loadable(state),true);
  const resumed=startLive(JSON.parse(JSON.stringify(state)),at+120_000);
  assert.equal(resumed.cash,state.cash);
  assert.equal(closingNetAssets(resumed,withoutSnapshot),netAssets);
  settle(resumed);
  assert.equal(resumed.liveSpending,undefined);
  assert.equal(closingNetAssets(resumed,withoutSnapshot),netAssets);
  assert.ok(householdLedger(resumed).every(row=>row.type!=='live-spending'));
  assert.doesNotMatch(renderView(SettlementSummary,{state:resumed,detailed:true}),/실시간 소비|530원/);
});

test('rehabilitation winnings fund the household and refresh its forecast without adding trading gains',()=>{
  const at=actualTimestamp(gameDayStart(3)),state=startLive(null,at);
  state.cash=state.startWealth=state.startingCapital=4_000_000;
  for(let day=0;day<7;day++){settle(state);nextDay(state);}
  rollDeskRate(state,()=>.99);
  assert.equal(takeDeskLoan(state,50_000_000),'');
  const weekProfit=()=>state.history.slice(-7).reduce((sum,row)=>sum+row.gains,0);
  const last=state.history.at(-1),previousClose=closingNetAssets(state,last);
  assert.equal(previousClose,last.netAssets);
  assert.ok(previousClose>0);
  assert.equal(weekProfit(),0);
  const start=actualTimestamp(gameDayStart(state.day));
  assert.ok(applyForRehabilitation(state,null,start));
  assert.equal(estimatedDepositInterest(state),0);
  for(let round=0;round<2;round++){
    const now=start+2000*round;
    if(round)assert.ok(startRehabilitationRound(state,rehabilitationView(state).token,now));
    const {duration,token,perfectStart,perfectEnd}=rehabilitationView(state);
    assert.equal(stopRehabilitationRound(state,token,now+duration*(perfectStart+perfectEnd)/2),'won');
  }
  assert.ok(estimatedDepositInterest(state)>0);
  const receipts=householdLedger(state).filter(row=>row.type==='rehabilitation');
  assert.equal(receipts.length,2);
  assert.equal(new Set(receipts.map(row=>row.id)).size,2);
  assert.deepEqual(householdLedgerTotals(receipts),{income:1_000_000,living:0,byCurrency:{KRW:1_000_000}});
  assert.equal(reviewValues(state).values.rehabilitation,'+1,000,000원');
  assert.equal(weekProfit(),0);
  assert.equal(closingNetAssets(state,state.history.at(-1)),previousClose);
  settle(state);
  assert.equal(state.history.at(-1).gains,0);
  assert.match(renderView(SettlementSummary,{state,detailed:true}),/회생 지원금<\/dt><dd>1,000,000원/);
});

test('retired expenses only appear as paid amounts on archived days',()=>{
  const state=startLive(null,actualTimestamp(gameDayStart(11)));
  state.mental=12;
  const cash=state.cash;
  settle(state);
  const record=state.history[0];
  assert.equal(state.cash,cash+record.bill.income+record.bill.depositInterest);
  assert.equal(record.purchase,undefined);
  assert.deepEqual(householdLedger(state).filter(row=>row.category==='living'),[]);

  record.bill={...record.bill,due:18000,debt:3000,items:[{name:'시장 장보기',amount:18000}]};
  record.purchase={amount:80000};
  const receipt=renderView(SettlementSummary,{state,day:record.day,detailed:true});
  assert.match(receipt,/95,000원/);
  assert.doesNotMatch(receipt,/시장 장보기|생활비 품목/);
  const paid=householdLedger(state).filter(row=>row.category==='living');
  assert.deepEqual(paid.map(row=>row.legs[0].amount),[-15000,-80000]);
});
