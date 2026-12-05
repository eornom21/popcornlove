"""T05. What ordinary use costs against the free plan's 1,000 KV writes a day, counted on the REAL worker.js while the
real app drives it. (KV 'writes' here = env.KV.put calls; 'list' = env.KV.list calls.)"""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
def d(a, b, keys=('putState', 'putAlbum', 'list', 'get')): return {k: b[k] - a[k] for k in keys}
async def syncall(*pages):
    for pg in pages: await pg.evaluate("new Promise(r => syncNow(r))")
async def main():
    site = Site(); w = RealWorker()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Nate', extra=LIT) as host, real_phone(b, site, w, who='Amy', extra=LIT) as a, real_phone(b, site, w, who='Will', extra=LIT) as c, real_phone(b, site, w, who='Abby', extra=LIT) as e:
                players = [a, c, e]
                # ---- idle polling ----
                s0 = w.stats()['ops']
                for _ in range(5): await syncall(host, a, c, e)
                print('idle: 20 polls with nothing changed ->', d(s0, w.stats()['ops']))
                # ---- one Balderdash round, 1 reader + 3 players ----
                s0 = w.stats()['ops']
                await host.evaluate("openGame('bd')"); await host.wait_for_timeout(200)
                await host.evaluate("bdPaper=null; bdStart()"); await host.wait_for_timeout(1200)
                for i, pl in enumerate(players):
                    await pl.evaluate("new Promise(r => syncNow(r))"); await pl.evaluate("openGame('bd')"); await pl.wait_for_timeout(300)
                    await pl.fill('#bd-fake', 'A made-up meaning number %d that sounds real' % i); await pl.evaluate("bdSend()"); await pl.wait_for_timeout(500)
                await host.evaluate("new Promise(r => syncNow(r))"); await host.evaluate("bdSet('vote')"); await host.wait_for_timeout(500)
                for pl in players:
                    await pl.evaluate("document.activeElement && document.activeElement.blur()"); await pl.evaluate("new Promise(r => syncNow(r))"); await pl.wait_for_timeout(200); await pl.evaluate("bdVote('real')"); await pl.wait_for_timeout(500)
                await host.evaluate("new Promise(r => syncNow(r))"); await host.evaluate("bdSet('reveal')"); await host.wait_for_timeout(600)
                r1 = d(s0, w.stats()['ops'])
                print('one Balderdash round, reader + 3 players, nobody edits an answer ->', r1, ' => about %d + 2 per extra player; 8 players ~ %d writes a round' % (r1['putState'] - 6, r1['putState'] - 6 + 16))
                for pg in (host, a, c, e): await pg.evaluate("closeLayer()")
                # ---- Family Favorites: one person picks ten, then moves five ----
                s0 = w.stats()['ops']
                await a.evaluate("openGame('rank')"); await a.wait_for_timeout(200)
                for i in range(10):
                    await a.evaluate("rkAct('add', rkList().filter(function(t){return rkMine().indexOf(t)<0})[0])"); await a.wait_for_timeout(1050)
                for i in range(5):
                    await a.evaluate("rkAct('up', '5')"); await a.wait_for_timeout(1050)
                print('Family Favorites, one person, ten picks at a human pace then five moves ->', d(s0, w.stats()['ops']))
                await a.evaluate("closeLayer()")
                # ---- a snowball exchange: Amy throws five at Will; Will's phone shows them and throws three back ----
                s0 = w.stats()['ops']
                for i in range(5):
                    await a.evaluate("sbThrow('Will')"); await a.wait_for_timeout(1100)
                await c.evaluate("new Promise(r => syncNow(r))"); await c.wait_for_timeout(2600)   # the splat marks them seen (putSlow)
                await c.evaluate("new Promise(r => syncNow(r))")                                      # ...which goes up with the next poll
                await c.evaluate("sbWipe()"); await c.wait_for_timeout(700)
                for i in range(3):
                    await c.evaluate("sbThrow('Amy')"); await c.wait_for_timeout(1100)
                await a.evaluate("new Promise(r => syncNow(r))"); await a.wait_for_timeout(2600); await a.evaluate("new Promise(r => syncNow(r))")
                print('snowballs: 8 thrown, both sides splatted ->', d(s0, w.stats()['ops']))
                await a.evaluate("sbWipe()")
                # ---- peeker catches: each catch rides the next poll ----
                s0 = w.stats()['ops']
                for i in range(4):
                    await e.evaluate("PK.on=1; pkShow('deer','l')"); await e.wait_for_timeout(900); await e.evaluate("pkTap()"); await e.wait_for_timeout(2200); await e.evaluate("pkGone(); funTick()")
                    await e.evaluate("new Promise(r => syncNow(r))")
                print('peekers: 4 catches, a poll after each ->', d(s0, w.stats()['ops']))
                # ---- the tree: one ornament ----
                s0 = w.stats()['ops']
                await e.evaluate("openGame('tree')"); await e.wait_for_timeout(700); await e.evaluate("TR.pick=3; TR.at={x:480,y:420}; trSave()"); await e.wait_for_timeout(1500)
                print('tree: one ornament ->', d(s0, w.stats()['ops']))
                await e.evaluate("closeLayer()")
                # ---- photos: two photos from one phone, three other phones open ----
                s0 = w.stats()['ops']
                mk = """new Promise(function (ok) { var c = document.createElement('canvas'); c.width = 1200; c.height = 900; var g = c.getContext('2d'); for (var i = 0; i < 400; i++) { g.fillStyle = 'hsl(' + (i * 37 % 360) + ',70%,50%)'; g.fillRect(Math.random() * 1200, Math.random() * 900, 80, 80); } c.toBlob(function (b) { albAdd([new File([b], 'a.jpg', { type: 'image/jpeg' }), new File([b], 'b.jpg', { type: 'image/jpeg' })]); ok(1); }, 'image/jpeg', .9); })"""
                await a.evaluate(mk); await a.wait_for_timeout(2500)
                for _ in range(2): await syncall(host, c, e); await host.wait_for_timeout(400)
                st = w.stats()
                print('photos: 2 photos added by one phone, 3 other phones open ->', d(s0, st['ops']))
                print('totals so far: state writes %d, album writes %d, list ops %d; the Worker’s own count of the day’s saves (~day) = %r  <- album writes are not in it' % (st['ops']['putState'], st['ops']['putAlbum'], st['ops']['list'], st['day'][0]))
                # ---- past PLAY_STOP: what the phone is told ----
                kept = w.state(); kept['~m']['n'] = 5000; w.ctl(setState=kept)      # the runaway guard (PLAY_STOP) is 5,000 saves a day since v21
                await a.evaluate("set('sbp', {n:5,t:Date.now()}); sbThrow('Will')"); await a.wait_for_timeout(1400)
                print('past 5,000 saves in a day (something has gone wrong): Amy throws. Server kept it: %s. Her phone: S.rest=%r, S.err=%r, header shows %r, status line %r' % (
                    w.state().get('sb:Amy|Will', [None])[0], await a.evaluate("S.rest"), await a.evaluate("S.err"), await a.evaluate("document.getElementById('whobtn').textContent"),
                    await a.evaluate("(famSheet(), document.getElementById('fam-st').textContent)")))
                await a.evaluate("closeSheet()")
                # ---- the day's KV writes are gone (Cloudflare refuses the put): what the phone is told ----
                w.ctl(failPut=True)
                await c.evaluate("put('w:late00000001', {o:'Will', n:'Headphones', u:'', i:'', x:'', p:0, a:'Will'}, true)"); await c.wait_for_timeout(900)
                print('KV refuses writes: Will adds a list item. On the server: %s. His phone: S.err=%r, header %r, status line %r' % (
                    'w:late00000001' in w.state(), await c.evaluate("S.err"), await c.evaluate("document.getElementById('whobtn').textContent"), await c.evaluate("(famSheet(), document.getElementById('fam-st').textContent)")))
                await c.evaluate("closeSheet()")
                await host.evaluate("new Promise(r => syncNow(r))")
                print('  Nate’s phone can see Will’s new item: %s' % await host.evaluate("!!val('w:late00000001')"))
                await a.evaluate(mk.replace(", new File([b], 'b.jpg', { type: 'image/jpeg' })", "")); await a.wait_for_timeout(2500)
                print('  and a photo upload now ends with the toast: %r' % await a.evaluate("document.getElementById('toast').textContent"))
            await b.close()
    finally: site.stop(); w.stop()
asyncio.run(main())
