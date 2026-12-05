"""T25. The sharing rules from v21, end to end: the app in pretend phones talking to the real worker.js.
First claim wins and the loser is told; a claim is never sent to the list owner's device; a phone's wrong clock
cannot drop or resurrect an edit; a save the store refuses is shown as "Not shared yet"; an idle phone sends and
receives almost nothing; Disconnect takes the family's things off the phone."""
import asyncio, json, time
from playwright.async_api import async_playwright
from harness import Site, RealWorker, real_phone
FAST = "(function () { var d = Date.now.bind(Date); Date.now = function () { return d() + 3 * 3600000; }; })()"
SLOW = "(function () { var d = Date.now.bind(Date); Date.now = function () { return d() - 2 * 3600000; }; })()"
SYNC = "new Promise(function (r) { var go = function () { if (S.busy) setTimeout(go, 60); else syncNow(function () { r(1); }); }; go(); })"
TOAST = "document.getElementById('toast').textContent"
async def main():
    site = Site(); w = RealWorker(); res = []
    def ok(c, m): res.append(bool(c)); print(('ok   ' if c else 'FAIL ') + m)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Amy') as amy, real_phone(b, site, w, who='Will') as will, real_phone(b, site, w, who='Nate') as nate:
                ok(await amy.evaluate("S.v1 === false && S.since > 0"), 'the app talks to the service the new way')
                await amy.evaluate("put('w:itemaaaa01', {o: 'Nate', n: 'Wool socks', u: 'https://shop.example/socks', i: '', x: '', p: 18, a: 'Amy', c: Date.now()}, true)")
                await amy.wait_for_timeout(900); await will.evaluate(SYNC); await nate.evaluate(SYNC)
                ok(await will.evaluate("!!val('w:itemaaaa01')") and await nate.evaluate("!!val('w:itemaaaa01')"), 'what Amy adds to Nate’s list reaches the other phones')
                # --- claims ---
                amy.off['on'] = True
                await amy.evaluate("LV = 'Nate'; showTab('lists'); claimIt('itemaaaa01')"); await amy.wait_for_timeout(3400)
                t1 = await amy.evaluate(TOAST); await amy.wait_for_timeout(1800)
                ok('Marked on this phone' in t1 and 'Not shared yet' in await amy.evaluate("document.getElementById('lists').innerText") and await amy.evaluate("!!document.querySelector('#whobtn use[href=\"#i-warn\"]')"), 'Amy, with no signal, taps “I’m getting this”: she is told it is only on her phone, and the item says “Not shared yet” (%r)' % t1)
                await will.evaluate("LV = 'Nate'; showTab('lists'); claimIt('itemaaaa01')"); await will.wait_for_timeout(1200)
                ok('Nobody else will double up' in await will.evaluate(TOAST), 'Will, online, taps it a moment later and is told it is his')
                amy.off['on'] = False; await amy.evaluate(SYNC); await amy.wait_for_timeout(300)
                t2 = await amy.evaluate(TOAST)
                ok('Will is already getting that one' in t2 and await amy.evaluate("val('c:itemaaaa01').b") == 'Will' and 'Will is getting this' in await amy.evaluate("document.getElementById('lists').innerText") and await amy.evaluate("waitingCount()") == 0, 'when Amy’s phone is back it tells her Will already has it, and shows that (%r)' % t2)
                # --- the list's owner ---
                await nate.evaluate(SYNC)
                ok(await nate.evaluate("val('c:itemaaaa01') === undefined") and 'c:itemaaaa01' not in await nate.evaluate("localStorage.getItem('mh.sync')") and await nate.evaluate("S.needFull") is False, 'Nate’s phone is never sent the claim on his own list (it is not in the phone’s storage either)')
                await amy.evaluate("put('w:itemcccc01', {o: 'Charlie', n: 'Roller skates', u: '', i: '', x: '', p: 0, a: 'Amy', c: Date.now()}, true)"); await amy.wait_for_timeout(700)
                await will.evaluate(SYNC); await will.evaluate("claimIt('itemcccc01')"); await will.wait_for_timeout(900)
                await nate.evaluate(SYNC)
                ok(await nate.evaluate("val('c:itemcccc01') && val('c:itemcccc01').b") == 'Will', 'Nate can see who is getting Charlie’s skates')
                # the only way to change a phone's name is Disconnect, then connect again (the device keeps its own id)
                await nate.evaluate("famDisconnect(); famDisconnect(); S.cfg = {code: 'test code', who: 'Charlie'}; set('cfg', S.cfg); renderWho()")
                await nate.evaluate(SYNC)
                ok(await nate.evaluate("!!val('w:itemcccc01') && val('c:itemcccc01') === undefined && val('c:itemaaaa01') === undefined") and 'c:itemcccc01' not in await nate.evaluate("localStorage.getItem('mh.sync')"), 'someone disconnects that phone and connects it as Charlie: it is sent neither the claim on her list nor the one on Nate’s')
                # --- clocks ---
                async with real_phone(b, site, w, who='Vivi', init=FAST) as vivi, real_phone(b, site, w, who='Courtenay') as court, real_phone(b, site, w, who='Grandma', init=SLOW) as gran:
                    await vivi.evaluate("put('w:itemcccc01', Object.assign({}, val('w:itemcccc01'), {x: 'size 2 PLEASE'}), true)"); await vivi.wait_for_timeout(800)
                    await court.evaluate(SYNC)
                    await court.evaluate("put('w:itemcccc01', Object.assign({}, val('w:itemcccc01'), {x: 'size 3 (Mom checked)'}), true)"); await court.wait_for_timeout(800)
                    w.log(); before = w.stats()['ops']['putState']
                    for i in range(4): await vivi.evaluate(SYNC)
                    st = w.state()['w:itemcccc01'][0]['x']
                    ok(st == 'size 3 (Mom checked)' and await vivi.evaluate("val('w:itemcccc01').x") == 'size 3 (Mom checked)' and w.stats()['ops']['putState'] == before, 'Vivi’s phone runs three hours fast: Courtenay’s later change stands, Vivi’s phone shows it, and her phone’s routine checks save nothing (%r)' % st)
                    await gran.evaluate(SYNC)
                    await gran.evaluate("put('w:itemcccc01', Object.assign({}, val('w:itemcccc01'), {x: 'navy, size 3'}), true)"); await gran.wait_for_timeout(900); await gran.evaluate(SYNC)
                    ok(w.state()['w:itemcccc01'][0]['x'] == 'navy, size 3' and await gran.evaluate("val('w:itemcccc01').x") == 'navy, size 3' and await gran.evaluate("waitingCount() === 0 || !waiting('w:itemcccc01')"), 'Grandma’s phone runs two hours slow: her change is kept, not quietly dropped')
                # --- a save the store refuses ---
                w.ctl(failPut=True)
                await will.evaluate("LV = 'Will'; showTab('lists'); put('w:itemwwww01', {o: 'Will', n: 'Headlamp', u: '', i: '', x: '', p: 0, a: 'Will', c: Date.now()}, true); renderLists()")
                await will.wait_for_timeout(5600)
                who = await will.evaluate("document.getElementById('whobtn').textContent"); txt = await will.evaluate("document.getElementById('lists').innerText")
                await will.evaluate("famSheet()"); stt = await will.evaluate("document.getElementById('fam-st').textContent"); await will.evaluate("closeSheet()")
                ok(await will.evaluate("!!document.querySelector('#whobtn use[href=\"#i-wait\"]')") and 'Not shared yet' in txt and 'Sharing 1 change' in stt and 'w:itemwwww01' not in w.state(), 'the store refuses a save: Will’s phone shows an hourglass, the item says “Not shared yet”, and the status says a change is waiting (%r, %r)' % (who, stt))
                w.ctl(failPut=False); await will.evaluate(SYNC); await will.wait_for_timeout(1300)
                ok('w:itemwwww01' in w.state() and 'Not shared yet' not in await will.evaluate("document.getElementById('lists').innerText") and not await will.evaluate("!!document.querySelector('#whobtn use[href=\"#i-wait\"]')"), 'when the store takes it, the mark goes')
                # --- an idle phone ---
                await amy.evaluate(SYNC); await will.evaluate(SYNC); await nate.evaluate(SYNC)
                await amy.wait_for_timeout(1500); w.log(); before = w.stats()['ops']['putState']
                for i in range(4):
                    for ph in (amy, will, nate): await ph.evaluate(SYNC)
                lg = [x for x in w.log() if x['url'] == '/sync']
                up = max(x['inBytes'] for x in lg); down = max(x['outBytes'] for x in lg)
                ok(w.stats()['ops']['putState'] == before and up < 400 and len(lg) == 12, 'twelve routine checks with nothing changed: no saves; the most a phone sent was %d bytes and the most it got back was %d (the whole copy is %d)' % (up, down, w.stats()['stateBytes']))
                ok(down < 1800, 'a routine check brings back only the last few seconds’ changes, not the whole copy (%d bytes)' % down)
                # --- disconnect ---
                await will.evaluate("famDisconnect(); famDisconnect()")
                ls = await will.evaluate("JSON.stringify(Object.keys(localStorage))")
                ok(all(k not in ls for k in ('mh.sync', 'mh.pend', 'mh.cfg', 'mh.since')), 'Disconnect takes the family’s lists and claims off the phone')
                # --- a phone coming from the older way, with something it had not sent yet ---
                old = {'w:itemoooo01': [{'o': 'Abby', 'n': 'Tea kettle', 'u': '', 'a': 'Abby'}, int(time.time() * 1000) - 5000]}
                async with real_phone(b, site, w, who='Abby', local=old, extra={'mh.last': str(int(time.time() * 1000) - 60000)}) as abby:
                    await abby.evaluate(SYNC)
                    ok('w:itemoooo01' in w.state() and await abby.evaluate("!!val('w:itemaaaa01') && !!val('w:itemoooo01')"), 'a phone updating from the older app sends what it had not shared yet, and gets the family’s copy')
                errs = [e for ph in (amy, will, nate) for e in ph.errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
                ok(not errs, 'no script errors (%s)' % errs[:3])
            await b.close()
    finally:
        w.stop(); site.stop()
    print('RESULT:', 'ok' if all(res) else 'NOT OK (%d of %d failed)' % (res.count(False), len(res)))
asyncio.run(main())
