"""T04. Snowball counters under last-writer-wins, with the REAL worker.js.
 (a) One person on two devices (phone + iPad under the same name): throws made on both before a sync are counted once.
 (b) A stale device throws: the shared count goes BACKWARDS, so the target's 'seen' mark is ahead of it and the next
     snowballs never splat.
 (c) The target on two devices: sbs:<to> is one object for all throwers, so one device's 'seen' wipes the other's,
     and old snowballs splat again.
 (d) A name with '|' in it (the connect sheet strips only < and >) is split in the wrong place.
 (e) Double tap on 'Throw one back' throws two."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
async def main():
    site = Site(); w = RealWorker()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            # ---------- (a) ----------
            async with real_phone(b, site, w, who='Vivi', extra=LIT) as phone1, real_phone(b, site, w, who='Vivi', extra=LIT) as ipad:
                phone1.off['on'] = True; ipad.off['on'] = True      # e.g. both in the car, or just between two polls
                for _ in range(3): await phone1.evaluate("sbThrow('Nate')")
                for _ in range(2): await ipad.evaluate("sbThrow('Nate')")
                phone1.off['on'] = False; ipad.off['on'] = False
                await phone1.evaluate("new Promise(r => syncNow(r))"); await ipad.evaluate("new Promise(r => syncNow(r))"); await phone1.evaluate("new Promise(r => syncNow(r))")
                print('(a) Vivi threw 3 from her phone and 2 from her iPad = 5 snowballs; the shared count says %r' % w.state()['sb:Vivi|Nate'][0])
            # ---------- (b) ----------
            w.reset(); T = now_ms()
            w.sync({'sb:Vivi|Nate': [{'n': 7}, T - 3600000], 'sbs:Nate': [{'Vivi': 7}, T - 3500000]})
            async with real_phone(b, site, w, who='Vivi', extra=LIT, local={}) as stale, real_phone(b, site, w, who='Nate', extra=LIT, local={'sb:Vivi|Nate': [{'n': 7}, T - 3600000], 'sbs:Nate': [{'Vivi': 7}, T - 3500000]}) as nate:
                # a second device of Vivi's that has not caught up yet (opened with no signal) throws
                await stale.evaluate("S.map = {}; set('sync', S.map)"); stale.off['on'] = True
                await stale.evaluate("sbThrow('Nate')"); stale.off['on'] = False
                await stale.evaluate("new Promise(r => syncNow(r))")
                print('(b) server count was 7; after one throw from a device that had not synced it is %r' % w.state()['sb:Vivi|Nate'][0])
                for _ in range(3):
                    await stale.evaluate("set('sbp', {n:5,t:Date.now()}); sbThrow('Nate')"); await stale.evaluate("new Promise(r => syncNow(r))")
                await nate.evaluate("new Promise(r => syncNow(r))"); await nate.wait_for_timeout(2500)
                print('    Vivi then throws 3 more (count %r). Nate’s phone: snowballs waiting = %r, splat on screen = %r' % (w.state()['sb:Vivi|Nate'][0], await nate.evaluate("sbWaiting().length"), await nate.evaluate("!!document.getElementById('splat')")))
            # ---------- (c) ----------
            w.reset(); T = now_ms()
            base = {'sb:Vivi|Nate': [{'n': 2}, T - 9000], 'sb:Charlie|Nate': [{'n': 1}, T - 8000]}
            w.sync(base)
            async with real_phone(b, site, w, who='Nate', extra=LIT, local={'sb:Vivi|Nate': base['sb:Vivi|Nate']}) as d1, real_phone(b, site, w, who='Nate', extra=LIT, local={'sb:Charlie|Nate': base['sb:Charlie|Nate']}) as d2:
                # each device has shown a different thrower's splat before syncing the other's 'seen' mark
                await d1.wait_for_timeout(2600); await d2.wait_for_timeout(300)
                seen1 = await d1.evaluate("JSON.stringify(val('sbs:Nate'))"); seen2 = await d2.evaluate("JSON.stringify(val('sbs:Nate'))")
                await d1.evaluate("sbWipe()"); await d2.evaluate("sbWipe()"); await d1.wait_for_timeout(2500)
                await d1.evaluate("new Promise(r => syncNow(r))"); await d2.evaluate("new Promise(r => syncNow(r))"); await d1.evaluate("new Promise(r => syncNow(r))")
                print('(c) device 1 marked seen %s, device 2 marked seen %s; merged on the server: %r' % (seen1, seen2, w.state().get('sbs:Nate', [None])[0]))
            # ---------- (d) ----------
            w.reset()
            async with real_phone(b, site, w, who='Mo|Jo', extra=LIT) as odd, real_phone(b, site, w, who='Nate', extra=LIT) as nate:
                await odd.evaluate("sbThrow('Nate')"); await odd.evaluate("new Promise(r => syncNow(r))")
                await nate.evaluate("new Promise(r => syncNow(r))"); await nate.wait_for_timeout(2600)
                print('(d) "Mo|Jo" throws at Nate: key %r; Nate’s phone has %d waiting; the scoreboard credits %r' % ([k for k in w.state() if k.startswith('sb:')][0], await nate.evaluate("sbWaiting().length"), await nate.evaluate("JSON.stringify(sbTally())")))
            # ---------- (e) ----------
            w.reset(); T = now_ms()
            w.sync({'sb:Vivi|Nate': [{'n': 1}, T - 9000]})
            async with real_phone(b, site, w, who='Nate', extra=LIT) as nate:
                await nate.wait_for_timeout(3200)
                await nate.evaluate("var b=document.querySelector('[data-act=sbback]'); b.click(); b.click();")
                await nate.wait_for_timeout(1200)
                print('(e) two quick taps on Throw one back: count thrown at Vivi = %r, snowballs left = %r' % (await nate.evaluate("JSON.stringify(val('sb:Nate|Vivi'))"), await nate.evaluate("sbState().n")))
            await b.close()
    finally: site.stop(); w.stop()
asyncio.run(main())
