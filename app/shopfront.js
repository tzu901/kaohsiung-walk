import * as T from 'three'
import {streetsign,evidence} from './surveyedShops.js'
import {soffit} from './frontage.js'

// Architectural hardware is batched by finish. Local +Z faces the street.
export function shopfronts(scene,d,box,canvas,texture){
 const steel=0x495151,bronze=0xb89260,ivory=0xe2dace
 const batches=new Map()
 const shiny=new T.MeshPhongMaterial({specular:0x98968b,shininess:52})
 const lit=new T.MeshBasicMaterial()
 const glazing=[0,1].map(()=>new T.MeshPhongMaterial({transparent:true,opacity:.36,shininess:90,specular:0xe7f4ff,depthWrite:false,side:T.FrontSide}))
 const cube=new T.BoxGeometry()
 function instance(mat,x,y,z,w,h,t,col,angle,roll=0){
  if(!batches.has(mat))batches.set(mat,[])
  batches.get(mat).push([x,y,z,w,h,t,col,angle,roll])
 }
 const shadow=canvas(128,128)
 const fade=shadow.createRadialGradient(64,64,6,64,64,64)
 fade.addColorStop(0,'rgba(22,16,13,.62)');fade.addColorStop(1,'rgba(22,16,13,0)')
 shadow.fillStyle=fade;shadow.fillRect(0,0,128,128)
 const contact=new T.MeshBasicMaterial({map:texture(shadow),transparent:true,depthWrite:false})
 const c=canvas(512,512)
 c.fillStyle='#817d70';c.fillRect(0,0,512,512)
 for(let j=0;j<8;j++)for(let k=0;k<8;k++){
  const t=154+(j*7+k*3)%15
  c.fillStyle='rgb('+t+','+(t-5)+','+(t-13)+')';c.fillRect(j*64,k*64,63,63)
  c.fillStyle='#ffffff36';c.fillRect(j*64,k*64,63,1)
 }
 const tile=texture(c)
 const colors=[0x24393b,0x754235,0xb6996b,0x435360,0x364936,0x83362b]
 function local(pt,angle){
  function piece(mat){
   return (u,y,v,w,h,t,col,roll=0)=>{
    const [x,z]=pt(u,v)
    instance(mat,x,y,z,w,h,t,col,angle,roll)
   }
  }
  function shade(u,v,w,l,y=.091){
   const [x,z]=pt(u,v)
   instance(contact,x,y,z,w,.001,l,0xffffff,angle)
  }
  const metal=piece(shiny),lamp=piece(lit)
  function arcade(start,end,depth,height=soffit,eave=1.22){
   const len=end-start,m=(start+end)/2,v=(eave-depth)*.5
   const [x,z]=pt(m,v),map=tile.clone()
   map.repeat.set(len/4,(depth+eave)/4);map.needsUpdate=true
   const floor=new T.Mesh(new T.PlaneGeometry(len,depth+eave,Math.ceil(len/3),2),new T.MeshPhongMaterial({map,shininess:14,specular:0x282729}))
   floor.userData.drape=true;floor.rotation.set(-Math.PI/2,angle,0,'YXZ');floor.position.set(x,.087,z);floor.receiveShadow=true;scene.add(floor)
   metal(m,height-.1,v,len,.2,depth+eave,0xaaa99e)
   metal(m,height-.1,eave,len,.25,.14,steel)
   metal(m,height-.18,eave+.08,len,.036,.06,0xbfa474)
   for(let j=-depth+.18;j<eave;j+=.29)metal(m,height-.21,j,len,.022,.02,0x6d6962)
   const count=Math.max(1,Math.round(len/2.8))
   for(let k=0;k<count;k++){
    const u=start+(k+.5)*len/count
    metal(u,height-.23,-1.72,1.29,.064,.29,steel)
    lamp(u,height-.265,-1.72,1.19,.026,.18,0xffefce)
    metal(u,height-.26,.35,.082,.14,1.66,0x565856)
    shade(u,-depth+.04,len/count*2.35,2.7)
   }
   metal(m,.105,eave-.22,len,.03,.09,0x8c8270)
   metal(m,.108,-depth+.25,len,.04,.12,0x4c5150)
  }
  function base(u,v,w){
   metal(u,.4,v,w+.084,.67,w+.084,0x575752)
   metal(u,.77,v,w+.105,.052,w+.105,bronze)
   metal(u,3.25,v,w+.084,.17,w+.084,steel)
   shade(u,v,2.36,2.5)
  }
  function bench(u,v){
   d.obstacles.push([...pt(u-.63,v),...pt(u+.63,v),.63])
   for(const j of [-1,1]){
    metal(u+.66*j,.245,v,.08,.42,.53,steel)
    metal(u+.66*j,.68,v-.21,.075,.62,.074,steel)
   }
   for(let k=0;k<5;k++)metal(u,.48,v-.2+k*.1,1.84,.069,.087,0x855b39)
   for(let k=0;k<3;k++)metal(u,.68+k*.118,v-.21,1.84,.1,.062,0x916743)
   shade(u,v,3.6,1.58,.058)
  }
  function flowerBox(u,v){
   const [x,z]=pt(u,v)
   d.obstacles.push([...pt(u-.55,v),...pt(u+.55,v),.61])
   metal(u,.33,v,1.62,.53,.59,0x625f55)
   metal(u,.59,v,1.68,.09,.64,0xa89f8b)
   metal(u,.64,v,1.55,.026,.53,0x493d31)
   for(let j=0;j<35;j++){
    const f=Math.sin(j*4.61)
    instance(shiny,x+Math.cos(angle)*(j/24-.69)+Math.sin(angle)*.19*f,.78+.066*f,
     z-Math.sin(angle)*(j/24-.69)+Math.cos(angle)*.19*f,.105,.31+.12*Math.cos(j),.038,
     [0x456333,0x829745,0x657e38,0x394e2f][j%4],angle+j,.85*Math.sin(j))
   }
   shade(u,v,3.1,1.42,.057)
  }
  return {metal,lamp,base,shade,arcade,flowerBox,bench,glass:piece(glazing[Math.abs(Math.sin(angle))>.8?0:1])}
 }
 function row(i,frame,s,end,depth,style){
  const {pt,slab,angle}=frame
  const {metal,lamp,glass}=local(pt,angle)
  const w=end-s,u=(end+s)/2,v=-depth,k=style%6,tone=colors[k]
  const display=({187:1,188:2,189:2,190:3,202:1,514:2,542:3,546:2,543:s>0?3:0,544:s>19?0:1,200:s<15?1:3,112:0})[i]??style%4
  const convenience=i===544&&u>21
  const denim=i===543&&u> -1.3
  const sport=i===543&&!denim
  const trim=i===542?0xe7e5de:denim?0x482a21:sport?0x141418:convenience?0xbfc6bd:k%2?0x302e2c:0x29383a
  // Recessed displays behind a separate pane, with the door at the same collision line.
  slab(u,1.82,v-.9,w,3.64,.18,0x443d35)
  for(const j of [-1,1])slab(u+j*(w/2-.09),1.82,v-.36,.18,3.64,1.05,tone)
  slab(u,1.77,v-.73,w-.32,3.36,.09,k%2?0x755d49:0x515754)
  if(i===546){
   // An unoccupied shop has a closed shutter across the entire opening.
   slab(u,1.68,v,w,3.36,.16,0x484540)
   for(let r=0;r<39;r++)metal(u,.13+r*.082,v+.12,w-.13,.069,.073,0x827e74)
   metal(u,3.31,v+.14,w,.31,.32,0x524f4b)
   return
  }
  const slots=Math.max(3,Math.round(w/(i===542?2.31:i===544&&s>19?1.05:1.46))),pitch=(w-.38)/slots
  for(let j=0;j<slots;j++){
   const a=s+.19+(j+.5)*pitch
   metal(a-pitch*.5,1.52,v+.12,.074,2.94,.13,trim)
   if(j===(style%2?slots-2:1)){
    metal(a,1.54,v+.16,pitch-.03,.072,.055,bronze)
    metal(a+pitch*.31,1.25,v+.23,.036,.79,.048,0xd6b98d)
    for(const y of [.87,1.63])metal(a+pitch*.31,y,v+.17,.033,.035,.19,bronze)
   }else{
    slab(a,.31,v-.24,pitch,.44,.66,trim)
    if(i===514||i===190&&j>1){
     for(let r=0;r<23;r++)metal(a,.29+r*.109,v-.06,pitch,.106,.08,i===514?0x383734:0x697176)
    }else if(sport){
     // Stepped shoe displays, with alternating colourways.
     for(let r=0;r<5;r++){
      const y=.58+r*.38
      metal(a,y,v-.22,pitch-.12,.037,.49,0xe8e5d9)
      for(const side of [-1,1]){
       const x=a+side*pitch*.23
       const col=[0x93392e,0x273341,0xeee9db,0xaa9263][(j+r+side+1)%4]
       slab(x,y+.044,v-.19,.32,.044,.16,0xebe5d9)
       slab(x,y+.094,v-.19,.29,.072,.15,col)
       slab(x-.073,y+.149,v-.19,.145,.059,.15,col)
      }
     }
    }else if(display===1){
     // Pendant shades, table tops and chairs.
     metal(a,2.47,v-.31,.018,.64,.02,trim)
     metal(a,2.19,v-.31,.45,.16,.29,bronze)
     lamp(a,2.09,v-.31,.34,.054,.21,0xffcf78)
     slab(a,.97,v-.35,pitch*.86,.095,.59,0x865b3c)
     metal(a,.71,v-.35,.08,.54,.1,trim)
     for(const side of [-1,1]){
      slab(a+side*pitch*.31,.78,v-.16,.24,.47,.08,0x714a30)
      lamp(a+side*pitch*.22,1.05,v-.33,.16,.051,.13,0xe1d3ac)
     }
    }else if(display===2){
     for(let l=0;l<9;l++)slab(a+pitch*(l-4)*.105,1.51,v-.29,pitch*.066,1.95,.18,l%3?0xa58a69:0x745840)
     metal(a,1.54,v-.13,pitch*.77,.75,.11,0xd8c6a0)
     slab(a,1.54,v-.06,pitch*.68,.66,.05,0x3d5248)
    }else if(display===3){
     metal(a,2.18,v-.26,pitch,.035,.045,bronze)
     for(let l=-1;l<=1;l++){
      const x=a+l*pitch*.27
      metal(x,2.1,v-.26,.016,.16,.02,trim)
      slab(x,1.62,v-.3,pitch*.24,.79+.12*l,.23,(denim?[0x22405e,0x536b88,0x222838]:[0x794239,0xefe3c9,0x415453])[l+1])
      slab(x,1.92,v-.29,pitch*.31,.21,.24,(denim?[0x22405e,0x536b88,0x222838]:[0x794239,0xefe3c9,0x415453])[l+1])
     }
    }else for(let r=0;r<3;r++){
     const y=.54+r*.59
     slab(a,y,v-.34,pitch-.03,.07,.52,0x94745a)
     lamp(a,y+.044,v-.14,pitch-.13,.018,.05,0xffe0a5)
     for(let l=0;l<5;l++){
      const h=.12+.19*(.5+.5*Math.sin(j*l+style+r+l))
      slab(a+(l-2)*pitch*.16,y+h/2+.04,v-.32,pitch*.113,h,.18,[0xb29973,0x645043,0xe0d1b2,0x92553c,0x394948][(l+style+r)%5])
     }
    }
   }
   lamp(a,2.68,v-.42,pitch-.12,.064,.18,0xffe7bd)
  }
  glass(u,1.53,v+.07,w-.34,2.8,.027,convenience?0xb3cfbc:denim?0x67514a:i===542?0x9d998c:0x78a3a4)
  if(convenience){
   for(const [y,col] of [[1.07,0xe37326],[1.02,0x00815b],[.97,0xd34128]])lamp(u,y,v+.18,w-.25,.037,.02,col)
   for(let j=0;j<3;j++)lamp(s+.48+j*.53,1.8,v+.16,.48,.68,.018,[0xeccf79,0x95c9bd,0xe39d87][j])
  }
  if(i===202||i===187){
   for(let j=0;j<7;j++)slab(s+.14+j*.11,1.56,v+.24,.056,2.92,.109,0x855330)
   for(let j=0;j<5;j++)slab(u+(j-2)*.44,2.71,v+.24,.42,.62,.05,i===202?0x562527:0x292629)
  }
  if(denim||sport||i===542){
   const label=denim?'Levi’s':sport?(u< -6?'Reebok':'金品運動廣場'):'N E T'
   frame.lettering(u,3.15,v+.27,w-.05,.51,label,denim?'#9b1f24':sport?'#1b2026':'#e8e7df',i===542?'#1e2226':'#fff')
  }
  for(const y of [.17,2.39,2.89])metal(u,y,v+.13,w-.29,.074,.14,trim)
  slab(u,3.18,v+.04,w,.57,.32,tone)
  for(const y of [2.93,3.43])metal(u,y,v+.22,w,.034,.03,bronze)
  // A two-sided hanging panel carries a geometric motif rather than a fictitious name.
  if(style%3!==0&&i>400&&!evidence[i]){
   const x=s+.86
   for(const z of [-.8,-.21])metal(x,3.3,z,.04,.41,.038,trim)
   metal(x,2.935,-.5,.15,.74,.8,trim)
   for(const side of [-1,1]){
    metal(x+.081*side,2.935,-.5,.022,.68,.74,bronze)
    metal(x+.1*side,2.935,-.5,.02,.62,.68,tone)
    for(let l=-2;l<=2;l++)lamp(x+.118*side,2.93,-.50+l*.082,.018,.41-.11*Math.abs(l),.042,0xffdfa4)
   }
  }
  // No invented business names. Recessed slats and projecting caps define each bay.
  metal(u,3.94,.16,w-.04,.65,.28,evidence[i]?trim:tone)
  for(let j=s+.16;j<end-.1;j+=.16)metal(j,3.95,.31,.022,.55,.035,trim)
  metal(u,4.28,.14,w,.075,.54,trim)
  lamp(u,3.69,.33,w-.19,.018,.026,0xffebc5)
  for(const j of [s+.16,end-.16])metal(j,3.02,v+.18,.035,.86,.11,bronze)
 }
 function streets(frameFor){
  for(const [i,{origin,angle,start,end,depth,length}] of d.arcades){
   const frame=frameFor(origin,angle),{slab,pt,pillar}=frame
   const {arcade,base,metal,flowerBox,bench,glass}=local(pt,angle)
   const left=Math.min(start,0),right=Math.max(end,length)
   arcade(left,right,depth)
   const count=Math.max(1,Math.round((end-start)/5.6))
   const width=(end-start)/count
   // Retain all rear and party walls. Only the new street-facing edge gets glazing.
   const ring=d.ground[i][0]
   for(let j=0;j<ring.length;j++){
    const [x,z]=ring[j],[a,b]=ring[(j+1)%ring.length]
    const dist=(u,v)=>(u-origin[0])*Math.sin(angle)+(v-origin[1])*Math.cos(angle)
    if(Math.max(Math.abs(dist(x,z)+depth),Math.abs(dist(a,b)+depth))<.01)continue
    box((x+a)/2,soffit/2,(z+b)/2,Math.hypot(a-x,b-z),soffit,.16,0x89877f,-Math.atan2(b-z,a-x))
   }
   for(let k=0;k<count;k++){
    const at=start+k*width
    row(i,frame,at,at+width,depth,i+k)
    const u=at+.32
    pillar(u,-.12,.54,3.52,({202:0x202024,514:0x354044,544:0x8e8f8b,542:0xe8e8e4,543:0x585858})[i]??(k%2?0xc6bba7:0xafa99e))
    base(u,-.12,.54)
    metal(u+.33,1.69,-.18,.066,3.25,.072,0x79766f)
    if(k%2===0&&d.buildings[i][0]>6){
     slab(at+width/2,4.37,.29,width-.21,.13,.85,0x8d8676)
     metal(at+width/2,4.34,.72,width-.21,.084,.055,steel)
    }
   }
   if(i===514){
    // Keep the shallow infill inside its own parcel.
    metal(length/2,3.7,.8,length,.09,.98,steel)
   }
   streetsign(i,frame,local(pt,angle),start,end,depth,canvas,texture)
   if(i===544)bench(10,1.38)
   if(i===200)bench(14,1.7)
   if([544,200,80,542].includes(i))flowerBox(start+1.38,1.67)
  }
 }
 function finish(){
  // Tree wells are aligned to the Wufu sidewalk, with gaps in the metal grate.
  for(const [x,z,h,r] of d.trees){
   if(x<0||x>100||Math.abs(z+.354*x-162)>16.8||Math.abs(z+.354*x-162)<11)continue
   const angle=.34
   const pt=(u,v)=>[x+u*Math.cos(angle)+v*Math.sin(angle),z-u*Math.sin(angle)+v*Math.cos(angle)]
   const {metal,shade}=local(pt,angle)
   const w=Math.min(1.04,r*.21)
   metal(0,.068,0,w*2,.046,w*2,0x3a3127)
   for(const side of [-1,1]){
    metal(side*w,.11,0,.104,.15,2*w+.1,0x908a79)
    metal(0,.11,side*w,2*w,.15,.104,0x908a79)
    for(let u=-w+.08;u<w;u+=.083){
     const span=Math.abs(u)>.51?w:w-.51
     metal(u,.107,side*(w-span/2),.052,.044,span,steel)
    }
   }
   shade(0,0,w*3.1,w*3.1,.138)
  }
  const obj=new T.Object3D(),tint=new T.Color()
  for(const [mat,list] of batches){
   const m=new T.InstancedMesh(cube,mat,list.length)
   list.forEach(([x,y,z,w,h,l,col,a,roll],j)=>{
    obj.position.set(x,y,z);obj.rotation.set(0,a,roll,'YXZ');obj.scale.set(w,h,l);obj.updateMatrix()
    m.setMatrixAt(j,obj.matrix);m.setColorAt(j,tint.setHex(col))
   })
   m.castShadow=m.receiveShadow=mat===shiny
   if(mat===contact)m.renderOrder=1
   scene.add(m)
  }
  // Two local probes capture the actual opposite street, including its trees.
  d.captureStreet=renderer=>{
   const targets=d.reflections=glazing.map(()=>new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}))
   for(const [i,p] of [[0,[-25,3.5,24]],[1,[17,3.5,157]]]){
    const cam=new T.CubeCamera(.35,350,targets[i]);cam.position.set(...p)
    cam.update(renderer,scene)
   }
   glazing.forEach((mat,i)=>{
    mat.envMap=targets[i].texture;mat.reflectivity=.68;mat.combine=T.MixOperation;mat.needsUpdate=true
   })
  }
 }
 return {local,streets,row,finish}
}
