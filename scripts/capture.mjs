// Run after npm run build. Export only rendered scene canvases, with a location manifest.
import {chromium} from 'playwright'
import {preview} from 'vite'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {route} from '../app/mobility.js'
import {locate} from '../app/location.js'
const {lanes}=JSON.parse(readFileSync('app/paths.json'))
const path=route(lanes[0]),spacing=Number(process.argv[2]||100)
if(!(spacing>=5&&spacing<=path.length))throw Error('Choose a spacing between 5 m and the length of Zhongshan Road')
const server=await preview({root:'app',preview:{host:'127.0.0.1',port:5195}})
const browser=await chromium.launch({channel:'msedge'})
try{
 const page=await browser.newPage({viewport:{width:1024,height:640},reducedMotion:'reduce'})
 await page.addInitScript(()=>localStorage.setItem('kh.tour.1','done'))
 const rows=[]
 mkdirSync('output/streets',{recursive:true})
 for(let s=5;s<path.length-5;s+=spacing){
  const p=path.at(s),v=path.at(s+1).sub(p),yaw=Math.atan2(-v.x,-v.y)
  const {lon,lat,village}=locate(p.x,p.y)
  const url=new URL(server.resolvedUrls.local[0])
  url.searchParams.set('view',[1,p.x,p.y,yaw,0,0,0].join(','))
  await page.goto(url.href)
  await page.waitForSelector('#load',{state:'detached',timeout:75000})
  const coords=await page.locator('#coords').innerText()
  if(!coords.includes(lon.toFixed(6))||!coords.includes(lat.toFixed(6)))continue
  const file='zhongshan-'+s+'.png'
  await page.waitForTimeout(1800)
  await page.addStyleTag({content:'body > :not(main){visibility:hidden!important}'})
  await page.screenshot({path:'output/streets/'+file})
  rows.push({file,lon,lat,yaw,village:village.name,source:'synthetic'})
  console.log(file)
 }
 writeFileSync('output/streets/views.json',JSON.stringify(rows,null,2))
 if(!rows.length)throw Error('All candidate locations blocked')
}finally{await browser.close();server.httpServer.close()}
