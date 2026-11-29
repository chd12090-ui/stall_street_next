import assert from 'node:assert/strict';
import test from 'node:test';
import {pendingShifts} from '../src/game/rhythm/pending-shifts.js';

test('remount retries an interrupted payout only in the originating run', async () => {
  const receipt = {id:'round-1',pay:800};
  const failed = pendingShifts('run-a', async () => false, () => [], () => {});
  failed.add(receipt);
  await failed.flush();
  assert.equal(failed.waiting,1);

  const otherRun = pendingShifts('run-b', assert.fail, () => [], () => {});
  assert.equal(otherRun.waiting,0);
  const calls = [];
  const resumed = pendingShifts('run-a', async row => { calls.push(row); return true; }, () => [], () => {});
  await Promise.all([resumed.flush(),resumed.flush()]);
  assert.deepEqual(calls,[receipt]);
  assert.equal(resumed.waiting,0);
  assert.equal(pendingShifts('run-a',assert.fail,() => [],() => {}).waiting,0);
});

test('a confirmed receipt recovered after reload does not credit the account twice', async () => {
  const receipt = {id:'already-saved',pay:2400};
  const recovered = pendingShifts('run-c',assert.fail,()=>[receipt],()=>{});
  recovered.add(receipt);
  await recovered.flush();
  assert.equal(recovered.waiting,0);
});

test('closing the tab before payout confirmation retains work for the next visit', async () => {
  const records = new Map();
  const sharedStorage = {
    get length() { return records.size; },
    key: ix => [...records.keys()][ix] ?? null,
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key,value),
    removeItem: key => records.delete(key),
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:sharedStorage});
  try {
    const receipt = {id:'close-during-save',pay:1500};
    const firstTab = pendingShifts('saved-run',async () => false,()=>[]);
    firstTab.add(receipt);
    await firstTab.flush();
    assert.equal(sharedStorage.length,1);

    // Loading a fresh module discards the previous tab's in-memory fallback.
    const {pendingShifts: reopened} = await import('../src/game/rhythm/pending-shifts.js?next-tab');
    const saved = [];
    await reopened('saved-run',async row => { saved.push(row); return true; },()=>[]).flush();
    assert.deepEqual(saved,[receipt]);
    assert.equal(sharedStorage.length,0);
  } finally {
    if (previous) Object.defineProperty(globalThis,'localStorage',previous);
    else delete globalThis.localStorage;
  }
});
