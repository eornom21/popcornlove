# every screen of the game at a phone's size and a computer's: ui2.py <out> [phone|pc|all]
import sys,http.server,threading,functools,os,json
from playwright.sync_api import sync_playwright
out=sys.argv[1]; which=sys.argv[2] if len(sys.argv)>2 else 'all'; os.makedirs(out,exist_ok=True)
class Hd(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Hd,directory='/home/claude/mr/site')); threading.Thread(target=srv.serve_forever,daemon=True).start()
OWNP='ow1b03c3c3b4783c3r0508c0rabo8c0l050dw2l4c8dcmp064b40p48cak0u98ceg0'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); errs=[]
    def page(w,h,d,touch=True,safe=None):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=d,has_touch=touch); c.add_init_script("localStorage.setItem('mb.code','x');localStorage.setItem('ar.hinted','1');window.__arStop=true")
        pg=c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); pg.goto(f'http://127.0.0.1:{srv.server_port}/',wait_until='networkidle')
        if safe: pg.add_style_tag(content=':root{--sat:%dpx!important;--sab:%dpx!important}'%safe)
        pg.wait_for_timeout(900); return pg
    st=lambda pg,n=40:pg.evaluate("n=>{window.__arSkip=1;for(let i=0;i<n;i++)__ar.tick(1/60);window.__arSkip=0;__ar.tick(1/60)}",n)
    def tour(pg,tag):
        sh=lambda n:(st(pg,2),pg.screenshot(path=f'{out}/{tag}-{n}.png'))
        st(pg); sh('1home'); pg.evaluate("document.getElementById('home').scrollTo(0,420)"); sh('2home2'); pg.evaluate("document.getElementById('home').scrollTo(0,0)")
        pg.evaluate("P=>__ar.open('rv100-dm10-'+P+'-pg10','Dave’s first board')",OWNP); pg.wait_for_load_state('networkidle'); pg.wait_for_timeout(600); st(pg,90); sh('3ed')
        pg.click('#strip .pc[data-i="1"]'); st(pg,60); sh('4sel')
        pg.click('#badd'); pg.wait_for_timeout(300); sh('5pal'); pg.click('#palx')
        pg.click('#strip .pc[data-i="2"]'); st(pg,10); pg.click('#owopen'); pg.wait_for_load_state('networkidle'); pg.wait_for_timeout(500); st(pg,20); sh('6own')
        box=pg.evaluate("()=>{const c=__ar.camera,W=__ar.world.own[3],v=__ar.boardG.localToWorld(new c.position.constructor(-9,2,W.sec.y0+6)).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}")
        pg.mouse.move(*box); pg.mouse.down(); pg.mouse.move(box[0]+40,box[1]+70,steps=6); pg.mouse.up(); pg.wait_for_timeout(300); st(pg,10); sh('7ownsel')
        pg.click('#owroll'); st(pg,60*5); sh('8roll'); pg.click('#hquit'); pg.wait_for_timeout(300); st(pg,10); pg.click('#owback'); pg.wait_for_timeout(300)
        pg.click('#brace'); pg.wait_for_timeout(300); st(pg,5); sh('9setup')
        pg.click('#mgrid .mb.new'); pg.wait_for_timeout(400); st(pg,30)
        pg.evaluate("""()=>{const A=__ar,V=A.camera.position.constructor;A.PB.col=1;document.querySelector('#pbtools [data-coat]').click();A.PB.col=2;for(let k=0;k<60;k++){const a=k/60*6.283;A.pDab(new V(Math.cos(a)*.5,.86,Math.sin(a)*.5).normalize(),.12)}A.PB.col=0;A.pLay((x,y,z)=>.1-Math.abs(y+.1),.012);A.PB.col=8;for(let k=0;k<8;k++){const a=k/8*6.283;A.pDab(new V(Math.cos(a),-.55,Math.sin(a)).normalize(),.15)}}""")
        st(pg,10); sh('10paint'); pg.fill('#pbname','Old Blue'); pg.click('#pbkeep'); pg.wait_for_timeout(500); st(pg,5); sh('11setup2')
        pg.click('#sgo'); st(pg,60*7); sh('12race'); pg.evaluate("()=>{__ar.G.race.cam=2;__ar.G.race.snap=true}"); st(pg,60); sh('13over')
        pg.evaluate("()=>{const r=__ar.G.race;window.__arSkip=1;for(let i=0;i<60*70&&__ar.G.mode==='race';i++)__ar.tick(1/60);window.__arSkip=0}"); st(pg,30); sh('14res')
    if which in('phone','all'): tour(page(402,874,3,True,(59,34)),'ph')
    if which in('pc','all'): tour(page(1440,900,1,False),'pc')
    print('errors',errs[:8]); b.close()
