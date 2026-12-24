#!/usr/bin/env python3
"""Step 3 of the record book build: grade every draft.

For every drafted quarterback, running back, receiver and tight end, add up the fantasy points he scored that
season under this league's scoring (public weekly player stats from nflverse), and measure the points above a
replacement-level starter at his position. Compare that with what a pick at the same draft slot usually returns.
Kickers and defenses count as zero: there is always one on the waiver wire.

    python3 2035/_build/draftgrades.py /path/to/nflverse/files

Needs in that folder: ids.csv (dynastyprocess db_playerids.csv), ps<year>.csv (nflverse player_stats, through 2023)
and w<year>.csv (nflverse stats_player_week, 2024 on). Writes _build/draftgrades.json, which build.py folds into draft.js.
"""
import csv, json, os, re, sys, glob, collections, statistics

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = ('QB', 'RB', 'WR', 'TE')

def norm(name):
    s = re.sub(r"[^a-z ]", '', name.lower().replace('-', ' '))
    s = re.sub(r'\b(jr|sr|ii|iii|iv|v)\b', '', s)
    return re.sub(r'\s+', ' ', s).strip()

def fnum(x):
    try: return float(x)
    except Exception: return 0.0

GSIS_POS = {}
# The id file has the position a player ended his career at. These were started at receiver in our lineups those years (checked 12/24/2026 against every roster).
WAS_WR = {26652: range(2013, 2021), 27556: range(2014, 2019), 27570: range(2014, 2020), 28429: range(2015, 2021)}   # C. Patterson, K. Benjamin, J. Matthews, D. Funchess (Yahoo ids)
WR_THEN = set()

def season_points(nfl, year, last_week):
    """gsis id -> [name, position, points] for NFL regular-season weeks 1..last_week, in this league's scoring."""
    f = os.path.join(nfl, f'ps{year}.csv')
    if not os.path.exists(f): f = os.path.join(nfl, f'w{year}.csv')
    out = {}
    for r in csv.DictReader(open(f, newline='')):
        if r.get('season_type', 'REG') != 'REG' or int(r['week']) > last_week: continue
        gp = GSIS_POS.get(r['player_id'])            # the id file's position wins; the stats file leaves some blank or lists two-way players on defense
        pos = gp if gp in SKILL else (r.get('position_group') or r.get('position'))
        if pos == 'FB': pos = 'RB'
        if (year, r['player_id']) in WR_THEN: pos = 'WR'
        if pos not in SKILL: continue
        ints = fnum(r.get('interceptions', r.get('passing_interceptions')))
        pts = (fnum(r['passing_yards']) / 25 + 6 * fnum(r['passing_tds']) - 2 * ints
               + fnum(r['rushing_yards']) / 10 + 6 * fnum(r['rushing_tds'])
               + fnum(r['receptions']) + fnum(r['receiving_yards']) / 10 + 6 * fnum(r['receiving_tds'])
               + 2 * (fnum(r['passing_2pt_conversions']) + fnum(r['rushing_2pt_conversions']) + fnum(r['receiving_2pt_conversions']))
               - 2 * (fnum(r['sack_fumbles_lost']) + fnum(r['rushing_fumbles_lost']) + fnum(r['receiving_fumbles_lost'])))
        e = out.setdefault(r['player_id'], [r['player_display_name'], pos, 0.0])
        e[2] += pts
    return out

def main(nfl):
    ids = list(csv.DictReader(open(os.path.join(nfl, 'ids.csv'), newline='')))
    y2g = {r['yahoo_id']: r['gsis_id'] for r in ids if r['yahoo_id'] not in ('', 'NA') and r['gsis_id'] not in ('', 'NA')}
    ypos = {r['yahoo_id']: r['position'] for r in ids if r['yahoo_id'] not in ('', 'NA')}
    for r in ids:
        if r['gsis_id'] not in ('', 'NA'): GSIS_POS[r['gsis_id']] = 'RB' if r['position'] == 'FB' else r['position']
    for yid, yrs in WAS_WR.items():
        for y in yrs: WR_THEN.add((y, y2g[str(yid)]))
    name_pos = {}
    for r in ids: name_pos.setdefault(norm(r['name']), set()).add(r['position'])
    seasons = {}
    for f in sorted(glob.glob(os.path.join(HERE, 'seasons', '*.json'))):
        S = json.load(open(f)); seasons[S['y']] = S
    picks = []; report = {}
    for y, S in seasons.items():
        n = S['n']
        done_weeks = [W['w'] for W in S['weeks'] if W['final'] and W['games'] and any(g[1] or g[3] for g in W['games'])]
        last = max(done_weeks) if done_weeks else 0
        pts = season_points(nfl, y, last)
        byname = {}
        for gid, (nm, pos, p) in pts.items(): byname.setdefault(norm(nm), []).append(gid)
        # replacement level: the last starter at each position in a league this size
        repl = {}
        for pos, k in (('QB', n), ('TE', n), ('RB', round(2.5 * n)), ('WR', round(2.5 * n))):
            ranked = sorted((p for (nm, ps, p) in pts.values() if ps == pos), reverse=True)
            repl[pos] = ranked[k - 1] if len(ranked) >= k else 0.0
        # where everybody finished: rank at his position, and rank in a redraft of the whole league by points above replacement
        finish = {}
        for pos in SKILL:
            for i, (gid, v) in enumerate(sorted([(g, v) for g, v in pts.items() if v[1] == pos], key=lambda t: -t[1][2])): finish[gid] = i + 1
        redraft = {gid: i + 1 for i, (gid, v) in enumerate(sorted([(g, v) for g, v in pts.items() if v[2] > repl[v[1]]], key=lambda t: -(t[1][2] - repl[t[1][1]])))}
        taken = collections.Counter(); unmatched = 0
        for rd, pk, player, pid, tid in S['draft']:
            overall = (rd - 1) * n + pk
            gid = y2g.get(str(pid)) if pid else None
            pos = None; p = None; who = gid if gid in pts else None
            if gid in pts:
                pos, p = pts[gid][1], pts[gid][2]
            else:
                cand = byname.get(norm(player), [])
                if len(cand) == 1:
                    pos, p = pts[cand[0]][1], pts[cand[0]][2]; who = cand[0]
                else:
                    ip = ypos.get(str(pid)) if pid else None
                    if ip in SKILL or ip == 'FB': pos, p = ('RB' if ip == 'FB' else ip), 0.0      # drafted, never played that season
                    elif ip in ('K', 'PK'): pos = 'K'
                    elif (pid and int(pid) >= 100000) or ip in ('DEF', 'DST'): pos = 'DEF'
                    elif not pid: pos = 'DEF'     # team defenses carry no player id on Yahoo's draft page
                    elif len(name_pos.get(norm(player), ())) == 1 and next(iter(name_pos[norm(player)])) in SKILL: pos, p = next(iter(name_pos[norm(player)])), 0.0
                    else: unmatched += 1
            if pos in SKILL:
                value = max(p - repl[pos], 0.0)
            else:
                value = 0.0
            if pos in SKILL: taken[pos] += 1
            picks.append({'dr': taken[pos] if pos in SKILL else None, 'fr': finish.get(who), 're': redraft.get(who), 'y': y, 'n': n, 'rd': rd, 'pk': pk, 'ov': overall, 'player': player, 'tid': tid, 'pos': pos or '?', 'pts': round(p, 1) if p is not None else None, 'value': value, 'last': last})
        report[y] = {'last': last, 'repl': {k: round(v, 1) for k, v in repl.items()}, 'unmatched': unmatched}
    # what a pick at each slot usually returns: average value of skill picks near that slot, all seasons, made non-increasing
    maxov = max(p['ov'] for p in picks)
    exp = []
    for s in range(1, maxov + 1):
        near = [p['value'] for p in picks if abs(p['ov'] - s) <= 7 and p['pos'] in SKILL]
        exp.append(statistics.mean(near) if near else 0.0)
    for i in range(len(exp) - 2, -1, -1): exp[i] = max(exp[i], exp[i + 1])
    out = {'seasons': {}, 'expected': [round(x, 1) for x in exp]}
    for p in picks:
        # a season still in progress has fewer weeks of points: scale the expectation to match
        full = 16 if p['y'] <= 2020 else 17
        scale = p['last'] / full if p['last'] else 0
        p['exp'] = exp[p['ov'] - 1] * scale
        p['sur'] = p['value'] - p['exp']
    for y, S in seasons.items():
        mine = [p for p in picks if p['y'] == y]
        teams = collections.defaultdict(list)
        for p in mine: teams[p['tid']].append(p)
        scores = {tid: sum(p['sur'] for p in ps) for tid, ps in teams.items() if tid is not None}
        mu = statistics.mean(scores.values()); sd = statistics.pstdev(scores.values()) or 1.0
        rows = []
        for tid, sc in scores.items():
            z = (sc - mu) / sd
            grade = 'A' if z >= 1.0 else 'B' if z >= 0.33 else 'C' if z >= -0.33 else 'D' if z >= -1.0 else 'F'
            ps = teams[tid]
            best = max(ps, key=lambda p: p['sur']); worst = min(ps, key=lambda p: p['sur'])
            rows.append({'tid': tid, 'score': round(sc, 1), 'z': round(z, 2), 'grade': grade,
                         'best': [best['player'], best['rd'], round(best['sur'], 1)], 'worst': [worst['player'], worst['rd'], round(worst['sur'], 1)]})
        rows.sort(key=lambda r: -r['score'])
        out['seasons'][str(y)] = {'through': report[y]['last'], 'repl': report[y]['repl'], 'unmatched': report[y]['unmatched'], 'teams': rows,
                                  'picks': [[p['rd'], p['pk'], p['pos'], p['pts'], round(p['value'], 1), round(p['sur'], 1), p['dr'], p['fr'], p['re']] for p in mine]}
    json.dump(out, open(os.path.join(HERE, 'draftgrades.json'), 'w'), separators=(',', ':'))
    for y in sorted(report): print(y, report[y])
    top = sorted(picks, key=lambda p: -p['sur'])[:8]; bot = sorted(picks, key=lambda p: p['sur'])[:8]
    print('steals:', [(p['y'], p['player'], p['rd'], round(p['sur'])) for p in top])
    print('busts:', [(p['y'], p['player'], p['rd'], round(p['sur'])) for p in bot])
    print('expected by slot:', [round(exp[i]) for i in (0, 6, 13, 27, 41, 55, 83, 111, 139, 167, 195)])

if __name__ == '__main__':
    main(sys.argv[1])
