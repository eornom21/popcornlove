"""T13b. A file listed in sw.js FILES that is no longer on the host. What happens to the new service worker?"""
import asyncio, os, re, shutil, subprocess, sys, time
from playwright.async_api import async_playwright
from harness import free_port, OUT, ROOT, HERE
async def main():
    SRC = ROOT; SITE = OUT + '/site2'
    shutil.rmtree(SITE, ignore_errors=True); shutil.copytree(SRC, SITE, ignore=shutil.ignore_patterns('_build'))
    port = free_port(); srv = subprocess.Popen([sys.executable, HERE + '/sw_server.py', str(port), SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    url = 'http://127.0.0.1:%d/' % port
    Q = """(async () => { const r = await navigator.serviceWorker.getRegistration(); const one = async (w) => w ? (/VERSION = '(mh-v\\d+)'/.exec(await (await fetch(w.scriptURL, {cache:'no-store'})).text())||[])[1] + ':' + w.state : null;
      const out = { build: BUILD, caches: await caches.keys(), active: r && r.active ? r.active.state : null, installing: r && r.installing ? r.installing.state : null, waiting: !!(r && r.waiting), missing: (await fetch('img/ff-fist-up.webp', {cache:'no-store'})).status };
      for (const k of out.caches) { const c = await caches.open(k); out[k] = (await c.keys()).length; } return out; })()"""
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, service_workers='allow')
            logs = []
            ctx.on('serviceworker', lambda w: logs.append('worker started: ' + w.url))
            page = await ctx.new_page(); await page.goto(url); await page.wait_for_timeout(2500)
            print('before:', await page.evaluate(Q))
            os.rename(SITE + '/img/ff-fist-up.webp', SITE + '/img/ff-fist.webp')      # the next version renames a file but sw.js FILES still lists the old name
            V = int(re.search(r"var VERSION = 'mh-v(\d+)'", open(SITE + '/sw.js', encoding='utf-8').read()).group(1)) + 1
            for f, pat in (('index.html', r"var BUILD = 'mh-v\d+'"), ('sw.js', r"var VERSION = 'mh-v\d+'")):
                s = open(os.path.join(SITE, f), encoding='utf-8').read(); s = re.sub(pat, lambda m: m.group(0).split("'")[0] + "'mh-v%d'" % V, s); open(os.path.join(SITE, f), 'w', encoding='utf-8').write(s)
            cdp = await ctx.new_cdp_session(page); await cdp.send('Network.clearBrowserCache')
            await page.close(); page = await ctx.new_page(); await page.goto(url); await page.wait_for_timeout(4000)
            print('after the next version with the file gone:', await page.evaluate(Q))
            await ctx.set_offline(True)
            try:
                await page.reload(timeout=8000); await page.wait_for_timeout(1000)
                print('then offline: app opens with build', await page.evaluate('BUILD'))
            except Exception as e: print('then offline: reload failed:', str(e)[:90])
            await b.close()
    finally: srv.terminate()
asyncio.run(main())
