// T12. Direct probes of worker.js functions under Node (a copy with a test hash is loaded from /tmp; the repo file is only read).
// Usage: node t12_worker_probes.mjs <part>   (parts: limits, guess, peek <kind> <repeats>, price, cpu)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const TEST = 'test code';
const hash = createHash('sha256').update(TEST.replace(/[^a-z0-9]/g, '')).digest('hex');
mkdirSync((process.env.MH_OUT || '/tmp/mh-tests') + '/out', { recursive: true });
writeFileSync((process.env.MH_OUT || '/tmp/mh-tests') + '/out/worker.probe.mjs', readFileSync((process.env.MH_ROOT || new URL('../..', import.meta.url).pathname.replace(/\/$/, '')) + '/_build/worker.js', 'utf8').replace("'SET_IN_THE_DEPLOYED_WORKER_ONLY'", "'" + hash + "'"));
const W = await import((process.env.MH_OUT || '/tmp/mh-tests') + '/out/worker.probe.mjs');
const store = new Map();
const env = { KV: { async get(k, t) { const v = store.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, async put(k, v) { store.set(k, v); }, async delete(k) { store.delete(k); }, async list() { return { keys: [], list_complete: true }; } } };
const post = (path, body) => W.default.fetch(new Request('https://x.dev' + path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }), env);
const part = process.argv[2];
let t0, r, j;
if (part === 'limits') {
  let st = {}; for (let i = 0; i < 4000; i++) st['w:k' + i] = [{ o: 'A', n: 'x' }, 1000 + i];
  r = await post('/sync', { code: TEST, state: st }); j = await r.json();
  r = await post('/sync', { code: TEST, state: { 'w:one-more': [{ o: 'A', n: 'the 4,001st thing' }, 9999] } }); j = await r.json();
  console.log('4,000 entries stored, then one more: status', r.status, '| reply flags a problem:', 'error' in j || j.saved === false, '| the new entry came back:', 'w:one-more' in j.state);
  r = await post('/sync', { code: TEST, state: { 'w:k1': [{ o: 'A', n: 'y'.repeat(1490) }, 99999] } }); j = await r.json();
  console.log('an entry of 1,5xx characters: status', r.status, '| reply flags a problem:', 'error' in j || j.saved === false, '| stored value changed:', j.state['w:k1'][0].n !== 'x');
}
if (part === 'guess') {
  t0 = performance.now(); let n = 0;
  for (let i = 0; i < 2000; i++) { const x = await post('/sync', { code: 'guess' + i, state: {} }); if (x.status === 403) n++; }
  console.log('2,000 wrong codes in a row:', n, 'answered 403; none refused, delayed or counted (' + ((performance.now() - t0) / 2000).toFixed(2) + ' ms each here)');
}
if (part === 'peek') {
  const kind = process.argv[3], reps = +process.argv[4];
  const html = (kind === 'normal' ? '<html><head>' + '<meta name="x" content="y">'.repeat(200) + '<meta property="og:title" content="A thing"></head>' + '<div class="a">text</div>'.repeat(reps) : kind === 'meta' ? '<meta '.repeat(reps) : '<meta a="'.repeat(reps)).slice(0, 600000);
  t0 = performance.now(); const out = W.pagePeek(html); console.log(kind, 'page of', html.length, 'characters ->', (performance.now() - t0).toFixed(0), 'ms of CPU in pagePeek');
}
if (part === 'price') console.log('pagePrice takes the first "price" on the page:', W.pagePrice('<script>{"shipping":{"price":"5.99"},"offers":{"price":"249.00"}}</script>'), '(the product costs 249.00)');
if (part === 'cpu') {
  function big(n, len) { const o = {}; for (let i = 0; i < n; i++) o['w:' + String(i).padStart(11, '0')] = [{ o: 'Courtenay', n: 'x'.repeat(len), u: 'https://www.amazon.com/dp/B000000000', i: 'https://m.media-amazon.com/images/I/7100000000L._AC_SL1500_.jpg', x: '', p: 12.5, a: 'Courtenay' }, 1000 + i]; return o; }
  for (const [n, len] of [[500, 100], [1000, 120], [1300, 140]]) {
    store.clear(); const body = JSON.stringify({ code: TEST, state: big(n, len) }); r = await post('/sync', body);
    const ms = []; for (let i = 0; i < 40; i++) { t0 = performance.now(); r = await post('/sync', body); await r.text(); ms.push(performance.now() - t0); } ms.sort((a, b) => a - b);
    console.log('idle poll with a', (body.length / 1000).toFixed(0) + 'K copy (' + n + ' entries): status', r.status, 'median', ms[20].toFixed(1), 'ms, worst of 40', ms[39].toFixed(1), 'ms');
  }
}
