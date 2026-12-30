import sys
from PIL import Image,ImageDraw,ImageFont
cols=[c.split('=') for c in sys.argv[2].split(',')]; names=sys.argv[3].split(','); H=int(sys.argv[4]) if len(sys.argv)>4 else 620; per=int(sys.argv[5]) if len(sys.argv)>5 else 2
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',18)
w=int(H*583/1036); rows=(len(names)+per-1)//per; gw=len(cols)*(w+4)+14
im=Image.new('RGB',(gw*per,(H+30)*rows),(20,20,20)); d=ImageDraw.Draw(im)
for i,n in enumerate(names):
    for j,(lab,dr) in enumerate(cols):
        x=(i%per)*gw+j*(w+4); y=(i//per)*(H+30); im.paste(Image.open(f'{dr}/{n}.png').convert('RGB').resize((w,H)),(x,y+26)); d.text((x+4,y+3),f'{lab} {n}s' if j==0 else lab,font=F,fill=(255,255,255))
im.save(sys.argv[1],quality=88)
