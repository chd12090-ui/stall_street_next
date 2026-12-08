import assert from 'node:assert/strict';
import test from 'node:test';
import {gameDayStart,gameTime} from '../src/game/clock-calendar.mjs';
import {companyHoldingHistory,holdingPercent,ownershipCode,ownershipColumns,ownershipDistribution,ownershipRows,ownershipWeek,ownershipWinChance,ownershipWindowPosition,ownershipWindowRanges,ownershipWindows} from '../src/game/company-ownership.mjs';
import {grantTutorialShare,initial,loadable,netWealth,upgrade} from '../src/game/market.mjs';
import {startLive} from '../src/game/live-clock.mjs';
import {quoteAt} from '../src/game/tape.mjs';
import {issuedCompanyShares,instrumentMarketCap} from '../src/game/market-cap.mjs';
import {stocks,symbolIndex} from '../src/game/securities-data.mjs';
import {botCompanyShares,botTradingSnapshot} from '../src/game/spy-snapshot.mjs';
import {testFriends} from '../src/game/test-friends.mjs';

test('weeks use seven days from the opening and stop at the selected close',()=>{
  assert.deepEqual(ownershipWeek(12,18),{week:1,latest:1,day:18,complete:false});
  assert.equal(ownershipWeek(12,18,1,true).complete,true);
  assert.deepEqual(ownershipWeek(12,19,1),{week:1,latest:2,day:18,complete:true});
  assert.deepEqual(ownershipWeek(12,23,99),{week:2,latest:2,day:23,complete:false});
});

test('weekly shares reflect fills, forced sales and rehabilitation, without counting pending orders',()=>{
  const state=initial(),i=symbolIndex[ownershipCode];
  state.openingDay=10;state.day=27;
  state.history=[
    {day:11,trades:[{i,qty:5,seq:1},{i:symbolIndex.MOON,qty:120}]},
    {day:14,trades:[{i,qty:-1,seq:2}],bill:{sales:[{i,qty:1}]}},
    {day:18,trades:[{i,qty:1,seq:3},{i,qty:7,seq:5}]},
    {day:25,trades:[{i,qty:-7,seq:6}]},
  ];
  state.rehabilitationSettlements=[{day:18,seq:4}];
  state.holdings[i]=2;state.orders[i]=80;
  assert.deepEqual(companyHoldingHistory(state),[[10,0],[11,5],[14,3],[18,7],[25,0],[27,2]]);
});

test('ownership uses the published share count and retains single-share stakes, ties and missing data',()=>{
  const state=initial(),asset=stocks[symbolIndex[ownershipCode]],issued=issuedCompanyShares(asset,state);
  assert.equal(issued,800_000);
  assert.equal(instrumentMarketCap(asset,state,asset.base),100_000_000_000);
  assert.equal(holdingPercent(1,issued),'0.000125%');
  const ledger=ownershipDistribution([null,0,10,5,10].map((shares,id)=>({id,shares})),issued);
  assert.deepEqual(ledger.holders.map(h=>[h.shares,h.rank]),[[10,1],[10,1],[5,3],[0,null],[null,null]]);
  assert.equal(ledger.market+ledger.held,issued);
  assert.equal(ledger.pending,true);
});

test('win chance follows the current stakes and reserves 100 percent for a confirmed winner',()=>{
  const own={id:'member-1',own:true,shares:100},friend={id:'member-2',shares:200};
  const bot={id:'bot',shares:135},unknown={id:'member-3',shares:null};
  const people=[own,friend,bot,unknown];
  assert.equal(ownershipWinChance([]),null);
  assert.equal(ownershipWinChance(people),23);
  friend.shares=300;
  assert.equal(ownershipWinChance(people),19);
  own.shares=1;
  assert.equal(ownershipWinChance(people),1);
  assert.equal(ownershipWinChance([own]),99);
  own.shares=0;
  assert.equal(ownershipWinChance(people),0);
  assert.equal(ownershipWinChance(people,{winners:[{id:own.id}]}),100);
  assert.equal(ownershipWinChance(people,{winners:[{id:friend.id}]}),0);
});

test('the 30-column, 270-floor tower fills every window from bottom right to top left',()=>{
  assert.equal(ownershipWindows,8100);
  assert.deepEqual(ownershipWindowPosition(0),{row:269,column:29});
  assert.deepEqual(ownershipWindowPosition(1),{row:269,column:28});
  assert.deepEqual(ownershipWindowPosition(29),{row:269,column:0});
  assert.deepEqual(ownershipWindowPosition(30),{row:268,column:29});
  assert.deepEqual(ownershipWindowPosition(8099),{row:0,column:0});
  const floors=Array.from({length:ownershipRows},()=>new Set());
  for(let i=0;i<ownershipWindows;i++){
    const {row,column}=ownershipWindowPosition(i);
    assert.ok(row>=0&&row<270&&column>=0&&column<30);
    floors[row].add(column);
  }
  assert.ok(floors.every(windows=>windows.size===ownershipColumns));
});

test('whole windows track shares with a minimum of one even at 0.000000000001 percent',()=>{
  const issued=40_000_000,major=8_510_000;
  const people=[{id:'major',color:'#fea',shares:major},{id:'small',color:'#ade',shares:1},
    {id:'other',shares:null},{id:'none',shares:0}];
  const [first,small]=ownershipWindowRanges(people,issued);
  assert.deepEqual(first,{id:'major',color:'#fea',start:0,end:1723});
  assert.deepEqual(small,{id:'small',color:'#ade',start:1723,end:1724});
  people[0].shares+=10_000;
  assert.equal(ownershipWindowRanges(people,issued)[0].end,1725);
  people[0].shares=0;
  assert.deepEqual(ownershipWindowRanges(people,100_000_000_000_000),[{id:'small',color:'#ade',start:0,end:1}]);
  assert.deepEqual(ownershipWindowRanges(people,0),[]);
});

test('a full tower keeps a whole window for every holder without exceeding its capacity',()=>{
  const stakes=[{id:'a',shares:1},{id:'b',shares:39_999_998},{id:'c',shares:1}];
  const expected=[[0,1],[1,8099],[8099,8100]];
  assert.deepEqual(ownershipWindowRanges(stakes,40_000_000).map(p=>[p.start,p.end]),expected);
  stakes[1].shares=40_000_005;
  assert.deepEqual(ownershipWindowRanges(stakes,40_000_000).map(p=>[p.start,p.end]),expected);
});

test('the company register and each bot portfolio agree before and after weekly rebalancing',()=>{
  const debut=gameTime(Date.UTC(2026,11,4,15)).day;
  for(const offset of [-1,0,6,7,14]){
    const day=debut+offset;
    for(const minute of [599,600]){
      for(const friend of testFriends){
        const report=botTradingSnapshot(friend,gameDayStart(day)+minute*60_000);
        const held=report.positions.find(p=>p.code===ownershipCode)?.qty??0;
        assert.equal(botCompanyShares(friend,day,minute),held);
      }
    }
  }
  const scale=testFriends.find(f=>f.room==='bot-scale');
  assert.deepEqual([-1,0,6,7,14].map(offset=>botCompanyShares(scale,debut+offset,600)),[0,11,11,0,11]);
});

test('the tutorial share is granted once, preserves cash and appears in later ownership records',()=>{
  const state=startLive(null,Date.parse('2026-12-07T18:30:00+09:00')),i=symbolIndex[ownershipCode];
  const price=quoteAt(state,i);
  const granted=grantTutorialShare(state);
  assert.equal(granted.cash,state.cash);
  assert.equal(granted.holdings[i],1);
  assert.equal(state.holdings[i],0);
  assert.equal(granted.costsKRW[i],price);
  assert.equal(netWealth(granted)-netWealth(state),price);
  assert.equal(granted.startWealth-state.startWealth,price);
  const restored=upgrade(JSON.parse(JSON.stringify(granted)));
  assert.ok(loadable(restored));
  assert.equal(grantTutorialShare(restored),restored);
  const tomorrow={...restored,day:restored.day+1,history:[{day:restored.day,trades:[]}]};
  assert.deepEqual(companyHoldingHistory(tomorrow),[[restored.day,1],[restored.day+1,1]]);
  const sold={...restored,holdings:restored.holdings.slice()};
  sold.holdings[i]=0;
  assert.equal(grantTutorialShare(sold),sold);
});

test('legacy holdings convert to whole shares and the fractional value goes to cash only once',()=>{
  const state=startLive(null,Date.parse('2026-12-07T18:30:00+09:00')),i=symbolIndex[ownershipCode];
  const price=quoteAt(state,i);
  assert.ok(price>=140_000&&price<=160_000);
  delete state.companyStockUnits;
  state.holdings[i]=7;
  state.costs[i]=state.costsKRW[i]=175_000;
  state.orders[i]=-2;
  state.orderPrices[i]=25_000;
  state.ordered[i]=true;
  state.fills=[{i,qty:7,price:25_000,step:state.cursor,seq:1,cashDelta:-175_000}];
  state.cashSequence=1;
  const converted=upgrade(state);
  const {qty,amount}=converted.companyStockRemainder;
  assert.deepEqual([qty,amount],[.4,Math.round(price*.4)]);
  assert.equal(converted.holdings[i],1);
  assert.equal(converted.cash,state.cash+amount);
  assert.equal(converted.costsKRW[i],125_000);
  assert.equal(converted.orders[i],0);
  assert.equal(converted.expired.at(-1).reason,'변투지주 주식 단위 조정');
  assert.equal(converted.fills[0].qty,1.4);
  assert.equal(converted.fills[0].price,125_000);
  assert.equal(converted.fills[0].cashDelta,-175_000);
  assert.ok(loadable(converted));
  const restored=upgrade(JSON.parse(JSON.stringify(converted)));
  assert.equal(restored.cash,converted.cash);
  const tomorrow={...restored,day:restored.day+1,history:[{day:restored.day,trades:restored.fills}]};
  assert.deepEqual(companyHoldingHistory(tomorrow),[[restored.day,1],[restored.day+1,1]]);
});
