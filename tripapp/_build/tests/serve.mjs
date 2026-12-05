// Runs the trip service on this computer for the browser tests: the real worker.js, a stand-in KV kept in
// memory, and a pretend model for the trip desk. Nothing here is deployed anywhere.
//   SITE=http://127.0.0.1:8000/tripapp node tripapp/_build/tests/serve.mjs        prints "listening <port>"
//   FAKE_MODEL=1   switch the trip desk on, answered by the pretend model below
// For the tests only (not part of the service):  GET /__test/kv?key=…  one stored entry;  GET /__test/kv  every entry's name;
//   POST /__test/fail {what, n}  refuse the next n saves of that kind of entry;  GET /__test/model  what the model was sent
import http from 'node:http';
import worker from '../worker.js';
import { KV } from './fakekv.mjs';

const kv = new KV();
const env = { KV: kv, SITE: process.env.SITE, PILOT_KEY: process.env.PILOT_KEY || 'early-bird-77' };
if (process.env.FAKE_MODEL) env.ANTHROPIC_API_KEY = 'sk-test';
const asked = [];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function pretendModel(body) {           // what a sensible model would answer, for three kinds of question
  const user = body.messages[0].content, trip = JSON.parse(/<trip>\n([\s\S]*?)\n<\/trip>/.exec(user)[1]), ask = /<ask>\n([\s\S]*?)\n<\/ask>/.exec(user)[1];
  asked.push({ ask, system: body.system.length, model: body.model });
  let out;
  if (/Please finish it/.test(ask)) {
    const ops = []; let n = 0;
    for (const d of trip.days) for (const x of d.items) if (x.idea) { n++; ops.push({ op: 'set', id: x.id, fields: { tt: 'Picked place ' + n, sb: 'A real place the desk chose for your group.', map: { n: 'Picked Place ' + n, q: 'Picked Place ' + n + ', ' + trip.town } } }); }
    out = { reply: 'I picked ' + n + ' places for your ideas. Double-check their hours before you go.', ops, note: 'The plan has real places now. Have a look.' };
  } else if (/mini golf/i.test(ask)) {
    const d = trip.days[Math.min(3, trip.days.length - 1)], wd = WD[new Date(d.d + 'T12:00:00Z').getUTCDay()];
    out = { reply: 'Mini golf is on for ' + wd + ' at 4.', note: 'Mini golf added ' + wd + ' at 4 PM', ops: [{ op: 'add', day: d.d, stop: { at: '4:00 PM', ic: '⛳', tt: 'Mini golf', sb: 'Eighteen holes. Loser buys the ice cream.', map: { n: 'Lakeside Mini Golf', q: 'mini golf, ' + trip.town }, links: [['Nope', 'https://example.com/']], kid: { e: 'We hit a ball into a hole!', b: 'Lowest score wins.' } } }] };
  } else out = { reply: 'Which day did you mean?', ops: [], note: '' };
  return new Response(JSON.stringify({ content: [{ type: 'text', text: '```json\n' + JSON.stringify(out) + '\n```' }], usage: { input_tokens: 1000, output_tokens: 200 } }), { status: 200 });
}
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, init) => {
  const url = String(u && u.url ? u.url : u);
  if (url === 'https://api.anthropic.com/v1/messages') { await new Promise(r => setTimeout(r, 250)); return pretendModel(JSON.parse(init.body)); }
  if (init && init.cf) { init = Object.assign({}, init); delete init.cf; }
  return realFetch(u, init);
};

const server = http.createServer(async (req, res) => {
  try {
    const chunks = []; for await (const c of req) chunks.push(c);
    const buf = Buffer.concat(chunks), url = new URL(req.url, 'http://' + req.headers.host);
    if (url.pathname.startsWith('/__test/')) {
      const send = o => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (url.pathname === '/__test/kv') { const k = url.searchParams.get('key'); return send(k ? { text: await kv.get(k) } : { keys: [...kv.m.keys()], puts: kv.puts }); }
      if (url.pathname === '/__test/fail') { const b = JSON.parse(buf.toString() || '{}'); kv.fail[b.what] = +b.n || 0; return send({ ok: 1 }); }
      if (url.pathname === '/__test/model') return send({ asked });
      res.writeHead(404); return res.end();
    }
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string' && !/^(host|connection|content-length|transfer-encoding)$/.test(k)) headers.set(k, v);
    headers.set('CF-Connecting-IP', req.socket.remoteAddress || '?');
    const request = new Request(url.href, { method: req.method, headers, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : buf });
    const waits = [];
    const r = await worker.fetch(request, env, { waitUntil: p => waits.push(p) });
    const h = {}; r.headers.forEach((v, k) => { if (!/^(content-encoding|content-length|transfer-encoding)$/.test(k)) h[k] = v; });
    const out = Buffer.from(await r.arrayBuffer());
    res.writeHead(r.status, h); res.end(req.method === 'HEAD' ? undefined : out);
    await Promise.allSettled(waits);
  } catch (e) { try { res.writeHead(500, { 'Content-Type': 'text/plain' }); res.end(String(e && e.stack || e)); } catch (x) {} }
});
server.listen(+process.env.PORT || 0, '127.0.0.1', () => console.log('listening ' + server.address().port));
