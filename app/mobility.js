import population from './population.js'
import {alignedRoute} from './lanes.js'
import {vehicleTrack,occupancy,touches,overlap} from './vehicle.js'
import * as T from 'three'
import paths from './paths.json' with {type:'json'}
import frames from './sumo.json' with {type:'json'}
import {pavement} from './surface.js'

export function phase(t){
 const s=t%60
 return [s<26?'green':s<29?'amber':'red',s<30?'red':s<56?'green':s<59?'amber':'red']
}
export function route(points){
 const path=new T.CurvePath()
 for(let i=1;i<points.length;i++)path.add(new T.LineCurve(new T.Vector2(...points[i-1]),new T.Vector2(...points[i])))
 const length=path.getLength()
 return {length,at:s=>path.getPoint(T.MathUtils.clamp(s/length,0,1))}
}

// SUMO free-flow speed samples. Integrate distance locally so that a red
// signal or a queue never teleports vehicles ahead to another replay frame.
const profiles=new Map()
for(const frame of frames)for(const [lane,s,id] of frame){
 if(!profiles.has(id))profiles.set(id,{lane,positions:[]})
 profiles.get(id).positions.push(s)
}
const speeds=[0,1].map(lane=>Array.from(profiles.values())
 .filter(p=>p.lane===lane&&p.positions.length>30)
 .map(({positions:p})=>p.slice(1).map((s,i)=>2*(s-p[i]))))

export function trafficFlow(){
 const grid=occupancy()
 const lanes=paths.traffic.map((source,i)=>{
  const spec=alignedRoute(source,i)
  const track=vehicleTrack(route(spec.path))
  const target=track.length/(spec.small?46:spec.axis!=null?33:48)
  const limit=Math.max(1,Math.floor(track.length/10))
  // Reversed segments delimit an out-and-back alley. Keep the next
  // rider outside until the preceding rider has returned to the fork.
  const seen=new Map()
  let distance=0,alley=null
  for(const [j,p] of spec.path.entries()){
   if(j)distance+=Math.hypot(p[0]-spec.path[j-1][0],p[1]-spec.path[j-1][1])
   if(j){
    const prev=spec.path[j-1],reverse=seen.get(p+'>'+prev)
    if(reverse!=null)alley=[reverse,distance]
    seen.set(prev+'>'+p,distance-Math.hypot(p[0]-prev[0],p[1]-prev[1]))
   }
  }
  // Alternate approaches at the Wufu / Wenheng intersection.
  const junctions=[]
  let nearest=Infinity
  for(let s=0;s<track.length;s++){
   const p=track.pose(s,'car'),distance=Math.hypot(p.x-188,p.z-97)
   if(distance>20){nearest=Infinity;continue}
   if(distance>=nearest||distance>13)continue
   const approach=track.pose(s-15,'car')
   if(nearest!==Infinity)junctions.pop()
   junctions.push({stop:s-18,axis:Math.abs(approach.fx)>.7?1:0})
   nearest=distance
  }
  return {...spec,i,track,target,limit,junctions,alley,cars:[],next:0,serial:0}
 })
 // Allocate vehicles by lane length with one guaranteed route per street.
 // Add the remaining lanes before doubling up at normal density.
 const base=lanes.reduce((s,l)=>s+Math.max(1,Math.round(l.target)),0)
 const flow={lanes,blocked:(x,z,r=.32)=>flow.vehicles.some(a=>a.box&&touches(a.box,x,z,r)),vehicles:[],capacity:lanes.reduce((s,l)=>s+l.limit,0),sumo:0,setDensity,advance,reset}
 function reset(){
  for(const l of lanes){l.cars=[];l.next=0}
  grid.clear()
  flow.vehicles=[];flow.sumo=0
 }
 function setDensity(scale){
  const requested=Math.min(flow.capacity,Math.round(base*scale))
  const allocation=new Uint16Array(lanes.length),streets=new Set()
  let assigned=0
  for(const l of [...lanes].sort((a,b)=>b.target-a.target)){
   if(l.axis!=null||!streets.has(l.street)){
    allocation[l.i]++;assigned++;streets.add(l.street)
   }
  }
  while(assigned<requested){
   let best,score=-1
   for(const l of lanes){
    const n=allocation[l.i]
    if(n>=l.limit)continue
    const priority=l.target/(n+.5)+(n===0&&requested>=lanes.length?100:0)
    if(priority>score){best=l;score=priority}
   }
   allocation[best.i]++;assigned++
  }
  flow.target=assigned
  for(const l of lanes)l.desired=allocation[l.i]
 }
 function enter(l,t,player){
  const {cars,track,i,small,sumo,desired}=l
  if(cars.length>=desired||t<l.next)return
  // Several feeder routes share the same physical entrance and merge.
  // Keep a minimum headway there even at the highest density setting.
  const spacing=Math.max(l.axis==null?60:18,track.length/desired*(l.axis==null?1.5:1))
  if(cars.length&&cars.at(-1).s<spacing)return
  const j=l.serial,profile=sumo==null?null:speeds[sumo][j%speeds[sumo].length]
  const kind=small||(!profile&&(i+j)%4===0)?'scooter':'car'
  const pose=track.pose(0,kind)
  if(grid.occupied(pose)||player&&touches(pose,player.x,player.z,.6))return
  const cruise=small?3+i%2:7+i%4
  const car={lane:i,track,kind,paint:(i+j)%5,s:0,speed:cruise,cruise,profile,offset:j*7}
  grid.place(car,pose);cars.push(car)
  l.serial++;l.next=t+spacing/cruise
 }
 // Give priority to the vehicle closest to entering a shared space.
 // Check the paths, not just the two noses after both have entered.
 function yields(a){
  const p=a.box
  return grid.nearby(p,b=>{
   if(b.lane===a.lane)return false
   const q=b.box
   if((p.x-q.x)**2+(p.z-q.z)**2>144)return false
   if(p.fx*q.fx+p.fz*q.fz>.94&&Math.abs((q.x-p.x)*p.fx+(q.z-p.z)*p.fz)>3)return false
   let first=5,second=5
   for(let i=0;i<=4;i++){
    const u=i?a.track.pose(a.s+i,a.kind):p
    for(let j=0;j<=Math.min(second,4);j++){
     if(!overlap(u,j?b.track.pose(b.s+j,b.kind):q))continue
     first=Math.min(first,i);second=j
     break
    }
   }
   if(first===5||second>first||second===first&&b.lane>a.lane)return false
   // A stopped queue cannot reserve a crossing it cannot clear. Still
   // respect the current footprint and the hard collision check below.
   if(second>0&&b.speed===0){
    for(let s=1;s<=4;s++)if(grid.occupied(b.track.pose(b.s+s,b.kind),b))return false
   }
   return true
  })
 }
 function advance(t,dt,player,crossing){
  const lights=phase(t)
  // A previous phase can still be clearing the junction after amber.
  const occupied=[false,false]
  for(const l of lanes)if(l.axis!=null&&l.cars.some(a=>a.s>l.stop&&a.s<l.stop+58))occupied[l.axis]=true
  for(const lane of lanes){
   enter(lane,t,player)
   const {cars,track,axis,stop}=lane
   // Reserve one vehicle length beyond the far crosswalk for every
   // committed vehicle, including those still crossing on amber.
   let reserved=0,tail=Infinity
   if(axis!=null)for(const c of cars){
    if(c.s<=stop)continue
    if(c.s<stop+63)reserved+=6
    else if(c.speed<3)tail=Math.min(tail,c.s-stop-63)
   }
   for(const [i,a] of cars.entries()){
    const lead=cars[i-1]
    const gap=lead?lead.s-a.s-5.8:Infinity
    // Keep queued vehicles upstream when the far side is backed up.
    const backedUp=axis!=null&&(occupied[1-axis]||
     (lead&&lead.s<stop+72&&lead.speed<2.5)||
     tail<reserved+12)
    const light=axis!=null&&a.s<=stop&&(lights[axis]!=='green'||backedUp)?stop-a.s:Infinity
    const free=a.profile?a.profile[(Math.floor(t*2)+a.offset)%a.profile.length]:a.cruise
    const pose=track.pose(a.s,a.kind),ahead=track.pose(a.s+Math.max(4,a.speed*.9),a.kind)
    const bend=Math.abs(pose.fx*ahead.fz-pose.fz*ahead.fx)
    const turnLimit=Math.sqrt(10/Math.max(.01,bend))
    let clearance=Math.min(gap,light)
    for(const j of lane.junctions)if(a.s<=j.stop&&lights[j.axis]!=='green')clearance=Math.min(clearance,j.stop-a.s)
    if(lead&&lane.alley&&lead.s<lane.alley[1]+5)
     clearance=Math.min(clearance,Math.max(0,lane.alley[0]-6-a.s))
    if(player){
     const dx=player.x-pose.x,dz=player.z-pose.z
     const along=dx*pose.fx+dz*pose.fz
     if(along>0&&Math.abs(dx*pose.fz-dz*pose.fx)<pose.halfWidth+.65)
      clearance=Math.min(clearance,Math.max(0,along-pose.halfLength-1))
    }
    if(crossing){
     const dx=crossing.x-pose.x,dz=crossing.y-pose.z
     const along=dx*pose.fx+dz*pose.fz
     if(along>0&&Math.abs(dx*pose.fz-dz*pose.fx)<pose.halfWidth+1)
      clearance=Math.min(clearance,Math.max(0,along-pose.halfLength-1))
    }
    // Anticipate crossing traffic before the final hard collision check.
    const look=Math.min(track.length-a.s,Math.max(1,a.speed*.7))
    const obstruction=look>.1&&grid.occupied(track.pose(a.s+look,a.kind),a)
    const limit=Math.min(free,turnLimit,Math.sqrt(7*Math.max(0,clearance)),
      obstruction?Math.max(.8,a.speed-4*dt):Infinity)
    a.speed=limit>0&&yields(a)?0:Math.max(0,Math.min(limit,a.speed+dt*2.4))
    a.delta=Math.max(0,Math.min(a.speed*dt,clearance))
   }
   for(const a of cars){
    const s=a.s+a.delta
    if(s>=track.length){grid.remove(a);a.s=s;continue}
    const next=track.pose(s,a.kind)
    if((crossing&&touches(next,crossing.x,crossing.y,.42))||
       (player&&touches(next,player.x,player.z,.47))||grid.occupied(next,a)){
     a.speed=a.delta=0
     continue
    }
    grid.place(a,next);a.s=s
   }
   while(cars.length&&cars[0].s>=track.length)cars.shift()
  }
  flow.vehicles=lanes.flatMap(l=>l.cars)
  flow.sumo=flow.vehicles.filter(a=>a.profile).length
 }
 setDensity(1)
 return flow
}

// Offset from a smoothed tangent so rasterized curb corners do not
// rotate the lateral offset abruptly at every path vertex.
function footprint(track,s,side){
 const p=track.at(s)
 if(!side)return p
 const tangent=track.at(s+1.4).sub(track.at(s-1.4)).normalize()
 return p.set(p.x-side*tangent.y,p.y+side*tangent.x)
}

// Scenarios, not observed trajectories. D/N are aggregate classes only.
export function signalWeight(x,z,minute){
 const cell=population.cells[Math.floor((z+300)/100)*6+Math.floor((x+300)/100)]
 if(!cell||cell[1]<0)return 1
 const daylight=T.MathUtils.smoothstep(minute,360,480)*(1-T.MathUtils.smoothstep(minute,1020,1140))
 return .75+.28*T.MathUtils.lerp(cell[2],cell[1],daylight)
}
export function walkers(blocked,walkHeight,spacing=22){
 const actors=[]
 const park=[[[-243,-42],[-146,-22],[-96,-15]],[[-123,-82],[-146,-22],[-138,22]],[[-80,27],[-146,-22],[-67,-66]]]
 let seed=731
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(const line of [...paths.paths,...park]){
  const track=route(line),garden=park.includes(line)
  const n=Math.max(1,Math.ceil(track.length/spacing))
  for(let j=0;j<n;j++){
   const sign=random()<.5?-1:1
   const bias=(random()-.32)*(garden?2.2:1.5)
   const clear=p=>!blocked(p.x,p.y)&&(garden||walkHeight(p.x,p.y)>.003)
   for(let k=0;k<10;k++){
    const s=track.length*(j+.03+random()*.94)/n
    const side=k<5?bias*sign:0
    const pos=footprint(track,s,side)
    if(!clear(pos)||actors.some(a=>a.pos.distanceToSquared(pos)<2.25))continue
    actors.push({track,s,sign,bias,side,pos,clear,kind:'person',speed:.93+random()*.72,
     paint:Math.floor(random()*5),stride:4.2+random()*1.1,phase:random()*Math.PI*2,wait:0})
    break
   }
  }
 }
 return actors
}

export function walkStep(a,actors,dt,player,flow){
 const {track,pos,sign}=a
 const ahead=track.at(a.s+sign*1.5).sub(track.at(a.s-sign*.5)).normalize()
 let goal=sign*(a.bias+.13*Math.sin(a.s*.18+a.phase)),pace=a.speed
 function avoid(p,radius){
  const dx=p.x-pos.x,dz=p.y-pos.y
  if(dx*dx+dz*dz>12)return
  const along=dx*ahead.x+dz*ahead.y,lateral=dz*ahead.x-dx*ahead.y
  if(along<=0||Math.abs(lateral)>radius)return
  const side=lateral<-.1?1:-1
  goal=a.side+sign*side*(radius-Math.abs(lateral)+.1)
  pace=Math.min(pace,Math.max(0,(along-.72)*1.25))
 }
 for(const b of actors)if(b!==a)avoid(b.pos,.9)
 if(player)avoid({x:player.x,y:player.z},1.15)
 goal=T.MathUtils.clamp(goal,-1.9,1.9)
 const distance=pace*dt
 if(a.s+sign*distance<0||a.s+sign*distance>track.length){a.sign=-sign;return 0}
 for(const offset of [goal,0,-goal]){
  const side=a.side+T.MathUtils.clamp(offset-a.side,-dt*.85,dt*.85)
  const p=footprint(track,a.s+sign*distance,side)
  if(!a.clear(p)||flow.blocked(p.x,p.y,.42))continue
  if(player&&Math.hypot(player.x-p.x,player.z-p.y)<.85&&
     Math.hypot(player.x-pos.x,player.z-pos.y)>Math.hypot(player.x-p.x,player.z-p.y))continue
  if(actors.some(b=>b!==a&&b.pos.distanceToSquared(p)<.65**2&&b.pos.distanceToSquared(p)<b.pos.distanceToSquared(pos)))continue
  const moved=p.distanceTo(pos)
  if(moved<dt*.02)continue
  a.s+=sign*distance;a.pos=p;a.side=side;a.wait=0
  return moved
 }
 // Narrow dead ends may not allow two people to pass side by side.
 a.wait+=dt
 if(a.wait>1.5+a.speed){a.sign=-sign;a.wait=0}
 return 0
}

export function crosswalk(){
 const track=route([[-68.7,162.65],[-37.46,151.12]])
 const walker={track,s:0,speed:1.55,sign:1,kind:'person',crossing:true,pos:track.at(0),active:false}
 function update(flow,t,dt){
  const cycle=t%60
  // Let the last northbound vehicles exit before stepping off the curb.
  // A missed crossing window is safer than blocking the exit mid-cycle.
  if(!walker.active&&cycle>=29&&cycle<=37){
   const occupied=flow.lanes.some(l=>l.axis===0&&l.cars.some(a=>a.s>l.stop&&a.s<l.stop+64))
   if(!occupied)walker.active=true
  }
  if(!walker.active)return 0
  const distance=walker.speed*dt
  const next=T.MathUtils.clamp(walker.s+walker.sign*distance,0,track.length)
  const p=track.at(next)
  if(flow.blocked(p.x,p.y,.42))return 0
  walker.s=next;walker.pos=p
  if(next===0||next===track.length){walker.sign*=-1;walker.active=false}
  return distance
 }
 return {walker,update}
}

export function mobility(scene,d,blocked){
 const walkHeight=pavement(d.walk),flow=trafficFlow(),pool=walkers(blocked,walkHeight,11)
 const crossing=crosswalk(),pedestrian=crossing.walker
 const actors=[pedestrian]
 // Stable staggered ranks avoid resampling the entire population on every slider tick.
 pool.forEach((a,i)=>{a.rank=((i+1)*.61803398875%1)*2;a.home=a.pos.clone()})
 let lastMinute=-1
 const people=pool.length+1
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),(people+flow.capacity)*12)
 mesh.frustumCulled=false;mesh.receiveShadow=true;scene.add(mesh)
 const q=new T.Object3D(),color=new T.Color()
 let t=0
 function update(dt,player,minute=930){
  if(lastMinute!==minute){
   lastMinute=minute
   const previous=new Set(actors)
   actors.length=1
   for(const a of pool)if(previous.has(a)&&a.rank<signalWeight(a.home.x,a.home.y,minute))actors.push(a)
   for(const a of pool){
    if(previous.has(a)||a.rank>=signalWeight(a.home.x,a.home.y,minute))continue
    if(actors.some(b=>b.pos.distanceToSquared(a.pos)<1.5))continue
    if(player&&Math.hypot(a.pos.x-player.x,a.pos.y-player.z)<1)continue
    actors.push(a)
   }
  }
  t+=dt
  const lights=phase(t)
  for(const light of d.lenses){
   const active=lights[light.axis]===light.state
   d.blocks.setColorAt(light.index,color.setHex(active?light.color:0x313634).multiplyScalar(active?2.8:1))
  }
  d.blocks.instanceColor.needsUpdate=true
  let count=0
  flow.advance(t,dt,player,pedestrian.active?pedestrian.pos:null)
  const vehicles=flow.vehicles.filter(a=>a.box)
  const active=actors.concat(vehicles)
  mesh.userData.people=actors.length
  mesh.userData.vehicles=vehicles.length
  mesh.userData.sumo=vehicles.filter(a=>a.profile).length
  for(const [index,a] of active.entries()){
   const {track,kind}=a,person=kind==='person'
   let dir=a.sign||1,step=dt*a.speed
   if(a.crossing){
    step=crossing.update(flow,t,dt)
    dir=a.sign
   }else if(person){
    step=walkStep(a,actors,dt,player,flow)
    dir=a.sign
   }
   const p=person?a.pos:track.at(a.s)
   const v=person?track.at(a.s+dir*.8).sub(track.at(a.s-dir*.8)):{x:a.box.fx,y:a.box.fz}
   const x=p.x,z=p.y,y=d.terrain.grade(x,z)+(person?walkHeight(x,z):0)
   const angle=Math.atan2(v.x,v.y),c=Math.cos(angle),s=Math.sin(angle)
   const paint=[0x26707f,0xbe6844,0xede1ca,0x464d69,0x648656][(a.paint??index)%5]
   function part(u,h,w,dx,dy,dz,tint,tilt=0){
    q.position.set(x+c*u+s*w,y+h,z-s*u+c*w)
    q.rotation.set(tilt,angle,0,'YXZ');q.scale.set(dx,dy,dz);q.updateMatrix()
    mesh.setMatrixAt(count,q.matrix);mesh.setColorAt(count++,color.setHex(tint))
   }
   if(person){
    const swing=step?Math.sin(a.s*(a.stride??5)+(a.phase??0))*.44:0
    part(0,1.14,0,.4,.58,.24,paint)
    part(0,1.57,0,.21,.25,.22,0xc68c65)
    part(0,1.69,-.02,.23,.095,.245,0x302929)
    for(const side of [-1,1]){
     const r=side*swing
     part(side*.1,.47,-r*.39,.15,.81,.17,0x35404a,r)
     part(side*.1,.08,.05-r*.74,.16,.115,.26,0x272626)
     part(side*.254,1.12,r*.28,.104,.55,.12,paint,-r)
    }
   }else if(kind==='car'){
    part(0,.62,0,1.8,.68,4.18,paint);part(0,1.16,-.15,1.62,.55,2.48,0x394952)
    part(0,1.46,-.15,1.62,.085,2.46,paint)
    for(const side of [-1,1]){
     for(const end of [-1,1])part(side*.84,.32,end*1.34,.23,.62,.64,0x202226)
     part(side*.65,.72,2.1,.4,.15,.04,0xfff6cb);part(side*.65,.72,-2.1,.4,.15,.04,0xac2521)
    }
   }else{
    for(const end of [-1,1])part(0,.24,end*.57,.14,.46,.47,0x222324)
    part(0,.51,0,.47,.32,1.36,paint);part(0,.78,.53,.42,.54,.17,paint)
    part(0,1.13,-.12,.41,.73,.35,0x495668,.13);part(0,1.62,0,.29,.29,.31,0xeee3d2)
    for(const side of [-1,1]){
     part(side*.22,1.18,.21,.1,.12,.55,0x495668)
     part(side*.2,.64,.03,.14,.57,.23,0x2c333b)
    }
   }
  }
  mesh.count=count;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true
 }
 return {mesh,update,reset:flow.reset,setDensity:flow.setDensity,blocked:flow.blocked}
}
