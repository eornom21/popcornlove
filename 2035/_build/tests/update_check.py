"""Does the saved copy behave when the host is slow, down, or has a new version?  Run after any change to make_sw.py.

    python3 2035/_build/tests/update_check.py

It works on a throwaway copy of the folder, served at /2035/ as on the real site, and checks, in order:
  1. a slow host (7 seconds an answer): the page still shows, from the saved copy, in about 4 seconds;
  2. a host that is down: the page shows at once from the saved copy;
  3. a new version (new ?v= stamp, changed numbers): an open phone shows the new numbers on its next load,
     and the new version's install does not download a single font or picture again;
  4. after the phone closes and reopens the page, the new version is in charge and the old page copy is gone.
It ends with "UPDATE OK" or a list of what went wrong."""
import json, os, re, sys, time, shutil, tempfile, threading, subprocess, http.server, functools
from playwright.sync_api import sync_playwright
site = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
root = tempfile.mkdtemp(prefix='rb-update-'); copy = os.path.join(root, '2035')
shutil.copytree(site, copy, ignore=shutil.ignore_patterns('seasons', 'tests', '__pycache__'))
hits = []; SLOW = {'on': False}
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        hits.append(self.path)
        if SLOW['on'] and re.search(r'^/2035/($|\?|index\.html|data\.js|draft\.js|bench\.js)', self.path): time.sleep(7)
        try: return super().do_GET()
        except (BrokenPipeError, ConnectionResetError): pass
def serve(port=0):
    s = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Q, directory=root)); s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start(); return s
srv = serve(); port = srv.server_address[1]; base = 'http://127.0.0.1:%d/2035/' % port
bad = []; say = lambda ok, what: (print(('  ok   ' if ok else '  FAIL ') + what), None if ok else bad.append(what))
shown = "(() => ({rb: !!window.RB, text: document.getElementById('app').innerText.length, mark: window.RB && window.RB.meta.mark || ''}))()"
state = """navigator.serviceWorker.getRegistration().then(r => caches.keys().then(ks => Promise.all(ks.map(k => caches.open(k).then(c => c.keys().then(x => k + ':' + x.length)))))
    .then(a => ({active: !!(r && r.active), waiting: !!(r && r.waiting), ctl: !!navigator.serviceWorker.controller, caches: a.sort().join(' ')})))"""
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 760}); pg = ctx.new_page()
    pg.goto(base); pg.wait_for_timeout(3200)
    for i in range(40):
        st = pg.evaluate(state)
        if st['active'] and ('rb-still:%d' % len(json.loads(re.search(r'var FILES = (\{.*?\});', open(os.path.join(copy, 'sw.js')).read(), re.S).group(1)))) in st['caches'] or (st['active'] and i > 30): break
        pg.wait_for_timeout(500)
    pg.reload(); pg.wait_for_timeout(1200); st = pg.evaluate(state)
    say(st['ctl'], 'first version installed and in charge after one reload (%s)' % st['caches'])
    old = re.search(r'rb-(\w+):', st['caches'].replace('rb-still', '')).group(1)
    # 1. slow host
    SLOW['on'] = True; t0 = time.time(); pg.reload(); pg.wait_for_function("window.RB && document.getElementById('app').innerText.length > 400", timeout=20000); dt = time.time() - t0; SLOW['on'] = False
    say(3.5 < dt < 6.5, 'slow host: page shown from the saved copy after %.1f seconds (wanted about 4)' % dt)
    pg.wait_for_timeout(7500)   # let the slow answers finish
    # 2. host down
    srv.shutdown(); srv.server_close(); t0 = time.time(); pg.reload(); pg.wait_for_function("window.RB && document.getElementById('app').innerText.length > 400", timeout=20000); dt = time.time() - t0
    say(dt < 2.5, 'host down: page shown from the saved copy after %.1f seconds' % dt)
    # 3. a new version on the host
    idx = os.path.join(copy, 'index.html'); h = open(idx).read(); new = old[:-1] + ('y' if old[-1] != 'y' else 'x'); open(idx, 'w').write(h.replace('?v=' + old, '?v=' + new))
    with open(os.path.join(copy, 'data.js'), 'a') as f: f.write("\nwindow.RB.meta.mark='new numbers';\n")
    subprocess.run([sys.executable, os.path.join(copy, '_build', 'make_sw.py')], check=True, capture_output=True)
    srv = serve(port); del hits[:]
    pg.reload(); pg.wait_for_function("window.RB && document.getElementById('app').innerText.length > 400", timeout=20000); got = pg.evaluate(shown)
    say(got['mark'] == 'new numbers', 'new version on the host: an open phone shows the new numbers on its next load')
    pg.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())")
    for i in range(40):
        st = pg.evaluate(state)
        if st['waiting']: break
        pg.wait_for_timeout(500)
    say(st['waiting'], 'the new version installs and waits its turn while the page is open (%s)' % st['caches'])
    say(not [x for x in hits if re.search(r'^/2035/fonts/|-512\.webp|-800\.webp', x)], 'its install downloaded no font or picture again (%d font and picture requests)' % len([x for x in hits if re.search(r'^/2035/fonts/|-512\.webp|-800\.webp', x)]))
    # 4. close and reopen
    pg.close(); pg = ctx.new_page(); pg.goto(base); pg.wait_for_function("window.RB && document.getElementById('app').innerText.length > 400", timeout=20000); pg.wait_for_timeout(1500); st = pg.evaluate(state); got = pg.evaluate(shown)
    say(st['ctl'] and ('rb-' + new + ':') in st['caches'] and ('rb-' + old + ':') not in st['caches'] and ('rb-still:%d' % len(json.loads(re.search(r'var FILES = (\{.*?\});', open(os.path.join(copy, 'sw.js')).read(), re.S).group(1)))) in st['caches'], 'after closing and reopening, the new version is in charge and the old page copy is gone (%s)' % st['caches'])
    say(got['mark'] == 'new numbers', 'and it still shows the new numbers')
    ctx.set_offline(True); pg.reload(); pg.wait_for_function("window.RB && document.getElementById('app').innerText.length > 400", timeout=20000); got = pg.evaluate(shown)
    say(got['mark'] == 'new numbers', 'with no signal it shows the new numbers too')
    b.close()
srv.shutdown(); shutil.rmtree(root, ignore_errors=True)
print('UPDATE OK' if not bad else 'UPDATE PROBLEMS: %d' % len(bad)); sys.exit(1 if bad else 0)
