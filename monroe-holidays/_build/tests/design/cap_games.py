"""Every game's first screen and its main states. Phone-size by default."""
import asyncio, json, sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, filled_state, album_items, e, VPS

async def go(s):
    p = s.page
    W, H = s.v['w'], s.v['h']
    # ---------- not connected: what each game looks like before the family code ----------
    await s.seed(connected=False)
    await s.ev("showTab('games')"); await s.wait(300)
    for g in ['bd', 'rank', 'tree', 'nn', 'sb']:
        await s.ev("openGame('%s')" % g); await s.wait(900); await s.shot('G0-%s-notconnected' % g)
        await s.ev("closeLayer(); closeSheet()"); await s.wait(200)

    # ---------- connected ----------
    st = filled_state()
    await s.seed(connected=True, state=st, album=album_items(5))
    await s.ev("showTab('games')"); await s.wait(300)

    # Balderdash: start, host write, host vote, reveal
    await s.ev("openGame('bd')"); await s.wait(700); await s.shot('G1-bd-start');
    await s.ev("document.getElementById('layer-b').scrollTop = 9999"); await s.wait(200); await s.shot('G1-bd-start-bottom')
    await p.click('[data-act=bdstart]'); await s.wait(700)
    # add fakes from others
    r = await s.ev("bdCur().r")
    await s.ev("put('bd:%s:f:Amy', 'A Swedish candle that only burns when everyone at the table is quiet.'); put('bd:%s:f:Will', 'The last cookie on the plate, which nobody is allowed to take.'); put('bd:%s:f:Courtenay', 'A goat-shaped bread that Finnish kids leave out for the mail carrier.'); bdRender()" % (r, r, r))
    await s.wait(400); await s.shot('G2-bd-host-write')
    await p.click('[data-act=bdvote]'); await s.wait(600); await s.shot('G3-bd-host-vote'); await s.shot('G3-bd-host-vote-full', full=False)
    await s.ev("document.getElementById('layer-b').scrollTop = 9999"); await s.wait(200); await s.shot('G3-bd-host-vote-bottom')
    await s.ev("put('bd:%s:v:Amy', 'real'); put('bd:%s:v:Will', 'Amy'); put('bd:%s:v:Courtenay', 'Will'); bdRender()" % (r, r, r))
    await p.click('[data-act=bdreveal]'); await s.wait(600); await s.ev("document.getElementById('layer-b').scrollTop = 0"); await s.shot('G4-bd-reveal')
    await s.ev("document.getElementById('layer-b').scrollTop = 9999"); await s.wait(200); await s.shot('G4-bd-reveal-bottom')
    await s.ev("closeLayer()"); await s.wait(300)
    await s.shot('G5-games-live-banner')
    await s.ev("showTab('home')"); await s.wait(300); await s.ev("window.scrollTo(0, 99999)"); await s.wait(300); await s.shot('G5-home-live-banner')
    await s.ev("showTab('games')")

    # Balderdash as a player (someone else reads)
    await s.ev("put('bd:cur', {r:'rx1', i: 4, h:'Courtenay', st:'write', g: bdGameId()}); put('bd:rx1:x', {i:4, h:'Courtenay', g: bdGameId()}); openGame('bd')")
    await s.wait(700); await s.shot('G6-bd-player-write')
    await s.ev("put('bd:rx1:f:Amy', 'A Norwegian sled race run entirely in pyjamas.'); put('bd:rx1:f:Nate', 'A fish soup served cold on Boxing Day.'); put('bd:rx1:f:Will', 'A knitted hat with a hidden pocket for nuts.'); put('bd:cur', {r:'rx1', i: 4, h:'Courtenay', st:'vote', g: bdGameId()}); bdRender()")
    await s.wait(500); await s.shot('G7-bd-player-vote')
    await s.ev("closeLayer()")
    # paper version
    await s.ev("openGame('bd'); bdPaperStart()"); await s.wait(400); await s.shot('G8-bd-paper')
    await s.ev("closeLayer()")

    # Forehead Frenzy
    await s.ev("openGame('ff')"); await s.wait(500); await s.shot('G10-ff-menu')
    await s.ev("document.getElementById('layer-b').scrollTop = 9999"); await s.wait(200); await s.shot('G10-ff-menu-bottom')
    await p.click('[data-ffdeck="movies"]'); await s.wait(700); await s.shot('G11-ff-getready-portrait')
    await p.set_viewport_size({'width': H, 'height': W}); await s.wait(300); await s.shot('G11-ff-getready-landscape')
    await s.wait(4300); await s.shot('G12-ff-play-landscape')
    await p.mouse.click(H * 0.8, W / 2); await s.wait(250); await s.shot('G13-ff-gotit')
    await s.wait(800)
    await p.mouse.click(H * 0.2, W / 2); await s.wait(250); await s.shot('G14-ff-pass')
    await p.set_viewport_size({'width': W, 'height': H}); await s.wait(900); await s.shot('G15-ff-play-portrait')
    await s.ev("FF.got=['Elf','Home Alone','Klaus','Frozen','The Grinch','Die Hard','Scrooged','Noelle']; FF.pass=['Fred Claus','The Holiday']; ffDone()"); await s.wait(500); await s.shot('G16-ff-done')
    await s.ev("closeLayer()")

    # Trivia
    await s.ev("openGame('triv')"); await s.wait(500); await s.shot('G20-triv-menu')
    await p.click('[data-tvgo="all"]'); await s.wait(400); await s.shot('G21-triv-question')
    await p.click('[data-tva="2"]'); await s.wait(400); await s.shot('G22-triv-answered')
    await s.ev("TV.score = 9; TV.n = 10; tvShow()"); await s.wait(400); await s.shot('G23-triv-done')
    await s.ev("closeLayer()")

    # Sketch-Off
    await s.ev("openGame('draw')"); await s.wait(500); await s.shot('G30-draw-menu')
    await p.click('[data-act=wordcard]'); await s.wait(400); await s.shot('G31-draw-word-hidden')
    box = await s.ev("(() => { const r = document.querySelector('[data-hold]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
    await p.mouse.move(box[0], box[1]); await p.mouse.down(); await s.wait(300); await s.shot('G32-draw-word-shown'); await p.mouse.up()
    await s.ev("drawMenu()"); await p.click('[data-act=drawopen]'); await s.wait(400)
    await p.mouse.move(W * .3, H * .35); await p.mouse.down()
    for i in range(40): await p.mouse.move(W * .3 + i * (W * .01), H * .35 + (i % 10) * 6)
    await p.mouse.up(); await s.wait(200); await s.shot('G33-draw-canvas')
    await s.ev("drawClose(); closeLayer()")

    # Charades
    await s.ev("openGame('char')"); await s.wait(500); await s.shot('G40-char-menu')
    await p.click('[data-chdeck="act"]'); await s.wait(400); await s.shot('G41-char-card')
    await s.ev("closeLayer()")

    # Emoji guess
    await s.ev("openGame('emoji')"); await s.wait(500); await s.shot('G50-emoji')
    await p.click('[data-act=emshow]'); await s.wait(300); await s.shot('G51-emoji-answer')
    await s.ev("closeLayer()")

    # Family Favorites
    await s.ev("openGame('rank')"); await s.wait(600); await s.shot('G60-rank-mine')
    await s.ev("document.getElementById('layer-b').scrollTop = 420"); await s.wait(200); await s.shot('G61-rank-mine-scrolled')
    await s.ev("document.getElementById('layer-b').scrollTop = 0; rkAct('view','all')"); await s.wait(300); await s.shot('G62-rank-family')
    await s.ev("rkAct('kind','s'); rkAct('view','mine')"); await s.wait(300); await s.shot('G63-rank-songs-mine')
    await s.ev("closeLayer()")

    # Deck the Wall: empty, with things, selected, cozy; then landscape
    await s.ev("openGame('deck')"); await s.wait(1500); await s.shot('G70-deck-empty')
    await s.ev("dkAdd('garland'); dkAdd('stocking-red'); dkAdd('stocking-plaid'); dkAdd('tree'); dkAdd('wreath'); DK.items[0].x=.5; DK.items[0].y=.4; DK.items[1].x=.42; DK.items[1].y=.5; DK.items[2].x=.58; DK.items[2].y=.5; DK.items[3].x=.16; DK.items[3].y=.62; DK.items[4].x=.5; DK.items[4].y=.2; DK.sel=4; dkSave(); dkRender()")
    await s.wait(1200); await s.shot('G71-deck-selected')
    await s.ev("dkAct('dkdone'); dkAct('dkcozy')"); await s.wait(900); await s.shot('G72-deck-cozy')
    await p.set_viewport_size({'width': H, 'height': W}); await s.wait(900); await s.shot('G73-deck-landscape')
    await s.ev("DK.sel=1; dkRender()"); await s.wait(400); await s.shot('G74-deck-landscape-selected')
    await p.set_viewport_size({'width': W, 'height': H}); await s.wait(500)
    await s.ev("dkAct('dkcozy'); deckClose()")

asyncio.run(run(go, vps=sys.argv[1:] or ['iphone']))
