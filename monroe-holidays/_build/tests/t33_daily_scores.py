"""T33. Daily and all-time boards (v40) for peekers and snowballs, through the REAL worker.js: a catch and a throw
count for today and for all time; yesterday's entries stay in all time but not today; day entries never show up
as people; the snowball splat still works; peekers duck fast and a tap after they duck does not count.
Prints one line per check and RESULT: ok, or RESULT: n failed."""
import asyncio
from playwright.async_api import async_playwright
from harness import Site, RealWorker, real_phone

FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)

async def main():
    site = Site(); w = RealWorker()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Amy') as amy, real_phone(b, site, w, who='Will') as will:
                ev = amy.evaluate
                day = await ev("scDay()")
                check('the day is a California date', len(day) == 8 and day.isdigit(), day)
                # yesterday's leftovers, written as an older phone of Will's would have
                await will.evaluate("(d) => { put('s:pk:Will@20261201', {b: 9}, true); put('s:pk:Will', {b: 9}, true); put('sb:Will|Amy@20261201', {xx: 4}, true); put('sb:Will|Amy', {xx: 4}, true); }", day)
                await will.wait_for_timeout(1200)
                # Amy catches two peekers
                for i in range(2):
                    await ev("PK.next = 0; PK.on = 1; pkShow('elf', 'l')"); await amy.wait_for_timeout(500)
                    await ev("pkTap()"); await amy.wait_for_timeout(2400)
                await ev("pkShare(); pkShareDay(); syncNow()"); await amy.wait_for_timeout(1500)
                check('Amy\'s two catches count today', await ev("pkToday()") == [['Amy', 2]], await ev("pkToday()"))
                # Amy throws one at Will
                await ev("set('sbp', {n: 5, t: Date.now()}); sbThrow('Will')"); await amy.wait_for_timeout(300)
                await ev("syncNow()"); await amy.wait_for_timeout(1500)
                await will.evaluate("syncNow()"); await will.wait_for_timeout(1500)
                wev = will.evaluate
                check('Will sees today\'s peekers: only Amy', await wev("pkToday()") == [['Amy', 2]], await wev("pkToday()"))
                at = await wev("bestOf('s:pk:')")
                check('all time keeps Will\'s 9 from Dec 1 and adds Amy\'s 2', at == [['Will', 9], ['Amy', 2]], at)
                check('today\'s snowballs: Amy threw 1', await wev("sbBoard(scDay())") == [['Amy', 1]], await wev("sbBoard(scDay())"))
                check('all-time snowballs: Will 4, Amy 1', await wev("sbBoard()") == [['Will', 4], ['Amy', 1]], await wev("sbBoard()"))
                check('no day entry shows up as a person to throw at', await wev("sbNames().every(function (n) { return n.indexOf('@') < 0; })"), await wev("sbNames()"))
                seen = await wev("[val('sbs:Will'), sbWaiting().length]")
                check('Will got splatted by Amy once, not twice (the day entry is not a second throw)', (seen[0] or {}).get('Amy', 0) + seen[1] == 1 and not any('@' in k for k in (seen[0] or {})), seen)
                await wev("showTab('games')"); await will.wait_for_timeout(500)
                sc = await wev("document.getElementById('sbrd').textContent")
                check('the Games scoreboard has today and all-time boards for both', all(x in sc for x in ['Peekers today', 'Peekers all time', 'Snowballs today', 'Snowballs all time']), sc[:200])
                await wev("sbSheet()"); await will.wait_for_timeout(300)
                sh = await wev("document.getElementById('sheet-c').textContent")
                check('the snowball sheet shows Today and All time', 'Today' in sh and 'All time' in sh, sh[:200])
                # faster, and no catch once he ducks
                await ev("closeSheet && closeSheet(); PK.el && pkGone(); pkShow('deer', 'r')"); await amy.wait_for_timeout(400)
                t0 = await ev("Date.now()")
                gone = await ev("new Promise(function (r) { var iv = setInterval(function () { if (!PK.el) { clearInterval(iv); r(Date.now()); } }, 50); })")
                check('a peeker is gone within about four seconds', (gone - t0) < 4500, gone - t0)
                await ev("pkShow('snow', 'l')"); await amy.wait_for_timeout(400)
                n0 = await ev("PK.st.n"); await ev("pkHide()"); await amy.wait_for_timeout(100); await ev("pkTap()")
                check('a tap just after he starts to duck still counts (v47)', await ev("PK.st.n") == n0 + 1)
                await amy.wait_for_timeout(1700); await ev("pkShow('snow', 'l')"); await amy.wait_for_timeout(400)
                n0 = await ev("PK.st.n"); await ev("pkHide()"); await amy.wait_for_timeout(240); await ev("pkTap()")
                check('a tap once he is gone does not count', await ev("PK.st.n") == n0)
                for pg, nm in ((amy, 'Amy'), (will, 'Will')): check('no script errors on %s\'s phone' % nm, not pg.errs, pg.errs)
            await b.close()
    finally:
        site.stop(); w.stop()
    print('RESULT: ok' if not FAILS else 'RESULT: %d failed' % len(FAILS))

asyncio.run(main())
