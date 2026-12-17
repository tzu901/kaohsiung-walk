"""Crop the public Sentinel-2 red and NIR COGs to the site. No local imagery sent."""
from pathlib import Path
import numpy as np
import rasterio as rio
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds,Window
base='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/50/Q/RL/2025/3/S2C_50QRL_20250325_0_L2A/'
bands=[]
with rio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_TIMEOUT='30',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif'):
    for name in ['B04','B08']:
        with rio.open(base+name+'.tif') as ds:
            b=transform_bounds('EPSG:3826',ds.crs,177880,2502580,178520,2503220)
            w=from_bounds(*b,ds.transform).round_offsets()
            w=Window(w.col_off,w.row_off,68,68)
            bands.append(ds.read(1,window=w))
            print(name,ds.crs,ds.scales,ds.offsets,np.percentile(bands[-1],[0,50,100]))
            transform=ds.window_transform(w)
            crs=ds.crs
Path('output').mkdir(exist_ok=True)
with rio.open('output/S2C_50QRL_20250325.tif','w',driver='GTiff',width=68,height=68,count=2,dtype='uint16',crs=crs,transform=transform) as dst:
    dst.write(np.stack(bands))
