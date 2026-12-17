"""Atlas generation, imagery checks and ground-level storefront inference."""
import numpy as np
import shapely as sh
from shapely.geometry.polygon import orient
from PIL import Image
import io,math,rasterio,json,glob
from rasterio.warp import reproject,Resampling
from pathlib import Path
from shapely.affinity import affine_transform

tiles=20
atlas=Image.new('RGB',(tiles*192,36*96*2),'#bdb7ad')
roofs=Image.new('RGB',(tiles*128,36*128),'#bdb7ad')
sources=[]
def add(k,name):
    i=len(sources)
    assert i<720
    uid=Path(name).stem.removeprefix('E_')
    for layer,file in enumerate([uid+'_front.jpg',uid+'_2F_front.jpg','Roof_'+uid+'.jpg']):
        try:
            im=Image.open(io.BytesIO(k.read('files/tex/'+file))).convert('RGB')
        except KeyError:continue
        if layer<2:atlas.paste(im.resize((192,96)),(192*(i%tiles),96*(i//tiles*2+layer)))
        else:roofs.paste(im.resize((128,128)),(128*(i%tiles),128*(i//tiles)))
    sources.append(uid)

def satellite(out,buildings,roads,rgb):
    # Red and NIR, small independent 10 m check on vegetation. Refine edges with aerial RGB.
    with rasterio.open('output/S2C_50QRL_20250325.tif') as ds:
        r,n=ds.read().astype('float32')
        ndvi=(n-r)/np.maximum(n+r,1)
        dst=np.zeros((1000,1000),dtype='float32')
        reproject(ndvi,dst,src_transform=ds.transform,src_crs=ds.crs,
                  dst_transform=rasterio.transform.from_origin(177900,2503200,.6,.6),
                  dst_crs='EPSG:3826',resampling=Resampling.bilinear)
    from rasterio.features import rasterize
    mask=rasterize([(p,1) for p in [*buildings,roads]],out_shape=dst.shape,transform=rasterio.Affine(.6,0,-300,0,.6,-300))
    red,green,blue=np.moveaxis(np.asarray(Image.fromarray(rgb).resize((1000,1000)),dtype=float),2,0)
    coverage=np.clip((dst-.23)*4,0,1)*np.clip((green*2-red-blue+8)/22,0,1)*(mask==0)
    Image.fromarray((coverage*255).astype('uint8')).save(out/'vegetation.png')
    return int((coverage>.5).sum()*.36)

def update(out,buildings,foot,roads,walk,shp,bounds,local,shape,rgb):
    atlas.save(out/'walls.jpg',quality=90)
    roofs.save(out/'roofs.jpg',quality=89)
    road=sh.union_all([sh.Polygon(r[0],r[1:]).buffer(0) for r in roads])
    sidewalk=sh.union_all([sh.Polygon(r[0],r[1:]).buffer(0) for r in walk])
    # E_BUILD gaps are kept for review. Do not build over a vacant lot based on old DSM alone.
    solid=sh.union_all(foot)
    gaps=[]
    with rasterio.open(glob.glob('dataset/ks_nDSM/*/*.tif')[0]) as ds:
        from pyproj import Transformer
        tr=Transformer.from_crs(3826,4326,always_xy=True)
        for q in shp('BUILD',bbox=bounds).geometry:
            p=local(q).buffer(0).intersection(sh.box(-299,-299,299,299))
            if p.area<25 or p.intersection(solid).area>.2*p.area:continue
            coords=[tr.transform(178200+x,2502900-z) for x in np.arange(p.bounds[0],p.bounds[2],1) for z in np.arange(p.bounds[1],p.bounds[3],1) if p.contains(sh.Point(x,z))]
            heights=np.asarray(list(ds.sample(coords)))
            gaps.append(dict(bounds=np.round(p.bounds,1).tolist(),area=round(p.area),DSM_p50=round(float(np.median(heights)),1)))
    Path('output/gaps.json').write_text(json.dumps(gaps,indent=2))
    coverage=satellite(out,foot,road,rgb)
    fronts=[]
    ground={}
    # Edge orientation is chosen so that the outward normal is (-dz,dx).
    for i,p in enumerate(foot):
        h=buildings[i][0]
        if h<6.8 or p.area<40 or len(p.interiors) or i==0:continue
        ring=list(orient(p,sign=-1).exterior.coords)
        cuts=[]
        for a,b in zip(ring,ring[1:]):
            length=math.dist(a,b)
            if length<4 or length>85:continue
            dx,dz=(np.array(b)-a)/length
            x,z=(np.array(a)+b)/2
            if max(abs(x),abs(z))>293:continue
            normal=np.array([-dz,dx])
            probe=sh.LineString([(x,z),np.array([x,z])+normal*16])
            if probe.intersection(solid).length>.25 or probe.intersection(road).length<1:continue
            if not (-35<x<165 and -110<z<260 or -270<x<280 and abs(z+.35*x-165)<45):continue
            arcade=probe.intersection(sidewalk).length>1 and p.area>75 and length>=5
            depth=2.7 if arcade else 0
            if arcade:
                cut=sh.LineString([np.array(a)-[dx*3,dz*3],np.array(b)+[dx*3,dz*3]]).buffer(depth,cap_style='flat')
                if p.difference(cut).area<p.area*.52:depth=0
                else:cuts.append(cut)
            fronts.append(dict(i=i,a=np.round(a,2).tolist(),b=np.round(b,2).tolist(),depth=depth))
        if cuts:
            inside=p.difference(sh.union_all(cuts)).simplify(.05)
            if inside.geom_type=='Polygon' and inside.area>p.area*.4:
                ground[i]=shape(inside)
            else:
                for f in fronts:
                    if f['i']==i:f['depth']=0
    # One nearest matching facade per POI, drawn as lettering, not a copied logo.
    tags=['英迪格酒店','大統五福店','中華電信五福','五福二路派出所','全家便利商店','光南大批發','高雄新田郵局','新崛江門市','貝殼窩','POYA寶雅']
    for r in shp('MARK',bbox=bounds).itertuples():
        tag=next((s for s in tags if s in r.MARKNAME1),None)
        if tag is None:continue
        point=local(r.geometry)
        candidates=[f for f in fronts if foot[f['i']].distance(point)<2 and 'name' not in f]
        if candidates:
            f=min(candidates,key=lambda v:sh.LineString([v['a'],v['b']]).distance(point))
            if sh.LineString([f['a'],f['b']]).distance(point)<35:f['name']=r.MARKNAME1
    print('fronts',len(fronts),'arcades',len(ground),'confirmed green m2',coverage,'gaps',len(gaps))
    print([(f['i'],f['name']) for f in fronts if 'name' in f])
    return dict(fronts=fronts,ground=ground,ids=sources,greenArea=coverage)
