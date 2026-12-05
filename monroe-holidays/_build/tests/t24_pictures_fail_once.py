"""T24. Pictures that fail the first time (what Nate's iPhone showed on 12/5). The first request for each of the cottage's
light pictures and the reindeer is cut off; the app must hide the broken picture, ask again, and end up showing it."""
import asyncio, json, sys, os, socket, subprocess, time
from playwright.async_api import async_playwright
ROOT = os.environ.get('MH_ROOT', os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')))
SHOTS = os.environ.get('MH_OUT', '/tmp/mh-tests') + '/shots'; os.makedirs(SHOTS, exist_ok=True)
s = socket.socket(); s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]; s.close()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
URL = 'http://127.0.0.1:%d/index.html' % PORT
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers='block')
        seen = {}; errs = []
        async def flaky(route):
            u = route.request.url; name = u.split('/img/')[-1].split('?')[0]
            seen.setdefault(name, []).append('again' if '?r=' in u else 'first')
            if '?r=' not in u and name in ('fun/lit-win.webp', 'fun/lit-lamp.webp', 'fun/pk-deer.webp', 'fun/pk-snowman.webp'): await route.abort(); return
            if name == 'fun/lit-tree.webp' and len(seen[name]) < 4: await route.abort(); return      # fails three times, arrives on the fourth
            await route.continue_()
        await ctx.route('**/img/**', flaky)
        await ctx.route('**/diag', lambda r: r.fulfill(status=200, content_type='application/json', body='{"ok":true}'))
        await ctx.route('**/sync', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({'state': {}, 'now': int(time.time() * 1000)})))
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(URL)
        await page.evaluate("localStorage.clear(); localStorage.setItem('mh.instx', '1'); localStorage.setItem('mh.welc', '1')")
        await page.goto(URL); await page.wait_for_timeout(2500)
        st = await page.evaluate("JSON.stringify(['win','lamp','tree'].map(function (k) { var e = document.getElementById('lit-' + k); return [k, e.naturalWidth, e.className, getComputedStyle(e).visibility]; }))")
        print('2.5 s after start:', st)
        await page.evaluate("document.querySelector('.hs[data-cot=win]').click()"); await page.wait_for_timeout(1600)
        st = await page.evaluate("JSON.stringify((function () { var e = document.getElementById('lit-win'); return { arrived: e.naturalWidth > 0, hidden: getComputedStyle(e).visibility, opacity: getComputedStyle(e).opacity, src: e.getAttribute('src').slice(0, 30) }; })())")
        print('after tapping the windows:', st)
        await page.screenshot(path=SHOTS + '/pic-win.png', clip={'x': 0, 'y': 0, 'width': 390, 'height': 300})
        await page.wait_for_timeout(9000)
        st = await page.evaluate("JSON.stringify(['win','lamp','tree'].map(function (k) { var e = document.getElementById('lit-' + k); return [k, e.naturalWidth > 0, getComputedStyle(e).visibility, e.getAttribute('data-try')]; }))")
        print('12 s in:', st, '| counts', await page.evaluate("JSON.stringify(PICS)"), '| version line:', await page.evaluate("verShow(), document.getElementById('verline').textContent"))
        # the first peeker comes 9 to 16 s after start; its picture fails once
        pk = None
        for i in range(30):
            pk = await page.evaluate("(function () { var e = document.querySelector('.pk'); if (!e) return null; var i = e.querySelector('img.c'); return { cls: e.className, arrived: i.naturalWidth > 0, vis: getComputedStyle(i).visibility }; })()")
            if pk and 'in' in pk['cls'].split(): break
            await page.wait_for_timeout(700)
        print('peeker:', json.dumps(pk))
        await page.screenshot(path=SHOTS + '/pic-pk.png')
        print('requests:', json.dumps({k: v for k, v in seen.items() if 'lit-' in k or 'pk-' in k}))
        print('errors:', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
