"""T15. Can the naughty-or-nice scanner get stuck? Real pointer input (mouse, and touch through CDP)."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
ST = "({st: NN.st, cls: document.getElementById('nn') ? document.getElementById('nn').className : null, hum: !!SND.hum, say: (document.getElementById('nnsay')||{}).textContent, card: !!document.querySelector('#nncard .tk')})"
async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            async with phone(p, site, who='Nate', extra=LIT) as page:
                cdp = await page.context.new_cdp_session(page)
                async def pad():
                    return await page.evaluate("(function(){var r=document.getElementById('nnpad').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
                await page.evaluate("openGame('nn')"); await page.wait_for_timeout(600); c = await pad()
                # a. short press
                await page.mouse.move(*c); await page.mouse.down(); await page.wait_for_timeout(700); await page.mouse.up(); await page.wait_for_timeout(200)
                print('a. released after 0.7 s           ->', await page.evaluate(ST))
                # b. press, slide off the glass, release outside
                await page.mouse.move(*c); await page.mouse.down(); await page.wait_for_timeout(500); await page.mouse.move(20, 20); await page.wait_for_timeout(300); await page.mouse.up(); await page.wait_for_timeout(200)
                print('b. slid off and released outside  ->', await page.evaluate(ST))
                # c. touch: finger down, then the system cancels the touch (a call comes in, a system gesture)
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': c[0], 'y': c[1]}]}); await page.wait_for_timeout(800)
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchCancel', 'touchPoints': []}); await page.wait_for_timeout(300)
                print('c. touch cancelled by the system  ->', await page.evaluate(ST))
                # d. layer closed in the middle of a scan
                await page.mouse.move(*c); await page.mouse.down(); await page.wait_for_timeout(900); await page.evaluate("closeLayer()"); await page.wait_for_timeout(300); await page.mouse.up()
                print('d. layer closed mid-scan          ->', await page.evaluate("({st: NN.st, hum: !!SND.hum, game: GAME})"))
                await page.evaluate("openGame('nn')"); await page.wait_for_timeout(500); c = await pad()
                # e. full hold, keep holding well past the end, then release
                await page.mouse.move(*c); await page.mouse.down(); await page.wait_for_timeout(5200); mid = await page.evaluate(ST); await page.mouse.up(); await page.wait_for_timeout(400)
                print('e. held 5.2 s, then released      ->', mid, '| after release:', (await page.evaluate(ST))['st'])
                # f. press again on the glass while the result card is up, then Scan again
                await page.mouse.move(*c); await page.mouse.down(); await page.wait_for_timeout(300); await page.mouse.up()
                await page.evaluate("document.querySelector('[data-act=nnagain]').click()"); await page.wait_for_timeout(300)
                print('f. Scan again                     ->', await page.evaluate(ST))
                # g. keyboard: hold Space, move focus away before letting go
                await page.focus('#nnpad'); await page.keyboard.down('Space'); await page.wait_for_timeout(600); await page.evaluate("document.querySelector('[data-nnwho]').focus()"); await page.keyboard.up('Space'); await page.wait_for_timeout(3200)
                print('g. Space held, focus moved, key up ->', await page.evaluate(ST), '(finishes by itself after 3 s; not stuck)')
                # h. two fingers: second finger down elsewhere and up again while the first still holds
                await page.evaluate("document.querySelector('[data-act=nnagain]') && document.querySelector('[data-act=nnagain]').click()"); await page.wait_for_timeout(300)
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': c[0], 'y': c[1], 'id': 1}]}); await page.wait_for_timeout(700)
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': c[0], 'y': c[1], 'id': 1}, {'x': 30, 'y': 700, 'id': 2}]}); await page.wait_for_timeout(200)
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': [{'x': c[0], 'y': c[1], 'id': 1}]}); await page.wait_for_timeout(300)
                print('h. a second finger taps elsewhere while the thumb still holds ->', await page.evaluate(ST))
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                print('script errors:', [e for e in page.errs if 'PAGEERROR' in e][:3])
    finally: site.stop()
asyncio.run(main())
