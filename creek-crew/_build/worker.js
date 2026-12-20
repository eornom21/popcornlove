// Tuesday Crew (working name Creek Crew until 12/19; the Worker and folder keep that name): a private workout and self-care app for four friends. This service keeps the crew's
// shared copy (check-ins, kind words, self-care posts, goals, nudges), their check-in photos, and
// sends the alerts each phone asked for. Built from monroe-holidays/_build/worker.js (Dec 2026);
// read that file's notes in the repo CLAUDE.md for why each rule is here.
//
// Deployed as the Cloudflare Worker `creek-crew` (https://creek-crew.natemonroe21.workers.dev)
// with one KV binding named KV. To change it: paste this file into the Worker's dashboard editor,
// put the real hash back in CODE_SHA256, and deploy.
//
// The crew code is not stored anywhere in this file or in KV. The deployed copy holds only the
// code's SHA-256; this repo copy keeps a placeholder on purpose, because the repo is public.
// Every request carries the code in its body (never in the address), and nothing is answered
// without it. The Worker also hands out the app's own files (see `site` below).
const CODE_SHA256 = 'SET_IN_THE_DEPLOYED_WORKER_ONLY';

const ORIGINS = ['https://creek-crew.natemonroe21.workers.dev', 'https://popcornlove.net'];
const MAX_BODY = 400000;     // bytes of JSON a phone may send
const MAX_KEYS = 4000;       // entries in the shared copy
const MAX_KEY = 90;          // characters in one entry's name
const MAX_VAL = 1500;        // characters in one entry's value, as JSON
const SKEW = 5 * 60 * 1000;  // a phone's clock may run this far ahead
// Play (snowballs, peeker catches, scanner findings). The account is on the Workers Paid plan (1 million
// saves a month included), so there is no daily allowance to protect; PLAY_STOP is only a guard against a
// page that has gone wrong and saves without end (as two devices did before v19). Past it, a sync that
// changes nothing but play is answered without saving; phones keep their entries and send them again.
const PLAY = /^(zz:)/;   // nothing here is play; kept so the rules below read the same as the holiday app's
const PLAY_STOP = 5000;

// The album. A photo is two KV entries: `af:<id>` (the picture) and `at:<id>` (a small preview,
// whose metadata says who added it and when). The album's list is simply the `at:` entries.
const ALB_FULL = 900 * 1024;
const ALB_THUMB = 90 * 1024;
const ALB_META = 700;
const ALB_TOTAL = 600;
const ALB_DAY = 150;           // photos a day (a guard against a runaway upload, not a budget)
const ALB_FRESH = 20 * 1000;

function cors(req) {
  const o = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}
function reply(req, obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, cors(req))
  });
}
async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
}
// Spaces, dashes and capitals in the typed code don't matter.
function norm(code) { return String(code || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
// A right code is always taken. After a dozen wrong ones from one address in 15 minutes, each further
// wrong one waits two seconds for its answer (kept in this copy of the service's memory only).
const BAD = new Map();
async function okCode(code, req) {
  if ((await sha256(norm(code))) === CODE_SHA256) return true;
  if (req) {
    const ip = req.headers.get('CF-Connecting-IP') || '?', now = Date.now(), b = BAD.get(ip);
    if (!b || now - b.t > 900000) BAD.set(ip, { n: 1, t: now }); else b.n++;
    if (BAD.size > 5000) BAD.clear();
    if (b && b.n > 12) await new Promise(r => setTimeout(r, 2000));
  }
  return false;
}

// ============================================================================================
// The shared copy. One KV entry ("state") holds every shared thing as   key: [value, t, a]
//   t  when it was last changed, in THIS service's time. A phone's own clock is never trusted:
//      a phone says how long ago it made a change, and that is taken off the time here.
//   a  when this service last took a change to it. Phones ask "what is new since <a>?".
// Pages from v21 on send only what they changed (body.v === 2) and get back only what is new to
// them. Pages from v20 and before send and receive the whole copy (merge1 below); they reload
// themselves onto the new page within seconds of being opened, so that path is short-lived.
// '~m' is this service's own notes (see meta) and is never sent to a phone.
//
// KV cannot change one entry of the copy by itself: every save reads the whole copy, changes it
// and writes it back, and two saves in the same moment can cross (the second one puts back a copy
// that lacks the first one's change). Three things make that harmless: a phone keeps sending a
// change for 90 seconds after it was taken, "new since" reaches back OVERLAP, and every answer
// carries a count and a sum the phone checks its own copy against (a mismatch asks for the lot).
// ============================================================================================
const GROW = /^(zz:)/;   // counts that only go up: the larger number wins, whoever sent it
const MAX_AGE = 30 * 86400000;      // a change made longer ago than this is treated as this old
const OVERLAP = 15000;              // "new since" reaches this far back
const TOMB = 30 * 86400000;         // a removed thing is remembered this long, then forgotten
const MOD = 1000000007;

function canon(v) {   // the same value always reads the same, whatever order its names were stored in
  if (!v || typeof v !== 'object' || Array.isArray(v)) return JSON.stringify(v);
  const o = {}; for (const k of Object.keys(v).sort()) o[k] = v[k];
  return JSON.stringify(o);
}
function larger(a, b) {
  if (!a || typeof a !== 'object') return b;
  if (!b || typeof b !== 'object') return a;
  const m = Object.assign({}, a);
  for (const k in b) if (!(k in m) || (typeof b[k] === 'number' && typeof m[k] === 'number' && b[k] > m[k])) m[k] = b[k];
  const o = {}; for (const k of Object.keys(m).sort()) o[k] = m[k];
  return o;
}
function cleanName(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24); }
const okDev = d => typeof d === 'string' && /^[a-z0-9]{6,24}$/.test(d);
function okKey(k) {
  if (typeof k !== 'string' || !k || k[0] === '~' || k.length > MAX_KEY || /[\u0000-\u001f<>]/.test(k)) return false;
  // list items and claims carry a plain id and nothing that a page could read as markup
  if (/^[wc]:/.test(k) && !/^[wc]:[a-z0-9]{4,24}$/.test(k)) return false;
  return true;
}
function okShape(v) {
  const t = typeof v;
  return (v === null || t === 'boolean' || t === 'number' || t === 'string' || (t === 'object' && !Array.isArray(v))) && JSON.stringify(v).length <= MAX_VAL;
}
const httpsOrEmpty = s => s == null || s === '' || (typeof s === 'string' && s.length <= 700 && /^https:\/\/[^\s<>"'`]+$/.test(s));
function okVal(k, v) {   // what a page from v21 on may send
  if (!okShape(v)) return false;
  if (v === null) return true;
  if (k[0] === 'w' && k[1] === ':') return typeof v === 'object' && httpsOrEmpty(v.u) && httpsOrEmpty(v.i) && ['o', 'n', 'x', 'a'].every(f => v[f] == null || typeof v[f] === 'string');
  if (k[0] === 'c' && k[1] === ':') return typeof v === 'object' && typeof v.b === 'string' && v.b.length > 0 && v.b.length <= 24;
  return true;
}
// This service's notes: a = the last arrival stamp given out; day, n = how many saves today;
// dev = which names each device has been used as (claims on those people's lists are never sent to it).
function meta(state) {
  const m = state['~m'] && typeof state['~m'] === 'object' && !Array.isArray(state['~m']) ? state['~m'] : {};
  if (typeof m.a !== 'number') m.a = 0;
  if (typeof m.n !== 'number') m.n = 0;
  if (!m.dev || typeof m.dev !== 'object') m.dev = {};
  if (!m.day && state['~day'] && state['~day'][0]) { m.day = state['~day'][0].d; m.n = state['~day'][0].n | 0; }   // where the day's count used to live
  delete state['~day'];
  state['~m'] = m;
  return m;
}
function stampNext(m, now) { m.a = Math.max(now, m.a + 1); return m.a; }
function countDay(m, now) { const d = new Date(now).toISOString().slice(0, 10); if (m.day !== d) { m.day = d; m.n = 0; } return m; }
function size(state) { let n = 0; for (const k in state) if (k[0] !== '~') n++; return n; }

// A page from v21 on: body = { v: 2, code, dev, who, since, ch: [[key, value, how long ago in ms], ...] }.
// Each change gets an answer: ok, same (already had exactly that), taken (someone else is getting it),
// older (someone changed it more recently), bad (not something this service keeps), full (no room).
export function apply2(state, body, now) {
  const m = meta(state);
  const who = cleanName(body.who), dev = okDev(body.dev) ? body.dev : '';
  let changed = false, other = false;
  if (dev && who) {
    const names = Array.isArray(m.dev[dev]) ? m.dev[dev] : (m.dev[dev] = []);
    if (!names.includes(who)) { names.push(who); if (names.length > 8) names.shift(); changed = true; other = true; }
  }
  const res = {}, fresh = [];
  let n = size(state);
  const list = Array.isArray(body.ch) ? body.ch.slice(0, 500) : [];
  for (const c of list) {
    if (!Array.isArray(c) || typeof c[0] !== 'string') continue;
    const k = c[0], v = c[1] === undefined ? null : c[1];
    if (!okKey(k)) { res[k.slice(0, MAX_KEY)] = 'bad'; continue; }
    if (!okVal(k, v)) { res[k] = 'bad'; continue; }
    const cur = state[k];
    if (cur && canon(cur[0]) === canon(v)) { res[k] = 'same'; continue; }   // the same thing sent twice is never a change
    if (!cur && n >= MAX_KEYS) { res[k] = 'full'; continue; }
    const age = Math.min(MAX_AGE, Math.max(0, +c[2] || 0));
    let nv = v, t = Math.floor(now - age);
    if (GROW.test(k)) {
      nv = larger(cur ? cur[0] : null, v);
      if (cur && canon(nv) === canon(cur[0])) { res[k] = 'same'; continue; }
      t = now;
    } else if (k[0] === 'c' && k[1] === ':') {
      // "I'm getting this": the first one to reach the family's copy has it, and only that person can undo it
      const has = cur && cur[0] && cur[0].b;
      if (v) {
        if (who && v.b !== who) { res[k] = 'bad'; continue; }
        if (has && has !== v.b) { res[k] = 'taken'; continue; }
      } else if (has && who && has !== who) { res[k] = 'taken'; continue; }
      t = now;
    } else if (cur && t < cur[1]) { res[k] = 'older'; continue; }
    if (!cur) n++;
    if (PUSHY.test(k)) fresh.push([k, nv, cur ? cur[0] : null]);
    state[k] = [nv, cur ? Math.max(t, cur[1]) : t, stampNext(m, now)];
    res[k] = 'ok'; changed = true;
    if (!PLAY.test(k)) other = true;
  }
  return { res, changed, play: changed && !other, fresh };
}
function hiddenFrom(state, m, dev) {
  const names = dev && Array.isArray(m.dev[dev]) ? m.dev[dev] : [];
  if (!names.length) return () => false;
  return k => {
    if (k[0] !== 'c' || k[1] !== ':') return false;
    const it = state['w:' + k.slice(2)], o = it && it[0] && it[0].o;
    return !!o && names.includes(o);
  };
}
// What one device is sent: everything it may see that is new to it (or all of it), with a count
// and a sum of the arrival stamps of everything it should now hold.
export function view2(state, body, now) {
  const m = meta(state), dev = okDev(body.dev) ? body.dev : '', hide = hiddenFrom(state, m, dev);
  const since = +body.since > 0 && body.full !== true ? +body.since : 0;
  const ents = {};
  let n = 0, sum = 0;
  for (const k in state) {
    if (k[0] === '~' || hide(k)) continue;
    const e = state[k], a = +e[2] || 0;
    n++; sum = (sum + a % MOD) % MOD;
    if (!since || a > since - OVERLAP) ents[k] = [e[0], e[1], a];
  }
  const out = { v: 2, now, a: m.a || 1, n, sum, ents };   // 1, not 0, for an empty copy: 0 means "send me everything"
  if (!since) out.full = true;
  return out;
}
// A page from v20 or before: the whole copy with the phone's own times, as [value, time].
export function merge1(state, incoming, now) {
  const m = meta(state);
  let changed = false, other = false, n = size(state);
  for (const k in incoming) {
    const e = incoming[k];
    if (!okKey(k) || !Array.isArray(e) || e.length < 2 || typeof e[1] !== 'number' || !isFinite(e[1]) || e[1] < 0 || !okShape(e[0])) continue;
    const cur = state[k], t = Math.min(Math.floor(e[1]), now);
    if (cur && canon(cur[0]) === canon(e[0])) continue;                    // the same thing again is never a change
    if (!cur && n >= MAX_KEYS) continue;
    let nv = e[0];
    if (GROW.test(k)) { nv = larger(cur ? cur[0] : null, e[0]); if (cur && canon(nv) === canon(cur[0])) continue; }
    else if (k[0] === 'c' && k[1] === ':' && cur && cur[0] && cur[0].b && e[0] && e[0].b && e[0].b !== cur[0].b) continue;   // the first claim stands
    else if (cur && t <= cur[1]) continue;
    if (!cur) n++;
    state[k] = [nv, cur ? Math.max(t, cur[1]) : t, stampNext(m, now)];
    changed = true;
    if (!PLAY.test(k)) other = true;
  }
  return { changed, play: changed && !other };
}
function prune(state, now) {
  for (const k in state) { if (k[0] === '~') continue; const e = state[k]; if (e[0] === null && Math.max(+e[1] || 0, +e[2] || 0) < now - TOMB) delete state[k]; }
}
async function loadState(env) { const s = await env.KV.get('state', 'json'); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; }
const pause = ms => new Promise(r => setTimeout(r, ms));

async function sync(req, env, ctx) {
  const text = await req.text();
  if (text.length > MAX_BODY) return reply(req, { error: 'too big' }, 413);
  let body;
  try { body = JSON.parse(text); } catch (e) { return reply(req, { error: 'bad request' }, 400); }
  if (!body || typeof body !== 'object') return reply(req, { error: 'bad request' }, 400);
  if (!(await okCode(body.code, req))) return reply(req, { error: 'wrong code' }, 403);
  const v2 = body.v === 2;
  const incoming = !v2 && body.state && typeof body.state === 'object' && !Array.isArray(body.state) ? body.state : {};
  let state, r, saved = true, rest = false, now = Date.now();
  // KV takes one save a second to the same entry: if a save is refused, wait a moment and do it over once.
  for (let attempt = 0; attempt < 2; attempt++) {
    state = await loadState(env);
    r = v2 ? apply2(state, body, now) : merge1(state, incoming, now);
    if (!r.changed) { saved = true; break; }
    const m = countDay(meta(state), now);
    if (r.play && m.n >= PLAY_STOP) { saved = false; rest = true; break; }
    m.n++;
    prune(state, now);
    try { await env.KV.put('state', JSON.stringify(state)); saved = true; break; }
    catch (e) { saved = false; if (attempt === 0) { await pause(1100 + Math.random() * 600); now = Date.now(); } }
  }
  if (!saved) state = await loadState(env);      // answer with what is really kept
  if (saved && r.fresh && r.fresh.length) later(ctx, pushForChanges(env, r.fresh));
  if (v2) {
    const out = view2(state, body, now);
    out.res = r.res;
    if (!saved) { for (const k in out.res) if (out.res[k] === 'ok') out.res[k] = 'retry'; out.saved = false; if (rest) out.rest = true; }
    const hide = hiddenFrom(state, meta(state), okDev(body.dev) ? body.dev : '');
    for (const k in out.res) {
      const a = out.res[k];
      if ((a === 'ok' || a === 'same') && hide(k)) out.res[k] = 'hid';                      // taken, but this device is not shown it (a claim on the list of someone who has used it)
      else if ((a === 'taken' || a === 'older') && state[k] && !hide(k)) out.ents[k] = [state[k][0], state[k][1], +state[k][2] || 0];   // show the phone what the copy holds instead
    }
    return reply(req, out);
  }
  const out = {};
  for (const k in state) if (k[0] !== '~') out[k] = [state[k][0], state[k][1]];
  return reply(req, saved ? { state: out, now } : rest ? { state: out, now, saved: false, rest: true } : { state: out, now, saved: false });
}

/* ---------- how each phone is doing (the app reports its own health; see /diag in the routes) ---------- */
async function diag(req, env, what) {
  const text = await req.text();
  if (text.length > 3000) return reply(req, { error: 'too big' }, 413);
  let body;
  try { body = JSON.parse(text); } catch (e) { return reply(req, { error: 'bad request' }, 400); }
  if (!body || typeof body !== 'object') return reply(req, { error: 'bad request' }, 400);
  const now = Date.now();
  if (what === 'list' || what === 'forget') {
    if (!(await okCode(body.code, req))) return reply(req, { error: 'wrong code' }, 403);
    if (what === 'forget') {     // let a device see claims again (it was used as someone else by mistake, or for a test)
      const state = await loadState(env), m = meta(state);
      if (!okDev(body.dev) || !m.dev[body.dev]) return reply(req, { ok: false });
      delete m.dev[body.dev];
      await env.KV.put('state', JSON.stringify(state));
      return reply(req, { ok: true });
    }
    const l = await env.KV.list({ prefix: 'dg:' }), out = [];
    for (const k of l.keys.slice(0, 60)) { const v = await env.KV.get(k.name, 'json'); if (v) out.push(Object.assign({ dev: k.name.slice(3) }, v)); }
    const state = await loadState(env), m = meta(state);
    return reply(req, { now, reports: out, copy: { entries: size(state), bytes: JSON.stringify(state).length, savesToday: m.n, day: m.day, devices: m.dev } });
  }
  // a report needs no code (a phone that cannot connect is exactly the one worth hearing from), so it is small, capped and kept two weeks
  if (!okDev(body.dev) || !body.r || typeof body.r !== 'object') return reply(req, { error: 'bad request' }, 400);
  const day = new Date(now).toISOString().slice(0, 10);
  const n = +(await env.KV.get('dgn:' + day)) || 0;
  if (n >= 400) return reply(req, { ok: false });
  await env.KV.put('dg:' + body.dev, JSON.stringify({ t: now, who: cleanName(body.who), r: body.r }), { expirationTtl: 14 * 86400 });
  await env.KV.put('dgn:' + day, String(n + 1), { expirationTtl: 2 * 86400 });
  return reply(req, { ok: true });
}

/* ---------- a store page's name and picture, for a pasted Christmas-list link ---------- */
function unent(s) {
  return String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d))
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\s+/g, ' ').trim();
}
// The page's <meta> tags, found once with a bounded search (a page built to make the old search slow
// could burn two seconds of this service's time), then looked through tag by tag.
function metaTags(html) { return html.match(/<meta\b[^>]{0,1500}>/gi) || []; }
function metaOf(html, names, tags) {
  tags = tags || metaTags(html);
  for (const n of names) {
    const want = n.toLowerCase();
    for (const tag of tags) {
      const key = /(?:property|name)\s*=\s*["']([^"']{1,80})["']/i.exec(tag);
      if (!key || key[1].toLowerCase() !== want) continue;
      const c = /content\s*=\s*"([^"]*)"/i.exec(tag) || /content\s*=\s*'([^']*)'/i.exec(tag);
      if (c && c[1]) return unent(c[1]);
    }
  }
  return '';
}
function money(x) {
  const m = /(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/.exec(String(x || ''));
  if (!m) return 0;
  const v = parseFloat(m[1].replace(/,/g, '') + (m[2] ? '.' + m[2] : ''));
  return v >= 0.5 && v <= 25000 ? Math.round(v * 100) / 100 : 0;
}
// A ballpark price from the page, or 0. Stores mark it up in different ways; people can correct it.
export function pagePrice(html, tags) {
  let m, v = money(metaOf(html, ['product:price:amount', 'og:price:amount'], tags));
  if (!v && (m = /itemprop=["']price["'][^>]{0,200}content=["']\$?([\d,.]+)["']/i.exec(html))) v = money(m[1]);
  if (!v && (m = /class=["'][^"']{0,200}a-offscreen[^"']{0,200}["'][^>]{0,200}>\s*\$\s*([\d,]+\.\d{2})\s*</.exec(html))) v = money(m[1]);
  // the price inside the page's own "offers" note, which is the thing for sale (not shipping, not a related item)
  if (!v && (m = /"offers"\s*:\s*[\[{][^\]]{0,600}?"(?:price|lowPrice)"\s*:\s*"?\$?\s*([\d,]+(?:\.\d{1,2})?)/.exec(html))) v = money(m[1]);
  if (!v) {   // otherwise the "price" that the page states most often; the first one on a page is often shipping
    const seen = {}; let best = 0, bn = 0, re = /"price"\s*:\s*"?\$?\s*([\d,]+(?:\.\d{1,2})?)"?/g, i = 0;
    while ((m = re.exec(html)) && i++ < 200) { const x = money(m[1]); if (!x) continue; seen[x] = (seen[x] || 0) + 1; if (seen[x] > bn) { bn = seen[x]; best = x; } }
    v = best;
  }
  return v;
}
export function pagePeek(html) {
  if (html.length > 400000) html = html.slice(0, 400000);
  const tags = metaTags(html);
  let t = metaOf(html, ['og:title', 'twitter:title', 'title'], tags);
  let m;
  if (!t && (m = /id=["']productTitle["'][^>]*>([^<]+)</i.exec(html))) t = unent(m[1]);
  if (!t && (m = /<title[^>]*>([^<]+)<\/title>/i.exec(html))) t = unent(m[1]);
  t = t.replace(/^Amazon\.com\s*:\s*/i, '').replace(/\s*[|:-]\s*(Amazon\.com|Walmart\.com|The Home Depot|Target)\s*$/i, '').trim();
  if (/^(Amazon\.com|Robot Check|Access Denied|Page Not Found|Just a moment)/i.test(t)) t = '';
  let i = metaOf(html, ['og:image', 'twitter:image'], tags);
  if (!i && (m = /data-old-hires=["'](https:[^"']+)["']/i.exec(html))) i = m[1];
  if (!i && (m = /"hiRes":"(https:[^"]+)"/i.exec(html))) i = m[1];
  if (!/^https:\/\//.test(i) || i.length > 500) i = '';
  return { t: t.slice(0, 140), i, p: pagePrice(html, tags) };
}
async function peek(req) {
  const text = await req.text();
  if (text.length > 3000) return reply(req, { error: 'too big' }, 413);
  let body;
  try { body = JSON.parse(text); } catch (e) { return reply(req, { error: 'bad request' }, 400); }
  if (!body || !(await okCode(body.code, req))) return reply(req, { error: 'wrong code' }, 403);
  let u;
  try { u = new URL(String(body.url || '')); } catch (e) { return reply(req, { error: 'bad link' }, 400); }
  if (!/^https?:$/.test(u.protocol)) return reply(req, { error: 'bad link' }, 400);
  try {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 7000);
    const r = await fetch(u.toString(), {
      redirect: 'follow', signal: ctl.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
        'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'en-US,en;q=0.9'
      }
    });
    if (!r.ok || !/html/i.test(r.headers.get('Content-Type') || '')) { clearTimeout(to); return reply(req, { t: '', i: '' }); }
    // Read only the start of the page: the name and picture are near the top.
    const rd = r.body.getReader(), dec = new TextDecoder();
    let html = '';
    while (html.length < 400000) { const c = await rd.read(); if (c.done) break; html += dec.decode(c.value, { stream: true }); }
    try { rd.cancel(); } catch (e) {}
    clearTimeout(to);
    return reply(req, Object.assign(pagePeek(html), { u: r.url }));
  } catch (e) {
    return reply(req, { t: '', i: '' });
  }
}

/* ---------- the family photo album ---------- */
const okId = id => typeof id === 'string' && /^[a-z0-9]{8,24}$/.test(id);
const isJpeg = u => u.length >= 3 && u[0] === 0xff && u[1] === 0xd8 && u[2] === 0xff;
const dim = n => (typeof n === 'number' && isFinite(n) && n >= 1 && n <= 20000 ? Math.round(n) : 0);
function item(name, md) {
  md = md || {};
  return { id: name.slice(3), t: +md.t || 0, by: String(md.by || '').slice(0, 24), w: dim(md.w), h: dim(md.h) };
}
let albMemo = null;
async function albItems(env, fresh) {
  const now = Date.now();
  if (!fresh && albMemo && now - albMemo.at < ALB_FRESH) return albMemo.items;
  const items = [];
  let cursor;
  for (let page = 0; page < 5; page++) {
    const r = await env.KV.list(cursor ? { prefix: 'at:', cursor } : { prefix: 'at:' });
    for (const k of r.keys) items.push(item(k.name, k.metadata));
    if (r.list_complete || !r.cursor) break;
    cursor = r.cursor;
  }
  items.sort((a, b) => b.t - a.t || (a.id < b.id ? 1 : -1));
  albMemo = { at: now, items };
  return items;
}
async function smallJson(req) {
  const text = await req.text();
  if (text.length > 2000) return null;
  try { const b = JSON.parse(text); return b && typeof b === 'object' ? b : null; } catch (e) { return null; }
}
async function albList(req, env) {
  const body = await smallJson(req);
  if (!body) return reply(req, { error: 'bad request' }, 400);
  if (!(await okCode(body.code, req))) return reply(req, { error: 'wrong code' }, 403);
  const items = await albItems(env, true);
  return reply(req, { items, now: Date.now(), max: ALB_TOTAL });
}
async function albGet(req, env) {
  const body = await smallJson(req);
  if (!body) return reply(req, { error: 'bad request' }, 400);
  if (!(await okCode(body.code, req))) return reply(req, { error: 'wrong code' }, 403);
  if (!okId(body.id)) return reply(req, { error: 'bad request' }, 400);
  const buf = await env.KV.get((body.k === 'f' ? 'af:' : 'at:') + body.id, 'arrayBuffer');
  if (!buf) return reply(req, { error: 'gone' }, 404);
  return new Response(buf, {
    status: 200,
    headers: Object.assign({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' }, cors(req))
  });
}
async function albDel(req, env) {
  const body = await smallJson(req);
  if (!body) return reply(req, { error: 'bad request' }, 400);
  if (!(await okCode(body.code, req))) return reply(req, { error: 'wrong code' }, 403);
  if (!okId(body.id)) return reply(req, { error: 'bad request' }, 400);
  // A photo is taken down by whoever added it, or by Nate or Courtenay. Pages before v21 do not say who is asking.
  const had = (await albItems(env, false)).find(x => x.id === body.id), who = cleanName(body.who);
  if (had && had.by && who && who !== had.by && who !== 'Nate' && who !== 'Courtenay') return reply(req, { error: 'not yours', by: had.by }, 403);
  await env.KV.delete('at:' + body.id);
  await env.KV.delete('af:' + body.id);
  if (albMemo) albMemo.items = albMemo.items.filter(x => x.id !== body.id);
  return reply(req, { ok: true });
}
// One picture arrives as: 4 bytes (length of the details), the details as JSON
// ({code, id, by, w, h}), 4 bytes (length of the preview), the preview, then the picture.
async function albAdd(req, env, ctx) {
  const max = 8 + ALB_META + ALB_THUMB + ALB_FULL;
  if (+(req.headers.get('Content-Length') || 0) > max) return reply(req, { error: 'too big' }, 413);
  const buf = await req.arrayBuffer();
  if (buf.byteLength > max) return reply(req, { error: 'too big' }, 413);
  if (buf.byteLength < 16) return reply(req, { error: 'bad request' }, 400);
  const dv = new DataView(buf);
  const ml = dv.getUint32(0);
  if (ml < 2 || ml > ALB_META || 8 + ml > buf.byteLength) return reply(req, { error: 'bad request' }, 400);
  let meta;
  try { meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, ml))); } catch (e) { meta = null; }
  if (!meta || typeof meta !== 'object') return reply(req, { error: 'bad request' }, 400);
  if (!(await okCode(meta.code, req))) return reply(req, { error: 'wrong code' }, 403);
  const tl = dv.getUint32(4 + ml), ts = 8 + ml, fs = ts + tl, fl = buf.byteLength - fs;
  if (!okId(meta.id) || tl < 100 || tl > ALB_THUMB || fl < 100) return reply(req, { error: 'bad request' }, 400);
  if (fl > ALB_FULL) return reply(req, { error: 'too big' }, 413);
  if (!isJpeg(new Uint8Array(buf, ts, 3)) || !isJpeg(new Uint8Array(buf, fs, 3))) return reply(req, { error: 'not a photo' }, 415);

  const now = Date.now();
  const items = await albItems(env, false);
  const had = items.find(x => x.id === meta.id);
  if (!had) {
    if (items.length >= ALB_TOTAL) return reply(req, { error: 'full', max: ALB_TOTAL }, 429);
    if (items.filter(x => x.t > now - 86400000).length >= ALB_DAY) return reply(req, { error: 'day', max: ALB_DAY }, 429);
  }
  const by = String(meta.by || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24);
  const md = { t: had ? had.t : now, by, w: dim(meta.w), h: dim(meta.h), n: fl };
  await env.KV.put('af:' + meta.id, buf.slice(fs), { metadata: { t: md.t, by } });
  await env.KV.put('at:' + meta.id, buf.slice(ts, fs), { metadata: md });
  const it = item('at:' + meta.id, md);
  if (albMemo) {
    albMemo.items = [it].concat(albMemo.items.filter(x => x.id !== meta.id));
    albMemo.items.sort((a, b) => b.t - a.t || (a.id < b.id ? 1 : -1));
  }
  if (!had) later(ctx, pushPhoto(env, by));
  return reply(req, { ok: true, item: it });
}
async function album(req, env, what, ctx) {
  if (what === 'list') return albList(req, env);
  if (what === 'get') return albGet(req, env);
  if (what === 'add') return albAdd(req, env, ctx);
  if (what === 'del') return albDel(req, env);
  return reply(req, { error: 'not found' }, 404);
}

/* ---------- notifications (v43, Nate: "Do it") ----------
   Web Push to the app on each phone. Nothing here needs a secret typed into the dashboard: the
   first time it is needed the Worker makes its own key pair (VAPID, P-256) and keeps it in KV as
   push:vapid, which no phone can read. Each phone that says yes is kept in push:subs as
   { <device>: { who, sub: {endpoint, keys: {p256dh, auth}}, on: {sb, mb, ph, ev}, t } }.
   What is sent: a snowball that hits you (sb), a new note on the board (mb), new photos at most
   once an hour (ph), and schedule reminders (ev: 8 AM on the day, and an hour before) from
   events.json, which build.py writes from EVENTS in data.js. Since v51 also a Snow Fort Fight challenge
   (ft): a new offer head ft:<caller>|<other>:o tells the other person, and a phone that saved its
   choices before v51 (no ft in its list) counts as wanting it. Payloads are encrypted for each
   phone (RFC 8291, aes128gcm) and signed (RFC 8292); a phone's push service that answers 404
   or 410 has forgotten it, so it is dropped. Never put a list claim or anything private in a
   notification: they show on a locked screen. */
const PUSHY = /^(ci:|cm:|sc:|ng:)/;   // changes that may notify someone (all-time snowball counts, notes, fort fight challenges)
const PUSH_HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const PUSH_KINDS = ['dy', 'ng', 'ci', 'cm', 'sc', 'wk'];   // the one-a-day morning note, nudges, check-ins, kind words on mine, self-care posts, the weekly ones
const PUSH_NEW = {};   // kinds added after phones first saved their choices: on unless the phone said no
const TZ = 'America/Los_Angeles';
const later = (ctx, p) => { if (ctx && ctx.waitUntil) ctx.waitUntil(p.catch(() => {})); else p.catch(() => {}); };
const te = new TextEncoder();
const b64u = b => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const cat = (...a) => { let n = 0; for (const x of a) n += x.length; const o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hmac(key, data) { const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return new Uint8Array(await crypto.subtle.sign('HMAC', k, data)); }

let vapidMemo = null;
export async function vapid(env) {
  if (vapidMemo) return vapidMemo;
  let v = await env.KV.get('push:vapid', 'json');
  if (!v || !v.pub || !v.jwk) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    v = { pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)), jwk: await crypto.subtle.exportKey('jwk', kp.privateKey) };
    await env.KV.put('push:vapid', JSON.stringify(v));
  }
  vapidMemo = { pub: v.pub, key: await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
  return vapidMemo;
}
const jwtMemo = new Map();
async function vapidAuth(env, endpoint, now) {
  const v = await vapid(env), aud = new URL(endpoint).origin, m = jwtMemo.get(aud);
  if (m && m.until > now + 600000) return m.h;
  const exp = Math.floor(now / 1000) + 12 * 3600;
  const head = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))), claims = b64u(te.encode(JSON.stringify({ aud, exp, sub: 'https://monroe-holidays.natemonroe21.workers.dev' })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, te.encode(head + '.' + claims));
  const h = 'vapid t=' + head + '.' + claims + '.' + b64u(sig) + ', k=' + v.pub;
  jwtMemo.set(aud, { h, until: exp * 1000 });
  return h;
}
// RFC 8291: one record, aes128gcm
export async function encrypt(sub, text) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const prkKey = await hmac(auth, shared);
  const ikm = await hmac(prkKey, cat(te.encode('WebPush: info\0'), ua, asPub, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(te.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(te.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const k = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, cat(te.encode(text), new Uint8Array([2]))));
  const head = new Uint8Array(21); head.set(salt, 0); new DataView(head.buffer).setUint32(16, 4096); head[20] = asPub.length;
  return cat(head, asPub, ct);
}
async function send1(env, sub, msg, now) {
  const body = await encrypt(sub, JSON.stringify(msg));
  const r = await fetch(sub.endpoint, { method: 'POST', body, headers: {
    Authorization: await vapidAuth(env, sub.endpoint, now), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
    TTL: String(msg.ttl || 43200), Urgency: 'normal', Topic: String(msg.tag || 'mh').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || 'mh' } });
  return r.status;
}
async function loadSubs(env) { const s = await env.KV.get('push:subs', 'json'); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; }
// send one message to every device that wants this kind, but not to the people in `skip`; only to `to` when given
export async function pushOut(env, kind, msg, opt) {
  opt = opt || {};
  const subs = await loadSubs(env), now = Date.now(), gone = [];
  const jobs = Object.keys(subs).map(async d => {
    const s = subs[d];
    if (!s || !s.sub || !s.on) return;
    if (s.on[kind] === undefined ? !PUSH_NEW[kind] : !s.on[kind]) return;
    if (opt.to && s.who !== opt.to) return;
    if (opt.skip && s.who && opt.skip.includes(s.who)) return;
    try { const st = await send1(env, s.sub, msg, now); if (st === 404 || st === 410) gone.push(d); } catch (e) {}
  });
  await Promise.all(jobs);
  if (gone.length) { const fresh = await loadSubs(env); gone.forEach(d => delete fresh[d]); await env.KV.put('push:subs', JSON.stringify(fresh)); }
  return jobs.length;
}
const short = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const ACTS = { run: 'a run', walk: 'a walk', dogwalk: 'a dog walk', hike: 'a hike', strength: 'a circuit', yoga: 'yoga', spin: 'a ride', pilates: 'Pilates', kickbox: 'kickboxing', other: 'a workout' };
const NUDGES = ['says the couch called. It wants a break from you.', 'says no workout, no espresso martini. She doesn’t make the rules.', 'is not mad, just Diet Coke disappointed.', 'says ten minutes counts. Even on the vibration plate.', 'says this is us. Us is sweating. Where are you?', 'says Biscuit has been holding your sneakers since Tuesday.'];
// What a change in the shared copy tells other phones. Nothing private: these show on a locked screen.
export async function pushForChanges(env, fresh) {
  for (const [k, nv, old] of fresh) {
    if (old || !nv || typeof nv !== 'object') continue;                    // only new things
    const who = cleanName(nv.a);
    if (k.slice(0, 3) === 'ci:') {
      await pushOut(env, 'ci', { title: (who || 'Someone') + ' checked in 💪', body: (who || 'She') + ' logged ' + (ACTS[nv.k] || 'a workout') + (nv.n ? ': ' + short(nv.n, 90) : '. Go cheer her on!'), tag: 'ci', url: '/#feed' }, { skip: who ? [who] : [] });
    } else if (k.slice(0, 3) === 'cm:') {
      const to = cleanName(nv.to); if (!to || to === who) continue;
      await pushOut(env, 'cm', { title: (who || 'Someone') + ' cheered you on', body: short(nv.t, 120), tag: 'cm', url: '/#feed' }, { to });
    } else if (k.slice(0, 3) === 'sc:') {
      await pushOut(env, 'sc', { title: (who || 'Someone') + ' did something for herself 🌿', body: short(nv.t, 120), tag: 'sc', url: '/#care' }, { skip: who ? [who] : [] });
    } else if (k.slice(0, 3) === 'ng:') {
      const to = cleanName(nv.to); if (!to) continue;
      await pushOut(env, 'ng', { title: 'A nudge from ' + (who || 'the crew') + ' 🐾', body: (who || 'Someone') + ' ' + NUDGES[(nv.m | 0) % NUDGES.length], tag: 'ng', url: '/' }, { to });
    }
  }
}
async function pushPhoto() {}   // a check-in's photo rides with the check-in's own alert

/* ---------- schedule reminders (scheduled(), every 15 minutes) ---------- */
// The time an event starts, as an instant: its date and clock time in California.
export function laTime(d, t) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(t || '').trim()); if (!m) return 0;
  let h = +m[1] % 12; if (/pm/i.test(m[3])) h += 12;
  const [y, mo, da] = d.split('-').map(Number), guess = Date.UTC(y, mo - 1, da, h, +m[2]);
  return guess - laOffset(guess);
}
export function laOffset(utc) {   // minutes east of UTC times 60000, for California at that instant
  const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(utc)).forEach(x => { p[x.type] = x.value; });
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(utc / 60000) * 60000;
}
// The two weekly alerts, by California's clock: Sunday 6:00 PM (the recap) and Monday 7:00 AM (the new challenge).
export function dueWeekly(now) {
  const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(now)).forEach(x => { p[x.type] = x.value; });
  const d = p.year + '-' + p.month + '-' + p.day, out = [];
  if (p.weekday === 'Sun') out.push({ key: 'rc:' + d, at: laTime(d, '6:00 PM'), msg: { title: 'The Sunday recap is in 🥂', body: 'See how the crew did this week, and who took the self-care crown.', tag: 'wk', url: '/#recap' } });
  if (p.weekday === 'Mon') out.push({ key: 'mc:' + d, at: laTime(d, '7:00 AM'), msg: { title: 'New week, new mystery challenge', body: 'Open the app to see what Biscuit picked for this week.', tag: 'wk', url: '/' } });
  return out.filter(r => r.at && now >= r.at && now < r.at + 30 * 60000);
}
// The one-a-day note (Amy, 12/19: "once a day"): 7:00 AM California time, one per person, in her own numbers.
// A week runs Monday to Sunday. Nothing private: these show on a locked screen.
function laDay(t) { const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t)).forEach(x => { p[x.type] = x.value; }); return { d: p.year + '-' + p.month + '-' + p.day, w: p.weekday }; }
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const AMLINES = ['Biscuit is already at the door.', 'Future you says thanks.', 'Diet Coke after. Deal?', 'The crew’s got you.', 'Ten minutes counts.', 'Espresso martinis taste better earned.'];
export function dailyMsgs(state, now, names) {
  const today = laDay(now), yest = laDay(now - 86400000).d, back = DOW.indexOf(today.w), wk = new Set();
  for (let i = 0; i <= back; i++) wk.add(laDay(now - i * 86400000).d);
  const cis = [];
  for (const k in state) { if (k.slice(0, 3) !== 'ci:') continue; const e = state[k], v = e && e[0]; if (!v || typeof v !== 'object') continue; const who = cleanName(v.a); if (who) cis.push({ who, d: laDay(+v.c || +e[1] || 0).d }); }
  const list = a => a.length === 1 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1], out = {};
  names.forEach((n, i) => {
    const g0 = state['g:' + n] && state['g:' + n][0], goal = g0 && g0.n >= 1 && g0.n <= 7 ? g0.n | 0 : 3;
    const mine = cis.filter(c => c.who === n && wk.has(c.d)).length, movers = [...new Set(cis.filter(c => c.d === yest && c.who !== n).map(c => c.who))].sort();
    const tue = today.w === 'Tue', left = goal - mine, line = AMLINES[(Math.floor(now / 86400000) + i) % AMLINES.length];
    out[n] = { title: tue ? 'It’s Tuesday, ' + n + '. Crew day 💛' : 'Good morning, ' + n + ' ☀️',
      body: (movers.length ? list(movers) + ' moved yesterday. ' : back ? 'Quiet day yesterday. ' : 'New week, clean slate. ') + (left > 0 ? 'You’re at ' + mine + ' of ' + goal + ' this week. ' + (tue ? 'Check-ins count double today.' : line) : 'You hit your ' + goal + ' this week. Go be smug.'), tag: 'dy', url: '/' };
  });
  return out;
}
export async function reminders(env, now) {
  const sent = (await env.KV.get('push:sent', 'json')) || {}; sent.ev = sent.ev || {};
  let n = 0;
  for (const r of dueWeekly(now)) {
    if (sent.ev[r.key]) continue;
    sent.ev[r.key] = now; await env.KV.put('push:sent', JSON.stringify(sent));   // mark first: two runs must not both send it
    await pushOut(env, 'wk', r.msg); n++;
  }
  const day = laDay(now).d, at = laTime(day, '7:00 AM'), key = 'dy:' + day;
  if (at && now >= at && now < at + 30 * 60000 && !sent.ev[key]) {
    sent.ev[key] = now; await env.KV.put('push:sent', JSON.stringify(sent));
    const subs = await loadSubs(env), names = [...new Set(Object.keys(subs).map(d => subs[d] && subs[d].on && subs[d].on.dy ? cleanName(subs[d].who) : '').filter(Boolean))];
    if (names.length) { const msgs = dailyMsgs(await loadState(env), now, names); for (const who of names) { await pushOut(env, 'dy', msgs[who], { to: who }); n++; } }
  }
  for (const k in sent.ev) if (sent.ev[k] < now - 14 * 86400000) delete sent.ev[k];
  return n;
}

/* ---------- the phone's side: /push/key, /push/sub, /push/off, /push/test ---------- */
export function okSub(sub) {
  if (!sub || typeof sub !== 'object' || typeof sub.endpoint !== 'string' || sub.endpoint.length > 1000 || !sub.keys) return false;
  let u; try { u = new URL(sub.endpoint); } catch (e) { return false; }
  if (u.protocol !== 'https:' || !PUSH_HOSTS.test(u.hostname)) return false;
  const p = sub.keys.p256dh, a = sub.keys.auth;
  return typeof p === 'string' && /^[A-Za-z0-9_-]{80,100}$/.test(p) && typeof a === 'string' && /^[A-Za-z0-9_-]{16,32}$/.test(a);
}
async function push(req, env, what, ctx) {
  const b = await smallJson(req);
  if (!b) return reply(req, { error: 'bad request' }, 400);
  if (!(await okCode(b.code, req))) return reply(req, { error: 'wrong code' }, 403);
  if (what === 'key') return reply(req, { key: (await vapid(env)).pub });
  const dev = okDev(b.dev) ? b.dev : '';
  if (!dev) return reply(req, { error: 'bad request' }, 400);
  if (what === 'sub') {
    if (!okSub(b.sub)) return reply(req, { error: 'bad request' }, 400);
    const on = {}; PUSH_KINDS.forEach(k => { on[k] = !b.on || b.on[k] !== false; });
    const subs = await loadSubs(env);
    for (const d in subs) if (d !== dev && subs[d].sub && subs[d].sub.endpoint === b.sub.endpoint) delete subs[d];   // one phone, one entry
    if (!subs[dev] && Object.keys(subs).length >= 60) return reply(req, { error: 'full' }, 429);
    subs[dev] = { who: cleanName(b.who), sub: { endpoint: b.sub.endpoint, keys: { p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth } }, on, t: Date.now() };
    await env.KV.put('push:subs', JSON.stringify(subs));
    return reply(req, { ok: true, on });
  }
  if (what === 'off') {
    const subs = await loadSubs(env);
    if (subs[dev]) { delete subs[dev]; await env.KV.put('push:subs', JSON.stringify(subs)); }
    return reply(req, { ok: true });
  }
  if (what === 'test') {
    const subs = await loadSubs(env), s = subs[dev];
    if (!s) return reply(req, { error: 'not on' }, 404);
    const st = await send1(env, s.sub, { title: 'Tuesday Crew', body: 'Alerts are on' + (s.who ? ' for ' + s.who : '') + '. 🐾', tag: 'test', url: '/' }, Date.now());
    if (st === 404 || st === 410) { delete subs[dev]; await env.KV.put('push:subs', JSON.stringify(subs)); }
    return reply(req, { ok: st >= 200 && st < 300, status: st });
  }
  return reply(req, { error: 'not found' }, 404);
}

// The app's files. They are published by GitHub Pages at popcornlove.net/creek-crew/ and
// passed through here unchanged, except the manifest, which names this host's root as the app.
const SITE = 'https://popcornlove.net/creek-crew';
const FRESH = /^\/(index\.html|sw\.js|manifest\.webmanifest)?$/;   // always the newest copy
async function site(req, url) {
  const p = url.pathname;
  if (p.indexOf('..') >= 0 || p.indexOf('/_') >= 0 || p.indexOf('//') >= 0) return new Response('Not found', { status: 404 });
  const fresh = FRESH.test(p);
  const up = await fetch(SITE + p + url.search, fresh ? { redirect: 'follow' } : { redirect: 'follow', cf: { cacheTtl: 600, cacheEverything: true } });
  if (!up.ok) return new Response('Not found', { status: up.status === 404 ? 404 : 502 });
  const h = { 'Cache-Control': fresh ? 'no-cache' : 'public, max-age=600', 'X-Robots-Tag': 'noindex, nofollow' };
  if (p === '/manifest.webmanifest') {
    const m = await up.json();
    m.id = '/'; m.start_url = '/'; m.scope = '/';
    h['Content-Type'] = 'application/manifest+json';
    return new Response(req.method === 'HEAD' ? null : JSON.stringify(m), { headers: h });
  }
  const ct = up.headers.get('Content-Type');
  if (ct) h['Content-Type'] = ct;
  return new Response(req.method === 'HEAD' ? null : up.body, { headers: h });
}

export default {
  // every 15 minutes (a Cron Trigger set in the dashboard): the two weekly alerts
  async scheduled(ev, env, ctx) { ctx.waitUntil(reminders(env, Date.now())); },
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    const url = new URL(req.url);
    if (req.method === 'GET' || req.method === 'HEAD') {
      // Never hand the app out over plain http: an iPhone that adds it from an http address
      // opens it with its browser bar (Dec 4).
      if (url.protocol === 'http:') return Response.redirect('https://' + url.host + url.pathname + url.search, 301);
      try { return await site(req, url); } catch (e) { return new Response('Busy', { status: 503 }); }
    }
    if (req.method !== 'POST') return reply(req, { error: 'not found' }, 404);
    try {
      if (url.pathname === '/sync') return await sync(req, env, ctx);
      if (url.pathname.slice(0, 6) === '/push/') return await push(req, env, url.pathname.slice(6), ctx);
      if (url.pathname === '/peek') return await peek(req);
      if (url.pathname === '/diag') return await diag(req, env, '');
      if (url.pathname === '/diag/list') return await diag(req, env, 'list');
      if (url.pathname === '/diag/forget') return await diag(req, env, 'forget');
      if (url.pathname.slice(0, 7) === '/album/') return await album(req, env, url.pathname.slice(7), ctx);
    } catch (e) {
      return reply(req, { error: 'busy' }, 503);
    }
    return reply(req, { error: 'not found' }, 404);
  }
};
