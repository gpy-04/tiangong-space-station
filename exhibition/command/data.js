// 单位：米；Y 轴向上。公开指标与教学布局分开，内部尺寸不作为工程数据。
export const SPEC={height:92.5,diameter:5,boosters:2,stages:3,lunarCapacity:27,coreEngines:7,boosterEngines:7,boosterX:5.25,boosterTop:45};
export const SECTIONS=[
 {id:'overview',name:'整箭总览',tag:'载人登月运载火箭',title:'从地球，走向月球。',desc:'长征十号面向我国载人登月任务研制。两个助推器与三级芯级协同工作，将载荷送入地月转移轨道。',facts:[['约 92.5 米','飞船状态全长'],['5 米','芯级直径'],['≥ 27 吨','地月转移轨道运力']],principle:'火箭携带燃料和氧化剂，不依赖外界空气。发动机把推进剂的化学能转为高速燃气的动能，通过反作用力推动箭体。',point:[0,47,0]},
 {id:'payload',name:'载荷与逃逸塔',tag:'乘员安全 · 任务载荷',title:'把任务送上去，把安全放在前面。',desc:'顶部载荷区用于承载任务航天器。图中采用带逃逸塔的飞船状态示意；逃逸系统在特定应急情形下将乘员舱带离危险箭体。',facts:[['顶部布置','任务航天器'],['应急分离','逃逸系统'],['按任务配置','飞船 / 月面着陆器']],principle:'逃逸塔属于载人飞船的安全系统。正常飞行时按程序抛离；不同任务的载荷外形与顶部构型会发生变化。',point:[0,83,0]},
 {id:'third',name:'芯三级',tag:'上面级 · 任务能量',title:'最后一棒，瞄准月球方向。',desc:'芯三级接续前级提供速度增量。氢氧推进剂具有较高的比冲，适合高空与真空阶段工作；具体任务的点火安排由飞行程序确定。',facts:[['液氢 / 液氧','推进剂示意'],['高比冲','高空推进'],['接续加速','逐级交班']],principle:'级间分离后，剩余箭体质量降低。发动机继续喷出燃气，使上部组合体获得新的速度增量。',point:[0,69.8,0]},
 {id:'second',name:'芯二级',tag:'接力推进 · 高空飞行',title:'抛下空级，继续向上。',desc:'芯二级在芯一级完成工作并分离后接续推进。图中的贮箱、输送管路与发动机用于说明液体火箭的系统关系。',facts:[['液氧 / 煤油','推进剂示意'],['级间连接','传递轴向载荷'],['独立工作','推进与控制']],principle:'分级的意义在于抛掉已经耗尽推进剂的结构，减少后续加速时需要携带的质量，提高整箭运载效率。',point:[0,52,0]},
 {id:'core',name:'芯一级',tag:'主动力 · 中央承力',title:'起飞时刻的中央支柱。',desc:'芯一级与两个助推器共同提供起飞推力。底部以七台液氧煤油发动机的集束布局示意，箭体内部设推进剂贮箱与输送系统。',facts:[['7 台','一级发动机'],['液氧 / 煤油','推进剂'],['5 米','芯级直径']],principle:'燃料与氧化剂分别储存，经输送系统进入发动机。喷管将高温高压燃气膨胀加速，推力经承力结构传至箭体。',point:[0,24,0]},
 {id:'boosters',name:'双助推器',tag:'并联助推 · 起飞推力',title:'两侧并肩，托起起飞第一程。',desc:'两枚助推器并联在芯级两侧，每枚以七台液氧煤油发动机的布局示意。它们在初段增加推力，工作结束后与芯级分离。',facts:[['2 枚','并联助推器'],['7 台 / 枚','发动机'],['用后分离','降低后续质量']],principle:'助推器通过捆绑连接将推力传给芯级。分离时先解除连接并建立相对运动，让其向远离芯级的方向退出。',point:[5.25,25,0]},
 {id:'engine',name:'发动机集群',tag:'液氧煤油 · 动力转换',title:'推力，来自向后的高速喷流。',desc:'芯一级及两个助推器的底部共展示二十一台发动机。燃烧室、喷管、供给管路与支撑结构均可近距离观察。',facts:[['21 台','起飞发动机总数'],['燃烧室 → 喷管','能量转换'],['示意剖面','内部细节非工程图']],principle:'推力可写为 F = ṁ·vₑ + (pₑ − pₐ)·Aₑ。喷流质量流量与排气速度越大，通常可获得越大的推力；喷口压差也会产生贡献。',point:[0,2.5,0]}
];
export const FLIGHT={duration:40,liftOff:.12,boosterSeparation:.5,coreSeparation:.69,secondSeparation:.84};
export const TIMELINE={duration:54,fps:60,beats:{overview:0,explode:6,cutaway:13,engine:20,flight:26,separate:39,upper:48,finish:52}};
export const smooth=(a,b,x)=>{let u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
// 分离后用世界坐标独立弹道，不能继续跟随主箭爬升。重力、时间为压缩演示。
export function fallingStage(p,start,localY=0,side=0){
 const at=q=>{const m=mission(q),a=-m.tilt,x=side*SPEC.boosterX;return {x:x*Math.cos(a)-localY*Math.sin(a),y:m.rise+x*Math.sin(a)+localY*Math.cos(a),tilt:m.tilt}};
 const s=at(start),h=.00001,prev=at(start-h),next=at(start+h),elapsed=Math.max(0,(p-start)*FLIGHT.duration),vx=(next.x-prev.x)/(2*h*FLIGHT.duration)+side*5,vy=(next.y-prev.y)/(2*h*FLIGHT.duration)-2;
 return {x:s.x+vx*elapsed,y:s.y+vy*elapsed-21*elapsed*elapsed,angle:-s.tilt+(side?-.17*side:.12)*elapsed,elapsed,velocityY:vy-42*elapsed};
}
// 这是用于解释顺序的归一化动画：时间、轨迹、液位不代表实际飞行遥测。
export function mission(p){
 p=clamp(p);
 const stage=p<.1?'待发准备':p<FLIGHT.liftOff?'发动机点火':p<FLIGHT.boosterSeparation?'持续爬升 · 尚未分离':p<.62?'助推器分离':p<FLIGHT.coreSeparation?'芯一级继续推进':p<.79?'芯一级分离':p<FLIGHT.secondSeparation?'芯二级继续推进':p<.94?'芯二级分离':'芯三级接续';
 // 连续加速的教学轨迹，不在塔架旁停止爬升。空间位移不代表真实飞行高度。
 const ascent=clamp((p-FLIGHT.liftOff)/(1-FLIGHT.liftOff));
 const rise=2400*ascent*ascent+900*ascent*ascent*ascent;
 return {p,stage,ascent,rise,
  ignite:smooth(.1,.14,p)*(1-smooth(.67,FLIGHT.coreSeparation,p)),
  boosterBurn:smooth(.1,.14,p)*(1-smooth(.48,FLIGHT.boosterSeparation,p)),
  secondBurn:smooth(.7,.715,p)*(1-smooth(.82,FLIGHT.secondSeparation,p)),
  upperBurn:smooth(.94,.96,p),
  // 同时满足演示距离与时间条件；修改轨迹时也不会在平台旁分离。
  boostSep:rise>=500?smooth(FLIGHT.boosterSeparation,.62,p):0,
  coreSep:rise>=1100?smooth(FLIGHT.coreSeparation,.79,p):0,
  secondSep:rise>=1900?smooth(FLIGHT.secondSeparation,.93,p):0,
  tilt:smooth(.28,.95,p)*.16,fuel:1-smooth(.14,.69,p)};
}
export function tour(t){
 const b=TIMELINE.beats;
 if(t<b.explode)return {section:'overview',explosion:0,cut:false,flight:false,p:0,orbit:.2*Math.sin(t*.25),chapter:'01 · 整箭构型'};
 if(t<b.cutaway)return {section:'overview',explosion:smooth(6,9,t)*.85,cut:false,flight:false,p:0,orbit:.12,chapter:'02 · 分级与拆解'};
 if(t<b.engine)return {section:'core',explosion:.28,cut:true,flight:false,p:0,orbit:0,chapter:'03 · 贮箱与推进剂'};
 if(t<b.flight)return {section:'engine',explosion:0,cut:false,flight:false,p:0,orbit:.1,chapter:'04 · 发动机与推力'};
 return {section:'overview',explosion:0,cut:false,flight:true,p:clamp((t-b.flight)/(b.finish-b.flight)),orbit:0,chapter:'05 · 发射与分级'};
}
export const SOURCES=[
 ['航天返回与遥感｜李颐黎：“神舟号”载人飞船总体方案设计技术的发展（2022，图6、8、9）','https://www.spacejournal.cn/en/article/pdf/preview/10.3969/j.issn.1009-8518.2022.05.001.pdf'],
 ['中国载人航天｜神舟舱内公开照片（座椅、内衬、设备与软管参考）','https://en.cmse.gov.cn/multimedia/images/201509/W020200326463044509457.jpg'],
 ['中国载人航天 / 中国空间技术研究院：专家详解新飞船，你想知道的都在这里！','https://www.cmse.gov.cn/kpjy/htzs/xtfc/202005/t20200518_46608.html'],
 ['中国数字科技馆｜重型火箭的辉煌征程（长征十号结构与动力）','https://www.cdstm.cn/subjects/csssieb/zrkp/htdg/art/2025/art_5ceaa29a9a444963bb5ba22a631f2125.html'],
 ['中国航天科技集团｜长征十号系列火箭首次系留点火试验圆满成功（含公开模型照片）','https://www.spacechina.com/n25/n2014789/n2414549/c4403161/content.html'],
 ['中国载人航天工程办公室｜长征十号一子级火箭动力系统试车','https://statistics.cmse.gov.cn/xwzx/202406/t20240614_55566.html']
];
// 面向孩子的主界面：术语在句中解释，公式只放到“原理图”中。
const KIDS={
 overview:['认识中国的登月大火箭。','长征十号像一位大力士，要把飞船送向月球。中间有三级火箭，两侧还有两个帮忙起飞的助推器。','火箭带着燃料和氧化剂出发。燃气从底部高速向后喷，火箭就得到向前的推力。在没有空气的太空中，它也能工作。'],
 payload:['最上面，坐着谁？','顶部是任务航天器的位置。这一版展示带逃逸塔的载人飞船构型，飞船会搭载航天员执行任务。','细长的逃逸塔像一位安全卫士。起飞的特定阶段如果出现紧急情况，它能帮助乘员舱快速离开危险的火箭。'],
 third:['最后一棒，继续加速。','芯三级就是中间火箭的第三棒。前面的级段完成任务后，它继续为上面的航天器加速。','上一级接棒后，不再带着下面已经用完的空壳，所以更轻。三级使用的液氢、液氧，是低温液体推进剂。'],
 second:['接过第一棒，继续飞。','芯二级位于芯一级上方。第一级完成任务并分离后，第二级接着工作，把上面的部分继续向前推。','为什么不把空壳一直带着？就像走路时放下用完的重背包，火箭放下已完成工作的级段，后面的飞行会更轻松。'],
 core:['中间的大力士。','芯一级是中间最下面的一大段。它的底部有七台发动机，起飞时与两侧助推器一起出力。','点“看里面”，蓝色的是氧化剂贮箱，金色的是燃料贮箱。两种液体分别存放，送到发动机里燃烧，再从喷管喷出。颜色只用于帮助辨认。'],
 boosters:['两位帮忙起飞的伙伴。','火箭两边的两枚助推器，像一对搭档。每枚底部有七台发动机，起飞时一起帮忙。','助推器完成任务后会与中间的火箭分开。点下面的“助推器分离”，看它们怎样离开，让后面的火箭轻装前进。'],
 engine:['看看火箭的“大嗓门”。','底部这些像喇叭的开口叫喷管。这里展示二十一台起飞发动机：中间七台，两边各七台。拖动模型，就能从下面看清它们。','发动机里，燃料和氧化剂燃烧，产生高温高压燃气。喷管让燃气加速向后喷，反作用力推动火箭向前。']
};
SECTIONS.forEach(s=>{[s.title,s.desc,s.principle]=KIDS[s.id]});
