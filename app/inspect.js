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
  if(!enabled()||!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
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
