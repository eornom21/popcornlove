"""T08. What the snow canvas and the header animations cost while the app sits on Home. Nothing is added to the page except a
wrapper that times fxFrame. Chromium with the CPU slowed 4x; headless Chromium draws the canvas WITHOUT a GPU, so the
"main thread busy" figure includes software drawing that a phone does on its GPU: read it as relative cost, not as iPhone numbers. Also:
does the loop really stop after snow is switched off, and what keeps running behind a full-screen game layer?"""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
WRAP = """(function(){ var f = fxFrame; window.__fx = {n:0, ms:0}; fxFrame = function(t){ var a = performance.now(); f(t); __fx.n++; __fx.ms += performance.now() - a; }; })()"""
async def window(page, cdp, secs=8):
    await page.evaluate("__fx.n = 0, __fx.ms = 0")
    m0 = {m['name']: m['value'] for m in (await cdp.send('Performance.getMetrics'))['metrics']}
    await page.wait_for_timeout(secs * 1000)
    m1 = {m['name']: m['value'] for m in (await cdp.send('Performance.getMetrics'))['metrics']}
    fx = await page.evaluate("__fx")
    return 100 * (m1['TaskDuration'] - m0['TaskDuration']) / secs, fx['n'] / secs, (fx['ms'] / fx['n'] if fx['n'] else 0)
def row(label, r): print('  %-66s main thread busy %5.1f%%   snow frames/s %5.1f   fxFrame %4.2f ms' % ((label,) + r))
async def run(label, vp, dsf):
    site = Site()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            print('%s (%dx%d at %dx), CPU slowed 4x:' % (label, vp[0], vp[1], dsf))
            async with phone(p, site, connected=False, extra={}, viewport=vp, dsf=dsf, browser=b) as page:
                cdp = await page.context.new_cdp_session(page); await cdp.send('Performance.enable'); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
                await page.evaluate(WRAP); await page.wait_for_timeout(2000)
                row('Home, snow off, cottage asleep (hint dots pulsing)', await window(page, cdp))
            async with phone(p, site, connected=False, extra=LIT, viewport=vp, dsf=dsf, browser=b) as page:
                cdp = await page.context.new_cdp_session(page); await cdp.send('Performance.enable'); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
                await page.evaluate(WRAP); await page.wait_for_timeout(2500)
                row('Home, snow off, cottage lit (smoke + twinkle loops, glows)', await window(page, cdp))
                await page.evaluate("window.scrollTo(0, 600)"); await page.wait_for_timeout(500)
                row('  same, header scrolled off screen', await window(page, cdp, 6))
                await page.evaluate("window.scrollTo(0, 0); openGame('triv')"); await page.wait_for_timeout(600)
                row('  same, with a full-screen game layer covering the header', await window(page, cdp, 6))
                await page.evaluate("document.querySelector('.scn').style.display='none'"); await page.wait_for_timeout(300)
                row('  same, header painting hidden by hand (what a pause would save)', await window(page, cdp, 6))
                await page.evaluate("document.querySelector('.scn').style.display=''; closeLayer(); snowToggle()"); await page.wait_for_timeout(6000)
                row('Home, snow ON (%d flakes)' % await page.evaluate("FX.flakes.length"), await window(page, cdp))
                await page.evaluate("openGame('triv')"); await page.wait_for_timeout(600)
                row('  game layer open, snow ON (loop rests; canvas stays display:block)', await window(page, cdp, 6))
                await page.evaluate("closeLayer(); blizzard()"); await page.wait_for_timeout(1500)
                row('blizzard (%d flakes)' % await page.evaluate("FX.flakes.length"), await window(page, cdp, 6))
                await page.wait_for_timeout(3000); await page.evaluate("snowToggle()")
                t = 0
                while t < 90 and await page.evaluate("FX.cv.style.display") != 'none': await page.wait_for_timeout(1000); t += 1
                print('  snow switched off: the loop kept running for %d s more, then stopped (canvas display=%r, raf=%r)' % (t, await page.evaluate("FX.cv.style.display"), await page.evaluate("FX.raf")))
            await b.close()
    finally: site.stop()
asyncio.run(run('phone', (390, 844), 3))
asyncio.run(run('iPad', (1024, 1366), 2))
