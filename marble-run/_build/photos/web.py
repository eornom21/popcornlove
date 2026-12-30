import glob,os,sys
from PIL import Image
tot=0
for f in glob.glob('/home/claude/mr/proc/*.png'):
    o='/home/claude/mr/site/img/s/'+os.path.basename(f)[:-4]+'.webp'
    if not os.path.exists(o) or os.path.getmtime(o)<os.path.getmtime(f): Image.open(f).save(o,quality=80,method=5)
    tot+=os.path.getsize(o)
print(round(tot/1e6,1),'MB')
