import asyncio, json, sys, datetime
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, filled_state, album_items
async def go(s):
    p = s.page
    try:
        await p.clock.install(time=datetime.datetime(2026, 12, 24, 9, 30))
    except Exception as ex:
        print('clock api failed:', ex); return
    await s.seed(connected=True, state=filled_state(), album=album_items(11))
    await s.shot('D01-home-dec24')
    await s.ev("window.scrollTo(0, 330)"); await s.wait(300); await s.shot('D02-schedule-dec24')
    await s.ev("showTab('santa')"); await s.wait(500); await s.shot('D03-santa-dec24')
    await s.ev("openGame('tree')"); await s.wait(1200); await s.shot('D04-tree-star'); await s.ev("closeLayer()")
    await p.clock.set_fixed_time(datetime.datetime(2026, 12, 25, 8, 0))
    await s.seed(connected=True, state=filled_state(), album=album_items(11))
    await s.shot('D05-home-dec25')
    await s.ev("showTab('santa')"); await s.wait(500); await s.shot('D06-santa-dec25')
asyncio.run(run(go, vps=['iphone']))
