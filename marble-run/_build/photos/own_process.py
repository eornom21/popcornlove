# lines the photo of the loose pieces up with their outlines, matches the wood's colour, and saves the sheet the game cuts tops from
import sys,json,numpy as np,cv2
R='/home/claude/mr/'; n=sys.argv[1]; FW=16.8; OW=1024
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); enc=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-9,None)**(1/2.4)-.055)
def edges(g): g=cv2.GaussianBlur(g.astype(np.float32),(0,0),3); x=cv2.Sobel(g,cv2.CV_32F,1,0); y=cv2.Sobel(g,cv2.CV_32F,0,1); m=np.sqrt(x*x+y*y); return cv2.GaussianBlur(np.minimum(m,np.percentile(m,99)),(0,0),2)
j=json.load(open(R+f'guide/{n}.png.json')); g=json.load(open(R+f'geo/{n}.json')); G=cv2.imread(R+f'guide/{n}.png'); H,W=G.shape[:2]
raw=cv2.imread(R+f'raw/{n}.png'); small=cv2.resize(raw,(W,H),interpolation=cv2.INTER_AREA); warp=np.eye(2,3,dtype=np.float32)
cc,warp=cv2.findTransformECC(edges(cv2.cvtColor(G,cv2.COLOR_BGR2GRAY)),edges(cv2.cvtColor(small,cv2.COLOR_BGR2GRAY)),warp,cv2.MOTION_AFFINE,(3,120,1e-6),None,5); print('fit',round(cc,3),warp.round(4).tolist())
k=j['k']; L=j['len']; OH=round(OW*L/(2*FW)); q=OW/(2*FW); s=k/q
A=np.array([[s,0,j['mx']*k],[0,s,j['pad']*k],[0,0,1]]); T=np.vstack([warp,[0,0,1]])@A; S=np.diag([raw.shape[1]/W,raw.shape[0]/H,1]); M=(S@T)[:2]
im=cv2.warpAffine(cv2.GaussianBlur(raw,(0,0),.5*raw.shape[1]/OW*.6),M,(OW,OH),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)[:,:,::-1].astype(np.float32)/255
P=lambda pts:np.round(np.array([[(x+FW)*q,y*q] for x,y in pts],np.float32)*16).astype(np.int32)
circ=lambda o:[(o['x']+o['r']*np.cos(t),o['y']+o['r']*np.sin(t)) for t in np.linspace(0,6.283,48)]
shapes=[[(p[0],p[1]) for p in pl['pts']] for pl in g['polys']]+[circ(o) for o in g['pegs']]
m=np.zeros((OH,OW),np.uint8); [cv2.fillPoly(m,[P(s_)],255,cv2.LINE_AA,4) for s_ in shapes]; m=m.astype(np.float32)/255
# how well does each piece sit on its outline? (wood or paint is far from the floor's colour)
l=lin(im); fl=np.median(l[m<.01],0); d=np.linalg.norm(l-fl,axis=2); thr=.5*np.median(d[m>.99]); isw=d>thr; rep=[]
for s_ in shapes:
    mm=np.zeros((OH,OW),np.uint8); cv2.fillPoly(mm,[P(s_)],255,cv2.LINE_8,4); er=cv2.erode(mm,np.ones((9,9),np.uint8))>0; rep.append(round(float(isw[er].mean()),3))
print('worst covered',min(rep),'median',np.median(rep))
if 'pine' in n:
    WOOD=np.array([226,209,189.]); wg=(lin(WOOD/255)/l[m>.99].mean(0))**.95; lw=l*wg; b=cv2.GaussianBlur(lw,(0,0),14); l=np.clip(b+(lw-b)*1.25,0,None)
cv2.imwrite(R+f'proc/{n}.png',(np.clip(enc(np.clip(l,0,1)),0,1)*255+.5).astype(np.uint8)[:,:,::-1]); np.save(R+f'proc/{n}-mask.npy',m)
dbg=(np.clip(enc(np.clip(l,0,1)),0,1)*255).astype(np.uint8)[:,:,::-1].copy(); [cv2.polylines(dbg,[P(s_)],True,(0,255,0),1,cv2.LINE_AA,4) for s_ in shapes]; cv2.imwrite(R+f'out/{n}-fit.jpg',dbg)
