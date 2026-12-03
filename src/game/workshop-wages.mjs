import {feverRechargeHits} from './rhythm/fever.js';
import {subcontractPay} from './workshop-investment.mjs';

const count = value => Number.isSafeInteger(value) && value >= 0;
const scoreFields = ['perfect', 'good', 'pass', 'miss', 'stray', 'maxCombo'];

function validReceipt(row) {
  const fever = row?.fever;
  return typeof row?.id === 'string' && row.id.length > 0 &&
    typeof row.chartId === 'string' && row.chartId.length > 0 &&
    Number.isSafeInteger(row.time) && row.time > 0 && row.time <= 8.64e15 &&
    count(row.pay) && count(row.accuracy) && row.accuracy <= 100 &&
    typeof row.endedEarly === 'boolean' &&
    scoreFields.every(key => row[key] === undefined || count(row[key])) &&
    (fever === undefined || typeof fever?.spent === 'boolean' && count(fever.recharge) && fever.recharge <= feverRechargeHits);
}

export function validWorkshopSave(state) {
  if (state.workshopShifts === undefined) return true;
  const ids = new Set();
  return Array.isArray(state.workshopShifts) && state.workshopShifts.every((row, i, rows) => {
    if (!validReceipt(row) || !Number.isSafeInteger(row.day) || row.day > state.day ||
        (i > 0 && row.day < rows[i - 1].day) || ids.has(row.id)) return false;
    ids.add(row.id);
    return true;
  });
}

export function workshopWages(state, day = state.day) {
  let pay = subcontractPay(state, day);
  const rows = state.workshopShifts ?? [];
  for (let i = rows.length - 1; i >= 0 && rows[i].day >= day; i--) {
    if (rows[i].day === day) pay += rows[i].pay;
  }
  return pay;
}

// The caller holds the game save lock. A round earns wages when completed or
// stopped early; only the day's payroll settlement credits the cash balance.
export function recordWorkshopShift(state, receipt) {
  if (!validReceipt(receipt)) return false;
  const {id, time, chartId, pay, accuracy, endedEarly} = receipt;
  const saved = state.workshopShifts?.find(row => row.id === id);
  if (saved) return saved.chartId === chartId && saved.pay === pay;
  if (state.phase !== 'open' || !Number.isSafeInteger(workshopWages(state) + pay)) return false;
  const row = {id, day: state.day, time, chartId, pay, accuracy, endedEarly};
  for (const key of scoreFields) {
    if (receipt[key] !== undefined) row[key] = receipt[key];
  }
  if (receipt.fever) row.fever = {spent:receipt.fever.spent,recharge:receipt.fever.recharge};
  state.workshopShifts = [...(state.workshopShifts ?? []), row];
  return true;
}
