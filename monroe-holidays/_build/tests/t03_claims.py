"""T03. "I'm getting this" is last-writer-wins. The person who marked it FIRST (e.g. in a shop with no signal)
loses to someone who marked it later, and is never told. Also: claims on your own list are sent to your phone;
only the screen hides them. Real worker.js."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
async def main():
    site = Site(); w = RealWorker()
    try:
        T = now_ms()
        item = {'w:gift00000001': [{'o': 'Courtenay', 'n': 'Wool scarf', 'u': '', 'i': '', 'x': '', 'p': 45, 'a': 'Courtenay'}, T - 600000]}
        w.sync(item)
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Abby', extra=LIT, local=item) as abby, real_phone(b, site, w, who='Will', extra=LIT, local=item) as will, real_phone(b, site, w, who='Courtenay', extra=LIT, local=item) as owner:
                # Abby is in a shop with no signal: she marks it, the app says it is marked
                abby.off['on'] = True
                await abby.evaluate("LV='Courtenay'; showTab('lists')"); await abby.wait_for_timeout(200)
                await abby.tap('[data-claim="gift00000001"]'); await abby.wait_for_timeout(300)
                print('Abby (offline) taps I’m getting this -> toast: %r, tag: %r' % (await abby.evaluate("document.getElementById('toast').textContent"), await abby.evaluate("(document.querySelector('#lists .tag')||{}).textContent")))
                await asyncio.sleep(1.2)
                # Will, online, marks the same thing a moment LATER
                await will.evaluate("LV='Courtenay'; showTab('lists')"); await will.wait_for_timeout(200)
                await will.tap('[data-claim="gift00000001"]'); await will.wait_for_timeout(700)
                print('Will (online, later) taps it too -> tag: %r' % await will.evaluate("(document.querySelector('#lists .tag')||{}).textContent"))
                # Abby walks out of the shop with the scarf; her phone syncs
                abby.off['on'] = False
                await abby.evaluate("new Promise(r => syncNow(r))"); await abby.wait_for_timeout(500)
                print('Abby back online -> her tag now reads: %r ; toast shown about it: %r ; server claim: %r' % (
                    await abby.evaluate("(document.querySelector('#lists .tag')||{}).textContent"),
                    await abby.evaluate("document.getElementById('toast').className.indexOf('on')>0 ? document.getElementById('toast').textContent : '(none)'"), w.state()['c:gift00000001'][0]))
                # the owner's phone holds the claim in its local copy although the screen hides it
                await owner.evaluate("new Promise(r => syncNow(r))"); await owner.wait_for_timeout(300)
                await owner.evaluate("LV='Courtenay'; showTab('lists')"); await owner.wait_for_timeout(200)
                print('Owner’s screen mentions the claim: %s ; owner’s localStorage holds it: %r' % (
                    await owner.evaluate("/getting this/.test(document.getElementById('lists').textContent.replace(/I’m getting/g,''))"),
                    await owner.evaluate("(JSON.parse(localStorage.getItem('mh.sync'))['c:gift00000001'] || ['(not on this phone at all)'])[0]")))
                # anyone can connect under any name: Courtenay's own phone, reconnected as 'Nate', shows who is buying her scarf
                await owner.evaluate("famDisconnect(); famDisconnect(); S.cfg={code:'test code',who:'Nate'}; set('cfg',S.cfg)"); await owner.evaluate("new Promise(r => syncNow(r))"); await owner.evaluate("LV='Courtenay'; showTab('lists')"); await owner.wait_for_timeout(300)
                print('Same phone after choosing the name "Nate" in the connect sheet shows: %r' % await owner.evaluate("(document.querySelector('#lists .tag')||{}).textContent"))
            await b.close()
    finally: site.stop(); w.stop()
asyncio.run(main())
