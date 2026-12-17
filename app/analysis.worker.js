import {exposure} from './exposure.js'
import {network} from './walknet.js'
import {solar} from './solar.js'
import {locate,contains} from './location.js'
import {terrain} from './terrain.js'

// Haurwitz clear sky, Erbs diffuse fraction. All components are horizontal.
export function sunshine(date,minute,center){
 const ray=solar(date,minute,center)
 if(ray.y<=0)return {...ray,direct:0,diffuse:0}
 const n=(Date.parse(date)-Date.parse(date.slice(0,4)+'-01-01'))/86400000+1
 const extraterrestrial=1361*(1+.033*Math.cos(2*Math.PI*n/365))
 const ghi=1098*ray.y*Math.exp(-.059/ray.y)
 const k=ghi/(extraterrestrial*ray.y)
 const f=k<=.22?1-.09*k:k<=.8?.9511-.1604*k+4.388*k*k-16.638*k**3+12.336*k**4:.165
 return {...ray,direct:ghi*(1-f),diffuse:ghi*f}
}
function rays(date,center){
 return Array.from({length:96},(_,i)=>({...sunshine(date,7.5+i*15,center),hour:i>>2})).filter(r=>r.y>0)
}
// Equal projected solid angle samples for isotropic diffuse sky.
const sky=Array.from({length:96},(_,i)=>{
 const y=Math.sqrt((i+.5)/96),r=Math.sqrt(1-y*y),angle=i*2.39996323
 return {x:r*Math.cos(angle),y,z:r*Math.sin(angle)}
})
export function analyze(data,send){

 const {date,minute,center,trees,walk,roads,buildings,heights,ids}=data
 const {grade}=terrain(heights,ids)
 const size=600*600,ground=new Float32Array(size),roof=new Float32Array(size)
 const bottom=new Float32Array(size).fill(Infinity),top=new Float32Array(size)
 const index=(x,z)=>Math.floor(x+300)+600*Math.floor(z+300)
 for(let i=0;i<size;i++)ground[i]=grade(i%600-299.5,Math.floor(i/600)-299.5)
 function scan(rings,step,visit){
  const xs=rings[0].map(v=>v[0]),zs=rings[0].map(v=>v[1])
  const x0=Math.max(-300,Math.floor(Math.min(...xs)/step)*step)+step/2
  const z0=Math.max(-300,Math.floor(Math.min(...zs)/step)*step)+step/2
  const right=Math.min(300,Math.max(...xs)),end=Math.min(300,Math.max(...zs))
  for(let z=z0;z<end;z+=step)for(let x=x0;x<right;x+=step)if(contains(rings,x,z))visit(x,z,index(x,z))
 }
 const owner=new Int16Array(size).fill(-1)
 buildings.forEach(([h,r],id)=>scan(r,1,(x,z,i)=>{
  if(h>roof[i]){roof[i]=h;owner[i]=id}
 }))
 for(const [x,z,h,r] of trees){
  for(let a=Math.floor(x-r)+.5;a<=x+r;a++)for(let b=Math.floor(z-r)+.5;b<=z+r;b++){
   const f=1-((x-a)**2+(z-b)**2)/(r*r)
   if(f<0||Math.abs(a)>=300||Math.abs(b)>=300)continue
   const i=index(a,b),half=.31*h*Math.sqrt(f)
   bottom[i]=Math.min(bottom[i],.69*h-half);top[i]=Math.max(top[i],.69*h+half)
  }
 }
 // 50 m fixed cells. Height statistics are footprint-area weighted.
 const blocks=Array.from({length:144},()=>({n:0,sum:0,sq:0}))
 const block=(x,z)=>Math.floor((x+300)/50)+12*Math.floor((z+300)/50)
 for(let i=0;i<size;i++)if(roof[i]){
  const b=blocks[block(i%600-299.5,Math.floor(i/600)-299.5)]
  b.n++;b.sum+=roof[i];b.sq+=roof[i]**2
 }
 // Shortest opposed facade section over 18 orientations. Missing sides
 // are unknown, not a zero H/W. Heights refer to local ground.
 function form(x,z){
  const b=blocks[block(x,z)],mean=b.n?b.sum/b.n:null
  function hit(dx,dz){
   for(let t=1;t<=60;t++){
    const a=x+t*dx,c=z+t*dz
    if(Math.max(Math.abs(a),Math.abs(c))>=300)break
    const h=roof[index(a,c)]
    if(h)return [t-.5,h]
   }
  }
  let width=null,ratio=null
  for(let j=0;j<18;j++){
   const a=j*Math.PI/18,dx=Math.cos(a),dz=Math.sin(a)
   const left=hit(dx,dz),right=hit(-dx,-dz)
   if(!left||!right)continue
   const w=left[0]+right[0]
   if(width==null||w<width){width=w;ratio=(left[1]+right[1])/(2*w)}
  }
  return {hw_ratio:ratio,facade_gap_m:width,coverage_50m:b.n/2500,mean_height_m:mean,
   height_sd_m:b.n?Math.sqrt(Math.max(0,b.sq/b.n-mean**2)):null,volume_m3_m2:b.sum/2500}
 }
 const sun=sunshine(date,minute,center)
 const day=rays(date,center)
 const step=5,seen=new Set(),rows=[]
 function shaded(x,z,height,ray){
  if(ray.y<=0)return null
  const range=Math.min(480,155/ray.y)
  for(let t=0;t<range;t+=.8){
   const a=x+ray.x*t,b=z+ray.z*t
   if(Math.abs(a)>=300||Math.abs(b)>=300)break
   const i=index(a,b),y=height+t*ray.y-ground[i]
   if(y<=roof[i]||y>=bottom[i]&&y<=top[i])return 1
  }
  return 0
 }
 function bins(n){
  return Array.from({length:n},(_,i)=>({period:i,sun_hours:0,direct_kwh_m2:0,diffuse_kwh_m2:0,total_kwh_m2:0}))
 }
 function accumulate(bin,ray,blocked,svf){
  bin.sun_hours+=blocked?0:.25
  bin.direct_kwh_m2+=blocked?0:ray.direct/4000
  bin.diffuse_kwh_m2+=ray.diffuse*svf/4000
  bin.total_kwh_m2=bin.direct_kwh_m2+bin.diffuse_kwh_m2
 }
 for(const [surface,regions] of [['sidewalk',walk],['road',roads]])for(const rings of regions)scan(rings,step,(x,z,i)=>{
  if(seen.has(i)||roof[i]>0)return
  seen.add(i)
  const height=ground[i]+1.5
  const {lat,lon,village}=locate(x,z)
  const svf=sky.reduce((s,r)=>s+1-shaded(x,z,height,r),0)/sky.length
  const [daily]=bins(1)
  for(const r of day)accumulate(daily,r,shaded(x,z,height,r),svf)
  const shade=shaded(x,z,height,sun)
  const col=Math.floor((x+300)/step),row=Math.floor((z+300)/step)
  rows.push({...form(x,z),surface,grid_id:row*(600/step)+col+1,grid_m:step,area_m2:step*step,x_m:x,z_m:z,
   lon,lat,town:village?.town??'',village:village?.name??'',village_code:village?.code??'',date,minute,shade,
   sun_hours:daily.sun_hours,sky_view:svf,direct_kwh_m2:daily.direct_kwh_m2,diffuse_kwh_m2:daily.diffuse_kwh_m2,
   total_kwh_m2:daily.total_kwh_m2,irradiance_w_m2:(shade?0:sun.direct)+svf*sun.diffuse,edge_m:300-Math.max(Math.abs(x),Math.abs(z))})
 })
 rows.sort((a,b)=>a.grid_id-b.grid_id)
 const surfaces=new Uint8Array(size)
 for(const r of [...walk,...roads])scan(r,1,(x,z,i)=>{if(!roof[i])surfaces[i]=1})
 const net=network({...data,trees:data.trunks||trees},scan,roof,(x,z,i)=>shaded(x,z,ground[i]+1.5,sun))
 const fine=exposure({ground,roof,owner,bottom,top,count:buildings.length,sky,day,sun})
 // At the original 5 m probes retain the detailed ray-traced time
 // series totals, including the same crown and horizon treatment.
 for(const r of rows){
  const i=index(r.x_m,r.z_m)
  for(const key of Object.keys(fine.grid))fine.grid[key][i]=r[key]
 }
 fine.grid.hw_ratio=new Float32Array(size).fill(NaN)
 for(let i=0;i<size;i++)if(surfaces[i]){
  fine.grid.hw_ratio[i]=form(i%600-299.5,Math.floor(i/600)-299.5).hw_ratio??NaN
 }
 fine.blocks=blocks.map(({n,sum,sq})=>({
  coverage_50m:n/2500,mean_height_m:n?sum/n:null,
  height_sd_m:n?Math.sqrt(Math.max(0,sq/n-(sum/n)**2)):null,volume_m3_m2:sum/2500
 }))
 send({rows,sun,net,surfaces,fine,daylight:day.length*.25})
 let annual
 return id=>{
  const point=rows.find(r=>r.grid_id===id)
  if(!point)return
  const {x_m:x,z_m:z,sky_view:svf}=point,height=ground[index(x,z)]+1.5
  const hour=bins(24),month=bins(12),year=Number(date.slice(0,4))
  for(const ray of day)accumulate(hour[ray.hour],ray,shaded(x,z,height,ray),svf)
  if(!annual){
   annual=month.map(({period:m})=>{
    const days=new Date(Date.UTC(year,m+1,0)).getUTCDate()
    return Array.from({length:days},(_,i)=>rays(new Date(Date.UTC(year,m,i+1)).toISOString().slice(0,10),center)).flat()
   })
  }
  annual.forEach((list,m)=>{
   month[m].period=m+1
   for(const ray of list)accumulate(month[m],ray,shaded(x,z,height,ray),svf)
  })
  send({id,hour,month})
 }
}
if(typeof self!=='undefined'){
 let detail
 self.onmessage=({data})=>{
  if(data.id)detail?.(data.id)
  else detail=analyze(data,result=>self.postMessage(result))
 }
}
