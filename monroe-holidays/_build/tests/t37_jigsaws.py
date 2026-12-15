"""T37. Uncle Dave's Jigsaw Puzzles (v53): the box on the shelf, fifteen cards with their pictures and the right Jigidi
links (opening in a new tab), done marks kept on the phone. Prints one line per check and RESULT."""
import asyncio
from playwright.async_api import async_playwright
from harness import Site, phone
FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)
async def main():
    async with async_playwright() as p:
        for vp in [(390, 844), (820, 1180)]:
            async with phone(p, Site(), who='Amy', viewport=vp) as pg:
                ev = pg.evaluate; tag = '%dx%d: ' % vp
                await ev("showTab('games')"); await pg.wait_for_timeout(500)
                check(tag + 'the box is on the On your own shelf with its picture', await ev("(function(){var b=document.querySelector('.bx[data-game=jig]');return !!b&&b.querySelector('img').naturalWidth===540&&b.closest('.bkc').querySelector('h2').textContent==='On your own'})()"))
                await ev("document.querySelector('.bx[data-game=jig]').click()"); await pg.wait_for_timeout(1500)
                await ev("document.getElementById('layer-b').scrollTop=99999"); await pg.wait_for_timeout(800)
                c = await ev("Array.prototype.map.call(document.querySelectorAll('.jg-card'),function(c){var a=c.querySelector('a'),i=c.querySelector('img');return [c.querySelector('.jg-name').textContent,a.href,a.target,i.complete&&i.naturalWidth>150]})")
                check(tag + 'fifteen cards', len(c) == 15, len(c))
                check(tag + 'every picture loaded', all(x[3] for x in c), [x[0] for x in c if not x[3]])
                check(tag + 'links match Dave\'s list and open in a new tab', c[0][1] == 'https://www.jigidi.com/created.php?id=od0r2t6f' and c[14][1] == 'https://www.jigidi.com/created.php?id=0g5xl1xl' and c[11][0] == 'Hanukkah Dinner Table45 pieces' and all(x[2] == '_blank' for x in c))
                await ev("document.querySelector('[data-jig=jlwt0xbf]').click()"); await pg.wait_for_timeout(150)
                check(tag + 'Mark done marks it and counts it', await ev("document.querySelectorAll('.jg-card.done').length") == 1 and '1 of 15 done' in await ev("document.getElementById('layer-b').textContent"))
                await pg.reload(); await pg.wait_for_timeout(1000); await ev("openGame('jig')"); await pg.wait_for_timeout(300)
                check(tag + 'kept after a reload', await ev("document.querySelectorAll('.jg-card.done').length") == 1)
                sz = await ev("Array.prototype.map.call(document.querySelectorAll('.jg-mark'),function(b){return Math.round(b.getBoundingClientRect().height)})")
                check(tag + 'buttons at least 44 tall', min(sz) >= 44, sz[:3])
                check(tag + 'no script errors', not pg.errs, pg.errs[:3])
    print('RESULT: ok' if not FAILS else 'RESULT: %d failed' % len(FAILS))
asyncio.run(main())
