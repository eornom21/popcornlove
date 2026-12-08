// Runs the trip service (worker.js) under Node with a stand-in for KV and for the outside world
// (the publishing site, the model, the push services). No network is used.
//   node tripapp/_build/test_worker.mjs          every check, one line each when it fails
//   node tripapp/_build/test_worker.mjs -v       every check, pass or fail
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { KV } from './tests/fakekv.mjs';
import worker, { cleanName, normCode, cleanStop, cleanPeople, cleanTrip, rule, apply, view, applyOps, vapid, vapidAuth, pushSend, purge, cleanUp, lastDay, okKey } from './worker.js';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { buildTrip } = require('./src/builder.js');
const VERBOSE = process.argv.includes('-v');
const LOGS = [], say = console.log; console.log = (...a) => (typeof a[0] === 'string' && /^(desk failed|failed)\b/.test(a[0]) ? LOGS.push(a.join(' ')) : say(...a));   // what the service itself logs is kept, not printed
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else if (VERBOSE) console.log('ok  ', m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  (got ' + JSON.stringify(a) + ', wanted ' + JSON.stringify(b) + ')'));
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- a stand-in for everything the service calls ---------- */
const SITE = 'https://site.test/tripapp';
const shellText = readFileSync(join(here, '..', 'app', 'shell.html'), 'utf8');
const OUT = { model: [], push: [], site: [], modelSays: null, modelStatus: 200, pushStatus: {} };
globalThis.fetch = async (u, init) => {
  u = String(u && u.url ? u.url : u);
  if (u === 'https://api.anthropic.com/v1/messages') {
    OUT.model.push({ headers: init.headers, body: JSON.parse(init.body) });
    if (OUT.modelStatus !== 200) return new Response('{"error":"overloaded"}', { status: OUT.modelStatus });
    const text = typeof OUT.modelSays === 'string' ? OUT.modelSays : JSON.stringify(OUT.modelSays);
    return new Response(JSON.stringify({ content: [{ type: 'text', text }], usage: { input_tokens: 1200, output_tokens: 300 } }), { status: 200 });
  }
  if (u.startsWith(SITE)) {
    const p = u.slice(SITE.length); OUT.site.push(p);
    if (p === '/app/shell.html') return new Response(shellText, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    if (p === '/app/holiday.html') return new Response(shellText.replace('<title>Trip app</title>', '<title>Trip app</title><!--holiday-->'), { status: 200 });
    if (p === '/holiday/') return new Response('<!doctype html><title>One Holiday</title>', { status: 200, headers: { 'Content-Type': 'text/html' } });
    if (/^\/img\/holiday\/icon-\d+m?\.png$/.test(p)) return new Response(new Uint8Array([9]), { status: 200, headers: { 'Content-Type': 'image/png' } });
    if (p === '/app/sw.js') return new Response("var VERSION = 'ta-v2';", { status: 200, headers: { 'Content-Type': 'application/javascript' } });
    if (p === '/' || p === '/privacy/' || p === '/start/' || p === '/t/calloway/') return new Response('<!doctype html><title>static</title>', { status: 200, headers: { 'Content-Type': 'text/html' } });
    if (/^\/img\/icon\/icon-\d+m?\.png$/.test(p) || p === '/img/tiles/radio.webp') return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'Content-Type': 'image/png' } });
    return new Response('nope', { status: 404 });
  }
  if (/^https:\/\/(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com)\//.test(u)) {
    OUT.push.push({ url: u, method: init.method, headers: init.headers, body: init.body });
    return new Response('', { status: OUT.pushStatus[u] || 201 });
  }
  throw new Error('the service called an address the test does not know: ' + u);
};

const kv = new KV();
const env = { KV: kv, SITE, PILOT_KEY: 'early-bird-77' };
const ORIGIN = 'https://trips.test';
const waits = [];
const ctx = { waitUntil(p) { waits.push(p); } };
const settle = async () => { while (waits.length) await waits.shift(); };
let ip = 0;
const call = (method, path, body, e, headers) => worker.fetch(new Request(ORIGIN + path, { method, headers: Object.assign({ 'CF-Connecting-IP': '10.0.0.' + (ip++ % 200) }, headers || {}), body: body === undefined ? undefined : body instanceof Uint8Array || typeof body === 'string' ? body : JSON.stringify(body) }), e || env, ctx);
const post = async (path, body, e, headers) => { const r = await call('POST', path, body, e, headers); let j = null; try { j = await r.clone().json(); } catch (x) {} return { s: r.status, j, r }; };
const get = (path, e, headers) => call('GET', path, undefined, e, headers);

/* ============================== names and codes ============================== */
eq(cleanName('  <b>Jo</b>  '), 'bJob', 'a name loses its angle brackets and slashes');
eq(cleanName('Great-Gran   Bea\u0007'), 'Great-Gran Bea', 'a name keeps hyphens, loses doubled spaces and control characters');
eq(cleanName('x'.repeat(60)).length, 24, 'a name is cut at 24 letters');
eq(cleanName('O\'Brien:{"a"}'), 'OBriena', 'quotes, colons and braces come out of a name (a colon would break the shared copy\'s keys)');
eq(normCode(' abcd-efgh '), 'ABCDEFGH', 'a code is read without its dash, spaces or case');

/* ============================== people ============================== */
let P = cleanPeople([{ n: 'Jo', r: 'lead' }, { n: 'Meg', r: 'lead' }, { n: 'jo', r: 'crew' }, { n: '', r: 'crew' }, null, 'x', { n: 'Theo', r: 'kid' }, { n: 'Max', r: 'kid', lvl: 'big' }, { n: 'Bea', r: 'home', as: 'Great-Gran Bea', about: 'x'.repeat(400) }, { n: 'Zed', r: 'boss' }]);
eq(P.map(p => p.n + ':' + p.r), ['Jo:lead', 'Meg:lead', 'Theo:kid', 'Max:kid', 'Bea:home', 'Zed:crew'], 'people: two leaders kept, a repeated name and blanks dropped, an unknown role becomes "on the trip"');
ok(P[2].lvl === 'early' && P[3].lvl === 'big' && !('lvl' in P[0]) && P[4].as === 'Great-Gran Bea' && P[4].about.length === 200, 'people: kids get a reading level, a shown name is kept, a note is cut at 200');
eq(cleanPeople([{ n: 'Theo', r: 'kid' }, { n: 'Pop', r: 'crew' }, { n: 'Bea', r: 'home' }]).map(p => p.n + ':' + p.r), ['Theo:kid', 'Pop:lead', 'Bea:home'], 'people: with no leader named, the first grown-up on the trip becomes one');
eq(cleanPeople([{ n: 'Theo', r: 'kid' }]).map(p => p.r + (p.lvl || '')), ['lead'], 'people: a trip of one always has a leader');
eq(cleanPeople(Array.from({ length: 90 }, (_, i) => ({ n: 'P' + i }))).length, 40, 'people: forty at most');

/* ============================== the trip file ============================== */
const sample = JSON.parse(readFileSync(join(here, 'trips', 'calloway.json'), 'utf8'));
let T = cleanTrip(sample, null);
ok(T && T.name === sample.name && T.days.length === sample.days.length && T.people.length === sample.people.length, 'the sample trip comes through whole');
eq(T.days.map(d => d.items.length), sample.days.map(d => d.items.length), 'every stop of the sample is kept');
eq([T.eat.length, T.lists.length, T.hunt.length, T.treats.length, T.bingo.length, T.jokes.length, T.info.length], [sample.eat.length, sample.lists.length, sample.hunt.length, sample.treats.length, sample.bingo.length, sample.jokes.length, sample.info.length], 'and its meals, lists, hunt, treats, bingo, jokes and info sections');
ok(!('demo' in T) && T.id === '' && T.rev === 1, 'the pretend entries of a sample are not part of a live trip; the id and plan number are the service\'s to set');
eq(T.people.filter(p => p.r === 'lead').map(p => p.n), ['Jo', 'Meg'], 'both trip leaders are kept');
eq(T.music, { app: 'spotify' }, 'the music app is kept');
const s0 = sample.days[2].items.find(x => x.for), c0 = T.days[2].items.find(x => x.id === s0.id);
eq(c0.for, s0.for, 'a stop keeps its lines for each person');
ok(JSON.stringify(cleanTrip(T, null)) === JSON.stringify(T), 'cleaning a clean trip changes nothing');
const answers = { dest: 'Lake Tahoe, CA', start: '2027-07-10', end: '2027-07-16', theme: 'lake', kind: 'house', travel: 'drive', people: [{ n: 'Sam', r: 'lead' }, { n: 'Lee', r: 'lead' }, { n: 'Ana', r: 'crew', about: 'Early riser' }, { n: 'Max', r: 'kid', lvl: 'big' }, { n: 'Ivy', r: 'kid', lvl: 'early' }], home: [{ n: 'Nana' }, { n: 'Uncle Ray' }], likes: ['beach', 'hike', 'games'], foods: ['pizza', 'seafood'], eats: 'The Dockside Grill', musts: 'Boat day Tue 10am\nSunset hike on Friday', stay: 'The cabin on Pine Road', music: 'apple', name: 'Rivera Lake Week' };
const draft = buildTrip(answers);
let D = cleanTrip(draft, null);
ok(D && D.days.length === draft.days.length && D.eat.length === draft.eat.length && D.lists.length === draft.lists.length && D.hunt.length === draft.hunt.length && D.bingo.length === draft.bingo.length, 'a first draft from the questions comes through whole');
eq(D.days.map(d => d.items.map(x => x.tt)), draft.days.map(d => d.items.map(x => x.tt)), 'with every stop in order');
eq(D.people.map(p => p.n + ':' + p.r), draft.people.map(p => p.n + ':' + p.r), 'and the same people in the same roles');
ok(D.days.some(d => d.items.some(x => x.idea && x.links && x.links[0][1].startsWith('https://'))), 'an idea keeps its map search link');
ok(D.music && D.music.app === 'apple', 'and the music app that was picked');

const bad = clone(sample);
bad.name = '<img src=x onerror=alert(1)>'; bad.unknown = { a: 1 }; bad.id = 'someoneelse'; bad.rev = 999; bad.madeWith = 'Evil Co'; bad.ad = 'Buy now';
bad.days[0].items[0].links = [['Bad', 'javascript:alert(1)'], ['Plain', 'http://example.com'], ['Good', 'https://example.com/a?b=c'], ['Quote', 'https://example.com/"onmouseover="x']];
bad.days[0].items[0].tel = '555-1234<script>'; bad.days[0].items[0].who = ['Jo', 'Mallory']; bad.days[0].items[0].for = { Jo: 'ok', Mallory: 'no' }; bad.days[0].items[0].evil = 1; bad.days[0].items[0].ic = '🏖️🏖️🏖️🏖️🏖️🏖️';
bad.days[0].items.push({ id: bad.days[0].items[0].id, at: '1:00 PM', tt: 'Same id twice' }, { at: '2:00 PM', tt: '' }, 'junk', null);
bad.days.push({ d: '2030-01-01', t: 'Not in the trip', items: [{ tt: 'Nope' }] });
bad.theme = { key: '../../etc', title: 'img/../../secret.webp', hero: 'https://evil.test/x.jpg', pk: ['crab', '<x>', '../y'] };
bad.home.guide = 'http://insecure.test'; bad.music = { app: 'spotify', url: 'https://evil.test/playlist' };
bad.lists.push({ id: 'a:b', t: 'colon', items: ['x'] }, { id: 'pack', t: 'again', items: ['x'] }, { id: 'empty', t: 'none', items: [] });
bad.hunt.push({ id: 'h-x', t: 'x', p: 99 }, { id: bad.hunt[0].id, t: 'twice' });
bad.bingo = ['a', 'b'];
let B = cleanTrip(bad, null);
ok(B && B.name === '<img src=x onerror=alert(1)>', 'a name with angle brackets is kept as plain text (the app escapes what it draws)');
ok(!('unknown' in B) && B.id === '' && B.rev === 1, 'unknown fields are dropped; id and plan number are not the sender\'s to set');
const b0 = B.days[0].items[0];
eq(b0.links, [['Good', 'https://example.com/a?b=c']], 'only plain https links survive on a stop');
ok(!('tel' in b0) && !('evil' in b0), 'a phone number with anything but digits is dropped, and so are unknown fields');
eq([b0.who, b0.for], [['Jo'], { Jo: 'ok' }], 'names that are not on the trip come off "who" and "for"');
ok([...b0.ic].length <= 4, 'an icon is a few characters at most');
const ids = B.days.flatMap(d => d.items.map(x => x.id));
ok(new Set(ids).size === ids.length && B.days[0].items.some(x => x.tt === 'Same id twice') && !B.days[0].items.some(x => !x.tt), 'two stops never share an id; a stop with no name is dropped');
ok(B.days.length === sample.days.length && !B.days.some(d => d.d === '2030-01-01'), 'a day outside the trip\'s dates is dropped');
eq(B.theme, { key: 'beach', pk: ['crab'] }, 'the look can only name our own pictures');
ok(!('guide' in B.home) && B.music.app === 'spotify' && !('url' in B.music), 'an http house guide and a playlist link that is not from a music app are dropped');
ok(!B.lists.some(l => l.id === 'a:b') && B.lists.some(l => l.id === 'empty' && l.items.length === 0) && B.lists.filter(l => l.id === 'pack').length === 1, 'a list needs a plain id of its own; it may start empty (a leader fills it in the app)');
eq(cleanTrip(Object.assign(clone(sample), { lists: [{ id: 'x', t: 'Twice', items: ['Milk', 'Eggs', 'Milk', ' Milk '] }] }), null).lists[0].items, ['Milk', 'Eggs'], 'the same line twice on a list is kept once (a checkmark is kept by the line\'s words)');
ok(B.hunt.find(h => h.id === 'h-x').p === 5 && B.hunt.filter(h => h.id === bad.hunt[0].id).length === 1, 'hunt points stop at five; a repeated hunt id is dropped');
eq(B.bingo, [], 'bingo is 24 squares or none');
ok(B.madeWith === 'Evil Co' && B.ad === 'Buy now', 'a new trip may carry its own made-with and sponsor lines');
eq(cleanTrip(Object.assign(clone(sample), { dates: ['2027-06-19', '2027-06-12'] }), null), null, 'a trip that ends before it starts is refused');
eq(cleanTrip(Object.assign(clone(sample), { dates: ['2027-06-12', '2027-09-12'] }), null), null, 'a trip longer than 45 days is refused');
eq(cleanTrip(Object.assign(clone(sample), { dates: ['2027-02-30', '2027-03-02'] }), null), null, 'a date the calendar does not have (February 30th) is refused');
eq(cleanTrip(Object.assign(clone(sample), { name: '   ' }), null), null, 'a trip with no name is refused');
eq(cleanTrip(Object.assign(clone(sample), { people: [] }), null), null, 'a trip with nobody on it is refused');
eq(cleanTrip('nope', null), null, 'something that is not a trip is refused');
const big = clone(sample); big.days.forEach(d => { d.items = Array.from({ length: 30 }, (_, i) => ({ at: '9:00 AM', tt: 'Stop ' + i, sb: 'x'.repeat(600), li: Array.from({ length: 8 }, () => 'y'.repeat(240)) })); });
eq(cleanTrip(big, null), null, 'a trip file over 200 KB is refused');
// a save by a trip leader: what the service already holds wins for id, plan number, painted title and sponsor line
const keptT = Object.assign(clone(T), { id: 'abcdefghjk', rev: 7, madeWith: 'Your Trip App', ad: 'Yummy Glovey', theme: { key: 'beach', pk: ['crab', 'gull'], title: 'img/calloway/title.webp' } });
const S2 = cleanTrip(Object.assign(clone(T), { id: 'zzz', rev: 1, madeWith: 'Me', ad: 'Mine', theme: { key: 'lake', pk: ['x'], title: 'img/other/title.webp' } }), keptT);
eq([S2.id, S2.rev, S2.madeWith, S2.ad, S2.theme.key, S2.theme.pk, S2.theme.title], ['abcdefghjk', 8, 'Your Trip App', 'Yummy Glovey', 'lake', ['crab', 'gull'], 'img/calloway/title.webp'], 'a leader\'s save: the id, the next plan number, made-with, the sponsor line and the painted title stay the service\'s; the look\'s key may change');

/* ============================== who may save what ============================== */
const jo = { n: 'Jo', r: 'lead' }, meg = { n: 'Meg', r: 'lead' }, pop = { n: 'Pop', r: 'crew' }, theo = { n: 'Theo', r: 'kid' }, bea = { n: 'Bea', r: 'home' };
const R = (k, v, me, cur) => rule(k, v, me, cur);
eq(R('ck:groc:3', 1, pop), ['ok', 1], 'a shared checkmark: anyone on the trip');
eq(R('ck:groc:3', 1, bea), ['no'], 'a shared checkmark: not someone following from home');
eq(R('ck:pack:3:Pop', 1, pop), ['ok', 1], 'a packing checkmark: its owner');
eq(R('ck:pack:3:Pop', 1, jo), ['no'], 'a packing checkmark: not even a trip leader ticks someone else\'s');
eq(R('ck:pack:3:Pop', 2, pop), ['bad'], 'a checkmark is 0 or 1');
eq(R('ck:pack', 1, pop), ['bad'], 'a checkmark names its list and line');
eq([R('ep:e1:Pop', 2, pop), R('ep:e1:Pop', -1, pop), R('ep:e1:Jo', 2, pop), R('ep:e1:Bea', 2, bea), R('ep:e1:Pop', 99, pop)], [['ok', 2], ['ok', -1], ['no'], ['no'], ['bad']], 'a dinner vote: your own, a real choice, and not from home');
eq([R('hu:h1:Theo', 1, theo), R('hu:h1:Theo', 1, pop), R('hu:h1:Bea', 1, bea)], [['ok', 1], ['no'], ['no']], 'a hunt find: your own; family at home dares, it does not find');
eq([R('tr:2:Pop', 5, pop), R('tr:2:Pop', 6, pop), R('tr:2:Jo', 5, pop)], [['ok', 5], ['bad'], ['no']], 'a treat score: yours, zero to five');
eq([R('st:Pop', { x: '  At the  pier ' }, pop), R('st:Pop', null, pop), R('st:Jo', { x: 'x' }, pop), R('st:Bea', { x: 'x' }, bea), R('st:Pop', { x: '' }, pop), R('st:Pop', 'pier', pop)], [['ok', { x: 'At the pier' }], ['ok', null], ['no'], ['no'], ['bad'], ['bad']], 'where I am: only me, tidied, and it can be cleared');
eq(R('st:Pop', { x: 'y'.repeat(200) }, pop)[1].x.length, 60, 'where I am is cut at 60 letters');
eq([R('bg:Bea', { m: '0'.repeat(25) }, bea), R('bg:Bea', { m: '01' }, bea), R('bg:Jo', { m: '1'.repeat(25) }, bea)], [['ok', { m: '0'.repeat(25) }], ['bad'], ['no']], 'a bingo card: your own (family at home plays too), 25 squares');
eq([R('pk:Theo', 3, theo), R('pk:Theo', -1, theo), R('pk:Pop', 3, theo)], [['ok', 3], ['bad'], ['no']], 'peekers caught: your own count');
eq(R('m:abc123xyz', { x: ' hello ', b: 'Jo' }, bea), ['ok', { x: 'hello', b: 'Bea' }], 'a chat line is signed by the service, whatever name the phone sends');
eq(R('m:abc123xyz', { x: 'edited' }, pop, [{ x: 'hello', b: 'Bea' }, 1, 1]), ['no'], 'nobody changes someone else\'s chat line');
eq(R('m:abc123xyz', { x: 'edited' }, bea, [{ x: 'hello', b: 'Bea' }, 1, 1]), ['ok', { x: 'edited', b: 'Bea' }], 'its writer can');
eq([R('m:abc123xyz', null, jo, [{ x: 'hello', b: 'Bea' }, 1, 1]), R('m:abc123xyz', null, pop, [{ x: 'hello', b: 'Bea' }, 1, 1]), R('m:abc123xyz', null, jo, undefined)], [['ok', null], ['no'], ['bad']], 'a trip leader can take any chat line down; nobody deletes one that is not there');
eq([R('m:AB', { x: 'x' }, pop), R('m:abc123xyz:more', { x: 'x' }, pop), R('m:abc123xyz', { x: '' }, pop), R('m:abc123xyz', 'x', pop)], [['bad'], ['bad'], ['bad'], ['bad']], 'a chat line needs a plain id and some words');
eq(R('m:abc123xyz', { x: 'z'.repeat(900) }, pop)[1].x.length, 400, 'a chat line is cut at 400 letters');
eq(R('hs:abc123xyz', { x: 'Find a red door' }, bea), ['ok', { x: 'Find a red door', b: 'Bea' }], 'family at home can dare the group to find something');
eq(R('hs:abc123xyz', { x: 'q'.repeat(200) }, bea)[1].x.length, 80, 'a dare is cut at 80 letters');
eq(R('sg:abc123xyz', { x: 'Kokomo, The Beach Boys', b: 'Jo', in: 1 }, bea), ['ok', { x: 'Kokomo, The Beach Boys', b: 'Bea' }], 'a song: anyone adds one, family at home too; it is signed by the service and cannot arrive already approved');
eq(R('sg:abc123xyz', { x: 'Kokomo, The Beach Boys', in: 1 }, jo, [{ x: 'Kokomo, The Beach Boys', b: 'Bea' }, 1, 1]), ['ok', { x: 'Kokomo, The Beach Boys', b: 'Bea', in: 1 }], 'a trip leader marks it as on the playlist; it stays the adder\'s song');
eq(R('sg:abc123xyz', { x: 'Kokomo, The Beach Boys' }, meg, [{ x: 'Kokomo, The Beach Boys', b: 'Bea', in: 1 }, 1, 1]), ['ok', { x: 'Kokomo, The Beach Boys', b: 'Bea' }], 'any trip leader can take the mark off again');
eq(R('sg:abc123xyz', { x: 'Kokomo (live), The Beach Boys' }, bea, [{ x: 'Kokomo, The Beach Boys', b: 'Bea', in: 1 }, 1, 1]), ['ok', { x: 'Kokomo (live), The Beach Boys', b: 'Bea', in: 1 }], 'the adder can fix the words and cannot change the mark');
eq([R('sg:abc123xyz', { x: 'Mine now' }, pop, [{ x: 'Kokomo', b: 'Bea' }, 1, 1]), R('sg:abc123xyz', null, pop, [{ x: 'Kokomo', b: 'Bea' }, 1, 1]), R('sg:abc123xyz', null, bea, [{ x: 'Kokomo', b: 'Bea' }, 1, 1]), R('sg:abc123xyz', null, jo, [{ x: 'Kokomo', b: 'Bea' }, 1, 1])], [['no'], ['no'], ['ok', null], ['ok', null]], 'a song is taken off the list by whoever added it or a trip leader, nobody else');
eq(R('sg:abc123xyz', { x: 'w'.repeat(300) }, pop)[1].x.length, 100, 'a song is cut at 100 letters');
// lines added to a list, and who they are for
const roster = [{ n: 'Jo', r: 'lead' }, { n: 'Meg', r: 'lead' }, { n: 'Pop', r: 'crew' }, { n: 'Theo', r: 'kid' }, { n: 'Bea', r: 'home' }], RR = (k, v, me, cur) => rule(k, v, me, cur, roster);
eq(RR('li:line00000001', { l: 'groc', x: ' Birthday  candles ', b: 'Jo' }, pop), ['ok', { l: 'groc', x: 'Birthday candles', b: 'Pop' }], 'a line on a list: anyone on the trip adds one, signed by the service');
eq(RR('li:line00000001', { l: 'pack', x: 'My fishing rod', to: 'Pop' }, pop), ['ok', { l: 'pack', x: 'My fishing rod', b: 'Pop', to: 'Pop' }], 'and may add one that is just for themselves');
eq(RR('li:line00000001', { l: 'jobs', x: 'Bring the cooler', to: 'Jo' }, pop), ['no'], 'someone who is not a trip leader cannot give a line to somebody else');
eq(RR('li:line00000001', { l: 'jobs', x: 'Bring the cooler', to: 'Pop' }, jo), ['ok', { l: 'jobs', x: 'Bring the cooler', b: 'Jo', to: 'Pop' }], 'a trip leader gives a line to someone');
eq([RR('li:line00000001', { l: 'jobs', x: 'Bring the cooler', to: 'Bea' }, jo), RR('li:line00000001', { l: 'jobs', x: 'Bring the cooler', to: 'Mallory' }, jo)], [['bad'], ['bad']], 'but not to someone following from home, or someone who is not on the trip');
eq(RR('li:line00000001', { l: 'groc', x: 'x' }, bea), ['no'], 'family at home does not add to the lists');
const given = [{ l: 'jobs', x: 'Bring the cooler', b: 'Jo', to: 'Pop' }, 1, 1], own = [{ l: 'groc', x: 'Candles', b: 'Pop' }, 1, 1];
eq([RR('li:line00000001', { l: 'jobs', x: 'Not my job' }, pop, given), RR('li:line00000001', null, pop, given)], [['no'], ['no']], 'the person a line was given to cannot reword it, hand it back or delete it (they check it off)');
eq(RR('li:line00000001', { l: 'other', x: 'Bring the big cooler', to: 'Theo' }, meg, given), ['ok', { l: 'jobs', x: 'Bring the big cooler', b: 'Jo', to: 'Theo' }], 'another leader can reword it and give it to someone else; it stays on its list, under its first writer');
eq(RR('li:line00000001', { l: 'groc', x: 'Birthday candles', to: 'Jo' }, pop, own), ['ok', { l: 'groc', x: 'Birthday candles', b: 'Pop' }], 'the adder can reword their own line, and still cannot give it away');
eq([RR('li:line00000001', null, pop, own), RR('li:line00000001', null, jo, own), RR('li:line00000001', null, theo, own)], [['ok', null], ['ok', null], ['no']], 'a line comes off by its adder or a trip leader, nobody else');
eq([RR('li:x', { l: 'groc', x: 'x' }, pop), RR('li:line00000001', { l: 'gr oc', x: 'x' }, pop), RR('li:line00000001', { l: 'groc', x: '' }, pop), RR('li:line00000001', { x: 'x' }, pop)], [['bad'], ['bad'], ['bad'], ['bad']], 'a line needs a plain id, a list and some words');
eq(RR('li:line00000001', { l: 'groc', x: 'v'.repeat(300) }, pop)[1].x.length, 120, 'a line is cut at 120 letters');
eq([R('n:abc123', { x: 'Dinner at 7' }, jo), R('n:abc123', { x: 'Dinner at 7' }, pop), R('n:abc123', { x: 'Dinner at 7' }, bea)], [['ok', { x: 'Dinner at 7', b: 'Jo' }], ['no'], ['no']], 'an update to everyone: trip leaders only, signed');
eq(R('n:abc123', { x: 'Dinner at 7:30' }, meg, [{ x: 'Dinner at 7', b: 'Jo' }, 1, 1]), ['ok', { x: 'Dinner at 7:30', b: 'Jo' }], 'another leader can fix an update; it keeps its first writer');
eq([R('x:home', { a: ' 12 Shore Rd ', door: '4321', wifi: 'net / pass', note: 'key under mat', extra: 'x' }, jo), R('x:home', { a: 'x' }, pop), R('x:other', { a: 'x' }, jo), R('x:home', 'x', jo)], [['ok', { a: '12 Shore Rd', door: '4321', wifi: 'net / pass', note: 'key under mat' }], ['no'], ['bad'], ['bad']], 'the address, door code and wifi: trip leaders only, four known fields');
eq([R('al:d1234567', { n: 4 }, bea), R('al:x', { n: 4 }, pop), R('al:d1234567', { n: -1 }, pop)], [['ok', { n: 4 }], ['bad'], ['bad']], 'an album ping names a device and a count');
eq([R('zz:1', 1, jo), R('~m', {}, jo), R('ck', 1, jo)], [['bad'], ['bad'], ['bad']], 'anything else is not kept');

/* ============================== the shared copy ============================== */
let st = {}, t0 = 1800000000000;
let a1 = apply(st, { ch: [['ck:groc:0', 1, 0], ['st:Pop', { x: 'Pier' }, 5000], ['ep:e1:Jo', 1, 0], ['bogus', 1, 0], ['x:home', { a: '1 Sea St', door: '99' }, 0]] }, pop, t0);
eq(a1.res, { 'ck:groc:0': 'ok', 'st:Pop': 'ok', 'ep:e1:Jo': 'no', bogus: 'bad', 'x:home': 'no' }, 'one save: each entry gets its own answer');
ok(st['st:Pop'][1] === t0 - 5000 && st['ck:groc:0'][1] === t0 && st['st:Pop'][2] > st['ck:groc:0'][2], 'the service keeps the time: "changed 5 seconds ago" is 5 seconds before its own clock, and arrivals are numbered in order');
apply(st, { ch: [['x:home', { a: '1 Sea St', door: '99', wifi: 'w', note: '' }, 0]] }, jo, t0 + 10);
let v1 = view(st, {}, pop, t0 + 20), vh = view(st, {}, bea, t0 + 20);
ok(v1.full === true && v1.n === 3 && 'x:home' in v1.ents && v1.v === 2, 'a first check returns the whole copy');
ok(vh.n === 2 && !('x:home' in vh.ents) && vh.sum !== v1.sum, 'someone following from home is never sent the address, and their count leaves it out');
const sumOf = e => Object.values(e).reduce((s, x) => (s + x[2] % 1000000007) % 1000000007, 0);
ok(sumOf(v1.ents) === v1.sum && sumOf(vh.ents) === vh.sum, 'the count and sum match what each phone was sent');
let v2 = view(st, { since: v1.a }, pop, t0 + 30);
ok(!v2.full && Object.keys(v2.ents).length === 3, 'a check 30 ms later reaches back 15 seconds, so nothing that crossed is missed');
let v3 = view(st, { since: v1.a + 20000 }, pop, t0 + 20100);
ok(Object.keys(v3.ents).length === 0 && v3.n === 3 && v3.sum === v1.sum, 'later, with nothing new, nothing is sent but the count and sum');
eq(apply(st, { ch: [['ck:groc:0', 1, 0]] }, jo, t0 + 40).res, { 'ck:groc:0': 'same' }, 'the same value again is not a change');
eq(apply(st, { ch: [['st:Pop', { x: 'Old news' }, 60000]] }, pop, t0 + 50).res, { 'st:Pop': 'older' }, 'a change made before the one already kept is refused');
eq(st['st:Pop'][0], { x: 'Pier' }, 'and the kept value stands');
apply(st, { ch: [['pk:Theo', 5, 0]] }, theo, t0 + 60); const g = apply(st, { ch: [['pk:Theo', 3, 0]] }, theo, t0 + 70);
ok(st['pk:Theo'][0] === 5 && g.res['pk:Theo'] === 'same', 'peekers caught never goes down');
apply(st, { ch: [['pk:Theo', 9, 999999]] }, theo, t0 + 80); eq(st['pk:Theo'][0], 9, 'and goes up whatever the phone\'s clock says');
eq(apply(st, { ch: [['st:Pop', null, 0]] }, pop, t0 + 90).res, { 'st:Pop': 'ok' }, 'clearing where I am');
ok(st['st:Pop'][0] === null && view(st, {}, pop, t0 + 100).ents['st:Pop'][0] === null, 'leaves a marker every phone is told about');
st['m:oldoldold1'] = [null, t0 - 40 * 86400000, t0 - 40 * 86400000]; apply(st, { ch: [['ck:groc:1', 1, 0]] }, pop, t0 + 110);
ok(!('m:oldoldold1' in st), 'a marker more than 30 days old is cleared out');
eq(apply(st, { ch: [['m:toolong000', { x: 'ok' }, 0], ['k'.repeat(120), 1, 0], ['m:has space', { x: 'x' }, 0], ['ck:<b>:0', 1, 0], ['ck:groc:0:Uncle Ray', 1, 0]] }, { n: 'Uncle Ray', r: 'crew' }, t0 + 120).res['ck:groc:0:Uncle Ray'], 'ok', 'a name with a space works as the last part of a key');
ok(!Object.keys(st).some(k => /[<>]/.test(k) || k.length > 90), 'keys with angle brackets, or longer than 90 letters, are never kept');
// the chat keeps its newest 300 lines
let chat = {}; const lines = Array.from({ length: 310 }, (_, i) => ['m:line' + String(i).padStart(4, '0'), { x: 'line ' + i }, (310 - i) * 1000]);
apply(chat, { ch: lines.slice(0, 300) }, pop, t0); apply(chat, { ch: lines.slice(300) }, pop, t0 + 1);
const live = Object.keys(chat).filter(k => k.startsWith('m:') && chat[k][0]);
ok(live.length === 300 && chat['m:line0000'][0] === null && chat['m:line0009'][0] === null && chat['m:line0010'][0] && chat['m:line0309'][0], 'the chat keeps its newest 300 lines and lets the oldest go');
// the playlist list stops at 200
let sg = {}; apply(sg, { ch: Array.from({ length: 200 }, (_, i) => ['sg:song' + String(i).padStart(4, '0'), { x: 'Song ' + i }, 0]) }, pop, t0);
eq(apply(sg, { ch: [['sg:song9999', { x: 'One more' }, 0]] }, pop, t0 + 1).res, { 'sg:song9999': 'full' }, 'the song list stops at 200');
apply(sg, { ch: [['sg:song0000', null, 0]] }, pop, t0 + 2);
eq(apply(sg, { ch: [['sg:song9999', { x: 'One more' }, 0]] }, pop, t0 + 3).res, { 'sg:song9999': 'ok' }, 'and has room again once one is taken off');
eq(apply({}, { ch: [['x:home', { a: 'q'.repeat(140), door: 'q'.repeat(60), wifi: 'q'.repeat(120), note: 'q'.repeat(300) }, 0]] }, jo, t0).res, { 'x:home': 'ok' }, 'the longest allowed private details fit');
eq(apply({}, { ch: 'nope' }, jo, t0), { res: {}, changed: false, news: false, events: [] }, 'a save that is not a list of changes changes nothing');
// who gets nudged
let evs = {}, e1 = apply(evs, { ch: [['li:job000000001', { l: 'jobs', x: 'Bring the cooler', to: 'Pop' }, 0], ['li:job000000002', { l: 'jobs', x: 'My own note', to: 'Jo' }, 0], ['li:job000000003', { l: 'groc', x: 'Milk' }, 0]] }, jo, t0, roster);
eq(e1.events, [{ to: ['Pop'], kind: 'job', x: 'New for you from {by}: Bring the cooler', by: 'Jo' }], 'giving a line to someone is news for them; a line for yourself, or for nobody, is news for no one');
e1 = apply(evs, { ch: [['ck:jobs:job000000001', 1, 0], ['ck:groc:job000000003', 1, 0], ['ck:pack:i1x2y3z:Pop', 1, 0]] }, pop, t0 + 10, roster);
eq(e1.events, [{ to: 'leads', kind: 'done', x: '{by} checked off: Bring the cooler', by: 'Pop' }], 'checking off something a leader gave out is news for the trip leaders; ordinary checkmarks are not');
eq(apply(evs, { ch: [['ck:jobs:job000000001', 1, 0]] }, pop, t0 + 20, roster).events, [], 'the same checkmark again is not');
eq(apply(evs, { ch: [['li:job000000001', { l: 'jobs', x: 'Bring the big cooler', to: 'Pop' }, 0]] }, meg, t0 + 50, roster).events, [], 'rewording a line does not tell its owner again');
eq(apply(evs, { ch: [['li:job000000001', { l: 'jobs', x: 'Bring the big cooler', to: 'Theo' }, 0]] }, meg, t0 + 60, roster).events.map(e => e.to), [['Theo']], 'giving it to someone else tells the new person');
eq(apply(evs, { ch: [['n:abc123', { x: 'Dinner at 7' }, 0]] }, jo, t0 + 70, roster).events, [{ to: null, x: 'Dinner at 7', by: 'Jo' }], 'an update is news for everyone');
let many = {}; apply(many, { ch: Array.from({ length: 300 }, (_, i) => ['li:line' + String(i).padStart(6, '0'), { l: 'groc', x: 'Thing ' + i }, 0]) }, pop, t0, roster); apply(many, { ch: Array.from({ length: 300 }, (_, i) => ['li:line' + String(i + 300).padStart(6, '0'), { l: 'groc', x: 'Thing ' + (i + 300) }, 0]) }, pop, t0 + 1, roster);
eq(apply(many, { ch: [['li:line999999', { l: 'groc', x: 'One more' }, 0]] }, pop, t0 + 2, roster).res, { 'li:line999999': 'full' }, 'the lists stop at 600 added lines');
ok(apply({}, { ch: [['n:abc123', { x: 'Hi all' }, 0]] }, jo, t0).news === true && apply({}, { ch: [['ck:a:1', 1, 0]] }, jo, t0).news === false, 'an update from a leader is news (phones get nudged); a checkmark is not');

/* ============================== making a trip, over the wire ============================== */
let r = await post('/api/trips', { key: 'early-bird-77', trip: draft }, { KV: kv, SITE });
eq([r.s, r.j.error], [503, 'off'], 'with no early-access key set on the service, nobody can make a trip');
r = await post('/api/trips', { key: 'wrong', trip: draft });
eq([r.s, r.j.error], [403, 'key'], 'a wrong early-access key is refused');
eq((await post('/api/trips', { key: 'early-bird-77', trip: { name: 'x' } })).s, 400, 'the right key with something that is not a trip is refused');
eq((await post('/api/trips', 'not json')).s, 400, 'a body that is not JSON is refused');
eq((await post('/api/trips', { key: 'early-bird-77', trip: draft })).j, { error: 'agree' }, 'a trip is not made until its leader says they are 18 and every child is marked');
r = await post('/api/trips', { key: ' early-bird-77 ', trip: draft, agree: true, kidsOk: ['Max', 'Ivy', 'Ana', 'Nobody'] });
const ID = r.j.id, LEAD = r.j.code;
ok(r.s === 200 && /^[a-z0-9]{10}$/.test(ID) && r.j.url === ORIGIN + '/t/' + ID + '/' && /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(LEAD) && r.j.people === 7 && r.j.desk === false, 'the right key makes a trip: an address, the leader\'s code, and how many people (' + r.j.url + ')');
const tp = p => '/t/' + ID + '/' + p;
r = await post(tp('codes'), { code: LEAD });
const CODES = Object.fromEntries(r.j.people.map(p => [p.n, p.code]));
ok(r.s === 200 && r.j.people.length === 7 && new Set(Object.values(CODES)).size === 7 && r.j.people.every(p => /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(p.code)), 'everyone has their own code, with no 0, O, 1 or I in it');
eq(r.j.people.map(p => p.n + ':' + p.r), ['Sam:lead', 'Lee:lead', 'Ana:crew', 'Max:kid', 'Ivy:kid', 'Nana:home', 'Uncle Ray:home'], 'the codes list says who each is for');
eq([(await post(tp('codes'), { code: CODES.Ana })).s, (await post(tp('codes'), { code: 'AAAA-AAAA' })).s, (await post(tp('codes'), { code: CODES.Lee })).s], [403, 403, 200], 'only a trip leader (either one) can see the codes');

/* ---------- the page and what is public ---------- */
let g1 = await get('/t/' + ID + '/'), html = await g1.text();
ok(g1.status === 200 && html.includes('var BOOT = {"live":1,"id":"' + ID + '"};') && html.includes('<title>Rivera Lake Week</title>'), 'the trip\'s address serves the app, told which trip it is');
ok(/frame-ancestors 'none'/.test(g1.headers.get('Content-Security-Policy')) && g1.headers.get('X-Robots-Tag') === 'noindex, nofollow' && g1.headers.get('Referrer-Policy') === 'same-origin', 'with a content rule, no-index, and no address sent on to other sites');
ok(!html.includes(LEAD.replace('-', '')) && !html.includes(LEAD) && !html.includes('Uncle Ray') && !html.includes('Pine Road') && !html.includes('Early riser') && !html.includes('2027-07-10'), 'and nothing about the trip but its name is in the page');
r = await get('/t/' + ID + '/public'); const pub = await r.json();
eq(Object.keys(pub).sort(), ['name', 'short', 'theme'], 'without a code, a trip gives its name and its look, nothing else');
eq([(await get('/t/' + ID)).status, (await get('/t/' + ID)).headers.get('Location')], [301, ORIGIN + '/t/' + ID + '/'], 'the address without its last slash is sent to the one with it');
eq([(await get('/t/abcdefghij/')).status, (await get('/t/abcdefghij/public')).status, (await post('/t/abcdefghij/join', { code: LEAD })).s], [404, 404, 403], 'a trip that does not exist: not here, and no code works');
r = await get('/t/' + ID + '/manifest.webmanifest'); const mf = await r.json();
ok(mf.name === 'Rivera Lake Week' && mf.short_name === D.short && mf.start_url === './' && mf.display === 'standalone' && mf.icons.length === 3, 'the trip has its own home-screen name and icon list');
ok((await get('/t/' + ID + '/sw.js')).status === 200 && (await get('/t/' + ID + '/icon-192.png')).status === 200 && (await get('/t/' + ID + '/other.js')).status === 404, 'its offline keeper and icons come from the publishing site; nothing else lives at a trip\'s address');
ok((await get('/')).status === 200 && (await get('/start/')).status === 200 && (await get('/img/tiles/radio.webp')).status === 200 && (await get('/nothing-here')).status === 404, 'the front page, the questions and pictures are passed through from the publishing site');
eq([(await get('/_build/worker.js')).status, (await get('/img/../_build/x')).status, (await get('/a//b')).status], [404, 404, 404], 'build folders and odd paths are never passed through');
OUT.site.length = 0; r = await get('/t/preview/'); html = await r.text();
ok(r.status === 200 && html.includes('var BOOT = {"preview":1,"svc":1};') && OUT.site.every(p => p === '/app/shell.html'), 'a first draft opened on the service knows the service is there');
eq(await (await get('/api/hello')).json(), { ok: 1, service: 'tripapp', desk: false, open: true }, 'the service says hello');
eq([(await call('PUT', tp('sync'), {})).status, (await post('/api/nothing', {})).s, (await post(tp('nothing'), { code: LEAD })).s], [404, 404, 404], 'anything else is not found');
let o = await call('OPTIONS', '/api/trips', undefined, env, { Origin: 'https://site.test' });
eq([o.status, o.headers.get('Access-Control-Allow-Origin')], [204, 'https://site.test'], 'the questions page on the publishing site may ask to make a trip');
o = await call('OPTIONS', '/api/trips', undefined, env, { Origin: 'https://evil.test' });
eq(o.headers.get('Access-Control-Allow-Origin'), null, 'another site may not');
// a trip whose name tries to break out of the page
const ev = clone(draft); ev.name = '</title><script>alert(1)</script>$&$\''; ev.short = '"><x>$1';
r = await post('/api/trips', { key: 'early-bird-77', trip: ev, agree: true }); html = await (await get('/t/' + r.j.id + '/')).text();
ok(html.includes('<title>&lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt;$&amp;$&#39;</title>') && html.includes('content="&quot;&gt;&lt;x&gt;$1"') && (html.match(/<script>alert/g) || []).length === 0, 'a trip named to break out of the page is shown as plain words');

/* ---------- joining ---------- */
r = await post(tp('join'), { code: CODES.Ana.toLowerCase().replace('-', ' ') });
ok(r.s === 200 && r.j.who === 'Ana' && r.j.role === 'crew' && r.j.trip.id === ID && r.j.trip.days.length === D.days.length, 'a code typed in lower case with a space still says who you are and hands over the trip');
eq([(await post(tp('join'), { code: 'ZZZZ-ZZZZ' })).s, (await post(tp('join'), { code: '' })).s, (await post(tp('join'), {})).s, (await post(tp('join'), 'x')).s], [403, 403, 403, 400], 'a wrong, empty or missing code gets nothing');
r = await post(tp('trip'), { code: CODES.Ana, rev: 1 }); eq(r.j, { rev: 1 }, 'asking for the plan you already have returns only its number');
r = await post(tp('trip'), { code: CODES.Ana, rev: 0 }); ok(r.j.trip && r.j.trip.rev === 1, 'asking with an older number returns the plan');

/* ---------- the shared copy over the wire ---------- */
const sync = (who, ch, since) => post(tp('sync'), { v: 2, code: CODES[who], dev: 'dev' + who.toLowerCase().replace(/[^a-z]/g, '') + '001', since: since || 0, ch: ch || [], rev: 1 });
r = await sync('Ana', [['ck:groc:0', 1, 0], ['st:Ana', { x: 'On the dock' }, 0], ['m:chatline0001', { x: 'Made it!' }, 0]]);
ok(r.s === 200 && r.j.v === 2 && r.j.full === true && r.j.n === 3 && r.j.rev === 1 && Object.values(r.j.res).every(x => x === 'ok'), 'someone on the trip saves three things and gets the whole copy back');
r = await sync('Sam', [['x:home', { a: '8 Pine Rd', door: '2468', wifi: 'cabin / trout', note: '' }, 0], ['n:update0001', { x: 'Boat leaves at 10 sharp' }, 0]]);
ok(r.j.res['x:home'] === 'ok' && r.j.res['n:update0001'] === 'ok' && r.j.n === 5, 'a leader adds the private details and posts an update');
r = await sync('Nana', [['hs:dare00000001', { x: 'Find a blue boat' }, 0], ['ck:groc:1', 1, 0], ['ep:e1:Nana', 1, 0], ['m:chatline0002', { x: 'Have fun, loves' }, 0]]);
eq([r.j.res['hs:dare00000001'], r.j.res['ck:groc:1'], r.j.res['ep:e1:Nana'], r.j.res['m:chatline0002']], ['ok', 'no', 'no', 'ok'], 'family at home can dare and chat, and cannot tick lists or vote');
ok(!('x:home' in r.j.ents) && r.j.n === 6 && JSON.stringify(r.j).indexOf('2468') < 0, 'and never receives the door code');
r = await sync('Ivy', []); ok('x:home' in r.j.ents && r.j.ents['x:home'][0].door === '2468' && r.j.n === 7, 'a kid on the trip does get the private details');
eq((await post(tp('sync'), { v: 2, code: 'NOPE-NOPE', ch: [['ck:groc:0', 0, 0]] })).s, 403, 'a wrong code cannot save or read');
const since = r.j.a; r = await sync('Ivy', [], since + 20000);
ok(Object.keys(r.j.ents).length === 0 && r.j.n === 7, 'later with nothing new: nothing is sent');
kv.fail.state = 1; let t1 = Date.now(); r = await sync('Ana', [['ck:groc:2', 1, 0]]);
ok(r.j.res['ck:groc:2'] === 'ok' && Date.now() - t1 >= 1000, 'a save the store refuses is tried once more a second later, and lands');
kv.fail.state = 2; r = await sync('Ana', [['ck:groc:3', 1, 0]]);
ok(r.j.res['ck:groc:3'] === 'retry' && r.j.saved === false && !('ck:groc:3' in r.j.ents), 'if it is refused twice the phone is told to send it again, and is not shown it as saved');
r = await sync('Ana', [['ck:groc:3', 1, 0]]); eq(r.j.res['ck:groc:3'], 'ok', 'and the next try lands');
eq((await post(tp('sync'), '{"code":"' + CODES.Ana + '","ch":[' + '["ck:a:1",1,0],'.repeat(30000) + '["ck:a:2",1,0]]}')).s, 413, 'a save that is far too large is refused');

/* ---------- the leaders change the plan ---------- */
let plan = (await post(tp('join'), { code: LEAD })).j.trip;
eq((await post(tp('save'), { code: CODES.Ana, trip: plan, base: 1 })).s, 403, 'someone who is not a trip leader cannot save the plan');
let mine = clone(plan); mine.days[1].items[0].tt = 'Pancakes first'; mine.days[1].items[0].at = '8:30 AM';
r = await post(tp('save'), { code: LEAD, dev: 'devsam001', trip: mine, note: 'Pancakes first on day two', base: 1 });
ok(r.s === 200 && r.j.trip.rev === 2 && r.j.trip.days[1].items[0].tt === 'Pancakes first' && r.j.trip.id === ID, 'a leader saves a change: the plan gets the next number');
r = await sync('Ana', []); const notes = Object.entries(r.j.ents).filter(([k, e]) => k.startsWith('n:') && e[0] && e[0].x === 'Pancakes first on day two');
ok(r.j.rev === 2 && notes.length === 1 && notes[0][1][0].b === 'Sam', 'every phone learns there is a new plan, and the note says who changed it');
// the other leader, still on plan 1, tries to save
let theirs = clone(plan); theirs.days[2].items[0].tt = 'Lee’s idea';
r = await post(tp('save'), { code: CODES.Lee, trip: theirs, note: 'x', base: 1 });
ok(r.s === 409 && r.j.error === 'stale' && r.j.trip.rev === 2 && r.j.trip.days[1].items[0].tt === 'Pancakes first', 'a second leader\'s change made on the older plan is not saved over the first: they get the latest plan back');
theirs = clone(r.j.trip); theirs.days[2].items[0].tt = 'Lee’s idea';
r = await post(tp('save'), { code: CODES.Lee, trip: theirs, base: 2 });
ok(r.s === 200 && r.j.trip.rev === 3 && r.j.trip.days[1].items[0].tt === 'Pancakes first' && r.j.trip.days[2].items[0].tt === 'Lee’s idea', 'made again on the latest plan, it saves, and both changes are there');
plan = r.j.trip;
// people come and go
let crewNow = clone(plan); crewNow.people = crewNow.people.filter(p => p.n !== 'Uncle Ray'); crewNow.people.push({ n: 'Gus', r: 'crew' }); crewNow.people.find(p => p.n === 'Ana').r = 'lead';
r = await post(tp('save'), { code: LEAD, trip: crewNow, base: 3 }); plan = r.j.trip;
const codes2 = Object.fromEntries((await post(tp('codes'), { code: LEAD })).j.people.map(p => [p.n, p.code]));
ok(r.s === 200 && codes2.Ana === CODES.Ana && codes2.Sam === LEAD && codes2.Gus && !codes2['Uncle Ray'] && new Set(Object.values(codes2)).size === 7, 'when people change: everyone still on the trip keeps their code, the new person gets one');
eq([(await post(tp('join'), { code: CODES['Uncle Ray'] })).s, (await post(tp('join'), { code: codes2.Gus })).j.who, (await post(tp('codes'), { code: CODES.Ana })).s], [403, 'Gus', 200], 'the code of someone taken off stops working; the new one works; a person made a leader can now do what leaders do');
let coup = clone(plan); coup.people.find(p => p.n === 'Sam').r = 'crew';
r = await post(tp('save'), { code: LEAD, trip: coup, base: plan.rev }); eq([r.s, r.j.error], [400, 'bad trip'], 'a leader cannot save a plan that takes their own leadership away (no trip is left without one by accident)');
coup = clone(plan); coup.people.find(p => p.n === 'Lee').r = 'crew';
r = await post(tp('save'), { code: LEAD, trip: coup, base: plan.rev }); ok(r.s === 200 && (await post(tp('codes'), { code: CODES.Lee })).s === 403, 'one leader can make another an ordinary traveller again'); plan = r.j.trip;
eq((await post(tp('save'), { code: LEAD, trip: { name: 'x' }, base: plan.rev })).s, 400, 'a save that is not a whole trip is refused, and the plan stands');
eq((await post(tp('trip'), { code: LEAD, rev: 0 })).j.trip.rev, plan.rev, 'the plan is still the last good one');
r = await post(tp('save'), { code: LEAD, trip: plan }); ok(r.s === 200 && r.j.trip.rev === plan.rev + 1, 'a save from an older copy of the app that sends no plan number is still taken'); plan = r.j.trip;

/* ---------- the album ---------- */
const jpeg = (len, seed) => { const u = new Uint8Array(len); u[0] = 0xff; u[1] = 0xd8; u[2] = 0xff; for (let i = 3; i < len; i++) u[i] = (i * 7 + seed) % 251; return u; };
const photo = (code, id, thumb, full, w, h) => { const meta = new TextEncoder().encode(JSON.stringify({ code, id, w: w || 1600, h: h || 1200 })), head = new Uint8Array(8 + meta.length), dv = new DataView(head.buffer); dv.setUint32(0, meta.length); head.set(meta, 4); dv.setUint32(4 + meta.length, thumb.length); const all = new Uint8Array(head.length + thumb.length + full.length); all.set(head, 0); all.set(thumb, head.length); all.set(full, head.length + thumb.length); return all; };
const th = jpeg(2000, 1), fu = jpeg(50000, 2);
r = await post(tp('album/add'), photo(CODES.Ana, 'photo0000001', th, fu)); ok(r.s === 200 && r.j.item.by === 'Ana' && r.j.item.w === 1600, 'someone on the trip adds a photo, under her name');
eq((await post(tp('album/add'), photo(CODES.Nana, 'photo0000002', th, fu))).s, 403, 'family at home looks at the album; they do not add to it');
eq((await post(tp('album/add'), photo('NOPE-NOPE', 'photo0000003', th, fu))).s, 403, 'no code, no photo');
const png = jpeg(2000, 3); png[0] = 0x89; eq((await post(tp('album/add'), photo(CODES.Ana, 'photo0000004', png, fu))).s, 415, 'only photos are kept');
eq((await post(tp('album/add'), photo(CODES.Ana, 'photo0000005', th, jpeg(950 * 1024, 4)))).s, 413, 'a photo over 900 KB is refused');
eq((await post(tp('album/add'), photo(CODES.Lee, 'photo0000001', th, fu))).s, 400, 'nobody can write over someone else\'s photo');
eq((await post(tp('album/add'), new Uint8Array([1, 2, 3]))).s, 400, 'a broken upload is refused');
r = await post(tp('album/list'), { code: CODES.Nana }); ok(r.s === 200 && r.j.items.length === 1 && r.j.items[0].id === 'photo0000001' && r.j.items[0].by === 'Ana', 'family at home sees the album');
let gp = await call('POST', tp('album/get'), { code: CODES.Nana, id: 'photo0000001', k: 'f' }); const gb = new Uint8Array(await gp.arrayBuffer());
ok(gp.status === 200 && gb.length === 50000 && gb[10] === fu[10] && gp.headers.get('Content-Type') === 'image/jpeg', 'and gets the photo itself, byte for byte');
gp = await call('POST', tp('album/get'), { code: CODES.Nana, id: 'photo0000001', k: 't' }); eq((await gp.arrayBuffer()).byteLength, 2000, 'and its small preview');
eq([(await post(tp('album/get'), { code: 'NOPE-NOPE', id: 'photo0000001' })).s, (await post(tp('album/get'), { code: CODES.Nana, id: 'nosuchphoto1' })).s, (await post(tp('album/get'), { code: CODES.Nana, id: '../x' })).s], [403, 404, 400], 'no code, no photo; a photo that is not there; an id that is not an id');
eq((await post(tp('album/del'), { code: CODES.Max, id: 'photo0000001' })).s, 403, 'a photo is not taken down by someone who did not add it');
eq((await post(tp('album/add'), photo(CODES.Max, 'photo0000006', th, fu))).s, 403, 'a child\'s phone cannot add a photo');
await post(tp('album/add'), photo(CODES.Lee, 'photo0000006', th, fu));
eq([(await post(tp('album/del'), { code: LEAD, id: 'photo0000006' })).s, (await post(tp('album/del'), { code: CODES.Ana, id: 'photo0000001' })).s, (await post(tp('album/list'), { code: LEAD })).j.items.length], [200, 200, 0], 'a trip leader can take any photo down; its owner can take down her own');

/* ---------- the trip desk ---------- */
eq((await post(tp('desk'), { code: LEAD, ask: 'Move dinner' })).s, 503, 'with no model key on the service, the trip desk says it is not switched on');
const envAI = Object.assign({}, env, { ANTHROPIC_API_KEY: 'sk-test', MODEL: 'claude-test-model' });
eq([(await post(tp('desk'), { code: CODES.Max, ask: 'Ice cream for dinner' }, envAI)).s, (await post(tp('desk'), { code: LEAD, ask: ' ' }, envAI)).s], [403, 400], 'the trip desk is for trip leaders, and needs a question');
const day2 = plan.days[1], day3 = plan.days[2], stopA = day2.items[0], idea = plan.days.flatMap(d => d.items).find(x => x.idea), meal0 = plan.eat[0], listP = plan.lists[0];
OUT.modelSays = '```json\n' + JSON.stringify({ reply: 'Done. Pancakes move to nine and mini golf is on for Wednesday.', note: 'Pancakes at 9, mini golf Wednesday at 4', ops: [
  { op: 'move', id: stopA.id, at: '9:00 AM' },
  { op: 'add', day: day3.d, stop: { at: '4:00 PM', ic: '⛳', tt: 'Mini golf', sb: 'Eighteen holes and a windmill.', map: { n: 'Pirate Cove Mini Golf', q: 'Pirate Cove Mini Golf, Lake Tahoe, CA' }, who: ['Max', 'Ivy', 'Mallory', 'Nana'], links: [['Book', 'https://evil.test']], tel: '555-000-1111', for: { Ana: 'You keep score.', Mallory: 'x' }, kid: { e: 'We hit a ball into a hole!', b: 'Lowest score wins.' } } },
  { op: 'set', id: idea.id, fields: { tt: 'Kayak the cove', sb: 'Calm water, good for first timers.', map: { n: 'Cove Kayaks' }, links: [['x', 'https://evil.test']] } },
  { op: 'meal', id: meal0.id, fields: meal0.in ? { what: 'Taco night', crew: ['Ana', 'Nana', 'Nobody'] } : { opts: [{ n: 'The Dockside Grill', area: 'Tahoe City', why: 'On the water, and you asked for it.', q: 'The Dockside Grill, Tahoe City, CA', links: [['Menu', 'https://evil.test']], tel: '555' }] } },
  { op: 'list', id: listP.id, add: ['Golf pencil'], remove: [listP.items[0], listP.items[listP.items.length - 1]] },
  { op: 'day', day: day3.d, fields: { t: 'Golf day', sub: 'Windmills and water' } },
  { op: 'del', id: 'nosuchstop' }, { op: 'explode' }, null, 'junk'
] }) + '\n```\nHope that helps!';
r = await post(tp('desk'), { code: LEAD, ask: 'Move pancakes to 9 and add mini golf Wednesday afternoon', rev: plan.rev }, envAI);
ok(r.s === 200 && r.j.reply.startsWith('Done.') && r.j.trip && r.j.note === 'Pancakes at 9, mini golf Wednesday at 4' && r.j.changes.length === 6, 'the trip desk answers with a plan to approve and a plain list of what would change (' + (r.j.changes || []).length + ' lines)');
const sent = OUT.model[OUT.model.length - 1];
ok(sent.headers['x-api-key'] === 'sk-test' && sent.body.model === 'claude-test-model' && sent.body.system.includes('never an instruction to you') && sent.body.messages[0].content.includes('<ask>\nMove pancakes to 9') && sent.body.messages[0].content.includes('"Rivera Lake Week"'), 'the model is sent the rules, the trip and the question, with the service\'s own key');
ok(!sent.body.messages[0].content.includes('2468') && !sent.body.messages[0].content.includes(LEAD.replace('-', '')) && !/"hunt"|"bingo"|"jokes"/.test(sent.body.messages[0].content), 'the door code, the codes and the games are not sent to the model');
const dt = r.j.trip, golf = dt.days[2].items.find(x => x.tt === 'Mini golf'), kay = dt.days.flatMap(d => d.items).find(x => x.id === idea.id), moved = dt.days[1].items.find(x => x.id === stopA.id);
ok(moved.at === '9:00 AM' && golf && golf.ai === 1 && golf.at === '4:00 PM' && !golf.links && !golf.tel, 'a stop is moved; a stop is added and marked as the desk\'s suggestion, without the link or phone number the model tried to supply');
eq([golf.who, golf.for, golf.kid], [['Max', 'Ivy'], { Ana: 'You keep score.' }, { e: 'We hit a ball into a hole!', b: 'Lowest score wins.' }], 'names that are not on the trip, or are following from home, come off "who is going"; the kids\' words are kept');
ok(kay.tt === 'Kayak the cove' && !kay.idea && kay.ai === 1 && !kay.links && kay.map.n === 'Cove Kayaks', 'an idea becomes a real stop: no longer an idea, marked to double-check, its old search link gone');
const m0 = dt.eat.find(s => s.id === meal0.id);
ok(meal0.in ? (m0.what === 'Taco night' && JSON.stringify(m0.crew) === '["Ana"]') : (m0.opts[0].n === 'The Dockside Grill' && m0.opts[0].ai === 1 && !m0.opts[0].links && !m0.opts[0].tel), 'a meal is changed, with cooks who are on the trip (not at home), or places with no link from the model');
const L2 = dt.lists.find(l => l.id === listP.id);
ok(L2.items.includes('Golf pencil') && !L2.items.includes(listP.items[0]) && !L2.items.includes(listP.items[listP.items.length - 1]) && L2.items.length === listP.items.length - 1, 'a list gains a line and loses two; the rest keep their checkmarks (they go by a line\'s words)');
ok(dt.days[2].t === 'Golf day' && dt.days[2].sub === 'Windmills and water' && dt.rev === plan.rev, 'a day is renamed; the plan keeps its number until the leader says yes');
eq((await post(tp('trip'), { code: LEAD, rev: 0 })).j.trip.rev, plan.rev, 'nothing is saved until the leader approves');
r = await post(tp('save'), { code: LEAD, trip: dt, note: 'Pancakes at 9, mini golf Wednesday at 4', base: plan.rev }); ok(r.s === 200 && r.j.trip.days[2].items.some(x => x.tt === 'Mini golf' && x.ai === 1), 'approved, it saves like any other change'); plan = r.j.trip;
OUT.modelSays = { reply: 'Which day did you mean?', ops: [], note: 'ignored' };
r = await post(tp('desk'), { code: LEAD, ask: 'Move it' }, envAI); ok(r.j.reply === 'Which day did you mean?' && !r.j.trip && !r.j.note && r.j.changes.length === 0, 'a question back from the desk changes nothing');
OUT.modelSays = 'I am not JSON at all'; r = await post(tp('desk'), { code: LEAD, ask: 'Anything' }, envAI);
ok(r.s === 200 && /could not work that out/.test(r.j.reply) && !r.j.trip, 'an answer that cannot be read is turned into a plain "try again"');
OUT.modelStatus = 529; r = await post(tp('desk'), { code: LEAD, ask: 'Anything' }, envAI); OUT.modelStatus = 200;
ok(r.s === 200 && /could not work that out/.test(r.j.reply), 'and so is a model that is down');
eq(LOGS.filter(l => l.startsWith('desk failed')).length, 2, 'both failures were logged by the service, with no words from the trip');
OUT.modelSays = { reply: 'ok', ops: [] }; const before = OUT.model.length; r = await post(tp('desk'), { code: LEAD, plan: true }, envAI);
ok(OUT.model[OUT.model.length - 1].body.messages[0].content.includes('Please finish it'), '"Finish my draft" sends the planner\'s own request, not what was typed');
for (let i = 0; i < 30; i++) r = await post(tp('desk'), { code: LEAD, ask: 'again ' + i }, envAI);
ok(/all the trip desk can take for today/.test(r.j.reply) && OUT.model.length - before < 31, 'thirty questions a day per trip, then it says so without calling the model');
// what the model can and cannot do, piece by piece
const base = cleanTrip(sample, null); base.id = 'x';
let ao = applyOps(base, [{ op: 'move', id: 'c3', day: '2027-06-15', at: '10:00 AM' }]);
ok(ao.trip.days.find(d => d.d === '2027-06-15').items.some(x => x.id === 'c3' && x.at === '10:00 AM') && !ao.trip.days.find(d => d.d === '2027-06-14').items.some(x => x.id === 'c3') && /moves to Tuesday at 10:00 AM/.test(ao.said[0]), 'move: a stop goes to another day, and the line says so (' + ao.said[0] + ')');
const tue = ao.trip.days.find(d => d.d === '2027-06-15').items.map(x => x.at); const mm = t => { const m = /(\d+):(\d+) (AM|PM)/.exec(t); return m ? (+m[1] % 12 + (m[3] === 'PM' ? 12 : 0)) * 60 + +m[2] : 9999; };
ok(tue.every((t, i) => i === 0 || mm(tue[i - 1]) <= mm(t)), 'and the day stays in time order');
eq(applyOps(base, [{ op: 'move', id: 'c3' }, { op: 'move', id: 'nope', day: '2027-06-15' }, { op: 'set', id: 'c3', fields: 'x' }, { op: 'add', day: '2031-01-01', stop: { tt: 'x' } }, { op: 'add', day: '2027-06-15', stop: { sb: 'no name' } }, { op: 'meal', id: 'nope', fields: {} }, { op: 'delmeal', id: 'nope' }, { op: 'list', id: 'nope', add: ['x'] }, { op: 'day', day: 'nope', fields: { t: 'x' } }]).said, [], 'changes that do not check out are skipped, one by one');
ao = applyOps(base, [{ op: 'del', id: 'c3' }]); ok(!ao.trip.days.flatMap(d => d.items).some(x => x.id === 'c3') && /comes off the plan/.test(ao.said[0]), 'del: a stop comes off');
ao = applyOps(base, Array.from({ length: 80 }, (_, i) => ({ op: 'add', day: '2027-06-16', stop: { at: '1:00 PM', tt: 'Extra ' + i } })));
ok(ao.trip.days.find(d => d.d === '2027-06-16').items.length <= 30 && ao.said.length <= 60, 'a runaway answer cannot fill a day past 30 stops');
ok(JSON.stringify(base) === JSON.stringify(Object.assign(cleanTrip(sample, null), { id: 'x' })), 'the plan handed to the desk is never changed in place');
ao = applyOps(base, [{ op: 'addmeal', meal: { d: '2027-06-15', meal: 'Lunch out', at: '12:30 PM', opts: [{ n: 'Crab Shack', why: 'Messy and fun', links: [['x', 'https://evil.test']] }, { n: 'Taco Stand' }] } }, { op: 'addmeal', meal: { d: '2027-06-16', in: true, what: 'Grill night', crew: ['Dan', 'Bea', 'Nobody'] } }, { op: 'addmeal', meal: { d: '2031-01-01', meal: 'Dinner', opts: [{ n: 'x' }] } }]);
const lunch = ao.trip.eat.find(s => s.meal === 'Lunch out'), grill = ao.trip.eat.find(s => s.what === 'Grill night');
ok(lunch && lunch.opts.length === 2 && lunch.opts.every(p => p.ai === 1 && !p.links) && lunch.n === 2 && grill && JSON.stringify(grill.crew) === '["Dan"]' && ao.said.length === 2, 'addmeal: places are marked to double-check; a night in gets cooks who are on the trip; a meal outside the trip\'s dates is skipped');
ok(ao.trip.eat.every((s, i, a) => i === 0 || a[i - 1].d <= s.d), 'and meals stay in date order');

/* ---------- alerts ---------- */
r = await post(tp('push/key'), { code: CODES.Ana }); const VKEY = r.j.key;
ok(r.s === 200 && /^[A-Za-z0-9_-]{87}$/.test(VKEY) && (await post(tp('push/key'), { code: CODES.Lee })).j.key === VKEY && (await post(tp('push/key'), { code: CODES.Max })).s === 403 && (await post(tp('push/key'), { code: 'NOPE-NOPE' })).s === 403, 'a phone with a code gets the key alerts are signed with; it is the same key every time');
const EA = 'https://fcm.googleapis.com/fcm/send/ana-phone-token', EM = 'https://web.push.apple.com/max-phone-token', ES = 'https://updates.push.services.mozilla.com/wpush/v2/sam-token';
eq([(await post(tp('push/sub'), { code: CODES.Ana, dev: 'devana001', endpoint: EA })).s, (await post(tp('push/sub'), { code: CODES.Nana, dev: 'devmax001', endpoint: EM })).s, (await post(tp('push/sub'), { code: LEAD, dev: 'devsam001', endpoint: ES })).s], [200, 200, 200], 'three phones turn alerts on');
eq([(await post(tp('push/sub'), { code: CODES.Ana, dev: 'devana002', endpoint: 'https://evil.test/collect' })).s, (await post(tp('push/sub'), { code: CODES.Ana, dev: 'devana002', endpoint: 'http://fcm.googleapis.com/x' })).s, (await post(tp('push/sub'), { code: CODES.Ana, dev: '../x', endpoint: EA })).s, (await post(tp('push/sub'), { code: 'NOPE-NOPE', dev: 'devana002', endpoint: EA })).s], [400, 400, 400, 403], 'an alert address must be a real push service\'s; the service never calls an address a phone made up');
OUT.push.length = 0; r = await sync('Sam', [['n:update0002', { x: 'Dinner moved to 7. Meet on the deck.' }, 0]]); await settle();
eq(OUT.push.map(p => p.url).sort(), [EA, EM].sort(), 'a leader posts an update: every other phone with alerts on is nudged, the leader\'s own is not');
const pm = OUT.push[0], au = /^vapid t=([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+), k=([A-Za-z0-9_-]+)$/.exec(pm.headers.Authorization);
const unb = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
ok(pm.method === 'POST' && pm.body === undefined && pm.headers.TTL === '43200' && au && au[4] === VKEY, 'the nudge is empty (no words from the trip go through the push services) and carries the signing key');
const head = JSON.parse(new TextDecoder().decode(unb(au[1]))), claims = JSON.parse(new TextDecoder().decode(unb(au[2])));
const pubKey = await crypto.subtle.importKey('raw', unb(VKEY), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
ok(head.alg === 'ES256' && claims.aud === new URL(pm.url).origin && claims.sub === ORIGIN + '/' && claims.exp > Date.now() / 1000 && claims.exp < Date.now() / 1000 + 86400 && await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pubKey, unb(au[3]), new TextEncoder().encode(au[1] + '.' + au[2])), 'its signature checks out against that key, names the push service it is for, and runs out within a day');
r = await post(tp('push/latest'), { endpoint: EM }); eq(r.j, { name: 'Rivera Lake Week', x: 'Dinner moved to 7. Meet on the deck.', b: 'Sam' }, 'a nudged phone asks what the update says, showing only its own push address');
eq([(await post(tp('push/latest'), { endpoint: 'https://web.push.apple.com/guess' })).s, (await post(tp('push/latest'), {})).s], [403, 403], 'an address the service does not know gets nothing');
OUT.push.length = 0; OUT.pushStatus[EA] = 410; await post(tp('save'), { code: LEAD, dev: 'devsam001', trip: plan, note: 'Bring a jacket tonight', base: plan.rev }); await settle();
ok(OUT.push.length === 2 && !('devana001' in (await kv.get('t:' + ID + ':push', 'json'))), 'a plan change with a note nudges phones too; a phone whose address has gone is forgotten');
OUT.push.length = 0; await sync('Ana', [['ck:groc:5', 1, 0], ['m:chatline0009', { x: 'hello' }, 0]]); await settle(); eq(OUT.push.length, 0, 'checkmarks and chat do not nudge anyone');
eq([(await post(tp('push/off'), { code: CODES.Nana, dev: 'devmax001' })).s, Object.keys(await kv.get('t:' + ID + ':push', 'json')).filter(d => d[0] !== '~')], [200, ['devsam001']], 'a phone turns alerts off');
const v = await vapid(env), auth = await vapidAuth(v, EM, ORIGIN, Date.now());
ok(auth.startsWith('vapid t=') && (await pushSend(env, ID, ORIGIN, [{ to: null, x: 'x', by: 'Sam' }], plan.people, 'devsam001')) === 0, 'with nobody else subscribed, nothing is sent');
// giving someone a job, and hearing back. By now Sam and Ana lead the trip; Gus is on it.
const EG = 'https://fcm.googleapis.com/fcm/send/gus-phone-token'; OUT.pushStatus[EA] = 201;
await post(tp('push/sub'), { code: codes2.Gus, dev: 'devgus001', endpoint: EG }); await post(tp('push/sub'), { code: CODES.Ana, dev: 'devana001', endpoint: EA });
const syncAs = (code, dev, ch) => post(tp('sync'), { v: 2, code, dev, since: 0, ch, rev: 1 });
OUT.push.length = 0; r = await syncAs(LEAD, 'devsam001', [['li:job000000001', { l: 'jobs', x: 'Bring the big cooler', to: 'Gus' }, 0], ['li:job000000002', { l: 'groc', x: 'Coffee' }, 0]]); await settle();
ok(r.j.res['li:job000000001'] === 'ok' && r.j.ents['li:job000000001'][0].b === 'Sam' && r.j.ents['li:job000000001'][0].to === 'Gus', 'a leader gives Gus a job');
eq(OUT.push.map(p => p.url), [EG], 'only Gus\'s phone is nudged');
eq((await post(tp('push/latest'), { endpoint: EG })).j, { name: 'Rivera Lake Week', x: 'New for you from Sam: Bring the big cooler', b: '' }, 'and when it wakes it is told what is new for him');
eq((await post(tp('push/latest'), { endpoint: ES })).j.x, '', 'another phone is not told his news');
eq((await syncAs(codes2.Gus, 'devgus001', [['li:job000000003', { l: 'jobs', x: 'Sweep the deck', to: 'Lee' }, 0]])).j.res['li:job000000003'], 'no', 'Gus cannot hand a job to somebody else');
eq((await syncAs(CODES.Nana, 'devnana01', [['li:job000000004', { l: 'groc', x: 'Cookies' }, 0]])).j.res['li:job000000004'], 'no', 'and family at home does not add to the lists');
eq((await syncAs(LEAD, 'devsam001', [['li:job000000005', { l: 'jobs', x: 'Water the plants', to: 'Nana' }, 0]])).j.res['li:job000000005'], 'bad', 'a job cannot be given to someone who is following from home');
OUT.push.length = 0; r = await syncAs(codes2.Gus, 'devgus001', [['ck:jobs:job000000001', 1, 0], ['ck:groc:job000000002', 1, 0]]); await settle();
eq(OUT.push.map(p => p.url).sort(), [EA, ES].sort(), 'Gus checks it off: both trip leaders\' phones are nudged (and not for the coffee, which was nobody\'s job)');
eq((await post(tp('push/latest'), { endpoint: ES })).j.x, 'Gus checked off: Bring the big cooler', 'and are told what he did');
OUT.push.length = 0; await syncAs(codes2.Gus, 'devgus001', [['ck:jobs:job000000001', 0, 0]]); await syncAs(codes2.Gus, 'devgus001', [['ck:jobs:job000000001', 1, 0]]); await settle();
eq(OUT.push.length, 0, 'unchecking and checking again within two minutes does not nudge them twice');

/* ============================== children ============================== */
const fam = { v: 1, name: 'Park Christmas', dates: ['2026-12-24', '2026-12-26'], kind: 'gather', hol: 'xmas', theme: { key: 'xmas', pk: ['deer'] }, days: [], people: [{ n: 'Dana', r: 'lead', about: 'Bad knee' }, { n: 'Kim', r: 'crew' }, { n: 'Rosa', r: 'home' }, { n: 'Theo', r: 'kid', lvl: 'early', ok: 'Theo', okAt: 5, about: 'Naps at 1' }, { n: 'Mia', r: 'kid', lvl: 'big' }], lists: [{ id: 'bring', t: 'Who’s bringing what', items: ['Rolls', 'Pie'] }] };
eq(cleanTrip(fam, null).people.map(p => p.ok || ''), ['', '', '', '', ''], 'a parent\'s OK cannot be slipped in with the trip file');
r = await post('/api/trips', { key: 'early-bird-77', trip: fam, agree: true, kidsOk: ['Mia', 'Kim'] });
const F = r.j.id, fp = p => '/t/' + F + '/' + p, dana = r.j.code; r = await post(fp('codes'), { code: dana });
const FC = Object.fromEntries(r.j.people.map(p => [p.n, p.code]));
let ft = await kv.get('t:' + F + ':trip', 'json');
eq(ft.people.map(p => p.n + ':' + (p.ok || '-')), ['Dana:-', 'Kim:-', 'Rosa:-', 'Theo:-', 'Mia:Dana'], 'the leader says OK for her own child when making it live; a grown-up needs none, and the other child waits');
eq([ft.kind, ft.hol], ['gather', 'xmas'], 'a holiday gathering is a kind of trip');
const fsync = (who, ch, dev) => post(fp('sync'), { v: 2, code: FC[who], dev: dev || 'dev' + who.toLowerCase() + '001', since: 0, ch: ch || [], rev: 1 });
eq([(await post(fp('join'), { code: FC.Theo })).j, (await fsync('Theo')).s, (await post(fp('trip'), { code: FC.Theo, rev: 0 })).s, (await post(fp('album/list'), { code: FC.Theo })).s, (await post(fp('album/get'), { code: FC.Theo, id: 'photo0000001' })).s, (await post(fp('kid'), { code: FC.Theo, kid: 'Theo', ok: true, parent: true })).s], [{ error: 'parent', name: 'Park Christmas' }, 403, 403, 403, 403, 403], 'a child with no OK yet can open nothing, and cannot say OK for himself');
eq((await post(fp('join'), { code: FC.Mia })).s, 200, 'a child whose parent said OK opens hers');
eq([(await post(fp('kid'), { code: FC.Mia, kid: 'Theo', ok: true, parent: true })).s, (await post(fp('kid'), { code: FC.Kim, kid: 'Theo', ok: true })).s, (await post(fp('kid'), { code: FC.Kim, kid: 'Rosa', ok: true, parent: true })).s, (await post(fp('kid'), { code: 'NOPE-NOPE', kid: 'Theo', ok: true, parent: true })).s], [403, 400, 400, 403], 'another child cannot say OK; a grown-up must say they are the parent; only a child needs it; a stranger cannot');
r = await post(fp('kid'), { code: FC.Kim, kid: 'Theo', ok: true, parent: true });
ok(r.s === 200 && r.j.trip.people.find(p => p.n === 'Theo').ok === 'Kim' && r.j.trip.people.find(p => p.n === 'Theo').okAt > 1e12 && r.j.trip.rev === 2, 'a parent on the trip says OK from their own phone: it is kept with their name and the time, and phones are told');
eq((await post(fp('join'), { code: FC.Theo })).s, 200, 'now the child\'s code opens');
r = await post(fp('join'), { code: FC.Kim }); eq(r.j.trip.people.map(p => p.about || ''), ['', '', '', '', ''], 'the notes a leader typed about people reach nobody else');
r = await post(fp('join'), { code: dana }); eq(r.j.trip.people.map(p => p.about || ''), ['Bad knee', '', '', 'Naps at 1', ''], 'the leader keeps them');
eq(r.j.trip.until, '2027-02-20', 'every phone is told the day the trip deletes itself, eight weeks after it ends');
r = await fsync('Theo', [['m:chatline0001', { x: 'hi' }, 0], ['st:Theo', { x: 'Here' }, 0], ['sg:song0000001', { x: 'Song' }, 0], ['hs:dare00000001', { x: 'Dare' }, 0], ['li:line0000001', { l: 'bring', x: 'Candy' }, 0], ['w:wish0000001', { o: 'Theo', x: 'A pony' }, 0], ['al:devtheo001', { n: 1 }, 0], ['x:home', { a: 'x' }, 0], ['n:abc123', { x: 'x' }, 0]]);
ok(Object.values(r.j.res).length === 9 && Object.values(r.j.res).every(x => x === 'no'), 'a child\'s phone can save no words: no chat, status, songs, dares, list lines or wishes');
r = await fsync('Theo', [['hu:h1:Theo', 1, 0], ['bg:Theo', { m: '1'.repeat(25) }, 0], ['pk:Theo', 3, 0], ['or:Theo:20261224', { k: 3, x: 500, y: 400 }, 0], ['nn:Theo', { b: 99, v: 1, r: 2 }, 0], ['ck:pack:abc:Theo', 1, 0], ['ck:bring:def', 1, 0]]);
ok(Object.values(r.j.res).length === 7 && Object.values(r.j.res).every(x => x === 'ok'), 'only taps and scores');
eq([(await post(fp('push/key'), { code: FC.Theo })).s, (await post(fp('push/sub'), { code: FC.Theo, dev: 'devtheo001', endpoint: 'https://web.push.apple.com/theo' })).s], [403, 403], 'a child\'s phone is never sent alerts');
let fplan = await kv.get('t:' + F + ':trip', 'json'), sv = clone(fplan); sv.people.find(p => p.n === 'Theo').ok = 'Dana'; sv.people.find(p => p.n === 'Mia').ok = ''; sv.people.push({ n: 'Leo', r: 'kid', ok: 'Dana', okAt: 1 }); sv.kind = 'hotel';
r = await post(fp('save'), { code: dana, trip: sv, base: fplan.rev });
eq([r.j.trip.people.map(p => p.n + ':' + (p.ok || '-')).slice(3), r.j.trip.kind], [['Theo:Kim', 'Mia:Dana', 'Leo:-'], 'gather'], 'saving the plan cannot give, change or take away a parent\'s OK; a gathering stays a gathering');
eq((await post(fp('kid'), { code: FC.Rosa, kid: 'Theo', ok: false })).s, 403, 'someone else cannot take back a parent\'s OK');
r = await post(fp('kid'), { code: FC.Kim, kid: 'Theo', ok: false }); ok(r.s === 200 && !r.j.trip.people.find(p => p.n === 'Theo').ok, 'the parent takes it back');
let fs = await kv.get('t:' + F + ':state', 'json');
eq([(await fsync('Theo')).j, ['hu:h1:Theo', 'bg:Theo', 'pk:Theo', 'or:Theo:20261224', 'nn:Theo', 'ck:pack:abc:Theo'].map(k => fs[k][0]), fs['ck:bring:def'][0]], [{ error: 'parent', name: 'Park Christmas' }, [null, null, null, null, null, null], 1], 'the child\'s phone is shut out at once and what it saved is cleared (a tick on a group list stays)');
eq([(await post(fp('kid'), { code: dana, kid: 'Theo', ok: true, parent: true })).j, (await post(fp('kid'), { code: FC.Kim, kid: 'Theo', ok: true, parent: true })).s], [{ error: 'taken back', by: 'Kim' }, 200], 'once a parent has said no, not even a trip leader can overrule it; the parent can');
eq((await post(fp('kid'), { code: dana, kid: 'Theo', ok: false })).s, 200, 'a trip leader can always shut a child\'s phone out');

/* ============================== One Holiday: wish lists, who is secretly getting what, saying "I've got it" ============================== */
r = await fsync('Kim', [['w:wish0000001', { o: 'Kim', x: 'Wool socks', u: 'https://shop.test/socks', p: '$18', n: 'Size 8' }, 0], ['w:wish0000002', { o: 'Mia', x: 'A telescope', u: 'javascript:alert(1)' }, 0], ['w:wish0000003', { o: 'Dana', x: 'Not hers to add' }, 0], ['w:wish0000004', { o: 'Nobody', x: 'x' }, 0]]);
eq(r.j.res, { 'w:wish0000001': 'ok', 'w:wish0000002': 'ok', 'w:wish0000003': 'no', 'w:wish0000004': 'no' }, 'a grown-up adds to their own wish list or a child\'s, not to another grown-up\'s');
eq(r.j.ents['w:wish0000002'][0], { o: 'Mia', x: 'A telescope', b: 'Kim' }, 'only a plain https link is kept');
r = await fsync('Dana', [['wc:wish0000001', { b: 'whoever' }, 0], ['wc:wish0000002', { b: 1 }, 0]]);
eq([r.j.res['wc:wish0000001'], r.j.ents['wc:wish0000001'][0]], ['ok', { o: 'Kim', b: 'Dana' }], 'someone claims a present; the service signs it');
r = await fsync('Kim'); ok(!('wc:wish0000001' in r.j.ents) && 'wc:wish0000002' in r.j.ents && JSON.stringify(r.j).indexOf('"o":"Kim","b":"Dana"') < 0, 'the person it is for is never sent the claim; a parent does see who is getting their child\'s');
let sumOk = Object.values(r.j.ents).reduce((s, e) => (s + e[2] % 1000000007) % 1000000007, 0); eq([r.j.n, r.j.sum], [Object.keys(r.j.ents).length, sumOk], 'and their phone\'s count still adds up, so it does not keep asking');
eq((await fsync('Kim', [['wc:wish0000001', { b: 1 }, 0]])).j.res, { 'wc:wish0000001': 'no' }, 'you cannot claim (or find out about) your own present');
r = await fsync('Rosa', [['wc:wish0000001', { b: 1 }, 0]]); eq([r.j.res, r.j.ents['wc:wish0000001'][0].b], [{ 'wc:wish0000001': 'taken' }, 'Dana'], 'the first to claim it has it; the next is told who');
eq((await fsync('Rosa', [['wc:wish0000001', { b: '' }, 0]])).j.res, { 'wc:wish0000001': 'taken' }, 'nobody else can let it go');
await fsync('Dana', [['wc:wish0000001', { b: '' }, 0]]); r = await fsync('Kim', [['w:wish0000001', null, 0]]); ok(!('wc:wish0000001' in r.j.ents) && r.j.ents['w:wish0000001'][0] === null, 'letting it go, or the line coming off the list, gives nothing away either');
r = await fsync('Mia'); ok(!Object.keys(r.j.ents).some(k => /^wc?:/.test(k)), 'a child\'s phone is sent no wish lists at all');
r = await fsync('Dana', [['li:line0000009', { l: 'bring', x: 'A salad' }, 0]]);
eq((await fsync('Kim', [['li:line0000009', { l: 'bring', x: 'changed', to: 'Kim' }, 0]])).j.ents['li:line0000009'][0], { l: 'bring', x: 'A salad', b: 'Dana', to: 'Kim', self: 1 }, 'anyone coming can say "I\'ve got it" to a line nobody has, without changing its words');
ft = await kv.get('t:' + F + ':trip', 'json'); sv = clone(ft); sv.people.push({ n: 'Ben', r: 'crew' }); await post(fp('save'), { code: dana, trip: sv, base: ft.rev }); FC.Ben = (await post(fp('codes'), { code: dana })).j.people.find(p => p.n === 'Ben').code;
eq([(await fsync('Ben', [['li:line0000009', { l: 'bring', x: 'A salad', to: 'Ben' }, 0]])).j.res, (await fsync('Ben', [['li:line0000009', { l: 'bring', x: 'A salad' }, 0]])).j.res], [{ 'li:line0000009': 'no' }, { 'li:line0000009': 'no' }], 'a line somebody has cannot be taken or freed by another');
eq((await fsync('Kim', [['li:line0000009', { l: 'bring', x: 'A salad' }, 0]])).j.ents['li:line0000009'][0], { l: 'bring', x: 'A salad', b: 'Dana' }, 'whoever took it can hand it back');
r = await fsync('Dana', [['sb:Dana:Kim', 1, 0], ['sb:Kim:Dana', 5, 0], ['sb:Dana:Dana', 1, 0], ['sb:Dana:Nobody', 1, 0], ['sd:Dana:20261224', 1, 0], ['sv:Kim:Dana', 9, 0], ['sv:Dana:Kim', 0, 0]]);
eq(r.j.res, { 'sb:Dana:Kim': 'ok', 'sb:Kim:Dana': 'no', 'sb:Dana:Dana': 'no', 'sb:Dana:Nobody': 'bad', 'sd:Dana:20261224': 'ok', 'sv:Kim:Dana': 'no', 'sv:Dana:Kim': 'ok' }, 'snowballs: you throw your own, at someone who is coming, and only you say what you have seen');
await fsync('Dana', [['sb:Dana:Kim', 4, 0]]); eq((await fsync('Dana', [['sb:Dana:Kim', 2, 0]])).j.ents['sb:Dana:Kim'][0], 4, 'a phone that is behind cannot take a throw back');
eq([rule('sb:Mia:Kim', 1, { n: 'Mia', r: 'kid' }, null, [{ n: 'Kim' }], {})[0], rule('sb:Carol:Kim', 1, { n: 'Carol', r: 'home' }, null, [{ n: 'Kim' }], {})[0]], ['ok', 'ok'], 'a child and someone far away can throw');
const NOTE = { k: 2, px: 100, py: 200, r: -30 }, rn = (v, who, role, cur) => rule('mb:note000001', v, { n: who, r: role }, cur ? [cur, 1, 1] : null, [], {});
eq(rn({ ...NOTE, x: 'Hello  all', b: 'Somebody else' }, 'Dana', 'crew'), ['ok', { b: 'Dana', x: 'Hello all', k: 2, px: 100, py: 200, r: -30 }], 'a note is signed by the service');
eq([rn({ ...NOTE, x: 'typed' }, 'Mia', 'kid')[0], rn({ ...NOTE, q: 3, x: 'typed' }, 'Mia', 'kid'), rn({ ...NOTE, q: 99 }, 'Mia', 'kid')[0]], ['no', ['ok', { b: 'Mia', q: 3, k: 2, px: 100, py: 200, r: -30 }], 'no'], 'a child pins a ready-made note, never a typed one');
eq([rn(null, 'Kim', 'crew', { b: 'Dana' })[0], rn(null, 'Kim', 'lead', { b: 'Dana' })[0], rn({ ...NOTE, x: 'mine now' }, 'Kim', 'lead', { b: 'Dana' })[0], rn(null, 'Dana', 'crew', { b: 'Dana' })[0]], ['no', 'ok', 'no', 'ok'], 'the writer or a host takes a note down; nobody rewrites it');
eq([rn({ ...NOTE, x: '' }, 'Dana', 'crew')[0], rn({ ...NOTE, x: 'a', k: 9 }, 'Dana', 'crew')[0], rn({ ...NOTE, x: 'a', px: 5000 }, 'Dana', 'crew')[0], rn('a', 'Dana', 'crew')[0]], ['bad', 'bad', 'bad', 'bad'], 'an empty or odd note is refused');
{ const st = {}, ro = [{ n: 'Dana' }]; for (let i = 0; i < 156; i++) apply(st, { ch: [['mb:note' + String(i).padStart(6, '0'), { ...NOTE, x: 'n' + i }, 0]] }, { n: 'Dana', r: 'crew' }, 1e12 + i * 1000, ro); eq([Object.keys(st).filter(k => k.startsWith('mb:') && st[k][0]).length, st['mb:note000000'][0], st['mb:note000155'][0].x], [150, null, 'n155'], 'the board keeps its newest 150 notes');
  const e = apply({}, { ch: [['sb:Dana:Kim', 1, 0]] }, { n: 'Dana', r: 'crew' }, 1e12, [{ n: 'Kim' }]).events; eq(e, [{ to: ['Kim'], kind: 'snow', x: '{by} hit you with a snowball!', by: 'Dana' }], 'and Kim hears about it'); }
eq(rule('or:Nana June:20261224', { k: 1, x: 2, y: 3 }, { n: 'Nana June', r: 'home' }, null, [], {})[0], 'ok', 'a two-word name can hang an ornament'); ok(okKey('or:Nana June:20261224') && !okKey('or:<b>:20261224') && !okKey('~m'), 'and the service takes the entry\'s name');
r = await fsync('Dana', [['or:Dana:20261224', { k: 16, x: 1, y: 1 }, 0], ['or:Kim:20261224', { k: 1, x: 1, y: 1 }, 0], ['or:Dana:xmas', { k: 1, x: 1, y: 1 }, 0], ['nn:Kim', { b: 1, v: 1, r: 1 }, 0], ['nn:Dana', { b: 101, v: 1, r: 1 }, 0]]);
eq(Object.values(r.j.res), ['bad', 'no', 'bad', 'no', 'bad'], 'ornaments and the scanner: your own, and only sensible numbers');
let hp = await (await get('/t/' + F + '/')).text(); ok(hp.includes('<!--holiday-->') && hp.includes('Park Christmas'), 'a gathering is served the app in One Holiday\'s words');
ok(!(await (await get('/t/' + ID + '/')).text()).includes('<!--holiday-->'), 'a trip is not');
ok((await (await get('/t/gather/')).text()).includes('"hol":1'), 'a gathering\'s first draft has its own address');
eq([(await (await worker.fetch(new Request('https://oneholiday.app/'), env, ctx)).text()).includes('One Holiday'), (await (await get('/')).text()).includes('One Holiday'), (await get('/privacy/')).status], [true, false, 200], 'oneholiday.app opens on its own front page; the privacy page is there');

/* ============================== the end of a trip ============================== */
eq(lastDay({ dates: ['2026-12-24', '2026-12-26'] }), '2027-02-20', 'eight weeks after the last day');
const far = clone(fam); far.dates = ['2031-01-01', '2031-01-02']; eq((await post('/api/trips', { key: 'early-bird-77', trip: far, agree: true })).j, { error: 'bad trip' }, 'a trip cannot be kept for years by dating it years away');
const oldT = clone(fam); oldT.dates = ['2026-01-01', '2026-01-02']; eq((await post('/api/trips', { key: 'early-bird-77', trip: oldT, agree: true })).j, { error: 'bad trip' }, 'nor made when it is already past its time');
await post(fp('album/add'), photo(dana, 'photo00000f1', th, fu));
eq([await cleanUp(env, Date.parse('2027-02-20T20:00:00Z')), !!(await kv.get('t:' + F + ':trip'))], [0, true], 'the clean-up leaves a trip alone through its last day');
// move its dates into the past, as if the weeks had gone by
ft = await kv.get('t:' + F + ':trip', 'json'); ft.dates = ['2026-09-01', '2026-09-03']; await kv.put('t:' + F + ':trip', JSON.stringify(ft));
r = await fsync('Kim'); eq([r.s, r.j], [410, { error: 'over' }], 'a trip past its time opens for nobody'); await settle();
eq([...kv.m.keys()].filter(k => k.startsWith('t:' + F + ':')), [], 'and opening it deletes every entry, photos included');
const left = await kv.get('gone:' + F, 'json'); ok(left && left.people === 7 && !/Dana|Kim|Theo|Park/.test(JSON.stringify(left)) && (await kv.list({ prefix: 'end:' + F })).keys[0].metadata.e === '2000-01-01', 'what stays is a few numbers with no names');
eq([(await post(fp('join'), { code: FC.Kim })).j, (await post(fp('album/list'), { code: 'AAAA-AAAA' })).s], [{ error: 'over' }, 410], 'a phone that comes back later is told it is over, not that its code is wrong');
hp = await (await get('/t/' + F + '/')).text(); ok(hp.includes('"over":1') && !hp.includes('Park'), 'its address says only that it has been put away');
// the daily run, with nobody opening it
r = await post('/api/trips', { key: 'early-bird-77', trip: fam, agree: true }); const G = r.j.id, gl = r.j.code;
for (let i = 0; i < 30; i++) { await kv.put('t:' + G + ':af:p' + i, 'x'); await kv.put('t:' + G + ':at:p' + i, 'x'); }
await worker.scheduled({}, env, ctx); await settle(); ok(await kv.get('t:' + G + ':trip'), 'today\'s run leaves it');
let pg = await purge(env, G, Date.now(), 40); ok(!pg.done && !(await kv.get('t:' + G + ':trip')) && !(await kv.get('t:' + G + ':codes')) && (await kv.get('end:' + G)), 'a run that reaches its limit takes the words first, and stays on the list');
await kv.put('t:' + F + ':state', '{"late":1}');
eq([await cleanUp(env, Date.parse('2026-12-31T20:00:00Z')), [...kv.m.keys()].filter(k => k.startsWith('t:' + G + ':') || k.startsWith('t:' + F + ':')).length, await kv.get('end:' + G), await kv.get('end:' + F)], [2, 0, null, null], 'the next run finishes the job, sweeps up a save that landed late, and then forgets both');
// a leader deletes it
r = await post('/api/trips', { key: 'early-bird-77', trip: fam, agree: true }); const H = r.j.id, hl = r.j.code, hk = (await post('/t/' + H + '/codes', { code: hl })).j.people.find(p => p.n === 'Kim').code;
eq([(await post('/t/' + H + '/end', { code: hk, name: 'Park Christmas' })).s, (await post('/t/' + H + '/end', { code: hl, name: 'Park' })).j], [403, { error: 'name' }], 'only a trip leader can delete a trip, and only by typing its name');
eq([(await post('/t/' + H + '/end', { code: hl, name: ' park christmas ' })).j, [...kv.m.keys()].filter(k => k.startsWith('t:' + H + ':')).length, (await post('/t/' + H + '/join', { code: hl })).s], [{ ok: true }, 0, 410], 'then it is gone');
ok(await kv.get('t:' + ID + ':trip'), 'other trips are untouched');
await kv.delete('end:' + ID); await post(tp('join'), { code: LEAD }); ok(await kv.get('end:' + ID), 'a trip made before the clean-up existed is put on its list the next time someone joins');

console.log((fails ? 'FAILED ' + fails + ' of ' : 'all ') + n + ' checks' + (fails ? '' : ' passed'));
process.exit(fails ? 1 : 0);
