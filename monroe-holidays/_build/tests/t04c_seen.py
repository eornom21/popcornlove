"""T04c. sbs:<to> is ONE object holding the 'seen' count for every thrower. A second device of the same person that is
behind (opened with a slow or no connection) writes its own, smaller object later, and that object replaces the fuller one."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
async def main():
    site = Site(); w = RealWorker()
    try:
        T = now_ms()
        full = {'sb:Vivi|Nate': [{'n': 2}, T - 9000], 'sb:Charlie|Nate': [{'n': 1}, T - 20000], 'sbs:Nate': [{'Vivi': 2, 'Charlie': 1}, T - 5000]}   # Nate's phone has seen both
        w.sync(full)
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Nate', extra=LIT, connected=False) as ipad:
                # Nate's iPad: last synced before Vivi threw, and opened now with no signal
                ipad.off['on'] = True
                await ipad.evaluate("(s) => { localStorage.setItem('mh.cfg', JSON.stringify({code:'test code',who:'Nate'})); localStorage.setItem('mh.sync', JSON.stringify(s)); }", {'sb:Charlie|Nate': full['sb:Charlie|Nate']})
                await ipad.reload(); await ipad.wait_for_timeout(3600)
                print('iPad (offline, behind) splats: %r and marks seen %s' % (await ipad.evaluate("(document.querySelector('#splat .spt b')||{}).textContent"), await ipad.evaluate("JSON.stringify(val('sbs:Nate'))")))
                await ipad.evaluate("sbWipe()"); await ipad.wait_for_timeout(600)
                ipad.off['on'] = False
                await ipad.evaluate("new Promise(r => syncNow(r))"); await ipad.wait_for_timeout(300)
                print('after the iPad syncs, the server’s seen-mark for Nate is %r (was {Vivi: 2, Charlie: 1})' % w.state()['sbs:Nate'][0])
                await ipad.wait_for_timeout(3000)
                print('so Vivi’s two old snowballs splat again: %r' % await ipad.evaluate("(document.querySelector('#splat .spt')||{}).textContent"))
            await b.close()
    finally: site.stop(); w.stop()
asyncio.run(main())
