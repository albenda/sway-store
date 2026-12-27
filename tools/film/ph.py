# download a polyhaven asset's gltf (models) or maps (textures)
import json,sys,os,urllib.request as u
def get(x):return u.urlopen(u.Request(x,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read()
kind,name,res=sys.argv[1:4];f=json.loads(get('https://api.polyhaven.com/files/'+name));os.makedirs(name,exist_ok=True)
if kind=='m':
    g=f['gltf'][res]['gltf'];open(f'{name}/{name}.gltf','wb').write(get(g['url']))
    for k,v in g['include'].items():os.makedirs(os.path.dirname(f'{name}/{k}') or '.',exist_ok=True);open(f'{name}/{k}','wb').write(get(v['url']))
else:
    for m,o in (('Diffuse','diff'),('nor_gl','nor'),('Rough','rough'),('Displacement','disp')):
        if m in f:open(f'{name}/{o}.jpg','wb').write(get(f[m][res]['jpg']['url']))
print(name,os.listdir(name))
