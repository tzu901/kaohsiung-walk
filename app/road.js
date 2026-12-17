import {curb} from './surface.js'
export {markings} from './markings.js'
export function grate(box,x,z,a){
 // Apply the same local-to-world transform to frame, rim and slats.
 const part=(u,v,w,l,y,h,color)=>box(x+u*Math.cos(a)+v*Math.sin(a),y,z-u*Math.sin(a)+v*Math.cos(a),w,h,l,color,a)
 part(0,0,.48,.88,.012,.023,0x212626)
 for(const s of [-1,1]){
  part(.221*s,0,.038,.88,.026,.018,0x555958)
  part(0,.421*s,.404,.038,.026,.018,0x555958)
 }
 for(let j=-4;j<=4;j++)part(0,j*.088,.404,.037,.026,.018,0x646967)
}
export function furniture(box,sign,d){
 sign('← 中央公園    R9 ↑',-67,3.25,155,3.6,.64,0,0x08755b)
 box(-67,1.5,155,.095,3,.095,0x626968)
 sign('行人穿越道',-35,2.75,151,1.45,.54,Math.PI,0x1b5a84)
 box(-35,1.28,151,.084,2.56,.084,0x616567)
 // Road signs, signals and cabinets at the Zhongshan / Wufu junction
 for(const [x,z,angle,label] of [[-68,157,0,'五福二路'],[-32,186,Math.PI,'五福三路'],[-32,150,Math.PI/2,'中山一路'],[-69,208,-Math.PI/2,'中山二路']]){
  const cx=Math.cos(angle),sz=-Math.sin(angle)
  box(x,3.45,z,.22,6.9,.22,0x536466)
  box(x+cx*4,6.8,z+sz*4,8.3,.16,.16,0x495b60,angle)
  box(x+cx*7,6.28,z+sz*7,1.62,.60,.36,0x252f31,angle)
  for(const side of [-1,1])for(let j=-1;j<=1;j++){
   const off=7+j*.48
   d.lenses.push({index:d.boxCount(),axis:cx===0||Math.abs(cx)<.1?1:0,
    state:j===0?'amber':j*side===1?'green':'red',color:j===0?0xffb321:j*side===1?0x28ed90:0xff3625})
   box(x+cx*off-sz*.2*side,6.28,z+sz*off+cx*.2*side,.29,.29,.08,j===0?0x534533:j*side===1?0x2fa881:0x852c2b,angle)
  }
  sign(label,x+cx*2.7,6.12,z+sz*2.7,4,1.08,angle,0x08755b,0xffffff)
  box(x,1,z+1,.75,2,.55,0x808d81,angle)
 }
 for(let z=-205;z<150;z+=26)for(const s of [-1,1]){
  // Keep the east-side lamp clear of the exit 2 canopy and platform.
  const x=-34.6-z*.109+s*13.65-(s===1&&z>=97&&z<=125?3.5:0)
  box(x,3.8,z,.15,7.6,.15,0x586060)
  box(x-s,7.5,z,2.15,.14,.14,0x586060)
  box(x-s*2,7.4,z,.92,.2,.42,0xece9d8)
 }
 // Wufu curb faces follow the surveyed sidewalk edges, leaving side streets open.
 for(const [x,z,u,v] of [[-22.32,180.78,2.69,171.87],[5.37,173.02,29.23,164.56],
  [43.96,159.43,86.3,144.4],[-19.25,156.29,48.98,132.27],[67.29,127.84,71.89,126.23]]){
  const length=Math.hypot(u-x,v-z),n=Math.ceil(length/1.22),angle=-Math.atan2(v-z,u-x)
  for(let i=0;i<n;i++){
   const t=(i+.5)/n
   const lip=curb(x+(u-x)*t,z+(v-z)*t)*2.2
   box(x+(u-x)*t,lip/2,z+(v-z)*t,length/n-.018,lip,.2,i%3?0xaba89f:0xb3b1a8,angle)
  }
 }
 // The central railing in the east-facing street photograph stops at the crossing.
 const a=Math.atan2(109,308)
 for(const [start,end] of [[3,49],[54,81]]){
  const at=(x,y,w,h,l,col)=>box(x,y,171-(x+26)*109/308,w,h,l,col,a)
  at((start+end)/2,.09,(end-start)/Math.cos(a),.18,.62,0x999789)
  for(const y of [.36,1.02])at((start+end)/2,y,(end-start)/Math.cos(a),.06,.074,0x494f50)
  for(let x=start;x<=end;x+=.25){
   const main=Number.isInteger(x)
   at(x,.66,main?.063:.023,main?.98:.68,main?.073:.027,0x505758)
   if(main)at(x,1.11,.089,.056,.093,0xb89b5d)
  }
 }
 // Street grates and bollards along the R9 entrance
 for(let z=-58;z<145;z+=9){
  const x=-48.35-z*.109
  grate(box,x,z,-Math.atan(.109))
 }
 for(let i=0;i<10;i++){
  const x=-51.1+i*.31,z=1-i*2.8
  box(x,.4,z,.16,.8,.16,0x454e4c);box(x,.68,z,.17,.07,.17,0xffce68)
 }
}
