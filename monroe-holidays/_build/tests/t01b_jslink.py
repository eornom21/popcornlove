"""T01b. The javascript: link with target=_blank left as the app renders it: does a real tap run it, and where?"""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
T = now_ms()
async def main():
    site = Site()
    seed = {'w:jslink0001': [{'o': 'Amy', 'n': 'Tap Open', 'u': 'javascript:void(document.title="RAN-IN:"+location.origin+":code="+((localStorage.getItem("mh.cfg")||"none").slice(0,30)))', 'i': '', 'x': '', 'p': 0, 'a': 'Amy'}, T - 1000]}
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with phone(p, site, who='Nate', seed=seed, extra=LIT, browser=b) as page:
                await page.evaluate("LV='Amy'; showTab('lists')"); await page.wait_for_timeout(400)
                pages_before = len(page.context.pages)
                if not await page.query_selector('#lists a.btn'): print('there is no Open link at all for a javascript: address (since v21 only https links are shown)'); await b.close(); return
                await page.tap('#lists a.btn'); await page.wait_for_timeout(1200)
                print('pages before/after tap:', pages_before, len(page.context.pages))
                for pg in page.context.pages:
                    try: print('  page url=%r title=%r' % (pg.url, await pg.title()))
                    except Exception as e: print('  page', pg.url, 'err', e)
            await b.close()
    finally: site.stop()
asyncio.run(main())
