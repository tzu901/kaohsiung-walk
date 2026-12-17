// Horizontal surfaces on a 1 m grid. Sweep parallel sun rays from the
// illuminated boundary. Each scan line carries the highest projected obstacle.
export function exposure({ground,roof,owner,bottom,top,count,sky,day,sun}){
 const n=ground.length,cols=600
 const field=size=>Object.fromEntries(['sun_hours','total_kwh_m2','irradiance_w_m2','sky_view'].map(k=>[k,new Float32Array(size)]))
 const grid=field(n),walls=field(count*4),area=new Float32Array(count*4)
 const height=Float32Array.from(ground,(g,i)=>g+roof[i])
 // Exposed vertical strips, in east, west, south and north order.
 const strips=[]
 for(let i=0;i<n;i++)if(roof[i]){
  for(const [side,j] of [i+1,i-1,i+cols,i-cols].entries()){
   if(j<0||j>=n||Math.abs(j%cols-i%cols)>1||owner[j]===owner[i])continue
   const low=Math.max(ground[i],height[j]),high=height[i]
   if(high<=low)continue
   const slot=4*owner[i]+side
   area[slot]+=high-low
   strips.push({i,slot,side,low,high})
  }
 }
 const shadow=new Float32Array(n),crown=new Float32Array(n),base=new Float32Array(n)
 const horizon=new Float32Array(1800),tops=horizon.slice(),bases=horizon.slice()
 const diffuse=day.reduce((s,r)=>s+r.diffuse/4000,0)
 function sweep(r,mode){
  if(r.y<=0)return
  const majorX=Math.abs(r.x)>Math.abs(r.z),major=majorX?r.x:r.z,minor=majorX?r.z:r.x
  const rise=r.y/Math.max(1e-8,Math.abs(major)),drift=minor/Math.max(1e-8,Math.abs(major))
  horizon.fill(-Infinity);tops.fill(-Infinity);bases.fill(Infinity)
  for(let step=0;step<cols;step++){
   const k=major>0?599-step:step,offset=600+Math.round(step*drift)
   for(let b=0;b<cols;b++){
    const i=majorX?600*b+k:600*k+b,line=b+offset
    const h=horizon[line]-rise,hi=tops[line]-rise,lo=bases[line]-rise
    shadow[i]=h;base[i]=lo;crown[i]=hi
    horizon[line]=Math.max(h,height[i])
    // Crown envelope is independent of opaque buildings so rays can pass below trees.
    if(top[i]){
     const a=ground[i]+bottom[i],c=ground[i]+top[i]
     tops[line]=Math.max(hi,c);bases[line]=hi>=a?Math.min(lo,a):a
    }else{tops[line]=hi;bases[line]=lo}
    const y=height[i]+(roof[i] ? .1 : 1.5)
    if(y<=h||y>=lo&&y<=hi||y>=ground[i]+bottom[i]&&y<=ground[i]+top[i])continue
    if(mode===0)grid.sky_view[i]+=1/sky.length
    if(mode===1){grid.sun_hours[i]+=.25;grid.total_kwh_m2[i]+=r.direct/4000}
    if(mode===2)grid.irradiance_w_m2[i]=r.direct
   }
  }
  const normals=[r.x,-r.x,r.z,-r.z]
  for(const {i,slot,side,low,high} of strips){
   if(normals[side]<=0)continue
   const start=Math.max(low,shadow[i])
   if(start>=high)continue
   const trees=Math.max(0,Math.min(high,crown[i])-Math.max(start,base[i]))
   const lit=(high-start-trees)/area[slot],incidence=normals[side]/r.y
   if(mode===0)walls.sky_view[slot]+=lit*incidence/sky.length
   if(mode===1){walls.sun_hours[slot]+=.25*lit;walls.total_kwh_m2[slot]+=lit*incidence*r.direct/4000}
   if(mode===2)walls.irradiance_w_m2[slot]+=lit*incidence*r.direct
  }
 }
 for(const r of sky)sweep(r,0)
 for(const r of day)sweep(r,1)
 sweep(sun,2)
 for(const field of [grid,walls])for(let i=0;i<field.sky_view.length;i++){
  const f=field.sky_view[i]=Math.min(field===walls ? .5 : 1,field.sky_view[i])
  field.total_kwh_m2[i]+=f*diffuse
  field.irradiance_w_m2[i]+=f*sun.diffuse
 }
 const stats=Array.from({length:count},(_,i)=>({building:i+1,roof_m2:0,wall_m2:0}))
 for(const [key,values] of Object.entries(grid)){
  const sums=new Float64Array(count)
  for(let i=0;i<n;i++)if(roof[i]){
   if(key==='sun_hours')stats[owner[i]].roof_m2++
   sums[owner[i]]+=values[i]
  }
  for(const [id,s] of stats.entries()){
   let total=0,w=0
   for(let j=id*4;j<id*4+4;j++){total+=walls[key][j]*area[j];w+=area[j]}
   s.wall_m2=w
   s['roof_'+key]=s.roof_m2?sums[id]/s.roof_m2:null
   s['wall_'+key]=w?total/w:null
  }
 }
 return {grid,walls,area,stats,owner}
}
