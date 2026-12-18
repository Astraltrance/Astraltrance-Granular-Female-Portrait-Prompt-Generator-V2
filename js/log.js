/**
 * Prompt log, newest first, persisted in storage and capped at `max`.
 * Entry = { id: string, text: string, ts: number, batchId: string|null }.
 * Storage failures (corrupt JSON, quota, private mode) never throw: the log lives on in memory.
 */
export function createLog(storage, { key = 'reactor.log', max = 1000 } = {}) {
  let entries = read();
  let seq = 0;

  function read() {
    try {
      const v = JSON.parse(storage.getItem(key) || '[]');
      return Array.isArray(v) ? v.filter((e) => e && typeof e.text === 'string' && typeof e.id === 'string') : [];
    } catch { return []; }
  }
  function write() {
    try { storage.setItem(key, JSON.stringify(entries)); } catch { /* memory only */ }
  }
  function make(text, batchId) {
    const ts = Date.now();
    seq += 1;
    return { id: `${ts.toString(36)}-${seq}-${Math.random().toString(36).slice(2, 7)}`, text, ts, batchId: batchId ?? null };
  }
  function push(list) {
    entries = [...list.reverse(), ...entries].slice(0, max);
    write();
  }

  return {
    add(text, { batchId } = {}) { const e = make(text, batchId); push([e]); return e; },
    addMany(texts, batchId) { const made = texts.map((t) => make(t, batchId)); push([...made]); return made; },
    list: () => entries.slice(),
    get: (id) => entries.find((e) => e.id === id),
    lastBatch() {
      const b = entries[0]?.batchId;
      if (!b) return [];
      const out = [];
      for (const e of entries) { if (e.batchId !== b) break; out.push(e); }
      return out.reverse();
    },
    clear() { entries = []; write(); },
  };
}
