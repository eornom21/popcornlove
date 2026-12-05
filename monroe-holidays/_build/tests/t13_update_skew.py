"""T13. Version skew and the update check.
 1. The update check reloads on ANY different build string, older ones too.
 2. A Balderdash round started by a phone with a newer word list (an index this build does not have) breaks the game here,
    and the failure inside the sync callback is reported as "can't reach the family store".
"""
import asyncio, json, os, re, shutil, subprocess, sys, time
from playwright.async_api import async_playwright
from harness import *
async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            # 1
            async with phone(p, site, who='Nate', extra=LIT, browser=b) as page:
                await page.context.route('**/index.html?b=*', lambda r: r.fulfill(status=200, content_type='text/html', body="<script>var BUILD = 'mh-v9';</script>"))
                running = await page.evaluate('BUILD')
                await page.evaluate("window.__mark = 1; lastCheck = 0; checkUpdate()"); await page.wait_for_timeout(1500)
                print('1. running build %s; the host (say, a lagging CDN node) answers the check with the OLDER mh-v9 -> the app reloads itself: %s' % (running, not await page.evaluate("window.__mark === 1")))
            # 2
            T = now_ms()
            seed = {'bd:game': [{'id': 'g1'}, T - 9000], 'bd:r1:x': [{'i': 40, 'h': 'Amy', 'g': 'g1'}, T - 8000], 'bd:cur': [{'r': 'r1', 'i': 40, 'h': 'Amy', 'st': 'write', 'g': 'g1'}, T - 8000]}
            st = FakeStore()
            async with phone(p, site, store=st, who='Nate', extra=LIT, browser=b) as page:
                await page.evaluate("openGame('bd')"); await page.wait_for_timeout(300)
                st.state.update(seed)                                    # Amy's phone, on a newer build with more words, starts a round
                await page.wait_for_timeout(3500)                        # the 2.5 s Balderdash poll brings it in
                print('2. BALDER has %d words here; a round arrives for word #40 -> errors: %s' % (await page.evaluate("BALDER.length"), [e[:90] for e in page.errs if 'PAGEERROR' in e][:2] or 'none thrown to the page'))
                print('   sync state after that: S.err=%r, header chip %r, status line %r' % (await page.evaluate("S.err"), await page.evaluate("document.getElementById('whobtn').textContent"), await page.evaluate("(function(){ famSheet(); var t = document.getElementById('fam-st').textContent; closeSheet(); return t; })()")))
                print('   what the Balderdash screen shows: %r' % (await page.evaluate("document.getElementById('layer-b').innerText"))[:80])
            await b.close()
    finally: site.stop()
asyncio.run(main())
