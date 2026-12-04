export const giftInterval=5*60_000,giftLifetime=20_000;

export function homeGiftTiming(startedAt,claimedAt,now=Date.now()){
  if(startedAt===undefined)return null;
  if(now<startedAt)return {remaining:0,nextChangeAt:startedAt};
  const age=(now-startedAt)%giftInterval,opensAt=now-age;
  const remaining=opensAt>(claimedAt??0)?Math.max(0,giftLifetime-age):0;
  return {opensAt,remaining,nextChangeAt:opensAt+(remaining?giftLifetime:giftInterval)};
}

export function claimHomeGift(state,opensAt,now=Date.now()){
  const gift=state.homeGift;
  const timing=homeGiftTiming(gift?.startedAt,gift?.claimedAt,now);
  if(!timing?.remaining||timing.opensAt!==opensAt)return null;
  return {...state,homeGift:{...gift,claimedAt:opensAt,glasses:gift.glasses+1}};
}

export function validHomeGift(gift){
  if(gift===undefined)return true;
  if(!gift||!Number.isSafeInteger(gift.startedAt)||gift.startedAt<=0||
    !Number.isSafeInteger(gift.glasses)||gift.glasses<0)return false;
  if(gift.claimedAt===undefined)return gift.glasses===0;
  const elapsed=gift.claimedAt-gift.startedAt;
  return Number.isSafeInteger(gift.claimedAt)&&elapsed>=0&&elapsed%giftInterval===0;
}
