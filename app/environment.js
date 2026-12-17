import * as T from 'three'
import {fallingLeaves} from './falling.js'

// A single world-space light map keeps every pool visible without a light per pixel per lamp.
function streetLighting(d,lamps){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1200
 const ctx=canvas.getContext('2d')
 ctx.scale(2,2);ctx.translate(300,300)
 ctx.fillStyle='black';ctx.fillRect(-300,-300,600,600)
 ctx.globalCompositeOperation='lighter'
 for(const [x,y,z] of lamps){
  const radius=y>4?17:8
  const g=ctx.createRadialGradient(x,z,0,x,z,radius)
  g.addColorStop(0,'#ffcf8a');g.addColorStop(.4,'#916336');g.addColorStop(1,'black')
  ctx.fillStyle=g;ctx.fillRect(x-radius,z-radius,2*radius,2*radius)
 }
 const map=new T.CanvasTexture(canvas),point=new T.Vector3(),materials=[]
 map.channel=1
 for(const mesh of [d.groundMesh,d.pavingMesh]){
  mesh.updateWorldMatrix(true,false)
  const positions=mesh.geometry.attributes.position,uv=new Float32Array(positions.count*2)
  for(let i=0;i<positions.count;i++){
   point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld)
   uv[2*i]=.5+point.x/600;uv[2*i+1]=.5-point.z/600
  }
  mesh.geometry.setAttribute('uv1',new T.BufferAttribute(uv,2))
  for(const mat of [mesh.material].flat()){
   mat.lightMap=map;mat.lightMapIntensity=0;mat.needsUpdate=true
   materials.push(mat)
  }
 }
 return on=>{for(const mat of materials)mat.lightMapIntensity=on?3.2:0}
}

// Distant canopy clusters reuse the species batches and never replace nearby trunks.
export function environment(scene,d){
 const leaves=fallingLeaves(scene,d)
 const clock=d.groundMesh.material.userData.clock
 const simplified=new Map(),q=new T.Object3D()
 const groups=[]
 for(const tree of d.foliage){
  if(tree.userData.isTrunk)continue
  const mat=tree.material
  mat.onBeforeCompile=shader=>{
   shader.uniforms.wind=clock
   shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n transformed.x+=.012*position.y*sin(wind*1.6+position.y*2.+instanceMatrix[3].x);')
  }
  // Preserve the original crown silhouette and UVs. Keep one in three leaf cards.
  const source=tree.geometry
  if(!simplified.has(source)){
   const geometry=new T.BufferGeometry(),indices=[]
   for(const [name,attribute] of Object.entries(source.attributes))geometry.setAttribute(name,attribute)
   const n=source.index?.count??source.attributes.position.count
   for(let i=0;i<n;i+=18)for(let j=i;j<Math.min(i+6,n);j++)indices.push(source.index?source.index.getX(j):j)
   geometry.setIndex(indices)
   simplified.set(source,geometry)
  }
  const far=new T.InstancedMesh(simplified.get(source),mat,tree.count)
  far.instanceMatrix=tree.instanceMatrix
  far.instanceColor=tree.instanceColor
  far.receiveShadow=true;far.castShadow=true
  far.visible=false;scene.add(far);groups.push([tree,far])
 }
 const lamps=[]
 for(let z=-205;z<150;z+=26)for(const side of [-1,1]){
  const x=-34.6-z*.109+side*11.65-(side===1&&z>=97&&z<=125?3.5:0)
  lamps.push([x,7.32,z])
 }
 for(const f of d.fronts.filter(f=>f.name)){
  const [x,z]=f.a,[u,v]=f.b,len=Math.hypot(x-u,z-v)||1
  lamps.push([(x+u)/2-(v-z)/len,2.8,(z+v)/2+(u-x)/len])
 }
 const bulbs=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffe3aa}),lamps.length)
 lamps.forEach(([x,y,z],i)=>{q.scale.set(.72,.13,.39);q.rotation.y=0;q.position.set(x,y+d.terrain.grade(x,z),z);q.updateMatrix();bulbs.setMatrixAt(i,q.matrix)})
 scene.add(bulbs)
 const lights=Array.from({length:4},()=>{const light=new T.PointLight(0xffd698,0,19,1.65);scene.add(light);return light})
 const illuminate=streetLighting(d,lamps)
 const view=new T.Frustum(),projection=new T.Matrix4()
 const fixtures=lamps.map(([x,y,z])=>({
  sphere:new T.Sphere(new T.Vector3(x,y+d.terrain.grade(x,z)-.2,z),6),
  intensity:y>4?135:44
 }))
 return (camera,night,time,trees,buildings,animated)=>{
  leaves(camera,time,trees&&animated)
  const p=camera.position
  clock.value=time
  bulbs.visible=night&&buildings
  illuminate(bulbs.visible)
  if(bulbs.visible){
   camera.updateMatrixWorld()
   view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(const f of fixtures)f.score=p.distanceToSquared(f.sphere.center)+(view.intersectsSphere(f.sphere)?0:1e6)
   fixtures.sort((a,b)=>a.score-b.score)
  }
  lights.forEach((light,i)=>{
   light.position.copy(fixtures[i].sphere.center)
   light.intensity=bulbs.visible?fixtures[i].intensity:0
  })
  for(const t of d.foliage)t.visible=trees&&t.boundingSphere.distanceToPoint(p)<475
  for(const [tree,far] of groups){
   const distance=tree.boundingSphere.distanceToPoint(p)
   far.visible=trees&&distance>235&&distance<475
   tree.visible=trees&&distance<=235
  }
 }
}
