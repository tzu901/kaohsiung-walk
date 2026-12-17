import {layers,densityLabel} from './layers.js'
import {sampleLayer,plotSeries} from './samples.js'
import {today} from './solar.js'
import {english} from './language.js'
import {locate} from './location.js'

function cellPolygon({x_m:x,z_m:z,grid_m:step}){
 const h=step/2
 const ring=[[-h,-h],[-h,h],[h,h],[h,-h],[-h,-h]].map(([dx,dz])=>{
  const {lon,lat}=locate(x+dx,z+dz)
  return [lon,lat]
 })
 return {type:'Polygon',coordinates:[ring]}
}

export function statistics(rows){
 const groups=new Map()
 for(const r of rows){
  if(!groups.has(r.village_code))groups.set(r.village_code,[])
  groups.get(r.village_code).push(r)
 }
 function summarize(points,total=false){
  const r=points[0],n=points.length
  const hours=points.map(p=>p.sun_hours)
  const shaded=r.shade==null?null:points.filter(p=>p.shade===1).length
  return {scope:total?'all':'village',town:total?'':r.town,village:total?'':r.village,
   village_code:total?'':r.village_code,date:r.date,minute:r.minute,grid_m:r.grid_m,
   samples:n,grid_area_m2:n*r.area_m2,shaded,lit:shaded==null?null:n-shaded,
   shade_pct:shaded==null?null:+(100*shaded/n).toFixed(2),
   mean_kwh_m2:points.reduce((s,p)=>s+p.total_kwh_m2,0)/n,
   mean_hours:+(hours.reduce((a,b)=>a+b,0)/n).toFixed(4),min_hours:Math.min(...hours),max_hours:Math.max(...hours)}
 }
 return rows.length?[summarize(rows,true),...Array.from(groups.values(),g=>summarize(g))]:[]
}

function table(id,labels,values){
 const el=document.getElementById(id)
 el.replaceChildren()
 const header=el.createTHead().insertRow()
 for(const label of labels){
  const th=document.createElement('th')
  th.scope='col';th.textContent=label;header.append(th)
 }
 const body=el.createTBody()
 for(const valuesRow of values){
  const tr=body.insertRow()
  for(const value of valuesRow)tr.insertCell().textContent=value??'—'
 }
}

function showSamples(rows,name,select){
 const $=id=>document.getElementById(id),en=english()
 const stats=statistics(rows)
 table('gridStats',en?['District / village','Points','Grid m²','Shade','Sun','Shade %','Mean h','Min h','Max h','Mean kWh/m²']:
  ['行政區／村里','點數','網格 m²','遮蔭點','日照點','遮蔭率','平均 h','最短 h','最長 h','平均 kWh/m²'],
  stats.map(r=>[r.scope==='all'?(en?'All':'全區'):(r.town+r.village||(en?'Unknown':'未判定')),
   r.samples,r.grid_area_m2,r.shaded,r.lit,r.shade_pct==null?'—':r.shade_pct.toFixed(1)+'%',
   r.mean_hours.toFixed(2),r.min_hours.toFixed(2),r.max_hours.toFixed(2),r.mean_kwh_m2.toFixed(3)]))
 let page=0
 const limit=25,last=Math.ceil(rows.length/limit)-1
 function render(){
  const batch=rows.slice(page*limit,(page+1)*limit)
  table('pointList',en?['Grid ID','District / village','Longitude','Latitude','Exposure','Sun h']:
   ['網格編號','行政區／村里','經度','緯度','當下狀態','日照 h'],
   batch.map(r=>[r.grid_id,r.town+r.village||'—',r.lon.toFixed(6),r.lat.toFixed(6),
    r.shade==null?'—':r.shade?(en?'Shade':'遮蔭'):(en?'Sun':'日照'),r.sun_hours.toFixed(2)]))
  Array.from($('pointList').tBodies[0].rows).forEach((tr,i)=>{
   const link=document.createElement('button')
   link.textContent=batch[i].grid_id
   link.onclick=()=>{$('research').close();select(batch[i])}
   tr.cells[0].replaceChildren(link)
  })
  $('pointList').parentElement.scrollTop=0
  $('pageCount').textContent=(page+1)+' / '+(last+1)
  $('prevPage').disabled=page===0;$('nextPage').disabled=page===last
 }
 $('points').open=false
 $('prevPage').onclick=()=>{page--;render()}
 $('nextPage').onclick=()=>{page++;render()}
 render()
 $('saveStats').onclick=()=>downloadRows(stats,'csv',name+'-stats')
 $('saveGrid').onclick=()=>downloadRows(rows,'geojson',name+'-grid',cellPolygon)
}

export function downloadRows(rows,type,name,geometry=r=>({type:'Point',coordinates:[r.lon,r.lat]})){
 const keys=Object.keys(rows[0])
 const quote=s=>'"'+String(s??'').replaceAll('"','""')+'"'
 const csv=[keys.join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\r\n')
 const blob=type==='csv'?new Blob(['\uFEFF'+csv],{type:'text/csv'}):new Blob([JSON.stringify({
  type:'FeatureCollection',features:rows.map(properties=>({type:'Feature',geometry:geometry(properties),properties}))
 })],{type:'application/geo+json'})
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob);link.download=name+'.'+type;link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),15000)
}
// Keep the full 360,000-cell export out of the UI's object graph.
async function saveFine(fine,name){
 const chunks=['\uFEFFx_m,z_m,building,sun_hours,total_kwh_m2,irradiance_w_m2,sky_view\r\n']
 const g=fine.grid
 for(let z=0;z<600;z++){
  let row=''
  for(let x=0;x<600;x++){
   const i=z*600+x
   row+=[x-299.5,z-299.5,fine.owner[i]+1,g.sun_hours[i],g.total_kwh_m2[i].toFixed(4),g.irradiance_w_m2[i].toFixed(2),g.sky_view[i].toFixed(4)].join(',')+'\r\n'
  }
  chunks.push(row)
  if(z%30===0)await new Promise(resolve=>setTimeout(resolve,0))
 }
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(chunks,{type:'text/csv'}));a.download=name+'.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),15000)
}
export function research(d,scene,camera,el,pause,redraw,eyeHeight,navigation){
 const $=id=>document.getElementById(id),en=english()
 const panel=$('research'),detail=$('sampleDetail'),hint=$('sampleHint')
 let job,active=false,selected,series,timer
 const lab=layers(d,scene,redraw,navigation)
 if(en)$('removeLine').textContent='Clear route'
 const layer=sampleLayer(scene,camera,el,d,redraw,select,eyeHeight)
 function select(r){
  if(!job)return
  selected=r;series=null;layer.mark(r.grid_id)
  $('sampleTitle').textContent='SAMPLE '+r.grid_id+' · '+r.town+r.village
  const time=String(Math.floor(r.minute/60)).padStart(2,'0')+':'+String(r.minute%60).padStart(2,'0')
  $('sampleLocation').textContent=r.lon.toFixed(6)+'° E · '+r.lat.toFixed(6)+'° N · 25 m²'
  $('sampleNumbers').textContent=r.date+' '+time+' UTC+8 · '+(r.shade==null?(en?'Night':'夜間'):r.shade?(en?'Shade':'遮蔭'):(en?'Sun':'直射'))+
   ' · '+r.irradiance_w_m2.toFixed(1)+' W/m²\n'+(en?'Daily energy ':'當日總輻射量 ')+r.total_kwh_m2.toFixed(3)+' kWh/m² · '+(en?'Sun ':'日照 ')+r.sun_hours.toFixed(2)+' h'+
   '\n'+(en?'Direct ':'直射 ')+r.direct_kwh_m2.toFixed(3)+(en?' · Diffuse ':' · 散射 ')+r.diffuse_kwh_m2.toFixed(3)+' kWh/m²'
  const num=v=>v==null?'—':v.toFixed(2)
  $('sampleNumbers').textContent+='\nSVF '+num(r.sky_view)+' · H/W '+num(r.hw_ratio)+(en?' · Gap ':' · 立面間距 ')+num(r.facade_gap_m)+' m'+
   (en?'\n50 m cover ':'\n50 m 建築覆蓋率 ')+num(r.coverage_50m*100)+'%'+(en?' · Mean height ':' · 均高 ')+num(r.mean_height_m)+' m'
  const density=densityLabel(r.x_m,r.z_m)
  if(density)$('sampleNumbers').textContent+='\n'+density
  $('modelNote').textContent=en?'Clear-sky horizontal estimates at 1.5 m, 15-minute steps. Haurwitz + Erbs, isotropic diffuse sky. No clouds, reflections or off-site shadows.':'晴空水平面估算，非實測。高度 1.5 m，間隔 15 分鐘。採 Haurwitz、Erbs 與均勻天空散射模型，未計雲量、反射或場景外遮擋。表中輻射量單位為 kWh/m²。'
  $('plotLabel').textContent=en?'Calculating…':'計算中…'
  for(const id of ['plot','seriesKey','seriesTable'])$(id).replaceChildren()
  $('saveSeries').disabled=true
  detail.showModal();detail.scrollTop=0
  job.postMessage({id:r.grid_id})
 }
 $('closeSample').onclick=()=>detail.close()
 $('interval').onchange=()=>{if(series)plotSeries(series,selected,table,downloadRows)}
 $('finish').onclick=()=>panel.close()
 $('overview').onclick=()=>panel.showModal()
 function clear(){
  clearTimeout(timer);job?.terminate();job=null;layer.hide();lab.clear()
  $('exports').hidden=true;$('overview').disabled=true
 }
 function stop(){
  if(!active)return
  active=false;clear();$("lab").hidden=true;hint.hidden=$('overview').hidden=true
  $('samples').classList.remove('on');$('samples').setAttribute('aria-pressed','false')
 }
 $('samples').onclick=()=>{
  if(active)return stop()
  pause();active=true;$("lab").hidden=false
  $('samples').classList.add('on');$('samples').setAttribute('aria-pressed','true')
  $('overview').hidden=hint.hidden=false
  calculate()
 }
 function refresh(){
  if(!active)return
  clear();hint.textContent=en?'Calculating…':'計算中…'
  timer=setTimeout(calculate,200)
 }
 for(const id of ['date','hour','trees'])$(id).addEventListener('input',refresh)
 $('play').addEventListener('click',stop)
 $('analyze').onclick=calculate
 function calculate(){
  clear()
  const date=$('date').value||today(),minute=+$('hour').value
  const time=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')
  $('summary').textContent=english()?'Calculating…':'計算中…';$('exports').hidden=true
  job=new Worker(new URL('./analysis.worker.js',import.meta.url),{type:'module'})
  hint.textContent=$('summary').textContent
  job.onerror=()=>{hint.textContent=$('summary').textContent=english()?'Analysis failed. Try again.':'分析失敗，請重試'}
  job.onmessage=({data})=>{
   if(data.id){
    if(data.id!==selected?.grid_id)return
    series=data;$('saveSeries').disabled=false;$('interval').onchange()
    return
   }
   const {rows,sun,daylight}=data
   $('overview').disabled=false
   if(!rows.length){
    hint.textContent=$('summary').textContent=english()?'No eligible samples':'沒有符合條件的採樣點'
    return
   }
   layer.set(rows);lab.set(data)
   const {stats}=data.fine
   const exposed=stats.filter(b=>b.roof_m2>0)
   const area=exposed.reduce((s,b)=>s+b.roof_m2,0)
   const mean=exposed.reduce((s,b)=>s+b.roof_m2*b.roof_total_kwh_m2,0)/area
   const wallArea=stats.reduce((s,b)=>s+b.wall_m2,0)
   const wallMean=stats.reduce((s,b)=>s+b.wall_m2*b.wall_total_kwh_m2,0)/wallArea
   $('buildingSummary').textContent=(en?'Exposed roofs ':'外露屋頂 ')+exposed.length+' / '+stats.length+
    ' · '+area.toLocaleString()+' m² · '+(en?'Mean ':'平均 ')+mean.toFixed(2)+' kWh/m²'+
    '\n'+(en?'Exposed walls ':'外露立面 ')+Math.round(wallArea).toLocaleString()+' m² · '+(en?'Mean ':'平均 ')+wallMean.toFixed(2)+' kWh/m²'
   $('saveBuildings').onclick=()=>downloadRows(stats.map(b=>({date,minute,...b})),'csv','buildings-'+date+'-'+minute)
   $('saveFine').onclick=()=>saveFine(data.fine,'surface-1m-'+date+'-'+minute)
   if(en){
    $('buildingLabel').textContent='Buildings & terrain'
    $('saveBuildings').textContent='Buildings CSV'
    $('saveFine').textContent='Ground & roofs 1 m CSV'
   }
   hint.textContent=rows.length+(en?' points · Tap a dot or building':' 點 · 點選圓點或建物')
   showSamples(rows,'surface-5m-'+date+'-'+minute,select)
   const avg=key=>rows.reduce((sum,r)=>sum+r[key],0)/rows.length
   const shade=sun.y>0?(avg('shade')*100).toFixed(1)+'%':'日落後或日出前'
   $('summary').textContent=[date+' '+time+' UTC+8 · '+rows.length+' 點',
    '遮蔭比例 '+shade,'平均直射日照 '+avg('sun_hours').toFixed(2)+' / '+daylight+' h',
    '太陽方位 '+sun.azimuth.toFixed(1)+'° · 高度 '+sun.altitude.toFixed(1)+'°',
    sun.y>0?'陰影方位 '+sun.shadow.toFixed(1)+'°':''].join('\n')
   if(english())$('summary').textContent=[date+' '+time+' UTC+8 · '+rows.length+' points',
    'Shade '+(sun.y>0?shade:'Sun below horizon'),'Mean sun '+avg('sun_hours').toFixed(2)+' / '+daylight+' h',
    'Azimuth '+sun.azimuth.toFixed(1)+'° · Altitude '+sun.altitude.toFixed(1)+'°'].join('\n')
   $('exports').hidden=false
   for(const ext of ['csv','geojson'])$('save'+ext).onclick=()=>downloadRows(rows,ext,'surface-5m-'+date+'-'+minute)
  }
  job.postMessage({date,minute,center:d.center,trees:$('trees').checked?d.trees:[],walk:d.walk,roads:d.roads,
   obstacles:d.obstacles,water:d.water,trunks:d.trees,buildings:d.buildings,heights:d.terrain.data,ids:d.ids})
 }
 return {get active(){return active}}
}
