// Central Park footbridge axis digitised from the orthophoto.
export const bridgeZ=x=>-52.5+(x+300)*.18
export function pondSide(x,z){return x< -249&&Math.abs(z-bridgeZ(x))<1.94}
export function park(box,d){
 for(let j=0;j<125;j++){
  const x=-300+j*.4
  box(x,.074,bridgeZ(x),.389,.14,4.95,j%2===0?0x998371:0x967f69,-.178)
 }
 for(const side of [-1,1]){
  for(let j=0;j<26;j++){
   const x=-300+j*2,z=bridgeZ(x)+side*2.38
   box(x,.69,z,.12,1.17,.12,0xa33526)
   if(j<25){
    for(const y of [.42,.77,1.22])box(x+1,y,z+.18,2.05,.094,.105,0xc34932,-.178)
    for(let k=1;k<10;k++)box(x+k*.2,.71,z+.036*k,.038,.93,.038,0x8d3a29)
   }
  }
  d.obstacles.push([-300,bridgeZ(-300)+side*2.38,-250,bridgeZ(-250)+side*2.38,.38])
 }
 for(const side of [-1,1])for(let j=0;j<10;j++){
  const x=-243+j*8,z=bridgeZ(x)+side*2.7
  d.obstacles.push([x,z,x,z,.41])
  box(x,.43,z,.17,.86,.17,0x444948)
  box(x,.83,z,.22,.18,.22,0xe5deba)
 }
 for(const [x,z] of [[-163,-14],[-163,-30],[-134,-35],[-131,-14],[-74,46],[-79,82]]){
  const angle=-Math.atan2(x+146,z+22)
  const dx=.93*Math.cos(angle),dz=-.93*Math.sin(angle)
  d.obstacles.push([x-dx,z-dz,x+dx,z+dz,.61,0,.53])
  for(let j=0;j<5;j++)box(x+Math.sin(angle)*(j-2)*.12,.48,z+Math.cos(angle)*(j-2)*.12,2,.065,.105,0x906742,angle)
  for(const side of [-1,1])box(x+Math.cos(angle)*side*.77,.25,z-Math.sin(angle)*side*.77,.12,.48,.48,0x3a4240,angle)
 }
}
