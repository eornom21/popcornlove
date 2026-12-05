"""T09c. A batch of smaller behaviours, each checked in the running app."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            T = now_ms()
            # ---- 1. the splat overlay blocks the screen, and its buttons are live, before anything is drawn ----
            seed = {'sb:Vivi|Nate': [{'n': 1}, T - 5000]}
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers='block')
            st = FakeStore(); st.state.update(seed)
            await ctx.route('**/sync', st.handle); await ctx.route('**/album/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"items":[]}'))
            async def slow(route): await asyncio.sleep(6); await route.continue_()
            await ctx.route('**/img/fun/splat.webp', slow)       # a slow connection: the 264 KB splat picture has not arrived yet
            page = await ctx.new_page()
            await page.goto(site.url)
            await page.evaluate('(ls) => { localStorage.clear(); for (const k in ls) localStorage.setItem(k, ls[k]); }', dict(LIT, **{'mh.instx': '1', 'mh.pkon': '0', 'mh.cfg': json.dumps({'code': 'test code', 'who': 'Nate'}), 'mh.sync': json.dumps(seed)}))
            await page.goto(site.url); await page.wait_for_timeout(3300)     # sbCheck runs 2.5 s after start
            info = await page.evaluate("(function(){var s=document.getElementById('splat'); if(!s) return null; var b=s.querySelector('[data-act=sbback]'), r=b.getBoundingClientRect(), cs=getComputedStyle(s.querySelector('.spt')); return {cls:s.className, opacity:cs.opacity, x:r.left+r.width/2, y:r.top+r.height/2, top:document.elementFromPoint(195,300).closest('#splat')?'splat':'page'}})()")
            print('1. splat overlay present: %s; its card opacity: %s; what a tap in the middle of the page lands on: %s' % (bool(info), info and info['opacity'], info and info['top']))
            if info:
                await page.mouse.click(info['x'], info['y']); await page.wait_for_timeout(400)
                print('   tapping where the invisible "Throw one back" button sits: snowballs thrown at Vivi = %s' % await page.evaluate("JSON.stringify(val('sb:Nate|Vivi')||null)"))
            await ctx.close()
            # ---- 2. the automatic update reload fires while Deck the Wall is open (it is not a GAME layer) ----
            async with phone(p, site, who='Charlie', extra=LIT, browser=b) as page:
                async def fake_index(route):
                    if '?b=' in route.request.url: await route.fulfill(status=200, content_type='text/html', body="<script>var BUILD = 'mh-v999';</script>")
                    else: await route.continue_()
                await page.context.route('**/index.html?b=*', fake_index)
                for what, opener in (('Trivia open', "openGame('triv')"), ('Deck the Wall open', "openGame('deck'); dkAdd('wreath')"), ('snowball splat on screen', "sbSplat({from:'Vivi', n:1, all:1})"), ('photo viewer open', "ALB.items=[{id:'abcdefgh',by:'Amy',t:Date.now()}]; albView(0)")):
                    await page.evaluate("window.__mark = 1"); await page.evaluate(opener); await page.wait_for_timeout(300)
                    await page.evaluate("lastCheck = 0; checkUpdate()"); await page.wait_for_timeout(1500)
                    reloaded = not await page.evaluate("window.__mark === 1")
                    print('2. a new build appears while %-26s -> the app reloads itself: %s' % (what, reloaded))
                    if reloaded: await page.wait_for_timeout(800)
                    else: await page.evaluate("closeLayer(); deckClose && 0")
                    await page.evaluate("try{closeLayer()}catch(e){}; try{deckClose()}catch(e){}; var s=document.getElementById('splat'); if(s) s.remove(); document.getElementById('viewer').className='viewer'")
            # ---- 3. Deck the Wall: 'In the family album' is shown after a FAILED upload ----
            async with phone(p, site, who='Charlie', extra=LIT, browser=b) as page:
                await page.context.route('**/album/add', lambda r: r.fulfill(status=503, content_type='application/json', body='{"error":"busy"}'))
                await page.evaluate("window.__toasts=[]; var t0=toast; toast=function(t){__toasts.push(t); t0(t)}; openGame('deck'); dkAdd('wreath')"); await page.wait_for_timeout(1500)
                await page.evaluate("dkSaveAlbum()"); await page.wait_for_timeout(7500)
                print('3. Save to album with the upload failing -> toasts in order: %s' % await page.evaluate("JSON.stringify(__toasts)"))
            # ---- 4. more than 20 photos picked: the rest are dropped without a word; one failure drops the whole queue ----
            async with phone(p, site, who='Amy', extra=LIT, browser=b) as page:
                await page.evaluate("window.__toasts=[]; var t0=toast; toast=function(t){__toasts.push(t); t0(t)}; albPump = function(){}; var fs=[]; for (var i=0;i<27;i++) fs.push(new File(['x'], 'p'+i+'.jpg', {type:'image/jpeg'})); albAdd(fs)")
                print('4. 27 photos picked -> queued: %s, message about the other 7: %s' % (await page.evaluate("ALB.q.length"), await page.evaluate("JSON.stringify(__toasts)")))
            # ---- 5. "Sort by: when it was added" is really "when it was last changed" ----
            seed = {'w:aaaaaaaaaaa1': [{'o': 'Nate', 'n': 'First thing added', 'u': '', 'i': '', 'x': '', 'p': 0, 'a': 'Nate'}, T - 300000], 'w:aaaaaaaaaaa2': [{'o': 'Nate', 'n': 'Second thing added', 'u': '', 'i': '', 'x': '', 'p': 0, 'a': 'Nate'}, T - 200000], 'w:aaaaaaaaaaa3': [{'o': 'Nate', 'n': 'Third thing added', 'u': '', 'i': '', 'x': '', 'p': 0, 'a': 'Nate'}, T - 100000]}
            async with phone(p, site, who='Nate', extra=LIT, seed=seed, browser=b) as page:
                await page.evaluate("showTab('lists')"); await page.wait_for_timeout(200)
                before = await page.evaluate("[].map.call(document.querySelectorAll('#lists .nm'), function(e){return e.textContent})")
                await page.evaluate("itemSheet('aaaaaaaaaaa1'); document.getElementById('it-x').value='size L'; itemSave('aaaaaaaaaaa1','Nate')"); await page.wait_for_timeout(300)
                after = await page.evaluate("[].map.call(document.querySelectorAll('#lists .nm'), function(e){return e.textContent})")
                print('5. order before: %s\n   after adding a note to the first one: %s' % (before, after))
                # ---- 6. Disconnect leaves the whole shared copy (with the claims) on the phone ----
                await page.evaluate("put('c:aaaaaaaaaaa2', {b:'Amy'})"); await page.evaluate("famDisconnect()"); first = await page.evaluate("document.getElementById('toast').textContent"); await page.evaluate("famDisconnect()"); await page.wait_for_timeout(300)   # since v21 a change that has not been shared yet makes Disconnect ask for a second tap
                print('   (first tap said: %r)' % first)
                print('6. after Disconnect: mh.cfg present: %s; mh.sync still holds %s entries, including the claim on Nate’s own list: %s' % (await page.evaluate("!!localStorage.getItem('mh.cfg')"), await page.evaluate("Object.keys(JSON.parse(localStorage.getItem('mh.sync')||'{}')).length"), await page.evaluate("JSON.stringify(((JSON.parse(localStorage.getItem('mh.sync')) || {})['c:aaaaaaaaaaa2'] || ['(gone: the family copy is off the phone)'])[0])")))
            # ---- 7. the count of sleeps is hidden from a screen reader; the active tab is not marked ----
            async with phone(p, site, who='Nate', extra=LIT, browser=b) as page:
                print('7. #bnum: what is on screen = %r; aria-label (what a screen reader says instead) = %r' % ((await page.evaluate("document.getElementById('bnum').innerText")).replace('\n', ' '), await page.evaluate("document.getElementById('bnum').getAttribute('aria-label')")))
                print('   tab buttons: aria-current/aria-selected on the active one: %s' % await page.evaluate("JSON.stringify([].map.call(document.querySelectorAll('nav.tabs button'), function(b){return b.getAttribute('aria-current')||b.getAttribute('aria-selected')}))"))
                # ---- 8. layers and sheets as dialogs ----
                await page.evaluate("document.getElementById('snowb').focus(); openGame('triv')"); await page.wait_for_timeout(200)
                print('8. game layer open: role=%r aria-modal=%r; focus is on %r; rest of the page inert/hidden: %s' % (await page.evaluate("document.getElementById('layer').getAttribute('role')"), await page.evaluate("document.getElementById('layer').getAttribute('aria-modal')"), await page.evaluate("document.activeElement.id||document.activeElement.tagName"), await page.evaluate("!!(document.querySelector('main').inert||document.querySelector('main').getAttribute('aria-hidden'))")))
                seq = []
                for _ in range(8):
                    await page.keyboard.press('Tab'); seq.append(await page.evaluate("(function(){var a=document.activeElement; return (a.closest('#layer')?'layer:':'BEHIND:')+(a.getAttribute('aria-label')||a.textContent||a.id).trim().slice(0,18)})()"))
                print('   pressing Tab eight times goes to: %s' % seq)
                await page.evaluate("closeLayer(); famSheet()"); await page.wait_for_timeout(200)
                print('   sheet open: role=%r; focus on %r' % (await page.evaluate("document.getElementById('sheet').getAttribute('role')"), await page.evaluate("document.activeElement.id||document.activeElement.tagName")))
                await page.evaluate("closeSheet(); openGame('tree')"); await page.wait_for_timeout(500)
                print('   family tree: focusable things inside the tree picture: %s; ornaments with a text alternative: %s' % (await page.evaluate("document.querySelectorAll('#ftroom button, #ftroom [tabindex], #ftroom a').length"), await page.evaluate("document.querySelectorAll('#ftroom .orn[aria-label], #ftroom .orn[title]').length")))
            await b.close()
    finally: site.stop()
asyncio.run(main())
