import assert from 'node:assert/strict'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {preparePilot} from '../app/pilot.js'
import {grate} from '../app/road.js'
import {makeCollision} from '../app/motion.js'
import {vehicles} from '../app/street.js'
import {park} from '../app/park.js'
const read=file=>JSON.parse(readFileSync('app/public/'+file+'.json'))
import {upperStoreys,soffit} from '../app/frontage.js'
const {buildings,offsets}=read('lod1')
const pack=readFileSync('app/public/lod1.bin')
assert.deepEqual(buildings.map(s=>s.id),read('scene').ids)
for(const {meshes} of buildings){
 assert(Object.keys(meshes).length>0)
 for(const [file,stream] of Object.entries(meshes)){
  const [start,end]=offsets[file]
  assert(start>=0&&end<=pack.length&&end>start&&pack.readUInt16BE(start)===0xffd8)
  assert(stream.length>0&&stream.length%15===0&&stream.every(Number.isFinite))
 }
}
const sites=read('pilot/survey')
const d=read('scene')
preparePilot(d,sites)
d.station=d.buildings[0]
vehicles({add(){}},()=>{},d);park(()=>{},d)
// Exercise actual ground plans and support columns without a browser or WebGL.
const T=await import('three')
const {landmarks}=await import('../app/landmarks.js')
const loadAsync=T.TextureLoader.prototype.loadAsync
T.TextureLoader.prototype.loadAsync=async ()=>new T.Texture()
const context=(width,height)=>new Proxy({canvas:{width,height},createRadialGradient:()=>({addColorStop(){}})},{get:(obj,key)=>obj[key]??(()=>{})})
const actual=new Map()
d.auditBox=(indices,x,y,z,w,h,t,angle)=>{
 const key=indices.join('+')
 if(!actual.has(key))actual.set(key,new T.Box3())
 const halfX=(Math.abs(w*Math.cos(angle))+Math.abs(t*Math.sin(angle)))/2
 const halfZ=(Math.abs(w*Math.sin(angle))+Math.abs(t*Math.cos(angle)))/2
 for(const side of [-1,1])actual.get(key).expandByPoint(new T.Vector3(x+side*halfX,y+side*h/2,z+side*halfZ))
}
try{
 await landmarks(new T.Scene(),d,(...box)=>assert(box.every(Number.isFinite)),context,()=>new T.Texture())
}finally{T.TextureLoader.prototype.loadAsync=loadAsync}
const comparison=[]
for(const [key,box] of actual){
 const original=new T.Box3()
 const ids=key.split('+').map(Number)
 for(const i of ids)for(const values of Object.values(buildings[i].meshes)){
  for(let j=0;j<values.length;j+=5)original.expandByPoint(new T.Vector3(...values.slice(j,j+3)))
 }
 const extents=b=>b.getSize(new T.Vector3())
 const center=b=>b.getCenter(new T.Vector3())
 comparison.push({ids:ids.map(i=>d.ids[i]),indices:ids,originalSize:extents(original).toArray(),
  generatedSize:extents(box).toArray(),centerShift:center(box).sub(center(original)).toArray(),
  extentRatio:extents(box).divide(extents(original)).toArray(),base:box.min.y,topDifference:box.max.y-original.max.y})
}
assert.equal(comparison.length,7)
mkdirSync('output',{recursive:true})
writeFileSync('output/facade-audit.json',JSON.stringify(comparison,null,2))
const {urban}=await import('../app/urban.js')
urban(new T.Scene(),d,()=>{})
writeFileSync('output/obstacles.json',JSON.stringify(d.obstacles))
const blocked=makeCollision(d)
const {alleyPoint}=await import('../app/alley.js')
for(let v=-4;v<24;v+=.2)assert(!blocked(...alleyPoint(0,v)),'alley blocked '+v)
const {terrain}=await import('../app/terrain.js')
const heights=terrain(read('terrain'),d.ids)
assert.equal(heights.grade(-31.07,111.1),0)
assert.equal(heights.grade(-34,124),0)
assert.notEqual(heights.grade(35,165),0)
assert(heights.data.roofs.some(r=>r?.adjust))
heights.data.roofs.forEach((r,i)=>{
 if(r?.adjust)assert(r.iqr<2.5&&Math.abs(r.adjust)<1.23&&Math.abs(r.adjust)<d.buildings[i][0]*.071)
})
for(const [i,{origin:[x,z],angle,start,end,depth}] of d.arcades){
 const upper=Object.values(buildings[i].meshes).flatMap(upperStoreys)
 assert(upper.length>0&&upper.length%15===0&&upper.every(Number.isFinite))
 assert(upper.every((value,k)=>k%5!==1||value>=soffit-1e-5))
 const test=(s,v)=>blocked(x+s*Math.cos(angle)+v*Math.sin(angle),z-s*Math.sin(angle)+v*Math.cos(angle))
 assert(test((start+end)/2,-depth),'missing shop '+i)
 for(let s=start+.8;s<end-.8;s+=.18)assert(!test(s,-2),'obstructed arcade '+i+' at '+s)
}
for(let s=0;s<53;s+=.1)assert(!blocked(31.3-s*Math.sin(1.915),168.9-s*Math.cos(1.915)),'Wufu interrupted at '+s)
for(const i of [187,188,189,190]){
 const {a,b}=d.fronts.find(f=>f.i===i)
 const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
 assert(!blocked(x+1.4,z+.16),'open arcade '+i)
 assert(blocked(x+4.22,z+.48),'storefront '+i)
 assert(blocked(a[0]+.31,a[1]+.27),'pillar '+i)
}
for(const [x,z] of [[-34,138],[-41,161],[-32,55],[31.3,168.9],[26,160.8]])assert(!blocked(x,z),'preset '+[x,z])
assert.equal(d.native.size,d.ids.length-6)
assert.equal(d.vacant,d.buildings[363])
assert.equal(d.sites.length,29)
for(const s of d.sites){
 const [x,z]=s.camera
 assert(!blocked(x,z),s.id+' is blocked')
 for(const [file,stream] of Object.entries(s.meshes||{})){
  assert(readFileSync('app/public/pilot/'+file).length>0)
  assert(stream.every(Number.isFinite)&&stream.length%15===0)
 }
}
const theta=-Math.atan(.109)
const parts=[]
grate((...args)=>parts.push(args),-50,10,theta)
assert.equal(parts.length,14)
for(const [x,,z,w,,l,,angle] of parts){
 assert.equal(angle,theta)
 const u=(x+50)*Math.cos(theta)-(z-10)*Math.sin(theta)
 const v=(x+50)*Math.sin(theta)+(z-10)*Math.cos(theta)
 assert(Math.abs(u)+w/2<=.240001&&Math.abs(v)+l/2<=.440001)
}
globalThis.matchMedia=()=>({matches:false})
const {step}=await import('../app/walking.js')
const person={x:0,z:1}
for(let i=0;i<30;i++)step(person,0,1,0,.06,10*1.65,(x,z)=>Math.abs(z)<.19)
assert(person.z>=.19&&person.z<.38)
assert(Math.abs(step(person,0,1,1,.05,7,()=>false)-.35)<1e-6)
const {verticalMotion,exit2,b1,stationCoords}=await import('../app/elevation.js')
const walker={x:-34,z:138},motion=verticalMotion(walker)
const walk=f=>{
 step(walker,exit2.angle,f,0,1/60,7,(x,z)=>blocked(x,z,motion.inside))
 motion.update(1/60)
}
const base=walker.y
motion.jump()
for(let j=0;j<19;j++)motion.update(1/60)
assert(walker.y>base+.8&&walker.y<base+.9)
motion.jump()
for(let j=0;j<20;j++)motion.update(1/60)
assert.equal(walker.y,base)
for(let j=0;j<160;j++){
 const y=walker.y;walk(1)
 assert(walker.y>=y&&walker.y-y<.061)
}
assert(Math.abs(walker.y-base-.98)<1e-6)
motion.jump()
for(let j=0;j<45;j++)walk(0)
assert(!motion.airborne&&Math.abs(walker.y-base-.98)<1e-6)
for(let j=0;j<1010;j++)walk(1)
assert(motion.inside&&Math.abs(walker.y-base-b1)<1e-6)
assert(stationCoords(walker.x,walker.z)[1]<-108)
motion.jump()
for(let j=0;j<45;j++)walk(0)
assert(motion.inside&&Math.abs(walker.y-base-b1)<1e-6)
for(let j=0;j<1180;j++)walk(-1)
assert(!motion.inside)
assert.equal(walker.y,base)
assert(walker.z>138)
const alternate=read('scene')
preparePilot(alternate,sites,true)
assert(alternate.arcades.has(202))
assert(alternate.ground[202]&&!alternate.ground[363])
console.log('Verified arcade walk, clipped UVs, LOD1 bundle, pilot geometry, camera clearance, B1 round trip, jumps and grates')
