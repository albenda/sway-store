# python go.py shot=F what=plate|spr|mid (in-between poses, packed for wide screens only) spp=.. out=.. [only=i,j]
exec(open('/tmp/w/ph/r.py').read())
import time
PL={'F':((-2.75,2.75,-1.25,2.0),(-1.95,1.95,-3.1,4.9)),'P':((-3.0,3.0,-1.4,1.8),(-1.9,1.9,-3.2,4.4)),'S':((-3.15,3.15,-1.4,1.9),(-1.95,1.95,-3.4,4.4)),'D':((-3.15,3.15,-1.4,1.9),(-1.95,1.95,-3.4,4.4)),'N':((-3.15,3.15,-1.4,1.95),(-1.95,1.95,-3.6,4.2)),'L':((-1.0,1.0,-.56,.56),(-.40,.40,-.78,.86))}
PL['B']=PL['S'];PL['G']=PL['S'];PP={'d':400,'m':290};SP=300
def grid(w,ppm):return tuple((math.floor if i%2==0 else math.ceil)(v*ppm/2)*2/ppm for i,v in enumerate(w))
sun={'F':None}
def mid(fr):   # the poses half way between two neighbours (the step is under 4 degrees, so a plain mean is exact enough)
    return[(i,dict(a,th=(a['th']+b['th'])/2,o=[[(x+y)/2 for x,y in zip(p,q)] if p and q else 0 for p,q in zip(a['o'],b['o'])])) for i,(a,b) in enumerate(zip(fr,fr[1:]))]
MID=A.get('what')=='mid';LIST=[(f'{i:02d}h',i,f) for i,f in mid(FR[SHOT])] if MID else [(f'{i:02d}',i,f) for i,f in enumerate(FR[SHOT])]
def proj(v):   # world -> metres at the target plane
    q=cam.matrix_world.inverted()@v
    if q.z>-.3:return None
    return(q.x/-q.z*dist,q.y/-q.z*dist)
def shadow_dir():   # brightest spot of the panorama
    im=next(i for i in bpy.data.images if i.name.endswith('.exr'));w,h=im.size;st=8;a=np.empty(w*h*4,'f4');im.pixels.foreach_get(a);a=a.reshape(h,w,4)[h//2::st,::st,:3].sum(-1);j,i=np.unravel_index(a.argmax(),a.shape);el=(j*st)/h*math.pi;u=(i*st)/w
    r=next(n.inputs['Rotation'].default_value.z for n in s.world.node_tree.nodes if n.type=='MAPPING');ph=(.5-u)*2*math.pi-r
    return Vector((math.cos(ph)*math.cos(el),math.sin(ph)*math.cos(el),math.sin(el)))
if A.get('what')=='plate':
    if SHOT=='L':sys.exit()
    for o in obs:o.hide_render=True
    for k,w in zip('dm',PL[SHOT]):
        if A.get('k',k)!=k:continue
        window(*grid(w,PP[k]),PP[k]);shoot(f'{SHOT}-plate-{k}')
elif SHOT=='L':
    bpy.context.view_layer.update();base=cam.matrix_world.copy();cam.rotation_mode='QUATERNION'
    for nm,i,f in LIST:
        if 'only' in A and str(i) not in A['only'].split(','):continue
        pose(f);ax=Vector((0,0,1.09+.034));R=Matrix.Translation(ax)@Matrix.Rotation(f['th'],4,'X')@Matrix.Translation(-ax);cam.matrix_world=R@base
        for k,w in zip('dm',PL['L']):window(*w,760 if k=='d' else 1150);(None if os.path.exists(f'{OUT}/L-{nm}-{k}.exr') else shoot(f'L-{nm}-{k}'))
else:
    bpy.context.view_layer.update();sd=shadow_dir();print('sun',[round(x,2) for x in sd]);meta={}
    lim=PL[SHOT];X=(min(lim[0][0],lim[1][0]),max(lim[0][1],lim[1][1]));Yl=(min(lim[0][2],lim[1][2]),max(lim[0][3],lim[1][3]))
    for nm,i,f in LIST:
        if 'only' in A and str(i) not in A['only'].split(','):continue
        if os.path.exists(f'{OUT}/{SHOT}-{nm}.exr'):continue
        pose(f);bpy.context.view_layer.update();pts=[]
        for o in obs:
            if o.hide_render:continue
            for cn in o.bound_box:
                v=o.matrix_world@Vector(cn);pts.append(proj(v))
                if v.z<2.2:
                    g=v-sd*(v.z/max(.25,sd.z));q=proj(g)
                    if SHOT!='N' and q and abs(q[0])<3.5:pts.append(q)
        pts=[q for q in pts if q]
        if not pts:print('EMPTY',i);continue
        x0=max(X[0],min(q[0] for q in pts)-.13);x1=min(X[1],max(q[0] for q in pts)+.13);y0=max(Yl[0],min(q[1] for q in pts)-.13);y1=min(Yl[1],max(q[1] for q in pts)+.1)
        if x1-x0<.05 or y1-y0<.05:print('OUT',i);continue
        w=grid((x0,x1,y0,y1),SP);window(*w,SP);shoot(f'{SHOT}-{nm}');json.dump(dict(p=f['p'],th=f['th'],w=w),open(f'{OUT}/{SHOT}-{nm}.json','w'))
