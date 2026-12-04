import {gameTime,usesKst} from './clock-calendar.mjs';

export const dailyMentalRecoveryMinute=0;
export const dailyMentalRecoveryPoints=50;
export const recoverDailyMental=mental=>Math.min(100,mental+dailyMentalRecoveryPoints);

export const baseDepositRate=.001;
export const mentalFocusHoldMs=3000, mentalFocusCooldownMs=90*60_000, mentalFocusPoints=3;
export const mentalFocusDailyLimit=5;

export function mentalBenefits(mental){
  const fraction=Math.max(0,Math.min(100,mental??0))/100;
  return {upgradeDiscount:.10*fraction,tradeDiscount:.20*fraction,fxDiscount:.20*fraction,
    performanceBonus:.05*fraction,depositBonus:.005*fraction};
}
export const dailyDepositRate=mental=>baseDepositRate+mentalBenefits(mental).depositBonus;

export function mentalFocusStatus(state,now=Date.now()){
  const {mentalFocus,mentalFocusReadyAt=0}=state;
  const remaining=Math.max(0,mentalFocusReadyAt-now);
  // Earlier saves recorded the time of the most recent recovery through the cooldown.
  const legacyUse=!mentalFocus&&mentalFocusReadyAt>0&&usesKst(state)&&
    gameTime(mentalFocusReadyAt-mentalFocusCooldownMs).day===state.day;
  const used=mentalFocus?.day===state.day?mentalFocus.count:Number(legacyUse);
  const exhausted=used>=mentalFocusDailyLimit;
  const gain=Math.min(mentalFocusPoints,100-state.mental);
  return {remaining,gain,used,exhausted,ready:!exhausted&&remaining===0&&gain>0&&state.phase==='open'};
}

export function recoverByFocusing(state,now=Date.now()){
  const {ready,gain,used}=mentalFocusStatus(state,now);
  if(!ready)return null;
  return {...state,mental:state.mental+gain,mentalFocusReadyAt:now+mentalFocusCooldownMs,
    mentalFocus:{day:state.day,count:used+1}};
}

export function validMentalFocus(state){
  const {mentalFocus,mentalFocusReadyAt}=state;
  const hasTimestamp=Number.isSafeInteger(mentalFocusReadyAt)&&mentalFocusReadyAt>0;
  return (mentalFocusReadyAt===undefined||hasTimestamp)&&
    (mentalFocus===undefined||!!mentalFocus&&hasTimestamp&&Number.isSafeInteger(mentalFocus.day)&&mentalFocus.day<=state.day&&
      Number.isInteger(mentalFocus.count)&&mentalFocus.count>0&&mentalFocus.count<=mentalFocusDailyLimit);
}
