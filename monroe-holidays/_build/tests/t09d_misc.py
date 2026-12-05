"""T09d. More behaviour checks: sounds that fire with no tap, a peeker whose picture never arrives, a stale look-up result
saved onto another item, and the tree card across midnight."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
async def main():
    site = Site(); w = RealWorker()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            T = now_ms()
            # ---- 1. a snowball arrives when the app opens: the splat's sounds are asked for with no tap yet ----
            async with phone(p, site, who='Nate', extra=LIT, seed={'sb:Vivi|Nate': [{'n': 1}, T - 5000]}, browser=b) as page:
                await page.wait_for_timeout(3600)
                st = await page.evaluate("SND.ctx ? {state: SND.ctx.state, t: SND.ctx.currentTime} : null")
                print('1. app opened onto a waiting snowball (no tap yet): AudioContext = %s' % st)
                # listen to what comes out when the context is finally allowed to run, WITHOUT asking for any new sound
                await page.evaluate("window.__an = SND.ctx.createAnalyser(); __an.fftSize = 2048; SND.out.connect(__an); window.__peak = 0; window.__lis = setInterval(function(){ var a = new Float32Array(2048); __an.getFloatTimeDomainData(a); for (var i = 0; i < a.length; i++) if (Math.abs(a[i]) > __peak) __peak = Math.abs(a[i]); }, 10)")
                await page.mouse.click(5, 5)      # a tap on nothing: gives the page its first user activation
                await page.evaluate("SND.ctx.resume()"); await page.wait_for_timeout(900)
                print('   after the first tap anywhere (no new sound requested): context %s, loudest sample heard in the next 0.9 s = %.3f  (0 would be silence)' % (await page.evaluate("SND.ctx.state"), await page.evaluate("__peak")))
            # ---- 2. a peeker whose picture never arrives blocks all later peekers ----
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers='block')
            async def never(route): await asyncio.sleep(25); await route.abort()
            await ctx.route('**/img/fun/pk-deer.webp', never)
            page = await ctx.new_page(); await page.goto(site.url)
            await page.evaluate('(ls) => { localStorage.clear(); for (const k in ls) localStorage.setItem(k, ls[k]); }', dict(LIT, **{'mh.instx': '1', 'mh.pkon': '1'}))
            await page.goto(site.url); await page.wait_for_timeout(800)
            await page.evaluate("pkShow('deer','l')"); await page.wait_for_timeout(12000)
            print('2. peeker picture stalled for 12 s: PK.el still set: %s, on screen: %s, pkCan(): %s (no timeout; it clears only when the request finally fails)' % (await page.evaluate("!!PK.el"), await page.evaluate("PK.el && PK.el.classList.contains('in')"), await page.evaluate("!!pkCan()")))
            await ctx.close()
            # ---- 3. the look-up result of one link is saved onto a different link ----
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers='block')
            st = FakeStore(); await ctx.route('**/sync', st.handle); await ctx.route('**/album/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"items":[]}'))
            async def peek(route):
                u = json.loads(route.request.post_data)['url']
                if 'skates' in u: await route.fulfill(status=200, content_type='application/json', body=json.dumps({'t': 'Roller skates', 'i': 'https://img.example/skates.jpg', 'p': 59, 'u': u}))
                else: await asyncio.sleep(4); await route.fulfill(status=200, content_type='application/json', body=json.dumps({'t': 'Cast iron pan', 'i': 'https://img.example/pan.jpg', 'p': 30, 'u': u}))
            await ctx.route('**/peek', peek)
            page = await ctx.new_page(); await page.goto(site.url)
            await page.evaluate('(ls) => { localStorage.clear(); for (const k in ls) localStorage.setItem(k, ls[k]); }', dict(LIT, **{'mh.instx': '1', 'mh.pkon': '0', 'mh.cfg': json.dumps({'code': 'test code', 'who': 'Nate'}), 'mh.sync': '{}'}))
            await page.goto(site.url); await page.wait_for_timeout(800)
            await page.evaluate("LV='Nate'; showTab('lists'); itemSheet('')"); await page.wait_for_timeout(200)
            await page.fill('#it-u', 'https://shop.example/skates'); await page.dispatch_event('#it-u', 'change'); await page.wait_for_timeout(600)
            await page.fill('#it-u', 'https://shop.example/pan'); await page.dispatch_event('#it-u', 'change'); await page.wait_for_timeout(300)
            await page.fill('#it-n', 'Cast iron pan'); await page.click('[data-saveitem]'); await page.wait_for_timeout(400)
            it = await page.evaluate("listItems('Nate')[0]")
            print('3. pasted a skates link, changed it to a pan link, saved before the second look-up answered -> saved item: name %r, link %r, picture %r, price %r' % (it['n'], it['u'], it['i'], it['p']))
            await ctx.close()
            # ---- 4. the tree card across midnight ----
            CLOCK = """(() => { const RD = Date; let off = 0; window.__setOff = (ms) => { off = ms; }; window.__jump = (ms) => { off += ms; };
              class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + off); } static now() { return RD.now() + off; } }
              window.Date = FD; })()"""
            async with phone(p, site, who='Nate', extra=LIT, browser=b, init=CLOCK) as page:
                # move the phone's clock to 23:59:40 tonight
                await page.evaluate("(function(){ var n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate(), 23, 59, 40); __setOff(t.getTime() - n.getTime()); })()")
                await page.evaluate("openGame('tree'); TR.pick=3; TR.at={x:480,y:420}; trSave(); closeLayer()"); await page.wait_for_timeout(300)
                card1 = await page.evaluate("document.querySelector('#ftcard .s').textContent")
                await page.evaluate("__jump(40000)")      # 40 s later: 00:00:20 tomorrow
                await page.wait_for_timeout(3500)     # two funTick rounds and a few seconds: does anything refresh the card?
                print('4. ornament hung at 23:59:40: card says %r' % card1)
                print('   clock check: app thinks the day is %s; trMine() today: %s; the Home card still says %r' % (await page.evaluate("trDay()"), await page.evaluate("JSON.stringify(trMine())"), await page.evaluate("document.querySelector('#ftcard .s').textContent")))
            await b.close()
    finally: site.stop(); w.stop()
asyncio.run(main())
