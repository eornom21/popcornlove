// The Marble Maze (Uncle Dave's Marble Maze until 12/30): the game's own store (12/30/2026). It keeps each person's boards and painted
// marbles so they are the same on that person's phone and computer, and the shelf of boards everyone can race on.
// It is separate from the Monroe Xmas store on purpose: Nate sends this game to people outside the family.
//
// Deployed as the Cloudflare Worker `marble-maze` (https://marble-maze.natemonroe21.workers.dev) with one D1
// database bound as DB (`marble-maze`; its tables are in schema.sql beside this file). To change it: paste this
// file into the Worker's dashboard editor, put the real hash back in CODE_SHA256, and deploy.
//
// The code people type is not in this file, the repo or the database. The deployed copy holds only its SHA-256
// (lower case, letters and digits only); this repo copy keeps a placeholder on purpose, because the repo is public.
// A board's `s`: 0 private, 1 on everyone's shelf and in its owner's list, 2 on the shelf only (12/31: its owner deleted it
// from their own boards and chose to leave it out for everyone). It still counts toward that person's MAX_BOARDS.
// Every request is a POST that carries the code in its body, never in the address.
//
// There are no passwords: a person is the name they typed ("Uncle Dave" and "uncle dave" are the same person), and
// anyone with the code can type any name. That is the deal Nate chose; keep nothing here that would matter if read.
const CODE_SHA256 = 'SET_IN_THE_DEPLOYED_WORKER_ONLY';

// The same Worker is the game's address (12/30): themarblemaze.com hands out the files that GitHub Pages publishes at
// popcornlove.net/marble-run/, and every other host attached to it (www, buildamarblerun.com) forwards there.
// GET is the site, POST is the store. A push to the repo's main branch is live here as soon as Pages has built it.
const HOME = 'themarblemaze.com', SRC = 'https://popcornlove.net/marble-run';
const ORIGINS = ['https://' + HOME, 'https://popcornlove.net'];
const MAX_BODY = 1200000, MAX_PEOPLE = 500, MAX_BOARDS = 80, MAX_MARBLES = 8, MAX_SHELF = 200;
const TRIES = 40, TRY_MS = 3600000;                 // wrong codes one address may type in an hour
const ID = /^[a-z0-9]{4,24}$/, PACK = /^[0-9a-zA-Z-]{0,7000}$/, PIC = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{100,120000}$/;

const clean = (s, n) => String(s == null ? '' : s).normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .,'’!?&#()+-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n).trim();
const keyOf = name => clean(name, 14).toLowerCase().replace(/’/g, "'");
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

export default {
  async fetch(req, env) {
    if (req.method === 'GET' || req.method === 'HEAD') { try { return await site(req); } catch (e) { return new Response('The workshop is busy. Try again in a minute.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } }); } }
    const o = req.headers.get('Origin') || '', H = { 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0], 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin', 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
    const say = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: H });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: H });
    if (req.method !== 'POST') return say({ err: 'post' }, 405);
    try {
      const text = await req.text(); if (text.length > MAX_BODY) return say({ err: 'big' }, 413);
      let q; try { q = JSON.parse(text); } catch (e) { return say({ err: 'json' }, 400); } if (!q || typeof q !== 'object') return say({ err: 'json' }, 400);
      const no = await gate(req, env, q.code); if (no) return say({ err: no }, no === 'wait' ? 429 : 403);
      const path = new URL(req.url).pathname;
      if (path === '/hello') return say(await hello(env, q));
      if (path === '/sync') { const r = await sync(env, q); return say(r, r.err ? 400 : 200); }
      return say({ err: 'path' }, 404);
    } catch (e) { return say({ err: 'oops' }, 500); }
  }
};

// ---- the site. Pictures, sounds and fonts are kept at Cloudflare for ten minutes (sw.js asks for each with ?v=<version>, so a new
// version never gets the last one's); the page, the code and the manifest are asked for afresh every time
const FRESH = /(\/|\.(html|js|webmanifest|json))$/;
async function site(req) {
  const u = new URL(req.url), local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  if (!local && (u.hostname !== HOME || u.protocol === 'http:')) return Response.redirect('https://' + HOME + u.pathname + u.search, 301);
  if (/\/_|\.\./.test(u.pathname)) return new Response('Not here', { status: 404 });
  if (!/\.[a-z0-9]+$/i.test(u.pathname) && !u.pathname.endsWith('/')) return Response.redirect('https://' + HOME + u.pathname + '/' + u.search, 301);
  const fresh = FRESH.test(u.pathname) && !u.pathname.endsWith('three.module.min.js'), v = /^ar-v\d{1,5}$/.test(u.searchParams.get('v') || '') ? '?v=' + u.searchParams.get('v') : '';
  const up = await fetch(SRC + u.pathname + (fresh ? '?t=' + Date.now() : v), fresh ? { redirect: 'follow' } : { redirect: 'follow', cf: { cacheTtlByStatus: { '200-299': 600, '400-599': 0 }, cacheEverything: true } });
  if (!up.ok) return new Response(up.status === 404 ? 'Not here' : 'The workshop is busy. Try again in a minute.', { status: up.status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  const H = new Headers({ 'Cache-Control': fresh ? 'no-cache' : 'public, max-age=600', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
  for (const k of ['Content-Type', 'Last-Modified']) { const x = up.headers.get(k); if (x) H.set(k, x); }
  return new Response(req.method === 'HEAD' ? null : up.body, { status: 200, headers: H });
}

// is the code right? An address that keeps getting it wrong has to wait
async function gate(req, env, code) {
  const now = Date.now(), who = (await sha('mm ' + (req.headers.get('CF-Connecting-IP') || '?'))).slice(0, 24);
  const row = await env.DB.prepare('SELECT n, t FROM tries WHERE ip = ?').bind(who).first(), live = row && now - row.t < TRY_MS;
  if (live && row.n >= TRIES) return 'wait';
  if (await sha(String(code || '').toLowerCase().replace(/[^a-z0-9]/g, '')) === CODE_SHA256) return '';
  await env.DB.prepare('INSERT INTO tries (ip, n, t) VALUES (?1, 1, ?2) ON CONFLICT(ip) DO UPDATE SET n = CASE WHEN ?2 - t < ?3 THEN n + 1 ELSE 1 END, t = CASE WHEN ?2 - t < ?3 THEN t ELSE ?2 END').bind(who, now, TRY_MS).run();
  return 'code';
}

// is somebody already using this name? The page then asks "Is that you?"
async function hello(env, q) {
  if (q.name === undefined) return { ok: 1 };
  const name = clean(q.name, 14), k = keyOf(q.name); if (!k) return { ok: 1, bad: 1 };
  const p = await env.DB.prepare('SELECT name FROM people WHERE k = ?').bind(k).first(); if (!p) return { ok: 1, name, taken: 0 };
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM boards WHERE owner = ? AND d = 0 AND s < 2').bind(k).first();
  return { ok: 1, name: p.name, taken: 1, boards: n.n };
}

// one call does everything: take what this device changed, then hand back the person's boards and marbles and the shelf.
// A board carries `u`, the stamp of the copy the change was made from. If somebody else's copy has been saved since
// (his computer, while the phone was offline), nothing is overwritten: the id goes in `cf` and the device keeps its
// version as a second board.
async function sync(env, q) {
  const k = keyOf(q.name), name = clean(q.name, 14), dev = ID.test(q.dev) ? q.dev : '', DB = env.DB; if (!k || !dev) return { err: 'name' };
  const me = await DB.prepare('SELECT name FROM people WHERE k = ?').bind(k).first(), now = Date.now();
  if (!me) { const c = await DB.prepare('SELECT COUNT(*) AS n FROM people').first(); if (c.n >= MAX_PEOPLE) return { err: 'full' }; await DB.prepare('INSERT OR IGNORE INTO people (k, name, c) VALUES (?, ?, ?)').bind(k, name, now).run(); }
  const cf = [], full = [], ok = [];
  const list = (Array.isArray(q.b) ? q.b : []).filter(b => b && ID.test(b.id)).slice(0, MAX_BOARDS); let live = list.length ? (await DB.prepare('SELECT COUNT(*) AS n FROM boards WHERE owner = ? AND d = 0').bind(k).first()).n : 0, i = 0;
  for (const b of list) {
    const base = +b.u || 0, stamp = Date.now() + i++, was = await DB.prepare('SELECT owner, name, p, s, d, u, dev FROM boards WHERE id = ?').bind(b.id).first();
    if (b.d) { // taken away on this device; if it has been changed somewhere else since, it stays
      if (was && was.owner === k && !was.d && (was.u === base || was.dev === dev || was.s === 2)) { const keep = b.k === 1 && was.s > 0; await DB.prepare('UPDATE boards SET d = ?, s = ?, u = ?, dev = ? WHERE id = ? AND owner = ?').bind(keep ? 0 : 1, keep ? 2 : 0, keep ? was.u : Math.max(stamp, was.u + 1), dev, b.id, k).run(); if (!keep) live--; } ok.push(b.id); continue; }
    if (typeof b.p !== 'string' || !PACK.test(b.p)) { ok.push(b.id); continue; } const nm = clean(b.n, 28) || 'My board', s = b.s ? 1 : 0;
    if (was && was.owner !== k) { cf.push(b.id); continue; }
    if ((!was || was.d) && live >= MAX_BOARDS) { full.push(b.id); continue; }
    if (!was) { const r = await DB.prepare('INSERT OR IGNORE INTO boards (id, owner, name, p, s, d, c, u, dev, best, who) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, 0, \'\')').bind(b.id, k, nm, b.p, s, now - i, stamp, dev).run(); if (r.meta && r.meta.changes === 0) cf.push(b.id); else { live++; ok.push(b.id); } continue; }
    if (!was.d && was.name === nm && was.p === b.p && was.s === s) { ok.push(b.id); continue; }
    const r = await DB.prepare('UPDATE boards SET name = ?1, p = ?2, s = ?3, d = 0, u = ?4, dev = ?5, best = CASE WHEN p = ?2 THEN best ELSE 0 END, who = CASE WHEN p = ?2 THEN who ELSE \'\' END WHERE id = ?6 AND owner = ?7 AND (d = 1 OR u = ?8 OR dev = ?5)').bind(nm, b.p, s, Math.max(stamp, was.u + 1), dev, b.id, k, base).run();
    if (r.meta && r.meta.changes === 0) cf.push(b.id); else { if (was.d) live++; ok.push(b.id); }
  }
  // the fastest a person's marble has gone down a board, for as long as the board stays as it was
  for (const t of (Array.isArray(q.t) ? q.t : []).slice(0, 30)) { const s = +t.s, w = clean(t.w, 14); if (!t || !ID.test(t.id) || !(s >= 1 && s < 3600) || !w || typeof t.p !== 'string') continue;
    await DB.prepare('UPDATE boards SET best = ?1, who = ?2 WHERE id = ?3 AND p = ?4 AND d = 0 AND (s > 0 OR owner = ?5) AND (best = 0 OR best > ?1)').bind(Math.round(s * 1000) / 1000, w, t.id, t.p, k).run(); }
  // painted marbles: the last one kept wins
  for (const m of (Array.isArray(q.m) ? q.m : []).slice(0, 16)) { if (!m || !ID.test(m.id)) continue;
    if (m.d === 0) { await DB.prepare('DELETE FROM marbles WHERE id = ? AND owner = ?').bind(m.id, k).run(); continue; }
    if (typeof m.d !== 'string' || !PIC.test(m.d) || !ID.test(m.t)) continue;
    const n = (await DB.prepare('SELECT COUNT(*) AS n FROM marbles WHERE owner = ? AND id <> ?').bind(k, m.id).first()).n; if (n >= MAX_MARBLES) { full.push(m.id); continue; }
    await DB.prepare('INSERT INTO marbles (id, owner, name, d, t, c) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(id) DO UPDATE SET name = ?3, d = ?4, t = ?5 WHERE owner = ?2').bind(m.id, k, clean(m.n, 14) || 'My marble', m.d, m.t, now).run(); }
  const have = q.have && typeof q.have === 'object' ? q.have : {};
  const mine = (await DB.prepare('SELECT id, name AS n, p, s, u, best AS b, who AS w FROM boards WHERE owner = ? AND d = 0 AND s < 2 ORDER BY c DESC').bind(k).all()).results;
  const marb = (await DB.prepare('SELECT id, name AS n, t FROM marbles WHERE owner = ? ORDER BY c').bind(k).all()).results;
  for (const m of marb) if (have[m.id] !== m.t) m.d = (await DB.prepare('SELECT d FROM marbles WHERE id = ?').bind(m.id).first()).d;
  const shelf = (await DB.prepare('SELECT b.id, b.name AS n, b.p, b.best AS b, b.who AS w, o.name AS o FROM boards b JOIN people o ON o.k = b.owner WHERE b.s > 0 AND b.d = 0 ORDER BY b.u DESC LIMIT ' + MAX_SHELF).all()).results;
  return { ok: 1, name: me ? me.name : name, took: ok, cf, full, boards: mine, marbles: marb, shelf };
}
