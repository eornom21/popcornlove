# the workbench under the board: the bench top toned down so the board stands out, and the twelve tools cut out, each with its own soft shadow, onto one sheet
from PIL import Image, ImageFilter, ImageEnhance
import numpy as np, json
from scipy import ndimage as nd
R='/home/claude/mr/raw/'; O='/home/claude/mr/site/img/ui/'
b=Image.open(R+'benchtop.png').convert('RGB').resize((1536,1020),Image.LANCZOS); b=ImageEnhance.Color(b).enhance(.74); b=ImageEnhance.Brightness(b).enhance(.66); b.save(O+'benchtop.webp',quality=80,method=6)
t=Image.open(R+'tools.png'); a=np.array(t.getchannel('A')); m=nd.binary_dilation(a>40,iterations=14); lab,n=nd.label(m); boxes=[]
for i,s in enumerate(nd.find_objects(lab)):
    if (lab[s]==i+1).sum()<9000: continue
    k=(lab[s]==i+1)&(a[s]>6); ys,xs=np.where(k); boxes.append((s[1].start+xs.min(),s[0].start+ys.min(),s[1].start+xs.max()+1,s[0].start+ys.max()+1,i+1))
boxes.sort(key=lambda q:(round((q[1]+q[3])/2/453-.5),q[0])); print(len(boxes))
names=['pencil','square','chisel','tape','plane','paint','sand','mallet','shave','dowel','marbles','glue']; cm=[17,27,24,15,23,15,13,27,13,13,12,18]   # how long each really is, across the picture
W=1536; CELL=384; sheet=Image.new('RGBA',(W,CELL*3)); at={}
for i,(x0,y0,x1,y1,l) in enumerate(boxes):
    c=t.crop((x0,y0,x1,y1)); arr=np.array(c); arr[...,3]=np.where(lab[y0:y1,x0:x1]==l,arr[...,3],0); c=Image.fromarray(arr); w,h=c.size; k=(CELL-64)/max(w,h); c=c.resize((round(w*k),round(h*k)),Image.LANCZOS); px=c.width/cm[i]
    cell=Image.new('RGBA',(CELL,CELL)); ox,oy=(CELL-c.width)//2,(CELL-c.height)//2; al=c.getchannel('A')
    for off,blur,op in ((.35,.5,.55),(1.0,1.5,.38)):
        sh=Image.new('L',(CELL,CELL)); sh.paste(al,(ox+round(off*px*.6),oy+round(off*px))); sh=sh.filter(ImageFilter.GaussianBlur(blur*px)).point(lambda v:int(v*op)); lay=Image.new('RGBA',(CELL,CELL),(16,8,3,0)); lay.putalpha(sh); cell=Image.alpha_composite(cell,lay)
    c=Image.merge('RGBA',(*ImageEnhance.Brightness(c.convert('RGB')).enhance(.86).split(),al)); lay=Image.new('RGBA',(CELL,CELL)); lay.paste(c,(ox,oy)); cell=Image.alpha_composite(cell,lay)
    sheet.paste(cell,((i%4)*CELL,(i//4)*CELL)); at[names[i]]=round(CELL/px,1)
sheet.save(O+'tools.webp',quality=84,method=6); print(json.dumps(at)); import os; print(os.path.getsize(O+'benchtop.webp'),os.path.getsize(O+'tools.webp'))
