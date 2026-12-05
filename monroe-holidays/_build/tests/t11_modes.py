"""T11. Walk through every feature in three situations and collect script errors:
 A not connected to family sharing; B connected but the family store cannot be reached; C connected, store answering."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
STEPS = [
 ('tabs', "['lists','games','photos','santa','home'].forEach(showTab)"),
 ('cottage taps', "['win','lamp','tree','chim','chim','chim'].forEach(cotTap)"),
 ('joke x3', "jokeGo(); jokeGo(); jokeGo()"),
 ('snow on, blizzard, off', "snowToggle(); blizzard(); snowToggle()"),
 ('peekers', "PK.on=1; pkShow('deer','l'); setTimeout(pkTap, 900); setTimeout(pkGone, 1500)"),
 ('snowball sheet + throw', "openGame('sb'); sbThrow('Vivi'); closeSheet()"),
 ('tree', "openGame('tree'); TR.pick=2; TR.at={x:500,y:400}; trRender(); trSave(); closeLayer()"),
 ('scanner', "openGame('nn'); nnDown(null); nnUp(); NN.st='done'; nnCard(nnVerdict('Nate')); closeLayer()"),
 ('balderdash', "openGame('bd'); bdStart(); closeLayer()"),
 ('balderdash paper', "openGame('bd'); bdPaperStart(); bdPaper.show=true; bdPaperRender(); bdPaper.n++; bdPaperRender(); closeLayer()"),
 ('forehead', "openGame('ff'); ffStart('mix'); setTimeout(function(){ FF.phase='play'; ffWord(); ffMark(true); ffMark(false); ffDone(); closeLayer(); }, 300)"),
 ('trivia', "openGame('triv'); tvStart('kids'); for (var i=0;i<10;i++){ tvAnswer(0); tvNext(); } closeLayer()"),
 ('sketch', "openGame('draw'); drawOpen(); drawClose(); DW.n=0; wordCard(); closeLayer()"),
 ('charades', "openGame('char'); chMenu(); CH.deck='act'; CH.words=shuffle(DECKS[2].w); CH.n=0; chCard(); closeLayer()"),
 ('emoji', "openGame('emoji'); EM.show=true; emShow(); closeLayer()"),
 ('deck', "openGame('deck'); dkAdd('wreath'); dkAct('dkflip'); dkAct('dkcopy'); dkAct('dkcozy'); dkAct('dkwall'); deckClose()"),
 ('rank', "openGame('rank'); if (connected()) { rkAct('add', RANK_MOVIES[0]); rkAct('view','all'); } closeLayer()"),
 ('lists', "showTab('lists'); if (connected()) { itemSheet(''); document.getElementById('it-n').value='Socks'; itemSave('', me()); }"),
 ('family sheet', "famSheet(); closeSheet(); showTab('home')"),
 ('update check', "checkUpdate(true)"),
]
async def run(label, connected, mode):
    site = Site()
    try:
        async with async_playwright() as p:
            st = FakeStore(); st.fail = mode
            async with phone(p, site, store=st, connected=connected, extra=LIT) as page:
                bad = []
                for name, js in STEPS:
                    n0 = len(page.errs)
                    try: await page.evaluate("(function(){ %s })()" % js)
                    except Exception as e: bad.append('%s: %s' % (name, str(e).split('\n')[0][:140]))
                    await page.wait_for_timeout(450)
                    new = [e for e in page.errs[n0:] if 'Failed to load resource' not in e and 'net::ERR' not in e]
                    if new: bad.append('%s: %s' % (name, new[0][:160]))
                await page.wait_for_timeout(2500)
                print('%s: %d steps, problems: %s' % (label, len(STEPS), bad or 'none'))
                print('   header chip: %r; unhandled rejections/errors seen in total: %d' % (await page.evaluate("document.getElementById('whobtn').textContent"), len([e for e in page.errs if 'PAGEERROR' in e])))
    finally: site.stop()
asyncio.run(run('A not connected', False, None))
asyncio.run(run('B connected, store unreachable (requests fail)', True, 'abort'))
asyncio.run(run('B2 connected, store answers 500', True, 500))
asyncio.run(run('C connected, store answering', True, None))
