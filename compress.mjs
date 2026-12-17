import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer'
import assert from 'node:assert/strict'
const root='app/public/'
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
const meta=JSON.parse(readFileSync(root+'lod1.json'))
const streams=[]
let count=0
for(const b of meta.buildings)for(const [file,v] of Object.entries(b.meshes)){
 streams.push(new Float32Array(v));b.meshes[file]=[count,v.length];count+=v.length
}
const bytes=Buffer.concat(streams.map(s=>Buffer.from(s.buffer)))
const compressed=MeshoptEncoder.encodeVertexBuffer(bytes,count/5,20)
const verify=new Uint8Array(bytes.length)
MeshoptDecoder.decodeVertexBuffer(verify,count/5,20,compressed)
assert(bytes.equals(verify))
const header=Buffer.from(JSON.stringify({...meta,count}))
const prefix=Buffer.alloc(4);prefix.writeUInt32LE(header.length)
writeFileSync(root+'lod1.meshopt',Buffer.concat([prefix,header,compressed]))
console.log('mesh bytes',bytes.length,compressed.length)
mkdirSync(root+'basis',{recursive:true})
for(const ext of ['js','wasm'])copyFileSync(new URL(import.meta.resolve('three/addons/libs/basis/basis_transcoder.'+ext)),root+'basis/basis_transcoder.'+ext)
for(const name of ['walls','roofs']){
 execFileSync(process.env.BASISU||'node_modules/basisu/bin/win/x64/basisu.exe',['-ktx2','-mipmap','-y_flip','-q','180','-comp_level','1','-file',root+name+'.jpg','-output_file',root+name+'.ktx2'],{stdio:'pipe'})
 console.log(name,'encoded')
}
