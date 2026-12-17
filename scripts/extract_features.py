"""Candidate markings and canopy segments in EPSG:3826. Model outputs, not field observations."""
import json
from pathlib import Path
import numpy as np
import cv2
import rasterio as rio
from rasterio.features import rasterize,shapes
from shapely.geometry import Polygon,shape,LineString,mapping
from shapely.ops import transform
from pyproj import Transformer
from scipy.ndimage import gaussian_filter,maximum_filter,label
from skimage.segmentation import watershed
from skimage.measure import regionprops
root=Path('output/analysis')
root.mkdir(parents=True,exist_ok=True)
scene=json.loads(Path('app/public/scene.json').read_text('utf8'))
bounds=(177900,2502600,178500,2503200)
def read(pattern,bands):
    with rio.open(next(Path('dataset/航照影像').glob(pattern))) as src:
        assert src.crs.to_epsg()==3826
        w=rio.windows.from_bounds(*bounds,src.transform)
        return src.read(bands,window=w,out_shape=(len(bands),4000,4000))
def export(name,records):
    rev=Transformer.from_crs(3826,4326,always_xy=True).transform
    features=[dict(type='Feature',geometry=mapping(transform(rev,g)),properties=p) for g,p in records]
    (root/(name+'.geojson')).write_text(json.dumps(dict(type='FeatureCollection',features=features),allow_nan=False),'utf8')
    print(name,len(features))
chm=read('CHM*/94182042*.tif',[1])[0].reshape(2000,2,2000,2).mean((1,3))
chm=np.nan_to_num(chm).clip(0,65)
smooth=gaussian_filter(chm,2.5)
peaks,_=label((smooth==maximum_filter(smooth,13))&(smooth>=3))
labels=watershed(-smooth,peaks,mask=smooth>=2).astype('int32')
stats={r.label:(float(r.area)*.09,float(r.intensity_max)) for r in regionprops(labels,intensity_image=chm)}
affine=rio.transform.from_bounds(*bounds,2000,2000)
crowns=[]
for geom,k in shapes(labels,mask=labels>0,transform=affine):
    area,h=stats[int(k)]
    if area>=3:crowns.append((shape(geom).simplify(.16),dict(id=int(k),height_m=h,area_m2=area,source='CHMv2 2025 watershed')))
export('crowns',crowns)
rgb=read('Source/94182042*.tif',[1,2,3])
gray=np.clip((rgb.mean(0)-3800)*.006,0,255).astype('uint8')
road=rasterize([(Polygon(r[0],r[1:]).buffer(-.55),1) for r in scene['roads'] if not Polygon(r[0],r[1:]).buffer(-.55).is_empty],out_shape=gray.shape,transform=rio.Affine(.15,0,-300,0,.15,-300))
bright=cv2.morphologyEx(gray,cv2.MORPH_TOPHAT,np.ones((7,7),np.uint8))
lines=cv2.HoughLinesP(((bright>28)&(road>0)).astype('uint8')*255,1,np.pi/360,14,minLineLength=14,maxLineGap=3)
results=[]
if lines is not None:
    for x,y,u,v in lines[:,0]:
        line=LineString([(177900+.15*(a+.5),2503200-.15*(b+.5)) for a,b in [(x,y),(u,v)]])
        results.append((line,dict(length_m=line.length,source='ortho 2025',status='candidate')))
export('markings',results)
