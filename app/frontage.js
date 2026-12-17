// The original triangles stay available in the LOD1 comparison layer.
// Interpolate every attribute, including the original UV, where the soffit cuts a wall.
export function clipRing(vertices,distance){
 const out=[]
 let a=vertices.at(-1),da=distance(a)
 for(const b of vertices){
  const db=distance(b)
  if(da*db<0)out.push(a.map((v,i)=>v+(b[i]-v)*da/(da-db)))
  if(db>=0)out.push(b)
  a=b;da=db
 }
 return out
}
export const soffit=3.64
export function upperStoreys(stream){
 const out=[]
 for(let j=0;j<stream.length;j+=15){
  const polygon=clipRing([0,5,10].map(k=>stream.slice(j+k,j+k+5)),p=>p[1]-soffit)
  for(let k=2;k<polygon.length;k++)out.push(...polygon[0],...polygon[k-1],...polygon[k])
 }
 return out
}
export function planArcades(d){
 d.arcades=new Map()
 for(const i of [400,202,200,111,80,62,92,64,544,542,546,543,112]){
  const {a:[x,z],b:[u,v]}=d.fronts.find(f=>f.i===i&&(f.depth||i===112))
  const length=Math.hypot(u-x,v-z),c=(u-x)/length,s=(v-z)/length
  const depth=4.25
  const local=([a,b])=>[(a-x)*c+(b-z)*s,(b-z)*c-(a-x)*s]
  const base=clipRing(d.buildings[i][1][0],p=>-depth-local(p)[1])
  const ends=base.map(local).filter(p=>Math.abs(p[1]+depth)<.001).map(p=>p[0])
  if(ends.length!==2)throw Error('請檢查騎樓邊線 '+i)
  d.ground[i]=[base]
  d.arcades.set(i,{origin:[x,z],angle:-Math.atan2(s,c),length,depth,start:Math.min(...ends),end:Math.max(...ends)})
  d.custom.add(i)
  d.native.add(i)
 }
 // Narrow OPEN frontage ends at the party wall with 541.
 const [[,,p,q]]=d.buildings[514][1],len=Math.hypot(q[0]-p[0],q[1]-p[1])
 const angle=-Math.atan2(q[1]-p[1],q[0]-p[0])
 d.arcades.set(514,{origin:p,angle,length:len,depth:3.43,start:0,end:len})
 d.ground[514]=[clipRing(d.buildings[514][1][0],([x,z])=>-3.43-(x-p[0])*Math.sin(angle)-(z-p[1])*Math.cos(angle))]
 d.custom.add(514)
}
