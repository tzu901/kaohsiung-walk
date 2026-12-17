import {gsap} from 'gsap'
const $=id=>document.getElementById(id)
export const reduced=matchMedia('(prefers-reduced-motion: reduce)')
export function preferences(){
 const panel=$('walking')
 function open(){
  if(document.querySelector('dialog[open]'))return
  if(document.body.classList.contains('immersive'))$('restore').click()
  if(document.pointerLockElement)document.exitPointerLock()
  panel.showModal()
  panel.scrollTop=0
 }
 $('adjust').onclick=open
 $('closeSettings').onclick=()=>panel.close()
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.repeat||document.querySelector('dialog[open]'))return
  e.preventDefault()
  open()
 })
 const values={speed:10,bob:25}
 for(const id of ['fov','eye']){
  const slider=$(id)
  try{slider.value=localStorage.getItem('kh.v5.'+id)??slider.value}catch{}
  function read(){
   values[id]=+slider.value
   $(id+'Value').textContent=values[id]+({speed:' m/s',eye:' m',fov:'°',bob:'%'})[id]
  }
  slider.oninput=()=>{read();try{localStorage.setItem('kh.v5.'+id,slider.value)}catch{}}
  read()
 }
 return values
}
// Fade through a short lens change so transitions never fly through occupied buildings.
export function transition(camera,redraw,fov=()=>55){
 let tl
 return (swap,instant=false,glide=null)=>{
  tl?.kill()
  const normal=fov()
  const cover=$('curtain')
  const lens=()=>{camera.updateProjectionMatrix();redraw()}
  if(instant||reduced.matches){
   gsap.set(cover,{opacity:0});camera.fov=normal;swap();lens();return
  }
  if(glide){
   gsap.set(cover,{opacity:0});camera.fov=normal
   const progress={t:0}
   tl=gsap.timeline({onUpdate:()=>{glide(progress.t);lens()},onComplete:swap})
    .to(progress,{t:1,duration:.72,ease:'power2.inOut'})
   return
  }
  tl=gsap.timeline({defaults:{ease:'power2.inOut'},onUpdate:lens})
   .to(cover,{opacity:1,duration:.21},0)
   .to(camera,{fov:normal+5,duration:.21},0)
   .call(swap)
   .to(camera,{fov:normal,duration:.42,ease:'power2.out'})
   .to(cover,{opacity:0,duration:.32},'<')
 }
}
export function step(player,yaw,forward,right,dt,speed,blocked){
 const distance=dt*speed/Math.max(1,Math.hypot(forward,right))
 const dx=distance*(right*Math.cos(yaw)-forward*Math.sin(yaw))
 const dz=-distance*(forward*Math.cos(yaw)+right*Math.sin(yaw))
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.18))
 const x=player.x,z=player.z
 for(let i=0;i<n;i++){
  if(!blocked(player.x+dx/n,player.z))player.x+=dx/n
  if(!blocked(player.x,player.z+dz/n))player.z+=dz/n
 }
 return Math.hypot(player.x-x,player.z-z)
}
