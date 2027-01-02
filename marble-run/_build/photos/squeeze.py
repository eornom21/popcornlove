# the Squeeze's caution stripes: the painted board's photograph (raw/m-stripe.png) laid on the two blocks of the red Squeeze's photograph, keeping that one's floor, rails, gloss and edges
import sys, numpy as np; from PIL import Image, ImageDraw, ImageFilter
S=sys.argv[1]+'/img/s/'; raw=sys.argv[2]; K=1024/33.6; base=Image.open(S+'fn1.webp').convert('RGB'); W,H=base.size; b=np.asarray(base).astype(float)
pts=[(-15.3,1),(-1.38,14),(-1.38,21),(-15.3,21)]; pr=[(15.3,3),(15.3,21),(1.38,21),(1.38,14)]; SS=4; m=Image.new('L',(W*SS,H*SS),0); d=ImageDraw.Draw(m)
for q in (pts,pr): d.polygon([((x*K+512)*SS,y*K*SS) for x,y in q],fill=255)
d.rectangle([0,0,(512-15.03*K)*SS,H*SS],fill=0); d.rectangle([(512+15.03*K)*SS,0,W*SS,H*SS],fill=0)
m=np.asarray(m.resize((W,H),Image.LANCZOS).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.7))).astype(float)/255
t=Image.open(raw).convert('RGB'); n=int(21*K*float(sys.argv[3] if len(sys.argv)>3 else 1.25)); t=t.resize((n,n),Image.LANCZOS); T=np.zeros((H,W,3)); w=512; c=np.asarray(t).astype(float)[:H,:w]; T[:c.shape[0],512-w:512]=c[:,::-1]; T[:c.shape[0],512:]=c
# the gloss already on the red paint: how far its green and blue stand above plain red
g=np.clip((b[...,1]+b[...,2])/2-28,0,255)[...,None]*m[...,None]; g=np.asarray(Image.fromarray(np.clip(g[...,0],0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))).astype(float)[...,None]
red=(b[...,0]-np.maximum(b[...,1],b[...,2])>70); b[red]=b[red]*[.16,.5,.5]+8 # no red left showing at the edges
out=b*(1-m[...,None])+np.clip(T*.97+g*.55,0,255)*m[...,None]; im=Image.fromarray(out.astype(np.uint8)); im.save(S+'fn0.webp',quality=88,method=6); im.save('/tmp/fn0.png')
