import bpy as b, os, math, random, json, sys
from math import pi,cos,sin
from mathutils import Vector, Euler
from bpy_extras.object_utils import world_to_camera_view
random.seed(984)
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=int(os.environ.get("S","120"))
sc.cycles.use_denoising=False
sc.cycles.max_bounces=4
sc.cycles.diffuse_bounces=2
sc.cycles.glossy_bounces=3
sc.cycles.sample_clamp_indirect=3
sc.render.resolution_x=sc.render.resolution_y=int(os.environ.get("R","1248"))
sc.render.film_transparent=True
sc.render.image_settings.file_format='WEBP'
sc.render.image_settings.color_mode='RGBA'
sc.render.image_settings.quality=89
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
part='torso'
pieces={}
def put(o,par,p,ang=(0,0,0),m=None):
 if o.type in ('MESH','FONT'):pieces.setdefault(part,[]).append(o)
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
 b.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2)
 o=put(b.context.object,par,p,ang,m)
 o.scale=r if type(r)==tuple else (r,r,r)
 return shade(o)
def bevel(o,r):
 if r:
  mod=o.modifiers.new("Fillet","BEVEL")
  mod.width=r;mod.segments=5 if r>.06 else 3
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
 b.ops.mesh.primitive_cone_add(vertices=48,radius1=r,radius2=r if r2==None else r2,depth=h)
 o=put(b.context.object,par,p,ang,m)
 for f in o.data.polygons:f.use_smooth=abs(f.normal.z)<.9
 return bevel(o,be)
def ring(par,p,r,w,m,ang=(0,0,0)):
 b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=w,major_segments=56,minor_segments=12)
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
pilot=group(None,(0,0,.17),(-.105,.435,-.425))
part="head"
head=group(pilot,(0,0,1.02),(.115,-.193,-.115))
superball(head,(0,.09,0),(1.115,.992,1.038),(.91,.92),cer)
superball(head,(0,.115,.005),(1.13,.90,1.053),(.91,.92),dark)
superball(head,(0,.19,0),(1.112,.951,1.032),(.91,.92),cer)
for i in [-1,1]:
 for x,r,h,m in [(1.045,.438,.183,rubber),(1.116,.387,.154,trim),(1.193,.352,.055,dark),(1.223,.313,.055,cer),(1.251,.232,.022,blue2),(1.265,.173,.02,joint),(1.277,.128,.016,cer)]:
  cyl(head,(i*x,.021,-.03),r,h,m,X)
 ring(head,(i*1.261,.021,-.03),.203,.017,light,X)
 for a in range(6):
  cyl(head,(i*1.247,.021+.275*cos(a*pi/3),-.03+.275*sin(a*pi/3)),.017,.014,dark,X,.003)
 box(head,(i*1.108,.033,.375),(.14,.26,.18),.04,trim)
 box(head,(i*1.135,.033,.398),(.144,.17,.092),.02,dark)
 for a in range(3):
  box(head,(i*1.055,.42+a*.07,.04),(.032,.036,.31),.012,joint)
# layered glass surround
for y,w,d,h,z,m in [(-.31,1.068,.837,.936,-.038,cer),(-.352,1.065,.863,.904,-.047,joint),(-.392,1.052,.86,.884,-.05,dark),(-.455,1.025,.847,.856,-.055,trim),(-.48,1.014,.852,.841,-.058,black),(-.493,.985,.876,.807,-.06,visor)]:
 superball(head,(0,y,z),(w,d,h),(.79,.85),m)
for i in [-1,1]:
 box(head,(i*.991,-.76,-.18),(.108,.25,.255),.045,joint,(.09,0,-i*.29))
 for k in [-1,0,1]:
  box(head,(i*1.037,-.772,-.172+.045*k),(.036,.13,.018),.007,light if k==1 else dark,(.09,0,-i*.29))
# neck
part="torso"
for z,r,h,m in [(-.09,.68,.22,dark),(0,.718,.088,trim),(-.067,.714,.047,black),(-.11,.719,.041,blue),(-.16,.72,.058,cer)]:
 cyl(pilot,(0,0,z),r,h,m)
# backpack and antenna
box(pilot,(0,.54,-.59),(1.63,.74,1.54),.19,dark)
box(pilot,(0,.655,-.56),(1.72,.72,1.49),.155,cer)
box(pilot,(0,1.03,-.59),(1.33,.16,1.13),.075,joint)
for i in [-1,1]:
 box(pilot,(i*.86,.675,-.45),(.099,.5,.42),.048,trim)
 for k in range(4):box(pilot,(i*.905,.68,-.33-.07*k),(.03,.39,.035),.01,dark)
 box(pilot,(i*.86,.65,-.935),(.096,.47,.21),.032,blue)
cyl(pilot,(.73,.76,.52),.026,1.14,joint)
cyl(pilot,(.73,.76,1.074),.044,.115,light)
# jacket
superball(pilot,(0,0,-.715),(.748,.548,.691),(.62,.7),suit)
for i in [-1,1]:
 box(pilot,(i*.506,-.423,-.62),(.176,.122,1.08),.052,rubber,(0,-i*.07,i*.18))
 box(pilot,(i*.505,-.48,-.47),(.105,.05,.67),.016,trim,(0,-i*.07,i*.18))
 box(pilot,(i*.526,-.508,-.943),(.17,.095,.15),.016,joint,(0,0,i*.18))
 box(pilot,(i*.526,-.553,-.943),(.105,.01,.07),.005,gold,(0,0,i*.18))
box(pilot,(0,-.522,-.596),(.972,.206,.745),.089,dark)
box(pilot,(0,-.632,-.58),(.906,.122,.701),.061,cer)
box(pilot,(0,-.702,-.758),(.736,.058,.202),.023,joint)
type3d(pilot,(-.012,-.699,-.424),"SJ",.461,blue2)
box(pilot,(.204,-.702,-.518),(.051,.013,.052),.006,blue)
for i in range(3):box(pilot,(-.247+i*.092,-.743,-.757),(.055,.022,.062),.01,[light,pale,blue][i])
for i in range(5):box(pilot,(.072+i*.048,-.735,-.757),(.022,.021,.092),.007,black)
for i in [-1,1]:
 for j in [-1,1]:cyl(pilot,(.385*i,-.695,-.57+j*.286),.022,.008,joint,Y,.002)
# belt and life support
superball(pilot,(0,0,-1.27),(.726,.517,.342),(.74,.81),rubber)
box(pilot,(0,-.016,-1.169),(1.46,1.078,.205),.088,joint)
for i in [-1,1]:
 for k in range(4):box(pilot,((.255+.116*k)*i,-.541,-1.16),(.08,.071,.127),.01,cer)
box(pilot,(0,-.571,-1.166),(.336,.113,.25),.035,trim)
box(pilot,(0,-.634,-1.166),(.239,.038,.146),.017,dark)
box(pilot,(0,-.657,-1.166),(.166,.017,.046),.006,light)
for i in [-1,1]:
 for x,r,h,m in [(.73,.196,.136,rubber),(.814,.152,.09,trim),(.877,.13,.038,gold),(.91,.109,.1,dark)]:
  cyl(pilot,(x*i,-.097,-1.12),r,h,m,X)
def limb(par,a,bp,r,m=suit,num=5):
 a=Vector(a);v=Vector(bp)-a;l=v.length
 arm=group(par,a,v.to_track_quat('Z','Y'))
 cyl(arm,(0,0,l*.5),r*.98,l,m,be=.067,r2=r*.9)
 for k in range(num):
  frac=(k+.55)/num
  ball(arm,(.006*sin(k),0,l*frac),(r*(1.05-.073*frac),r*(1.045-.06*frac),l*.9/num+.017),m,(random.uniform(-.133,.133),random.uniform(-.17,.17),0),seg=32)
 return arm,l
# The suit faces the camera along -Y. Anatomical left is on screen right.
# Each glove uses a wrist, a shaped palm, four digits and an opposing thumb.
def glove(parent,wrist,side):
 wave=side==1
 thumbside=-side
 angles=(.268,-.275,.53) if wave else (.47,-1.793,.28)
 hand=group(parent,wrist,angles)
 ball(hand,(0,0,.034),(.22,.178,.133),rubber)
 superball(hand,(0,0,.23),(.267,.157,.255),(.74,.78),suit)
 superball(hand,(0,-.132,.233),(.223,.061,.174),(.78,.78),joint)
 # Flex channels and a smaller thumb-side pressure pad
 for j in range(3):
  box(hand,(0,-.191,.191+j*.046),(.231,.018,.018),.008,rubber,(0,thumbside*.07,0))
 ball(hand,(thumbside*.167,-.099,.173),(.108,.097,.149),cer,(.15,thumbside*.46,0))
 def digit(start,angles,segments,radius,thumb=False):
  pivot=group(hand,start,angles)
  for num,(length,curl) in enumerate(segments):
   if num:pivot=group(pivot,(0,0,last),(curl,0,0))
   r=radius*(1-.071*num)
   ball(pivot,(0,0,0),(r*.97,r*.975,r*.94),rubber,seg=20)
   cyl(pivot,(0,0,.51*length),r,length*.91,cer if num else suit,be=.033,r2=r*.964)
   if num<len(segments)-1:
    cyl(pivot,(0,0,length-.008),r*.97,.026,joint,be=.007)
   else:
    ball(pivot,(0,0,length-.015),(r*.945,r*.94,r*.919),cer,seg=24)
    ball(pivot,(0,-r*.801,length*.62),(r*.606,r*.268,r*.764),rubber,seg=20)
   last=length
 # Index to little finger, following the curved knuckle line.
 for j in range(4):
  x=side*[-.199,-.064,.072,.196][j]
  z=[.381,.416,.393,.349][j]
  total=[.37,.405,.363,.30][j]
  spread=[-.252,-.033,.158,.36][j]
  flex=([.04,.02,.071,.1] if wave else [.16,.24,.31,.42])[j]
  curl=([.08,.11,.14,.17] if wave else [.23,.28,.34,.38])[j]
  digit((x,-.003,z),(flex,side*spread,0),[(total*.45,0),(total*.292,curl),(total*.258,curl*.60)],[.069,.071,.067,.06][j])
 digit((thumbside*.191,-.054,.204),(.38,thumbside*1.04,-.05*side),[(.183,0),(.154,.19)],.088,True)
 return hand

joints={'head':(0,0,.105),'torso':(0,0,-.55)}
# pressure suit sleeves
for i in [-1,1]:
 up=i>0
 part="sleeve" if up else "reach"
 a=(.699*i,.02,-.383)
 e=(1.363,-.141,-.786) if up else (-1.282,-.1,-.826)
 wrist=(1.845,-.479,-.085) if up else (-1.814,-.426,-.785)
 joints[part]=a
 ball(pilot,a,.366,rubber)
 ar,l=limb(pilot,a,e,.309)
 cyl(ar,(0,0,.142),.373,.34,cer,be=.1,r2=.349)
 cyl(ar,(0,0,.295),.353,.1,blue,be=.018)
 cyl(ar,(0,0,.358),.35,.032,trim)
 ball(pilot,e,.281,joint)
 if up:part="forearm";joints[part]=e
 fore,l=limb(pilot,e,wrist,.264)
 cyl(fore,(0,0,.075),.291,.087,rubber)
 cyl(fore,(0,0,.13),.288,.035,trim)
 cyl(fore,(0,0,l-.105),.28,.147,cer,be=.049)
 cyl(fore,(0,0,l-.106),.284,.075,blue)
 cyl(fore,(0,0,l-.016),.264,.082,dark)
 ring(fore,(0,0,l-.028),.256,.012,trim)
 if up:
  part="sleeve"
  patch=group(pilot,(1.024,-.365,-.56),(0,-.095,.08))
  box(patch,(0,0,0),(.361,.036,.242),.018,joint)
  for j,m in enumerate([flag2,cer,flag1]):box(patch,(0,-.022,.066*(j-1)),(.314,.016,.066),.007,m)
  ring(patch,(0,-.034,0),.028,.005,blue2,Y)
  cyl(patch,(0,-.034,0),.013,.009,blue2,Y)
 if up:part="wave";joints[part]=wrist
 glove(pilot,wrist,i)
# boots
for i in [-1,1]:
 a=(i*.346,.013,-1.335)
 part="farBoot" if i<0 else "nearBoot"
 joints[part]=a
 k=(i*.59,-.526,-1.743 if i<0 else -1.853)
 f=(i*.767,-.974 if i<0 else -.048,-2.22 if i<0 else -2.514)
 leg,l=limb(pilot,a,k,.336)
 cyl(leg,(0,0,l*.314),.355,.121,rubber)
 ball(pilot,k,.336,trim)
 lower,l=limb(pilot,k,f,.307)
 box(pilot,(k[0],k[1]-.275,k[2]),(.536,.237,.427),.102,cer,(.17,.2*i,.185*i))
 box(pilot,(k[0]+.014*i,k[1]-.401,k[2]),(.311,.046,.134),.022,blue2,(.17,.2*i,.185*i))
 cyl(lower,(0,0,l-.12),.336,.14,blue)
 cyl(lower,(0,0,l-.052),.339,.055,trim)
 boot=group(pilot,f,(-.656 if i<0 else -.044,i*.235,i*.26))
 cyl(boot,(0,0,-.033),.307,.183,rubber,be=.02)
 box(boot,(0,-.184,-.218),(.666,.976,.454),.168,cer)
 box(boot,(0,-.254,-.359),(.695,1.066,.184),.08,trim)
 box(boot,(0,-.248,-.452),(.716,1.069,.148),.067,rubber)
 box(boot,(0,-.673,-.27),(.514,.083,.116),.033,joint)
 for j in range(7):
  for side in [-1,1]:box(boot,(side*.15,-.652+j*.133,-.527),(.278,.067,.039),.01,joint,(0,0,.256*side))
# studio softboxes
def area(p,energy,color,size,shape='DISK',h=1,target=(0,0,.012),gloss=1):
 data=b.data.lights.new('Studio','AREA')
 data.energy=energy;data.shape=shape;data.color=color;data.size=size;data.specular_factor=gloss
 if shape=='RECTANGLE':data.size_y=h
 o=b.data.objects.new('Studio',data);sc.collection.objects.link(o)
 put(o,None,p,(Vector(target)-Vector(p)).to_track_quat('-Z','Y'))
area((-4,-4.2,6),940,(.82,.922,1),5.2,'RECTANGLE',1.25)
area((5,-1.2,4.3),383,(.39,.66,1),4,'RECTANGLE',.55)
area((3.2,3.6,-.85),965,(.056,.32,1),3.1)
area((-4,1,-3.1),524,(.104,.371,1),2.1)


# reflection of curved horizon
def reflection(points,r,m):
 d=b.data.curves.new('Horizon','CURVE');d.dimensions='3D';d.bevel_depth=r;d.bevel_resolution=4
 path=d.splines.new('POLY');path.points.add(len(points)-1)
 for p,v in zip(path.points,points):p.co=(*v,1)
 o=b.data.objects.new("Horizon",d);sc.collection.objects.link(o);o.data.materials.append(m)
 o.visible_camera=False;o.visible_shadow=False;o.visible_diffuse=False
for j in range(45):
 h=j/44
 glow=mat('Air'+str(j),(.008,.192,1.0),.5,.12,10*math.exp(-8*h)+.006)
 reflection([(7*sin(t/10),-7*cos(t/10),.63+.046*t+.64*cos(t/10)-h*3.0) for t in range(-30,30)],.046,glow)
reflection([(7*sin(t/10),-7*cos(t/10),.77+.046*t+.64*cos(t/10)) for t in range(-30,30)],.056,mat("Limb",(.185,.65,1),.12,.1,27))
for j in range(170):
 t=random.uniform(-2.7,1.45);h=random.uniform(1.38+.46*t,6)
 o=ball(None,(7*sin(t),-7*cos(t),h),random.uniform(.018,.041),pale,seg=8)
 o.visible_camera=False;o.visible_shadow=False;o.visible_diffuse=False
cam=b.data.objects.new('Camera',b.data.cameras.new('Camera'));sc.collection.objects.link(cam)
sc.camera=cam
cam.location=(0,-12.6,1.36)
cam.rotation_euler=(Vector((-.07,0,-.35))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=68
sc.render.filepath=os.path.abspath(os.environ.get("OUT","../public/orbit/pilot.webp"))
b.context.view_layer.update()
if os.environ.get("POSTER"):
 sc.render.resolution_x=sc.render.resolution_y=3072
 sc.cycles.samples=24
 sc.cycles.use_denoising=True
 sc.cycles.adaptive_threshold=.025
 sc.render.image_settings.file_format='PNG'
 sc.render.filepath=os.path.abspath('../.cache/render/pilot.png')
 b.ops.render.render(write_still=True)
 sys.exit(0)
if os.environ.get("PREVIEW"):
 b.ops.render.render(write_still=True)
 sys.exit(0)
# Generate a separate camera-space depth surface for each animated group.
from mathutils.bvhtree import BVHTree
import numpy as np
from pathlib import Path
dest=Path('../public/orbit')
(dest/'suit').mkdir(exist_ok=True)
resolution=sc.render.resolution_x
assert resolution==1248
step=6
def project(v):
 return ((.5-v.x/v.z*68/36)*resolution,(.5+v.y/v.z*68/36)*resolution)
layers=['farBoot','nearBoot','reach','torso','sleeve','head','forearm','wave']
parts={k:[o for o in pieces[k] if o.visible_camera] for k in layers}
metadata=[]
depth=bytearray()
deps=b.context.evaluated_depsgraph_get()
world=cam.matrix_world.inverted()
for name,objects in parts.items():
 vs=[];fs=[]
 for ob in objects:
  obj=ob.evaluated_get(deps)
  mesh=obj.to_mesh()
  offset=len(vs)
  mx=world @ obj.matrix_world
  vs.extend([mx @ v.co for v in mesh.vertices])
  fs.extend([[j+offset for j in f.vertices] for f in mesh.polygons])
  obj.to_mesh_clear()
 tree=BVHTree.FromPolygons(vs,fs)
 xs,ys=zip(*(project(v) for v in vs))
 left,top=[max(0,(int(min(arr)//step)-5)*step) for arr in [xs,ys]]
 right,bottom=[min(resolution,(math.ceil(max(arr)/step)+5)*step) for arr in [xs,ys]]
 width,height=right-left,bottom-top
 pivot=world @ pilot.matrix_world @ Vector(joints[name])
 px,py=project(pivot)
 layer=dict(name=name,left=left,top=top,width=width,height=height,px=round(px,3),py=round(py,3),depth=round(-pivot.z,4))
 print(layer,flush=True)
 metadata.append(layer)
 surface=np.zeros((height//step+1,width//step+1))
 for row,col in np.ndindex(surface.shape):
  d=Vector((((left+col*step)/resolution-.5)*36/68,(.5-(top+row*step)/resolution)*36/68,-1))
  pt=tree.ray_cast((0,0,0),d)[0]
  if pt:surface[row,col]=-pt.z
 for iteration in range(5):
  pad=np.pad(surface,1)
  neighbors=np.stack((pad[:-2,1:-1],pad[2:,1:-1],pad[1:-1,:-2],pad[1:-1,2:]))
  avg=neighbors.sum(axis=0)/np.maximum((neighbors>0).sum(axis=0),1)
  if iteration<3:surface=np.where(surface==0,avg,surface)
  else:surface=np.where(surface>0,surface*.45+avg*.55,surface)
 depth+=np.clip(np.rint((surface-9.5)*48),0,255).astype('uint8').tobytes()
(dest/'pilot.bin').write_bytes(depth)
Path('../src/data/rig.json').write_text(json.dumps(metadata,indent=2)+'\n')
sc.render.use_border=True
sc.render.use_crop_to_border=True
sc.render.use_persistent_data=True
for layer in metadata:
 name=layer['name']
 if os.environ.get("PART") and name not in os.environ["PART"].split(","):continue
 # A layer can move away from its neighbors. Suppress shadows from the
 # parts that intersect it behind the visible joint.
 overlap={"torso":["farBoot","nearBoot","reach","sleeve"],"sleeve":["torso","forearm"],"forearm":["sleeve","wave"],"wave":["forearm"],"head":["torso"]}
 for key,objects in parts.items():
  for obj in objects:
   obj.hide_render=key in overlap.get(name,[])
   obj.visible_camera=key==name
 x,y=layer['left'],layer['top']
 sc.render.border_min_x=(x+.01)/resolution
 sc.render.border_max_x=(x+layer['width']+.01)/resolution
 sc.render.border_min_y=(resolution-y-layer['height']+.01)/resolution
 sc.render.border_max_y=(resolution-y+.01)/resolution
 sc.render.filepath=str((dest/'suit'/(name+'.webp')).absolute())
 b.ops.render.render(write_still=True)
