import bpy as b, os, math, random, struct, sys
from math import pi,cos,sin
from mathutils import Vector, Euler
from bpy_extras.object_utils import world_to_camera_view
random.seed(984)
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=int(os.environ.get("S","4"))
sc.cycles.use_denoising=False
sc.cycles.max_bounces=4
sc.cycles.diffuse_bounces=2
sc.cycles.glossy_bounces=3
sc.cycles.sample_clamp_indirect=3
sc.render.resolution_x=sc.render.resolution_y=int(os.environ.get("R","700"))
sc.render.film_transparent=True
sc.render.image_settings.file_format='WEBP'
sc.render.image_settings.color_mode='RGBA'
sc.render.image_settings.quality=90
sc.view_settings.view_transform='AgX'
sc.view_settings.look="AgX - Medium High Contrast"
sc.world=b.data.worlds.new('Midnight')
sc.world.color=(.038,.055,.11)
def mat(name,color,rough=.34,metal=.1,em=0,grain=0):
 m=b.data.materials.new(name)
 m.use_nodes=True
 n=m.node_tree.nodes; j=m.node_tree.links.new
 p=n.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*color,1)
 p.inputs['Roughness'].default_value=rough
 p.inputs['Metallic'].default_value=metal
 if em:
  p.inputs['Emission Color'].default_value=(*color,1)
  p.inputs['Emission Strength'].default_value=em
 if grain:
  noise=n.new('ShaderNodeTexNoise')
  noise.inputs['Scale'].default_value=grain
  noise.inputs['Detail'].default_value=2
  bump=n.new('ShaderNodeBump')
  bump.inputs['Strength'].default_value=.23
  bump.inputs['Distance'].default_value=.007
  j(noise.outputs['Fac'],bump.inputs['Height']);j(bump.outputs['Normal'],p.inputs['Normal'])
 return m
cer=mat('Porcelain',(.83,.875,.94),.235,.22)
suit=mat('Woven',(.72,.765,.84),.59,.03,grain=120)
joint=mat('Titanium',(.095,.13,.19),.3,.83)
trim=mat('Steel',(.28,.38,.51),.24,.85)
dark=mat('Graphite',(.012,.021,.036),.35,.36)
rubber=mat('Seal',(.018,.029,.048),.5,.15,grain=75)
black=mat('Black',(.002,.004,.009),.31,.1)
blue=mat('Cobalt',(.018,.133,.65),.32,.37)
blue2=mat('Royal',(.013,.055,.24),.29,.37)
visor=mat('Obsidian',(.007,.021,.05),.073,.89)
light=mat('LED',(.014,.45,1),.22,.3,6)
pale=mat('Light',(.48,.88,1),.15,.1,6)
gold=mat('Gold',(.95,.33,.047),.32,.52)
flag1=mat('Orange',(1,.25,.012),.38)
flag2=mat('Green',(.008,.42,.06),.38)
def put(o,par,p,ang=(0,0,0),m=None):
 if par:o.parent=par
 o.location=p
 if hasattr(ang,'w'):o.rotation_mode='QUATERNION';o.rotation_quaternion=ang
 else:o.rotation_euler=ang
 if m:o.data.materials.append(m)
 return o
def group(par=None,p=(0,0,0),ang=(0,0,0)):
 o=b.data.objects.new("Rig",None)
 sc.collection.objects.link(o)
 return put(o,par,p,ang)
def shade(o):
 for f in o.data.polygons:f.use_smooth=True
 return o
def ball(par,p,r,m,ang=(0,0,0),seg=40):
 b.ops.mesh.primitive_uv_sphere_add(segments=10 if os.environ.get("EXPORT") else seg,ring_count=6 if os.environ.get("EXPORT") else seg//2)
 o=put(b.context.object,par,p,ang,m)
 o.scale=r if type(r)==tuple else (r,r,r)
 return shade(o)
def bevel(o,r):
 if r:
  mod=o.modifiers.new("Fillet","BEVEL")
  mod.width=r;mod.segments=(3 if r>.06 else 1) if os.environ.get("EXPORT") else (5 if r>.06 else 3)
  mod.harden_normals=True
  o.modifiers.new("Normals","WEIGHTED_NORMAL")
 return o
def box(par,p,d,r,m,ang=(0,0,0)):
 b.ops.mesh.primitive_cube_add(size=1)
 o=put(b.context.object,par,p,ang,m)
 for v in o.data.vertices:
  v.co=Vector((v.co.x*d[0],v.co.y*d[1],v.co.z*d[2]))
 return bevel(o,r)
def cyl(par,p,r,h,m,ang=(0,0,0),be=.012,r2=None):
 b.ops.mesh.primitive_cone_add(vertices=(12 if r<.11 else 36) if os.environ.get("EXPORT") else 48,radius1=r,radius2=r if r2==None else r2,depth=h)
 o=put(b.context.object,par,p,ang,m)
 for f in o.data.polygons:f.use_smooth=abs(f.normal.z)<.9
 return bevel(o,be)
def ring(par,p,r,w,m,ang=(0,0,0)):
 b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=w,major_segments=32 if os.environ.get("EXPORT") else 56,minor_segments=8 if os.environ.get("EXPORT") else 12)
 return shade(put(b.context.object,par,p,ang,m))
def superball(par,p,r,e,m):
 a,c=80,44
 def pw(v,t):return math.copysign(abs(v)**t,v)
 points=[];faces=[]
 for i in range(c+1):
  u=pi*(i/c-.5)
  for j in range(a):
   v=2*pi*j/a
   points.append((r[0]*pw(cos(u),e[0])*pw(cos(v),e[1]),r[1]*pw(cos(u),e[0])*pw(sin(v),e[1]),r[2]*pw(sin(u),e[0])))
   if i<c:
    k=i*a+j;q=i*a+(j+1)%a
    faces.append((k,q,q+a,k+a))
 mesh=b.data.meshes.new('Shield');mesh.from_pydata(points,[],faces);mesh.update()
 o=b.data.objects.new('Shield',mesh);sc.collection.objects.link(o)
 return shade(put(o,par,p,(0,0,0),m))
font=b.data.fonts.load(os.path.join(os.path.dirname(__file__),'fonts','Inter_700Bold.ttf'))
def type3d(par,p,s,size,m,ang=(pi/2,0,0)):
 d=b.data.curves.new("Ink","FONT")
 d.body=s;d.font=font;d.align_x='CENTER';d.align_y='CENTER';d.size=size;d.extrude=.002
 o=b.data.objects.new('Badge',d);sc.collection.objects.link(o)
 return put(o,par,p,ang,m)
X=(0,pi/2,0);Y=(pi/2,0,0)
def area(p,energy,color,size,shape='DISK',h=1,target=(0,0,.012),gloss=1):
 data=b.data.lights.new('Studio','AREA')
 data.energy=energy;data.shape=shape;data.color=color;data.size=size;data.specular_factor=gloss
 if shape=='RECTANGLE':data.size_y=h
 o=b.data.objects.new('Studio',data);sc.collection.objects.link(o)
 put(o,None,p,(Vector(target)-Vector(p)).to_track_quat('-Z','Y'))
sc.render.resolution_x=900
sc.render.resolution_y=545
sc.cycles.samples=28
sc.render.image_settings.quality=88
cam=b.data.objects.new('Camera',b.data.cameras.new('Camera'));sc.collection.objects.link(cam)
sc.camera=cam;cam.location=(4.8,-9.6,4.9)
cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=6.35
p=group()
k=sys.argv[-1]
c={'vault':(.11,.205,1),'city':(1,.198,.06),'air':(.04,.52,1),'eco':(.016,.874,.504)}[k]
glow=mat("Glow",c,.2,.25,3.6)
led=mat("Clear light",tuple(.56+.4*v for v in c),.2,.1,3)
color=mat("Paint",c,.21,.41)
accent=mat("Chrome",tuple(.35*v for v in c),.23,.72)
lightcolor=mat("Pale",tuple(.39+.6*v for v in c),.21,.25)
area((-4,-4.2,6),850,(.83,.91,1),5.2,'RECTANGLE',3)
area((4,-1,4),640,c,3,'RECTANGLE',.55)
area((2.2,3.6,.5),1070,c,3.4)
area((-3.2,1,-2),815,c,3.1)
area((-.6,-4,-3.7),235,c,4.7,'RECTANGLE',1.5)
def line(par,a,e,r,m):
 v=Vector(e)-Vector(a)
 cyl(par,(Vector(a)+Vector(e))*.5,r,v.length,m,v.to_track_quat('Z','Y'),.006)
if k=="vault":
 p.rotation_euler=(.045,-.12,-.105)
 box(p,(0,0,0),(2.14,1.64,2.07),.245,joint)
 for x in [-.54,.62]:
  box(p,(0,x,0),(2.165,.075,2.095),.035,accent)
  box(p,(0,x+.06,0),(2.16,.025,2.09),.012,glow)
 box(p,(0,-.794,0),(2,.23,1.94),.114,trim)
 box(p,(0,-.854,0),(1.93,.154,1.86),.075,black)
 box(p,(0,-.912,0),(1.804,.165,1.757),.081,color)
 for x in [-1,1]:
  for z in [-1,1]:
   cyl(p,(x*.73,-1.003,z*.735),.046,.036,trim,Y)
   if x>0:
    cyl(p,(.933,-.936,z*.514),.093,.43,joint)
    for j in [-1,1]:cyl(p,(.933,-.936,z*.514+j*.128),.095,.031,trim)
 for r,y,m in [(.68,-1.007,black),(.613,-1.043,glow),(.569,-1.072,joint),(.421,-1.16,trim),(.348,-1.24,black),(.305,-1.27,accent),(.127,-1.302,led)]:
  cyl(p,(0,y,.014),r,.142,m,Y,.022)
 for i in range(48):
  a=pi*2*i/48
  box(p,(.486*sin(a),-1.152,.014+.486*cos(a)),(.018,.029,.08 if i%4==0 else .05),.004,cer if i%4==0 else lightcolor,(0,a,0))
 for i in range(6):
  a=pi*2*i/6
  line(p,(0,-1.36,0),(.519*cos(a),-1.36,.519*sin(a)),.048,trim)
  ball(p,(.519*cos(a),-1.36,.519*sin(a)),.073,cer)
 cyl(p,(0,-1.364,0),.19,.116,cer,Y)
 cyl(p,(0,-1.43,0),.125,.029,accent,Y)
 for j in range(6):box(p,(1.071,-.16+j*.099,.44),(.026,.043,.41),.01,black)
elif k=="city" or k=="eco":
 p.rotation_euler.z=.232
 for z,m in [(-.755,dark),(-.68,glow),(-.624,joint)]:
  box(p,(0,0,z),(2.725,2.725,.11),.053,m)
 for i in range(-2,3):
  for j in range(-2,3):
   box(p,(i*.53,j*.53,-.523),(.512,.512,.084),.031,trim if (i+j)%3 else accent)
 for i,j,h in [(-2,1,.84),(-1,1,.65),(-2,-1,.35),(0,2,.51),(2,1,.87),(2,0,.64),(1,1,.32),(0,-2,.34),(2,-2,.225),(-2,-2,.2)]:
  x,y=i*.53,j*.53
  box(p,(x,y,-.48+h/2),(.36,.381,h),.023,cer if (i+j)%2 else lightcolor)
  for t in range(1,int(h/.12)):
   box(p,(x,y,-.46+t*.114),(.366,.385,.047),.012,accent)
   if t%3==2:box(p,(x,y,-.433+t*.114),(.367,.386,.014),.005,glow)
  box(p,(x,y,-.472+h),(.278,.304,.026),.01,dark)
 for i,j in [(-1,-2),(-1,-1),(1,-1),(1,0),(1,-2),(-2,0),(0,1),(1,2)]:
  for t in [-.12,.095]:
   x,y=i*.53+t,j*.53-t
   cyl(p,(x,y,-.381),.027,.216,trim)
   ball(p,(x,y,-.266),(.091,.091,.167),color)
 if k=="city":
  for r in [.33,.62,.72]:ring(p,(0,0,-.451),r,.018,glow)
  pin=group(p,(0,0,.979),(0,0,-.16))
  ring(pin,(0,0,0),.446,.174,color,Y)
  ring(pin,(0,-.131,0),.335,.028,led,Y)
  for i in [-1,1]:line(pin,(0,0,-.91),(i*.378,0,-.241),.149,color)
  ball(pin,(0,0,-.933),.139,color)
  cyl(pin,(0,0,-.564),.105,.543,color,r2=.32)
  ball(pin,(0,0,0),.149,glow)
 else:
  for x,y,h,r in [(-.492,.029,1.175,.682),(.53,-.292,.748,.498)]:
   cyl(p,(x,y,(h-.465)*.5),.066,h+.465,cer,r2=.034)
   cyl(p,(x,y,h),.084,.238,accent,Y)
   ball(p,(x,y-.128,h),.088,cer)
   for j in range(3):
    a=j*2*pi/3+1.7
    ball(p,(x+r*.52*cos(a),y-.084,h+r*.52*sin(a)),(r*.541,.031,.069),cer,(0,-a,0))
    ball(p,(x+r*.92*cos(a),y-.084,h+r*.92*sin(a)),(r*.142,.033,.043),color,(0,-a,0))
  for i in range(3):ring(p,(-.49,.029,-.446),.24+.065*i,.012,glow)
else:
 p.rotation_euler.z=-.14
 for j in range(3):
  y=j*.68-.61
  panel=group(p,(0,y,(j-1)*.175))
  box(panel,(0,0,0),(2.73,.121,1.795),.059,accent if j else joint)
  box(panel,(0,-.069,0),(2.57,.04,1.612),.019,dark if j==0 else color)
  for i in range(3):
   cyl(panel,(-1.103+i*.136,-.101,.644),.031,.029,led if i==0 else trim,Y)
  for i in range(6):
   box(panel,(0,-.101,.436-.19*i),(2.303,.013,.009),.004,trim)
  path=[]
  for i in range(17):
   x=-1.075+i*.134
   h=.69+.235*sin(i*1.12)+.154*cos(i*2.2)+.204*sin(i*.47)
   box(panel,(x,-.153,-.699+h*.5),(.085,.09,h),.027,color if (i%4) else lightcolor)
   path.append((x,-.224,-.6+h))
  for i in range(len(path)-1):
   ball(panel,path[i],.036,led)
   line(panel,path[i],path[i+1],.014,glow)
  ball(panel,path[-1],.044,led)
 glass=group(p,(.839,-1.11,.104),(.059,-.743,-.11))
 ring(glass,(0,0,0),.557,.072,cer,Y)
 ring(glass,(0,-.052,0),.522,.022,glow,Y)
 cyl(glass,(0,0,-.919),.103,.749,trim,be=.041)
 cyl(glass,(0,0,-.967),.11,.547,color,be=.03)
# Export the same scene twice. Store unique split normals for GPU lighting
# and an un-beveled low polygon version for browsers without WebGL.
def interactive(low):
 import gzip, struct
 from pathlib import Path
 b.context.view_layer.update()
 deps=b.context.evaluated_depsgraph_get()
 data=bytearray()
 index=[]
 cache={}
 for ob in list(sc.objects):
  if ob.type!='MESH' or not ob.visible_camera:continue
  obj=ob.evaluated_get(deps) if not low else ob
  mesh=obj.to_mesh()
  if not mesh:continue
  mx=obj.matrix_world
  rot=mx.to_3x3().inverted().transposed()
  material=ob.data.materials[0]
  shader=material.node_tree.nodes.get('Principled BSDF')
  color=shader.inputs['Base Color'].default_value
  tone=[max(0,min(255,round(v**.455*255))) for v in color[:3]]
  glow=shader.inputs['Emission Strength'].default_value
  palette=tone+[min(255,round(glow*60))]
  pos=[tuple(round(a*9000) for a in mx@vert.co) for vert in mesh.vertices]
  mesh.calc_loop_triangles()
  for tri in mesh.loop_triangles:
   for idx,loop in zip(tri.vertices,tri.loops):
    n=(rot@(mesh.vertices[idx].normal if low else mesh.corner_normals[loop].vector)).normalized()
    value=struct.pack('<3h3b4B',*pos[idx],*(round(a*127) for a in n),*palette)
    if value not in cache:
     cache[value]=len(cache)
     data+=value
    index.append(cache[value])
  obj.to_mesh_clear()
 assert len(cache)<65536
 blob=struct.pack('<II',len(cache),len(index))+data+struct.pack('<%dH'%len(index),*index)
 dest=Path('../public/work')/(k+('.lite' if low else '')+'.mesh')
 dest.write_bytes(blob if low else gzip.compress(blob,compresslevel=9,mtime=0))
 print('Mesh',dest,len(cache),len(index)//3,len(dest.read_bytes()),flush=True)
if os.environ.get("EXPORT"):
 interactive(True)
 interactive(False)
 sys.exit(0)

sc.render.filepath=os.path.abspath('../public/work/'+k+'.webp')
if os.environ.get('POSTER'):
 sc.render.resolution_x=1800
 sc.render.resolution_y=1090
 sc.cycles.use_denoising=True
 sc.cycles.adaptive_threshold=.025
 sc.render.image_settings.file_format='PNG'
 sc.render.filepath=os.path.abspath('../.cache/render/'+k+'.png')
b.ops.render.render(write_still=True)
