import {dailySpendingEstimate,grossAssets,mood,spendingInterval,spendingPerTick,spendingWealthCharge,spendingWealthRate,stockValue} from './market.mjs';
import {actualTimestamp,gameDayStart,usesKst} from './clock-calendar.mjs';
import {fmtMoney} from './world.mjs';

export const mentalLabel=value=>'정신력 '+value+'/100, '+mood(value)+' · 표정 미리보기 및 회복';
const compactWon=new Intl.NumberFormat('ko-KR',{notation:'compact',maximumFractionDigits:2});
export const panelMoney=value=>Math.abs(value)<1e8?fmtMoney(value):
  (value<0?'−':'')+compactWon.format(Math.abs(value))+'원';
export const panelProfit=value=>(value>0?'+':'')+panelMoney(value);
export const profitSign=value=>value>0?'up':value<0?'down':'flat';
export function investmentSummary(state){
  let held=false,cost=0;
  state.holdings.forEach((qty,i)=>{
    if(qty>0){
      held=true;
      cost+=state.costsKRW[i];
    }
  });
  const value=held?stockValue(state):0;
  return {held,value,profit:value-cost};
}

export function nextSettlementWait(state){
  if(!usesKst(state))return null;
  const gameNow=gameDayStart(state.day)+(state.wallMinute??state.cursor*5)*60_000+(state.wallSecond??0)*1000;
  const remaining=actualTimestamp(gameDayStart(state.day+1))-actualTimestamp(gameNow);
  if(remaining<60_000)return '1분 미만';
  const totalMinutes=Math.ceil(remaining/60_000);
  const hours=Math.floor(totalMinutes/60),minutes=totalMinutes%60;
  return '약 '+[hours&&hours+'시간',minutes&&minutes+'분'].filter(Boolean).join(' ');
}

export const spendingPeriod=spendingInterval/60_000+'분';
export const spendPercent=new Intl.NumberFormat('ko-KR',{style:'percent',maximumFractionDigits:6});
export function spendDetails(state){
  const wealth=grossAssets(state),mental=state.mental;
  const wealthPercent=spendPercent.format(spendingWealthRate(mental));
  return {
    estimate:'약 '+fmtMoney(dailySpendingEstimate(state,wealth)),
    rate:fmtMoney(spendingPerTick(mental,wealth))+' / '+spendingPeriod,
    extra:fmtMoney(spendingWealthCharge(mental,wealth))+' ('+wealthPercent+')',
  };
}
