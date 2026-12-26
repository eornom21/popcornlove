#!/usr/bin/env python3
"""Update gameday/data.json from the command line, then commit and push.

  python3 gameday/_build/update.py cin=7-0 cinclock="Q1 11:35" cinstate=live burrow_yds=14 burrow_td=1
  python3 gameday/_build/update.py min=10-17 minclock="Q3 8:12" minstate=live jj_yds=64 --no-push

<game>=AWAY-HOME sets a score, <game>clock a clock line, <game>state pre|live|final.
Any other key is a number in "stats". The page works everything else out.
"""
import json, sys, subprocess, datetime, pathlib
p = pathlib.Path(__file__).resolve().parent.parent / 'data.json'
d = json.loads(p.read_text())
push = True
for a in sys.argv[1:]:
    if a == '--no-push': push = False; continue
    k, v = a.split('=', 1)
    if k in d['games']:
        d['games'][k]['as'], d['games'][k]['hs'] = [int(x) for x in v.split('-')]
    elif k.endswith('clock') and k[:-5] in d['games']: d['games'][k[:-5]]['clock'] = v
    elif k.endswith('state') and k[:-5] in d['games']:
        assert v in ('pre', 'live', 'final'); d['games'][k[:-5]]['state'] = v
    elif k in d['stats']: d['stats'][k] = int(v)
    else: sys.exit('unknown key ' + k)
d['updated'] = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
p.write_text(json.dumps(d, indent=1, ensure_ascii=False) + '\n')
print({k: (g['as'], g['hs'], g['state'], g['clock']) for k, g in d['games'].items()}, d['stats'])
if push:
    r = p.parent.parent
    subprocess.run(['git', '-C', str(r), 'add', 'gameday/data.json'], check=True)
    subprocess.run(['git', '-C', str(r), 'commit', '-q', '-m', 'gameday: live update'], check=True)
    subprocess.run(['git', '-C', str(r), 'push', '-q', 'origin', 'main'], check=True)
    print('pushed')
