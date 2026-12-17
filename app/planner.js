import * as T from 'three'
import {english} from './language.js'
import {background} from './map.js'
import {nearest,point,route} from './walknet.js'

const $=id=>document.getElementById(id)
export function planner(d,scene,redraw,{position,preview,start}){
 const en=english(),panel=$('planner'),canvas=$('planMap'),c=canvas.getContext('2d')
 const selectors=[$('originPlace'),$('goalPlace')],picks=[$('originPick'),$('goalPick')]
 const places=[
  ['捷運 2 號口','MRT Exit 2',-30.84,109.94],
  ['中央公園','Central Park',-148,-23],
  ['新堀江','Shinkuchan',39.86,169.44],
  ['五福路口','Wufu junction',-68,159],
  ['中山一路','Zhongshan Rd',-47,-10],
  ['五福二路','Wufu 2nd Rd',155,110]
 ]
 const names=en?['Shortest','Shade priority']:['最短距離','遮蔭優先']
 const colors=['#be5016','#006256']
 let net,base,chosen=1,pick=0,ends=[],routes=[],line
 const custom=[null,null]
 if(en){
  $('startLine').textContent='Walk from A'
  $('planTitle').textContent='Compare walking routes'
  $('endPlan').ariaLabel='Close'
  $('follow').textContent='Show route in 3D'
  picks[0].textContent='A Start';picks[1].textContent='B End'
 }
 $('planNote').textContent=en?'Ground level only · 1 m model. Shade cost = distance + 3 × sunlit length at selected time. Park paths are approximate. No live crossing or accessibility guidance.':'地面層 · 1 m 模擬。遮蔭成本＝距離＋3 倍當下直曬路長。公園步道為示意，未計過街等待，不含 B1 或無障礙判定。'
 function picking(i){
  pick=i
  picks.forEach((b,k)=>b.classList.toggle('on',i===k))
 }
 selectors.forEach((sel,i)=>{
  places.forEach(([zh,label],j)=>sel.add(new Option(en?label:zh,j)))
  sel.add(new Option(en?'Current position':'目前步行位置','here'))
  sel.add(new Option(en?'Map point':'地圖選點','custom'))
  sel.value=String(i);sel.ariaLabel=picks[i].textContent
  sel.onchange=()=>{picking(i);calculate()}
  picks[i].onclick=()=>picking(i)
 })
 function draw(){
  c.drawImage(base,0,0)
  c.save();c.translate(600,600);c.scale(2,2)
  c.lineCap=c.lineJoin='round'
  for(const i of [1-chosen,chosen]){
   if(!routes[i])continue
   c.beginPath()
   for(const p of routes[i].path)c.lineTo(...p)
   c.strokeStyle='white';c.lineWidth=8;c.stroke()
   c.strokeStyle=colors[i];c.lineWidth=5;c.stroke()
  }
  ends.forEach((id,i)=>{
   if(id<0)return
   const [x,z]=point(id)
   c.beginPath();c.arc(x,z,12,0,Math.PI*2)
   c.fillStyle='#163b39';c.fill();c.lineWidth=2;c.strokeStyle='white';c.stroke()
   c.fillStyle='white';c.textAlign='center';c.font='bold 15px sans-serif';c.fillText('AB'[i],x,z+5)
  })
  c.restore()
 }
 function choose(i){
  chosen=i
  Array.from($('options').children).forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)))
  draw()
 }
 function calculate(){
  const inputs=selectors.map(({value},i)=>value==='custom'?custom[i]:value==='here'?position():places[+value].slice(2))
  ends=inputs.map(p=>p?nearest(net,p): -1)
  routes=[0,3].map(w=>route(net,...ends,w))
  $('options').replaceChildren()
  $('follow').disabled=!routes[0]
  let hint=en?'Choose A or B and tap a teal path.':'選擇 A 或 B，再點地圖上的青色步道。'
  if(!routes[0]){
   if(ends.includes(-1))hint=en?'Choose ground paths within 25 m of a network node.':'請選取距地面步道 25 m 內的地點。'
   else hint=en?'Same point or disconnected paths. Pick another point.':'兩點相同或路網不連通，請改選其他位置。'
  }else{
   const offsets=ends.map((id,i)=>Math.round(Math.hypot(...point(id).map((x,j)=>x-inputs[i][j]))))
   hint+=(en?' Snap distance ':' 起終點平移 ')+offsets.join(' / ')+' m'
   routes.forEach(({length,lit},i)=>{
    const b=document.createElement('button')
    b.style.setProperty('--ink',colors[i])
    b.textContent=names[i]+' · '+Math.round(length)+' m'
    const sub=document.createElement('span')
    sub.textContent=lit==null?(en?'Night · distance only':'夜間，僅比較距離'):
     (en?'Shade ':'遮蔭 ')+Math.round((1-lit/length)*100)+'% · '+(en?'Sun ':'直曬 ')+lit.toFixed(1)+' m'
    b.append(sub);b.onclick=()=>choose(i)
    $('options').append(b)
   })
  }
  $('planHint').textContent=hint;choose(chosen)
 }
 canvas.onclick=e=>{
  const r=canvas.getBoundingClientRect()
  custom[pick]=[(e.clientX-r.left)*600/r.width-300,(e.clientY-r.top)*600/r.height-300]
  selectors[pick].value='custom'
  picking(1-pick);calculate()
 }
 $('planTrip').onclick=()=>{
  if(!base){
   base=background(d,false)
   const ctx=base.getContext('2d')
   ctx.fillStyle='#389a96'
   for(let i=0;i<net.length;i++)if(net[i])ctx.fillRect(i%600-300,Math.floor(i/600)-300,1,1)
  }
  selectors.forEach(s=>s.querySelector('[value=here]').disabled=!position())
  calculate();panel.showModal()
 }
 $('endPlan').onclick=()=>panel.close()
 function hide(){
  if(line){scene.remove(line);line.geometry.dispose();line.material.dispose();line=null}
  d.route=null;d.routeVersion=(d.routeVersion||0)+1
  $('guidance').hidden=true;redraw()
 }
 $('removeLine').onclick=hide
 $('startLine').onclick=()=>start(d.route.path)
 $('follow').onclick=()=>{
  hide()
  const path=routes[chosen].path,verts=[]
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i]
   const scale=.46/Math.hypot(u-x,v-z),a=(z-v)*scale,b=(u-x)*scale
   const vertex=(x,z)=>[x,d.terrain.grade(x,z)+.18,z]
   const p=vertex(x+a,z+b),q=vertex(x-a,z-b),s=vertex(u+a,v+b),t=vertex(u-a,v-b)
   verts.push(...p,...q,...s,...s,...q,...t)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  line=new T.Mesh(geo,new T.MeshBasicMaterial({color:chosen?0x00ffce:0xff912c,side:T.DoubleSide,toneMapped:false}))
  scene.add(line);d.route={path,color:colors[chosen]}
  $('guidance').hidden=false;preview(path)
  panel.close();redraw()
 }
 return {
  set(cells,r){
   net=cells;base=null;$('planTrip').disabled=false
   $('planTime').textContent=r.date+' · '+$('time').textContent+' UTC+8'
  },
  clear(){hide();net=base=null;$('planTrip').disabled=true;if(panel.open)panel.close()}
 }
}