"""Shared harness for the Monroe Holidays code review. Serves the app from a pinned copy of the code under /tmp
(set MH_ROOT to test another copy), fakes the sync service, and gives helpers to seed a phone.
All output goes under MH_OUT (default /tmp/mh-tests), never into the repo."""
import asyncio, json, sys, os, socket, subprocess, time, contextlib
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get('MH_ROOT', os.path.abspath(os.path.join(HERE, '..', '..')))   # the app folder these tests sit in; set MH_ROOT to test another copy
OUT = os.environ.get('MH_OUT', '/tmp/mh-tests')   # scratch space: copies of the site, screenshots, results
os.makedirs(OUT + '/out', exist_ok=True); os.makedirs(OUT + '/shots', exist_ok=True)

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

class Site:
    def __init__(self, root=ROOT):
        self.port = free_port()
        self.proc = subprocess.Popen([sys.executable, '-m', 'http.server', str(self.port), '--bind', '127.0.0.1'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(0.8)
        self.url = 'http://127.0.0.1:%d/index.html' % self.port
    def stop(self):
        self.proc.terminate()

class FakeStore:
    """Last-writer-wins store with the same rule as worker.js merge() (newer time wins; tie: larger JSON)."""
    def __init__(self):
        self.state = {}; self.posts = []; self.writes = 0; self.fail = None; self.delay = 0
    def merge(self, incoming):
        changed = False
        for k, e in (incoming or {}).items():
            cur = self.state.get(k)
            if not cur or e[1] > cur[1] or (e[1] == cur[1] and json.dumps(e[0], separators=(',', ':')) > json.dumps(cur[0], separators=(',', ':'))):
                self.state[k] = e; changed = True
        if changed: self.writes += 1
        return changed
    async def handle(self, route):
        req = route.request
        body = {}
        try: body = json.loads(req.post_data or '{}')
        except Exception: pass
        self.posts.append({'t': time.time(), 'bytes': len(req.post_data or ''), 'keys': len(body.get('state') or {})})
        if self.delay: await asyncio.sleep(self.delay)
        if self.fail == 'abort': await route.abort(); return
        if self.fail: await route.fulfill(status=self.fail, content_type='application/json', body='{"error":"x"}'); return
        self.merge(body.get('state'))
        await route.fulfill(status=200, content_type='application/json', body=json.dumps({'state': self.state, 'now': int(time.time() * 1000)}))

@contextlib.asynccontextmanager
async def phone(p, site, store=None, who='Nate', connected=True, extra=None, viewport=(390, 844), dsf=2, sw='block', seed=None, ua=None, browser=None, init=None):
    own = browser is None
    b = browser or await p.chromium.launch()
    kw = dict(viewport={'width': viewport[0], 'height': viewport[1]}, device_scale_factor=dsf, is_mobile=True, has_touch=True, service_workers=sw)
    if ua: kw['user_agent'] = ua
    ctx = await b.new_context(**kw)
    store = store or FakeStore()
    await ctx.route('**/sync', store.handle)
    await ctx.route('**/album/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"items":[]}'))
    await ctx.route('**/peek', lambda r: r.fulfill(status=200, content_type='application/json', body='{"t":"","i":""}'))
    await ctx.route('**/diag', lambda r: r.fulfill(status=200, content_type='application/json', body='{"ok":true}'))
    await ctx.route('**/push/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"key":"BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA","ok":true}'))
    page = await ctx.new_page()
    page.errs = []
    page.on('pageerror', lambda e: page.errs.append('PAGEERROR ' + str(e)))
    page.on('console', lambda m: page.errs.append('CONSOLE ' + m.text) if m.type == 'error' else None)
    ls = {'mh.instx': '1', 'mh.pkon': '0', 'mh.welc': '1'}      # welc: this phone has been through the welcome (pass extra={'mh.welc': '0'} to see it)
    if connected:
        if seed: store.state.update(seed)
        ls['mh.cfg'] = json.dumps({'code': 'test code', 'who': who}); ls['mh.sync'] = json.dumps(store.state)
    if extra: ls.update(extra)
    if init: await page.add_init_script(init)
    await page.goto(site.url)
    await page.evaluate('(ls) => { localStorage.clear(); for (const k in ls) localStorage.setItem(k, ls[k]); }', ls)
    await page.goto(site.url); await page.wait_for_timeout(1200)
    page.store = store
    try: yield page
    finally:
        await ctx.close()
        if own: await b.close()

LIT = {'mh.cot': json.dumps({'win': 1, 'lamp': 1, 'tree': 1, 'chim': 1}), 'mh.cotdone': '1'}
def now_ms(): return int(time.time() * 1000)

# ---------- the REAL worker.js under Node (see worker_server.mjs) ----------
import urllib.request
class RealWorker:
    def __init__(self):
        self.port = free_port()
        self.proc = subprocess.Popen(['node', HERE + '/worker_server.mjs', str(self.port)], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        time.sleep(1.0)
        self.base = 'http://127.0.0.1:%d' % self.port
        self.fail = None      # 'abort' = phone is offline
    def call(self, path, data=b'', method='POST'):
        rq = urllib.request.Request(self.base + path, data=data if method == 'POST' else None, method=method)
        try:
            with urllib.request.urlopen(rq, timeout=30) as r: return r.status, r.read(), r.headers.get('Content-Type')
        except urllib.error.HTTPError as e: return e.code, e.read(), e.headers.get('Content-Type')
    def stats(self): return json.loads(self.call('/__stats')[1])
    def state(self): return json.loads(self.call('/__state')[1])
    def log(self): return json.loads(self.call('/__log')[1])
    def ctl(self, **kw): return self.call('/__ctl', json.dumps(kw).encode())
    def reset(self): return self.call('/__reset')
    def sync(self, state, code='test code'):
        s, b, _ = self.call('/sync', json.dumps({'code': code, 'state': state}).encode()); return s, json.loads(b)
    def stop(self): self.proc.terminate()
    def router(self, offline=None):
        """A Playwright route handler that passes /sync, /peek and /album/* to the real worker. offline: a dict {'on': bool} per phone."""
        async def h(route):
            if (offline and offline.get('on')) or self.fail == 'abort': await route.abort(); return
            req = route.request
            path = '/' + req.url.split('/', 3)[3]
            s, b, ct = await asyncio.to_thread(self.call, path, req.post_data_buffer or b'')
            await route.fulfill(status=s, content_type=ct or 'application/json', body=b, headers={'Access-Control-Allow-Origin': '*'})
        return h

@contextlib.asynccontextmanager
async def real_phone(browser, site, worker, who='Nate', extra=None, viewport=(390, 844), init=None, connected=True, local=None):
    """A phone wired to the real worker. local: its starting copy of the shared state (mh.sync)."""
    ctx = await browser.new_context(viewport={'width': viewport[0], 'height': viewport[1]}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers='block')
    off = {'on': False}
    h = worker.router(off)
    for pat in ('**/sync', '**/album/**', '**/peek', '**/diag', '**/diag/**', '**/push/**'): await ctx.route(pat, h)
    page = await ctx.new_page(); page.errs = []; page.off = off
    page.on('pageerror', lambda e: page.errs.append('PAGEERROR ' + str(e)))
    page.on('console', lambda m: page.errs.append('CONSOLE ' + m.text) if m.type == 'error' else None)
    ls = {'mh.instx': '1', 'mh.pkon': '0', 'mh.welc': '1'}      # welc: this phone has been through the welcome (pass extra={'mh.welc': '0'} to see it)
    if connected: ls['mh.cfg'] = json.dumps({'code': 'test code', 'who': who}); ls['mh.sync'] = json.dumps(local or {})
    if extra: ls.update(extra)
    if init: await page.add_init_script(init)
    await page.goto(site.url)
    await page.evaluate('(ls) => { localStorage.clear(); for (const k in ls) localStorage.setItem(k, ls[k]); }', ls)
    await page.goto(site.url); await page.wait_for_timeout(1300)
    try: yield page
    finally: await ctx.close()
