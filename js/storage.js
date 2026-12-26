// Local storage for the whole app state (IndexedDB, one record). v0.10.1 makes every write safe against stale windows.
// - Every write is one transaction that compares what the window last saw with what is stored, and refuses to overwrite newer data.
// - Before a write, a copy of what was stored is kept (rolling, newest first): after a destructive change, or when the last copy is old.
const name = 'orquestrador-v01', SNAP = 'snap:', KEEP = 8, EVERY = 10 * 60 * 1000;
export class StaleError extends Error { constructor() { super('Os dados foram alterados em outra janela do aplicativo.'); this.name = 'StaleError'; } }
export const KEYS = ['demands', 'projects', 'models', 'experiences'];
export const isEmpty = d => !d || !KEYS.some(k => d[k]?.length);
export const counts = d => Object.fromEntries(KEYS.map(k => [k, d?.[k]?.length || 0]));
const json = d => d === undefined ? '' : JSON.stringify(d);

export function database() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('state');
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); resolve(r.result); };
    r.onerror = () => reject(r.error);
  });
}
// What the window needs to remember about the stored state: the data and the revision it was read at.
export async function loadWithRev() {
  const db = await database();
  return new Promise((resolve, reject) => {
    const t = db.transaction('state'), s = t.objectStore('state'), a = s.get('main'), b = s.get('rev');
    t.oncomplete = () => { db.close(); resolve({ data: a.result, rev: b.result ?? 0 }); };
    t.onerror = t.onabort = () => { db.close(); reject(t.error); };
  });
}
export const load = async () => (await loadWithRev()).data;

// expected = { rev, json }: the revision and the exact JSON this window believes is stored.
// opts.snapshot forces a copy of the stored state before it is replaced (use it for anything that removes data).
export async function save(data, expected, opts = {}) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const t = db.transaction('state', 'readwrite'), s = t.objectStore('state');
    const a = s.get('main'), b = s.get('rev'), k = s.getAllKeys();
    let n = 0, newRev = 0, fail = null;
    const go = () => {
      if (++n < 3) return;
      const cur = a.result, rev = b.result ?? 0;
      if (expected && (rev !== expected.rev || json(cur) !== expected.json)) { fail = new StaleError(); t.abort(); return; }
      const snaps = k.result.filter(x => String(x).startsWith(SNAP)).sort().reverse(), latest = snaps[0] ? Number(String(snaps[0]).slice(SNAP.length)) : 0;
      if (!isEmpty(cur) && (opts.snapshot || Date.now() - latest > EVERY)) {
        s.put({ at: Date.now(), reason: opts.snapshot ? 'before-change' : 'periodic', data: cur }, SNAP + Date.now());
        for (const old of snaps.slice(KEEP - 1)) s.delete(old);
      }
      newRev = rev + 1; s.put(data, 'main'); s.put(newRev, 'rev');
    };
    for (const q of [a, b, k]) q.onsuccess = go;
    t.oncomplete = () => { db.close(); resolve({ rev: newRev, json: json(data) }); };
    t.onabort = t.onerror = () => { db.close(); reject(fail || t.error); };
  });
}

export async function listSnapshots() {
  const db = await database();
  return new Promise((resolve, reject) => {
    const t = db.transaction('state'), s = t.objectStore('state'), k = s.getAllKeys(), out = [];
    k.onsuccess = () => { for (const key of k.result.filter(x => String(x).startsWith(SNAP)).sort().reverse()) { const q = s.get(key); q.onsuccess = () => out.push({ key, at: q.result.at, reason: q.result.reason, counts: counts(q.result.data) }); } };
    t.oncomplete = () => { db.close(); resolve(out); };
    t.onerror = t.onabort = () => { db.close(); reject(t.error); };
  });
}
export async function readSnapshot(key) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const t = db.transaction('state'), q = t.objectStore('state').get(key);
    t.oncomplete = () => { db.close(); resolve(q.result?.data); };
    t.onerror = t.onabort = () => { db.close(); reject(t.error); };
  });
}
// A copy of the current state when the last one is old: called once when the app opens, so a bad session cannot erase the only copy.
export async function ensureSnapshot(data) {
  if (isEmpty(data)) return false;
  const db = await database();
  return new Promise((resolve, reject) => {
    const t = db.transaction('state', 'readwrite'), s = t.objectStore('state'), k = s.getAllKeys();
    let made = false;
    k.onsuccess = () => {
      const snaps = k.result.filter(x => String(x).startsWith(SNAP)).sort().reverse(), latest = snaps[0] ? Number(String(snaps[0]).slice(SNAP.length)) : 0;
      if (Date.now() - latest <= EVERY) return;
      s.put({ at: Date.now(), reason: 'on-open', data }, SNAP + Date.now()); made = true;
      for (const old of snaps.slice(KEEP - 1)) s.delete(old);
    };
    t.oncomplete = () => { db.close(); resolve(made); };
    t.onerror = t.onabort = () => { db.close(); reject(t.error); };
  });
}
