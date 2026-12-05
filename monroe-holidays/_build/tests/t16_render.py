"""T16. How long the big re-renders take once there is a month of data, CPU slowed 4x. Each of these runs again on every
sync that brings a change (and the tree redraws on every tap)."""
import asyncio, json, random
from playwright.async_api import async_playwright
from harness import *
random.seed(3)
PEOPLE = ['Nate', 'Courtenay', 'Will', 'Abby', 'Charlie', 'Vivi', 'Amy', 'Grandma', 'Uncle Dave']
T = now_ms()
seed = {}
for who in PEOPLE:
    for d in range(24): seed['tr:%s:202612%02d' % (who, d + 1)] = [{'k': random.randint(0, 15), 'x': random.randint(300, 700), 'y': random.randint(200, 780)}, T - d * 1000 - random.randint(0, 999)]
    for i in range(25): seed['w:%s%02d0000000' % (who[:3].lower(), i)] = [{'o': who, 'n': 'A present with quite a long name number %d for testing' % i, 'u': 'https://www.amazon.com/dp/B00000000%d' % (i % 10), 'i': '', 'x': 'note', 'p': 20 + i, 'a': who}, T - i * 5000]
    for other in PEOPLE:
        if other != who: seed['sb:%s|%s' % (who, other)] = [{'n': 5}, T]
TIME = "(function(f, n){ var a = performance.now(); for (var i = 0; i < n; i++) f(); return (performance.now() - a) / n; })"
async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            async with phone(p, site, who='Nate', extra=LIT, seed=seed) as page:
                cdp = await page.context.new_cdp_session(page); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
                print('shared copy: %d entries, %.0fK' % (len(seed), len(json.dumps(seed)) / 1000))
                print('  saving the copy to localStorage (runs on every change):      %5.1f ms' % await page.evaluate(TIME + "(function(){ set('sync', S.map) }, 20)"))
                print('  Home tree card with %d ornaments (treeCard + innerHTML):      %5.1f ms' % (await page.evaluate("trAll().length"), await page.evaluate(TIME + "(function(){ funHome.h = ''; funHome(); document.getElementById('ftcard').offsetHeight }, 10)")))
                await page.evaluate("openGame('tree')"); await page.wait_for_timeout(600)
                print('  the tree screen, one redraw (every tap on the tree does this):  %5.1f ms' % await page.evaluate(TIME + "(function(){ trRender(); document.getElementById('ftbox').offsetHeight }, 10)"))
                print('     elements on the tree with their own drop-shadow filter: %d' % await page.evaluate("document.querySelectorAll('#ftroom .orn').length"))
                await page.evaluate("closeLayer(); LV='Amy'; showTab('lists')"); await page.wait_for_timeout(300)
                print('  one person’s list, 25 items (renderLists):                    %5.1f ms' % await page.evaluate(TIME + "(function(){ renderLists(); document.getElementById('lists').offsetHeight }, 10)"))
                await page.evaluate("showTab('games')")
                print('  Games tab with scoreboards (renderGames):                      %5.1f ms' % await page.evaluate(TIME + "(function(){ renderGames(); document.getElementById('games').offsetHeight }, 10)"))
                print('  funTick’s snowball scan of every key (runs each 1.5 s):         %5.2f ms' % await page.evaluate(TIME + "(function(){ sbWaiting() }, 50)"))
    finally: site.stop()
asyncio.run(main())
