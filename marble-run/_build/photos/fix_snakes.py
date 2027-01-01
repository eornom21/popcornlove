import numpy as np, cv2
from PIL import Image
S='/home/claude/mr/site.v37/img/s/'
hx=lambda h:[int(h[i:i+2],16) for i in (1,3,5)]
ims=[]
for L in '01':
    for c,col in (('1','#3c9a45'),('2','#2f6fd0')):
        a=np.array(Image.open(f'{S}sn{L}{c}.webp').convert('RGB')).astype(np.uint8); h=cv2.cvtColor(a,cv2.COLOR_RGB2HSV); H,W=a.shape[:2]
        red=((h[...,0]<9)|(h[...,0]>172))&(h[...,1]>110)&(h[...,2]>45); inx=np.zeros_like(red); inx[:,int(W*2.35/33.6):int(W*31.2/33.6)]=1
        base=np.array(Image.open(f'{S}sn{L}0.webp').convert('RGB')).astype(np.uint8); hb=cv2.cvtColor(base,cv2.COLOR_RGB2HSV); rb=((hb[...,0]<10)|(hb[...,0]>170))&(hb[...,1]>105)
        m=(red&inx).astype(np.uint8); m=cv2.dilate(m,np.ones((3,3),np.uint8)); near=cv2.dilate((rb&inx).astype(np.uint8),np.ones((9,9),np.uint8)); m=(m&near).astype(np.float32); m=cv2.GaussianBlur(m,(0,0),1.0)[...,None]
        t=np.array(hx(col))/255.; Y=(a@np.array([.35,.45,.2]))[...,None]/255.; new=np.clip(Y/.42*t,0,1)*255
        o=(a*(1-m)+new*m).astype(np.uint8); Image.fromarray(o).save(f'/home/claude/mr/site/img/s/sn{L}{c}.webp',quality=84,method=5); print(L,c,int((red&inx).sum()))
        if L=='0': ims.append(Image.fromarray(a).resize((400,int(400*H/W)))); ims.append(Image.fromarray(o).resize((400,int(400*H/W))))
W=Image.new('RGB',(1600,ims[0].height)); [W.paste(im,(i*400,0)) for i,im in enumerate(ims)]; W.save('/tmp/snfix.png')
