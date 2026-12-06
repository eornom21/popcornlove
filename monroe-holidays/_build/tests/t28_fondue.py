"""T28. Fondue night (v31): the button on the schedule row and on the kids' card, the three pots, and the family's
ideas going through the REAL worker.js from one phone to another (add, a repeat, taking one off, who may take off whose).
Also where the lights tour sits in the schedule. Prints one line per check and RESULT: ok, or RESULT: n failed."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import Site, RealWorker, real_phone

FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)
ADD = """(a) => { document.getElementById('fd-n').value = a[0]; if (a[1]) document.querySelector('[data-fdpot="' + a[1] + '"]').click(); document.querySelector('[data-act=fdadd]').click(); }"""
IDEAS = "Array.prototype.map.call(document.querySelectorAll('#fdu-sug .fdu-sl li'), function (l) { return [l.querySelector('b').textContent, l.querySelector('small').textContent, !!l.querySelector('.fdu-x')]; })"

async def main():
    site = Site(); w = RealWorker()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Amy') as amy, real_phone(b, site, w, who='Will') as will, real_phone(b, site, w, who='Nate') as nate, real_phone(b, site, w, who='Vivi') as vivi:
                ev = amy.evaluate
                order = await ev("EVENTS.map(function (e) { return e.id + ' ' + e.d + ' ' + e.t; })")
                check('the lights tour is Dec 22 at 7:00 PM, right after Uncle Dave\'s', order[1:3] == ['dave 2026-12-22 5:00 PM', 'lights 2026-12-22 7:00 PM'], order)
                check('the schedule runs in time order', await ev("EVENTS.every(function (e, i) { return !i || EVENTS[i - 1].d <= e.d; })"))
                check('every event has its kids\' lines and recordings', await ev("EVENTS.every(function (e) { return KID_EV[e.id] && KID_SAY['e-' + e.id + '-v'] && KID_SAY['e-' + e.id + '-c']; })"))
                check('only the fondue row has the dippers button, 44 points tall', await ev("(function () { var bs = document.querySelectorAll('#sched [data-act=fondue]'); return bs.length === 1 && bs[0].closest('li').textContent.indexOf('Fondue') >= 0 && bs[0].getBoundingClientRect().height >= 44; })()"))
                await ev("document.querySelector('#sched [data-act=fondue]').click()"); await amy.wait_for_timeout(350)
                pots = await ev("Array.prototype.map.call(document.querySelectorAll('#sheet-c .fdu-pot'), function (x) { return [x.querySelector('h3').textContent.trim(), Array.prototype.map.call(x.querySelectorAll('li'), function (l) { return l.textContent; })]; })")
                check('the sheet opens with three pots: cheese, butter, chocolate', [x[0].split(' ', 1)[1] for x in pots] == ['Cheese', 'Melted butter', 'Chocolate'], pots)
                flat = {x[0].split(' ', 1)[1]: x[1] for x in pots}
                check('cheese has what Nate listed', flat.get('Cheese') == ['Pretzels', 'Bread', 'Broccoli', 'Cauliflower', 'Red potato wedges'], flat.get('Cheese'))
                check('butter has what Nate listed', flat.get('Melted butter') == ['Shrimp', 'King crab legs', 'Lobster bites', 'Bread'], flat.get('Melted butter'))
                check('chocolate has what Nate listed', flat.get('Chocolate') == ['Bananas', 'Strawberries', 'Angel food cake', 'Brownies', 'Cookies', 'Marshmallows', 'Salami'], flat.get('Chocolate'))
                check('no ideas yet, and it says so', 'No ideas yet' in await ev("document.getElementById('fdu-sug').textContent"))
                await amy.evaluate(ADD, ['Pineapple', '']); await amy.wait_for_timeout(150)
                check('an idea with no pot picked is not added', await ev("fdIdeas().length") == 0 and 'pot' in await ev("document.getElementById('toast').textContent"))
                await amy.evaluate(ADD, ['', 'co']); await amy.wait_for_timeout(150)
                check('an empty idea is not added', await ev("fdIdeas().length") == 0)
                await amy.evaluate(ADD, ['  Pineapple  ', '']); await amy.wait_for_timeout(300)   # the chocolate chip is still picked
                check('Amy adds pineapple for the chocolate', await ev(IDEAS) == [['Pineapple', 'For the chocolate · Amy', True]], await ev(IDEAS))
                check('the box is emptied and no pot stays picked', await ev("document.getElementById('fd-n').value === '' && !document.querySelector('#fd-pots .chip.on')"))
                await amy.evaluate(ADD, ['pine apple', 'co']); await amy.wait_for_timeout(150)
                check('the same idea for the same pot is not added twice', await ev("fdIdeas().length") == 1)
                await amy.evaluate(ADD, ['marshmallows', ''])   # chocolate is still picked from the try before; await amy.wait_for_timeout(150)
                check('something already on the menu is not added', await ev("fdIdeas().length") == 1 and 'already on the menu' in await ev("document.getElementById('toast').textContent"))
                await amy.evaluate(ADD, ['<img src=x onerror=window.__x=1>', 'ch']); await amy.wait_for_timeout(300)
                check('markup typed as an idea shows as plain words', await ev("!window.__x && !document.querySelector('#fdu-sug img') && fdIdeas().length === 2"))
                # another phone
                await will.evaluate("document.querySelector('#sched [data-act=fondue]').click()")
                await will.evaluate("syncNow()"); await will.wait_for_timeout(1500)
                wi = await will.evaluate(IDEAS)
                check('Will sees Amy\'s ideas, with no button to take them off', len(wi) == 2 and wi[0][:2] == ['Pineapple', 'For the chocolate · Amy'] and not wi[0][2] and not wi[1][2], wi)
                await will.evaluate("document.getElementById('fd-n').focus()")
                await will.evaluate(ADD, ['Steak bites', 'bu']); await will.wait_for_timeout(1200)
                await amy.evaluate("syncNow()"); await amy.wait_for_timeout(1500)
                ai = await ev(IDEAS)
                check('Will\'s idea reaches Amy\'s open sheet', len(ai) == 3 and ai[2][:2] == ['Steak bites', 'For the butter · Will'] and not ai[2][2], ai)
                # Nate may take anyone's off
                await nate.evaluate("syncNow()"); await nate.wait_for_timeout(1500)
                await nate.evaluate("document.querySelector('#sched [data-act=fondue]').click()"); await nate.wait_for_timeout(300)
                ni = await nate.evaluate(IDEAS)
                check('Nate can take off anyone\'s idea', len(ni) == 3 and all(x[2] for x in ni), ni)
                await nate.evaluate("document.querySelectorAll('#fdu-sug .fdu-x')[1].click()"); await nate.wait_for_timeout(1200)
                await amy.evaluate("syncNow()"); await amy.wait_for_timeout(1500)
                check('and it leaves everyone\'s list', [x[0] for x in await ev(IDEAS)] == ['Pineapple', 'Steak bites'], await ev(IDEAS))
                st = w.state()
                keys = [k for k in st if k.startswith('fd:')]
                check('the family\'s copy holds the ideas as fd: entries', len(keys) == 3 and sum(1 for k in keys if st[k][0]) == 2, keys)
                # the kids' card
                await vivi.wait_for_timeout(300)
                check('Vivi\'s fondue card has its own button', await vivi.evaluate("(function () { var b = document.querySelector('#kidhome [data-act=fondue]'); return !!b && b.textContent === 'What can I dip?' && b.getBoundingClientRect().height >= 44 && document.querySelectorAll('#kidhome [data-act=fondue]').length === 1; })()"))
                await vivi.evaluate("document.querySelector('#kidhome [data-act=fondue]').click()"); await vivi.wait_for_timeout(300)
                check('and it opens the same sheet', await vivi.evaluate("document.querySelectorAll('#sheet-c .fdu-pot').length") == 3)
                check('her recordings still match the words on her page', await vivi.evaluate("Array.prototype.every.call(document.querySelectorAll('#kidhome [data-say]'), function (x) { return !!kzClip(x.getAttribute('data-say'), x.getAttribute('data-sayt')); })"))
                for nm, pg in (('Amy', amy), ('Will', will), ('Nate', nate), ('Vivi', vivi)):
                    check('no script errors on %s\'s phone' % nm, not [e for e in pg.errs if 'Failed to load' not in e], pg.errs[:3])
            async with real_phone(b, site, w, connected=False) as pg:
                await pg.evaluate("document.querySelector('#sched [data-act=fondue]').click()"); await pg.wait_for_timeout(300)
                check('a phone that is not connected sees the menu, no ideas and no box, and is asked to connect', await pg.evaluate("document.querySelectorAll('#sheet-c .fdu-pot').length === 3 && !document.getElementById('fd-n') && !document.querySelector('#fdu-sug .fdu-sl') && !!document.querySelector('#fdu-sug [data-act=family]')"))
            await b.close()
    finally: site.stop(); w.stop()
    print('RESULT: ' + ('ok' if not FAILS else '%d failed: %s' % (len(FAILS), '; '.join(FAILS))))
asyncio.run(main())
