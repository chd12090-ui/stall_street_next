import test from 'node:test';
import assert from 'node:assert/strict';
import {buyWorkshopInvestment,initial,loadable} from '../src/game/market.mjs';
import {workshopInvestment,subcontractPay} from '../src/game/workshop-investment.mjs';
import {mentalBenefits} from '../src/game/mental-rules.mjs';
import {recordWorkshopShift,workshopWages} from '../src/game/workshop-wages.mjs';
import {startLive,syncLiveClock} from '../src/game/live-clock.mjs';
import {actualTimestamp,gameDayStart} from '../src/game/clock-calendar.mjs';
import {householdLedger,householdLedgerTotals} from '../src/game/status.mjs';
import {closedAmounts,closingNetAssets,reviewValues} from '../src/game/day-report.mjs';
import {loadJsx,renderView} from '../test-support/render-jsx.mjs';

test('both subcontract upgrades are available in their own cards without selecting a category',async()=>{
  const {SubcontractPage}=await loadJsx(new URL('../src/ui/rhythm/SubcontractPage.jsx',import.meta.url));
  const state=initial(),view=()=>renderView(SubcontractPage,{state});
  const initialView=view();
  assert.match(initialView,/class="subcontract-controls"><section[^>]*data-kind="staff".*?<\/section><section[^>]*data-kind="productivity"/);
  assert.match(initialView,/data-kind="staff" data-level="0" data-cost="1850000"><span>직원 1명 고용<\/span>/);
  assert.match(initialView,/data-kind="productivity" data-level="0" data-cost="138750" disabled="" aria-describedby="subcontract-productivity-status"/);
  assert.match(initialView,/Lv\. 0 <span class="workshop-upgrade-limit">\/ 50<\/span>/);
  assert.doesNotMatch(initialView,/하청 관리 항목|aria-pressed/);
  assert.equal(buyWorkshopInvestment(state,'staff',0),'');
  const staffed=view();
  assert.match(staffed,/data-kind="productivity" data-level="0" data-cost="138750"><span>생산량 강화<\/span>/);
  assert.match(staffed,/class="workshop-upgrade-level">1 <span class="workshop-upgrade-limit">\/ 3명<\/span>/);
});

test('press purchases check the quoted level, unreserved funds and independent caps',()=>{
  const s={...initial(),mental:0};
  assert.equal(workshopInvestment(s).rechargeHits,200);
  assert.equal(workshopInvestment(s).passChance,0);
  s.orders[0]=1;
  s.orderPrices[0]=s.cash-200_000;
  assert.notEqual(buyWorkshopInvestment(s,'recharge',0),'');
  assert.equal(s.workshopPurchases,undefined);
  s.orders[0]=0;
  assert.equal(buyWorkshopInvestment(s,'recharge',0),'');
  assert.equal(s.cash,initial().cash-250_000);
  assert.equal(s.cash,s.startWealth);
  assert.notEqual(buyWorkshopInvestment(s,'recharge',0),'');
  assert.equal(s.workshopPurchases.length,1);
  assert.equal(workshopInvestment(s).rechargeHits,198);
  assert.equal(workshopInvestment(s).passChance,0);
  assert.equal(workshopInvestment(s).guard.nextValue,.002);
  s.cash=s.startWealth=2_000_000_000;
  for(const [kind,from,to] of [['recharge',1,50],['guard',0,50],['staff',0,3],['productivity',0,50]]){
    for(let level=from;level<to;level++)assert.equal(buyWorkshopInvestment(s,kind,level),'');
    const offer=workshopInvestment(s)[kind];
    assert.equal(offer.level,to);
    assert.equal(offer.maxLevel,to);
    assert.equal(offer.cost,null);
    assert.equal(offer.nextValue,null);
    assert.notEqual(buyWorkshopInvestment(s,kind,to),'');
  }
  assert.equal(workshopInvestment(s).rechargeHits,100);
  assert.equal(workshopInvestment(s).passChance,.1);
  assert.deepEqual(s.workshopPurchases.filter(row=>row.kind==='staff').map(row=>row.cost),
    [2_000_000,10_000_000,50_000_000]);
  assert.equal(s.workshopPurchases.at(-1).cost,1_375_000);
  assert.equal(workshopInvestment(s).productivity.value,52);
  assert.equal(workshopInvestment(s).staff.value,156);
  assert.ok(loadable(JSON.parse(JSON.stringify(s))));
  const seq=s.cashSequence+1;
  for(const kind of ['recharge','guard','staff','productivity']){
    const extra={...s.workshopPurchases.find(row=>row.kind===kind),seq};
    assert.equal(loadable({...s,cashSequence:seq,workshopPurchases:[...s.workshopPurchases,extra]}),false);
  }
  assert.equal(loadable({...s,workshopPurchases:[{...s.workshopPurchases[0],second:300}]}),false);
});

test('productivity raises apply prospectively to existing and future staff and to offline payroll',()=>{
  const at=(day,seconds)=>actualTimestamp(gameDayStart(day)+seconds*1000);
  const s=startLive(null,at(17,0)),hour=3600;
  const discounted=cost=>Math.round(cost*(1-mentalBenefits(s.mental).upgradeDiscount));
  s.cash=s.startWealth=15_000_000;
  assert.equal(workshopInvestment(s).productivity.value,2);
  assert.equal(workshopInvestment(s).productivity.cost,discounted(150_000));
  assert.notEqual(buyWorkshopInvestment(s,'productivity',0),'');
  assert.equal(s.workshopPurchases,undefined);
  assert.equal(buyWorkshopInvestment(s,'staff',0),'');
  syncLiveClock(s,at(17,6*hour));
  assert.equal(subcontractPay(s),43_200);
  assert.equal(buyWorkshopInvestment(s,'productivity',0),'');
  assert.notEqual(buyWorkshopInvestment(s,'productivity',0),'');
  assert.equal(subcontractPay(s),43_200);
  assert.equal(workshopInvestment(s).staff.nextValue,6);
  assert.equal(workshopInvestment(s).productivity.cost,discounted(175_000));
  syncLiveClock(s,at(17,12*hour));
  assert.equal(buyWorkshopInvestment(s,'staff',1),'');
  assert.equal(subcontractPay(s),108_000);
  syncLiveClock(s,at(17,18*hour));
  assert.equal(buyWorkshopInvestment(s,'productivity',1),'');
  const purchaseTotal=k=>s.workshopPurchases.filter(row=>row.kind===k).reduce((sum,row)=>sum+row.cost,0);
  assert.equal(subcontractPay(s),237_600);
  assert.equal(workshopInvestment(s).staff.value,8);
  const reloaded=startLive(JSON.parse(JSON.stringify(s)),at(19,3*hour));
  assert.deepEqual(reloaded.history.map(r=>r.bill.workshopPay),[410_400,691_200]);
  assert.equal(subcontractPay(reloaded),86_400);
  assert.equal(subcontractPay(reloaded,17),410_400);
  assert.equal(loadable(reloaded),true);
  assert.deepEqual(closedAmounts(reloaded,reloaded.history[0]).workshopExpenses,[
    ['2차 하청 직원 고용',purchaseTotal('staff')],['하청 생산량 강화',purchaseTotal('productivity')],
  ]);
});

test('previous hires retain costs and earned wages when only future work changes rates',()=>{
  const at=(day,seconds=0)=>actualTimestamp(gameDayStart(day)+seconds*1000);
  const saved=startLive(null,at(17,18*3600+6));
  saved.cash=saved.startWealth=5_000_000;
  delete saved.startingCapital;
  delete saved.startingDailySalary;
  delete saved.subcontractRateStartTick;
  saved.workshopPurchases=[
    {kind:'staff',cost:200_000,day:17,step:144,second:6,seq:++saved.cashSequence},
    {kind:'staff',cost:400_000,day:17,step:216,second:6,seq:++saved.cashSequence},
  ];
  saved.cash-=600_000;
  saved.startWealth-=600_000;
  assert.ok(loadable(saved));
  assert.equal(subcontractPay(saved),3_600);
  const s=startLive(JSON.parse(JSON.stringify(saved)),at(17,19*3600+6));
  assert.equal(workshopInvestment(s).staff.cost,Math.round(50_000_000*(1-mentalBenefits(s.mental).upgradeDiscount)));
  assert.equal(subcontractPay(s),18_000);
  assert.equal(recordWorkshopShift(s,{id:'one',chartId:'signal',time:at(17,19*3600),pay:1_234,
    accuracy:100,pass:1,endedEarly:true}),true);
  assert.equal(s.workshopShifts[0].pass,1);
  assert.equal(workshopWages(s),19_234);
  assert.equal(reviewValues(s).extras,600_000);
  assert.equal(householdLedger(s).filter(row=>row.title==='2차 하청 직원 고용').length,2);

  const staged=JSON.parse(JSON.stringify(s)),cashBeforeMidnight=s.cash;
  const reloaded=startLive(staged,at(20,3*3600));
  const midnightPay=89_976+1_234;
  assert.deepEqual(reloaded.history.map(r=>r.bill.workshopPay),[midnightPay,345_600,345_600]);
  const interest=reloaded.history.reduce((sum,{bill})=>sum+bill.depositInterest,0);
  assert.equal(reloaded.cash,cashBeforeMidnight+1_500_000+89_976+691_200+interest);
  assert.equal(workshopWages(reloaded),43_200);
  assert.deepEqual(closedAmounts(reloaded,reloaded.history[0]).workshopExpenses,[['2차 하청 직원 고용',600_000]]);
  assert.equal(workshopWages(reloaded,17),midnightPay);
  assert.deepEqual(reloaded.history.map(row=>row.gains),[0,0,0]);
  assert.equal(reloaded.profit,0);
  assert.equal(buyWorkshopInvestment(reloaded,'recharge',0),'');
  const {netAssets,...withoutSnapshot}=reloaded.history[0];
  assert.equal(closingNetAssets(reloaded,withoutSnapshot),netAssets);
  assert.equal(householdLedgerTotals(householdLedger(reloaded)).byCurrency.KRW,reloaded.cash);
  assert.equal(loadable(reloaded),true);
  for(let day=18;day<=20;day++)syncLiveClock(s,at(day));
  syncLiveClock(s,at(20,3*3600));
  assert.equal(buyWorkshopInvestment(s,'recharge',0),'');
  syncLiveClock(reloaded,at(20,3*3600));
  assert.equal(reloaded.cash,s.cash);
  assert.deepEqual(reloaded.history.map(r=>r.bill),s.history.map(r=>r.bill));
});

test('subcontract wages accrue each game second and an upgrade only boosts subsequent work',()=>{
  const at=seconds=>actualTimestamp(gameDayStart(17)+seconds*1000);
  const s=startLive(null,at(12));
  assert.equal(buyWorkshopInvestment(s,'staff',0),'');
  assert.equal(subcontractPay(s),0);
  syncLiveClock(s,at(13));
  assert.equal(subcontractPay(s),2);
  syncLiveClock(s,at(15));
  assert.equal(buyWorkshopInvestment(s,'productivity',0),'');
  assert.equal(subcontractPay(s),6);
  syncLiveClock(s,at(18));
  assert.equal(subcontractPay(s),15);
});

test('an open legacy day keeps its hire and accrued work when attached to the live game clock',()=>{
  const saved=initial();
  saved.cursor=12;
  assert.equal(buyWorkshopInvestment(saved,'staff',0),'');
  saved.cursor=15;
  assert.equal(buyWorkshopInvestment(saved,'productivity',0),'');
  saved.cursor=18;
  delete saved.subcontractRateStartTick;
  for(const hour of [0,13]){
    const live=startLive(structuredClone(saved),actualTimestamp(gameDayStart(17)+hour*3600_000));
    assert.equal(workshopInvestment(live).staff.level,1);
    assert.equal(workshopWages(live),330);
    assert.ok(loadable(live));
    syncLiveClock(live,actualTimestamp(gameDayStart(18)));
    assert.equal(live.history.at(-1).bill.workshopPay,330+(24-hour)*3600*3);
  }
});
