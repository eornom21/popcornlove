"""Rebuilds index.html from _build/src into /tmp (never into the repo) and compares it with the committed file."""
import os, re, hashlib
here = os.environ.get('MH_ROOT', os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))) + '/_build'
OUTD = os.environ.get('MH_OUT', '/tmp/mh-tests') + '/out'; os.makedirs(OUTD, exist_ok=True)
src = os.path.join(here, 'src')
read = lambda n: open(os.path.join(src, n), encoding='utf-8').read()
land = open(os.path.join(here, 'land110m.txt'), encoding='utf-8').read().strip()
order = ['data.js', 'core.js', 'photos.js', 'games.js', 'deck.js', 'santa.js', 'fun.js', 'main.js']
js = 'var LAND = "' + land + '";\n' + '\n'.join(read(n) for n in order)
html = read('shell.html').replace('/*CSS*/', read('style.css')).replace('/*JS*/', js)
cur = open(os.path.join(here, '..', 'index.html'), encoding='utf-8').read()
open(OUTD + '/index.rebuilt.html', 'w', encoding='utf-8').write(html)
open(OUTD + '/app.js', 'w', encoding='utf-8').write(js)
print('rebuilt bytes', len(html.encode()), 'committed bytes', len(cur.encode()), 'identical:', html == cur)
print('BUILD', re.search(r"var BUILD = '(mh-v\d+)'", js).group(1), 'sw VERSION', re.search(r"var VERSION = '(mh-v\d+)'", open(os.path.join(here, '..', 'sw.js')).read()).group(1))
sizes = {n: len(read(n).encode()) for n in order + ['style.css', 'shell.html']}
sizes['land110m.txt'] = len(land.encode())
for k, v in sorted(sizes.items(), key=lambda x: -x[1]): print('  %-14s %7d' % (k, v))
