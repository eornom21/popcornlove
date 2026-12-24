"""Does the record book open with no signal?  Run after any change to make_sw.py, sw.js or what the page loads.

    python3 2035/_build/tests/offline_check.py

It serves the folder, opens the page once (the page registers sw.js 2.5 seconds after it loads), waits for
everything to be saved, cuts the network, then opens a spread of pages at phone and computer size. Every page
must show its numbers with no broken picture. It ends with "OFFLINE OK" or a list of what was missing."""
import os, sys, threading, http.server, functools
from playwright.sync_api import sync_playwright
site = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=site))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:%d/' % srv.server_address[1]
routes = ['', 'managers', 'managers/dave', 'managers/keith', 'h2h/nate/mattm', 'standings/all', 'records', 'robbed', 'ledger/2025',
          'seasons/2019', 'drafts/all', 'drafts/2024', 'bench', 'bench/2024', 'bench/2024/nate', 'bench/calls', 'waivers', 'drafts/value', 'champions', 'rules']
import re, json
want = len(json.loads(re.search(r'var FILES = (\{.*?\});', open(os.path.join(site, 'sw.js')).read()).group(1)))   # how many fonts and pictures sw.js keeps
bad = []
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 760}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(base); pg.wait_for_timeout(3200)
    for i in range(40):   # wait until the worker is active and has saved everything it lists
        st = pg.evaluate("""navigator.serviceWorker.getRegistration().then(r => !r || !r.active ? 'waiting' :
            caches.keys().then(ks => Promise.all(ks.map(k => caches.open(k).then(c => c.keys().then(x => k + ':' + x.length))))).then(a => a.join(' ')))""")
        if st != 'waiting' and 'rb-still:' in st and int(st.split('rb-still:')[1].split()[0]) >= want: break
        pg.wait_for_timeout(500)
    print('saved on the device:', st)
    pg.reload(); pg.wait_for_timeout(1500)
    if not pg.evaluate("!!navigator.serviceWorker.controller"): bad.append('the page is not run by sw.js after a reload')
    ctx.set_offline(True)
    for w in (390, 1280):
        pg.set_viewport_size({'width': w, 'height': 800})
        for rt in routes:
            pg.goto(base + '#/' + rt); pg.wait_for_timeout(250)
            if rt == '': pg.reload(); pg.wait_for_timeout(900)
            pg.evaluate("document.querySelectorAll('img[loading=lazy]').forEach(i => i.loading = 'eager')"); pg.wait_for_timeout(450)
            got = pg.evaluate("""({rb: !!window.RB, text: document.getElementById('app').innerText.length,
                broken: [...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.getAttribute('src')),
                fonts: document.fonts ? [...document.fonts].filter(f => f.status === 'error').length : 0})""")
            if not got['rb'] or got['text'] < 400 or got['broken'] or got['fonts']: bad.append('%s at %d wide: %s' % (rt or 'home', w, got))
    if errs: bad.append('script errors: %s' % errs[:3])
    b.close()
srv.shutdown()
print('OFFLINE OK: %d pages at 2 widths, every one with its numbers and pictures' % len(routes) if not bad else 'OFFLINE PROBLEMS:\n  ' + '\n  '.join(bad))
sys.exit(1 if bad else 0)
