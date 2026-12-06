"""T32. Notes (v39): the family's cork board. Notes go through the REAL worker.js from one phone to another;
the tab, the new-notes dot, who may take a note down (and Undo), markup typed into a note, long notes fitting
their paper, where new notes land, Charlie's tab bar, a phone that is not connected, and Deck the Wall's new
Furniture group. Prints one line per check and RESULT: ok, or RESULT: n failed."""
import asyncio, os
from playwright.async_api import async_playwright
from harness import Site, RealWorker, real_phone

FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)
POST = "(a) => { showTab('notes'); mbWrite(); document.getElementById('mb-t').value = a[0]; mbPick(a[1]); document.querySelector('[data-act=mbpost]').click(); }"
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')

async def main():
    site = Site(); w = RealWorker()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Amy') as amy, real_phone(b, site, w, who='Will') as will, real_phone(b, site, w, who='Nate') as nate, real_phone(b, site, w, who='Charlie') as kid:
                tabs = await amy.evaluate("Array.prototype.map.call(document.querySelectorAll('nav.tabs button'), function (b) { return b.getAttribute('data-tab'); })")
                check('tabs run Home, Games, Notes, Photos, Santa, Lists', tabs == ['home', 'games', 'notes', 'photos', 'santa', 'lists'], tabs)
                await amy.evaluate("showTab('notes')"); await amy.wait_for_timeout(300)
                check('an empty board says so and offers to write', 'be the first' in await amy.evaluate("document.getElementById('mbboard').textContent"))
                check('the painted title is asked for', (await amy.evaluate("document.getElementById('ttli').getAttribute('src')")).endswith('img/ttl/notes.webp'))
                await amy.evaluate(POST, ['   '  , 0]); await amy.wait_for_timeout(200)
                check('an empty note is not pinned', await amy.evaluate("mbAll().length") == 0 and 'Write something' in await amy.evaluate("document.getElementById('toast').textContent"))
                await amy.evaluate("closeSheet()")
                await amy.evaluate(POST, ['Merry Christmas you filthy animals!', 3]); await amy.wait_for_timeout(1200)
                a1 = await amy.evaluate("mbAll()")
                check('Amy pins a note on pink paper, signed with her name', len(a1) == 1 and a1[0]['a'] == 'Amy' and a1[0]['k'] == 3 and a1[0]['t'] == 'Merry Christmas you filthy animals!', a1)
                check('it lands inside the board', all(0 <= a1[0][k] <= 1 for k in 'xy') and -9 <= a1[0]['r'] <= 9, a1)
                check('the sheet closed and the note is on the board', await amy.evaluate("!sheetOpen() && document.querySelectorAll('#mbboard .mb-n').length === 1"))
                inside = await amy.evaluate("(function () { var bd = document.getElementById('mbboard').getBoundingClientRect(), n = document.querySelector('#mbboard .mb-n .mb-p').getBoundingClientRect(); return [n.left >= bd.left - 12, n.right <= bd.right + 12, n.top >= bd.top - 12, n.bottom <= bd.bottom + 12]; })()")
                check('the note is drawn inside the cork', all(inside), inside)
                # another phone sees it, with a dot on the tab
                await will.evaluate("showTab('home'); syncNow()"); await will.wait_for_timeout(1600)
                check('Will gets Amy\'s note', await will.evaluate("mbAll().length") == 1)
                check('and a dot on the Notes tab', await will.evaluate("!document.querySelector('nav.tabs [data-tab=notes] .mb-dot').hidden"))
                await will.evaluate("showTab('notes')"); await will.wait_for_timeout(700)
                check('opening the tab clears the dot', await will.evaluate("document.querySelector('nav.tabs [data-tab=notes] .mb-dot').hidden"))
                await will.evaluate("document.querySelector('#mbboard .mb-n').click()"); await will.wait_for_timeout(300)
                sh = await will.evaluate("document.getElementById('sheet-c').textContent")
                check('tapping it opens it large, from Amy, with when', 'A note from Amy' in sh and 'Pinned' in sh, sh[:80])
                check('Will cannot take Amy\'s note down', not await will.evaluate("!!document.querySelector('#sheet-c [data-mbdel]')"))
                await will.evaluate("closeSheet()")
                await will.evaluate(POST, ['<img src=x onerror=window.__x=1> fondue forks?', 1]); await will.wait_for_timeout(1200)
                check('markup typed into a note shows as plain words', await will.evaluate("!window.__x && !document.querySelector('#mbboard .mb-t img') && mbAll().length === 2"))
                longt = 'Lights tour leaves my place at seven sharp so bring cocoa and blankets and the good mittens and a sense of adventure and maybe snacks for the road!!'
                await will.evaluate(POST, [longt, 4]); await will.wait_for_timeout(1200)
                fit = await will.evaluate("(function () { var r = []; document.querySelectorAll('#mbboard .mb-t').forEach(function (t) { r.push(t.scrollHeight <= t.clientHeight + 2); }); return r; })()")
                check('every note\'s words fit inside its paper, a 150-letter one included', all(fit) and len(fit) == 3, fit)
                check('a note is cut at 160 letters', await will.evaluate("document.getElementById('mb-t') === null && mbAll().every(function (n) { return n.t.length <= 160; })"))
                # Nate may take down anyone's, with Undo
                await nate.evaluate("syncNow()"); await nate.wait_for_timeout(1500)
                await nate.evaluate("showTab('notes')"); await nate.wait_for_timeout(500)
                await nate.evaluate("mbOpen(mbAll()[0].id)"); await nate.wait_for_timeout(250)
                check('Nate can take down Amy\'s note', await nate.evaluate("!!document.querySelector('#sheet-c [data-mbdel]')"))
                await nate.evaluate("document.querySelector('#sheet-c [data-mbdel]').click()"); await nate.wait_for_timeout(300)
                check('it comes off his board', await nate.evaluate("mbAll().length") == 2 and await nate.evaluate("document.querySelectorAll('#mbboard .mb-n').length") == 2)
                await nate.evaluate("document.querySelector('#toast button').click()"); await nate.wait_for_timeout(1300)
                check('Undo puts it back', await nate.evaluate("mbAll().length") == 3)
                await nate.evaluate("mbOpen(mbAll()[0].id); document.querySelector('#sheet-c [data-mbdel]').click()"); await nate.wait_for_timeout(1300)
                await amy.evaluate("syncNow()"); await amy.wait_for_timeout(1500)
                check('taken down for good, it leaves Amy\'s board too', await amy.evaluate("mbAll().length") == 2 and await amy.evaluate("document.querySelectorAll('#mbboard .mb-n').length") == 2)
                await amy.evaluate("mbOpen(mbAll().filter(function (n) { return n.a === 'Will'; })[0].id)"); await amy.wait_for_timeout(250)
                check('Amy cannot take down Will\'s', not await amy.evaluate("!!document.querySelector('#sheet-c [data-mbdel]')"))
                await amy.evaluate("closeSheet(); mbView('list')"); await amy.wait_for_timeout(300)
                li = await amy.evaluate("Array.prototype.map.call(document.querySelectorAll('#mblist .mb-li'), function (l) { return l.querySelector('b').textContent; })")
                check('Every note lists them newest first', li == ['Will', 'Will'], li)
                await amy.evaluate("mbView('board')")
                # where new notes land: twelve more, spread over the board
                for i in range(12):
                    await amy.evaluate(POST, ['Note number %d' % i, i % 6]); await amy.wait_for_timeout(120)
                xs = await amy.evaluate("mbAll().map(function (n) { return [n.x, n.y]; })")
                quads = set((x > .5, y > .5) for x, y in xs)
                check('fourteen notes reach all four quarters of the board', len(quads) == 4, xs)
                check('the newest note is on top', await amy.evaluate("(function () { var a = mbAll(), el = document.querySelector('#mbboard [data-mb=\"' + a[a.length - 1].id + '\"]'); return +el.style.zIndex === a.length; })()"))
                # Charlie
                await kid.evaluate("syncNow()"); await kid.wait_for_timeout(1500)
                check('Charlie has the Notes tab (and still no Lists)', await kid.evaluate("!document.querySelector('nav.tabs [data-tab=notes]').hidden && document.querySelector('nav.tabs [data-tab=lists]').hidden"))
                await kid.evaluate(POST, ['I want snow!!', 2]); await kid.wait_for_timeout(600)
                check('Charlie can pin a note', await kid.evaluate("mbAll().some(function (n) { return n.a === 'Charlie'; })"))
                for pg, nm in ((amy, 'Amy'), (will, 'Will'), (nate, 'Nate'), (kid, 'Charlie')):
                    check('no script errors on %s\'s phone' % nm, not pg.errs, pg.errs)
            async with real_phone(b, site, w, who='', connected=False) as off:
                await off.evaluate("showTab('notes')"); await off.wait_for_timeout(300)
                check('a phone that is not connected sees a Connect button and no notes', await off.evaluate("!!document.querySelector('#notes [data-act=connect]') && !document.querySelector('#mbboard [data-mb]:not([data-mb=\"\"])')"))
                fur = await off.evaluate("DECK_ITEMS.filter(function (x) { return x[2] === 'Furniture'; }).map(function (x) { return x[0]; })")
                check('Deck the Wall has a Furniture group of ten', len(fur) == 10, fur)
                missing = [f for f in fur for d in ('img/deck/%s.webp', 'img/deck/t/%s.webp') if not os.path.exists(os.path.join(ROOT, d % f))]
                check('every piece of furniture has its picture and tray picture', not missing, missing)
                miss2 = [f for f in ['cork.jpg', 'garland.webp'] + ['n-%s.webp' % k for k in ('cream', 'mint', 'yellow', 'pink', 'kraft', 'card')] if not os.path.exists(os.path.join(ROOT, 'img/notes', f))]
                check('the board\'s pictures are all there', not miss2, miss2)
                check('no script errors when not connected', not off.errs, off.errs)
            await b.close()
    finally:
        site.stop(); w.stop()
    print('RESULT: ok' if not FAILS else 'RESULT: %d failed' % len(FAILS))

asyncio.run(main())
