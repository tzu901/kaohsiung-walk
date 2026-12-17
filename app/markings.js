import {wufuCrossing} from './surface.js'
import {roads,dividers,centres} from './lanes.js'
// Local x=east, z=south. Control points traced from the April 2025 ortho.
export function markings(c,polygon){
 const white='#f3f1de'
 function line(x,z,u,v,w=.15,col=white,dash=[]){
  c.strokeStyle=col;c.lineWidth=w;c.setLineDash(dash)
  c.beginPath();c.moveTo(x,z);c.lineTo(u,v);c.stroke();c.setLineDash([])
 }
 function axis(x,z,u,v,layout){
  c.save();c.translate(x,z);c.rotate(Math.atan2(v-z,u-x))
  layout(Math.hypot(u-x,v-z));c.restore()
 }
 function crossing(x,z,u,v,width=3.5){
  axis(x,z,u,v,L=>{
   for(let i=0;i<L-.3;i+=.88)line(i,-width/2,i,width/2,.43)
  })
 }
 function arrow(x,z,a){
  c.save();c.translate(x,z);c.rotate(a)
  polygon([[[-2,-.12],[.55,-.12],[.2,-.59],[2.1,0],[.2,.59],[.55,.12],[-2,.12]]],white)
  c.restore()
 }
 function waiting(x,z,w,l){
  c.strokeStyle=white;c.lineWidth=.18;c.strokeRect(x,z,w,l)
  for(const dx of [-.5,.5]){
   c.beginPath();c.arc(x+w/2+dx,z+l/2,.23,0,Math.PI*2);c.stroke()
  }
  line(x+w/2-.5,z+l/2,x+w/2+.5,z+l/2,.16)
 }
 function boulevard(L){
  for(const y of [-.16,.16])line(0,y,L,y,.13,'#f1b745')
  for(const s of [-1,1]){
   for(const y of dividers)line(0,y*s,L,y*s,.15,white,[4,5])
   line(0,s*12.55,L,s*12.55,.14)
   line(0,s*13.12,L,s*13.12,.18,'#d64d43')
   for(let x=18;x<L-10;x+=56)for(const y of centres)arrow(x,y*s,s<0?Math.PI:0)
  }
 }
 axis(...roads.north,L=>{
  boulevard(L)
  line(L-1,0,L-1,12.6,.38)
  line(L-6,0,L-6,12.6,.32)
  waiting(L-5.9,5,4.8,7.4)
  for(let i=0;i<6;i++)line(L-26+i*4,5,L-23+i*4,5,.17)
 })
 axis(...roads.south,boulevard)
 axis(...roads.east,boulevard)
 axis(...roads.west,boulevard)
 crossing(-67,163,-39,152)
 crossing(-33,157,-28,181)
 crossing(-78,173,-70,204)
 crossing(-62,207,-38,199)
 crossing(...wufuCrossing)
 crossing(-178,223,-169,249)
 crossing(-23,-242,4,-239)
 crossing(172,96,180,117)
 line(-70,196,-74,184,2.7,'#61a97a')
 line(-76,199,-71,197,.2)
 for(const [x,z,u,v] of [[-63,174,-39,166],[-63,194,-35,184],[-49,157,-47,203],[-54,160,-52,202]])line(x,z,u,v,.14,white,[1,1])
 // Curb restrictions and short motorcycle bays.
 axis(-284,273,-111,213,L=>{
  line(0,0,L,0,.18,'#ebbb36')
  for(let s=10;s<45;s+=5.8){
   c.strokeStyle=white;c.lineWidth=.12;c.strokeRect(s,-2.2,5.6,2.15)
  }
 })
 axis(-22.8,12,-24,24,L=>{
  c.strokeStyle=white;c.lineWidth=.09
  for(let s=0;s<L-1;s+=1.12)c.strokeRect(s,-1,1.06,2)
 })
 for(let z=-205;z<145;z+=28){
  const x=-26-z*.109
  c.fillStyle='#343837';c.beginPath();c.arc(x,z,.38,0,Math.PI*2);c.fill()
  for(let j=-2;j<=2;j++)line(x-.25,z+j*.09,x+.25,z+j*.09,.038,'#777875')
 }
 // North-side entrance to the school and the station district's parking stripes.
 for(let i=0;i<11;i++){
  const x=96+i*2.52
  line(x,-85,x-.4,-80,.12)
  line(x,-99,x-.4,-94,.12)
 }
 for(let i=0;i<14;i++){
  const x=-131+i*2.55
  line(x,237,x+1.72,241.9,.12)
 }
 // Station forecourt, radial paving, paths through Central Park
 const paving='#c7bfae'
 for(const [x,z,u,v,w] of [[-146,-22,-91,-15,12],[-146,-22,-67,-66,3],[-146,-22,-81,28,3],[-146,-22,-253,-44,4.6],[-146,-22,-124,-84,3],[-146,-22,-138,23,4]])line(x,z,u,v,w,paving)
 for(const [r,color] of [[19,'#a09788'],[18,paving],[15,'#b8ae99'],[14,'#d2c7b3']]){
  c.fillStyle=color;c.beginPath();c.arc(-146,-22,r,0,7);c.fill()
 }
}
