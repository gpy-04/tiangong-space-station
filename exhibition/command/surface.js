// Canvas 宽高赋值会清空绘图缓冲区，即使写入的数值没有变化。
// 尺寸只在绘制新一帧之前同步，滚动与布局通知不直接破坏上一帧。
export function fitSurface(renderer,width,height){
 const w=Math.max(1,Math.round(width)),h=Math.max(1,Math.round(height)),ratio=renderer.getPixelRatio(),canvas=renderer.domElement;
 if(canvas.width===Math.floor(w*ratio)&&canvas.height===Math.floor(h*ratio))return false;
 renderer.setSize(w,h,false);return true;
}

const sceneFrames=new WeakMap();
export function drawSceneIfChanged(renderer,scene,camera,key,force=false){
 const c=renderer.domElement,signature=[key,c.width,c.height,camera.aspect].join('/'),last=sceneFrames.get(scene);
 if(!force&&last&&last.signature===signature&&last.frame===renderer.info.render.frame&&camera.position.distanceToSquared(last.position)<1e-10&&1-Math.abs(camera.quaternion.dot(last.rotation))<1e-12)return false;
 renderer.render(scene,camera);
 sceneFrames.set(scene,{signature,frame:renderer.info.render.frame,position:camera.position.clone(),rotation:camera.quaternion.clone()});return true;
}
