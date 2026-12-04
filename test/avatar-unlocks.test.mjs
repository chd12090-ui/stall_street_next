import test from 'node:test';
import assert from 'node:assert/strict';
import {actualTimestamp,gameDayStart} from '../src/game/clock-calendar.mjs';
import {avatarUnlocked,equippedAvatar} from '../src/game/friend-avatar.mjs';
import {startLive,syncLiveClock} from '../src/game/live-clock.mjs';
import {buyAvatar,equipAvatar,loadable,mentalDecayRate,placeOrder,settle} from '../src/game/market.mjs';
import {closedAmounts,reviewValues} from '../src/game/day-report.mjs';
import {restartProgress} from '../src/game/game-progress.mjs';
import {householdLedger} from '../src/game/status.mjs';
import {symbolIndex} from '../src/game/world.mjs';
import {loadJsx,renderView} from '../test-support/render-jsx.mjs';

const firstHour=gameDayStart(26)+9*3_600_000;
const start=actualTimestamp(firstHour);
const fundedGame=()=>{
  const state=startLive(null,start,start);
  state.cash=state.startWealth=40_000_000;
  return state;
};

test('avatar unlocks debit spendable cash once and are recorded as expenses through settlement and reload',()=>{
  const reserved=fundedGame();
  reserved.cash=20_000_000;
  assert.equal(placeOrder(reserved,symbolIndex.MOON,1,24_000),'');
  assert.match(buyAvatar(reserved,1),/원화가 부족해/);
  assert.equal(reserved.cash,20_000_000);
  assert.equal(avatarUnlocked(reserved,1),false);
  assert.equal(equipAvatar(reserved,1,firstHour),false);

  const state=fundedGame();
  assert.equal(buyAvatar(state,1),'');
  assert.equal(buyAvatar(state,2),'');
  assert.match(buyAvatar(state,1),/이미 해금/);
  assert.equal(state.cash,10_000_000);
  assert.equal(state.startWealth,10_000_000);
  assert.equal(reviewValues(state).extras,30_000_000);
  assert.equal(equippedAvatar(state),0);
  assert.equal(mentalDecayRate(state),0);
  const restored=JSON.parse(JSON.stringify(state));
  assert.ok(loadable(restored));
  assert.equal(equipAvatar(restored,2,firstHour),true);
  assert.equal(equippedAvatar(restored),2);
  assert.deepEqual(householdLedger(restored).filter(row=>row.type==='shop').map(row=>[row.title,row.legs[0].amount]),
    [['삼색냥 해금',-10_000_000],['회색냥 해금',-20_000_000]]);
  const previousPrices={...restored,avatarPurchases:restored.avatarPurchases.map(row=>({...row,cost:30_000_000-row.cost}))};
  assert.ok(loadable(previousPrices));
  assert.ok(avatarUnlocked(previousPrices,1)&&avatarUnlocked(previousPrices,2));
  settle(restored);
  const close=restored.history.at(-1);
  assert.equal(close.gains,0);
  assert.deepEqual(closedAmounts(restored,close).avatars.map(row=>row.avatar),[1,2]);

  const fresh=restartProgress(restored,{now:start});
  assert.equal(avatarUnlocked(fresh,1),false);
  assert.equal(avatarUnlocked(fresh,2),false);
  assert.equal(equippedAvatar(fresh),0);
  const cash=fresh.cash;
  assert.equal(equipAvatar(fresh,3,firstHour),true);
  assert.equal(fresh.cash,cash);
  assert.equal(fresh.avatarPurchases,undefined);
  assert.ok(loadable(fresh));
  assert.equal(equippedAvatar(JSON.parse(JSON.stringify(fresh))),3);
});

test('a selected cat changes the signed hourly mental clock without adding both ownership bonuses',()=>{
  const state=fundedGame();
  assert.equal(buyAvatar(state,1),'');
  assert.equal(buyAvatar(state,2),'');
  assert.equal(equipAvatar(state,2,firstHour),true);
  assert.equal(mentalDecayRate(state),-.2);
  assert.equal(state.mental,75);
  assert.equal(state.mentalDecayAt,firstHour+18_000_000);
  const swap=firstHour+7_200_000;
  syncLiveClock(state,actualTimestamp(swap),start);
  assert.equal(equipAvatar(state,1,swap),true);
  assert.equal(mentalDecayRate(state),-.3);
  const deadline=state.mentalDecayAt;
  assert.equal(deadline,swap+7_200_000);

  const resumed=startLive(JSON.parse(JSON.stringify(state)),actualTimestamp(deadline-2),start);
  assert.equal(resumed.mental,75);
  syncLiveClock(resumed,actualTimestamp(deadline),start);
  assert.equal(resumed.mental,76);
  resumed.mental=100;
  syncLiveClock(resumed,actualTimestamp(resumed.mentalDecayAt),start);
  assert.equal(resumed.mental,100);
  assert.ok(loadable(resumed));
  const offline=startLive(structuredClone(resumed),actualTimestamp(resumed.mentalConnectedAt+1000));
  assert.equal(mentalDecayRate(offline),1.2);
  assert.equal(equipAvatar(resumed,0,resumed.mentalConnectedAt),true);
  assert.equal(mentalDecayRate(resumed),0);
});

test('settings open a purchase dialog from the lock and only the selected avatar shows its active bonus',async()=>{
  const {AvatarPurchaseSheet,SettingsPage}=await loadJsx(new URL('../src/ui/friend-settings.jsx',import.meta.url));
  const {MentalBody}=await loadJsx(new URL('../src/ui/home-reports.jsx',import.meta.url));
  const state=fundedGame();
  const draw=()=>renderView(SettingsPage,{state});
  const settings=draw();
  assert.match(settings,/data-act="settings-back" aria-label="뒤로가기">.*<h1>설정<\/h1>/);
  const profile=settings.match(/<form[^>]*>.*?<\/form>/)?.[0]??'';
  assert.match(profile,/>프로필<.*>아바타<.*>닉네임<.*>프로필 저장</);
  assert.doesNotMatch(profile,/효과음|알림/);
  assert.match(settings,/>소리 및 알림<.*>효과음.*소식 알림.*>게임 관리<.*>플레이 방법<.*>튜토리얼 다시 보기.*>시작 화면으로.*>게임 기록 초기화/);
  assert.doesNotMatch(draw(),/role="dialog"/);
  assert.equal((draw().match(/class="ico i-lock"/g)||[]).length,2);
  const locked=settings.match(/<button[^>]*aria-label="삼색냥 구매"[^>]*>/)?.[0]??'';
  assert.match(locked,/aria-haspopup="dialog".*data-act="avatar-purchase" data-value="2"/);
  assert.doesNotMatch(locked,/disabled|암시장/);
  const purchase=renderView(AvatarPurchaseSheet,{state,modal:{avatar:2}});
  assert.match(purchase,/class="sheet friend-avatar-purchase" role="dialog".*삼색냥 구매/);
  assert.match(purchase,/시간당 정신력 <b>\+0\.2p<\/b>.*가격<\/dt><dd>10,000,000원.*사용 가능 원화<\/dt><dd>40,000,000원/);
  assert.match(purchase,/data-act="avatar-buy">구매하기<\/button>/);
  const unaffordable=renderView(AvatarPurchaseSheet,{state:{...state,cash:19_999_999},modal:{avatar:1}});
  assert.match(unaffordable,/회색냥 구매.*시간당 정신력 <b>\+0\.3p<\/b>.*20,000,000원/);
  assert.match(unaffordable,/사용 가능한 원화가 부족해.*data-act="avatar-buy" disabled=""/);
  assert.equal(buyAvatar(state,1),'');
  assert.match(draw(),/aria-label="턱시도냥" title="턱시도냥" aria-pressed="false"><img src="\/art\/pixel\/avatar-3-still\.webp"/);
  assert.match(draw(),/aria-label="회색냥" title="회색냥" aria-pressed="false"><img/);
  assert.match(draw(),/aria-label="삼색냥 구매"[^>]+data-act="avatar-purchase"/);
  assert.doesNotMatch(renderView(MentalBody,{state}),/아바타 버프/);
  assert.equal(equipAvatar(state,1,firstHour),true);
  assert.match(renderView(MentalBody,{state}),/시간당 증가.*?data-direction="up".*?data-mental-field="rate">\+0\.3p/);
  assert.match(draw(),/data-avatar="1"/);
});
