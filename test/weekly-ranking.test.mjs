import test from 'node:test';
import assert from 'node:assert/strict';
import {actualTimestamp,gameDayStart} from '../src/game/clock-calendar.mjs';
import {ranking,rankingWeek,rate} from '../src/game/league-profile.mjs';
import {startLive,syncLiveClock} from '../src/game/live-clock.mjs';
import {initial,nextDay,rivals,settle} from '../src/game/market.mjs';

const atDay=day=>actualTimestamp(gameDayStart(day));

test('weekly scores publish on the seventh game-day close, independent of the calendar weekday',()=>{
  const firstDay=11,state=startLive(null,atDay(firstDay));
  syncLiveClock(state,atDay(firstDay+6));
  assert.equal(rankingWeek(state),0);
  assert.equal(ranking(state).length,6);
  assert.ok(ranking(state).every(p=>p.rank===null&&p.profit===null));
  assert.deepEqual(new Set(ranking(state).filter(p=>!p.me).map(p=>p.avatar)),new Set([0,1,2,3]));
  syncLiveClock(state,atDay(firstDay+7));
  assert.equal(rankingWeek(state),1);
  const standings=ranking(state),self=standings.find(p=>p.me),last=state.history.at(-1);
  assert.equal(self.assets,last.netAssets);
  assert.equal(self.debt,(last.credit?.total??0)+(last.loanDesk?.total??0));
  assert.equal(rate(1_000_000,self.startingCapital),'+5.00%');
  const dates=Array.from({length:7},(_,i)=>firstDay+i);
  for(const bot of rivals(7,dates)){
    const standing=standings.find(p=>p.key===bot.key);
    assert.equal(standing.profit,bot.profit);
    assert.equal(standing.assets,20_000_000+bot.profit);
  }
  // Catch-up and restoring a saved room must keep showing exactly the same close.
  state.cash+=5_000;
  const restored=startLive(structuredClone(state),atDay(firstDay+13));
  assert.deepEqual(ranking(restored),standings);
  assert.equal(rankingWeek(restored),1);
  syncLiveClock(restored,atDay(firstDay+14));
  assert.equal(rankingWeek(restored),2);
  // Use week two's receipts only. A shared score must produce a shared rank.
  const secondWeekBots=rivals(7,dates.map(d=>d+7));
  const highest=Math.max(...secondWeekBots.map(p=>p.profit));
  restored.history[0].gains=1_000_000;
  restored.history[13].gains=highest;
  const result=ranking(restored);
  assert.deepEqual(result.filter(p=>p.rank===1).map(p=>p.tied),[true,true]);
  assert.equal(result.find(p=>p.me).profit,highest);
  assert.equal(result[2].rank,3);
});

test('the final close of an older seven-day scenario counts even before the clock advances',()=>{
  const state=initial();
  for(let day=0;day<7;day++){settle(state);nextDay(state);}
  assert.equal(state.phase,'closed');
  assert.equal(rankingWeek(state),1);
  const receipt=state.history.at(-1),assets=receipt.netAssets;
  delete receipt.netAssets;
  assert.equal(ranking(state).find(p=>p.me).assets,assets);
  receipt.legacy=true;
  assert.equal(ranking(state).find(p=>p.me).assets,null);
  assert.ok(Number.isFinite(ranking(state).find(p=>p.me).profit));
});
