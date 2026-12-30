import sys
from PIL import Image
out=sys.argv[1]; fs=sys.argv[2:]; ims=[Image.open(f).convert('RGB') for f in fs]; h=int(sys.argv[0] and 900); 
ims=[im.resize((round(im.width*h/im.height),h),Image.LANCZOS) for im in ims]; W=sum(i.width for i in ims)+8*(len(ims)-1); s=Image.new('RGB',(W,h),(18,18,18)); x=0
for im in ims: s.paste(im,(x,0)); x+=im.width+8
s.save(out,quality=86)
