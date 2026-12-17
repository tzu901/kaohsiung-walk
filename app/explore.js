import {english} from './language.js'
import {contains} from './location.js'
import {stationCoords} from './elevation.js'

export function explore(d,routes,mode,current,restore,blocked){
 const $=id=>document.getElementById(id)
 $('share').onclick=async()=>{
  const url=new URL(location.href)
  url.searchParams.set('view',current().map(n=>+n.toFixed(5)).join(','))
  url.searchParams.set('date',$('date').value);url.searchParams.set('minute',$('hour').value)
  try{await navigator.clipboard.writeText(url.href);$('notice').textContent=english()?'Link copied':'已複製連結'}
  catch{$('notice').textContent=url.href}
 }
 const params=new URLSearchParams(location.search)
 const view=params.get('view')?.split(',').map(Number)
 if(!view||!view.every(Number.isFinite))return
 const [walk,x,z,a,b,c,inside]=view
 if(Math.max(Math.abs(x),Math.abs(z))>295)return
 if(walk===1&&view.length===7){
  const [u,v]=stationCoords(x,z)
  if(inside!==0&&inside!==1||inside&&(v>0||Math.abs(u)>18)||Math.abs(b)>1.42||blocked(x,z,!!inside))return
  if(!inside&&d.buildings.some((building,i)=>![d.station,d.exit2].includes(building)&&contains(d.ground[i]||building[1],x,z)))return
  mode(true,false,[x,z,a,b,!!inside],true)
 }else if(walk===0&&view.length===7&&Math.hypot(a,b,c)<350&&b>0&&Math.abs(inside)<300)restore(view)
 else return
 if(/^\d{4}-\d\d-\d\d$/.test(params.get('date')))$('date').value=params.get('date')
 if(params.has('minute'))$('hour').value=params.get('minute')
}
