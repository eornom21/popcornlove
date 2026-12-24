#!/usr/bin/env python3
"""The waiver wire: who picks up the most, and how many points it brings.
   python3 waivers.py <folder with lineups.json, transactions.json and nflverse games.csv>
   transactions.json is private (Yahoo's transaction log, one list a season, newest first). Writes waivers.json, which build.py folds into data.js.
A pickup is a player a team added from waivers or free agency and had not drafted itself. A drafted player dropped and added back still counts as drafted.
Points are the ones he scored in that team's starting lineup, regular season."""
import json, sys, os, re, csv, collections, datetime
HERE = os.path.dirname(os.path.abspath(__file__)); r2 = lambda x: round(x + 0.0, 2)
MON = {m: i + 1 for i, m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}
def when(s, y):
    m = re.match(r'(\w+) (\d+), (\d+):(\d+) ([ap])m', s); mo = MON[m[1]]
    return datetime.datetime(y + (mo < 6), mo, int(m[2]), int(m[3]) % 12 + (12 if m[5] == 'p' else 0), int(m[4]))
def num(s):
    try: return float(s)
    except ValueError: return 0.0
def main(folder):
    L = json.load(open(os.path.join(folder, 'lineups.json'))); X = json.load(open(os.path.join(folder, 'transactions.json')))
    days = collections.defaultdict(list)
    for r in csv.DictReader(open(os.path.join(folder, 'games.csv'))):
        if r['game_type'] == 'REG': days[(int(r['season']), int(r['week']))].append(r['gameday'])
    end = {k: datetime.datetime.fromisoformat(max(v)) + datetime.timedelta(hours=30) for k, v in days.items()}   # through that week's last game
    S = {int(f[:4]): json.load(open(os.path.join(HERE, 'seasons', f))) for f in sorted(os.listdir(os.path.join(HERE, 'seasons')))}
    names = {}; starts = collections.defaultdict(list)
    for k, (kind, A, B) in L.items():
        y, w, a, b = map(int, k.split('.'))
        for tid, rows in ((a, A), (b, B)):
            for slot, pid, nm, tm, pos, pr, pt in rows:
                if not pid: continue
                names[(y, pid)] = nm
                if slot not in ('BN', 'IR', 'IR+', 'NA') and kind == 'reg': starts[(y, tid, pid)].append((w, num(pt), slot))
    out = {'seasons': {}}; kinds = collections.Counter(); lost = collections.Counter(); best = []; away = []
    for y in sorted(X, key=int):
        rows = X[y]; y = int(y); T = {t['tid']: t for t in S[y]['teams']}
        dn = {}                                                             # drafted by whom; defenses carry a name, not a number
        nick = {nm: pid for (yy, pid), nm in names.items() if yy == y and not pid.isdigit()}
        for rd, pk, player, pid, tid in S[y]['draft']:
            player = re.sub(r' \(.*', '', player); key = str(pid) if pid and int(pid) < 100000 else nick.get(player) or nick.get(player.split()[-1])
            if key: dn[key] = tid
            else: lost['drafted, never in a lineup: ' + player] += 0
        ev = collections.defaultdict(list); adds = collections.Counter(); trades = collections.Counter(); drops = []
        for ic, ps, ts, dt, txt in reversed(rows):
            d = when(dt, y); tid = int(ts[0]) if ts else None
            for pid, nm, tp, how in ps:
                names.setdefault((y, pid), nm)
                if how == '': kinds['trade'] += 1; ev[(tid, pid)].append((d, 'T')); trades[tid] += 1
                elif re.match(r'(Waiver|Free Agent)', how): kinds['add'] += 1; ev[(tid, pid)].append((d, 'W')); adds[tid] += 1
                else:
                    kinds['drop'] += 1
                    if 'Commissioner' not in how and T[tid]['p'] != 'keith': drops.append((d, tid, pid, tp))    # a list of regrets: his drops stay off it
        res = {}
        for tid in T:
            tot = {'D': 0.0, 'W': 0.0, 'WS': 0.0, 'T': 0.0}; n = 0
            for (yy, t, pid), gs in starts.items():
                if yy != y or t != tid: continue
                mine = collections.defaultdict(lambda: [0.0, 0])
                for w, pt, slot in gs:
                    e = [k for d, k in ev[(tid, pid)] if d <= end[(y, w)]] or [k for d, k in ev[(tid, pid)]]
                    src = 'D' if dn.get(pid) == tid else (e[-1] if e else 'U')
                    if src == 'U': lost[(y, T[tid]['p'], names[(y, pid)])] += pt; src = 'W'
                    spec = not pid.isdigit() or slot in ('K', 'DEF')
                    tot['WS' if src == 'W' and spec else src] += pt; mine[src][0] += pt; mine[src][1] += 1
                if 'W' in mine and not spec: best.append([y, T[tid]['p'], names[(y, pid)], mine['W'][1], r2(mine['W'][0])])
            allp = sum(tot.values()); wk = len({w for (yy, t, pid), gs in starts.items() if yy == y and t == tid for w, _, _ in gs})
            res[tid] = {'moves': int(T[tid]['moves'] or 0), 'adds': adds[tid], 'got': trades[tid], 'pick': r2(tot['W']), 'kd': r2(tot['WS']), 'dr': r2(tot['D']), 'tr': r2(tot['T']), 'all': r2(allp), 'wk': wk}
        last = {}
        for d, tid, pid, tp in drops: last[(tid, pid)] = d
        for (tid, pid), d in last.items():
            if not pid.isdigit() or any(e[0] > d for e in ev[(tid, pid)]): continue
            by = collections.Counter(); g = 0
            for (yy, t, p), gs in starts.items():
                if yy == y and p == pid and t != tid:
                    for w, pt, slot in gs:
                        if slot not in ('K', 'DEF') and end[(y, w)] - datetime.timedelta(days=4) > d: by[T[t]['p']] += pt; g += 1
            if by: away.append([y, T[tid]['p'], names[(y, pid)], g, r2(sum(by.values())), by.most_common(1)[0][0], 1 if dn.get(pid) == tid else 0])
        out['seasons'][y] = res
        print(y, len(rows), 'rows; adds', sum(adds.values()), 'moves by Yahoo', int(sum(t['moves'] or 0 for t in T.values())), '; players traded', sum(trades.values()), '; off by more than 1:', [(T[t]['p'], adds[t], T[t]['moves']) for t in T if abs(adds[t] - (T[t]['moves'] or 0)) > 1])
    out['best'] = sorted(best, key=lambda r: -r[4])[:15]; out['away'] = sorted(away, key=lambda r: -r[4])[:15]
    json.dump(out, open(os.path.join(HERE, 'waivers.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    print(kinds); print('no source found (counted as pickups):', [(k, r2(v)) for k, v in lost.most_common(14) if v], len([1 for v in lost.values() if v])); print('best', out['best'][:6]); print('away', out['away'][:6])
if __name__ == '__main__': main(sys.argv[1])
