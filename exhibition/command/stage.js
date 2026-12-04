import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {SECTIONS,smooth} from './data.js';
import {makeEnvironment} from './environment.js';
import {makeExhaust} from './exhaust.js';
import {fitSurface} from './surface.js';
import {makeSpace} from './space.js';
export async function makeStage(canvas,rocket){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0xeeeee9);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;
 const scene=new T.Scene();scene.background=new T.Color(0xeeeee9);scene.add(rocket.root);
 const pmrem=new T.PMREMGenerator(renderer);const room=new RoomEnvironment();const env=pmrem.fromScene(room,.04);scene.environment=env.texture;scene.environmentIntensity=.72;room.dispose();pmrem.dispose();
 const hemi=new T.HemisphereLight(0xf3f5f0,0x8c9685,.9);scene.add(hemi);const key=new T.DirectionalLight(0xfff7e8,2.8);key.position.set(-55,80,48);scene.add(key);const rim=new T.DirectionalLight(0xe4f4fa,1.25);rim.position.set(30,60,-40);scene.add(rim);
 key.position.set(-120,178,103);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-180,right:180,top:180,bottom:-180,near:1,far:680});key.shadow.bias=-.00012;key.shadow.normalBias=.14;key.shadow.camera.updateProjectionMatrix();
 rocket.shells.forEach(s=>{s.o.castShadow=true;s.o.receiveShadow=true});
 const camera=new T.PerspectiveCamera(30,1,.1,15000);camera.position.set(28,51,193);
 const controls=new OrbitControls(camera,canvas);controls.target.set(0,45,0);controls.enableDamping=true;controls.dampingFactor=.085;controls.minDistance=9;controls.maxDistance=390;controls.minPolarAngle=.14;controls.maxPolarAngle=Math.PI*.94;controls.enablePan=true;
 const environment=makeEnvironment(scene);
 const space=await makeSpace(scene);
 environment.root.traverse(o=>{if(o.isMesh){o.receiveShadow=true;if(o.name==='按材质合并的静态设施'||o.name==='活动平台_贯穿式排焰孔')o.castShadow=true}});
 const exhaust=makeExhaust(scene,rocket);
 let rect={left:0,top:0,width:1,height:1},viewport=null;let mode='front';let free=false;let desiredPos=new T.Vector3(),desiredTarget=new T.Vector3();let lastFlightRise=null;let previousKey='',shadowKey='';
 function resize(el){viewport=el;rect=el.getBoundingClientRect();const aspect=rect.width/Math.max(1,rect.height);if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix()}}
 function view(v){mode=v;free=false;previousKey=''}
 function layout(state){
  const {selected,explosion,flight,cut,mission:m,tour:guided}=state;
  let center=new T.Vector3(-3,43+explosion*15,0),height=126+explosion*34;const mobile=innerWidth<=900;
  if(selected!=='overview'){
   const g=rocket.groups[selected]||(selected==='boosters'?rocket.groups.boosterR:null);
   if(selected==='engine'){center.set(0,state.isolate?1.4:2.5,0);height=state.isolate?5.8:28}
   else if(selected==='core'){center.set(0,23,0);height=57}
   else if(selected==='boosters'){center.set(5.25+explosion*10,23,0);height=59}
   else {const s=SECTIONS.find(x=>x.id===selected);center.fromArray(s.point);if(g)center.y=g.position.y+(selected==='payload'?7.5:selected==='third'?7:10.5);height=selected==='payload'?24:selected==='third'?22:32}
  }
  if(flight){const focus=smooth(.71,.95,m.p),boostFall=smooth(.49,.53,m.p)*(1-smooth(.56,.61,m.p)),coreFall=smooth(.68,.715,m.p)*(1-smooth(.75,.8,m.p)),secondFall=smooth(.83,.86,m.p)*(1-smooth(.9,.95,m.p));center.set(0,32+focus*40-boostFall*50-coreFall*30-secondFall*18,0);height=148-focus*78+boostFall*130+coreFall*100+secondFall*68}
  rocket.root.updateMatrixWorld(true);rocket.root.localToWorld(center);
  const dist=height/2/Math.tan(camera.fov*Math.PI/360);const minDist=(selected==='overview'?31:selected==='engine'&&state.isolate?2.7:17)/camera.aspect/Math.tan(camera.fov*Math.PI/360);let d=Math.max(dist,minDist);
  const yaw=mode==='three'?.67:mode==='bottom'?.22:.3;let pitch=mode==='bottom'?-.6:selected==='overview'&&!flight?.14:.055;if(selected==='engine')pitch=state.isolate?-.16:-.55;
  if(guided&&state.orbit!==undefined){}
  desiredTarget.copy(center);desiredPos.set(center.x+Math.sin(yaw)*d,center.y+Math.sin(pitch)*d,Math.cos(yaw)*Math.cos(pitch)*d);
  return `${selected}-${flight}-${cut}-${mode}-${state.isolate}-${explosion.toFixed(2)}`;
 }
 const point=new T.Vector3();const projected=new T.Vector3();const camDir=new T.Vector3();
 const lastPosition=new T.Vector3(Infinity,0,0),lastRotation=new T.Quaternion();let lastImage='',lastRenderFrame=-1,renderStats={drawCalls:0,triangles:0};
 function frame(state,ui,{snap=false,dt=.016}={}){
  if(viewport)resize(viewport);
  fitSurface(renderer,rect.width,rect.height);
  // 总览不需要贴近镜头的厘米级裁面，提高远处地坪与道路标线的深度精度。
  const near=state.selected==='overview'?1:state.selected==='engine'?.08:.25;
  if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
  // 先平移相机跟随箭体，再平滑调整构图，避免快速爬升时被镜头甩出画面。
  if(state.flight&&lastFlightRise!==null){const dy=state.mission.rise-lastFlightRise;camera.position.y+=dy;controls.target.y+=dy}
  lastFlightRise=state.flight?state.mission.rise:null;
  const key=layout(state);if(key!==previousKey){if(state.tour||selectedChanged(key,previousKey))free=false;previousKey=key}
  if(state.commandShot){
   const shot=state.commandShot,focus=new T.Vector3(...shot.target),offset=new T.Vector3(...shot.offset);
   if(shot.follow){rocket.root.updateMatrixWorld(true);rocket.root.localToWorld(focus)}
   // Wide view adapts to portrait screens without clipping the rocket; camera owns the only smoother.
   offset.multiplyScalar(Math.max(1,(shot.width||40)/Math.max(.3,camera.aspect)/Math.max(1,offset.length()*.535)));
   desiredTarget.copy(focus);desiredPos.copy(focus).add(offset);
  }
  if(!free||state.tour){const blend=snap?1:1-Math.exp(-dt*3.5);camera.position.lerp(desiredPos,blend);controls.target.lerp(desiredTarget,blend)}
  controls.update();
  // 相机阻尼收敛后保留上一帧，暂停时不再重算烟雾或重复提交数百次绘制。
  // 共享画布被座舱/发动机使用过后，render.frame 会改变，返回时必定重绘。
  const imageKey=[state.selected,state.cut,state.isolate,state.explosion,state.flight,state.mission.p,state.commandArms,state.commandFrame,state.night,camera.aspect,camera.near,renderer.domElement.width,renderer.domElement.height].join('/');
  if(!snap&&imageKey===lastImage&&renderer.info.render.frame===lastRenderFrame&&camera.position.distanceToSquared(lastPosition)<1e-10&&1-Math.abs(camera.quaternion.dot(lastRotation))<1e-12)return;
  environment.update(state,camera);space.update(state,camera);exhaust.update(state,camera);
  if(scene.fog)scene.fog.density=(state.night?.0006:.00038)*(1-space.audit().blend);
  const shadowState=[state.night,state.cut,state.isolate,state.selected,Math.round(state.explosion*50),state.flight?Math.round(Math.min(220,state.mission.rise)):0,state.flight?Math.round(state.mission.p*150):0].join('/');
  if(shadowState!==shadowKey){renderer.shadowMap.needsUpdate=true;shadowKey=shadowState}
  // 画布只覆盖模型区域；深度和主画面使用同一个局部视口。
  exhaust.prepareDepth(renderer,scene,camera,rect,{x:0,y:0});
  renderer.setViewport(0,0,Math.round(rect.width),Math.round(rect.height));renderer.setScissorTest(false);renderer.render(scene,camera);
  renderStats={drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
  exhaust.renderVapor(renderer,camera,rect);
  lastImage=imageKey;lastRenderFrame=renderer.info.render.frame;lastPosition.copy(camera.position);lastRotation.copy(camera.quaternion);
  const labelRoot=ui.$('#labels');const specs=state.selected==='overview'&&!state.flight?[['payload','载荷与逃逸塔',84],['third','芯三级',69.5],['second','芯二级',52],['core','芯一级',24],['boosters','助推器',20]]:state.cut?[['oxygen','氧化剂贮箱',state.selected==='core'?31:state.selected==='second'?57:state.selected==='boosters'?30:72],['fuel','燃料贮箱',state.selected==='core'?12:state.selected==='second'?48:state.selected==='boosters'?12:68]]:[];
  while(labelRoot.children.length<specs.length){const el=document.createElement('button');el.className='label';el.innerHTML='<span></span>';el.addEventListener('click',()=>{const button=ui.ui.querySelector(`[data-section="${el.dataset.part}"]`);button?.click()});labelRoot.append(el)}while(labelRoot.children.length>specs.length)labelRoot.lastChild.remove();
  specs.forEach(([id,label,y],i)=>{let x=id==='boosters'?8+state.explosion*10:2.65;let yy=y+(id==='payload'?state.explosion*30:id==='third'?state.explosion*20:id==='second'?state.explosion*10:0);point.set(x,yy,0);rocket.root.localToWorld(point);projected.copy(point).project(camera);const el=labelRoot.children[i],px=(projected.x*.5+.5)*rect.width+8,py=(-projected.y*.5+.5)*rect.height;el.dataset.part=id;el.setAttribute('aria-label','观察'+label);el.style.left=px+'px';el.style.top=py+'px';el.style.display=projected.z<1&&px<rect.width-62&&px>0&&py>35&&py<rect.height-94?'flex':'none';if(el.firstChild.textContent!==label)el.firstChild.textContent=label});
 }
 function selectedChanged(a,b){return a.split('-')[0]!==b.split('-')[0]}
 const ray=new T.Raycaster();const mouse=new T.Vector2();
 function pick(clientX,clientY){if(viewport)rect=viewport.getBoundingClientRect();if(clientX<rect.left||clientX>rect.right||clientY<rect.top||clientY>rect.bottom)return null;mouse.set((clientX-rect.left)/rect.width*2-1,-(clientY-rect.top)/rect.height*2+1);ray.setFromCamera(mouse,camera);const hit=ray.intersectObject(rocket.root,true).find(h=>{let o=h.object;while(o&&o!==rocket.root){if(!o.visible)return false;o=o.parent}return true});if(!hit)return null;let o=hit.object;while(o.parent!==rocket.root)o=o.parent;return o.name.startsWith('booster')?'boosters':o.name}
 function setNight(night){lastImage='';environment.setNight(night);exhaust.setNight(night);hemi.intensity=night?.18:.8;hemi.color.set(night?0x8cabd4:0xf3f5f0);hemi.groundColor.set(night?0x101a26:0x7c806a);key.intensity=night?.4:2.8;key.color.set(night?0xb3d4ff:0xfff7e8);key.position.set(...(night?[-105,202,-53]:[-120,178,103]));rim.intensity=night?.45:.9;scene.environmentIntensity=night?.24:.65;renderer.toneMappingExposure=night?1.05:.98;renderer.shadowMap.needsUpdate=true}
 setNight(false);
 return {renderer,scene,camera,controls,resize,frame,pick,view,setNight,spaceAudit:space.audit,debugSpace:space.debug,environmentAudit:environment.audit,exhaustAudit:exhaust.audit,debugVapor:v=>{lastImage='';exhaust.debug(v)},free:()=>{free=true},reset:()=>{free=false;mode='front';previousKey='';lastFlightRise=null},get rect(){return rect},get renderStats(){return renderStats}};
}
