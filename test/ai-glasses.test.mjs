import test from 'node:test';
import assert from 'node:assert/strict';
import {glassesPrice,buyGlasses,forecastWithGlasses,glassesCount,hasGlasses} from '../src/game/ai-glasses.mjs';
import {claimHomeGift,giftInterval,giftLifetime,homeGiftTiming} from '../src/game/home-gift.mjs';
import {closedAmounts,reviewValues} from '../src/game/day-report.mjs';
import {householdLedger} from '../src/game/status.mjs';
import {financialMood,grossAssets,initial,loadable,placeOrder,upgrade} from '../src/game/market.mjs';
import {accountTick} from '../src/game/clock-calendar.mjs';
import {quoteInfo} from '../src/game/tape.mjs';
import {symbolIndex} from '../src/game/world.mjs';
import {loadJsx,renderView} from '../test-support/render-jsx.mjs';

const at=(day,minute)=>({...initial(),clockMode:'kst',openingDay:13,day,
  cursor:Math.floor(minute/5),wallMinute:minute,wallSecond:37});

const buy=state=>buyGlasses(state,glassesPrice(state));

test('AI glasses cost the base price plus 2% of all assets and respect reserved cash',()=>{
  const state=at(17,723),balance=state.cash,price=glassesPrice(state);
  assert.equal(price,2_400_000);
  const foreign=structuredClone(state);
  foreign.wallets.USD=200;
  foreign.holdings[symbolIndex.BMEM]=100;
  assert.equal(glassesPrice(foreign),2_000_000+Math.round(grossAssets(foreign)*.02));
  assert.ok(glassesPrice(foreign)>price);
  assert.match(buyGlasses(foreign,price),/가격이 바뀌었어/);
  const reserved=structuredClone(state);
  assert.equal(placeOrder(reserved,symbolIndex.MOON,800,24_000),'');
  assert.match(buy(reserved),/부족해/);
  assert.equal(reserved.cash,balance);
  assert.equal(buy(state),'');
  assert.ok(buy(state));
  assert.equal(state.cash,balance-price);
  assert.equal(state.startWealth,balance-price);
  assert.ok(hasGlasses(state));
  assert.ok(forecastWithGlasses(state,symbolIndex.BMEM,()=>.1));
  const second=glassesPrice(state);
  assert.equal(buy(state),'');
  assert.equal(reviewValues(state).extras,price+second);
  assert.equal(closedAmounts(state,{day:17}).glasses,price+second);
  assert.deepEqual(householdLedger(state).filter(row=>row.type==='shop').map(row=>row.legs[0].amount),[-second,-price]);
});

test('exactly 55% of rolls indicate the simulated direction after one game hour',()=>{
  const index=symbolIndex.BMEM;
  for(const [day,minutes] of [[17,1408],[17,964]]){
    let correct=0;
    for(let n=0;n<100;n++){
      const state=at(day,minutes);
      assert.equal(buy(state),'');
      const prediction=forecastWithGlasses(state,index,()=> (n+0.5)/100);
      const later=at(day+Math.floor((minutes+60)/1440),(minutes+60)%1440);
      const price=quoteInfo(later,index).price;
      assert.equal(prediction.price,quoteInfo(state,index).price);
      assert.notEqual(price,prediction.price);
      assert.equal(prediction.from,accountTick(day,state.cursor,minutes%5*60+37));
      assert.equal(prediction.until,prediction.from+3600);
      if(prediction.up===(price>prediction.price))correct++;
    }
    assert.equal(correct,55);
  }
});

test('one prediction consumes the glasses across symbols and reloads, with one use carried over from older saves',()=>{
  const state=at(17,723),index=symbolIndex.BMEM;
  const fail=()=>assert.fail('A call must not use randomness without a directional prediction');
  assert.equal(forecastWithGlasses(state,index,fail),null);
  state.aiGlasses={day:16,step:82,seq:1,cost:250_000,equipped:false,predictions:{}};
  assert.ok(hasGlasses(state));
  assert.equal(householdLedger(state).find(row=>row.type==='shop').legs[0].amount,-250_000);
  assert.ok(forecastWithGlasses(state,index,()=>.54));
  const reopened=JSON.parse(JSON.stringify(state));
  assert.equal(reopened.aiGlasses,undefined);
  assert.equal(hasGlasses(reopened),false);
  assert.equal(forecastWithGlasses(reopened,index,fail),null);
  assert.equal(forecastWithGlasses(reopened,symbolIndex.MOON,fail),null);
  const flat=at(17,1408);
  buy(flat);
  assert.equal(forecastWithGlasses(flat,symbolIndex.MOON,fail).up,null);
  assert.ok(hasGlasses(flat));
});

test('the AI glasses from a timed home gift persist and can be spent independently',()=>{
  const now=Date.UTC(2026,11,4),original={...at(17,723),homeGift:{startedAt:now,glasses:0}};
  assert.equal(homeGiftTiming(now,undefined,now).remaining,giftLifetime);
  assert.equal(claimHomeGift(original,now,now-1),null);
  assert.equal(claimHomeGift(original,now,now+giftLifetime),null);
  const {state:first,reward}=claimHomeGift(original,now,now+giftLifetime-1,()=>.9);
  assert.deepEqual(reward,{kind:'glasses',amount:1});
  assert.equal(glassesCount(original),0);
  assert.equal(first.cash,original.cash);
  assert.equal(first.cashSequence,original.cashSequence);
  assert.equal(glassesCount(first),1);
  assert.equal(householdLedger(first).some(row=>row.type==='shop'),false);
  assert.equal(reviewValues(first).extras,0);
  const reload=JSON.parse(JSON.stringify(first));
  assert.equal(loadable(reload),true);
  assert.equal(claimHomeGift(reload,now,now+giftLifetime-1),null);
  assert.equal(claimHomeGift(reload,now,now+giftInterval),null);
  const {state:second}=claimHomeGift(reload,now+giftInterval,now+giftInterval,()=>.95);
  assert.equal(glassesCount(second),2);
  assert.equal(hasGlasses(second),true);
  const index=symbolIndex.BMEM;
  assert.notEqual(forecastWithGlasses(second,index,()=>0)?.up,null);
  assert.equal(glassesCount(second),1);
  assert.notEqual(forecastWithGlasses(second,index,()=>0)?.up,null);
  assert.equal(hasGlasses(second),false);
  assert.equal(forecastWithGlasses(second,index),null);
  assert.ok(loadable(second));
  assert.equal(loadable({...reload,homeGift:{...reload.homeGift,claimedAt:now+1}}),false);
});

test('timed gifts use the advertised weights and credit cash or mental strength once per box',()=>{
  const now=Date.UTC(2026,11,4),original={...at(17,723),homeGift:{startedAt:now,glasses:0}};
  const limits={cash:[100_000,500_000],mental:[1,10],glasses:[1,1]};
  const counts={cash:0,mental:0,glasses:0};
  for(let i=0;i<100;i++){
    for(const end of [0,1]){
      const rolls=[i/100,end*(1-Number.EPSILON)];
      const {reward}=claimHomeGift(original,now,now,()=>rolls.shift());
      assert.equal(reward.amount,limits[reward.kind][end]);
      if(end===0)counts[reward.kind]++;
    }
  }
  assert.deepEqual(counts,{cash:50,mental:40,glasses:10});

  const {state:cash}=claimHomeGift(original,now,now,()=>0);
  assert.equal(cash.cash,original.cash+100_000);
  assert.equal(cash.startWealth,original.startWealth+100_000);
  assert.equal(financialMood(cash).profit,financialMood(original).profit);
  const restored=upgrade(JSON.parse(JSON.stringify(cash)));
  assert.ok(loadable(restored));
  assert.equal(claimHomeGift(restored,now,now,()=>assert.fail('an opened gift cannot draw again')),null);
  const income=householdLedger(restored).filter(row=>row.type==='home-gift');
  assert.equal(income.length,1);
  assert.equal(income[0].minute,723);
  assert.deepEqual(income[0].legs,[{currency:'KRW',amount:100_000}]);
  assert.equal(closedAmounts(restored,{day:original.day}).giftIncome,100_000);
  assert.equal(reviewValues(restored).values.giftIncome,'+100,000원');

  const next=now+giftInterval,rolls=[.5,.99];
  const {state:mental,reward}=claimHomeGift({...restored,mental:97.5},next,next,()=>rolls.shift());
  assert.deepEqual(reward,{kind:'mental',amount:10,mental:100,recovered:2.5});
  assert.equal(mental.mental,100);
  assert.equal(mental.cash,restored.cash);
  assert.equal(mental.homeGift.deposits,restored.homeGift.deposits);
  assert.ok(loadable(mental));
});

const {GlassesForecastSheet}=await loadJsx(new URL('../src/ui/shop.jsx',import.meta.url));

test('the glasses confirmation offers one use and keeps the forecast out of the confirmation',()=>{
  const state=at(17,723),index=symbolIndex.BMEM;
  assert.equal(buy(state),'');
  const modal={type:'ai-forecast-confirm',index};
  const sheet=renderView(GlassesForecastSheet,{state,modal});
  assert.match(sheet,/AI 안경을 쓸까\?/);
  assert.match(sheet,/백산칩.*사용 가능<\/span><b>1회<\/b>/);
  assert.match(sheet,/data-act="dismiss">취소<.*data-act="ai-forecast-confirm">사용하기</);
  assert.doesNotMatch(sheet,/기준가|ai-forecast-odds/);
  assert.equal(glassesCount(state),1);

  const result=renderView(GlassesForecastSheet,{state,modal:{type:'ai-forecast',index,prediction:{
    from:accountTick(17,144),until:accountTick(17,156),price:182_700,up:false
  }}});
  assert.match(result,/AI 안경 예측 결과.*상승<\/dt><dd>45%.*하락<\/dt><dd>55%/);
  assert.match(result,/기준가<\/dt><dd>182,700원/);
  assert.doesNotMatch(result,/data-act="ai-forecast-confirm"/);
});
