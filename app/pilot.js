import {evidence} from './surveyedShops.js'
import {planArcades} from './frontage.js'
export function preparePilot(d,sites,inferred=false){
 // Additional façades use the full LOD1 bundle outside the original survey subset.
 d.sites=sites.slice()
 for(const [i,camera] of [[514,[-16,152,-2.66,.34]],[112,[76,125,-2.68,.169]]]){
  if(!sites.some(s=>s.i===i))d.sites.push({i,id:d.ids[i],camera,fullBundle:true})
 }
 d.custom=new Set([187,188,189,190,191,192,445])
 for(const s of sites){
  if(s.i===191)s.camera=[-32,55,-.87,.27]
  if(s.i===192){s.title='英迪格酒店南側';s.camera=[-12,72,-.32,.44]}
  if(s.i===187)s.title='老重慶麻辣火鍋一帶'
  if(d.custom.has(s.i))s.reference=s.i>=191?'Mapillary 2025 · 酒店外牆與入口':'Mapillary 2025 · 沿街店面'
 }
 d.native=new Set()
 for(const s of sites){
  if(d.ids[s.i]!==s.id)throw Error('KMZ 資料已更新，請重跑 survey.py')
  if(!s.meshes){
   d.vacant=d.buildings[s.i]
   delete d.ground[s.i]
  }else if(d.custom.has(s.i)||!inferred||!d.ground[s.i]){
   d.native.add(s.i)
   delete d.ground[s.i]
  }
 }
 const replaced=new Set(['1NBCW4RF91','1NC624RGAP','1NBVP4RE1H','1NBP44RFCB','1NC2F4RF9U'])
 d.ids.forEach((id,i)=>{
  if(replaced.has(id)||d.buildings[i]===d.vacant||inferred&&d.ground[i])return
  d.native.add(i)
  delete d.ground[i]
 })
 planArcades(d)
 for(const s of sites)if(d.arcades.has(s.i))s.reference='LOD1 上層 · 騎樓與櫥窗為示意'
 for(const s of d.sites){
  const view=({445:[-40,161,-2.37,.31],544:[2,152,-2.68,.19],542:[30,143,-2.39,.211],543:[50,139,-2.26,.186],546:[52,137,-2.85,.17],200:[24,164,.55,.38]})[s.i]
  if(view)s.camera=view
  const record=evidence[s.i]
  if(record){s.title=record[0];s.reference='Mapillary '+record[1]}
 }
 d.fronts=d.fronts.filter(f=>d.buildings[f.i]!==d.vacant)
}
export function bindSurvey({sites,terrain,buildings},jump){
 const $=id=>document.getElementById(id)
 const list=$('sites'),panel=$('survey')
 sites.forEach((s,i)=>list.add(new Option(String(i+1).padStart(2,'0')+'　'+(s.title||s.street+' · '+s.id),i)))
 list.selectedIndex=sites.findIndex(s=>s.i===445)
 function select(delta=0){
  list.selectedIndex=(list.selectedIndex+delta+sites.length)%sites.length
  const s=sites[list.selectedIndex]
  $('source').textContent=s.reference||s.id+'　'+(s.meshes?(s.title?'名稱有資料依據':'店名未核實'):'2026 年 9 月已拆除')
  const roof=terrain.data.roofs[s.i]
  const [x,z]=s.camera
  $('heights').textContent='視點 DEM '+terrain.dem(x,z).toFixed(1)+' m'+(s.meshes||s.fullBundle?' ｜ KMZ '+buildings[s.i][0].toFixed(1)+' m ｜ nDSM '+(roof?roof.median.toFixed(1)+' m':'無樣本'):'')
  jump(s.camera)
 }
 $('closeSurvey').onclick=()=>panel.hidden=true
 list.onchange=()=>select()
 $('prev').onclick=()=>select(-1);$('next').onclick=()=>select(1)
 $('recenter').onclick=()=>select()
}
