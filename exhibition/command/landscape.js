import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// 中国滨海发射场的自制程序布景；海岸、植被和建筑位置用于科普构图。
// 大地 / 海岸 / 材质统一以米为单位。种子、光源方向和所有程序场都固定。
const LOOK={seed:20261123,shore:-360,beachWidth:23,sun:new T.Vector3(-.5,.74,.43).normalize(),treeCount:284};
const noiseGLSL=`
 float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise21(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);}
 float terrainField(vec2 p){return .56*noise21(p)+.28*noise21(p*2.03+7.)+.16*noise21(p*4.11+19.);}
 float coast(float x){return -360.+sin(x*.002)*120.+sin(x*.007)*24.;}
`;
export function makeLandscape(scene){
 const root=new T.Group();root.name='中国滨海发射场_海岸与远景';scene.add(root);
 const solid=new T.Group();solid.name='场区建筑道路与设施';root.add(solid);
 const bulbs=[],materials=[],stats={seed:LOOK.seed,palms:0,trees:0,buildings:0,tanks:0,perimeterPosts:0,invalid:0};
 let seed=LOOK.seed;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
 const mat=(color,roughness=.8,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});materials.push(m);return m};
 const m={wall:mat(0xb5bcb8),roof:mat(0x566c74,.52,.4),trim:mat(0x607278,.48,.5),glass:mat(0x294750,.26,.32),shadow:mat(0x253a40),concrete:mat(0xa5a7a0,.96),asphalt:mat(0x424b4b,.98),paint:mat(0xc6c7b3),yellow:mat(0xbca570),trunk:mat(0x6e6250),leaves:mat(0x4d673b,.94),pipe:mat(0x94a6a6,.42,.65),red:mat(0x97564b)};
 const boxGeometry=new T.BoxGeometry(1,1,1),dummy=new T.Object3D(),v1=new T.Vector3(),v2=new T.Vector3(),up=new T.Vector3(0,1,0);
 function mesh(g,material,parent=solid,name='场区细节'){const o=new T.Mesh(g,material);o.name=name;o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
 function box(x,y,z,w,h,d,material=m.wall,name='场区细节',parent=solid){const o=mesh(boxGeometry,material,parent,name);o.position.set(x,y,z);o.scale.set(w,h,d);return o}
 function beam(a,b,r,material=m.trim,parent=solid){v1.fromArray(a);v2.fromArray(b).sub(v1);const o=box(...v1.addScaledVector(v2,.5).toArray(),r,v2.length(),r,material,'承重杆件',parent);o.quaternion.setFromUnitVectors(up,v2.normalize());return o}
 function cylinder(x,y,z,r,h,material=m.pipe,parent=solid){const o=mesh(new T.CylinderGeometry(r,r,h,24),material,parent);o.position.set(x,y,z);return o}
 function batch(parent){const groups=new Map();for(const o of [...parent.children]){if(!o.isMesh||o.isInstancedMesh||o.material.isMeshBasicMaterial)continue;o.updateMatrix();const a=groups.get(o.material)||[];a.push((o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix));groups.set(o.material,a);parent.remove(o)}for(const [material,geometries] of groups){mesh(mergeGeometries(geometries),material,parent,'按材质合并的环境细节');geometries.forEach(g=>g.dispose())}}

 // 使用世界尺度场；色彩、粗糙度和微法线共用地表身份。远距微纹理衰减。
 const groundMaterial=mat(0xffffff,1);groundMaterial.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 terrainWorld;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nterrainWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader='varying vec3 terrainWorld;\n'+noiseGLSL+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=terrainWorld.xz;float patches=terrainField(p*.018),dry=terrainField(p*.07+31.);
   float beach=1.-smoothstep(18.,53.,p.y-coast(p.x));
   vec3 grass=mix(vec3(.075,.115,.038),vec3(.24,.28,.11),smoothstep(.24,.76,patches));
   grass=mix(grass,vec3(.28,.24,.13),smoothstep(.52,.8,dry)*.48);
   vec3 sand=mix(vec3(.39,.36,.27),vec3(.61,.57,.43),smoothstep(0.,25.,p.y-coast(p.x)));
   float micro=noise21(p*1.9),filtering=1.-smoothstep(.6,2.5,length(fwidth(p)));
   diffuseColor.rgb=mix(grass,sand,beach)*(1.+(micro-.5)*.17*filtering);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.98,.76,beach);');
 };
 const shore=x=>LOOK.shore+Math.sin(x*.002)*120+Math.sin(x*.007)*24;
 const terrainHeight=(x,z)=>{const local=Math.max(0,Math.min(1,(Math.hypot(x,z)-100)/350));return -8.67+local*(Math.sin(x*.003)*Math.sin(z*.004)*.26+Math.sin(z*.005+x*.007)*.08)};
 const cols=160,rows=90,positions=[],indices=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const x=(i/cols-.5)*12000,z=shore(x)+(j/rows)*6400;
  const h=terrainHeight(x,z);
  positions.push(x,h,z);
 }
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+cols+1;indices.push(a,b,a+1,a+1,b,b+1)}
 const groundGeometry=new T.BufferGeometry();groundGeometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));groundGeometry.setIndex(indices);groundGeometry.computeVertexNormals();
 const ground=mesh(groundGeometry,groundMaterial,root,'起伏绿地与弯曲海岸');ground.castShadow=false;
 const beachPositions=[],beachIndices=[];
 for(let i=0;i<=cols;i++){const x=(i/cols-.5)*12000;beachPositions.push(x,-8.7,shore(x)+1,x,-10.15,shore(x)-LOOK.beachWidth);if(i<cols){const a=i*2;beachIndices.push(a,a+1,a+2,a+2,a+1,a+3)}}
 const beachGeometry=new T.BufferGeometry();beachGeometry.setAttribute('position',new T.Float32BufferAttribute(beachPositions,3));beachGeometry.setIndex(beachIndices);beachGeometry.computeVertexNormals();const beach=mesh(beachGeometry,mat(0xada88b,1),root,'缓坡沙滩');beach.castShadow=false;

 // 地坪具有施工分缝、排水沟和轮胎痕；导流槽下保留真实深度。
 const apronMaterial=mat(0xb8bab1,.92);apronMaterial.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 apronWorld;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\napronWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader='varying vec3 apronWorld;\n'+noiseGLSL+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=apronWorld.xz;vec2 cell=abs(fract((p+3.)/6.)-.5)*6.;float aa=max(length(fwidth(p)),.015);
   float seam=1.-smoothstep(.018,.018+aa,min(cell.x,cell.y));
   float grain=noise21(p*7.),stain=terrainField(p*.13);
   float tire=(1.-smoothstep(.12,.32,abs(abs(p.x)-4.8)))*smoothstep(24.,30.,p.y)*(1.-smoothstep(80.,90.,p.y));
   diffuseColor.rgb*=.87+.16*stain+(grain-.5)*.09*(1.-smoothstep(.4,2.,aa));diffuseColor.rgb*=1.-seam*.29-tire*.18;`);
 };
 box(0,-8.52,4,110,.18,92,apronMaterial,'有施工分缝的硬化场坪');
 box(0,-8.47,116,17,.14,136,m.asphalt,'火箭转运道路');box(0,-8.49,188,620,.1,11,m.asphalt,'场区横向道路');
 for(const x of [-8.15,8.15])box(x,-8.38,116,.12,.015,132,m.paint,'道路边线');
 for(let z=52;z<177;z+=10)box(0,-8.38,z,.16,.018,4,m.paint,'道路中心虚线');
 for(const sign of [-1,1]){for(let x=22;x<295;x+=11)box(sign*x,-8.42,188,4,.02,.14,m.paint);box(sign*53,-8.36,4,.24,.02,88,m.yellow,'场坪安全线');box(sign*55,-8.45,4,.7,.12,90,m.shadow,'排水沟');for(let z=-39;z<49;z+=2.8)box(sign*55,-8.36,z,.74,.025,.08,m.trim,'排水格栅')}
 // 场区围栏使用真实柱、上下横梁和稀疏网格，留出道路出口。
 for(const side of [-1,1])for(let z=-44;z<168;z+=6){const x=side*73;box(x,-7.22,z,.11,2.9,.11,m.trim,'围栏立柱');stats.perimeterPosts++;for(const h of [-8.25,-5.85])box(x,h,z+3,.06,.06,6,m.trim);for(let zz=0;zz<6;zz+=.75)box(x,-7.1,z+zz,.025,2.5,.025,m.trim,'金属围网')}

 function building(x,z,w,h,d,large=false){
  stats.buildings++;const floor=-8.6;
  box(x,floor+.28,z,w+2,.56,d+2,m.concrete,'厂房基础');box(x,floor+h/2,z,w,h,d,m.wall,'场区厂房');
  box(x,floor+h+.22,z,w+1,.44,d+1,m.roof,'厂房檐口');
  for(const side of [-1,1]){const face=z+side*(d/2+.035);box(x,floor+1.2,face,w,1.8,.09,m.trim,'墙面防护裙');
   for(let xx=-w/2+2;xx<w/2-1;xx+=3.8){box(x+xx,floor+h*.66,face,2.65,1.55,.13,m.trim,'铝合金窗框');box(x+xx,floor+h*.66,face+side*.08,2.38,1.28,.06,m.glass,'玻璃窗带');box(x+xx,floor+h*.66,face+side*.13,.055,1.3,.04,m.wall,'窗户竖梃')}
  }
  const face=z+d/2+.12,doorW=large?w*.27:4.4,doorH=large?h*.7:4.3;
  box(x,floor+doorH/2,face,doorW,doorH,.2,m.shadow,'厂房门洞');box(x,floor+doorH/2,face+.14,doorW-.25,doorH-.2,.1,m.trim,'卷帘门');
  for(let yy=.25;yy<doorH;yy+=.4)box(x,floor+yy,face+.22,doorW-.3,.035,.025,m.roof,'卷帘横纹');
  box(x,floor+doorH+.22,face+1.1,doorW+1.6,.16,2.8,m.roof,'入口雨棚');
  for(let xx=-w/2+.6;xx<w/2;xx+=3){box(x+xx,floor+h+.47,z,.08,.035,d,m.trim,'屋面立边');box(x+xx,floor+h/2,z+d/2+.09,.075,h,.05,m.concrete,'外墙板缝')}
  for(const dx of [-w*.26,w*.25]){box(x+dx,floor+h+.9,z,2.8,1.3,2,m.trim,'屋顶通风机');box(x+dx,floor+h+1.58,z,3.1,.15,2.3,m.roof)}
  const b=new T.MeshBasicMaterial({color:0xffc784,toneMapped:false});b.visible=true;const lamp=box(x,floor+doorH+.12,face+.4,.7,.14,.12,b,'门前壁灯');bulbs.push(lamp);
 }
 building(-119,-100,42,11,24);building(130,-126,48,15,31,true);building(-176,63,32,8,20);building(167,49,36,8,22);building(-288,-225,69,19,43,true);
 // 储罐：基座、带厚度的裙座、弧形封头、环带、爬梯与连通管。
 for(let i=0;i<4;i++){
  const x=82+i*11,z=-72;stats.tanks++;box(x,-8.2,z,8,.8,8,m.concrete,'储罐基础');
  cylinder(x,-6.75,z,2.75,2.2,m.trim);cylinder(x,-1.9,z,3,7.6,m.wall);
  for(const y of [-5.7,1.9]){const dome=mesh(new T.SphereGeometry(3,24,12,0,Math.PI*2,y>0?0:Math.PI/2,Math.PI/2),m.wall);dome.position.set(x,y,z);dome.scale.y=.65}
  for(const y of [-5.6,-2.5,1.8]){const r=mesh(new T.TorusGeometry(3.035,.04,4,32),m.trim);r.rotation.x=Math.PI/2;r.position.set(x,y,z)}
  for(const dx of [-.38,.38])beam([x+dx,-7,z+3.2],[x+dx,3.8,z+3.2],.065);
  for(let y=-6.9;y<3.8;y+=.42)beam([x-.38,y,z+3.2],[x+.38,y,z+3.2],.055);
  beam([x+2,-5,z],[x+4.4,-5,z],.16,m.pipe);beam([x+4.4,-5,z],[x+4.4,-7.3,z+5],.16,m.pipe);
 }
 for(const z of [-66,-65.1,-64.2])beam([79,-7.4,z],[122,-7.4,z],.16,m.pipe);
 // 高架管廊，不进入箭体活动和导流区。
 for(let x=87;x<139;x+=9){for(const z of [-55,-51])box(x,-6,z,.18,5.2,.18,m.trim,'管廊支架');box(x,-3.5,-53,.2,.2,4.4,m.trim)}
 for(const z of [-54.3,-53.4,-52.5])beam([85,-3.2,z],[138,-3.2,z],.22,m.pipe);
 // 道路灯具与停车划线，只在两侧保留低亮实用照明。
 for(const side of [-1,1])for(let i=0;i<6;i++){
  const x=side*30,z=58+i*23;box(x,-4.9,z,.15,7.4,.15,m.trim,'道路灯杆');beam([x,-1.2,z],[x-side*1.9,-1.1,z],.13);const material=new T.MeshBasicMaterial({color:0xffcf90,toneMapped:false});bulbs.push(box(x-side*1.8,-1.14,z,.75,.09,.4,material,'道路灯头'));
 }
 for(let i=0;i<6;i++){box(143+i*3,-8.4,75,.09,.02,7,m.paint,'停车位标线')}
 batch(solid);

 // 椰树连续弯曲树干和羽状叶；三种模板共享实例，避免大量材质与绘制调用。
 const vegetation=new T.Group();vegetation.name='热带椰林与防护林';root.add(vegetation);
 const plantPoints=[];
 for(let i=0;i<LOOK.treeCount;i++){
  const band=i%3;let x,z;
  if(band===0){x=(rand()-.5)*1350;z=-185-rand()*120}
  else {x=(i%2?1:-1)*(90+rand()*430);z=-170+rand()*480}
  if(Math.abs(x)<76&&z>-150)continue;
  if((x>67&&x<141&&z>-92&&z<-42)||(x>-146&&x<-93&&z>-120&&z<-79)||(x>100&&x<161&&z>-149&&z<-102)||(x<-140&&x>-204&&z>37&&z<87)||(x>139&&x<193&&z>26&&z<83))continue;
  plantPoints.push({x,z,y:terrainHeight(x,z)-.12,scale:.74+rand()*.62,yaw:rand()*Math.PI*2,type:i%4===0?'broad':'palm'});
 }
 function palmGeometry(variant){
  const trunkPath=new T.CatmullRomCurve3([new T.Vector3(),new T.Vector3(.15,3,0),new T.Vector3(.5,6,.15),new T.Vector3(.8,9.2,.2)]);
  const trunk=new T.TubeGeometry(trunkPath,14,.19,6,false),verts=[],colors=[],index=[];
  for(let f=0;f<9;f++){
   const a=f/9*Math.PI*2+variant*.7,len=4.1+(f%3)*.4;let previous=-1;
   for(let j=0;j<=12;j++){
    const t=j/12,rad=t*len,yy=9.25+Math.sin(t*Math.PI)*1.1-t*t*1.8,w=Math.sin(t*Math.PI)*.58;
    const cx=.8+Math.sin(a)*rad,cz=.2+Math.cos(a)*rad;
    const row=verts.length/3;for(let s=0;s<3;s++){const edge=s-1,lateral=edge*w*(.8+.2*Math.sin(j*8+f));verts.push(cx+Math.cos(a)*lateral,yy-(s===1?0:.18*Math.sin(t*Math.PI)),cz-Math.sin(a)*lateral);const shade=s===1?.8:.55;colors.push(.29*shade,.43*shade,.16*shade)}
    if(previous>=0){const b=previous,c=row;index.push(b,c,b+1,b+1,c,c+1,b+1,c+1,b+2,b+2,c+1,c+2)}previous=row;
    // 成对小叶片使冠缘呈羽状，轮廓与宽带面结合。
    if(j>1&&j<12)for(const side of [-1,1]){const b=verts.length/3,l=w*.95;verts.push(cx,yy+.015,cz,cx+Math.cos(a)*side*l+Math.sin(a)*.18,yy-.25,cz-Math.sin(a)*side*l+Math.cos(a)*.18,cx+Math.sin(a)*.38,yy-.07,cz+Math.cos(a)*.38);colors.push(.16,.27,.08,.1,.2,.055,.17,.29,.085);index.push(b,b+1,b+2)}
   }
  }
  // 独立 frond 先分别生成以避免分段索引跨越羽片。
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(index);g.computeVertexNormals();return {trunk,leaves:g};
 }
 const palmMat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.9,side:T.DoubleSide});
 for(let variant=0;variant<3;variant++){
  const points=plantPoints.filter((p,i)=>p.type==='palm'&&i%3===variant),g=palmGeometry(variant);
  const stems=new T.InstancedMesh(g.trunk,m.trunk,points.length),crowns=new T.InstancedMesh(g.leaves,palmMat,points.length);stems.name='弯曲椰树干';crowns.name='羽状椰树冠';
  for(let i=0;i<points.length;i++){const p=points[i];dummy.position.set(p.x,p.y,p.z);dummy.scale.setScalar(p.scale);dummy.rotation.set(0,p.yaw,0);dummy.updateMatrix();stems.setMatrixAt(i,dummy.matrix);crowns.setMatrixAt(i,dummy.matrix)}
  stems.castShadow=crowns.castShadow=true;stems.receiveShadow=crowns.receiveShadow=true;vegetation.add(stems,crowns);stats.palms+=points.length;
 }
 const broadPoints=plantPoints.filter(p=>p.type==='broad'),crownGeo=new T.IcosahedronGeometry(1,2),pa=crownGeo.attributes.position;
 for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),q=1+.13*Math.sin(x*17+y*9)*Math.cos(z*13);pa.setXYZ(i,x*q,y*q,z*q)}crownGeo.computeVertexNormals();
 const broad=new T.InstancedMesh(crownGeo,m.leaves,broadPoints.length*3);broad.name='不规则阔叶防护林';const trunks=new T.InstancedMesh(new T.CylinderGeometry(.3,.42,5,6),m.trunk,broadPoints.length);
 for(let i=0;i<broadPoints.length;i++){const p=broadPoints[i];dummy.position.set(p.x,p.y+2.5*p.scale,p.z);dummy.scale.setScalar(p.scale);dummy.rotation.set(0,p.yaw,0);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
  for(let k=0;k<3;k++){dummy.position.set(p.x+Math.sin(k*2.1)*1.8*p.scale,p.y+(5.9+(k%2)*1.2)*p.scale,p.z+Math.cos(k*2.1)*1.8*p.scale);dummy.scale.set(3.2*p.scale,2.6*p.scale,3.4*p.scale);dummy.updateMatrix();broad.setMatrixAt(i*3+k,dummy.matrix);broad.setColorAt(i*3+k,new T.Color().setHSL(.23,.21,.65+rand()*.3))}}
 broad.castShadow=trunks.castShadow=true;broad.receiveShadow=true;vegetation.add(broad,trunks);stats.trees=broadPoints.length;

 const uniforms={time:{value:0},night:{value:0},sun:{value:LOOK.sun},debug:{value:0}};
 const seaMaterial=new T.ShaderMaterial({uniforms,vertexShader:`varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,fragmentShader:`
  uniform float time;uniform float night;uniform vec3 sun;uniform float debug;varying vec3 world;${noiseGLSL}
  void main(){
   vec2 p=world.xz;vec3 view=normalize(cameraPosition-world);float distanceToCamera=length(cameraPosition-world);
   float shoreDistance=coast(p.x)-p.y;
   float f1=p.x*.28+p.y*.41-time*1.2,f2=p.x*.71-p.y*.16-time*.83,f3=p.x*1.7+p.y*.83-time*2.1;
   float fine=(1.-smoothstep(170.,900.,distanceToCamera))*exp(-fwidth(f3)*fwidth(f3));
   float band1=exp(-fwidth(f1)*fwidth(f1)*.8),band2=exp(-fwidth(f2)*fwidth(f2)*.8);
   vec2 slope=vec2(.055*cos(f1)*band1+.03*cos(f2)*band2+.02*cos(f3)*fine,.07*cos(f1)*band1-.01*cos(f2)*band2+.014*cos(f3)*fine);
   vec3 normal=normalize(vec3(-slope.x,1.,-slope.y)),halfway=normalize(view+sun);
   float fresnel=.035+.965*pow(1.-max(dot(normal,view),0.),5.);
   vec3 deep=vec3(.025,.16,.22),shallow=vec3(.09,.29,.29);vec3 water=mix(shallow,deep,smoothstep(8.,180.,shoreDistance));
   vec3 sky=mix(vec3(.18,.36,.47),vec3(.44,.59,.64),pow(1.-max(view.y,0.),3.));
   vec3 color=mix(water,sky,fresnel*.61);
   float spec=pow(max(dot(normal,halfway),0.),140.)*.65;color+=vec3(1.,.89,.67)*spec;
   float breaker=sin(shoreDistance*.23-time*.8+sin(p.x*.023)*.5),foam=smoothstep(.83,1.,breaker)*(1.-smoothstep(8.,50.,shoreDistance))*smoothstep(-2.,3.,shoreDistance);
   color=mix(color,vec3(.72,.77,.71),foam*.72);
   float haze=1.-exp(-distanceToCamera*.00034);color=mix(color,vec3(.64,.72,.76),haze);
   color=mix(color,color*vec3(.105,.16,.24)+vec3(.006,.012,.025),night);
   if(debug>.5)color=vec3(smoothstep(0.,100.,shoreDistance),foam,fresnel);
   gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const sea=mesh(new T.PlaneGeometry(26000,26000),seaMaterial,root,'有涟漪反射与近岸浪带的海面');sea.rotation.x=-Math.PI/2;sea.position.set(0,-9.15,-6200);sea.castShadow=sea.receiveShadow=false;

 // 天空为固定方位场。云层透光 / 底部遮蔽 / 边缘亮部共用密度；不随镜头平移。
 const skyUniforms={night:{value:0},sun:{value:LOOK.sun},debug:{value:0}};
 const skyMaterial=new T.ShaderMaterial({uniforms:skyUniforms,side:T.BackSide,depthWrite:false,fog:false,vertexShader:'varying vec3 skyDir;void main(){skyDir=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',fragmentShader:`
  uniform float night;uniform vec3 sun;uniform float debug;varying vec3 skyDir;${noiseGLSL}
  float cloudDensity(vec2 p){float macro=terrainField(p*.41+7.);return smoothstep(.41,.73,terrainField(p+vec2(macro*1.5,macro*.6)))*smoothstep(.33,.57,macro);}
  void main(){
   vec3 d=normalize(skyDir);float y=max(d.y,0.),sunDot=max(dot(d,sun),0.);
   vec3 sky=mix(vec3(.69,.78,.82),vec3(.115,.30,.52),pow(y,.42));sky+=vec3(.32,.22,.1)*pow(sunDot,9.)*.28;
   float horizon=exp(-y*14.);sky=mix(sky,vec3(.73,.78,.77),horizon*.54);
   vec2 p=d.xz/max(.095,y+.11)*2.8;
   float density=cloudDensity(p),shadow=cloudDensity(p+vec2(-.23,.30));
   float coverage=density*smoothstep(-.01,.07,d.y)*(1.-smoothstep(.72,.98,y));
   vec3 cloud=mix(vec3(.32,.40,.46),vec3(.98,.99,.95),clamp(.74-shadow*.95+density*.34,0.,1.));
   cloud+=vec3(.12,.11,.085)*smoothstep(.04,.3,density-shadow);
   sky=mix(sky,cloud,coverage*.96);
   float wisps=terrainField(p*.38+42.);sky=mix(sky,vec3(.77,.83,.86),smoothstep(.63,.82,wisps)*.2*smoothstep(.14,.6,y));
   sky+=vec3(1.,.88,.66)*(pow(sunDot,1300.)*1.8+pow(sunDot,70.)*.04);
   vec3 nightSky=mix(vec3(.027,.05,.079),vec3(.004,.012,.032),pow(y,.45));nightSky=mix(nightSky,vec3(.048,.068,.09),coverage*.6);
   vec2 stars=d.xz/max(.15,1.+d.y)*650.;vec2 cell=floor(stars),f=fract(stars)-.5;float star=step(.9972,hash21(cell))*exp(-dot(f,f)*95.)*smoothstep(.05,.3,y)*(1.-coverage);
   nightSky+=vec3(.45,.56,.72)*star*.85;
   sky=mix(sky,nightSky,night);if(debug>.5)sky=vec3(coverage,shadow,horizon);
   gl_FragColor=vec4(sky,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const sky=new T.Mesh(new T.SphereGeometry(1,32,16),skyMaterial);sky.name='海洋性天空_层积云与大气透视';sky.frustumCulled=false;sky.renderOrder=-100;sky.scale.setScalar(7000);scene.add(sky);scene.background=new T.Color(0xa7bbc5);scene.fog=new T.FogExp2(0xb1c3ca,.00038);
 let night=false,visible=true;bulbs.forEach(b=>b.visible=false);
 function setNight(value){night=value;uniforms.night.value=skyUniforms.night.value=value?1:0;scene.fog.color.set(value?0x162a3d:0xb1c3ca);scene.fog.density=value?.0006:.00038;bulbs.forEach(b=>b.visible=value)}
 function update(state,camera){visible=!state.isolate&&state.selected!=='engine';root.visible=visible;sky.position.copy(camera.position);uniforms.time.value=state.flight?state.mission.p*40:0}
 function debug(mode){uniforms.debug.value=skyUniforms.debug.value=mode?1:0}
 root.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position.array;for(const x of a)if(!Number.isFinite(x))stats.invalid++});
 return {root,sky,update,setNight,debug,audit:()=>({...stats,visible,night,coastline:'连续弯曲沙滩',groundMaterial:'世界米制草地/沙土/施工缝',sky:'程序化层积云与海洋性薄雾',shadow:'定向日光阴影',facilities:'中国滨海发射场教学示意',seaLevel:-9.15,offline:true})};
}
