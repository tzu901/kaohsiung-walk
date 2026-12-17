// Local metres. fx,fz are the unit forward vector of the vehicle.
export function vehicleTrack(line){
 // Smooth over a short wheelbase and retain the original distance coordinate
 // so stop lines and the source centreline use the same stationing.
 const length=line.length,n=Math.ceil(length*2)
 const x=new Float64Array(n+1),z=new Float64Array(n+1)
 for(let i=0;i<=n;i++){
  const s=i*length/n,r=Math.min(1.8,s,length-s)
  const a=line.at(s-r),b=line.at(s),c=line.at(s+r)
  x[i]=(a.x+2*b.x+c.x)/4;z[i]=(a.y+2*b.y+c.y)/4
 }
 function pose(s,kind){
  const t=Math.min(n,Math.max(0,s*n/length)),i=Math.min(n-1,Math.floor(t)),f=t-i
  const l=Math.max(0,i-3),r=Math.min(n,i+3)
  const dx=(x[r]-x[l])*(1-f)+(x[Math.min(n,r+1)]-x[Math.min(n,l+1)])*f
  const dz=(z[r]-z[l])*(1-f)+(z[Math.min(n,r+1)]-z[Math.min(n,l+1)])*f
  const norm=Math.sqrt(dx*dx+dz*dz)||1,car=kind==='car'
  return {x:x[i]+(x[i+1]-x[i])*f,z:z[i]+(z[i+1]-z[i])*f,
   fx:dx/norm,fz:dz/norm,halfWidth:car?.97:.37,halfLength:car?2.15:.84}
 }
 return {length,pose,at:s=>{const p=pose(s);return {x:p.x,y:p.z}}}
}

export function touches(box,x,z,radius){
 const dx=x-box.x,dz=z-box.z
 const side=Math.max(0,Math.abs(dx*box.fz-dz*box.fx)-box.halfWidth)
 const front=Math.max(0,Math.abs(dx*box.fx+dz*box.fz)-box.halfLength)
 return side*side+front*front<radius*radius
}

// Separating-axis test against both oriented rectangles.
export function overlap(a,b){
 const x=b.x-a.x,z=b.z-a.z
 if(x*x+z*z>23)return false
 const c=Math.abs(a.fx*b.fx+a.fz*b.fz),s=Math.abs(a.fx*b.fz-a.fz*b.fx)
 return Math.abs(x*a.fx+z*a.fz)<a.halfLength+c*b.halfLength+s*b.halfWidth&&
  Math.abs(x*a.fz-z*a.fx)<a.halfWidth+c*b.halfWidth+s*b.halfLength&&
  Math.abs(x*b.fx+z*b.fz)<b.halfLength+c*a.halfLength+s*a.halfWidth&&
  Math.abs(x*b.fz-z*b.fx)<b.halfWidth+c*a.halfWidth+s*a.halfLength
}

export function occupancy(){
 const cells=new Map()
 const key=(x,z)=>Math.floor(x/6)*256+Math.floor(z/6)
 function remove(a){
  if(!a.box)return
  const bin=cells.get(key(a.box.x,a.box.z))
  bin.delete(a)
  a.box=null
 }
 function place(a,box){
  remove(a)
  const k=key(box.x,box.z)
  if(!cells.has(k))cells.set(k,new Set())
  cells.get(k).add(a)
  a.box=box
 }
 function occupied(b,ignore){
  const k=key(b.x,b.z)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const bin=cells.get(k+i*256+j)
   if(bin)for(const other of bin)if(other!==ignore&&overlap(b,other.box))return true
  }
  return false
 }
 function nearby(b,visit){
  const k=key(b.x,b.z)
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const bin=cells.get(k+i*256+j)
   if(bin)for(const other of bin)if(visit(other))return true
  }
  return false
 }
 return {remove,place,occupied,nearby,clear:()=>cells.clear()}
}
