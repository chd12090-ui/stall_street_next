import {recordedFixedPay} from './living.mjs';

export const startingDailySalary=700_000;
export const startingAssemblyPay=Object.freeze({good:80,perfect:100});
export const maxAssemblyPay=Object.freeze({good:1_600,perfect:2_000});
export const maxRaise=20;
const performanceMaxRaise=10;
export const maxRaiseFor=target=>target==='performance'?performanceMaxRaise:maxRaise;
export const negotiationAdSeconds=5;
export const failureBonusPoints=2;

const legacyDailySalary=300_000,previousDailySalary=500_000,legacyMaxRaise=10;
const defaultDailySalary=state=>state.startingDailySalary??previousDailySalary;
const recordedLimit=(last,target=last.target)=>last.salaryBase===undefined?legacyMaxRaise:maxRaiseFor(target);
const validRaise=(raise,limit)=>Number.isInteger(raise)&&raise>=1&&raise<=limit;
const validTarget=target=>target==='salary'||target==='performance';
const raisedWage=(salary,raise)=>salary+Math.round(salary*raise/100);
const raisedAssemblyPay=(pay,raise)=>({
  good:Math.min(maxAssemblyPay.good,raisedWage(pay.good,raise)),
  perfect:Math.min(maxAssemblyPay.perfect,raisedWage(pay.perfect,raise)),
});
const assemblyPayVersion=2, legacyPayScale=10;
function validAssemblyPay(pay,legacy=false){
  const scale=legacy?legacyPayScale:1;
  return Number.isSafeInteger(pay?.good)&&pay.good>=startingAssemblyPay.good*scale&&
    Number.isSafeInteger(pay.perfect)&&pay.perfect>=startingAssemblyPay.perfect*scale&&pay.perfect>=pay.good&&
    (legacy||pay.good<=maxAssemblyPay.good&&pay.perfect<=maxAssemblyPay.perfect);
}

function previousPerformancePay(record){
  const pay=record?.previousAssemblyPay;
  if(!pay)return startingAssemblyPay;
  if(record.assemblyPayVersion===assemblyPayVersion)return pay;
  // Carry forward past raises from the 800/1,000-won rates without changing earned receipts.
  return {
    good:Math.min(maxAssemblyPay.good,Math.round(pay.good/legacyPayScale)),
    perfect:Math.min(maxAssemblyPay.perfect,Math.round(pay.perfect/legacyPayScale)),
  };
}

export function dailySalary(state){
  const last=state.salaryNegotiation;
  if(!last)return defaultDailySalary(state);
  const previous=previousFixedSalary(last);
  return last.success&&last.target!=='performance'?raisedWage(previous,last.raise):previous;
}

// Offers from the original 300,000-won scale still use the earlier 500,000-won conversion.
function previousFixedSalary(last){
  return last.salaryBase===undefined?Math.round(last.previousSalary*(previousDailySalary/legacyDailySalary)):last.previousSalary;
}

export function assemblyPay(state){
  const last=state.salaryNegotiation;
  const previous=previousPerformancePay(last);
  return last?.success&&last.target==='performance'?raisedAssemblyPay(previous,last.raise):previous;
}

const baseOdds=(raise,limit)=>Math.round(100-90*(raise-1)/(limit-1));
const correctedOdds=(base,correction)=>Math.min(100,base+correction);

function terms(previousSalary,raise,priorFailures,target='salary',previousAssemblyPay=startingAssemblyPay,limit=maxRaiseFor(target)){
  const baseChance=baseOdds(raise,limit);
  const correction=priorFailures*failureBonusPoints;
  const offeredSalary=target==='salary'?raisedWage(previousSalary,raise):previousSalary;
  const offeredAssemblyPay=target==='performance'?raisedAssemblyPay(previousAssemblyPay,raise):previousAssemblyPay;
  return {target,previousSalary,previousAssemblyPay,raise,priorFailures,baseChance,correction,
    chance:correctedOdds(baseChance,correction),offeredSalary,offeredAssemblyPay,
    canSubmit:Number.isSafeInteger(offeredSalary)&&validAssemblyPay(offeredAssemblyPay)};
}

export function salaryQuote(state,raise,target='salary'){
  if(!validTarget(target)||!validRaise(raise,maxRaiseFor(target)))return null;
  const last=state.salaryNegotiation;
  const failures=last&&!last.success?last.priorFailures+1:0;
  const quote=terms(dailySalary(state),raise,failures,target,assemblyPay(state));
  if(target==='performance'&&quote.previousAssemblyPay.good===maxAssemblyPay.good&&
    quote.previousAssemblyPay.perfect===maxAssemblyPay.perfect)quote.canSubmit=false;
  return quote;
}

export function todaysNegotiation(state){
  const last=state.salaryNegotiation;
  if(last?.day!==state.day)return null;
  const offer=terms(previousFixedSalary(last),last.raise,last.priorFailures,last.target,previousPerformancePay(last),recordedLimit(last));
  return {...offer,chance:last.chance??offer.chance,success:last.success};
}

// Older saves kept only the last offer. Two consecutive daily payslips can
// also identify a successful raise exactly. Unchanged pay cannot prove a rejection.
function raisesFromPayslips(state){
  const records=[];
  const last=state.salaryNegotiation,base=last.salaryBase??legacyDailySalary;
  let priorDay=(state.openingDay??0)-1,priorPay=base;
  for(const {day,bill} of state.history??[]){
    if(day>=last.day)break;
    const pay=bill?.incomePeriod==='day'?recordedFixedPay(bill):null;
    if(day===priorDay+1&&Number.isSafeInteger(pay)&&priorPay>=base&&pay>priorPay){
      const raise=Math.round((pay-priorPay)*100/priorPay);
      if(validRaise(raise,recordedLimit(last,'salary'))&&raisedWage(priorPay,raise)===pay)records.push({day,raise,success:true});
    }
    priorDay=day;
    priorPay=pay;
  }
  return records;
}

// Legacy archives can begin with successful raises inferred from payslips.
// A gap in that prefix may hide a rejection. Preserve unknown odds explicitly.
function historicalOffers(state,last){
  const rows=state.salaryHistory??raisesFromPayslips(state);
  let day=(state.openingDay??0)-1,failures=0,complete=false;
  const offers=rows.map(row=>{
    if(!complete&&row.day>day+1)failures=null;
    const base=baseOdds(row.raise,recordedLimit(last,row.target??'salary'));
    const chance=row.chance!==undefined?row.chance:base===100?100:
      failures===null?null:correctedOdds(base,failures*failureBonusPoints);
    if(!row.success||row.chance!=null)complete=true;
    failures=row.success?0:failures===null?null:failures+1;
    day=row.day;
    return {...row,target:row.target??'salary',chance};
  });
  // The last offer stores its exact incoming streak. This also identifies
  // the odds of earlier archived rejections in that streak, even on skipped days.
  let start=offers.length;
  while(start>0&&!offers[start-1].success)start--;
  if(offers.length-start===last.priorFailures){
    for(let i=start;i<offers.length;i++){
      const offer=offers[i];
      if(offer.chance==null)offer.chance=correctedOdds(baseOdds(offer.raise,recordedLimit(last,offer.target)),(i-start)*failureBonusPoints);
    }
  }
  return offers;
}

export function salaryHistory(state){
  const last=state.salaryNegotiation;
  if(!last)return [];
  const {day,raise,success,priorFailures,target='salary'}=last;
  const chance=last.chance??correctedOdds(baseOdds(raise,recordedLimit(last)),priorFailures*failureBonusPoints);
  return [...historicalOffers(state,last),{day,target,raise,chance,success}];
}

// Only called after the ad finishes, while holding the game save lock.
export function negotiateSalary(state,raise,random=Math.random,target='salary'){
  if(state.phase!=='open'||state.salaryNegotiation?.day>=state.day)return false;
  const quote=salaryQuote(state,raise,target);
  if(!quote?.canSubmit)return false;
  const success=random()*100<quote.chance;
  state.salaryHistory=salaryHistory(state);
  state.salaryNegotiation={day:state.day,target,raise,previousSalary:quote.previousSalary,previousAssemblyPay:quote.previousAssemblyPay,
    salaryBase:defaultDailySalary(state),assemblyPayVersion,priorFailures:quote.priorFailures,chance:quote.chance,success};
  return true;
}

const validChance=value=>Number.isInteger(value)&&value>=1&&value<=100;
export function validSalaryRecord(state){
  const last=state.salaryNegotiation;
  const archived=state.salaryHistory;
  const base=defaultDailySalary(state);
  if(base!==startingDailySalary&&base!==previousDailySalary)return false;
  if(archived!==undefined&&(!Array.isArray(archived)||!archived.every((row,index)=>
    Number.isSafeInteger(row?.day)&&row.day<last?.day&&(!index||row.day>archived[index-1].day)&&
    (row.target===undefined||validTarget(row.target))&&
    validRaise(row.raise,recordedLimit(last,row.target??'salary'))&&(row.chance==null||validChance(row.chance))&&typeof row.success==='boolean')))return false;
  if(last===undefined)return true;
  return !!last&&Number.isSafeInteger(last.day)&&last.day<=state.day&&validRaise(last.raise,recordedLimit(last))&&
    (last.target===undefined||validTarget(last.target))&&
    (last.salaryBase===undefined||last.salaryBase===base)&&
    Number.isSafeInteger(last.previousSalary)&&last.previousSalary>=(last.salaryBase??legacyDailySalary)&&
    (last.assemblyPayVersion===undefined||last.assemblyPayVersion===assemblyPayVersion)&&
    (last.previousAssemblyPay===undefined?last.target!=='performance':validAssemblyPay(last.previousAssemblyPay,last.assemblyPayVersion===undefined))&&
    Number.isSafeInteger(last.priorFailures)&&last.priorFailures>=0&&(last.chance===undefined||validChance(last.chance))&&
    typeof last.success==='boolean'&&terms(previousFixedSalary(last),last.raise,last.priorFailures,last.target,previousPerformancePay(last),recordedLimit(last)).canSubmit;
}
