export const feverCombo = 50;
export const feverSeconds = 10;
export const feverRechargeHits = 200;

export function savedFeverCharge(shifts, pending = [], capacity = feverRechargeHits) {
  let rows = shifts;
  if (pending.length) {
    const saved = new Set(shifts.map(shift => shift.id));
    rows = shifts.concat(pending.filter(shift => !saved.has(shift.id))).sort((a,b) => a.time-b.time);
  }
  let charge = 0;
  // Fold from the last use of the battery. Old receipts started with a full battery.
  for (let i = rows.length-1; i >= 0; i--) {
    const fever = rows[i].fever;
    if (!fever) continue;
    charge = Math.min(capacity,charge+fever.recharge);
    if (fever.spent || charge === capacity) return charge;
  }
  return capacity;
}
