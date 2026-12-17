import {english} from './language.js'
import {Raycaster} from 'three'
import {locate} from './location.js'

const $=id=>document.getElementById(id)
export function inspectBuildings(el,camera,scene,d,enabled){
 const ray=new Raycaster()
 let start
 $('dismissFeature').onclick=()=>$('feature').close()
 el.addEventListener('pointerdown',e=>{
  start=enabled()&&e.button===0?[e.clientX,e.clientY]:null
 })
 el.addEventListener('click',e=>{
  if(document.querySelector('dialog[open]')||!enabled()||!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
  const rect=el.getBoundingClientRect()
  ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera)
  const hit=ray.intersectObjects(scene.children.filter(m=>m.userData.buildingIds).concat(d.raw.children,d.historic.children),false)[0]
  if(!hit)return
  const {object,face,point:{x,z}}=hit
  const index=object.userData.buildingIds[object.geometry.attributes.slice.getX(face.a)]
  const location=locate(x,z)
  if(!location)return
  const {lon,lat,village}=location
  const area=village?village.town+village.name:'無村里資料'
  const properties={id:d.ids[index],area,source:'KMZ LOD1',year:null,accuracy_m:null,height_m:d.buildings[index][0],
   dem_m:+d.terrain.dem(x,z).toFixed(2),lon:+lon.toFixed(7),lat:+lat.toFixed(7)}
  $('attributes').textContent=[properties.id+' · '+area,'建物高度 '+properties.height_m+' m　地面高程 '+properties.dem_m+' m',
   '東經 '+lon.toFixed(6)+'°　北緯 '+lat.toFixed(6)+'°'].join('\n')
  if(english())$('attributes').textContent=[properties.id+' · '+area,'Height '+properties.height_m+' m · DEM '+properties.dem_m+' m',lon.toFixed(6)+'° E · '+lat.toFixed(6)+'° N'].join('\n')
  if(d.exposure){
   const b=d.exposure.stats[index],num=x=>x==null?'—':x.toFixed(2)
   Object.assign(properties,b,{date:$('date').value,minute:+$('hour').value})
   const label=english()?['Roof','Exposed walls','No exposed surface']:['屋頂','外露立面','無外露面']
   $('attributes').textContent+='\n#'+b.building+' · '+properties.date+' '+$('time').textContent
   const cell=Math.floor(x+300)+600*Math.floor(z+300)
   const {grid,owner}=d.exposure
   if(Math.abs(face.normal.y)>.65&&owner[cell]===index){
    properties.cell_sun_hours=grid.sun_hours[cell]
    properties.cell_kwh_m2=grid.total_kwh_m2[cell]
    $('attributes').textContent+='\n'+(english()?'Roof cell':'屋頂格心')+' · 1 m² · '+num(properties.cell_sun_hours)+' h · '+num(properties.cell_kwh_m2)+' kWh/m²'
   }
   for(const [i,key] of ['roof','wall'].entries()){
    $('attributes').textContent+='\n'+label[i]+' · '+(b[key+'_m2']?
     num(b[key+'_m2'])+' m² · '+num(b[key+'_sun_hours'])+' h · '+num(b[key+'_total_kwh_m2'])+' kWh/m² · '+num(b[key+'_irradiance_w_m2'])+' W/m²':label[2])
   }
  }
  const feature={type:'Feature',geometry:{type:'Point',coordinates:[properties.lon,properties.lat]},properties}
  function save(ext,text){
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([text],{type:ext==='csv'?'text/csv':'application/geo+json'}))
   link.download=properties.id+'.'+ext;link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),20000)
  }
  $('geojson').onclick=()=>save('geojson',JSON.stringify(feature))
  $('csv').onclick=()=>save('csv','\uFEFF'+Object.keys(properties).join(',')+'\r\n'+Object.values(properties).join(','))
  $('feature').showModal()
 })
}
