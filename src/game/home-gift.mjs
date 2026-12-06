export const giftInterval=5*60_000,giftLifetime=20_000;

export const homeGiftRewards=Object.freeze([
  {kind:'cash',chance:50,min:100_000,max:500_000,step:10_000},
  {kind:'mental',chance:40,min:1,max:10,step:1},
  {kind:'glasses',chance:10,min:1,max:1,step:1},
].map(Object.freeze));

export function homeGiftTiming(startedAt,claimedAt,now=Date.now()){
  if(startedAt===undefined)return null;
  if(now<startedAt)return {remaining:0,nextChangeAt:startedAt};
  const age=(now-startedAt)%giftInterval,opensAt=now-age;
  const remaining=opensAt>(claimedAt??0)?Math.max(0,giftLifetime-age):0;
  return {opensAt,remaining,nextChangeAt:opensAt+(remaining?giftLifetime:giftInterval)};
}

function drawHomeGift(random){
  let roll=random()*100;
  for(const {kind,chance,min,max,step} of homeGiftRewards){
    if(roll<chance){
      const count=(max-min)/step+1;
      const amount=count===1?min:min+Math.floor(random()*count)*step;
      return {kind,amount};
    }
    roll-=chance;
  }
}

export function claimHomeGift(state,opensAt,now=Date.now(),random=Math.random){
  const gift=state.homeGift;
  const timing=homeGiftTiming(gift?.startedAt,gift?.claimedAt,now);
  if(!timing?.remaining||timing.opensAt!==opensAt)return null;
  const reward=drawHomeGift(random);
  if(!reward)return null;
  const {kind,amount}=reward;
  const next={...state,homeGift:{...gift,claimedAt:opensAt}};
  if(kind==='cash'){
    const cash=Math.round(state.cash+amount),seq=(state.cashSequence??0)+1;
    if(!Number.isSafeInteger(cash)||!Number.isSafeInteger(seq))return null;
    const deposit={day:state.day,step:state.cursor,seq,amount};
    if(Number.isInteger(state.wallMinute)&&state.wallMinute>=0&&state.wallMinute<1440)deposit.minute=state.wallMinute;
    next.cash=cash;
    next.startWealth+=cash-state.cash;
    next.cashSequence=seq;
    next.homeGift.deposits=[...(gift.deposits??[]),deposit];
  }else if(kind==='mental'){
    next.mental=Math.min(100,state.mental+amount);
    reward.mental=next.mental;
    reward.recovered=next.mental-state.mental;
  }else{
    const glasses=gift.glasses+amount;
    if(!Number.isSafeInteger(glasses))return null;
    next.homeGift.glasses=glasses;
  }
  return {state:next,reward};
}

export function homeGiftIncome(state,day){
  return (state.homeGift?.deposits??[]).reduce((total,deposit)=>
    total+(day===undefined||deposit.day===day?deposit.amount:0),0);
}

export function validHomeGift(gift,day){
  if(gift===undefined)return true;
  if(!gift||!Number.isSafeInteger(gift.startedAt)||gift.startedAt<=0||
    !Number.isSafeInteger(gift.glasses)||gift.glasses<0)return false;
  const {deposits}=gift;
  if(deposits!==undefined&&(!Array.isArray(deposits)||!deposits.every((row,i)=>
    Number.isSafeInteger(row?.day)&&row.day<=day&&
    Number.isInteger(row.step)&&row.step>=0&&row.step<=288&&
    Number.isSafeInteger(row.amount)&&row.amount>0&&
    Number.isSafeInteger(row.seq)&&row.seq>(i?deposits[i-1].seq:0)&&
    (row.minute===undefined||Number.isInteger(row.minute)&&row.minute>=0&&row.minute<1440))))return false;
  if(gift.claimedAt===undefined)return gift.glasses===0&&!deposits?.length;
  const elapsed=gift.claimedAt-gift.startedAt;
  return Number.isSafeInteger(gift.claimedAt)&&elapsed>=0&&elapsed%giftInterval===0;
}
