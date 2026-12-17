"""Build a standalone block model in local east/up/south axes, from Kaohsiung GIS."""
from pathlib import Path
import argparse,json
import geopandas as gpd
import shapely as sh
from shapely.affinity import affine_transform
from pyproj import Transformer
p=argparse.ArgumentParser()
p.add_argument('--center',nargs=2,type=float,required=True,metavar=('LON','LAT'))
p.add_argument('--size',type=float,required=True)
p.add_argument('--height',type=float,required=True,help='illustrative height in m for footprints without height')
args=p.parse_args()
if not 0<args.size<=3000 or not 0<args.height<500:raise ValueError('Invalid AOI size or height')
x,y=Transformer.from_crs(4326,3826,always_xy=True).transform(*args.center)
r=args.size/2
bbox=x-r,y-r,x+r,y+r
out=Path('output')/f'block_{x:.1f}_{y:.1f}_{args.size:g}_{args.height:g}'
out.mkdir(exist_ok=True,parents=True)
lines=[];counts={}
for name,h in [('ROADA',0),('WATERA',-.02),('BUILD',args.height)]:
    g=gpd.read_file('dataset/高雄市/E_'+name+'.shp',encoding='cp950',bbox=bbox)
    assert g.crs.to_epsg()==3826
    counts[name]=0
    for i,geom in enumerate(g.geometry):
        local=affine_transform(sh.make_valid(geom).intersection(sh.box(*bbox)),[1,0,0,-1,-x,y])
        for f in sh.get_parts(local):
            if f.geom_type!='Polygon' or f.area<.01:continue
            lines.append(f'o {name}_{i}')
            for tri in sh.get_parts(sh.constrained_delaunay_triangles(f)):
                for a,b in sh.orient_polygons(tri,exterior_cw=True).exterior.coords[:3]:lines.append(f'v {a:.3f} {h:.2f} {b:.3f}')
                lines.append('f -3 -2 -1')
            if h>0:
                for ring in [f.exterior,*f.interiors]:
                    for a,b in zip(ring.coords,ring.coords[1:]):
                        for (u,v),level in [(a,0),(a,h),(b,h),(b,0)]:lines.append(f'v {u:.3f} {level} {v:.3f}')
                        lines.append('f -4 -3 -2 -1')
            counts[name]+=1
if not counts['BUILD']:raise ValueError('No E_BUILD footprint in AOI')
(out/'block.obj').write_text('\n'.join(lines),'utf8')
(out/'metadata.json').write_text(json.dumps(dict(center_3826=[x,y],width_m=args.size,illustrative_height=args.height,counts=counts),indent=2),'utf8')
print(out,counts)
