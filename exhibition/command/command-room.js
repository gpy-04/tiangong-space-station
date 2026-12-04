import * as T from 'three';
import {makeStaff} from './staff.js';

// First-person command seat. The central screen receives the same rendered
// launch scene; desk lamps and labels read the authoritative mission state.
export function makeCommandRoom(renderer,canvas,onAction){
 const scene=new T.Scene();scene.background=new T.Color(0x050c13);scene.fog=new T.Fog(0x050c13,15,34);
 const camera=new T.PerspectiveCamera(48,1,.05,60);camera.position.set(0,2.45,5.3);camera.lookAt(0,1.9,-2);
 scene.add(new T.HemisphereLight(0x99c9e5,0x111a28,1.7));const key=new T.DirectionalLight(0xc4dce9,3);key.position.set(-3,6,5);scene.add(key);const screenGlow=new T.PointLight(0x3a8fbb,24,13,2);screenGlow.position.set(0,3,-1);scene.add(screenGlow);
 const metal=new T.MeshStandardMaterial({color:0x1b2e3d,metalness:.65,roughness:.38});const dark=new T.MeshStandardMaterial({color:0x0c1721,roughness:.63,metalness:.3});const edge=new T.MeshStandardMaterial({color:0x5a7481,roughness:.4,metalness:.8});
 function box(x,y,z,w,h,d,mat=metal){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);scene.add(m);return m}
 box(0,-.06,-4,24,.12,30,dark);box(0,3,-9,24,9,.2,dark);box(-8,3,0,.2,9,25,dark);box(8,3,0,.2,9,25,dark);
 for(const x of [-7,-4.5,4.5,7])box(x,3,-8.8,.025,6,.025,edge);
 const strip=new T.MeshBasicMaterial({color:0x779daa});for(const x of [-5.7,5.7])box(x,6,-2,.06,.035,11,strip);
 // Solid console enclosure: no unsupported floating tabletop.
 box(0,.38,.8,7.7,.76,2.65,dark);box(0,.82,.8,7.85,.16,2.78,metal);box(0,.92,1.95,7.9,.14,.12,edge);
 for(const x of [-3.9,3.9])box(x,1.04,.8,.12,.26,2.85,edge);
 // Display wall and its real-time rocket image.
 box(0,3.35,-4.4,8.45,4.9,.35,metal);box(0,3.35,-4.18,8.1,4.55,.1,dark);
 // The default framebuffer already contains the final encoded image. Copy it
 // into linear RGBA8 storage and pass it through once, without a second grade.
 const liveMaterial=new T.ShaderMaterial({uniforms:{image:{value:null}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D image;varying vec2 vUv;void main(){gl_FragColor=texture2D(image,vUv);}',toneMapped:false});const live=new T.Mesh(new T.PlaneGeometry(7.8,4.2),liveMaterial);live.position.set(0,3.35,-4.1);scene.add(live);
 let frameTexture=null,frameW=0,frameH=0;
 const clickable=[],statusTextures=[];
 function labelTexture(draw,width=1024,height=384){const c=document.createElement('canvas');c.width=width;c.height=height;draw(c.getContext('2d'),width,height);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return {canvas:c,texture:tex}}
 function label(x,y,z,w,h,text,color='#a1bac8',rotation=0){const tx=labelTexture((ctx,cw,ch)=>{ctx.fillStyle='#0b1925';ctx.fillRect(0,0,cw,ch);ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`${Math.min(ch*.6,cw/(text.length*1.06))}px Microsoft YaHei`;ctx.fillText(text,cw/2,ch/2)},1024,Math.max(128,Math.round(1024*h/w)));const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx.texture,toneMapped:false}));m.position.set(x,y,z);m.rotation.x=rotation;scene.add(m);return m}
 label(0,5.98,-4.14,7.6,.4,'中国航天 / 发射任务控制中心','#d6b583');
 label(0,.64,2.22,3.9,.28,'01 席位  ·  发射指挥员','#b4cbd4');
 // Inclined desk displays flank the command keys.
 for(const [x,title]of [[-2.65,'动力岗位'],[2.65,'测控岗位']]){
  const housing=box(x,1.4,.1,1.9,1.15,.18,dark);housing.rotation.x=-.48;
  const tx=labelTexture((ctx,w,h)=>{ctx.fillStyle='#081d2a';ctx.fillRect(0,0,w,h);ctx.fillStyle='#9bd2df';ctx.font='37px Microsoft YaHei';ctx.fillText(title,60,65);ctx.strokeStyle='#346071';ctx.beginPath();for(let i=0;i<46;i++){const xx=60+i*20,yy=190+Math.sin(i*.7)*23;ctx.lineTo(xx,yy)}ctx.stroke();ctx.fillStyle='#82c5a9';ctx.font='25px Microsoft YaHei';ctx.fillText('状态回传 / 等待口令',60,310)});
  const display=new T.Mesh(new T.PlaneGeometry(1.72,.95),new T.MeshBasicMaterial({map:tx.texture,toneMapped:false}));display.position.set(x,1.43,.22);display.rotation.x=-.48;scene.add(display);statusTextures.push({tx,title});
 }
 const keyColors={execute:0x73c3d2,hold:0xd9aa62,launch:0xc57153};
 const keys={};for(const [i,id]of ['execute','hold','launch'].entries()){
  const x=(i-1)*1.4,mat=new T.MeshStandardMaterial({color:keyColors[id],emissive:keyColors[id],emissiveIntensity:.13,roughness:.4,metalness:.25});
  const base=box(x,1.02,1.18,1.21,.22,.82,dark);const button=box(x,1.16,1.18,1.08,.12,.67,mat);button.userData.action=id;keys[id]=button;clickable.push(button);
  label(x,1.245,1.18,1.02,.54,{execute:'执行指令',hold:'安全保持',launch:'最终放行'}[id],'#f2f4ed',-Math.PI/2);
 }
 // Physical lamp row: colors track actual completed preparation steps.
 const lamps=[];for(let i=0;i<4;i++){const x=-1.05+i*.7,m=new T.MeshBasicMaterial({color:0x4b5960});const lamp=new T.Mesh(new T.SphereGeometry(.055,12,8),m);lamp.position.set(x,1.01,.12);scene.add(lamp);lamps.push(lamp)}
 const badge=labelTexture(()=>{},1024,200);const badgeMesh=new T.Mesh(new T.PlaneGeometry(4.3,.34),new T.MeshBasicMaterial({map:badge.texture,toneMapped:false}));badgeMesh.position.set(0,.65,2.235);scene.add(badgeMesh);
 const staff=makeStaff(scene,(mesh,action)=>{mesh.userData.action=action;clickable.push(mesh)});
 let prior='';
 const ray=new T.Raycaster(),mouse=new T.Vector2();
 function hit(e){const rect=canvas.getBoundingClientRect();mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(mouse,camera);return ray.intersectObjects(clickable)[0]?.object}
 function pointer(e){const object=hit(e);if(!object)return;onAction(object.userData.action,e.type,e);}
 function draw(state){
  staff.update(state);
  const w=canvas.width,h=canvas.height;if(w!==frameW||h!==frameH){frameTexture?.dispose();frameTexture=new T.FramebufferTexture(w,h);frameTexture.minFilter=frameTexture.magFilter=T.LinearFilter;liveMaterial.uniforms.image.value=frameTexture;frameW=w;frameH=h}
  renderer.copyFramebufferToTexture(frameTexture,new T.Vector2(0,0));
  camera.aspect=canvas.clientWidth/canvas.clientHeight;camera.fov=camera.aspect<.8?62:48;camera.position.z=camera.aspect<.8?8.7:5.3;camera.updateProjectionMatrix();camera.lookAt(0,2.15,-2);
  const states=[state.inspect,state.commandArms>=.999,state.link,state.anomaly];lamps.forEach((m,i)=>m.material.color.set(states[i]?0x85d9ad:0x74503b));
  keys.launch.material.emissiveIntensity=states.every(Boolean)&&state.clearances.length===3?.55:.03;keys.hold.material.emissiveIntensity=state.held?.7:.12;
  const signature=[...states,state.step,state.flight,state.countdown>0,state.held,state.completed].join('/');
  if(signature!==prior){prior=signature;const ctx=badge.canvas.getContext('2d');ctx.fillStyle='#0b1925';ctx.fillRect(0,0,1024,200);ctx.fillStyle='#dbbc91';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='42px Microsoft YaHei';ctx.fillText(state.completed?'任务完成 / 发射成功':state.flight?'放行确认 / 自动飞行':state.held?'倒计时保持 / 正在复核':'01 指挥席 / 等待你的口令',512,100);badge.texture.needsUpdate=true;for(const {tx,title}of statusTextures){const c=tx.canvas.getContext('2d');c.fillStyle='#081d2a';c.fillRect(0,250,1024,130);c.fillStyle='#8bd7b4';c.font='27px Microsoft YaHei';c.fillText(title==='动力岗位'?(state.inspect?'动力检查完成 / 等待放行':'动力自检待签认'):(state.link?'测控连接稳定 / 目标已锁定':'链路待建立 / 等待指令'),60,310);tx.texture.needsUpdate=true}}
  renderer.render(scene,camera);
 }
 function audit(){scene.updateMatrixWorld(true);camera.updateMatrixWorld();const points={};for(const o of clickable){const p=o.getWorldPosition(new T.Vector3()).project(camera);points[o.userData.action]={x:(p.x*.5+.5)*canvas.clientWidth,y:(-.5*p.y+.5)*canvas.clientHeight}}return {...staff.audit(),interactionPoints:points}}
 return {draw,pointer,scene,camera,audit};
}
