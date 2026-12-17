"""Check projected scene footprints, tree centers and administrative coverage offline."""
import json
from pathlib import Path
import shapely as sh
from pyproj import Transformer
from itertools import product

scene=json.loads(Path('app/public/scene.json').read_text('utf8'))
def polygon(rings):
    return sh.make_valid(sh.Polygon(rings[0],rings[1:]))
def union(rings):
    return sh.union_all([polygon(r) for r in rings])
roads=union(scene['roads'])
walk=union(scene['walk'])
buildings=union([rings for h,rings in scene['buildings']])
report={}
for title,a,b in [('road_walk',roads,walk),('road_lod1',roads,buildings),('walk_lod1',walk,buildings)]:
    report[title+'_overlap_m2']=round(a.intersection(b).area,2)
report['walk_road_gaps_under_1m']={}
for i,r in enumerate(scene['walk']):
    gap=polygon(r).distance(roads)
    if 0<gap<1:report['walk_road_gaps_under_1m'][i]=round(gap,3)
for title,layer in [('roads',roads),('lod1',buildings)]:
    for kind in ['center','crown']:
        key=f'trees_{kind}_{title}'
        report[key]=[i for i,(x,z,h,r) in enumerate(scene['trees']) if layer.distance(sh.Point(x,z))<=(r if kind=='crown' else 0)]
        print(key,len(report[key]))
data=json.loads(Path('app/villages.json').read_text('utf8'))
grid=data['grid']
project=Transformer.from_crs(3826,4326,always_xy=True).transform
max_error=0
for x,z in product(range(-295,296,5),repeat=2):
    u,v=(x+300)/100,(z+300)/100
    i,j=int(u),int(v)
    exact=project(178200+x,2502900-z)
    for k in range(2):
        estimate=sum(grid[b][a][k]*(1-abs(a-u))*(1-abs(b-v)) for a in (i,i+1) for b in (j,j+1))
        max_error=max(max_error,abs(exact[k]-estimate))
report['max_axis_error_deg']=max_error
assert max_error<1e-7
print({k:v for k,v in report.items() if not isinstance(v,list)})
# Compare source meshes in projected meters before draping or procedural additions.
import numpy as np
lod=json.loads(Path('app/public/lod1.json').read_text('utf8'))['buildings']
sites=json.loads(Path('app/public/pilot/survey.json').read_text('utf8'))
def vertices(record):
    return np.concatenate([np.asarray(stream).reshape(-1,5) for stream in record['meshes'].values()])
flags={}
for i,building in enumerate(lod):
    assert building['id']==scene['ids'][i]
    v=vertices(building)
    assert np.isfinite(v).all()
    bottom,top=v[:,1].min(),v[:,1].max()
    delta=top-scene['buildings'][i][0]
    if abs(bottom)>.05 or abs(delta)>.05:
        flags[building['id']]=dict(bottom_m=round(float(bottom),3),roof_delta_m=round(float(delta),3))
report['lod1_elevation_flags']=flags
comparison={}
for site in sites:
    if not site.get('meshes'):continue
    original=vertices(lod[site['i']])
    pilot=vertices(site)
    comparison[site['id']]=dict(min_xyz_delta=(pilot[:,:3].min(0)-original[:,:3].min(0)).round(4).tolist(),
        max_xyz_delta=(pilot[:,:3].max(0)-original[:,:3].max(0)).round(4).tolist())
report['pilot_bounds_vs_lod1_m']=comparison
print('LOD1 elevation flags',len(flags),'pilot pairs',len(comparison),
      'max bbox delta',max(abs(a) for pair in comparison.values() for v in pair.values() for a in v))
# Every nearby pair, not just a sidewalk's nearest road.
from shapely.ops import nearest_points,transform
from shapely.affinity import affine_transform
features=[]
layers={'road':list(map(polygon,scene['roads'])),'walk':list(map(polygon,scene['walk'])),'building':[polygon(b[1]) for b in scene['buildings']]}
for first,second in [('road','walk'),('road','building'),('walk','building'),('building','building')]:
    tree=sh.STRtree(layers[second])
    for i,a in enumerate(layers[first]):
        for j in tree.query(a,predicate='dwithin',distance=1):
            if first==second and j<=i:continue
            b=layers[second][j]
            gap=a.distance(b)
            obj=sh.LineString(nearest_points(a,b)) if gap else a.intersection(b)
            if gap==0 and obj.area<.001: continue
            coords=transform(project,affine_transform(obj,[1,0,0,-1,178200,2502900]))
            props=dict(layer_a=first,layer_b=second,a=i,b=int(j),gap_m=round(gap,4),overlap_m2=round(obj.area,4))
            features.append(dict(type='Feature',geometry=sh.geometry.mapping(coords),properties=props))
Path('output').mkdir(exist_ok=True)
Path('output/interfaces.geojson').write_text(json.dumps(dict(type='FeatureCollection',features=features)),'utf8')
print('interface candidates',len(features))
import rasterio as rio
import geopandas as gpd
report['horizontal_crs']={}
for file in [Path('dataset/DEM_5m/5m_tw.img'),*Path('dataset/ks_nDSM').rglob('*DSM.tif'),*Path('dataset/航照影像').rglob('94182042*.tif')]:
    with rio.open(file) as src:report['horizontal_crs'][file.name]=src.crs.to_wkt()
for key in ['ROADA','ROAD','VILLAGE','MARK','WATERA','BUILD']:
    file=Path('dataset/高雄市/E_'+key+'.shp')
    crs=gpd.read_file(file,rows=1,encoding='cp950').crs
    report['horizontal_crs'][file.name]=crs.to_wkt()
    assert crs.to_epsg()==3826
report['vertical']={'DEM':'unknown','DSM':'EGM96','scene':'relative to entrance','formal_transform':False}
Path('output').mkdir(exist_ok=True)
Path('output/scene-audit.json').write_text(json.dumps(report,indent=2),'utf8')
