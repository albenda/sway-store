# EXR -> jpg/png with the two dyes. usage develop(path, colour) -> float rgb scene-linear
import sys,numpy as np
try:import OpenEXR
except ImportError:pass
W0=.62
def load(p):
    with OpenEXR.File(p,separate_channels=True) as f:
        c=f.parts[0].channels if len(f.parts)==1 else {k:v for q in f.parts for k,v in q.channels.items()}
        g=lambda n:np.stack([c[next(k for k in c if k.endswith(f'{n}.{x}'))].pixels for x in'RGB'],-1).astype('f4')
        def st(a,k):l=(a*np.array([.2126,.7152,.0722],'f4')).sum(-1,keepdims=True);return l+(a-l)*k
        return g('Combined'),{'blue':st(g('blue'),.88),'brown':st(g('brown'),.68)*.985+.010},g('cov')[...,:1]
def dye(p,k):
    b,d,c=load(p);return b*((1-c)+d[k]/W0),c
def agx_like(x,ex=1.0,con=1.0,sat=1.0):
    # filmic curve per channel (Hable-ish/ACES fit) with a soft shoulder; keeps cloth colours clean
    x=np.maximum(x*ex,0);l=(x*[.2126,.7152,.0722]).sum(-1,keepdims=True);x=np.maximum(l+(x-l)*sat,0)
    y=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);y=np.clip(y,0,1);return np.where(y<=.0031308,12.92*y,1.055*y**(1/2.4)-.055)
