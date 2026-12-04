import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SPEC,smooth,FLIGHT,fallingStage} from './data.js';

// Y 向上，箭底 0，塔尖 92.5。段长、箱体和管路仅为教学比例。
export const DATUM={core:{bottom:0,top:42},second:{bottom:42,top:63},third:{bottom:63,top:77},payload:{bottom:77,top:92.5},booster:{bottom:0,top:45},wall:.075};
export function makeRocket(){
 const root=new T.Group();root.name='长征十号_载人登月教学模型';
 const groups={},shells=[],internals=[],engines=[],details=[],tanks=[],selections=[],pins={},bulkheads=[],decks=[];
 // 可重复的细微漆面与拉丝纹理，尺寸远小于舱段接缝，不把噪点当锈蚀。
 let seed=10;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 function grain(brushed=false){const c=document.createElement('canvas');c.width=512;c.height=512;const ctx=c.getContext('2d');ctx.fillStyle='#e8e8e8';ctx.fillRect(0,0,512,512);for(let i=0;i<(brushed?2400:20000);i++){const a=.015+rand()*.055;ctx.fillStyle=`rgba(55,60,60,${a})`;const x=rand()*512,y=rand()*512;ctx.fillRect(x,y,brushed?20+rand()*110:1+rand()*2,brushed?.45:1+rand()*2)}const tx=new T.CanvasTexture(c);tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(brushed?2:3,brushed?3:8);return tx}
 const paintGrain=grain(),brush=grain(true);
 const mats={white:new T.MeshPhysicalMaterial({color:0xdde2e0,roughness:.43,metalness:.24,clearcoat:.22,clearcoatRoughness:.34,bumpMap:paintGrain,bumpScale:.0012,roughnessMap:paintGrain}),silver:new T.MeshStandardMaterial({color:0x9aabad,metalness:.89,roughness:.32,bumpMap:brush,bumpScale:.0025,roughnessMap:brush}),dark:new T.MeshStandardMaterial({color:0x35434a,metalness:.8,roughness:.38}),black:new T.MeshStandardMaterial({color:0x17272c,metalness:.35,roughness:.68}),red:new T.MeshStandardMaterial({color:0xb83929,metalness:.18,roughness:.52}),copper:new T.MeshStandardMaterial({color:0xa36c43,metalness:.75,roughness:.38}),oxygen:new T.MeshStandardMaterial({color:0x8db6c5,metalness:.4,roughness:.32}),fuel:new T.MeshStandardMaterial({color:0xcb9f60,metalness:.4,roughness:.35})};
 function mesh(g,m,p,name='零件'){const o=new T.Mesh(g,m);o.name=name;o.castShadow=false;o.receiveShadow=false;p.add(o);return o}
 function revolve(profile,m,p,name){return mesh(new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),56),m,p,name)}
 function ring(r,y,p,m=mats.silver,th=.05){const o=mesh(new T.TorusGeometry(r,th,6,64),m,p,'环向加强框');o.rotation.x=Math.PI/2;o.position.y=y;return o}
 function pipe(points,r,p,m=mats.silver){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a))),24,r,6,false),m,p,'推进剂管线')}
 function group(id){let g=new T.Group();g.name=id;groups[id]=g;root.add(g);return g}
 function shell(r,y,h,p,name,cap=true){
  const w=DATUM.wall;const profile=[[r-w,0],[r-.035,0],[r,.045],[r,h-.045],[r-.035,h],[r-w,h],[r-w,0]];
  const full=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),64),cut=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),40,Math.PI*.5,Math.PI);
  const o=mesh(full,mats.white,p,name);o.position.y=y;shells.push({o,full,cut});selections.push(o);
  if(cap){for(const a of [y+.15,y+h-.15])ring(r+.015,a,p,mats.silver,.045)}return o;
 }
 function bands(r,y,h,p){
  for(let i=0;i<6;i++)ring(r+.035,y+h*(i+1)/7,p,mats.white,.025);
  // 外部电缆整流罩与支承卡箍，沿后侧布置，剖切时留出观察面。
  for(const a of [2.48,3.8]){const x=(r+.095)*Math.sin(a),z=(r+.095)*Math.cos(a);const o=mesh(new T.BoxGeometry(.2,h*.88,.13),mats.white,p,'纵向电缆整流罩');o.position.set(x,y+h*.5,z);o.rotation.y=a;
   for(let k=1;k<8;k++){const q=mesh(new T.BoxGeometry(.28,.075,.17),mats.silver,p,'整流罩卡箍');q.position.set(x,y+h*k/8,z);q.rotation.y=a;details.push(q)}}
 }
 function vessel(r,y,h,p,type){
  // 椭球端盖与连续筒段共用一条回转轮廓。
  const profile=[[0,0]];for(let i=0;i<=8;i++){let a=i/8*Math.PI/2;profile.push([r*Math.sin(a),r*.46*(1-Math.cos(a))])}
  for(let i=0;i<=8;i++){let a=i/8*Math.PI/2;profile.push([r*Math.cos(a),h-r*.46+r*.46*Math.sin(a)])}profile.push([0,h]);
  const o=revolve(profile,type==='oxygen'?mats.oxygen:mats.fuel,p,type==='oxygen'?'氧化剂贮箱_示意':'燃料贮箱_示意');o.position.y=y;internals.push(o);tanks.push(o);
  for(const v of [y+r*.46,y+h-r*.46]){const q=ring(r+.025,v,p,mats.silver,.055);internals.push(q)}
  const a=2.1,routeR=2.345,targetY=p.name==='third'?2.15:p.name==='second'?2.55:3.1,point=(rad,yy)=>new T.Vector3(Math.sin(a)*rad,yy,Math.cos(a)*rad),path=new T.CurvePath();
  const start=point(r,y+h*.66),b=point(routeR,y+h*.66-.22),c=point(routeR,targetY+.25),d=point(routeR-.25,targetY);
  path.add(new T.QuadraticBezierCurve3(start,point(routeR,y+h*.66),b));path.add(new T.LineCurve3(b,c));path.add(new T.QuadraticBezierCurve3(c,point(routeR,targetY),d));path.add(new T.LineCurve3(d,point(.6,targetY)));
  const line=mesh(new T.TubeGeometry(path,40,.045,8,false),mats.silver,p,'受约束的推进剂输送管');line.userData.mustStayInsideShell=true;internals.push(line);
 }
 function engine(p,x,z,y=0,scale=1){
  const e=new T.Group();e.name='发动机_燃烧室与喷管';p.add(e);e.position.set(x,y,z);e.scale.setScalar(scale);engines.push(e);selections.push(e);
  // 外壁 → 翻边 → 内壁 → 喉部；喷口为真实开口厚壳。
  revolve([[.66,0],[.69,.04],[.68,.11],[.62,.18],[.5,.52],[.36,.96],[.25,1.28],[.2,1.51],[.2,1.66],[.29,1.86],[.3,2.32],[.25,2.55],[0,2.62],[0,2.55],[.19,2.48],[.24,2.28],[.24,1.92],[.15,1.68],[.15,1.5],[.2,1.28],[.31,.96],[.45,.52],[.57,.18],[.62,.11],[.63,.04],[.66,0]],mats.dark,e,'冷却喷管厚壳');
  for(let i=0;i<10;i++)ring(.22+i*.043,1.44-i*.12,e,mats.copper,.018);
  ring(.685,.07,e,mats.silver,.035);ring(.305,2.1,e,mats.silver,.04);
  for(const a of [-1,1]){pipe([[a*.23,2.5,0],[a*.47,2.6,0],[a*.52,2,0],[a*.31,1.8,0]],.065,e,mats.silver);const q=mesh(new T.SphereGeometry(.16,10,8),mats.copper,e,'供给组件_示意');q.position.set(a*.43,2.4,.1)}
  for(const material of [mats.dark,mats.copper,mats.silver]){const parts=e.children.filter(o=>o.isMesh&&o.material===material);if(parts.length<2)continue;const geoms=parts.map(o=>{o.updateMatrix();return o.geometry.clone().applyMatrix4(o.matrix)});const geo=mergeGeometries(geoms);mesh(geo,material,e,material===mats.copper?'喷管冷却管束':'发动机管路组件');parts.forEach(o=>{e.remove(o);o.geometry.dispose()});geoms.forEach(g=>g.dispose())}return e;
 }
 function cluster(p,y,n=7,scale=1){engine(p,0,0,y,scale);for(let i=0;i<n-1;i++){let a=i/(n-1)*Math.PI*2;engine(p,Math.sin(a)*1.42*scale,Math.cos(a)*1.42*scale,y,scale)}}
 // 舱底、带喷管通孔的尾段底板与推力架。几何开孔，喷口保持通畅。
 function bulkhead(p,y,r=2.42){const q=revolve([[0,-.24],[r*.55,-.19],[r*.91,-.05],[r,0],[r,.09],[r*.91,.02],[r*.55,-.1],[0,-.15],[0,-.24]],mats.silver,p,'封闭舱底_教学示意');q.position.y=y;bulkheads.push(q);return q}
 function tailAssembly(p,layout,deckY,backY){
  const shape=new T.Shape();shape.absarc(0,0,2.425,0,Math.PI*2,false);
  layout.forEach(([x,z,scale])=>{const hole=new T.Path();hole.absarc(x,-z,.48*scale,0,Math.PI*2,true);shape.holes.push(hole)});
  const deck=mesh(new T.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.012,bevelThickness:.012,curveSegments:48}),mats.dark,p,'防热底板_真实喷管通孔');deck.rotation.x=-Math.PI/2;deck.position.y=deckY;deck.userData.holes=layout.map(([x,z,scale])=>({x,z,r:.48*scale}));decks.push(deck);
  const backing=bulkhead(p,backY);backing.name='尾舱隔框_封闭底';
  layout.forEach(([x,z,scale])=>{const trim=ring(.48*scale,deckY+.04,p,mats.silver,.025);trim.position.x=x;trim.position.z=z;
   const mountY=.1+2.4*scale;const mount=ring(.34*scale,mountY,p,mats.silver,.05);mount.position.x=x;mount.position.z=z;
   for(let j=0;j<3;j++){const a=j*Math.PI*2/3,tx=x+Math.sin(a)*.45,tz=z+Math.cos(a)*.45;pipe([[x+Math.sin(a)*.29*scale,mountY,z+Math.cos(a)*.29*scale],[tx,backY-.12,tz]],.055,p,mats.silver)}
  });
  for(let j=0;j<12;j++){const a=j*Math.PI/6;pipe([[2.35*Math.sin(a),deckY+.12,2.35*Math.cos(a)],[2.35*Math.sin(a),backY-.05,2.35*Math.cos(a)]],.035,p,mats.silver)}
 }
 function curvedMark(p,y,c,width,height,r=2.535,angle=0){const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;const mat=new T.MeshStandardMaterial({map:tex,transparent:true,roughness:.58,metalness:.08,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});const span=width/r;const q=mesh(new T.CylinderGeometry(r,r,height,32,1,true,angle-span/2,span),mat,p,'中国航天标识');q.position.y=y;details.push(q);return q}
 function decal(p,y,text,size=1.5,color='#173c67',r=2.535,angle=0){
  const c=document.createElement('canvas');c.width=256;c.height=256*text.length;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 190px "Microsoft YaHei", sans-serif';
  [...text].forEach((s,i)=>ctx.fillText(s,128,(i+.5)*256));curvedMark(p,y,c,size,size*text.length,r,angle);
 }
 function flag(p,y,r=2.545){const c=document.createElement('canvas');c.width=600;c.height=400;const ctx=c.getContext('2d');ctx.fillStyle='#c92d25';ctx.fillRect(0,0,600,400);function star(x,y,r,rotation){ctx.beginPath();for(let i=0;i<10;i++){let a=rotation+i*Math.PI/5,rr=i%2?r*.382:r;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}ctx.closePath();ctx.fillStyle='#f7d24b';ctx.fill()}star(100,100,60,-Math.PI/2);for(const [x,y]of [[200,40],[240,80],[240,140],[200,180]])star(x,y,20,Math.atan2(100-y,100-x));curvedMark(p,y,c,2.35,1.5667,r)}
 function panel(p,r,y,angle=.85,w=.8,h=1.1){const span=w/r;const q=mesh(new T.CylinderGeometry(r+.018,r+.018,h,16,1,true,angle-span/2,span),mats.white,p,'弧面检修盖板');q.position.y=y;const points=[];const corners=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2],[-w/2,-h/2]];for(let j=0;j<4;j++)for(let i=0;i<5;i++){let t=i/5,u=corners[j][0]*(1-t)+corners[j+1][0]*t,v=corners[j][1]*(1-t)+corners[j+1][1]*t,a=angle+u/r;points.push([(r+.025)*Math.sin(a),y+v,(r+.025)*Math.cos(a)])}points.push(points[0]);pipe(points,.009,p,mats.silver);for(const [u,v]of corners.slice(0,4)){const a=angle+(u*.75)/r;const bolt=mesh(new T.SphereGeometry(.025,6,4),mats.silver,p,'检修盖紧固件');bolt.position.set((r+.045)*Math.sin(a),y+v*.8,(r+.045)*Math.cos(a))}}
 function flange(p,r,y){const geometry=new T.SphereGeometry(.035,6,4),bolts=new T.InstancedMesh(geometry,mats.dark,32),matrix=new T.Matrix4();for(let i=0;i<32;i++){const a=i/32*Math.PI*2;matrix.makeTranslation(r*Math.sin(a),y,r*Math.cos(a));bolts.setMatrixAt(i,matrix)}bolts.name='级间周向紧固件_示意';p.add(bolts)}
  const core=group('core');shell(2.5,3.25,38.75,core,'芯一级外壳');bands(2.5,4,37,core);
 revolve([[2.5,0],[2.54,.08],[2.54,3.15],[2.5,3.25],[2.4,3.25],[2.4,.05],[2.5,0]],mats.silver,core,'发动机承力裙');
 vessel(2.27,21,18.7,core,'oxygen');vessel(2.27,5.1,14.5,core,'fuel');cluster(core,0);
 for(let i=0;i<18;i++){let a=i/18*Math.PI*2;const o=mesh(new T.BoxGeometry(.055,2.3,.065),mats.dark,core,'尾段加强筋');o.position.set(2.56*Math.sin(a),1.65,2.56*Math.cos(a));o.rotation.y=a}
 decal(core,25,'长征十号',1.8,'#173c67');for(const y of [8,18,36])panel(core,2.5,y,.9,.65,.95);flange(core,2.54,41.75);
 const second=group('second');second.position.y=42;shell(2.5,1.7,19.3,second,'芯二级外壳');bands(2.5,2,18,second);vessel(2.25,10,9,second,'oxygen');vessel(2.25,3.2,6,second,'fuel');
 for(const x of [-.92,.92])engine(second,x,0,.1,.85);revolve([[2.49,0],[2.53,.08],[2.53,1.68],[2.49,1.73],[2.4,1.73],[2.4,0],[2.49,0]],mats.silver,second,'一级二级连接段');decal(second,12,'中国航天',1.4,'#173c67');panel(second,2.5,5,.8,.8,1.1);panel(second,2.5,17,-.9,.6,.8);flange(second,2.54,1.5);
 const third=group('third');third.position.y=63;shell(2.5,1.7,12.3,third,'芯三级外壳');bands(2.5,2,11,third);vessel(2.25,8.5,4.4,third,'oxygen');vessel(2.25,2.7,5,third,'fuel');
 for(let i=0;i<3;i++){let a=i*Math.PI*2/3;engine(third,Math.sin(a)*.95,Math.cos(a)*.95,.1,.66)}revolve([[2.49,0],[2.53,.08],[2.53,1.68],[2.49,1.73],[2.4,1.73],[2.4,0],[2.49,0]],mats.silver,third,'二级三级连接段');decal(third,8.6,'中国载人航天',1.12,'#173c67');flange(third,2.54,1.5);panel(third,2.5,5,.9,.6,.8);
 const payload=group('payload');payload.position.y=77;
 const capsule=revolve([[0,0],[2.5,0],[2.54,.08],[2.54,4],[2.5,4.15],[2.45,4.35],[2.25,6.5],[1.75,7.8],[1.3,8.2],[1.15,8.4],[1.15,9.3],[.7,10],[.18,10.4],[0,10.5]],mats.white,payload,'载荷包络_飞船状态示意');selections.push(capsule);ring(2.55,.25,payload,mats.silver,.08);ring(2.53,4,payload,mats.silver,.045);flag(payload,2.8);flange(payload,2.56,.35);panel(payload,2.54,1,-.9,.65,.7);
 // 逃逸塔：杆件、斜撑、塔顶，长度由整箭高度闭合。
 revolve([[.12,10.5],[.2,10.55],[.2,14.5],[.12,14.8],[.02,15.5],[0,15.5]],mats.white,payload,'逃逸塔主杆');
 for(let i=0;i<4;i++){let a=i*Math.PI/2;pipe([[Math.sin(a)*.85,8.4,Math.cos(a)*.85],[Math.sin(a)*.43,10.2,Math.cos(a)*.43],[.12*Math.sin(a),12,.12*Math.cos(a)]],.075,payload,mats.silver);const q=mesh(new T.ConeGeometry(.15,.85,12),mats.dark,payload,'逃逸喷管_示意');q.position.set(.33*Math.sin(a),10.25,.33*Math.cos(a));q.rotation.z=Math.cos(a)*.6;q.rotation.x=Math.sin(a)*.6}
 for(const sign of [-1,1]){
  const id=sign<0?'boosterL':'boosterR';const b=group(id);b.position.x=sign*SPEC.boosterX;shell(2.5,3.3,36.5,b,'助推器外壳');bands(2.5,4,34.7,b);vessel(2.25,21,16.3,b,'oxygen');vessel(2.25,5,14.6,b,'fuel');
  revolve([[2.5,39.8],[2.53,40],[2.4,41],[2.12,42.1],[1.5,43.25],[.65,44.4],[.15,44.9],[0,45]],mats.white,b,'助推器锥形头罩');
  revolve([[2.5,0],[2.6,.12],[2.6,.6],[2.56,3.2],[2.5,3.3],[2.4,3.3],[2.4,0],[2.5,0]],mats.silver,b,'助推器尾裙');cluster(b,0);decal(b,23,'中国航天',1.65,'#b3332c');panel(b,2.5,8,sign*.75,.75,1);panel(b,2.5,33,sign*.75,.55,.9);flange(b,2.55,3.1);
  const ribs=new T.InstancedMesh(new T.BoxGeometry(.038,2.55,.05),mats.dark,40),matrix=new T.Matrix4(),tmp=new T.Object3D();for(let i=0;i<40;i++){const a=i/40*Math.PI*2;tmp.position.set(2.595*Math.sin(a),1.7,2.595*Math.cos(a));tmp.rotation.y=a;tmp.updateMatrix();ribs.setMatrixAt(i,tmp.matrix)}ribs.name='助推器尾裙纵向加强筋';b.add(ribs);
  for(const y of [6,35]){const lug=mesh(new T.BoxGeometry(.38,.7,.65),mats.silver,b,'助推器捆绑连接_示意');lug.position.set(-sign*2.58,y,0)}
  const separationPanel=mesh(new T.BoxGeometry(.13,1.3,.8),mats.red,b,'分离装置标识');separationPanel.position.set(sign*2.53,36.5,.1);
 }
 const seven=[[0,0,1],...Array.from({length:6},(_,i)=>[Math.sin(i*Math.PI/3)*1.42,Math.cos(i*Math.PI/3)*1.42,1])];
 for(const p of [core,groups.boosterL,groups.boosterR])tailAssembly(p,seven,.8,4.1);
 tailAssembly(second,[[-.92,0,.85],[.92,0,.85]],.78,2.94);
 tailAssembly(third,Array.from({length:3},(_,i)=>[Math.sin(i*Math.PI*2/3)*.95,Math.cos(i*Math.PI*2/3)*.95,.66]),.628,2.35);
 bulkhead(core,41.85);bulkhead(second,20.85);bulkhead(third,13.85);bulkhead(payload,.26);
 // 内部填充：箱间隔框、纵向承力件、冗余供给管与顶部设备架。
 function internalAssembly(p,bottom,top,between){
  const added=[];const keep=o=>{internals.push(o);added.push(o);return o};
  for(const y of [bottom,between,top]){keep(ring(2.34,y,p,mats.silver,.055));for(let i=0;i<8;i++){const a=i*Math.PI/4;keep(pipe([[2.31*Math.sin(a),y,2.31*Math.cos(a)],[2.05*Math.sin(a),y,2.05*Math.cos(a)]],.045,p,mats.silver))}}
  for(let i=0;i<12;i++){const a=i*Math.PI/6;const q=mesh(new T.BoxGeometry(.045,top-bottom,.07),mats.silver,p,'内壁纵向承力构件_示意');q.position.set(2.37*Math.sin(a),(bottom+top)/2,2.37*Math.cos(a));q.rotation.y=a;keep(q)}
  for(const a of [2.1,4.0]){const x=2.355*Math.sin(a),z=2.355*Math.cos(a);keep(pipe([[x,bottom-.3,z],[x,between,z],[x,top-.4,z]],.045,p,mats.copper));for(const y of [bottom+.4,between,top-.5]){const clasp=mesh(new T.BoxGeometry(.15,.08,.08),mats.dark,p,'管路固定卡箍');clasp.position.set(x,y,z);clasp.rotation.y=a;keep(clasp)}}
  for(let i=0;i<6;i++){const a=Math.PI*.58+i*Math.PI/6;const q=mesh(new T.BoxGeometry(.5,.35,.22),mats.dark,p,'箭上电子设备_教学示意');q.position.set(1.97*Math.sin(a),top-.35,1.97*Math.cos(a));q.rotation.y=a;keep(q);const support=mesh(new T.BoxGeometry(.58,.06,.4),mats.silver,p,'电子设备支承托架');support.position.set(1.97*Math.sin(a),top-.55,1.97*Math.cos(a));support.rotation.y=a;keep(support)}
 }
 internalAssembly(core,4.7,41.2,20.3);internalAssembly(second,3,20.3,9.6);internalAssembly(third,2.6,13.6,7.9);for(const b of [groups.boosterL,groups.boosterR])internalAssembly(b,4.7,38.8,20.2);
 // 静态细小零件按材质合并，保留主要语义部件。
 const separate=new Set([...shells.map(s=>s.o),...internals,...decks,...bulkheads,...details.filter(o=>o.name==='中国航天标识'),...selections]);
 function mergeDetailMeshes(parent){for(const material of Object.values(mats)){const list=parent.children.filter(o=>o.isMesh&&!o.isInstancedMesh&&o.material===material&&!separate.has(o));if(list.length<2)continue;const geoms=list.map(o=>{o.updateMatrix();return (o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix)});const geo=mergeGeometries(geoms,false);mesh(geo,material,parent,'同材质外部结构');list.forEach(o=>{parent.remove(o);o.geometry.dispose()});geoms.forEach(g=>g.dispose())}}
 Object.values(groups).forEach(mergeDetailMeshes);
 let currentCut=null,engineIsolated=false;
 function update({explosion=0,cut=false,flight=false,mission:m,t=0,selected='overview',isolate=false,wire=false}){
  const engineOnly=selected==='engine'&&isolate;
  if(engineOnly!==engineIsolated){Object.values(groups).forEach(g=>g.children.forEach(o=>{if(!engines.includes(o)){if(engineOnly){o.userData.beforeEngineOnly=o.visible;o.visible=false}else{o.visible=o.userData.beforeEngineOnly??true}}}));engines.forEach(e=>e.visible=!engineOnly||e===engines[0]);engineIsolated=engineOnly;currentCut=null}
  if(currentCut!==cut){shells.forEach(({o,full,cut:g})=>{o.geometry=cut?g:full;if(!engineOnly)o.visible=true});internals.forEach(o=>o.visible=cut&&!engineOnly);details.forEach(o=>{if(o.name==='中国航天标识')o.visible=!cut&&!engineOnly});currentCut=cut}
  const ex=flight?0:explosion;
  groups.core.position.set(0,flight?-m.coreSep*72:0,0);groups.core.rotation.set(0,0,flight?-.14*m.coreSep:0);
  groups.second.position.set(0,42+ex*10-(flight?m.secondSep*64:0),0);groups.second.rotation.set(0,0,flight?.17*m.secondSep:0);
  groups.third.position.set(0,63+ex*20,0);groups.payload.position.set(0,77+ex*30,0);
  for(const [id,sign]of [['boosterL',-1],['boosterR',1]]){const b=groups[id];b.position.set(sign*(SPEC.boosterX+ex*10+(flight?m.boostSep*20:0)),flight?-m.boostSep*36:0,0);b.rotation.set(0,0,flight?-sign*m.boostSep*.3:sign*ex*.07)}
  for(const [id,g]of Object.entries(groups)){g.visible=!isolate||selected==='overview'||id===selected||(selected==='boosters'&&id.startsWith('booster'))||selected==='engine';if(selected==='engine'&&isolate)g.visible=id==='core'||id.startsWith('booster')}
  root.position.y=flight?m.rise:0;root.rotation.z=flight?-m.tilt:0;
  Object.values(groups).forEach(g=>{delete g.userData.fall});
  if(flight){
   const fall=(g,start,y,side=0)=>{if(m.p<start)return;const pose=fallingStage(m.p,start,y,side),relative=new T.Vector3(pose.x,pose.y-m.rise,0).applyAxisAngle(new T.Vector3(0,0,1),m.tilt);g.position.copy(relative);g.rotation.set(0,side*.055*pose.elapsed,pose.angle+m.tilt,'ZYX');g.userData.fall={...pose,worldY:pose.y};};
   fall(groups.boosterL,FLIGHT.boosterSeparation,0,-1);fall(groups.boosterR,FLIGHT.boosterSeparation,0,1);fall(core,FLIGHT.coreSeparation,0);fall(second,FLIGHT.secondSeparation,42);
  }else Object.values(groups).forEach(g=>{delete g.userData.fall});
  // 被选中子系统的表面，使用很轻的暖色发光。
  for(const mat of Object.values(mats))mat.wireframe=wire;
  return {visibleParts:Object.values(groups).filter(o=>o.visible).length};
 }
 // 装配契约：侧壁间隙 .25m，三级接触点 42/63/77m，塔尖 92.5m。
 const contract={units:'m',axis:'Y-up',overallHeight:SPEC.height,stageDatums:[0,42,63,77,92.5],boosterClearance:SPEC.boosterX-SPEC.diameter,nozzleCount:engines.length,tailDeckCount:decks.length,closedBulkheadCount:bulkheads.length,internals:'教学示意',seed:10};
 function audit(){let meshes=0,triangles=0,invalid=0;root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isMesh)return;meshes++;const p=o.geometry.attributes.position;triangles+=(o.geometry.index?.count||p.count)/3;for(let i=0;i<p.array.length;i++)if(!Number.isFinite(p.array[i]))invalid++});const ray=new T.Raycaster(),from=new T.Vector3(),direction=new T.Vector3();let maxFeedRadius=0;for(const line of internals.filter(o=>o.userData.mustStayInsideShell)){const a=line.geometry.attributes.position;for(let i=0;i<a.count;i++)maxFeedRadius=Math.max(maxFeedRadius,Math.hypot(a.getX(i),a.getZ(i)))}const tailChecks=decks.map(d=>{const hit=(x,z)=>{from.set(x,d.position.y-.4,z).applyMatrix4(d.parent.matrixWorld);direction.set(0,1,0).transformDirection(d.parent.matrixWorld);ray.set(from,direction);return ray.intersectObject(d).length>0};return {stage:d.parent.name,holes:d.userData.holes.length,allHolesOpen:d.userData.holes.every(h=>!hit(h.x,h.z)),solidBetweenNozzles:hit(2.15,.4)}});return {...contract,internalComponentCount:internals.length,feedPipeShellClearance:2.425-maxFeedRadius,tailChecks,meshes,triangles,invalid}}
 return {root,groups,update,audit,selections,shells,internals,decks,bulkheads,engines};
}
