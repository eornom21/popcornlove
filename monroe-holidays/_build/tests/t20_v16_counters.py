"""T20. Checks written for the v16 change "snowball counts are kept per device and only ever go up".
 1. Two devices under one name throw while out of touch, then both sync: is the total right, and after how many requests?
 2. A device that is behind and offline: does a waiting snowball still splat?
 3. A device with a slow clock (see T18) keeps re-sending. How long does that go on?"""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
async def main():
    site = Site(); w = RealWorker()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Vivi', extra=LIT) as phone1, real_phone(b, site, w, who='Vivi', extra=LIT) as ipad:
                phone1.off['on'] = True; ipad.off['on'] = True
                for _ in range(3): await phone1.evaluate("sbThrow('Nate')")
                for _ in range(2): await ipad.evaluate("sbThrow('Nate')")
                phone1.off['on'] = False; ipad.off['on'] = False
                g0 = w.stats()['ops']
                await phone1.evaluate("new Promise(r => syncNow(r))"); await ipad.evaluate("new Promise(r => syncNow(r))"); await phone1.evaluate("new Promise(r => syncNow(r))")
                first = dict(w.state().get('sb:Vivi|Nate', [{}])[0])
                await phone1.wait_for_timeout(4000)
                st = w.stats()['ops']; v = w.state()['sb:Vivi|Nate'][0]
                print('1. build %s: 3 + 2 thrown on two devices. Right after both synced: %r; 4 s later: %r (total %s). Requests %d, KV writes %d' % (await phone1.evaluate('BUILD'), first, v, sum(x for x in v.values() if isinstance(x, (int, float))), st['get'] - g0['get'], st['putState'] - g0['putState']))
            w.reset(); T = now_ms()
            async with real_phone(b, site, w, who='Nate', extra=LIT, connected=False) as ipad:
                ipad.off['on'] = True
                await ipad.evaluate("(s) => { localStorage.setItem('mh.cfg', JSON.stringify({code:'test code',who:'Nate'})); localStorage.setItem('mh.sync', JSON.stringify(s)); }", {'sb:Charlie|Nate': [{'n': 1}, T - 20000]})
                await ipad.reload(); await ipad.wait_for_timeout(4500)
                print('2. offline device holding one unseen snowball: waiting list %s; splat on screen: %s; page errors: %s' % (await ipad.evaluate("JSON.stringify(sbWaiting())"), await ipad.evaluate("!!document.getElementById('splat')"), [e[:120] for e in ipad.errs if 'PAGEERROR' in e][:2]))
                print('   why not: connected=%s hidden=%s overlayUp=%s typing=%s' % (await ipad.evaluate("connected()"), await ipad.evaluate("document.hidden"), await ipad.evaluate("overlayUp()"), await ipad.evaluate("typing()")))
            w.reset(); T = now_ms()
            w.sync({'sb:Vivi|Nate': [{'n': 5}, T - 20000]})
            SLOW = "(() => { const n = Date.now.bind(Date); Date.now = () => n() - 3 * 60 * 1000; })()"
            async with real_phone(b, site, w, who='Vivi', extra=LIT, init=SLOW) as ipad:
                await ipad.wait_for_timeout(500); c0 = w.stats()['ops']['get']
                await ipad.evaluate("sbThrow('Nate')"); await ipad.wait_for_timeout(30000)
                c1 = w.stats()['ops']['get']
                print('3. slow-clock device, one throw: %d sync requests in 30 s (each sends the whole copy); server still has %r' % (c1 - c0, w.state()['sb:Vivi|Nate'][0]))
            await b.close()
    finally: site.stop(); w.stop()
asyncio.run(main())
