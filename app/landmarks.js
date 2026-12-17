import {shopfronts} from './shopfront.js'
import {buildStation} from './station.js'
import {exit2,descent} from './elevation.js'
import * as T from 'three'

// Local facade coordinates: x follows the frontage, +z points out to the street.
import {alley} from './alley.js'
export async function landmarks(scene,d,box,canvas,texture){
 const shop=shopfronts(scene,d,box,canvas,texture)
 const load=new T.TextureLoader()
 const [hotel,metro]=await Promise.all(['indigo','exit2'].map(async name=>{
  if(d.originalOnly&&name==='indigo')return null
  const map=await load.loadAsync('/pilot/'+name+'.jpg')
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return map
 }))
 const metal=0x30343b,glass=0x304958,stone=0xccc6b8
 function frame([x,z],angle,ids=[]){
  const c=Math.cos(angle),s=Math.sin(angle)
  const pt=(u,v)=>[x+u*c+v*s,z-u*s+v*c]
  function slab(u,y,v,w,h,t,col){
   const [a,b]=pt(u,v)
   box(a,y,b,w,h,t,col,angle)
   if(ids.length)d.auditBox?.(ids,a,y,b,w,h,t,angle)
  }
  function pillar(u,v,w,h,col){
   slab(u,h/2,v,w,h,w,col)
   const p=pt(u,v)
   d.obstacles.push([...p,...p,w*.6+.33])
  }
  function panel(u,y,v,w,h,map,corners){
   const g=new T.PlaneGeometry(w,h)
   if(corners)corners.forEach(([a,b],i)=>g.attributes.uv.setXY(i,a/960,1-b/1280))
   const m=new T.Mesh(g,new T.MeshBasicMaterial({map,alphaTest:.15}))
   const [a,b]=pt(u,v)
   m.position.set(a,y,b);m.rotation.y=angle;scene.add(m)
  }
  function lettering(u,y,v,w,h,label,bg,ink,vertical=false){
   const ctx=canvas(Math.round(1024*w/Math.max(w,h)),Math.round(1024*h/Math.max(w,h)))
   const {width,height}=ctx.canvas
   ctx.fillStyle=bg;ctx.fillRect(0,0,width,height)
   ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.font='bold '+Math.floor(vertical?Math.min(width*.78,height/label.length*.9):height*.70)+'px sans-serif'
   if(vertical)Array.from(label).forEach((ch,i)=>ctx.fillText(ch,width/2,height*(i+.5)/label.length))
   else ctx.fillText(label,width/2,height*.54,width*.94)
   panel(u,y,v,w,h,texture(ctx))
  }
  function windows(start,end,y,h,v,n,trim,col=glass){
   if(y>4)shop.local(pt,angle).glass((start+end)/2,y,v+.063,end-start,h,.012,0xaccbda)
   const pitch=(end-start)/n
   for(let j=0;j<n;j++){
    const u=start+j*pitch
    slab(u+pitch/2,y,v,pitch,h,.11,j%3===1?new T.Color(col).multiplyScalar(1.23).getHex():col)
    slab(u,y,v+.08,.085,h,.16,trim)
   }
   for(const k of [-1,1])slab((start+end)/2,y+k*h/2,v+.08,end-start,.11,.18,trim)
  }
  return {slab,pt,pillar,panel,lettering,windows,angle}
 }
 function frontage(i,a,b){
  const r=d.buildings[i][1][0],p=r[a],q=r[b]
  return {...frame(p,-Math.atan2(q[1]-p[1],q[0]-p[0]),[i]),L:Math.hypot(q[0]-p[0],q[1]-p[1])}
 }
 if(!d.originalOnly){
 shop.streets(frame)
 // Wufu 213. Follow the two actual street edges, including the chamfer.
 const [height,[ring]]=d.buildings[445]
 const shape=new T.Shape(ring.map(([x,z])=>new T.Vector2(x,-z)))
 const shell=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:height-3.7,bevelEnabled:false}),new T.MeshLambertMaterial({color:0x8a8e90}))
 shell.rotation.x=-Math.PI/2;shell.position.y=3.7;shell.castShadow=shell.receiveShadow=true;scene.add(shell)
 const ground=ring.map(p=>p.slice())
 for(const [a,b] of [[ring.length-1,0],[0,1]]){
  const {L,slab,pt,windows,pillar,lettering,panel,angle}=frontage(445,a,b)
  const mid=L/2
  const {arcade,base,glass,metal:trim}=shop.local(pt,angle)
  const start=a===0?1.93:0,end=b===0?L-1.93:L,m=(start+end)/2
  ground[a]=pt(start,-4.3)
  if(b===1)ground[b]=pt(end,-4.3)
  slab(m,1.84,-4.5,end-start+.12,3.68,.38,0x575659)
  windows(start,end,1.77,3.48,-4.24,Math.round((end-start)/1.35),0xa1a5a0,0x373939)
  for(let j=1;j<24;j++)slab(m,j*.14,-4.14,end-start,.024,.04,0x787973)
  glass(m,1.8,-4.1,end-start,3.3,.024,0x96acb4)
  arcade(a===0?-.72:0,b===0?L+.72:L,4.3,3.78,1.54)
  for(let j=0;j<3;j++){
   const u=(j+.08)*L/3
   pillar(u,-.12,.65,3.68,j===1?0xb94d39:stone);base(u,-.12,.65)
   for(let y=.92;y<3.32;y+=.43)trim(u,y,-.12,.66,.015,.66,0x716b60)
  }
  slab(mid,4.23,1.28,L+1.36,1.04,.4,0xf8f5e9)
  trim(mid,4.81,.57,L+1.43,.105,2.06,metal)
  trim(mid,3.79,1.55,L+1.43,.065,.15,metal)
  for(const x of [.37,L-.37])trim(x,4.24,1.525,.025,.99,.06,metal)
  for(const x of [start+.56,end-.56])trim(x,1.7,-4,.11,3.39,.14,0xc6c3ba)
  ;[0xdf6c47,0xe5a544,0xeccc46,0x92c373,0x55b99d,0x369edd,0x286cb0].forEach((col,j)=>{
   slab(mid,4.59-j*.116,1.5,L+1.40,.117,.05,col)
  })
  slab(mid,4.22,1.55,5.6,1,.1,0xffffff)
  lettering(mid,4.22,1.608,5.48,.92,'中華電信  Chunghwa Telecom','#f7f7ef','#20558d')
  if(a===0){
   const x=L*.72
   for(const y of [5.2,6.6])trim(x,y,1.04,.094,.073,1.62,metal)
   trim(x,5.91,1.95,.97,1.95,.38,0x46525a)
   lettering(x,5.91,2.15,.9,1.87,'中華電信','#faf8ee','#215e9b',true)
  }
  for(let y=6;y<height;y+=3.5)windows(.15,L-.15,y,2.5,.04,Math.round(L/1.3),metal)
  // September 2025: white wrap below a red Shin Kong Life parapet.
  slab(mid,6.97,.28,L+.21,.84,.82,0x857365)
  for(let x=.42;x<L;x+=2.23)trim(x,6.22,.36,.29,2.72,.44,0xb09c7e)
  slab(mid,14.27,.45,L+.67,12.39,.57,0xc8cdd0)
  for(let u=.42;u<L;u+=1.36){
   trim(u,21.2,.52,.072,2.3,.11,metal)
   trim(u,8.04,.85,.079,.088,.65,metal)
   trim(u,8.07,1.16,.32,.19,.2,metal)
  }
  trim(mid,21.22,.47,L+.43,.081,.14,metal)
  slab(mid,24.24,.32,L+.84,5.04,.72,0xa12429)
  lettering(mid,24.91,.71,L+.42,2.97,'新 光 人 壽','#a2242b','#fff8ee')
  lettering(mid,22.69,.71,L+.42,1.58,'Shin Kong Life','#a2242b','#fff8ee')
 }
 d.ground[445]=[ground]
 // Green OPEN sign and exposed steel frame immediately east of the corner.
 {
  const {L,slab,lettering}=frontage(514,2,3)
  slab(L/2,8.82,.15,L,10.36,.27,0x646665)
  for(let x=.12;x<L;x+=.86)slab(x,9,.6,.085,9.1,.09,metal)
  for(let y=4;y<=14;y+=1.6)slab(L/2,y,.58,L,.085,.09,metal)
  slab(L/2,7.4,.73,L-.3,6.38,.14,0x335943)
  lettering(L/2,8.55,.82,L-.45,3.46,'OPEN','#355b42','#eae9dc')
  lettering(L/2+.8,5.62,.82,L-2.3,2.72,'開 放','#355b42','#eae9dc')
 }

 // Four adjoining shop bays. Keep the covered sidewalk open between columns.
 for(const i of [187,188,189,190]){
  const {a,b}=d.fronts.find(f=>f.i===i)
  const L=Math.hypot(b[0]-a[0],b[1]-a[1])
  const bay=frame(a,-Math.atan2(b[1]-a[1],b[0]-a[0]),[i])
  const {slab,pt,pillar,windows,lettering}=bay
  const {arcade,base,metal:trim}=shop.local(pt,bay.angle)
  const mid=L/2,H=d.buildings[i][0],tone=[0x292d32,0xddd6c6,0xb8644b,0x877966][i-187]
  d.ground[i]=[[pt(0,-4.25),pt(L,-4.25),pt(L,-22.5),pt(0,-22.5)]]
  slab(mid,1.8,-13.85,L,3.6,17.3,tone)
  slab(mid,(H+3.6)/2,-11.25,L,H-3.6,22.5,tone)
  arcade(0,L,4.25)
  pillar(.28,-.12,.51,3.55,tone);base(.28,-.12,.51)
  shop.row(i,bay,0,L,4.25,i-187)
  for(const u of [.13,L-.13])trim(u,5.41,.15,.11,2.66,.32,metal)
  trim(mid,4.18,.17,L,.09,.45,metal)
  windows(.26,L-.26,5.46,2.61,.03,i===189?3:5,tone,i===190?0x779499:glass)
  slab(mid,7.02,.08,L,.32,.61,metal)
  slab(mid,9.38,.09,L-.06,4.25,.28,0xd3ccb4)
  for(let j=0;j<46;j++)slab(j*L/46,9.38,.24,.045,4.25,.09,0xaea993)
  slab(mid,11.54,.09,L,.11,.46,metal)
  if(i===187){
   slab(.88,5.95,.52,1.19,4.82,.88,metal)
   lettering(.88,5.95,.97,1.13,4.7,'老重慶麻辣火鍋','#27333d','#fff5dc',true)
   lettering(4.15,3.98,.345,4.75,.54,'老 重 慶　麻 辣 火 鍋','#243435','#f5d9a5')
   for(const u of [1.63,6.62]){
    slab(u,3.26,.85,.04,.42,.04,metal)
    trim(u,2.77,.85,.11,.094,.11,0xb38a35)
    const lamp=new T.Mesh(new T.SphereGeometry(.25,14,10),new T.MeshLambertMaterial({color:0xb62717}))
    const [x,z]=pt(u,.85);lamp.position.set(x,3.05,z);scene.add(lamp)
   }
  }
  if(i===187){
   trim(mid,5.51,.71,.86,3.34,1.29,metal)
   lettering(mid,5.51,1.375,.78,3.24,'老重慶','#c6c5bc','#1e252b',true)
   for(const u of [1.65,5.68]){
    trim(u,4.67,.245,1.91,.63,.079,0x9c7048)
    trim(u,4.34,.4,2.18,.089,.65,metal)
   }
   shop.local(pt,bay.angle).bench(5.47,.74)
  }
  if(i===188){
   slab(mid,1.77,-4.04,L,3.53,.11,0xe1ddcf)
   for(const u of [2.16,5.36])slab(u,1.29,-3.94,1.49,2.56,.1,0x245453)
   for(const u of [.21,mid,L-.21])trim(u,5.56,.23,.19,2.63,.18,0xd7d8cd)
  }
  if(i===189){
   const round=new T.Mesh(new T.CylinderGeometry(.49,.49,.25,32),new T.MeshPhongMaterial({color:0x28232a}))
   const [x,z]=pt(.87,1.31);round.position.set(x,4.07,z)
   round.rotation.set(Math.PI/2,bay.angle,0,'YXZ');scene.add(round)
   for(const u of [.44,L-.43])trim(u,1.85,.14,.29,3.63,.31,0xbe8275)
  }
  if(i===189)for(let j=1;j<24;j++)slab(mid,j*.14,-3.985,L-.7,.136,.13,0xa55344)
  if(i===190)slab(mid,3.94,.17,L,.62,.51,0xb3593d)
 }
 // Indigo spans two footprints. One continuous podium and one glazed corner.
 const west=frame([-14.89,34.23],-1.683,[191,192]),south=frame([-16.54,48.85],-.112,[191,192])
 d.ground[191]=[[west.pt(0,-4.1),west.pt(7.4,-4.1),west.pt(7.4,-22),west.pt(0,-22)]]
 d.ground[192]=[[west.pt(7.4,-4.1),west.pt(10.6,-4.1),west.pt(10.6,-22),west.pt(7.4,-22)]]
 west.slab(5.3,4,-13.05,10.6,8,17.9,metal)
 west.slab(7.35,25.6,-11,14.7,35.2,22,0x25282f)
 west.slab(3.2,28.9,-10.8,6,39.3,9,metal)
 west.slab(3.2,48.45,-10.8,6.6,1.6,10,glass)
 for(const [side,L] of [[west,14.7],[south,22]]){
  const {slab,windows,pillar}=side
  const detail=shop.local(side.pt,side.angle)
  const start=side===west?0:4.1,end=side===west?10.6:L
  windows(start,end,3.94,7.78,-4,9,metal,0x7f7161)
  detail.glass((start+end)/2,3.94,-3.89,end-start,7.78,.018,0x9aaeb1)
  detail.arcade(0,L,4.1,8.16,1.25)
  for(let i=0;i<9;i++)detail.lamp(start+(i+.5)*(end-start)/9,3.39,-3.8,(end-start)/9-.08,.06,.084,0xfcd598)
  slab(L/2,8.06,-1.5,L,.45,5.4,metal)
  for(let j=0;j<10;j++){
   const y=10.05+j*3.48
   if(side===south){
    windows(.3,L-.2,y,2.65,.06,13,0x63666a)
    slab(L/2,y+1.54,.12,L,.53,.44,0x979997)
    for(let k=0;k<6;k++)slab(5+3*k,y,.24,.74,2.71,.17,(k+j)%4?metal:0x8e928f)
   }else{
    windows(8.4,L,y,2.86,.06,4,metal)
    windows(0,3,y,2.45,.06,2,metal)
    slab(5.1,y,-.06,3.45,.2,.9,metal)
   }
   const u=side===west?12.52:2.18
   windows(u-1.94,u+1.94,y,2.65,.52,2,metal)
   const trim=j>=4&&j<=8?0x993d26:metal
   slab(u,y+1.44,.62,4.25,.24,.47,trim)
   for(const k of [-1,1])slab(u+2*k,y,.64,.17,2.92,.4,trim)
  }
  for(const u of (side===west?[.55,7.8,11.7]:[3.7,10,16,21.5])){
   pillar(u,-.47,.72,7.95,0xc4b391);detail.base(u,-.47,.72)
   for(const h of [1.55,2.45,3.91,4.81,5.71,6.61,7.51])detail.metal(u,h,-.47,.73,.022,.73,0x886f50)
  }
 }
 for(const [side,start,end] of [[west,0,10.6],[south,4.1,22]]){
  for(const h of [1.1,3.23,4.54,6.8])side.slab((start+end)/2,h,-3.83,end-start,.09,.13,metal)
  side.slab((start+end)/2,4.05,-3.66,end-start,.76,.72,0x52483f)
  for(let u=start+1.15;u<end;u+=2.25)side.slab(u,7.79,-1.32,.86,.14,.29,0xffedbc)
 }
 west.windows(7.95,10.55,1.6,3.2,-3.74,2,metal,0x453e38)
 for(const u of [9.13,9.37])west.slab(u,1.38,-3.52,.045,.89,.1,0xc9b882)
 west.slab(12,8.6,.17,7.35,1.13,2.7,metal)
 south.slab(2.05,8.6,.35,6.95,1.13,1.3,metal)
 west.panel(12,8.6,1.53,6.1,.93,hotel,[[325,904],[468,892],[325,938],[468,922]])
 south.lettering(2.05,8.6,1.02,6.75,.86,'高雄中央公園英迪格酒店','#24282e','#fff9e8')
 west.windows(9.25,14.7,44.3,2,0,4,metal)
 west.lettering(12,42.5,.92,4.9,.78,'hotel INDIGO','#25282f','#f4eee3')
 const [cx,cz]=west.pt(14.6,-.18)
 const tube=new T.Mesh(new T.CylinderGeometry(1.08,1.08,37,16),new T.MeshPhongMaterial({color:0x253a49,shininess:80}))
 tube.position.set(cx,27.6,cz);tube.castShadow=true;scene.add(tube)
 for(let i=0;i<=10;i++){
  const band=new T.Mesh(new T.CylinderGeometry(1.13,1.13,.19,16),new T.MeshLambertMaterial({color:metal}))
  band.position.set(cx,9.1+3.48*i,cz);scene.add(band)
 }
 alley(scene,box,canvas,texture)
 }
 shop.finish()
 // Central Park, exit 2
 const {origin,angle,front,back,halfWidth,count,rise,run}=exit2
 const {pt,slab,pillar,panel,lettering}=frame(origin,angle)
 const top=count*rise,landing=front-count*run
 d.exit2=d.buildings[d.ids.indexOf('1NBVP4RE1H')]
 d.obstacles.push([...pt(-halfWidth,back),...pt(halfWidth,back),.42])
 slab(0,top/2,(descent.start+landing)/2,2*halfWidth,top,landing-descent.start,0x685f56)
 buildStation(scene,d,canvas,texture)
 d.obstacles.push([...pt(.89,7.3),...pt(.89,-10),.39])
 slab(0,top+.55,back,6,1.1,.12,0x66838a)
 slab(0,top+1.13,back,6,.08,.17,metal)
 for(let i=0;i<count;i++){
  const h=rise*(i+1),v=front-run*i
  slab(0,h/2,v-run/2,2*halfWidth,h,run,0x96938e)
  slab(0,h-.015,v,5.9,.03,.025,0xd4d0c7)
 }
 slab(0,4.85,0,7,.28,26.5,0xf8f6ed)
 for(let j=-12;j<=12;j+=.26)slab(0,4.69,j,2.35,.07,.14,0x85847d)
 for(const side of [-1,1]){
  d.obstacles.push([...pt(side*halfWidth,back),...pt(side*halfWidth,front),.43])
  for(const v of [-10,0,10]){
   const p=pt(side*2.48,v);d.obstacles.push([...p,...p,.54])
  }
  slab(side*2.99,1.95,0,.12,2,26,0x66838a)
  slab(side*2.99,3,0,.18,.12,26,metal)
  pillar(side*2.97,12.66,.89,3.22,0xaaa59c)
  for(let v=-12;v<13;v+=2)slab(side*3,2,v,.19,2,.095,stone)
  for(const v of [-10,0,10]){
   const [x,z]=pt(side*2.48,v)
   const rod=new T.Mesh(new T.CylinderGeometry(.112,.112,4.05,12),new T.MeshLambertMaterial({color:0xfabe15}))
   rod.position.set(x,2.86,z);rod.rotation.set(0,-.109,side*.24,'YXZ');rod.castShadow=true;scene.add(rod)
  }
 }
 pillar(-4,14,.69,5.22,0x747c82)
 panel(-4,2.63,14.36,.72,5.18,metro,[[104,164],[220,178],[55,1026],[174,1014]])
 lettering(-2.97,1.85,13.12,.63,2.24,'中央公園站２','#f5f2e8','#313a40',true)
}
