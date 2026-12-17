import * as T from 'three'

export function weather(scene,d,redraw){
 const $=id=>document.getElementById(id)
 const vertices=[]
 for(let i=0;i<1100;i++){
  const x=Math.random()*40-20,y=Math.random()*26-6,z=Math.random()*40-20
  vertices.push(x,y,z,x-.035,y-.46,z)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 const drops=new T.LineSegments(g,new T.LineBasicMaterial({transparent:true,color:0xcce8f6,opacity:.45,depthWrite:false}))
 drops.visible=false;scene.add(drops)
 let audio,mix,timer
 function chirp(){
  if(!audio)return
  if($('weather').value==='clear'&&!document.hidden){
   const start=audio.currentTime+.06,base=1550+Math.random()*600
   for(let j=0;j<3;j++){
    const osc=audio.createOscillator(),gain=audio.createGain(),t=start+j*.18
    osc.frequency.setValueAtTime(base+j*90,t)
    osc.frequency.exponentialRampToValueAtTime(base*1.45,t+.065)
    osc.frequency.exponentialRampToValueAtTime(base*.93,t+.135)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(.022,t+.022)
    gain.gain.exponentialRampToValueAtTime(.0001,t+.145)
    osc.connect(gain).connect(mix.master)
    osc.start(t);osc.stop(t+.15)
   }
  }
  timer=setTimeout(chirp,4100+Math.random()*4900)
 }
 function levels(){
  if(!audio)return
  const mode=$('weather').value,t=audio.currentTime
  const [cutoff,wind,gust,rain]=({clear:[1450,.12,.03,0],cloud:[850,.23,.105,0],rain:[950,.105,.036,.14]})[mode]
  for(const [param,value] of [[mix.wind.frequency,cutoff],[mix.gain.gain,wind],
   [mix.gust.gain,gust],[mix.rain.gain,rain],[mix.master.gain,document.hidden?0:1]]){
   param.setTargetAtTime(value,t,.18)
  }
  clearTimeout(timer);chirp()
 }
 function enable(){
  if(!$('sound').checked||!window.AudioContext)return
  if(!audio){
   audio=new AudioContext()
   const master=audio.createGain(),buffer=audio.createBuffer(1,audio.sampleRate*8,audio.sampleRate)
   const ch=buffer.getChannelData(0)
   for(let i=0;i<ch.length;i++)ch[i]=Math.random()-.5
   master.gain.value=0;master.connect(audio.destination)
   function noise(type,freq){
    const src=audio.createBufferSource(),gain=audio.createGain(),filter=audio.createBiquadFilter()
    src.buffer=buffer;src.loop=true;filter.type=type;filter.frequency.value=freq;gain.gain.value=0
    src.connect(filter).connect(gain).connect(master);src.start()
    return {filter,gain}
   }
   const {filter:wind,gain}=noise('lowpass',1000),rain=noise('bandpass',3800).gain
   const gust=audio.createGain(),lfo=audio.createOscillator()
   gust.gain.value=0;lfo.frequency.value=.19
   lfo.connect(gust).connect(gain.gain);lfo.start()
   mix={master,wind,gain,rain,gust};levels()
  }
  if(audio.state==='suspended')audio.resume().catch(()=>{})
 }
 function silence(){
  clearTimeout(timer);audio?.close();audio=null;mix=null
 }
 $('sound').onchange=()=>$('sound').checked?enable():silence()
 for(const event of ['pointerup','keydown'])document.addEventListener(event,enable)
 document.addEventListener('visibilitychange',levels)
 $('weather').onchange=()=>{redraw();if(audio)levels();else enable()}
 function update(camera,dt,inside,slow){
  const rain=$('weather').value==='rain'
  d.groundMesh.material.userData.rain.value=rain?1:0
  drops.visible=rain&&!inside
  if(!drops.visible)return false
  drops.position.copy(camera.position)
  if(slow)return false
  const attr=g.attributes.position
  for(let i=0;i<attr.count;i+=2){
   const y=attr.getY(i)-dt*16
   const h=y< -6?y+26:y
   attr.setY(i,h);attr.setY(i+1,h-.46)
  }
  attr.needsUpdate=true
  return true
 }
 update.dispose=()=>{
  silence()
  for(const event of ['pointerup','keydown'])document.removeEventListener(event,enable)
  document.removeEventListener('visibilitychange',levels)
 }
 return update
}
