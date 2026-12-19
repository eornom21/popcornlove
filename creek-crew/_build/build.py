#!/usr/bin/env python3
"""Builds creek-crew/index.html from _build/src (shell.html + style.css + core.js, push.js, app.js) and
writes the list of pictures and fonts into sw.js. Run after any change:  python3 creek-crew/_build/build.py
Bump BUILD in src/app.js and VERSION in sw.js to the same value before pushing.
`build.py --check` writes nothing and says whether both are up to date."""
import os, re, sys, json, hashlib
CHECK = '--check' in sys.argv
here = os.path.dirname(os.path.abspath(__file__)); src = os.path.join(here, 'src'); root = os.path.join(here, '..')
read = lambda n: open(os.path.join(src, n), encoding='utf-8').read()
js = '\n'.join(read(n) for n in ['core.js', 'push.js', 'app.js'])
html = read('shell.html').replace('/*CSS*/', read('style.css')).replace('/*JS*/', js)
ip = os.path.join(root, 'index.html')
page_ok = os.path.isfile(ip) and open(ip, encoding='utf-8').read() == html
if not CHECK: open(ip, 'w', encoding='utf-8').write(html)
build = re.search(r"var BUILD = '(cc-v\d+)'", js).group(1)
sw = open(os.path.join(root, 'sw.js'), encoding='utf-8').read()
ver = re.search(r"var VERSION = '(cc-v\d+)'", sw).group(1)
assets = {}
for base, dirs, files in os.walk(root):
    dirs[:] = [d for d in dirs if not d.startswith('_') and not d.startswith('.')]
    for f in files:
        p = os.path.relpath(os.path.join(base, f), root).replace(os.sep, '/')
        if p in ('index.html', 'sw.js'): continue
        assets[p] = hashlib.sha1(open(os.path.join(base, f), 'rb').read()).hexdigest()[:10]
new_sw = re.sub(r'/\*ASSETS\*/.*?/\*END\*/', lambda m: '/*ASSETS*/' + json.dumps(assets, sort_keys=True, separators=(',', ':')) + '/*END*/', sw, count=1, flags=re.S)
if CHECK:
    print('index.html:', 'up to date' if page_ok else 'OUT OF DATE', '| sw.js file list:', 'up to date' if new_sw == sw else 'OUT OF DATE', '| BUILD', build, '| VERSION', ver, '' if build == ver else '<-- MISMATCH')
    sys.exit(0 if page_ok and new_sw == sw and build == ver else 1)
if new_sw != sw: open(os.path.join(root, 'sw.js'), 'w', encoding='utf-8').write(new_sw)
print('index.html', len(html), 'bytes; BUILD', build, '; sw VERSION', ver, '' if build == ver else '  <-- MISMATCH', '; sw knows', len(assets), 'files')
