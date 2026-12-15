"""T36. Snow Fort Fight (v50). Against the Snow Bot: the lobby and the look pickers, the countdown, a throw taking a block
(1 point), a hit on a bare stack (3), flattening the fort (5 more), moving, building, being hit, the clock ending the game.
Then two phones find each other through the family's copy and play over a real WebRTC data channel: what one throws
lands on the other. Prints one line per check and RESULT: ok, or RESULT: n failed."""
import asyncio
from playwright.async_api import async_playwright
from harness import Site, phone, FakeStore

FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)
QUIET = "clearTimeout(FT.bot); FT.botS = FT.botS || { game: FT.t0, pos: 1, up: 0, h: [2, 2, 2], ammo: 5, stun: 0, sc: 0, sees: { pos: 1, h: [2, 2, 2] } };"

async def main():
    site = Site()
    async with async_playwright() as p:
        async with phone(p, site, who='Abby') as pg:
            ev = pg.evaluate
            await ev("showTab('games')"); await pg.wait_for_timeout(500)
            check('the box is on the Play together shelf with its picture', await ev("(function(){var b=document.querySelector('.bx[data-game=fort]');return !!b&&b.closest('.bkc').querySelector('h2').textContent==='Play together'&&b.querySelector('img').naturalWidth===540})()"))
            await ev("document.querySelector('.bx[data-game=fort]').click()"); await pg.wait_for_timeout(700)
            check('the lobby offers everyone but me, and the Snow Bot', await ev("Array.prototype.map.call(document.querySelectorAll('[data-ft=call]'),function(b){return b.textContent}).join()") == 'Nate,Courtenay,Will,Charlie,Vivi,Amy,Grandma,Uncle Dave,Taylor' and await ev("!!document.querySelector('[data-ft=bot]')"))
            await ev("document.querySelector('[data-ft=look][data-k=h][data-v=hat-crown]').click(); document.querySelector('[data-ft=look][data-k=f][data-v=\"2\"]').click(); document.querySelector('[data-ft=look][data-k=m][data-v=blue]').click()"); await pg.wait_for_timeout(200)
            check('picking a face, hat and mittens changes my look and is kept', await ev("JSON.stringify(ftLook())") == '{"f":2,"h":"hat-crown","s":"scarf-plaid","m":"blue"}' and 'face-2' in await ev("document.querySelector('.ft-mebox .ft-a1').src") and await ev("document.querySelectorAll('.ft-mebox .ft-a2').length") == 2)
            check('every lobby picture loaded', await ev("Array.prototype.every.call(document.querySelectorAll('#layer-b img'),function(i){return i.complete&&i.naturalWidth>0})"))
            await ev("document.querySelector('[data-ft=bot]').click()"); await pg.wait_for_timeout(300)
            check('the fight opens with a countdown and nothing can be thrown yet', await ev("document.getElementById('ftg').className") == 'ftg on' and await ev("!FT.live && !ftCan()"))
            await pg.wait_for_timeout(2600); await ev(QUIET); await pg.wait_for_timeout(1500)
            await ev("FT.botS.h=[2,2,2]; FT.botS.pos=1; FT.botS.up=0; FT.botS.stun=0; FT.botS.sc=0; ftBotSt(); FT.me.h=[2,2,2]; FT.me.stun=0; FT.me.ammo=5; FT.me.busy=0; ftDrawMe()"); await pg.wait_for_timeout(100)
            check('Go: the clock runs and their fort is two blocks a stack', await ev("FT.live") and await ev("document.querySelectorAll('#ftwall .ft-col img').length") == 6)
            await ev("document.querySelector('.ft-lane[data-l=\"0\"]').click()"); await pg.wait_for_timeout(120)
            check('a throw uses a snowball and pops me up', await ev("FT.me.ammo") == 4 and await ev("FT.me.up > Date.now()") and await ev("!!document.querySelector('.ft-ball')"))
            await pg.wait_for_timeout(900)
            check('it knocks the top block off the stack I tapped (their right, my left): 1 point', await ev("FT.me.sc") == 1 and await ev("FT.foe.h.join()") == '2,2,1', await ev("[FT.me.sc, FT.foe.h]"))
            await ev("FT.botS.h=[0,0,1]; FT.botS.pos=2; ftBotSt()"); await pg.wait_for_timeout(100)
            check('behind one block their hat shows; the avatar sits behind that stack', (await ev("document.getElementById('ftfoe').style.left")).startswith('16.6'))
            await ev("FT.me.busy=0; document.querySelector('.ft-lane[data-l=\"0\"]').click()"); await pg.wait_for_timeout(900)
            check('the last block down flattens the fort: 1 + 5', await ev("FT.me.sc") == 7, await ev("FT.me.sc"))
            await ev("FT.me.busy=0; document.querySelector('.ft-lane[data-l=\"0\"]').click()"); await pg.wait_for_timeout(900)
            check('with no block in front of them it is a hit: 3', await ev("FT.me.sc") == 10 and await ev("document.getElementById('ftfoe').className.indexOf('hit')>0"), await ev("FT.me.sc"))
            await pg.wait_for_timeout(1900)
            check('a flattened fort comes back one block high', await ev("FT.foe.h.join()") == '1,1,1', await ev("FT.foe.h"))
            await ev("FT.me.busy=0; document.querySelector('.ft-pad[data-l=\"0\"]').click()"); await pg.wait_for_timeout(250)
            check('tapping my own spot moves me there', await ev("FT.me.pos") == 0 and await ev("document.querySelector('.ft-pad.on').getAttribute('data-l')") == '0')
            await ev("document.querySelector('[data-ft=build]').click()"); await pg.wait_for_timeout(200)
            check('building keeps me busy: no throwing meanwhile', await ev("!ftCan()"))
            await pg.wait_for_timeout(1400)
            check('and adds a block where I am', await ev("FT.me.h.join()") == '3,2,2' and await ev("document.querySelector('[data-ft=build]').disabled"))
            await ev("ftRecv({t:'throw', lane:1, id:'a1'})"); await pg.wait_for_timeout(850)
            check('their throw at another stack takes its top block', await ev("FT.me.h.join()") == '3,1,2' and await ev("FT.me.stun") == 0)
            await ev("FT.me.up=Date.now()+2000; ftRecv({t:'throw', lane:0, id:'a2'})"); await pg.wait_for_timeout(850)
            check('caught popping up: splat, stunned, and they score 3 (4 with the block)', await ev("FT.me.stun > Date.now()") and await ev("document.getElementById('ftsplat').className") == 'ft-splat on' and await ev("FT.foe.sc") == 4 and await ev("FT.me.h[0]") == 3, await ev("[FT.foe.sc, FT.me.h]"))
            sz = await ev("Array.prototype.map.call(document.querySelectorAll('#ftg button'),function(b){var r=b.getBoundingClientRect();return Math.round(Math.min(r.width,r.height))})")
            check('every control is at least 44 points', min(sz) >= 44, sz)
            await ev("FT.t0 = Date.now() - 120500"); await pg.wait_for_timeout(900)
            check('time: the winner is named with both scores', 'You win!' in await ev("document.getElementById('ftend').textContent") and await ev("FT.over"))
            await ev("document.querySelector('[data-ft=again]').click()"); await pg.wait_for_timeout(300)
            check('Play again starts a fresh fight', await ev("FT.on && !FT.over && FT.me.sc===0 && !document.getElementById('ftend')"))
            await ev("document.querySelector('[data-ft=quit]').click()"); await pg.wait_for_timeout(200)
            check('leaving goes back to the lobby', await ev("!FT.on && document.getElementById('ftg').className==='ftg' && !!document.querySelector('[data-ft=bot]')"))
            check('no script errors', not pg.errs, pg.errs[:3])
        # ---- two phones, one family copy, a real data channel
        store = FakeStore(); b = await p.chromium.launch()
        async with phone(p, site, store=store, who='Abby', browser=b) as A, phone(p, site, store=store, who='Taylor', browser=b) as T:
            await A.evaluate("set('ftlook',{f:0,h:'hat-santa',s:'scarf-green',m:'green'}); openGame('fort')"); await T.evaluate("set('ftlook',{f:1,h:'hat-beanie',s:'scarf-blue',m:'purple'}); showTab('notes')")
            await A.wait_for_timeout(500)
            await A.evaluate("document.querySelector('[data-ft=call][data-who=Taylor]').click()")
            await A.wait_for_timeout(1500); await T.evaluate("navigator.serviceWorker ? null : null; syncNow()")   # what the push's nudge to an open app does
            ok = False
            for i in range(30):
                await T.wait_for_timeout(500)
                if 'Abby wants a snowball fight' in await T.evaluate("document.getElementById('toast').textContent") and await T.evaluate("!!document.querySelector('#toast.on button')"): ok = True; break
            check('Taylor, on the Notes tab, gets an alert with a Join button (v51)', ok, await T.evaluate("document.getElementById('toast').textContent"))
            await T.evaluate("onShared()"); await T.wait_for_timeout(200)
            check('the alert comes once per challenge', await T.evaluate("Object.keys(FT.alerted).length") == 1)
            pieces = await A.evaluate("Object.keys(S.map).filter(function(k){return k.indexOf('ft:Abby|Taylor:o')===0 && val(k)}).map(function(k){return JSON.stringify(val(k)).length})")
            check('the offer is cut into pieces that fit an entry', len(pieces) >= 2 and max(pieces) <= 1500, pieces)
            if ok:
                await T.evaluate("document.querySelector('#toast.on button').click()")
                on = False
                for i in range(50):
                    await A.wait_for_timeout(500)
                    if await A.evaluate("FT.on && FT.mode==='net'") and await T.evaluate("FT.on && FT.mode==='net'"): on = True; break
                check('they connect and the fight starts on both', on, [await A.evaluate("[FT.net && FT.net.st, FT.on, FT.mode, GAME]"), await T.evaluate("[FT.net && FT.net.st, FT.on, FT.mode, GAME, document.getElementById('toast').textContent, Object.keys(FT.seen)]"), A.errs[:2], T.errs[:2]])
                if on:
                    check('each sees the other\'s look and name', 'face-1' in await A.evaluate("document.querySelector('#ftfoe .ft-a1').src") and 'face-0' in await T.evaluate("document.querySelector('#ftfoe .ft-a1').src") and await A.evaluate("FT.foe.name") == 'Taylor' and await T.evaluate("FT.foe.name") == 'Abby')
                    await A.wait_for_timeout(3000)
                    await T.evaluate("document.querySelector('.ft-pad[data-l=\"2\"]').click()"); await A.wait_for_timeout(400)
                    check('Taylor moves to her right; Abby sees her on the left', await A.evaluate("FT.foe.pos") == 2 and (await A.evaluate("document.getElementById('ftfoe').style.left")).startswith('16.6'))
                    await A.evaluate("FT.me.busy=0; document.querySelector('.ft-lane[data-l=\"2\"]').click()"); await A.wait_for_timeout(1200)
                    check('Abby throws at the stack on her right: Taylor\'s left stack loses a block, Abby scores 1', await T.evaluate("FT.me.h.join()") == '1,2,2' and await A.evaluate("FT.me.sc") == 1 and await T.evaluate("FT.foe.sc") == 1 and await A.evaluate("FT.foe.h.join()") == '1,2,2', [await T.evaluate("FT.me.h"), await A.evaluate("FT.me.sc")])
                    check('the handshake entries are cleared', await A.evaluate("Object.keys(S.map).filter(function(k){return k.indexOf('ft:')===0 && val(k)}).length") == 0)
                    await A.evaluate("FT.t0 = Date.now() - 120500"); await A.wait_for_timeout(1500)
                    check('time is called on both, same scores', 'You win!' in await A.evaluate("(document.getElementById('ftend')||{}).textContent||''") and 'Abby wins!' in await T.evaluate("(document.getElementById('ftend')||{}).textContent||''"))
                    await T.evaluate("document.querySelector('[data-ft=quit]').click()"); await A.wait_for_timeout(1500)
                    check('when one leaves, the other is back in the lobby', await A.evaluate("!FT.on && !FT.net"))
            check('no script errors on either', not A.errs and not T.errs, (A.errs + T.errs)[:3])
        await b.close()
    print('RESULT: ok' if not FAILS else 'RESULT: %d failed' % len(FAILS))

asyncio.run(main())
