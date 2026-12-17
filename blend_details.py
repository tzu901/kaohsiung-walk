"""Editable v2 street geometry for blender_city.py."""
import bpy, math
from mathutils import Vector

def build_details(root,d,collection,material,extrude):
    group=collection('05 Arcades and signs')
    glass=material('Shop glazing',(.085,.15,.16))
    columns=material('Column tile',(.76,.70,.57))
    enamel=material('Sign panels',(.035,.18,.165))
    def mapped(file):
        m=material(file,(.66,.61,.58))
        m.use_nodes=True
        t=m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image=bpy.data.images.load(str(root/'app/public'/file))
        t.image.pack()
        m.node_tree.links.new(t.outputs[0],m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
        return m
    walls=mapped('walls.jpg')
    roofs=mapped('roofs.jpg')
    for f in d['fronts']:
        i=f['i']
        a,b=Vector(f['a']),Vector(f['b'])
        L=(b-a).length
        axis=(b-a).normalized()
        normal=Vector((-axis.y,axis.x))
        depth=f['depth']
        def piece(label,t,offset,w,thickness,z,h,mat):
            center=a+t*axis+offset*normal
            r=[tuple(center+axis*w*u/2+normal*thickness*v/2) for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]]
            ob=extrude(group,f'{label} {i:04}',[r],z,h,mat)
            ob['KMZ_ID']=d['ids'][i]
            return ob
        if depth:
            count=max(1,math.floor(L/5.4+.5))
            for j in range(count+1):
                t=.34+j*(L-.68)/count
                piece('Column',t,-.24,.46,.46,0,3.55,columns)
            piece('Beam',L/2,-.18,L,.5,3.13,.43,columns)
        bays=max(1,math.floor(L/6+.5))
        for j in range(bays):
            t=(j+.5)*L/bays
            piece('Shop',t,.12-depth,L/bays*.91,.19,.16,2.58,glass)
            panel=piece('Sign',t,.42,L/bays*.92,.2,2.87,.84,enamel)
            panel['label']=f.get('name','') if j==0 else ''
            panel['inferred']=True
    def assign(ob,i,level):
        geo=ob.data
        geo.materials.append(walls)
        geo.materials.append(roofs)
        uv=geo.uv_layers.new()
        coords=[v.co for v in geo.vertices]
        xmin,xmax=min(v.x for v in coords),max(v.x for v in coords)
        ymin,ymax=min(v.y for v in coords),max(v.y for v in coords)
        for face in geo.polygons:
            if face.normal.z>.8:
                face.material_index=2
                for li in face.loop_indices:
                    v=coords[geo.loops[li].vertex_index]
                    uv.data[li].uv=((i%20+.02+.96*(v.x-xmin)/(xmax-xmin))/20,1-(i//20+.02+.96*(ymax-v.y)/(ymax-ymin))/36)
            elif abs(face.normal.z)<.2:
                face.material_index=1
                for li,(u,v) in zip(face.loop_indices,[(0,0),(1,0),(1,1),(0,1)]):
                    uv.data[li].uv=((i%20+.01+u*.98)/20,1-(i//20*2+level+.98-v*.96)/72)
    return assign
