"""T02. Clock skew between phones, against the REAL worker.js.
 (a) A phone whose clock is FAST (here +2 h; a child moving the clock forward to refill snowballs is enough):
     the Worker clamps its times to 'now' on every sync, so the same unchanged entry 'wins' again each time:
     one KV write per sync, and its stale value keeps overwriting other people's newer edits.
 (b) A phone whose clock is SLOW (here -3 min): its edit of an entry someone else wrote recently is stamped older
     than what it replaces, so the Worker drops it and the next sync response puts the old value back. No message."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *

FAST = "(() => { const n = Date.now.bind(Date); Date.now = () => n() + 2 * 3600 * 1000; })()"
SLOW = "(() => { const n = Date.now.bind(Date); Date.now = () => n() - 3 * 60 * 1000; })()"
async def main():
    site = Site(); w = RealWorker()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            # ---------- (a) fast clock ----------
            T = now_ms()
            w.sync({'w:item00000001': [{'o': 'Vivi', 'n': 'Roller skates', 'u': '', 'i': '', 'x': 'size 1', 'p': 40, 'a': 'Courtenay'}, T - 60000]})
            async with real_phone(b, site, w, who='Vivi', extra=LIT, init=FAST) as vivi, real_phone(b, site, w, who='Courtenay', extra=LIT) as court:
                base = w.stats()['ops']['putState']
                # Vivi edits the note on her fast-clock iPad
                await vivi.evaluate("LV='Vivi'; showTab('lists'); itemSheet('item00000001'); document.getElementById('it-x').value='size 2 PLEASE'; itemSave('item00000001','Vivi')")
                await vivi.wait_for_timeout(700)
                after_edit = w.stats()['ops']['putState']
                for i in range(6):
                    await vivi.evaluate("new Promise(r => syncNow(r))"); await vivi.wait_for_timeout(120)
                after_idle = w.stats()['ops']['putState']
                print('(a) fast clock: KV state writes for the edit itself: %d; then 6 more syncs with NOTHING changed caused %d more writes' % (after_edit - base, after_idle - after_edit))
                # Courtenay (correct clock) now fixes the note
                await court.evaluate("new Promise(r => syncNow(r))")
                await court.evaluate("LV='Vivi'; showTab('lists'); itemSheet('item00000001'); document.getElementById('it-x').value='size 3 (Mom checked)'; itemSave('item00000001','Vivi')")
                await court.wait_for_timeout(700)
                print('    Courtenay saves a newer note; server now has: %r' % w.state()['w:item00000001'][0]['x'])
                await vivi.evaluate("new Promise(r => syncNow(r))"); await vivi.wait_for_timeout(200)
                print('    after Vivi’s next routine sync the server has: %r' % w.state()['w:item00000001'][0]['x'])
                await court.evaluate("new Promise(r => syncNow(r))"); await court.wait_for_timeout(300)
                print('    and Courtenay’s phone now shows: %r   <- her newer edit was overwritten by the stale copy' % await court.evaluate("val('w:item00000001').x"))
            # how fast the day's 1,000 saves go at each polling rate, one such phone
            for name, iv in (('normal poll, 40 s', 40), ('snowball fight, 6 s', 6), ('Balderdash open, 2.5 s', 2.5)):
                print('    one fast-clock phone at %-24s -> %4d writes/hour -> 1,000 in %.1f h' % (name, 3600 / iv, 1000 / (3600 / iv)))
            # ---------- (b) slow clock ----------
            w.reset(); T = now_ms()
            w.sync({'w:item00000002': [{'o': 'Grandma', 'n': 'Slippers', 'u': '', 'i': '', 'x': 'any color', 'p': 30, 'a': 'Grandma'}, T - 20000]})   # Grandma's item, last touched 20 s ago by another phone
            async with real_phone(b, site, w, who='Grandma', extra=LIT, init=SLOW) as g:
                await g.evaluate("LV='Grandma'; showTab('lists'); itemSheet('item00000002'); document.getElementById('it-x').value='size 8, navy'; itemSave('item00000002','Grandma')")
                shown = await g.evaluate("val('w:item00000002').x")
                await g.wait_for_timeout(900)
                after = await g.evaluate("val('w:item00000002').x")
                toast = await g.evaluate("document.getElementById('toast').textContent")
                err = await g.evaluate("S.err")
                print('(b) slow clock: right after Save the phone shows %r (toast %r); after the sync it shows %r; S.err=%r; server has %r' % (shown, toast, after, err, w.state()['w:item00000002'][0]['x']))
            await b.close()
    finally: site.stop(); w.stop()
asyncio.run(main())
