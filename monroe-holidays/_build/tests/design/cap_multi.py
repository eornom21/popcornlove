"""Overlays, games and the playful layer at the other sizes (small iPhone, iPad portrait, iPad landscape); also at phone size for the playful parts I have not shot myself."""
import asyncio, json, sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, filled_state, album_items, e

async def go(s):
    p = s.page
    W, H = s.v['w'], s.v['h']
    st = filled_state()
    # first run: sheet + lock
    await s.seed(connected=False, cottage_on=False)
    await p.click('#whobtn'); await s.wait(500); await s.shot('M01-family-sheet-new')
    await s.ev("closeSheet()")
    # connected
    await s.seed(connected=True, state=st, album=album_items(11))
    await s.ev("showTab('lists')"); await s.wait(400)
    await p.click('[data-act=additem]'); await s.wait(500); await s.shot('M02-add-sheet')
    await s.ev("closeSheet()")
    await p.click('[data-lv="Courtenay"]'); await s.wait(300); await s.ev("window.scrollTo(0, 300)"); await s.wait(200); await s.shot('M03-list-scrolled')
    await s.ev("window.scrollTo(0,0); showTab('games')"); await s.wait(300)
    await s.ev("openGame('bd')"); await s.wait(600); await s.shot('M10-bd-start'); await s.ev("closeLayer()")
    await s.ev("openGame('ff')"); await s.wait(500); await s.shot('M11-ff-menu'); await s.ev("closeLayer()")
    await s.ev("openGame('triv')"); await s.wait(400); await p.click('[data-tvgo="all"]'); await s.wait(300); await s.shot('M12-triv-question'); await s.ev("closeLayer()")
    await s.ev("openGame('rank')"); await s.wait(500); await s.shot('M13-rank'); await s.ev("closeLayer()")
    await s.ev("openGame('emoji')"); await s.wait(400); await s.shot('M14-emoji'); await s.ev("closeLayer()")
    await s.ev("openGame('char')"); await s.wait(400); await p.click('[data-chdeck="act"]'); await s.wait(300); await s.shot('M15-char-card'); await s.ev("closeLayer()")
    # drawing
    await s.ev("openGame('draw')"); await s.wait(400); await s.shot('M16-draw-menu')
    await p.click('[data-act=drawopen]'); await s.wait(400)
    await p.mouse.move(W * .3, H * .4); await p.mouse.down()
    for i in range(40): await p.mouse.move(W * .3 + i * (W * .01), H * .4 + (i % 10) * 8)
    await p.mouse.up(); await s.wait(200); await s.shot('M17-draw-canvas')
    await s.ev("drawClose(); closeLayer()")
    # deck
    await s.ev("openGame('deck')"); await s.wait(1500)
    await s.ev("dkAdd('garland'); dkAdd('stocking-red'); dkAdd('stocking-plaid'); dkAdd('tree'); dkAdd('wreath'); DK.items[0].x=.5; DK.items[0].y=.4; DK.items[1].x=.42; DK.items[1].y=.5; DK.items[2].x=.58; DK.items[2].y=.5; DK.items[3].x=.16; DK.items[3].y=.62; DK.items[4].x=.5; DK.items[4].y=.2; DK.sel=4; dkSave(); dkRender()")
    await s.wait(1200); await s.shot('M18-deck-selected')
    await s.ev("DK.items=[]; DK.sel=-1; dkSave(); deckClose()")
    # tree / scanner / snowball / splat
    await s.ev("openGame('tree')"); await s.wait(1500); await s.shot('M20-tree')
    await s.ev("document.getElementById('layer-b').scrollTop = 9999"); await s.wait(300); await s.shot('M21-tree-bottom'); await s.ev("closeLayer()")
    await s.ev("openGame('nn')"); await s.wait(1300); await s.shot('M22-nn')
    await s.ev("NN.who='Nate'; NN.st='done'; nnCard({v:0,b:57,r:3,f:2,no:48213})"); await s.wait(1400); await s.shot('M23-nn-card')
    await s.ev("closeLayer()")
    await s.ev("showTab('home'); openGame('sb')"); await s.wait(700); await s.shot('M24-sb-sheet'); await s.ev("closeSheet()")
    await s.ev("sbSplat({from:'Vivi', n:2, all:4})"); await s.wait(1500); await s.shot('M25-splat'); await s.ev("sbWipe()"); await s.wait(700)
    # peekers, joke, snow, blizzard, toast
    await s.ev("pkShow('deer','l')"); await s.wait(1500); await s.shot('M30-deer'); await s.ev("pkGone()")
    await s.ev("pkShow('snow','r')"); await s.wait(1500); await s.shot('M31-snowman'); await s.ev("pkGone()")
    await s.ev("jokeGo()"); await s.wait(2300); await s.shot('M32-joke'); await s.ev("document.getElementById('joke').className='joke'")
    await s.ev("snowToggle()"); await s.wait(5000)
    await s.ev("for (let i=0;i<FX.pile.length;i++) FX.pile[i]=6+7*Math.abs(Math.sin(i*0.13))+3*Math.sin(i*0.5)"); await s.wait(1200); await s.shot('M33-snow')
    await s.ev("blizzard()"); await s.wait(2600); await s.shot('M34-blizzard')
    await s.ev("snowToggle()")
    await s.ev("showTab('photos')"); await s.wait(1300); await p.click('[data-albv="1"]'); await s.wait(900); await s.shot('M40-viewer')

asyncio.run(run(go, vps=sys.argv[1:] or ['se', 'ipadp', 'ipadl']))
