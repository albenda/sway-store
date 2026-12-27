import numpy as np,glob
def hdr(name,u,st):   # u = panorama column that sits behind the target
    az=math.radians(K.get('az',0));f=Vector((-math.sin(az),math.cos(az)))   # camera forward on the ground
    want=math.degrees(math.atan2(f.y,f.x));have=(.5-u)*360+0   # blender equirect: u=.5 looks along -Y? calibrated in test
    return world(name,have-want+float(A.get('dr',0)),st)
if SHOT in'FP':
    hdr('meadow_2',.2 if SHOT=='F' else .2-35/360,1)
    g=ground('leafy_grass',1.6,40,.02,14,30,tint=(.56,.9,.42))
    G=[]
    for nme in('grass_medium_01','grass_medium_02','grass_bermuda_01'):
        os_=imp(nme)
        for o in os_:
            leafy(o,.4,(.485,1.0,2.3),glob.glob(HERE+nme+'/Alpha.*')[0]);o.data.transform(Matrix(o.matrix_world).to_3x3().to_4x4());o.hide_render=True;o.hide_viewport=True
            print(nme,o.name,[round(x,2) for x in o.dimensions],len(o.data.polygons))
        G.append(os_)

if SHOT in'FP':
    def patch(k,n):   # one square metre of meadow, reused with turns
        V=[];Q=[];UVs=[];mi=[];off=0;mats=[];r_=random.Random(k)
        L=[o for o in G[0] if 'large' in o.name or 'mid' in o.name or 'small' in o.name];T=[o for o in G[0] if 'tall' in o.name];X=[o for o in G[1] if o.name[-1] in'abc'];S_=[o for o in G[2] if 'seedling' in o.name or 'medium' in o.name]
        pick=[(r_.choice(L),r_.uniform(.75,1.15)) for _ in range(n)]+[(r_.choice(T),r_.uniform(.45,.8)) for _ in range(int(n*.7))]+[(r_.choice(X),r_.uniform(.5,.9)) for _ in range(int(n*.45))]+[(r_.choice(S_),r_.uniform(.9,1.5)) for _ in range(n)]
        o0=[]
        for a,z in pick:
            b=a.copy();s.collection.objects.link(b);b.hide_render=False;b.hide_viewport=False;b.matrix_world=Matrix.Translation((r_.uniform(-.56,.56),r_.uniform(-.56,.56),-.01))@Matrix.Rotation(r_.uniform(-.15,.15),4,'X')@Matrix.Rotation(r_.uniform(0,6.28),4,'Z')@Matrix.Scale(z,4);o0.append(b)
        o0[0].data=o0[0].data.copy()
        with bpy.context.temp_override(active_object=o0[0],object=o0[0],selected_objects=o0,selected_editable_objects=o0):bpy.ops.object.join()
        q=o0[0];q.data.transform(q.matrix_world);q.matrix_world=Matrix();q.hide_render=True;return q
    PT=[patch(k,85) for k in range(5)];pts=[]
    cp=Vector((math.sin(math.radians(K['az'])),-math.cos(math.radians(K['az'])),0))*K['d']
    for i in range(-15,16):
        for j in range(-9,22):
            x,y=i*.92+rnd.uniform(-.1,.1),j*.92+rnd.uniform(-.1,.1)
            q=Vector((x,y,0))-cp;f=-cp.normalized();al=q.dot(f);la=abs(q.dot(Vector((-f.y,f.x,0))))
            if al<.55 or la>al*.72+1.2:continue
            near=math.hypot(x,y*1.2);pts.append((x,y,.62+.3*min(1,max(0,(near-1.2)/2.5))))
    scatter(PT,pts,smin=1,smax=1,tilt=.02,zonly=True);print('patches',len(pts))

def tube(pts,r,m,name='tb'):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=4;sp=cu.splines.new('POLY');sp.points.add(len(pts)-1)
    for q,p in zip(sp.points,pts):q.co=(*p,1)
    o=bpy.data.objects.new(name,cu);s.collection.objects.link(o);cu.materials.append(m);return o
def place(name,pos,rot=0,z=1,alpha=None,tr=.3,tint=None):
    os_=imp(name);e=bpy.data.objects.new('e',None);s.collection.objects.link(e)
    for o in os_:
        mw=o.matrix_world.copy();o.parent=None;o.matrix_world=Matrix.Translation(pos)@Matrix.Rotation(rot,4,'Z')@Matrix.Scale(z,4)@mw
        if alpha:
            for sl in o.material_slots:
                if 'leaves' in sl.material.name:leafy_one(o,tr,tint,alpha)
    return os_
def leafy_one(o,tr,tint,alpha):
    for sl in o.material_slots:
        if 'leaves' not in sl.material.name:sl.material['leaf']=1
    leafy(o,tr,tint,glob.glob(HERE+alpha)[0])
if SHOT in'BSG':
    if SHOT=='G':hdr('ivy_beach_sunrise',.63,1)
    else:hdr('hole_in_the_wall',.605,1)
    def dunes(x,y):
        r=np.sin(x*2.1+np.sin(y*1.3)*1.2)*.018+np.sin(y*3.3+x*.8)*.012+np.sin(x*7+y*5)*.005+np.sin(x*.55-y*.4)*.05
        near=np.clip((np.hypot(x,y*1.6)-1.2)/1.6,0,1);return r*near-.004
    g=ground('dense_sand',2.2,9.5,.05,5.0,6.2 if SHOT!='G' else 7.4,tint=(.495,.95,1.7) if SHOT!='G' else (.495,.7,1.25),nor=.9,res=420,hf=dunes,rough=.95)
if SHOT in'DNL':
    if SHOT=='D':hdr('ivy_beach_sunrise',.66,1.0)
    else:hdr('ivy_beach_moonrise',.60 if SHOT=='N' else .42,.13)
    LIFT=.034
    m,n,b=mat('wood');uv=n.nodes.new('ShaderNodeUVMap');t=img(n,HERE+'wood_table_worn/diff.jpg',vec=uv.outputs[0]);h=n.nodes.new('ShaderNodeHueSaturation');h.inputs['Saturation'].default_value=.75;h.inputs['Value'].default_value=1.0;n.links.new(t.outputs[0],h.inputs['Color'])
    oi=n.nodes.new('ShaderNodeObjectInfo');mr=n.nodes.new('ShaderNodeMapRange');mr.inputs[3].default_value=.75;mr.inputs[4].default_value=1.25;n.links.new(oi.outputs['Random'],mr.inputs[0]);n.links.new(mr.outputs[0],h.inputs['Value']);n.links.new(h.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.55;bump(n,b,img(n,HERE+'wood_table_worn/disp.jpg',True,uv.outputs[0]).outputs[0],.5,.004)
    import bmesh
    for i in range(-46,16):   # boards run left to right, 14 cm wide
        for sx in(-1.5,-.5,.5,1.5):
            bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,verts=bm.verts,vec=(5.6,.138,.03));bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.004,segments=2,affect='EDGES')
            l=bm.loops.layers.uv.new();ox,oy=rnd.random()*5,rnd.random()*5
            for f_ in bm.faces:
                for lp in f_.loops:lp[l].uv=(lp.vert.co.x*.5+ox,lp.vert.co.y*.5+lp.vert.co.z*.5+oy)
            me=bpy.data.meshes.new('b');bm.to_mesh(me);bm.free();me.materials.append(m);o=bpy.data.objects.new('b',me);o.location=(sx*5.606+(.9 if i%2 else -.6),i*.144,LIFT-.015+rnd.uniform(-.001,.001));s.collection.objects.link(o)
    a='/leaves_alpha.*'
    side=-1
    place('potted_plant_02',(-2.6,1.2,LIFT),4,1.5,'potted_plant_02'+a);place('potted_plant_01',(2.75,1.25,LIFT),3,1.45,'potted_plant_01'+a)
    place('potted_plant_01',(-2.15,1.55,LIFT),1,1.1,'potted_plant_01'+a);place('potted_plant_02',(2.25,1.7,LIFT),2,1.2,'potted_plant_02'+a)
    for q in((-1.9,.9),(2.05,.8)):place('wooden_lantern_01',(q[0],q[1],LIFT),.5,1.3)
    pm,pn,pb=mat('post');setb(pb,col=lin('4a3a2c'),rough=.8)
    for x in(-3.0,3.05):
        for y in(2.0,-2.6):tube([(x,y,0),(x,y,2.75)],.035,pm)
    wire,_,wb=mat('wire');setb(wb,col=lin('15130f'),rough=.7);lit=SHOT!='D'
    gl=bpy.data.materials.new('bulb');gl.use_nodes=True;gn=gl.node_tree;gb=gn.nodes['Principled BSDF'];gb.inputs['Emission Color'].default_value=(1,.55,.22,1);gb.inputs['Emission Strength'].default_value=22 if lit else 4;gb.inputs['Base Color'].default_value=(1,.8,.5,1)
    bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=14,v_segments=10,radius=.024);bme=bpy.data.meshes.new('bulb');bm.to_mesh(bme);bm.free();bme.materials.append(gl)
    def string(a_,b_,sag,nb):
        P=[Vector(a_).lerp(Vector(b_),k/60)+Vector((0,0,-sag*4*(k/60)*(1-k/60))) for k in range(61)];tube(P,.004,wire)
        for k in range(1,nb):
            u=k/nb*60;i=int(u);p_=P[i].lerp(P[min(60,i+1)],u-i);o=bpy.data.objects.new('bl',bme);o.location=p_+Vector((0,0,-.045));o.scale=(1,1,1.25);s.collection.objects.link(o);tube([p_,p_+Vector((0,0,-.025))],.011,wire)
    string((-3,2,2.72),(3.05,2,2.72),.42,15);string((-3,-2.6,2.72),(3.05,2,2.72),.5,16);string((-3,2,2.72),(3.05,-2.6,2.72),.5,16)
    if lit:
        for x in(-1.6,0,1.6):
            L_=bpy.data.lights.new('l','AREA');L_.energy=9;L_.color=(1,.6,.3);L_.size=.7;o=bpy.data.objects.new('l',L_);o.location=(x,-.5,2.3);s.collection.objects.link(o);o.visible_camera=False
