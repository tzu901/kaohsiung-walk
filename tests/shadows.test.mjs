import {preview} from 'vite'
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
const server=await preview({root:'app',preview:{host:'127.0.0.1',port:5198}})
const browser=await chromium.launch({channel:'msedge'})
try{
 const page=await browser.newPage({viewport:{width:860,height:550},reducedMotion:'reduce'})
 await page.addInitScript(()=>localStorage.setItem('kh.tour.1','done'))
 await page.goto(server.resolvedUrls.local[0])
 await page.waitForSelector('#load',{state:'detached',timeout:65000})
 await page.addStyleTag({content:'body>:not(main){visibility:hidden!important}'})
 const results=[]
 for(const site of ['6','2','7']){
  await page.selectOption('#place',site,{force:true})
  await page.waitForTimeout(5000)
  for(const hour of [7,10,12,15,17]){
   const draw=async()=>{await page.locator('#hour').evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input'))},hour*60);await page.waitForTimeout(450)}
   await draw()
   const a=await page.screenshot({path:'output/playwright/sun-'+site+'-'+hour+'.png'})
   await draw()
   const b=await page.screenshot({path:'output/playwright/repeat-'+site+'-'+hour+'.png'})
   results.push({site,hour,identical:a.equals(b)})
  }
 }
 console.log(results.filter(r=>r.identical).length,'of',results.length)
 writeFileSync('output/shadow-stable.json',JSON.stringify(results,null,2))
}finally{await browser.close();server.httpServer.close()}
