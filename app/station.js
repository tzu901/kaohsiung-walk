import * as T from 'three'
import {exit2,descent,b1,lower,slope} from './elevation.js'

// Clip the street and sidewalk at exactly the same opening. Both meshes use
// projected scene coordinates, with the street rotated onto the XZ plane.
export function openShaft(material){
 const [x,z]=exit2.origin,c=Math.cos(exit2.angle),s=Math.sin(exit2.angle)
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 shaft;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec2 relative=(modelMatrix*vec4(position,1.)).xz-vec2(${x},${z});
   shaft=mat2(${c},${s},${-s},${c})*relative;`)
  shader.fragmentShader='varying vec2 shaft;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
   #include <clipping_planes_fragment>
   if(abs(shaft.x)<2.97 && shaft.y>${exit2.back} && shaft.y<${descent.start}) discard;`)
 }
}

export function buildStation(scene,d,canvas,texture){
 const root=new T.Group()
 root.position.set(exit2.origin[0],0,exit2.origin[1]);root.rotation.y=exit2.angle
 root.name='R9 • Central Park / B1'
 scene.add(root)
 const parts=[],silver=0xa1a7a5,trim=0x3f494d,white=0xfefcef,glass=0x548185
 const obstacles=d.b1Obstacles=[]
 const slab=(x,y,z,w,h,l,col,tilt=0)=>parts.push([x,y,z,w,h,l,col,tilt])
 const block=(x,z,w,l)=>obstacles.push([x,z,w,l])
 function print(x,y,z,w,h,angle,paint){
  const ctx=canvas(1024,Math.round(1024*h/w))
  paint(ctx,ctx.canvas.width,ctx.canvas.height)
  const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture(ctx)}))
  p.rotation.y=angle;p.position.set(x,y,z);root.add(p)
 }
 function sign(x,y,z,w,h,rot,title,sub,accent='#c82944'){
  print(x,y,z,w,h,rot,(ctx,W,H)=>{
   ctx.fillStyle='#192930';ctx.fillRect(0,0,W,H)
   ctx.fillStyle=accent;ctx.fillRect(0,0,18,H)
   ctx.textBaseline='middle';ctx.fillStyle='#fffef3';ctx.textAlign='center'
   ctx.font='bold '+H*.46+'px Microsoft JhengHei, sans-serif'
   ctx.fillText(title,W/2,H*.34,W*.91)
   ctx.font=H*.235+'px Arial';ctx.fillStyle='#e0e8e8';ctx.fillText(sub,W/2,H*.77,W*.93)
  })
 }
 const {start,steps,tread,drop}=descent
 const top=slope(start),length=start-lower
 // Two grooved escalator flights with a shared divider, walked like stairs.
 for(let i=0;i<steps;i++){
  const y=top-(i+1)*drop,v=start-(i+.5)*tread
  slab(0,y-.135,v,5.9,.27,tread,0x454e52)
  slab(0,y,v,5.88,.018,tread-.02,i%2?0x777e80:0x757b7e)
  slab(0,y+.013,v+tread*.44,5.8,.015,.027,0xf3cc51)
  for(let j=-34;j<=34;j++)slab(j*.082,y+.011,v,.012,.009,tread-.04,0x565c5e)
 }
 const tilt=-Math.atan2(top-b1,length),run=Math.hypot(length,top-b1)
 for(const x of [-2.66,.89,2.66]){
  for(const [y,w,h,color] of [[.13,.24,.42,silver],[.59,.082,.61,0x709193],[.92,.14,.12,0x20292c]]){
   slab(x,(top+b1)/2+y,(start+lower)/2,w,h,run,color,tilt)
   for(const [level,end] of [[top,start+.31],[b1,lower-.31]])slab(x,level+y,end,w,h,.68,color)
  }
 }
 const height=3.94,ceiling=b1+height
 for(const side of [-1,1]){
  slab(side*3,(b1+1.05)/2,-3.06,.18,1.05-b1,19.78,0xacaeaa)
  for(let i=0;i<16;i++)slab(side*2.89,(b1+1)/2,6.65-i*1.25,.05,1-b1,.028,0x7e8583)
  slab(side*2.89,.87,-3.06,.08,.08,19.78,white)
  slab(side*2.91,(ceiling+.98)/2,-11,.13,.98-ceiling,4,0xa4a9a7)
 }
 slab(0,(ceiling+1)/2,-12.93,6,.98-ceiling,.14,0xbfc1bc)
 slab(0,ceiling,-10.8,6,.16,4.32,0x989e9e)
 sign(0,ceiling+1.38,-12.82,4,.7,0,'R9　中央公園站','Central Park Station')
 sign(0,top+2.58,7,3.9,.64,0,'↓　乘車   B1　穿堂層','To Trains   /   Concourse')
 for(const x of [-1.6,1.6])slab(x,4.31,7,.04,.83,.04,trim)
 // B1 local axes: north is decreasing z, the fare line is west of the passage.
 const floor=canvas(1024,1024)
 floor.fillStyle='#828889';floor.fillRect(0,0,1024,1024)
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
  const tone=183+(i*19+j*5)%9
  floor.fillStyle='rgb('+tone+','+(tone+1)+','+(tone-3)+')'
  floor.fillRect(i*128+1,j*128+1,126,126)
 }
 floor.fillStyle='#787e7e';floor.fillRect(0,0,50,1024)
 const tiles=texture(floor)
 function pavement(x,z,w,l){
  const map=tiles.clone();map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(w/5,l/5);map.needsUpdate=true
  const mesh=new T.Mesh(new T.PlaneGeometry(w,l),new T.MeshBasicMaterial({map}))
  mesh.rotation.x=-Math.PI/2;mesh.position.set(x,b1,z);root.add(mesh)
 }
 pavement(0,(-83+lower)/2,6,83+lower)
 pavement(-9,-108,24,50)
 function sideWall(x,z,len,face){
  slab(x,b1+2,z,.16,4,len,0xb8bdbb)
  for(const h of [.16,1.05,2.12,3.26])slab(x+face*.09,b1+h,z,.04,h<.2?.3:.02,len,0x687472)
  for(let j=0;j<len;j+=1.45)slab(x+face*.09,b1+2,z+len/2-j,.03,4,.018,0x757f80)
 }
 sideWall(3,-73,120,-1);sideWall(-3,-48,70,1);sideWall(-21,-108,50,1)
 slab(-12,b1+2,-83,18,4,.15,0xbcc0bb)
 slab(-9,b1+2,-133,24,4,.15,0xbcc0bb)
 slab(0,ceiling,-48,6,.16,70,0x868e8e)
 slab(-9,ceiling,-108,24,.16,50,0x868e8e)
 for(let i=0;i<120;i++){
  const v=-13.5-i,hall=v< -83
  slab(hall?-9:0,ceiling-.1,v,hall?24:6,.07,.06,trim)
  for(let x=1.95;x>(hall?-21:-3);x-=3.8){
   slab(x,ceiling-.12,v,.41,.07,1,0x525e61)
   if(i%4!==3)slab(x,ceiling-.17,v,.23,.055,.94,white)
  }
 }
 // Direction signs, enamel station strips and recessed wall lightboxes
 for(const v of [-17,-42,-68,-93]){
  for(const x of [-1.84,1.84])slab(x,b1+3.57,v,.04,.55,.04,trim)
  slab(0,b1+3.04,v,4.2,.69,.14,trim)
  sign(0,b1+3.04,v+.08,4.15,.64,0,v===-93?'←　乘車　售票處':'↑　乘車　售票處','To Trains   /   Tickets')
  sign(0,b1+3.04,v-.08,4.15,.64,Math.PI,'↑　出口 2　新堀江','Exit 2   /   Shinkuchan','#efc653')
 }
 for(let i=0;i<8;i++){
  const x=i%2?2.83:-2.83,v=-21-i*8
  sign(x,b1+1.8,v,3.65,.78,x<0?Math.PI/2:-Math.PI/2,'R9　中央公園','Central Park')
 }
 for(let j=0;j<3;j++)slab(-.63+j*.085,b1+.012,-56,.044,.02,91,0xc8ae62)
 for(let j=0;j<3;j++)slab(-5.2,b1+.013,-101+j*.085,9.3,.022,.044,0xc8ae62)
 // Local contact shading under equipment, independent of the outdoor solar clock.
 const shade=canvas(128,128),fade=shade.createRadialGradient(64,64,20,64,64,64)
 fade.addColorStop(0,'rgba(22,31,39,.46)');fade.addColorStop(1,'rgba(22,31,39,0)')
 shade.fillStyle=fade;shade.fillRect(0,0,128,128)
 const ao=new T.MeshBasicMaterial({map:texture(shade),transparent:true,depthWrite:false})
 function shadow(x,z,w,l){
  const p=new T.Mesh(new T.PlaneGeometry(w,l),ao)
  p.rotation.x=-Math.PI/2;p.position.set(x,b1+.006,z);root.add(p)
 }
 shadow(-12,-108,7,11)
 for(const side of [-1,1])shadow(side*3,-49,1.8,114)
 // The service island occupies the middle of the two banks of fare gates.
 block(-12,-108,3.6,5.2)
 for(const [y,w,h,l,col] of [[.49,3.6,.98,5.2,silver],[1.68,3.36,1.4,5,glass],[2.5,3.8,.25,5.4,trim]]){
  slab(-12,b1+y,-108,w,h,l,col)
 }
 for(let z=-110.4;z<=-105.6;z+=1.2)slab(-10.3,b1+1.7,z,.09,1.45,.07,trim)
 // Brushed steel plinth, counter shelf, safety glazing and ticket windows.
 for(const h of [.09,.91,1.04,2.31])slab(-10.17,b1+h,-108,.16,.067,5.27,trim)
 for(const z of [-109.2,-108,-106.8]){
  slab(-10.04,b1+.99,z,.49,.072,1.17,0x343f40)
  slab(-10.18,b1+1.23,z,.14,.38,.58,0x172627)
  slab(-10.105,b1+1.23,z,.022,.26,.46,0x7fbfc6)
  slab(-10.26,b1+1.86,z,.06,.047,1.14,0xabc8c9)
  slab(-10.27,b1+2.13,z,.08,.073,.98,0x9db2ac)
  slab(-10.17,b1+.45,z,.085,.77,.025,0x757979)
 }
 sign(-10.05,b1+2.55,-108,3.1,.53,Math.PI/2,'服務台','Information')
 for(const dir of [-1,1]){
  for(let i=0;i<6;i++){
   const v=-108+dir*(3.1+i*1.27)
   shadow(-12,v,3.8,1.5)
   slab(-11.042,b1+.5,v,.07,.88,.33,0x465357)
   slab(-11,b1+.49,v,.02,.56,.27,0x919b9a)
   slab(-11.026,b1+.12,v,.14,.12,.4,trim)
   slab(-12,b1+.49,v,1.84,.98,.37,silver)
   slab(-12,b1+1,v,1.87,.08,.39,trim)
   slab(-11.23,b1+1.05,v,.28,.04,.29,0x4385a5)
   slab(-10.99,b1+.85,v,.035,.085,.19,0x5dea99)
   if(i<5)slab(-12,b1+.59,v+dir*.64,.09,.51,.93,0x719996)
  }
  sign(-10.69,b1+2.87,-108+dir*6.3,4,.56,Math.PI/2,'↓　進站乘車','To Platforms','#cf3246')
  for(const v of [-108+dir*4.7,-108+dir*7.9])slab(-10.74,b1+3.52,v,.046,.76,.05,trim)
  slab(-10.78,b1+2.87,-108+dir*6.3,.14,.6,4.05,trim)
  for(let j=0;j<2;j++){
   const v=-108+dir*(12+j*8)
   slab(-12,b1+1.92,v,1.09,3.84,.97,0xb6bcb7)
   slab(-12,b1+.28,v,1.16,.56,1.04,0x747b7b)
  }
  slab(-12,b1+.55,-108+dir*17.3,.09,1.1,15.4,0x94b5b1)
  slab(-12,b1+1.12,-108+dir*17.3,.14,.08,15.4,trim)
  const z=-108+dir*14
  for(const face of [-1,1]){
   const rot=face===1?0:Math.PI
   sign(-6.17,b1+2.87,z+face*.43,3.55,.61,rot,'售票　加值','Tickets  /  Add Value','#42b2c9')
  }
  slab(-6.17,b1+2.85,z,3.63,.72,.84,trim)
  for(const x of [-7.5,-4.85])slab(x,b1+3.54,z,.045,.7,.05,trim)
  shadow(-6.2,z,6.2,2.7)
  for(let i=0;i<3;i++){
   const x=-5-i*1.17
   block(x,z,1.15,.84)
   slab(x,b1+1.21,z,1.15,2.42,.84,0xa8a89f)
   for(const face of [-1,1]){
    const rot=face===1?0:Math.PI
    sign(x,b1+2.1,z+face*.43,1.12,.29,rot,'自動售票機','Ticket Machine','#2775a0')
    slab(x,b1+1.31,z+face*.43,.94,.63,.04,trim)
    print(x,b1+1.31,z+face*.46,.88,.57,rot,(ctx,w,h)=>{
     ctx.fillStyle='#e0eddd';ctx.fillRect(0,0,w,h)
     for(const [color,dx,dy] of [['#d04849',0,1],['#ed951f',1,0]]){
      ctx.fillStyle=color
      for(let k=-5;k<6;k++){
       const u=w*.48+k*dx*80,v=h*.52+k*dy*54
       ctx.fillRect(u,v,dx*80+8,dy*54+8)
       ctx.beginPath();ctx.arc(u,v,14,0,7);ctx.fill()
      }
     }
    })
    slab(x,b1+.79,z+face*.44,.37,.1,.06,trim)
   }
  }
 }
 block(-12,-108,1.86,50)
 sign(-9,b1+2.3,-132.9,6,.87,0,'R9　中央公園','Central Park')
 // Ceiling light strips cast repeating soft pools on the stainless steel and tile.
 const finish=new T.MeshBasicMaterial()
 finish.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 indoor; varying vec3 faceDir;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   indoor=(instanceMatrix*vec4(position,1.)).xyz;
   faceDir=normal;`)
  shader.fragmentShader='varying vec3 indoor; varying vec3 faceDir;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float h=indoor.y+7.3;
   float pool=cos(1.57*indoor.z+.9);
   float lights=.77+.11*pool+.13*smoothstep(.0,3.6,h);
   lights*=.6+.4*smoothstep(.0,.6,h);
   lights*=.84+.16*faceDir.y+.06*faceDir.x;
   if(faceDir.y<-.5 && h>3.5)lights=.68+.11*pool;
   if(diffuseColor.r>.93)lights=1.3;
   diffuseColor.rgb*=lights;
   if(h<2.6 && abs(faceDir.x)>.5 && indoor.x< -4. && indoor.x> -15.)
    diffuseColor.rgb+=.095*pow(.5+.5*cos(indoor.z*4.+h*3.),4.);
  `)
 }
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),finish,parts.length)
 const t=new T.Object3D(),color=new T.Color()
 parts.forEach(([x,y,z,w,h,l,col,angle],i)=>{
  t.position.set(x,y,z);t.scale.set(w,h,l);t.rotation.set(angle,0,0);t.updateMatrix()
  mesh.setMatrixAt(i,t.matrix);mesh.setColorAt(i,color.setHex(col))
 })
 root.add(mesh)
}
