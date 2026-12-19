import {accountTick,marketElapsed} from './clock-calendar.mjs';
import {feverRechargeHits} from './rhythm/fever.js';
import {mentalBenefits} from './mental-rules.mjs';

export const subcontractBaseRate=2;
const productivityRateGain=1;
const workerRate=level=>subcontractBaseRate+level*productivityRateGain;
const secondsPerDay=86_400;
const previousBasePerHour=600;
const previousRaisePerHour=120;
const upgrades={
  recharge:{label:'피버캣 강화',maxLevel:50,cost:level=>250_000*(level+1),value:level=>feverRechargeHits-level*2},
  guard:{label:'프레스 강화',maxLevel:50,cost:level=>300_000*(level+1),value:level=>level*.002},
  staff:{label:'2차 하청 직원 고용',maxLevel:3,cost:level=>2_000_000*5**level,value:(level,productivity)=>level*workerRate(productivity)},
  productivity:{label:'하청 생산량 강화',maxLevel:50,cost:level=>150_000+25_000*level,value:workerRate},
};

export const workshopPurchaseLabel=kind=>upgrades[kind].label;
const workshopLevel=(state,kind)=>(state.workshopPurchases??[]).filter(row=>row.kind===kind).length;

export function workshopInvestmentOffer(state,kind){
  if(typeof kind!=='string'||!Object.hasOwn(upgrades,kind))return null;
  const {maxLevel,cost,value}=upgrades[kind];
  const level=workshopLevel(state,kind),productivity=kind==='staff'?workshopLevel(state,'productivity'):0;
  return {level,maxLevel,value:value(level,productivity),nextValue:level<maxLevel?value(level+1,productivity):null,
    cost:level<maxLevel?Math.round(cost(level)*(1-mentalBenefits(state.mental).upgradeDiscount)):null};
}

// A rebased legacy shift can start before the live day's midnight.
const effectiveSecond=row=>row.step*300+row.second-(row.priorWorkSeconds??0);
const elapsedSeconds=state=>state.phase==='closed'?secondsPerDay:(state.cursor??0)*300+(marketElapsed(state)??0);

export function migrateSubcontractRates(state){
  if(state.subcontractRateStartTick!==undefined||!state.workshopPurchases?.some(row=>row.kind==='staff'))return state;
  // Value work up to the saved game clock at the rates it was earned at.
  return {...state,subcontractRateStartTick:accountTick(state.day,0,elapsedSeconds(state))};
}

// Start each increment when both the employee and the upgrade are in effect.
export function subcontractPay(state,day=state.day){
  const purchases=state.workshopPurchases;
  if(!purchases?.length||day>state.day)return 0;
  const end=day<state.day?secondsPerDay:elapsedSeconds(state);
  const rateStart=state.subcontractRateStartTick===undefined
    ? Infinity
    : (state.subcontractRateStartTick??-Infinity)-accountTick(day,0);
  const previousEnd=Math.min(end,rateStart);
  const raises=purchases.filter(row=>row.kind==='productivity'&&row.day<=day);
  let pay=0,previousPay=0;
  function accrue(start,rate,previousHourlyRate){
    pay+=Math.max(0,end-Math.max(start,rateStart))*rate;
    previousPay+=Math.max(0,previousEnd-start)*previousHourlyRate;
  }
  for(const row of purchases){
    if(row.kind!=='staff'||row.day>day)continue;
    const start=row.day===day?effectiveSecond(row):0;
    accrue(start,subcontractBaseRate,previousBasePerHour);
    for(const raise of raises){
      const raisedFrom=raise.day===day?Math.max(start,effectiveSecond(raise)):start;
      accrue(raisedFrom,productivityRateGain,previousRaisePerHour);
    }
  }
  return pay+Math.floor(previousPay/3600);
}

export function workshopInvestment(state){
  const recharge=workshopInvestmentOffer(state,'recharge');
  const guard=workshopInvestmentOffer(state,'guard');
  const staff=workshopInvestmentOffer(state,'staff');
  const productivity=workshopInvestmentOffer(state,'productivity');
  return {recharge,guard,staff,productivity,rechargeHits:recharge.value,passChance:guard.value};
}

export function workshopExpenses(state,day){
  const amounts=new Map();
  for(const {kind,cost,day:purchased} of state.workshopPurchases??[]){
    if(purchased===day)amounts.set(kind,(amounts.get(kind)??0)+cost);
  }
  return [...amounts].map(([kind,cost])=>[workshopPurchaseLabel(kind),cost]);
}

export function validWorkshopPurchases(state){
  if(state.subcontractRateStartTick!=null&&!Number.isSafeInteger(state.subcontractRateStartTick))return false;
  const rows=state.workshopPurchases;
  if(rows===undefined)return true;
  if(!Array.isArray(rows))return false;
  const counts={recharge:0,guard:0,staff:0,productivity:0};
  return rows.every((row,i)=>{
    if(typeof row?.kind!=='string'||!Object.hasOwn(upgrades,row.kind)||++counts[row.kind]>upgrades[row.kind].maxLevel)return false;
    if(row.kind==='productivity'&&!counts.staff)return false;
    return Number.isSafeInteger(row.cost)&&row.cost>0&&Number.isSafeInteger(row.day)&&row.day<=state.day&&
      Number.isInteger(row.step)&&row.step>=0&&row.step<=287&&Number.isInteger(row.second)&&row.second>=0&&row.second<300&&
      (row.priorWorkSeconds===undefined||['staff','productivity'].includes(row.kind)&&Number.isInteger(row.priorWorkSeconds)&&
        row.priorWorkSeconds>0&&row.priorWorkSeconds<=secondsPerDay)&&
      Number.isSafeInteger(row.seq)&&row.seq>(i?rows[i-1].seq:0)&&row.seq<=state.cashSequence;
  });
}
