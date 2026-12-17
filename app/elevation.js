import {bridgeZ} from './park.js'

export const exit2={origin:[-31.07,111.1],angle:-.109,front:13.05,back:-12.93,halfWidth:3,count:7,rise:.14,run:.28}
const {origin,angle,front,back,halfWidth,count,rise,run}=exit2
const c=Math.cos(angle),s=Math.sin(angle)

export const descent={start:6.8,steps:46,tread:.34,drop:.18}
export const b1=count*rise-descent.steps*descent.drop
export const lower=descent.start-descent.steps*descent.tread
export function stationCoords(x,z){
 const dx=x-origin[0],dz=z-origin[1]
 return [dx*c-dz*s,dx*s+dz*c]
}
export function worldCoords(u,v){return [origin[0]+u*c+v*s,origin[1]-u*s+v*c]}
export function slope(v){
 return count*rise-Math.max(0,Math.min(descent.steps,(descent.start-v)/descent.tread))*descent.drop
}
// Follow the line between stair noses to keep the camera smooth on short treads.
export function floorHeight(x,z,inside=false){
 if(inside)return slope(stationCoords(x,z)[1])
 if(x<=-250&&Math.abs(z-bridgeZ(x))<=2.48)return .144*Math.min(1,(-250-x)/1.4)
 const [u,v]=stationCoords(x,z)
 if(Math.abs(u)>halfWidth||v<back||v>front)return 0
 return Math.min(slope(v),(front-v)*rise/run)
}

const gravity=18
export function verticalMotion(player,grade=()=>0,eyeHeight=()=>1.65){
 const base=()=>eyeHeight()+floorHeight(player.x,player.z,inside)+(inside?0:grade(player.x,player.z))
 let velocity=0,airborne=false,inside=false
 function reset(underground=false){
  inside=underground
  airborne=false;velocity=0
  player.y=base()
 }
 function jump(){
  if(airborne)return
  airborne=true;velocity=5.6
 }
 function update(dt){
  const [u,v]=stationCoords(player.x,player.z)
  if(inside&&v>0)inside=false
  else if(Math.abs(u)<halfWidth&&v<0&&v>back)inside=true
  const ground=base()
  if(airborne){
   player.y+=velocity*dt-.5*gravity*dt*dt
   velocity-=gravity*dt
   if(player.y<=ground)reset(inside)
  }else player.y=ground
 }
 reset()
 return {jump,reset,update,get inside(){return inside},get airborne(){return airborne}}
}
