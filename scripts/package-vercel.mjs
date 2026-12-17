// Run after npm run build. Only the browser's runtime files enter the deployment.
import {readFileSync,writeFileSync,mkdirSync,readdirSync,mkdtempSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {MeshoptEncoder} from 'meshoptimizer'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'

mkdirSync('output',{recursive:true})
const dir=mkdtempSync('output/kaohsiung-walk-')
const web=mkdtempSync(join(tmpdir(),'walk-web-'))
execFileSync(process.env.PYTHON||'python',['scripts/release_assets.py',web],{stdio:'inherit'})
// Encode the same reduced-precision display geometry for both loaders.
const model=JSON.parse(readFileSync(web+'/lod1.json'))
const streams=[]
model.count=0
for(const b of model.buildings)for(const [key,values] of Object.entries(b.meshes)){
 streams.push(Buffer.from(new Float32Array(values).buffer))
 b.meshes[key]=[model.count,values.length]
 model.count+=values.length
}
await MeshoptEncoder.ready
const header=Buffer.from(JSON.stringify(model)),prefix=Buffer.alloc(4)
prefix.writeUInt32LE(header.length)
const mesh=MeshoptEncoder.encodeVertexBuffer(Buffer.concat(streams),model.count/5,20)
writeFileSync(web+'/lod1.meshopt',Buffer.concat([prefix,header,mesh]))
const files=['index.html','sources.html','terrain.json','scene.json','pilot/exit2.jpg',
 'pilot/survey.json','vegetation.png',
 ...readdirSync('app/out/_next/static',{recursive:true,withFileTypes:true})
  .filter(entry=>entry.isFile()&&!entry.name.endsWith('.map'))
  .map(entry=>join(entry.parentPath,entry.name).replaceAll('\\','/').slice('app/out/'.length)),
 'lod1.meshopt','basis/basis_transcoder.js','basis/basis_transcoder.wasm','walls.ktx2','roofs.ktx2',
 'lod1.json','roofs.jpg','aerial.jpg','walls.jpg','tiles/preview.bin',...readdirSync(web+'/tiles').filter(f=>/^(-?\d+_-?\d+\.bin|index\.json)$/.test(f)).map(f=>'tiles/'+f)]
const manifest={}
for(const file of files){
 const derived=/^(sources\.html|pilot\/|lod1\.|aerial\.|tiles\/(?!preview\.bin$))/.test(file)
 const b=readFileSync((derived?web:'app/out')+'/'+file)
 const parts=[]
 mkdirSync(dirname(dir+'/'+file),{recursive:true})
 const step=b.length<2100000?b.length:1950000
 for(let j=0;j<b.length;j+=step){
  const name=b.length===step?file:file+'.part'+j
  writeFileSync(dir+'/'+name,b.subarray(j,j+step))
  parts.push(name)
 }
 manifest[file]={sha:createHash('sha256').update(b).digest('hex'),parts}
}
writeFileSync(dir+'/assemble.cjs',`const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path')
const manifest=${JSON.stringify(manifest)}
for(const [file,{sha,parts}] of Object.entries(manifest)){
 const data=Buffer.concat(parts.map(name=>fs.readFileSync(name)))
 if(crypto.createHash('sha256').update(data).digest('hex')!==sha)throw Error('Checksum mismatch: '+file)
 fs.mkdirSync(path.dirname('public/'+file),{recursive:true})
 fs.writeFileSync('public/'+file,data)
 console.log(file,data.length)
}`)
writeFileSync(dir+'/vercel.json',JSON.stringify({framework:null,installCommand:'',buildCommand:'node assemble.cjs',outputDirectory:'public'}))
console.log(dir)
