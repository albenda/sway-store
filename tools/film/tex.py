import numpy as np
from PIL import Image,ImageFilter
rs=np.random.RandomState(3)
def hx(h):return np.array([int(h[i:i+2],16) for i in(0,2,4)],float)
Y={'blue':['d9dde8','8fb0c9','8fb0c9','233f8c','d9dde8','127f98','d9dde8','a9c0d4','2f4b94','d9dde8','8fb0c9','233f8c','127f98','d9dde8','9db7cd','2f4b94'],
   'brown':['ece3d2','b8783a','2c2724','ece3d2','8b8076','b8783a','ece3d2','2c2724','c58f55','ece3d2','a3957f','2c2724','b06f33','ece3d2','6d6258','c58f55']}
H,W=4096,4096
wid=[]
y=0
r=np.random.RandomState(11)
while y<H:t=int(50+r.rand()**1.6*260);wid.append((y,min(H,y+t)));y+=t
for k,v in Y.items():
    a=np.zeros((H,W,3),'f4')
    for i,(p,q) in enumerate(wid):a[p:q]=hx(v[i%len(v)])
    # melange: the white weft shows between the coloured warp yarns, every yarn has its own depth
    yarn=(rs.rand(H//4,1).repeat(4,0)-.5)*18;a+=yarn[...,None]
    weft=(rs.rand(1,W//4).repeat(4,1)-.5)*8;a+=weft[...,None]
    n=rs.rand(H//4,W//4).repeat(4,0).repeat(4,1);a=a+(n[...,None]>.8)*(230-a)*.16+(rs.rand(H//2,W//2).repeat(2,0).repeat(2,1)[...,None]-.5)*6
    for e in(70,95,4096-95,4096-70):a[:,e-3:e+3]*=.72     # hem stitching at both ends
    Image.fromarray(np.clip(a,0,255).astype('u1')).save(f'/tmp/w/ph/dye-{k}.png')
n=256;yy,xx=np.mgrid[:n,:n]/n*2*np.pi*16;c=((np.floor(xx/np.pi)+np.floor(yy/np.pi))%2);w=np.where(c>0,np.abs(np.sin(xx)),np.abs(np.sin(yy)));Image.fromarray((60+w*190).astype('u1')).save('/tmp/w/ph/weave.png')
l=Image.open('/home/user/sway-store/assets/brand/logo-ink-160.png').convert('RGBA');L=Image.new('RGB',(800,352),(236,230,216));b=l.resize((440,int(440*l.height/l.width)),Image.LANCZOS);L.paste(b,(180,(352-b.height)//2),b);L.save('/tmp/w/ph/label.png')
