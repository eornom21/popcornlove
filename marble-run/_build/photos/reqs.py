# writes the generation requests: reqs.py <out.json> name=media_id ...   (aspect from the guide's size)
import sys,json; sys.path.insert(0,'/home/claude/mr/scripts'); from prompts import prompt; from PIL import Image
AR={'9:16':9/16,'2:3':2/3,'3:4':3/4,'4:5':4/5,'1:1':1}
out=[]
for i,a in enumerate(sys.argv[2:]):
    n,m=a.split('='); w,h=Image.open(f'/home/claude/mr/guide/{n}.png').size; ar=min(AR,key=lambda k:abs(AR[k]-w/h))
    out.append({'index':i,'params':{'model':'gpt_image_2_6','use_case':'edit','use_unlim':False,'aspect_ratio':ar,'resolution':'2k','quality':'high','medias':[{'value':m,'role':'image_references'}],'prompt':prompt(n)}})
    print(i,n,ar)
json.dump({'requests':out},open(sys.argv[1],'w'))
