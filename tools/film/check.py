import json,io
from PIL import Image
D='/home/user/sway-store/assets/story/';d=json.load(open(D+'index.json'));bad=0;n=0
for s,v in d.items():
  for k,o in v['o'].items():
    b=open(f'{D}{s}-{k}.bin','rb').read()
    for x in o:
      n+=1
      try: Image.open(io.BytesIO(b[x[0]:x[1]])).load()
      except Exception: bad+=1
print(list(d),n,'frames, bad',bad)
