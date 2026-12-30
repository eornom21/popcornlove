# lays the loose pieces out on one sheet: writes geo/<name>.json for guide.py and where each piece sits. sheet.py <name> pine|paint <variants>
import json,sys,math
name,look,nv=sys.argv[1],sys.argv[2],int(sys.argv[3])
arc=lambda cx,cy,r,a,b,n:[(cx+r*math.cos(a+(b-a)*i/n),cy+r*math.sin(a+(b-a)*i/n)) for i in range(n+1)]
H=math.pi/2
SH={'b':[(-2.4,-2.4),(2.4,-2.4),(2.4,2.4),(-2.4,2.4)],'r':[(0,-3.6),(3.6,2.4),(-3.6,2.4)],'q':[(-2.6,-2.6)]+arc(-2.6,-2.6,6,0,H,18),'h':arc(0,1.9,4.2,math.pi,2*math.pi,24),
 'l':[(-7,-1),(7,-1),(7,1),(-7,1)],'s':[(-3.8,-1),(3.8,-1),(3.8,1),(-3.8,1)]}
ks=['b','r','q','h','s','l']; items=[]; x=-15.6; y=2.2; rowh=0
for k in ks:
    for v in range(nv+(1 if k=='l' and look=='pine' else 0)):
        P=SH[k]; w=max(p[0] for p in P)-min(p[0] for p in P); h=max(p[1] for p in P)-min(p[1] for p in P)
        if x+w>15.6: x=-15.6; y+=rowh+2.0; rowh=0
        ox=x-min(p[0] for p in P); oy=y-min(p[1] for p in P); items.append([k,v,round(ox,3),round(oy,3)]); x+=w+1.9; rowh=max(rowh,h)
x=-15.6; y+=rowh+2.; pegs=[]
if look=='pine':
    for v in range(7): pegs.append(['p',v,round(x+1.3,3),round(y+1.3,3)]); x+=4.4
    y+=2.6+2
top='pine' if look=='pine' else '#d42a22'
polys=[{'pts':[[a+ox,b+oy,0] for a,b in SH[k]],'h':2,'top':top,'base':0} for k,v,ox,oy in items]
json.dump({'len':y,'polys':polys,'decals':[],'pegs':[{'x':a,'y':b,'r':1.3,'kind':'peg','cap':'#19191b'} for _,_,a,b in pegs],'dots':[],'zones':[],'items':items+pegs},open(f'geo/{name}.json','w')); print(name,'length',y,len(items),len(pegs))
