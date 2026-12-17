import * as T from 'three'
import population from './population.js'
import {english} from './language.js'
import {planner} from './planner.js'

const $=id=>document.getElementById(id)
const colors=['#304888','#1884ad','#26baa3','#a6d77d','#ffda60','#fa883e','#c33942']
const density=['#ccece6','#75c8be','#299baf','#3f61a1','#602778']
function densityClass(x,z,k){
 const i=Math.floor((x+300)/100)+6*Math.floor((z+300)/100)
 return population.cells[i]?.[k]??-1
}
const bands=population.edges.map((end,i)=>((population.edges[i-1]||0)/1000)+'–'+end/1000).concat('≥'+population.edges.at(-1)/1000)
export function densityLabel(x,z){
 const select=$('metric'),k=['pop','day','night'].indexOf(select.value)
 if(k<0)return ''
 const band=bands[densityClass(x,z,k)]
 return select.selectedOptions[0].textContent+' · '+(k?'2020.11':'2025.12')+' · '+
  (band?band+(english()?' thousand/km²':' 千人/km²'):(english()?'No data':'無資料'))
}
export function layers(d,scene,redraw,navigation){
 const en=english(),select=$('metric'),legend=$('scaleKey')
 const metrics=[
  ['points','採樣點','Sample points'],
  ['sun_hours','日照時數','Sunlight','h',14],
  ['total_kwh_m2','日總輻射量','Daily energy','kWh/m²',8],
  ['irradiance_w_m2','當下輻照度','Irradiance','W/m²',1100],
  ['sky_view','天空可視率 SVF','Sky view factor','',1],
  ['hw_ratio','街谷高寬比 H/W','Canyon H/W','',3],
  ['coverage_50m','建築覆蓋率','Building cover','%',100],
  ['mean_height_m','平均建築高度','Mean height','m',60],
  ['height_sd_m','高度標準差','Height SD','m',30],
  ['volume_m3_m2','建築體積密度','Building volume','m³/m²',40],
  ['pop','人口密度','Population density'],
  ['day','日間信令模擬','Daytime signal'],
  ['night','夜間信令模擬','Nighttime signal']
 ]
 const groups=[
  ['採樣與查詢','Samples',0,1],
  ['日照與輻射 · 含建物','Solar · incl. buildings',1,4],
  ['都市型態','Urban form',4,10],
  ['人口與信令','Population & signals',10,13]
 ]
 for(const [zh,label,start,end] of groups){
  const group=document.createElement('optgroup')
  group.label=en?label:zh
  for(const [key,name,title] of metrics.slice(start,end))group.append(new Option(en?title:name,key))
  select.append(group)
 }
 if(en){
  select.ariaLabel='Analysis layer'
  $('method').querySelector('summary').textContent='Layer details'
  $('planTrip').textContent='Shade routes'
 }
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=600
 const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.magFilter=T.NearestFilter
 const wallPixels=new Uint8Array(5*d.buildings.length*4)
 const wallMap=new T.DataTexture(wallPixels,5,d.buildings.length)
 wallMap.colorSpace=T.SRGBColorSpace
 d.studyUniforms.wallMap.value=wallMap
 d.studyUniforms.roofMap.value=texture
 texture.minFilter=T.NearestFilter;texture.generateMipmaps=false
 const palette=colors.map(c=>[1,3,5].map(j=>parseInt(c.slice(j,j+2),16)))
 const geometry=new T.PlaneGeometry(600,600,120,120).rotateX(-Math.PI/2)
 const pos=geometry.attributes.position
 for(let i=0;i<pos.count;i++)pos.setY(i,d.terrain.grade(pos.getX(i),pos.getZ(i))+.12)
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.77,depthWrite:false,toneMapped:false}))
 mesh.visible=false;mesh.renderOrder=3;scene.add(mesh)
 const trip=planner(d,scene,redraw,navigation)
 let data
 function paint(){
  if(!data)return
  const {fine,surfaces,daylight}=data
  const [key,,,unit,max]=metrics[select.selectedIndex]
  const k=['pop','day','night'].indexOf(key)
  mesh.visible=key!=='points';legend.hidden=!mesh.visible
  ctx.clearRect(0,0,600,600)
  legend.replaceChildren()
  function item(color,title){
   const span=document.createElement('span')
   span.style.setProperty('--ink',color);span.textContent=title;legend.append(span)
  }
  d.studyUniforms.studyOn.value=mesh.visible&&key!=='hw_ratio'?2:0
  let note=en?'1 m clear-sky grid · 15 min. Ground at 1.5 m, exposed roofs and four wall orientations. Grey = unavailable.':'1 m 晴空估算 · 每 15 分鐘。含 1.5 m 地面、外露屋頂及四向立面。灰色為無資料。'
  if(k>=0){
   population.cells.forEach((cell,i)=>{
    ctx.fillStyle=density[cell[k]]||'#939a9d'
    ctx.fillRect(i%6*100,Math.floor(i/6)*100,100,100)
   })
   density.forEach((c,i)=>item(c,bands[i]))
   item('#939a9d',en?'No data':'無資料')
   const date=k?'2020.11':'2025.12'
   legend.prepend(date+(en?' · thousand/km²':' · 千人/km²'))
   note=en?'100 m area-weighted density classes. 2025 statistical zones. 2020 simulated signals matched by zone code. Boundary disagreement >10% masked.':'100 m 面積加權密度分級。2025 年最小統計區，2020 年信令模擬按代碼對接，跨年區界可能不同。區界差異逾 10% 留空。'
  }else if(mesh.visible){
   const limit=key==='sun_hours'?daylight||14:max
   const colorFor=value=>value==null||!Number.isFinite(value)?[147,154,157]:
    palette[Math.min(6,Math.max(0,Math.floor(value/limit*7)))]
   const pixels=ctx.createImageData(600,600)
   const solar=!!fine.walls[key]
   for(let i=0;i<surfaces.length;i++){
    let value
    if(fine.grid[key]){
     if(!solar&&!surfaces[i])continue
     value=fine.grid[key][i]
    }else{
     const block=Math.floor(i/30000)*12+Math.floor(i%600/50)
     value=fine.blocks[block][key]
     if(unit==='%')value*=100
    }
    pixels.data.set(colorFor(value),4*i);pixels.data[4*i+3]=255
   }
   ctx.putImageData(pixels,0,0)
   if(solar){
    for(const [id,s] of fine.stats.entries())for(let j=0;j<5;j++){
     const v=j===4?s['roof_'+key]:fine.area[id*4+j]?fine.walls[key][id*4+j]:null
     const start=4*(id*5+j)
     wallPixels.set(colorFor(v),start);wallPixels[start+3]=255
    }
    wallMap.needsUpdate=true;d.studyUniforms.studyOn.value=1
   }
   const ramp=document.createElement('div')
   ramp.style.background='linear-gradient(90deg,'+colors.join(',')+')'
   ramp.className='ramp'
   legend.append('0',ramp,limit+' '+unit)
   if(key==='sky_view')note=en?'96 sky rays · horizontal sky factor and vertical diffuse view factor (0–0.5).':'96 條天空射線 · 水平面天空可視率，立面為垂直面天空形態因子（0–0.5）。'
   if(key==='hw_ratio')note=en?'Mean opposing height / shortest facade gap. 18 axes, 60 m per side. Missing pairs in grey.':'兩側平均樓高除以最短立面間距。18 個方向，每側 60 m，缺少對向立面標灰。非實測路寬。'
   if(select.selectedIndex>=6)note=en?'Fixed 50 m cells. LOD1 statistics weighted by footprint area on a 1 m raster.':'50 m 固定網格，依 LOD1 建築占地面積加權，解析度 1 m。'
  }
  $('methodNote').textContent=note
  d.studyMap=mesh.visible?canvas:null
  d.routeVersion=(d.routeVersion||0)+1
  texture.needsUpdate=true
  redraw()
 }
 select.onchange=paint
 return {
  set(result){
   data=result;d.exposure=result.fine;select.disabled=false
   trip.set(result.net,result.rows[0])
   paint()
  },
  clear(){
   data=null;select.disabled=true;mesh.visible=false;legend.hidden=true
   d.exposure=null;d.studyUniforms.studyOn.value=0;d.studyMap=null;trip.clear();redraw()
  }
 }
}