"""Run with Blender 4.3 or its bpy wheel. Never run the layer output loop."""
import json
import struct
from pathlib import Path
import bpy
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

base = Path(__file__).resolve().parent
# Evaluate an isolated, lower-tessellation copy of the actual build, before ray sampling.
source = (base / 'pilot.py').read_text().split('if os.environ.get("PREVIEW"):')[0]
source = source.replace('vertices=48', 'vertices=24 if r>.19 else 12')
source = source.replace('segments=seg,ring_count=seg//2','segments=seg//2,ring_count=max(5,seg//4)')
source = source.replace('major_segments=56,minor_segments=12','major_segments=32,minor_segments=6')
source = source.replace('5 if r>.06 else 3','3 if r>.06 else 2 if r>.014 else 1')
source = source.replace('a,c=80,44','a,c=(64,36) if r[0]>.9 else (32,18)')
# Studio helpers are invisible in the mesh. Keep the exact camera basis.
source = source[:source.index('# studio softboxes')] + source[source.index("cam=b.data.objects.new"):]
rig = {'__file__': str(base/'pilot.py')}
exec(compile(source, str(base/'pilot.py'), 'exec'), rig)
deps = bpy.context.evaluated_depsgraph_get()
space = Matrix.Translation((0,0,12.72)) @ rig['cam'].matrix_world.inverted()
world = space @ rig['pilot'].matrix_world
pivots = {key: world @ Vector(value) for key,value in rig['joints'].items()}
vertices, triangles, groups = [], [], {}
for key, pieces in rig['pieces'].items():
    start = len(vertices)
    indices = []
    for part in pieces:
        obj = part.evaluated_get(deps)
        mesh = obj.to_mesh()
        mesh.calc_loop_triangles()
        mx = space @ obj.matrix_world
        nm = mx.to_3x3().inverted().transposed()
        mat = part.data.materials[0]
        inputs = mat.node_tree.nodes.get('Principled BSDF').inputs
        rgb = inputs['Base Color'].default_value[:3]
        surface = (inputs['Roughness'].default_value, inputs['Metallic'].default_value,
                   float(mat.name=='Obsidian'), min(1, inputs['Emission Strength'].default_value))
        ids = {}
        normals = mesh.corner_normals
        for face in mesh.loop_triangles:
            tri = []
            for vi, li in zip(face.vertices,face.loops):
                normal = (nm @ normals[li].vector).normalized()
                tag = vi, tuple(round(c*511) for c in normal)
                if tag not in ids:
                    ids[tag] = len(vertices)
                    vertices.append((mx @ mesh.vertices[vi].co,normal,rgb,surface))
                tri.append(ids[tag])
                indices.append(ids[tag]-start)
            triangles.append(tri)
        obj.to_mesh_clear()
    groups[key] = (start,len(vertices),indices)

tree = BVHTree.FromPolygons([v[0] for v in vertices],triangles,all_triangles=True)
# Short-range ambient occlusion baked into the linear vertex colours.
rays = [Vector((x,y,z)).normalized() for x in (-1,0,1) for y in (-1,0,1)
        for z in (-1,0,1) if abs(x)+abs(y)+abs(z)==2]
def occlusion(p,n):
    return 1 - sum(.135*n.dot(d) for d in rays if n.dot(d)>.1
                   and tree.ray_cast(p+n*.004,d,.36)[0] is not None)

data=bytearray()
views, accessors, meshes, nodes = [],[],[],[]
def view(content,target):
    views.append(dict(buffer=0,byteOffset=len(data),byteLength=len(content),target=target))
    data.extend(content)
    data.extend(bytes(-len(data)%4))
    return len(views)-1
def attribute(values, fmt, kind, dims, **kwargs):
    pack=struct.Struct('<'+fmt)
    target=34963 if dims==1 else 34962
    idx=view(b''.join(pack.pack(*val) for val in values),target)
    accessors.append(dict(bufferView=idx,componentType=kind,count=len(values),
                          type='SCALAR' if dims==1 else 'VEC'+str(dims),**kwargs))
    return len(accessors)-1

for key,(start,end,indices) in groups.items():
    pivot=pivots[key]
    pos,norm,colors,surfaces=[],[],[],[]
    for p,n,rgb,surface in vertices[start:end]:
        pos.append(tuple(round(v,5) for v in p-pivot))
        norm.append(tuple(round(v,4) for v in n))
        ao=occlusion(p,n)
        colors.append(tuple(round(c*ao*255) for c in rgb)+(255,))
        surfaces.append(tuple(round(c*255) for c in surface))
    attrs=dict(POSITION=attribute(pos,'3f',5126,3,min=list(map(min,zip(*pos))),max=list(map(max,zip(*pos)))),
               NORMAL=attribute(norm,'3f',5126,3),
               COLOR_0=attribute(colors,'4B',5121,4,normalized=True),
               _SURFACE=attribute(surfaces,'4B',5121,4,normalized=True))
    elements=attribute([(i,) for i in indices],'H',5123,1)
    nodes.append(dict(name=key,translation=list(pivot),mesh=len(meshes)))
    meshes.append(dict(name=key,primitives=[dict(attributes=attrs,indices=elements)]))

doc=dict(asset=dict(version='2.0',generator='Orbit pilot'),scene=0,
         scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,
         buffers=[dict(byteLength=len(data))],bufferViews=views,accessors=accessors)
payload=json.dumps(doc,separators=(',',':')).encode()
payload+=b' '*(-len(payload)%4)
glb=struct.pack('<4sIII4s',b'glTF',2,28+len(payload)+len(data),len(payload),b'JSON')
glb+=payload+struct.pack('<I4s',len(data),b'BIN\0')+data
out=base.parent/'public/orbit/pilot.glb'
out.write_bytes(glb)
print(len(vertices),'vertices,',len(triangles),'triangles,',len(glb),'bytes')
