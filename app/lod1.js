import {readGeometry} from './assets.js'
import {bundle as download,progress,checked} from './runtime.js'
import {upperStoreys} from './frontage.js'
import * as T from 'three'

// Store each wall in a separate texture-array layer. UVs can repeat without
// sampling a neighbouring facade or bleeding at mip boundaries.
function materialFor(layers,study){
 const material=new T.MeshLambertMaterial({side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
  shader.uniforms.walls=layers
  Object.assign(shader.uniforms,study)
  shader.vertexShader='attribute float slice; varying vec3 uvw;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nuvw=vec3(uv.x,1.-uv.y,slice);')
  shader.vertexShader='attribute float studyRow; varying vec3 studyPos; varying vec3 studyNormal; varying float rowV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   studyPos=position;studyNormal=normal;rowV=studyRow;`)
  shader.fragmentShader=`uniform sampler2D roofMap,wallMap;
   uniform float studyOn;
   varying vec3 studyPos,studyNormal;
   varying float rowV;
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(studyOn>0.5){
    vec3 n=normalize(studyNormal);
    float side=abs(n.x)>abs(n.z)?(n.x>0.?0.:1.):(n.z>0.?2.:3.);
    vec4 tint=texture2D(wallMap,vec2((side+.5)/5.,rowV));
    if(abs(n.y)>.65||studyOn>1.5){
     vec4 roofColor=texture2D(roofMap,vec2(.5+studyPos.x/600.,.5-studyPos.z/600.));
     tint=roofColor.a>.5?roofColor:texture2D(wallMap,vec2(.9,rowV));
    }
    outgoingLight=mix(outgoingLight,tint.rgb,.86*tint.a);
   }
   #include <opaque_fragment>`)
  shader.fragmentShader='uniform highp sampler2DArray walls; varying vec3 uvw;\n'+shader.fragmentShader.replace('#include <map_fragment>',
   'diffuseColor *= texture(walls,uvw);')
 }
 return material
}

export async function originalWalls(scene,d){
 const [{buildings},bundle,offsets]=await Promise.all([
  readGeometry(),download(),checked('/tiles/index.json').then(r=>r.json())
 ])
 if(buildings.length!==d.ids.length||buildings.some(b=>b.id!==d.ids[b.i]))throw Error('LOD1 編號不符，請重跑 survey.py')
 const cells=new Map(),pages=[]
 d.studyUniforms={roofMap:{value:null},wallMap:{value:null},studyOn:{value:0}}
 d.historic=new T.Group();d.historic.visible=false;scene.add(d.historic)
 d.upper=new T.Group();scene.add(d.upper)
 d.raw=new T.Group();d.raw.visible=false;scene.add(d.raw)
 const corrected=[]
 let measured=true
 d.useRoofHeights=enabled=>{
  if(enabled===measured)return
  measured=enabled
  for(const [geo,delta] of corrected){
   const p=geo.attributes.position
   for(let j=0;j<delta.length;j++)p.setY(j,p.getY(j)+(enabled?1:-1)*delta[j])
   p.needsUpdate=true
   geo.computeBoundingBox();geo.computeBoundingSphere();geo.computeVertexNormals()
  }
 }
 for(const b of buildings){
  // The station entrance must remain open to the underground pedestrian model.
  if(d.originalOnly&&(b.id==='1NBVP4RE1H'||d.buildings[b.i]===d.station))continue
  const override=!d.native.has(b.i)||d.custom.has(b.i)
  const [x,z]=d.buildings[b.i][1][0][0]
  const key=[d.buildings[b.i]===d.vacant?"historic":override,Math.floor(x/60),Math.floor(z/60)].join()
  if(!cells.has(key))cells.set(key,[])
  const dh=override?0:d.terrain.adjust(b.i)
  for(const [file,stream] of Object.entries(b.meshes))
   cells.get(key).push([file,stream,dh,d.buildings[b.i][0],b.i])
  if(d.arcades.has(b.i)){
   const high='upper,'+key
   if(!cells.has(high))cells.set(high,[])
   for(const [file,stream] of Object.entries(b.meshes)){
    const clipped=upperStoreys(stream)
    if(clipped.length)cells.get(high).push([file,clipped,0,0,b.i])
   }
  }
 }
 for(const [key,cell] of cells)for(let i=0;i<cell.length;i+=48){
  const positions=[],uv=[],slices=[],files=[],delta=[],buildingIds=[]
  for(const [file,stream,dh,h,index] of cell.slice(i,i+48)){
   buildingIds.push(index)
   const layer=files.push(file)-1
   for(let j=0;j<stream.length;j+=5){
    const dy=dh?dh*Math.max(0,stream[j+1]-3.64)/Math.max(.01,h-3.64):0
    delta.push(dy)
    positions.push(stream[j],stream[j+1]+dy,stream[j+2])
    uv.push(stream[j+3],stream[j+4]);slices.push(layer)
   }
  }
  const geo=new T.BufferGeometry(),layers={value:null}
  for(const [name,values,n] of [['position',positions,3],['uv',uv,2],['slice',slices,1]])
   geo.setAttribute(name,new T.Float32BufferAttribute(values,n))
  if(delta.some(Boolean))corrected.push([geo,new Float32Array(delta)])
  geo.computeVertexNormals();geo.computeBoundingBox()
  geo.setAttribute('studyRow',new T.Float32BufferAttribute(slices.map(s=>(buildingIds[s]+.5)/d.buildings.length),1))
  const mesh=new T.Mesh(geo,materialFor(layers,d.studyUniforms))
  mesh.userData.buildingIds=buildingIds;mesh.userData.layer="building"
  mesh.castShadow=mesh.receiveShadow=true
  if(key.startsWith('historic,'))d.historic.add(mesh)
  else if(key.startsWith('true,'))d.raw.add(mesh)
  else if(key.startsWith('upper,'))d.upper.add(mesh)
  else scene.add(mesh)
  pages.push({files,layers,bounds:geo.boundingBox})
 }

 const cache=new Map()
 async function tile(id){
  if(cache.has(id)){
   const hit=cache.get(id);cache.delete(id);cache.set(id,hit);return hit
  }
  const pack=await (await checked('/tiles/'+id+'.bin')).blob()
  cache.set(id,pack)
  if(cache.size>8)cache.delete(cache.keys().next().value)
  return pack
 }
 async function decode(page,width){
  const height=width/2,stride=width*height*4
  const pixels=new Uint8Array(stride*page.files.length)
  const ctx=new OffscreenCanvas(width,height).getContext('2d',{willReadFrequently:true})
  for(let i=0;i<page.files.length;i++){
   const [a,b,id,u,v]=offsets[page.files[i]]
   const jpeg=width===128?bundle.slice(a,b,'image/jpeg'):(await tile(id)).slice(u,v,'image/jpeg')
   const bitmap=await createImageBitmap(jpeg,{resizeWidth:width,resizeHeight:height,resizeQuality:'high'})
   ctx.drawImage(bitmap,0,0);bitmap.close()
   pixels.set(ctx.getImageData(0,0,width,height).data,i*stride)
  }
  const map=new T.DataArrayTexture(pixels,width,height,page.files.length)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.anisotropy=width>128?12:4;map.generateMipmaps=true;map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
  return map
 }
 const queue=pages.slice()
 let completed=0
 await Promise.all(Array.from({length:6},async()=>{
  while(queue.length){
   const p=queue.pop()
   p.low=p.layers.value=await decode(p,128)
   progress(65+20*(++completed/pages.length),'解碼建物立面')
  }
 }))
 // Keep the original JPEGs compressed until their block is close to the camera.
 let disposed=false
 d.disposeWalls=()=>{
  disposed=true;cache.clear()
  for(const page of pages){
   if(page.layers.value!==page.low)page.layers.value.dispose()
   page.low.dispose()
  }
 }
 let loading=false,last=new T.Vector3(Infinity,0,0)
 d.detail=(camera,redraw)=>{
  const point=camera.position
  if(disposed||loading||last.distanceTo(point)<6)return
  last.copy(point)
  for(const p of pages)p.distance=p.bounds.distanceToPoint(point)
  pages.sort((a,b)=>a.distance-b.distance)
  let budget=220
  for(const p of pages){
   p.near=p.distance<85&&budget>=p.files.length
   if(p.near)budget-=p.files.length
   else if(p.layers.value!==p.low){p.layers.value.dispose();p.layers.value=p.low}
  }
  const next=pages.find(p=>p.near&&!p.failed&&p.layers.value===p.low)
  if(!next)return
  loading=true
  decode(next,512).then(map=>{
   if(disposed||next.bounds.distanceToPoint(camera.position)>85)map.dispose()
   else next.layers.value=map
  }).catch(e=>{next.failed=true;console.warn(e)})
   .finally(()=>{loading=false;last.x=Infinity;redraw()})
 }
}
