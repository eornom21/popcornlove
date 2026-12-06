"""Smoke test: the app loads, no console errors, and what the Home tab downloads (fresh phone vs. a phone with the cottage fully lit)."""
import asyncio, json, sys
from playwright.async_api import async_playwright
from harness import *

async def run(label, extra, connected):
    site = Site()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True, service_workers='block')
            st = FakeStore()
            await ctx.route('**/sync', st.handle)
            await ctx.route('**/album/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"items":[]}'))
            await ctx.route('**/push/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"key":"x","ok":true}'))
            page = await ctx.new_page()
            errs = []
            page.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
            page.on('console', lambda m: errs.append('CONSOLE ' + m.text) if m.type == 'error' else None)
            ls = {'mh.instx': '1'}
            ls.update(extra)
            if connected: ls['mh.cfg'] = json.dumps({'code': 'test code', 'who': 'Nate'}); ls['mh.sync'] = '{}'
            await page.goto(site.url)
            await page.evaluate('(ls) => { localStorage.clear(); for (const k in ls) localStorage.setItem(k, ls[k]); }', ls)
            got = []
            async def on_resp(r):
                try:
                    if '127.0.0.1' in r.url:
                        body = await r.body(); got.append((r.url.split('/', 3)[3], len(body), r.status))
                except Exception as e: got.append((r.url, -1, str(e)))
            page.on('response', lambda r: asyncio.create_task(on_resp(r)))
            t0 = asyncio.get_event_loop().time()
            await page.goto(site.url)
            await page.wait_for_timeout(8000)   # past the 900 ms cottage load and the 5 s peeker preload
            tot = sum(n for _, n, _ in got if n > 0)
            print('== %s: %d requests, %.2f MB on the Home tab within 8 s' % (label, len(got), tot / 1e6))
            for u, n, s in sorted(got, key=lambda x: -x[1]): print('   %8d  %s  %s' % (n, s, u))
            print('   errors:', errs)
            await page.screenshot(path=OUT + '/shots/00-%s.png' % label)
            await b.close()
    finally: site.stop()
asyncio.run(run('fresh', {}, False))
asyncio.run(run('lit-connected', LIT, True))
