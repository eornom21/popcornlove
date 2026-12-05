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
const KVX = { puts: 0, fail: 0 };   // how many times the shared copy was saved; how many of the next saves to refuse
const KV = {
  async get(k, type) { if (!store.has(k)) return null; const v = store.get(k).v; return type === 'json' ? JSON.parse(v) : type === 'arrayBuffer' ? v : v; },
  async put(k, v, o) { if (k === 'state') { if (KVX.fail > 0) { KVX.fail--; throw new Error('KV PUT failed: 429 Too Many Requests'); } KVX.puts++; } store.set(k, { v, md: o && o.metadata }); },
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

// play (snowballs, catches, scanner) stops being saved only when something has gone badly wrong
ok(!('~m' in j.state) && !('~day' in j.state), 'this service\'s own notes are not sent to phones');
let kept = JSON.parse(store.get('state').v);
ok(kept['~m'] && kept['~m'].n === 2, 'the shared copy counts only the syncs that changed something (' + (kept['~m'] && kept['~m'].n) + ')');
r = await post('/sync', { code: TEST, state: { '~m': [{ n: 0 }, 9e15], '~day': [{ d: 'x', n: 0 }, 9e15], 'sb:Vivi|Nate': [{ n: 1 }, 4000] } });
j = await r.json(); kept = JSON.parse(store.get('state').v);
ok(j.state['sb:Vivi|Nate'][0].n === 1 && kept['sb:Vivi|Nate'] && kept['~m'].n === 3 && kept['~m'].day !== 'x', 'a snowball is saved; a phone cannot reset the count');
kept['~m'].n = 5000; store.set('state', { v: JSON.stringify(kept) });
r = await post('/sync', { code: TEST, state: { 'sb:Vivi|Nate': [{ n: 2 }, 5000], 's:pk:Nate': [{ b: 3 }, 5000] } });
j = await r.json(); kept = JSON.parse(store.get('state').v);
ok(j.rest === true && j.saved === false && j.state['sb:Vivi|Nate'][0].n === 1 && kept['sb:Vivi|Nate'][0].n === 1, 'past the runaway guard, play is answered but not saved');
r = await post('/sync', { code: TEST, state: { 'sb:Vivi|Nate': [{ n: 2 }, 5000], 'w:zzz99999': [{ o: 'Amy', n: 'Mittens' }, 6000] } });
j = await r.json(); kept = JSON.parse(store.get('state').v);
ok(!j.rest && kept['w:zzz99999'] && kept['sb:Vivi|Nate'][0].n === 2 && kept['~m'].n === 5001, 'a list change still saves, and carries the waiting snowball with it');
kept['~m'].day = '2020-01-01'; kept['~m'].n = 900; store.set('state', { v: JSON.stringify(kept) });
r = await post('/sync', { code: TEST, state: { 's:nn:Nate': [{ b: 88, v: 1, r: 2 }, 7000] } });
j = await r.json(); kept = JSON.parse(store.get('state').v);
ok(!j.rest && kept['s:nn:Nate'] && kept['~m'].n === 1, 'the count starts over on a new day');
let before = KVX.puts;
r = await post('/sync', { code: TEST, state: { 's:nn:Nate': [{ r: 2, v: 1, b: 88 }, 9e15], 'w:zzz99999': [{ n: 'Mittens', o: 'Amy' }, 9e15] } });
ok(KVX.puts === before, 'an older page sending what the copy already holds (even stamped far in the future) saves nothing');

// ---------- pages from v21 on: only what changed, this service's clock, first claim wins ----------
store.delete('state'); KVX.puts = 0;
const MODN = 1000000007;
const phone = (dev, who) => ({ dev, who, since: 0, map: {} });
async function sync2(ph, ch, extra) {
  const res = await post('/sync', Object.assign({ v: 2, code: TEST, dev: ph.dev, who: ph.who, since: ph.since, ch: ch || [] }, extra || {}));
  const out = await res.json();
  if (out.full) ph.map = {};
  for (const k in out.ents) ph.map[k] = out.ents[k];
  ph.since = out.a;
  let n = 0, sum = 0; for (const k in ph.map) { n++; sum = (sum + ph.map[k][2] % MODN) % MODN; }
  out.agrees = n === out.n && sum === out.sum;        // the check every phone makes on its own copy
  return out;
}
const amy = phone('devamy0001', 'Amy'), will = phone('devwill001', 'Will'), nate = phone('devnate001', 'Nate'), ipad = phone('devipad001', 'Charlie');
j = await sync2(amy);
ok(j.v === 2 && j.full === true && j.n === 0 && j.agrees, 'a new phone gets the whole (empty) copy');
j = await sync2(amy, [['w:item00001', { o: 'Nate', n: 'Wool socks', u: 'https://shop.example/socks', i: '', x: '', p: 18, a: 'Amy' }, 0], ['w:item00002', { o: 'Charlie', n: 'Roller skates', u: '', a: 'Amy' }, 0]]);
ok(j.res['w:item00001'] === 'ok' && j.res['w:item00002'] === 'ok' && amy.map['w:item00001'][0].n === 'Wool socks' && j.agrees && !j.full, 'two things added; the answer holds them and the phone\'s copy checks out');
before = KVX.puts;
j = await sync2(amy, [['w:item00001', { a: 'Amy', i: '', n: 'Wool socks', o: 'Nate', p: 18, u: 'https://shop.example/socks', x: '' }, 0]]);
ok(j.res['w:item00001'] === 'same' && KVX.puts === before, 'the same thing sent again (names in another order) is not a change and saves nothing');
j = await sync2(amy, [['w:item00003', { o: 'Nate', n: 'x', u: 'javascript:alert(1)' }, 0], ['w:item00004', { o: 'Nate', n: 'x', u: 'http://plain.example/' }, 0], ['w:<img src=x onerror=1>', { o: 'Nate', n: 'x' }, 0], ['c:item00001', { b: 'Will' }, 0], ['~m', { n: 0 }, 0], ['bd:x', 'y'.repeat(1600), 0]]);
ok(j.res['w:item00003'] === 'bad' && j.res['w:item00004'] === 'bad' && j.res['w:<img src=x onerror=1>'] === 'bad' && j.res['c:item00001'] === 'bad' && j.res['~m'] === 'bad' && j.res['bd:x'] === 'bad' && j.n === 2, 'a script link, a plain-http link, markup in an id, a claim in someone else\'s name, this service\'s notes and an oversized value are all refused, and the phone is told');
// claims
j = await sync2(amy, [['c:item00001', { b: 'Amy' }, 0]]);
ok(j.res['c:item00001'] === 'ok', 'Amy is getting the socks');
j = await sync2(will, [['c:item00001', { b: 'Will' }, 60000]]);
ok(j.res['c:item00001'] === 'taken' && will.map['c:item00001'][0].b === 'Amy' && j.agrees, 'Will tapped a minute earlier while offline, but Amy reached the copy first: he is told it is taken and sees who has it');
j = await sync2(will, [['c:item00001', null, 0]]);
ok(j.res['c:item00001'] === 'taken' && will.map['c:item00001'][0].b === 'Amy', 'Will cannot undo Amy\'s claim');
j = await sync2(nate);
ok(!('c:item00001' in nate.map) && 'w:item00001' in nate.map && j.n === Object.keys(will.map).length - 1 && j.agrees, 'Nate\'s phone is never sent the claim on his own list, and its copy still checks out');
j = await sync2(ipad);
ok('c:item00001' in ipad.map, 'the kids\' iPad, used as Charlie, can see who is getting Nate\'s socks');
j = await sync2(will, [['c:item00002', { b: 'Will' }, 0]]);
j = await sync2(ipad);
ok(!('c:item00002' in ipad.map) && j.agrees, 'but not who is getting Charlie\'s skates');
ipad.who = 'Nate';
j = await sync2(ipad);
ok(!j.agrees, 'switching that iPad\'s name to Nate: its copy no longer matches what it may hold, so it asks for the lot');
j = await sync2(ipad, [], { full: true });
ok(!('c:item00002' in ipad.map) && !('c:item00001' in ipad.map) && j.agrees, 'and then it holds neither the claims on Charlie\'s list nor those on Nate\'s');
j = await sync2(amy, [['c:item00001', null, 0]]);
ok(j.res['c:item00001'] === 'ok' && amy.map['c:item00001'][0] === null, 'Amy can undo her own');
j = await sync2(will, [['c:item00001', { b: 'Will' }, 0]]);
ok(j.res['c:item00001'] === 'ok', 'and then Will can have it');
// clocks
j = await sync2(amy, [['w:item00002', { o: 'Charlie', n: 'Roller skates', x: 'size 3 (Mom checked)', a: 'Amy' }, 0]]);
j = await sync2(will, [['w:item00002', { o: 'Charlie', n: 'Roller skates', x: 'size 2 PLEASE', a: 'Amy' }, 2 * 3600000]]);
ok(j.res['w:item00002'] === 'older' && will.map['w:item00002'][0].x === 'size 3 (Mom checked)', 'a change made two hours ago on a phone that was offline does not replace a newer one, and that phone is shown the newer one');
j = await sync2(will, [['w:item00002', { o: 'Charlie', n: 'Roller skates', x: 'size 3, purple', a: 'Amy' }, 0]]);
ok(j.res['w:item00002'] === 'ok', 'a change made now does');
// only what is new (first make everything so far a couple of minutes old, as it would be in real use)
j = await sync2(nate); const natesince = nate.since;
kept = JSON.parse(store.get('state').v);
for (const k in kept) if (k[0] !== '~') kept[k][2] -= 120000;
store.set('state', { v: JSON.stringify(kept) });
for (const ph of [amy, will, nate, ipad]) for (const k in ph.map) ph.map[k][2] -= 120000;
j = await sync2(amy, [['tr:Amy:20261205', { k: 3, x: 500, y: 400 }, 0]]);
await new Promise(res => setTimeout(res, 5));
j = await post('/sync', { v: 2, code: TEST, dev: nate.dev, who: 'Nate', since: natesince + 20000, ch: [] }).then(x => x.json());
ok(!j.full && Object.keys(j.ents).length === 0 && j.n === Object.keys(nate.map).length + 1, 'a phone that is up to date is sent nothing (but is told how many things it should hold)');
j = await sync2(nate);
ok(!j.full && 'tr:Amy:20261205' in j.ents && Object.keys(j.ents).length === 1 && j.n > 3 && j.agrees, 'a phone that is behind is sent only what is new (' + Object.keys(j.ents).length + ' of ' + j.n + ')');
nate.map['w:item00002'] = [{ n: 'stale' }, 1, 1];
j = await sync2(nate);
ok(!j.agrees, 'a phone whose copy has gone wrong can tell (the count and sum do not match)');
j = await sync2(nate, [], { full: true });
ok(j.full === true && j.agrees && nate.map['w:item00002'][0].x === 'size 3, purple', 'and asking for the whole copy puts it right');
// counts that only go up
j = await sync2(amy, [['sb:Amy|Nate', { devamy0001: 3 }, 0]]);
j = await sync2(will, [['sb:Amy|Nate', { devamyipad: 2 }, 0]]);
j = await sync2(amy, [['sb:Amy|Nate', { devamy0001: 1 }, 0]]);
ok(j.res['sb:Amy|Nate'] === 'same' && amy.map['sb:Amy|Nate'][0].devamy0001 === 3 && amy.map['sb:Amy|Nate'][0].devamyipad === 2, 'snowball counts from two devices add up, and a device that is behind cannot take a throw back');
// one save a second
KVX.fail = 1; before = KVX.puts; let t0 = Date.now();
j = await sync2(amy, [['rk:m:Amy', { l: ['Elf'] }, 0]]);
ok(j.res['rk:m:Amy'] === 'ok' && KVX.puts === before + 1 && Date.now() - t0 >= 1000, 'a save refused by the store (one a second) is done over a moment later, inside this service');
KVX.fail = 2;
j = await sync2(amy, [['rk:s:Amy', { l: ['O Holy Night'] }, 0]]);
ok(j.res['rk:s:Amy'] === 'retry' && j.saved === false && !('rk:s:Amy' in amy.map), 'if it is refused twice the phone is told to keep it and try again, and is shown only what is really kept');
j = await sync2(amy, [['rk:s:Amy', { l: ['O Holy Night'] }, 0]]);
ok(j.res['rk:s:Amy'] === 'ok' && amy.map['rk:s:Amy'][0].l[0] === 'O Holy Night', 'and the next try goes through');
// two saves that cross: the second writes back a copy that lacks the first one's change
const crossed = JSON.parse(store.get('state').v);
j = await sync2(amy, [['s:nn:Amy', { b: 1, v: 1, r: 3 }, 0]]);
store.set('state', { v: JSON.stringify(crossed) });                                   // someone else's save, made from the older copy, lands on top
j = await sync2(amy, [['s:nn:Amy', { b: 1, v: 1, r: 3 }, 0]]);
ok(j.res['s:nn:Amy'] === 'ok' && JSON.parse(store.get('state').v)['s:nn:Amy'], 'a change lost to a crossing save is put back when the phone sends it again (phones keep sending for 90 seconds)');
// an older page and a newer page side by side
r = await post('/sync', { code: TEST, state: { 'w:item00009': [{ o: 'Will', n: 'Headlamp' }, Date.now() + 200000], 'c:item00001': [{ b: 'Grandma' }, Date.now() + 200000] } });
j = await r.json();
ok(j.state['w:item00009'] && j.state['w:item00009'].length === 2 && j.state['w:item00009'][1] <= Date.now() && j.state['c:item00001'][0].b === 'Will', 'an older page still syncs; its fast clock is brought back to now; it cannot take over a claim');
j = await sync2(will);
ok('w:item00009' in j.ents && j.agrees, 'and what it added reaches the newer pages as something new');
// removed things are forgotten after a month
kept = JSON.parse(store.get('state').v); kept['w:gone00001'] = [null, 1000, 1000]; store.set('state', { v: JSON.stringify(kept) });
j = await sync2(amy, [['tr:Amy:20261206', { k: 1, x: 1, y: 1 }, 0]]);
ok(!('w:gone00001' in JSON.parse(store.get('state').v)), 'a thing removed more than a month ago is dropped at the next save');
// health reports
r = await post('/diag', { dev: 'devnate001', who: 'Nate', r: { b: 'mh-v21', pics: { ok: 14, bad: [] } } });
ok(r.status === 200 && (await r.json()).ok === true, 'a phone can report how it is doing without the code');
r = await post('/diag/list', { code: 'nope' });
ok(r.status === 403, 'reading the reports needs the code');
r = await post('/diag/list', { code: TEST }); j = await r.json();
ok(j.reports.length === 1 && j.reports[0].dev === 'devnate001' && j.reports[0].r.b === 'mh-v21' && j.copy.entries > 5 && j.copy.devices.devipad001.join() === 'Charlie,Nate', 'the reports, the size of the copy and which names each device has used');
r = await post('/diag/forget', { code: TEST, dev: 'devipad001' });
j = await sync2(ipad, [], { full: true });
ok('c:item00002' in ipad.map && !('c:item00001' in ipad.map) && j.agrees, 'a device can be allowed to see claims again (after a mistake or a test); they are then hidden only for the name it is using');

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
r = await post('/album/del', { code: TEST, id: 'photo00001', who: 'Will' });
ok(r.status === 403 && (await r.json()).by === 'Vivi', 'a photo is not taken down by someone who did not add it');
r = await post('/album/del', { code: TEST, id: 'photo00001', who: 'Vivi' });
r = await post('/album/list', { code: TEST });
j = await r.json();
ok(j.items.length === 0, 'photo removed by the one who added it');

// page reading
const p = W.pagePeek('<html><head><meta property="og:title" content="Klein Tools 93MCLG &amp; Case"><meta property="og:image" content="https://m.media-amazon.com/images/I/x.jpg"></head></html>');
ok(p.t === 'Klein Tools 93MCLG & Case' && /media-amazon/.test(p.i), 'store page name and picture read');
const p2 = W.pagePeek('<title>Amazon.com: Robot Check</title>');
ok(p2.t === '', 'blocked page gives no name');
ok(W.pagePrice('<meta property="product:price:amount" content="24.99">') === 24.99, 'price from a product tag');
ok(W.pagePrice('<span class="a-price"><span class="a-offscreen">$1,299.00</span></span>') === 1299, 'price from an Amazon page');
ok(W.pagePrice('<script type="application/ld+json">{"offers":{"price":"18.5","priceCurrency":"USD"}}</script>') === 18.5, 'price from page data');
ok(W.pagePrice('<title>No price here</title>') === 0 && p.p === 0, 'no price gives 0');
ok(W.pagePrice('<script>{"shipping":{"price":"5.99"},"related":[{"price":"12.00"}],"offers":{"@type":"Offer","price":"249.00"}}</script>') === 249, 'the price for sale, not the shipping that comes first on the page');
ok(W.pagePrice('<script>{"price":"5.99"} {"price":"249.00"} {"price":"249.00"}</script>') === 249, 'otherwise the price the page states most often');
{ const big = '<meta '.repeat(40000); const t = Date.now(); W.pagePeek(big); ok(Date.now() - t < 400, 'a page built to be slow to read is not (' + (Date.now() - t) + ' ms)'); }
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
