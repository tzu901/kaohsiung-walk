import {relief,surfaces} from './assets.js'
import {originalWalls} from './lod1.js'
import {displayMap} from './street.js'
import * as T from 'three'
import {columns} from './arcade.js'
import {furniture} from './road.js'

function sheet(){
 return {p:[],uv:[],quad(pts,u=0,v=0,w=1,h=1){
  for(const i of [0,1,2,0,2,3]){
   this.p.push(...pts[i]);this.uv.push(u+(i===1||i===2?w:0),v+(i>1?h:0))
  }
 }}
}
function render(scene,b,map,wall=false){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
 g.computeVertexNormals()
 const mat=wall?relief(map):new T.MeshLambertMaterial({map,side:T.DoubleSide})
 const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;scene.add(m)
}
export async function facades(scene,d,box,canvas,texture,renderer){
 await originalWalls(scene,d)
 d.beforeDetails=new Set(scene.children)
 const maps=d.originalOnly?[]:await surfaces(renderer)
 maps.forEach(m=>{m.colorSpace=T.SRGBColorSpace;m.anisotropy=4})
 const glazing=sheet(),walls=sheet(),roofs=sheet(),labels=sheet(),ink=canvas(2048,4096)

 const css=n=>'#'+n.toString(16).padStart(6,'0')
 let index=0
 function sign(text,x,y,z,w,h,angle,bg,fg=0xfff8dc){

  const i=index++,ox=i%4*512,oy=Math.floor(i/4)*64
  if(oy>=4096)return
  ink.fillStyle=css(bg);ink.fillRect(ox,oy,512,64)
  ink.save();ink.translate(ox+256,oy+32)
  ink.font='bold 46px Microsoft JhengHei, sans-serif'
  ink.textAlign='center';ink.textBaseline='middle';ink.fillStyle=css(fg)
  ink.scale(Math.min(1.14,454/ink.measureText(text).width),1)
  ink.fillText(text,0,1)
  ink.restore()
  function face(a){
   const co=Math.cos(a),si=Math.sin(a)
   const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+co*u*w/2+si*.111,y+v*h/2,z-si*u*w/2+co*.111])

   labels.quad(pts,(ox+2)/2048,1-(oy+62)/4096,508/2048,60/4096)
  }
  box(x,y,z,w+.04,h+.04,.20,bg,angle);face(angle);if(bg===0x08755b)face(angle+Math.PI)
 }
 furniture(box,sign,d)
 if(d.originalOnly){
  render(scene,labels,texture(ink))
  return
 }
 function wall(i,r,y,H,level){
  r.forEach(([x,z],j)=>{
   const [u,v]=r[(j+1)%r.length],dx=u-x,dz=v-z,L=Math.hypot(dx,dz)
   const count=Math.min(15,Math.max(1,Math.round(L/(level?5:5.8)))),rows=level?Math.max(1,Math.round((H-y)/3.25)):1
   for(let k=0;k<count;k++)for(let l=0;l<rows;l++){
    const a=k/count,b=(k+1)/count,lo=y+(H-y)*l/rows,hi=y+(H-y)*(l+1)/rows
    walls.quad([[x+a*dx,lo,z+a*dz],[x+b*dx,lo,z+b*dz],[x+b*dx,hi,z+b*dz],[x+a*dx,hi,z+a*dz]],
     (i%20+.013)/20,1-(Math.floor(i/20)*2+level+.98)/72,.974/20,.96/72)
   }
   if(level&&L>2)box((x+u)/2,H+.20,(z+v)/2,L,.4,.18,0xbcb4a8,-Math.atan2(dz,dx))
  })
 }
 for(const [i,[h,rings]] of d.buildings.entries()){
  const id=d.ids[i]
  if(d.vacant===d.buildings[i]||d.native.has(i)||d.station===d.buildings[i]||['1NC624RGAP','1NBVP4RE1H','1NBP44RFCB','1NC2F4RF9U'].includes(id))continue
  const pts=rings.map(r=>r.map(([x,z])=>new T.Vector2(x,z))),all=pts.flat()
  const bounds=new T.Box2().setFromPoints(all),size=bounds.getSize(new T.Vector2())
  const split=Math.min(3.55,h)
  for(const r of d.ground[i]||rings)wall(i,r,0,split,0)
  if(h>split)for(const r of rings)wall(i,r,split,h,1)
  for(const tri of T.ShapeUtils.triangulateShape(pts[0],pts.slice(1)))for(const idx of tri){
   const {x,y:z}=all[idx]
   roofs.p.push(x,h,z)
   roofs.uv.push((i%20+.02+.96*(x-bounds.min.x)/size.x)/20,1-(Math.floor(i/20)+.02+.96*(z-bounds.min.y)/size.y)/36)
  }
 }

 for(const [x,z,num] of [[-4.4,-123.2,3]]){
  for(const side of [-1,1])sign('R9   中央公園站  '+num,x-1.44*side,3.17,z+13.21*side,5.8,.86,-.109+(side<0?Math.PI:0),0x13524e)
 }
 for(const f of d.fronts){
  if(d.custom.has(f.i))continue
  const {a:[x,z],b:[u,v],depth,i}=f
  const L=Math.hypot(u-x,v-z),ax=(u-x)/L,az=(v-z)/L,angle=-Math.atan2(az,ax)
  const pt=(s,o)=>[x+ax*s-az*o,z+az*s+ax*o]
  const piece=(s,y,o,w,h,t,col)=>{const [a,b]=pt(s,o);box(a,y,b,w,h,t,col,angle)}
  const stone=i%2?0xd4c6b1:0xe5e0d5
  const hotel=['1NC644REPW','1NC5S4REMP'].includes(d.ids[i])
  const name=f.name?.replace('高雄市政府警察局新興分局','').replace('高雄中央公園英迪格酒店','HOTEL INDIGO')
  if(name){
   const [a,b]=pt(L/2,.137),w=Math.min(L-.24,Math.max(4.5,name.length*.53))
   const type=/旅舍|酒店/.test(name)?'hotel':/警察|派出所/.test(name)?'police':/電信/.test(name)?'telecom':'other'
   const color=type==='hotel'?0x243941:type==='police'?0x143d70:type==='telecom'?0x2072a5:/藥|醫/.test(name)?0x207554:/餐|麵|茶/.test(name)?0x943829:0x28475c
   if(L>5&&name.length<=7&&d.buildings[i][0]>8){
    const [sx,sz]=pt(.52,.62)
    for(const [row,char] of Array.from(name).entries())sign(char,sx,7.4-row*.46,sz,.64,.46,angle+Math.PI/2,color)
   }
   if(type==='police'||type==='hotel'){
    for(const side of [-1,1])piece(L/2+side*Math.min(1.4,L*.27),1.62,.08,.12,2.84,.18,color)
    piece(L/2,2.83,.34,Math.min(L,4.5),.13,.85,type==='police'?0xe3e6e9:0x826d4e)
   }
   piece(L/2,3.18,.03,L,.82,.12,color)
   sign(name,a,3.18,b,w,.69,angle,color)
   piece(L/2,3.64,.13,L,.09,.43,0x454b4a)
  }
  if(d.native.has(i)){
   // Follow the surveyed street edge, leaving the original image unobstructed.
   const H=d.buildings[i][0]
   if(H>4&&L>2.7){
    piece(L/2,3.55,.24,L,.12,.61,0x656562)
    piece(L/2,3.46,.49,L,.075,.1,0xb6b3ab)
    piece(L/2,.12,.05,L,.24,.12,0x696561)
    piece(.13,H/2,.08,.084,H,.09,0x848583)
    piece(L/2,H-.04,.095,L,.17,.24,0xadaea9)
    for(let y=1;y<H;y+=3.2)piece(.13,y,.085,.14,.067,.16,0x4a5356)
   }
   continue
  }
  if(depth){
   piece(L/2,3.5,-depth/2,L,.20,depth+.32,stone)
   piece(L/2,.035,-depth/2,L,.07,depth+.12,0x968e83)
   for(const [a,b] of columns(f)){
    box(a,1.73,b,.46,3.46,.46,stone,angle)
    box(a,.35,b,.51,.7,.51,0x625d55,angle)
    box(a,3.16,b,.67,.32,.67,stone,angle)
   }
   for(let j=.1;j<L;j+=.75)piece(j,.073,-depth/2,.015,.007,depth,0x5e5b51)
   for(let j=.5;j<depth;j+=.6)piece(L/2,.073,-j,L,.007,.013,0x5e5b51)
  }
  const n=Math.max(1,Math.round(L/6)),w=L/n
  for(let j=0;j<n;j++){
   const s=(j+.5)*w,off=-depth+.12
   piece(s,3.82,.12,w-.04,.12,.91,stone)
   piece(s,3.16,-depth*.6,1.12,.08,.16,0xffffdd)
   if((i+j)%4!==0||name||hotel){
    for(const side of [-1,1]){
     const at=s+side*w*.235
     const corner=(a,h)=>{const [u,v]=pt(a,off+.08);return [u,h,v]}
     glazing.quad([corner(at-w*.207,.38),corner(at+w*.207,.38),corner(at+w*.207,2.7),corner(at-w*.207,2.7)],((hotel?3:(i+j)%3)+.004)/4,0,.248,1)
     piece(at,1.41,off,w*.447,2.66,.09,0x263a3c)
     piece(at,1.55,off+.05,w*.422,2.27,.045,[0x44575a,0x566461,0x45585c][i%3])
     piece(at,2.25,off+.09,w*.432,.065,.08,0x222c2c)
     piece(at,1.2,off+.12,w*.424,.055,.02,0xe6cf94)
     piece(s+side*.18,1.18,off+.17,.04,.54,.04,0xd0cabe)
     if(!name&&j%2===0){
      for(let row=0;row<3;row++)piece(at,1.53+row*.18,off+.09,w*.3,.09,.02,0x627571)
     }
    }
   }
   if(!name&&j%4===0)for(let k=0;k<19;k++)piece(s,.22+k*.137,off+.16,w-.22,.128,.055,0x88928e)
   if(!hotel&&d.buildings[i][0]>6.8){
    piece(s,4.08,.19,w*.73,.12,.42,stone)
    for(const side of [-1,1])piece(s+side*w*.34,5.11,.09,.065,2,.12,0x465356)
    if(i%3===0)for(let n=-3;n<=3;n++)piece(s+n*w*.09,5.09,.18,.032,1.96,.034,0x546060)
   }
   if(!hotel&&i%3!==1&&d.buildings[i][0]>8){
    piece(s,6.82,.38,w-.2,.21,.89,stone)
    for(const h of [7.02,7.77])piece(s,h,.78,w-.2,.055,.055,0x474b4b)
    for(let k=.2;k<w-.1;k+=.27)piece(j*w+k,7.36,.78,.035,.82,.035,0x575a5b)
   }
   if(!hotel&&i%3===1){
    piece(s+.25*w,4.43,.25,.98,.65,.5,0xdedcd5)
    for(let k=0;k<7;k++)piece(s+.25*w,4.21+k*.07,.506,.83,.038,.025,0x6e7675)
   }
  }
 }
 render(scene,glazing,displayMap(canvas,texture));render(scene,walls,maps[0],true);render(scene,roofs,maps[1]);render(scene,labels,texture(ink))
}
