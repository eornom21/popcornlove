"""T31. Deck the Wall on an iPad (v38, from Charlie's iPad): the wall fills more of an upright screen, is fitted again
after turning the iPad and when the edit bar opens (it used to keep its old size, cut off on the right or running
behind the tray), zoom buttons and a whole-wall button, dragging the empty wall to look around, and the Finish step
with a line of words ("Merry Christmas from Charlie") painted on the saved picture, then Start a new wall.
Prints one line per check and RESULT: ok, or RESULT: n failed."""
import asyncio, sys
from playwright.async_api import async_playwright
from harness import *

FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)
BOX = """(function () { function r(id) { var e = document.getElementById(id) || document.querySelector(id); if (!e) return null; var b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }
  return { st: r('dkstage'), rm: r('dkroom'), tray: r('.dktray'), edit: r('dkedit'), z: DK.v.z }; })()"""

async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with phone(p, site, who='Charlie', browser=b, viewport=(820, 1180)) as pg:
                ev = pg.evaluate
                await ev("localStorage.removeItem('mh.deck'); showTab('games'); openGame('deck')"); await pg.wait_for_timeout(900)
                a = await ev(BOX)
                st, rm = a['st'], a['rm']
                check('upright iPad: the wall opens zoomed in, wider than the screen', a['z'] > 1.3 and rm[2] - rm[0] > st[2] - st[0], a)
                check('and taller than a whole-wall fit, but never taller than its space', (rm[3] - rm[1]) > (st[2] - st[0]) * 9 / 16 * 1.3 and rm[1] >= st[1] - 1 and rm[3] <= st[3] + 1, a)
                check('the wall sits above the tray', st[3] <= a['tray'][1] + 1, a)
                check('the zoom buttons are there and 44 points or more', await ev("Array.prototype.every.call(document.querySelectorAll('.dkzoom button'), function (x) { var r = x.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }) && document.querySelectorAll('.dkzoom button').length === 3"))
                await ev("document.querySelector('[data-act=dkzfit]').click()"); await pg.wait_for_timeout(200)
                a = await ev(BOX); st, rm = a['st'], a['rm']
                check('Whole wall shows all of it inside the screen', a['z'] == 1 and rm[0] >= st[0] - 1 and rm[2] <= st[2] + 1 and rm[1] >= st[1] - 1 and rm[3] <= st[3] + 1, a)
                check('and Zoom out and Whole wall are greyed out at that point', await ev("document.querySelector('[data-act=dkzout]').disabled && document.querySelector('[data-act=dkzfit]').disabled && !document.querySelector('[data-act=dkzin]').disabled"))
                await ev("document.querySelector('[data-act=dkzin]').click(); document.querySelector('[data-act=dkzin]').click()"); await pg.wait_for_timeout(200)
                a = await ev(BOX); check('Zoom in twice makes it bigger', abs(a['z'] - 1.35 * 1.35) < .01, a)
                # a decoration lands where you are looking
                await ev("DK.group = 'Greenery'; dkGroups(); document.querySelector('[data-dkadd=\"wreath\"]').click()"); await pg.wait_for_timeout(200)
                c = await ev("(function () { var e = document.querySelector('.dki').getBoundingClientRect(), s = document.getElementById('dkstage').getBoundingClientRect(); return [e.left + e.width / 2 - s.left, e.top + e.height / 2 - s.top, s.width, s.height]; })()")
                check('a new decoration lands in the middle of what is on the screen', abs(c[0] - c[2] / 2) < 60 and 0 < c[1] < c[3], c)
                # pan by dragging the empty wall
                rm0 = (await ev(BOX))['rm']
                await pg.mouse.move(150, 500); await pg.mouse.down(); await pg.mouse.move(400, 520, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(150)
                rm1 = (await ev(BOX))['rm']
                check('dragging the empty wall moves the view', rm1[0] > rm0[0] + 100, [rm0, rm1])
                check('but never past the wall\'s edge', rm1[0] <= (await ev(BOX))['st'][0] + 1, rm1)
                check('and the drag did not let go of the picked decoration', await ev("DK.sel") == 0)
                await pg.mouse.click(160, 520); await pg.wait_for_timeout(150)
                check('a plain tap on the empty wall lets it go', await ev("DK.sel") == -1)
                # moving a decoration
                x0 = await ev("DK.items[0].x")
                box = await ev("(function () { var r = document.querySelector('.dki').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
                await pg.mouse.move(box[0], box[1]); await pg.mouse.down(); await pg.mouse.move(box[0] + 80, box[1] + 30, steps=5); await pg.mouse.up(); await pg.wait_for_timeout(150)
                check('dragging a decoration moves it', await ev("DK.items[0].x") > x0 + .02 and await ev("DK.sel") == 0)
                # turn the iPad: landscape, with the edit bar open
                await pg.set_viewport_size({'width': 1180, 'height': 820}); await pg.wait_for_timeout(500)
                a = await ev(BOX); st, rm = a['st'], a['rm']
                check('turned sideways: the whole wall fits its space', a['z'] == 1 and rm[0] >= st[0] - 1 and rm[2] <= st[2] + 1 and rm[1] >= st[1] - 1 and rm[3] <= st[3] + 1, a)
                check('nothing of it is behind the edit bar or the tray', st[3] <= (a['edit'][1] if a['edit'][3] > a['edit'][1] else a['tray'][1]) + 1 and rm[3] <= a['tray'][1] + 1, a)
                await ev("DK.sel = -1; dkRender()"); await pg.wait_for_timeout(300)
                a2 = await ev(BOX)
                check('closing the edit bar gives the wall the room back', a2['rm'][3] - a2['rm'][1] >= a['rm'][3] - a['rm'][1], [a['rm'], a2['rm']])
                await pg.set_viewport_size({'width': 820, 'height': 1180}); await pg.wait_for_timeout(500)
                a = await ev(BOX); st, rm = a['st'], a['rm']
                check('turned back upright: zoomed in again, filling the width, no gap on the right', rm[0] <= st[0] + 1 and rm[2] >= st[2] - 1 and rm[3] <= st[3] + 1, a)
                await pg.screenshot(path='/tmp/dk_portrait.png')
                # finishing
                await ev("window.albAdd = function (f, cb) { window.__alb = f[0].size; setTimeout(function () { cb(true); }, 50); }; 1")
                await ev("document.querySelector('[data-act=dkfinish]').click()"); await pg.wait_for_timeout(1500)
                check('Finish opens the signing step', await ev("DK.fin && document.getElementById('dkfin').className.indexOf('on') >= 0"))
                check('the words start as "Merry Christmas from Charlie"', await ev("document.getElementById('dksig').value") == 'Merry Christmas from Charlie')
                check('a picture of the finished wall is shown', await ev("!!document.getElementById('dkprev').src && document.getElementById('dkprev').naturalWidth > 500"))
                await pg.screenshot(path='/tmp/dk_finish.png')
                diff = await ev("""(async function () {
                    function band(c, y0, y1) { return c.getContext('2d').getImageData(Math.round(c.width * .25), Math.round(c.height * y0), Math.round(c.width * .5), Math.round(c.height * (y1 - y0))).data; }
                    function dif(a, b) { var n = 0, i; for (i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n / (a.length / 4); }
                    DK.sig = 'Merry Christmas from Charlie'; var a = await dkCompose(800); DK.sig = ''; var b = await dkCompose(800); DK.sig = 'Merry Christmas from Charlie';
                    return [dif(band(a, .84, .96), band(b, .84, .96)), dif(band(a, .1, .5), band(b, .1, .5))]; })()""")
                check('the saved picture carries the words along the bottom, and nothing else changes', diff[0] > .5 and diff[1] == 0, diff)
                await ev("Array.prototype.filter.call(document.querySelectorAll('[data-dksig]'), function (x) { return x.textContent === 'Love, Charlie'; })[0].click()"); await pg.wait_for_timeout(200)
                check('a quick pick fills in the words', await ev("document.getElementById('dksig').value") == 'Love, Charlie')
                await ev("document.getElementById('dksig').dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}))"); await pg.wait_for_timeout(200)
                check('Escape goes back to decorating, not out of the game', not await ev("DK.fin") and await ev("DK.open"))
                await ev("document.querySelector('[data-act=dkfinish]').click()"); await pg.wait_for_timeout(600)
                await ev("document.querySelector('[data-act=dkfinsave]').click()"); await pg.wait_for_timeout(2500)
                check('Save sends one picture to the album', (await ev("window.__alb || 0")) > 20000, await ev("window.__alb || 0"))
                check('then offers Start a new wall, Keep decorating and All done', await ev("!!document.querySelector('[data-act=dknew]') && !!document.querySelector('#dkfinb [data-act=dkfinx]') && !!document.querySelector('[data-act=dkexit]')"))
                await pg.screenshot(path='/tmp/dk_saved.png')
                await ev("document.querySelector('[data-act=dknew]').click()"); await pg.wait_for_timeout(300)
                check('Start a new wall clears it and goes back to decorating', await ev("DK.items.length === 0 && !DK.fin && DK.open"))
                check('the words she picked are kept for next time', await ev("JSON.parse(localStorage.getItem('mh.deck')).sig") == 'Love, Charlie')
                check('no script errors', not [e for e in pg.errs if 'Failed to load' not in e], pg.errs[:3])
            # a phone that is not connected: words without a name
            async with phone(p, site, connected=False, browser=b, viewport=(844, 390)) as pg:
                await pg.evaluate("localStorage.removeItem('mh.deck'); showTab('games'); openGame('deck'); dkAdd('wreath'); dkAct('dkfinish')"); await pg.wait_for_timeout(600)
                check('not connected: the words are "Merry Christmas!" and the button says Save the picture', await pg.evaluate("document.getElementById('dksig').value === 'Merry Christmas!' && /Save the picture/.test(document.querySelector('[data-act=dkfinsave]').textContent)"))
                a = await pg.evaluate(BOX)
                check('phone held sideways: the whole wall fits', a['z'] == 1, a)
            await b.close()
    finally: site.stop()
    print('RESULT: ' + ('ok' if not FAILS else '%d failed: %s' % (len(FAILS), '; '.join(FAILS))))
asyncio.run(main())
