# cuts the material photographs (raw/m-*.png, made in Higgsfield; links in assets.tsv) into img/m/*.webp, each at the colour it is meant to be
import numpy as np, cv2, os, sys
from PIL import Image
R='/home/claude/mr/raw/'; O='/home/claude/mr/site/img/m/'; os.makedirs(O,exist_ok=True)
def cell(n,x,y): im=Image.open(R+n).convert('RGB'); w,h=im.size; w//=2; h//=2; m=10; return np.array(im.crop((x*w+m,y*h+m,(x+1)*w-m,(y+1)*h-m))).astype(np.float32)
def even(a,k=.85): # takes out any slow change of light across the picture, so a repeat does not show
    b=cv2.GaussianBlur(a,(0,0),a.shape[0]/5,borderType=cv2.BORDER_REFLECT); return a*(1-k)+k*(a*(a.mean((0,1))/np.maximum(b,1)))
def to(a,rgb): return a*(np.array(rgb,np.float32)/a.mean((0,1)))
def save(a,n,s=512,q=82): Image.fromarray(np.clip(a,0,255).astype(np.uint8)).resize((s,s),Image.LANCZOS).save(O+n+'.webp',quality=q,method=6); print(n,os.path.getsize(O+n+'.webp')//1024,'KB',np.clip(a,0,255).mean((0,1)).round())
def go():
    if os.path.exists(R+'m-zinc.png'): a=np.array(Image.open(R+'m-zinc.png').convert('RGB')).astype(np.float32); save(to(even(a),(186,189,192)),'zinc',512,76)
    if os.path.exists(R+'m-steeltop.png'): save(np.array(Image.open(R+'m-steeltop.png').convert('RGB')).astype(np.float32)*1.35,'steeltop',512)
    if os.path.exists(R+'m-sheetb.png'):
        save(even(cell('m-sheetb.png',0,0)),'belt',512,70); w=even(cell('m-sheetb.png',1,0)); save(to(w,(238,237,233)),'white',640); save(np.clip(232+(w-w.mean((0,1)))*2.3+cv2.GaussianBlur(w-w.mean((0,1)),(0,0),14)*3,90,255),'turned',512)
        p=even(cell('m-sheetb.png',0,1),.5); save(to(p,(224,203,168)),'pine',640); save(np.rot90(to(p,(214,186,146))),'slat',512)
    if os.path.exists(R+'m-sheeta.png'):
        st=to(even(cell('m-sheeta.png',0,0)),(196,198,201)); save(st,'steel',512); save(st.mean((0,1))+(st-st.mean((0,1)))*.42,'steelside',512); save(to(even(cell('m-sheeta.png',1,0),.6),(104,44,28)),'mahog',512,78); save(to(even(cell('m-sheeta.png',0,1)),(54,54,57)),'black',512); save(to(even(cell('m-sheeta.png',1,1)),(186,26,20)),'red',512,78)
    if os.path.exists(R+'m-cap.png'): save(np.array(Image.open(R+'m-cap.png').convert('RGB')).astype(np.float32)*1.04,'cap',512)
    if os.path.exists(R+'m-turf.png'):
        im=Image.open(R+'m-turf.png').convert('RGBA'); im=im.crop(im.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()); z=max(im.size); q=Image.new('RGBA',(z,z),(0,0,0,0)); q.paste(im,((z-im.width)//2,(z-im.height)//2)); a=np.array(q.resize((512,512),Image.LANCZOS)).astype(np.float32); al=a[...,3:]/255; k=(al>.85).astype(np.float32); num=cv2.GaussianBlur(a[...,:3]*k,(0,0),9); den=cv2.GaussianBlur(k,(0,0),9); den=den[...,None] if den.ndim==2 else den
        rgb=a[...,:3]*k+(num/np.maximum(den,1e-3))*(1-k); rgb=rgb*np.array([.8,.98,.72]); Image.fromarray(np.dstack([np.clip(rgb,0,255),a[...,3]]).astype(np.uint8)).save(O+'turf.webp',quality=84,method=6); print('turf',rgb[k[...,0]>0].mean(0))
    if os.path.exists(R+'m-floor.png'): f=np.array(Image.open(R+'m-floor.png').convert('RGB')).astype(np.float32); save(to(even(f,.5),(104,92,79)),'floor',1280,72)
go()
