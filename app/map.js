import paths from './paths.json' with {type:'json'}
import {locate,contains} from './location.js'
import {english} from './language.js'
import {worldCoords} from './elevation.js'

const $=id=>document.getElementById(id)
const categories=[
 [/特殊商業/,'特殊商業','Special commercial','#df9184'],
 [/商業/,'商業','Commercial','#f2c881'],
 [/學/,'學校','Schools','#93b8d6'],
 [/公園/,'公園','Park','#93c59a'],
 [/園道/,'園道','Parkway','#badb85'],
 [/.*/,'未標示','Unclassified','#e7e7df']
]
export function background(d,land){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1200
 const ctx=canvas.getContext('2d')
 ctx.scale(2,2);ctx.translate(300,300)
 ctx.fillStyle=land?'#e7e7df':'#ece8dc';ctx.fillRect(-300,-300,600,600)
 function polygon(rings,fill,stroke){
  ctx.beginPath()
  for(const ring of rings){
   ring.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z))
   ctx.closePath()
  }
  ctx.fillStyle=fill;ctx.fill('evenodd')
  if(stroke){ctx.lineWidth=.7;ctx.strokeStyle=stroke;ctx.stroke()}
 }
 for(const [name,rings] of paths.uses){
  if(land)polygon(rings,categories.find(([re])=>re.test(name))[3],'#58443280')
  else if(/公園|園道/.test(name))polygon(rings,'#aed3a9')
 }
 if(!land){
  d.water.forEach(r=>polygon(r,'#75adbc'))
  d.roads.forEach(r=>polygon(r,'#ffffff'))
 }
 d.buildings.forEach(b=>polygon(b[1],land?'#ffffff16':'#cdc9bd',land?'#423a3544':null))
 return canvas
}
export function createMaps(d,teleport,releaseMouse){
 const en=english(),atlas=$('atlas'),large=$('largeMap'),mini=$('map')
 const bases=[background(d,false),background(d,true)]
 const toggles=[$('landToggle'),$('atlasToggle')]
 $('openMap').setAttribute('aria-label',en?'Expand map':'開啟大地圖')
 $('landToggle').title=en?'Zoning · locally aligned':'土地利用（使用分區）· 局部校準'
 const hint=en?'M · Scroll or pinch to zoom, drag to pan and tap to select':'M 開關地圖 · 滾輪或雙指縮放 · 拖曳平移 · 點選目的地'
 let zoom=1,cx=0,cz=0,target=null
 const fingers=new Map()
 let dragged=false
 if(en){
  $('confirmTrip').textContent='Go'
  $('cancelTrip').textContent='Cancel'
  $('zoomReset').title='Full extent'
  $('zoomIn').ariaLabel='Zoom in'
  $('zoomOut').ariaLabel='Zoom out'
 }
 let land=false,x=0,z=0,angle=0,inside=false
 for(const [,zh,label,color] of categories){
  const item=document.createElement('span')
  item.style.setProperty('--color',color)
  item.textContent=en?label:zh
  $('legend').append(item)
  $('miniLegend').append(item.cloneNode(true))
 }
 function marker(c){
  c.rotate(angle)
  c.fillStyle='#006b6060';c.beginPath();c.moveTo(0,0);c.arc(0,0,54,-2.2,-.94);c.fill()
  c.strokeStyle='#fff';c.lineWidth=4;c.fillStyle='#07594f'
  c.beginPath();c.moveTo(0,-21);c.lineTo(13,14);c.lineTo(0,9);c.lineTo(-13,14);c.closePath();c.fill();c.stroke()
 }
 let version
 function trace(ctx,pixel,width){
  if(!d.route)return
  ctx.save();ctx.beginPath()
  for(const p of d.route.path)ctx.lineTo(...pixel(...p))
  ctx.strokeStyle='white';ctx.lineWidth=width+3;ctx.stroke()
  ctx.strokeStyle=d.route.color;ctx.lineWidth=width;ctx.stroke()
  ctx.restore()
 }
 function draw(){
  const c=mini.getContext('2d'),base=bases[+land]
  c.clearRect(0,0,440,440);c.save();c.translate(220,220)
  c.beginPath();c.arc(0,0,202,0,Math.PI*2);c.fillStyle='#eee9dd';c.fill()
  c.save();c.clip()
  if(inside&&!land){
   c.save();c.scale(4,4);c.translate(-x,-z);c.translate(...worldCoords(0,0));c.rotate(.109)
   c.fillStyle='white';c.fillRect(-3,-83,6,91);c.fillRect(-21,-133,24,50)
   c.fillStyle='#c9353f';c.fillRect(-13.8,-110.6,3.6,5.2)
   c.fillStyle='#21574e';c.fillRect(-2.7,-9,5.4,16)
   for(const v of [-94,-122])c.fillRect(-8,v,4,1.2)
   c.restore()
  }else c.drawImage(base,-600-x*2,-600-z*2)
  if(d.studyMap&&!land&&!inside){
   c.save();c.globalAlpha=.63;c.drawImage(d.studyMap,-600-x*2,-600-z*2,1200,1200);c.restore()
  }
  if(!inside)trace(c,(u,v)=>[(u-x)*2,(v-z)*2],5)
  c.restore()
  c.strokeStyle='#282b25';c.lineWidth=9;c.stroke()
  c.fillStyle='#282b25';c.textAlign='center';c.textBaseline='middle';c.font='bold 29px Georgia'
  for(let i=0;i<8;i++){
   c.save();c.rotate(i*Math.PI/4);c.fillRect(-3,-218,6,34)
   if(!(i%2)){
    c.translate(0,-161);c.rotate(-i*Math.PI/4)
    c.strokeStyle='#ffffff';c.lineWidth=6
    c.strokeText('NESW'[i/2],0,0);c.fillText('NESW'[i/2],0,0)
   }
   c.restore()
  }
  marker(c);c.restore()
  if(atlas.open){
   const ctx=large.getContext('2d')
   const side=1200/zoom
   ctx.drawImage(base,600+cx*2-side/2,600+cz*2-side/2,side,side,0,0,1200,1200)
   const pixel=(u,v)=>[600+(u-cx)*2*zoom,600+(v-cz)*2*zoom]
   if(d.studyMap&&!land){
    ctx.save();ctx.globalAlpha=.63
    ctx.drawImage(d.studyMap,300+cx-side/4,300+cz-side/4,side/2,side/2,0,0,1200,1200)
    ctx.restore()
   }
   trace(ctx,pixel,7)
   ctx.save();ctx.translate(...pixel(x,z));marker(ctx);ctx.restore()
   if(target){
    ctx.save();ctx.translate(...pixel(...target))
    ctx.fillStyle='#c84323';ctx.strokeStyle='#fff';ctx.lineWidth=5
    ctx.beginPath();ctx.arc(0,0,15,0,2*Math.PI);ctx.fill();ctx.stroke()
    ctx.restore()
   }
  }
 }
 function describe(u,v){
  const area=paths.uses.find(([,rings])=>contains(rings,u,v))
  const village=locate(u,v)?.village
  $('zone').textContent=[village&&village.town+' · '+village.name,land&&(area?.[0]||(en?'Unclassified':'未標示分區'))].filter(Boolean).join('　')
 }
 function refresh(){
  for(const button of toggles){
   button.textContent=button===toggles[0]?(en?'Land use legend':'土地利用圖例'):(en?'Land use (zoning)':'土地利用（使用分區）')
   button.setAttribute('aria-pressed',String(land))
  }
  $('miniLegend').hidden=$('legend').hidden=!land
  $('landToggle').setAttribute('aria-expanded',String(land))
  $('mapHint').textContent=hint+(land?(en?' · Locally aligned zoning':' · 分區經局部校準'):'')
  $('destination').hidden=!target
  if(target){
   const {lat,lon}=locate(...target)
   $('targetCoords').textContent=lat.toFixed(6)+'° N, '+lon.toFixed(6)+'° E'
   $('mapHint').textContent=en?'Arrival on nearby open ground':'若目的地有障礙，會傳送至附近空地'
  }
  describe(...(target||[x,z]));draw()
 }
 for(const button of toggles)button.onclick=()=>{land=!land;refresh()}
 function view(scale,u=0,v=0,du=0,dv=0){
  // Preserve the scene point under the mouse or pinch midpoint.
  const next=Math.max(1,Math.min(8,scale)),limit=300-300/next
  const clamp=n=>Math.min(limit,Math.max(-limit,n))
  cx=clamp(cx+u/zoom-(u+du)/next)
  cz=clamp(cz+v/zoom-(v+dv)/next)
  zoom=next
  $('zoomReset').textContent=+zoom.toFixed(1)+'×'
  $('zoomOut').disabled=zoom===1
  $('zoomIn').disabled=zoom===8
  draw()
 }
 $('openMap').onclick=()=>{
  releaseMouse()
  target=null
  atlas.showModal();view(1);refresh()
 }
 $('closeMap').onclick=()=>atlas.close()
 atlas.onclose=()=>fingers.clear()
 document.addEventListener('keydown',e=>{
  if(e.code!=='KeyM'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input[type=search],textarea,[contenteditable]'))return
  if(atlas.open)atlas.close()
  else if(!document.querySelector('dialog[open]'))$('openMap').click()
 })
 $('zoomReset').onclick=()=>view(1)
 $('zoomIn').onclick=()=>view(zoom*2)
 $('zoomOut').onclick=()=>view(zoom/2)
 function offset(e){
  const r=large.getBoundingClientRect()
  return [(e.clientX-r.left)*600/r.width-300,(e.clientY-r.top)*600/r.height-300]
 }
 const scenePoint=([u,v])=>[cx+u/zoom,cz+v/zoom]
 large.onwheel=e=>{
  e.preventDefault()
  view(zoom*Math.pow(2,-Math.sign(e.deltaY)/3),...offset(e))
 }
 function gesture(){
  const [a,b=a]=fingers.values()
  return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))]
 }
 large.onpointerdown=e=>{
  if(e.button!==0)return
  large.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId,offset(e))
  dragged=fingers.size>1
 }
 large.onpointermove=e=>{
  const p=offset(e)
  if(!fingers.has(e.pointerId)){
   if(!target)describe(...scenePoint(p))
   return
  }
  const [u,v,d]=gesture()
  if(!dragged&&Math.hypot(p[0]-u,p[1]-v)<5)return
  dragged=true
  fingers.set(e.pointerId,p)
  const [a,b,r]=gesture()
  view(zoom*r/d,u,v,a-u,b-v)
 }
 large.onpointerleave=()=>{if(!target)describe(x,z)}
 large.onpointercancel=e=>{fingers.delete(e.pointerId);dragged=true}
 large.onpointerup=e=>{
  if(!fingers.delete(e.pointerId)||dragged)return
  const p=offset(e)
  if(p.some(n=>Math.abs(n)>300))return
  target=scenePoint(p)
  refresh()
 }
 $('cancelTrip').onclick=()=>{target=null;refresh()}
 $('confirmTrip').onclick=()=>{
  if(target&&teleport(...target))atlas.close()
  else $('mapHint').textContent=en?'No clear ground nearby. Try another point.':'附近沒有可站立的地面，請點選其他位置。'
 }
 refresh()
 return {update(point,dir,underground){
  const heading=Math.atan2(dir.x,-dir.z)
  if(version===d.routeVersion&&x===point.x&&z===point.z&&angle===heading&&inside===underground)return
  version=d.routeVersion
  x=point.x;z=point.z;angle=heading;inside=underground
  const {lon,lat,village}=locate(x,z)||{}
  $('where').textContent=village?village.town+' · '+village.name:(en?'Outside coverage':'無村里資料')
  $('coords').textContent=lat==null?'':(en?'N ':'北緯 ')+lat.toFixed(6)+'°  '+(en?'E ':'東經 ')+lon.toFixed(6)+'°'
  draw()
 }}
}
