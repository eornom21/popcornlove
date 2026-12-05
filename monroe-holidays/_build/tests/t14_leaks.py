"""T14. Do listeners, intervals, timeouts, animation frames or DOM nodes pile up with use? Wraps the browser's own
addEventListener / setInterval / setTimeout / requestAnimationFrame before the app starts, then runs the same round of
actions several times and compares the counts after each round."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
INIT = """(() => {
  const L = window.__L = { listeners: 0, byType: {}, intervals: new Set(), timeouts: new Set(), raf: 0 };
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (t, f, o) { if (this === document || this === window || this === document.body || (this.id && /^(snowb|fh|pick|sc-sleigh)$/.test(this.id))) { L.listeners++; const k = (this === document ? 'document' : this === window ? 'window' : '#' + this.id) + ':' + t; L.byType[k] = (L.byType[k] || 0) + 1; } return add.call(this, t, f, o); };
  const si = window.setInterval, ci = window.clearInterval, so = window.setTimeout, co = window.clearTimeout, ra = window.requestAnimationFrame;
  window.setInterval = function (f, ms) { const id = si(f, ms); L.intervals.add(id); return id; };
  window.clearInterval = function (id) { L.intervals.delete(id); return ci(id); };
  window.setTimeout = function (f, ms) { const id = so(function () { L.timeouts.delete(id); return typeof f === 'function' ? f.apply(this, arguments) : 0; }, ms); L.timeouts.add(id); return id; };
  window.clearTimeout = function (id) { L.timeouts.delete(id); return co(id); };
  window.requestAnimationFrame = function (f) { L.raf++; return ra(f); };
})()"""
ROUND = [
 "['lists','games','photos','santa','home'].forEach(showTab)",
 "['win','lamp','tree','chim'].forEach(cotTap)", "['win','lamp','tree','chim'].forEach(cotTap)",
 "jokeGo()",
 "PK.on=1; pkShow('snow','r')", "pkTap()", "pkGone()",
 "openGame('sb'); sbThrow('Vivi')", "closeSheet()",
 "openGame('tree'); TR.pick=2; TR.at={x:500,y:400}; trRender(); trSave()", "closeLayer()",
 "openGame('nn')", "nnDown(null)", "nnUp()", "document.querySelector('[data-nnwho=Vivi]').click()", "closeLayer()",
 "openGame('bd')", "closeLayer()", "openGame('ff'); ffStart('mix')", "ffQuit(); closeLayer()",
 "openGame('triv'); tvStart('all')", "closeLayer()", "openGame('draw'); drawOpen()", "document.querySelector('[data-act=dclock]').click()", "drawClose(); closeLayer()",
 "openGame('char'); CH.deck='act'; CH.words=shuffle(DECKS[2].w); CH.n=0; chCard(); startClock(60,'chclock',function(){})", "closeLayer()",
 "openGame('deck'); dkAdd('wreath')", "deckClose()", "openGame('rank')", "closeLayer()", "famSheet()", "closeSheet()",
 "sbSplat({from:'Vivi', n:1, all:99})", "sbWipe()",
]
async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            async with phone(p, site, who='Nate', extra=LIT, init=INIT) as page:
                await page.wait_for_timeout(1500)
                snap = "({listeners: __L.listeners, intervals: __L.intervals.size, timeouts: __L.timeouts.size, nodes: document.getElementsByTagName('*').length, bodyKids: document.body.children.length, flakes: FX.flakes.length, parts: FX.parts.length})"
                print('after start-up:  ', await page.evaluate(snap))
                for r in range(4):
                    for js in ROUND:
                        await page.evaluate("(function(){ %s })()" % js); await page.wait_for_timeout(120)
                    await page.wait_for_timeout(9000)      # let one-shot timers and the sleigh finish
                    print('after round %d:   ' % (r + 1), await page.evaluate(snap))
                print('listeners on long-lived targets, by kind:', await page.evaluate("JSON.stringify(__L.byType)"))
                print('script errors:', [e for e in page.errs if 'PAGEERROR' in e][:3])
    finally: site.stop()
asyncio.run(main())
