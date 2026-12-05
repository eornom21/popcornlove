"""T18. A snowball thrown from a device whose clock is 3 minutes slow, when another device of the same person wrote the
same counter recently. How many sync requests does the slow phone make in the next 12 seconds, and what ends up stored?
(Written to check the 'counts only grow' merge that appeared in the v16 working copy; on v15 it shows the plain lost update.)"""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
SLOW = "(() => { const n = Date.now.bind(Date); Date.now = () => n() - 3 * 60 * 1000; })()"
async def main():
    site = Site(); w = RealWorker()
    try:
        T = now_ms()
        w.sync({'sb:Vivi|Nate': [{'n': 5}, T - 20000]})          # Vivi's phone (right clock) threw her 5th snowball 20 s ago
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Vivi', extra=LIT, init=SLOW) as ipad:      # Vivi's iPad, clock 3 min slow
                await ipad.wait_for_timeout(500)
                n0 = len(w.stats()['log']); c0 = w.stats()['ops']['get']
                await ipad.evaluate("sbThrow('Nate')")
                await ipad.wait_for_timeout(12000)
                st = w.stats()
                print('build %s: sync requests from the slow iPad in the 12 s after one throw: %d; KV writes in that time: %d' % (await ipad.evaluate('BUILD'), st['ops']['get'] - c0, sum(x['wrote'] for x in st['log'][-(st['ops']['get'] - c0):]) if st['ops']['get'] - c0 else 0))
                print('   iPad shows the count as %s; the server has %r (6 snowballs were really thrown)' % (await ipad.evaluate("JSON.stringify(val('sb:Vivi|Nate'))"), w.state()['sb:Vivi|Nate'][0]))
            await b.close()
    finally: site.stop(); w.stop()
asyncio.run(main())
