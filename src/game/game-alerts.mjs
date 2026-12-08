import {headline,publicationTick} from './newsroom.mjs';
import {printedTick,visibleStories} from './world.mjs';

function checkpoint(state){
  return {
    run:state.resetId,day:state.day,newsTick:publicationTick(state),
    fills:state.fills.length,expired:state.expired.length,
  };
}

function newOrders(state,previous){
  if(state.day===previous.day)return {
    fills:state.fills.slice(previous.fills),expired:state.expired.slice(previous.expired),
  };
  // A tick that crosses midnight may have matched orders before closing the account.
  const closed=state.history.filter(day=>day.day>=previous.day&&day.day<state.day);
  const orders=(key,seen)=>closed.flatMap(day=>(day[key]??[]).slice(day.day===previous.day?seen:0));
  return {
    fills:[...orders('trades',previous.fills),...state.fills],
    expired:[...orders('expired',previous.expired),...state.expired],
  };
}

function orderMessage(orders,status){
  const [order]=orders;
  if(orders.length!==1||!order.name)return '주문 '+orders.length+'건 '+status;
  return order.name+' '+(order.qty>0?'매수':'매도')+' '+status;
}

export function trackGameAlerts(initial){
  let seen=checkpoint(initial);
  return (state,preferences,visible=true)=>{
    const next=checkpoint(state),previous=seen;
    if(next.run!==previous.run){seen=next;return null;}
    if(next.day<previous.day)return null;
    next.newsTick=Math.max(next.newsTick,previous.newsTick);
    if(next.day===previous.day){
      next.fills=Math.max(next.fills,previous.fills);
      next.expired=Math.max(next.expired,previous.expired);
    }
    seen=next;
    if(!visible)return null;

    const messages=[];
    let filled=false;
    if(preferences?.marketAlerts!==false&&(next.day!==previous.day||next.fills>previous.fills||next.expired>previous.expired)){
      const {fills,expired}=newOrders(state,previous);
      filled=fills.length>0;
      if(filled)messages.push(orderMessage(fills,'체결'));
      if(expired.length)messages.push(orderMessage(expired,'만료'));
    }
    if(preferences?.newsAlerts!==false&&next.newsTick>previous.newsTick){
      const latest=visibleStories(state)[0];
      if(latest&&printedTick(latest)>previous.newsTick)messages.push('새 소식 · '+headline(latest));
    }
    return messages.length?{message:messages.join(' / '),filled}:null;
  };
}
