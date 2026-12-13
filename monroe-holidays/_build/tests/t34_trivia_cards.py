"""T34. Uncle Dave's Trivia Cards (v48): the box on the Play together shelf, all 98 cards (no repeats, none empty),
the rules screen, show the answer, Red and Green points, skip, where the game stands surviving a reload, a new game,
and the finish. Prints one line per check and RESULT: ok, or RESULT: n failed."""
import asyncio
from playwright.async_api import async_playwright
from harness import Site, phone

FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)

async def main():
    site = Site()
    async with async_playwright() as p:
        async with phone(p, site, who='Amy') as pg:
            ev = pg.evaluate
            check('98 cards', await ev("TRIVIA_CARDS.length") == 98, await ev("TRIVIA_CARDS.length"))
            check('every card has a question and an answer', await ev("TRIVIA_CARDS.every(function (c) { return c.length === 2 && c[0].trim().length > 8 && c[1].trim().length > 0; })"))
            check('no question twice', await ev("new Set(TRIVIA_CARDS.map(function (c) { return c[0]; })).size === TRIVIA_CARDS.length"))
            check('the Pierce card is fixed', await ev("TRIVIA_CARDS.some(function (c) { return /first president to put up a Christmas tree/.test(c[0]) && /Harrison/.test(c[1]); })"))
            await ev("showTab('games')"); await pg.wait_for_timeout(400)
            box = await ev("(function () { var b = document.querySelector('.bx[data-game=tc]'); if (!b) return null; var r = b.getBoundingClientRect(); return [b.closest('.bkc').querySelector('h2').textContent, Math.round(r.width), Math.round(r.height), b.querySelector('img').naturalWidth]; })()")
            check('the box stands on the Play together shelf with its picture', box and box[0] == 'Play together' and box[3] == 540 and box[1] >= 44 and box[2] >= 44, box)
            await ev("document.querySelector('.bx[data-game=tc]').click()"); await pg.wait_for_timeout(350)
            check('it opens on the rules', await ev("document.getElementById('layer-t').textContent") == 'Uncle Dave’s Trivia Cards' and await ev("document.querySelectorAll('#layer-b .rules li').length") == 3)
            await ev("document.querySelector('[data-act=tcgo]').click()"); await pg.wait_for_timeout(200)
            q1 = await ev("document.querySelector('.tc-q').textContent")
            check('the first card shows its question and hides the answer', len(q1) > 8 and await ev("!document.querySelector('.tc-a')"), q1)
            check('Card 1 of 98', 'Card 1 of 98' in await ev("document.getElementById('layer-b').textContent"))
            await ev("document.querySelector('[data-act=tcshow]').click()"); await pg.wait_for_timeout(150)
            a1 = await ev("document.querySelector('.tc-a').textContent")
            check('Show the answer shows the card\'s own answer', await ev("(function (q, a) { return TRIVIA_CARDS.some(function (c) { return c[0] === q && c[1] === a; }); })", [q1, a1]) if False else await ev("(a) => TRIVIA_CARDS.some(function (c) { return c[0] === a[0] && c[1] === a[1]; })", [q1, a1]), a1)
            sz = await ev("Array.prototype.map.call(document.querySelectorAll('#layer-b .btn'), function (b) { return Math.round(b.getBoundingClientRect().height); })")
            check('every button is at least 44 points tall', min(sz) >= 44, sz)
            await ev("document.querySelector('[data-act=tcr]').click()"); await pg.wait_for_timeout(150)
            await ev("document.querySelector('[data-act=tcshow]').click()"); await ev("document.querySelector('[data-act=tcg]').click()"); await pg.wait_for_timeout(100)
            await ev("document.querySelector('[data-act=tcshow]').click()"); await ev("document.querySelector('[data-act=tcg]').click()"); await pg.wait_for_timeout(100)
            await ev("document.querySelector('[data-act=tcskip]').click()"); await pg.wait_for_timeout(100)
            await ev("document.querySelector('[data-act=tcshow]').click()"); await ev("document.querySelector('[data-act=tcx]').click()"); await pg.wait_for_timeout(100)
            sc = await ev("document.querySelector('.tc-score').textContent")
            check('Red 1, Green 2 after five cards', sc.replace(' ', '') == 'Red1Green2', sc)
            check('now on card 6', 'Card 6 of 98' in await ev("document.getElementById('layer-b').textContent"))
            q6 = await ev("document.querySelector('.tc-q').textContent")
            await pg.reload(); await pg.wait_for_timeout(1200)
            await ev("openGame('tc')"); await pg.wait_for_timeout(250)
            t = await ev("document.getElementById('layer-b').textContent")
            check('after a reload it offers to keep going, score kept', 'Keep going' in t and 'Card 6 of 98 is next' in t and 'Red1' in t.replace(' ', ''), t[:200])
            await ev("document.querySelector('[data-act=tcgo]').click()"); await pg.wait_for_timeout(150)
            check('and it is the same card 6', await ev("document.querySelector('.tc-q').textContent") == q6)
            await ev("(function () { var s = get('tc'); s.n = 97; s.sh = false; set('tc', s); tcShow(); })()")
            await ev("document.querySelector('[data-act=tcshow]').click()"); await ev("document.querySelector('[data-act=tcr]').click()"); await pg.wait_for_timeout(250)
            t = await ev("document.getElementById('layer-b').textContent")
            check('the last card ends the game with a winner (2 to 2 is a tie)', 'A tie!' in t and 'every card' in t, t[:120])
            await ev("document.querySelector('[data-act=tcnew]').click()"); await pg.wait_for_timeout(150)
            t = await ev("document.getElementById('layer-b').textContent")
            check('a new game starts at card 1 with no points', 'Card 1 of 98' in t and t.replace(' ', '').find('Red0Green0') >= 0, t[:120])
            check('no script errors', not pg.errs, pg.errs[:3])
    print('RESULT: ok' if not FAILS else 'RESULT: %d failed' % len(FAILS))

asyncio.run(main())
