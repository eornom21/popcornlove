"""T23. The update that Nate's iPhone tripped over on 12/5. A phone is running v19 (the last build whose offline copy
took over by itself, commit d951991), and the current build is then put on the host. What must happen:
  - the app reloads itself onto the new build,
  - the new offline copy WAITS (it must not take over while the page's pictures are still arriving),
  - it takes over once the page has settled (not before six seconds), fills in the cottage and peeker pictures,
    and clears out the old version's copies,
  - no picture is left missing.
Chromium does not cut pictures off the way an iPhone does, so this checks the order of events, not the "?" box."""
import asyncio, json, os, shutil, subprocess, sys, time
from playwright.async_api import async_playwright
from harness import free_port, OUT, ROOT, HERE
SITE = OUT + '/site3'; OLD = OUT + '/v19'
REPO = os.path.abspath(os.path.join(ROOT, '..'))
def put(src):
    shutil.rmtree(SITE, ignore_errors=True); shutil.copytree(src, SITE, ignore=shutil.ignore_patterns('_build'))
STATE = """(async () => {
  const r = await navigator.serviceWorker.getRegistration(); const ver = async (w) => w ? (/VERSION = '(mh-v\\d+)'/.exec(await (await fetch(w.scriptURL, {cache: 'no-store'})).text()) || [])[1] + ':' + w.state : null;
  const keys = await caches.keys(); const n = {}; for (const k of keys) n[k] = (await (await caches.open(k)).keys()).length;
  const ctl = await new Promise(res => (typeof swVersion === 'function') ? swVersion(res) : res('?'));
  return { build: BUILD, waiting: r ? await ver(r.waiting) : null, active: r ? await ver(r.active) : null, inCharge: ctl || 'older', caches: n,
    missing: typeof PICS === 'object' ? Object.keys(PICS.bad) : null, lit: ['win', 'lamp', 'tree'].map(k => document.getElementById('lit-' + k).naturalWidth > 0) };
})()"""
async def main():
    shutil.rmtree(OLD, ignore_errors=True); os.makedirs(OLD)
    subprocess.run('git -C "%s" archive d951991 monroe-holidays | tar -x -C "%s"' % (REPO, OLD), shell=True, check=True)
    put(OLD + '/monroe-holidays'); port = free_port()
    srv = subprocess.Popen([sys.executable, HERE + '/sw_server.py', str(port), SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    url = 'http://127.0.0.1:%d/' % port
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers='allow')
            page = await ctx.new_page(); errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            await page.goto(url); await page.wait_for_timeout(2500)
            await page.close(); page = await ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e))); await page.goto(url); await page.wait_for_timeout(3000)
            print('before: ', json.dumps(await page.evaluate(STATE.replace('typeof PICS', 'typeof NOPE'))))
            put(ROOT)                                             # the new build goes on the host
            t0 = time.time()
            async with page.expect_navigation(timeout=15000): await page.evaluate('checkUpdate(true)')
            took = None; last = None
            for i in range(40):
                await page.wait_for_timeout(1000)
                st = await page.evaluate(STATE)
                if took is None and st['inCharge'] == st['build']: took = round(time.time() - t0, 1)
                line = json.dumps(st)
                if line != last: print('+%4.1f s' % (time.time() - t0), line); last = line
            ok = took is not None and took >= 6 and list(st['caches'].keys()) == [st['build']] and st['caches'][st['build']] >= 24 and not st['missing'] and all(st['lit'])
            print('new offline copy took over after %s s (must be 6 or more); old copies cleared: %s; pictures kept on the phone: %d; missing: %s' % (took, list(st['caches'].keys()) == [st['build']], st['caches'].get(st['build'], 0), st['missing']))
            print('page errors:', errs)
            print('RESULT:', 'ok' if ok and not errs else 'NOT OK')
            await b.close()
    finally:
        srv.terminate()
asyncio.run(main())
