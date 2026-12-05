// Monroe Holidays app: the family's shared copy (Christmas lists, "I'm getting this" marks,
// game scores) and the family photo album, so what one phone adds shows up on the others.
//
// Deployed as the Cloudflare Worker `monroe-holidays`
// (https://monroe-holidays.natemonroe21.workers.dev) with one KV binding named KV.
// To change it: paste this file into the Worker's dashboard editor, put the real hash back in
// CODE_SHA256, and deploy. Test changes under Node first (see test_worker.mjs).
//
// The family code is not stored anywhere in this file or in KV. The deployed copy holds only the
// code's SHA-256. This repo copy keeps a placeholder on purpose, because the repo is public.
// Every request carries the code in its body (never in the address), and nothing is answered
// without it. Built from vancouver/_build/worker.js (Dec 2026).
//
// The Worker also hands out the app's own files (see `site` below), so the app lives at this
// address, which is always https. See the repo CLAUDE.md for why (Dec 4).
const CODE_SHA256 = 'SET_IN_THE_DEPLOYED_WORKER_ONLY';

const ORIGINS = ['https://popcornlove.net', 'https://monroe-holidays.natemonroe21.workers.dev'];
const MAX_BODY = 400000;     // bytes of JSON a phone may send
const MAX_KEYS = 4000;       // entries in the shared copy
const MAX_KEY = 90;          // characters in one entry's name
const MAX_VAL = 1500;        // characters in one entry's value, as JSON
const SKEW = 5 * 60 * 1000;  // a phone's clock may run this far ahead
// Play (snowballs, peeker catches, scanner findings) must never use up the day's saves, because the
// Christmas lists share them: the free plan allows 1,000 KV writes a day. The shared copy carries its own
// count of today's saves under '~day' (never sent to phones). Once it reaches PLAY_STOP, a sync that
// changes nothing but play is answered without saving; each phone keeps its entries and sends them again,
// so they are saved with the next change to a list, or tomorrow.
const PLAY = /^(sb:|sbs:|s:pk:|s:nn:)/;
const PLAY_STOP = 500;

// The album. A photo is two KV entries: `af:<id>` (the picture) and `at:<id>` (a small preview,
// whose metadata says who added it and when). The album's list is simply the `at:` entries.
const ALB_FULL = 900 * 1024;
const ALB_THUMB = 90 * 1024;
const ALB_META = 700;
const ALB_TOTAL = 600;
const ALB_DAY = 150;           // the free plan allows 1,000 KV writes a day; the lists need their share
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
async function okCode(code) { return (await sha256(norm(code))) === CODE_SHA256; }

// An entry is [value, time]. The newer one wins; on a tie the larger JSON wins, so every phone agrees.
function beats(a, b) {
  if (!b) return true;
  if (a[1] !== b[1]) return a[1] > b[1];
  return JSON.stringify(a[0]) > JSON.stringify(b[0]);
}
function okEntry(k, e) {
  if (typeof k !== 'string' || !k || k[0] === '~' || k.length > MAX_KEY || /[\u0000-\u001f]/.test(k)) return false;
  if (!Array.isArray(e) || e.length !== 2 || typeof e[1] !== 'number' || !isFinite(e[1]) || e[1] < 0) return false;
  const v = e[0], t = typeof v;
  if (!(v === null || t === 'boolean' || t === 'number' || t === 'string' || (t === 'object' && !Array.isArray(v)))) return false;
  if (JSON.stringify(v).length > MAX_VAL) return false;
  return true;
}
export function merge(stored, incoming, now) {
  const out = Object.assign({}, stored);
  let changed = false, other = false;
  let n = Object.keys(out).length;
  for (const k in incoming) {
    const e = incoming[k];
    if (!okEntry(k, e)) continue;
    const entry = [e[0], e[1] > now + SKEW ? now : Math.floor(e[1])];
    if (!(k in out)) { if (n >= MAX_KEYS) continue; n++; }
    if (beats(entry, out[k])) { out[k] = entry; changed = true; if (!PLAY.test(k)) other = true; }
  }
  return { state: out, changed, play: changed && !other };
}

async function sync(req, env) {
  const text = await req.text();
  if (text.length > MAX_BODY) return reply(req, { error: 'too big' }, 413);
  let body;
  try { body = JSON.parse(text); } catch (e) { return reply(req, { error: 'bad request' }, 400); }
  if (!body || typeof body !== 'object') return reply(req, { error: 'bad request' }, 400);
  if (!(await okCode(body.code))) return reply(req, { error: 'wrong code' }, 403);
  const incoming = body.state && typeof body.state === 'object' && !Array.isArray(body.state) ? body.state : {};
  const now = Date.now();
  const stored = (await env.KV.get('state', 'json')) || {};
  const m = merge(stored, incoming, now);
  const day = new Date(now).toISOString().slice(0, 10);
  const c = stored['~day'] && stored['~day'][0] && stored['~day'][0].d === day ? (stored['~day'][0].n | 0) : 0;
  let saved = true, rest = false;
  // If the day's writes are used up, still hand back the merged copy. Each phone keeps its own
  // entries and sends them again, so nothing is lost; it is saved on the next sync that can write.
  if (m.changed) {
    if (m.play && c >= PLAY_STOP) { saved = false; rest = true; }
    else { m.state['~day'] = [{ d: day, n: c + 1 }, 0]; try { await env.KV.put('state', JSON.stringify(m.state)); } catch (e) { saved = false; } }
  }
  const out = Object.assign({}, m.state); delete out['~day'];
  return reply(req, saved ? { state: out, now } : rest ? { state: out, now, saved: false, rest: true } : { state: out, now, saved: false });
}

/* ---------- a store page's name and picture, for a pasted Christmas-list link ---------- */
function unent(s) {
  return String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d))
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\s+/g, ' ').trim();
}
function metaOf(html, names) {
  for (const n of names) {
    const re1 = new RegExp('<meta[^>]+(?:property|name)=["\']' + n + '["\'][^>]*content=["\']([^"\']+)["\']', 'i');
    const re2 = new RegExp('<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name)=["\']' + n + '["\']', 'i');
    const m = re1.exec(html) || re2.exec(html);
    if (m && m[1]) return unent(m[1]);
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
export function pagePrice(html) {
  let m, v = money(metaOf(html, ['product:price:amount', 'og:price:amount']));
  if (!v && (m = /itemprop=["']price["'][^>]*content=["']\$?([\d,.]+)["']/i.exec(html))) v = money(m[1]);
  if (!v && (m = /class=["'][^"']*a-offscreen[^"']*["'][^>]*>\s*\$\s*([\d,]+\.\d{2})\s*</.exec(html))) v = money(m[1]);
  if (!v && (m = /"price"\s*:\s*"?\$?\s*([\d,]+(?:\.\d{1,2})?)"?/.exec(html))) v = money(m[1]);
  return v;
}
export function pagePeek(html) {
  let t = metaOf(html, ['og:title', 'twitter:title', 'title']);
  let m;
  if (!t && (m = /id=["']productTitle["'][^>]*>([^<]+)</i.exec(html))) t = unent(m[1]);
  if (!t && (m = /<title[^>]*>([^<]+)<\/title>/i.exec(html))) t = unent(m[1]);
  t = t.replace(/^Amazon\.com\s*:\s*/i, '').replace(/\s*[|:-]\s*(Amazon\.com|Walmart\.com|The Home Depot|Target)\s*$/i, '').trim();
  if (/^(Amazon\.com|Robot Check|Access Denied|Page Not Found|Just a moment)/i.test(t)) t = '';
  let i = metaOf(html, ['og:image', 'twitter:image']);
  if (!i && (m = /data-old-hires=["'](https:[^"']+)["']/i.exec(html))) i = m[1];
  if (!i && (m = /"hiRes":"(https:[^"]+)"/i.exec(html))) i = m[1];
  if (!/^https:\/\//.test(i) || i.length > 500) i = '';
  return { t: t.slice(0, 140), i, p: pagePrice(html) };
}
async function peek(req) {
  const text = await req.text();
  if (text.length > 3000) return reply(req, { error: 'too big' }, 413);
  let body;
  try { body = JSON.parse(text); } catch (e) { return reply(req, { error: 'bad request' }, 400); }
  if (!body || !(await okCode(body.code))) return reply(req, { error: 'wrong code' }, 403);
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
    while (html.length < 600000) { const c = await rd.read(); if (c.done) break; html += dec.decode(c.value, { stream: true }); }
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
  if (!(await okCode(body.code))) return reply(req, { error: 'wrong code' }, 403);
  const items = await albItems(env, true);
  return reply(req, { items, now: Date.now(), max: ALB_TOTAL });
}
async function albGet(req, env) {
  const body = await smallJson(req);
  if (!body) return reply(req, { error: 'bad request' }, 400);
  if (!(await okCode(body.code))) return reply(req, { error: 'wrong code' }, 403);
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
  if (!(await okCode(body.code))) return reply(req, { error: 'wrong code' }, 403);
  if (!okId(body.id)) return reply(req, { error: 'bad request' }, 400);
  await env.KV.delete('at:' + body.id);
  await env.KV.delete('af:' + body.id);
  if (albMemo) albMemo.items = albMemo.items.filter(x => x.id !== body.id);
  return reply(req, { ok: true });
}
// One picture arrives as: 4 bytes (length of the details), the details as JSON
// ({code, id, by, w, h}), 4 bytes (length of the preview), the preview, then the picture.
async function albAdd(req, env) {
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
  if (!(await okCode(meta.code))) return reply(req, { error: 'wrong code' }, 403);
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
  return reply(req, { ok: true, item: it });
}
async function album(req, env, what) {
  if (what === 'list') return albList(req, env);
  if (what === 'get') return albGet(req, env);
  if (what === 'add') return albAdd(req, env);
  if (what === 'del') return albDel(req, env);
  return reply(req, { error: 'not found' }, 404);
}

// The app's files. They are published by GitHub Pages at popcornlove.net/monroe-holidays/ and
// passed through here unchanged, except the manifest, which names this host's root as the app.
const SITE = 'https://popcornlove.net/monroe-holidays';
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
  async fetch(req, env) {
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
      if (url.pathname === '/sync') return await sync(req, env);
      if (url.pathname === '/peek') return await peek(req);
      if (url.pathname.slice(0, 7) === '/album/') return await album(req, env, url.pathname.slice(7));
    } catch (e) {
      return reply(req, { error: 'busy' }, 503);
    }
    return reply(req, { error: 'not found' }, 404);
  }
};
