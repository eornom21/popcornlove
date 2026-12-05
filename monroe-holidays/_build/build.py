#!/usr/bin/env python3
"""Builds monroe-holidays/index.html from _build/src (shell.html + style.css + the scripts + the map).
Run after any change:  python3 monroe-holidays/_build/build.py
Then bump BUILD in src/data.js and VERSION in sw.js to the same value before pushing."""
import os, re
here = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(here, 'src')
read = lambda n: open(os.path.join(src, n), encoding='utf-8').read()
land = open(os.path.join(here, 'land110m.txt'), encoding='utf-8').read().strip()
js = 'var LAND = "' + land + '";\n' + '\n'.join(read(n) for n in ['data.js', 'core.js', 'photos.js', 'games.js', 'deck.js', 'santa.js', 'fun.js', 'main.js'])
html = read('shell.html').replace('/*CSS*/', read('style.css')).replace('/*JS*/', js)
open(os.path.join(here, '..', 'index.html'), 'w', encoding='utf-8').write(html)
build = re.search(r"var BUILD = '(mh-v\d+)'", js).group(1)
sw = open(os.path.join(here, '..', 'sw.js'), encoding='utf-8').read()
ver = re.search(r"var VERSION = '(mh-v\d+)'", sw).group(1)
print('index.html', len(html), 'bytes; BUILD', build, '; sw VERSION', ver, '' if build == ver else '  <-- MISMATCH: make them the same')
