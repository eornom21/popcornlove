# renders the game at the same spots and angles as the video frames. usage: shots.py <site dir> <out dir> [names,comma] [--post]
import sys,http.server,threading,functools,json
from playwright.sync_api import sync_playwright
site,out=sys.argv[1],sys.argv[2]; only=sys.argv[3].split(',') if len(sys.argv)>3 and sys.argv[3] else None
import os; os.makedirs(out,exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=site)); threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{srv.server_port}/'
P='rv100-dm10-is10-tr000-pg10-sl1-br100-tt00-ln0-ac0-sn100-wd0-dm00'
# name: (section index, eye [x,h,y from section start], look [x,h,y], fov, up: 'cam' or 'down', marbles [[colour index,x,y]...])
S={
'0.5':(0,[0,20,-16],[0,0,17],62,'cam',None),
'3':(1,[1,26,-4],[0,0,31],62,'cam',[[0,1,18],[1,6,13],[7,-4,31],[5,-2,32],[4,-3,29],[9,-5,27],[2,-6,28],[8,2,34],[6,4,37],[3,5,35]]),
'6':(1,[-1,30,48],[0,0,85],62,'cam',[[1,1.5,69],[2,3,78],[4,-1,81],[3,-3.6,88.5],[0,-4.8,92.6],[8,-7.6,95],[9,-7.6,97],[7,-7.2,99],[5,-9.6,98.6],[6,-2.4,101]]),
'10':(2,[1,30,0],[0,0,31],62,'cam',[[4,7.5,17],[2,2.6,30],[0,4.2,31],[8,-2.4,33],[5,-7,33],[9,2.5,37],[3,11,26],[7,7,44],[6,-7,45]]),
'15':(3,[1,30,14],[0,0,40],62,'cam',[[3,-10.6,27],[2,11,30],[0,9.5,38],[9,12.2,43],[8,-12,39],[7,0,47.4],[5,2,46.6],[6,-2.6,50]]),
'22':(4,[0,46,17],[0,0,17.02],50,'down',[[5,8,12],[6,9,14],[7,-1,24],[0,-1,26.5],[2,-1,29]]),
'30':(5,[0,46,16],[0,0,16.02],50,'down',[[6,5,9],[7,-2.5,14.5],[5,0,21.4],[0,-7,27]]),
'40':(7,[0,46,19],[0,0,19.02],50,'down',[[6,5,8],[0,2,18.6],[7,-3,19.3],[5,4,27.5],[2,8,28.5]]),
'50':(8,[0,52,24],[0,0,24.02],50,'down',[[0,.5,11],[6,-3,18],[5,1.5,18],[7,5.5,18.5],[2,-2.6,21],[8,7.6,43],[4,0,52]]),
'74':(10,[0,28,-6],[0,0,19],62,'cam',[[1,3,5],[5,1.6,14],[0,3,13],[4,-7,17],[3,-1,19],[2,-4,24],[6,0,24],[9,8,23]]),
'86':(11,[0,56,20],[0,0,20.02],50,'down',[[4,1.8,16],[2,-6,23],[9,-2,30.5],[3,2,30],[5,7,38]]),
'98':(3,[0,50,30],[0,0,30.02],50,'down',[[4,4.6,14],[9,-4,22.8],[3,0,22.8],[2,3.4,22.4],[7,-7,33],[5,-8.6,35]]),
'120':(12,[0,46,14],[0,0,14.02],50,'down',[[7,6.6,8],[9,1.5,12.4]]),
'127':(14,[0,56,24],[0,0,24.02],50,'down',[[9,-4.6,16],[7,2.8,17.4]]),
}
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':583,'height':1036},device_scale_factor=1); 
    c.add_init_script("localStorage.setItem('mb.code','x');localStorage.setItem('ar.hinted','1');window.__arStop=true")
    pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    pg.goto(url,wait_until='networkidle'); pg.add_style_tag(content='body>*:not(canvas){display:none!important}')
    if not pg.evaluate('()=>!!window.__ar'): print('NOT LOADED',errs); sys.exit(1)
    pg.evaluate("P=>{window.__arSkip=1;__ar.open(P,'t');__ar.tick(.016)}",P); pg.wait_for_load_state('networkidle'); pg.wait_for_timeout(1500)
    for n,(sec,eye,look,fov,up,ms) in S.items():
        if only and n not in only: continue
        pg.evaluate("""([sec,eye,look,fov,up,ms])=>{const A=__ar,B=A.world.B,s=B.secs[sec],bg=A.boardG,V=A.camera.position.constructor;
          const y0=s.y0; A.highlight&&A.highlight([],false); if(A.world.hi)A.world.hi.visible=false;
          if(ms){A.meshes.forEach(m=>m.visible=false);ms.forEach(([k,x,y],i)=>{const m=A.meshes[k];m.visible=true;m.position.set(x,.8,y0+y);m.rotation.set(i,i*2,i*3)})}
          else A.meshes.forEach((m,k)=>{m.visible=k<B.starts.length;});
          const w=(q)=>new V(q[0],q[1],q[2]+y0).applyMatrix4(bg.matrixWorld);
          const e=w(eye),l=w(look),c=A.camera; c.fov=fov;c.aspect=innerWidth/innerHeight;c.clearViewOffset();c.position.copy(e);
          c.up.set(0,1,0); if(up==='down'){const u=new V(0,0,-1).transformDirection(bg.matrixWorld);c.up.copy(u)} c.lookAt(l);c.updateProjectionMatrix();c.updateMatrixWorld();
          window.__shot=l; if(A.shot)A.shot(l); else {A.scene.traverse(o=>{if(o.isDirectionalLight&&o.castShadow){const d=[.36,.86,-.36];o.position.set(l.x+d[0]*300,l.y+d[1]*300,l.z+d[2]*300);o.target.position.copy(l);const k=o.shadow.camera;k.left=-95;k.right=95;k.top=95;k.bottom=-95;k.near=10;k.far=800;k.updateProjectionMatrix();o.updateMatrixWorld();o.target.updateMatrixWorld()}});A.renderer.render(A.scene,c)}
        }""",[sec,eye,look,fov,up,ms])
        url_=pg.evaluate("()=>{const A=__ar;if(A.shot)A.shot(window.__shot);else A.renderer.render(A.scene,A.camera);return A.renderer.domElement.toDataURL('image/png')}")
        import base64; open(f'{out}/{n}.png','wb').write(base64.b64decode(url_.split(',')[1]))
    print('errors',errs[:5]); b.close()
