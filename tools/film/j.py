import sys;from dev import *;from PIL import Image
ex=float(sys.argv[4]) if len(sys.argv)>4 else .7
x,c=dye(sys.argv[1],sys.argv[3]);Image.fromarray((agx_like(x,ex)*255).astype('u1')).save(sys.argv[2],quality=90)
