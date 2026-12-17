import * as T from 'three'
import {english} from './language.js'
const $=id=>document.getElementById(id)

export function sampleLayer(scene,camera,el,d,redraw,select,eyeHeight){
 const geometry=new T.BufferGeometry()
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{scale:{value:1},selected:{value:-1},walking:{value:0}},
  vertexShader:`
   uniform float scale,selected,walking;
   attribute float number;
   varying float chosen,visibility;
   void main(){
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    chosen=float(number==selected);
    visibility=1.-walking*smoothstep(13.,42.,distance(cameraPosition,(modelMatrix*vec4(position,1.)).xyz));
    gl_PointSize=scale*(clamp(780./gl_Position.w,3.6,10.)+chosen*7.);
   }`,
  fragmentShader:`
   varying float chosen,visibility;
   void main(){
    float r=distance(gl_PointCoord,vec2(.5));
    if(r>.5)discard;
    vec3 color=mix(vec3(.16,1.,.94),vec3(1.,.62,.08),chosen);
    gl_FragColor=vec4(r>.39?vec3(.02,.15,.19):r>.31?vec3(1.):color,mix(.88,1.,chosen)*visibility);
   }`
 })
 const dots=new T.Points(geometry,material)
 dots.visible=false;dots.renderOrder=10;scene.add(dots)
 dots.onBeforeRender=renderer=>{
  material.uniforms.scale.value=renderer.getPixelRatio()*(d.route?.path?.length ? .42 : d.studyMap ? .65 : 1)
  material.uniforms.walking.value=+$('walk').classList.contains('on')
 }
 function position(){
  dots.position.y=eyeHeight()+.22
  redraw()
 }
 for(const id of ['eye','chair'])$(id).addEventListener('input',position)
 const v=new T.Vector3(),ray=new T.Raycaster()
 let rows=[],start
 el.addEventListener('pointerdown',e=>{start=e.button===0?[e.clientX,e.clientY]:null})
 el.addEventListener('pointerup',e=>{
  if(!dots.visible||!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
  const rect=el.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top
  const hits=[]
  for(let i=0;i<rows.length;i++){
   v.fromBufferAttribute(geometry.attributes.position,i).add(dots.position)
   if(material.uniforms.walking.value&&v.distanceToSquared(camera.position)>42*42)continue
   v.project(camera)
   if(v.z<0||v.z>1)continue
   const dist=Math.hypot((v.x+1)*rect.width/2-x,(1-v.y)*rect.height/2-y)
   if(dist<(e.pointerType==='touch'?17:8))hits.push({i,dist})
  }
  const walls=scene.children.filter(o=>o.userData.buildingIds).concat(d.raw.children,d.historic.children)
  for(const {i} of hits.sort((a,b)=>a.dist-b.dist)){
   v.fromBufferAttribute(geometry.attributes.position,i).add(dots.position)
   ray.far=camera.position.distanceTo(v)-.1
   ray.set(camera.position,v.sub(camera.position).normalize())
   if(ray.intersectObjects(walls,false).length)continue
   e.preventDefault()
   select(rows[i]);return
  }
 },true)
 return {
  set(data){
   rows=data
   geometry.dispose()
   geometry.setAttribute('position',new T.Float32BufferAttribute(rows.flatMap(r=>[r.x_m,d.terrain.grade(r.x_m,r.z_m),r.z_m]),3))
   geometry.setAttribute('number',new T.Float32BufferAttribute(rows.map(r=>r.grid_id),1))
   geometry.computeBoundingSphere()
   material.uniforms.selected.value=-1
   dots.visible=true;position()
  },
  mark(id){material.uniforms.selected.value=id;redraw()},
  hide(){dots.visible=false;redraw()}
 }
}

export function plotSeries(data,point,table,download){
 const en=english(),monthly=$('interval').value==='month'
 const rows=monthly?data.month:data.hour
 const labels=en?['Direct','Diffuse','Total','Sun hours']:['直射','散射','總輻射','日照時數']
 const fields=['direct_kwh_m2','diffuse_kwh_m2','total_kwh_m2','sun_hours']
 const colors=['#c55708','#237fb1','#006256','#8052b0']
 const period=r=>monthly?r.period+(en?'':' 月'):String(r.period).padStart(2,'0')+':00'
 const max=Math.max(.1,...rows.map(r=>r.total_kwh_m2)),hours=Math.max(1,...rows.map(r=>r.sun_hours))
 const x=i=>42+416*i/(rows.length-1),y=(v,m)=>170-140*v/m
 let svg='<svg viewBox="0 0 504 200" role="img"><text x="2" y="15">kWh/m²</text><text x="485" y="15">h</text>'
 for(let j=0;j<=4;j++){
  const t=j/4,h=y(t,1)
  svg+='<path stroke="#dbe7e5" d="M42 '+h+'h416"/><text x="36" text-anchor="end" y="'+(h+4)+'">'+(max*t).toFixed(monthly?0:2)+'</text><text x="465" y="'+(h+4)+'">'+(hours*t).toFixed(monthly?0:2)+'</text>'
 }
 rows.forEach((r,i)=>{
  if(monthly||i%2===0)svg+='<text x="'+x(i)+'" text-anchor="middle" y="190">'+r.period+'</text>'
 })
 fields.forEach((field,k)=>{
  const coords=rows.map((r,i)=>x(i)+','+y(r[field],k===3?hours:max))
  svg+='<polyline fill="none" stroke="'+colors[k]+'" stroke-width="2.5" '+(k===3?'stroke-dasharray="5 3"':'')+' points="'+coords.join(' ')+'"/>'
  rows.forEach((r,i)=>{svg+='<circle cx="'+x(i)+'" cy="'+y(r[field],k===3?hours:max)+'" r="3" fill="'+colors[k]+'"><title>'+period(r)+' · '+labels[k]+' '+r[field].toFixed(3)+'</title></circle>'})
 })
 $('plot').innerHTML=svg+'</svg>'
 $('seriesKey').innerHTML=labels.map((l,i)=>'<span style="color:'+colors[i]+'">● '+l+'</span>').join('')
 $('plotLabel').textContent=monthly?point.date.slice(0,4)+(en?' · Monthly':' 年各月'):point.date
 table('seriesTable',[monthly?(en?'Month':'月份'):(en?'Hour':'時段'),...labels.slice(0,3),en?'Sun h':'日照 h'],
  rows.map(r=>[period(r),...fields.map((key,i)=>r[key].toFixed(i===3?2:3))]))
 $('seriesTable').parentElement.scrollTop=0
 $('saveSeries').onclick=()=>download(rows.map(r=>({grid_id:point.grid_id,lon:point.lon,lat:point.lat,town:point.town,village:point.village,
  year:point.date.slice(0,4),date:monthly?'':point.date,interval:monthly?'month':'hour',...r})),'csv','sample-'+point.grid_id+'-'+point.date+'-'+$('interval').value)
}
