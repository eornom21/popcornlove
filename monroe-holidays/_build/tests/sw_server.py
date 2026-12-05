"""A stand-in for the Worker's file serving (worker.js site()): the same Cache-Control headers
('no-cache' for the page, sw.js and the manifest; 'public, max-age=600' for everything else), serving a COPY of the app
from a scratch copy of the site. Control: GET /__ctl?mode=ok|502|hang&secs=N. Usage: python3 sw_server.py <port> <dir>"""
import http.server, sys, os, time, re, urllib.parse, threading
PORT = int(sys.argv[1]); ROOT = sys.argv[2]
STATE = {'mode': 'ok', 'secs': 20}
FRESH = re.compile(r'^/(index\.html|sw\.js|manifest\.webmanifest)?$')
class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def translate_path(self, path):
        p = urllib.parse.urlparse(path).path
        return os.path.join(ROOT, p.lstrip('/')) if p != '/' else os.path.join(ROOT, 'index.html')
    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == '/__ctl':
            q = urllib.parse.parse_qs(u.query); STATE['mode'] = q.get('mode', ['ok'])[0]; STATE['secs'] = float(q.get('secs', ['20'])[0])
            b = b'ok'; self.send_response(200); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b); return
        fresh = bool(FRESH.match(u.path))
        if fresh and u.path != '/sw.js' and u.path != '/manifest.webmanifest':
            if STATE['mode'] == '502':      # what worker.js returns when GitHub Pages does not answer with 200
                b = b'Not found'; self.send_response(502); self.send_header('Content-Type', 'text/plain;charset=UTF-8'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b); return
            if STATE['mode'] == 'hang': time.sleep(STATE['secs'])
        f = self.translate_path(self.path)
        if not os.path.isfile(f):
            b = b'Not found'; self.send_response(404); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b); return
        data = open(f, 'rb').read()
        self.send_response(200)
        self.send_header('Content-Type', self.guess_type(f))
        self.send_header('Cache-Control', 'no-cache' if fresh else 'public, max-age=600')
        self.send_header('X-Robots-Tag', 'noindex, nofollow')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers(); self.wfile.write(data)
http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
