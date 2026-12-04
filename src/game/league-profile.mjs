import {openingCapital, rivals} from './market.mjs';
import {closingNetAssets} from './day-report.mjs';
import {roomObservers} from './community.mjs';
import {fmtMoney} from './world.mjs';
import {firstGameDay} from './clock-calendar.mjs';

export const won = value => fmtMoney(value, 'KRW');
export const signed = value => (value > 0 ? '+' : '') + won(value);
export const color = value => value > 0 ? 'gain' : value < 0 ? 'loss' : 'flat';
export const rate = (profit, capital) => (profit > 0 ? '+' : '') + (100 * profit / capital).toFixed(2) + '%';
export const badge = p => (p.tied ? '공동 ' : '') + p.rank + '위';

const weekLength = 7;
function lastWeekCloseIndex(state) {
  const firstDay = firstGameDay(state);
  return state.history.findLastIndex(({day}) => day >= firstDay && (day - firstDay + 1) % weekLength === 0);
}

export function rankingWeek(state) {
  const index = lastWeekCloseIndex(state);
  return index < 0 ? 0 : (state.history[index].day - firstGameDay(state) + 1) / weekLength;
}

export function weekRecords(state) {
  const index = lastWeekCloseIndex(state);
  if (index < 0) return [];
  const firstDay = state.history[index].day - weekLength + 1;
  return state.history.slice(Math.max(0, index - weekLength + 1), index + 1).filter(row => row.day >= firstDay);
}

export function ranking(state) {
  const records = weekRecords(state), last = records.at(-1);
  const self = {key:'self', name:'나', me:true};
  const peers = rivals(records.length, records.map(row => row.day));
  if (!last) {
    return [self,...peers].map(person => ({...person, rank:null, tied:false, profit:null, assets:null, debt:null}));
  }
  const startingCapital = openingCapital(state);
  const people = [
    {...self, profit:records.reduce((sum,row) => sum + row.gains, 0), assets:closingNetAssets(state,last),
      debt:(last.credit?.total ?? 0) + (last.loanDesk?.total ?? 0)},
    ...peers.map(person => ({...person, assets:startingCapital + person.profit, debt:0})),
  ].sort((a,b) => b.profit - a.profit);
  return people.map(person => ({
    ...person,
    startingCapital,
    rank:people.findIndex(p => p.profit === person.profit) + 1,
    tied:people.some(p => p.key !== person.key && p.profit === person.profit)
  }));
}

export function muralRoster(state) {
  return [...ranking(state),...roomObservers()];
}

export function findFriendProfile(state,key) {
  return muralRoster(state).find(person=>person.key===key);
}
