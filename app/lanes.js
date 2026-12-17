// Shared by the pavement drawing and traffic. Local Z increases south.
export const roads={
 north:[-9,-234,-51,151],south:[-46,208,-15,298],
 east:[-26,171,282,62],west:[-289,261,-81,191]
}
export const dividers=[3.2,6.5,9.7]
export const centres=dividers.map((v,i)=>(v+(dividers[i-1]||0))/2)

function lane(axis,reverse,width){
 const [x,z,u,v]=axis
 const length=Math.hypot(u-x,v-z),sign=reverse?-1:1
 const dx=(u-x)*sign/length,dz=(v-z)*sign/length
 const start=[(reverse?u:x)-width*dz,(reverse?v:z)+width*dx]
 const end=[start[0]+dx*length,start[1]+dz*length]
 function boundary(p,direction){
  const a=dx*direction,b=dz*direction
  const t=Math.min((304*Math.sign(a)-p[0])/a,(304*Math.sign(b)-p[1])/b)
  return [p[0]+a*t,p[1]+b*t]
 }
 return {dx,dz,start,end,entry:boundary(start,-1),exit:boundary(end,1)}
}

export function alignedRoute(spec,index){
 if(spec.axis==null)return feeder(spec)
 const vertical=spec.axis===0
 const [x,z]=spec.path[0]
 const reverse=vertical?z>0:x>0
 const pair=vertical?[roads.north,roads.south]:[roads.west,roads.east]
 if(reverse)pair.reverse()
 const width=centres[index%2]
 const a=lane(pair[0],reverse,width),b=lane(pair[1],reverse,width)
 const path=[a.entry,a.end]
 const stop=Math.hypot(a.entry[0]-a.end[0],a.entry[1]-a.end[1])-(vertical&&!reverse?8.4:3.5)
 // Join the straight approaches with matching tangents through the intersection.
 const length=Math.hypot(b.start[0]-a.end[0],b.start[1]-a.end[1])/3
 for(let i=1;i<24;i++){
  const t=i/24,s=1-t
  path.push([0,1].map(k=>{
   const p=a.end[k],q=b.start[k],axis=k?'dz':'dx'
   return s*s*s*p+3*s*s*t*(p+length*a[axis])+3*s*t*t*(q-length*b[axis])+t*t*t*q
  }))
 }
 path.push(b.start,b.exit)
 return {...spec,path,stop}
}

// Side streets keep their measured routes. On a shared boulevard section,
// move parallel segments to the outer lane, retaining the connecting turns.
function feeder(spec){
 const path=spec.path.map(p=>p.slice())
 for(let i=1;i<path.length;i++){
  const [x,z]=spec.path[i-1],[u,v]=spec.path[i]
  const len=Math.hypot(u-x,v-z)
  if(len<.25)continue
  for(const axis of Object.values(roads)){
   const [a,b,c,d]=axis,L=Math.hypot(c-a,d-b),dx=(c-a)/L,dz=(d-b)/L
   const dir=((u-x)*dx+(v-z)*dz)/len
   const along=((x+u)/2-a)*dx+((z+v)/2-b)*dz
   const side=(p,q)=>(q-b)*dx-(p-a)*dz
   if(Math.abs(dir)<.994||along< -85||along>L+35||Math.max(Math.abs(side(x,z)),Math.abs(side(u,v)))>13)continue
   for(const j of [i-1,i]){
    const [r,s]=spec.path[j],shift=(spec.small?11.125:centres[2])*Math.sign(dir)-side(r,s)
    const point=[r-dz*shift,s+dx*shift]
    if(j===0||j===path.length-1){
     const k=Math.abs(r)>Math.abs(s)?0:1
     point[k]=spec.path[j][k]
    }
    path[j]=point
   }
   break
  }
 }
 // The northwest diagonal leaves the tile beside the Zhongshan entrance.
 // Complete its exit before the incoming curb lane so vehicles never spawn across it.
 const [endX,endZ]=path.at(-1),[prevX]=path.at(-2)
 if(endZ===-304&&Math.abs(endX)<10&&prevX< -40)path.at(-1)[0]=-24
 // Omit obsolete centerline vertices that would cause a U-turn after snapping.
 for(let i=1;i<path.length-1;i++){
  const [a,b]=path[i-1],[x,z]=path[i],[u,v]=path[i+1]
  const forward=(x-a)*(u-x)+(z-b)*(v-z)
  if(forward<-.7*Math.hypot(x-a,z-b)*Math.hypot(u-x,v-z)&&
    (x!==spec.path[i][0]||path[i-1][0]!==spec.path[i-1][0])){
   path[i]=[(a+u)/2,(b+v)/2]
  }
 }
 return {...spec,path}
}
