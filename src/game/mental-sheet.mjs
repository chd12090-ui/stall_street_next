import {mentalRateBreakdown,mood} from './market.mjs';

export const scoreLabel=score=>'정신력 '+score+'퍼센트';
const rateFormat=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:4});
export const benefitPercent=new Intl.NumberFormat('ko-KR',{style:'percent',maximumFractionDigits:4});
const signedPoints=value=>(value<0?'−':value>0?'+':'')+rateFormat.format(Math.abs(value))+'p';
export function sheetValues(state){
  const {base,investment,debt,connection,avatar,fortunePercent,rate}=mentalRateBreakdown(state);
  const rateDirection=rate>0?'down':rate<0?'up':null;
  const rateCaption=rateDirection==='up'?'시간당 증가':'시간당 감소';
  return {
    score:String(state.mental),
    mood:mood(state.mental),
    rate:signedPoints(-rate),
    rateCaption,
    rateDirection,
    rateLabel:rateDirection?'시간당 '+rateFormat.format(Math.abs(rate))+'점 '+(rate>0?'감소':'증가'):'시간당 변화 없음',
    base:signedPoints(base),
    investment:signedPoints(investment),
    debt:signedPoints(debt),
    connection:signedPoints(connection),
    avatar:avatar?signedPoints(avatar):null,
    fortune:fortunePercent+'% 속도 감소',
  };
}
