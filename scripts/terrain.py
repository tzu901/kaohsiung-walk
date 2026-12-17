"""Build the walk's 5 m terrain and compare KMZ rooftops to road-aligned DSM minus DEM."""
from pathlib import Path
import json
import numpy as np
import rasterio as rio
from rasterio.warp import reproject,Resampling
from rasterio.features import rasterize
from shapely.geometry import Polygon
from scipy.ndimage import gaussian_filter, binary_erosion

root=Path('app/public')
scene=json.loads((root/'scene.json').read_text(encoding='utf8'))
def sample(path,n,step):
    result=np.full((n,n),np.nan,dtype='float32')
    with rio.open(path) as src:
        reproject(rio.band(src,1),result,dst_crs='EPSG:3826',
                  dst_transform=rio.transform.from_origin(178200-step*n/2,2502900+step*n/2,step,step),
                  resampling=Resampling.bilinear,dst_nodata=np.nan)
    assert np.isfinite(result).all()
    return result
dem=Path('dataset/DEM_5m/5m_tw.img')
dsm=next(Path('dataset/ks_nDSM').rglob('*_LT_DSM.tif'))
grid=sample(dem,121,5)
surface=sample(dsm,1200,.5)-sample(dem,1200,.5)
def mask(items):
    return rasterize(items,out_shape=surface.shape,transform=rio.Affine(.5,0,-300,0,.5,-300),dtype='int32')
roads=mask([(Polygon(r[0],r[1:]).buffer(0),1) for r in scene['roads']])
# The DSM references EGM96. The DEM has no explicit vertical datum. Estimate a
# local offset on the road interiors, not a formal vertical datum transformation.
samples=surface[binary_erosion(roads,iterations=5)]
offset=float(np.median(samples))
ndsm=np.maximum(0,surface-offset)
labels=mask([(Polygon(r[0],r[1:]).buffer(0),i+1) for i,(_,r) in enumerate(scene['buildings'])])
roofs=[]
for i,(h,r) in enumerate(scene['buildings']):
    y,x=np.where(labels==i+1)
    inner=binary_erosion(labels[y.min():y.max()+1,x.min():x.max()+1]==i+1,iterations=2) if len(y) else None
    vals=ndsm[y.min():y.max()+1,x.min():x.max()+1][inner] if len(y) else []
    if len(vals)<40:
        roofs.append(None)
        continue
    q1,mid,q3=map(float,np.percentile(vals,[25,50,75]))
    # Preserve KMZ when the DSM likely represents a different year or a tree.
    stable=q3-q1<2.5 and abs(mid-h)<min(3.5,h*.20)
    roofs.append(dict(median=round(mid,2),iqr=round(q3-q1,2),pixels=len(vals),adjust=round((mid-h)*.35,3) if stable else 0))
out=dict(ids=scene['ids'],step=5,size=121,dem=np.round(grid.astype(float),3).ravel().tolist(),
         smooth=np.round(gaussian_filter(grid.astype(float),2),3).ravel().tolist(),roofs=roofs,
         roadOffset=round(offset,3),roadSamples=len(samples),roadIQR=round(float(np.diff(np.percentile(samples,[25,75]))[0]),3))
(root/'terrain.json').write_text(json.dumps(out,separators=(',',':'),allow_nan=False))
print(grid.min(),grid.max(),offset,len(samples),out['roadIQR'],sum(r is not None for r in roofs),sum(bool(r and r['adjust']) for r in roofs))
for i in [187,188,189,190,191,363,445,514,544,542,546,543,200,111,80]:
    print(i,scene['buildings'][i][0],roofs[i])

