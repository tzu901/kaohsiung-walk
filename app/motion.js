import {stationCoords} from './elevation.js'
import {pondSide} from './park.js'
import {columns} from './arcade.js'
// Vertical capsule against extruded walls and finite-height obstacles.
export function capsuleOverlap(x,z,feet,height,radius,segment){
 const [a,b,u,v,len,r,low=-Infinity,high=Infinity]=segment
 const t=len?Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/len)):0
 const planar=Math.max(0,Math.hypot(x-a-t*u,z-b-t*v)-Math.max(0,r-.32))
 const vertical=Math.max(0,low-(feet+height-radius),feet+radius-high)
 return planar*planar+vertical*vertical<radius*radius
}
export function makeCollision(data){
 const segments=[]
 for(const [x,z,u,v,r,lo,hi] of data.obstacles||[])segments.push([x,z,u-x,v-z,(u-x)**2+(v-z)**2,r,lo,hi])
 if(data.station)for(const [x,z] of data.station[1][0])segments.push([x,z,0,0,1,.72])
 for(const f of data.fronts||[])if(!data.native?.has(f.i))for(const [x,z] of columns(f))segments.push([x,z,0,0,1,.63])
 for(const [i,building] of data.buildings.entries()){
  if(building===data.station||building===data.exit2)continue
  for(const r of data.ground?.[i]||building[1])r.forEach(([x,z],i)=>{
  const [u,v]=r[(i+1)%r.length],dx=u-x,dz=v-z
  segments.push([x,z,dx,dz,dx*dx+dz*dz,.39])
 })
 }
 for(const [x,z,,r] of data.trees)segments.push([x,z,0,0,1,.35+r*.07])
 const cells=new Map()
 for(const segment of segments){
  const [x,z,u,v,,r]=segment
  for(let i=Math.floor((x+Math.min(0,u)-r-.15)/12);i<=Math.floor((x+Math.max(0,u)+r+.15)/12);i++)
   for(let j=Math.floor((z+Math.min(0,v)-r-.15)/12);j<=Math.floor((z+Math.max(0,v)+r+.15)/12);j++){
    const key=i*1000+j
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push(segment)
   }
 }
 return function blocked(x,z,inside=false,feet=0,height=1.8,radius=.32){
  if(!Number.isFinite(x+z)||Math.max(Math.abs(x),Math.abs(z))>295)return true
  if(inside){
   const [u,v]=stationCoords(x,z)
   if(v< -132.6||u>2.54||u<(v> -83?-2.54:-17.55))return true
   if(v> -10&&Math.abs(u-.89)<.39)return true
   return data.b1Obstacles.some(([a,b,w,l])=>Math.abs(u-a)<w/2+.32&&Math.abs(v-b)<l/2+.32)
  }
  if(x< -140&&z<5&&z> -100&&!pondSide(x,z)){
   for(const rings of data.water||[]){
    let inside=false
    for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++){
     const [a,b]=r[i],[u,v]=r[j]
     if((b>z)!==(v>z)&&x<(u-a)*(z-b)/(v-b)+a)inside=!inside
    }
    if(inside)return true
   }
  }
  for(const segment of cells.get(Math.floor(x/12)*1000+Math.floor(z/12))||[]){
   if(capsuleOverlap(x,z,feet,height,radius,segment))return true
  }
  return false
 }
}
