import {gameDayStart,realTime} from './clock-calendar.mjs';
import {stocks} from './securities-data.mjs';

export const friendActivityDays=7;
export const friendActivityStart=day=>day+1-friendActivityDays;
export const friendBuyPercent=(buy,sell)=>buy+sell?Math.round(buy/(buy+sell)*100):null;

export function recentFriendActivity(state,capturedAt){
  const first=friendActivityStart(realTime(capturedAt).day),rows=new Map();
  function collect(day,fills){
    if(day<first)return;
    const start=gameDayStart(day);
    for(const {i,qty,step=0,second=0} of fills??[]){
      const stock=stocks[i];
      if(!stock||!Number.isFinite(qty)||!qty||start+step*300_000+second*1000>capturedAt)continue;
      const code=stock.code,key=day+'/'+code;
      let row=rows.get(key);
      if(!row){
        row={day,code,buy:0,sell:0};
        rows.set(key,row);
      }
      row[qty>0?'buy':'sell']++;
    }
  }
  if(state.phase==='open')collect(state.day,state.fills);
  for(let i=state.history.length-1;i>=0;i--){
    const {day,trades}=state.history[i];
    if(day<first)break;
    collect(day,trades);
  }
  return [...rows.values()];
}
