import * as T from 'three'
import paths from './paths.json' with {type:'json'}
import {contains} from './location.js'
import {crossings} from './surface.js'

export function urban(scene,d,box){
 const metal=0x516263,stone=0xc9c4b4
 const rims=[]
 const post=(x,z,h,w=.1)=>{
  box(x,h/2,z,w,h,w,metal)
  if(h>5){box(x,h-.45,z,1.4,.09,.12,metal);for(const dx of [-.52,.52])box(x+dx,h-.31,z,.11,.22,.11,stone)}
 }
 const cabinet=(x,z)=>{box(x,.68,z,.92,1.36,.54,0x577269);box(x,1.39,z,1,.08,.62,metal)}
 const bin=(x,z)=>{box(x,.5,z,.53,.95,.5,0x335952);box(x,.85,z,.46,.19,.51,0x152627)}
 const hydrant=(x,z)=>{
  box(x,.37,z,.21,.74,.21,0xb74232);box(x,.54,z,.45,.15,.15,0xd45331)
  box(x,.79,z,.22,.1,.22,0xeac765)
 }
 function bike(x,z){
  for(const side of [-1,1])rims.push([x+side*.54,.37,z])
  box(x,.54,z,1.06,.06,.06,0x278993)
  box(x+.5,.71,z,.06,.76,.06,metal);box(x+.5,1.09,z,.08,.05,.48,metal)
  box(x-.25,.74,z,.05,.5,.05,metal);box(x-.25,.98,z,.28,.06,.16,0x252c31)
 }
 function shelter(x,z){
  for(const dx of [-1.55,1.55])post(x+dx,z,2.6)
  box(x,2.62,z,3.6,.14,1.2,0x306366)
  box(x,1.49,z-.22,3,.93,.06,0xa9c7c8);box(x,.54,z,2.7,.14,.47,stone)
  for(const dx of [-1,1])box(x+dx,.26,z,.12,.52,.39,metal)
  post(x+2,z,2.3);box(x+2,2,z,.52,.58,.12,0x246d95)
 }
 for(const [i,[x,z]] of paths.sites.entries()){
  if(Math.hypot(x+31,z-111)<30||Math.abs(z+.35*x-162)<20)continue
  const asset=[bin,hydrant,bike,cabinet,post][i%5]
  asset(x,z,6,.17)
  const r=asset===bike?.69:asset===cabinet?.44:0
  d.obstacles.push([x-r,z,x+r,z,.58])
 }
 if(rims.length){
  const wheels=new T.InstancedMesh(new T.TorusGeometry(.32,.025,6,20),new T.MeshStandardMaterial({color:0x252927}),rims.length)
  rims.forEach((p,i)=>wheels.setMatrixAt(i,new T.Matrix4().makeTranslation(...p)))
  wheels.castShadow=true;scene.add(wheels)
 }
 shelter(-86,147);d.obstacles.push([-87.6,147,-84,147,.7])
 for(const [x,z] of d.trees){
  if(!d.walk.some(r=>contains(r,x,z)))continue
  for(const side of [-1,1]){
   box(x+side*.55,.07,z,.09,.09,1.2,stone)
   box(x,.07,z+side*.55,1,.09,.09,stone)
  }
 }
 for(const [x,z] of crossings){
  if(!d.walk.some(r=>contains(r,x,z)))continue
  for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++){
   const a=x+i*.3,b=z+j*.3
   box(a,.018,b,.29,.024,.29,0xe6b242)
   for(const side of [-1,1])box(a+side*.07,.033,b,.04,.008,.23,0xfed36c)
  }
 }
 // Small groundcover clumps away from the park paths.
 for(let n=0;n<105;n++){
  const x=-188+Math.sin(n*12.3)*14,z=12+Math.cos(n*25.7)*7
  for(let k=0;k<3;k++)box(x+.12*k,.14,z,.062,.22+.09*Math.sin(n+k),.21,k%2?0x849452:0x70894c,k+n)
 }
 for(const [x,z] of [[-159,-42],[-176,-13],[-198,-49],[-128,-57]]){
  box(x,.15,z,3.2,.3,1.14,stone)
  for(let i=0;i<8;i++)box(x-1.4+i*.4,.49+Math.sin(i)*.06,z,.46,.52,.93,i%2?0x65834b:0x507048)
  d.obstacles.push([x-1.4,z,x+1.4,z,.93])
 }
}

export function roofDetails(box,d){
 for(const [i,[h,rings]] of d.buildings.entries()){
  if(i%5||h<9||h>36||d.buildings[i]===d.vacant||d.custom.has(i))continue
  const r=rings[0],x=r.reduce((a,p)=>a+p[0],0)/r.length,z=r.reduce((a,p)=>a+p[1],0)/r.length
  if(![-2,2].every(u=>[-2,2].every(v=>contains(rings,x+u,z+v))))continue
  if(i%2){
   box(x,h+1,z,3.4,2,3.2,0xb2b7b5);box(x,h+2.06,z,3.8,.14,3.6,0x597988)
  }else{
   box(x,h+.28,z,1.8,.55,1.8,0x83837a)
   for(let n=0;n<10;n++)box(x,h+1.37,z,1.44,1.65,.24,0xb9bfbe,n*Math.PI/10)
   box(x,h+2.23,z,.57,.13,.57,0x8c9696)
  }
 }
}
