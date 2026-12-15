#!/usr/bin/env python3
"""Builds monroe-holidays/index.html from _build/src (shell.html + style.css + the scripts + the map).
Run after any change:  python3 monroe-holidays/_build/build.py
Then bump BUILD in src/data.js and VERSION in sw.js to the same value before pushing.
`build.py --check` writes nothing and says whether index.html and the file list in sw.js are up to date."""
import os, re, sys
CHECK = '--check' in sys.argv      # build in memory and compare with what is on disk; write nothing
here = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(here, 'src')
read = lambda n: open(os.path.join(src, n), encoding='utf-8').read()
land = open(os.path.join(here, 'land110m.txt'), encoding='utf-8').read().strip()
def fix_land(d):
    """The outline data draws a few shapes straight across the map where the land crosses the date line (Fiji, the tip of
    Siberia): a line from one edge to the other. Cut each shape where it jumps sides, and close the pieces separately."""
    out = []
    for sp in re.findall(r'M[^M]+', d):
        pts = re.findall(r'(-?\d+\.?\d*) (-?\d+\.?\d*)', sp)
        runs = [[pts[0]]]
        for a, b in zip(pts, pts[1:]):
            if abs(float(b[0]) - float(a[0])) > 180: runs.append([])
            runs[-1].append(b)
        if len(runs) > 1 and abs(float(runs[-1][-1][0]) - float(runs[0][0][0])) < 180: runs[0] = runs.pop() + runs[0]   # the shape's end joins its start
        for r in runs:
            if len(r) >= 3: out.append('M' + 'L'.join(a + ' ' + b for a, b in r) + 'Z')
    return ''.join(out)
land = fix_land(land)
js = 'var LAND = "' + land + '";\n' + '\n'.join(read(n) for n in ['data.js', 'core.js', 'photos.js', 'games.js', 'deck.js', 'snow.js', 'fort.js', 'santa.js', 'fun.js', 'notes.js', 'push.js', 'main.js'])
html = read('shell.html').replace('/*CSS*/', read('style.css')).replace('/*JS*/', js)
page_ok = os.path.isfile(os.path.join(here, '..', 'index.html')) and open(os.path.join(here, '..', 'index.html'), encoding='utf-8').read() == html
if not CHECK: open(os.path.join(here, '..', 'index.html'), 'w', encoding='utf-8').write(html)
build = re.search(r"var BUILD = '(mh-v\d+)'", js).group(1)
sw = open(os.path.join(here, '..', 'sw.js'), encoding='utf-8').read()
ver = re.search(r"var VERSION = '(mh-v\d+)'", sw).group(1)
import json
# events.json (v43): the schedule for the Worker's reminders, read from EVENTS in data.js
ev_src = re.search(r"var EVENTS = \[(.*?)\n\];", read('data.js'), re.S).group(1)
events = []
for item in re.findall(r"\{([^{}]*)\}", ev_src):
    f = {k: v.replace("\\'", "'") for k, v in re.findall(r"(\w+): '((?:[^'\\]|\\.)*)'", item)}
    if f.get('id') and f.get('d'): events.append({k: f[k] for k in ('id', 'd', 't', 'part', 'title', 'w') if f.get(k)})
ev_json = json.dumps(events, ensure_ascii=False, indent=1) + '\n'
ev_path = os.path.join(here, '..', 'events.json')
page_ok = page_ok and os.path.isfile(ev_path) and open(ev_path, encoding='utf-8').read() == ev_json
if not CHECK: open(ev_path, 'w', encoding='utf-8').write(ev_json)
# sw.js: a short hash of every picture, font and icon, so a new version keeps what has not changed (see sw.js)
import hashlib, json
root = os.path.join(here, '..'); assets = {}
for base, dirs, files in os.walk(root):
    dirs[:] = [d for d in dirs if not d.startswith('_') and not d.startswith('.')]
    for f in files:
        p = os.path.relpath(os.path.join(base, f), root).replace(os.sep, '/')
        if p in ('index.html', 'sw.js') or p.endswith('.ics'): continue
        assets[p] = hashlib.sha1(open(os.path.join(base, f), 'rb').read()).hexdigest()[:10]
new_sw = re.sub(r'/\*ASSETS\*/.*?/\*END\*/', lambda m: '/*ASSETS*/' + json.dumps(assets, sort_keys=True, separators=(',', ':')) + '/*END*/', sw, count=1, flags=re.S)
if CHECK:
    print('index.html:', 'up to date' if page_ok else 'OUT OF DATE (run build.py)', '| sw.js file list:', 'up to date' if new_sw == sw else 'OUT OF DATE (run build.py)', '| BUILD', build, '| VERSION', ver, '' if build == ver else '<-- MISMATCH')
    sys.exit(0 if page_ok and new_sw == sw and build == ver else 1)
if new_sw != sw: open(os.path.join(here, '..', 'sw.js'), 'w', encoding='utf-8').write(new_sw)
print('index.html', len(html), 'bytes; BUILD', build, '; sw VERSION', ver, '' if build == ver else '  <-- MISMATCH: make them the same', '; sw knows', len(assets), 'files')
