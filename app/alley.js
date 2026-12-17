import * as T from 'three'

// Local coordinates start between the surveyed corners of 544 and 542.
// Service equipment and surface wear are illustrative.
const angle=.342,c=Math.cos(angle),s=Math.sin(angle)
export const alleyPoint=(u,v)=>[37.1+c*u+s*v,164.9-s*u+c*v]
export function alley(scene,box,canvas,texture){
 const ctx=canvas(768,2560)
 ctx.fillStyle='#545455';ctx.fillRect(0,0,768,2560)
 for(const [x,y,w,h] of [[50,321,153,380],[233,1368,360,261],[463,728,81,1213]]){
  ctx.fillStyle='#464548';ctx.fillRect(x,y,w,h)
 }
 for(const x of [55,713]){
  ctx.fillStyle='#a6a095';ctx.fillRect(x-55,0,110,2560)
  ctx.fillStyle='#b44236';ctx.fillRect(x<100?104:657,0,8,2560)
  for(let y=93;y<2560;y+=315){
   ctx.fillStyle='#323435';ctx.fillRect(x-24,y,48,86)
   ctx.fillStyle='#767570'
   for(let j=3;j<86;j+=8)ctx.fillRect(x-21,y+j,42,3)
  }
 }
 ctx.lineWidth=8;ctx.strokeStyle='#dfb453';ctx.strokeRect(115,8,538,342)
 ctx.beginPath();ctx.moveTo(115,8);ctx.lineTo(653,350);ctx.moveTo(653,8);ctx.lineTo(115,350);ctx.stroke()
 let seed=133
 const rnd=()=> (seed=seed*16807%2147483647)/2147483647
 for(let j=0;j<175000;j++){
  ctx.fillStyle=j%2?'#201e203b':'#ede7dd22'
  ctx.fillRect(rnd()*768,rnd()*2560,1+rnd()*3,1+rnd()*2)
 }
 const surface=new T.Mesh(new T.PlaneGeometry(9.4,31,6,24),new T.MeshStandardMaterial({map:texture(ctx),roughness:.94}))
 const [x,z]=alleyPoint(0,14)
 surface.position.set(x,.073,z);surface.rotation.set(-Math.PI/2,angle,0,'YXZ')
 surface.userData.drape=true;surface.receiveShadow=true;scene.add(surface)
 function part(u,y,v,w,h,l,col){
  const [x,z]=alleyPoint(u,v)
  box(x,y,z,w,h,l,col,angle)
 }
 for(const side of [-1,1]){
  const u=side*4.58
  // Side entries, shutter ribs, tiled plinth and lintel.
  for(const [v,width] of side<0?[[7.5,3.45],[16,1.22],[21.55,1.44]]:[[5.95,1.3],[11,2.67]]){
   const x=side*4.48
   part(x,1.38,v,.22,2.7,width+.22,0x252a2a)
   if(width>2){
    for(let j=0;j<29;j++)part(x-side*.13,.14+j*.089,v,.085,.078,width,j%7?0x788483:0x636c6c)
   }else{
    part(x-side*.13,1.27,v,.07,2.36,width,side>0?0x45564e:0x634840)
    part(x-side*.19,1.12,v+.38,.08,.32,.037,0xcbc1a1)
    for(let j=0;j<6;j++)part(x-side*.18,1.79+j*.084,v,.04,.054,width*.72,0x232624)
   }
   part(x-side*.29,2.82,v,.87,.12,width+.54,0x495352)
   part(x-side*.27,2.71,v,.13,.085,.88,0xffe3a8)
  }
  for(const v of side<0?[4,11,19,23]:[4,8,13]){
   part(u,4.3,v,.17,8.6,.15,0x918d81)
   for(let h=.4;h<8;h+=1.45)part(u,h,v,.21,.066,.19,0x4b4943)
   part(u,1.47,v+.54,.36,.83,.73,0x95998e)
   part(u-.19*side,1.55,v+.52,.04,.19,.33,0x41423e)
   for(const y of v===4?[3.25]:v===8?[5.87]:[3.32+(v%3)*.15,6.61]){
    part(u-.12*side,y,v+.82,.56,.68,1.02,0xc9c5b8)
    for(let k=-4;k<=4;k++)part(u-.41*side,y+.06*k,v+.74,.05,.027,.67,0x535955)
    for(const j of [.45,1.15])part(u-.19*side,y-.37,v+j,.59,.062,.07,0x434641)
   }
  }
 }
 const wire=new T.MeshLambertMaterial({color:0x28272a})
 for(const v of [5,13])for(const j of [0,1,2]){
  const pts=[-1,0,1].map(k=>{
   const [x,z]=alleyPoint(k*4.78,v+j*.12+1.1*k)
   return new T.Vector3(x,6.45+j*.09-(k===0?.77+j*.15:0),z)
  })
  scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),16,.022,5,false),wire))
 }
}
