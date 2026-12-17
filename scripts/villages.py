"""Build offline village polygons and a WGS84 interpolation grid for prepare.py's scene."""
import json
from pathlib import Path
import geopandas as gpd
import shapely as sh
from shapely.affinity import affine_transform
from pyproj import Transformer

X, Y, R = 178200, 2502900, 300
area = sh.box(-R, -R, R, R)
source = Path('dataset/高雄市/E_VILLAGE.shp')
frame = gpd.read_file(source, encoding='cp950').to_crs(3826)
convert = Transformer.from_crs(3826, 4326, always_xy=True).transform
grid = [[convert(X+x, Y-z) for x in range(-R,R+1,100)] for z in range(-R,R+1,100)]
villages, parts = [], []
for row in frame.sort_values('VILLCODE').itertuples():
    local = affine_transform(row.geometry,[1,0,0,-1,-X,Y])
    if not local.intersects(area):
        continue
    for p in sh.get_parts(sh.make_valid(local).intersection(area)):
        if p.area:
            parts.append(p)
            villages.append(dict(code=row.VILLCODE, town=row.TOWNNAME, name=row.VILLNAME,
                                 rings=sh.geometry.mapping(p)['coordinates']))
union = sh.union_all(parts)
print('villages',len(villages),'gap m²',area.difference(union).area,'overlap m²',sum(p.area for p in parts)-union.area)
assert area.difference(union).area < .01
Path('app/villages.json').write_text(json.dumps(dict(origin=[X,Y],grid=grid,villages=villages),
    ensure_ascii=False,separators=(',',':')),encoding='utf8')
