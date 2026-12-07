import {stocks,days,currencies,markets,runsOn,quantityUnit,quantityRound,snapPrice,priceTick,fmtMoney,symbolIndex} from './world.mjs';
import {quoteAt,barAt,schedule,barsPerDay,historyClosePrices,instrumentPressure} from './tape.mjs';
import {exchangeSpread,fxDebitFor,fxRates,fxQuote,nativeRound,isExchangeCurrency} from './fx.mjs';
import {emptyCredit,reviewCredit,drawOffers,acceptOffer,rejectOffers,payCredit,outstandingCredit,clearBankLoan,closeCreditDay,loadableCredit,upgradeCreditBanks} from './credit.mjs';
import {borrowAtDesk,clearDeskLoan,closeLoanDeskDay,deskLoanBalance,loadableLoanDesk,repayAtDesk} from './loan-desk.mjs';
import {accountTick,civilDate,continuousTradingDay,gameDayStart,gameTimestamp,marketClock,marketElapsed,tradeKey,usesKst,weekdayIndex} from './clock-calendar.mjs';
import {marketPrints} from './market-ticks.mjs';
import {previousListingCounts,tapePrice,nyangUnitsPerLegacyCoin,companyStockConsolidation} from './securities-data.mjs';
import {dailySalary,startingDailySalary,validSalaryRecord} from './salary-negotiation.mjs';
import {validRehabilitationSave} from './rehabilitation-record.mjs';
import {validHomePetRecovery} from './home-pet-recovery.mjs';
import {validHomeGift} from './home-gift.mjs';
import {validMouseCatches} from './stall-mouse.mjs';
import {workshopPayroll,validWorkshopSave} from './workshop-wages.mjs';
import {migrateSubcontractRates,workshopInvestmentOffer,validWorkshopPurchases} from './workshop-investment.mjs';
import {fortuneSymbols,bingoReduction,canDrawFortune,fortuneGridFor,isFortuneGrid,spinGrid} from './fortune-rules.mjs';
import {dailyDepositRate,mentalBenefits,validMentalFocus} from './mental-rules.mjs';
import {avatarMentalBonus,avatarOffer,avatarUnlocked,equippedAvatar,validAvatarSave} from './friend-avatar.mjs';
export {stocks,days,historyClosePrices as prices};
export const ECON={initial:20_000_000,salary:startingDailySalary,coupon:30000,meal:80000};
const previousStartingCapital=5_000_000;
export const openingCapital=state=>state.startingCapital??previousStartingCapital;
export const buyFeeRates=Object.freeze({stock:.0015,etf:.0035});
const zeroes=()=>stocks.map(()=>0),blanks=()=>stocks.map(()=>null),flags=()=>stocks.map(()=>false);
const indexedDefaults={holdings:0,costs:0,costsKRW:0,basisEstimated:false,orders:0,ordered:false,orderPrices:null,orderFees:0,orderAutoFx:false,orderTime:null};
const freshWallets=()=>Object.fromEntries(Object.keys(currencies).filter(c=>c!=='KRW').map(c=>[c,0]));
const retiredCurrencies=Object.keys(currencies).filter(c=>!isExchangeCurrency(c));
const cashSequence=s=>(s.cashSequence=(s.cashSequence||0)+1);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const toward=(v,target,step)=>v+Math.sign(target-v)*Math.min(Math.abs(target-v),step);
export const initial=()=>({
  version:3,saleHistoryVersion:1,nyangUnits:true,companyStockUnits:true,bitcoinCurrency:'USD',day:0,phase:'open',cash:ECON.initial,wallets:freshWallets(),mental:75,holdings:zeroes(),costs:zeroes(),costsKRW:zeroes(),basisEstimated:flags(),
  orders:zeroes(),ordered:flags(),cursor:0,orderPrices:blanks(),orderFees:zeroes(),fills:[],expired:[],fxLog:[],startWealth:ECON.initial,
  startingCapital:ECON.initial,startingDailySalary,
  luck:null,discount:0,discountToday:0,weekendRebate:0,weekendLog:[],cashSequence:0,profit:0,realizedKRW:0,credit:emptyCredit(),history:[],
  subcontractRateStartTick:null,edits:0,sound:true
});
export const mood=n=>n<25?'지침':n>=60&&n<80?'평온':'안정';

export const estimatedDepositInterest=s=>Math.round(s.cash*dailyDepositRate(s.mental));
const gameHour=3_600_000;
export const mentalDecayInterval=40*60_000;
const legacyConnectionReduction=.75;
export const mentalConnectionReduction=1.5;
const baseDecayRate=gameHour/mentalDecayInterval;
export const mentalBurdenCap=12;
export const mentalDebtBurdenCap=16;
function decayRate(burden,connection,fortune,avatar){
  const rate=baseDecayRate+burden-connection-avatar;
  const multiplier=rate>0?100-fortune:100;
  return Math.round(rate*multiplier*100)/10000||0;
}
export function mentalRateBreakdown(s){
  const {investmentPoints:investment,debtPoints:debt}=financialMood(s);
  const connection=s.mentalConnectedAt===undefined?0:mentalConnectionReduction;
  const fortunePercent=bingoReduction(s),avatar=avatarMentalBonus(s);
  return {base:-baseDecayRate,investment,debt,connection,avatar,fortunePercent,rate:decayRate(-investment-debt,connection,fortunePercent,avatar)};
}
export const mentalDecayRate=s=>storedDecayRate(s);
function storedDecayRate(s){
  const book=s.mentalRates,connected=s.mentalConnectedAt!==undefined,bingo=bingoReduction(s);
  const reduction=connected?(s.mentalConnectionReduction??legacyConnectionReduction):0;
  if(Number.isFinite(book?.debtPoints)&&(!connected||s.mentalConnectionFlat)){
    return decayRate(-book.investmentPoints-book.debtPoints,reduction,bingo,avatarMentalBonus(s));
  }
  // Earlier deadlines applied the connection discount after fortune, or used a 75% multiplier.
  const rate=baseDecayRate*(100-bingo)/100;
  return !connected?rate:s.mentalConnectionFlat?Math.max(0,rate-reduction):rate*.75;
}
function decayInterval(s,rate=storedDecayRate(s)){
  // A paused clock stores its remaining progress at the base rate.
  return Math.round(gameHour/(rate||baseDecayRate)*(s.mentalBuffUntil===undefined?1:2));
}

// Changing rates preserves the fraction of the current point already consumed.
function rescaleDecayClock(s,at,before,after){
  if(s.mentalDecayAt!==undefined&&before!==after){
    const remaining=s.mentalDecayAt-at;
    // Progress towards recovering a point cannot count as progress towards losing one.
    const scaled=before*after<0?Math.abs(after):Math.round(remaining*after/before);
    s.mentalDecayAt=at+(remaining>0?Math.max(1,scaled):scaled);
  }
}

export function initializeMentalClock(s,gameAt){
  if(s.mentalDecayAt!==undefined)return false;
  // Keep the old timer's unfinished interval. Count offline time from the first load of this version.
  s.mentalDecayAt=gameAt+Math.round((1-(s.mentalActivity?.elapsed??0)/mentalDecayInterval)*Math.abs(decayInterval(s)));
  delete s.mentalActivity;
  return true;
}
function decayTo(s,gameAt){
  const rate=storedDecayRate(s);
  if(s.mentalConnectedAt!==undefined){
    if(gameAt<=s.mentalConnectedAt)return false;
    const elapsed=gameAt-s.mentalConnectedAt;
    s.mentalConnectedAt=gameAt;
    if(rate===0){
      s.mentalDecayAt+=elapsed;
      return false;
    }
  }
  if(!rate||gameAt<s.mentalDecayAt)return false;
  const interval=Math.abs(decayInterval(s,rate));
  const points=1+Math.floor((gameAt-s.mentalDecayAt)/interval);
  s.mental=clamp(s.mental-Math.sign(rate)*points,0,100);
  s.mentalDecayAt+=points*interval;
  return true;
}

export function equipAvatar(s,id,gameAt){
  if(!avatarUnlocked(s,id)||equippedAvatar(s)===id)return false;
  if(usesKst(s)){
    initializeMentalClock(s,gameAt);
    advanceMentalClock(s,gameAt,s.mentalConnectedAt??null);
  }
  const before=decayInterval(s);
  if(id===0)delete s.playerAvatar;
  else s.playerAvatar=id;
  rescaleDecayClock(s,gameAt,before,decayInterval(s));
  return true;
}
export function advanceMentalClock(s,gameAt,connectedSince=null){
  let changed=false;
  const checkpoint=s.mentalConnectedAt;
  if(checkpoint!==undefined){
    if(gameAt<checkpoint)return false;
    const disconnected=connectedSince===null||connectedSince>checkpoint;
    if(disconnected||!s.mentalConnectionFlat||s.mentalConnectionReduction!==mentalConnectionReduction){
      // Use the rate that wrote the deadline before changing the connection bonus.
      const before=decayInterval(s);
      if(disconnected){
        delete s.mentalConnectedAt;
        delete s.mentalConnectionFlat;
        delete s.mentalConnectionReduction;
      }else{
        s.mentalConnectionFlat=true;
        s.mentalConnectionReduction=mentalConnectionReduction;
      }
      rescaleDecayClock(s,checkpoint,before,decayInterval(s));
      changed=true;
    }
  }
  if(s.mentalBuffUntil!==undefined){
    // Finish the old input buff at its expiry or when the new session begins.
    const expires=gameTimestamp(s.mentalBuffUntil);
    const end=Math.max(checkpoint??0,Math.min(expires,connectedSince??Infinity));
    if(end<=gameAt){
      decayTo(s,end);
      const before=decayInterval(s);
      delete s.mentalBuffUntil;
      rescaleDecayClock(s,end,before,decayInterval(s));
      changed=true;
    }
  }
  if(s.mentalConnectedAt===undefined&&connectedSince!==null&&connectedSince<=gameAt){
    decayTo(s,connectedSince);
    const before=decayInterval(s);
    s.mentalConnectedAt=connectedSince;
    s.mentalConnectionFlat=true;
    s.mentalConnectionReduction=mentalConnectionReduction;
    rescaleDecayClock(s,connectedSince,before,decayInterval(s));
    changed=true;
  }
  return decayTo(s,gameAt)||changed;
}

const investmentMark=(s,value=stockValue(s))=>value+(s.realizedKRW??0)-s.costsKRW.reduce((sum,won)=>sum+won,0);
const totalBorrowed=s=>outstandingCredit(s)+(deskLoanBalance(s)?.total??0);
// Reconstruct the opening mark for saves made before the daily ledger existed.
function openingInvestmentMark(s){
  const quantities=s.holdings.slice();
  let tradingCash=0;
  for(const fill of s.fills){
    const asset=stocks[fill.i];
    const currency=fill.currency??asset?.currency;
    if(!asset||!Object.hasOwn(currencies,currency)||!Number.isFinite(fill.qty))continue;
    const cash=fill.cashDelta??-nativeRound(fill.qty*fill.price,currency);
    if(!Number.isFinite(cash))continue;
    quantities[fill.i]=quantityRound(quantities[fill.i]-fill.qty);
    const {day,cursor}=marketClock(s,fill.step??0);
    tradingCash+=Math.sign(cash)*Math.round(Math.abs(cash)*fxRates(day,cursor)[currency]);
  }
  const opening={...s,holdings:quantities,cursor:0,wallMinute:0,wallSecond:0,phase:'open'};
  return investmentMark(s,stockValue(opening))-tradingCash;
}
function financeBurden(amount,worth,cap){
  if(amount<=0)return 0;
  if(worth<=0)return -cap;
  return -Math.min(cap,Math.round(baseDecayRate*100*amount/worth)/100)||0;
}
export function financialMood(s){
  const book=s.mentalRates?.day===s.day?s.mentalRates:null;
  const value=stockValue(s),debt=totalBorrowed(s);
  const openProfit=investmentMark(s,value)-(book?.opening??openingInvestmentMark(s))+(book?.dividends??0);
  const worth=debt||openProfit<0?grossAssets(s,value)-debt:0;
  return {profit:openProfit+(book?.priorProfit??0),debt,
    investmentPoints:financeBurden(-openProfit,worth,mentalBurdenCap),debtPoints:financeBurden(debt,worth,mentalDebtBurdenCap)};
}
function financialClockAt(s){
  return s.mentalConnectedAt??(gameDayStart(s.day)+(s.wallMinute??s.cursor*5)*60000+(s.wallSecond??0)*1000);
}
export function reconcileFinancialMood(s,at=financialClockAt(s)){
  const prior=s.mentalRates,legacy=s.mentalFinance,before=decayInterval(s);
  const fresh=prior?.day!==s.day;
  if(legacy){
    // A v37 tab may write its own ledger alongside the new one. Reverse only the instant
    // points it actually applied, then retire that ledger. Earned hourly drain stays spent.
    const applied=(Number.isFinite(legacy.investment?.applied)?legacy.investment.applied:0)
      +(Number.isFinite(legacy.debt?.applied)?legacy.debt.applied:0);
    if(applied)s.mental=clamp(s.mental-applied,0,100);
    delete s.mentalFinance;
  }
  if(fresh){
    const previous=legacy?.day===s.day?legacy:null;
    s.mentalRates={day:s.day,opening:previous?.opening??openingInvestmentMark(s),dividends:previous?.dividends??0};
  }
  const book=s.mentalRates,{investmentPoints,debtPoints}=financialMood(s);
  if(!fresh&&!legacy&&book.investmentPoints===investmentPoints&&book.debtPoints===debtPoints)return false;
  s.mentalRates={...book,investmentPoints,debtPoints};
  rescaleDecayClock(s,at,before,decayInterval(s));
  return true;
}
function applyBingo(s,grid,gameAt){
  if(usesKst(s)){
    initializeMentalClock(s,gameAt);
    advanceMentalClock(s,gameAt,s.mentalConnectedAt??null);
  }
  const before=decayInterval(s);
  s.fortuneGrid=grid;
  s.luck='bingo';
  rescaleDecayClock(s,gameAt,before,decayInterval(s));
}
export function roll(s,random=Math.random,gameAt=gameTimestamp(Date.now()),{reroll=false}={}){
  if(!canDrawFortune(s,reroll))return false;
  const rng=typeof random==='function'?random:()=>random;
  applyBingo(s,spinGrid(null,rng),gameAt);
  if(reroll){
    delete s.fortuneRerollReady;
    s.fortuneRerollUsed=true;
  }
  return true;
}
// An old draw is still today's draw. Its already-booked money stays on the ledger.
export function migrateDailyFortune(s,gameAt){
  if(!s.luck||s.luck==='bingo'||s.phase!=='open')return false;
  applyBingo(s,fortuneGridFor(s),gameAt);
  return true;
}
export const balance=(s,c='KRW')=>c==='KRW'?s.cash:(s.wallets[c]??0);
function adjust(s,c,delta){
  const next=nativeRound(balance(s,c)+delta,c);
  if(c==='KRW')s.cash=next;else s.wallets[c]=next;
}
function settleRetiredCash(s,from,rate,step=s.cursor){
  const amount=balance(s,from),received=nativeRound(amount*rate,'KRW');
  s.wallets[from]=0;
  adjust(s,'KRW',received);
  s.fxLog.push({from,to:'KRW',amount,received,rate,mid:rate,cost:0,
    reason:'retired-currency',day:s.day,step,seq:cashSequence(s)});
}
export const localRates=s=>{
  const {day,cursor}=marketClock(s);
  return fxRates(day,cursor);
};
export function dollarQuote(s){
  const price=localRates(s).USD;
  const opening=marketClock(s,0);
  const previous=opening.cursor===0?fxRates(opening.day-1,barsPerDay-1).USD:fxRates(opening.day,opening.cursor-1).USD;
  return {price,pct:100*(price/previous-1)};
}
export const averagePurchasePrice=(s,i)=>s.holdings[i]>0?s.costs[i]/s.holdings[i]:null;
export function position(s,i){
  const a=stocks[i],qty=s.holdings[i],cost=s.costs[i],costKRW=s.costsKRW[i],rate=localRates(s)[a.currency];
  const value=qty?nativeRound(qty*quoteAt(s,i),a.currency):0;
  const valueKRW=Math.round(value*rate),profit=nativeRound(value-cost,a.currency),profitKRW=valueKRW-costKRW;
  return {qty,cost,costKRW,average:averagePurchasePrice(s,i)??0,value,profit,pct:cost?100*profit/cost:0,valueKRW,profitKRW,pctKRW:costKRW?100*profitKRW/costKRW:0,estimated:!!s.basisEstimated[i]};
}
export function stockValue(s){
  let value=0,rates;
  s.holdings.forEach((qty,i)=>{
    if(!qty)return;
    const c=stocks[i].currency,rate=c==='KRW'?1:(rates??=localRates(s))[c];
    value+=nativeRound(qty*quoteAt(s,i),c)*rate;
  });
  return Math.round(value);
}
export function grossAssets(s,value=stockValue(s)){
  let cash=s.cash,rates;
  for(const [c,amount] of Object.entries(s.wallets)){
    if(amount&&Object.hasOwn(currencies,c)&&c!=='KRW')cash+=amount*(rates??=localRates(s))[c];
  }
  return Math.round(value+cash);
}
export function netWealth(s,value){
  return grossAssets(s,value)-outstandingCredit(s)-(deskLoanBalance(s)?.total||0);
}
function updatePosition(s,i,qty,amount,rate){
  const held=s.holdings[i],c=stocks[i].currency;
  const next=quantityRound(held+qty),priorBasis=s.costsKRW[i],estimated=s.basisEstimated[i];
  if(qty>0){s.costs[i]=nativeRound(s.costs[i]+amount,c);s.costsKRW[i]+=Math.round(amount*rate);}
  else if(next>0&&held>0){
    s.costs[i]=nativeRound(s.costs[i]*next/held,c);s.costsKRW[i]=Math.round(s.costsKRW[i]*next/held);
  }else{s.costs[i]=0;s.costsKRW[i]=0;s.basisEstimated[i]=false;}
  s.holdings[i]=next;
  if(qty<0){
    const realizedKRW=Math.round(amount*rate)-(priorBasis-s.costsKRW[i]);
    s.realizedKRW+=realizedKRW;
    if(estimated)s.realizedEstimated=true;
    return estimated?{realizedKRW,estimated:true}:{realizedKRW};
  }
}
export function grantTutorialShare(state){
  if(state.tutorialShare)return state;
  const i=symbolIndex.BTJH,price=quoteAt(state,i);
  if(!Number.isSafeInteger(price)||price<=0)return null;
  const next={...state,holdings:state.holdings.slice(),costs:state.costs.slice(),costsKRW:state.costsKRW.slice()};
  updatePosition(next,i,1,price,1);
  next.startWealth+=price;
  next.tutorialShare={day:state.day,step:state.cursor,seq:cashSequence(next),value:price};
  return next;
}
const cashScale={MR:10000,AD:10,LM:10,HA:800};
const aliases={MR:'KRW',AD:'USD',LM:'GBP',HA:'JPY'};
const shareScale=[10,10,10,10,2,2,2,10,10,8,8,.0064,.08,10,10,10,10,10,10,10,2,2];
const oldNames=['달밤배달','이른장터','새벽전철','온기전력','아르덴칩','노바클라우드','서안항운','크라운은행','노르드가스','해온조선','산호소재','비트코어','에테르망','모라 대표지수','모라 레버리지 2X','모라 인버스','비트코어 추종','비트코어 레버리지 2X','비트코어 인버스','에테르망 추종','아르덴 테크 2X','아르덴 테크 인버스'];
function oldCurrency(i){return i<4||i>=11&&i<20?'MR':i<7||i>=20?'AD':i<9?'LM':'HA';}
const oldToWon=n=>Math.round((n??0)*cashScale.MR);
function legacyFx(q){
  if(!aliases[q?.from]||!aliases[q?.to])return null;
  const from=aliases[q.from],to=aliases[q.to],ratio=cashScale[q.to]/cashScale[q.from];
  return {...q,from,to,amount:nativeRound(q.amount*cashScale[q.from],from),received:nativeRound(q.received*cashScale[q.to],to),mid:q.mid*ratio,rate:q.rate*ratio,cost:oldToWon(q.cost)};
}
const bitcoin=symbolIndex.BIT;
const legacyPrice=(i,n)=>Number.isFinite(n)?tapePrice(i,n*cashScale[oldCurrency(i)]/shareScale[i]):null;
function legacyRow(row){
  const i=Number.isInteger(row.i)?row.i:oldNames.indexOf(row.name);
  if(i<0||i>=shareScale.length)return null;
  const c=stocks[i].tape?.currency??stocks[i].currency;
  const converted={...row,i,name:stocks[i].name,currency:c,unit:quantityUnit(i),qty:quantityRound(row.qty*shareScale[i])};
  for(const f of ['price','limit'])if(f in row)converted[f]=legacyPrice(i,row[f]);
  if(Number.isFinite(row.price)&&Number.isFinite(row.qty)){
    const originalNotional=Math.round((row.qty*row.price+Number.EPSILON)*100)/100;
    converted.cashDelta=nativeRound(-originalNotional*cashScale[oldCurrency(i)],c);
  }
  if('amount' in row)converted.amount=nativeRound(row.amount*cashScale[oldCurrency(i)],c);
  return converted;
}
const mapRows=rows=>(rows||[]).map(legacyRow).filter(Boolean);
function legacyReceipt(r){
  const bill=r.bill?{...r.bill,sales:mapRows(r.bill.sales),conversions:(r.bill.conversions||[]).map(legacyFx).filter(Boolean)}:null;
  if(bill)for(const k of ['due','income','discount','debt'])bill[k]=oldToWon(bill[k]);
  return {...r,gains:oldToWon(r.gains),trades:mapRows(r.trades),expired:mapRows(r.expired),cancelled:mapRows(r.cancelled),bill};
}
function recordedDollarBasis(s){
  const basis=s.costs[bitcoin];
  if(!basis)return 0;
  let qty=0,won=0,dollars=0;
  const add=(r,day)=>{
    if(r.i!==bitcoin||!(r.qty>0))return;
    const tick=Number.isInteger(r.tapeKey)?r.tapeKey:day*288+(r.step??0)-(usesKst(s)?108:0);
    const tapeDay=Math.floor(tick/288),rate=fxRates(tapeDay,tick-tapeDay*288).USD;
    const amount=Number.isFinite(r.cashDelta)?-r.cashDelta:r.qty*r.price;
    if(!Number.isFinite(amount)||amount<0)return;
    qty=quantityRound(qty+r.qty);won+=amount;dollars+=amount/rate;
  };
  const remove=(r,sold)=>{
    if(r.i!==bitcoin||!(sold>0)||qty<=0)return;
    const left=quantityRound(Math.max(0,qty-sold)),remaining=left/qty;
    dollars*=remaining;won*=remaining;qty=left;
  };
  const replay=(rows,day)=>{for(const r of rows||[]){if(r.qty<0)remove(r,-r.qty);else add(r,day);}};
  for(const r of s.history){
    replay(r.trades,r.day);
    for(const sold of r.bill?.sales||[])remove(sold,sold.qty);
  }
  if(s.phase==='open')replay(s.fills,s.day);
  const complete=qty===s.holdings[bitcoin]&&Math.abs(won-basis)<=Math.max(2,basis*.001)&&won>0;
  return complete?nativeRound(dollars*basis/won,'USD'):nativeRound(basis/localRates(s).USD,'USD');
}
// Rebuild old sales from the same average-cost and trade-time FX rules used
// by the live engine. Never assign a zero cost to an unrecorded acquisition.
function restoreSaleHistory(s){
  const ledger=stocks.map(()=>({qty:0,cost:0,netCash:0,sold:false,complete:true}));
  function record(row,date,forced=false){
    const asset=stocks[row.i],account=ledger[row.i];
    if(!asset||!Number.isFinite(row.qty)||!row.qty)return row;
    const qty=forced?-row.qty:row.qty,c=row.currency||asset.currency;
    const next=quantityRound(account.qty+qty);
    let {day,cursor}=marketClock(date,forced?288:row.step??0);
    if(Number.isInteger(row.tapeKey)){
      day=Math.floor(row.tapeKey/288);cursor=row.tapeKey-day*288;
    }
    const cash=forced?row.amount:row.cashDelta??(currencies[c]&&Number.isFinite(row.price)?-nativeRound(qty*row.price,c):null);
    const rate=c==='KRW'?1:currencies[c]&&fxRates(day,cursor)[c];
    if(!Number.isFinite(cash)||!Number.isFinite(rate)||next<0)account.complete=false;
    const won=Number.isFinite(cash)&&Number.isFinite(rate)?Math.round(Math.abs(cash)*rate):0;
    account.netCash+=qty>0?-won:won;
    let result=row;
    if(qty>0)account.cost+=won;
    else{
      account.sold=true;
      const left=next>0&&account.qty>0?Math.round(account.cost*next/account.qty):0;
      if(row.realizedKRW===undefined)result={...row,realizedKRW:account.complete?won-(account.cost-left):null};
      account.cost=left;
    }
    account.qty=next;
    return result;
  }
  s.history=s.history.map(h=>{
    const date=h.legacy?{day:h.day-(s.openingDay??0)}:{day:h.day,clockMode:s.clockMode};
    const trades=(h.trades??[]).map(row=>record(row,date));
    const bill=h.bill?.sales?{...h.bill,sales:h.bill.sales.map(row=>record(row,date,true))}:h.bill;
    return {...h,trades,bill};
  });
  s.fills=s.phase==='open'?s.fills.map(row=>record(row,s)):s.history.at(-1)?.trades??s.fills;
  if(!Number.isSafeInteger(s.realizedKRW)){
    s.realizedKRW=0;
    for(const [i,account] of ledger.entries()){
      if(!account.sold)continue;
      if(!account.complete||account.qty!==s.holdings[i]||s.basisEstimated[i])s.realizedEstimated=true;
      else s.realizedKRW+=account.netCash+s.costsKRW[i];
    }
  }
  s.saleHistoryVersion=1;
}
const blockedBuy=(i,qty)=>qty>0&&stocks[i].archiveOnly;
function migrateMarketSupport(s,changingBitcoin,retiredWallets){
  const restricted=s.orders.flatMap((qty,i)=>blockedBuy(i,qty)||changingBitcoin&&i===bitcoin&&qty?[i]:[]);
  if(restricted.length){
    for(const key of ['orders','orderPrices','orderFees','orderAutoFx','ordered','orderTime','expired'])if(s[key])s[key]=s[key].slice();
    for(const i of restricted){
      if(changingBitcoin&&i===bitcoin)expire(s,i,s.cursor,'달러 거래 전환으로 예약 취소','KRW');
      else expire(s,i,s.cursor,'매수 지원 종료');
    }
  }
  if(retiredWallets.length){
    const rates=localRates(s);
    s.wallets={...s.wallets};
    s.fxLog=s.fxLog.slice();
    for(const c of retiredWallets)settleRetiredCash(s,c,rates[c]);
  }
  return s;
}
function mapSavedTrades(state,rows){
  const revised={...state};
  for(const key of ['fills','expired','cancelled'])if(state[key])revised[key]=rows(state[key]);
  revised.history=state.history.map(day=>{
    const record={...day};
    for(const key of ['trades','expired','cancelled'])if(day[key])record[key]=rows(day[key]);
    if(day.bill?.sales)record.bill={...day.bill,sales:rows(day.bill.sales)};
    return record;
  });
  return revised;
}
function upgradeCoinUnits(state){
  // The same listing slot and total cost basis survive the split, including in shared rooms.
  const factor=nyangUnitsPerLegacyCoin;
  const revised=mapSavedTrades(state,list=>list.map(row=>{
    if(row.i!==bitcoin){
      return [symbolIndex.BITF,symbolIndex.BIT2,symbolIndex.BITI].includes(row.i)?{...row,name:stocks[row.i].name}:row;
    }
    const changed={...row,name:stocks[bitcoin].name,qty:quantityRound(row.qty*factor)};
    for(const key of ['price','limit'])if(Number.isFinite(row[key]))changed[key]=row[key]/factor;
    return changed;
  }));
  revised.nyangUnits=true;
  for(const key of ['holdings','orders','orderPrices']){
    revised[key]=state[key].slice();
    const value=state[key][bitcoin];
    // Retain an existing limit exactly. Future fills still use the new public price tick.
    if(value!=null)revised[key][bitcoin]=key==='orderPrices'?value/factor:quantityRound(value*factor);
  }
  return revised;
}
function upgradeCompanyUnits(state){
  if(state.companyStockUnits)return state;
  const i=symbolIndex.BTJH,ratio=companyStockConsolidation;
  const revised=mapSavedTrades(state,list=>list.map(row=>{
    if(row.i!==i)return row;
    const changed={...row,qty:quantityRound(row.qty/ratio)};
    for(const key of ['price','limit'])if(Number.isFinite(row[key]))changed[key]=row[key]*ratio;
    return changed;
  }));
  revised.companyStockUnits=true;
  if(state.holdings[i]){
    revised.holdings=state.holdings.slice();
    const adjusted=state.holdings[i]/ratio,remainder=quantityRound(adjusted-Math.floor(adjusted));
    revised.holdings[i]=adjusted;
    if(remainder){
      for(const key of ['costs','costsKRW','basisEstimated'])revised[key]=state[key].slice();
      const value=Math.round(remainder*(quoteAt(revised,i)??stocks[i].base));
      updatePosition(revised,i,-remainder,value,1);
      revised.cash+=value;
      revised.companyStockRemainder={day:state.day,step:state.cursor,seq:cashSequence(revised),qty:remainder,amount:value};
    }
  }
  if(state.orders[i]){
    for(const key of ['orders','orderPrices','ordered','orderFees','orderAutoFx','orderTime'])if(state[key])revised[key]=state[key].slice();
    const lots=state.orders[i]/ratio;
    const price=state.orderPrices[i];
    revised.orders[i]=quantityRound(lots);
    revised.orderPrices[i]=price===null?null:snapPrice(i,price*ratio);
    if(Math.abs(lots)<1)expire(revised,i,state.cursor,'변투지주 주식 단위 조정');
    else revised.orders[i]=Math.trunc(lots);
  }
  return revised;
}
function upgradeShareUnits(state){
  return upgradeCompanyUnits(state.nyangUnits?state:upgradeCoinUnits(state));
}
export function upgrade(saved){
  const old=migrateSubcontractRates(saved);
  if(old.version===3){
    const credit=upgradeCreditBanks(old.credit);
    const needsListings=old.holdings.length<stocks.length;
    const changingBitcoin=old.bitcoinCurrency!=='USD';
    const retiredWallets=retiredCurrencies.filter(c=>balance(old,c)>0);
    if(old.friendNotes===undefined&&old.expenseStart===undefined&&old.impulseDue===undefined&&old.saleHistoryVersion===1&&Number.isSafeInteger(old.realizedKRW)&&!needsListings&&!changingBitcoin&&!retiredWallets.length&&!old.orders.some((qty,i)=>blockedBuy(i,qty))&&credit===old.credit&&old.weekendLog&&Number.isSafeInteger(old.cashSequence))return upgradeShareUnits(old);
    const upgraded={...old,credit,weekendLog:old.weekendLog??[],cashSequence:old.cashSequence??0};
    delete upgraded.friendNotes;
    delete upgraded.expenseStart;
    delete upgraded.impulseDue;
    if(needsListings)for(const [key,value] of Object.entries(indexedDefaults)){
      upgraded[key]=stocks.map((_,i)=>old[key]?.[i]??value);
    }
    if(changingBitcoin){
      upgraded.bitcoinCurrency='USD';
      upgraded.costs=upgraded.costs.slice();
      upgraded.costs[bitcoin]=recordedDollarBasis(upgraded);
    }
    if(upgraded.saleHistoryVersion!==1||!Number.isSafeInteger(upgraded.realizedKRW))restoreSaleHistory(upgraded);
    const supported=migrateMarketSupport(upgraded,changingBitcoin,retiredWallets);
    return upgradeShareUnits(supported);
  }
  const s={...initial(),...old,version:3,bitcoinCurrency:'USD',cash:oldToWon(old.cash),wallets:freshWallets(),cursor:old.phase==='closed'?288:old.cursor||0,
    holdings:zeroes(),costs:zeroes(),costsKRW:zeroes(),basisEstimated:flags(),orders:zeroes(),ordered:flags(),orderPrices:blanks(),
    history:old.history.map(legacyReceipt),expired:mapRows(old.expired),fills:mapRows(old.fills??(old.phase==='closed'?old.history.at(-1)?.trades:[])),
    fxLog:(old.fxLog||[]).map(legacyFx).filter(Boolean)};
  // Pre-won saves predate the per-game starting amounts.
  delete s.startingCapital;
  delete s.startingDailySalary;
  delete s.expenseStart;
  delete s.impulseDue;
  for(const [c,n] of Object.entries(old.wallets||{}))if(aliases[c]&&c!=='MR')s.wallets[aliases[c]]=nativeRound(n*cashScale[c],aliases[c]);
  for(const k of ['profit','discount','discountToday','weekendRebate'])s[k]=oldToWon(old[k]);
  for(let i=0;i<old.orders.length;i++){
    s.orders[i]=quantityRound(old.orders[i]*shareScale[i]);s.orderPrices[i]=legacyPrice(i,old.orderPrices?.[i]);s.ordered[i]=old.ordered?.[i]??!!s.orders[i];
  }
  // Replay known acquisitions at their trade date and preserve the old quantity economics across each redenomination.
  const replay=(rows,day)=>{for(const r of rows){
    if(!Number.isFinite(r.price)||s.holdings[r.i]+r.qty<-.000000001){
      if(r.qty<0)s.realizedEstimated=true;
      continue;
    }
    const rate=fxRates(day,r.step||0)[stocks[r.i].currency];
    Object.assign(r,updatePosition(s,r.i,r.qty,r.i===bitcoin?r.price/rate:r.price,rate));
  }};
  for(const r of s.history){
    replay(r.trades,r.day);
    for(const sale of r.bill?.sales||[]){
      if(!(sale.qty>0&&s.holdings[sale.i]>=sale.qty)){s.realizedEstimated=true;continue;}
      const rate=fxRates(r.day,288)[stocks[sale.i].currency];
      const px=sale.amount/sale.qty;
      Object.assign(sale,updatePosition(s,sale.i,-sale.qty,sale.i===bitcoin?px/rate:px,rate));
    }
  }
  if(s.phase==='open')replay(s.fills,s.day);
  for(let i=0;i<old.holdings.length;i++){
    const qty=quantityRound(old.holdings[i]*shareScale[i]);
    if(Math.abs(s.holdings[i]-qty)>1e-9){
      const c=stocks[i].currency;s.holdings[i]=qty;s.basisEstimated[i]=qty>0;
      s.costs[i]=qty?nativeRound(qty*quoteAt(s,i)*(i===bitcoin?nyangUnitsPerLegacyCoin:1),c):0;s.costsKRW[i]=Math.round(s.costs[i]*localRates(s)[c]);
    }
  }
  const converted=upgradeCoinUnits(migrateMarketSupport(s,true,retiredCurrencies.filter(c=>balance(s,c)>0)));
  converted.startWealth=Number.isFinite(old.startWealth)?oldToWon(old.startWealth):netWealth(converted);
  return converted;
}
function tradingAt(s,i){
  const {day,cursor,phase}=marketClock(s);
  return phase==='open'&&runsOn(stocks[i].market,day)&&schedule(i,day).index[cursor]>=0;
}
const leveragedMinimum=10_000_000;
const leveragedRequirement=' 천만 원 이상 구매시 해금';
export function leveragedPurchaseLock(state,index){
  const asset=stocks[index];
  if(!(asset?.factor>1)||asset.reference?.length!==1)return null;
  const underlying=symbolIndex[asset.reference[0]],stock=stocks[underlying];
  if(stock?.kind!=='주식')return null;
  let purchased=0;
  function reached(trades,day){
    for(const trade of trades??[]){
      if(trade.i!==underlying||!(trade.qty>0))continue;
      const currency=Object.hasOwn(currencies,trade.currency)?trade.currency:stock.currency;
      const amount=Number.isFinite(trade.price)
        ?nativeRound(trade.qty*trade.price,currency)
        :-trade.cashDelta-(trade.fee??0);
      if(!(amount>0))continue;
      if(currency==='KRW')purchased+=amount;
      else{
        const slot=Number.isInteger(trade.tapeKey)?trade.tapeKey:tradeKey(state,day,trade.step??0);
        const session=Math.floor(slot/barsPerDay);
        purchased+=Math.round(amount*fxRates(session,slot-session*barsPerDay)[currency]);
      }
      if(purchased>=leveragedMinimum)return true;
    }
    return false;
  }
  // The last settled day's fills are already in history, so count the open day only.
  if(state.phase==='open'&&reached(state.fills,state.day))return null;
  for(const day of state.history)if(reached(day.trades,day.day))return null;
  return stock.name+leveragedRequirement;
}
function purchaseFeeRate(i,mental){
  const stock=stocks[i];
  const base=stock.reference?buyFeeRates.etf:stock.kind==='주식'?buyFeeRates.stock:0;
  return base*(1-mentalBenefits(mental).tradeDiscount);
}
export function orderFeeRate(s,i,qty,price){
  if(!(qty>0))return 0;
  // A reservation retains its disclosed terms after an upgrade or reload.
  return qty===s.orders[i]&&price===s.orderPrices[i]?s.orderFees?.[i]??0:purchaseFeeRate(i,s.mental);
}
export function orderAmounts(i,qty,price,feeRate=qty>0?purchaseFeeRate(i):0){
  const currency=stocks[i].currency,notional=nativeRound(Math.abs(qty)*price,currency);
  const fee=qty>0&&feeRate&&notional>0?
    Math.max(10**-currencies[currency].digits,nativeRound(notional*feeRate,currency)):0;
  return {notional,fee,total:nativeRound(notional+fee,currency)};
}
export function orderPriceStep(i,price,direction){
  if(!Number.isFinite(price)||price<=0)return null;
  const tick=priceTick(i,price);
  // A price just below a tier boundary can have a smaller tick.
  const adjacentTick=direction<0?priceTick(i,price-tick/2):tick;
  const step=Math.max(adjacentTick,10**-currencies[stocks[i].currency].digits);
  const target=price+direction*step;
  if(target<=0)return null;
  const next=snapPrice(i,target);
  return (next-price)*direction>0&&next<1e13?next:null;
}
function funds(s,c,orders,levels,countOpenSales){
  let total=balance(s,c);
  for(let i=0;i<orders.length;i++){
    const q=orders[i],px=levels[i];
    if(!q||stocks[i].currency!==c)continue;
    if(q>0||(countOpenSales&&px==null&&tradingAt(s,i))){
      total-=Math.sign(q)*orderAmounts(i,q,px??quoteAt(s,i),orderFeeRate(s,i,q,px)).total;
    }
  }
  return nativeRound(total,c);
}
export function projected(s,orders=s.orders,levels=s.orderPrices,c='KRW',i=null){
  return funds(s,c,orders,levels,i===null||tradingAt(s,i));
}
export function exchangeable(s,c){return isExchangeCurrency(c)?Math.max(0,Math.min(balance(s,c),funds(s,c,s.orders,s.orderPrices,false))):0;}
export function buyWorkshopInvestment(s,kind,expectedLevel,expectedCost){
  const offer=workshopInvestmentOffer(s,kind);
  if(!offer||s.phase!=='open'||s.cursor>=288)return '지금은 설비 투자와 직원 고용을 진행할 수 없어.';
  if(kind==='productivity'&&!s.workshopPurchases?.some(row=>row.kind==='staff'))return '먼저 하청 직원을 고용해 줘.';
  if(offer.cost===null)return kind==='staff'?'직원을 모두 고용했어.':'최대 단계에 도달했어.';
  if(offer.level!==expectedLevel)return '단계가 바뀌었어. 새 비용을 확인해 줘.';
  if(expectedCost!==undefined&&offer.cost!==expectedCost)return '비용이 바뀌었어. 새 금액을 확인해 줘.';
  if(exchangeable(s,'KRW')<offer.cost)return '사용할 수 있는 원화가 부족해.';
  if(s.subcontractRateStartTick===undefined){
    s.subcontractRateStartTick=migrateSubcontractRates(s).subcontractRateStartTick??null;
  }
  adjust(s,'KRW',-offer.cost);
  s.startWealth-=offer.cost;
  s.workshopPurchases=[...(s.workshopPurchases??[]),{kind,cost:offer.cost,day:s.day,
    step:s.cursor,second:marketElapsed(s)??0,seq:cashSequence(s)}];
  reconcileFinancialMood(s);
  return '';
}
export function buyAvatar(s,id){
  const offer=avatarOffer(id);
  if(!offer||s.phase!=='open')return '지금은 이 고양이를 해금할 수 없어.';
  if(avatarUnlocked(s,id))return '이미 해금한 고양이야.';
  if(exchangeable(s,'KRW')<offer.price)return '사용할 수 있는 원화가 부족해.';
  adjust(s,'KRW',-offer.price);
  s.startWealth-=offer.price;
  s.avatarPurchases=[...(s.avatarPurchases??[]),{avatar:id,cost:offer.price,day:s.day,step:s.cursor,seq:cashSequence(s)}];
  reconcileFinancialMood(s);
  return '';
}
export function creditStatus(s,amount=0,netWorth=netWealth(s)){
  return reviewCredit(s,amount,{netWorth,available:exchangeable(s,'KRW'),salary:dailySalary(s)});
}
export function drawCredit(s,amount,rng=Math.random){return drawOffers(s,amount,creditStatus(s,amount),rng);}
export function takeCredit(s,offerId){
  const error=acceptOffer(s,offerId,creditStatus(s));
  if(!error){s.credit.ledger.at(-1).seq=cashSequence(s);reconcileFinancialMood(s);}
  return error;
}
export function declineCredit(s){return rejectOffers(s);}
export function repayCredit(s,amount){
  const error=payCredit(s,amount,exchangeable(s,'KRW'));
  if(!error){s.credit.ledger.at(-1).seq=cashSequence(s);reconcileFinancialMood(s);}
  return error;
}
export function takeDeskLoan(s,amount){
  const error=borrowAtDesk(s,amount);
  if(!error){s.loanDesk.ledger.at(-1).seq=cashSequence(s);reconcileFinancialMood(s);}
  return error;
}
export function repayDeskLoan(s,amount){
  const error=repayAtDesk(s,amount,exchangeable(s,'KRW'));
  if(!error){s.loanDesk.ledger.at(-1).seq=cashSequence(s);reconcileFinancialMood(s);}
  return error;
}
export function exchange(s,from,to,amount,offered){
  if(s.phase!=='open')return '다음 날을 시작하면 환전할 수 있어.';
  if(!isExchangeCurrency(from)||!isExchangeCurrency(to))return '원화와 달러만 환전할 수 있어.';
  const q=fxQuote(localRates(s),from,to,amount,exchangeSpread(s.mental));
  if(!q||q.received<=0)return '통화 단위와 받을 금액을 확인해 줘.';
  if(offered!==undefined&&(!offered||offered.from!==from||offered.to!==to||offered.amount!==amount||
    offered.received!==q.received||offered.cost!==q.cost))return '환율이 바뀌었어. 받을 금액을 확인해 줘.';
  if(amount>exchangeable(s,from))return '주문에 예약된 금액을 제외하면 잔액이 부족해.';
  adjust(s,from,-amount);adjust(s,to,q.received);s.fxLog.push({...q,day:s.day,step:s.cursor,seq:cashSequence(s)});return '';
}
function fundDollarOrder(s,shortfall){
  const debit=fxDebitFor(localRates(s),'KRW','USD',shortfall,exchangeSpread(s.mental));
  return exchange(s,'KRW','USD',debit);
}
export function limit(s,i,side,price=null,free=null){
  if(side==='sell')return s.holdings[i];
  const stock=stocks[i],c=stock.currency;
  if(stock.archiveOnly||leveragedPurchaseLock(s,i))return 0;
  if(free===null){
    const others=s.orders.slice();others[i]=0;
    free=projected(s,others,s.orderPrices,c,i);
  }
  if(free<=0)return 0;
  const px=price??quoteAt(s,i),halfUnit=.5*10**-currencies[c].digits,fee=purchaseFeeRate(i,s.mental);
  if(!(px>0))return 0;
  // Search in lots so commission and currency rounding also fit at the last lot.
  let low=0,high=Math.min(Number.MAX_SAFE_INTEGER,Math.floor((free+halfUnit)/(px*stock.lot)));
  while(low<high){
    const lots=low+Math.ceil((high-low)/2);
    if(orderAmounts(i,quantityRound(lots*stock.lot),px,fee).total<=free)low=lots;
    else high=lots-1;
  }
  return quantityRound(low*stock.lot);
}
export function placeOrder(s,i,qty,price=null,{autoFx=false}={}){
  const stock=stocks[i];
  if(!stock||s.phase!=='open'||!Number.isFinite(qty)||Math.abs(qty/stock.lot-Math.round(qty/stock.lot))>1e-6)return '주문 수량을 확인해 줘.';
  if(stock.archiveOnly&&qty>0)return '보유분 매도만 가능해.';
  if(qty&&!usesKst(s)&&s.day===days.length-1&&s.cursor>=schedule(i,s.day).end)return '이 모의 거래에서는 더 이상 주문할 수 없어.';
  if(!qty)price=null;
  if(price!==null&&(!Number.isFinite(price)||price<=0||price>1e13||Math.abs(price-snapPrice(i,price))>1e-7))return '호가 단위 '+fmtMoney(priceTick(i,price),stock.currency)+'에 맞춰 줘.';
  if(qty&&!(quoteAt(s,i)>0))return '시세가 시작되면 주문할 수 있어.';
  const canExchange=autoFx===true&&qty>0&&stock.currency==='USD';
  if(qty===s.orders[i]&&price===s.orderPrices[i]){
    if(Boolean(s.orderAutoFx?.[i])!==canExchange)(s.orderAutoFx??=flags())[i]=canExchange;
    return '';
  }
  const locked=qty>0&&leveragedPurchaseLock(s,i);
  if(locked)return locked;
  if(quantityRound(s.holdings[i]+qty)<0)return '매도할 보유 수량이 부족해.';
  const orders=s.orders.slice(),levels=s.orderPrices.slice();orders[i]=quantityRound(qty);levels[i]=price;
  const feeRate=orderFeeRate(s,i,orders[i],price);
  const shortfall=qty>0?-projected(s,orders,levels,stock.currency,i):0;
  if(shortfall>0){
    if(!canExchange)return '사용 가능한 돈이 부족해. '+currencies[stock.currency].name+' 잔액을 확인해 줘.';
    const error=fundDollarOrder(s,shortfall);
    if(error)return error;
  }
  if(s.orders[i])(s.cancelled??=[]).push({...row(s,i),step:s.cursor,reason:qty?'주문 변경':'직접 취소'});
  (s.orderFees??=zeroes())[i]=feeRate;
  if(canExchange||s.orderAutoFx)(s.orderAutoFx??=flags())[i]=canExchange;
  s.orders=orders;s.orderPrices=levels;s.ordered[i]=!!qty;
  if(usesKst(s))(s.orderTime??=blanks())[i]=qty?accountTick(s.day,s.cursor,marketElapsed(s)??0):null;
  return '';
}
function row(s,i,currency=stocks[i].currency){return {qty:s.orders[i],i,name:stocks[i].name,limit:s.orderPrices[i],placedAt:s.orderTime?.[i],currency,unit:quantityUnit(i)};}
function clear(s,i){
  s.orders[i]=0;s.orderPrices[i]=null;s.ordered[i]=false;
  if(s.orderFees)s.orderFees[i]=0;
  if(s.orderAutoFx)s.orderAutoFx[i]=false;
  if(s.orderTime)s.orderTime[i]=null;
}
export function clearRehabilitationFinances(s){
  const {profit,debt}=financialMood(s);
  const balances=Object.fromEntries(Object.keys(currencies)
    .map(currency=>[currency,balance(s,currency)]).filter(([,amount])=>amount>0));
  const receipt={day:s.day,step:s.cursor,seq:cashSequence(s),balances,assets:grossAssets(s),debt};
  s.rehabilitationSettlements=[...(s.rehabilitationSettlements??[]),receipt];
  const cancelled=s.orders.flatMap((qty,i)=>qty?[{...row(s,i),step:s.cursor,reason:'회생으로 취소'}]:[]);
  s.cancelled=[...(s.cancelled??[]),...cancelled];
  for(const [field,empty] of Object.entries(indexedDefaults)){
    s[field]=stocks.map(()=>empty);
  }
  s.cash=0;
  s.wallets=freshWallets();
  clearBankLoan(s);
  clearDeskLoan(s);
  // Preserve the day's investment result, but begin measuring investment
  // pressure from the empty portfolio. The previous day's basis stays intact.
  s.mentalRates={...s.mentalRates,day:s.day,opening:s.realizedKRW??0,dividends:0,priorProfit:profit};
  reconcileFinancialMood(s);
}
function expire(s,i,step,reason='장 종료',currency){s.expired.push({...row(s,i,currency),step,reason});clear(s,i);}
function ordersForMatching(s){
  const pending=[];
  s.orders.forEach((qty,i)=>{if(qty)pending.push(i);});
  return pending.sort((a,b)=>s.orders[a]-s.orders[b]);
}
function matchStep(s,step,cutoff,finish,pending){
  const session=marketClock(s,step),live=usesKst(s);
  for(const i of pending){
    const qty=s.orders[i];
    if(!qty)continue;
    if(blockedBuy(i,qty)){expire(s,i,step,'매수 지원 종료');continue;}
    const b=barAt(i,session.day,session.cursor,instrumentPressure(s.ritualEvents,i));if(!b)continue;
    const lim=s.orderPrices[i];
    const eligible=lim==null?()=>true:qty>0?px=>px<=lim:px=>px>=lim;
    const t0=accountTick(s.day,step),after=(s.orderTime?.[i]??t0-1)-t0;
    const match=live?marketPrints(b,i).find(trade=>trade.at>after&&trade.at<=cutoff&&eligible(trade.price)):null;
    const px=live?match?.price:lim==null?b.o:qty>0?(eligible(b.o)?b.o:eligible(b.l)?lim:null):(eligible(b.o)?b.o:eligible(b.h)?lim:null);
    if(px==null){
      if(finish&&session.day<continuousTradingDay&&session.cursor+1===schedule(i,session.day).end&&
        (!markets[stocks[i].market].continuous||!live))expire(s,i,step+1);
      continue;
    }
    const c=stocks[i].currency,{total,fee}=orderAmounts(i,qty,px,s.orderFees?.[i]??0);
    const cashDelta=-Math.sign(qty)*total;
    const shortfall=qty>0?nativeRound(total-balance(s,c),c):0;
    if(shortfall>0&&(c!=='USD'||!s.orderAutoFx?.[i]||fundDollarOrder(s,shortfall))){
      expire(s,i,step,'잔액 부족');continue;
    }
    adjust(s,c,cashDelta);
    const rate=fxRates(session.day,session.cursor)[c],sale=updatePosition(s,i,qty,total,rate);
    s.fills.push({...row(s,i),...sale,price:px,step,...(match?{second:match.at}:{}),cashDelta,...(fee&&{fee}),seq:cashSequence(s),kind:lim===null?'market':'limit'});
    if(qty<0&&!isExchangeCurrency(c))settleRetiredCash(s,c,rate,step);
    clear(s,i);
  }
}
export function advanceMarket(s,steps){
  if(s.phase!=='open'||!Number.isInteger(steps)||steps<1)return [];
  const before=s.fills.length,stop=Math.min(288,s.cursor+steps),pending=ordersForMatching(s);
  while(s.cursor<stop){
    if(!pending.some(i=>s.orders[i])){s.cursor=stop;break;}
    matchStep(s,s.cursor,299,true,pending);
    s.cursor++;
  }
  return s.fills.slice(before);
}
export function matchLiveOrders(s){
  const offset=marketElapsed(s);
  if(offset===null)return 0;
  const pending=ordersForMatching(s);
  if(!pending.length)return 0;
  const before=s.fills.length;
  matchStep(s,s.cursor,offset,false,pending);
  return s.fills.length-before;
}
function payDailyIncome(s,depositInterest){
  const fixedPay=dailySalary(s),{total:workshopPay,deposited}=workshopPayroll(s);
  adjust(s,'KRW',fixedPay);
  const bill={income:fixedPay+workshopPay,fixedPay,workshopPay,depositInterest,incomePeriod:'day',incomeSeq:cashSequence(s),due:0,debt:0};
  if(deposited>0)bill.workshopPaidEarly=deposited;
  const remainingPay=workshopPay-deposited;
  if(remainingPay>0){
    adjust(s,'KRW',remainingPay);
    bill.workshopPaySeq=cashSequence(s);
  }
  if(depositInterest>0){
    adjust(s,'KRW',depositInterest);
    bill.depositInterestSeq=cashSequence(s);
  }
  return bill;
}
function payMonthlyDistributions(s){
  if(civilDate(s.day).slice(0,7)===civilDate(s.day+1).slice(0,7))return [];
  const rates=localRates(s),payments=[];
  for(const [i,qty] of s.holdings.entries()){
    const {currency,annualDividend}=stocks[i];
    if(!qty||!(annualDividend>0))continue;
    const amount=nativeRound(qty*annualDividend/12,currency);
    if(amount<=0)continue;
    adjust(s,currency,amount);
    payments.push({i,qty,currency,amount,amountKRW:Math.round(amount*rates[currency]),seq:cashSequence(s)});
    if(!isExchangeCurrency(currency))settleRetiredCash(s,currency,rates[currency]);
  }
  return payments;
}
export function settle(s,{rest=false}={}){
  if(s.phase!=='open')return;
  if(s.mentalRates?.day!==s.day)reconcileFinancialMood(s);
  const cancelled=[...(s.cancelled??[])];if(rest)s.orders.forEach((q,i)=>{if(q){cancelled.push(row(s,i));clear(s,i);}});
  advanceMarket(s,barsPerDay);
  // Apply the original expiry rules when replaying days before the trading change.
  if(marketClock(s,barsPerDay-1).day<continuousTradingDay){
    const scenarioEnded=!usesKst(s)&&s.day===days.length-1;
    s.orders.forEach((q,i)=>{if(q&&(scenarioEnded||markets[stocks[i].market].continuous))expire(s,i,barsPerDay);});
  }
  const dividends=payMonthlyDistributions(s);
  s.mentalRates.dividends=dividends.reduce((sum,item)=>sum+item.amountKRW,0);
  const before=s.mental,gains=financialMood(s).profit;
  const interest=estimatedDepositInterest(s);
  s.profit+=gains;
  if(rest&&!s.holdings.some(Boolean)&&!totalBorrowed(s))s.mental=toward(s.mental,50,25);
  const bill=payDailyIncome(s,interest);
  const credit=closeCreditDay(s,weekdayIndex(s.day)===days.length-1);
  if(credit.maturityPaid)s.credit.ledger.at(-1).seq=cashSequence(s);
  const legacyCashDebit=s.liveSpending?.day===s.day?s.liveSpending.total:0;
  delete s.liveSpending;
  const loanDesk=closeLoanDeskDay(s);
  reconcileFinancialMood(s,gameDayStart(s.day+1));
  s.phase='closed';
  s.history.push({day:s.day,netAssets:netWealth(s),...(dividends.length?{dividends}:{}),credit,loanDesk,gains,before,after:s.mental,
    startMental:s.dayStartMental,trades:s.fills.slice(),expired:s.expired.slice(),cancelled,rest,bill,luck:s.luck,
    ...(legacyCashDebit>0&&{legacyCashDebit})});
}
export function nextDay(s){
  const live=usesKst(s);
  if(s.phase!=='closed'||(!live&&s.day>=days.length-1))return;
  const before=decayInterval(s);
  s.fortuneGrid=null;
  delete s.fortuneRerollReady;
  delete s.fortuneRerollUsed;
  const capital=stockValue(s),opening=investmentMark(s,capital),closing=netWealth(s);s.day++;s.phase='open';s.cursor=0;s.fills=[];s.expired=[];s.cancelled=[];s.ordered=s.orders.map(Boolean);s.edits=0;s.luck=null;s.discountToday=0;s.startWealth=closing;
  if(live){s.wallMinute=0;s.wallSecond=0;}
  s.mentalRates={day:s.day,opening,dividends:0};
  const {investmentPoints,debtPoints}=financialMood(s);
  Object.assign(s.mentalRates,{investmentPoints,debtPoints});
  if(live)rescaleDecayClock(s,gameDayStart(s.day),before,decayInterval(s));
  if(live){
    s.dayStartMental=s.mental;
    s.mentalRecoveryPending=true;
    if(weekdayIndex(s.day)===0){
      s.discount=0;s.weekendRebate=0;
      if(!s.credit.loan)s.credit.used=false;
    }
  }
}
export function loadable(s){
  const live=s?.version===3&&usesKst(s);
  if(!s||![1,2,3].includes(s.version)||!['open','closed'].includes(s.phase)||!Number.isSafeInteger(s.day)||(!live&&(s.day<0||s.day>=(s.version===1?5:7))))return false;
  const modern=s.version===3,n=s.version===1?4:s.version===2?22:s.holdings?.length;
  if(!validSalaryRecord(s)||!validRehabilitationSave(s)||!validWorkshopSave(s)||!validWorkshopPurchases(s)||!validAvatarSave(s))return false;
  if(modern&&s.startingCapital!==undefined&&(!Number.isSafeInteger(s.startingCapital)||s.startingCapital<=0))return false;
  if(s.fortuneRerollUsed!==undefined&&(s.fortuneRerollUsed!==true||s.luck!=='bingo'))return false;
  if(s.fortuneRerollReady!==undefined&&(s.fortuneRerollReady!==true||!s.luck||s.fortuneRerollUsed))return false;
  if(modern&&n!==stocks.length&&!previousListingCounts.includes(n))return false;
  const arr=(a,ok)=>Array.isArray(a)&&a.length===n&&a.every(ok),finite=Number.isFinite;
  const valid=(v,i)=>{const lot=modern?(i===bitcoin&&!s.nyangUnits?0.000001:stocks[i].lot):i===11||i===12?.01:1;return finite(v)&&Math.abs(v/lot-Math.round(v/lot))<1e-6;};
  if(![s.cash,s.mental,s.discount,s.profit,s.edits].every(finite)||s.cash<0||s.mental<0||s.mental>100||!arr(s.holdings,(v,i)=>valid(v,i)&&v>=0)||!arr(s.orders,valid)||
    (s.luck==='bingo'?!isFortuneGrid(s.fortuneGrid):s.luck&&!Object.hasOwn(fortuneSymbols,s.luck))||!Array.isArray(s.history)||
    (live?s.history.some((row,i)=>!Number.isSafeInteger(row?.day)||row.day>s.day||i&&row.day<=s.history[i-1].day):s.history.length!==s.day+(s.phase==='closed'?1:0)))return false;
  if(s.version===1)return true;
  const names=modern?Object.keys(currencies).filter(c=>c!=='KRW'):['AD','LM','HA'];
  if(!names.every(c=>finite(s.wallets?.[c])&&s.wallets[c]>=0)||!Number.isInteger(s.cursor)||s.cursor<0||s.cursor>288||!arr(s.orderPrices,v=>v===null||finite(v))||
    !Array.isArray(s.fills)||!Array.isArray(s.expired)||!Array.isArray(s.fxLog)||!finite(s.startWealth))return false;
  const orderFeeBases=Object.values(buyFeeRates),maxTradeDiscount=mentalBenefits(100).tradeDiscount;
  if(modern&&s.orderFees!==undefined&&!arr(s.orderFees,v=>v===0||finite(v)&&orderFeeBases.some(base=>v>=base*(1-maxTradeDiscount)&&v<=base)))return false;
  if(modern&&s.orderAutoFx!==undefined&&!arr(s.orderAutoFx,v=>typeof v==='boolean'))return false;
  const spending=s.liveSpending;
  const activity=s.mentalActivity;
  const validActivity=!activity||(live&&Number.isSafeInteger(activity.at)&&activity.at>=0&&
    Number.isSafeInteger(activity.elapsed)&&activity.elapsed>=0&&activity.elapsed<mentalDecayInterval);
  const validMentalClock=s.mentalDecayAt===undefined||(live&&Number.isSafeInteger(s.mentalDecayAt)&&s.mentalDecayAt>0);
  const hasMentalClock=live&&s.mentalDecayAt!==undefined;
  const validMentalBuff=s.mentalBuffUntil===undefined||(hasMentalClock&&Number.isSafeInteger(s.mentalBuffUntil)&&s.mentalBuffUntil>0);
  const validMentalRecovery=s.mentalRecoveryPending===undefined||(live&&s.mentalRecoveryPending===true);
  const validMentalConnection=s.mentalConnectedAt===undefined||(hasMentalClock&&
    Number.isSafeInteger(s.mentalConnectedAt)&&s.mentalConnectedAt>0&&s.mentalConnectedAt<s.mentalDecayAt);
  const validConnectionReduction=s.mentalConnectionReduction===undefined||(live&&
    finite(s.mentalConnectionReduction)&&s.mentalConnectionReduction>=0&&s.mentalConnectionReduction<=baseDecayRate);
  const validLegacyDebit=spending===undefined||!!spending&&Number.isSafeInteger(spending.day)&&spending.day<=s.day&&
    Number.isSafeInteger(spending.total)&&spending.total>=0;
  return !modern||validHomePetRecovery(s)&&validHomeGift(s.homeGift,s.day)&&validMouseCatches(s)&&validLegacyDebit&&validMentalFocus(s)&&validActivity&&validMentalClock&&validMentalBuff&&validMentalRecovery&&validMentalConnection&&validConnectionReduction&&
    loadableCredit(s.credit,live)&&loadableLoanDesk(s.loanDesk)&&arr(s.costs,v=>finite(v)&&v>=0)&&arr(s.costsKRW,v=>finite(v)&&v>=0)&&arr(s.basisEstimated,v=>typeof v==='boolean')&&arr(s.ordered,v=>typeof v==='boolean');
}
