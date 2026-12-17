// Each simplified leaf quad carries a branching spray, not one oversized leaf.
export function sprays(canvas,texture){
 const c=canvas(512,512)
 for(let j=0;j<4;j++){
  c.save();c.translate((j%2)*256+128,Math.floor(j/2)*256+246)
  c.lineWidth=4;c.strokeStyle='#7d6744'
  c.beginPath();c.moveTo(0,0);c.lineTo(0,-213);c.stroke()
  for(let k=0;k<8;k++){
   const side=k%2?1:-1,y=-30-k*23
   c.save();c.translate(0,y);c.rotate(side*(.78+(7-k)*.066+.11*Math.sin(j*4+k)))
   const len=85-(k-3)**2*1.85
   c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(0,-len);c.stroke()
   for(let n=0;n<7;n++){
    c.save();c.translate(0,-len*(n+1)/8);c.rotate(n===6?0:n%2?.85:-.85)
    c.fillStyle=['#98ba65','#639741','#769d42','#508339','#90aa52'][(k*7+n+j)%5]
    c.beginPath();c.ellipse(0,-15,10.5,20,0,0,Math.PI*2);c.fill()
    c.strokeStyle='#c8d28988';c.lineWidth=1.1;c.beginPath();c.moveTo(0,0);c.lineTo(0,-27);c.stroke()
    c.restore()
   }
   c.restore()
  }
  c.restore()
 }
 const map=texture(c);map.anisotropy=2
 return map
}
