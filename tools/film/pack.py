# EXR renders -> plates, cut-out frames in both dyes, one .bin per shot, colour and size, and the index.  python pack.py OUTDIR SHOT...
import sys,json,glob,os,io,re,numpy as np
from PIL import Image,ImageFilter
from scipy import ndimage as nd
from dev import *
O=sys.argv[1];os.makedirs(O,exist_ok=True)
EX=dict(F=1.02,P=1.02,S=.98,B=.98,D=.5,G=.5,N=1.15,L=1.0);SP=300
PL={'F':((-2.75,2.75,-1.25,2.0),(-1.95,1.95,-3.1,4.9)),'P':((-3.0,3.0,-1.4,1.8),(-1.9,1.9,-3.2,4.4)),'S':((-3.15,3.15,-1.4,1.9),(-1.95,1.95,-3.4,4.4)),'D':((-3.15,3.15,-1.4,1.9),(-1.95,1.95,-3.4,4.4)),'N':((-3.15,3.15,-1.4,1.95),(-1.95,1.95,-3.6,4.2)),'L':((-1.0,1.0,-.56,.56),(-.40,.40,-.78,.86))};PL['B']=PL['S'];PL['G']=PL['S']
PP={'d':400,'m':290}
import math
def grid(w,ppm):return tuple((math.floor if i%2==0 else math.ceil)(v*ppm/2)*2/ppm for i,v in enumerate(w))
def look(x,s):
    if s in'NL':   # lamps bloom
        b=np.minimum(np.maximum(x-1.6,0),6);b=sum(nd.gaussian_filter(b,(r,r,0))*k for r,k in((3,.25),(14,.22),(45,.16)));x=x+b*np.array([1,.8,.55])
    if s in WB:x=x*np.array(WB[s],'f4')   # white balance, as on a camera
    return agx_like(x,EX[s],sat=1.08 if s in'FP' else .98)
def im(a):return Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1'))
def webp(i,q,**k):b=io.BytesIO();i.save(b,'WEBP',quality=q,method=5,**k);return b.getvalue()
WB={'G':(1.27,.94,.77),'D':(1.06,1.0,.93)}
idxp=O+'/index.json';IX=json.load(open(idxp)) if os.path.exists(idxp) else {}
for s in sys.argv[2:]:
    ps='S' if s=='B' else s;ix=IX.setdefault(s,{});base=None
    if s!='L':
        pl={k:look(load(f'o/{ps}-plate-{k}.exr')[0],s) for k in'dm'}
        ix['plate']={k:[ps,*map(lambda v:round(v,4),grid(PL[ps][i],PP[k]))] for i,k in enumerate('dm')}
        if s!='B':
            for k in'dm':open(f'{O}/{s}-{k}.webp','wb').write(webp(im(pl[k]),78 if k=='d' else 70))
        at={k:grid(PL[ps][i],PP[k]) for i,k in enumerate('dm')}
        big={k:np.asarray(im(pl[k]).resize((round((at[k][1]-at[k][0])*SP),round((at[k][3]-at[k][2])*SP)),Image.LANCZOS)).astype('f4')/255 for k in'dm'}
    def back(w):   # the empty place behind a frame
        H,W=round((w[3]-w[2])*SP),round((w[1]-w[0])*SP);r=np.full((H,W,3),np.nan,'f4')
        for k in'md':
            a=at[k];b=big[k];ox=round((w[0]-a[0])*SP);oy=round((a[3]-w[3])*SP);x0,x1=max(0,-ox),min(W,b.shape[1]-ox);y0,y1=max(0,-oy),min(H,b.shape[0]-oy)
            if x1>x0 and y1>y0:r[y0:y1,x0:x1]=b[y0+oy:y1+oy,x0+ox:x1+ox]
        return r
    files=sorted(glob.glob(f'o/{s}-[0-9][0-9]*.exr'));bins={(c,k):[] for c in('blue','brown') for k in'dm'};meta=[]
    for f in files:
        if s=='L':
            i,h,k=re.search(r'L-(\d+)(h?)-(.)',f).groups()
            for c in('blue','brown'):
                if h and k=='m':continue
                x,_=dye(f,c);bins[c,k].append(webp(im(look(x,s)),74))
            if k=='d':meta.append({'th':round(-.18+.045*(int(i)+(.5 if h else 0)),4)}|({'h':1} if h else {}))
            continue
        m=json.load(open(f[:-3]+'json'));w=m['w'];b,d,cov=load(f);B=back(w);ref=look(b,s)
        df=np.abs(ref-B).max(-1);df[np.isnan(df)]=0
        th={'F':.11,'P':.11}.get(s,.05);a=nd.gaussian_filter(df,1.2)>th;a|=cov[...,0]>.02;a=nd.binary_opening(a,iterations=1)
        lab,n=nd.label(a);sz=nd.sum(a,lab,range(1,n+1));a=np.isin(lab,1+np.flatnonzero(np.array(sz)>(260 if s in'FP' else 120)))
        soft=np.clip(nd.gaussian_filter(nd.binary_dilation(a,iterations=4).astype('f4'),2.2)*1.15,0,1)
        soft=np.where(np.isnan(B[...,0]),0,soft)
        if s in'DGN':   # a wide dusk shadow runs out of the frame: let it fade, never end in a line
            H,W=soft.shape;e=np.minimum(np.minimum(np.arange(W),np.arange(W)[::-1])[None],np.arange(H)[::-1][:,None]);soft=soft*np.clip(np.maximum(e/34,cov[...,0]*9),0,1)
        # colour of the empty place outside the cut keeps the encoder quiet there
        ys,xs=np.nonzero(soft>.01);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1;W2=[round(w[0]+x0/SP,4),round(w[0]+x1/SP,4),round(w[3]-y1/SP,4),round(w[3]-y0/SP,4)]
        h=f.endswith('h.exr')   # in-between poses: desktop only, a phone gets half the weight
        for c in('blue','brown'):
            x=look(b*((1-cov)+d[c]/W0*{'N':1.75,'S':1.2,'B':1.2,'G':1.3}.get(s,1)),s);rg=np.dstack([x,soft])[y0:y1,x0:x1];i=im(rg)
            bins[c,'d'].append(webp(i,76,alpha_quality=80))
            if not h:bins[c,'m'].append(webp(i.resize((max(1,round(i.width*.8)),max(1,round(i.height*.8))),Image.LANCZOS),70,alpha_quality=70))
        meta.append({'p':round(m['p'],4),'th':round(m['th'],3),'w':W2}|({'h':1} if h else {}))
    ix['f']=meta
    if s=='L':ix['win']={k:PL['L'][i] for i,k in enumerate('dm')}
    ix['o']={}
    for (c,k),L in bins.items():   # coarse to fine: the middle pose first, so the page can begin before the file is complete
        n=len(L);order=[n//2];st=1<<max(0,(n-1).bit_length()-1)
        while st:order+=[i for i in range(n//2%st,n,st) if i not in order];st//=2
        at=8;o=[0]*n
        for i in order:o[i]=[at,at+len(L[i])];at+=len(L[i])
        ix['o'][f'{c}-{k}']=o;open(f'{O}/{s}-{c}-{k}.bin','wb').write(b'SWAYFILM'+b''.join(L[i] for i in order));print(s,c,k,n,at//1000,'KB')
    json.dump(IX,open(idxp,'w'))
