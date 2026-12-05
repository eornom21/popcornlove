"""T22. The v19 check. Two devices of one person and a bystander all hold the same snowball counts, stored with the names
in different orders, and then just sit open. After the first few seconds there must be no saves at all: before v19
each took the other to be behind and they re-sent to each other for as long as they were open (about 180 saves an hour)."""
import asyncio, json, sys, socket, subprocess, time
from playwright.async_api import async_playwright
import os
ROOT = os.environ.get('MH_ROOT', os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')))
s = socket.socket(); s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]; s.close()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
URL = 'http://127.0.0.1:%d/index.html' % PORT
SERVER = {}; N = {'req': 0, 'wr': 0}; LOG = []; T0 = time.time()
def now(): return int(time.time() * 1000)
async def dev(b, who, seed):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    async def sync(route):
        N['req'] += 1
        body = json.loads(route.request.post_data or '{}')
        for k, v in (body.get('state') or {}).items():
            cur = SERVER.get(k)
            if not cur or v[1] > cur[1] or (v[1] == cur[1] and json.dumps(v[0]) > json.dumps(cur[0])): SERVER[k] = v; N['wr'] += 1; LOG.append((round(time.time() - T0, 1), k, json.dumps(v[0])))
        await route.fulfill(status=200, content_type='application/json', body=json.dumps({'state': SERVER, 'now': now()}))
    await ctx.route('**/diag', lambda r: r.fulfill(status=200, content_type='application/json', body='{"ok":true}'))
    await ctx.route('**/sync', sync)
    await ctx.route('**/album/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"items":[]}'))
    page = await ctx.new_page(); await page.goto(URL)
    await page.evaluate("(ls) => { localStorage.clear(); for (const k in ls) localStorage.setItem(k, ls[k]); }", {'mh.cfg': json.dumps({'code': 'x', 'who': who}), 'mh.instx': '1', 'mh.pkon': '0', 'mh.sync': json.dumps(seed)})
    await page.goto(URL); await page.wait_for_timeout(800)
    await page.evaluate("S.hot = Date.now() + 600000")   # the fast polling of a snowball fight, to make any loop show quickly
    return page
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        T = now() - 60000
        a = await dev(b, 'Vivi', {'sb:Vivi|Nate': [{'devA': 3, 'devB': 2}, T], 'sbs:Vivi': [{'Nate': 1, 'Charlie': 2}, T]})
        c = await dev(b, 'Vivi', {'sb:Vivi|Nate': [{'devB': 2, 'devA': 3}, T + 5], 'sbs:Vivi': [{'Charlie': 2, 'Nate': 1}, T + 7]})
        d = await dev(b, 'Nate', {'sb:Vivi|Nate': [{'devB': 2, 'devA': 3}, T - 9]})
        await a.wait_for_timeout(4000); N['req'] = 0; N['wr'] = 0
        await a.wait_for_timeout(75000)
        print('two devices and a bystander holding the same counts in different orders, idle 75 s: sync requests', N['req'], '| saves', N['wr'], '| family copy', json.dumps(SERVER.get('sb:Vivi|Nate', [None])[0]))
        for row in LOG: print('   save at', row[0], 's', row[1], row[2])
        for nm, pg in (('A', a), ('C', c), ('D', d)):
            print('  ', nm, await pg.evaluate("JSON.stringify([S.map['sb:Vivi|Nate'], S.map['sbs:Vivi']])"))
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
