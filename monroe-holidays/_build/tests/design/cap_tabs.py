"""Tabs in every state at every viewport: first run, connected-empty, connected-filled. Also records scroll lengths."""
import asyncio, json, sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, filled_state, album_items

METRICS = {}

async def tabs(s, prefix, full=True):
    out = {}
    for t in ['home', 'lists', 'games', 'photos', 'santa']:
        await s.ev("showTab('%s')" % t); await s.wait(700)
        await s.shot('%s-%s' % (prefix, t))
        if full: await s.shot('%s-%s-full' % (prefix, t), full=True)
        m = await s.ev("({sh: document.documentElement.scrollHeight, vh: innerHeight, top: document.getElementById('top').offsetHeight, nav: document.querySelector('nav.tabs').offsetHeight})")
        out[t] = m
    METRICS.setdefault(s.vpn, {})[prefix] = out

async def go(s):
    # A. first run in the browser: the install card shows, the cottage is dark, nothing connected
    await s.seed(connected=False, install_card=True, cottage_on=False)
    await tabs(s, 'A-first')
    # B. first run inside the installed app (no install card), not connected, cottage still asleep
    await s.seed(connected=False, cottage_on=False)
    await s.shot('B-installed-home'); await s.shot('B-installed-home-full', full=True)
    # C. connected, nothing in the family store yet
    await s.seed(connected=True, state={})
    await tabs(s, 'C-empty')
    # D. connected and busy
    await s.seed(connected=True, state=filled_state(), album=album_items(11))
    await s.wait(1200)
    await tabs(s, 'D-filled')

asyncio.run(run(go, vps=sys.argv[1:] or ['iphone', 'se', 'ipadp', 'ipadl']))
json.dump(METRICS, open(os.environ.get('MH_OUT', '/tmp/mh-tests') + '/design/metrics_tabs.json', 'w'), indent=1)
for vp, d in METRICS.items():
    for st, tabsd in d.items():
        for t, m in tabsd.items():
            print('%-6s %-9s %-7s page %5dpx = %.1f screens; header %dpx (%.0f%% of screen); tab bar %dpx' % (vp, st, t, m['sh'], m['sh'] / m['vh'], m['top'], 100 * m['top'] / m['vh'], m['nav']))
