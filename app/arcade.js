// Floor plan and column layout used by both rendering and collision.
export function columns({a:[x,z],b:[u,v],depth}){
 if(!depth)return []
 const L=Math.hypot(u-x,v-z),n=Math.max(1,Math.round(L/5.4))
 return Array.from({length:n+1},(_,j)=>{
  const t=(.34+j*(L-.68)/n)/L
  return [x+(u-x)*t+(v-z)*.24/L,z+(v-z)*t-(u-x)*.24/L]
 })
}
