import test from 'node:test';
import assert from 'node:assert/strict';
import {actualTimestamp,gameDayStart,gameTimestamp} from '../src/game/clock-calendar.mjs';
import {startLive,syncLiveClock} from '../src/game/live-clock.mjs';
import {loadable,mentalDecayInterval,mentalDecayRate,reconcileFinancialMood,roll} from '../src/game/market.mjs';

const noon=actualTimestamp(gameDayStart(8)+12*3600_000);
const atNoon=gameTimestamp(noon);
const legacyConnectedInterval=4_800_000;

test('the connection buff offsets base mental decay and pauses its deadline',()=>{
  const state=startLive(null,noon,noon);
  assert.equal(state.mentalConnectedAt,atNoon);
  assert.equal(mentalDecayRate(state),0);
  assert.equal(state.mentalDecayAt,atNoon+mentalDecayInterval);
  const later=atNoon+3*mentalDecayInterval;
  const tick=syncLiveClock(state,actualTimestamp(later),noon);
  assert.equal(state.mental,75);
  assert.equal(tick.mentalChanged,false);
  assert.equal(state.mentalDecayAt,later+mentalDecayInterval);
  assert(loadable(state));
});

test('a persisted connection applies once across overlapping sessions and excludes offline time',()=>{
  const state=startLive(null,noon,noon);
  const checkpoint=atNoon+800_000;
  syncLiveClock(state,actualTimestamp(checkpoint),noon);
  const snapshot=structuredClone(state);
  const overlap=actualTimestamp(atNoon+400_000);
  const savedAgain=startLive(snapshot,actualTimestamp(checkpoint),overlap);
  assert.equal(savedAgain.mentalDecayAt,checkpoint+mentalDecayInterval);

  const offlineDeadline=checkpoint+mentalDecayInterval;
  const reopenedAt=actualTimestamp(offlineDeadline);
  const offline=startLive(snapshot,reopenedAt);
  assert.equal(offline.mentalConnectedAt,undefined);
  assert.equal(offline.mental,74);
  assert.equal(mentalDecayRate(offline),1.5);
  assert.equal(offline.mentalDecayAt,offlineDeadline+mentalDecayInterval);

  const reopened=startLive(snapshot,reopenedAt,reopenedAt);
  assert.equal(reopened.mental,74);
  assert.equal(reopened.mentalConnectedAt,offlineDeadline);
  assert.equal(reopened.mentalDecayAt,offlineDeadline+mentalDecayInterval);
  assert.equal(mentalDecayRate(reopened),0);
  assert(loadable(reopened));
});

test('fortune scales remaining investment drain after base decay is offset',()=>{
  for(const [draw,rate] of [[.1,.15],[.4,.1275],[.8,.1125],[.98,.075]]){
    const state=startLive(null,noon,noon);
    state.realizedKRW=-state.cash/10;
    reconcileFinancialMood(state,atNoon);
    roll(state,draw,atNoon);
    assert.equal(mentalDecayRate(state),rate);
    assert(loadable(state));
  }
});

test('a suspended point retains partial progress through fortune, midnight and offline time',()=>{
  const midnight=gameDayStart(9),start=midnight-3_600_000,session=actualTimestamp(start);
  const halfPoint=mentalDecayInterval/2;
  const drawAt=start+1_200_000;
  const checkedAt=midnight-2;
  const connectAfterHalfPoint=()=>{
    const state=startLive(null,actualTimestamp(start-halfPoint));
    syncLiveClock(state,session,session);
    return state;
  };
  const state=connectAfterHalfPoint();
  roll(state,.98,drawAt);
  assert.equal(mentalDecayRate(state),0);
  syncLiveClock(state,actualTimestamp(checkedAt),session);
  assert.equal(state.mental,75);
  assert.equal(state.mentalDecayAt,checkedAt+halfPoint);
  assert(loadable(state));

  const resumed=startLive(structuredClone(state),actualTimestamp(midnight),session);
  assert.equal(resumed.mentalDecayAt,midnight+halfPoint);
  assert.equal(resumed.day,9);
  assert.equal(resumed.luck,null);
  assert.equal(resumed.mentalConnectedAt,midnight);
  assert.equal(mentalDecayRate(resumed),0);
  assert(loadable(resumed));

  const offlineAt=drawAt+400_000;
  const paused=connectAfterHalfPoint();
  roll(paused,.98,drawAt);
  syncLiveClock(paused,actualTimestamp(offlineAt),session);
  const reopenedAt=offlineAt+600_000;
  const reopened=startLive(structuredClone(paused),actualTimestamp(reopenedAt),actualTimestamp(reopenedAt));
  assert.equal(reopened.mental,75);
  assert.equal(reopened.mentalDecayAt,reopenedAt+halfPoint-300_000);
  assert.equal(mentalDecayRate(reopened),0);
  assert(loadable(reopened));
});

test('an old fortune save preserves its paused fraction with the full connection buff',()=>{
  const old=startLive(null,noon,noon);
  roll(old,.98,atNoon);
  delete old.mentalRates;
  delete old.mentalConnectionReduction;
  old.mentalFinance={day:old.day,opening:0,dividends:0,debt:{applied:0,target:0},investment:{applied:0,target:0}};
  old.mentalDecayAt=atNoon+mentalDecayInterval/2;
  const resumed=startLive(old,noon,noon);
  assert.equal(mentalDecayRate(resumed),0);
  assert.equal(resumed.mentalDecayAt,atNoon+mentalDecayInterval/2);
  assert.equal(startLive(structuredClone(resumed),noon,noon).mentalDecayAt,resumed.mentalDecayAt);
});

test('a saved multiplier deadline converts once without losing partial progress',()=>{
  const checkpoint=atNoon+800_000;
  const old=startLive(null,noon);
  old.mentalConnectedAt=checkpoint;
  old.mentalDecayAt=atNoon+3_200_000;
  assert(loadable(old));
  const migrated=startLive(old,actualTimestamp(checkpoint),noon);
  assert.equal(migrated.mentalDecayAt,checkpoint+1_800_000);
  assert.equal(migrated.mental,75);
  assert.equal(mentalDecayRate(migrated),0);
  const resumed=startLive(structuredClone(migrated),actualTimestamp(checkpoint+200),noon);
  assert.equal(resumed.mentalDecayAt,migrated.mentalDecayAt+200);
});

test('a saved 0.75-point connection converts its remaining fraction once',()=>{
  const old=startLive(null,noon,noon);
  delete old.mentalConnectionReduction;
  const checkpoint=atNoon+legacyConnectedInterval/4;
  old.mentalConnectedAt=checkpoint;
  old.mentalDecayAt=atNoon+legacyConnectedInterval;
  const migrated=startLive(old,actualTimestamp(checkpoint),noon);
  assert.equal(migrated.mentalConnectionReduction,1.5);
  assert.equal(migrated.mentalDecayAt,checkpoint+mentalDecayInterval*3/4);
  const offline=startLive(structuredClone(migrated),actualTimestamp(migrated.mentalDecayAt));
  assert.equal(offline.mental,74);
  assert.equal(offline.mentalConnectedAt,undefined);
  assert.equal(offline.mentalConnectionReduction,undefined);
});

test('older activity saves migrate without dropping partial mental progress',()=>{
  const previous=startLive(null,noon);
  previous.mentalDecayAt=atNoon+mentalDecayInterval*2;
  previous.mentalBuffUntil=noon+5000;
  assert(loadable(previous));
  const reopenedAt=noon+4000;
  const migrated=startLive(previous,reopenedAt,reopenedAt);
  assert.equal(migrated.mentalBuffUntil,undefined);
  assert.equal(migrated.mentalConnectedAt,atNoon+8000);
  assert.equal(migrated.mentalDecayAt,atNoon+8000+mentalDecayInterval-4000);
  assert(loadable(migrated));

  const older={...startLive(null,noon),mentalActivity:{at:noon-30_000,elapsed:60_000}};
  delete older.mentalDecayAt;
  assert(loadable(older));
  const resumed=startLive(older,noon,noon);
  assert.equal(resumed.mentalDecayAt,atNoon+2_340_000);
  assert.equal(resumed.mentalActivity,undefined);
  assert(loadable(resumed));
});

test('a previous-version tab can save during rollout without invalidating the game',()=>{
  const state=startLive(null,noon,noon);
  const money=state.cash;
  delete state.mentalConnectionReduction;
  state.mentalDecayAt=atNoon+legacyConnectedInterval*2;
  state.mentalBuffUntil=noon+5000;
  assert(loadable(state));
  syncLiveClock(state,noon+2000,noon);
  assert.equal(state.mentalBuffUntil,undefined);
  assert.equal(state.mentalConnectedAt,atNoon+4000);
  assert.equal(state.mentalDecayAt,atNoon+4000+mentalDecayInterval);
  assert.equal(state.cash,money);
  assert(loadable(state));
});
