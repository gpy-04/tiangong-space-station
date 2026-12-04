import * as T from 'three';
import {smooth,FLIGHT,mission} from './data.js';
import {makeLaunchVapor} from './launch-vapor.js';

// 教学视觉场：喷口局部坐标驱动热喷流；地面世界坐标驱动水汽。
// 密度 → 透射率/遮蔽/明暗共用一个场；全部粒子的出生、运动与消散由飞行进度解析求值。
// 不积累历史，不用随机帧增量，因此暂停、倒放、跳转得到相同的状态。
const plumeVertex=`
 attribute vec4 plumeData;
 uniform float time;
 varying vec2 q; varying vec4 flow; varying vec3 world;
 void main(){
  q=vec2(uv.x,1.-uv.y);flow=plumeData;
  vec3 origin=(modelMatrix*instanceMatrix*vec4(0.,-.025,0.,1.)).xyz;
  vec3 rawAxis=(modelMatrix*instanceMatrix*vec4(0.,-1.,0.,0.)).xyz;
  float scale=length(rawAxis);vec3 axis=rawAxis/max(scale,.001);
  vec3 right=cross(axis,normalize(cameraPosition-origin));
  right=length(right)>.01?normalize(right):vec3(1.,0.,0.);
  float d=q.y,spread=1.+flow.z*pow(d,1.25);
  float ripple=sin(d*24.-time*27.+origin.x*2.)*.10*d+sin(d*51.-time*43.)*.055*d;
  float width=.61*scale*spread*(1.+ripple);
  float shear=(sin(d*17.-time*34.+origin.x*2.)*.18+sin(d*39.-time*51.+origin.z)*.07)*d*d*scale;
  world=origin+axis*(d*flow.y*scale)+right*((q.x*2.-1.)*width+shear);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`;
const plumeFragment=`
 uniform float time;
 varying vec2 q;varying vec4 flow;varying vec3 world;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
 void main(){
  if(world.y< -7.97||flow.x<.003)discard;
  float s=q.y,r=abs(q.x*2.-1.);
  vec2 uv=vec2(q.x*7.,s*23.-time*22.);
  float turbulence=noise(uv)*.62+noise(uv*2.07)*.26+noise(uv*4.13)*.12;
  float edge=1.-smoothstep(.43+turbulence*.38,.98,r);
  float end=1.-smoothstep(.48,1.,s+(turbulence-.5)*.13);
  float core=exp(-r*r*12.)*(1.-smoothstep(.05,.55,s));
  float cells=.88+.12*cos(s*62.-time*4.)*(1.-smoothstep(.08,.48,s));
  vec3 amber=mix(vec3(3.6,1.25,.19),vec3(1.65,.19,.025),s);
  vec3 gas=mix(amber,vec3(5.2,4.5,3.2),core*cells);
  if(flow.w>.5)gas=mix(vec3(.22,.48,1.1),vec3(2.5,3.3,4.3),core);
  float alpha=edge*end*flow.x*(.48+.45*core)*(.7+.3*turbulence);
  gl_FragColor=vec4(gas,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;

export function makeExhaust(scene,rocket){
 const root=new T.Group();root.name='发射喷流与地面水汽';scene.add(root);
 const count=rocket.engines.length+3,geometry=new T.PlaneGeometry(2,1,1,40),flowData=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
 geometry.setAttribute('plumeData',flowData);
 const flameMaterial=new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:plumeVertex,fragmentShader:plumeFragment,transparent:true,depthWrite:false,side:T.DoubleSide});
 const flame=new T.InstancedMesh(geometry,flameMaterial,count);flame.name='逐喷口连续湍流尾焰';flame.frustumCulled=false;root.add(flame);
 const smokeCount=210,vapor=makeLaunchVapor(root);
 const glowMaterial=new T.ShaderMaterial({uniforms:{power:{value:0},time:{value:0}},vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform float power;uniform float time;varying vec2 q;void main(){float x=(q.x-.5)*2.,y=(q.y-.5)*2.;float a=exp(-x*x*3.-y*y*1.9)*(.85+.15*sin(q.y*44.-time*31.));gl_FragColor=vec4(1.,.24,.025,a*power*.54);
#include <colorspace_fragment>
}`,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 // 光斑紧贴耐热导流槽的可见上表面，不盖住整片场坪。
 const glow=new T.Mesh(new T.PlaneGeometry(19,28),glowMaterial);glow.name='导流槽受热反光';glow.rotation.x=-Math.PI/2;glow.position.set(0,-7.998,7);root.add(glow);
 const lights=[-5.25,0,5.25].map(x=>{const l=new T.PointLight(0xff9c39,0,48,2);l.position.set(x,-2.8,1);scene.add(l);return l});
 const seeded=i=>{const q=Math.sin(i*127.13+71.7)*43758.5453;return q-Math.floor(q)};
 const particles=Array.from({length:smokeCount},(_,i)=>{
  const birth=4.025+(i+seeded(i))*.026,throttle=mission(birth/FLIGHT.duration);
  return {id:i,birth,strength:throttle.ignite*(1-smooth(32,85,throttle.rise)),life:13+seeded(i+411)*5,side:i%2?1:-1,r:seeded(i+123),s:seeded(i+231),x:0,y:0,z:0,size:0,alpha:0,angle:0,distance:0};
 });
 const dummy=new T.Object3D(),axis=new T.Vector3(0,1,0),nozzlePosition=new T.Vector3(),scale=new T.Vector3(),rotation=new T.Quaternion();
 const lightEngines=['boosterL','core','boosterR'].map(id=>rocket.engines.find(e=>e.parent.name===id));
 let night=false,latest={activeNozzles:0,groundCoupling:0,visiblePuffs:0,smokeWorldSpace:true};
 function setNight(value){night=value}
 function update(state,camera){
  const p=state.flight?state.mission.p:0,time=p*FLIGHT.duration,m=state.mission;
  const visible=state.flight&&!state.isolate;
  root.visible=visible;lights.forEach(l=>l.visible=visible);
  const coupling=visible?m.ignite*(1-smooth(20,65,m.rise)):0;
  flameMaterial.uniforms.time.value=time;
  glowMaterial.uniforms.power.value=coupling;glowMaterial.uniforms.time.value=time;glow.visible=coupling>.003;
  rocket.root.updateMatrixWorld(true);let active=0,maxLength=0;
  rocket.engines.forEach((engine,i)=>{
   const stage=engine.parent.name;
   const power=visible?(stage==='core'?m.ignite:stage.startsWith('booster')?m.boosterBurn:stage==='second'?m.secondBurn:m.upperBurn):0;
   const expansion=smooth(50,1800,m.rise),length=(stage==='third'?20:25+expansion*19)*Math.sqrt(power);
   flame.setMatrixAt(i,engine.matrixWorld);flowData.setXYZW(i,power,length,2.6+expansion*5.5,stage==='third'?1:0);
   if(power>.01){active++;maxLength=Math.max(maxLength,length)}
  });
  // 在槽底将热流转向正 Z；低空解除耦合后自行熄灭，不能跟着火箭漂浮。
  for(let i=0;i<3;i++){
   dummy.position.set((i-1)*5.25,-6.35,.5);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.setScalar(1);dummy.updateMatrix();
   flame.setMatrixAt(rocket.engines.length+i,dummy.matrix);flowData.setXYZW(rocket.engines.length+i,coupling*.7,20,2.5,0);
  }
  flame.visible=active>0;flame.instanceMatrix.needsUpdate=true;flowData.needsUpdate=true;
  let visiblePuffs=0,minY=Infinity,maxY=-Infinity,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity,nearOutletPackets=0;
  for(const a of particles){
   const age=time-a.birth,life=a.life;
   a.alpha=visible&&age>0&&age<life?a.strength*smooth(0,.25,age)*(1-smooth(life*.52,life,age))*.92:0;
   if(a.alpha>.002){
    const exit=smooth(0,.7,age),outside=smooth(.5,1.8,age),travel=age*13/(1+age*.065),spread=age*11/(1+age*.065);
    // 出生点在三个排焰孔下方，先沿导流槽到出口，再展开成两侧滚流。
    // 部分外缘云团在离开平台后回卷，避免烟团永远集中在正前方。
    const returning=a.id%5>=3,around=smooth(1.4,3.4,age),emitter=(a.id%3-1)*5.25;
    const curl=age*1.15+a.r*6.28;
    a.x=emitter*(1-outside*.3)+a.side*spread*(.7+a.r*.55)*outside+Math.sin(curl)*age*.55;
    a.z=.5+22*exit+travel*((.55+a.s*.3)*(1-around)+(returning?-.95:.85)*around)*outside+Math.cos(curl)*age*.45*outside;
    a.size=8+age*(7.5+a.r*4.5);
    a.y=-6.1+outside*(age*2.25+Math.pow(Math.max(0,age-1),1.35)*.85+Math.sin(curl)*age*.65);
    a.angle=a.r*6.28+a.side*age*.11;
    const dx=a.x-camera.position.x,dy=a.y-camera.position.y,dz=a.z-camera.position.z;a.distance=dx*dx+dy*dy+dz*dz;
    visiblePuffs++;minY=Math.min(minY,a.y);maxY=Math.max(maxY,a.y);
    minX=Math.min(minX,a.x);maxX=Math.max(maxX,a.x);minZ=Math.min(minZ,a.z);maxZ=Math.max(maxZ,a.z);if(a.z<25&&Math.abs(a.x)<12)nearOutletPackets++;
   }else{a.alpha=0;a.distance=-1;a.size=0;a.x=a.z=0;a.y=-7}
  }
  vapor.update(particles,time,night,coupling,visible);
  for(let i=0;i<lights.length;i++){
   const engine=lightEngines[i];engine.matrixWorld.decompose(nozzlePosition,rotation,scale);
   lights[i].position.copy(nozzlePosition).addScaledVector(axis,-2.5);
   lights[i].intensity=visible?(i===1?m.ignite:m.boosterBurn)*(night?1600:800):0;
   lights[i].visible=lights[i].intensity>.01;
  }
  latest={activeNozzles:active,groundCoupling:coupling,visiblePuffs,smokeWorldSpace:true,smokeCentersY:visiblePuffs?[minY,maxY]:[],smokeCenterBounds:visiblePuffs?{x:[minX,maxX],z:[minZ,maxZ]}:null,nearOutletPackets,maxPlumeLength:maxLength,clippedAtY:-7.97,smokeFloorY:-8.29,time,night};
 }
 return {root,update,setNight,prepareDepth:vapor.prepareDepth,renderVapor:vapor.render,debug:vapor.debug,audit:()=>({...latest,particleBudget:smokeCount,volume:vapor.audit(),deterministic:true,smokeSignature:particles.filter(a=>a.alpha>.002).slice(0,6).map(a=>[a.x,a.y,a.z,a.alpha])})};
}
