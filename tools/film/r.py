# Sway: path-traced shots. python r.py SHOT plate|ID win OUT scale samples
import bpy,json,base64,sys,math,random,os,time
import numpy as np
from mathutils import Matrix,Vector
HERE='/tmp/w/ph/'
A=dict(a.split('=',1) for a in sys.argv[1:]);SHOT=A['shot'];SPP=int(A.get('spp',48));OUT=A.get('out','out');SC=float(A.get('sc',1))
os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.device='CPU';c.samples=SPP;c.use_adaptive_sampling=True;c.adaptive_threshold=.025;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.denoising_prefilter='ACCURATE'
c.max_bounces=7;c.diffuse_bounces=3;c.glossy_bounces=2;c.transmission_bounces=4;c.transparent_max_bounces=12;c.sample_clamp_indirect=4;c.caustics_reflective=c.caustics_refractive=False;c.blur_glossy=1
if SHOT in'FP':c.max_bounces=4;c.diffuse_bounces=2;c.transmission_bounces=2;c.transparent_max_bounces=8;c.adaptive_threshold=.05
s.render.use_persistent_data=True;s.render.threads_mode='AUTO';s.view_settings.view_transform='AgX'
C2=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))   # three (y up) -> blender (z up)
def lin(h):h=h.lstrip('#');return tuple((lambda v:v/12.92 if v<=.04045 else((v+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in(0,2,4))+(1,)
def mat(name):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree;return m,n,n.nodes['Principled BSDF']
def setb(b,**k):
    for a,v in k.items():
        a={'col':'Base Color','rough':'Roughness','metal':'Metallic','spec':'Specular IOR Level','sheen':'Sheen Weight','coat':'Coat Weight'}[a];b.inputs[a].default_value=v
def bump(n,b,src,st,dist):
    x=n.nodes.new('ShaderNodeBump');x.inputs['Strength'].default_value=st;x.inputs['Distance'].default_value=dist;n.links.new(src,x.inputs['Height']);n.links.new(x.outputs[0],b.inputs['Normal']);return x
def img(n,p,non=False,vec=None):
    t=n.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(p,check_existing=True)
    if non:t.image.colorspace_settings.name='Non-Color'
    if vec:n.links.new(vec,t.inputs[0])
    return t
M={}
def noise(n,scale,vec=None,detail=4):
    t=n.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=scale;t.inputs['Detail'].default_value=detail
    if vec is None:
        g=n.nodes.new('ShaderNodeTexCoord');vec=g.outputs['Object']
    n.links.new(vec,t.inputs['Vector']);return t
m,n,b=mat('steel');setb(b,col=lin('17181a'),rough=.42,spec=.55);bump(n,b,noise(n,900).outputs[0],.12,.0005);M['steel']=m
m,n,b=mat('cap');setb(b,col=lin('0d0d0e'),rough=.75);M['cap']=m
m,n,b=mat('zinc');setb(b,col=lin('c4c8cc'),rough=.32,metal=1);M['zinc']=m
m,n,b=mat('rope');setb(b,col=lin('d9cdb4'),rough=.95,sheen=.3)
uv=n.nodes.new('ShaderNodeTexCoord');mp=n.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(46,2,1);n.links.new(uv.outputs['UV'],mp.inputs[0]);w=n.nodes.new('ShaderNodeTexWave');w.wave_type='BANDS';w.bands_direction='DIAGONAL';w.inputs['Scale'].default_value=1;n.links.new(mp.outputs[0],w.inputs[0]);bump(n,b,w.outputs[1],.9,.003)
r=n.nodes.new('ShaderNodeMix');r.data_type='RGBA';r.inputs[6].default_value=lin('9c8e70');r.inputs[7].default_value=lin('e8dfca');n.links.new(w.outputs[1],r.inputs[0]);n.links.new(r.outputs[2],b.inputs['Base Color']);M['rope']=m
m,n,b=mat('bag');setb(b,col=lin('1b1c1f'),rough=.7,sheen=.25);t=noise(n,9,detail=6);bump(n,b,t.outputs[0],.5,.02);M['bag']=m
m,n,b=mat('trim');setb(b,col=lin('101012'),rough=.6);M['trim']=m
m,n,b=mat('label');t=img(n,HERE+'label.png');n.links.new(t.outputs[0],b.inputs[0]);setb(b,rough=.8);M['label']=m
# cloth is lit as neutral cotton; the two dyes come out as separate passes and are multiplied in afterwards
W0=.62
m=bpy.data.materials.new('cloth');m.use_nodes=True;n=m.node_tree;n.nodes.clear();o=n.nodes.new('ShaderNodeOutputMaterial');d=n.nodes.new('ShaderNodeBsdfDiffuse');tl=n.nodes.new('ShaderNodeBsdfTranslucent');mx=n.nodes.new('ShaderNodeMixShader');mx.inputs[0].default_value=.24
for q in(d,tl):q.inputs['Color'].default_value=(W0,W0,W0,1)
n.links.new(d.outputs[0],mx.inputs[1]);n.links.new(tl.outputs[0],mx.inputs[2]);n.links.new(mx.outputs[0],o.inputs[0])
uv=n.nodes.new('ShaderNodeTexCoord');wv=img(n,HERE+'weave.png',True);mp=n.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(60,44,1);n.links.new(uv.outputs['UV'],mp.inputs[0]);n.links.new(mp.outputs[0],wv.inputs[0]);bp=n.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.45;bp.inputs['Distance'].default_value=.0012;n.links.new(wv.outputs[0],bp.inputs['Height']);n.links.new(bp.outputs[0],d.inputs['Normal'])
m3=n.nodes.new('ShaderNodeMapping');m3.inputs['Scale'].default_value=(3.2,26,1);n.links.new(uv.outputs['UV'],m3.inputs[0]);nz=noise(n,1,m3.outputs[0],5);nz.inputs['Distortion'].default_value=.6;b2=n.nodes.new('ShaderNodeBump');b2.inputs['Strength'].default_value=.55;b2.inputs['Distance'].default_value=.016;n.links.new(nz.outputs[0],b2.inputs['Height']);n.links.new(b2.outputs[0],bp.inputs['Normal'])
for k in('blue','brown'):
    t=img(n,HERE+f'dye-{k}.png');n.links.new(uv.outputs['UV'],t.inputs[0]);t.extension='EXTEND';a=n.nodes.new('ShaderNodeOutputAOV');a.aov_name=k;n.links.new(t.outputs[0],a.inputs[0])
a=n.nodes.new('ShaderNodeOutputAOV');a.aov_name='cov';a.inputs[0].default_value=(1,1,1,1);M['cloth']=m
vl=s.view_layers[0]
for k in('blue','brown','cov'):v=vl.aovs.add();v.name=k;v.type='COLOR'

# ---- the hammock and the bag
D=json.load(open(HERE+'sway.json'));dec=lambda x,t:np.frombuffer(base64.b64decode(x),t)
cloths=[dec(x,'<f4').reshape(-1,3) for x in D['cloths']];obs=[]
for i,g in enumerate(D['geo']):
    P=dec(g['pos'],'<f4').reshape(-1,3) if i!=D['ci'] else cloths[0];I=dec(g['idx'],'<u4').reshape(-1,3)
    me=bpy.data.meshes.new(f'g{i}');me.vertices.add(len(P));me.vertices.foreach_set('co',P.ravel());me.loops.add(I.size);me.loops.foreach_set('vertex_index',I.ravel().astype('i4'));me.polygons.add(len(I));me.polygons.foreach_set('loop_start',np.arange(0,I.size,3,dtype='i4'));me.polygons.foreach_set('use_smooth',np.ones(len(I),bool))
    if g['uv']:U=dec(g['uv'],'<f4').reshape(-1,2);l=me.uv_layers.new();l.data.foreach_set('uv',U[I.ravel()].ravel())
    me.update(calc_edges=True)
    if g['kind']!='cloth':
        # three.js splits seams: weld so that the shading is continuous
        import bmesh;bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bm.to_mesh(me);bm.free()
        me.set_sharp_from_angle(angle=math.radians(42))
    me.materials.append(M[g['kind']]);ob=bpy.data.objects.new(f'g{i}',me);s.collection.objects.link(ob);obs.append(ob)
    if g['kind'] in('bag','trim') :
        z=ob.modifiers.new('t','SOLIDIFY');z.thickness=.003
co=obs[D['ci']];q=co.modifiers.new('s','SUBSURF');q.levels=q.render_levels=1
last=[-1]
def pose(f):
    if f['cloth']!=last[0]:last[0]=f['cloth'];co.data.vertices.foreach_set('co',cloths[f['cloth']].ravel());co.data.update()
    for ob,e in zip(obs,f['o']):
        ob.hide_render=not e
        if e:ob.matrix_world=C2@Matrix([[e[j*4+i] for j in range(4)] for i in range(4)])

# ---- places
def world(h,rot,st):
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;n=w.node_tree;bg=n.nodes['Background'];t=n.nodes.new('ShaderNodeTexEnvironment');t.image=bpy.data.images.load(HERE+h+'.exr');tc=n.nodes.new('ShaderNodeTexCoord');mp=n.nodes.new('ShaderNodeMapping');mp.inputs['Rotation'].default_value=(0,0,math.radians(rot));n.links.new(tc.outputs['Generated'],mp.inputs[0]);n.links.new(mp.outputs[0],t.inputs[0]);n.links.new(t.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=st
    w.cycles.sampling_method='MANUAL';w.cycles.sample_map_resolution=2048;return n
# rotation that brings column u of the panorama to the camera's forward (+Y when az=0)
def rot_for(u,az):return ((u-.5)*-360+90)-(-az)-90 if 0 else None
rnd=random.Random(5)
def imp(name):
    old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=HERE+f'{name}/{name}.gltf');new=[o for o in bpy.data.objects if o not in old]
    return [o for o in new if o.type=='MESH']
def leafy(o,tr=.35,tint=None,alpha=None):
    for sl in o.material_slots:
        m=sl.material;n=m.node_tree;b=next((x for x in n.nodes if x.type=='BSDF_PRINCIPLED'),None)
        if not b or m.get('leaf'):continue
        m['leaf']=1;out=next(x for x in n.nodes if x.type=='OUTPUT_MATERIAL');col=b.inputs['Base Color'];src=col.links[0].from_socket if col.links else None
        if src and tint:
            h=n.nodes.new('ShaderNodeHueSaturation');h.inputs['Hue'].default_value,h.inputs['Saturation'].default_value,h.inputs['Value'].default_value=tint;n.links.new(src,h.inputs['Color']);src=h.outputs[0];n.links.new(src,col)
        t=n.nodes.new('ShaderNodeBsdfTranslucent');ad=n.nodes.new('ShaderNodeMixShader');ad.inputs[0].default_value=tr
        if src:n.links.new(src,t.inputs[0])
        al=b.inputs['Alpha']
        if alpha and ('leaves' in m.name or 'grass' in m.name):
            for l in list(al.links):n.links.remove(l)
            n.links.new(img(n,alpha,True).outputs[0],al)
        n.links.new(b.outputs[0],ad.inputs[1]);n.links.new(t.outputs[0],ad.inputs[2]);fin=ad.outputs[0]
        if al.links:
            tp=n.nodes.new('ShaderNodeBsdfTransparent');m2=n.nodes.new('ShaderNodeMixShader');n.links.new(al.links[0].from_socket,m2.inputs[0]);n.links.new(tp.outputs[0],m2.inputs[1]);n.links.new(ad.outputs[0],m2.inputs[2]);fin=m2.outputs[0]
            for l in list(al.links):n.links.remove(l)
            al.default_value=1
        n.links.new(fin,out.inputs[0])
def scatter(src,pts,zrot=True,smin=.8,smax=1.2,tilt=.12,zonly=False):
    col=bpy.data.collections.new('sc');s.collection.children.link(col)
    for x,y,k in pts:
        a=rnd.choice(src);o=bpy.data.objects.new('i',a.data);z=k*rnd.uniform(smin,smax)
        o.matrix_world=Matrix.Translation((x,y,hz(x,y)))@Matrix.Rotation(rnd.uniform(-tilt,tilt),4,'X')@Matrix.Rotation(rnd.uniform(-tilt,tilt),4,'Y')@Matrix.Rotation(rnd.uniform(0,6.283),4,'Z')@(Matrix.Diagonal((1,1,z,1)) if zonly else Matrix.Scale(z,4));col.objects.link(o)
def hz(x,y):return 0
def ground(tex,scale,R,disp,fade0,fade1,tint=None,nor=1,cx=0,cy=0,res=300,hf=None,rough=None):
    import numpy as np
    me=bpy.data.meshes.new('gr');bpy.ops.mesh.primitive_grid_add(x_subdivisions=res,y_subdivisions=res,size=2*R,location=(cx,cy,0));o=bpy.context.object;me=o.data
    P=np.empty(len(me.vertices)*3,'f4');me.vertices.foreach_get('co',P);P=P.reshape(-1,3);X=np.sign(P[:,0])*(np.abs(P[:,0])/R)**1.9*R;Y=np.sign(P[:,1])*(np.abs(P[:,1])/R)**1.9*R;P[:,0]=X;P[:,1]=Y
    if hf is not None:P[:,2]=hf(X+cx,Y+cy)
    me.vertices.foreach_set('co',P.ravel());me.update();me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
    m,n,b=mat('ground');g=n.nodes.new('ShaderNodeNewGeometry');mp=n.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1/scale,)*3;n.links.new(g.outputs['Position'],mp.inputs[0])
    t=img(n,HERE+tex+'/diff.jpg',vec=mp.outputs[0]);src=t.outputs[0]
    big=noise(n,.35,g.outputs['Position'],3)
    h=n.nodes.new('ShaderNodeHueSaturation');h.inputs['Hue'].default_value,h.inputs['Saturation'].default_value,h.inputs['Value'].default_value=tint or(.5,1,1);n.links.new(src,h.inputs['Color'])
    v=n.nodes.new('ShaderNodeMix');v.data_type='RGBA';v.blend_type='MULTIPLY';v.inputs[0].default_value=.5;n.links.new(h.outputs[0],v.inputs[6]);cr=n.nodes.new('ShaderNodeMapRange');cr.inputs[1].default_value=.3;cr.inputs[2].default_value=.7;cr.inputs[3].default_value=.72;cr.inputs[4].default_value=1.12;n.links.new(big.outputs[0],cr.inputs[0]);n.links.new(cr.outputs[0],v.inputs[7]);n.links.new(v.outputs[2],b.inputs['Base Color'])
    if rough:b.inputs['Roughness'].default_value=rough
    else:n.links.new(img(n,HERE+tex+'/rough.jpg',True,mp.outputs[0]).outputs[0],b.inputs['Roughness'])
    nm=n.nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=nor;nm.uv_map='';nt=img(n,HERE+tex+'/disp.jpg',True,mp.outputs[0]);bump(n,b,nt.outputs[0],nor,disp)
    n.nodes.remove(nm)
    # dissolve into the photographed distance
    cam=n.nodes.new('ShaderNodeVectorMath');cam.operation='DISTANCE';cam.inputs[1].default_value=(0,0,0);n.links.new(g.outputs['Position'],cam.inputs[0]);mr=n.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=fade0;mr.inputs[2].default_value=fade1;mr.interpolation_type='SMOOTHSTEP';n.links.new(cam.outputs['Value'],mr.inputs[0])
    tp=n.nodes.new('ShaderNodeBsdfTransparent');mm=n.nodes.new('ShaderNodeMixShader');o_=n.nodes['Material Output'];n.links.new(mr.outputs[0],mm.inputs[0]);n.links.new(b.outputs[0],mm.inputs[1]);n.links.new(tp.outputs[0],mm.inputs[2]);n.links.new(mm.outputs[0],o_.inputs[0]);me.materials.clear();me.materials.append(m);return o

# ---- cameras: metres round a target, like the site's own keys. plate windows are in metres at the target
CAM={'F':dict(t=(0,.74,0),az=-13,el=1.0,d=5.3),'P':dict(t=(0,.42,.35),az=22,el=13,d=5.0),'B':dict(t=(0,.5,.2),az=-20,el=8,d=5.4),'D':dict(t=(0,.62,0),az=20,el=8,d=5.6),'N':dict(t=(0,.72,0),az=8,el=3.5,d=5.6),'L':dict(lie=1)}
CAM['S']=CAM['B'];CAM['G']=dict(t=(0,.55,.1),az=-14,el=5,d=5.4);K=CAM[SHOT]
exec(open(HERE+'places.py').read())
cd=bpy.data.cameras.new('c');cam=bpy.data.objects.new('c',cd);s.collection.objects.link(cam);s.camera=cam
if not K.get('lie'):
    az,el=math.radians(K['az']),math.radians(K['el']);t=Vector((K['t'][0],-K['t'][2],K['t'][1]));p=t+Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)))*K['d'];p.z=max(p.z,.62)
    cam.location=p;cam.rotation_euler=(t-p).to_track_quat('-Z','Y').to_euler();dist=(t-p).length;cd.sensor_width=36;cd.sensor_fit='HORIZONTAL';cd.dof.use_dof=True;cd.dof.focus_distance=dist;cd.dof.aperture_fstop=1
if K.get('lie'):
    p=Vector((-.70,0,.825+.034));t=Vector((.9,-.02,1.36));cam.location=p;cam.rotation_euler=(t-p).to_track_quat('-Z','Y').to_euler();dist=1.0;cd.sensor_width=36;cd.sensor_fit='HORIZONTAL';cd.dof.use_dof=True;cd.dof.focus_distance=2.0
def window(x0,x1,y0,y1,ppm):
    W,H=x1-x0,y1-y0;s.render.resolution_x=round(W*ppm*SC);s.render.resolution_y=round(H*ppm*SC);cd.lens=dist/W*36;big=max(W,0);cd.shift_x=(x0+x1)/2/W;cd.shift_y=(y0+y1)/2/W;cd.dof.aperture_fstop=cd.lens/1000/float(K.get('ap',.014))
s.use_nodes=False
def comp():
    pass
vl.use_pass_combined=True
s.render.image_settings.media_type='MULTI_LAYER_IMAGE';s.render.image_settings.file_format='OPEN_EXR_MULTILAYER';s.render.image_settings.color_depth='16'
def shoot(name):
    s.render.filepath=os.path.abspath(f'{OUT}/{name}.exr');t0=time.time();bpy.ops.render.render(write_still=True);print('F',name,round(time.time()-t0,1),flush=True)
FR=D['shots'];FR['G']=FR['S']
