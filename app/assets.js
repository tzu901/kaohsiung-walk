import * as T from 'three'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js'
import {checked} from './runtime.js'

export async function readGeometry(){
 try{
  const buffer=await (await checked('/lod1.meshopt')).arrayBuffer()
  const length=new DataView(buffer).getUint32(0,true)
  const data=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)))
  const vertices=new Float32Array(data.count)
  await MeshoptDecoder.ready
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(vertices.buffer),vertices.length/5,20,new Uint8Array(buffer,4+length))
  for(const b of data.buildings)for(const [file,[i,n]] of Object.entries(b.meshes))b.meshes[file]=vertices.subarray(i,i+n)
  return data
 }catch(e){console.warn('Meshopt fallback',e);return (await checked('/lod1.json')).json()}
}

export async function surfaces(renderer){
 const jpg=new T.TextureLoader()
 const loader=new KTX2Loader().setTranscoderPath('/basis/').setWorkerLimit(2).detectSupport(renderer)
 try{
  return await Promise.all(['walls','roofs'].map(async n=>{
   try{return await loader.loadAsync('/'+n+'.ktx2')}
   catch(e){console.warn('KTX2 fallback',e);return jpg.loadAsync('/'+n+'.jpg')}
  }))
 }finally{loader.dispose()}
}

// Shared ceramic wall detail. Keep source imagery as the color channel.
export function relief(map){
 const n=256,values=new Uint8Array(n*n*4)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=i%32,y=j%16,edge=x===0||y===0
  values.set([x===1?155:x===31?101:128,y===1?156:y===15?100:128,255,255],(j*n+i)*4)
 }
 const normal=new T.DataTexture(values,n,n)
 normal.wrapS=normal.wrapT=T.RepeatWrapping;normal.repeat.set(80,144);normal.needsUpdate=true
 const rough=normal.clone()
 const pixels=values.slice()
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)pixels[4*(j*n+i)+1]=i%32&&j%16?176:242
 rough.source=new T.TextureSource({data:pixels,width:n,height:n});rough.needsUpdate=true
 return new T.MeshStandardMaterial({map,normalMap:normal,roughnessMap:rough,side:T.DoubleSide})
}
