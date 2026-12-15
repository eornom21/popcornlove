"""T26. Round 3 (v23), "one product": the slim header, the Lists layout and its floating Add button, the Games shelves
and scoreboard card, the drawn icons, focus and Escape, the tree without touch, large text.
Prints one line per check and RESULT: ok, or RESULT: n failed."""
import asyncio, json, re
from playwright.async_api import async_playwright
from harness import *

FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)

T = now_ms()
def item(i, o, n, u, p, a):
    return ['w:item%08d' % i, [{'o': o, 'n': n, 'u': u, 'i': '', 'x': '', 'p': p, 'a': a, 'c': T - 90000 + i * 1000}, T - 90000 + i * 1000]]
SEED = dict([item(1, 'Nate', 'Wool socks', 'https://www.amazon.com/dp/B000XFW6OO', 26, 'Amy'), item(2, 'Nate', 'Laser level', 'https://www.homedepot.com/p/1', 149, 'Nate'),
             item(4, 'Amy', 'Tea kettle', '', 40, 'Amy'), item(5, 'Amy', 'Running vest', 'https://www.rei.com/product/1', 0, 'Amy')])
SEED['c:item00000004'] = [{'b': 'Nate'}, T - 5000]; SEED['c:item00000005'] = [{'b': 'Nate'}, T - 5000]
SEED['s:triv:Amy'] = [{'b': 9, 'n': 2, 'l': 9}, T - 4000]; SEED['s:triv:Nate'] = [{'b': 7, 'n': 1, 'l': 7}, T - 4000]

async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with phone(p, site, who='Nate', seed=dict(SEED), browser=b, extra=LIT) as pg:
                ev = pg.evaluate
                # ---- header ----
                h_home = await ev("document.getElementById('top').offsetHeight")
                await ev("LV = 'Nate'; showTab('lists')"); await pg.wait_for_timeout(300)
                h_slim = await ev("document.getElementById('top').offsetHeight")
                check('the painting is whole on Home and a slim strip on Lists', h_home >= 250 and 90 <= h_slim <= 120, '%d then %d px' % (h_home, h_slim))
                check('the header names the tab', await ev("document.getElementById('ttl').textContent") == 'Lists')
                await pg.wait_for_timeout(600)
                check('…in painted lettering once its picture has arrived (v25)', await ev("document.getElementById('ttl').classList.contains('pic') && /ttl\\/lists\\.webp$/.test(document.getElementById('ttli').getAttribute('src')) && document.getElementById('ttli').offsetHeight > 50"))
                await ev("pkShow('elf', 'r')"); await pg.wait_for_timeout(500)
                check('peekers come on every tab, the elf too, and keep to the left when Add is floating on the right (v25; up the side either way, v44)', await ev("!pkCan() && !!PK.el && /(^| )(l|mid|up|down)( |$)/.test(PK.el.className) && /pk-elf/.test(PK.el.innerHTML) && PK.el.querySelector('img').naturalWidth > 0"))
                await ev("pkTap()"); await pg.wait_for_timeout(300); await ev("pkGone()")
                gap = await ev("PK.next - Date.now()")
                check('the next peeker is 45 to 60 seconds away (v42)', 44000 <= gap <= 60500, gap)
                check('the tab bar marks the current tab', await ev("document.querySelector('nav.tabs [aria-current=page]').getAttribute('data-tab')") == 'lists')
                check('no cottage hot spot can be tapped on the slim strip', await ev("Array.prototype.every.call(document.querySelectorAll('.hs'), function (e) { return getComputedStyle(e).display === 'none'; })"))
                fit = await ev("(function(){ var t = document.getElementById('top').getBoundingClientRect(), o = document.getElementById('sco').getBoundingClientRect(); return [Math.round(o.top - t.top), Math.round(o.width), Math.round(t.width)]; })()")
                check('the lit painting sits on the strip the base picture shows', fit[1] >= fit[2] and -40 < fit[0] <= 0, fit)
                # ---- Lists ----
                first = await ev("document.querySelector('#lists .item').getBoundingClientRect().top")
                check('the first present starts in the top half of the screen', first < 422, '%d px down' % first)
                check('Add floats on a list that has things', await ev("!document.getElementById('fab').hidden && /Add to my list/.test(document.getElementById('fab').textContent)"))
                fabr = await ev("(function(){ var f = document.getElementById('fab').getBoundingClientRect(), n = document.querySelector('nav.tabs').getBoundingClientRect(); return [Math.round(f.bottom), Math.round(n.top), Math.round(f.right)]; })()")
                check('Add sits above the tab bar, on the screen', fabr[0] < fabr[1] and fabr[2] <= 390, fabr)
                await ev("document.querySelector('[data-lv=\"#shop\"]').click()"); await pg.wait_for_timeout(200)
                check('no Add button on “I’m getting”', await ev("document.getElementById('fab').hidden"))
                hint = await ev("document.querySelector('#lists .lhint').textContent")
                check('“I’m getting” says what the total leaves out', 'About $40' in hint and 'not counting one' in hint, hint)
                await ev("document.querySelector('[data-lv=\"#lists\"]').click()"); await pg.wait_for_timeout(200)
                check('back from “I’m getting” to the list that was open', await ev("LV") == 'Nate')
                await ev("document.querySelector('[data-lv=\"Abby\"]').click()"); await pg.wait_for_timeout(200)
                check('an empty list has its own Add button and no floating one', await ev("document.getElementById('fab').hidden && !!document.querySelector('#lists .empty [data-act=additem]')"))
                await ev("document.querySelector('[data-lv=\"Nate\"]').click()"); await pg.wait_for_timeout(200)
                await ev("var s = document.getElementById('lsort'); s.value = 'hi'; s.dispatchEvent(new Event('change', {bubbles: true}))"); await pg.wait_for_timeout(200)
                check('the sort menu under the chip still sorts', (await ev("document.querySelector('#lists .item .nm').textContent")) == 'Laser level')
                # nothing is redrawn when nothing changed (pictures would blink on every check of the family's copy)
                await ev("window.__n = document.querySelector('#lists .item'); renderLists(); renderLists()")
                check('Lists is not redrawn when nothing changed', await ev("window.__n === document.querySelector('#lists .item')"))
                # ---- sheets: focus goes in, Escape closes, focus comes back ----
                await ev("document.getElementById('fab').focus(); document.getElementById('fab').click()"); await pg.wait_for_timeout(350)
                check('a sheet takes the focus and is a named dialog', await ev("document.activeElement === document.getElementById('sheet-c') && document.getElementById('sheet-c').getAttribute('role') === 'dialog' && /Add to my list/.test(document.getElementById('sheet-c').getAttribute('aria-label'))"))
                check('the floating button is out of the way while a sheet is open', await ev("document.getElementById('fab').hidden"))
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
                check('Escape closes the sheet and focus goes back to the button', await ev("!sheetOpen() && document.activeElement === document.getElementById('fab')"))
                # ---- Games ----
                await ev("showTab('games')"); await pg.wait_for_timeout(1500)
                tiles = await ev("Array.prototype.map.call(document.querySelectorAll('#games .bx img'), function (i) { return i.complete && i.naturalWidth > 0; })")
                check('fourteen game boxes, every picture loaded', len(tiles) == 14 and all(tiles), tiles)
                check('two bookcases, six shelves, every shelf picture and prop loaded (v26, v50, v54)', await ev("document.querySelectorAll('#games .bkc').length === 2 && document.querySelectorAll('#games .bkc-row').length === 6 && Array.prototype.every.call(document.querySelectorAll('#games .bkc-bg, #games .bkc-p'), function (i) { return i.complete && i.naturalWidth > 0; })"))
                stand = await ev("Array.prototype.map.call(document.querySelectorAll('#games .bkc-row'), function (r) { var R = r.getBoundingClientRect(); return Array.prototype.map.call(r.querySelectorAll('.bx, .bkc-p'), function (x) { var q = x.getBoundingClientRect(); return [Math.round((q.bottom - R.top) / R.height * 100), Math.round((q.top - R.top) / R.height * 100), q.left >= R.left && q.right <= R.right]; }); })")
                check('every box and prop stands on its shelf board, under the garland and inside the case', all(84 <= x[0] <= 93 and x[1] >= 18 and x[2] for r in stand for x in r), stand)
                check('each box is named for a screen reader with its one-line pitch', await ev("Array.prototype.every.call(document.querySelectorAll('#games .bx'), function (b) { var n = b.getAttribute('aria-label'); return n.indexOf(b.textContent.trim()) === 0 && n.length > b.textContent.trim().length + 8; })"))
                check('Lists is the furthest-right tab (v26; Notes added v39)', await ev("Array.prototype.map.call(document.querySelectorAll('nav.tabs button'), function (b) { return b.getAttribute('data-tab'); }).join()") == 'home,games,notes,photos,santa,lists')
                gh = await ev("document.documentElement.scrollHeight")
                check('the Games tab is under two and a half screens long', gh < 844 * 2.5, '%d px' % gh)
                lead = await ev("document.querySelector('#sbrd summary .note').textContent")
                check('the scoreboard card shows who leads', 'Trivia: Amy 9' in lead, lead)
                await ev("document.querySelector('#sbrd summary').click()"); await pg.wait_for_timeout(200)
                pg.store.state['s:ff:Will'] = [{'b': 11, 'n': 1, 'l': 11}, now_ms()]
                await ev("syncNow()"); await pg.wait_for_timeout(900)
                check('the scoreboard stays open when new scores arrive', await ev("document.getElementById('sbrd').open && /Forehead Frenzy/.test(document.getElementById('sbrd').textContent)"))
                rows = await ev("Array.prototype.map.call(document.querySelectorAll('#sbrd .board li'), function (l) { return l.offsetHeight; })")
                check('scoreboard rows are rows (a class name once collided with the header)', len(rows) >= 3 and max(rows) < 60, rows)
                # ---- inside games ----
                await ev("openGame('rank')"); await pg.wait_for_timeout(300)
                seg = await ev("(function(){ var s = document.querySelector('#layer-b .seg'); return s ? [getComputedStyle(s).backgroundColor, s.querySelectorAll('.chip').length] : null; })()")
                check('Family Favorites keeps its own chips (its class name is not the Lists switch)', bool(seg) and seg[0] in ('rgba(0, 0, 0, 0)', 'transparent') and seg[1] == 2, seg)
                check('a game layer is a dialog named by its bar', await ev("document.getElementById('layer').getAttribute('aria-labelledby') === 'layer-t' && document.getElementById('layer-t').textContent === 'Family Favorites' && document.activeElement === document.getElementById('layer')"))
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
                check('Escape closes a game', await ev("GAME") == '')
                await ev("openGame('triv'); tvStart('all'); TV.n = 10; TV.score = 9; tvDone()"); await pg.wait_for_timeout(300)
                end = await ev("document.getElementById('layer-b').textContent")
                check('Trivia ends with where that leaves you in the family', 'tied with Amy' in end, end[:140])
                await ev("closeLayer(); openGame('draw'); drawOpen()"); await pg.wait_for_timeout(300)
                await ev("document.querySelector('#draw [data-dsize=\"18\"]').click()")
                check('the drawing tools show the picked line width', await ev("document.querySelector('#draw [data-dsize=\"18\"]').classList.contains('on') && !document.querySelector('#draw [data-dsize=\"6\"]').classList.contains('on')"))
                await ev("document.querySelector('#draw [data-dcol=\"#ffffff\"]').click()")
                check('…and the eraser', await ev("document.querySelector('#draw [data-dcol=\"#ffffff\"]').classList.contains('on') && document.querySelectorAll('#draw .c.on').length === 0"))
                await ev("DW.red = 3; DW.green = 2; drawWin()"); await pg.wait_for_timeout(200)
                check('Sketch-Off has a finish', 'Red team wins' in await ev("document.querySelector('#draw .dwin').textContent"))
                await ev("drawClose(); closeLayer()")
                # ---- the tree without touch ----
                await ev("openGame('tree'); TR.pick = 3; trRender(); trAuto()"); await pg.wait_for_timeout(300)
                at = await ev("TR.at && [TR.at.x, TR.at.y, trOn(TR.at.x / 1000, TR.at.y / 1000)]")
                check('“Pick a spot for me” lands on a branch', bool(at) and at[2] is True, at)
                await ev("closeLayer()")
                # ---- icons ----
                tabs = await ev("document.querySelector('nav.tabs').innerHTML")
                check('the tab bar is drawn icons, not emoji', tabs.count('<svg') == 6 and not re.search('[\U0001F300-\U0001FAFF]', tabs))
                missing = await ev("Array.prototype.filter.call(document.querySelectorAll('svg.ic use'), function (u) { return !document.getElementById(u.getAttribute('href').slice(1)); }).map(function (u) { return u.getAttribute('href'); })")
                check('every icon on the page exists in the set', missing == [], missing)
                # ---- large text ----
                await ev("showTab('home'); window.scrollTo(0, 99999)"); await pg.wait_for_timeout(300)
                w0 = await ev("document.querySelector('.sched li').getBoundingClientRect().height")
                await ev("document.querySelector('[data-act=bigtext]').click()"); await pg.wait_for_timeout(300)
                w1 = await ev("document.querySelector('.sched li').getBoundingClientRect().height")
                check('Large text makes the pages larger and is remembered', w1 > w0 * 1.08 and await ev("localStorage.getItem('mh.big')") == '1', '%.1f to %.1f px a row' % (w0, w1))
                check('…without making the page wider than the screen', await ev("document.documentElement.scrollWidth") <= 390, await ev("document.documentElement.scrollWidth"))
                await ev("document.querySelector('[data-act=bigtext]').click()")
                errs = [e for e in pg.errs if 'Failed to load' not in e]
                check('no script errors', errs == [], errs[:3])
            # ---- a phone that is not connected ----
            async with phone(p, site, connected=False, browser=b) as pg:
                ev = pg.evaluate
                await ev("showTab('lists')"); await pg.wait_for_timeout(200)
                check('not connected: Lists is the lock card, no floating button', await ev("!!document.querySelector('#lists .lock') && document.getElementById('fab').hidden"))
                await ev("showTab('games')"); await pg.wait_for_timeout(300)
                check('not connected: the scoreboard card offers Connect', await ev("!!document.querySelector('#games .sbrd.off [data-act=family]')"))
            # ---- Charlie and Vivi: no Lists tab, and no list anyone can add to (v26) ----
            KSEED = dict(SEED); KSEED['w:itemkid00001'] = [{'o': 'Vivi', 'n': 'An old idea', 'u': '', 'i': '', 'x': '', 'p': 0, 'a': 'Amy', 'c': T - 5000}, T - 5000]
            async with phone(p, site, who='Vivi', seed=dict(KSEED), browser=b, extra={'mh.tab': '"lists"', 'mh.lv': '"Nate"'}) as pg:
                ev = pg.evaluate
                await pg.wait_for_timeout(400)
                check('a kid who was left on Lists opens on Home', await ev("TAB") == 'home' and await ev("document.querySelector('#p-home').classList.contains('on')"))
                check('a kid has five tabs (Notes since v39) and no Lists button', await ev("Array.prototype.filter.call(document.querySelectorAll('nav.tabs button'), function (b) { return b.offsetParent !== null; }).map(function (b) { return b.getAttribute('data-tab'); }).join()") == 'home,games,notes,photos,santa')
                await ev("showTab('lists')")
                check('a kid cannot be sent to Lists', await ev("TAB") == 'home' and await ev("document.getElementById('fab').hidden"))
                await ev("WEL.step = 'in'; welDraw()")
                wt = await ev("document.getElementById('welc').textContent")
                check('a kid is welcomed without the Lists line, with snow and the peekers', 'Lists' not in wt and 'Let it snow' in wt and 'Peekers' in wt and 'score a point' in wt, wt[:200])
            async with phone(p, site, who='Amy', seed=dict(KSEED), browser=b, extra={'mh.lv': '"Vivi"', 'mh.lvp': '"Charlie"'}) as pg:
                ev = pg.evaluate
                await ev("showTab('lists')"); await pg.wait_for_timeout(300)
                chips = await ev("Array.prototype.map.call(document.querySelectorAll('#lists .chip[data-lv]'), function (c) { return c.getAttribute('data-lv'); })")
                check('nobody is offered a list for Charlie or Vivi, even where an old item exists', 'Charlie' not in chips and 'Vivi' not in chips and 'Nate' in chips and 'Nate & Courtenay' in chips and 'Taylor' in chips and len(chips) == 9, chips)   # 8 grown-ups and the joint list (v37)
                check('a phone that was last on a kid\'s list lands on its own', await ev("LV") == 'Amy', await ev("LV"))
                await ev("document.querySelector('#lists [data-lv=\"#shop\"]').click()"); await ev("document.querySelector('#lists [data-lv=\"#lists\"]').click()"); await pg.wait_for_timeout(200)
                check('and coming back from I\'m getting does not reopen it', await ev("LV") == 'Amy' and not await ev("!!document.querySelector('#lists [data-lv=Charlie]')"), await ev("LV"))
                await ev("WEL.step = 'in'; welDraw()")
                wt = await ev("document.getElementById('welc').textContent")
                check('a grown-up is welcomed with Lists, snow and the peekers', 'Lists:' in wt and 'Let it snow' in wt and 'Peekers' in wt)
                await ev("WEL.step = 'home'; welDraw()")
                wt = await ev("document.getElementById('welc').textContent")
                check('the add-to-phone steps say three lines and Monroe Xmas, and "home screen" only as the button\'s own name', 'three lines' in wt and 'Monroe Xmas' in wt and wt.lower().count('home screen') == 1 and 'Add to Home Screen' in wt, wt[:300])
                check('the app is labelled Monroe Xmas', await ev("document.querySelector('meta[name=apple-mobile-web-app-title]').content") == 'Monroe Xmas')
            # ---- a small phone ----
            async with phone(p, site, who='Courtenay', seed=dict(SEED), browser=b, viewport=(320, 568)) as pg:
                ev = pg.evaluate
                await ev("LV = 'Nate'; showTab('lists')"); await pg.wait_for_timeout(300)
                over = await ev("(function(){ var h = document.querySelector('.top .mast h1').getBoundingClientRect(), w = document.getElementById('snowb').getBoundingClientRect(); return [Math.round(h.right), Math.round(w.left)]; })()")
                check('320 px wide with the longest name: the title clears the buttons', over[0] <= over[1], over)
                check('320 px wide: nothing is wider than the screen', await ev("document.documentElement.scrollWidth") <= 320, await ev("document.documentElement.scrollWidth"))
                fw = await ev("document.getElementById('fab').getBoundingClientRect().width")
                check('320 px wide: Add is the round button, still named', fw <= 60 and 'Add to Nate' in await ev("document.getElementById('fab').textContent"), fw)
            await b.close()
    finally: site.stop()
    print('RESULT: ' + ('ok' if not FAILS else '%d failed: %s' % (len(FAILS), '; '.join(FAILS))))
asyncio.run(main())
