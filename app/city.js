import {urban,roofDetails} from './urban.js'
import {sprays} from './leaves.js'
import {groundMaterial} from './asphalt.js'
import {landmarks} from './landmarks.js'
import {park} from './park.js'
import {paving,vehicles} from './street.js'
import {facades} from './facades.js'
import {markings} from './road.js'
import * as T from 'three'
import {ThreeJSTreeGen,createMeshLOD} from 'threejs-tree-gen'
let seed=317
const rand=()=> (seed=seed*16807%2147483647)/2147483647
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')
}
function texture(c){
 const t=new T.CanvasTexture(c.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;return t
}
export async function city(scene,d,renderer){
 const c=canvas(4096,4096),a=new Image()
 a.src='/aerial.jpg';await a.decode()
 c.scale(4096/600,4096/600);c.translate(300,300)
 c.fillStyle='#d8d4bd';c.fillRect(-300,-300,600,600)
 c.globalAlpha=.42;c.filter='blur(2px)';c.drawImage(a,-300,-300,600,600);c.filter='none';c.globalAlpha=1
 function polygon(rings,color){
  c.beginPath();for(const r of rings){r.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));c.closePath()}
  c.fillStyle=color;c.fill('evenodd')
 }
 const veg=new Image();veg.src='/vegetation.png';await veg.decode()
 const green=canvas(1000,1000);green.drawImage(veg,0,0)
 const pixels=green.getImageData(0,0,1000,1000)
 for(let j=0;j<pixels.data.length;j+=4){
  const val=pixels.data[j]
  pixels.data.set([95,136,67,val*.64],j)
 }
 green.putImageData(pixels,0,0)
 c.drawImage(green.canvas,-300,-300,600,600)
 const aerial=canvas(4096,4096)
 aerial.drawImage(c.canvas,0,0)
 d.aerial=texture(aerial)
 d.roads.forEach(r=>polygon(r,'#555960'))
 markings(c,polygon)
 for(const rings of d.water){
  polygon(rings,'#3d6967');c.strokeStyle='#908c75';c.lineWidth=.62;c.stroke()
  c.save();c.clip('evenodd')
  for(let i=0;i<3500;i++){
   c.fillStyle=i%2?'#bce2c92e':'#152e3836';c.fillRect(-300+rand()*155,-98+rand()*105,rand()*1.8,.11)
  }
  c.restore()
 }
 for(const r of d.walk){
  polygon(r,'#d4c5ac');c.strokeStyle='#fff2d8';c.lineWidth=.22;c.stroke()
  c.save();c.clip('evenodd');c.fillStyle='#776c552f'
  const xs=r[0].map(v=>v[0]),zs=r[0].map(v=>v[1])
  for(let x=Math.min(...xs);x<Math.max(...xs);x+=1.5)c.fillRect(x,-300,.13,600)
  for(let z=Math.min(...zs);z<Math.max(...zs);z+=1.5)c.fillRect(-300,z,600,.13)
  c.restore()
 }
 for(const [x,z,h,r] of d.trees){
  const g=c.createRadialGradient(x,z,0,x,z,r*1.2);g.addColorStop(0,'#192b1380');g.addColorStop(1,'#27381e00')
  c.fillStyle=g;c.fillRect(x-r*1.2,z-r*1.2,2.4*r,2.4*r)
 }
 for(const [i,[,r]] of d.buildings.entries()){
  c.save();c.shadowColor='#17232b77';c.shadowBlur=12
  polygon(d.ground[i]||r,d.buildings[i]===d.vacant?'#aa9d88':'#c7c1b6')
  c.restore()
 }
 const pixels2=c.getImageData(0,0,4096,4096)
 for(let i=0;i<pixels2.data.length;i+=4){
  const v=(rand()-.5)*14
  for(let j=0;j<3;j++)pixels2.data[i+j]+=v
 }
 c.putImageData(pixels2,0,0)
 const ground=new T.Mesh(new T.PlaneGeometry(600,600,120,120),groundMaterial(texture(c),d.roads,canvas,d.water))

 ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground)
 d.groundMesh=ground;d.roadTexture=ground.material.map
 const boxes=[]
 d.boxCount=()=>boxes.length;d.lenses=[]
 function box(x,y,z,w,h,l,color,angle=0){boxes.push([x,y,z,w,h,l,color,angle])}
 paving(scene,d,canvas,texture);vehicles(scene,box,d);park(box,d);await facades(scene,d,box,canvas,texture,renderer)
 await landmarks(scene,d,box,canvas,texture)
 // Only hide the replacement facades when the full original walls are visible.
 d.additions=scene.children.filter(obj=>!d.beforeDetails.has(obj))
 urban(scene,d,box);roofDetails(box,d)
 delete d.boxCount
 for(const [x,z] of [[-4.4,-123.2]]){
  // Entrance volumes and roof trim for exit 3
  box(x,1.6,z,5.9,3.2,26,0x344a4d,-.109)
  for(let j=-12;j<=12;j+=2){
   box(x-j*.109,2.25,z+j,6.14,2.3,.13,0xbebfba,-.109)
   box(x-j*.109,3.55,z+j,6.4,.13,.13,0xe3e1d9,-.109)
  }
  box(x,3.36,z,6.35,.25,26.4,0x84a2a8,-.109)
 }
 for(const [x,z,L] of [[-52,-25.6,15],[-15.8,-18,10.6]]){
  box(x,1.45,z,2.47,2.82,L,0x34474a,-.109)
  box(x,2.99,z,2.76,.26,L+.3,0x90a09e,-.109)
  for(let j=-L/2;j<=L/2;j+=1.48)box(x-j*.109,1.45,z+j,2.58,2.82,.095,0xd1d2cb,-.109)
 }
 if(d.station){
  const [height,[outline]]=d.station
  for(let i=0;i<7;i++)for(let j=-2;j<=2;j++){
   if(Math.abs(j)>1&&i<2)continue
   box(-102+i*5,height+.52,-17+j*4.6,2.6,.13,2.3,0x7f9797,-.109)
  }
  const roof=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)))
  const cover=new T.Mesh(new T.ExtrudeGeometry(roof,{depth:.46,bevelEnabled:false}),new T.MeshLambertMaterial({color:0xfffefa}))
  cover.rotation.x=-Math.PI/2;cover.position.y=height;cover.castShadow=cover.receiveShadow=true;scene.add(cover)
  for(const [x,z] of outline){
   box(x,height/2,z,.58,height,.58,0xf6f4ec)
   const u=-95-x,v=-17-z
   box(x+u/2,height+.57,z+v/2,Math.hypot(u,v),.22,.34,0xd1d7d4,-Math.atan2(v,u))
  }
  const sign=canvas(1024,160)
  sign.fillStyle='#1c4844';sign.fillRect(0,0,1024,160)
  sign.fillStyle='#cb3641';sign.fillRect(0,0,164,160);sign.fillStyle='white'
  sign.font='bold 80px sans-serif';sign.fillText('R9',26,109);sign.fillText('中央公園站',200,109)
  sign.font='46px sans-serif';sign.fillText('Central Park',672,100)
  for(const [x,z,rot] of [[-89,6.17,-.44],[-60,-20,1.57]]){
   const m=new T.Mesh(new T.PlaneGeometry(12,1.875),new T.MeshBasicMaterial({map:texture(sign)}))
   m.rotation.y=rot;m.position.set(x,height-.92,z);scene.add(m)
  }
 }
 const dummy=new T.Object3D(),color=new T.Color()
 const blocks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),boxes.length)
 boxes.forEach(([x,y,z,w,h,l,col,angle],i)=>{
  dummy.position.set(x,y,z);dummy.scale.set(w,h,l);dummy.rotation.set(0,angle,0);dummy.updateMatrix()
  blocks.setMatrixAt(i,dummy.matrix);blocks.setColorAt(i,color.setHex(col))
 })
 d.blocks=blocks
 blocks.castShadow=blocks.receiveShadow=true;scene.add(blocks)
 delete d.beforeDetails
 // Spatial batches allow Three.js to cull off-screen groves without changing crown detail.
 const foliage=sprays(canvas,texture)
 const species=['Indian Almond','Moreton Bay Fig','Sacred Fig']
 d.foliage=[]
 const tiles=new Map()
 for(const [x,z,h,r] of d.trees){
  const kind=Math.floor(rand()*species.length)
  const key=[kind,Math.floor(x/100),Math.floor(z/100)].join()
  if(!tiles.has(key))tiles.set(key,{kind,trees:[]})
  tiles.get(key).trees.push({x,z,h,r,angle:rand()*Math.PI*2,tint:rand(),width:.90+.2*rand()})
 }
 for(const [k,name] of species.entries()){
  const model=createMeshLOD(new ThreeJSTreeGen({species:name,seed:334+k,resolution:256}),.006)
  const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3())
  const trunk=model.children.find(part=>part.name!=='leaf')
  trunk.geometry.computeBoundingBox()
  const baseY=trunk.geometry.boundingBox.min.y
  for(const part of model.children){
   const leaf=part.name==='leaf'
   const mat=new T.MeshLambertMaterial({map:leaf?foliage:part.material.map,vertexColors:true,alphaTest:leaf?.29:0,side:T.DoubleSide,emissive:leaf?0x132309:0x000000})
   for(const {kind,trees} of tiles.values()){
    if(kind!==k)continue
    const m=new T.InstancedMesh(part.geometry,mat,trees.length)
    trees.forEach(({x,z,h,r,angle,tint,width},i)=>{
     dummy.rotation.set(0,angle,0)
     const span=kind===1?2.42:2.14
     dummy.scale.set(span*r*width/size.x,h/size.y,span*r/size.z)
     dummy.position.set(x,-baseY*h/size.y,z)
     dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)
     if(leaf)m.setColorAt(i,color.setRGB(1.15+.55*tint,1.24+.29*tint,1.03+.21*(1-tint)))
     else m.setColorAt(i,color.setRGB(.72,.54,.41))
    })
    m.userData.treeBase=baseY
    m.userData.isTrunk=!leaf
    d.foliage.push(m);m.name=name+' '+part.name
    m.computeBoundingSphere();m.castShadow=m.receiveShadow=true;scene.add(m)
   }
  }
 }
}

