"""Derive local traffic and sidewalk paths. Never write to source datasets."""
from pathlib import Path
import json
import geopandas as gpd
import shapely as sh
import numpy as np
from shapely.affinity import affine_transform
from shapely.ops import linemerge
from rasterio.features import rasterize
from rasterio.transform import Affine
from skimage.morphology import skeletonize
import networkx as nx

d=json.loads(Path('app/public/scene.json').read_text('utf8'))
area=sh.box(-295,-295,295,295)
roads=gpd.read_file('dataset/高雄市/E_ROAD.shp',encoding='cp950',bbox=(177900,2502600,178500,2503200))
assert roads.crs.to_epsg()==3826
def local(g):return affine_transform(g,[1,0,0,-1,-178200,2502900])
def coords(line):return np.round(line.coords,3).tolist()
edges=[]
for r in roads.itertuples():
    for line in sh.get_parts(local(r.geometry).intersection(area)):
        if line.length>1:
            edges.append(dict(id=r.ROADSEGID,street=r.ROADNAME or '',width=float(r.WIDTH or 0),path=coords(line)))
axis=linemerge([local(r.geometry) for r in roads.itertuples() if r.ROADNAME=='中山一路' and float(r.WIDTH)>=25])
axis=max(sh.get_parts(axis),key=lambda l:l.length)
if axis.coords[0][1]>axis.coords[-1][1]:axis=axis.reverse()
axis=axis.intersection(sh.box(-100,-240,50,171))
lanes=[coords(axis.offset_curve(offset)) for offset in (1.9,-1.9)]
def polygon(rs):return sh.make_valid(sh.Polygon(rs[0],rs[1:]))
walk=sh.union_all([polygon(r) for r in d['walk']]).intersection(area)
build=sh.union_all([polygon(r) for h,r in d['buildings']])
# Road-surface constrained traffic paths. +z points south, so a positive
# offset on a directed line is the driver's right side.
surface=sh.union_all([polygon(r) for r in d['roads']]).difference(build.union(walk))
# No .prj. Estimate a local translation from Central Park, then check
# alignment independently against the scene road polygons.
blocks=gpd.read_file('dataset/高雄市/E_BLOCK.shp',encoding='cp950',bbox=(177900,2502600,178500,2503200))
zones=gpd.read_file('dataset/土地利用_城鄉版/使用分區/高雄市.SHP',encoding='cp950',bbox=(176950,2502650,177810,2503540))
park=blocks.loc[blocks.BLOCKNAME=='高雄中央公園','geometry'].item()
old=zones.loc[zones['使用分區名']=='公園(十五)','geometry'].item()
from shapely.affinity import translate
from scipy.optimize import minimize
def mismatch(delta):
    return park.symmetric_difference(translate(old,*delta)).area
delta=minimize(mismatch,[park.centroid.x-old.centroid.x,park.centroid.y-old.centroid.y],method='Powell').x
assert mismatch(delta)<.06*park.area
extent=sh.box(-300,-300,300,300)
uses=[]
for label,geom in zip(zones['使用分區名'],zones.geometry):
    for part in sh.get_parts(local(translate(sh.make_valid(geom),*delta)).intersection(extent)):
        if part.geom_type=='Polygon' and part.area>.1:
            uses.append([label,[coords(part.exterior),*[coords(r) for r in part.interiors]]])
zoned=sh.union_all([polygon(r) for label,r in uses])
paved=sh.union_all([polygon(r) for r in d['roads']]).intersection(extent)
print('zone offset',delta,'park IoU',park.intersection(translate(old,*delta)).area/park.union(translate(old,*delta)).area,'zones',len(uses),'area',zoned.area,'unassigned road %',100*paved.difference(zoned).area/paved.area)
traffic=[]
def add_track(line,name,axis=None,sumo=None,small=False):
    if line.length<3:return
    # Extend the first and last tangents outside the rendered 600 m square.
    points=coords(line)
    for i,j in [(0,1),(-1,-2)]:
        p=np.array(points[i]);v=p-np.array(points[j])
        if max(abs(p))<285:return
        v=v/np.linalg.norm(v)
        if np.dot(p,v)<0 and abs(v[abs(p).argmax()])<.1:return
        step=min((304-np.sign(a)*b)/abs(a) for a,b in zip(v,p) if abs(a)>.00001)
        if step>80:return
        points[i]=(p+v*step).round(3).tolist()
    line=sh.LineString(points)
    item=dict(street=name,path=points,small=small)
    if axis is not None:
        # Wufu runs diagonally. Stop behind the near crosswalk on each approach.
        x,z=line.coords[0];u,v=line.coords[-1]
        stop=sh.Point(-51,152 if v>z else 206) if axis==0 else sh.Point(-78 if u>x else -27,198 if u>x else 161)
        item.update(axis=axis,stop=round(line.project(stop),3))
    if sumo is not None:item['sumo']=sumo
    if axis is None:
        # A divided road centerline can represent only one direction. Reject
        # trips against an existing lane, including shared narrow approaches.
        samples=line.interpolate(np.arange(0,line.length,3))
        for other in traffic:
            prev=sh.LineString(other['path'])
            if line.distance(prev)>2:continue
            width=(.37 if small else .97)+(.37 if other['small'] else .97)
            close=samples[sh.dwithin(samples,prev,width+.08)]
            if len(close)<2:continue
            if np.count_nonzero(np.diff(sh.line_locate_point(prev,close))<-1.8)>=2:return
    traffic.append(item)

def road_lines(name):
    return [sh.LineString(e['path']) for e in edges if e['street']==name]

# Continuous approaches across the Zhongshan/Wufu lights.
ns=linemerge(road_lines('中山一路')+road_lines('中山二路'))
if ns.coords[0][1]>ns.coords[-1][1]:ns=ns.reverse()
for side in range(2):
    directed=ns if side==0 else ns.reverse()
    for offset in [1.9,5.5]:
        add_track(directed.offset_curve(offset),'中山一路／中山二路',0,side if offset==1.9 else None)
wf=[sh.LineString(e['path']) for e in edges if e['street'] in ('五福二路','五福三路') and e['width']>=17 and e['width']!=20]
for line in sh.get_parts(linemerge(wf)):
    if line.coords[0][0]>line.coords[-1][0]:line=line.reverse()
    if line.interpolate(.5,normalized=True).y<165:line=line.reverse()
    for offset in [-1.6,1.6]:
        part=line.offset_curve(offset)
        if sh.Point(part.coords[0]).distance(sh.Point(line.coords[0]))>20:part=part.reverse()
        add_track(part,'五福二路／五福三路',1)
# Route through the street graph. Only complete trips between scene
# boundaries can spawn vehicles. Skip centerlines crossing unavailable land.
g=nx.Graph()
domain=surface.buffer(.25)
for i,e in enumerate(edges):
    line=sh.LineString(e['path'])
    if line.difference(domain).length>5:continue
    g.add_edge(tuple(e['path'][0]),tuple(e['path'][-1]),index=i,dist=line.length)
ports=[v for v in g if max(map(abs,v))>=294.9]
candidates=[]
for start in ports:
    for end,nodes in nx.single_source_dijkstra_path(g,start,weight='dist').items():
        if start==end or end not in ports:continue
        ids=[];points=[]
        for a,b in zip(nodes,nodes[1:]):
            idx=g[a][b]['index'];ids.append(idx)
            path=edges[idx]['path']
            if tuple(path[0])!=a:path=path[::-1]
            points.extend(path if not points else path[1:])
        line=sh.LineString(points)
        if line.length<32:continue
        names=list(dict.fromkeys(edges[i]['street'] for i in ids))
        candidates.append((set(ids),line,'／'.join(names)))
# Also consider trips via intermediate streets and cul-de-sacs that
# never belong to a shortest path between two boundary points.
for a,b,meta in list(g.edges(data=True)):
    g.remove_edge(a,b)
    def approaches(node):
        trips=nx.single_source_dijkstra(g,node,weight='dist')
        return sorted((trips[0][v],trips[1][v]) for v in ports if v in trips[0])[:4]
    left,right=approaches(a),approaches(b)
    g.add_edge(a,b,**meta)
    if not left:left=[(cost,[a]+trip) for cost,trip in right]
    if not right:right=[(cost,[b]+trip) for cost,trip in left]
    for _,first in left:
        for _,last in right:
            if first[-1]==last[-1]:continue
            nodes=first[::-1]+last
            ids=[];points=[]
            for u,v in zip(nodes,nodes[1:]):
                idx=g[u][v]['index'];ids.append(idx)
                path=edges[idx]['path']
                if tuple(path[0])!=u:path=path[::-1]
                points.extend(path if not points else path[1:])
            line=sh.LineString(points)
            if line.length<32:continue
            names=list(dict.fromkeys(edges[i]['street'] for i in ids))
            candidates.append((set(ids),line,'／'.join(names)))
missing={i for i,e in enumerate(edges) if e['street'] not in ('中山一路','中山二路','五福二路','五福三路') or e['width'] in (11,20)}
missing.update(i for i,e in enumerate(edges) if e['street']=='五福三路' and e['width']<30)
# Prefer routes covering the most still-unserved length, penalizing detours.
lengths=[sh.LineString(e['path']).length for e in edges]
while missing and candidates:
    def score(c):return sum(lengths[i] for i in c[0]&missing)/c[1].length**.6
    best=max(candidates,key=score)
    if score(best)==0:break
    candidates.remove(best)
    ids,line,name=best
    before=len(traffic)
    for off in (1.35,.8,.35,0,2.6,-1.35,-2.6):
        try:lane=line.offset_curve(off,join_style='round') if off else line
        except sh.errors.GEOSException:continue
        if lane.geom_type!='LineString' or lane.length<line.length*.95:continue
        if sh.Point(lane.coords[0]).distance(sh.Point(line.coords[0]))>10:lane=lane.reverse()
        if lane.difference(surface).length>3:continue
        if lane.distance(sh.Point(-51,180))<20:continue
        add_track(lane,name,small=off<1)
        if len(traffic)>before:break
    if len(traffic)>before:missing-=ids
print('edge routes',len(traffic),'remaining',[(edges[i]['street'],i) for i in missing])
net=sh.MultiLineString([a['path'] for a in traffic])
coverage=[]
buffers={}
for edge in edges:
    line=sh.LineString(edge['path'])
    radius=max(4,edge['width']/2)
    if radius not in buffers:buffers[radius]=net.buffer(radius)
    fraction=line.intersection(buffers[radius]).length/line.length
    coverage.append(dict(id=edge['id'],street=edge['street'],fraction=round(fraction,4)))
Path('output').mkdir(exist_ok=True)
Path('output/traffic-coverage.json').write_text(json.dumps(coverage,ensure_ascii=False,indent=2),'utf8')
print('traffic paths',len(traffic),'covered edges',sum(c['fraction']>0 for c in coverage),'full',sum(c['fraction']==1 for c in coverage))
trunks=sh.union_all([sh.Point(x,z).buffer(.35+r*.07) for x,z,h,r in d['trees']])
free=walk.difference(build.union(trunks)).buffer(-.32)
transform=Affine(.4,0,-300,0,.4,-300)
mask=rasterize([(free,1)],out_shape=(1500,1500),transform=transform)
cells=set(map(tuple,np.argwhere(skeletonize(mask>0))))
graph=nx.Graph()
for y,x in cells:
    for a,b in [(0,1),(1,0),(1,1),(1,-1)]:
        if (y+a,x+b) in cells:graph.add_edge((y,x),(y+a,x+b))
paths=[]
for c in nx.connected_components(graph):
    if len(c)<30:continue
    def far(p):return max(nx.single_source_shortest_path_length(graph,p).items(),key=lambda e:e[1])[0]
    p=far(min(c))
    l=sh.LineString([transform*(x+.5,y+.5) for y,x in nx.shortest_path(graph,p,far(p))])
    simple=l.simplify(.18)
    if simple.length>10 and free.buffer(.23).covers(simple):paths.append(coords(simple))
assert len(paths)>0
sites=[]
for p in paths:
    l=sh.LineString(p)
    for t in np.arange(7,l.length-2,32):
        a=l.interpolate(t);b=l.interpolate(t+1)
        for side in [-1,1]:
            q=sh.Point(a.x+(b.y-a.y)*side*1.15,a.y-(b.x-a.x)*side*1.15)
            if free.contains(q) and q.distance(l)>1 and q.distance(walk.boundary)<1.3:
                sites.append([round(q.x,2),round(q.y,2)]);break
print('roads, sidewalks, fixtures',len(edges),len(paths),len(sites),lanes[0][:2],lanes[0][-2:])
Path('app/paths.json').write_text(json.dumps(dict(uses=uses,lanes=lanes,traffic=traffic,paths=paths,sites=sites,edges=edges),ensure_ascii=False,allow_nan=False,separators=(',',':')),'utf8')
