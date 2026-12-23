#!/usr/bin/env python3
"""Checks the built numbers against Yahoo's own figures and against facts already on file.

    python3 2035/_build/verify.py

1. Every team's computed record and points against the record and points Yahoo shows.
2. Champions, runners-up and thirds against the list kept in the project's league history.
3. The 2025 final standings and the 2026 weekly $5 ledger against the commissioner's own posts.
"""
import json, os, re, glob, sys

HERE = os.path.dirname(os.path.abspath(__file__))
data = json.loads(open(os.path.join(HERE, '..', 'data.js')).read()[len('window.RB='):-1])
S = data['seasons']
fails = []; checks = 0
def check(ok, msg):
    global checks
    checks += 1
    if not ok: fails.append(msg)

# 1. against Yahoo's own record and points (kept in the cleaned season files)
for f in sorted(glob.glob(os.path.join(HERE, 'seasons', '*.json'))):
    raw = json.load(open(f)); y = str(raw['y'])
    if y not in S or not S[y]['regDone']: continue
    mine = {t['tid']: t for t in S[y]['teams']}
    for t in raw['teams']:
        m = mine[t['tid']]
        r = re.match(r'^(\d+)-(\d+)-(\d+)', t.get('yahooRec') or '')
        if r:
            check((m['w'], m['l'], m['t']) == tuple(int(x) for x in r.groups()), f"{y} {t['name']}: record {m['w']}-{m['l']}-{m['t']} vs Yahoo {t['yahooRec']}")
        row = t.get('yahooRow') or []
        nums = [float(x) for x in row if re.match(r'^\d+\.\d\d$', x)]
        if nums:
            check(any(abs(m['pf'] - x) < 0.011 for x in nums), f"{y} {t['name']}: points {m['pf']} vs Yahoo {row}")
        if S[y]['done'] and t.get('rank'):
            check(m['rank'] == t['rank'], f"{y} {t['name']}: rank")

# 2. champions list from the league history file
EXP = {2013: ('mattr', 'keith', 'nate'), 2014: ('brad', 'cw', 'melissa'), 2015: ('brad', 'keith', 'dave'), 2016: ('katie', 'dave', 'cw'),
       2017: ('brad', 'cw', 'arjuna'), 2018: ('nate', 'mattr', 'arjuna'), 2019: ('tony', 'mattm', 'courtenay'), 2020: ('nate', 'katie', 'melissa'),
       2021: ('mattm', 'mary', 'melissa'), 2022: ('brad', 'arjuna', 'mattm'), 2023: ('nate', 'arjuna', 'tony'), 2024: ('brad', 'amy', 'mattr'),
       2025: ('katie', 'melissa', 'nate')}
for c in data['champions']:
    if c['y'] in EXP and c['done']:
        check((c['champ'], c['second'], c['third']) == EXP[c['y']], f"{c['y']} podium {(c['champ'], c['second'], c['third'])} vs history {EXP[c['y']]}")
    elif c['y'] in EXP:
        fails.append(f"{c['y']} season not finished in the data")

# 3a. 2025 final standings from the league history file: (W, L, PF, PA)
E25 = {'katie': (8, 6, 1600.92, 1535.80), 'melissa': (9, 5, 1831.12, 1572.86), 'nate': (10, 4, 1919.32, 1676.48), 'brad': (8, 6, 1740.90, 1579.62),
       'dave': (7, 7, 1696.10, 1766.58), 'arjuna': (8, 6, 1498.88, 1532.08), 'mattr': (9, 5, 1598.88, 1513.10), 'mary': (9, 5, 1697.74, 1611.46),
       'amy': (7, 7, 1691.02, 1689.80), 'courtenay': (7, 7, 1594.26, 1598.94), 'mattm': (6, 8, 1522.74, 1599.30), 'tony': (5, 9, 1482.52, 1630.18),
       'kim': (3, 11, 1456.84, 1708.96), 'will': (2, 12, 1277.18, 1593.26)}
if '2025' in S:
    for t in S['2025']['teams']:
        e = E25[t['p']]
        check((t['w'], t['l']) == e[:2] and abs(t['pf'] - e[2]) < 0.011 and abs(t['pa'] - e[3]) < 0.011, f"2025 {t['p']}: {(t['w'], t['l'], t['pf'], t['pa'])} vs {e}")

# 3b. 2026 weekly ledger from the commissioner's posts: week -> (low, bad beat winner, bad beat loser)
E26 = {1: (('mary', 79.76), ('will', 99.84), ('courtenay', 142.00)), 2: (('mary', 88.98), ('will', 118.82), ('mattr', 118.30)),
       3: (('mary', 86.94), ('dave', 110.16), ('kim', 133.22)), 4: (('nate', 91.08), ('mary', 107.92), ('katie', 125.80)),
       5: (('will', 81.82), ('mattm', 107.12), ('amy', 128.64)), 6: (('courtenay', 60.52), ('mattr', 89.18), ('mary', 122.86)),
       7: (('kim', 82.92), ('mattr', 99.02), ('katie', 119.54)), 8: (('kim', 77.68), ('will', 86.98), ('katie', 138.76)),
       9: (('courtenay', 72.48), ('melissa', 98.76), ('nate', 146.42)), 10: (('mary', 78.52), ('courtenay', 99.22), ('dave', 129.64)),
       11: (('mary', 81.34), ('katie', 97.60), ('arjuna', 113.32)), 12: (('melissa', 71.20), ('dave', 110.54), ('courtenay', 122.84)),
       13: (('melissa', 73.20), ('kim', 107.86), ('amy', 127.14)), 14: (('courtenay', 68.00), ('melissa', 91.66), ('nate', 150.74))}
NET26 = {'mary': -25, 'will': -20, 'melissa': -20, 'courtenay': -10, 'kim': -10, 'dave': -5, 'mattr': -5, 'mattm': -5, 'brad': 0, 'tony': 0, 'nate': 5, 'arjuna': 5, 'amy': 10, 'katie': 10}
if '2026' in S:
    T = {t['tid']: t['p'] for t in S['2026']['teams']}
    for p in S['2026']['penalties']:
        e = E26.get(p['w'])
        if not e: continue
        # Week 7's low-points score was later corrected by 0.10 on Yahoo; the person is what matters
        got = ((T[p['low'][0]], p['low'][1]), (T[p['bbw'][0]], p['bbw'][1]), (T[p['bbl'][0]], p['bbl'][1]))
        check(all(g[0] == x[0] and abs(g[1] - x[1]) < 0.11 for g, x in zip(got, e)), f"2026 week {p['w']}: {got} vs posts {e}")
    for t in S['2026']['teams']:
        check(t['net'] == NET26[t['p']], f"2026 net {t['p']}: {t['net']} vs posts {NET26[t['p']]}")
    check(len(S['2026']['penalties']) == 14, '2026 should have 14 penalty weeks')

print(f'{checks} checks, {len(fails)} failed')
for f in fails: print('  FAIL', f)
sys.exit(1 if fails else 0)
