// Notifications (v43): runs worker.js under Node with a stand-in KV, a test code and a stand-in push service.
// Every message the Worker sends is decrypted here with the receiving phone's own keys, using the reference
// implementation of RFC 8188/8291 (npm http_ece, installed outside the repo: NODE_PATH or ECE=/path/to/http_ece),
// and its VAPID signature is checked. Usage: node _build/test_push.mjs   (Never put the real family code here.)
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, createECDH, randomBytes, createPublicKey, verify } from 'node:crypto';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const ece = require(process.env.ECE || '/tmp/ece/node_modules/http_ece');
const TEST = 'Test Code 123';
const hash = createHash('sha256').update(TEST.toLowerCase().replace(/[^a-z0-9]/g, '')).digest('hex');
const src = readFileSync(join(here, 'worker.js'), 'utf8').replace("'SET_IN_THE_DEPLOYED_WORKER_ONLY'", "'" + hash + "'");
const dir = mkdtempSync(join(tmpdir(), 'mhp-'));
writeFileSync(join(dir, 'w.mjs'), src);
const W = await import(join(dir, 'w.mjs'));
const EVENTS = JSON.parse(readFileSync(join(here, '..', 'events.json'), 'utf8'));

const store = new Map();
const KV = {
  async get(k, type) { if (!store.has(k)) return null; const v = store.get(k).v; return type === 'json' ? JSON.parse(v) : v; },
  async put(k, v, o) { store.set(k, { v, md: o && o.metadata }); },
  async delete(k) { store.delete(k); },
  async list(o) { return { keys: [...store.keys()].filter(k => k.startsWith(o.prefix)).map(name => ({ name, metadata: store.get(name).md })), list_complete: true }; }
};
const env = { KV };
let fails = 0;
const ok = (c, m, d) => { if (!c) { fails++; console.log('FAIL', m, d === undefined ? '' : JSON.stringify(d)); } else console.log('ok  ', m); };
const b64u = b => Buffer.from(b).toString('base64url');

// pretend phones: each has its own keys and push address
const phones = {};
function phone(name, dev, host) {
  const ecdh = createECDH('prime256v1'); ecdh.generateKeys();
  const auth = randomBytes(16);
  const p = { name, dev, ecdh, auth, got: [], status: 201, sub: { endpoint: 'https://' + (host || 'web.push.apple.com') + '/' + dev + randomBytes(6).toString('hex'), keys: { p256dh: b64u(ecdh.getPublicKey()), auth: b64u(auth) } } };
  phones[p.sub.endpoint] = p; return p;
}
let pushCalls = 0, badAuth = 0, vapidPub = null;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  url = String(url);
  if (url.endsWith('/events.json')) return new Response(JSON.stringify(EVENTS), { status: 200 });
  const p = phones[url];
  if (!p) return new Response('no', { status: 404 });
  pushCalls++;
  const h = init.headers, body = Buffer.from(init.body);
  // the signature: ES256 over the token, made with the key the Worker hands to phones
  const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h.Authorization || '');
  let good = false;
  if (m) {
    const claims = JSON.parse(Buffer.from(m[2], 'base64url'));
    const pub = Buffer.from(m[4], 'base64url');
    const key = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) }, format: 'jwk' });
    good = verify('sha256', Buffer.from(m[1] + '.' + m[2]), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(m[3], 'base64url')) && claims.aud === new URL(url).origin && claims.exp > Date.now() / 1000 && /^https:/.test(claims.sub) && m[4] === vapidPub;
  }
  if (!good) badAuth++;
  const msg = JSON.parse(ece.decrypt(body, { version: 'aes128gcm', privateKey: p.ecdh, authSecret: p.auth }).toString('utf8'));
  ok(h['Content-Encoding'] === 'aes128gcm' && +h.TTL > 0, 'headers for ' + p.name);
  p.got.push(msg);
  return new Response('', { status: p.status });
};
const post = async (path, body) => { const r = await W.default.fetch(new Request('https://x.dev' + path, { method: 'POST', headers: { Origin: 'https://popcornlove.net' }, body: JSON.stringify(body) }), env, ctx); return [r.status, await r.json()]; };
const waits = [];
const ctx = { waitUntil: p => waits.push(p) };
const settle = async () => { while (waits.length) await waits.shift(); };

let [st, j] = await post('/push/key', { code: 'wrong' });
ok(st === 403, 'a wrong code gets no key');
[st, j] = await post('/push/key', { code: TEST });
vapidPub = j.key;
ok(st === 200 && Buffer.from(j.key, 'base64url').length === 65, 'the Worker makes and hands out its public key');
const [st2, j2] = await post('/push/key', { code: TEST });
ok(j2.key === j.key, 'the same key the next time');
ok(store.get('push:vapid') && !JSON.stringify((await (await W.default.fetch(new Request('https://x.dev/sync', { method: 'POST', headers: { Origin: 'https://popcornlove.net' }, body: JSON.stringify({ v: 2, code: TEST, dev: 'aaaaaa1', who: 'Nate', ch: [] }) }), env, ctx)).json())).includes('jwk'), 'the private key never goes to a phone');

const amy = phone('Amy', 'devamy01'), will = phone('Will', 'devwill01', 'fcm.googleapis.com'), nate = phone('Nate', 'devnate01'), nate2 = phone('Nate', 'devnate02');
for (const p of [amy, will, nate]) { [st] = await post('/push/sub', { code: TEST, dev: p.dev, who: p.name, sub: p.sub }); ok(st === 200, p.name + ' turns notifications on'); }
[st] = await post('/push/sub', { code: TEST, dev: nate2.dev, who: 'Nate', sub: nate2.sub, on: { sb: true, mb: false, ph: true, ev: true } });
ok(st === 200, 'Nate\'s iPad turns them on without new notes');
[st] = await post('/push/sub', { code: TEST, dev: 'evil01', who: 'X', sub: { endpoint: 'https://example.com/steal', keys: amy.sub.keys } });
ok(st === 400, 'a push address that is not a real push service is refused');
[st] = await post('/push/sub', { code: TEST, dev: 'evil02', who: 'X', sub: { endpoint: 'http://web.push.apple.com/x', keys: amy.sub.keys } });
ok(st === 400, 'plain http refused');

[st, j] = await post('/push/test', { code: TEST, dev: amy.dev }); await settle();
ok(j.ok && amy.got.length === 1 && /on for Amy/.test(amy.got[0].body), 'a test reaches Amy and decrypts', amy.got);

// a snowball: Will throws at Amy
const sync = (who, dev, ch) => post('/sync', { v: 2, code: TEST, dev, who, ch });
await sync('Will', 'devwill01', [['sb:Will|Amy', { devwill01: 1 }, 0], ['sb:Will|Amy@20261205', { devwill01: 1 }, 0]]); await settle();
ok(amy.got.length === 2 && /Will got you/.test(amy.got[1].body) && amy.got[1].tag === 'sb', 'Amy is told Will hit her (once, not once for the day entry too)', amy.got);
ok(will.got.length === 0 && nate.got.length === 0, 'nobody else is told');
await sync('Will', 'devwill01', [['sb:Will|Amy', { devwill01: 2 }, 0]]); await settle();
ok(amy.got.length === 2, 'a second throw inside 45 seconds does not send again');
await sync('Will', 'devwill01', [['sb:Will|Amy', { devwill01: 2 }, 0]]); await settle();
ok(amy.got.length === 2, 'the same count sent again sends nothing');

// a note
await sync('Amy', 'devamy01', [['mb:abcd1234', { t: 'Merry Christmas you filthy animals!', a: 'Amy', k: 1, x: .2, y: .3, r: 2, c: Date.now() }, 0]]); await settle();
ok(will.got.at(-1)?.title === 'New note from Amy' && will.got.at(-1).url === '/#notes', 'Will is told about Amy\'s note', will.got);
ok(nate.got.at(-1)?.body === 'Merry Christmas you filthy animals!', 'Nate\'s phone too');
ok(nate2.got.length === 0, 'not Nate\'s iPad, which turned new notes off');
ok(amy.got.every(m => m.tag !== 'mb'), 'not Amy, who wrote it');
await sync('Amy', 'devamy01', [['mb:abcd1234', { t: 'Merry Christmas you filthy animals!!', a: 'Amy', k: 1, x: .2, y: .3, r: 2, c: Date.now() }, 0]]); await settle();
ok(will.got.filter(m => m.tag === 'mb').length === 1, 'an edit to the same note is not a new note');
const n0 = pushCalls;
await sync('Amy', 'devamy01', [['w:zzzz1111', { o: 'Amy', n: 'Socks' }, 0], ['c:zzzz1111', { b: 'Will' }, 0]]); await settle();
ok(pushCalls === n0, 'list items and claims never notify anyone');

// a snowball fight challenge (v51): Amy calls Will
{ const subs = JSON.parse(store.get('push:subs').v); delete subs.devwill01.on.ft; store.set('push:subs', { v: JSON.stringify(subs) }); }   // Will's phone saved its choices before v51
const w0 = will.got.length, a0 = amy.got.length, n1 = nate.got.length;
await sync('Amy', 'devamy01', [['ft:Amy|Will:o0', { s: 'v=0 offer part', id: 'off1' }, 0], ['ft:Amy|Will:o', { n: 1, id: 'off1', c: Date.now() }, 0]]); await settle();
ok(will.got.length === w0 + 1 && will.got.at(-1).tag === 'ft' && /Amy wants a snowball fight/.test(will.got.at(-1).body) && will.got.at(-1).url === '/#fort', 'Will is told Amy wants a snowball fight (his phone predates the switch)', will.got.at(-1));
ok(amy.got.length === a0 && nate.got.length === n1, 'nobody else is told, not even Amy');
await sync('Amy', 'devamy01', [['ft:Amy|Will:o', { n: 1, id: 'off1', c: Date.now() + 5 }, 0]]); await settle();
ok(will.got.length === w0 + 1, 'the same challenge touched again sends nothing');
await sync('Amy', 'devamy01', [['ft:Amy|Will:o0', null, 0], ['ft:Amy|Will:o', null, 0]]); await settle();
ok(will.got.length === w0 + 1, 'clearing it sends nothing');
{ const subs = JSON.parse(store.get('push:subs').v); subs.devwill01.on.ft = false; store.set('push:subs', { v: JSON.stringify(subs) }); }
await sync('Amy', 'devamy01', [['ft:Amy|Will:o', { n: 1, id: 'off2', c: Date.now() }, 0]]); await settle();
ok(will.got.length === w0 + 1, 'a phone that switched challenges off is not told');
{ const subs = JSON.parse(store.get('push:subs').v); subs.devwill01.on.ft = true; store.set('push:subs', { v: JSON.stringify(subs) }); }

// a phone that has gone away is dropped
will.status = 410;
await sync('Nate', 'devnate01', [['mb:efgh5678', { t: 'Lights tour at 7', a: 'Nate', k: 0, x: .5, y: .5, r: 0, c: Date.now() }, 0]]); await settle();
ok(!JSON.parse(store.get('push:subs').v).devwill01, 'Will\'s phone, which the push service says is gone, is dropped');

// turning off
[st] = await post('/push/off', { code: TEST, dev: nate2.dev });
ok(st === 200 && !JSON.parse(store.get('push:subs').v)[nate2.dev], 'Turn off removes the iPad');

// reminders
const la = (d, t) => W.laTime(d, t);
ok(new Date(la('2026-12-22', '5:00 PM')).toISOString() === '2026-12-23T01:00:00.000Z', '5:00 PM on Dec 22 in California is 01:00 UTC the next day');
ok(new Date(la('2026-07-04', '9:00 AM')).toISOString() === '2026-07-04T16:00:00.000Z', 'and summer time is handled (9 AM July 4 is 16:00 UTC)');
let due = W.dueReminders(EVENTS, la('2026-12-22', '8:05 AM'));
ok(due.length === 1 && /^Uncle Dave’s Christmas at 5:00 PM, then Christmas lights tour at 7:00 PM\.$/.test(due[0].msg.body), 'Dec 22 at 8:05 AM: one morning message with both events', due);
due = W.dueReminders(EVENTS, la('2026-12-22', '6:10 PM'));
ok(due.length === 1 && due[0].msg.title === 'In an hour: Christmas lights tour', 'Dec 22 at 6:10 PM: the lights tour is an hour away', due);
due = W.dueReminders(EVENTS, la('2026-12-13', '8:00 AM'));
ok(due.length === 1 && /Ice skating this afternoon \(time to come\)/.test(due[0].msg.body), 'Dec 13: skating this afternoon, time to come', due);
ok(W.dueReminders(EVENTS, la('2026-12-22', '9:00 AM')).length === 0, 'nothing at 9 AM on Dec 22');
const before = amy.got.length;
ok(await W.reminders(env, la('2026-12-24', '9:01 AM')) === 1 && amy.got.at(-1).title === 'In an hour: Ice skating' && /Be there by 9:45/.test(amy.got.at(-1).body), 'at 9:01 AM on Christmas Eve Amy is told skating is in an hour', amy.got.at(-1));
ok(await W.reminders(env, la('2026-12-24', '9:16 AM')) === 0 && amy.got.length === before + 1, 'the next run 15 minutes later does not send it again');
ok(badAuth === 0, 'every message was signed with the Worker\'s own key', badAuth);

globalThis.fetch = realFetch;
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
