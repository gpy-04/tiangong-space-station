import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {smooth} from './data.js';
import {makeLandscape} from './landscape.js';

// 滨海发射场教学布景。设施尺寸只用于模型装配，不是实际工位工程尺寸。
export function makeEnvironment(scene){
 const root=new T.Group();root.name='滨海发射场_科普示意';scene.add(root);
 const pad=new T.Group();pad.name='发射平台与勤务塔';root.add(pad);
 const m={
  steel:new T.MeshStandardMaterial({color:0x829ba4,metalness:.55,roughness:.48}),
  frame:new T.MeshStandardMaterial({color:0x91a8ae,metalness:.55,roughness:.52}),
  white:new T.MeshStandardMaterial({color:0xdce3e0,metalness:.3,roughness:.55}),
  dark:new T.MeshStandardMaterial({color:0x354b52,metalness:.65,roughness:.5}),
  concrete:new T.MeshStandardMaterial({color:0x9daaa7,roughness:.96}),
  yellow:new T.MeshStandardMaterial({color:0xcaa862,metalness:.45,roughness:.55}),
  red:new T.MeshStandardMaterial({color:0xa54b3d,metalness:.3,roughness:.6}),
  grass:new T.MeshStandardMaterial({color:0x6e8c74,roughness:1}),
  road:new T.MeshStandardMaterial({color:0x778785,roughness:1}),
  paint:new T.MeshStandardMaterial({color:0xd1d6c7,roughness:1}),
  sea:new T.MeshStandardMaterial({color:0x467f96,metalness:.18,roughness:.48}),
  leaves:new T.MeshStandardMaterial({color:0x4e7560,roughness:1})
 };
 // 确定性的混凝土颗粒与柔和海面波纹，纹理在本地即时生成。
 const grain=document.createElement('canvas');grain.width=256;grain.height=256;const gc=grain.getContext('2d'),pixels=gc.createImageData(256,256);
 for(let i=0;i<256*256;i++){const v=218+Math.floor((Math.sin(i*91.7)*43758.5453%1+1)*17);pixels.data[i*4]=pixels.data[i*4+1]=pixels.data[i*4+2]=v;pixels.data[i*4+3]=255}gc.putImageData(pixels,0,0);
 const grainTex=new T.CanvasTexture(grain);grainTex.wrapS=grainTex.wrapT=T.RepeatWrapping;grainTex.repeat.set(7,7);grainTex.colorSpace=T.SRGBColorSpace;m.concrete.map=grainTex;m.grass.map=grainTex;
 const waves=document.createElement('canvas');waves.width=256;waves.height=256;const wc=waves.getContext('2d');wc.fillStyle='#888';wc.fillRect(0,0,256,256);
 for(let y=0;y<256;y+=3){wc.strokeStyle='rgba(255,255,255,'+(.12+.1*Math.sin(y*2))+')';wc.beginPath();for(let x=0;x<=256;x+=4){const h=y+Math.sin(x*.06+y)*.6;x?wc.lineTo(x,h):wc.moveTo(x,h)}wc.stroke()}
 const waveTex=new T.CanvasTexture(waves);waveTex.wrapS=waveTex.wrapT=T.RepeatWrapping;waveTex.repeat.set(26,19);m.sea.bumpMap=waveTex;m.sea.bumpScale=.24;
 const boxGeo=new T.BoxGeometry(1,1,1),unit=new T.Vector3(0,1,0);
 function box(parent,x,y,z,w,h,d,mat=m.steel,name='结构梁'){
  const o=new T.Mesh(boxGeo,mat);o.name=name;o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
 }
 function beam(parent,a,b,r=.14,mat=m.steel){
  const va=new T.Vector3(...a),vb=new T.Vector3(...b),v=vb.sub(va);
  const o=box(parent,...va.addScaledVector(v,.5).toArray(),r,v.length(),r,mat,'钢结构杆件');o.quaternion.setFromUnitVectors(unit,v.normalize());return o;
 }
 function batch(parent){
  const groups=new Map();parent.children.filter(o=>o.isMesh).forEach(o=>{o.updateMatrix();const a=groups.get(o.material)||[];a.push((o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix));groups.set(o.material,a);parent.remove(o)});
  groups.forEach((geos,mat)=>{const mesh=new T.Mesh(mergeGeometries(geos),mat);mesh.name='按材质合并的静态设施';parent.add(mesh);geos.forEach(g=>g.dispose())});
 }
 function rail(parent,x1,z1,x2,z2,y,mat=m.yellow){
  const len=Math.hypot(x2-x1,z2-z1),n=Math.ceil(len/2.5);
  for(let i=0;i<=n;i++){const t=i/n;beam(parent,[x1+(x2-x1)*t,y,z1+(z2-z1)*t],[x1+(x2-x1)*t,y+1.05,z1+(z2-z1)*t],.065,mat)}
  for(const h of [.5,1.05])beam(parent,[x1,y+h,z1],[x2,y+h,z2],.065,mat);
 }
 // 带真实排焰孔的厚平台。孔在实体拓扑中，不靠黑色贴片模拟。
 const shape=new T.Shape();shape.moveTo(-19,-12);shape.lineTo(19,-12);shape.lineTo(19,12);shape.lineTo(-19,12);shape.closePath();
 const opening=new T.Path();opening.moveTo(-9.3,-3.4);opening.lineTo(-9.3,3.4);opening.lineTo(9.3,3.4);opening.lineTo(9.3,-3.4);opening.closePath();shape.holes.push(opening);
 const slab=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:1.3,bevelEnabled:true,bevelSize:.1,bevelThickness:.1,bevelSegments:1,steps:1}),m.dark);slab.rotation.x=-Math.PI/2;slab.position.y=-2;slab.name='活动平台_贯穿式排焰孔';pad.add(slab);
 const base=new T.Group();pad.add(base);
 for(const x of [-16,-10,10,16])for(const z of [-9,9]){
  box(base,x,-5,z,1.5,5.8,1.5,m.steel,'平台承重柱');box(base,x,-8,z,3,.6,3,m.concrete,'混凝土承台');
 }
 for(const z of [-10,10]){box(base,0,-3.2,z,36,1,1.1,m.steel);box(base,0,-6,z,36,.5,.6,m.steel);for(let x=-16;x<16;x+=8){beam(base,[x,-6,z],[x+8,-3.2,z],.24);beam(base,[x,-3.2,z],[x+8,-6,z],.24)}}
 for(const z of [-11.8,11.8])rail(base,-18,z,18,z,-.6);
 for(const x of [-18.8,18.8])rail(base,x,-11,x,11,-.6);
 // 三个环形支承座支撑尾裙，中央保持喷流通道。
 for(const x of [-5.25,0,5.25]){
  const support=new T.Mesh(new T.CylinderGeometry(2.68,2.68,.55,64,1,true),m.steel);support.position.set(x,-.34,0);base.add(support);
  for(const z of [-2.9,2.9]){box(base,x,-1.25,z,4.5,1.2,.6,m.steel);for(const sign of [-1,1])box(base,x+sign*2.25,-.6,z, .6,.9,.7,m.dark)}
 }
 // 导流槽向平台前侧敞开，内衬耐热面可看见。
 for(const x of [-10.7,10.7])box(base,x,-6.7,7,1.1,3.1,30,m.concrete,'导流槽侧墙');
 box(base,0,-8.16,7,21.4,.28,30,m.dark,'耐热导流槽底');
 for(const x of [-10.7,10.7])rail(base,x,14,x,22,-5.1,m.steel);
 // 管路与设备箱沿平台边缘布置。
 for(let i=0;i<3;i++){beam(base,[-17,-2.4-i*.45,-10],[17,-2.4-i*.45,-10],.19,i===0?m.yellow:m.white)}
 for(const x of [-14,13,16]){box(base,x,.15,-9,1.4,1.5,1.2,m.white,'平台设备柜');box(base,x,.1,-8.37,1,.8,.05,m.dark)}
 // 侧后方开放式勤务塔，逐层承重框与交叉斜撑。
 const tower=new T.Group();tower.name='勤务塔_开放钢结构';pad.add(tower);
 const tx=-13.4,tz=-8.3,w=7.4,d=7.4,top=96;
 for(const x of [-w/2,w/2])for(const z of [-d/2,d/2]){box(tower,tx+x,44,tz+z,.55,104,.55,m.frame,'塔架主柱');box(tower,tx+x,-7.7,tz+z,2.5,1.1,2.5,m.concrete)}
 for(let y=-6;y<top;y+=6){
  for(const z of [-d/2,d/2]){box(tower,tx,y,tz+z,w,.32,.32,m.frame);beam(tower,[tx-w/2,y,tz+z],[tx+w/2,y+6,tz+z],.17);beam(tower,[tx+w/2,y,tz+z],[tx-w/2,y+6,tz+z],.17)}
  for(const x of [-w/2,w/2]){box(tower,tx+x,y,tz,.32,.32,d,m.frame);beam(tower,[tx+x,y,tz-d/2],[tx+x,y+6,tz+d/2],.16)}
 }
 for(const y of [12,22,30,48,66,76,84,96]){
  box(tower,tx,y,tz,8.4,.28,8.4,m.steel,'勤务塔楼层');rail(tower,tx-4.2,tz+4.2,tx+4.2,tz+4.2,y+.15,m.steel);rail(tower,tx-4.2,tz-4.2,tx-4.2,tz+4.2,y+.15,m.steel);
 }
 // 电梯井、竖向加注管与塔顶红色识别带。
 box(tower,tx-1.8,44,tz-1.7,2,101,2,m.steel,'电梯井');
 for(const x of [tx+.9,tx+1.5,tx+2.1])beam(tower,[x,-7,tz-3.9],[x,93,tz-3.9],.22,m.frame);
 box(tower,tx,94.2,tz+3.77,7.2,2.2,.12,m.red,'塔架识别带');
 beam(tower,[tx-3,96,tz],[tx-3,104,tz],.13,m.dark);
 // 直梯：侧向通行细节。
 for(const x of [tx-3.9,tx-2.8])beam(tower,[x,-5,tz+2.5],[x,95,tz+2.5],.065,m.dark);
 for(let y=-4;y<95;y+=.65)beam(tower,[tx-3.9,y,tz+2.5],[tx-2.8,y,tz+2.5],.06,m.dark);
 batch(tower);batch(base);
 // 夜间照明：灯具有可见灯头，聚光灯面向箭体，独立于相机。
 const nightFixtures=new T.Group();nightFixtures.name='夜间发射场照明';root.add(nightFixtures);
 const lampMat=new T.MeshStandardMaterial({color:0xffedc2,emissive:0xffd695,emissiveIntensity:1.3,roughness:.3});
 const lamps=[];
 for(const y of [14,47,80]){const housing=box(nightFixtures,tx+3.9,y,tz+3.9,.8,.4,.6,m.dark,'塔架投光灯壳');const bulb=box(nightFixtures,tx+4.33,y,tz+3.9,.08,.27,.45,lampMat,'可见投光灯光源');const light=new T.SpotLight(0xffe5b3,4500,80,.65,.72,2);light.position.copy(bulb.position);light.target.position.set(0,y+3,0);scene.add(light,light.target);lamps.push(light)}
 for(const x of [-23,23]){beam(nightFixtures,[x,-8,12],[x,4,12],.18,m.dark);box(nightFixtures,x,4,12,1,.4,.7,m.dark,'场坪投光灯');box(nightFixtures,x,4,11.61,.8,.25,.05,lampMat,'场坪灯光源');const light=new T.SpotLight(0xd8eaff,6500,110,.7,.8,2);light.position.set(x,4,11.6);light.target.position.set(0,26,0);scene.add(light,light.target);lamps.push(light)}
 // 直线侧向勤务平台：塔柱 → 三角支座 → 回转轴承 → 悬臂桁架。
 // 所有平台只靠近箭体背侧，不环抱、不接触箭体。正向回转使末端先远离火箭，
 // 最终停在塔架右侧；支座与回转平台有竖向间隙，仅轴承处为有意接合。
 const arms=[],armDatum={x:-7.9,z:-4.6,dx:6.5,dz:.8,width:1.6,parkYaw:Math.PI/2};
 function cylinder(parent,x,y,z,r,h,mat,name){const o=new T.Mesh(new T.CylinderGeometry(r,r,h,32),mat);o.position.set(x,y,z);o.name=name;parent.add(o);return o}
 for(const y of [22,48,76]){
  const mount=new T.Group();mount.name='勤务平台_塔柱支座_'+y;pad.add(mount);
  box(mount,tx+w/2+.25,y-1.25,armDatum.z,.22,3.4,1.8,m.dark,'塔柱连接板');
  box(mount,(tx+w/2+armDatum.x)/2,y-.31,armDatum.z,armDatum.x-(tx+w/2),.18,1.3,m.steel,'固定接近平台');
  for(const z of [armDatum.z-.55,armDatum.z+.55]){
   beam(mount,[tx+w/2,y-.65,z],[armDatum.x,y-.65,z],.2,m.white);
   beam(mount,[tx+w/2,y-2.7,z],[armDatum.x,y-.65,z],.2,m.white);
  }
  cylinder(mount,armDatum.x,y-.4,armDatum.z,.7,.32,m.dark,'固定回转轴承座');
  cylinder(mount,armDatum.x,y-.12,armDatum.z,.23,.64,m.steel,'竖直回转轴');
  for(let i=0;i<8;i++){const a=i*Math.PI/4;cylinder(mount,armDatum.x+.55*Math.cos(a),y-.22,armDatum.z+.55*Math.sin(a),.055,.06,m.white,'轴承座螺栓')}
  batch(mount);
  const pivot=new T.Group();pivot.position.set(armDatum.x,y,armDatum.z);pivot.name='可撤侧向勤务平台_'+y;pad.add(pivot);
  const len=Math.hypot(armDatum.dx,armDatum.dz),baseYaw=-Math.atan2(armDatum.dz,armDatum.dx),arm=new T.Group();arm.rotation.y=baseYaw;pivot.add(arm);
  const outline=new T.Shape();outline.moveTo(0,-.65);outline.lineTo(.15,-.8);outline.lineTo(len-.15,-.8);outline.lineTo(len,-.65);outline.lineTo(len,.65);outline.lineTo(len-.15,.8);outline.lineTo(.15,.8);outline.lineTo(0,.65);outline.closePath();
  const deck=new T.Mesh(new T.ExtrudeGeometry(outline,{depth:.22,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:1,steps:1}),m.steel);deck.rotation.x=Math.PI/2;deck.position.y=.11;deck.name='有厚度的直线勤务平台';arm.add(deck);
  cylinder(arm,0,-.14,0,.65,.18,m.steel,'平台回转法兰');
  for(const z of [-.8,.8]){
   rail(arm,.75,z,len-.1,z,.18);
   beam(arm,[.95,-.95,z*.82],[len-.18,-.18,z*.82],.14,m.white);
   for(let i=0;i<4;i++){const x=.95+i*(len-1.13)/4,xx=.95+(i+1)*(len-1.13)/4,low=-.95+(x-.95)/(len-1.13)*.77;beam(arm,[x,low,z*.82],[x,-.12,z*.82],.09,m.white);beam(arm,[x,low,z*.82],[xx,-.12,z*.82],.09,m.white)}
  }
  rail(arm,len-.1,-.8,len-.1,.8,.18);
  for(let x=1;x<len-.2;x+=.4)box(arm,x,.142,0,.035,.015,1.4,m.dark,'防滑踏板纹');
  batch(arm);
  const localBounds=new T.Box3();arm.children.forEach(o=>{o.geometry.computeBoundingBox();localBounds.union(o.geometry.boundingBox)});
  arms.push({pivot,arm,len,baseYaw,bounds:localBounds});
 }
 // 用实际合并网格的包围盒做保守扫掠：三个 2.72m 包络同时检查，
 // 因而连起飞后从上层平台经过的助推器也覆盖。采样误差再从间隙中扣除。
 const sweep={samples:513,minRocketGap:Infinity,minTowerGap:Infinity,pose:0,collisionCount:0};
 for(const a of arms){
  const b=a.bounds,span=armDatum.parkYaw-a.baseYaw,maxRadius=Math.hypot(Math.max(Math.abs(b.min.x),Math.abs(b.max.x)),Math.max(Math.abs(b.min.z),Math.abs(b.max.z))),error=maxRadius*span/1024;
  for(let i=0;i<=512;i++){
   const yaw=a.baseYaw+span*i/512,c=Math.cos(yaw),s=Math.sin(yaw);
   for(const cx of [-5.25,0,5.25]){const dx=cx-armDatum.x,dz=-armDatum.z,lx=c*dx-s*dz,lz=s*dx+c*dz,qx=Math.max(b.min.x,Math.min(b.max.x,lx)),qz=Math.max(b.min.z,Math.min(b.max.z,lz)),gap=Math.hypot(lx-qx,lz-qz)-2.72-error;if(gap<sweep.minRocketGap){sweep.minRocketGap=gap;sweep.pose=i/512}if(gap<0)sweep.collisionCount++}
   for(const x of [b.min.x,b.max.x])for(const z of [b.min.z,b.max.z])sweep.minTowerGap=Math.min(sweep.minTowerGap,armDatum.x+c*x+s*z-(tx+4.2)-error);
  }
 }
 const landscape=makeLandscape(scene);
 let night=false;
 function setNight(value){night=value;landscape.setNight(value);nightFixtures.visible=value;lamps.forEach(l=>l.visible=value)}setNight(false);
 let invalid=0;root.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position.array;for(let i=0;i<a.length;i++)if(!Number.isFinite(a[i]))invalid++}});
 let latest={armsOpen:0,steam:0,visible:true};
 function update(state,camera){
  const p=state.flight?state.mission.p:0,opened=state.commandArms??(state.flight?smooth(.01,.085,p):Math.max(smooth(0,.22,state.explosion),state.selected==='overview'?0:1));
  arms.forEach(a=>a.pivot.rotation.y=opened*(armDatum.parkYaw-a.baseYaw));
  pad.visible=!state.isolate&&state.selected!=='engine';
  landscape.update(state,camera);
  const space=state.flight?smooth(.59,.76,p):0;
  root.visible=space<.82;
  landscape.root.visible=landscape.root.visible&&space<.82;
  nightFixtures.visible=night&&pad.visible;lamps.forEach(l=>l.visible=night&&pad.visible);latest={armsOpen:opened,visible:pad.visible,night};
 }
 return {root,pad,update,setNight,debug:landscape.debug,audit:()=>({...latest,armCount:arms.length,collarCount:0,platformType:'有塔架支承的侧向直线平台',sweep,nightLampCount:lamps.length,landscape:landscape.audit(),invalid,facilities:'科普示意'})};
}
