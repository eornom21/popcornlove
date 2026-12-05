// Runs the REAL monroe-holidays/_build/worker.js (read from a pinned copy; set MH_ROOT for another; never modified) under Node behind a small
// local HTTP server, with a stand-in KV that counts every operation, so the app in Playwright can talk to the real
// Worker logic. A copy with a TEST hash is written under /tmp only. Usage: node worker_server.mjs <port>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import http from 'node:http';

const TEST = 'test code';
const hash = createHash('sha256').update(TEST.toLowerCase().replace(/[^a-z0-9]/g, '')).digest('hex');
const src = readFileSync((process.env.MH_ROOT || new URL('../..', import.meta.url).pathname.replace(/\/$/, '')) + '/_build/worker.js', 'utf8').replace("'SET_IN_THE_DEPLOYED_WORKER_ONLY'", "'" + hash + "'");
mkdirSync((process.env.MH_OUT || '/tmp/mh-tests') + '/out', { recursive: true });
const wf = (process.env.MH_OUT || '/tmp/mh-tests') + '/out/worker.test.' + process.pid + '.mjs';
writeFileSync(wf, src);
const W = await import(wf);

const store = new Map();
const ops = { get: 0, put: 0, del: 0, list: 0, putState: 0, putAlbum: 0, putFail: 0 };
let failPut = false, clockSkew = 0, log = [], rate1s = false; const lastPut = new Map();
const KV = {
  async get(k, type) { ops.get++; if (!store.has(k)) return null; const v = store.get(k).v; return type === 'json' ? JSON.parse(v) : v; },
  async put(k, v, o) { if (failPut) { ops.putFail++; throw new Error('KV PUT failed: 429 Too Many Requests (daily limit)'); }
    if (rate1s) { const t = realNow(); if (lastPut.has(k) && t - lastPut.get(k) < 1000) { ops.putFail++; throw new Error('KV PUT failed: 429 Too Many Requests (1 write per second to the same key)'); } lastPut.set(k, t); } ops.put++; if (k === 'state') ops.putState++; else ops.putAlbum++; store.set(k, { v, md: o && o.metadata }); },
  async delete(k) { ops.del++; store.delete(k); },
  async list(o) { ops.list++; const keys = [...store.keys()].filter(k => k.startsWith(o.prefix)).map(name => ({ name, metadata: store.get(name).md })); return { keys, list_complete: true }; }
};
const env = { KV };
const realNow = Date.now.bind(Date);
Date.now = () => realNow() + clockSkew;

const server = http.createServer(async (rq, rs) => {
  const chunks = []; for await (const c of rq) chunks.push(c);
  const body = Buffer.concat(chunks);
  const send = (code, obj) => { rs.writeHead(code, { 'Content-Type': 'application/json' }); rs.end(JSON.stringify(obj)); };
  try {
    if (rq.url === '/__stats') { const st = store.get('state'); return send(200, { ops, stateBytes: st ? st.v.length : 0, stateKeys: st ? Object.keys(JSON.parse(st.v)).length : 0, day: st ? [{ d: (JSON.parse(st.v)['~m'] || {}).day, n: (JSON.parse(st.v)['~m'] || {}).n }, 0] : null, log: log.slice(-50) }); }
    if (rq.url === '/__log') { const l = log; log = []; return send(200, l); }
    if (rq.url === '/__state') { const st = store.get('state'); return send(200, st ? JSON.parse(st.v) : {}); }
    if (rq.url === '/__reset') { store.clear(); for (const k in ops) ops[k] = 0; failPut = false; clockSkew = 0; log = []; rate1s = false; lastPut.clear(); return send(200, { ok: true }); }
    if (rq.url === '/__ctl') { const c = JSON.parse(body.toString() || '{}'); if ('failPut' in c) failPut = !!c.failPut; if ('clockSkew' in c) clockSkew = +c.clockSkew; if ('rate1s' in c) rate1s = !!c.rate1s; if (c.setState) store.set('state', { v: JSON.stringify(c.setState) }); return send(200, { ok: true }); }
    const t0 = process.hrtime.bigint();
    const before = ops.putState;
    const res = await W.default.fetch(new Request('https://x.dev' + rq.url, { method: rq.method, headers: { Origin: 'https://popcornlove.net', 'Content-Length': String(body.length) }, body: rq.method === 'POST' ? body : undefined }), env);
    const buf = Buffer.from(await res.arrayBuffer());
    log.push({ url: rq.url, status: res.status, inBytes: body.length, outBytes: buf.length, wrote: ops.putState - before, ms: Number(process.hrtime.bigint() - t0) / 1e6 });
    rs.writeHead(res.status, { 'Content-Type': res.headers.get('Content-Type') || 'application/json' }); rs.end(buf);
  } catch (e) { send(500, { error: String(e) }); }
});
server.listen(+process.argv[2] || 8799, '127.0.0.1', () => console.log('worker on', server.address().port));
