"""T35. Build a Snowman (v49): the box on the shelf, rolling a ball by circling a finger (it grows, too little spinning
is refused), three balls stack and fit under the top of the picture, things from the trays land on him, tilt, the scene
switch, the design surviving a reload, Deck the Wall left alone, and the finished picture with its name tag.
Prints one line per check and RESULT: ok, or RESULT: n failed."""
import asyncio, math
from playwright.async_api import async_playwright
from harness import Site, phone

FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)

async def spin(pg, turns, r=70):
    b = await pg.evaluate("(function(){var r=document.getElementById('snrollc').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
    await pg.mouse.move(b[0] + r, b[1]); await pg.mouse.down()
    for i in range(1, int(turns * 24) + 1):
        a = i * 2 * math.pi / 24
        await pg.mouse.move(b[0] + r * math.cos(a), b[1] + r * math.sin(a))
    await pg.mouse.up()
async def roll(pg, turns):
    await pg.evaluate("document.querySelector('[data-act=snroll]').click()"); await pg.wait_for_timeout(150)
    await spin(pg, turns)
    await pg.evaluate("document.querySelector('[data-act=snrollok]').click()"); await pg.wait_for_timeout(150)

async def main():
    site = Site()
    async with async_playwright() as p:
        for vp in [(390, 844), (1180, 820)]:
            tag = '%dx%d: ' % vp
            async with phone(p, site, who='Amy', viewport=vp) as pg:
                ev = pg.evaluate
                await ev("showTab('games')"); await pg.wait_for_timeout(500)
                check(tag + 'the box is on the shelf with its picture', await ev("(function(){var b=document.querySelector('.bx[data-game=snow]');return !!b&&b.querySelector('img').naturalWidth===540})()"))
                check(tag + 'every thing has its picture size on file', await ev("SNOW_ITEMS.every(function(x){return SN_AR[x[0]]>0})"))
                await ev("document.querySelector('.bx[data-game=snow]').click()"); await pg.wait_for_timeout(1000)
                check(tag + 'it opens in the yard, on the Snowballs tray', await ev("DK.open && DK.m==='snow' && document.querySelector('.dkbar b').textContent") == 'Build a Snowman' and await ev("!!document.querySelector('[data-act=snroll]')"))
                check(tag + 'no Cozy lights button here', await ev("!document.querySelector('[data-act=dkcozy]')"))
                await ev("document.querySelector('[data-act=snroll]').click()"); await pg.wait_for_timeout(150)
                s0 = await ev("document.getElementById('snrollc').getBoundingClientRect().width")
                await spin(pg, 0.2)
                await ev("document.querySelector('[data-act=snrollok]').click()"); await pg.wait_for_timeout(100)
                check(tag + 'a ball barely spun is not kept', await ev("!!DK.roll && DK.items.length===0"))
                await spin(pg, 2)
                s1 = await ev("document.getElementById('snrollc').getBoundingClientRect().width")
                check(tag + 'spinning a finger round it makes it grow', s1 > s0 * 1.3, [round(s0), round(s1)])
                await spin(pg, 4)
                await ev("document.querySelector('[data-act=snrollok]').click()"); await pg.wait_for_timeout(150)
                b1 = await ev("DK.items[0]")
                check(tag + 'the first ball rests on the snow at full size', len(await ev("DK.items")) == 1 and abs(b1['w'] - .17) < .003 and .6 < b1['y'] < .8, b1)
                await roll(pg, 6); await roll(pg, 6)
                balls = await ev("snBalls().map(function(x){return [x.w, x.y, x.y - snHalf(x), x.x]})")
                check(tag + 'three balls, each smaller, stacked on one line', len(balls) == 3 and balls[0][0] < balls[1][0] < balls[2][0] and len(set(round(b[3], 4) for b in balls)) == 1, balls)
                check(tag + 'the head leaves room for a hat', balls[0][2] > .12, balls[0][2])
                check(tag + 'after the third ball the tray turns to Faces', await ev("DK.group") == 'Faces')
                for it in ['eyes-coal', 'nose-carrot', 'mouth-coal', 'hat-bobble', 'scarf-plaid', 'arm-stick', 'arm-mitten', 'buttons-coal', 'dog']:
                    await ev("document.querySelector('[data-dkg=\"' + dkItem('%s')[2] + '\"]').click(); document.querySelector('[data-dkadd=%s]').click()" % (it, it))
                await pg.wait_for_timeout(300)
                g = await ev("(function(){var o={},b=snBalls();DK.items.forEach(function(x){o[x.id]=x});return {eyes:o['eyes-coal'].y<o['nose-carrot'].y&&o['nose-carrot'].y<o['mouth-coal'].y, onhead:Math.abs(o['eyes-coal'].y-b[0].y)<snHalf(b[0]), hat:o['hat-bobble'].y<b[0].y-snHalf(b[0])*.5 && o['hat-bobble'].y-snHalf(o['hat-bobble'])>0, scarf:o['scarf-plaid'].y>b[0].y, arms:o['arm-stick'].x>b[1].x&&o['arm-mitten'].x<b[1].x&&o['arm-mitten'].f===true, dog:Math.abs(o['dog'].y+snHalf(o['dog'])-(b[2].y+snHalf(b[2])))<.02, front:DK.items.slice(0,3).every(snIsBall)}})()")
                check(tag + 'face, hat, scarf, arms and dog land where they belong', all(g.values()), g)
                check(tag + 'all on the screen', await ev("Array.prototype.every.call(document.querySelectorAll('.dki'),function(e){return e.naturalWidth>0})"))
                # v52: the stuck piece. Pick the eyes by touching them: the same picture must still be under the finger
                pick = await ev("""(function(){
                  DK.sel=-1; dkRender();
                  var i=DK.items.findIndex(function(x){return x.id==='eyes-coal'}), el=document.querySelector('[data-dki="'+i+'"]'), r=el.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2;
                  function pe(t,id,x,y,prim){ (t==='pointerdown'?el:document).dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:id,isPrimary:prim,clientX:x,clientY:y,pointerType:'touch'})); }
                  pe('pointerdown',41,cx,cy,true);
                  var same=document.querySelector('[data-dki="'+i+'"]')===el && el.isConnected;
                  /* an iPhone that never says the finger lifted: no pointerup for 41. Then a fresh touch drags. */
                  var x0=DK.items[i].x, y0=DK.items[i].y;
                  pe('pointerdown',42,cx,cy,true); pe('pointermove',42,cx+40,cy+30,true); pe('pointerup',42,cx+40,cy+30,true);
                  return [same, DK.items[i].x>x0, DK.items[i].y>y0, Object.keys(DKP).length, DK.drag===null, i];
                })()""")
                check(tag + 'touching a piece keeps the same picture under the finger (v52)', pick[0], pick)
                check(tag + 'after a finger the phone never reported lifting, the next touch still drags (v52)', pick[1] and pick[2] and pick[3] == 0 and pick[4], pick)
                await ev("DKP={}; DK.drag=null; DKP[77]={x:1,y:1}; window.dispatchEvent(new TouchEvent('touchend',{touches:[]}))")
                check(tag + 'a screen with no fingers on it holds nothing (v52)', await ev("Object.keys(DKP).length===0"))
                bar = await ev("""(function(){ dkSel(DK.items.findIndex(function(x){return x.id==='eyes-coal'})); var w=innerWidth, out=[]; ['dkdel','dkdone','dkflip','dkcopy'].forEach(function(a){ var b=document.querySelector('#dkedit [data-act='+a+']'), r=b.getBoundingClientRect(); out.push(r.right<=w+1 && r.left>=0 && r.height>=40); }); return out; })()""")
                check(tag + 'Remove, Done, Flip and Copy are all on the screen (v52)', all(bar), bar)
                await ev("document.querySelector('#dkedit [data-act=dkdel]').click()"); await pg.wait_for_timeout(100)
                check(tag + 'Remove takes the eyes off', await ev("!DK.items.some(function(x){return x.id==='eyes-coal'})"))
                await ev("dkAdd('eyes-coal')"); await pg.wait_for_timeout(100)
                await ev("dkSel(DK.items.length-1)"); await pg.wait_for_timeout(100)
                await ev("(function(){var t=document.getElementById('dktilt');t.value=30;t.dispatchEvent(new Event('input',{bubbles:true}))})()")
                check(tag + 'Tilt turns the picked thing', 'rotate(30deg)' in await ev("document.querySelector('.dki.sel').getAttribute('style')"))
                await ev("dkAct('dkdone'); document.querySelector('[data-act=dkwall]').click()"); await pg.wait_for_timeout(700)
                check(tag + 'Scene switches to the morning yard', await ev("DK.wall") == 'morning' and 'bg-morning' in await ev("document.getElementById('dkbg').src") and await ev("!document.querySelector('.dkroom.sn-dim')"))
                n = await ev("DK.items.length")
                await pg.reload(); await pg.wait_for_timeout(1200)
                await ev("openGame('deck')"); await pg.wait_for_timeout(600)
                check(tag + 'Deck the Wall still opens as itself, empty', await ev("DK.m==='deck' && DK.items.length===0 && document.querySelector('.dkbar b').textContent==='Deck the Wall' && !!document.querySelector('[data-act=dkcozy]') && !document.getElementById('dktilt')"))
                await ev("deckClose(); openGame('snow')"); await pg.wait_for_timeout(900)
                check(tag + 'the snowman is still there after a reload', await ev("DK.items.length") == n and await ev("DK.wall") == 'morning')
                await ev("document.querySelector('[data-act=dkfinish]').click()"); await pg.wait_for_timeout(1500)
                check(tag + 'Finish asks for a name tag, starting with whose he is', await ev("document.querySelector('.dkfin-c h2').textContent") == 'Name your snowman' and await ev("document.getElementById('dksig').value") == 'Amy’s snowman')
                px = await ev("dkCompose(1280).then(function(c){var g=c.getContext('2d'),b=snBalls()[1],d=g.getImageData(Math.round((b.x-b.w*.3)*c.width),Math.round(b.y*c.height),1,1).data;return [c.width,c.height,d[0],d[1],d[2]]})")
                check(tag + 'the finished picture is 1280 wide with the snowman painted in', px[0] == 1280 and px[1] == 720 and min(px[2:]) > 150, px)
                check(tag + 'no script errors', not pg.errs, pg.errs[:3])
    print('RESULT: ok' if not FAILS else 'RESULT: %d failed' % len(FAILS))

asyncio.run(main())
