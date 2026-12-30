import re,sys
names=sys.argv[2].split(','); 
for m in re.finditer(r'(\d+),[0-9a-f-]{36},completed,image,\w+,\w+,"(https[^"]+)"',open(sys.argv[1]).read()): print(names[int(m[1])]+'\t'+m[2])
