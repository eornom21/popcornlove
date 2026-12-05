// A stand-in for Cloudflare KV, kept in memory, for running worker.js under Node.
//   kv.fail.state = 2     refuse the next two saves of any entry whose name ends in ":state" (KV does this when two saves land in the same second)
//   kv.puts               how many times each kind of entry was saved
export class KV {
  constructor() { this.m = new Map(); this.puts = {}; this.fail = {}; }
  async get(k, type) {
    const e = this.m.get(k); if (!e) return null;
    const text = () => (e.text != null ? e.text : new TextDecoder().decode(e.buf));
    return type === 'json' ? JSON.parse(text()) : type === 'arrayBuffer' ? (e.buf ? e.buf.slice(0) : new TextEncoder().encode(e.text).buffer) : text();
  }
  async put(k, v, o) {
    const what = k.split(':').slice(2).join(':') || k;
    if (this.fail[what] > 0) { this.fail[what]--; throw new Error('KV PUT failed: 429 Too Many Requests'); }
    this.puts[what] = (this.puts[what] || 0) + 1;
    const e = { md: (o && o.metadata) || null };
    if (typeof v === 'string') e.text = v; else e.buf = v instanceof ArrayBuffer ? v.slice(0) : new Uint8Array(v).slice().buffer;
    this.m.set(k, e);
  }
  async delete(k) { this.m.delete(k); }
  async list(o) {
    const keys = [...this.m.keys()].filter(k => k.startsWith((o && o.prefix) || '')).sort().map(name => ({ name, metadata: this.m.get(name).md }));
    return { keys, list_complete: true };
  }
}
