import sys,http.server,threading,functools
from playwright.sync_api import sync_playwright
class Hd(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Hd,directory='site')); threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); errs=[]
    def page(w,h,d,touch=True):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=d,has_touch=touch); c.add_init_script("localStorage.setItem('mb.code','x');window.__arStop=true"); pg=c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); pg.goto(f'http://127.0.0.1:{srv.server_port}/',wait_until='networkidle'); pg.wait_for_timeout(800); return pg
    st=lambda pg,n=40:pg.evaluate("n=>{window.__arSkip=1;for(let i=0;i<n;i++)__ar.tick(1/60);window.__arSkip=0;__ar.tick(1/60)}",n)
    pg=page(390,844,2); st(pg); pg.screenshot(path='race/u-home.png')
    pg.click('#bnew'); pg.wait_for_load_state('networkidle'); pg.wait_for_timeout(700); st(pg,90); pg.screenshot(path='race/u-ed.png')
    pg.click('#badd'); pg.click('#palgrid button[data-t="sn"]'); pg.wait_for_load_state('networkidle'); pg.wait_for_timeout(700); st(pg,120); pg.screenshot(path='race/u-add.png')
    pg.click('#opts button:nth-child(3)') if pg.query_selector('#opts button:nth-child(3)') else None
    pg.click('#btest'); st(pg,60*9); pg.screenshot(path='race/u-test.png')
    for cam,n in((2,'over'),(3,'front')):
        pg.evaluate("c=>{__ar.G.race.cam=c;__ar.G.race.snap=true}",cam); st(pg,60); pg.screenshot(path=f'race/u-{n}.png')
    pg.evaluate("()=>__ar.setQuality(false)"); pg.evaluate("()=>{__ar.G.race.cam=0;__ar.G.race.snap=true}"); st(pg,30); pg.screenshot(path='race/u-low.png')
    p2=page(1280,800,1,False); p2.evaluate("()=>{__ar.open('rv100-dm10-is10','t');__ar.startRace([0,1,2,3,4,5,6,7].map(mi=>({mi,name:'x',human:false})),true)}"); p2.wait_for_load_state('networkidle'); p2.wait_for_timeout(700); st(p2,60*8); p2.screenshot(path='race/u-wide.png')
    print('errors',errs); b.close()
