"""T29. The snow settles ON the tab bar, wherever its top is (v32). An iPhone can open the app reporting no space for
its home bar and add the space a moment later, with no resize; the bar grows and the snow has to follow it.
Here the bar is grown the same way (the page's own --sab goes from 0 to 34px, no resize event) while it snows.
Prints one line per check and RESULT: ok, or RESULT: n failed."""
import asyncio
from playwright.async_api import async_playwright
from harness import *

FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)
WHERE = "(function () { var n = document.querySelector('nav.tabs').getBoundingClientRect(); return { top: n.top, h: n.height, navY: FX.navY, navh: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--navh')) }; })()"

async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with phone(p, site, who='Nate', browser=b, extra={'mh.snow': '1'}) as pg:
                ev = pg.evaluate
                await pg.wait_for_timeout(1500)
                a = await ev(WHERE)
                check('at the start the snow line is the top of the tab bar', abs(a['navY'] - a['top']) < 1.5 and abs(a['navh'] - a['h']) < 1.5, a)
                await ev("document.documentElement.style.setProperty('--sab', '34px')")   # the home bar's space arrives late, with no resize
                await pg.wait_for_timeout(1600)
                c = await ev(WHERE)
                check('the bar grew by the home bar\'s space', 30 < c['h'] - a['h'] < 38, [a['h'], c['h']])
                check('and the snow line followed it up', abs(c['navY'] - c['top']) < 1.5, c)
                check('so did what sits just above the bar (messages, the Add button, the peekers)', abs(c['navh'] - c['h']) < 1.5, c)
                # snow has piled: its drawn line must be at or above the bar's top, never inside the bar
                await ev("for (var i = 0; i < FX.pile.length; i++) FX.pile[i] = 6")
                await pg.wait_for_timeout(400)
                px = await ev("""(function () { var c = FX.cv, x = c.getContext('2d'), r = FX.r, top = document.querySelector('nav.tabs').getBoundingClientRect().top, below = 0, above = 0, X, y, d;
                    for (X = 40; X < FX.w - 40; X += 30) { d = x.getImageData(Math.round(X * r), Math.round((top + 12) * r), 1, 1).data; if (d[3] > 40) below++; d = x.getImageData(Math.round(X * r), Math.round((top - 2) * r), 1, 1).data; if (d[3] > 40) above++; }
                    return [above, below]; })()""")
                check('the settled snow is drawn on top of the bar, with none 12 points inside it', px[0] >= 8 and px[1] == 0, px)
                await ev("document.documentElement.style.setProperty('--sab', '0px')"); await pg.wait_for_timeout(1600)
                d = await ev(WHERE)
                check('and it follows the bar back down', abs(d['navY'] - d['top']) < 1.5 and abs(d['navh'] - d['h']) < 1.5, d)
                check('no script errors', not [e for e in pg.errs if 'Failed to load' not in e], pg.errs[:3])
            # with the snow off, what sits above the bar still follows it
            async with phone(p, site, who='Nate', browser=b) as pg:
                await pg.wait_for_timeout(600)
                await pg.evaluate("document.documentElement.style.setProperty('--sab', '34px')"); await pg.wait_for_timeout(700)
                e = await pg.evaluate(WHERE)
                check('with the snow off, the space above the bar still follows it', abs(e['navh'] - e['h']) < 1.5, e)
            await b.close()
    finally: site.stop()
    print('RESULT: ' + ('ok' if not FAILS else '%d failed: %s' % (len(FAILS), '; '.join(FAILS))))
asyncio.run(main())
