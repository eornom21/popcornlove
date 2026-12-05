"""T30. Peeker catches after the app is added again, and a fresh start for someone's count (v33).
Before v33 a phone sent its own total, and only when that was larger than the shared one, so a newly added app
(its own count back at 0) counted nothing until it passed the old total. And a count could never be set back.
Prints one line per check and RESULT: ok, or RESULT: n failed."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *

FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)
CATCH = "(function () { PK.st.n++; set('pk', PK.st); pkShare(); return [val('s:pk:' + me()).b, bestOf('s:pk:')]; })()"

async def main():
    site = Site(); t = now_ms() - 60000
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            # the app added again: the shared count is 4, this phone's own count starts at 0, and a fresh start was asked for
            async with phone(p, site, who='Nate', browser=b, seed={'s:pk:Nate': [{'b': 4}, t], 'z:pk:Nate': [{'b': 4}, t], 's:pk:Amy': [{'b': 2}, t]}) as pg:
                ev = pg.evaluate
                check('after a fresh start the scoreboard leaves Nate out and keeps Amy', await ev("bestOf('s:pk:')") == [['Amy', 2]], await ev("bestOf('s:pk:')"))
                await ev("pkShare()")
                check('nothing is added before a catch', await ev("val('s:pk:Nate').b") == 4)
                r = await ev(CATCH)
                check('the first catch on the new app counts: shared 5, shown 1', r[0] == 5 and ['Nate', 1] in r[1], r)
                r = await ev(CATCH); r = await ev(CATCH)
                check('and the next two: shared 7, shown 3, ahead of Amy', r[0] == 7 and r[1] == [['Nate', 3], ['Amy', 2]], r)
                await ev("syncNow()"); await pg.wait_for_timeout(900)
                check('the family\'s copy has it', pg.store.state.get('s:pk:Nate', [{}])[0].get('b') == 7, pg.store.state.get('s:pk:Nate'))
                check('no script errors', not [e for e in pg.errs if 'Failed to load' not in e], pg.errs[:3])
            # a phone that was already counting (v32): its 4 are already in the shared 4
            async with phone(p, site, who='Amy', browser=b, seed={'s:pk:Amy': [{'b': 4}, t]}, extra={'mh.pk': json.dumps({'n': 4, 'd': 2, 's': 2})}) as pg:
                await pg.evaluate("pkShare()")
                check('a phone coming from the old way adds nothing by itself', await pg.evaluate("val('s:pk:Amy').b") == 4)
                r = await pg.evaluate(CATCH)
                check('and its next catch makes 5', r[0] == 5 and r[1] == [['Amy', 5]], r)
            # someone who caught three before connecting
            async with phone(p, site, who='Will', browser=b, extra={'mh.pk': json.dumps({'n': 3, 'd': 1, 's': 2})}) as pg:
                await pg.evaluate("pkShare()")
                check('catches made before connecting are counted once connected', (await pg.evaluate("val('s:pk:Will')") or {}).get('b') == 3)
                await pg.evaluate("pkShare(); pkShare()")
                check('and only once', await pg.evaluate("val('s:pk:Will').b") == 3)
            # a phone handed to someone else
            async with phone(p, site, who='Vivi', browser=b, extra={'mh.pk': json.dumps({'n': 9, 'd': 4, 's': 5, 'up': 9, 'who': 'Charlie'})}) as pg:
                await pg.evaluate("pkShare()")
                check('a phone handed to someone else brings none of the old catches along', await pg.evaluate("val('s:pk:Vivi')") is None)
                r = await pg.evaluate(CATCH)
                check('and her first catch is 1', r[0] == 1, r)
            await b.close()
    finally: site.stop()
    print('RESULT: ' + ('ok' if not FAILS else '%d failed: %s' % (len(FAILS), '; '.join(FAILS))))
asyncio.run(main())
