import * as T from 'three'

export function terrain(data,ids){
 if(ids.length!==data.ids.length||ids.some((v,i)=>data.ids[i]!==v))throw Error('高程與建物編號不符，請重跑 terrain.py')
 const {size,step,smooth,dem}=data
 function sample(x,z,values=smooth){
  const X=T.MathUtils.clamp((x+300)/step,0,size-1),Z=T.MathUtils.clamp((z+300)/step,0,size-1)
  const a=Math.min(size-2,Math.floor(X)),b=Math.min(size-2,Math.floor(Z)),i=b*size+a
  return T.MathUtils.lerp(T.MathUtils.lerp(values[i],values[i+1],X-a),T.MathUtils.lerp(values[i+size],values[i+size+1],X-a),Z-b)
 }
 // Anchor the station to one datum; the underground hall remains level.
 const origin=sample(-31.07,111.1)
 function nodeHeight(x,z){
  const u=x+31.07+(z-111.1)*.109
  const blend=T.MathUtils.smoothstep(Math.max(Math.abs(u)-5,Math.abs(z-111.1)-16),0,10)
  return blend?(sample(x,z)-origin)*blend:0
 }
 // PlaneGeometry splits each 5 m square along the NE to SW diagonal.
 // Use its exact triangle plane under trunks, props and the walker.
 const nodes=Float64Array.from({length:121*121},(_,i)=>nodeHeight((i%121)*5-300,Math.floor(i/121)*5-300))
 function grade(x,z){
  const u=T.MathUtils.clamp((x+300)/5,0,120),v=T.MathUtils.clamp((z+300)/5,0,120)
  const a=Math.min(119,Math.floor(u)),b=Math.min(119,Math.floor(v))
  const i=a+121*b,s=u-a,t=v-b
  if(s+t<=1)return nodes[i]*(1-s-t)+nodes[i+1]*s+nodes[i+121]*t
  return nodes[i+122]*(s+t-1)+nodes[i+1]*(1-t)+nodes[i+121]*(1-s)
 }
 function adjust(i){
  return data.roofs[i]?.adjust||0
 }
 return {grade,adjust,dem:(x,z)=>sample(x,z,dem),data}
}

// Mesh vertices already carry local projected coordinates for LOD1 and paving.
// Small objects and trees use a single support elevation to avoid warping them.
export function placeOnTerrain(scene,grade){
 const m=new T.Matrix4(),p=new T.Vector3()
 scene.updateMatrixWorld(true)
 scene.traverse(obj=>{
  if(!obj.isMesh||obj.parent.name.startsWith('R9 •'))return
  if(obj.isInstancedMesh){
   for(let i=0;i<obj.count;i++){
    obj.getMatrixAt(i,m)
    m.elements[13]+=grade(m.elements[12],m.elements[14])
    if(obj.userData.isTrunk){
     const [x,z]=[m.elements[12],m.elements[14]]
     const error=Math.abs(m.elements[13]+m.elements[5]*obj.userData.treeBase-grade(x,z))
     if(!(error<.001))throw Error('樹木地面高程異常 '+x+','+z)
    }
    obj.setMatrixAt(i,m)
   }
   obj.instanceMatrix.needsUpdate=true
   obj.computeBoundingSphere()
  }else if(obj.userData.drape||obj.position.lengthSq()===0){
   const g=obj.geometry,attr=g.attributes.position
   const inv=obj.matrixWorld.clone().invert()
   for(let i=0;i<attr.count;i++){
    p.fromBufferAttribute(attr,i).applyMatrix4(obj.matrixWorld)
    p.y+=grade(p.x,p.z)
    p.applyMatrix4(inv)
    attr.setXYZ(i,p.x,p.y,p.z)
   }
   attr.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
  }else obj.position.y+=grade(obj.position.x,obj.position.z)
 })
}

