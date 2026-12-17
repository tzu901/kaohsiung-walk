import * as T from 'three'
import {openShaft} from './station.js'

// One road mask aligns the close-up aggregate with the GIS layer and markings.
export function groundMaterial(map,roads,canvas,water){
 const mask=canvas(2048,2048)
 mask.scale(2048/600,2048/600);mask.translate(300,300)
 mask.fillStyle='white'
 for(const rings of roads){
  mask.beginPath()
  for(const ring of rings){
   ring.forEach(([x,z],i)=>i?mask.lineTo(x,z):mask.moveTo(x,z))
   mask.closePath()
  }
  mask.fill('evenodd')
 }
 mask.fillStyle='#00ff00'
 for(const rings of water){
  mask.beginPath()
  for(const ring of rings){ring.forEach(([x,z],i)=>i?mask.lineTo(x,z):mask.moveTo(x,z));mask.closePath()}
  mask.fill('evenodd')
 }
 const roadMask=new T.CanvasTexture(mask.canvas)
 // A 4 m tile, sampled at ~8 mm. RG encode slope, B controls albedo and roughness.
 const size=512,noise=new Uint8Array(size*size*4)
 let seed=834
 for(let i=0;i<noise.length;i+=4){
  for(let k=0;k<3;k++)noise[i+k]=(seed=seed*48271%2147483647)%256
  noise[i+3]=255
 }
 const grain=new T.DataTexture(noise,size,size)
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 grain.minFilter=T.LinearMipMapLinearFilter;grain.magFilter=T.LinearFilter
 grain.generateMipmaps=true;grain.anisotropy=4;grain.needsUpdate=true
 const material=new T.MeshStandardMaterial({map,roughness:.93,metalness:0})
 openShaft(material)
 material.userData.rain={value:0}
 material.userData.streetProbe={value:null}
 material.userData.clock={value:0}
 material.userData.showRoads={value:1}
 const shaft=material.onBeforeCompile
 material.onBeforeCompile=shader=>{
  shaft(shader)
  shader.uniforms.showRoads=material.userData.showRoads
  shader.uniforms.roadMask={value:roadMask}
  shader.uniforms.streetProbe=material.userData.streetProbe
  shader.uniforms.wet=material.userData.rain
  shader.uniforms.waveTime=material.userData.clock
  shader.uniforms.grain={value:grain}
  shader.fragmentShader='uniform samplerCube streetProbe; uniform float wet,waveTime,showRoads; uniform sampler2D roadMask, grain;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`
    #include <map_fragment>
    vec4 zone=texture2D(roadMask,vMapUv);
    float pond=zone.g-zone.r;
    float ripple=sin(vMapUv.y*3400.+sin(vMapUv.x*320.+waveTime)+waveTime*1.7);
    diffuseColor.rgb+=pond*vec3(.014,.043,.057)*(1.+ripple*.36);
    float asphalt=showRoads*zone.r*(1.-smoothstep(12.,52.,length(vViewPosition)));
    vec3 grit=texture2D(grain,vMapUv*150.).rgb-.5;
    float pool=wet*asphalt*smoothstep(-.6,.65,sin(vMapUv.x*613.)*cos(vMapUv.y*863.)+sin(vMapUv.y*384.));
    diffuseColor.rgb*=1.-wet*asphalt*.31;
    if(pool>.01){
     vec3 ray=normalize(-vViewPosition*mat3(viewMatrix));
     vec3 reflected=reflect(ray,normalize(vec3(grit.x*.05,1.,grit.y*.05)));
     vec3 street=textureCube(streetProbe,reflected).rgb;
     diffuseColor.rgb=mix(diffuseColor.rgb,street,pool*(.15+.66*pow(1.-abs(ray.y),3.)));
    }
    diffuseColor.rgb*=1.+asphalt*grit.b*.48;`)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor-=pool*.64+pond*.55+asphalt*(.1+grit.b*.12);`)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    normal=normalize(normal+mat3(viewMatrix)*vec3(grit.r,0.,grit.g)*asphalt*.19);`)
 }
 return material
}
