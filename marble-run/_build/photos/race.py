# plays a real race in the page at phone size and saves pictures: race.py <site> <out> <pack> <cam> t1,t2,... [w h dpr]
import sys,http.server,threading,functools,os,base64
from playwright.sync_api import sync_playwright
site,out,pack,cam=sys.argv[1:5]; ts=[float(x) for x in sys.argv[5].split(',')]; W,H,D=[int(x) for x in sys.argv[6:9]] if len(sys.argv)>8 else (390,844,2)
os.makedirs(out,exist_ok=True)
class Hd(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Hd,directory=site)); threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':W,'height':H},device_scale_factor=D,has_touch=True); c.add_init_script("localStorage.setItem('mb.code','x');localStorage.setItem('ar.hinted','1');window.__arStop=true")
    pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    pg.goto(f'http://127.0.0.1:{srv.server_port}/',wait_until='networkidle'); pg.evaluate("([P,cam])=>{window.__arSkip=1;localStorage.setItem('ar.cam',cam);__ar.open(P,'Test');__ar.tick(.016);const n=[0,1,2,3,4,5,6,7,8,9];__ar.startRace(n.map(mi=>({mi,name:'M'+mi,human:mi===0})),false);__ar.G.race.cam=+cam}",[pack,cam]); pg.wait_for_load_state('networkidle'); pg.wait_for_timeout(1200)
    t=0
    for x in ts:
        n=round((x-t)*60); t=x
        pg.evaluate("n=>{window.__arSkip=1;for(let i=0;i<n;i++)__ar.tick(1/60);window.__arSkip=0;__ar.tick(1/60)}",max(0,n-1)); pg.screenshot(path=f'{out}/{cam}-{x:g}.png')
    print('errors',errs[:4]); b.close()
