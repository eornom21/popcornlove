"""Shared bits for the trip app's browser tests. Serves the repo on localhost and opens the app at phone size.
Run a test:  python3 tripapp/_build/tests/t01_sample.py     (screenshots go under /tmp/ta-tests, never the repo)"""
import http.server, os, socketserver, threading, functools, json, sys
from playwright.sync_api import sync_playwright

REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
OUT = '/tmp/ta-tests'
os.makedirs(OUT, exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
Quiet.extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map, **{'.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.woff2': 'font/woff2'})


def serve():
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=REPO))
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, 'http://127.0.0.1:%d' % srv.server_address[1]


class App:
    """with App() as a:  a.open('/tripapp/t/calloway/')  ->  a.page"""
    def __init__(self, w=390, h=844, scale=2, storage=None, tz='America/New_York'):
        self.w, self.h, self.scale, self.storage, self.tz = w, h, scale, storage or {}, tz
        self.errors, self.failed = [], []
    def __enter__(self):
        self.srv, self.base = serve()
        self.pw = sync_playwright().start()
        self.browser = self.pw.chromium.launch()
        self.ctx = self.browser.new_context(viewport={'width': self.w, 'height': self.h}, device_scale_factor=self.scale, is_mobile=True, has_touch=True, timezone_id=self.tz,
                                            user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')
        # the forecast is another site: answer for it here so tests do not depend on it
        self.ctx.route('https://api.weather.gov/**', self._wx)
        self.page = self.new_page()
        return self
    def _wx(self, route):
        u = route.request.url
        if '/points/' in u:
            route.fulfill(status=200, content_type='application/geo+json', body=json.dumps({'properties': {'forecast': 'https://api.weather.gov/gridpoints/MHX/1,1/forecast'}}))
        else:
            ps = []
            for i, n in enumerate(['Today', 'Tonight', 'Sunday', 'Sunday Night', 'Monday', 'Monday Night', 'Tuesday', 'Tuesday Night']):
                ps.append({'name': n, 'isDaytime': i % 2 == 0, 'temperature': 84 - i if i % 2 == 0 else 71, 'shortForecast': ['Sunny', 'Clear', 'Partly Sunny', 'Cloudy', 'Chance Showers', 'Rain', 'Mostly Sunny', 'Clear'][i], 'probabilityOfPrecipitation': {'value': [0, 0, 10, 20, 40, 60, 5, 0][i]}})
            route.fulfill(status=200, content_type='application/geo+json', body=json.dumps({'properties': {'periods': ps}}))
    def other_phone(self):
        """A second phone with nothing saved on it: returns its page (errors land in self.errors too)."""
        ctx = self.browser.new_context(viewport={'width': self.w, 'height': self.h}, device_scale_factor=self.scale, is_mobile=True, has_touch=True, timezone_id=self.tz)
        ctx.route('https://api.weather.gov/**', self._wx)
        return self.new_page(ctx, plain=True)
    def new_page(self, ctx=None, plain=False):
        p = (ctx or self.ctx).new_page()
        p.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        p.on('pageerror', lambda e: self.errors.append('PAGEERROR ' + str(e)))
        p.on('requestfailed', lambda r: self.failed.append(r.url))
        p.on('response', lambda r: self.failed.append('%d %s' % (r.status, r.url)) if r.status >= 400 else None)
        if self.storage and not plain:
            p.add_init_script('(function(){var s=%s;try{for(var k in s)if(localStorage.getItem(k)===null)localStorage.setItem(k,s[k]);}catch(e){}})();' % json.dumps(self.storage))
        return p
    def open(self, path, wait='#main:not([hidden])', page=None):
        p = page or self.page
        p.goto(self.base + path)
        if wait: p.wait_for_selector(wait, timeout=8000)
        p.wait_for_timeout(350)
        return p
    def shot(self, name, full=False, page=None):
        path = os.path.join(OUT, name + '.png')
        (page or self.page).screenshot(path=path, full_page=full)
        return path
    def __exit__(self, *a):
        try: self.browser.close()
        finally:
            self.pw.stop(); self.srv.shutdown()


class Checks:
    def __init__(self, name): self.name, self.n, self.bad = name, 0, []
    def ok(self, cond, what):
        self.n += 1
        if not cond: self.bad.append(what); print('  FAIL', what)
    def done(self):
        print('%s: %d checks, %d failed' % (self.name, self.n, len(self.bad)))
        sys.exit(1 if self.bad else 0)
