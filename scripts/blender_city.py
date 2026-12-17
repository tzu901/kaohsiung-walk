"""Build an editable, metre-scale companion scene in a fresh bpy process."""
from pathlib import Path
import sys,json,math
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'.blender-python'))
import os
os.environ['BLENDER_USER_RESOURCES']=str(root/'.blender-python'/'profile')
(root/'output').mkdir(exist_ok=True)
import numpy
import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

if not bpy.app.background:
    raise RuntimeError('Use a separate background process, not an open Blender session.')
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.unit_settings.system='METRIC'
s['origin_EPSG3826']=[178200,2502900]
d=json.loads((root/'app/public/scene.json').read_text(encoding='utf8'))
def collection(label):
    c=bpy.data.collections.new(label)
    s.collection.children.link(c)
    return c
def material(name,rgb):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1)
    return m
def mesh(group,name,verts,faces,mat):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(verts,[],faces)
    geo.validate()
    geo.update()
    ob=bpy.data.objects.new(name,geo)
    group.objects.link(ob)
    geo.materials.append(mat)
    return ob
def extrude(group,name,rings,z,h,mat):
    loops=[[Vector((x,-v,z)) for x,v in ring] for ring in rings]
    verts=sum(loops,[])
    count=len(verts)
    faces=[]
    for tri in tessellate_polygon(loops):
        a,b,c=tri
        if (verts[b]-verts[a]).cross(verts[c]-verts[a]).z<0:b,c=c,b
        faces.append((a+count,b+count,c+count))
        faces.append((a,c,b))
    offset=0
    for k,loop in enumerate(loops):
        n=len(loop)
        flip=(sum(a.x*b.y-a.y*b.x for a,b in zip(loop,loop[1:]+loop[:1]))<0) != (k>0)
        for i in range(n):
            a=offset+i
            b=offset+(i+1)%n
            face=(a,b,b+count,a+count)
            faces.append(face[::-1] if flip else face)
        offset+=n
    return mesh(group,name,verts+[v+Vector((0,0,h)) for v in verts],faces,mat)
blocks=collection('01 Buildings')
roads=collection('02 Roads and sidewalks')
trees=collection('03 CHMv2 canopy proxies')
ground=collection('04 Aerial 2025')
stone=material('Stone',(.77,.72,.64))
road=material('Asphalt',(.20,.23,.25))
walk=material('Paving',(.66,.55,.42))
leaves=material('Canopy',(.17,.40,.085))
bark=material('Trunk',(.19,.095,.045))
pilot=collection('06 Original facade meshes')
sites=json.loads((root/'app/public/pilot/survey.json').read_text(encoding='utf8'))
index={s['i']:s for s in sites}
d['fronts']=[f for f in d['fronts'] if f['i'] not in index]
for site in sites:
    assert d['ids'][site['i']]==site['id']
    if not site.get('meshes'):
        parcel=extrude(pilot,'Former department store footprint',d['buildings'][site['i']][1],0,.04,stone)
        parcel['KMZ_ID']=site['id']
    for jpg,stream in site.get('meshes',{}).items():
        rows=numpy.asarray(stream).reshape(-1,5)
        mat=material(jpg,(.6,.59,.53))
        mat.use_nodes=True
        nodes=mat.node_tree
        tile=nodes.nodes.new('ShaderNodeTexImage')
        tile.image=bpy.data.images.load(str(root/'app/public/pilot'/jpg))
        tile.image.pack()
        nodes.links.new(tile.outputs[0],nodes.nodes.get('Principled BSDF').inputs['Base Color'])
        ob=mesh(pilot,jpg,[(x,-z,y) for x,y,z,u,v in rows],[(i,i+1,i+2) for i in range(0,len(rows),3)],mat)
        ob['KMZ_ID']=site['id']
        ob['site']=site['title']
        uv=ob.data.uv_layers.new()
        for loop in ob.data.loops:uv.data[loop.index].uv=rows[loop.vertex_index,3:]
from blend_details import build_details
assign=build_details(root,d,collection,material,extrude)
for i,(h,r) in enumerate(d['buildings']):
    if i in index:continue
    station=h==8.51 and r[0][0][0]==-113.62
    if station:
        ob=extrude(blocks,'R9 canopy',r,h,.46,stone)
    else:
        base=d['ground'].get(str(i),r)
        ob=extrude(blocks,f'Base {i:04}',base,0,min(h,3.55),stone)
        assign(ob,i,0)
        ob['KMZ_ID']=d['ids'][i]
        # Independent upper floor volumes keep atlas motifs at storey scale.
        floors=max(1,round((h-3.55)/3.25))
        if h>3.55:
            step=(h-3.55)/floors
            for j in range(floors):
                upper=extrude(blocks,f'Upper {i:04} {j+1:02}',r,3.55+j*step,step,stone)
                assign(upper,i,1)
                upper['KMZ_ID']=d['ids'][i]
    ob['source_height_m']=h
    if station:
        for j,(x,z) in enumerate(r[0]):
            extrude(blocks,f'R9 column {j}',[[(x+u,z+v) for u,v in [(-.29,-.29),(-.29,.29),(.29,.29),(.29,-.29)]]],0,h,stone)
water=material('Central Park pond',(.048,.20,.21))
for j,r in enumerate(d['water']):extrude(ground,'Pond '+str(j),r,0,.028,water)
extrude(ground,'Park footbridge',[[(-300,-55),(-250,-46),(-250,-41),(-300,-50)]],0,.16,bark)
for label,mat,height in [('roads',road,.025),('walk',walk,.13)]:
    for i,r in enumerate(d[label]):extrude(roads,f'{label} {i}',r,0,height,mat)
for kind,mat in [('Crown',leaves),('Trunk',bark)]:
    if kind=='Crown':bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2)
    else:bpy.ops.mesh.primitive_cylinder_add(vertices=8)
    proto=bpy.context.object
    proto.data.materials.append(mat)
    for i,(x,z,h,r) in enumerate(d['trees']):
        ob=proto.copy()
        ob.name=f'{kind} {i:04}'
        trees.objects.link(ob)
        ob.location=(x,-z,h*(.69 if kind=='Crown' else .32))
        ob.scale=(r,r,h*.31) if kind=='Crown' else (.07*r,.07*r,h*.32)
        ob['CHM_m']=h
    bpy.data.objects.remove(proto,do_unlink=True)
aerial=material('Ortho',(.48,.54,.42))
aerial.use_nodes=True
nodes=aerial.node_tree
tex=nodes.nodes.new('ShaderNodeTexImage')
tex.image=bpy.data.images.load(str(root/'app/public/aerial.jpg'))
tex.image.pack()
nodes.links.new(tex.outputs[0],nodes.nodes.get('Principled BSDF').inputs['Base Color'])
plane=mesh(ground,'Ortho 600 m',[(-300,-300,0),(300,-300,0),(300,300,0),(-300,300,0)],[(0,1,2,3)],aerial)
uv=plane.data.uv_layers.new()
for i,pt in enumerate([(0,0),(1,0),(1,1),(0,1)]):uv.data[i].uv=pt
bpy.ops.object.light_add(type='SUN',location=(0,0,110))
bpy.context.object.rotation_euler=(.45,-.82,0)
bpy.context.object.data.energy=3
bpy.ops.object.camera_add(location=(-116,-210,125))
s.camera=bpy.context.object
s.camera.rotation_euler=(Vector((-35,-21,0))-s.camera.location).to_track_quat('-Z','Y').to_euler()
s.camera.data.lens=34
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            a.spaces.active.region_3d.view_distance=380
            a.spaces.active.shading.color_type='MATERIAL'
s.render.engine='CYCLES'
s.render.filepath='//render.png'
s.render.resolution_percentage=60
s.cycles.samples=8
s.render.film_transparent=True
s.render.use_file_extension=True
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'output/Kaohsiung_v3.blend'),compress=True)
print('Objects',len(s.objects))
bpy.ops.wm.open_mainfile(filepath=str(root/'output/Kaohsiung_v3.blend'))
assert all(bpy.data.images[n].packed_file for n in ['aerial.jpg','walls.jpg','roofs.jpg'])
assert len(bpy.data.collections['05 Arcades and signs'].objects)>100
assert len(bpy.data.collections['03 CHMv2 canopy proxies'].objects)==2*len(d['trees'])
assert bpy.data.objects.get('R9 canopy')
assert len(bpy.data.collections['06 Original facade meshes'].objects)==109
print('Verified packed aerial, station and tree proxies',bpy.app.version_string,numpy.__version__)
