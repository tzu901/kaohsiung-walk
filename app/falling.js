import * as T from 'three'
import {pavement} from './surface.js'

// One batch of folded leaf blades. Each descent begins on an actual canopy.
export function fallingLeaves(scene,d){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([
  0,0,-.105, -.041,.013,-.009, 0,-.009,0, .041,.013,-.009, 0,.018,.105
 ],3))
 geo.setIndex([0,1,2,2,1,4,0,2,3,2,4,3])
 geo.computeVertexNormals()
 const material=new T.MeshLambertMaterial({side:T.DoubleSide})
 const mesh=new T.InstancedMesh(geo,material,d.trees.length*8)
 mesh.frustumCulled=false
 mesh.name='Falling leaves'
 mesh.visible=false
 scene.add(mesh)
 const curb=pavement(d.walk),dummy=new T.Object3D()
 const palette=[0xcd902f,0x95a744,0xc7aa48,0xab672a,0x778c32].map(c=>new T.Color(c))
 const trees=d.trees.map(([x,z,h,r],i)=>{
  const blades=Array.from({length:8},(_,j)=>{
   const seed=(i*8+j)*2.399963
   const u=x+Math.cos(seed)*r*.82,v=z+Math.sin(seed)*r*.82
   const drop=h*(.51+.15*Math.sin(seed))
   const duration=drop/(.94+.25*Math.cos(seed)),drift=2.6+.8*Math.sin(seed)
   const a=seed+duration*2.7,px=u+drift+.48*Math.sin(a),pz=v+.7+.43*Math.cos(.83*a)
   const ground=d.terrain.grade(px,pz)+curb(px,pz)+.026
   return {u,v,seed,drop,drift,ground,period:duration+1.6,color:palette[(i+j)%palette.length]}
  })
  return {x,z,blades}
 })
 return (camera,time,enabled)=>{
  mesh.visible=enabled
  if(!enabled)return
  let n=0
  for(const {x,z,blades} of trees){
   if((camera.position.x-x)**2+(camera.position.z-z)**2>72**2)continue
   for(const {u,v,seed,drop,period,color,drift,ground} of blades){
    const t=(time+seed*period)%period
    const f=Math.min(1,t/(period-1.6)),fall=Math.min(t,period-1.6)
    const a=seed+fall*2.7
    const px=u+f*drift+.48*Math.sin(a)
    const pz=v+.7*f+.43*Math.cos(.83*a)
    dummy.position.set(px,ground+drop*(1-f),pz)
    const tilt=Math.min(1,(1-f)*10)
    dummy.rotation.set(tilt*.85*Math.sin(a),seed+fall*1.8,tilt*1.2*Math.cos(a),'YXZ')
    dummy.scale.setScalar(Math.min(1,(period-t)*2,t*3)*(1+.26*Math.cos(seed)))
    dummy.updateMatrix()
    mesh.setMatrixAt(n,dummy.matrix);mesh.setColorAt(n++,color)
   }
  }
  mesh.count=n
  if(n){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
 }
}
