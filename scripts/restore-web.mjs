import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {dirname} from 'node:path'
import {createHash} from 'node:crypto'

const files=JSON.parse(await readFile('config/web-assets.json','utf8'))
const data=JSON.parse(await readFile('config/web-config.json','utf8'))
const digest=b=>createHash('sha256').update(b).digest('hex')
async function restore(path,sha,load){
 let bytes
 try{bytes=await readFile(path)}catch(e){if(e.code!=='ENOENT')throw e}
 if(bytes){
  if(digest(bytes)!==sha)throw Error('Keeping existing file with different content: '+path)
  return
 }
 bytes=await load()
 if(digest(bytes)!==sha)throw Error('Unexpected public asset version: '+path)
 await mkdir(dirname(path),{recursive:true})
 await writeFile(path,bytes,{flag:'wx'})
}
for(const name of ['paths','villages','sumo']){
 const bytes=Buffer.from(JSON.stringify(data[name]))
 await restore('app/'+name+'.json',digest(bytes),()=>bytes)
}
const queue=Object.entries(files)
async function worker(){
 while(queue.length){
  const [name,sha]=queue.shift()
  if(!/^[\w.-]+(?:\/[\w.-]+)*$/.test(name)||name.includes('..'))throw Error('Invalid asset path')
  await restore('app/public/'+name,sha,async()=>{
   const response=await fetch('https://kaohsiung-walk.vercel.app/'+name,{redirect:'error'})
   if(!response.ok)throw Error(name+' HTTP '+response.status)
   return Buffer.from(await response.arrayBuffer())
  })
 }
}
await Promise.all(Array.from({length:4},worker))
console.log('Verified display assets:',Object.keys(files).length)
