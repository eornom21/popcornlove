# draws the top-down guide picture for a section, padded with plain floor to a standard shape. guide.py <geo.json> <out.png> <W:H> [y0 len]
import sys,json,math,random
from PIL import Image,ImageDraw,ImageFilter
g=json.load(open(sys.argv[1])); out=sys.argv[2]; aw,ah=map(int,sys.argv[3].split(':')); 
y0=float(sys.argv[4]) if len(sys.argv)>4 else 0; L=float(sys.argv[5]) if len(sys.argv)>5 else g['len']
HWR=16.8; HCM=max(2*HWR*ah/aw,L+1.6); WCM=HCM*aw/ah; MX=(WCM-2*HWR)/2; pad=(HCM-L)/2
W=1024; k=W/WCM; H=round(W*ah/aw); ss=2; K=k*ss
P=lambda q:((q[0]+HWR+MX)*K,(q[1]-y0+pad)*K)
random.seed(3)
def grain(col,dark,n,horiz=False,amp=1.5,a=70):
    im=Image.new('RGB',(W*ss,H*ss),col); d=ImageDraw.Draw(im,'RGBA')
    N=W*ss if not horiz else H*ss; M=H*ss if not horiz else W*ss
    for i in range(n):
        c=random.uniform(0,N); ph=random.uniform(0,6); pts=[]
        for t in range(0,M+40,40):
            v=c+math.sin(t/260+ph)*amp*K*.3; pts.append((v,t) if not horiz else (t,v))
        d.line(pts,fill=dark+(random.randint(20,a),),width=random.randint(1,5))
    return im
floor=grain((176,166,156),(110,98,88),420); pine=grain((236,214,176),(190,150,100),150,horiz=True)
im=floor.copy()
def mask(pts):
    m=Image.new('L',im.size,0); ImageDraw.Draw(m).polygon([P(q) for q in pts],fill=255); return m
hexc=lambda c:tuple(int(c[i:i+2],16) for i in (1,3,5))
def fill(m,top):
    if top=='checker':
        ck=Image.new('RGB',im.size); d=ImageDraw.Draw(ck); s=4*K
        for i in range(-1,int(im.size[0]/s)+2):
            for j in range(-1,int(im.size[1]/s)+2): d.rectangle([i*s,j*s,i*s+s,j*s+s],fill=(246,246,242) if (i+j)%2 else (18,18,20))
        im.paste(ck,(0,0),m)
    elif top in('pine','burn'): im.paste(pine,(0,0),m)
    elif top=='carbon': im.paste((38,40,46),(0,0),m)
    elif top=='clear': im.paste((214,224,226),(0,0),m)
    else: im.paste(hexc(top),(0,0),m)
for D in g['decals']:
    fill(mask(D['pts']),D['col'])
    if D.get('bowl'): # a dished bowl: rings, darker toward the middle
        xs=[q[0] for q in D['pts']]; ys=[q[1] for q in D['pts']]; cx=(min(xs)+max(xs))/2; cy=(min(ys)+max(ys))/2; rr=(max(xs)-min(xs))/2; d=ImageDraw.Draw(im,'RGBA')
        for i in range(26):
            f=1-i/26; c=P((cx,cy)); r=rr*f*K; d.ellipse([c[0]-r,c[1]-r,c[0]+r,c[1]+r],fill=(150,112,70,9),outline=(120,84,50,70),width=2)
for z in [z for z in g['zones'] if z.get('k')!='bowl']:
    m=Image.new('L',im.size,0); c=P((z['x'],z['y'])); r=z['r']*K; ImageDraw.Draw(m).ellipse([c[0]-r,c[1]-r,c[0]+r,c[1]+r],fill=255); im.paste((196,180,150),(0,0),m)
def shadow(m):
    global im
    b=m.filter(ImageFilter.GaussianBlur(.45*K)); im=Image.composite(Image.new('RGB',im.size,(40,34,30)),im,b.point(lambda v:int(min(255,v*1.1)*.75)))
def circ(o,r):
    m=Image.new('L',im.size,0); c=P((o['x'],o['y'])); r*=K; ImageDraw.Draw(m).ellipse([c[0]-r,c[1]-r,c[0]+r,c[1]+r],fill=255); return m
allm=Image.new('L',im.size,0)
from PIL import ImageChops
for p in g['polys']: allm=ImageChops.lighter(allm,mask(p['pts']))
for o in g['pegs']: allm=ImageChops.lighter(allm,circ(o,o['r']))
rail=Image.new('L',im.size,0); d=ImageDraw.Draw(rail)
if not out.split('/')[-1].startswith('own'): # a sheet of loose pieces has no rails
    d.rectangle([MX*K,0,(MX+1.8)*K,im.size[1]],fill=255); d.rectangle([im.size[0]-(1.8+MX)*K,0,im.size[0]-MX*K,im.size[1]],fill=255); allm=ImageChops.lighter(allm,rail)
shadow(allm); im.paste(Image.blend(pine,Image.new('RGB',im.size,(190,140,80)),.35),(0,0),rail)
if MX>.02 and not out.split('/')[-1].startswith('own'):
    d=ImageDraw.Draw(im); d.rectangle([0,0,MX*K,im.size[1]],fill=(16,15,16)); d.rectangle([im.size[0]-MX*K,0,im.size[0],im.size[1]],fill=(16,15,16))
def clip_x(q): return q if out.split('/')[-1].startswith('own') else [max(-15.05,min(15.05,q[0])),q[1]]
for p in sorted(g['polys'],key=lambda p:p['base']):
    m=mask([clip_x(q) for q in p['pts']]); fill(m,p['top'])
    if any(q[2] for q in p['pts']): # the carved slope beside the river
        band=Image.new('L',im.size,0); d=ImageDraw.Draw(band)
        for q in p['pts']:
            if q[2]: c=P(q); rr=q[2]*K; d.ellipse([c[0]-rr,c[1]-rr,c[0]+rr,c[1]+rr],fill=255)
        im.paste(Image.blend(pine,Image.new('RGB',im.size,(150,104,62)),.42),(0,0),ImageChops.multiply(band,m))
for o in g['pegs']:
    fill(circ(o,o['r']),'pine' if o['kind']=='peg' else ('#c8261e' if o['kind']=='bumper' else 'clear')); fill(circ(o,o['r']*(.62 if o['kind']=='peg' else .7)),o['cap'] if o['kind']!='clear' else '#b0a69c') if o['kind']!='peg' else None
for o in g['dots']: fill(circ(o,o['r']),o['col'])
im=im.resize((W,H),Image.LANCZOS); im.save(out); json.dump({'pad':pad,'mx':MX,'k':k,'len':L,'y0':y0},open(out+'.json','w')); print(out,W,H,'pad cm',round(pad,1),'side',round(MX,1))
