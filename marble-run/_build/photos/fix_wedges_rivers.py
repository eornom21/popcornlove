# brush marks from the real painted board laid into the flat painted places: the two wedges and the river beds
import numpy as np, cv2, json, subprocess
from PIL import Image
S='/home/claude/mr/site.v37/img/s/'; D='/home/claude/mr/site/img/s/'
br=np.array(Image.open('/home/claude/mr/site/img/m/white.webp').convert('RGB')).astype(np.float32).mean(2); br=br/cv2.GaussianBlur(br,(0,0),60)
def det(H,W,cm,rot=0): # the brush photograph, 'cm' wide per repeat
    s=int(W/33.6*cm); b=cv2.resize(br,(s,s),interpolation=cv2.INTER_AREA); b=np.rot90(b) if rot else b; b=np.block([[b,b[:,::-1]],[b[::-1],b[::-1,::-1]]]); return np.tile(b,(H//b.shape[0]+1,W//b.shape[1]+1))[:H,:W]
hx=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],np.float32)
w0=np.array(Image.open(S+'wd0.webp').convert('RGB')).astype(np.float32); H,W=w0.shape[:2]; q=W/33.6
import math
m=np.zeros((H,W),np.uint8); cx,cy,rad=1.2,.8,16.2
for mx in (1,-1):
    P=[(-15*mx,cy)]; 
    for i in range(29): f=math.pi+(math.radians(104)-math.pi)*i/28; P.append((mx*(cx+rad*math.cos(f)),cy+rad*math.sin(f)))
    t=P[-1]; P+=[(t[0],t[1]+1.4),(-15*mx,abs(cy+rad*math.sin(math.radians(104)))+2.4)]; cv2.fillPoly(m,[np.array([((x+16.8)*q,y*q) for x,y in P],np.int32)],255)
m=cv2.GaussianBlur(cv2.erode(m,np.ones((3,3),np.uint8)).astype(np.float32)/255,(0,0),.9)[...,None]
Y=w0@np.array([.3,.5,.2],np.float32); Y=Y/np.median(Y[m[...,0]>.9]); d=1+(det(H,W,15)-1)*2.4; yy,xx=np.mgrid[0:H,0:W]/q
sheen=.30*np.exp(-(((xx-7.5)*.9+(yy-6)*.5)**2)/3.2)*np.clip(d,.6,1.5)+.22*np.exp(-(((xx-27)*.9-(yy-9)*.6)**2)/4)*np.clip(d,.6,1.5)
for k,c in (('wd0','#ee86a2'),('wd1','#1c9d97'),('wd2','#efbb14')):
    p=np.clip(Y,.55,1.25)[...,None]*hx(c)*np.clip(d,.5,1.6)[...,None]; p=p+(255-p)*np.clip(sheen,0,.6)[...,None]*.75; o=w0*(1-m)+p*m; Image.fromarray(np.clip(o,0,255).astype(np.uint8)).save(D+k+'.webp',quality=84,method=5)
for L in '01':
    for c in '012':
        a=np.array(Image.open(f'{S}rv{L}{c}.webp').convert('RGB')); h=cv2.cvtColor(a,cv2.COLOR_RGB2HSV); hue={'0':(98,122),'1':(4,16),'2':(45,75)}[c]
        mm=((h[...,0]>=hue[0])&(h[...,0]<=hue[1])&(h[...,1]>(190 if c=='1' else 95))&(h[...,2]>70)).astype(np.uint8); mm=cv2.morphologyEx(mm,cv2.MORPH_OPEN,np.ones((7,7),np.uint8)); mm=cv2.GaussianBlur(mm.astype(np.float32),(0,0),1.6)[...,None]
        H,W=a.shape[:2]; d=1+(det(H,W,13,1)-1)*2.6; lo=cv2.resize(cv2.GaussianBlur(np.random.RandomState(4).rand(40,12).astype(np.float32),(0,0),1.2),(W,H),interpolation=cv2.INTER_CUBIC); lo=1+(lo-lo.mean())*.55; a=a.astype(np.float32); p=a*np.clip(d*lo,.55,1.5)[...,None]; p=p+(255-p)*np.clip((d-1.03)*2.2,0,.35)[...,None]
        Image.fromarray(np.clip(a*(1-mm)+p*mm,0,255).astype(np.uint8)).save(f'{D}rv{L}{c}.webp',quality=84,method=5)
W_=Image.new('RGB',(1500,820)); x=0
for k in ('wd0','wd1','wd2','rv00','rv01','rv02'): im=Image.open(D+k+'.webp'); im=im.resize((250,int(250*im.height/im.width))); W_.paste(im,(x,0)); x+=250
W_.save('/tmp/wdrv.png')
# the painted arrows on the floor get the same brush marks
for k in ('op01','op11','sp'):
    a=np.array(Image.open(S+k+'.webp').convert('RGB')); h=cv2.cvtColor(a,cv2.COLOR_RGB2HSV); H,W=a.shape[:2]; mm=((h[...,1]>120)&(h[...,2]>90)).astype(np.uint8)
    if k=='sp': mm[int(W/33.6*9.3):]=0
    mm[:,:int(W*2/33.6)]=0; mm[:,int(W*31.6/33.6):]=0
    mm=cv2.morphologyEx(mm,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); mm=cv2.GaussianBlur(mm.astype(np.float32),(0,0),1)[...,None]; d=1+(det(H,W,9)-1)*2.6; a=a.astype(np.float32); p=a*np.clip(d,.55,1.4)[...,None]; p=p+(255-p)*np.clip((d-1.03)*2.5,0,.4)[...,None]; Image.fromarray(np.clip(a*(1-mm)+p*mm,0,255).astype(np.uint8)).save(D+k+'.webp',quality=84,method=5)
