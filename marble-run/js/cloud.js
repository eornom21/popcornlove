// Who is playing, and keeping that person's boards and painted marbles the same on every phone and computer they use.
// Everything is saved on the device first (localStorage, `ar.` names) and goes up when it can, so the game works with
// no signal. The store is marble-run/_build/cloud/worker.js; read its header for the rules.
const API = window.__arApi || 'https://marble-maze.natemonroe21.workers.dev';
export const get = (k, d) => { try { const v = localStorage.getItem('ar.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
export const set = (k, v) => { try { localStorage.setItem('ar.' + k, JSON.stringify(v)); } catch (e) {} };
const drop = k => { try { localStorage.removeItem('ar.' + k); } catch (e) {} };
const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(x => (x % 36).toString(36)).join(''); };
export const newId = c => c + Date.now().toString(36) + rnd(4);
// changed(what): the lists on this device were brought up to date. swapped(old, id): a board became a second copy. locked(): the code no longer works
export const C = { off: false, busy: false, again: false, changed() {}, swapped() {}, locked() {}, full() {} };
export const who = () => get('who', '');
export const signedIn = () => !!(get('code', '') && who());
const dev = () => { let d = get('dev', ''); if (!d) set('dev', d = 'd' + rnd(11)); return d; };
async function post(path, body, keep) { const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: !!keep }); let j = {}; try { j = await r.json(); } catch (e) {} return { status: r.status, ...j }; }
export const hello = (code, name) => post('/hello', { code, name });

export function signIn(code, name) { // boards already on this device become this person's
  set('code', code); set('who', name); drop('times'); const d = {}; for (const r of get('boards', [])) d[r.id] = 1; set('dirty', d); const m = {}; for (const r of get('mine', [])) m[r.id] = 1; set('mdirty', m); return sync(); }
export const waiting = () => Object.keys(get('dirty', {})).length + Object.keys(get('gone', {})).length + Object.keys(get('mdirty', {})).length + Object.keys(get('mgone', {})).length;
export function signOut() { ['who', 'boards', 'mine', 'dirty', 'gone', 'keep', 'mdirty', 'mgone', 'times', 'players', 'shelf'].forEach(drop); }

let timer = 0; const soon = (ms = 2500) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
export function touch(id) { const d = get('dirty', {}); d[id] = 1; set('dirty', d); soon(); }
export function gone(rec) { const d = get('dirty', {}), g = get('gone', {}); if (rec.u || d[rec.id]) g[rec.id] = rec.u || 1; delete d[rec.id]; set('dirty', d); set('gone', g); soon(300); }
// gone from this person's own boards, left on everyone's shelf. Its last words go up first, in case they had not yet
export function goneKeep(rec) { const k = get('keep', {}); k[rec.id] = { n: rec.name, p: rec.p, u: rec.u || 0 }; set('keep', k); const d = get('dirty', {}); d[rec.id] = 1; set('dirty', d); gone(rec); }
export function touchMarble(id) { const d = get('mdirty', {}); d[id] = 1; set('mdirty', d); soon(); }
export function goneMarble(id) { const d = get('mdirty', {}), g = get('mgone', {}); delete d[id]; g[id] = 1; set('mdirty', d); set('mgone', g); soon(300); }
export function addTime(id, p, w, s) { const t = get('times', []); t.push({ id, p, w, s }); set('times', t.slice(-30)); soon(300); }

const sig = r => JSON.stringify([r.name, r.p, r.s ? 1 : 0]);
export async function sync(keep) {
  if (!signedIn()) return false; if (C.busy) { C.again = true; return false; } C.busy = true; clearTimeout(timer); const me = who();
  const L = get('boards', []), D = get('dirty', {}), X = get('gone', {}), M = get('mine', []), MD = get('mdirty', {}), MX = get('mgone', {}), T = get('times', []), sent = {}, msent = {}, b = [], m = [], have = {};
  for (const r of L) if (D[r.id]) { sent[r.id] = sig(r); b.push({ id: r.id, n: r.name, p: r.p, s: r.s ? 1 : 0, u: r.u || 0 }); }
  const K = get('keep', {}); for (const id in X) { if (K[id]) b.push({ id, n: K[id].n, p: K[id].p, s: 1, u: K[id].u }); b.push({ id, d: 1, u: X[id], ...(K[id] ? { k: 1 } : {}) }); }
  for (const r of M) { if (MD[r.id]) { msent[r.id] = r.t; m.push({ id: r.id, n: r.name, d: r.d, t: r.t }); } have[r.id] = r.t; }
  for (const id in MX) m.push({ id, d: 0 });
  let r; try { r = await post('/sync', { code: get('code', ''), name: me, dev: dev(), b: b.slice(0, 80), m, t: T, have }, keep === true); } catch (e) { r = { status: 0 }; }
  C.busy = false; if (who() !== me) return false; // somebody else sat down meanwhile
  if (r.status === 403) { drop('code'); C.locked(); return false; }
  const was = C.off; C.off = !r.ok; if (!r.ok) { if (was !== C.off) C.changed('state'); soon(30000); return false; }
  // what this device holds now (it may have been worked on while the answer was on its way)
  const now = get('boards', []), d = get('dirty', {}), x = get('gone', {}), cf = new Set(r.cf || []), old = JSON.stringify([now, get('shelf', []), get('mine', [])]);
  const kp = get('keep', {}); for (const id in X) if (x[id] === X[id]) { delete x[id]; delete kp[id]; } set('keep', kp);
  const byId = new Map(now.map(q => [q.id, q])), extra = [];
  for (const id of cf) { const q = byId.get(id); if (!q) continue; const n = { ...q, id: newId('r'), name: (q.name.slice(0, 24) + ' (2)'), u: 0, s: 0, best: 0, by: '' }; delete d[id]; byId.delete(id); d[n.id] = 1; extra.push(n); C.swapped(id, n.id); }
  for (const id in sent) { const q = byId.get(id); if (q && d[id] && sig(q) === sent[id] && !(r.full || []).includes(id)) delete d[id]; }
  const out = [], seen = new Set();
  for (const q of r.boards) { seen.add(q.id); if (x[q.id]) continue; const mine = byId.get(q.id), up = { id: q.id, name: q.n, p: q.p, s: q.s ? 1 : 0, u: q.u, best: q.b || 0, by: q.w || '' }; out.push(d[q.id] && mine ? { ...mine, u: q.u } : up); }
  const fresh = now.filter(q => byId.has(q.id) && !seen.has(q.id) && d[q.id]);
  set('boards', [...extra, ...fresh, ...out]); set('dirty', d); set('gone', x); set('shelf', r.shelf || []); set('times', get('times', []).filter(q => !T.some(z => z.id === q.id && z.s === q.s && z.w === q.w)));
  const mn = get('mine', []), md = get('mdirty', {}), mx = get('mgone', {}); for (const id in MX) delete mx[id]; for (const id in msent) { const q = mn.find(z => z.id === id); if (!q || q.t === msent[id]) delete md[id]; }
  const mo = []; for (const q of r.marbles) { if (mx[q.id]) continue; const l = mn.find(z => z.id === q.id); if (l && md[q.id]) mo.push(l); else if (q.d) mo.push({ id: q.id, name: q.n, d: q.d, t: q.t }); else if (l) mo.push({ ...l, name: q.n }); } for (const q of mn) if (!r.marbles.some(z => z.id === q.id) && (md[q.id] || (r.full || []).includes(q.id))) mo.push(q);
  set('mine', mo); set('mdirty', md); set('mgone', mx); if ((r.full || []).length) C.full();
  if (was || old !== JSON.stringify([get('boards', []), get('shelf', []), get('mine', [])])) C.changed('lists');
  if (C.again || Object.keys(d).length && !(r.full || []).length) { C.again = false; soon(400); } return true;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); else if (waiting() && JSON.stringify(get('mdirty', {})) === '{}') sync(true); });
window.addEventListener('online', () => sync());
