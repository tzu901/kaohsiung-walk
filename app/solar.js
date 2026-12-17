import SunCalc from 'suncalc'
export function today(){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
}
export function solar(date,minute,[lon,lat]){
 const when=new Date(Date.parse(date+'T00:00:00+08:00')+minute*60000)
 const {azimuth:a,altitude:h}=SunCalc.getPosition(when,lat,lon)
 const azimuth=(a*180/Math.PI+180)%360
 return {azimuth,altitude:h*180/Math.PI,shadow:(azimuth+180)%360,x:-Math.sin(a)*Math.cos(h),y:Math.sin(h),z:Math.cos(a)*Math.cos(h)}
}
