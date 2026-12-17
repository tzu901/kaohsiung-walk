import {english} from './language.js'

export function welcome(icon){
 const $=id=>document.getElementById(id)
 const panel=$('welcome'),en=english(),key='kh.tour.1'
 const steps=en?[
  ['walk','Welcome to Kaohsiung','Drag to orbit and scroll to zoom. Choose Walk and use WASD to move. On a phone, slide on the left to move and on the right to look around.'],
  ['map','Choose a destination','Click the compass or press M. Zoom in, select a location and confirm with Go. Switch on the land use legend to explore zoning.'],
  ['sun','Explore sunlight','Set the date and time at the bottom left. Open Research and select a turquoise dot to see sunlight hours and solar radiation. Press Esc for settings.']
 ]:[
  ['walk','歡迎來到高雄漫步','拖曳畫面旋轉鳥瞰視角，滾輪縮放。切換「步行」後用 WASD 移動。手機用左半邊滑動行走，右半邊滑動轉頭。'],
  ['map','選個地方開始逛','點右上角羅盤或按 M 開啟地圖。放大後點選目的地，按「傳送」抵達附近。開啟「土地利用圖例」可查看使用分區。'],
  ['sun','看看街道的日照','在左下角調整日期與時間，開啟「研究分析」，點選亮青色採樣點查看日照時數與輻射量。按 Esc 可開啟設定。']
 ]
 let index=0
 function render(){
  const [symbol,title,body]=steps[index]
  $('tourIcon').innerHTML=icon(symbol)
  $('tourCount').textContent=(index+1)+' / '+steps.length
  $('tourTitle').textContent=title
  $('tourBody').textContent=body
  $('tourBack').disabled=index===0
  $('tourNext').textContent=index===steps.length-1?(en?'Start exploring':'開始漫步'):(en?'Next':'下一步')
 }
 function open(){index=0;render();panel.showModal()}
 $('tourBack').onclick=()=>{index--;render()}
 $('tourNext').onclick=()=>{if(index===steps.length-1)panel.close();else{index++;render()}}
 $('tourSkip').onclick=()=>panel.close()
 $('tourReplay').onclick=()=>{$('tourReplay').closest('dialog').close();open()}
 if(en){
  $('tourReplay').textContent='Replay tour'
  $('tourSkip').textContent='Skip'
  $('tourBack').textContent='Back'
 }
 panel.onclose=()=>{try{localStorage.setItem(key,'done')}catch{}}
 try{if(localStorage.getItem(key)==='done')return}catch{}
 open()
}
