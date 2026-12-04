import * as T from 'three';
import dayImage from './assets/earth-day.webp';
import cloudImage from './assets/earth-clouds.webp';
import {smooth} from './data.js';

// Camera rays intersect one spherical Earth. Surface, clouds, and limb all use
// that same centre and radius. Flight time/altitude are illustration scales.
export async function makeSpace(scene){
 const loader=new T.TextureLoader();const [day,clouds]=await Promise.all([loader.loadAsync(dayImage),loader.loadAsync(cloudImage)]);
 day.colorSpace=T.SRGBColorSpace;day.wrapS=clouds.wrapS=T.RepeatWrapping;
 const u={day:{value:day},clouds:{value:clouds},inverseProjection:{value:new T.Matrix4()},cameraRotation:{value:new T.Matrix3()},centre:{value:new T.Vector3()},blend:{value:0},debug:{value:0}};
 const material=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,depthTest:true,fog:false,vertexShader:`varying vec2 screen;void main(){screen=position.xy;gl_Position=vec4(position.xy,.9999999,1.);}`,fragmentShader:`
  varying vec2 screen;uniform sampler2D day,clouds;uniform mat4 inverseProjection;uniform mat3 cameraRotation;uniform vec3 centre;uniform float blend,debug;
  const float R=6371.;const float PI=3.14159265359;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  void main(){
   vec4 eye=inverseProjection*vec4(screen,1.,1.);vec3 ray=normalize(cameraRotation*(eye.xyz/eye.w));
   float along=dot(ray,centre),closest2=dot(centre,centre)-along*along,disc=R*R-closest2;
   vec3 sun=normalize(vec3(-.7,.6,.65)),color=vec3(.0004,.0008,.002);
   // Sparse fixed celestial directions; suppressed near the bright Earth limb.
   vec2 celestial=vec2(atan(ray.z,ray.x),asin(clamp(ray.y,-1.,1.)))*280.;vec2 cell=floor(celestial),q=fract(celestial)-.5;
   float star=step(.9983,hash(cell))*exp(-dot(q,q)*90.);color+=star*vec3(.16,.20,.26);
   float tangent=sqrt(max(0.,closest2))-R;
   float halo=along>0.?exp(-max(tangent,0.)/10.)*(1.-smoothstep(30.,95.,tangent)):0.;
   if(disc>0.&&along>0.){
    float distance=along-sqrt(disc);vec3 normal=normalize(ray*distance-centre);
    vec2 uv=vec2(atan(normal.z,normal.x)/(2.*PI)+.5,asin(normal.y)/PI+.5);uv.x=fract(uv.x+.23);
    vec3 ground=texture2D(day,uv).rgb;float cloud=texture2D(clouds,uv+vec2(.002,0.)).r;
    float sunlight=max(dot(normal,sun),0.);ground=mix(ground,vec3(.88,.93,1.),smoothstep(.16,.85,cloud)*.88);
    color=ground*(.055+sunlight*1.25);float limb=pow(1.-max(dot(normal,-ray),0.),5.);
    color=mix(color,vec3(.12,.42,.95),limb*.66);if(debug>.5)color=vec3(cloud,sunlight,limb);
   }else{color+=vec3(.06,.29,.87)*halo*.8;}
   gl_FragColor=vec4(color,blend);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const background=new T.Mesh(new T.PlaneGeometry(2,2),material);background.name='太空 / 地球弧面与大气薄层';background.frustumCulled=false;background.renderOrder=-90;scene.add(background);
 let last={blend:0,phase:'地面',illustrativeAltitudeKm:0};
 return {update(state,camera){const p=state.flight?state.p:0,blend=smooth(.59,.76,p),altitude=90+smooth(.59,1,p)*260;
  background.visible=blend>0;u.blend.value=blend;camera.updateMatrixWorld();u.inverseProjection.value.copy(camera.projectionMatrixInverse);u.cameraRotation.value.setFromMatrix4(camera.matrixWorld);
  u.centre.value.set(0,state.mission.rise-6371-altitude,0).sub(camera.position);last={blend,phase:blend===1?'太空':blend>0?'大气过渡':'地面',illustrativeAltitudeKm:blend>0?altitude:0,earthRadiusKm:6371,textureWidth:2048};
 },debug(on){u.debug.value=on?1:0},audit:()=>last};
}
