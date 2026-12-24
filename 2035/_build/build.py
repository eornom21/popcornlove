#!/usr/bin/env python3
"""Step 2 of the record book build.

Reads _build/seasons/<year>.json (made by clean.py) and writes ../data.js (everything the page shows)
and ../draft.js (the draft boards). Every number on the site is computed here, once.

    python3 2035/_build/build.py
"""
import json, os, glob, datetime, collections, math

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)

PEOPLE = collections.OrderedDict([
    ('nate', {'name': 'Nate', 'mascot': 'nate', 'color': '#0E8F8C'}),
    ('brad', {'name': 'Brad', 'mascot': 'brad', 'color': '#1F2F58'}),
    ('katie', {'name': 'Katie', 'mascot': 'katie', 'color': '#E9A800'}),
    ('melissa', {'name': 'Melissa', 'mascot': 'melissa', 'color': '#B3202C'}),
    ('amy', {'name': 'Amy', 'mascot': 'amy', 'color': '#7FB800'}),
    ('mattr', {'name': 'Matt R', 'mascot': 'mattr', 'color': '#F28A1E'}),
    ('kim', {'name': 'Kim', 'mascot': 'kim', 'color': '#F0308C'}),
    ('mary', {'name': 'Mary', 'mascot': 'mary', 'color': '#1E96EE'}),
    ('courtenay', {'name': 'Courtenay', 'mascot': 'courtenay', 'color': '#7B3FA6'}),
    ('mattm', {'name': 'Matt M', 'mascot': 'mattm', 'color': '#5B6573'}),
    ('tony', {'name': 'Tony', 'mascot': 'tony', 'color': '#4DBB91'}),
    ('arjuna', {'name': 'Arjuna', 'mascot': 'arjuna', 'color': '#B9925A'}),
    ('dave', {'name': 'Uncle Dave', 'mascot': 'dave', 'color': '#3C9B4B'}),
    ('will', {'name': 'Will', 'mascot': 'house', 'color': '#4FA8DA'}),
    ('keith', {'name': 'Keith', 'mascot': 'house', 'color': '#4FA8DA'}),
    ('cw', {'name': 'CW', 'mascot': 'generic', 'color': '#55585E'}),
])
PENALTY_START = 2024   # the $5 penalties were voted in for 2024; earlier years are "what if"
OFFICIAL = ('reg', 'QF', 'SF', 'F', '3rd')   # games that count for records and head to head
ROUND_NAMES = {'Quarterfinal': 'QF', 'Semifinal': 'SF', 'Final': 'F', '3rd Place Game': '3rd', '5th Place Game': '5th', '7th Place Game': '7th'}

def r2(x): return round(x + 1e-9, 2)

def load():
    out = {}
    for f in sorted(glob.glob(os.path.join(HERE, 'seasons', '*.json'))):
        S = json.load(open(f)); out[S['y']] = S
    return out

def build():
    raw = load()
    years = sorted(raw)
    seasons = {}
    allgames = []       # every final game: dict(y,w,kind,a,b,sa,sb,pa,pb)  a/b = person ids
    teamrows = []       # one per team-season
    for y in years:
        S = raw[y]
        T = {t['tid']: dict(t) for t in S['teams']}
        n, reg = S['n'], S['regWeeks']
        for t in T.values():
            t.update(w=0, l=0, t=0, pf=0.0, pa=0.0, g=0, apw=0.0, apg=0, low=0, bbw=0, bbl=0, hi=0, scores=[])
        bracket_keys = {}
        for b in S['bracket']:
            if b.get('w') and b.get('a') is not None and b.get('b') is not None:
                bracket_keys[(b['w'], frozenset((b['a'], b['b'])))] = ROUND_NAMES.get(b['r'], b['r'])
        weeks_out, penalties = [], []
        complete_reg = True
        for W in S['weeks']:
            w = W['w']
            played = [g for g in W['games'] if g[1] is not None and g[3] is not None]
            is_final = W['final'] and len(played) == len(W['games']) and any((g[1] or g[3]) for g in played)
            kind = 'reg' if w <= reg else 'post'
            if kind == 'reg' and not is_final: complete_reg = False
            gl = []
            for g in W['games']:
                t1, s1, t2, s2 = g[0], g[1], g[2], g[3]
                tag = 'reg' if kind == 'reg' else bracket_keys.get((w, frozenset((t1, t2))), 'cons')
                gl.append([t1, s1, t2, s2, tag])
                if is_final:
                    allgames.append({'y': y, 'w': w, 'kind': tag, 'a': T[t1]['p'], 'b': T[t2]['p'], 'ta': t1, 'tb': t2, 'sa': s1, 'sb': s2})
            weeks_out.append({'w': w, 'final': is_final, 'kind': kind, 'games': gl})
            if kind != 'reg' or not is_final: continue
            scores = {}
            for t1, s1, t2, s2, tag in gl:
                scores[t1] = s1; scores[t2] = s2
                for me, ms, op, os_ in ((t1, s1, t2, s2), (t2, s2, t1, s1)):
                    t = T[me]; t['g'] += 1; t['pf'] += ms; t['pa'] += os_; t['scores'].append([w, ms, os_, op])
                    if ms > os_: t['w'] += 1
                    elif ms < os_: t['l'] += 1
                    else: t['t'] += 1
            # all-play: how you'd have done against every other team that week
            for me, ms in scores.items():
                wins = sum(1.0 if ms > os_ else 0.5 if ms == os_ else 0.0 for op, os_ in scores.items() if op != me)
                T[me]['apw'] += wins; T[me]['apg'] += len(scores) - 1
            # the three weekly $5 categories
            lo = min(scores.values()); hi = max(scores.values())
            lows = [t for t, s in scores.items() if s == lo]
            for t in lows: T[t]['low'] += 1
            for t, s in scores.items():
                if s == hi: T[t]['hi'] += 1
            winners = [(s1, t1) if s1 > s2 else (s2, t2) for t1, s1, t2, s2, tag in gl if s1 != s2]
            losers = [(s2, t2) if s1 > s2 else (s1, t1) for t1, s1, t2, s2, tag in gl if s1 != s2]
            bw = min(winners) if winners else None; bl = max(losers) if losers else None
            if bw: T[bw[1]]['bbw'] += 1
            if bl: T[bl[1]]['bbl'] += 1
            penalties.append({'w': w, 'low': [lows[0], lo], 'bbw': [bw[1], bw[0]] if bw else None, 'bbl': [bl[1], bl[0]] if bl else None})
        # regular-season order: wins (ties half), then points
        order = sorted(T.values(), key=lambda t: (-(t['w'] + 0.5 * t['t']), -t['pf']))
        for i, t in enumerate(order): t['regRank'] = i + 1
        pford = sorted(T.values(), key=lambda t: -t['pf'])
        for i, t in enumerate(pford): t['pfRank'] = i + 1
        seeds = {}
        for b in S['bracket']:
            if b.get('a') is not None and b.get('sa'): seeds[b['a']] = int(b['sa'])
            if b.get('b') is not None and b.get('sb'): seeds[b['b']] = int(b['sb'])
        # playoff results
        res = {}
        bracket_out = []
        for b in S['bracket']:
            rn = ROUND_NAMES.get(b['r'], b['r'])
            e = {'r': rn, 'a': b.get('a'), 'sa': int(b['sa']) if b.get('sa') else None}
            if b.get('bye'):
                e['bye'] = True
            else:
                e.update({'b': b.get('b'), 'sb': int(b['sb']) if b.get('sb') else None, 'pa': b.get('pa'), 'pb': b.get('pb'), 'w': b.get('w')})
                done = b.get('w') and any(wk['w'] == b['w'] and wk['final'] for wk in weeks_out)
                e['done'] = bool(done)
                if done and b['pa'] != b['pb']:
                    win, lose = (b['a'], b['b']) if b['pa'] > b['pb'] else (b['b'], b['a'])
                    e['win'] = win
                    if rn == 'F': res['champ'], res['second'] = win, lose
                    if rn == '3rd': res['third'], res['fourth'] = win, lose
            bracket_out.append(e)
        playoff_teams = set(seeds)
        season_done = 'champ' in res
        hw = None; lw = None
        for t in T.values():
            for w, ms, os_, op in t['scores']:
                if hw is None or ms > hw[1]: hw = [t['tid'], ms, w]
                if lw is None or ms < lw[1]: lw = [t['tid'], ms, w]
        rows = []
        for t in T.values():
            g = max(t['g'], 1)
            app = t['apw'] / t['apg'] if t['apg'] else 0
            expw = app * t['g']
            row = {'tid': t['tid'], 'p': t['p'], 'name': t['name'], 'w': t['w'], 'l': t['l'], 't': t['t'], 'pf': r2(t['pf']), 'pa': r2(t['pa']),
                   'ppg': r2(t['pf'] / g), 'regRank': t['regRank'], 'pfRank': t['pfRank'], 'seed': seeds.get(t['tid']),
                   'rank': t.get('rank') if season_done else None, 'made': t['tid'] in playoff_teams,
                   'apw': r2(t['apw']), 'apl': r2(t['apg'] - t['apw']), 'appct': round(app, 4), 'expw': r2(expw), 'luck': r2(t['w'] + 0.5 * t['t'] - expw),
                   'low': t['low'], 'bbw': t['bbw'], 'bbl': t['bbl'], 'hi': t['hi'], 'net': 5 * (t['bbl'] - t['bbw'] - t['low']),
                   'moves': t.get('moves'), 'trades': t.get('trades')}
            if res.get('champ') == t['tid']: row['fin'] = 1
            elif res.get('second') == t['tid']: row['fin'] = 2
            elif res.get('third') == t['tid']: row['fin'] = 3
            rows.append(row); teamrows.append(dict(row, y=y, n=n, g=t['g'], done=season_done, regDone=complete_reg))
        rows.sort(key=lambda r: r['regRank'])
        seasons[y] = {'y': y, 'n': n, 'regWeeks': reg, 'done': season_done, 'regDone': complete_reg, 'teams': rows, 'weeks': weeks_out, 'bracket': bracket_out,
                      'champ': res.get('champ'), 'second': res.get('second'), 'third': res.get('third'),
                      'highWeek': hw, 'lowWeek': lw, 'penalties': penalties, 'realPenalties': y >= PENALTY_START}
    return years, seasons, allgames, teamrows

def people_tables(years, seasons, allgames, teamrows):
    P = {}
    for pid, info in PEOPLE.items():
        rows = [r for r in teamrows if r['p'] == pid]
        if not rows: continue
        d = dict(info); d['id'] = pid
        d['seasons'] = [r['y'] for r in rows]
        d['first'], d['last'] = min(d['seasons']), max(d['seasons'])
        d['active'] = d['last'] == years[-1]
        names = []
        for r in rows:
            if not names or names[-1][1] != r['name']: names.append([r['y'], r['name']])
        d['teamNames'] = names; d['team'] = rows[-1]['name']
        for k in ('w', 'l', 't', 'low', 'bbw', 'bbl', 'hi'): d[k] = sum(r[k] for r in rows)
        d['g'] = d['w'] + d['l'] + d['t']
        d['pct'] = round((d['w'] + 0.5 * d['t']) / d['g'], 4) if d['g'] else 0
        d['pf'] = r2(sum(r['pf'] for r in rows)); d['pa'] = r2(sum(r['pa'] for r in rows))
        d['ppg'] = r2(d['pf'] / d['g']) if d['g'] else 0; d['papg'] = r2(d['pa'] / d['g']) if d['g'] else 0
        d['apw'] = r2(sum(r['apw'] for r in rows)); d['apl'] = r2(sum(r['apl'] for r in rows))
        d['appct'] = round(d['apw'] / (d['apw'] + d['apl']), 4) if d['apw'] + d['apl'] else 0
        d['expw'] = r2(sum(r['expw'] for r in rows)); d['luck'] = r2(sum(r['luck'] for r in rows))
        d['net'] = sum(r['net'] for r in rows)
        d['netReal'] = sum(r['net'] for r in rows if r['y'] >= PENALTY_START)
        done = [r for r in rows if r['done']]
        d['titles'] = [r['y'] for r in done if r.get('fin') == 1]
        d['seconds'] = [r['y'] for r in done if r.get('fin') == 2]
        d['thirds'] = [r['y'] for r in done if r.get('fin') == 3]
        d['playoffs'] = [r['y'] for r in rows if r['made']]
        ranks = [r['rank'] for r in done if r.get('rank')]
        d['bestFinish'] = min(ranks) if ranks else None; d['worstFinish'] = max(ranks) if ranks else None
        d['avgFinish'] = r2(sum(ranks) / len(ranks)) if ranks else None
        d['pointsTitles'] = [r['y'] for r in rows if r['pfRank'] == 1 and r['regDone']]
        d['lastPlaces'] = [r['y'] for r in done if r.get('rank') == r['n']]
        # playoff record: championship bracket games only (quarterfinals, semifinals, final)
        pg = [g for g in allgames if g['kind'] in ('QF', 'SF', 'F') and pid in (g['a'], g['b'])]
        d['pw'] = sum(1 for g in pg if (g['sa'] > g['sb']) == (g['a'] == pid) and g['sa'] != g['sb'])
        d['pl'] = sum(1 for g in pg if (g['sa'] > g['sb']) != (g['a'] == pid) and g['sa'] != g['sb'])
        mine = [(g['sa'] if g['a'] == pid else g['sb'], g) for g in allgames if pid in (g['a'], g['b']) and g['kind'] in OFFICIAL]
        if mine:
            hi = max(mine, key=lambda x: x[0]); lo = min(mine, key=lambda x: x[0])
            d['high'] = [hi[0], hi[1]['y'], hi[1]['w']]; d['lowScore'] = [lo[0], lo[1]['y'], lo[1]['w']]
        best = max(rows, key=lambda r: (r['w'] + 0.5 * r['t']) / max(r['g'], 1)); d['bestSeason'] = [best['y'], best['w'], best['l'], best['t']]
        P[pid] = d
    return P

def bench_tables(years, seasons, P):
    """Points left on the bench (bench.json, made by bench.py). Adds a lineup score to every team row and person, and returns (lists for data.js, every week for bench.js).
       Rankings are regular season only. Championship-bracket games are looked at separately, for the playoff games a perfect lineup would have won."""
    path = os.path.join(HERE, 'bench.json')
    if not os.path.exists(path): return None, None
    B = json.load(open(path)); weeks = {}; rows = []; agg = {}
    for y in years:
        T = {t['tid']: t for t in seasons[y]['teams']}; Y = weeks[str(y)] = {}
        gm = {}
        for W in seasons[y]['weeks']:
            for g in W['games']: gm[(W['w'], g[0])] = (g[2], g[3], g[1]); gm[(W['w'], g[2])] = (g[0], g[1], g[3])
        for tid, t in T.items():
            mine = []
            for w in range(1, 18):
                b = B.get('%d.%d.%d' % (y, w, tid))
                if not b or (w, tid) not in gm: continue
                op, os_, ms = gm[(w, tid)]; res = 'W' if ms > os_ else 'L' if ms < os_ else 'T'
                flip = res == 'L' and b['top'] > os_ + 1e-9
                e = {'y': y, 'w': w, 'p': t['p'], 'op': T[op]['p'], 'got': b['got'], 'top': b['top'], 'left': r2(b['top'] - b['got']), 'os': os_, 'res': res, 'flip': flip, 'kind': b['kind'], 'i': b['i'], 'o': b['o'], 'yah': b['yah']}
                mine.append(e); rows.append(e)
                Y.setdefault(str(tid), []).append([w, b['got'], b['top'], T[op]['p'], os_, 1 if flip else 0, b['i'], b['o'], b['kind']])
            reg = [e for e in mine if e['kind'] == 'reg']
            if reg:
                got, top = sum(e['got'] for e in reg), sum(e['top'] for e in reg)
                t['lp'] = round(100 * got / top, 1); t['lb'] = r2((top - got) / len(reg)); t['lperf'] = sum(e['left'] < 0.005 for e in reg); t['lcost'] = sum(e['flip'] for e in reg)
                a = agg.setdefault(t['p'], [0, 0, 0, 0, 0, 0.0, 0]); a[0] += got; a[1] += top; a[2] += len(reg); a[3] += t['lperf']; a[4] += t['lcost']; a[5] += sum(e['yah'] for e in reg)
                a[6] += sum(e['res'] == 'L' for e in reg)
        for i, t in enumerate(sorted([t for t in T.values() if 'lp' in t], key=lambda t: -t['lp'])): t['lrank'] = i + 1
    for pid, a in agg.items():
        P[pid]['bench'] = {'lp': round(100 * a[0] / a[1], 1), 'lb': r2((a[1] - a[0]) / a[2]), 'n': a[2], 'perf': a[3], 'cost': a[4], 'loss': a[6], 'yah': r2((a[0] - a[5]) / a[2])}
    for i, pid in enumerate(sorted(agg, key=lambda k: -agg[k][0] / agg[k][1])): P[pid]['bench']['rank'] = i + 1
    # going against the projection: starting someone projected at least a point under a player left on the bench
    gap = lambda c: c[4] - c[1]; net = lambda c: c[2] - c[5]; allc = []
    for e in rows:
        for c in B['%d.%d.%d' % (e['y'], e['w'], next(t['tid'] for t in seasons[e['y']]['teams'] if t['p'] == e['p']))].get('c', []): allc.append((e, c))
    big = [(e, c) for e, c in allc if gap(c) >= 1 - 1e-9]; wk = collections.Counter(e['p'] for e in rows)
    def tally(x): return {'n': len(x), 'won': sum(net(c) > 0 for e, c in x), 'net': r2(sum(net(c) for e, c in x))}
    for pid in agg: P[pid]['calls'] = dict(tally([z for z in big if z[0]['p'] == pid]), wk=wk[pid])
    cs = lambda z: {'y': z[0]['y'], 'w': z[0]['w'], 'p': z[0]['p'], 'kind': z[0]['kind'], 'c': z[1], 'd': r2(net(z[1]))}
    calls = {'all': tally(big), 'gaps': [dict(tally([z for z in allc if lo - 1e-9 <= gap(z[1]) < hi - 1e-9]), lo=lo, hi=hi) for lo, hi in ((0, 1), (1, 2), (2, 3), (3, 5), (5, 99))],
             'best': [cs(z) for z in sorted(big, key=lambda z: -net(z[1]))[:12]], 'worst': [cs(z) for z in sorted(big, key=lambda z: net(z[1]))[:12]]}
    slim = lambda e: {k: e[k] for k in ('y', 'w', 'p', 'op', 'got', 'top', 'left', 'os', 'kind', 'i', 'o')}
    reg = [e for e in rows if e['kind'] == 'reg']
    solo = [{'y': e['y'], 'w': e['w'], 'p': e['p'], 'who': n, 'pts': v, 'res': e['res'], 'kind': e['kind']} for e in rows for n, v in e['i']]
    ts = [{'y': y, 'p': t['p'], 'lp': t['lp'], 'lb': t['lb'], 'perf': t['lperf'], 'cost': t['lcost'], 'w': t['w'], 'l': t['l'], 't': t['t']} for y in years if seasons[y]['regDone'] for t in seasons[y]['teams'] if 'lp' in t]
    lists = {'calls': calls, 'worst': [slim(e) for e in sorted(reg, key=lambda e: -e['left'])[:12]],
             'playoff': [slim(e) for e in sorted([e for e in rows if e['kind'] != 'reg' and e['flip']], key=lambda e: ({'F': 0, 'SF': 1, 'QF': 2, '3rd': 3}[e['kind']], -e['y']))],
             'solo': sorted(solo, key=lambda e: -e['pts'])[:12], 'bestSeason': sorted(ts, key=lambda t: -t['lp'])[:12], 'worstSeason': sorted(ts, key=lambda t: t['lp'])[:12],
             'perfect': [slim(e) for e in sorted([e for e in reg if e['left'] < 0.005], key=lambda e: -e['got'])[:12]],
             'n': len(reg), 'perfN': sum(e['left'] < 0.005 for e in reg), 'flipN': sum(e['flip'] for e in reg), 'lossN': sum(e['res'] == 'L' for e in reg), 'avg': r2(sum(e['left'] for e in reg) / max(1, len(reg)))}
    return lists, weeks

def draft_value(skill, people):
    """Who finds value, and where in the draft. A late hit is a pick from round 8 on who finished as a starter at his position (his points beat the last starter's)."""
    out = {'people': {}, 'late': 8}; one = []
    for pid, info in people.items():
        mine = [p for p in skill if p['p'] == pid]; n = info['n']
        late = [p for p in mine if p['rd'] >= 8]; early = [p for p in mine if p['rd'] <= 3]; mid = [p for p in mine if 3 < p['rd'] < 8]
        rk = [p for p in mine if p['dr']]
        d = {'n': n, 'hit': sum(p['re'] is not None for p in late), 'latN': len(late), 'eOk': sum(p['sur'] >= 0 for p in early), 'eN': len(early),
             'beat': sum(p['fr'] is not None and p['fr'] < p['dr'] for p in rk), 'rkN': len(rk),
             'e': round(sum(p['sur'] for p in early) / n, 1), 'm': round(sum(p['sur'] for p in mid) / n, 1), 'l': round(sum(p['sur'] for p in late) / n, 1), 'pos': {}}
        for pos in ('QB', 'RB', 'WR', 'TE'):
            x = [p for p in mine if p['pos'] == pos]
            if x: d['pos'][pos] = [len(x), round(sum(p['sur'] for p in x) / len(x), 1)]
        out['people'][pid] = d
        for y in sorted({p['y'] for p in late}):
            h = sorted([p for p in late if p['y'] == y and p['re'] is not None], key=lambda p: -p['sur'])
            if h: one.append({'p': pid, 'y': y, 'n': len(h), 'pts': round(sum(p['sur'] for p in h), 1), 'who': [[p['player'], p['rd']] for p in h]})
    out['one'] = sorted(one, key=lambda r: (-r['n'], -r['pts']))[:10]
    up = [p for p in skill if p['re'] is not None and p['dr'] and p['fr'] < p['dr']]
    f = ('y', 'rd', 'ov', 'player', 'p', 'pos', 'pts', 'sur', 'dr', 'fr', 're')
    out['climb'] = [{k: p[k] for k in f} for p in sorted(up, key=lambda p: -(p['dr'] - p['fr']))[:12]]
    out['redraft'] = [{k: p[k] for k in f} for p in sorted(up, key=lambda p: -(p['ov'] - p['re']))[:12]]
    out['bypos'] = {pos: [{k: p[k] for k in f} for p in sorted([p for p in skill if p['pos'] == pos and p['rd'] >= 5], key=lambda p: -p['sur'])[:5]] for pos in ('QB', 'RB', 'WR', 'TE')}
    n = max(1, sum(p['rd'] >= 8 for p in skill)); out['all'] = {'hit': sum(p['rd'] >= 8 and p['re'] is not None for p in skill), 'latN': n, 'eOk': sum(p['rd'] <= 3 and p['sur'] >= 0 for p in skill), 'eN': sum(p['rd'] <= 3 for p in skill)}
    return out

def waiver_tables(years, seasons, P):
    """Points off the waiver wire (waivers.json, made by waivers.py)."""
    path = os.path.join(HERE, 'waivers.json')
    if not os.path.exists(path): return None
    W = json.load(open(path)); agg = collections.defaultdict(lambda: collections.Counter()); ts = []; zs = []
    for y in years:
        w = W['seasons'].get(str(y))
        if not w: continue
        rows = []
        for t in seasons[y]['teams']:
            d = w[str(t['tid'])]; t['wv'] = [d['moves'], d['pick'], d['kd'], round(100 * d['pick'] / max(1, d['all'] - d['kd']), 1), d['got']]
            a = agg[t['p']]; a['n'] += 1; a['wk'] += d['wk']; a['moves'] += d['moves']; a['pick'] += d['pick']; a['kd'] += d['kd']; a['all'] += d['all']; a['got'] += d['got']
            g = t['w'] + t['l'] + t['t']; rows.append((d['moves'], d['pick'], (t['w'] + .5 * t['t']) / g, t['pf']))
            ts.append({'y': y, 'p': t['p'], 'moves': d['moves'], 'pick': d['pick'], 'w': t['w'], 'l': t['l'], 't': t['t'], 'wk': d['wk'], 'done': seasons[y]['regDone']})
        for c in zip(*rows):
            m = sum(c) / len(c); s = (sum((v - m) ** 2 for v in c) / len(c)) ** .5 or 1; zs.append([(v - m) / s for v in c])
    cor = lambda i, j: round(sum(a * b for k in range(0, len(zs), 4) for a, b in zip(zs[k + i], zs[k + j])) / max(1, sum(len(zs[k]) for k in range(0, len(zs), 4))), 2)
    for pid, a in agg.items():
        P[pid]['wv'] = {'moves': a['moves'], 'n': a['n'], 'pick': r2(a['pick']), 'pw': r2(a['pick'] / a['wk']), 'kw': r2(a['kd'] / a['wk']), 'share': round(100 * a['pick'] / (a['all'] - a['kd']), 1), 'pm': r2(a['pick'] / max(1, a['moves'])), 'got': a['got']}
    for i, pid in enumerate(sorted(agg, key=lambda k: -P[k]['wv']['pw'])): P[pid]['wv']['rank'] = i + 1
    tot = collections.Counter()
    for a in agg.values(): tot.update(a)
    return {'best': W['best'], 'away': W['away'], 'topSeason': sorted(ts, key=lambda r: -r['pick'])[:12], 'mostMoves': sorted(ts, key=lambda r: -r['moves'])[:12], 'moves': tot['moves'], 'pw': r2(tot['pick'] / tot['wk']), 'share': round(100 * tot['pick'] / (tot['all'] - tot['kd']), 1),
            'cMovesWin': cor(0, 2), 'cPickWin': cor(1, 2), 'cMovesPick': cor(0, 1)}

def head_to_head(P, allgames):
    H = {a: {} for a in P}
    for g in allgames:
        if g['kind'] not in OFFICIAL or g['a'] == g['b']: continue
        for me, op, ms, os_ in ((g['a'], g['b'], g['sa'], g['sb']), (g['b'], g['a'], g['sb'], g['sa'])):
            c = H[me].setdefault(op, [0, 0, 0, 0.0, 0.0, 0, 0])   # W L T PF PA playoffW playoffL
            if g['kind'] == 'reg':
                c[0 if ms > os_ else 1 if ms < os_ else 2] += 1
            else:
                c[5 if ms > os_ else 6] += 1
            c[3] += ms; c[4] += os_
    for a in H:
        for b in H[a]:
            H[a][b][3] = r2(H[a][b][3]); H[a][b][4] = r2(H[a][b][4])
    return H

def record_lists(years, seasons, allgames, teamrows, P):
    R = {}
    def side(g, which):
        return {'p': g['a'] if which == 'a' else g['b'], 's': g['sa'] if which == 'a' else g['sb'], 'op': g['b'] if which == 'a' else g['a'], 'os': g['sb'] if which == 'a' else g['sa'], 'y': g['y'], 'w': g['w'], 'k': g['kind']}
    sides = [side(g, 'a') for g in allgames] + [side(g, 'b') for g in allgames]
    official = [s for s in sides if s['k'] in OFFICIAL]
    R['highScore'] = sorted(official, key=lambda s: -s['s'])[:15]
    R['lowScore'] = sorted(official, key=lambda s: s['s'])[:15]
    R['highLoss'] = sorted([s for s in official if s['s'] < s['os']], key=lambda s: -s['s'])[:15]
    R['lowWin'] = sorted([s for s in official if s['s'] > s['os']], key=lambda s: s['s'])[:15]
    games = [g for g in allgames if g['kind'] in OFFICIAL]
    def gm(g):
        win = 'a' if g['sa'] >= g['sb'] else 'b'; lose = 'b' if win == 'a' else 'a'
        return {'p': g[win], 's': g['s' + win], 'op': g[lose], 'os': g['s' + lose], 'y': g['y'], 'w': g['w'], 'k': g['kind'], 'm': r2(abs(g['sa'] - g['sb'])), 'c': r2(g['sa'] + g['sb'])}
    G = [gm(g) for g in games]
    R['blowout'] = sorted(G, key=lambda g: -g['m'])[:15]
    R['closest'] = sorted([g for g in G if g['m'] > 0], key=lambda g: g['m'])[:15]
    R['shootout'] = sorted(G, key=lambda g: -g['c'])[:10]
    R['snoozer'] = sorted(G, key=lambda g: g['c'])[:10]
    R['ties'] = [g for g in G if g['m'] == 0]
    # seasons (regular season, complete ones only)
    TR = [r for r in teamrows if r['regDone']]
    def tr(r): return {k: r[k] for k in ('y', 'p', 'name', 'w', 'l', 't', 'pf', 'pa', 'ppg', 'luck', 'expw', 'apw', 'apl', 'regRank', 'pfRank', 'rank', 'made', 'n', 'g')}
    R['seasonPPG'] = [tr(r) for r in sorted(TR, key=lambda r: -r['ppg'])[:12]]
    R['seasonPPGlow'] = [tr(r) for r in sorted(TR, key=lambda r: r['ppg'])[:12]]
    R['seasonBest'] = [tr(r) for r in sorted(TR, key=lambda r: (-(r['w'] + .5 * r['t']) / r['g'], -r['ppg']))[:12]]
    R['seasonWorst'] = [tr(r) for r in sorted(TR, key=lambda r: ((r['w'] + .5 * r['t']) / r['g'], r['ppg']))[:12]]
    R['seasonRobbed'] = [tr(r) for r in sorted(TR, key=lambda r: r['luck'])[:12]]
    R['seasonLucky'] = [tr(r) for r in sorted(TR, key=lambda r: -r['luck'])[:12]]
    R['seasonPA'] = [dict(tr(r), papg=r2(r['pa'] / r['g'])) for r in sorted(TR, key=lambda r: -r['pa'] / r['g'])[:10]]
    # missed the playoffs with the most points / made them with the fewest (by points rank)
    R['bestMiss'] = [tr(r) for r in sorted([r for r in TR if not r['made']], key=lambda r: (r['pfRank'], -r['ppg']))[:10]]
    R['worstMake'] = [tr(r) for r in sorted([r for r in TR if r['made']], key=lambda r: (-r['pfRank'], r['ppg']))[:10]]
    # streaks, regular season, carried across seasons
    streaks = {'W': [], 'L': []}
    for pid in P:
        seq = sorted([(g['y'], g['w'], (g['sa'], g['sb']) if g['a'] == pid else (g['sb'], g['sa'])) for g in allgames if g['kind'] == 'reg' and pid in (g['a'], g['b'])])
        cur = None
        for y, w, (ms, os_) in seq:
            res = 'W' if ms > os_ else 'L' if ms < os_ else 'T'
            if cur and cur['r'] == res:
                cur['n'] += 1; cur['to'] = [y, w]
            else:
                if cur and cur['r'] in streaks: streaks[cur['r']].append(cur)
                cur = {'p': pid, 'r': res, 'n': 1, 'from': [y, w], 'to': [y, w]}
        if cur and cur['r'] in streaks:
            cur['live'] = cur['to'][0] == years[-1]; streaks[cur['r']].append(cur)
    R['winStreak'] = sorted(streaks['W'], key=lambda s: -s['n'])[:10]
    R['loseStreak'] = sorted(streaks['L'], key=lambda s: -s['n'])[:10]
    # playoffs
    po = [s for s in sides if s['k'] in ('QF', 'SF', 'F', '3rd')]
    R['playoffHigh'] = sorted(po, key=lambda s: -s['s'])[:10]
    R['playoffLow'] = sorted(po, key=lambda s: s['s'])[:10]
    finals = sorted([gm(g) for g in games if g['kind'] == 'F'], key=lambda g: g['m'])
    R['closestFinals'] = finals[:5]
    return R

def champions(years, seasons):
    out = []
    for y in years:
        S = seasons[y]; byt = {t['tid']: t for t in S['teams']}
        e = {'y': y, 'done': S['done'], 'n': S['n']}
        if S['done']:
            fin = next(b for b in S['bracket'] if b['r'] == 'F')
            win = fin['win']; lose = fin['a'] if fin['b'] == win else fin['b']
            ws, ls = (fin['pa'], fin['pb']) if fin['a'] == win else (fin['pb'], fin['pa'])
            c = byt[win]; s2 = byt[lose]; s3 = byt.get(S['third'])
            e.update({'champ': c['p'], 'champTeam': c['name'], 'champSeed': c['seed'], 'champRec': [c['w'], c['l'], c['t']], 'champPfRank': c['pfRank'],
                      'second': s2['p'], 'secondTeam': s2['name'], 'score': [ws, ls], 'third': s3['p'] if s3 else None, 'thirdTeam': s3['name'] if s3 else None})
        top = min(S['teams'], key=lambda t: t['pfRank']); one = min(S['teams'], key=lambda t: t['regRank'])
        e['pointsLeader'] = [top['p'], top['pf']]; e['topSeed'] = [one['p'], one['w'], one['l'], one['t']]
        hw = S['highWeek']
        if hw: e['highWeek'] = [byt[hw[0]]['p'], hw[1], hw[2]]
        out.append(e)
    return out

def main():
    years, seasons, allgames, teamrows = build()
    P = people_tables(years, seasons, allgames, teamrows)
    H = head_to_head(P, allgames)
    R = record_lists(years, seasons, allgames, teamrows, P)
    C = champions(years, seasons)
    last = seasons[years[-1]]
    lastw = max([w['w'] for w in last['weeks'] if w['final']] or [0])
    meta = {'built': datetime.date.today().isoformat(), 'years': years, 'through': [years[-1], lastw], 'games': len(allgames), 'penaltyStart': PENALTY_START}
    data = {'meta': meta, 'people': P, 'seasons': {str(y): seasons[y] for y in years}, 'champions': C, 'h2h': H, 'records': R}
    js = 'window.RB=' + json.dumps(data, separators=(',', ':')) + ';'
    open(os.path.join(SITE, 'data.js'), 'w').write(js)
    raw = load()
    gpath = os.path.join(HERE, 'draftgrades.json')
    G = json.load(open(gpath)) if os.path.exists(gpath) else {'seasons': {}}
    GP = {'A': 4, 'B': 3, 'C': 2, 'D': 1, 'F': 0}
    boards, grades, allpicks, per = {}, {}, [], collections.defaultdict(list)
    for y in years:
        if not raw[y].get('draft'): continue
        tp = {t['tid']: t['p'] for t in raw[y]['teams']}
        g = G['seasons'].get(str(y))
        gp = {(p[0], p[1]): p for p in g['picks']} if g else {}
        board = []
        for rd, pk, player, pid, tid in raw[y]['draft']:
            x = gp.get((rd, pk))
            board.append([rd, pk, player, tid] + ([x[2], x[3], x[5]] if x else [None, None, None]))
            if x and tid in tp:
                allpicks.append({'dr': x[6], 'fr': x[7], 're': x[8], 'y': y, 'rd': rd, 'ov': (rd - 1) * raw[y]['n'] + pk, 'player': player, 'p': tp[tid], 'pos': x[2], 'pts': x[3], 'sur': x[5]})
        boards[str(y)] = board
        if g:
            rows = [dict(r, p=tp.get(r['tid'])) for r in g['teams']]
            grades[str(y)] = {'through': g['through'], 'full': 16 if y <= 2020 else 17, 'teams': rows}
            for r in rows:
                if r['p']: per[r['p']].append((y, r['grade'], r['score'], r['z']))
    people = {}
    for pid, rows in per.items():
        people[pid] = {'n': len(rows), 'gpa': round(sum(GP[g] for _, g, _, _ in rows) / len(rows), 2), 'avg': round(sum(s for _, _, s, _ in rows) / len(rows), 1),
                       'z': round(sum(z for _, _, _, z in rows) / len(rows), 2), 'grades': [[y, g] for y, g, _, _ in rows],
                       'best': max(rows, key=lambda r: r[3])[:3], 'worst': min(rows, key=lambda r: r[3])[:3]}
    skill = [p for p in allpicks if p['pos'] in ('QB', 'RB', 'WR', 'TE')]
    alltime = {'steals': sorted(skill, key=lambda p: -p['sur'])[:20], 'busts': sorted([p for p in skill if p['rd'] <= 3], key=lambda p: p['sur'])[:20],
               'lateSteals': sorted([p for p in skill if p['rd'] >= 8], key=lambda p: -p['sur'])[:15], 'people': people}
    alltime['value'] = draft_value(skill, people)
    slimpk = ('y', 'rd', 'ov', 'player', 'p', 'pos', 'pts', 'sur', 'dr', 'fr', 're')
    for k in ('steals', 'busts', 'lateSteals'): alltime[k] = [{f: p[f] for f in slimpk} for p in alltime[k]]
    draft = {'boards': boards, 'grades': grades, 'alltime': alltime}
    for pid, d in people.items():
        if pid in P: P[pid]['draft'] = {'gpa': d['gpa'], 'n': d['n']}
    data['bench'], bw = bench_tables(years, seasons, P)
    data['waiver'] = waiver_tables(years, seasons, P)
    if bw: open(os.path.join(SITE, 'bench.js'), 'w').write('window.RB_BENCH=' + json.dumps(bw, separators=(',', ':')) + ';')
    js = 'window.RB=' + json.dumps(data, separators=(',', ':')) + ';'
    open(os.path.join(SITE, 'data.js'), 'w').write(js)
    open(os.path.join(SITE, 'draft.js'), 'w').write('window.RB_DRAFT=' + json.dumps(draft, separators=(',', ':')) + ';')
    print('data.js', len(js) // 1024, 'KB; games', len(allgames), '; through', meta['through'])
    return data

if __name__ == '__main__':
    main()
