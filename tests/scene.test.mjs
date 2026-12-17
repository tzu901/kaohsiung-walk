import {roads,centres} from '../app/lanes.js'
import {columns} from '../app/arcade.js'
import {makeCollision} from '../app/motion.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=JSON.parse(readFileSync('app/public/scene.json'))
const blocked=makeCollision(d)
for(const point of [[-68,90],[-57,-19],[-146,-25],[42,155]])assert(!blocked(...point))
for(const [x,z] of d.trees)assert(blocked(x,z))
for(const [i,[,rings]] of d.buildings.entries())assert(blocked(...(d.ground[i]||rings)[0][0]))
for(const [x,z] of [[-23,42],[-66,156],[-68,90]])assert(!blocked(x,z))
for(const f of d.fronts.filter(f=>f.depth)){
 for(const p of columns(f))assert(blocked(...p))
}
for(let z=1;z<40;z+=.1){
 const front=-11.02-.112*z
 assert(!blocked(front+1.35,z),'arcade obstructed at '+z)
 assert(blocked(front+2.73,z),'missing inner wall at '+z)
}
assert(blocked(296,0))
assert(blocked(-263,-71))
assert(!blocked(-277,-48.36))
const wall=makeCollision({buildings:[[10,[[[0,0],[0,12],[6,12],[6,0]]]]],trees:[]})
let x=-5
for(let n=0;n<50;n++)if(!wall(x+.30,5))x+=.30
assert(x<0&&x>-.7)
console.log('Passed starting points, tree trunks, building corners, edge and wall approach')

import {locate,level,contains} from '../app/location.js'
import {worldCoords} from '../app/elevation.js'
const center=locate(0,0)
assert.deepEqual([center.lon,center.lat],d.center)
for(const [x,z,name] of [[-35,21,'玉衡里'],[-68,90,'長生里'],[31.3,168.9,'振成里']]){
 assert.equal(locate(x,z).village.name,name)
}
const villages=new Set()
for(let z=-295;z<=295;z+=5)for(let x=-295;x<=295;x+=5){
 const point=locate(x,z)
 assert(point.village,'missing village at '+[x,z])
 villages.add(point.village.code)
}
assert.equal(villages.size,10)
assert(locate(100,0).lon>center.lon&&locate(0,100).lat<center.lat)
assert.equal(locate(301,0),null)
assert(!contains([[[0,0],[4,0],[4,4],[0,4]],[[1,1],[2,1],[2,2],[1,2]]],1.5,1.5))
assert.equal(level(...worldCoords(0,-89),true,true),'B1 穿堂')
assert.equal(level(...worldCoords(0,-5),true,true),'1F ↔ B1')
assert.equal(level(-68,90,true,false),'地面 1F')
assert.equal(level(-35,21,false,false),'鳥瞰中心')
assert(blocked(NaN,0))
assert(blocked(300,0,true))
assert.equal(new Set(d.ids).size,d.ids.length)
console.log('Verified 10 villages across 14,161 samples, WGS84 origin, floor labels and bounds')

import {pavement} from '../app/surface.js'
import {terrain} from '../app/terrain.js'
import {floorHeight} from '../app/elevation.js'
const {grade}=terrain(JSON.parse(readFileSync('app/public/terrain.json')),d.ids)
const paving=pavement(d.walk)
let checks=0,maxStep=0
for(const [ring] of d.walk)ring.forEach(([x,z],i)=>{
 const [a,b]=ring[(i+1)%ring.length],len=Math.hypot(x-a,z-b)
 if(!len)return
 let prev
 for(let j=-10;j<=10;j++){
  const u=(x+a)/2+(b-z)*j*.1/len,v=(z+b)/2+(x-a)*j*.1/len
  const y=grade(u,v)+paving(u,v)
  if(j>-10)maxStep=Math.max(maxStep,Math.abs(y-prev))
  prev=y;checks++
 }
})
assert(maxStep<.06)
for(let v=-12;v<15;v+=.1){
 const at=t=>floorHeight(...worldCoords(0,t),t<0)
 assert(Math.abs(at(v+.1)-at(v))<.054)
}
console.log('Sidewalk samples',checks,'max vertical change per 10cm',maxStep)

import {solar} from '../app/solar.js'
import {phase,route,trafficFlow,walkers,walkStep,crosswalk} from '../app/mobility.js'
import {capsuleOverlap} from '../app/motion.js'
for(const [minute,east] of [[480,true],[960,false]]){
 const sun=solar('2026-03-20',minute,d.center)
 assert.equal(sun.x>0,east)
 assert(Math.abs(sun.altitude-27)<5)
 assert(Math.abs(Math.hypot(sun.x,sun.y,sun.z)-1)<1e-8)
 assert(Math.abs((sun.shadow+360-sun.azimuth)%360-180)<1e-6)
}
const noon=solar('2026-03-20',488+240,d.center)
assert(Math.abs(noon.altitude-(90-d.center[1]))<1)
assert(Math.abs(noon.azimuth-180)<2)
assert.equal(route([[0,0],[3,4],[6,8]]).length,10)
for(let t=0;t<120;t+=.25)assert(!phase(t).every(c=>c==='green'))
const bench=[0,0,2,0,4,.61,0,.53]
assert(capsuleOverlap(1,0,0,1.8,.32,bench))
assert(!capsuleOverlap(1,0,.6,1.8,.32,bench))
console.log('Solar directions, equinox altitude, signals, segment length and capsule verified')

import {analyze,sunshine} from '../app/analysis.worker.js'
for(const [x,z] of d.trees)assert(!d.roads.some(r=>contains(r,x,z)))
assert(!d.buildings.some(([,rings])=>contains(rings,29.5,165.85)))
assert(d.walk.some(r=>contains(r,29.5,165.85)))
const nightRay=sunshine('2026-12-17',0,d.center)
assert.equal(nightRay.direct+nightRay.diffuse,0)
import {nearest,route as walkRoute} from '../app/walknet.js'
import population from '../app/population.js'
assert.equal(population.cells.length,36)
assert(population.cells.every(cell=>cell.length===3&&cell.every(v=>Number.isInteger(v)&&v>=-1&&v<=4)))
assert.equal(population.cells.filter(cell=>cell.includes(-1)).length,4)
import {signalWeight} from '../app/mobility.js'
assert(signalWeight(50,-250,720)>signalWeight(50,-250,1140))
assert.equal(signalWeight(-250,-250,720),1)
assert.equal(signalWeight(-250,-250,1140),1)
let grid,series,net,fine
const getSeries=analyze({...d,date:'2026-12-17',minute:930,heights:JSON.parse(readFileSync('app/public/terrain.json'))},
 result=>{if(result.rows){grid=result.rows;net=result.net;fine=result.fine}else series=result})
assert.equal(fine.stats.length,d.buildings.length)
assert.equal(fine.owner.length,360000)
assert.equal(fine.stats.reduce((s,b)=>s+b.roof_m2,0),fine.owner.filter(i=>i>=0).length)
assert(fine.stats.filter(b=>b.roof_m2).length>=680)
for(const b of fine.stats){
 for(const key of ['roof','wall']){
  if(!b[key+'_m2']){assert.equal(b[key+'_sun_hours'],null);continue}
  assert(b[key+'_sun_hours']>=0&&b[key+'_sun_hours']<15)
  assert(b[key+'_total_kwh_m2']>=0&&b[key+'_irradiance_w_m2']>=0)
 }
}
assert(fine.stats.some(b=>b.wall_sun_hours>0&&b.roof_sun_hours>b.wall_sun_hours))
console.log('Signal weights, building exposure and 1 m grid verified')
const exit=nearest(net,[-30.84,109.94])
for(const p of [[-148,-23],[39.86,169.44],[155,110]]){
 const end=nearest(net,p)
 const shortest=walkRoute(net,exit,end,0),shade=walkRoute(net,exit,end,3)
 assert(shortest&&shade)
 assert(shortest.length<=shade.length+1e-6)
 assert(shade.lit<=shortest.lit+1e-6)
 for(const [x,z] of shade.path)assert(!blocked(x,z))
}
assert.equal(nearest(net,[500,500]),-1)
const fake=new Uint8Array(360000)
fake[601]=fake[1202]=3
assert.equal(walkRoute(fake,601,1202,3),null)
fake[602]=3
assert.equal(walkRoute(fake,601,1202,3).lit,null)
console.log('Density bins, pedestrian connectivity, shade cost, night and blocked corners verified')
const point=grid.find(r=>r.surface==='road')
assert(point&&grid.some(r=>r.surface==='sidewalk'))
for(const r of grid){
 assert(Math.abs(fine.grid.total_kwh_m2[r.x_m+299.5+600*(r.z_m+299.5)]-r.total_kwh_m2)<1e-5)
 assert(r.sky_view>=0&&r.sky_view<=1&&r.coverage_50m>=0&&r.coverage_50m<=1)
 assert(r.hw_ratio===null?r.facade_gap_m===null:r.hw_ratio>0&&r.facade_gap_m>0)
 assert(Math.abs(r.volume_m3_m2-r.mean_height_m*r.coverage_50m)<1e-6)
 assert.equal(r.grid_m,5);assert.equal(r.area_m2,25)
 assert.equal(r.x_m,((r.grid_id-1)%120)*5-297.5)
 assert.equal(r.z_m,Math.floor((r.grid_id-1)/120)*5-297.5)
 assert((r.surface==='road'?d.roads:d.walk).some(poly=>contains(poly,r.x_m,r.z_m)))
}
getSeries(point.grid_id)
assert.equal(series.month.length,12)
assert.equal(series.hour.length,24)
for(const key of ['direct_kwh_m2','diffuse_kwh_m2','total_kwh_m2','sun_hours']){
 assert(Math.abs(series.hour.reduce((s,r)=>s+r[key],0)-point[key])<1e-8)
}
for(const r of [...grid,...series.hour,...series.month]){
 assert(r.direct_kwh_m2>=0&&r.diffuse_kwh_m2>=0)
 assert(Math.abs(r.total_kwh_m2-r.direct_kwh_m2-r.diffuse_kwh_m2)<1e-8)
}
console.log('Road trees, Wufu starting point, hourly and monthly radiation verified',grid.length)

// Density changes must never insert or delete cars mid-trip.
const flow=trafficFlow(),baseCount=flow.target
// Sample the smoothed vehicle poses on both sides of each marked boulevard.
for(const l of flow.lanes.filter(l=>l.axis!=null)){
 for(const [x,z,u,v] of l.axis===0?[roads.north,roads.south]:[roads.east,roads.west]){
  const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len
  let count=0
  for(let s=0;s<l.track.length;s+=3){
   const p=l.track.pose(s,'car'),along=(p.x-x)*dx+(p.z-z)*dz
   if(along<6||along>len-6)continue
   const offset=(p.z-z)*p.fx-(p.x-x)*p.fz
   assert(Math.abs(offset-centres[l.i%2])<.03,`Lane ${l.i} at ${s} m has offset ${offset}`)
   count++
  }
  assert(count>20)
 }
}
const edge=p=>Math.max(Math.abs(p.x),Math.abs(p.z))>=300
assert.equal(flow.vehicles.length,0)
for(const l of flow.lanes)for(const s of [0,l.track.length])assert(edge(l.track.pose(s,'car')))
let exits=0
for(const scale of [.25,.5,1,1.5,2,.5]){
 const before=flow.vehicles.slice()
 flow.setDensity(scale)
 assert.equal(flow.target,Math.round(baseCount*scale))
 assert.deepEqual(flow.vehicles,before)
 for(let tick=1;tick<=300;tick++){
  const t=(flow.tick=(flow.tick||0)+1)/10
  const previous=new Map(flow.vehicles.map(c=>[c,c.box]))
  flow.advance(t,.1)
  for(const l of flow.lanes){
   for(const [i,c] of l.cars.entries()){
    const old=previous.get(c)
    if(!old)assert(edge(c.box))
    else assert(Math.hypot(old.x-c.box.x,old.z-c.box.z)<2)
    previous.delete(c)
    assert(Number.isFinite(c.s)&&c.s>=0&&c.s<l.track.length)
    if(i)assert(l.cars[i-1].s-c.s>=5.799)
    if(l.axis==null)continue
    if(c.s===l.stop&&c.delta===0)l.waited=true
    if(c.s-c.delta<=l.stop&&c.s>l.stop){
     assert.equal(phase(t)[l.axis],'green')
     if(l.waited)l.released=true
    }
   }
  }
  for(const p of previous.values()){assert(edge(p));exits++}
 }
 console.log('Boundary flow',scale,flow.vehicles.length,'vehicles',flow.sumo,'SUMO profiles')
}
assert(exits>0)
assert(flow.lanes.every(l=>l.serial>0))
for(const l of flow.lanes.filter(l=>l.axis!=null))assert(l.waited&&l.released)

const crowd=walkers(blocked,pavement(d.walk))
const emptyStreet={blocked:()=>false}
for(let i=0;i<600;i++){
 for(const person of crowd)person.moved=walkStep(person,crowd,.1,null,emptyStreet)
 if(i%100!==99)continue
 assert(crowd.filter(p=>p.moved>.04).length>crowd.length*.85)
 assert(crowd.filter(p=>Math.abs(p.side)>.25).length>crowd.length*.4)
 for(const p of crowd){
  assert(p.clear(p.pos))
  assert(!crowd.some(q=>q!==p&&p.pos.distanceTo(q.pos)<.649))
 }
}
console.log('Sidewalk clearance, varied walking offsets and spacing verified',crowd.length)
const peak=trafficFlow(),zebra=crosswalk()
peak.setDensity(2)
let completed=0
for(let tick=1;tick<=3000;tick++){
 const t=tick/10,p=zebra.walker,sign=p.sign
 peak.advance(t,.1,null,p.active?p.pos:null)
 zebra.update(peak,t,.1)
 if(p.sign!==sign)completed++
 if(tick%600===0)assert(!p.active,'Crossing must clear before green')
}
assert.equal(completed,5)
assert(peak.lanes.every(l=>l.serial>l.cars.length),'Every route must exit at peak density')
console.log('Five complete pedestrian crossings and all routes flowing at 200%')
const trips=trafficFlow()
for(let tick=1;tick<=3000;tick++)trips.advance(tick/10,.1)
assert(trips.lanes.every(l=>l.serial>l.cars.length),'Each route must have at least one boundary exit')
trips.reset()
assert.equal(trips.vehicles.length,0)
trips.advance(301,.1)
assert(trips.vehicles.length&&trips.vehicles.every(c=>edge(c.box)))

import {vehicleTrack,touches,overlap,occupancy} from '../app/vehicle.js'
import {fallingLeaves} from '../app/falling.js'
import * as THREE from 'three'
const corner=vehicleTrack(route([[0,0],[10,0],[10,10]]))
const sedan=corner.pose(10,'car'),bike=corner.pose(10,'scooter')
assert(sedan.fx>.6&&sedan.fz>.6)
assert(overlap(sedan,bike))
assert(!overlap(sedan,corner.pose(1,'car')))
assert(touches(sedan,sedan.x+1.4,sedan.z+1.4,.32))
assert(!touches(sedan,sedan.x+1.4,sedan.z-1.4,.32))
assert(!touches(bike,bike.x+1.4,bike.z+1.4,.32))
for(const index of [0,6]){
 const sim=trafficFlow(),lane=sim.lanes[index]
 sim.advance(0,.05)
 const car=lane.cars[0]
 const walker=lane.track.pose(car.s+12,'car')
 const boxes=occupancy()
 for(let i=1;i<=400;i++){
  sim.advance(i*.05,.05,i<=120?walker:null)
  if(i===120){
   assert(car.speed<1e-5&&car.box)
   assert(sim.blocked(car.box.x,car.box.z))
   assert(!sim.blocked(walker.x,walker.z))
  }
  if(i===130)assert(car.speed>0)
  if(index===6&&i===170)assert(car.speed>5)
  if(i%10===0){
   boxes.clear()
   for(const {box} of sim.vehicles)if(box){
    assert(!boxes.occupied(box))
    boxes.place({},box)
   }
  }
 }
}
const grove=new THREE.Scene(),leaves=fallingLeaves(grove,{trees:[[0,0,8,2]],terrain:{grade:()=>0},walk:[]})
const viewer={position:{x:0,z:0}}
leaves(viewer,.1,true)
const leaf=grove.children[0],first=leaf.instanceMatrix.array.slice(0,16)
assert.equal(leaf.count,8)
leaves(viewer,.6,true)
assert(leaf.instanceMatrix.array[13]<first[13])
assert.notEqual(leaf.instanceMatrix.array[12],first[12])
leaves(viewer,1,false);assert(!leaf.visible)
console.log('Rotated vehicle boxes, viewer stop/resume, multi-lane separation and falling leaves verified')
