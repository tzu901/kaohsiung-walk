import * as T from 'three'
import {fallingLeaves} from './falling.js'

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
 const dist=(p,x,z)=>(p.x-x)**2+(p.z-z)**2
 return (camera,night,time,trees,buildings,animated)=>{
  leaves(camera,time,trees&&animated)
  const p=camera.position
  clock.value=time
  bulbs.visible=night&&buildings
  if(bulbs.visible)lamps.sort(([x,,z],[a,,b])=>dist(p,x,z)-dist(p,a,b))
  lights.forEach((light,i)=>{
   const [x,y,z]=lamps[i]
   light.position.set(x,y+d.terrain.grade(x,z)-.2,z)
   light.intensity=bulbs.visible?(y>4?112:36):0
  })
  for(const t of d.foliage)t.visible=trees&&t.boundingSphere.distanceToPoint(p)<475
  for(const [tree,far] of groups){
   const distance=tree.boundingSphere.distanceToPoint(p)
   far.visible=trees&&distance>235&&distance<475
   tree.visible=trees&&distance<=235
  }
 }
}
