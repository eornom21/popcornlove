"""Harness for playing Uncle Dave's Marble Maze in a test browser.

    from play import Game
    g = Game('/home/claude/mr/dave/r1/site', size='iphone')     # 'iphone' 402x874, 'iphone-max' 440x956, 'iphone-wide' 874x402 (on its side), 'pc' 1440x900, 'pc-small' 1280x720, 'pc-big' 1920x1080
    g.shot('/home/claude/mr/dave/r1/shots/01-front.png')        # a picture of the screen as a person would see it (then look at it with the Read tool)
    g.click('#bnew'); g.settle()                                # press something (CSS selector); settle() lets the page finish and draws a few frames
    g.tap(200, 400)                                              # a finger tap or mouse click at a spot on the screen
    g.drag(200, 400, 260, 520)                                   # drag from one spot to another (finger on phone sizes, mouse on PC sizes)
    g.run(5)                                                     # let 5 seconds of game time go by (a race runs at real speed; this steps it without waiting)
    g.text('#edmsg')                                             # read what a part of the screen says
    g.visible('button')                                          # list of [text, x, y, w, h] for everything of that kind that can be seen and pressed right now
    g.js("__ar.G.mode")                                          # run JavaScript in the page; __ar is the game's test hook (G.mode is the screen: home, ed, own, paint, race, res)
    g.key('Escape'); g.type('#edname', 'My board'); g.scroll('#home', 600); g.wheel(700, 400, -300)
    g.errors                                                     # anything the page complained about
    g.close()

The page is driven frame by frame (it does not run by itself), so always call g.settle() or g.run(seconds) before g.shot().
Sound cannot be heard here, and nothing here can tell how a thumb feels on glass."""
import http.server, threading, functools
from playwright.sync_api import sync_playwright
SIZES = {'og': (1200, 630, 2, False, None), 'iphone': (402, 874, 3, True, (59, 34)), 'iphone-max': (440, 956, 3, True, (62, 34)), 'iphone-wide': (874, 402, 3, True, (0, 21)), 'pc': (1440, 900, 1, False, None), 'pc-small': (1280, 720, 1, False, None), 'pc-big': (1920, 1080, 1, False, None)}
class _H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
class Game:
    def __init__(self, site, size='iphone', url='', store=None, guest=False):
        w, h, d, touch, safe = SIZES[size]; self.touch = touch; self.size = (w, h)
        self.srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(_H, directory=site)); threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.pw = sync_playwright().start(); self.b = self.pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
        self.c = self.b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=min(d, 2), has_touch=touch)
        init = "window.__arStop=true;window.__arApi='http://127.0.0.1:8791';" + ("" if guest else "if(!sessionStorage.getItem('seeded')){localStorage.setItem('ar.code','\"testmarbles\"');localStorage.setItem('ar.who','\"Tester\"');}") + ''.join("if(!sessionStorage.getItem('seeded'))localStorage.setItem(%r,%r);" % (k, v) for k, v in (store or {}).items()) + "sessionStorage.setItem('seeded','1');"
        self.c.add_init_script(init); self.p = self.c.new_page(); self.errors = []
        self.p.on('pageerror', lambda e: self.errors.append(str(e))); self.p.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        self.base = f'http://127.0.0.1:{self.srv.server_port}/'; self.p.goto(self.base + url, wait_until='networkidle')
        if safe: self.p.add_style_tag(content=':root{--sat:%dpx!important;--sab:%dpx!important%s}' % (safe + (';--sal:59px!important;--sar:59px!important' if w > h else '',)))
        self.p.wait_for_timeout(900); self.settle()
    def goto(self, url=''): self.p.goto(self.base + url, wait_until='networkidle'); self.p.wait_for_timeout(900); self.settle()
    def frames(self, n=30): self.p.evaluate("n=>{window.__arSkip=1;for(let i=0;i<n;i++)__ar.tick(1/60);window.__arSkip=0;__ar.tick(1/60)}", n)
    def settle(self, n=40):
        try: self.p.wait_for_load_state('networkidle', timeout=8000)
        except Exception: pass
        self.p.wait_for_timeout(350); self.frames(n)
    def run(self, seconds): self.frames(max(1, round(seconds * 60)))
    def shot(self, path): self.frames(1); self.p.screenshot(path=path); return path
    def click(self, sel, **k): self.p.click(sel, **k)
    def tap(self, x, y):
        if self.touch: self.p.touchscreen.tap(x, y)
        else: self.p.mouse.click(x, y)
    def drag(self, x0, y0, x1, y1, steps=8):
        if self.touch:
            cdp = self.c.new_cdp_session(self.p); pt = lambda x, y: [{'x': x, 'y': y, 'id': 1}]
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pt(x0, y0)})
            for i in range(1, steps + 1): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pt(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps)}); self.p.wait_for_timeout(16)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); cdp.detach()
        else:
            self.p.mouse.move(x0, y0); self.p.mouse.down(); self.p.mouse.move(x1, y1, steps=steps); self.p.mouse.up()
        self.p.wait_for_timeout(120)
    def wheel(self, x, y, dy): self.p.mouse.move(x, y); self.p.mouse.wheel(0, dy)
    def key(self, k): self.p.keyboard.press(k)
    def type(self, sel, text): self.p.fill(sel, text)
    def scroll(self, sel, y): self.p.evaluate("([s,y])=>document.querySelector(s).scrollTo(0,y)", [sel, y])
    def text(self, sel):
        e = self.p.query_selector(sel); return e.inner_text() if e else None
    def visible(self, sel='button'):
        return self.p.evaluate("""s=>[...document.querySelectorAll(s)].map(e=>{const r=e.getBoundingClientRect(),c=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return (r.width>0&&r.height>0&&c&&(c===e||e.contains(c)||c.contains(e)))?[(e.innerText||e.getAttribute('aria-label')||e.id||'').trim().slice(0,40),Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]:null}).filter(Boolean)""", sel)
    def js(self, code): return self.p.evaluate(code if code.strip().startswith('(') or '=>' in code[:40] else '()=>(' + code + ')')
    def board_to_screen(self, x, y, h=0):
        "where a spot on the board (centimetres across from the middle, centimetres down the board) is on the screen"
        return self.p.evaluate("([x,y,h])=>{const c=__ar.camera,v=__ar.boardG.localToWorld(new c.position.constructor(x,h,y)).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}", [x, y, h])
    def close(self): self.b.close(); self.pw.stop(); self.srv.shutdown()
