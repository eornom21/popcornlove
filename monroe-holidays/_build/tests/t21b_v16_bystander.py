"""T21b. v16: does a bystander's phone (someone who never threw) also take part in the back-and-forth of T21?
Counts how often each phone decides to re-send (calls to syncSoon) while nobody touches anything."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
COUNT = "window.__push = 0; (function(){ var f = syncSoon; syncSoon = function(){ __push++; return f.apply(this, arguments); }; })()"
async def main():
    site = Site(); w = RealWorker()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Vivi', extra=LIT) as phone1, real_phone(b, site, w, who='Vivi', extra=LIT) as ipad, real_phone(b, site, w, who='Grandma', extra=LIT) as gran:
                phone1.off['on'] = True; ipad.off['on'] = True
                for _ in range(3): await phone1.evaluate("sbThrow('Nate')")
                for _ in range(2): await ipad.evaluate("sbThrow('Nate')")
                phone1.off['on'] = False; ipad.off['on'] = False
                await phone1.evaluate("new Promise(r => syncNow(r))"); await ipad.evaluate("new Promise(r => syncNow(r))"); await gran.evaluate("new Promise(r => syncNow(r))")
                await phone1.wait_for_timeout(125000)            # let the two-minute 'snowball fight is on' fast polling run out
                for pg in (phone1, ipad, gran): await pg.evaluate(COUNT)
                w0 = w.stats()['ops']['putState']
                await phone1.wait_for_timeout(125000)            # then two more minutes at the normal 40 s poll
                print('build %s, two idle minutes at the normal poll rate: re-sends decided by Vivi’s phone %d, Vivi’s iPad %d, Grandma’s phone (a bystander) %d; KV writes in those two minutes: %d' % (
                    await phone1.evaluate('BUILD'), await phone1.evaluate('__push'), await ipad.evaluate('__push'), await gran.evaluate('__push'), w.stats()['ops']['putState'] - w0))
                print('  -> per hour with these three phones open: about %d KV writes for a counter nobody is changing' % ((w.stats()['ops']['putState'] - w0) * 30))
            await b.close()
    finally: site.stop(); w.stop()
asyncio.run(main())
