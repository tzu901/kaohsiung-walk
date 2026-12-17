import {contains} from './location.js'
import {stationCoords} from './elevation.js'
// Centers snapped to the inner 0.7 m sidewalk buffer within 6 m of crosswalk ends.
export const crossings=[[-68.7,162.65],[-37.46,151.12],[-32.42,156.15],[-26.39,185.3],[-78.34,171.98],[-70.12,205.88],[-63.92,208.5],[-36.2,198.46],[50.46,129.17],[64.02,153.05],[-26.61,-239.03],[5.12,-238.87],[170.21,90.89],[181.14,114.48]]
// Keep the median opening aligned with the painted Wufu crossing.
export const median=[[3,56],[63,81]]
export const wufuCrossing=[55,130,64,153]
export function curb(x,z){
 let distance=Infinity
 for(const [a,b] of crossings)distance=Math.min(distance,Math.hypot(x-a,z-b))
 return .004+.042*Math.min(1,Math.max(0,(distance-2)/1.2))
}
export function pavement(walk){
 const regions=walk.map(rings=>{
  const xs=rings[0].map(p=>p[0]),zs=rings[0].map(p=>p[1])
  return {rings,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs)}
 })
 return (x,z)=>{
  const [u,v]=stationCoords(x,z)
  const stationFade=Math.min(1,Math.max(0,Math.abs(u)-3,Math.abs(v)-14))
  let height=0
  for(const {rings,left,right,top,bottom} of regions){
   if(x<left||x>right||z<top||z>bottom||!contains(rings,x,z))continue
   let edge=.45
   for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[j],dx=ring[i][0]-a,dz=ring[i][1]-b
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    edge=Math.min(edge,Math.hypot(x-a-t*dx,z-b-t*dz))
   }
   height=Math.max(height,curb(x,z)*edge/.45)
  }
  return height*stationFade
 }
}
