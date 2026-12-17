"""Offline local model diagnostics. Distances are in projected meters, never a navigation service."""
import argparse,json,csv
from pathlib import Path
import numpy as np
import networkx as nx
from shapely.geometry import Polygon,LineString,Point,mapping
from shapely.ops import transform,unary_union
from shapely import make_valid
from rasterio.features import rasterize
from affine import Affine
from pyproj import Transformer
from shapely import prepare

args=argparse.ArgumentParser()
args.add_argument('--samples',type=Path,default=Path('output/sidewalk.csv'))
args.add_argument('--start',nargs=2,type=float,default=[-52,146],help='local x z')
args.add_argument('--end',nargs=2,type=float,default=[-27,-112])
args.add_argument('--output',type=Path,default=Path('output/analysis'))
args=args.parse_args()
root=args.output;root.mkdir(parents=True,exist_ok=True)
scene=json.loads(Path('app/public/scene.json').read_text('utf8'))
paths=json.loads(Path('app/paths.json').read_text('utf8'))
fwd=Transformer.from_crs(4326,3826,always_xy=True).transform
rev=Transformer.from_crs(3826,4326,always_xy=True).transform
def coords(x,z):return rev(178200+x,2502900-z)
def geo(name,features):
    (root/(name+'.geojson')).write_text(json.dumps(dict(type='FeatureCollection',features=features),allow_nan=False,ensure_ascii=False),'utf8')
def feature(geom,props):
    return dict(type='Feature',geometry=mapping(transform(coords,geom)),properties=props)
def table(name,rows):
    with (root/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=rows[0]);writer.writeheader();writer.writerows(rows)
def poly(rs):return make_valid(Polygon(rs[0],rs[1:]))
buildings=[(poly(rings),height) for height,rings in scene['buildings']]
walk=unary_union([poly(r) for r in scene['walk']])
footprints=unary_union([p for p,h in buildings])
trunks=unary_union([Point(x,z).buffer(.18+.07*r) for x,z,h,r in scene['trees']])
objects=json.loads(Path('output/obstacles.json').read_text('utf8'))
fixtures=unary_union([(Point(x,z) if (x,z)==(u,v) else LineString([(x,z),(u,v)])).buffer(max(.04,r-.32)) for x,z,u,v,r,*rest in objects])
clear=walk.difference(footprints.union(trunks).union(fixtures))
prepare(clear)
grid=Affine(1,0,-300,0,1,-300)
def raster(shapes):return rasterize(shapes,out_shape=(600,600),transform=grid,dtype='float32')
height=raster(sorted(buildings,key=lambda item:item[1]))
crown=raster(sorted([(Point(x,z).buffer(r),h) for x,z,h,r in scene['trees']],key=lambda item:item[1]))
def pixel(arr,x,z):return arr[np.clip((z+300).astype(int),0,599),np.clip((x+300).astype(int),0,599)]
angle=np.arange(72)*np.pi/36
dist=np.arange(1,151)[None,:]
def visibility(x,z):
    a=x+np.sin(angle[:,None])*dist;b=z-np.cos(angle[:,None])*dist
    valid=(np.abs(a)<300)&(np.abs(b)<300)
    wall=np.where(valid,pixel(height,a,b),0)
    leaf=np.where(valid,pixel(crown,a,b),0)
    horizon=np.maximum(0,((np.maximum(wall,leaf)-1.5)/dist).max(axis=1))
    # Cosine-weighted sky above the local horizon. Vegetation is opaque.
    svf=np.mean(1/(1+horizon*horizon))
    # Cylindrical panorama, 5 degree samples over +/- 30 degrees.
    green=0
    for elev in range(-30,31,5):
        y=1.5+dist*np.tan(np.radians(elev))
        trees=(leaf>0)&(y>=leaf*.38)&(y<=leaf)
        hit=(y<=wall)|trees
        green+=np.sum(hit.any(1)&trees[np.arange(len(angle)),hit.argmax(1)])
    sight=np.where((wall>=1.5)|~valid,dist,151).min(1)
    return dict(svf=round(float(svf),4),gvi_model=round(float(green/(13*72)),4),sight_min_m=int(sight.min()),sight_mean_m=round(float(sight.mean()),2))
points=[];features=[];graph=nx.Graph()
for n,e in enumerate(paths['edges']):
    l=LineString(e['path']);m=l.interpolate(.5,normalized=True)
    a,b=l.coords[0],l.coords[-1]
    direction=np.arctan2(b[1]-a[1],b[0]-a[0])
    samples=np.arange(1,81)
    sides=[]
    for side in [-1,1]:
        v=pixel(height,m.x+side*samples*np.sin(direction),m.y-side*samples*np.cos(direction))
        if (v>0).any():
            k=int(np.argmax(v>0));sides.append((k+1,float(v[k])))
    ratio=round(sum(h for w,h in sides)/2/sum(w for w,h in sides),4) if len(sides)==2 else None
    props=dict(id=e['id'],street=e['street'],length_m=round(l.length,2),width_m=e['width'],hw=ratio,**visibility(m.x,m.y))
    graph.add_edge(a,b,length=l.length)
    points.append(props);features.append(feature(l,props))
geo('road_metrics',features)
node={p:i for i,p in enumerate(graph)}
table('nodes',[dict(node=i,lon=coords(*p)[0],lat=coords(*p)[1]) for p,i in node.items()])
edges=[]
for e,p in zip(paths['edges'],points):
    a,b=[node[tuple(e['path'][i])] for i in [0,-1]]
    edges.append(dict(source=a,target=b,**p))
table('gnn_edges',edges)
junctions=[feature(Point(p),dict(node=node[p],degree=graph.degree[p],**visibility(*p))) for p in graph if graph.degree[p]>2]
geo('junctions',junctions)
widths=[]
for n,p in enumerate(paths['paths']):
    l=LineString(p)
    for t in np.arange(.5,l.length,2):
        pt=l.interpolate(t)
        widths.append(feature(pt,dict(path=n,distance_m=float(t),centered_clearance_m=round(2*pt.distance(clear.boundary),3) if clear.contains(pt) else 0,fixture_distance_m=round(pt.distance(fixtures),3),tree_distance_m=round(pt.distance(trunks),3),building_distance_m=round(pt.distance(footprints),3))))
geo('clearance',widths)
print(len(edges),'edges',len(junctions),'junctions',len(widths),'sidewalk samples')
if args.samples.exists():
    records=list(csv.DictReader(args.samples.open(encoding='utf-8-sig')))
    steps={float(r.get('grid_m',2)) for r in records}
    if len(steps)!=1 or not 0<min(steps)<=600:raise ValueError('Expected a uniform grid')
    step=steps.pop()
    nodes={}
    for r in records:
        if r.get('surface','sidewalk')!='sidewalk':continue
        if 'x_m' in r:
            p=(float(r['x_m']),float(r['z_m']))
        else:
            x,y=fwd(float(r['lon']),float(r['lat']))
            p=(round(x-178200),round(2502900-y))
        if r['shade'] and clear.contains(Point(p)):nodes[p]=int(r['shade'])
    if not nodes:raise ValueError('No daylight samples. Export a daytime run.')
    g=nx.Graph()
    for p in nodes:
        for dx,dy in [(step,0),(0,step),(step,step),(-step,step)]:
            q=(p[0]+dx,p[1]+dy)
            if q not in nodes:continue
            l=LineString([p,q])
            if clear.covers(l):
                shade=(nodes[p]+nodes[q])/2
                g.add_edge(p,q,length=l.length,exposure=l.length*(1-shade),cost=l.length*(1.01-shade))
    # Do not bridge disconnected sidewalks. Return snap distances for both endpoints.
    comps=[c for c in nx.connected_components(g) if len(c)>10]
    def snap(c,target):return min(c,key=lambda p:np.linalg.norm(np.subtract(p,target)))
    choices=[]
    for c in comps:
        a,b=snap(c,args.start),snap(c,args.end)
        if a!=b:choices.append((Point(a).distance(Point(args.start))+Point(b).distance(Point(args.end)),a,b))
    if not choices:raise ValueError('No connected endpoints')
    _,a,b=min(choices)
    routes=[]
    for weight in ['length','cost']:
        path=nx.shortest_path(g,a,b,weight=weight)
        l=LineString(path)
        routes.append(feature(l,dict(strategy=weight,date=records[0]['date'],minute=records[0]['minute'],length_m=l.length,
           exposed_m=nx.path_weight(g,path,'exposure'),snap_start_m=Point(a).distance(Point(args.start)),snap_end_m=Point(b).distance(Point(args.end)))))
    # A separate clearance and grade constrained graph, with no invented curb cuts.
    terrain=json.loads(Path('app/public/terrain.json').read_text('utf8'))
    heights=np.asarray(terrain['smooth']).reshape(121,121)
    def grade(p):
        u,v=(np.asarray(p)+300)/5
        i,j=int(u),int(v)
        x,z=u-i,v-j
        return (1-z)*((1-x)*heights[j,i]+x*heights[j,i+1])+z*((1-x)*heights[j+1,i]+x*heights[j+1,i+1])
    wide=clear.buffer(-.45)
    prepare(wide)
    chair=nx.Graph()
    for u,v,attr in g.edges(data=True):
        slope=abs(grade(u)-grade(v))/attr['length']
        if slope<=.09 and wide.covers(LineString([u,v])):chair.add_edge(u,v,length=attr['length'],slope=slope)
    candidates=[]
    for c in nx.connected_components(chair):
        if len(c)<10:continue
        origin,destination=snap(c,args.start),snap(c,args.end)
        if origin!=destination:candidates.append((Point(origin).distance(Point(args.start))+Point(destination).distance(Point(args.end)),origin,destination))
    if candidates:
        _,origin,destination=min(candidates)
        path=nx.shortest_path(chair,origin,destination,weight='length')
        geom=LineString(path)
        geo('wheelchair_model',[feature(geom,dict(length_m=geom.length,clearance_m=.9,
             max_model_grade=max(chair[u][v]['slope'] for u,v in zip(path,path[1:])),
             snap_start_m=Point(origin).distance(Point(args.start)),snap_end_m=Point(destination).distance(Point(args.end)),
             verified_accessible=False))])
    geo('routes',routes)
    print([r['properties'] for r in routes])
