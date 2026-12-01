// A tab can close between playing a round and the main save acquiring its lock.
// Keep only undelivered receipts here. The home save owns the work history.
const fallback = new Map();
const inFlight = new Map();

export function pendingShifts(scope, deliver, getShifts, onChange = () => {}) {
  const prefix = 'stall-street:workshop:pending:' + encodeURIComponent(scope) + ':';
  const pending = new Map();

  function collect(storage) {
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (!key?.startsWith(prefix)) continue;
      try {
        const record = JSON.parse(storage.getItem(key));
        if (key === prefix + record.id) pending.set(record.id,record);
      } catch {}
    }
  }
  try { collect(localStorage); } catch {}
  try { collect(sessionStorage); } catch {}
  for (const [key,record] of fallback) {
    if (key.startsWith(prefix)) pending.set(record.id,record);
  }

  async function flush() {
    await Promise.all([...pending.values()].map(async record => {
      const key = prefix + record.id;
      let request = inFlight.get(key);
      if (!request) {
        request = Promise.resolve().then(() =>
          getShifts().some(shift => shift.id === record.id) || deliver(record)
        ).catch(() => false);
        inFlight.set(key,request);
      }
      const saved = await request;
      if (inFlight.get(key) === request) inFlight.delete(key);
      if (saved) {
        pending.delete(record.id);
        fallback.delete(key);
        try { localStorage.removeItem(key); } catch {}
        try { sessionStorage.removeItem(key); } catch {}
      }
    }));
    onChange();
  }

  return {
    get waiting() { return pending.size; },
    get sending() { return [...pending.keys()].some(id => inFlight.has(prefix + id)); },
    get receipts() { return [...pending.values()]; },
    add(record) {
      pending.set(record.id,record);
      const key = prefix + record.id;
      fallback.set(key,record);
      const serialized = JSON.stringify(record);
      try { localStorage.setItem(key,serialized); }
      catch { try { sessionStorage.setItem(key,serialized); } catch {} }
      void flush();
    },
    flush,
  };
}
