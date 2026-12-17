import {english} from './language.js'
const $=id=>document.getElementById(id)
export function progress(percent,label){
 const bar=document.querySelector('#load progress')
 bar.value=Math.round(percent)
 if(english())label=percent<15?'Reading terrain':percent<20?'Building streets':percent<65?'Loading textures':percent<90?'Decoding facades':percent<97?'Placing models':'Drawing scene'
 $('stage').textContent=label+' · '+bar.value+'%'
}

export async function checked(url){
 const cdn=import.meta.env.VITE_ASSET_BASE?.replace(/\/$/,'')
 const response=await fetch(cdn&&url.startsWith('/tiles/')?cdn+url:url)
 if(!response.ok)throw Error(url+' HTTP '+response.status)
 return response
}

export async function bundle(){
 const start=performance.now()
 const response=await checked('/tiles/preview.bin')
 const size=Number(response.headers.get('content-length'))
 const reader=response.body.getReader(),parts=[]
 let bytes=0
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  parts.push(value);bytes+=value.length
  progress(20+(size?Math.min(1,bytes/size)*45:0),'下載建物貼圖 '+(bytes/1e6).toFixed(1)+' MB')
 }
 performance.measure('建物貼圖下載',{start})
 return new Blob(parts)
}

export function tools(renderer,render,resize,d){
 const quality=$('quality')
 quality.value=matchMedia('(pointer:coarse)').matches?'medium':'high'
 try{quality.value=localStorage.getItem('kh.quality')||quality.value}catch{}
 quality.onchange=()=>{
  try{localStorage.setItem('kh.quality',quality.value)}catch{}
  resize()
 }
 $('trees').onchange=()=>{for(const tree of d.foliage)tree.visible=$('trees').checked;resize()}
 $('solar').onclick=()=>document.querySelector('section').classList.toggle('open')
 $('debug').onchange=()=>$('metrics').hidden=!$('debug').checked
 function immersive(){
  $('restore').hidden=!document.body.classList.toggle('immersive')
  $('walking').close();$('adjust').classList.remove('on')
 }
 $('restore').onclick=immersive
 document.addEventListener('keydown',e=>{
  if(e.code==='KeyH'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!document.querySelector('dialog[open]'))immersive()
 })
 let last=0,count=0
 return (now,drawn)=>{
  if(drawn)count++
  if(now-last<700)return
  const {render,memory}=renderer.info
  const ms=name=>Math.round(performance.getEntriesByName(name).at(-1)?.duration||0)
  if($('debug').checked)$('metrics').textContent=[
   Math.round(count*1000/(now-last))+' FPS · '+render.calls+' calls · '+render.triangles+' tris',
   memory.geometries+' geometries · '+memory.textures+' textures',
   ($('traffic').checked?(d.trafficCounts.people+' 人 · '+d.trafficCounts.vehicles+' 車 · SUMO '+d.trafficCounts.sumo+' 車'+String.fromCharCode(10)):'')+
   '首次 '+ms('首次繪製')+' ms · 下載 '+ms('建物貼圖下載')+' ms · 切換 '+ms('切換')+' ms'
  ].join('\n')
  last=now;count=0
 }
}
