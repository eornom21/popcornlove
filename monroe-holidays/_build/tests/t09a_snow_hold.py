"""T09a. Holding the Snow button for a blizzard. The hold timer fires at 650 ms and sets snowToggle.skip, which a 1,200 ms timer
clears again. A hold longer than about 1.85 s therefore ends with the release click switching the snow OFF (and the blizzard with it).
Checked with a mouse pointer, and with a touch through the browser's own input pipeline (CDP)."""
import asyncio
from playwright.async_api import async_playwright
from harness import *
async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for hold in (900, 1500, 2200, 3000):
                async with phone(p, site, connected=False, extra=dict(LIT, **{'mh.snow': '1', 'mh.snowtip': '1'}), browser=b) as page:
                    r = await page.evaluate("(function(){var r=document.getElementById('snowb').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
                    await page.mouse.move(r[0], r[1]); await page.mouse.down(); await page.wait_for_timeout(hold); await page.mouse.up(); await page.wait_for_timeout(250)
                    print('mouse hold %4d ms -> snow on: %s, blizzard running: %s' % (hold, await page.evaluate("!!FX.on"), await page.evaluate("Date.now() < FX.bliz")))
            for hold in (900, 2200):
                async with phone(p, site, connected=False, extra=dict(LIT, **{'mh.snow': '1', 'mh.snowtip': '1'}), browser=b) as page:
                    r = await page.evaluate("(function(){var r=document.getElementById('snowb').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
                    await page.evaluate("window.__ev=[]; ['pointerdown','pointerup','pointercancel','click','contextmenu'].forEach(function(t){document.getElementById('snowb').addEventListener(t,function(e){__ev.push(t)})})")
                    cdp = await page.context.new_cdp_session(page)
                    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': r[0], 'y': r[1]}]})
                    await page.wait_for_timeout(hold)
                    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await page.wait_for_timeout(300)
                    print('touch hold %4d ms (Chromium) -> events %s -> snow on: %s, blizzard running: %s' % (hold, await page.evaluate("__ev.join(',')"), await page.evaluate("!!FX.on"), await page.evaluate("Date.now() < FX.bliz")))
            await b.close()
    finally: site.stop()
asyncio.run(main())
