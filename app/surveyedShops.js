// Sign lettering, materials and opening patterns read from the cited Mapillary
// views. The cadastral alignment within multi-unit buildings is approximate.
export const evidence={
 202:['田季發爺・中山店','2025 · 黑框大看板、雙層入口'],
 187:['老重慶麻辣火鍋','2025 · 雙直招、紅燈籠與木長凳'],
 188:['中山一路・白柱綠門','2025 · 白框窗與兩扇綠門'],
 189:['中山一路・紅色捲門','2025 · 粉柱、圓形招牌，字樣未確認'],
 190:['英迪格旁・橘色楣板','2025 · 橘色楣板與深色開口'],
 445:['中華電信・新光人壽屋頂看板','2025 · 紅色頂招與白色廣告牆'],
 514:['OPEN 開放電影院','2025 · 黃色外牆、綠底招牌'],
 544:['7-ELEVEN 崛星店一帶','2020 · 便利商店、紅色廣告與金屬外牆'],
 542:['NET 五福二路一帶','2020 · 白框、深色窗帶與側招'],
 546:['五福二路・出租立面','2020 · 灰色外牆與出租布條'],
 543:['Levi’s・金品運動廣場一帶','2020 · 百葉、紅底招牌與運動用品櫥窗'],
 112:['皇家眼鏡一帶','2020 · 綠色直招與眼鏡展示'],
 200:['五福二路・麥當勞一帶','2020 · 高架招牌與拱形樓頂']
}

export function streetsign(i,frame,local,start,end,depth,canvas,texture){
 const {slab,lettering,panel,windows}=frame
 const {metal,lamp}=local
 const L=end-start,m=(start+end)/2,black=0x202328
 function face(u,y,v,w,h,label,bg,fg='#fff',vertical=false){
  slab(u,y,v-.11,w+.08,h+.08,.2,black)
  lettering(u,y,v,w,h,label,bg,fg,vertical)
 }
 function blade(u,y,w,h,label,color,ink='#fff'){
  for(const dh of [-.34,.34])metal(u,y+h*dh,.96,.073,.065,1.89,black)
  face(u,y,1.98,w,h,label,color,ink,true)
 }
 function band(u,y,w,v){
  slab(u,y,v,w,1.12,.18,0xf5f2e6)
  for(const [dy,col] of [[.398,0xeb7628],[.184,0x00805e],[-.404,0xd64127]])
   lamp(u,y+dy,v+.105,w,.143,.04,col)
 }
 if(i===202){
  slab(m,7.14,.32,L,7.1,.71,0x17191c)
  for(let j=0;j<14;j++)metal(start+.11+j*.55,7,.69,.024,6.82,.07,0x3d3e41)
  const ctx=canvas(1024,660)
  ctx.fillStyle='#d3d8d2';ctx.fillRect(0,0,1024,660)
  for(let j=0;j<180;j++){
   ctx.fillStyle=['#26333dc0','#25323f7a','#fcf8eb92','#8b1c238f'][j%4]
   const x=(j*187)%1024,y=(j*103)%660
   ctx.fillRect(x,y,66+92*Math.sin(j),4+j%12)
  }
  ctx.fillStyle='#a33336';ctx.beginPath();ctx.arc(634,283,245,0,7);ctx.fill()
  ctx.font='900 319px DFKai-SB, serif';ctx.fillStyle='#1c2429'
  ctx.fillText('田',149,331);ctx.fillText('季',460,513)
  ctx.fillStyle='#faf3e3';ctx.fillText('田',135,315);ctx.fillText('季',445,497)
  ctx.font='bold 90px serif';ctx.fillText('發 爺',201,557)
  panel(m,7.75,.765,L*.79,4.05,texture(ctx))
  face(m,4.67,.82,L-.38,1.13,'田季發爺　燒肉 × 火鍋','#381d21')
  for(const q of [-1,1])metal(m+q*2.3,10.74,.97,.45,.15,.77,black)
 }
 if(i===514){
  slab(m,16.96,.32,L-.18,13.98,.33,0xdeaa3c)
  for(const y of [11.96,15.44,18.94,22.36]){
   for(const k of [-1,1])windows(m+k*2.18-1.29,m+k*2.18+1.29,y,1.11,.55,3,black)
  }
  for(const [y,t] of [[20.66,'開　　 放'],[13.74,'包　廂　式'],[10.98,'電　影　院']])
   lettering(m,y,.66,L-.58,1.96,t,'#d4a738','#8d231d')
  for(let j=0;j<4;j++)lettering(m+(j-1.5)*2.01,17.15,.66,2.02,2.32,'OPEN'[j],'#d4a738',['#98322e','#12487c','#982d23','#15332c'][j])
  face(m,3.12,-depth+.39,L-.7,.69,'OPEN　開放電影院','#164735','#f7e8c2')
 }
 if(i===544){
  // Above the stores the 2020 and 2025 views show grey cladding and an open billboard frame.
  slab(m,7.34,.27,L,6.14,.36,0x747979)
  for(let j=start;j<end;j+=1.38)metal(j,7.34,.51,.039,6.17,.08,0x474946)
  for(let j=start;j<end;j+=3.32){
   metal(j,11,.41,.097,5.77,.122,black)
   slab(j+.71,9.25,.54,1.19,.72,.06,0x353e43)
  }
  for(const h of [5.44,8.7,10.46,12.1,13.9])metal(m,h,.52,L,.078,.1,black)
  const w=L*.34,x=end-w/2
  band(x,4.19,w,1.24)
  band(x,3.02,w-.21,-depth+.34)
  lettering(x,4.2,1.39,3.71,.76,'7-ELEVEN','#fffdf3','#116144')
  for(const u of [end-1,end-w+.75]){
   face(u,5.35,1.47,1.18,1.43,'7','#fcf8e8','#d34722')
   lettering(u,5.19,1.49,1.18,.32,'ELEVEN','#f9f8e9','#00775b')
   face(u,4.51,1.49,1.18,.35,'24H','#096b52')
  }
  slab(start+L*.285,4.08,.87,L*.217,.93,.5,0x5a2823)
  face(start+L*.103,6.24,.77,L*.19,3.35,'599','#b23427','#ffde81')
  for(const u of [start+.34,start+L*.19])metal(u,2.28,.34,.31,4.4,.18,0xad352b)
 }
 if(i===542){
  slab(m,8.7,.13,L,10.9,.29,0xe3e3dc)
  for(const y of [5.57,8.99])windows(start+.46,end-.46,y,2.72,.38,4,black,0x1e3335)
  for(const x of [start+.26,m,end-.26])slab(x,8.49,.55,.42,10.2,.5,0xebebe7)
  face(m,12.41,.63,L*.52,1.92,'N E T','#e4e4df','#232729')
  blade(start+1.04,9.72,1.38,5.75,'NET','#202529')
  face(m,3.2,-depth+.42,L-.54,.61,'N   E   T','#f4f1ed','#191d1c')
 }
 if(i===546){
  slab(m,7.3,.31,L,7.78,.52,0x706d68)
  for(let j=0;j<7;j++)metal(start+.22+j*1.41,7.2,.62,.046,7.68,.04,0x494947)
  face(m,4.84,.88,L-.35,1.75,'租　 本棟店面  1 + 2 + 3 樓','#e9e5d8','#b83629')
 }
 if(i===543){
  const edge=end-L*.48
  slab(end-L*.24,7.43,.27,L*.48,7.27,.47,0x89847d)
  for(let x=edge;x<end;x+=.22)metal(x,7.45,.64,.094,7.26,.26,0xccc7bd)
  face(end-L*.24,7.48,.94,8.36,3.38,'Levi’s','#b52630')
  blade(end-1.02,9.71,1.29,4.53,'Levi’s','#ba2034')
  blade(edge-.53,7.48,1.22,6.69,'金品運動廣場','#cb3429')
  face(edge-2.58,4.15,1.36,4.85,1.02,'金品運動廣場','#972424')
  face(start+3.55,4.3,1.36,6.99,1.36,'Reebok','#1d2224')
 }
 if(i===112){
  blade(end-1.15,7.3,1.12,5.36,'皇家眼鏡','#155544','#f3dda7')
  face(end-2.68,4.19,1.35,5.24,.93,'皇家眼鏡','#275744','#f4dfb2')
 }
 if(i===200){
  const x=start+5.8
  face(x,4.37,1.37,11.14,1.24,'McDonald’s','#382f2c')
  for(const u of [x-1,x+1])metal(u,15.16,.16,.16,6.8,.28,black)
  face(x,16.95,.54,4.5,1.23,'麥當勞','#ac2222')
  const ctx=canvas(512,360)
  ctx.strokeStyle='#ffbd11';ctx.lineWidth=41;ctx.beginPath();ctx.moveTo(38,341)
  ctx.bezierCurveTo(38,-66,250,-66,256,300);ctx.bezierCurveTo(262,-66,474,-66,474,341);ctx.stroke()
  panel(x,19.05,.56,4.48,3.08,texture(ctx))
 }
}

