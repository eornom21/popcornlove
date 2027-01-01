import sys; sys.path.insert(0,'/home/claude/mr/dave')
from play import Game
g=Game('/home/claude/mr/site',size='pc'); g.p.set_viewport_size({'width':768,'height':576})
V={'ch':('op00-ch0-op00',3.14-1.0,.52,86),'st':('op00-st0-op00',3.14-.75,.66,54),'cn':('op00-cn00-op00',3.14-.7,.66,58),'cm':('op00-cm000-op00',3.14-.7,.62,54),'hk':('op00-hk00-op00',3.14-.75,.72,66),'cm1':('op00-cm110-op00',3.14-.5,.5,70)}
if len(sys.argv)>1: V={k:V[k] for k in sys.argv[1].split(',')}
for k,(p,az,el,D) in V.items():
    g.js(f"__ar.open('{p}')"); g.settle(60)
    g.p.evaluate("a=>{const [az,el,D]=a;document.querySelectorAll('.scr,#toast').forEach(e=>e.style.display='none');const A=__ar,w=A.world,V=A.camera.position.constructor;A.meshes.forEach(m=>m.visible=false);const s=w.B.secs[2],c=new V();let n=0;const t=new V();for(const o of w.g.children)if(o.userData.sec===2){o.geometry.computeBoundingBox();o.geometry.boundingBox.getCenter(c);n++}c.applyMatrix4(A.boardG.matrixWorld);A.camera.clearViewOffset();A.camera.fov=40;A.camera.aspect=4/3;A.camera.updateProjectionMatrix();A.camera.up.set(0,1,0);A.camera.position.set(c.x+Math.sin(az)*Math.cos(el)*D,c.y+Math.sin(el)*D,c.z+Math.cos(az)*Math.cos(el)*D);A.camera.lookAt(c);A.shot(c);A.POST.blur=0;A.POST.draw()}",[az,el,D])
    g.p.screenshot(path=f'/tmp/th_{k}.png'); g.js("document.querySelectorAll('.scr').forEach(e=>e.style.display='')")
print(g.errors); g.close()
