const translations={
 '車流密度':'Traffic density',
 '上一棟':'Previous building','下一棟':'Next building','選擇建物':'Choose a building',
 '模擬速度':'Playback speed','1 分／秒':'1 min/s','5 分／秒':'5 min/s','10 分／秒':'10 min/s','40 分／秒':'40 min/s','80 分／秒':'80 min/s',
 '統計表':'Stats','當日逐時':'Hourly','全年逐月':'Monthly','下載 CSV':'Download CSV','關閉搜尋':'Close search','關閉建物資訊':'Close details','關閉':'Close',
 '鳥瞰比對全部原始建物，含歷史建物':'Compare original buildings, including demolished structures',
 '影像來源與授權 ↗':'Image credits ↗','來源與授權':'Sources and licenses',
 '依照片重建立面，柱距、退縮與高度為近似值。影像年份不代表現在店況。':'Approximate geometry from dated images. Shops may have changed.',
 '匯出點為點選位置。高度來自 KMZ，底圖高程取自 DEM。':'Exports the selected point. KMZ height and DEM elevation.',
 '高雄漫步':'Kaohsiung Walk','中央公園・新堀江':'Central Park · Shinkuchan','鳥瞰':'Orbit','步行':'Walk',
 '前往地點':'Go to','公園步道':'Park path','湖畔步橋':'Footbridge','捷運 2 號口':'Exit 2','B1 穿堂':'B1 Hall',
 '中山一路':'Zhongshan Rd','五福路口':'Wufu junction','五福店面':'Wufu shops','五福二路':'Wufu Rd','五福巷弄':'Alley',
 '逐棟導覽':'Buildings','LOD1 原圖':'LOD1','自由漫步':'Explore','城市導覽':'City tour','研究分析':'Research',
 '漫步設定':'Settings','複製視角連結':'Copy view URL','English':'繁體中文','自動調整解析度':'Adaptive resolution',
 '顯示建物與街景設施':'Buildings & street furniture','顯示道路鋪面':'Road surfaces','視角高度':'Eye height',
 '視野角度':'Field of view','畫質':'Quality','低':'Low','中':'Medium','高':'High','顯示效能統計':'Performance',
 '落葉、樹冠與水波動畫':'Falling leaves, wind and ripples','動態車流（SUMO）與信令模擬人流':'SUMO traffic and signal-based pedestrians','顯示樹木':'Trees',
 '截圖包含介面':'Include UI in captures','截圖':'Capture','全螢幕':'Fullscreen','隱藏介面':'Hide UI','顯示介面':'Show UI',
 '步行速度':'Walking speed','步伐晃動':'Head bob','全區改用推估騎樓（重載）':'Estimated arcades (reload)',
 '日照模擬':'Sunlight','↑ 跳躍':'↑ Jump','操作說明':'Help','探索高雄':'Explore Kaohsiung','回到立面':'Recenter',
 '搜尋地點':'Find a place','建物查詢':'Building details','匯出 GeoJSON':'GeoJSON','匯出 CSV':'CSV',
 '建物與地表日照分析':'Building and ground exposure','重新計算':'Recalculate','中央公園':'Central Park','街區':'Streets',
 '路名、里名或建物編號':'Street, village or building ID','地標、路名、里名或建物編號':'Landmark, street, village or building',
 '回到起點 (R)':'Reset (R)','日照日期':'Date','台灣時間':'Taiwan time','播放 / 暫停':'Play / Pause',
 'Shift 加速至 1.65 倍。系統減少動態效果時停用晃動與轉場。':'Shift speeds up walking. Reduced motion disables bob and transitions.',
 '採樣點統計表':'Sample statistics','逐點明細':'Sample details','上一頁':'Previous','下一頁':'Next',
 '統計 CSV':'Statistics CSV','採樣點 CSV':'Points CSV','採樣點 GeoJSON':'Points GeoJSON','網格 GeoJSON':'Grid GeoJSON',
 '取樣方法與限制':'Sampling and limitations',
 '每格取中心點，保留車道或人行道上且位於建物外的點。網格面積為完整格數乘以 25 m²，未裁切到路面邊界。遮蔭率按所選時間計算，日照時數為當日估計。視點高 1.5 m，每 15 分鐘模擬一次，採 1 m 柵格、晴空與實心樹冠假設。未計場景外遮擋、騎樓開口與雲量。':'One center per road or sidewalk cell, excluding buildings. Area counts whole 25 m² cells without clipping. Shade is instantaneous, sunlight is daily. Clear sky, opaque crowns, 1 m raster, 1.5 m observer, 15-minute steps. Excludes clouds, external obstructions and arcade openings.',
 'SUMO 汽車情境（需開啟車流）':'SUMO scenario (enable traffic)','環境音效':'Ambient sound','天氣':'Weather','大統五福店基地':'Talee Wufu site','2026 拆除後':'2026 · cleared','2025 舊量體（鳥瞰）':'2025 · previous massing','晴天':'Clear','陰天':'Overcast','雨天':'Rain','輪椅視角':'Wheelchair view'
}
export const english=()=>document.documentElement.lang==='en'
export function language(){
 let enabled=false
 try{enabled=localStorage.getItem('kh.language')==='en'}catch{}
 document.getElementById('language').onclick=()=>{
  try{localStorage.setItem('kh.language',enabled?'zh':'en');location.reload()}catch{}
 }
 if(!enabled)return
 document.documentElement.lang='en'
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 while(walker.nextNode()){
  const text=walker.currentNode,k=text.data.trim()
  if(Object.hasOwn(translations,k))text.data=text.data.replace(k,translations[k])
 }
 for(const e of document.querySelectorAll('[title],[aria-label],[placeholder],optgroup')){
  for(const attr of ['title','aria-label','placeholder','label']){
   const key=e.getAttribute(attr)
   if(translations[key])e.setAttribute(attr,translations[key])
  }
 }
 const help=document.querySelectorAll('dialog:not([id]) p')
 const lines=['Select Research and click a surface sample for solar energy and sunlight. Wheelchair mode limits slope and stair access. Selecting B1 switches to walking. Simulated routes are unverified.', 'Choose a destination to walk. On touchscreens move on the left and look on the right. Reset with R.',
 'Press M or click the map. Zoom, drag, select a destination and confirm. North is up. Coordinates refer to the orbit target or your position projected to the surface. H toggles the interface.',
 'Orbit with the mouse, use WASD to pan, scroll to zoom. Click buildings to export their properties.',
 'Walk with WASD. Click to look, Esc to release and open settings, Shift to speed up and Space to jump.',
 'The time slider uses Taiwan time (UTC+8). Shadows are simulated.']
 lines.forEach((line,i)=>help[i].textContent=line)
 document.title='Kaohsiung Walk · Central Park'
}
