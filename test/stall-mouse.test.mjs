import test from 'node:test';
import assert from 'node:assert/strict';
import {claimStallMouse,stallMouseIncome,stallMouseInterval} from '../src/game/stall-mouse.mjs';
import {initial,loadable,upgrade} from '../src/game/market.mjs';
import {householdLedger} from '../src/game/status.mjs';
import {closedAmounts,reviewValues} from '../src/game/day-report.mjs';

test('a mouse catch is credited once per visit and survives a saved-game reload',()=>{
  const initialState={...initial(),cursor:125,wallMinute:628};
  const visitAt=Date.UTC(2026,11,7,7);
  const first=claimStallMouse(initialState,visitAt);
  assert.equal(first.cash-initialState.cash,30_000);
  assert.equal(first.startWealth-initialState.startWealth,30_000);
  assert.equal(initialState.mouseCatches,undefined);
  const saved=JSON.parse(JSON.stringify(first));
  assert.ok(loadable(saved));
  const restored=upgrade(saved);
  assert.equal(claimStallMouse(restored,visitAt),null);
  assert.equal(claimStallMouse(restored,visitAt+stallMouseInterval-1),null);
  assert.equal(claimStallMouse(restored,visitAt+stallMouseInterval).cash,initialState.cash+60_000);
  assert.equal(claimStallMouse({...restored,phase:'closed'},visitAt+stallMouseInterval),null);
  const records=householdLedger(restored).filter(row=>row.type==='mouse-catch');
  assert.equal(records.length,1);
  assert.equal(records[0].minute,628);
  assert.deepEqual(records[0].legs,[{currency:'KRW',amount:30_000}]);
  assert.equal(stallMouseIncome(restored,restored.day+1),0);
  assert.equal(closedAmounts(restored,{day:restored.day}).mouseIncome,30_000);
  assert.equal(reviewValues(restored).values.mouseIncome,'+30,000원');
});
