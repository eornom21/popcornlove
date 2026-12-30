# lines each section photo up with its shapes, matches colour, adds the shade round every block, crops and saves: process.py <outdir> [names]
import sys,json,os,numpy as np,cv2
R='/home/claude/mr/'; out=sys.argv[1]; os.makedirs(out,exist_ok=True); names=sys.argv[2].split(',') if len(sys.argv)>2 else [n for n in json.load(open(R+'names2.json')) if n not in('disc','side','bg','ground')]+['fin']
FLOOR=np.array([186,175,163.]); WOOD=np.array([226,209,189.]); OW=1024; HW,FW=15,16.8
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); enc=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-9,None)**(1/2.4)-.055)
def edges(g): g=cv2.GaussianBlur(g.astype(np.float32),(0,0),3); x=cv2.Sobel(g,cv2.CV_32F,1,0); y=cv2.Sobel(g,cv2.CV_32F,0,1); m=np.sqrt(x*x+y*y); return cv2.GaussianBlur(np.minimum(m,np.percentile(m,99)),(0,0),2)
rep={}
def job(n,src=None):
    j=json.load(open(R+f'guide/{n}.png.json')); g=json.load(open(R+f'geo/{n}.json')); G=cv2.imread(R+f'guide/{n}.png'); H,W=G.shape[:2]
    raw=cv2.imread(R+f'raw/{src or n}.png'); small=cv2.resize(raw,(W,H),interpolation=cv2.INTER_AREA)
    warp=np.eye(2,3,dtype=np.float32); cc=0
    try: cc,warp=cv2.findTransformECC(edges(cv2.cvtColor(G,cv2.COLOR_BGR2GRAY)),edges(cv2.cvtColor(small,cv2.COLOR_BGR2GRAY)),warp,cv2.MOTION_AFFINE,(3,80,1e-5),None,5)
    except cv2.error: pass
    if cc<.35 or abs(warp[0,2])>12 or abs(warp[1,2])>12 or abs(warp[0,0]-1)>.02 or abs(warp[1,1]-1)>.02: note='kept as is'; warp=np.eye(2,3,dtype=np.float32)
    else: note=''
    rep[n]=(round(float(cc),2),[round(float(v),3) for v in warp.ravel()],note)
    k=j['k']; L=j['len']; OH=round(OW*L/(2*FW)); q=OW/(2*FW) # output pixel -> cm -> guide pixel -> raw pixel
    s=k/q; A=np.array([[s,0,j['mx']*k],[0,s,j['pad']*k],[0,0,1]]); T=np.vstack([warp,[0,0,1]])@A; S=np.diag([raw.shape[1]/W,raw.shape[0]/H,1]); M=(S@T)[:2]
    im=cv2.warpAffine(raw,M,(OW,OH),flags=cv2.INTER_AREA|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    im=cv2.warpAffine(cv2.GaussianBlur(raw,(0,0),.5*raw.shape[1]/OW*.6),M,(OW,OH),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)[:,:,::-1].astype(np.float32)/255
    P=lambda q_:np.array([[ (x+FW)*q,y*q] for x,y in q_],np.float32)
    def mask(shapes): m=np.zeros((OH,OW),np.uint8); [cv2.fillPoly(m,[np.round(P([(p[0],p[1]) for p in s_])*16).astype(np.int32)],255,cv2.LINE_AA,4) for s_ in shapes]; return m.astype(np.float32)/255
    circ=lambda o:[(o['x']+o['r']*np.cos(t),o['y']+o['r']*np.sin(t)) for t in np.linspace(0,6.283,40)]
    blocks=[p['pts'] for p in g['polys'] if not p['base']]+[circ(o) for o in g['pegs']]; rail=[[(-FW,-9),(-HW,-9),(-HW,L+9),(-FW,L+9)],[(HW,-9),(FW,-9),(FW,L+9),(HW,L+9)]]
    up=mask(blocks+rail); dec=mask([d['pts'] for d in g['decals']]) if g['decals'] else np.zeros_like(up); floor=(1-up)*(1-dec); zs=[z for z in g['zones'] if z.get('k')!='bowl']; disc=mask([circ(z) for z in zs]) if zs else 0*up; floor*=1-disc
    l=lin(im); clean=cv2.erode((floor>.99).astype(np.uint8),np.ones((25,25)))>0
    if clean.sum()<4000: clean=cv2.erode((floor>.99).astype(np.uint8),np.ones((9,9)))>0
    mu=l[clean].mean(0); gain=lin(FLOOR/255)/mu; f3=cv2.GaussianBlur(cv2.dilate(floor,np.ones((5,5),np.uint8)),(0,0),.8)[...,None]
    Lm=l*gain; ok=(cv2.erode((floor>.99).astype(np.uint8),np.ones((11,11)))).astype(np.float32) # only true floor, well clear of a block's edge
    nb=lambda s_:cv2.GaussianBlur(Lm*ok[...,None],(0,0),s_)/np.maximum(cv2.GaussianBlur(ok,(0,0),s_),1e-4)[...,None]
    near=nb(9); far=nb(40); have=np.clip(cv2.GaussianBlur(ok,(0,0),9)*8,0,1)[...,None]; bl=near*have+far*(1-have); hv=np.clip(cv2.GaussianBlur(ok,(0,0),40)*50,0,1)[...,None]; bl=bl*hv+lin(FLOOR/255)*(1-hv)
    streak=np.random.default_rng(4).normal(0,1,(OH//24+2,OW)).astype(np.float32); streak=cv2.GaussianBlur(cv2.resize(streak,(OW,OH),interpolation=cv2.INTER_CUBIC),(0,0),.7)[...,None]*.09 # grain carried on under the strip beside a block, where the photo shows the block's own edge
    o3=cv2.GaussianBlur(ok,(0,0),1.)[...,None]; Lf=np.clip(bl+(Lm-bl)*1.55*o3+bl*streak*(1-o3),0,None) # floor: the video's colour, its grain a little stronger
    wood=mask([p['pts'] for p in g['polys'] if p['top'] in('pine','burn') and not p['base']]+[d['pts'] for d in g['decals'] if d.get('bowl')]+rail+[circ(o) for o in g['pegs'] if o['kind']=='peg']) if n[:2] not in('sl','ps') else mask(rail+[circ(o) for o in g['pegs'] if o['kind']=='peg'])
    if wood.max()>0:
        cw=wood>.99; wg=(lin(WOOD/255)/l[cw].mean(0))**.95; w3=cv2.GaussianBlur(wood,(0,0),1.)[...,None]; Lw=l*wg; b=cv2.GaussianBlur(Lw,(0,0),14); Lw=np.clip(b+(Lw-b)*1.25,0,None)
    else: w3=0; Lw=l
    o=l*(1-f3)+Lf*f3; o=o*(1-w3)+Lw*w3
    # shade: how much of the ceiling the blocks hide from each bit of floor (and river bed)
    pad=int(4*q); U=np.pad(up,((pad,pad),(0,0)),mode='edge'); a=0
    for sg,wt in((.2,.46),(.6,.38),(1.5,.36)): a=a+wt*cv2.GaussianBlur(U,(0,0),sg*q)[pad:-pad]
    sh=1-np.clip(a,0,.8); sh=np.where(cv2.erode(up,np.ones((7,7),np.uint8))>.5,1,sh); o*=(sh[...,None]**1.15)
    save(n,o,OH); return o,g,mask,OH
def save(n,o,OH=None):
    e=(np.clip(enc(np.clip(o,0,1)),0,1)*255+.5).astype(np.uint8); cv2.imwrite(f'{out}/{n}.png',e[:,:,::-1])
def recolour(o,m,hexc,name,gam=1.0):
    t=lin(np.array([int(hexc[i:i+2],16) for i in(1,3,5)])/255.); Y=o@np.array([.2126,.7152,.0722]); c=m>.99; r=Y/np.median(Y[c]); base=np.minimum(r,1.6)[...,None]*t; hi=np.clip(r-1.6,0,None)[...,None]*.25; m3=cv2.GaussianBlur(m,(0,0),.8)[...,None]; save(name,o*(1-m3)+(base+hi)*m3)
for n0 in names:
    suf=n0[-1] if n0[-1] in 'bcd' and not os.path.exists(R+f'guide/{n0}.png') else ''; n=n0[:-1] if suf else n0; src=n0 if suf else None; o,g,mask,OH=job(n,src); t=n[:2]
    key={'rv000':'rv00','rv100':'rv10','sn000':'sn00','sn100':'sn10','tt00':'tt','tr000':'tr00','tr010':'tr01','tr100':'tr10','tr110':'tr11','br000':'br00','br010':'br01','br100':'br10','br110':'br11','pg00':'pg0','pg10':'pg1'}.get(n,n)
    if key+suf!=n: os.replace(f'{out}/{n}.png',f'{out}/{key}{suf}.png')
    if suf: continue
    if t=='rv': m=mask([d['pts'] for d in g['decals']])*(1-mask([p['pts'] for p in g['polys']])); recolour(o,m,'#e8591f',key[:3]+'1'); recolour(o,m,'#58a84c',key[:3]+'2')
    if t=='sn': m=mask([p['pts'] for p in g['polys'] if p['top'][0]=='#']); recolour(o,m,'#dd4e35',key); recolour(o,m,'#3c9a45',key[:3]+'1'); recolour(o,m,'#2f6fd0',key[:3]+'2')
    if t=='wd': m=mask([p['pts'] for p in g['polys']]); recolour(o,m,'#25a9a2','wd1'); recolour(o,m,'#f2c21a','wd2')
for n,v in rep.items(): print(n,v)
