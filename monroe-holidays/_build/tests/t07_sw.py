"""T07. The service worker and the update flow, in Chromium with service workers ON, against a stand-in for the Worker's
file serving that sends the same Cache-Control headers. Works on a COPY of the app under MH_OUT/site.
 A. A picture changed without a new file name stays stale after an update, and is then pinned in the new cache.
 B. An error page from the host is saved as the offline copy of the app.
 C. No timeout on the network-first page load: with a stalled connection the app waits although it has a good copy."""
import asyncio, json, os, re, shutil, subprocess, sys, time, hashlib, urllib.request
from playwright.async_api import async_playwright
from harness import free_port, OUT, ROOT, HERE
SRC = ROOT; SITE = OUT + '/site'
def fresh_copy():
    shutil.rmtree(SITE, ignore_errors=True)
    shutil.copytree(SRC, SITE, ignore=shutil.ignore_patterns('_build'))
def bump(v):
    for f, pat in (('index.html', r"var BUILD = 'mh-v\d+'"), ('sw.js', r"var VERSION = 'mh-v\d+'")):
        s = open(os.path.join(SITE, f), encoding='utf-8').read()
        s = re.sub(pat, lambda m: m.group(0).split("'")[0] + "'mh-v%d'" % v, s); open(os.path.join(SITE, f), 'w', encoding='utf-8').write(s)
def rehash():
    """What build.py does for sw.js: a short hash of every file, so the offline copy can tell a redrawn picture from the old one."""
    assets = {}
    for base, dirs, files in os.walk(SITE):
        dirs[:] = [d for d in dirs if not d.startswith('_') and not d.startswith('.')]
        for f in files:
            p = os.path.relpath(os.path.join(base, f), SITE).replace(os.sep, '/')
            if p in ('index.html', 'sw.js') or p.endswith('.ics'): continue
            assets[p] = hashlib.sha1(open(os.path.join(base, f), 'rb').read()).hexdigest()[:10]
    s = open(os.path.join(SITE, 'sw.js'), encoding='utf-8').read()
    s = re.sub(r'/\*ASSETS\*/.*?/\*END\*/', lambda m: '/*ASSETS*/' + json.dumps(assets, sort_keys=True, separators=(',', ':')) + '/*END*/', s, count=1, flags=re.S)
    open(os.path.join(SITE, 'sw.js'), 'w', encoding='utf-8').write(s)
def cur_version():
    return int(re.search(r"var VERSION = 'mh-v(\d+)'", open(os.path.join(SITE, 'sw.js'), encoding='utf-8').read()).group(1))
def ctl(port, **q): urllib.request.urlopen('http://127.0.0.1:%d/__ctl?%s' % (port, '&'.join('%s=%s' % kv for kv in q.items())), timeout=5).read()
SIZE = "fetch('img/fun/snowball.webp').then(r => r.arrayBuffer()).then(b => b.byteLength)"
CACHED = "(async () => { const out = {}; for (const k of await caches.keys()) { const c = await caches.open(k); const r = await c.match('img/fun/snowball.webp', { ignoreSearch: true }); out[k] = r ? (await r.arrayBuffer()).byteLength : null; } return out; })()"
SWV = "navigator.serviceWorker.getRegistration().then(r => r && r.active ? fetch(r.active.scriptURL, {cache: 'no-store'}).then(x => x.text()).then(t => (/VERSION = '(mh-v\\d+)'/.exec(t) || [])[1]) : null)"
async def main():
    fresh_copy(); port = free_port()
    srv = subprocess.Popen([sys.executable, HERE + '/sw_server.py', str(port), SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    url = 'http://127.0.0.1:%d/' % port
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers='allow')
            # No request routing here: Playwright switches the browser's HTTP cache off when routing is on, and the HTTP cache
            # is part of what is being tested. The phone is not connected to family sharing, so it makes no sync requests.
            page = await ctx.new_page()
            await page.goto(url); await page.wait_for_timeout(2500)
            await page.close(); page = await ctx.new_page(); await page.goto(url); await page.wait_for_timeout(2500)     # second open: now controlled by the service worker, pictures go into its cache
            old = os.path.getsize(SITE + '/img/fun/snowball.webp')
            print('A. Running build=%s, controlled by SW=%s, snowball.webp = %d bytes, in SW caches: %s' % (await page.evaluate('BUILD'), await page.evaluate('!!navigator.serviceWorker.controller'), await page.evaluate(SIZE), await page.evaluate(CACHED)))
            # ---- deploy v15: the same file name, a new picture ----
            V = cur_version(); shutil.copyfile(SITE + '/img/fun/pk-hat.webp', SITE + '/img/fun/snowball.webp'); bump(V + 1); rehash()      # a real deploy runs build.py, which rewrites the hashes in sw.js
            new = os.path.getsize(SITE + '/img/fun/snowball.webp')
            print('   deploy the next version (v%d): snowball.webp redrawn under the same name: %d -> %d bytes on the server' % (V + 1, old, new))
            async with page.expect_navigation(timeout=15000): await page.evaluate('checkUpdate(true)')
            await page.wait_for_timeout(600)
            first = await page.evaluate("(performance.getEntriesByName(new URL('img/fun/snowball.webp', location.href).href)[0] || {}).decodedBodySize")
            print('   the app reloads itself onto build %s; the snowball picture that this first screen of the new build drew was %s bytes (%s)' % (await page.evaluate('BUILD'), first, 'OLD' if first == old else 'new'))
            await page.wait_for_timeout(3000)
            print('   a few seconds later: SW is %s, caches: %s' % (await page.evaluate(SWV), await page.evaluate(CACHED)))
            await page.close(); page = await ctx.new_page(); await page.goto(url); await page.wait_for_timeout(2500)        # the next launch (a fresh open, not a reload), a minute later
            got = await page.evaluate(SIZE)
            print('   next launch: build %s, SW %s, snowball.webp = %d bytes (%s), caches: %s' % (await page.evaluate('BUILD'), await page.evaluate(SWV), got, 'OLD' if got == old else 'new', await page.evaluate(CACHED)))
            cdp = await ctx.new_cdp_session(page); await cdp.send('Network.clearBrowserCache')      # stands in for "the ten minutes have passed"
            await page.close(); page = await ctx.new_page(); await page.goto(url); await page.wait_for_timeout(2500)
            got = await page.evaluate(SIZE)
            print('   after the 10-minute browser cache is gone: snowball.webp = %d bytes (%s). It stays that way until the next version bump.' % (got, 'OLD, pinned in the new version’s cache' if got == old else 'new'))
            # ---- B: an error page becomes the offline copy ----
            ctl(port, mode='502')
            await page.reload(); await page.wait_for_timeout(1200)
            print('B. host answers 502 once (worker.js does this when GitHub Pages hiccups): the phone shows %r' % (await page.evaluate('document.body.innerText'))[:40])
            ctl(port, mode='ok'); await ctx.set_offline(True)
            try: await page.reload(timeout=8000)
            except Exception as e: print('   reload offline raised', str(e)[:80])
            await page.wait_for_timeout(1200)
            txt = await page.evaluate('document.body.innerText')
            print('   then the phone is offline (airplane mode, no signal): the app opens as %r  (has the app’s header: %s)' % (txt[:40], await page.evaluate("!!document.getElementById('top')")))
            await ctx.set_offline(False); await page.reload(); await page.wait_for_timeout(1500)
            print('   back online, healthy host: app is back: %s' % await page.evaluate("!!document.getElementById('top')"))
            # ---- C: stalled network ----
            ctl(port, mode='hang', secs=12)
            t0 = time.time()
            await page.reload(timeout=40000, wait_until='commit')
            await page.wait_for_selector('#top', timeout=40000)
            print('C. host stalls for 12 s on the page request, a good copy is in the cache: the app appeared after %.1f s' % (time.time() - t0))
            ctl(port, mode='ok')
            await b.close()
    finally: srv.terminate()
asyncio.run(main())
