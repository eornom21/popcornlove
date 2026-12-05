// Runs worker.js under Node with a stand-in KV and a test code. Usage: node _build/test_worker.mjs
// (Never put the real family code here.)
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const TEST = 'Test Code 123';
const hash = createHash('sha256').update(TEST.toLowerCase().replace(/[^a-z0-9]/g, '')).digest('hex');
const src = readFileSync(join(here, 'worker.js'), 'utf8').replace("'SET_IN_THE_DEPLOYED_WORKER_ONLY'", "'" + hash + "'");
const dir = mkdtempSync(join(tmpdir(), 'mhw-'));
writeFileSync(join(dir, 'w.mjs'), src);
const W = await import(join(dir, 'w.mjs'));

const store = new Map();
const KV = {
  async get(k, type) { if (!store.has(k)) return null; const v = store.get(k).v; return type === 'json' ? JSON.parse(v) : type === 'arrayBuffer' ? v : v; },
  async put(k, v, o) { store.set(k, { v, md: o && o.metadata }); },
  async delete(k) { store.delete(k); },
  async list(o) { const keys = [...store.keys()].filter(k => k.startsWith(o.prefix)).map(name => ({ name, metadata: store.get(name).md })); return { keys, list_complete: true }; }
};
const env = { KV };
const post = (path, body, raw) => W.default.fetch(new Request('https://x.dev' + path, { method: 'POST', headers: { Origin: 'https://popcornlove.net' }, body: raw ? body : JSON.stringify(body) }), env);
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

let r = await post('/sync', { code: 'nope', state: {} });
ok(r.status === 403, 'wrong code refused');
r = await post('/sync', { code: 'test-code-123', state: { 'w:abc12345': [{ o: 'Nate', n: 'Laser level', u: 'https://a.co/x' }, 1000] } });
let j = await r.json();
ok(r.status === 200 && j.state['w:abc12345'][0].n === 'Laser level', 'code typed with dashes and capitals works; item saved');
r = await post('/sync', { code: TEST, state: { 'w:abc12345': [null, 2000], 'c:abc12345': [{ b: 'Amy' }, 2000] } });
j = await r.json();
ok(j.state['w:abc12345'][0] === null && j.state['c:abc12345'][0].b === 'Amy', 'newer delete and claim win');
r = await post('/sync', { code: TEST, state: { 'w:abc12345': [{ o: 'Nate' }, 1500] } });
j = await r.json();
ok(j.state['w:abc12345'][0] === null, 'older write loses');
r = await post('/sync', { code: TEST, state: { 'x': ['a'.repeat(2000), 3000] } });
j = await r.json();
ok(!('x' in j.state), 'oversized value dropped');
ok(r.headers.get('Access-Control-Allow-Origin') === 'https://popcornlove.net', 'CORS header');

// play (snowballs, catches, scanner) may not use up the day's saves
ok(!('~day' in j.state), 'the count of the day\'s saves is not sent to phones');
let kept = JSON.parse(store.get('state').v);
ok(kept['~day'] && kept['~day'][0].n === 2, 'the shared copy counts only the syncs that changed something (' + (kept['~day'] && kept['~day'][0].n) + ')');
r = await post('/sync', { code: TEST, state: { '~day': [{ d: 'x', n: 0 }, 9e15], 'sb:Vivi|Nate': [{ n: 1 }, 4000] } });
j = await r.json(); kept = JSON.parse(store.get('state').v);
ok(j.state['sb:Vivi|Nate'][0].n === 1 && kept['sb:Vivi|Nate'] && kept['~day'][0].d !== 'x', 'a snowball is saved; a phone cannot reset the count');
kept['~day'] = [{ d: new Date().toISOString().slice(0, 10), n: 500 }, 0]; store.set('state', { v: JSON.stringify(kept) });
r = await post('/sync', { code: TEST, state: { 'sb:Vivi|Nate': [{ n: 2 }, 5000], 's:pk:Nate': [{ b: 3 }, 5000] } });
j = await r.json(); kept = JSON.parse(store.get('state').v);
ok(j.rest === true && j.saved === false && j.state['sb:Vivi|Nate'][0].n === 2 && kept['sb:Vivi|Nate'][0].n === 1, 'past the day\'s limit, play is answered but not saved');
r = await post('/sync', { code: TEST, state: { 'sb:Vivi|Nate': [{ n: 2 }, 5000], 'w:zzz99999': [{ o: 'Amy', n: 'Mittens' }, 6000] } });
j = await r.json(); kept = JSON.parse(store.get('state').v);
ok(!j.rest && kept['w:zzz99999'] && kept['sb:Vivi|Nate'][0].n === 2 && kept['~day'][0].n === 501, 'a list change still saves, and carries the waiting snowball with it');
kept['~day'] = [{ d: '2020-01-01', n: 900 }, 0]; store.set('state', { v: JSON.stringify(kept) });
r = await post('/sync', { code: TEST, state: { 's:nn:Nate': [{ b: 88, v: 1, r: 2 }, 7000] } });
j = await r.json(); kept = JSON.parse(store.get('state').v);
ok(!j.rest && kept['s:nn:Nate'] && kept['~day'][0].n === 1, 'the count starts over on a new day');

// album
const jpeg = n => { const a = new Uint8Array(n); a[0] = 0xff; a[1] = 0xd8; a[2] = 0xff; return a; };
function pack(meta, th, full) {
  const m = new TextEncoder().encode(JSON.stringify(meta));
  const out = new Uint8Array(8 + m.length + th.length + full.length), dv = new DataView(out.buffer);
  dv.setUint32(0, m.length); out.set(m, 4); dv.setUint32(4 + m.length, th.length); out.set(th, 8 + m.length); out.set(full, 8 + m.length + th.length);
  return out;
}
r = await post('/album/add', pack({ code: TEST, id: 'photo00001', by: 'Vivi', w: 10, h: 10 }, jpeg(200), jpeg(5000)), true);
ok(r.status === 200, 'photo added');
r = await post('/album/add', pack({ code: 'bad', id: 'photo00002', by: 'X' }, jpeg(200), jpeg(5000)), true);
ok(r.status === 403, 'photo with wrong code refused');
r = await post('/album/list', { code: TEST });
j = await r.json();
ok(j.items.length === 1 && j.items[0].by === 'Vivi', 'album lists the photo');
r = await post('/album/get', { code: TEST, id: 'photo00001', k: 'f' });
ok(r.status === 200 && (await r.arrayBuffer()).byteLength === 5000, 'photo fetched');
r = await post('/album/del', { code: TEST, id: 'photo00001' });
r = await post('/album/list', { code: TEST });
j = await r.json();
ok(j.items.length === 0, 'photo removed');

// page reading
const p = W.pagePeek('<html><head><meta property="og:title" content="Klein Tools 93MCLG &amp; Case"><meta property="og:image" content="https://m.media-amazon.com/images/I/x.jpg"></head></html>');
ok(p.t === 'Klein Tools 93MCLG & Case' && /media-amazon/.test(p.i), 'store page name and picture read');
const p2 = W.pagePeek('<title>Amazon.com: Robot Check</title>');
ok(p2.t === '', 'blocked page gives no name');
ok(W.pagePrice('<meta property="product:price:amount" content="24.99">') === 24.99, 'price from a product tag');
ok(W.pagePrice('<span class="a-price"><span class="a-offscreen">$1,299.00</span></span>') === 1299, 'price from an Amazon page');
ok(W.pagePrice('<script type="application/ld+json">{"offers":{"price":"18.5","priceCurrency":"USD"}}</script>') === 18.5, 'price from page data');
ok(W.pagePrice('<title>No price here</title>') === 0 && p.p === 0, 'no price gives 0');
r = await post('/peek', { code: 'bad', url: 'https://example.com' });
ok(r.status === 403, 'peek needs the code');

// the app's own files, passed through from GitHub Pages (stand-in fetch)
const asked = [];
globalThis.fetch = async (u) => {
  asked.push(String(u));
  if (/manifest\.webmanifest$/.test(u)) return new Response(JSON.stringify({ name: 'Monroe Holidays', start_url: './', scope: './', display: 'standalone' }), { headers: { 'Content-Type': 'application/manifest+json' } });
  if (/\/monroe-holidays\/$/.test(u)) return new Response('<!DOCTYPE html><title>Monroe Holidays</title>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  if (/deck\/tree\.webp$/.test(u)) return new Response('pic', { headers: { 'Content-Type': 'image/webp' } });
  return new Response('nope', { status: 404 });
};
const get = (path) => W.default.fetch(new Request('https://x.dev' + path), env);
r = await get('/');
ok(r.status === 200 && /text\/html/.test(r.headers.get('Content-Type')) && /Monroe Holidays/.test(await r.text()) && asked.pop() === 'https://popcornlove.net/monroe-holidays/', 'the app page is served at the root');
r = await get('/manifest.webmanifest');
j = await r.json();
ok(j.start_url === '/' && j.scope === '/' && j.id === '/' && j.display === 'standalone', 'manifest names this host as the app');
r = await get('/img/deck/tree.webp');
ok(r.status === 200 && r.headers.get('Content-Type') === 'image/webp', 'pictures pass through');
r = await get('/_build/worker.js');
ok(r.status === 404, 'build folder is not served');
r = await get('/nothing-here.png');
ok(r.status === 404, 'missing file is a 404');
r = await post('/sync', { code: TEST, state: {} });
ok(r.status === 200, 'sync still works beside the files');

r = await W.default.fetch(new Request('http://x.dev/?a=1'), env);
ok(r.status === 301 && r.headers.get('Location') === 'https://x.dev/?a=1', 'plain http is sent to https');
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
