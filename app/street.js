import {curb} from './surface.js'
import {openShaft} from './station.js'
import * as T from 'three'

// Storefront glazing with a recessed, lit display. Four sample interiors, no invented business names.
export function displayMap(canvas,texture){
 const c=canvas(2048,512)
 for(let i=0;i<4;i++){
  c.save();c.translate(i*512,0)
  const g=c.createLinearGradient(0,0,0,512)
  g.addColorStop(0,'#221f20');g.addColorStop(.64,['#9d6d47','#686362','#706154','#584132'][i]);g.addColorStop(1,'#292728')
  c.fillStyle=g;c.fillRect(0,0,512,512)
  for(let j=0;j<7;j++){
   c.fillStyle='#282525';c.fillRect(0,6+j*9,512,4)
  }
  for(let j=0;j<4;j++){
   const x=j*134+55
   c.fillStyle='#ffefbd';c.fillRect(x-11,24,22,6)
   const spot=c.createRadialGradient(x,50,0,x,53,112)
   spot.addColorStop(0,'#ffedb880');spot.addColorStop(1,'#ffedb800')
   c.fillStyle=spot;c.fillRect(x-111,0,222,167)
  }
  if(i===3){
   c.fillStyle='#342c27';c.fillRect(0,95,512,262)
   c.fillStyle='#9c8669'
   for(let j=0;j<60;j++)c.fillRect(6+j*8.5,97,2,250)
   c.fillStyle='#33332f';c.fillRect(55,246,360,120)
   c.fillStyle='#efdaaa';c.fillRect(51,248,374,6)
   c.font='26px serif';c.textAlign='center';c.fillText('RECEPTION',254,182)
  }else if(i===0){
   c.fillStyle='#171b1d';c.fillRect(54,98,404,247)
   for(let r=0;r<4;r++){
    for(let j=0;j<19;j++){
     const x=61+j*21,y=144+r*58,h=24+(j*7+r*13)%18
     c.fillStyle=['#a05132','#ddc48a','#897856','#605443','#b8c3ab'][(j*7+r)%5]
     c.fillRect(x,y-h,15,h);c.fillStyle='#ddd2ac';c.fillRect(x+2,y-h/2,11,7)
    }
    c.fillStyle='#aa8667';c.fillRect(49,144+r*58,414,6)
    c.fillStyle='#fff0bf';c.fillRect(50,150+r*58,410,2)
   }
  }else{
   c.fillStyle='#1e1c1b';c.fillRect(10,125,492,7)
   for(let j=0;j<14;j++){
    const x=14+j*34,h=242+(j*53)%89
    c.fillStyle=['#847263','#484448','#d3d2c3','#986449','#2b3236'][(3*j+i)%5]
    c.beginPath();c.moveTo(x+5,131);c.lineTo(x+28,146);c.lineTo(x+35,h);c.lineTo(x-5,h+5);c.fill()
    c.fillStyle='#fff3';c.fillRect(x+8,152,4,h-154)
   }
  }
  c.fillStyle='#393632';c.fillRect(0,361,512,64)
  c.fillStyle='#b39a78';c.fillRect(0,363,512,8)
  c.fillStyle='#1b38444a';c.fillRect(0,0,512,512)
  c.fillStyle='#d0e4eb26';c.beginPath();c.moveTo(0,0);c.lineTo(512,0);c.lineTo(512,255);c.lineTo(0,119);c.fill()
  for(let j=0;j<6;j++)c.fillRect(j*100,70,2,311)
  c.restore()
 }
 return texture(c)
}

export function paving(scene,d,canvas,texture){
 const c=canvas(1024,1024)
 let seed=143
 const random=()=> (seed=seed*48271%2147483647)/2147483647
 c.fillStyle='#887d70';c.fillRect(0,0,1024,1024)
 for(let i=0;i<16;i++)for(let j=-1;j<8;j++){
  const x=j*128+(i%2)*64,y=i*64,v=161+random()*27
  c.fillStyle='rgb('+v+','+(v-12)+','+(v-27)+')'
  c.fillRect(x+1,y+1,126,62);c.fillStyle='#fff3';c.fillRect(x+1,y+1,126,2)
 }
 const data=c.getImageData(0,0,1024,1024)
 for(let i=0;i<data.data.length;i+=4){
  const n=random()*22-11
  for(let j=0;j<3;j++)data.data[i+j]+=n
 }
 c.putImageData(data,0,0)
 const p=[],uv=[],surface=[]
 for(const rings of d.walk){
  const start=p.length/3
  // Close each exposed edge down to the road, subdividing to follow terrain.
  for(const ring of rings)ring.forEach(([x,z],i)=>{
   const [u,v]=ring[(i+1)%ring.length],length=Math.hypot(u-x,v-z)
   const n=Math.ceil(length/2)
   for(let j=0;j<n;j++){
    for(const [k,h] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
     const t=(j+k)/n
     p.push(x+(u-x)*t,h?curb(x+(u-x)*t,z+(v-z)*t):-.025,z+(v-z)*t)
     uv.push(t*length/3.2,h*.023)
    }
   }
  })
  const pts=rings.map(r=>r.map(([x,z])=>new T.Vector2(x,z))),all=pts.flat()
  function patch(a,b,c){
   const ab=a.distanceToSquared(b),bc=b.distanceToSquared(c),ca=c.distanceToSquared(a)
   if(Math.max(ab,bc,ca)>16){
    if(bc>ab&&bc>=ca)return patch(b,c,a)
    if(ca>ab&&ca>bc)return patch(c,a,b)
    const mid=a.clone().lerp(b,.5)
    patch(a,mid,c);patch(mid,b,c);return
   }
   for(const {x,y:z} of [a,b,c]){
    p.push(x,curb(x,z),z);uv.push((x+.109*z)/3.2,(z-.109*x)/3.2)
   }
  }
  for(const tri of T.ShapeUtils.triangulateShape(pts[0],pts.slice(1)))patch(...tri.map(i=>all[i]))
  // The western park perimeter uses a concrete finish, not surveyed material IDs.
  surface.push([start,p.length/3-start,rings[0][0][0]<-90?1:0])
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals()
 const materials=[new T.MeshLambertMaterial({map:texture(c),side:T.DoubleSide}),new T.MeshStandardMaterial({color:0xb3b0a7,roughness:.89,side:T.DoubleSide})]
 materials.forEach(openShaft)
 // Batch by finish using one index buffer.
 const indices=[]
 for(let material=0;material<2;material++){
  const start=indices.length
  for(const [first,n,id] of surface)if(material===id)for(let j=first;j<first+n;j++)indices.push(j)
  geo.addGroup(start,indices.length-start,material)
 }
 geo.setIndex(indices)
 const m=new T.Mesh(geo,materials);m.receiveShadow=true;scene.add(m);d.pavingMesh=m
}

import {alleyPoint} from './alley.js'
export function vehicles(scene,box,d){
 // Curbside parking only. Moving traffic belongs to mobility.js.
 const tire=new T.CylinderGeometry(1,1,1,16),rubber=new T.MeshLambertMaterial({color:0x202224})
 const wheels=[]
 d.obstacles=[]
 for(const [a,b] of [[3,49],[54,81]])d.obstacles.push([a,171-(a+26)*109/308,b,171-(b+26)*109/308,.54])
 function scooter(x,z,a,color){
  const co=Math.cos(a),si=Math.sin(a)
  function part(u,y,v,w,h,l,t){box(x+u*co+v*si,y,z-u*si+v*co,w,h,l,t,a)}
  for(const v of [-.61,.61])wheels.push([x+si*v,.245,z+co*v,.245,.13,a])
  part(0,.29,0,.4,.13,1.03,0x232527)
  part(0,.54,.38,.5,.32,.76,color)
  part(0,.733,.31,.47,.12,.74,0x252324)
  part(0,.59,-.5,.42,.58,.19,color)
  part(0,.94,-.5,.73,.075,.12,0x363434)
  part(0,.90,-.61,.22,.13,.05,0xfff5dc)
  part(0,.66,.78,.29,.085,.05,0xc44136)
  part(0,.51,.8,.24,.12,.04,0xe7e5d4)
  for(const s of [-1,1]){
   part(.29*s,1.05,-.55,.028,.23,.028,0x252627)
   part(.29*s,1.18,-.55,.14,.10,.075,0x252627)
  }
  d.obstacles.push([x-.58*si,z-.58*co,x+.58*si,z+.58*co,.61])
 }
 for(let j=0;j<8;j++)scooter(...alleyPoint(-3.13,5.8+j*1.23),-1.04+.12*Math.sin(j),[0x425262,0xd3cbc2,0x702e34,0x323437][j%4])
 for(let j=0;j<9;j++)scooter(-22.8-j*.113,13+j*1.12,-1.28,[0x334255,0xd3d8d2,0x863c37,0x343436][j%4])
 for(const id of [62,92]){
  const arcade=d.arcades?.get(id)
  if(!arcade||arcade.end-arcade.start<5)continue
  const {origin:[x,z],angle,start,end}=arcade,s=(start+end)/2
  scooter(x+s*Math.cos(angle)-.78*Math.sin(angle),z-s*Math.sin(angle)-.78*Math.cos(angle),angle+Math.PI/2,0x46576d)
 }
 const mesh=new T.InstancedMesh(tire,rubber,wheels.length)
 const q=new T.Object3D()
 wheels.forEach(([x,y,z,r,w,a],i)=>{
  q.position.set(x,y,z);q.rotation.set(0,a,Math.PI/2,'YXZ');q.scale.set(r,w,r);q.updateMatrix();mesh.setMatrixAt(i,q.matrix)
 })
 mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
}
