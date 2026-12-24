"""Layout check in Chrome's engine: every page in routes.txt at several widths, using spills.js.
   python3 2035/_build/tests/spillcheck.py [widths, comma separated]
   Needs Playwright (pip install playwright; playwright install chromium). Prints only pages with a problem, then a total.
   Chrome's engine does not catch everything: Safari and Firefox size some boxes differently (see wk.swift)."""
import sys, os, threading, http.server, functools
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); site = os.path.abspath(os.path.join(here, '..', '..'))
widths = [int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else '320,360,390,430,768,1024,1280').split(',')]
routes = [r.strip().lstrip('/') for r in open(os.path.join(here, 'routes.txt')) if r.strip()]
js = open(os.path.join(here, 'spills.js')).read()
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=site)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = 0; pages = 0; errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for w in widths:
        pg = b.new_page(viewport={'width': w, 'height': 900})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{port}/'); pg.wait_for_timeout(600)
        for rt in routes:
            pg.evaluate("r => { location.hash = '#/' + r; }", rt); pg.wait_for_timeout(700 if rt.startswith(('drafts','bench')) else 300)
            line = pg.evaluate(js); pages += 1
            if ': 0 spills' not in line or 'WIDER' in line: bad += 1; print(line)
        pg.close()
    b.close()
srv.shutdown()
print(f'{pages} pages checked at widths {widths}: {bad} with a problem; script errors: {len(errs)}')
sys.exit(1 if bad or errs else 0)
