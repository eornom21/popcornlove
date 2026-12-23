#!/usr/bin/env python3
"""Step 1 of the record book build.

Reads the raw Yahoo pulls (kept privately in Dropbox, never in this repo) and writes one cleaned
file per season to _build/seasons/<year>.json: first names only, team ids, scores, brackets, drafts.

    python3 2035/_build/clean.py /path/to/raw/folder
"""
import json, os, re, sys, glob

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'seasons')

# Yahoo manager nickname -> person id, matched on how the nickname starts. Anything else is reported, not guessed.
PEOPLE = [('nate', 'nate'), ('brad', 'brad'), ('katie', 'katie'), ('melissa', 'melissa'), ('amy', 'amy'), ('kim', 'kim'), ('mary', 'mary'),
          ('courtenay', 'courtenay'), ('chooch', 'mattm'), ('anthony', 'tony'), ('tony', 'tony'), ('arjuna', 'arjuna'), ('uncle dave', 'dave'),
          ('keith', 'keith'), ('will', 'will'), ('clinton', 'cw'), ('matt', 'mattr')]

def person(mgr):
    m = mgr.lower().strip()
    if m == 'aj': return 'arjuna'
    for start, pid in PEOPLE:
        if m.startswith(start): return pid
    return None

def num(s):
    try:
        return round(float(str(s).replace(',', '')), 2)
    except Exception:
        return None

def clean_season(S):
    y = int(S['y'])
    out = {'y': y, 'yahooId': S['id'], 'pulled': S.get('pulled', '')}
    problems = []
    # ---- teams
    teams = {}
    for t in S['teams']:
        mgr = re.sub(r'\s+', ' ', (t.get('mgr') or '')).strip()
        p = person(mgr)
        if not p:
            problems.append(f'{y}: no person for manager "{mgr}" (team {t["name"]})')
            p = 'unknown'
        teams[t['tid']] = {'tid': t['tid'], 'p': p, 'name': t['name'], 'moves': num(t.get('moves')), 'trades': num(t.get('trades'))}
    n = len(teams)
    # ---- final rank and Yahoo's season points, from the standings page
    for s in S['standings']:
        c = s.get('c') or []
        if not s.get('tid') or s['tid'] not in teams or not c:
            continue
        m = re.match(r'^\*?(\d+)\.?$', c[0])
        if m and 'rank' not in teams[s['tid']]:
            teams[s['tid']]['rank'] = int(m.group(1))
            teams[s['tid']]['yahooRow'] = c[2:8]
    # ---- weeks
    weeks = []
    recs = {}
    for W in S['weeks']:
        games = []
        for g in W['games']:
            w, t1, s1, p1, t2, s2, p2 = g[0], g[1], num(g[2]), num(g[3]), g[4], num(g[5]), num(g[6])
            if t1 is None or t2 is None:
                problems.append(f'{y} w{W["w"]}: game without team ids'); continue
            games.append([t1, s1, t2, s2, p1, p2])
            for tid, r in ((t1, g[9] if len(g) > 9 else None), (t2, g[10] if len(g) > 10 else None)):
                if r and '|' in r:
                    recs[tid] = r
        final = 'Final results' in (W.get('heads') or '')
        weeks.append({'w': W['w'], 'final': final, 'games': games, 'heads': W.get('heads', '')})
    # regular season = the run of full weeks from week 1
    reg = 0
    for W in weeks:
        if len(W['games']) == n // 2:
            reg = W['w']
        else:
            break
    out['n'] = n; out['regWeeks'] = reg; out['maxWeek'] = S.get('maxWeek')
    for tid, r in recs.items():
        teams[tid]['yahooRec'] = r
    # ---- bracket
    name2tid = {}
    for t in teams.values():
        name2tid.setdefault(re.sub(r'\s+', ' ', t['name']).strip(), t['tid'])
    bracket = []
    for b in S.get('bracket', []):
        parts = b['t'].split('|')
        label = parts[0]
        tids = []
        for x in b['tids']:
            if x not in tids: tids.append(x)
        e = {'r': label}
        if 'Bye' in parts:
            e.update({'a': tids[0] if tids else None, 'sa': num(parts[1]), 'bye': True})
        elif len(parts) >= 7:
            e.update({'sa': num(parts[1]), 'pa': num(parts[3]), 'sb': num(parts[4]), 'pb': num(parts[6])})
            e['a'] = tids[0] if len(tids) > 0 else name2tid.get(parts[2])
            e['b'] = tids[1] if len(tids) > 1 else name2tid.get(parts[5])
            # which week: find the playoff game with the same two teams
            for W in weeks:
                if W['w'] <= reg: continue
                for g in W['games']:
                    if {g[0], g[2]} == {e['a'], e['b']} and (g[1], g[3]) in ((e['pa'], e['pb']), (e['pb'], e['pa'])):
                        e['w'] = W['w']
            if 'w' not in e and e.get('pa') is not None and (e['pa'] or e['pb']):
                problems.append(f'{y}: bracket game not found in weekly scores: {b["t"]}')
        else:
            e['raw'] = b['t']
        bracket.append(e)
    # ---- draft
    draft = []
    for d in S.get('draft', []):
        rd, pick, player, pid, tname = d[0], d[1], d[2], d[3], re.sub(r'\s+', ' ', d[4]).strip()
        tid = name2tid.get(tname)
        if tid is None:
            problems.append(f'{y}: draft pick team not matched: "{tname}"')
        draft.append([rd, pick, player, int(pid) if pid else None, tid])
    out['teams'] = sorted(teams.values(), key=lambda t: t['tid'])
    out['weeks'] = weeks; out['bracket'] = bracket; out['draft'] = draft
    # league settings: keep the rows as read (no personal information in them)
    out['settings'] = S.get('settings', [])
    return out, problems

def main(rawdir):
    os.makedirs(OUT, exist_ok=True)
    seasons = {}
    for f in sorted(glob.glob(os.path.join(rawdir, '*.json'))):
        d = json.load(open(f))
        if not isinstance(d, dict): continue
        for y, S in d.items():
            if isinstance(S, dict) and S.get('ok'):
                seasons[int(y)] = S
    allp = []
    for y in sorted(seasons):
        c, problems = clean_season(seasons[y]); allp += problems
        json.dump(c, open(os.path.join(OUT, f'{y}.json'), 'w'), separators=(',', ':'))
        print(y, 'teams', c['n'], 'reg weeks', c['regWeeks'], 'weeks', len(c['weeks']), 'bracket', len(c['bracket']), 'draft', len(c['draft']))
    print('PROBLEMS:', len(allp))
    for p in allp: print('  ', p)

if __name__ == '__main__':
    main(sys.argv[1])
