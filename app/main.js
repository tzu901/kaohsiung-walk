import {welcome} from './tour.js'
import {english,language} from './language.js'
import {weather} from './weather.js'
import {environment} from './environment.js'
import {explore} from './explore.js'
import {research} from './research.js'
import {solar,today} from './solar.js'
import {mobility} from './mobility.js'
import {pavement} from './surface.js'
import {inspectBuildings} from './inspect.js'
import {tools,checked,progress} from './runtime.js'
import {createMaps} from './map.js'
import {locate,contains} from './location.js'
import {terrain,placeOnTerrain} from './terrain.js'
import {verticalMotion,stationCoords,worldCoords} from './elevation.js'
import {preparePilot,bindSurvey} from './pilot.js'
import {preferences,reduced,transition,step} from './walking.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'

import {city} from './city.js'
import {makeCollision} from './motion.js'
const $=id=>document.getElementById(id)
const icons={map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15M15 6v15',walk:'M15 4a1.6 1.6 0 1 0-3.2 0 1.6 1.6 0 1 0 3.2 0M5 13l2-4 5-2 3 5 4 1 M12 7l-2 7 5 3 1 5 M10 14l-2 5-4 2',reset:'M3 10a9 9 0 1 1 2 8 M3 4v6h6',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17v.2',pin:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5M18.5 18.5L20 20M4 20l1.5-1.5M18.5 5.5L20 4',play:'M7 4l12 8-12 8z',pause:'M8 5v14M16 5v14'}
function icon(id){return '<svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="'+(id==='play'?'currentColor':'none')+'"><path d="'+icons[id]+'"/></svg>'}
document.querySelectorAll('i').forEach(i=>i.innerHTML=icon(i.dataset.i))
async function init(){
 language()
 $('date').value=today()
 const canvas=document.createElement('canvas')
 const context=canvas.getContext('webgl2',{antialias:true})
 if(!context)throw Error('需要 WebGL 2，請啟用硬體加速或更換瀏覽器')
 progress(4,'讀取街區與地形')
 const d=await (await checked('/scene.json')).json()
 d.terrain=terrain(await (await checked('/terrain.json')).json(),d.ids)
 const settings=preferences()
 preparePilot(d,await (await checked('/pilot/survey.json')).json(),false)
 d.originalOnly=true
 d.shopLights=d.fronts.filter(f=>f.name)
 d.ground={};d.arcades.clear();d.fronts=[]
 d.native=new Set(d.ids.map((_,i)=>i))
 const station=d.buildings.findIndex(([h,r])=>h===8.51&&r[0][0][0]===-113.62)
 if(station>=0)d.station=d.buildings[station]
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.09,1450)
 const renderer=new T.WebGLRenderer({canvas,context})
 renderer.outputColorSpace=T.SRGBColorSpace
 renderer.toneMapping=T.NeutralToneMapping
 renderer.toneMappingExposure=1.08
 const el=renderer.domElement;$('view').append(el)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
 const sky=new T.Color(0xc1e0f2);scene.background=sky;scene.fog=new T.FogExp2(sky, .00285)
 const ambient=new T.HemisphereLight(0xfffaff,0xd7e0eb,1.8),sun=new T.DirectionalLight(0xffebc7,2)
 scene.add(ambient,sun,sun.target);sun.castShadow=true
 sun.shadow.mapSize.set(3072,3072);sun.shadow.normalBias=.032;sun.shadow.bias=-.00009;sun.shadow.radius=2
 progress(15,'建立道路與植栽')
 await city(scene,d,renderer)
 progress(91,'對齊地形與模型')
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
 placeOnTerrain(scene,d.terrain.grade)
 const ambience=environment(scene,d)
 let night=false,wind=0
 const sources={
  trees:{source:'CHMv2',year:2025,accuracy:null,classification:'estimated'},
  terrain:{source:'DEM, ortho, E_ROADA',year:null,accuracy:null,classification:'derived'},
  building:{source:'KMZ LOD1',year:null,accuracy:null,classification:'source mesh'},
  visual:{source:'procedural',year:null,accuracy:null,classification:'illustration'}
 }
 scene.traverse(obj=>{
  if(obj.isMesh)obj.userData.metadata=sources[obj===d.groundMesh?'terrain':d.foliage.includes(obj)?'trees':obj.userData.layer||'visual']
 })
 const blocked=makeCollision(d)
 const traffic=mobility(scene,d,blocked)
 d.trafficCounts=traffic.mesh.userData
 $('density').oninput=()=>{
  $('densityValue').textContent=$('density').value+'%'
  traffic.setDensity(Number($('density').value)/100)
  dirty=true
 }
 traffic.mesh.visible=$('traffic').checked
 $('traffic').onchange=()=>{traffic.mesh.visible=$('traffic').checked;if(!traffic.mesh.visible)traffic.reset();dirty=true}
 const controls=new OrbitControls(camera,el)
 inspectBuildings(el,camera,scene,d,()=>analysis?.active?!!d.exposure:!walking)
 controls.maxPolarAngle=1.38;controls.minDistance=18;controls.maxDistance=340;controls.enableDamping=true
 let analysis
 let locked=false
 let walking=false,yaw=0,pitch=0,playing=false,dirty=true,lightDirty=true
 $('density').oninput()
 const player=new T.Vector3(-68,1.65,90),keys=new Set(),joy=[0,0]
 const climate=weather(scene,d,()=>dirty=lightDirty=true)
 $('breeze').checked=!reduced.matches
 $('breeze').onchange=()=>dirty=true
 const seated=()=>$('chair').checked
 const eyeHeight=()=>seated()?1.16:settings.eye
 $('chair').onchange=()=>{
  if(seated()&&vertical.inside)mode(true,true,null,true)
  dirty=true
 }
 const footway=pavement(d.walk)
 const vertical=verticalMotion(player,(x,z)=>d.terrain.grade(x,z)+footway(x,z),eyeHeight)
 for(const id of ['eye','fov'])$(id).addEventListener('input',()=>{
  camera.fov=settings.fov;camera.updateProjectionMatrix();dirty=true
 })
 let factor=1,baseScale=1
 function resize(){
  const [scale,size]=({low:[.8,1024],medium:[1.15,2048],high:[1.6,3072]})[$('quality').value]||[1.15,2048]
  if(sun.shadow.mapSize.x!==size){
   sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(size,size)
  }
  lightDirty=true
  baseScale=Math.min(scale,Math.max(devicePixelRatio,scale===1.6?1.2:1));renderer.setPixelRatio(baseScale*factor);renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();dirty=true
 }
 const stats=tools(renderer,()=>renderer.render(scene,camera),resize,d)
 resize();window.onresize=resize;controls.addEventListener('change',()=>dirty=true)
 function layers(){
  d.historic.visible=true
  d.raw.visible=true
  d.upper.visible=false
  d.useRoofHeights(false)

  dirty=lightDirty=true
 }
 const change=transition(camera,()=>dirty=true,()=>settings.fov)
 let switchStart=null
 let velocity=0
 let phase=0,amplitude=0,assist=true
 function mode(w,reset=false,target=null,instant=false,survey=false){
  if(target?.[4]&&seated()){
   $('chair').checked=false
   $('notice').textContent=english()?'B1 uses walking mode':'B1 目前僅支援步行，已退出輪椅視角'
  }
  if(w&&target&&!target[4]){
   const [x,z,a,p]=target
   const free=(x,z)=>!blocked(x,z)&&!(traffic.mesh.visible&&traffic.blocked(x,z,.6))&&!d.water.some(r=>contains(r,x,z))&&!d.buildings.some(b=>b!==d.exit2&&b!==d.station&&contains(b[1],x,z))
   if(!free(x,z)){
    // Old shop viewpoints could be inside the uncut LOD1 ground floor.
    let found=false
    for(let r=.5;r<=60&&!found;r+=.5)for(let i=0;i<32;i++){
     const theta=a+i*Math.PI/16,u=x+r*Math.sin(theta),v=z+r*Math.cos(theta)
     if(free(u,v)){target=[u,v,a,p];found=true;break}
    }
    if(!found)return
   }
  }
  switchStart=performance.now()

  if(!w)releaseMouse()
  let glide=null
  if(survey&&walking&&target&&!vertical.inside){
   const [x,z,a,p]=target,dx=x-player.x,dz=z-player.z
   const length=Math.hypot(dx,dz),start=player.clone(),angle=yaw,tilt=pitch
   const da=Math.atan2(Math.sin(a-yaw),Math.cos(a-yaw))
   if(length<20&&Math.abs(da)<1.4){
    let clear=true
    for(let distance=.15;distance<length;distance+=.15){
     if(blocked(start.x+dx*distance/length,start.z+dz*distance/length)){clear=false;break}
    }
    if(clear)glide=t=>{
     player.set(start.x+t*dx,1.65,start.z+t*dz)
     yaw=angle+t*da;pitch=tilt+t*(p-tilt)
    }
   }
  }
  change(()=>{
   keys.clear();joy.fill(0);velocity=0;amplitude=0;phase=0;assist=true
   if(target){
    const [x,z,a,p]=target
    player.set(x,1.65,z);yaw=a;pitch=p
   }
   if(!survey)$('survey').hidden=true

  walking=w;layers();controls.enabled=!w;dirty=lightDirty=true

  if(reset){player.set(-68,1.65,90);yaw=-.26;pitch=.04}
  vertical.reset(target?!!target[4]:!reset&&vertical.inside)
  if(!w){
   controls.target.set(reset?player.x+33:player.x,0,reset?player.z-69:player.z)
   camera.position.copy(controls.target).add(new T.Vector3(-81,94,141));controls.update()
  }
  $('walk').classList.toggle('on',w);$('orbit').classList.toggle('on',!w)
  $('tips').textContent=w?'點畫面轉頭　 ·　Shift 快走　 ·　空白鍵跳躍':'WASD 平移　 ·　拖曳旋轉　 ·　滾輪縮放'
  },instant,glide)
  return true
 }
 $('walk').onclick=()=>mode(true);$('orbit').onclick=()=>mode(false);$('reset').onclick=()=>mode(walking,true)
 const help=$('close').closest('dialog')
 $('help').onclick=()=>help.showModal();$('close').onclick=()=>help.close()
 mode(false,true,null,true)
 analysis=research(d,scene,camera,el,()=>{
  if(playing)$('play').click()
  releaseMouse()
 },()=>dirty=true,eyeHeight,{
  position:()=>walking&&!vertical.inside?[player.x,player.z]:null,
  preview(path){
   if(walking)return
   const xs=path.map(p=>p[0]),zs=path.map(p=>p[1])
   const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...zs)-Math.min(...zs)
   controls.target.set(Math.min(...xs)+w/2,0,Math.min(...zs)+h/2)
   const height=Math.max(60,.64*Math.max(w/camera.aspect,h)/Math.tan(camera.fov*Math.PI/360))
   camera.position.copy(controls.target).add(new T.Vector3(0,height,10));controls.update()
  },
  start(path){
   const [x,z]=path[0],[u,v]=path[Math.min(6,path.length-1)]
   return mode(true,false,[x,z,Math.atan2(x-u,z-v),-.27],true)
  }
 })
 bindSurvey(d,target=>mode(true,false,target,false,true))
 const routes=[[-32,55,-.87,.27],[-41,161,-2.32,.21],[-68,90,-.26,.04],[-277,-48.36,-1.75,.03],[-34,138,-.109,-.055],[...worldCoords(.7,-89),.555,-.035,true],[29.5,165.85,1.90,.025],[26,160.8,2.39,.165],[35.6,160.7,-2.80,.025]]
 explore(d,routes,mode,()=>{
  const t=controls.target,v=camera.position.clone().sub(t)
  return walking?[1,player.x,player.z,yaw,pitch,0,+vertical.inside]:[0,t.x,t.z,v.x,v.y,v.z,t.y]
 },([,x,z,a,b,c,y])=>{
  controls.target.set(x,y,z);camera.position.set(x+a,y+b,z+c);controls.update()
 },blocked)
 $('place').onchange=()=>{
  const select=$('place')
  if(select.value!=='')mode(true,false,routes[select.value])
  select.value='';select.blur()
 }
 const points=[]
 function point(label,x,z,visit){
  const {village}=locate(x,z)
  const area=village?village.town+village.name:''
  points.push({label,area,visit})
 }
 for(const option of $('place').options){
  if(!option.value)continue
  const route=routes[option.value]
  point(option.text,...route.slice(0,2),()=>mode(true,false,route))
 }
 for(const [label,x,z] of d.marks){
  point(label,x,z,()=>{
   mode(false,false,null,true)
   controls.target.set(x,0,z)
   camera.position.set(x-35,65,z+65);controls.update()
  })
 }
 d.sites.forEach((site,i)=>{
  point((site.title||site.street||'建物')+' · '+site.id,...site.camera.slice(0,2),()=>{
   $('survey').hidden=false
   $('sites').selectedIndex=i;$('sites').onchange()
  })
 })
 function search(){
  const q=$('query').value.trim().toLowerCase()
  const results=$('results');results.replaceChildren()
  for(const {label,area,visit} of points){
   if(!(label+area).toLowerCase().includes(q))continue
   const button=document.createElement('button')
   button.textContent=label+'　'+area
   button.onclick=()=>{$('finder').close();visit()}
   results.append(button)
  }
  if(!results.childElementCount)results.textContent=english()?'No matches':'找不到符合的地點'
 }
 $('query').oninput=search
 $('search').onclick=()=>{keys.clear();search();$('finder').showModal();$('query').focus()}
 $('dismiss').onclick=()=>$('finder').close()
 const pins=[]
 for(const [label,x,z] of d.marks){
  if(!['高雄中央公園','新堀江商圈','高雄捷運中央公園站-出入口1'].includes(label))continue
  const b=document.createElement('button');b.textContent=label.includes('捷運')?'R9 中央公園站':label.replace('高雄','')
  $('pins').append(b);pins.push([b,new T.Vector3(x,label.includes('商圈')?19:9,z)])
  b.onclick=()=>{
   const [a,v]=label.includes('商圈')?[42,155]:label.includes('捷運')?[-57,-19]:[-146,-25]
   mode(true,false,[a,v,Math.atan2(a-x,v-z),.03])
  }
 }
 window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||(e.target.tagName==='SELECT'&&!e.code.startsWith('Key'))||(e.target.tagName==='INPUT'&&!e.code.startsWith('Key')))return
  if(walking&&e.code==='Space'){
   e.preventDefault()
   if(!e.repeat&&!seated())vertical.jump()
   return
  }
  if(e.code==='KeyR')mode(walking,true)
  keys.add(e.code)
 })
 window.onkeyup=e=>keys.delete(e.code);window.onblur=()=>{keys.clear();joy.fill(0)}
 const pointers=new Map()
 const turn=(dx,dy)=>{
  if(assist&&(dx||dy)){pitch=camera.rotation.x;assist=false}
  yaw-=dx*.0026;pitch=T.MathUtils.clamp(pitch-dy*.0026,-1.42,1.42);dirty=true
 }
 function releaseMouse(){
  locked=false
  if(document.pointerLockElement===el)document.exitPointerLock()
 }
 document.addEventListener('pointerlockchange',()=>{
  if(locked&&!document.pointerLockElement&&document.hasFocus())$('adjust').click()
  locked=document.pointerLockElement===el
  pointers.clear();joy.fill(0);keys.clear()
  if(walking)$('tips').textContent=document.pointerLockElement===el?'移動滑鼠轉頭　 ·　Esc 設定　 ·　空白鍵跳躍':'點畫面轉頭　 ·　Shift 快走　 ·　空白鍵跳躍'
 })
 document.addEventListener('mousemove',e=>{
  if(walking&&document.pointerLockElement===el)turn(e.movementX,e.movementY)
 })
 el.addEventListener('pointerdown',e=>{
  if(!walking)return
  if(document.pointerLockElement===el)return
  el.setPointerCapture(e.pointerId)
  if(!analysis.active&&e.pointerType==='mouse'&&e.button===0&&el.requestPointerLock){
   el.requestPointerLock()?.catch(()=>{}) // Keep drag controls when lock is unavailable.
  }
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,move:e.pointerType==='touch'&&e.clientX<innerWidth/2})
 })
 el.addEventListener('pointermove',e=>{
  const p=pointers.get(e.pointerId);if(!p||!walking||document.pointerLockElement===el)return
  const dx=e.clientX-p.x,dy=e.clientY-p.y
  if(analysis.active&&Math.hypot(dx,dy)<4)return
  if(p.move){joy[0]=dx/45;joy[1]=-dy/45;return}
  turn(dx*1.5,dy*1.5);p.x=e.clientX;p.y=e.clientY
 })
 el.addEventListener('lostpointercapture',e=>{if(pointers.get(e.pointerId)?.move)joy.fill(0);pointers.delete(e.pointerId)})
 function move(dt){
  const k=(a,b)=>Number(keys.has(a)||keys.has(b))
  const f=k('KeyW','ArrowUp')-k('KeyS','ArrowDown')+joy[1],s=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+joy[0]
  velocity=f||s?velocity+(settings.speed-velocity)*(1-Math.exp(-dt*10)):0
  const speed=seated()?Math.min(1.5,velocity):velocity*(k('ShiftLeft','ShiftRight')?1.65:1)
  const distance=(f||s)?step(player,yaw,f,s,dt,speed,(x,z)=>{
   if(seated()){
    const [u,v]=stationCoords(x,z)
    if(Math.abs(u)<3.35&&v<13.45&&v> -13)return true
    const rise=d.terrain.grade(x,z)+footway(x,z)-d.terrain.grade(player.x,player.z)-footway(player.x,player.z)
    if(Math.abs(rise)>Math.hypot(x-player.x,z-player.z)*.09+.0001)return true
   }
   if(!vertical.inside&&traffic.mesh.visible&&traffic.blocked(x,z,seated()?.58:.5))return true
   return blocked(x,z,vertical.inside,player.y-eyeHeight()-d.terrain.grade(player.x,player.z),eyeHeight()+.15,seated()?.42:.32)
  }):0
  if(vertical.airborne)dirty=true
  vertical.update(dt)
  if(!Number.isFinite(player.x+player.y+player.z)||Math.abs(player.y)>60||Math.max(Math.abs(player.x),Math.abs(player.z))>295){
   mode(true,true,null,true)
  }
  const target=distance&&!seated()&&!vertical.airborne&&!reduced.matches?settings.bob/100:0
  if(distance||amplitude)dirty=true
  amplitude+=(target-amplitude)*(1-Math.exp(-dt*13))
  if(amplitude<.0005)amplitude=0
  phase+=Math.min(distance*1.65,dt*7.4)
  camera.position.copy(player)
  camera.position.y+=Math.sin(phase*2)*.041*amplitude
  const sway=Math.sin(phase)*.033*amplitude
  camera.position.x+=Math.cos(yaw)*sway
  camera.position.z-=Math.sin(yaw)*sway
  const [u,v]=stationCoords(player.x,player.z)
  const tilt=assist&&!reduced.matches&&Math.abs(u)<3&&Math.abs(yaw+.109)<.2?
   .41*T.MathUtils.smoothstep(v,-12,-5)*(1-T.MathUtils.smoothstep(v,6,11)):0
  camera.rotation.set(pitch-tilt,yaw,0,'YXZ')
 }
 const pad=n=>String(n).padStart(2,'0')
 let shadowCenter=new T.Vector3(999,0,0)
 function light(center){
  const n=+$('hour').value,time=pad(Math.floor(n/60))+':'+pad(n%60)
  $('time').textContent=time
  const position=solar($('date').value||today(),n,d.center)
  const h=position.altitude*Math.PI/180
  shadowCenter.copy(center);sun.target.position.copy(center)
  sun.position.set(position.x,position.y,position.z).multiplyScalar(520).add(center)
  night=h<.04
  const daylight=T.MathUtils.clamp((h+.1)*3.3,0,1)
  ambient.intensity=.22+daylight*1.61;sun.intensity=Math.max(0,Math.min(2.25,h*6))
  sun.color.set(0xffb774).lerp(new T.Color(0xfff6e8),Math.min(1,Math.max(0,h*1.3)))
  sky.set(0x1b2843).lerp(new T.Color(0xc1e0f2),daylight)
  const cloudy=$('weather').value!=='clear'
  if(cloudy){sky.lerp(new T.Color(0x82949c),.12+.5*daylight);sun.intensity*=.18}
  scene.fog.density=cloudy?.0055:.00285
  scene.fog.color.copy(sky)
  const r=walking?72:290
  // Quantize in the light's own axes to keep static shadows stable while panning.
  const unit=2*r/sun.shadow.mapSize.x
  const forward=sun.position.clone().sub(center).normalize()
  const right=new T.Vector3(forward.z,0,-forward.x).normalize()
  for(const axis of [right,new T.Vector3().crossVectors(forward,right)]){
   const offset=axis.dot(center)
   const delta=Math.round(offset/unit)*unit-offset
   sun.target.position.addScaledVector(axis,delta);sun.position.addScaledVector(axis,delta)
  }
  sun.shadow.normalBias=Math.min(.095,.015+unit*.32)
  sun.shadow.bias=-.000025
  Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:1,far:1100});sun.shadow.camera.updateProjectionMatrix()
  renderer.shadowMap.needsUpdate=true;lightDirty=false
 }
 $('hour').oninput=$('date').oninput=()=>{lightDirty=dirty=true}
 $('play').onclick=()=>{playing=!playing;$('play').innerHTML=icon(playing?'pause':'play')}
 const maps=createMaps(d,(x,z)=>mode(true,false,[x,z,yaw,0],true),releaseMouse)
 function overlay(){
  camera.updateMatrixWorld()
  maps.update(walking?player:controls.target,camera.getWorldDirection(new T.Vector3()),walking&&vertical.inside)
  if(english())$('tips').textContent=walking?'WASD · Click to look · Shift · Space':'WASD · Drag to orbit · Scroll to zoom'
  let placed=[]
  for(const [b,p] of pins){
   const q=p.clone().project(camera),x=(1+q.x)*innerWidth/2,y=(1-q.y)*innerHeight/2-22
   const hide=walking||q.z>1||x<70||x>innerWidth-70||y<135||y>innerHeight-145||placed.some(([a,v])=>Math.abs(a-x)<136&&Math.abs(v-y)<58)
   b.style.display=hide?'none':'flex'
   if(!hide){b.style.left=x+'px';b.style.top=y+'px';placed.push([x,y])}
  }
 }
 const pan=new T.Vector3()
 function fly(dt){
  const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))
  const s=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
  if(f||s){
   camera.getWorldDirection(pan);pan.y=0;pan.normalize()
   const {x,z}=pan
   const speed=T.MathUtils.clamp(camera.position.distanceTo(controls.target)*.36,14,76)
   pan.set(f*x-s*z,0,f*z+s*x).normalize().multiplyScalar(speed*dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?1.65:1))
   const t=controls.target
   for(const k of ['x','z'])pan[k]=T.MathUtils.clamp(t[k]+pan[k],-295,295)-t[k]
   camera.position.add(pan);t.add(pan);dirty=true
  }
  controls.update()
  for(const k of ['x','z']){
   const t=controls.target,limit=T.MathUtils.clamp(t[k],-295,295)
   camera.position[k]+=limit-t[k];t[k]=limit
  }
 }
 let last=0,elapsed=0,windowStart=0,frames=0
 $('adaptive').onchange=()=>{factor=1;resize()}
 function frame(now){
  const previous=last,dt=Math.min(.06,(now-last)/1000);last=now
  if(playing){
   elapsed+=Math.min(.5,(now-previous)/1000)*Number($('rate').value)
   const minutes=Math.floor(elapsed)
   if(minutes){
    elapsed-=minutes
    $('hour').value=(+$('hour').value-300+minutes)%841+300
    dirty=lightDirty=true
   }
  }
  if(!document.querySelector('dialog[open]')){if(walking)move(dt);else fly(dt)}
  if($('traffic').checked){
   traffic.update(dt,walking&&!vertical.inside?player:null,+$('hour').value);dirty=true
  }
  if(climate(camera,dt,walking&&vertical.inside,reduced.matches))dirty=true
  const breeze=$('breeze').checked&&!document.hidden
  if(breeze){wind+=dt;dirty=true}
  const drawn=dirty
  if(dirty){
   const center=walking?player:controls.target
   if(lightDirty||center.distanceTo(shadowCenter)>16)light(center)

   ambience(camera,night,wind,$('trees').checked,breeze&&!(walking&&vertical.inside))
   d.detail(camera,()=>dirty=true);overlay();renderer.render(scene,camera);dirty=false
   if(switchStart!==null){
    performance.clearMeasures('切換');performance.measure('切換',{start:switchStart});switchStart=null
   }
   if(d.captureStreet&&walking){
    d.captureStreet(renderer);d.groundMesh.material.userData.streetProbe.value=d.reflections[0].texture;d.captureStreet=null;dirty=true
   }
  }
  if(drawn)frames++
  if(now-windowStart>=1500){
   if($('adaptive').checked&&frames>10){
    const fps=frames*1000/(now-windowStart)
    const next=T.MathUtils.clamp(factor+(fps<24?-.1:fps>49?.05:0),.6,1)
    if(next!==factor){factor=next;renderer.setPixelRatio(baseScale*factor);dirty=true}
   }
   windowStart=now;frames=0
  }
  stats(now,drawn)
  requestAnimationFrame(frame)
 }
 progress(97,'繪製第一個畫面')
 window.addEventListener('pagehide',e=>{
  if(e.persisted)return
  climate.dispose()
  controls.dispose()
  d.disposeWalls?.()
  for(const target of d.reflections||[])target.dispose()
  const resources=new Set()
  scene.traverse(o=>{
   if(o.geometry)resources.add(o.geometry)
   if(o.isInstancedMesh)resources.add(o)
   for(const mat of [o.material].flat().filter(Boolean)){
    resources.add(mat)
    for(const value of Object.values(mat))if(value?.isTexture)resources.add(value)
   }
  })
  for(const o of resources)o.dispose()
  sun.shadow.dispose();renderer.dispose()
 })
 frame(0);performance.measure('首次繪製',{start:0})
 progress(100,'街區已就緒');$('load').remove()
 welcome(icon)
 el.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  const msg=document.createElement('button')
  msg.id='load';msg.textContent='顯示資源中斷，點此重新載入';msg.onclick=()=>location.reload()
  document.body.append(msg)
 })
}
init().catch(e=>{console.error(e);$('load').textContent='場景載入失敗 · '+e.message
 const retry=document.createElement('button')
 retry.textContent='重新載入';retry.onclick=()=>location.reload();$('load').append(retry)
})

