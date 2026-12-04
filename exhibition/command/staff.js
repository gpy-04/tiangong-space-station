import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Metres, Y up, operators face -Z. Seat top .69; soles .02; keyboard 1.03.
// Uniform panels and anatomical profiles are continuous capped lofts. Sleeves
// meet inside shoulder seams; trousers meet the pelvis under the jacket hem.
const geometryChecks=[];
function loft(rows,n=20){
 const p=[],index=[];
 for(const [y,rx,rz,z=0,x=0] of rows)for(let i=0;i<n;i++){const a=i/n*Math.PI*2;p.push(x+rx*Math.cos(a),y,z+rz*Math.sin(a))}
 for(let r=0;r<rows.length-1;r++)for(let i=0;i<n;i++){const a=r*n+i,b=r*n+(i+1)%n,c=a+n,d=b+n;index.push(a,c,b,b,c,d)}
 const start=p.length/3;p.push(rows[0][4]||0,rows[0][0],rows[0][3]||0);const last=rows.at(-1);p.push(last[4]||0,last[0],last[3]||0);
 for(let i=0;i<n;i++){const j=(i+1)%n;index.push(start,i,j,start+1,(rows.length-1)*n+j,(rows.length-1)*n+i)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
 let volume=0;const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();for(let i=0;i<index.length;i+=3){a.fromArray(p,index[i]*3);b.fromArray(p,index[i+1]*3);c.fromArray(p,index[i+2]*3);volume+=a.dot(b.cross(c))/6}
 const edges=new Map();for(let i=0;i<index.length;i+=3)for(let k=0;k<3;k++){const a=index[i+k],b=index[i+(k+1)%3],key=a<b?`${a}/${b}`:`${b}/${a}`;edges.set(key,(edges.get(key)||0)+1)}
 const ok=volume>0&&p.every(Number.isFinite)&&[...edges.values()].every(x=>x===2);if(!ok)throw Error('Staff loft failed closed-solid geometry check');geometryChecks.push({vertices:p.length/3,triangles:index.length/3,volume,closed:true});return g;
}
function sweep(points,radius){
 // A tailored sleeve or trouser leg, with a continuous bent centreline.
 const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),frames=curve.computeFrenetFrames(12,false),rows=12,n=12,p=[],idx=[];
 for(let r=0;r<=rows;r++){const t=r/rows,c=curve.getPointAt(t),rad=radius*(1-.23*t);for(let i=0;i<n;i++){const a=i/n*Math.PI*2,q=c.clone().addScaledVector(frames.normals[r],Math.cos(a)*rad).addScaledVector(frames.binormals[r],Math.sin(a)*rad);p.push(q.x,q.y,q.z)}}
 for(let r=0;r<rows;r++)for(let i=0;i<n;i++){const a=r*n+i,b=r*n+(i+1)%n,c=a+n,d=b+n;idx.push(a,b,c,b,d,c)}
 const start=p.length/3;p.push(...points[0],...points.at(-1));for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(start,j,i,start+1,rows*n+i,rows*n+j)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
const uniform=new T.MeshStandardMaterial({color:0x7f9dad,roughness:.84}),trousers=new T.MeshStandardMaterial({color:0x263a4c,roughness:.9}),skin=new T.MeshStandardMaterial({color:0xb58f78,roughness:.68}),hair=new T.MeshStandardMaterial({color:0x172029,roughness:.92}),rubber=new T.MeshStandardMaterial({color:0x111b23,roughness:.85}),frame=new T.MeshStandardMaterial({color:0x40535f,metalness:.7,roughness:.35}),seat=new T.MeshStandardMaterial({color:0x233743,roughness:.95});

export function makeStaff(scene,register){
 const people=[],groups=[];
 for(const [i,x] of [-2,2].entries()){
  const root=new T.Group();root.name=i?'测控岗位工作人员':'动力岗位工作人员';root.position.set(x,0,-2.05);scene.add(root);groups.push(root);
  const mesh=(name,g,m,parent=root)=>{const o=new T.Mesh(g,m);o.name=name;parent.add(o);return o};
  const rounded=(name,w,h,d,pos,m=frame)=>{const o=mesh(name,new RoundedBoxGeometry(w,h,d,2,.025),m);o.position.set(...pos);return o};
  rounded('坐垫',.64,.15,.61,[0,.615,.05],seat);rounded('椅背',.61,.67,.12,[0,1.01,.37],seat);
  mesh('座椅支柱',new T.CylinderGeometry(.045,.06,.52,12),frame).position.set(0,.285,.08);
  for(let k=0;k<5;k++){const angle=k/5*Math.PI*2,beam=rounded('椅脚',.045,.055,.48,[Math.sin(angle)*.21,.075,.08+Math.cos(angle)*.21]);beam.rotation.y=angle;mesh('脚轮',new T.CylinderGeometry(.055,.055,.055,10),rubber).position.set(Math.sin(angle)*.42,.055,.08+Math.cos(angle)*.42)}
  rounded('岗位桌面',1.25,.10,.64,[0,.98,-.87]);for(const dx of [-.49,.49])rounded('桌腿',.055,.91,.055,[dx,.465,-.87]);
  const monitor=rounded('岗位屏幕外壳',1.04,.58,.085,[0,1.43,-1.02]);monitor.rotation.x=-.1;rounded('屏幕支座',.09,.18,.09,[0,1.10,-1.02]);
  const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#051a25';ctx.fillRect(0,0,512,256);ctx.fillStyle='#9dccdc';ctx.font='30px Microsoft YaHei';ctx.fillText(i?'测控 / 通信':'动力 / 自检',25,48);ctx.strokeStyle='#64b59b';ctx.lineWidth=3;ctx.beginPath();for(let k=0;k<45;k++)ctx.lineTo(25+k*10,122+Math.sin(k*.5)*18);ctx.stroke();ctx.fillStyle='#568596';ctx.font='19px Microsoft YaHei';ctx.fillText('等待统一指令 · 状态回传',25,215);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
  const display=mesh('岗位屏幕',new T.PlaneGeometry(.95,.48),new T.MeshBasicMaterial({map:tx,toneMapped:false}));display.position.set(0,1.43,-.965);display.rotation.x=-.1;
  rounded('键盘',.55,.025,.18,[0,1.043,-.72],rubber);
  // Pelvis is supported by the cushion; both feet are planted in front.
  mesh('坐姿腰胯',loft([[.69,.19,.15,.0],[.77,.25,.20,-.04],[.88,.25,.17,-.02],[.94,.22,.15,0]]),trousers);
  for(const side of [-1,1]){
   mesh('裤腿',sweep([[side*.15,.78,-.06],[side*.19,.64,-.43],[side*.19,.21,-.57]],.115),trousers);
   mesh('鞋',loft([[.02,.09,.17,-.67,side*.19],[.055,.10,.20,-.67,side*.19],[.12,.10,.18,-.66,side*.19],[.235,.06,.09,-.58,side*.19]]),rubber);
  }
  const torso=mesh('工装上衣',loft([[.86,.23,.15,0],[.96,.23,.16,0],[1.21,.26,.18,-.025],[1.43,.29,.17,-.055],[1.51,.25,.14,-.06],[1.57,.11,.09,-.065]]),uniform);
  register(torso,'staff-'+(i?'telemetry':'power'));
  for(const side of [-1,1]){
   mesh('袖子',sweep([[side*.255,1.43,-.07],[side*.37,1.19,-.27],[side*.24,1.08,-.61]],.10),uniform);
   mesh('手掌',loft([[1.045,.055,.095,-.69,side*.23],[1.075,.06,.105,-.69,side*.23],[1.11,.045,.09,-.66,side*.23]]),skin);
  }
  mesh('颈部',loft([[1.51,.075,.07,-.07],[1.69,.07,.07,-.07]]),skin);
  const head=new T.Group();head.position.set(0,1.64,-.07);root.add(head);
  const face=mesh('头部',loft([[0,.065,.075,0],[.06,.10,.10,-.018],[.16,.135,.135,0],[.29,.13,.125,.009],[.35,.10,.10,.013],[.38,.035,.04,.01]]),skin,head);register(face,'staff-'+(i?'telemetry':'power'));
  mesh('发型',loft([[.21,.135,.105,.035],[.31,.136,.128,.014],[.38,.095,.095,.01],[.4,.025,.025,.01]]),hair,head);
  const headset=new T.Mesh(new T.TorusGeometry(.145,.013,6,22,Math.PI),rubber);headset.position.set(0,.24,.005);head.add(headset);
  for(const side of [-1,1]){const ear=mesh('耳机',new RoundedBoxGeometry(.052,.10,.082,2,.013),rubber,head);ear.position.set(side*.138,.16,.01)}
  const boom=mesh('耳麦',new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(.15,.14,0),new T.Vector3(.13,.08,-.12),new T.Vector3(.06,.08,-.16)]),8,.009,5,false),rubber,head);
  people.push({head,index:i});
  // Static pieces are merged per material after preserving semantic names above.
  root.updateMatrixWorld(true);const buckets=new Map();root.traverse(o=>{if(!o.isMesh||o.parent===head||o===torso||o===face)return;const list=buckets.get(o.material)||[];list.push(o);buckets.set(o.material,list)});
  for(const [material,objects]of buckets){if(objects.length<2)continue;const inverse=root.matrixWorld.clone().invert(),geometries=objects.map(o=>{const g=o.geometry.clone();g.applyMatrix4(inverse.clone().multiply(o.matrixWorld));g.deleteAttribute('uv');return g.index?g.toNonIndexed():g});const joined=mergeGeometries(geometries,false);geometries.forEach(g=>g.dispose());if(!joined)continue;for(const o of objects){o.removeFromParent();o.geometry.dispose()}mesh('岗位设备与服装 / 按材质合并',joined,material)}
 }
 let lastTime=0;
 return {update(state){const dt=Math.max(0,Math.min(.1,state.elapsed-lastTime));lastTime=state.elapsed;for(const p of people){const active=p.index?state.step===2:state.step===0;const target=active?(p.index?-.19:.19):0;p.head.rotation.y+=(target-p.head.rotation.y)*(1-Math.exp(-dt*4));p.head.rotation.x=Math.sin(state.elapsed*.7+p.index)*.018}},audit:()=>({operators:people.length,roles:['动力','测控'],closedLofts:geometryChecks.length,geometry:geometryChecks,seatTop:.69,soles:.02,keyboardTop:1.055,locations:groups.map(g=>g.position.toArray())})};
}
