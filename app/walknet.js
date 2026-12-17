import {crossings,wufuCrossing} from './surface.js'
import {makeCollision} from './motion.js'

// Local metre cells, north to south. Zero is outside the network.
// 1 = direct sun, 2 = shade, 3 = sun below the horizon.
export const point=i=>[i%600-299.5,Math.floor(i/600)-299.5]
export function network(data,scan,roof,shadowAt){
 const cells=new Uint8Array(360000),blocked=makeCollision(data)
 const mark=(x,z,i)=>{if(!roof[i]&&!blocked(x,z))cells[i]=1}
 for(const r of data.walk)scan(r,1,mark)
 function link([x,z],[u,v],r){
  const dx=u-x,dz=v-z,len=dx*dx+dz*dz||1
  for(let a=Math.floor(Math.min(x,u)-r)+.5;a<Math.max(x,u)+r;a++)
   for(let b=Math.floor(Math.min(z,v)-r)+.5;b<Math.max(z,v)+r;b++){
    const t=Math.max(0,Math.min(1,((a-x)*dx+(b-z)*dz)/len))
    if(Math.hypot(a-x-t*dx,b-z-t*dz)<=r)mark(a,b,a+299.5+600*(b+299.5))
   }
 }
 for(let i=0;i<crossings.length;i+=2){
  if(i===8){
   const entry=wufuCrossing.slice(0,2)
   link(crossings[i],entry,1.7);link(entry,crossings[i+1],1.7)
  }else link(crossings[i],crossings[i+1],1.7)
 }
 link([-178,223],[-169,249],1.7)
 // Schematic park paths and bridge, separated from road traffic.
 const paths=[[[-298,-52],[-243,-42],[-146,-22],[-96,-15],[-47,-10]],
 [[-123,-82],[-146,-22],[-138,22],[-126,94],[-115,178]],
 [[-80,27],[-146,-22],[-67,-66],[-41,-63]],
 [[-80,27],[-66,90],[-76,154]], [[-146,-22],[-66,90]]]
 for(const path of paths)for(let i=1;i<path.length;i++)link(path[i-1],path[i],1.7)
 for(let i=0;i<cells.length;i++)if(cells[i])cells[i]=[1,2,3][shadowAt(...point(i),i)??2]
 return cells
}

export function nearest(cells,[x,z],limit=25){
 let best=-1
 for(let i=0;i<cells.length;i++)if(cells[i]){
  const [u,v]=point(i),d=Math.hypot(x-u,z-v)
  if(d<limit){best=i;limit=d}
 }
 return best
}

// Dijkstra with a binary min-heap. Block corner cutting at diagonal links.
export function route(cells,start,end,penalty){
 if(!cells[start]||!cells[end]||start===end)return null
 const dist=new Float64Array(cells.length).fill(Infinity),prev=new Int32Array(cells.length)
 const heap=[[0,start]]
 dist[start]=0
 while(heap.length){
  const [cost,i]=heap[0],tail=heap.pop()
  if(heap.length){
   let k=0
   while(2*k+1<heap.length){
    let j=2*k+1
    if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++
    if(heap[j][0]>=tail[0])break
    heap[k]=heap[j];k=j
   }
   heap[k]=tail
  }
  if(cost>dist[i])continue
  if(i===end)break
  for(const dz of [-600,0,600])for(const dx of [-1,0,1]){
   const j=i+dx+dz
   if(!cells[j]||!cells[i+dx]||!cells[i+dz]||j===i)continue
   const sun=((cells[i]===1)+(cells[j]===1))/2
   const next=cost+(dx&&dz?Math.SQRT2:1)*(1+penalty*sun)
   if(next>=dist[j])continue
   dist[j]=next;prev[j]=i
   let k=heap.length
   while(k>0){
    const parent=(k-1)>>1
    if(heap[parent][0]<=next)break
    heap[k]=heap[parent];k=parent
   }
   heap[k]=[next,j]
  }
 }
 if(!Number.isFinite(dist[end]))return null
 const path=[point(end)]
 let length=0,lit=0
 for(let i=end;i!==start;i=prev[i]){
  const p=point(prev[i]),[x,z]=path.at(-1),step=Math.hypot(x-p[0],z-p[1])
  length+=step;lit+=step*((cells[i]===1)+(cells[prev[i]]===1))/2
  path.push(p)
 }
 return {path:path.reverse(),length,lit:cells[start]===3?null:lit}
}