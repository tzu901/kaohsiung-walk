import geopandas as g,glob,zipfile,json,pyproj
z=zipfile.ZipFile(glob.glob('dataset/*.zip')[0],metadata_encoding='cp950')
sw=json.loads(z.read(next(n for n in z.namelist() if '高雄' in n and 'TWD' in n)).decode('utf-8-sig'))
def shp(n,**kw):return g.read_file(glob.glob('dataset/*/E_'+n+'.shp')[0],encoding='cp950',**kw)
import re, rasterio, numpy as np, shapely as sh
import detail
from pathlib import Path
from scipy import ndimage
from PIL import Image
from shapely.affinity import affine_transform
out=Path('app/public')
out.mkdir(parents=True,exist_ok=True)
X,Y,R=178200,2502900,300
bounds=X-R,Y-R,X+R,Y+R
area=sh.box(-R,-R,R,R)
def local(p):return affine_transform(p,[1,0,0,-1,-X,Y])
def polygons(p):
    if p.is_empty:return
    if p.geom_type=='Polygon':
        if p.area>.5:yield p
    elif hasattr(p,'geoms'):
        for sub in p.geoms:yield from polygons(sub)
def ring(r):return np.round(r.coords,2).tolist()[:-1]
def shape(p):return [ring(p.exterior)]+[ring(i) for i in p.interiors]
project=pyproj.Transformer.from_crs(4326,3826,always_xy=True)
buildings=[]
foot=[]
for path in sorted(glob.glob('dataset/KS_3D_Building/KMZFolder/*/*941820[45]2_*.kmz')):
    k=zipfile.ZipFile(path)
    doc=k.read(k.namelist()[0]).decode()
    for record in doc.split('<Placemark>')[1:]:
        def tag(t):return record.split('<'+t+'>')[1].split('<')[0]
        x,y=project.transform(float(tag('longitude')),float(tag('latitude')))
        if abs(x-X)>R+65 or abs(y-Y)>R+65:continue
        dae=k.read(tag('href')).decode()
        m=re.search(r'<float_array[^>]*Roof_positions_array[^>]*>([^<]+)',dae)
        if not m:continue
        pts=np.fromstring(m[1],sep=' ').reshape(-1,3)*.0254
        h=round(float(pts[:,2].max()),2)
        if h<1:continue
        roof=dae[m.end():].split('</mesh>')[0]
        idx=np.fromstring(re.search(r'<p>([^<]+)',roof)[1],dtype=int,sep=' ')[::roof.split('<triangles')[1].split('<p>')[0].count('<input')]
        xy=np.round((pts[:,:2]+[x-X,y-Y])*[1,-1],3)
        geom=sh.union_all(sh.polygons(xy[idx].reshape(-1,3,2)))
        for p in polygons(geom.intersection(area).simplify(.12)):
            foot.append(p)
            detail.add(k,tag('href'))
            buildings.append([h,shape(p)])
    print(path,len(buildings),flush=True)
def layer(df):
    return [shape(p) for geo in df.geometry for p in polygons(local(geo).buffer(0).intersection(area).simplify(.12))]
roads=layer(shp('ROADA',bbox=bounds))
water=layer(shp('WATERA',bbox=bounds))
walk=layer(g.GeoDataFrame.from_features(sw).cx[X-R:X+R,Y-R:Y+R])
marks=[[r.MARKNAME1,*np.round(local(r.geometry).coords[0],2)] for r in shp('MARK',bbox=bounds).itertuples() if '捷運中央公園站-出入口' in r.MARKNAME1 or r.MARKNAME1 in ('新堀江商圈','高雄中央公園','城市光廊')]
def raster(pattern,bands):
    with rasterio.open(glob.glob('dataset/航照影像/'+pattern)[0]) as ds:
        return ds.read(bands,window=rasterio.windows.from_bounds(*bounds,ds.transform))
rgb=raster('Source/94182042*.tif',[1,2,3]).transpose(1,2,0)
rgb=np.clip((rgb.astype('float32')-[2000,3600,6400])*.0058,0,255).astype('uint8')
Image.fromarray(rgb).save(out/'aerial.jpg',quality=89)
chm=raster('CHM*/94182042*CHMv2*.tif',1)
# 0.6 m cells, suppress multiple peaks within one crown
a=chm.reshape(1000,4,1000,4).mean((1,3))
sm=ndimage.gaussian_filter(a,1.6)
peaks=np.argwhere((sm==ndimage.maximum_filter(sm,9))&(sm>3))
solid=sh.union_all(foot).buffer(.8)
sh.prepare(solid)
trees=[]
for i,j in sorted(peaks,key=lambda ij:-sm[tuple(ij)]):
    x,y=round((j+.5)*.6-R,2),round((i+.5)*.6-R,2)
    h=round(float(a[i,j]),1)
    if sh.contains_xy(solid,x,y) or h<3:continue
    radius=round(min(6,max(1.4,h*.32)),1)
    if any((x-u)**2+(y-v)**2<(.66*(radius+r))**2 for u,v,_,r in trees):continue
    trees.append([x,y,h,radius])
# Keep a trunk clearance matching the collision radius, not the full crown.
road_area=sh.union_all([sh.make_valid(sh.Polygon(r[0],r[1:])) for r in roads])
trees=[t for t in trees if road_area.distance(sh.Point(t[:2]))>.35+.07*t[3]]
print(len(roads),len(walk),len(trees),marks)
extra=detail.update(out,buildings,foot,roads,walk,shp,bounds,local,shape,rgb)
(out/'scene.json').write_text(json.dumps(dict(**extra,buildings=buildings,trees=trees,roads=roads,walk=walk,marks=marks,water=water,
 center=project.transform(X,Y,direction='INVERSE')),ensure_ascii=False,separators=(',',':')),encoding='utf8')
