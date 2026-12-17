import {lower,descent,stationCoords} from './elevation.js'
import data from './villages.json' with {type:'json'}

export function contains(rings,x,z){
 let inside=false
 for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[u,v]=ring[j]
  if((b>z)!==(v>z)&&x<(u-a)*(z-b)/(v-b)+a)inside=!inside
 }
 return inside
}

// Grid samples are projected with PROJ at 100 m intervals. z increases south.
export function locate(x,z){
 if(!Number.isFinite(x+z)||Math.max(Math.abs(x),Math.abs(z))>300)return null
 const u=(x+300)/100,v=(z+300)/100
 const i=Math.min(5,Math.floor(u)),j=Math.min(5,Math.floor(v))
 const row=(r,k)=>r[i][k]*(1-u+i)+r[i+1][k]*(u-i)
 const [lon,lat]=[0,1].map(k=>row(data.grid[j],k)*(1-v+j)+row(data.grid[j+1],k)*(v-j))
 const village=data.villages.find(p=>contains(p.rings,Math.min(x,299.999999),Math.min(z,299.999999)))
 return {lon,lat,village}
}

export function level(x,z,walking,inside){
 if(!walking)return '鳥瞰中心'
 const [u,v]=stationCoords(x,z)
 if(inside&&v<=lower)return 'B1 穿堂'
 if(Math.abs(u)<3&&v>lower&&v<descent.start)return '1F ↔ B1'
 return '地面 1F'
}
