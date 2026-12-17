"""Use the original KMZ per-wall textures, triangle indices and UVs for the pilot blocks."""
import json,re,zipfile,math
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import Polygon,Point
from shapely.ops import unary_union
import numpy as np

root=Path('app/public')
data=json.loads((root/'scene.json').read_text(encoding='utf8'))
out=root/'pilot'
out.mkdir(exist_ok=True)
project=Transformer.from_crs(4326,3826,always_xy=True)
ids=data['ids']
# Visible road-facing edges in this 600 m scene, in walking order
zhong=[159,158,157,280,309,310,301,293,294,201,400,202,187,188,189,190,191,192,363]
wufu=[445,544,542,546,543,200,111,80]
titles={191:'高雄中央公園英迪格酒店',363:'原大統五福店基地',445:'中華電信五福服務中心'}
vacant=363
polys=[Polygon(r[0],r[1:]).buffer(0) for _,r in data['buildings']]
solid=unary_union([p for i,p in enumerate(polys) if i!=vacant])
stations=[{'id':ids[i],'street':'中山一路' if i in zhong else '五福二路','title':titles.get(i,''),'i':i} for i in zhong+wufu]
for item in stations:
    i=item['i']
    p=polys[i]
    cx,z=p.centroid.coords[0]
    if i in zhong:
        x=-34.7-.109*z
        if i==363:z=137;x=-50
        road=(x,z)
    else:
        x=cx
        road=(x,165-.35*x)
    a,b=road
    near=p.exterior.interpolate(p.exterior.project(Point(road)))
    x,z=near.coords[0]
    if i==363:x,z=-23,137
    yaw=math.atan2(a-x,b-z)
    lon,lat=project.transform(178200+a,2502900-b,direction='INVERSE')
    item.update(lat=round(lat,7),lon=round(lon,7),heading=round(-math.degrees(yaw)%360,2),
                camera=[round(a,3),round(b,3),round(yaw,5),round(min(.13,math.atan2(data['buildings'][i][0]*.34-1.65,math.dist(road,(x,z)))),4)])
    assert solid.distance(Point(a,b))>1
members={s['id']:s for s in stations if s['i']!=vacant}
import hashlib
def extract(members,out,dedup=False):
    for path in sorted(Path('dataset/KS_3D_Building/KMZFolder').glob('*/*941820[45]2_*.kmz')):
        with zipfile.ZipFile(path) as k:
            found=[uid for uid in members if 'files/E_'+uid+'.dae' in k.NameToInfo]
            if not found:continue
            doc=k.read(k.namelist()[0]).decode()
            for place in doc.split('<Placemark>')[1:]:
                uid=place.split('<name>')[1].split('<')[0]
                if uid not in found:continue
                x,y=project.transform(*[float(place.split('<'+t+'>')[1].split('<')[0]) for t in ('longitude','latitude')])
                s=k.read('files/E_'+uid+'.dae').decode()
                textures={}
                for level,num,tex in re.findall(r'<image id="material_(.*?)_image(.*?)">\s*<init_from>([^<]+)',s):
                    textures[level+num]=tex
                batches={}
                for part,mesh in re.findall(r'<geometry id="ID_'+uid+'_(.*?)">(.*?)</geometry>',s,re.S):
                    key='Roof' if part=='Roof' else '_'.join(reversed(part.split('_')))
                    name=textures[key]
                    raw=k.read('files/'+name)
                    dest=hashlib.sha256(raw).hexdigest()[:24]+'.jpg' if dedup else Path(name).name
                    if dest not in batches:
                        if not dedup or not (out/dest).exists():(out/dest).write_bytes(raw)
                        batches[dest]=[]
                    arrays=re.findall('<float_array [^>]+>(.*?)</float_array>',mesh,re.S)
                    pts=np.fromstring(arrays[0],sep=' ').reshape(-1,3)*.0254
                    uv=np.fromstring(arrays[-1],sep=' ').reshape(-1,2)
                    tri=mesh.split('<triangles')[1]
                    indices=np.fromstring(tri.split('<p>')[1].split('</p>')[0],sep=' ',dtype=int).reshape(-1,tri.split('<p>')[0].count('<input'))
                    for row in indices:
                        a,b,h=pts[row[0]]
                        batches[dest].extend([round(x-178200+a,3),round(h,3),round(2502900-y-b,3),*uv[row[-1]]])
                members[uid]['meshes']=batches
    assert all(v.get('meshes') and all(len(m)%15==0 and len(m)>0 and np.isfinite(m).all() for m in v['meshes'].values()) for v in members.values())
extract(members,out)
(out/'survey.json').write_text(json.dumps(stations,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(len(stations),len(members),sum(len(v['meshes']) for v in members.values()))


# Keep the Blender pilot export separate. The web scene shares identical source JPEGs.
all_sites={uid:dict(i=i,id=uid) for i,uid in enumerate(ids)}
folder=Path('output/lod1')
folder.mkdir(exist_ok=True)
extract(all_sites,folder,True)
offsets={}
with (root/'lod1.bin').open('wb') as bundle:
    for obj in all_sites.values():
        for name in obj['meshes']:
            if name not in offsets:
                start=bundle.tell()
                bundle.write((folder/name).read_bytes())
                offsets[name]=[start,bundle.tell()]
(root/'lod1.json').write_text(json.dumps(dict(buildings=list(all_sites.values()),offsets=offsets),separators=(',',':'),allow_nan=False),encoding='utf8')
print('LOD1',len(all_sites),sum(len(s['meshes']) for s in all_sites.values()),len(list(folder.glob('*.jpg'))))
