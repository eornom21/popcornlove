#!/usr/bin/env python3
"""Points left on the bench: what each lineup scored against the best lineup that roster could have set.
   python3 bench.py <folder with lineups.json and nflverse ids.csv / ps<year>.csv / w<year>.csv>
   Reads the raw lineups (private: Yahoo's matchup pages, one entry a game) and writes bench.json, which build.py turns into ../bench.js.
Rules: QB, 2 WR, 2 RB, TE, one WR/RB/TE, K, DEF. Only players on that week's roster count. Players in the injured-reserve spot don't.
Every spot that can be filled is filled (no leaving a spot empty to dodge a negative score). Position: what the page says, else the nflverse
position for that season, plus any spot the player was actually started in that season (so a WR/RB counts at both)."""
import json, sys, os, csv, re, collections
import numpy as np
from scipy.optimize import linear_sum_assignment
SLOTS = ['QB', 'WR', 'WR', 'RB', 'RB', 'TE', 'FX', 'K', 'DEF']
POS = {'QB', 'WR', 'RB', 'TE', 'K', 'DEF'}
r2 = lambda x: round(x + 0.0, 2)
EXTRA = {'41787': {'WR'}, '42012': {'RB'}}   # listed under another position by nflverse: Travis Hunter, Brashard Smith
# The Jan 2, 2023 Bills-Bengals game was never finished: Yahoo's page has blanks where the official score has these points.
CREDIT = {('2022.17', 'Tee Higgins'): '5.90', ('2022.17', "Ja'Marr Chase"): '24.60'}
def num(s):
    try: return float(s)
    except ValueError: return 0.0
def best(players, val):
    """players: [(key, eligible positions, points, projection)]; val picks what to maximise. Returns the set of chosen indexes."""
    n = len(players); M = np.zeros((len(SLOTS), n + len(SLOTS)))
    for i, s in enumerate(SLOTS):
        for j, p in enumerate(players):
            ok = (p[1] & {'WR', 'RB', 'TE'}) if s == 'FX' else (s in p[1])
            M[i, j] = 1000 + val(p) if ok else -1e6
    a, b = linear_sum_assignment(-M); return {j for i, j in zip(a, b) if j < n and M[i, j] > -1e5}
def calls(ps, act):
    """Each time a player projected lower than someone on the bench was started: [in name, projection, points, out name, projection, points].
       The lineup with the most projected points is the yardstick; whoever was started instead is paired with whoever he kept out (same position first, then the flex).
       Left out: a benched skill player who scored exactly zero with a real projection (he most likely sat out), and starters with no projection."""
    pb = best(ps, lambda p: p[3]); I = sorted(act - pb); O = sorted(pb - act)
    if not I or not O: return []
    F = {'WR', 'RB', 'TE'}
    C = np.array([[(0 if ps[i][1] & ps[o][1] else 50 if ps[i][1] & F and ps[o][1] & F else 1000) + abs(ps[i][3] - ps[o][3]) * .01 for o in O] for i in I])
    out = []
    for a, b in zip(*linear_sum_assignment(C)):
        x, z = ps[I[a]], ps[O[b]]
        if C[a, b] >= 1000 or x[3] <= 0 or z[3] - x[3] < 0: continue
        if z[2] == 0 and z[3] > 5 and not z[1] & {'K', 'DEF'}: continue
        out.append([x[0], x[3], r2(x[2]), z[0], z[3], r2(z[2])])
    return out
def main(folder):
    raw = json.load(open(os.path.join(folder, 'lineups.json')))
    here = os.path.dirname(os.path.abspath(__file__)); seasons = {}
    gid2y = {}; ypos = {}
    for r in csv.DictReader(open(os.path.join(folder, 'ids.csv'))):
        if r['yahoo_id'] not in ('', 'NA'):
            ypos[r['yahoo_id']] = r['position']; gid2y[r['gsis_id']] = r['yahoo_id']
    spos = collections.defaultdict(dict)
    for y in range(2013, 2027):
        for f in ('ps%d.csv' % y, 'w%d.csv' % y):
            p = os.path.join(folder, f)
            if os.path.exists(p):
                for r in csv.DictReader(open(p)):
                    k = gid2y.get(r.get('player_id'))
                    if k and r.get('position'): spos[y][k] = r['position']
    norm = lambda s: {'FB': 'RB', 'HB': 'RB', 'PK': 'K', 'DST': 'DEF', 'D/ST': 'DEF'}.get(s, s)
    started = collections.defaultdict(set)
    for k, (kind, L, R) in raw.items():
        y = int(k.split('.')[0])
        for x in L + R:
            if x[1] and x[0] in POS: started[(y, x[1])].add(x[0])
            if x[1] and x[4]: started[(y, x[1])] |= {norm(q) for q in re.split(r'[,/]', x[4])} & POS
    unknown = collections.Counter(); out = {}; bad = []
    def elig(y, pid):
        e = set(started.get((y, pid), ())) | EXTRA.get(pid, set())
        if not pid.isdigit(): return {'DEF'}
        n = norm(spos[y].get(pid) or ypos.get(pid) or '')
        if n in POS and n not in ('DEF',): e.add(n)
        if not e:
            for yy in (y - 1, y + 1, y - 2, y + 2):
                e |= started.get((yy, pid), set())
        return e
    for k, (kind, L, R) in raw.items():
        y, w, a, b = (int(v) for v in k.split('.'))
        for tid, rows in ((a, L), (b, R)):
            ps = []; act = set(); ir = 0
            for slot, pid, nm, tm, pos, pr, pt in rows:
                if not pid: continue
                if not pt and slot != 'BN': pt = CREDIT.get(('%d.%d' % (y, w), nm), pt)
                if slot in ('IR', 'IR+', 'NA'): ir += 1; continue
                e = elig(y, pid)
                if not e: unknown[(y, pid, nm)] += num(pt)
                ps.append((nm, e, num(pt), num(pr)))
                if slot != 'BN': act.add(len(ps) - 1)
            got = sum(ps[i][2] for i in act); opt = best(ps, lambda p: p[2]); top = sum(ps[i][2] for i in opt)
            if top < got - 0.005: bad.append((k, tid, r2(top), r2(got))); top = got; opt = act
            sy = best(ps, lambda p: p[3]); yah = sum(ps[i][2] for i in sy)
            ins = sorted(opt - act, key=lambda i: -ps[i][2]); outs = sorted(act - opt, key=lambda i: -ps[i][2])
            if top - got < 0.005: ins = outs = []
            out['%d.%d.%d' % (y, w, tid)] = dict(got=r2(got), top=r2(top), yah=r2(yah), prj=r2(sum(ps[i][3] for i in act)), i=[[ps[i][0], r2(ps[i][2])] for i in ins], o=[[ps[i][0], r2(ps[i][2])] for i in outs],
                kind=kind, op=b if tid == a else a, c=calls(ps, act), bn=max(([ps[i][2], ps[i][0]] for i in range(len(ps)) if i not in act), default=None))
    json.dump(out, open(os.path.join(here, 'bench.json'), 'w'), separators=(',', ':'))
    print(len(out), 'team weeks;', len(bad), 'where the best lineup came out below the real one', bad[:8]); print('no position known:', [(u, r2(p)) for u, p in unknown.most_common(12)], len(unknown))
if __name__ == '__main__': main(sys.argv[1])
