import sys,http.server,threading,functools,base64
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='/home/claude/mr/site')); threading.Thread(target=srv.serve_forever,daemon=True).start()
P=sys.argv[1]; ts=[float(x) for x in sys.argv[2].split(',')]; out=sys.argv[3]; cam=sys.argv[4] if len(sys.argv)>4 else '0'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':402,'height':874},device_scale_factor=2,has_touch=True); c.add_init_script("localStorage.setItem('mb.code','x');localStorage.setItem('ar.hinted','1');window.__arStop=true")
    pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    pg.goto(f'http://127.0.0.1:{srv.server_port}/',wait_until='networkidle')
    pg.evaluate("([P,cam])=>{window.__arSkip=1;__ar.open(P,'Test');__ar.tick(.016);__ar.startRace([0,1,2,3,4,5,6,7,8,9].map(mi=>({mi,name:'M'+mi,human:mi===0})),false);__ar.G.race.cam=+cam}",[P,cam]); pg.wait_for_load_state('networkidle'); pg.wait_for_timeout(1200)
    t=0
    for x in ts:
        n=round((x-t)*60); t=x
        pg.evaluate("n=>{window.__arSkip=1;for(let i=0;i<n;i++)__ar.tick(1/60);window.__arSkip=0;__ar.tick(1/60)}",max(0,n-1)); pg.screenshot(path=f'{out}-{x:g}.png')
    print('errors',errs[:4]); b.close()
