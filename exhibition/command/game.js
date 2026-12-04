import * as T from 'three';
import {makeRocket} from './model.js';
import {makeStage} from './stage.js';
import {mission,FLIGHT,clamp} from './data.js';
import {makeCommandRoom} from './command-room.js';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const steps=[
 {id:'inspect',name:'检查火箭',hint:'箭体与发动机'},
 {id:'arms',name:'撤离工作臂',hint:'清空塔架'},
 {id:'link',name:'测控联检',hint:'核对岗位回报'},
 {id:'anomaly',name:'异常复核',hint:'判断再放行'},
 {id:'launch',name:'最终放行',hint:'点火升空'}
];
const state={step:0,inspect:false,arms:false,link:false,anomaly:false,held:false,flight:false,p:0,commandArms:0,explosion:0,cut:false,selected:'overview',night:true,view:'wide',sound:false,completed:false,active:true,checks:[],inspected:false,linkValue:18,signalStable:0,linkChecks:[],clearances:[],evidence:false,released:false,attempt:0,decision:'',mistakes:0,elapsed:0,events:[],separation:false};
let stage,rocket,antenna,linkBeam,linkTarget,antennaDish,room,raf,last=performance.now(),anim=null,holdAt=0,holdTimer=0,noticeTimer=0,frameNumber=0,cardImage='',replaying=false,launchShot='track',lastFlightEvent='',visible=true,seatView=true,freeView=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const inspectPoints=[{id:'payload',label:'载荷与逃逸塔',p:[2,84,3]},{id:'core',label:'芯级连接与贮箱',p:[2.6,39,3]},{id:'boosters',label:'对称助推器',p:[7.5,24,2]}];
const linkPosts=[{id:'telemetry',label:'遥测岗位',report:'遥测岗位报告：射前遥测检查正常，数据接收连续。'},{id:'tracking',label:'跟踪岗位',report:'跟踪岗位报告：跟踪设备自检完成，任务参数已装订。'},{id:'communication',label:'通信岗位',report:'通信岗位报告：指挥话音清晰，时统校核完成。'}];
const clearancePosts=[{id:'weather',label:'气象条件',report:'气象岗位报告：本次教学任务的气象条件满足放行要求。'},{id:'crew',label:'人员撤离',report:'勤务岗位报告：发射区工作人员已撤离，人数复核完成。'},{id:'range',label:'安全警戒',report:'安全岗位报告：发射区警戒完成，相关航区已落实管制。'}];
const SHOTS={wide:{target:[-4,44,0],offset:[84,28,234],width:38},engine:{target:[0,7,0],offset:[27,2,52],width:20},tower:{target:[-9,48,-3],offset:[34,12,112],width:22},link:{target:[42,8,35],offset:[31,19,50],width:23},anomaly:{target:[-8,48,-4],offset:[16,6,30],width:12},track:{target:[0,43,0],offset:[105,22,280],follow:true,width:35}};
const cloneState=()=>JSON.parse(JSON.stringify({...state,cg:anim?.kind||null,holding:!!holdAt}));
const labels=document.createElement('div');labels.id='labels';labels.hidden=true;document.body.append(labels);
const uiShim={ui:document, $:sel=>sel==='#labels'?labels:document.querySelector(sel)};

function note(text){const n=$('#notice');n.textContent=text;n.classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.classList.remove('show'),2600)}
function log(text,type=''){state.events.push({text,type,time:state.elapsed});const li=document.createElement('li');li.className=type;li.innerHTML=`${text}<small>任务 +${String(Math.floor(state.elapsed/60)).padStart(2,'0')}:${String(Math.floor(state.elapsed%60)).padStart(2,'0')}</small>`;$('#log').prepend(li);$('#record-count').textContent=String($('#log').children.length).padStart(2,'0')}
function pulse(kind='normal'){if(!state.sound)return;initAudio();try{const a=audioContext;if(!a)return;const o=a.createOscillator(),g=a.createGain();o.type=kind==='alert'?'triangle':'sine';o.frequency.value=kind==='alert'?260:kind==='success'?720:state.flight?98:520;g.gain.setValueAtTime(.0001,a.currentTime);g.gain.exponentialRampToValueAtTime(.06,a.currentTime+.02);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+.22);o.connect(g).connect(a.destination);o.onended=()=>{o.disconnect();g.disconnect()};o.start();o.stop(a.currentTime+.24)}catch{}}
function setStep(n){state.step=n;renderSteps();renderTask();renderTelemetry()}
function renderSteps(){
 $('#completion').textContent=`${[state.inspect,state.arms,state.link,state.anomaly,state.completed].filter(Boolean).length} / 5`;
 $('#steps').innerHTML=steps.map((s,i)=>`<button data-step="${i}" class="${i===state.step?'active ':''}${[state.inspect,state.arms,state.link,state.anomaly,state.completed][i]?'done':''}" ${i!==state.step||state.flight||state.completed?'disabled':''}><span>${[state.inspect,state.arms,state.link,state.anomaly,state.completed][i]?'✓':'0'+(i+1)}</span><strong>${s.name}</strong><small>${[state.inspect,state.arms,state.link,state.anomaly,state.completed][i]?'已完成':s.hint}</small></button>`).join('');
 $$('#steps button').forEach(b=>b.onclick=()=>{if(anim||state.flight||state.completed)return;renderTask();if(state.step===0)$('#do-inspect')?.click();if(state.step===1)$('#do-arms')?.click();if(state.step===2)document.querySelector('[data-link-post]:not(:disabled)')?.click();if(state.step===3)$('#inspect-anomaly')?.click()});
}
function renderTelemetry(){
 $('#t-inspect').textContent=state.inspect?'已确认':'未确认';$('#t-inspect').style.color=state.inspect?'var(--green)':'var(--cyan)';
 $('#t-arms').textContent=state.commandArms>=.999?'撤离完成':state.commandArms>0?'撤离 '+Math.round(state.commandArms*100)+'%':'连接位';$('#t-arms').style.color=state.commandArms>=.999?'var(--green)':'var(--gold)';
 $('#t-link').textContent=state.link?'稳定 100%':'未连接';$('#t-link').style.color=state.link?'var(--green)':'var(--cyan)';
 $('#t-go').textContent=state.released?'已放行':state.anomaly?'待确认':'锁定';$('#t-go').style.color=state.released?'var(--green)':'var(--gold)';
}
function setCaption(kicker,title,caption){$('#cg-kicker').textContent=kicker;$('#cg-title').textContent=title;$('#cg-caption').textContent=caption}
function renderTask(){
 const t=$('#task');const n=state.step;
 $('#phase-label').textContent=n===4?'发射许可':`阶段 ${String(n+1).padStart(2,'0')} / 05`;
 $('#phase-status').textContent=state.completed?'任务完成':state.flight?'飞行中':n<4?'准备中':'等待放行';
 if(n===0)t.innerHTML=state.inspected?`<h2>把三处关键结构确认好。</h2><p>点击画面中的标记，或在下方选择部位。每次观察都会定位模型并显示结构说明。</p><div class="checklist">${inspectPoints.map(x=>`<button data-check="${x.id}" class="${state.checks.includes(x.id)?'checked':''}">${x.label}<span>${state.checks.includes(x.id)?'✓':'观察 ↗'}</span></button>`).join('')}</div><button id="confirm-inspect" class="primary" ${state.checks.length<3?'disabled':''}>确认三项检查 · 进入撤臂</button>`:`<h2>先确认整箭状态。</h2><p>沿箭体扫过载荷、芯级和助推器，再亲自确认三处结构。</p><div class="evidence">你的第一条指令：启动整箭巡视。镜头结束后，由你完成检查签认。</div><button class="primary" id="do-inspect">开始检查</button>`;
 else if(n===1)t.innerHTML=`<h2>清空塔架工作区。</h2><p>向勤务岗位下达撤离指令，观察工作臂回转。位置回传与现场影像都确认到位后，才能继续。</p><div class="evidence">核对三层工作臂的位置；指挥台状态灯与撤离结果同步。</div><button class="primary" id="do-arms">执行撤离</button>`;
 else if(n===2)t.innerHTML=`<h2>听取测控岗位回报。</h2><p>分别发起遥测、跟踪和通信检查。天线由岗位设备控制，你负责核对三项回报并确认联检。</p><div class="checklist">${linkPosts.map(x=>`<button data-link-post="${x.id}" class="${state.linkChecks.includes(x.id)?'checked':''}" ${state.linkChecks.includes(x.id)?'disabled':''}>${x.label}<span>${state.linkChecks.includes(x.id)?'正常 ✓':'请求检查'}</span></button>`).join('')}</div><div class="signal-meter"><i id="signal-fill"></i></div><p id="signal-status">等待岗位回报。画面连线仅表示链路关系。</p><button class="primary" id="do-link" ${state.linkChecks.length===3?'':'disabled'}>确认测控联检</button>`;
 else if(n===3)t.innerHTML=`<h2>警报：工作臂回传异常。</h2><p>主限位信号中断。${state.held?'倒计时已保持，安全窗口锁定。':'请先保持倒计时，再核查现场。'}</p><div class="evidence warning" id="anomaly-evidence">${state.evidence?evidenceText():'待取证：连接处影像、备用限位和三层工作臂位置。'}</div><div class="checklist"><button id="hold-countdown" class="${state.held?'checked':''}" ${state.held?'disabled':''}>保持倒计时 <span>${state.held?'✓':'先执行'}</span></button><button id="inspect-anomaly" ${!state.held?'disabled':''}>核查现场与备用信号 <span>↗</span></button></div>${state.evidence?`<div class="task-actions"><button id="verify-resume">申请技术复核 · 恢复正常回传</button><button id="retry-arms">工作臂未到位，重新撤离</button></div>`:''}`;
 else if(n===4)t.innerHTML=state.completed?`<h2>发射任务完成。</h2><p>你亲自完成了准备、安全判断与最终放行。任务记录已保存到本机。</p><button class="primary" id="view-result">查看任务纪念卡</button><button class="quiet" id="replay-inline">回看发射</button>`:state.flight?`<h2>自动飞行程序接管。</h2><p>切换视角观察上升与自动分级。分离发生后，请确认两枚助推器均已离开芯级。</p><div class="evidence" id="flight-evidence">飞行监控：${state.separation?'双助推器分离已确认。':state.p>=.62?'图像显示分离完成，等待你的核对。':'等待自动助推器分离。'}</div><button id="confirm-separation" class="primary" ${state.p<.62||state.separation?'disabled':''}>${state.separation?'分离确认 ✓':'核对双助推器已分离'}</button><button id="pause-flight" class="quiet">${state.flightPaused?'继续教学演示':'暂停教学演示'}</button>`:`<h2>轮到你最终放行。</h2><p>先收齐气象、人员撤离与安全警戒回报，再按住按钮 1.5 秒。鼠标、触屏或聚焦后按住空格均可操作；松开过早会回到待命。</p><div class="evidence">箭体检查 ✓　工作臂撤离 ✓<br>测控联检 ✓　故障排除 ✓</div><div class="checklist">${clearancePosts.map(x=>`<button data-clearance="${x.id}" class="${state.clearances.includes(x.id)?'checked':''}" ${state.clearances.includes(x.id)?'disabled':''}>${x.label}<span>${state.clearances.includes(x.id)?'已确认 ✓':'请求回报'}</span></button>`).join('')}</div><button class="primary" id="hold-launch" ${canLaunch()?'':'disabled'}><span>按住放行 · 启动点火</span></button>`;
 bindTask();
}
function bindTask(){
 $('#do-inspect')?.addEventListener('click',()=>runCG('inspect',6,()=>{state.inspected=true;state.explosion=0;setView('wide');renderTask();renderHotspots();setCaption('现场检查','三处结构，等你亲自确认。','点击模型标记或右侧部位，查看相应结构。')}));
 $$('[data-check]').forEach(b=>b.onclick=()=>inspectPart(b.dataset.check));
 $('#confirm-inspect')?.addEventListener('click',()=>{if(state.checks.length!==3||anim)return;state.inspect=true;state.cut=false;state.selected='overview';log('三处结构检查签认 · 整箭连接确认');setStep(1);renderHotspots();setView('wide')});
 $('#do-arms')?.addEventListener('click',()=>runCG('arms',6,()=>{state.arms=true;state.commandArms=1;log('三层工作臂撤离 · 通道清空');setStep(2);setView('link');setCaption('测控准备','请求各测控岗位完成联检。','收齐遥测、跟踪和通信回报，再确认联检。')}));
 $$('[data-link-post]').forEach(b=>b.onclick=()=>{const post=linkPosts.find(x=>x.id===b.dataset.linkPost);if(!post||anim||state.linkChecks.includes(post.id))return;setCaption('测控联检',post.label+'正在检查。','设备由岗位控制；等待检查结果，再确认状态。');runCG('link',2.8,()=>{state.linkChecks.push(post.id);log(post.report);renderTask();setCaption('岗位回报',post.label+'报告正常。','继续收齐三项回报，再签认测控联检。')})});
 $('#do-link')?.addEventListener('click',()=>{if(state.linkChecks.length!==3||anim)return;state.link=true;log('遥测、跟踪、通信岗位联检确认');setStep(3);setCaption('指挥告警','主限位信号异常。','先保持，再核查现场和备用回传。');pulse('alert')});
 $$('[data-clearance]').forEach(b=>b.onclick=()=>{const post=clearancePosts.find(x=>x.id===b.dataset.clearance);if(!post||anim||state.clearances.includes(post.id))return;runCG('clearance',2,()=>{state.clearances.push(post.id);log(post.report);renderTask();setCaption('放行条件',post.label+'已确认。','气象、人员与警戒条件齐全，才允许进入最终倒计时。')});setCaption('请求岗位确认',post.label,'等待责任岗位回报，不以画面观察代替确认。')});
 $('#hold-countdown')?.addEventListener('click',()=>{if(state.held||anim)return;state.held=true;log('主动保持倒计时 · 进入安全复核');if(state.attempt%2===1)state.commandArms=.58;setView('anomaly');renderTask();renderTelemetry();pulse()});
 $('#inspect-anomaly')?.addEventListener('click',()=>{if(!state.held)return;runCG('anomaly',4,()=>{state.evidence=true;log('取得现场影像与备用限位证据');renderTask();setCaption('异常复核',state.attempt%2?'工作臂没有完全到位。':'工作臂已撤离，备用回传正常。','根据影像和回传，选择对应处置。')})});
 $('#verify-resume')?.addEventListener('click',()=>resolveAnomaly('backup'));
 $('#retry-arms')?.addEventListener('click',()=>resolveAnomaly('retry'));
 const launch=$('#hold-launch');if(launch){launch.addEventListener('pointerdown',startHold);['pointerup','pointercancel','pointerleave','lostpointercapture','blur'].forEach(e=>launch.addEventListener(e,endHold));launch.addEventListener('keydown',e=>{if((e.code==='Space'||e.code==='Enter')&&!e.repeat)startHold(e)});launch.addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='Enter')endHold()});launch.addEventListener('click',e=>e.preventDefault())}
 $('#confirm-separation')?.addEventListener('click',()=>{if(state.p<.62||state.separation)return;state.separation=true;log('图像与信号一致 · 双助推器分离确认');pulse();renderTask();if(state.p>=1)finishMission()});
 $('#pause-flight')?.addEventListener('click',()=>{state.flightPaused=!state.flightPaused;renderTask()});
 $('#view-result')?.addEventListener('click',()=>$('#result-dialog').showModal());$('#replay-inline')?.addEventListener('click',replay);
}
function evidenceText(){return state.attempt%2?'影像：工作臂停在回转途中。备用限位：未到位（橙色）。结论需要你判断。':'影像：三层工作臂均已撤离。备用限位：到位（绿色）。主通道回传仍中断。'}
function resolveAnomaly(choice){
 if(!state.evidence||anim)return;const correct=state.attempt%2?'retry':'backup';
 if(choice!==correct){state.mistakes++;note(correct==='retry'?'备用限位未到位，继续放行被安全条件拦截。请重新撤离。':'工作臂位置正常，主回传异常仍未排除。请请求岗位技术复核。');pulse('alert');return}
 state.decision=choice;const from=state.commandArms;
 runCG(choice==='retry'?'retry':'clear',4,()=>{state.commandArms=1;state.anomaly=true;state.held=false;log(choice==='retry'?'重新撤离完成 · 影像与主备限位复核正常':'技术岗位排除回传故障 · 联锁复核正常');setStep(4);setView('wide');setCaption('最终许可','设备复核通过，收齐最后三项回报。','核对气象、人员撤离和安全警戒，再下达最终放行指令。')},{from});
}
function inspectPart(id){if(anim||!state.inspected||state.step!==0)return;const point=inspectPoints.find(x=>x.id===id);if(!point)return;const shots={payload:{target:[0,83,0],offset:[16,6,40],width:10},core:{target:[0,37,0],offset:[24,5,70],width:20},boosters:{target:[0,22,0],offset:[25,3,75],width:22}};
 runCG('part',3,()=>{if(!state.checks.includes(id)){state.checks.push(id);log(point.label+' · 观察确认')}state.cut=false;state.selected='overview';renderTask();renderHotspots();setView('wide')},{shot:shots[id]});
 setCaption('结构核查',point.label,{payload:'顶部载荷与逃逸塔用于任务承载和特定阶段安全保护。',core:'芯级连接传递载荷；剖面用两种颜色区分燃料与氧化剂贮箱。',boosters:'两枚侧置助推器与芯一级共同提供起飞推力，任务完成后自动分离。'}[id]);state.cut=id==='core';
}
function startHold(e){e.preventDefault();if(holdAt||state.flight||state.completed||state.step!==4||!canLaunch()||anim||!visible)return;holdAt=performance.now();holdTimer=requestAnimationFrame(updateHold);pulse()}
function updateHold(){const b=$('#hold-launch');if(!b||!holdAt||!visible){endHold();return}const f=clamp((performance.now()-holdAt)/1500);b.style.setProperty('--hold',`${f*100}%`);b.querySelector('span').textContent=f<1?`确认放行 ${Math.round(f*100)}%`:'放行确认';if(f>=1){holdAt=0;startLaunch();return}holdTimer=requestAnimationFrame(updateHold)}
function endHold(){cancelAnimationFrame(holdTimer);holdAt=0;const b=$('#hold-launch');if(b){b.style.setProperty('--hold','0%');b.querySelector('span').textContent='按住放行 · 启动点火'}}
function canLaunch(){return state.inspect&&state.arms&&state.link&&state.anomaly&&state.commandArms>=.999&&state.clearances.length===3}
function runCG(kind,duration,done,extra={}){if(anim||state.flight||state.completed)return;endHold();anim={kind,elapsed:0,duration:reduced?Math.min(duration,1.6):duration,done,...extra};$('#skip-cg').hidden=false;$('.scene').classList.toggle('cinematic',!['link','clearance'].includes(kind));$('#task').inert=true;stage.controls.enabled=false;stage.reset();renderHotspots();pulse()}
function finishCG(){const a=anim;if(!a)return;if(a.kind==='arms'||a.kind==='retry')state.commandArms=1;anim=null;$('#task').inert=false;$('#skip-cg').hidden=true;$('.scene').classList.remove('cinematic');$('#cg-progress').style.width='100%';stage.controls.enabled=!seatView;a.done?.();renderTelemetry();renderHotspots();pulse()}
function startLaunch(){if(!canLaunch()||state.flight||state.completed)return;endHold();state.flight=true;state.released=true;state.p=0;state.flightPaused=false;state.separation=false;state.separationNotified=false;state.countdown=10;launchShot='track';log('最终放行确认 · 十秒教学倒计时启动','launch');setCaption('最终放行','各系统就绪，进入点火序列。','保持按钮可安全取消本次倒计时，返回最终确认。');renderTask();$('#task').innerHTML='<h2>倒计时已启动。</h2><p>十秒后自动点火。火箭依次完成点火、离塔与自动分级。</p><div class="evidence">动力就绪 ✓　测控就绪 ✓<br>塔架清空 ✓　安全许可 ✓</div><button id="cancel-countdown" class="primary">保持倒计时 · 返回最终确认</button>';$('#cancel-countdown').onclick=()=>{if(state.countdown<=0)return;state.flight=false;state.released=false;state.countdown=0;state.p=0;$('#countdown-display').hidden=true;log('安全保持 · 取消本次点火序列');renderTask();setView('wide')};renderSteps();setView('wide');pulse()}
function reset(){
 endHold();Object.assign(state,{step:0,inspect:false,arms:false,link:false,anomaly:false,held:false,flight:false,p:0,commandArms:0,explosion:0,cut:false,selected:'overview',completed:false,checks:[],inspected:false,linkValue:18,signalStable:0,linkChecks:[],clearances:[],evidence:false,released:false,decision:'',mistakes:0,elapsed:0,events:[],separation:false,separationNotified:false,flightPaused:false,countdown:0});
 anim=null;replaying=false;cardImage='';lastFlightEvent='';$('#task').inert=false;$('#skip-cg').hidden=true;$('#cg-progress').style.width='0%';$('.scene').classList.remove('cinematic');$('#log').innerHTML='';$('#record-count').textContent='00';$('#countdown-display').hidden=true;$('#mission-id').textContent=`任务 010-${String(state.attempt+1).padStart(2,'0')}`;setCaption('长征十号 / 任务准备','这一次，由你下达指令。','检查整箭、清空塔架、接通测控，让火箭奔向星河。');renderSteps();renderTask();renderTelemetry();renderHotspots();setSeat(true,false);setView('wide');last=performance.now();
}
function finishMission(){
 if(state.completed&&!replaying)return;if(replaying){replaying=false;state.completed=true;state.flight=false;state.p=1;renderTask();$('#result-dialog').showModal();return}
 state.completed=true;state.flight=false;state.p=1;state.step=4;$('#countdown-display').hidden=true;log('自动分级与观测确认完成 · 教学任务成功');renderSteps();renderTask();renderTelemetry();if(!cardImage)cardImage=stage.renderer.domElement.toDataURL('image/jpeg',.9);$('#result-image').src=cardImage;
 let saved={missions:0,medals:[]};try{saved=JSON.parse(localStorage.getItem('cz10-command')||'null')||saved}catch{}saved.missions=(saved.missions||0)+1;const medals=['首次点火','稳健指挥',...(state.mistakes===0?['明察秋毫']:['从容处置'])];saved.medals=[...new Set([...(saved.medals||[]),...medals])];try{localStorage.setItem('cz10-command',JSON.stringify(saved))}catch{}
 $('#result-summary').textContent=`本局四项准备全部通过，双助推器分离已确认。累计完成 ${saved.missions} 次任务，点亮 ${saved.medals.length} 枚成就。`;
 $('#medals').innerHTML=medals.map(x=>`<span>✦ ${x}</span>`).join('');const contributions=['确认载荷、芯级与对称助推器的结构关系','清空三层工作臂，为起飞留出通道','核对遥测、跟踪与通信岗位的联检回报',state.decision==='retry'?'识别工作臂未到位，重新撤离后才放行':'识别主回传异常，请求排障并复核联锁恢复','最终放行并确认自动助推器分离'];$('#contributions').innerHTML=contributions.map(x=>`<li>✓ ${x}</li>`).join('');setCaption('任务完成','你的指令，送它奔向星河。','准备、安全判断、最终放行，每一步都有你的贡献。');pulse('success');$('#result-dialog').showModal();
}
function renderHotspots(){
 const root=$('#hotspots');root.innerHTML='';if(state.step!==0||!state.inspected||anim||seatView)return;
 for(const x of inspectPoints){const b=document.createElement('button');b.className='hotspot'+(state.checks.includes(x.id)?' done':'');b.dataset.point=x.id;b.textContent=x.label;b.onclick=()=>inspectPart(x.id);root.append(b)}
}
const projection=new T.Vector3();
function updateHotspots(){for(const x of inspectPoints){const b=$(`[data-point="${x.id}"]`);if(!b)continue;projection.fromArray(x.p).applyMatrix4(rocket.root.matrixWorld).project(stage.camera);const w=$('#viewport').clientWidth,h=$('#viewport').clientHeight;b.style.left=`${clamp(projection.x*.5+.5,.17,.8)*w}px`;b.style.top=`${clamp(-projection.y*.5+.5,.13,.68)*h}px`;b.hidden=projection.z>1||seatView}}
function buildAntenna(){
 const root=new T.Group();root.position.set(42,-7.5,35);root.name='教学测控天线';stage.scene.add(root);antenna=root;
 const metal=new T.MeshStandardMaterial({color:0xa8bec9,metalness:.65,roughness:.46}),dark=new T.MeshStandardMaterial({color:0x29434e,metalness:.4,roughness:.6});
 const base=new T.Mesh(new T.CylinderGeometry(3.7,4.8,1,40),dark);root.add(base);const stem=new T.Mesh(new T.CylinderGeometry(.85,1.7,9,24),metal);stem.position.y=5;root.add(stem);
 const turn=new T.Group();turn.position.y=10;root.add(turn);antennaDish=turn;
 const bowl=new T.Mesh(new T.SphereGeometry(5,40,20,0,Math.PI*2,0,.85),new T.MeshStandardMaterial({color:0xd3dfe1,metalness:.55,roughness:.48,side:T.DoubleSide}));bowl.rotation.z=Math.PI/2;bowl.rotation.y=.3;turn.add(bowl);
 const rim=new T.Mesh(new T.TorusGeometry(3.76,.07,8,64),metal);rim.rotation.y=Math.PI/2;rim.position.x=-3.3;turn.add(rim);
 for(let i=0;i<3;i++){const a=i*Math.PI*2/3,points=[new T.Vector3(-3.3,3.7*Math.cos(a),3.7*Math.sin(a)),new T.Vector3(-6,0,0)];turn.add(new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0x97b7c5})))}
 const bulb=new T.Mesh(new T.SphereGeometry(.22,16,12),new T.MeshBasicMaterial({color:0xf2b875}));bulb.position.x=-6;turn.add(bulb);
 linkBeam=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(42,3,35),new T.Vector3(0,66,0)]),new T.LineDashedMaterial({color:0xefaf6e,transparent:true,opacity:.6,dashSize:2,gapSize:1.3}));linkBeam.computeLineDistances();stage.scene.add(linkBeam);
 linkTarget=new T.Mesh(new T.TorusGeometry(3,.09,8,64),new T.MeshBasicMaterial({color:0x7cc9db,transparent:true,opacity:.6}));linkTarget.position.set(0,66,3.5);stage.scene.add(linkTarget);
}
function updateWorld(dt){
 if(antennaDish)antennaDish.rotation.y=(state.linkValue-62)*Math.PI/100;
 state.linkValue+=(62-state.linkValue)*(1-Math.exp(-dt*2));const quality=state.linkChecks.length/3;if(linkBeam){linkBeam.visible=state.step===2&&!state.flight;linkTarget.visible=linkBeam.visible;linkBeam.material.color.set(quality>.95?0x8ed2b1:0xefaf6e);linkBeam.material.opacity=quality>.95?.9:.2+quality*.3;linkBeam.material.gapSize=quality>.95?0:2;linkBeam.material.needsUpdate=false;}
 if(state.step===2){$('#signal-fill').style.width=`${quality*100}%`;$('#signal-fill').style.background=quality===1?'var(--green)':'var(--gold)';$('#signal-status').textContent=quality===1?'三项岗位回报齐全，等待你确认联检。':`已收到 ${state.linkChecks.length} / 3 项回报 · 连线为链路示意`; }
}
function advanceCG(dt){if(!anim)return;anim.elapsed+=dt;const f=clamp(anim.elapsed/anim.duration),kind=anim.kind;$('#cg-progress').style.width=`${f*100}%`;
 if(kind==='inspect'){state.view=f<.35?'engine':f<.7?'tower':'wide';setCaption('整箭巡视',f<.35?'从起飞动力，看见整箭。':f<.7?'向上检查芯级和助推器。':'载荷与逃逸塔，巡视完毕。','镜头结束后，还需要你亲自确认三处结构。')}
 if(kind==='arms'||kind==='retry'){state.commandArms=kind==='retry'?anim.from+(1-anim.from)*(f*f*(3-2*f)):f*f*(3-2*f);state.view='tower';setCaption('工作臂撤离',f<.75?'三层平台正在回转，避开箭体。':'撤离到位，发射通道已清空。','平台位置与右侧撤离读数同步。')}
 if(kind==='link')state.view='link';if(kind==='anomaly')state.view='anomaly';if(kind==='clear'){state.view='anomaly';setCaption('技术复核','岗位排查完成，主备回传均正常。','影像、回传与联锁状态一致，解除闭锁后再继续。')}
 if(f>=1)finishCG();
}
function advanceFlight(dt){
 if(!state.flight)return;if(state.countdown>0){state.countdown=Math.max(0,state.countdown-dt);const n=Math.ceil(state.countdown);$('#countdown-display').hidden=false;$('#countdown-display').textContent=n||'点火';if(n!==lastFlightEvent){lastFlightEvent=n;pulse()}if(state.countdown===0){state.p=.095;setSeat(false,false);setView('engine');renderTask();log('点火程序启动 · 观察发动机建立喷流')}return}
 $('#countdown-display').hidden=true;if(state.flightPaused)return;
 state.p=Math.min(1,state.p+dt/(state.p>.72?68:38));
 if(state.p>.20&&state.view==='engine')setView('track');
 if(state.p>=.62&&!state.separation&&!state.separationNotified&&!replaying){state.separationNotified=true;renderTask();note('双助推器已自动分离，请核对图像与回报。飞行继续。')}
 const status=mission(state.p).stage;if(status!==lastFlightEvent){lastFlightEvent=status;log(status);setCaption(state.p>.76?'太空飞行':'自动飞行',state.p>.94?'飞向太空，继续奔向远方。':state.p>.79?'地球弧线，已在身后。':status,state.p>.76?'稀薄大气之外，上面级按程序接续推进；画面与时间为科普示意。':'切换追踪与动力视角，观察级段依次接续。')}
 if(state.p>=1&&(state.separation||replaying))finishMission();
}
function frame(now){
 if(!visible)return;const dt=Math.min((now-last)/1000,.07);last=now;if(!document.querySelector('dialog[open]')){state.elapsed+=dt;advanceCG(dt);advanceFlight(dt)}updateWorld(dt);
 const inFlight=state.flight||state.completed||replaying,shot=anim?.shot||SHOTS[state.view]||SHOTS.wide;
 let commandShot=shot;if(inFlight&&state.countdown<=0){commandShot=state.view==='engine'?{target:[0,12,0],offset:[35,-6,78],follow:true,width:22}:{target:[0,state.p>.72?68:30,0],offset:[105,32,state.p>.72?235:330],follow:true,width:state.p<.7?75:35}}
 if(inFlight&&state.p>.72&&state.view!=='engine'){const f=clamp((state.p-.72)/.18);commandShot={target:[0,68+5*f,0],offset:[105-50*f,32+17*f,235-70*f],follow:true,width:35};}
 const snapshot={...state,flight:inFlight,mission:mission(state.p),t:state.p*FLIGHT.duration,commandShot,commandFrame:Math.floor(state.elapsed*20),tour:!!anim||(inFlight&&!freeView)};rocket.update(snapshot);stage.frame(snapshot,uiShim,{dt});updateHotspots();renderTelemetry();
 if(state.flight&&state.p>.32&&state.p<.36&&!cardImage)cardImage=stage.renderer.domElement.toDataURL('image/jpeg',.9);
 if(room&&seatView&&(!anim||['link','clearance'].includes(anim.kind))){room.draw(state);stage.controls.enabled=false;$('#shot-label').textContent='第一人称 / 发射指挥席近景';}else stage.controls.enabled=!anim;
 rumble?.gain.setTargetAtTime(state.sound&&!document.querySelector('dialog[open]')&&state.flight&&!state.flightPaused&&state.p>.1&&state.p<.7?.11:0,audioContext.currentTime,.2);
 frameNumber++;raf=requestAnimationFrame(frame);
}
function setView(v){state.view=v;freeView=false;stage?.reset();$('#free-camera').textContent='自由观察';$('#free-camera').setAttribute('aria-pressed','false');$$('[data-view]').forEach(b=>{const on=b.dataset.view===v;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});$('#shot-label').textContent={wide:'整箭与滨海发射场',engine:'发动机与起飞动力',tower:'塔架与可撤平台',track:'箭体追踪视角',link:'地面测控天线',anomaly:'限位回传与现场影像'}[v]||'结构特写'}
function setSeat(on,notify=true){seatView=on;freeView=false;stage.reset();$('#seat-view').classList.toggle('active',on);$('#seat-view').setAttribute('aria-pressed',String(on));$('#field-view').classList.toggle('active',!on);$('#field-view').setAttribute('aria-pressed',String(!on));$('.scene').classList.toggle('at-seat',on);renderHotspots();if(notify)note(on?'已回到指挥席，可点击台面执行指令或安全保持。':'已切换现场监视画面。')}
function replay(){if(!state.completed)return;$('#result-dialog').close();replaying=true;state.flight=true;state.flightPaused=false;state.countdown=0;state.p=.095;setView('engine');renderTask();setCaption('任务回放','再看一次，你下令的发射。','回放不重复记入任务成就。')}
function downloadCard(){
 if(!cardImage)return;const image=new Image();image.onload=()=>{const c=document.createElement('canvas');c.width=1400;c.height=1030;const x=c.getContext('2d');x.fillStyle='#081520';x.fillRect(0,0,c.width,c.height);const ratio=Math.max(1400/image.width,700/image.height);x.save();x.beginPath();x.rect(0,0,1400,700);x.clip();x.drawImage(image,(1400-image.width*ratio)/2,(700-image.height*ratio)/2,image.width*ratio,image.height*ratio);x.restore();x.fillStyle='#e7ac70';x.font='22px Microsoft YaHei';x.fillText('中国航天探索馆 / 发射指挥官',65,757);x.fillStyle='#edf2f4';x.font='42px Microsoft YaHei';x.fillText('你的指令，送它奔向星河。',65,825);x.fillStyle='#a9c1cf';x.font='23px Microsoft YaHei';x.fillText('整箭检查  ✓     塔架清空  ✓     测控锁定  ✓     安全复核  ✓',65,892);x.font='18px Microsoft YaHei';x.fillText(`任务 010-${String(state.attempt+1).padStart(2,'0')}  ·  科普模拟  ·  完成自动分离观测`,65,960);const a=document.createElement('a');a.download='长征十号-发射指挥纪念卡.png';a.href=c.toDataURL('image/png');a.click();note('任务纪念卡已生成。')};image.src=cardImage;
}
let audioContext=null,rumble=null;
function initAudio(){if(audioContext)return;try{audioContext=new AudioContext();const buffer=audioContext.createBuffer(1,audioContext.sampleRate*2,audioContext.sampleRate),samples=buffer.getChannelData(0);let s=10;for(let i=0;i<samples.length;i++){s=(s*1664525+1013904223)>>>0;samples[i]=s/4294967296*2-1}const source=audioContext.createBufferSource();source.buffer=buffer;source.loop=true;const filter=audioContext.createBiquadFilter();filter.type='lowpass';filter.frequency.value=180;rumble=audioContext.createGain();rumble.gain.value=0;source.connect(filter).connect(rumble).connect(audioContext.destination);source.start()}catch{}}
function setVisible(on){visible=!!on;state.active=visible;endHold();last=performance.now();cancelAnimationFrame(raf);if(!on){stage?.controls.stopListenToKeyEvents();audioContext?.suspend()}else{if(state.sound)audioContext?.resume();if(stage)raf=requestAnimationFrame(frame)}}
async function init(){
 try{
  rocket=makeRocket();stage=await makeStage($('#gl'),rocket);stage.setNight(true);stage.resize($('#viewport'));buildAntenna();const light=new T.HemisphereLight(0xaccbdf,0x19263b,.55);stage.scene.add(light);stage.renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<780?1:1.3));
 room=makeCommandRoom(stage.renderer,$('#gl'),(action,type,e)=>{if(!seatView||anim)return;if(type==='pointerup'){endHold();return}if(action.startsWith('staff-')){note(action==='staff-power'?(state.inspect?'动力岗：检查记录已签认，等待统一口令。':'动力岗：请先下达整箭检查指令，并核对三处结构。'):(state.link?'测控岗：联检正常，持续接收飞行数据。':'测控岗：请发起遥测、跟踪和通信岗位联检。'));return}if(state.completed)return;if(action==='launch'){if(canLaunch())startHold(e);else note('准备条件尚未齐全，最终放行保持锁定。');return}if(action==='hold'){if(state.countdown>0)$('#cancel-countdown')?.click();else if(state.step===3)$('#hold-countdown')?.click();else note('当前处于安全待命。');return}const target=state.step===0?(state.inspected?'#confirm-inspect':'#do-inspect'):state.step===1?'#do-arms':state.step===2?(state.linkChecks.length===3?'#do-link':`[data-link-post="${linkPosts.find(x=>!state.linkChecks.includes(x.id))?.id}"]`):state.step===3?'#inspect-anomaly':state.step===4?`[data-clearance="${clearancePosts.find(x=>!state.clearances.includes(x.id))?.id}"]`:null;const button=target?$(target):null;if(button&&!button.disabled)button.click();else note('请在右侧确认现场证据，再签发下一条指令。')});
  $('#gl').addEventListener('pointerdown',e=>{if(seatView&&!anim&&!state.flight||seatView&&state.countdown>0)room.pointer(e)});$('#gl').addEventListener('pointerup',e=>{room.pointer(e);endHold()});$('#gl').addEventListener('pointercancel',endHold);$('#gl').addEventListener('pointerleave',endHold);
  const observer=new ResizeObserver(()=>stage.resize($('#viewport')));observer.observe($('#viewport'));reset();$('.scene').classList.add('at-seat');
  window.__commandGame={inspect:cloneState,audit:()=>({state:cloneState(),frames:frameNumber,seatView,room:room.audit(),space:stage.spaceAudit(),environment:stage.environmentAudit(),render:stage.renderStats}),reset:()=>{state.attempt++;reset()}};
  window.__setExhibitVisible=setVisible;window.__exhibitInspect=()=>({kind:'command',active:visible,ready:true});
  parent.postMessage({type:'aerospace:ready',kind:'command'},'*');raf=requestAnimationFrame(frame);
 }catch(e){console.error(e);$('#task').innerHTML='<h2>三维现场尚未就绪。</h2><p>请使用支持 WebGL 的浏览器并开启图形加速，再重新打开本页。</p>';return}
 $('#help').onclick=()=>{endHold();$('#help-dialog').showModal()};$('#help-close').onclick=()=>$('#help-dialog').close();$('.dialog-close').onclick=()=>$('#help-dialog').close();$('#seat-view').onclick=()=>setSeat(true);$('#field-view').onclick=()=>setSeat(false);
 $('#sound').onclick=()=>{initAudio();state.sound=!state.sound;if(state.sound)audioContext?.resume();else audioContext?.suspend();$('#sound').textContent=state.sound?'声音 开':'声音 关';$('#sound').setAttribute('aria-pressed',String(state.sound));pulse()};
 $('#new-mission').onclick=()=>{endHold();$('#restart-dialog').showModal()};$('#cancel-restart').onclick=()=>$('#restart-dialog').close();$('#confirm-restart').onclick=()=>{$('#restart-dialog').close();state.attempt++;reset()};$('#skip-cg').onclick=finishCG;$('#replay').onclick=replay;$('#next-mission').onclick=()=>{$('#result-dialog').close();state.attempt++;reset()};$('#close-result').onclick=()=>$('#result-dialog').close();$('#save-card').onclick=downloadCard;$$('[data-view]').forEach(b=>b.onclick=()=>{if(anim)return;setView(b.dataset.view)});
 $('#free-camera').onclick=()=>{if(anim){note('镜头结束后即可自由观察。');return}if(freeView){setView(state.view);return}setSeat(false);stage.free();freeView=true;$('#free-camera').textContent='返回引导视角';$('#free-camera').setAttribute('aria-pressed','true')};
 addEventListener('blur',endHold);document.addEventListener('visibilitychange',()=>setVisible(!document.hidden));
 addEventListener('keydown',e=>{if(e.key==='Escape')endHold()});
 $('#help-dialog').showModal();
}
init();
