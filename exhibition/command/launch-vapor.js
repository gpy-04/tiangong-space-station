import * as T from 'three';

// 世界米制体密度：粒子只输送密度，不以平面贴片参与显示。
// 紧支撑核合并为连续三维云体，沿视线积分消光，沿日光积分自遮蔽。
// 光线到达场景深度即停止，因此塔架、地坪和箭体能真实遮挡云体。
const SIZE=[96,48,96],LOW=new T.Vector3(-160,-8.28,-160),HIGH=new T.Vector3(160,116,160),SPAN=HIGH.clone().sub(LOW);
const fragment=`
precision highp sampler3D;
uniform sampler3D field;uniform sampler3D detail;uniform sampler2D sceneDepth;
uniform mat4 invVP;uniform vec3 low;uniform vec3 high;uniform vec2 viewportOrigin;uniform vec2 viewportSize;
uniform float time;uniform float night;uniform float ignition;uniform float debugMode;
varying vec3 boundary;
float density(vec3 p){
 // 三个排焰孔到正 Z 导流槽出口的连续供给，固定在发射场坐标。
 // 用解析近场保留细烟流，不让粗体素及大尺度扰动把出口切断。
 float nozzleX=min(abs(p.x),abs(abs(p.x)-5.25));
 float feed=ignition*1.8*exp(-nozzleX*nozzleX*.2-(p.y+6.1)*(p.y+6.1)*.28)*smoothstep(-3.,1.,p.z)*(1.-smoothstep(21.,30.,p.z));
 vec3 advect=p-vec3(time*.8,time*.55,time*1.5);
 vec3 warp=vec3(texture(detail,advect*.0035).r,texture(detail,advect*.0035+vec3(.17,.37,.59)).r,texture(detail,advect*.0035+vec3(.53,.11,.73)).r)-.5;
 vec3 uv=(p+warp*15.-low)/(high-low);if(any(lessThan(uv,vec3(0.)))||any(greaterThan(uv,vec3(1.))))return 0.;
 float base=texture(field,uv).r*3.8;
 // 大团形状来自输运密度；中小尺度扰动随风平流，避免气球般光滑的轮廓。
 float n=texture(detail,advect*.008).r*.7+texture(detail,advect*.025+vec3(.29,.61,.43)).r*.3;
 return max(feed,max(0.,base-(.4+n*1.2))*.95);
}
void main(){
 vec3 ray=normalize(boundary-cameraPosition),safeRay=mix(vec3(-1.),vec3(1.),step(vec3(0.),ray))*max(abs(ray),vec3(.00001));
 vec3 a=(low-cameraPosition)/safeRay,b=(high-cameraPosition)/safeRay;
 vec3 nearT=min(a,b),farT=max(a,b);float start=max(0.,max(nearT.x,max(nearT.y,nearT.z))),end=min(farT.x,min(farT.y,farT.z));
 vec2 uv=(gl_FragCoord.xy-viewportOrigin)/viewportSize;
 float depth=texture2D(sceneDepth,uv).x;vec4 opaque=invVP*vec4(uv*2.-1.,depth*2.-1.,1.);opaque/=opaque.w;
 end=min(end,dot(opaque.xyz-cameraPosition,ray));if(end<=start)discard;
 float jitter=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
 float stride=max((end-start)/110.,.45),travel=start+stride*jitter,transmittance=1.;vec3 radiance=vec3(0.);
 vec3 sunlight=normalize(vec3(-.5,.74,.43));
 for(int i=0;i<112;i++){
  if(travel>end||transmittance<.015)break;
  vec3 p=cameraPosition+ray*travel;float d=density(p);
  if(d>.002){
   float shadow=density(p+sunlight*4.)*3.+density(p+sunlight*11.)*6.+density(p+sunlight*23.)*9.;
   float direct=exp(-shadow*.65),sky=exp(-density(p+vec3(0,13,0))*3.);
   vec3 day=vec3(.15,.18,.22)+vec3(.73,.70,.64)*direct+vec3(.12,.145,.17)*sky;
   vec3 moon=vec3(.026,.045,.072)+vec3(.16,.21,.29)*direct;
   vec3 light=mix(day,moon,night);
   float glow=ignition*exp(-length((p-vec3(0.,-4.,16.))*vec3(.038,.065,.03)));
   light+=vec3(1.3,.39,.065)*glow*(.16+night*.72);
   if(debugMode>.5)light=vec3(d*.7,direct,sky);
   float alpha=1.-exp(-d*stride*.54);radiance+=transmittance*alpha*light;transmittance*=1.-alpha;
  }
  travel+=stride;
 }
 float opacity=1.-transmittance;if(opacity<.004)discard;
 gl_FragColor=vec4(radiance/max(opacity,.001),opacity);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

function noiseTexture(){
 const n=32,data=new Uint8Array(n*n*n);let seed=20261123;
 for(let i=0;i<data.length;i++){seed=(1664525*seed+1013904223)>>>0;data[i]=seed>>>24}
 const t=new T.Data3DTexture(data,n,n,n);t.format=T.RedFormat;t.type=T.UnsignedByteType;t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;return t;
}

export function makeLaunchVapor(root){
 const [nx,ny,nz]=SIZE,cells=nx*ny*nz,values=new Float32Array(cells),bytes=new Uint8Array(cells);
 const field=new T.Data3DTexture(bytes,nx,ny,nz);field.format=T.RedFormat;field.type=T.UnsignedByteType;field.minFilter=field.magFilter=T.LinearFilter;field.unpackAlignment=1;field.needsUpdate=true;
 const uniforms={field:{value:field},detail:{value:noiseTexture()},sceneDepth:{value:null},invVP:{value:new T.Matrix4()},low:{value:LOW},high:{value:HIGH},viewportOrigin:{value:new T.Vector2()},viewportSize:{value:new T.Vector2(1,1)},time:{value:0},night:{value:0},ignition:{value:0},debugMode:{value:0}};
 const material=new T.ShaderMaterial({uniforms,vertexShader:'varying vec3 boundary;void main(){boundary=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(boundary,1.);}',fragmentShader:fragment,transparent:true,blending:T.NoBlending,depthWrite:false,depthTest:false,side:T.BackSide});
 // 烟雾的平滑密度场独立降采样；箭体、塔架和界面仍以原始分辨率绘制。
 const vaporScene=new T.Scene();
 const volume=new T.Mesh(new T.BoxGeometry(...SPAN.toArray()),material);volume.name='连续体积水汽_视线消光与内部阴影';volume.position.copy(LOW).add(HIGH).multiplyScalar(.5);volume.frustumCulled=false;vaporScene.add(volume);
 const compositeScene=new T.Scene(),compositeCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const compositeMaterial=new T.ShaderMaterial({uniforms:{vapor:{value:null}},vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`uniform sampler2D vapor;varying vec2 q;void main(){gl_FragColor=texture2D(vapor,q);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,transparent:true,depthTest:false,depthWrite:false});
 compositeScene.add(new T.Mesh(new T.PlaneGeometry(2,2),compositeMaterial));
 const depthMaterial=new T.MeshDepthMaterial(),vp=new T.Matrix4(),clearColor=new T.Color();let target=null,colorTarget=null,stamp='',lastVisible=0;
 const sx=(nx-1)/SPAN.x,sy=(ny-1)/SPAN.y,sz=(nz-1)/SPAN.z;
 function update(particles,time,night,ignition,visible){
  uniforms.time.value=time;uniforms.night.value=night?1:0;uniforms.ignition.value=ignition;
  const key=time.toFixed(3)+'/'+visible;volume.visible=visible&&particles.some(p=>p.alpha>.002);lastVisible=particles.filter(p=>p.alpha>.002).length;
  if(key===stamp)return;stamp=key;values.fill(0);
  if(volume.visible)for(const p of particles){
   // 交错采样三个喷口，避免每隔三个取样总是抽到同一侧。
   if(p.alpha<.002||p.id%3!==Math.floor(p.id/3)%3)continue;
   const rx=p.size*.73,ry=p.size*.51,rz=p.size*.7;
   const x0=Math.max(0,Math.floor((p.x-rx-LOW.x)*sx)),x1=Math.min(nx-1,Math.ceil((p.x+rx-LOW.x)*sx));
   const y0=Math.max(0,Math.floor((p.y-ry-LOW.y)*sy)),y1=Math.min(ny-1,Math.ceil((p.y+ry-LOW.y)*sy));
   const z0=Math.max(0,Math.floor((p.z-rz-LOW.z)*sz)),z1=Math.min(nz-1,Math.ceil((p.z+rz-LOW.z)*sz));
   for(let z=z0;z<=z1;z++){const zz=((z/sz+LOW.z)-p.z)/rz,z2=zz*zz;if(z2>=1)continue;
    for(let y=y0;y<=y1;y++){const yy=((y/sy+LOW.y)-p.y)/ry,yz=yy*yy+z2;if(yz>=1)continue;let at=(z*ny+y)*nx+x0;
     for(let x=x0;x<=x1;x++,at++){const xx=((x/sx+LOW.x)-p.x)/rx,r2=xx*xx+yz;if(r2<1){const kernel=1-r2;values[at]=Math.max(values[at],kernel*p.alpha*3.7)}}
    }
   }
  }
  for(let i=0;i<cells;i++)bytes[i]=Math.min(255,values[i]*255/3.8);field.needsUpdate=true;
 }
 function prepareDepth(renderer,scene,camera,rect,origin){
  if(!root.visible||!volume.visible)return;
  const scale=Math.min(.55,720/Math.max(rect.width,rect.height));
  const width=Math.max(1,Math.round(rect.width*scale)),height=Math.max(1,Math.round(rect.height*scale));
  if(!target){target=new T.WebGLRenderTarget(width,height);target.depthTexture=new T.DepthTexture(width,height,T.UnsignedIntType)}
  if(target.width!==width||target.height!==height)target.setSize(width,height);
  const hidden=[];scene.traverse(o=>{if(o.visible&&(o===root||o.name==='海洋性天空_层积云与大气透视')){hidden.push(o);o.visible=false}});
  const original=scene.overrideMaterial,shadows=renderer.shadowMap.enabled,shadowUpdate=renderer.shadowMap.needsUpdate;
  scene.overrideMaterial=depthMaterial;renderer.shadowMap.enabled=false;renderer.setRenderTarget(target);renderer.setScissorTest(false);renderer.clear();renderer.render(scene,camera);
  renderer.setRenderTarget(null);renderer.shadowMap.enabled=shadows;renderer.shadowMap.needsUpdate=shadowUpdate;scene.overrideMaterial=original;hidden.forEach(o=>o.visible=true);
  uniforms.sceneDepth.value=target.depthTexture;uniforms.invVP.value.copy(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).invert();
  uniforms.viewportOrigin.value.set(0,0);uniforms.viewportSize.value.set(width,height);
 }
 function render(renderer,camera,rect){
  if(!root.visible||!volume.visible||!target)return;
  if(!colorTarget)colorTarget=new T.WebGLRenderTarget(target.width,target.height,{type:T.HalfFloatType,depthBuffer:false});
  if(colorTarget.width!==target.width||colorTarget.height!==target.height)colorTarget.setSize(target.width,target.height);
  renderer.getClearColor(clearColor);const alpha=renderer.getClearAlpha(),autoClear=renderer.autoClear;
  renderer.setRenderTarget(colorTarget);renderer.setClearColor(0,0);renderer.clear();renderer.render(vaporScene,camera);
  renderer.setRenderTarget(null);renderer.setClearColor(clearColor,alpha);renderer.setViewport(0,0,Math.round(rect.width),Math.round(rect.height));
  compositeMaterial.uniforms.vapor.value=colorTarget.texture;renderer.autoClear=false;renderer.render(compositeScene,compositeCamera);renderer.autoClear=autoClear;
 }
 return {update,prepareDepth,render,debug:v=>uniforms.debugMode.value=v?1:0,audit:()=>({method:'三维密度体积积分',resolution:SIZE,depthOcclusion:true,selfShadow:true,visiblePackets:lastVisible,raySteps:112,renderScale:.55,seed:20261123})};
}
