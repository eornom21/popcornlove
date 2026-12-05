import asyncio, json, sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, filled_state, album_items, VPS
VPS['phoneland'] = dict(w=844, h=390, dsf=2, mobile=True, ua=VPS['iphone']['ua'])
async def go(s):
    p = s.page
    await s.seed(connected=True, state=filled_state(), album=album_items(11))
    for t in ['home', 'lists', 'games', 'santa']:
        await s.ev("showTab('%s')" % t); await s.wait(500); await s.shot('PL-%s' % t)
    print(await s.ev("({top: document.getElementById('top').offsetHeight, nav: document.querySelector('nav.tabs').offsetHeight, vh: innerHeight})"))
    await s.ev("showTab('lists')"); await s.ev("itemSheet('')"); await s.wait(400); await s.shot('PL-add-sheet'); await s.ev("closeSheet()")
    await s.ev("openGame('nn')"); await s.wait(900); await s.shot('PL-nn'); await s.ev("closeLayer()")
    await s.ev("openGame('tree')"); await s.wait(900); await s.shot('PL-tree'); await s.ev("closeLayer()")
    await s.ev("openGame('triv'); tvStart('all')"); await s.wait(400); await s.shot('PL-triv'); await s.ev("closeLayer()")
asyncio.run(run(go, vps=['phoneland']))
