import {fieldChart} from './chart.js';
import {paintLandscape} from './surfaces.js';
import {
  WebGLRenderer, Scene, Color, OrthographicCamera, Fog, HemisphereLight,
  DirectionalLight, BoxGeometry, MeshLambertMaterial, InstancedMesh, Object3D, Vector3,
  PCFSoftShadowMap, DynamicDrawUsage, SRGBColorSpace, MeshBasicMaterial, RingGeometry, Mesh,
  DoubleSide, BufferGeometry, Float32BufferAttribute, PointsMaterial, Points, Group,
  CanvasTexture, SpriteMaterial, Sprite, AdditiveBlending
} from 'three';

const id = name => document.getElementById(name);
const canvas = id('world');
let renderer;
try {
  renderer = new WebGLRenderer({canvas, antialias:false, alpha:true, powerPreference:'high-performance'});
} catch {
  id('start').disabled = true;
  id('tip').textContent = '此浏览器未能开启 WebGL 2。请开启硬件加速后刷新。';
  throw new Error('WebGL 2 unavailable');
}
renderer.outputColorSpace = SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;
renderer.setClearColor(0x000000,0);
const scene = new Scene();
scene.fog = new Fog(0x6e7c9c,49,110);
const camera = new OrthographicCamera(-1,1,1,-1,0.1,175);
const hemi = new HemisphereLight(0xffeec9,0x9596cb,1.65);
scene.add(hemi);
const sun = new DirectionalLight(0xffddaa,2.85);
sun.position.set(-16,26,11);
sun.castShadow = true;
Object.assign(sun.shadow.camera,{left:-24,right:24,top:23,bottom:-22,near:0.5,far:75});
sun.shadow.mapSize.set(1536,1536);
sun.shadow.bias=-0.00042;sun.shadow.normalBias=0.035;
scene.add(sun,sun.target);
const rim = new DirectionalLight(0x76bcfa,0.75);
rim.position.set(10,9,-18);scene.add(rim);
const cube = new BoxGeometry(1,1,1);
const matt = new MeshLambertMaterial({color:0xffffff});
const matrixHelper=new Object3D(), paint=new Color();
function boxBatch(capacity,material=matt) {
  const mesh=new InstancedMesh(cube, material, capacity);
  mesh.castShadow=true; mesh.receiveShadow=true;
  mesh.frustumCulled=false; scene.add(mesh); return mesh;
}
function put(mesh,i,b) {
  matrixHelper.position.set(b.x,b.y,b.z);
  matrixHelper.rotation.set(b.rx||0,b.ry||0,b.rz||0,'YXZ');
  matrixHelper.scale.set(b.w,b.h,b.d);
  matrixHelper.updateMatrix(); mesh.setMatrixAt(i,matrixHelper.matrix);
  paint.setHex(b.color);
  if (b.glow) paint.multiplyScalar(1+0.4*b.glow);
  mesh.setColorAt(i,paint);
}
const quest=window.createExpeditionQuest();
const env=window.createExpeditionWorld(window.VaultWorld,quest.flags);
const chunks=new Map();
for(const box of env.boxes){
  const key=Math.floor(box.x/16)+','+Math.floor(box.z/16);
  if(!chunks.has(key))chunks.set(key,[]);
  chunks.get(key).push(box);
}
let surfaceMaterial;
for(const boxes of chunks.values()){
  const mesh=boxBatch(boxes.length);
  surfaceMaterial=paintLandscape(mesh,boxes,surfaceMaterial);
  boxes.forEach((box,index)=>put(mesh,index,box));
  mesh.computeBoundingSphere();mesh.frustumCulled=true;
}
const drawChart=fieldChart(env);
const glowCanvas=document.createElement('canvas');
glowCanvas.width=glowCanvas.height=64;
const glowContext=glowCanvas.getContext('2d');
const gradient=glowContext.createRadialGradient(32,32,0,32,32,32);
gradient.addColorStop(0,'#ffebad');gradient.addColorStop(.28,'rgba(255,181,75,.65)');gradient.addColorStop(1,'rgba(255,145,41,0)');
glowContext.fillStyle=gradient;glowContext.fillRect(0,0,64,64);
const beaconGlow=new Sprite(new SpriteMaterial({map:new CanvasTexture(glowCanvas),blending:AdditiveBlending,transparent:true,depthWrite:false}));
beaconGlow.position.set(env.beacon.x,env.beacon.y,env.beacon.z);
scene.add(beaconGlow);
const actors=boxBatch(2500);
actors.instanceMatrix.setUsage(DynamicDrawUsage);actors.count=0;
let actorCount=0;
const addActor=b=>{if(actorCount<actors.instanceMatrix.count)put(actors,actorCount++,b);};
// Distant silhouettes establish depth without obstructing the arena from any orbit.
const distant=[];
const noise=n=>{const s=Math.sin(n*78.233+53.168)*43758.5453;return s-Math.floor(s);};
for(let i=0;i<68;i++){
  const a=i*2*Math.PI/68,distance=136+noise(i)*34,x=Math.sin(a)*distance,z=Math.cos(a)*distance;
  const size=3+noise(i+110)*6,top=-4+noise(i+210)*9,floor=-20;
  distant.push({x,y:(top+floor)/2,z,w:size,h:top-floor,d:size*0.84,color:0x49596d,ry:a});
  distant.push({x,y:top+0.85,z,w:size*.62,h:1.7,d:size*.63,color:0x5b687c,ry:a});
}
const skyline=boxBatch(distant.length);
distant.forEach((b,i)=>put(skyline,i,b));skyline.castShadow=false;skyline.receiveShadow=false;
const moteGeometry=new BufferGeometry(), motePoints=[];
for(let i=0;i<60;i++)motePoints.push((noise(i+501)-.5)*34,noise(i+601)*6+.3,(noise(i+701)-.5)*30);
moteGeometry.setAttribute('position',new Float32BufferAttribute(motePoints,3));
const motes=new Points(moteGeometry,new PointsMaterial({color:0xffdfa3,size:.055,transparent:true,opacity:.70,depthWrite:false}));
scene.add(motes);
const game=window.createVaultGame(env);
quest.attach(game,env);
let state=game.state;
let aiming=false, aimAngle=0, mousePoint=null;
let chartWasPlaying=false;
let hudAt=-Infinity;
const atlas=id('atlas');
function showMap(){
  if(atlas.open){atlas.close();return;}
  chartWasPlaying=mode==='playing';
  if(chartWasPlaying)setMode('paused');
  const data=quest.hud();
  drawChart(id('chart'),state.player,data);
  id('log').textContent=data.title+' · '+data.hint;
  id('notes').textContent='行囊　'+(data.items.join(' · ')||'空')+'　　灯塔　'+data.count+' / 3';
  atlas.showModal();
}
id('chart-btn').onclick=showMap;
id('close-map').onclick=()=>atlas.close();
atlas.addEventListener('close',()=>{if(chartWasPlaying)play();chartWasPlaying=false;});

const rings=new Group(); scene.add(rings);
const tellMeshes=new Map();
function ringFor(e) {
  if(tellMeshes.has(e))return tellMeshes.get(e);
  const ring=new Mesh(new RingGeometry(.90,1,40),new MeshBasicMaterial({color:0xff955e,transparent:true,opacity:.8,depthWrite:false,side:DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}));
  ring.rotation.x=-Math.PI/2;rings.add(ring);tellMeshes.set(e,ring);return ring;
}
function updateTells() {
  for(const [enemy,ring] of tellMeshes){
    if(!state.enemies.includes(enemy)){
      rings.remove(ring);ring.geometry.dispose();ring.material.dispose();tellMeshes.delete(enemy);
    }
  }
  for(const e of state.enemies){
    const m=ringFor(e);m.visible=e.hp>0&&e.phase==='windup';
    if(!m.visible)continue;
    const rush=e.boss&&e.attackKind==='rush';
    const r=e.type==='golem'?(e.boss?3.5:3.0):e.type==='ram'?1.12:.85;
    m.position.set(e.x,env.heightAt(e.x,e.z)+.085,e.z);m.scale.setScalar(r);
    if(rush){m.position.x+=Math.sin(e.angle)*2;m.position.z+=Math.cos(e.angle)*2;m.scale.set(1,3.1,1);m.rotation.order='YXZ';m.rotation.y=e.angle;}else m.rotation.y=0;
    m.material.color.setHex(e.type==='wisp'?0xd892ff:e.type==='golem'?0xff9869:0xffcc6d);
    m.material.opacity=.46+.4*(e.phaseT||0);
  }
}
let mode='ready', yaw=.47, pitch=.59, zoom=1, span=25, pendingJump=false, pendingStrike=false;
let pointer=null, touchVec={x:0,z:0}, stickID=null, keys=new Set(), dragStrike=false;
let frameTime=0, previousTime=0, accumulator=0, audio=null, muted=true;
const target=new Vector3(0,.15,-.65);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function beep(freq,duration,wave='sine',volume=.028,finish=freq){
  if(muted||!audio)return;
  const t=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
  osc.type=wave;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(finish,t+duration);
  gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+duration);
}
function setMode(next) {
  mode=next;document.body.dataset.mode=next;
  const text={ready:[quest.flags.lantern?'继续远征':'启程','寻找三座灯塔，唤醒遗迹守卫'],paused:['继续探索','已暂停'],won:['重新远征','三塔已燃，群岛重归宁静']};
  if(text[next]){id('start').textContent=text[next][0];id('tip').textContent=text[next][1];}
  id('pause').disabled=!['playing','paused'].includes(next);
  id('pause').textContent=next==='paused'?'▶':'Ⅱ';
  id('pause').setAttribute('aria-label',next==='paused'?'继续游戏':'暂停游戏');
  if(next!=='playing'){aiming=false;keys.clear();pendingJump=false;pendingStrike=false;dragStrike=false;releaseStick();}
}
function reset(){
  if(!window.confirm('重新开始群岛远征？当前设备上的远征进度将被清除。'))return false;
  quest.restart();state=game.state;
  for(const ring of tellMeshes.values()){rings.remove(ring);ring.geometry.dispose();ring.material.dispose();}tellMeshes.clear();
  yaw=.47;pitch=.59;zoom=1;target.set(0,.15,-.65);span=25;accumulator=0;
  updateHUD();setMode('ready');return true;
}
function play(){if((mode==='won'||quest.flags.won)&&!reset())return;setMode('playing');canvas.focus({preventScroll:true});audio?.resume();}
function act(kind){if(mode==='ready')play();if(mode!=='playing')return;
  if(kind==='jump')pendingJump=true;else pendingStrike=true;
}
id('start').addEventListener('click',play);
id('restart').addEventListener('click',reset);
function pause(){if(mode==='playing')setMode('paused');else if(mode==='paused')play();}
id('pause').addEventListener('click',pause);
id('audio').addEventListener('click',()=>{if(!audio)audio=new AudioContext();audio.resume();muted=!muted;id('audio').setAttribute('aria-pressed',String(!muted));id('audio').textContent=muted?'音效 关':'音效 开';beep(560,.12);});
const handled=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyJ','KeyQ','KeyC','KeyE','KeyF','KeyM','KeyR','Escape','PageUp','PageDown']);
window.addEventListener('keydown',e=>{
  if(!handled.has(e.code)||e.ctrlKey||e.metaKey||e.altKey) return;
  if(atlas.open){if(e.code==='KeyM'){e.preventDefault();atlas.close();}return;}
  if(e.code==='KeyM'){e.preventDefault();if(!e.repeat)showMap();return;}
  if(e.code==='Space' && e.target.tagName==='BUTTON')return;
  e.preventDefault();
  if(e.code==='Escape'){if(!e.repeat)pause();return;}
  if(e.code==='KeyR'){if(!e.repeat)reset();return;}
  if(mode==='ready' && !['KeyQ','KeyC','PageUp','PageDown'].includes(e.code))play();
  keys.add(e.code);
  if(e.repeat)return;
  if(e.code==='KeyE'&&mode==='playing')useObject();
  if(e.code==='KeyF')startAim();
  if(e.code==='Space')act('jump');if(e.code==='KeyJ')act('attack');
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyF')fireStone();});
function useObject(){
  if(mode==='playing'&&quest.interact()){beep(560,.11,'sine',.035,870);updateHUD();}
  canvas.focus({preventScroll:true});
}
id('context').onclick=useObject;
function startAim(){
  if(mode!=='playing'||!quest.hud().stoneReady)return;
  aiming=true;aimAngle=state.player.angle;aimAtMouse();
}
function fireStone(){
  if(aiming&&mode==='playing')quest.throwStone(aimAngle);
  aiming=false;
}
const pointNear=new Vector3(), pointFar=new Vector3();
function aimAtMouse(){
  if(!aiming||!mousePoint)return;
  const x=2*mousePoint.x/canvas.clientWidth-1,y=1-2*mousePoint.y/canvas.clientHeight;
  pointNear.set(x,y,-1).unproject(camera);pointFar.set(x,y,1).unproject(camera).sub(pointNear);
  const p=state.player,t=(p.y-pointNear.y)/pointFar.y;
  aimAngle=Math.atan2(pointNear.x+pointFar.x*t-p.x,pointNear.z+pointFar.z*t-p.z);
}
canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mousePoint={x:e.clientX,y:e.clientY};aimAtMouse();}});
let aimTouch=null;
const stoneButton=id('stone');
stoneButton.addEventListener('pointerdown',e=>{
  e.preventDefault();startAim();if(!aiming)return;
  mousePoint=null;aimTouch={x:e.clientX,y:e.clientY};stoneButton.setPointerCapture(e.pointerId);
});
stoneButton.addEventListener('pointermove',e=>{
  if(!aimTouch)return;
  const dx=e.clientX-aimTouch.x,dz=e.clientY-aimTouch.y;
  if(Math.hypot(dx,dz)>5)aimAngle=yaw+Math.atan2(dx,dz);
});
stoneButton.addEventListener('pointerup',()=>{if(aimTouch)fireStone();aimTouch=null;});
stoneButton.addEventListener('pointercancel',()=>{aimTouch=null;aiming=false;});
window.addEventListener('blur',()=>{keys.clear();if(mode==='playing')setMode('paused');});
document.addEventListener('visibilitychange',()=>{if(document.hidden && mode==='playing')setMode('paused');});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{if(pointer || e.button>2)return;canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);pointer={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false,button:e.button};});
canvas.addEventListener('pointermove',e=>{if(pointer?.id!==e.pointerId)return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  if(Math.hypot(dx,dy)>4)pointer.moved=true;
  if(pointer.moved){yaw=pointer.yaw-dx*.009;pitch=clamp(pointer.pitch+dy*.006,.12,1.44);}
});
canvas.addEventListener('pointerup',e=>{if(pointer?.id!==e.pointerId)return;
  if(!pointer.moved && pointer.button===0 && e.pointerType==='mouse' && mode==='playing')act('attack');
  pointer=null;});
canvas.addEventListener('lostpointercapture',()=>pointer=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0016),.72,1.8);},{passive:false});
function touchButton(idName,kind){const b=id(idName);b.addEventListener('pointerdown',e=>{e.preventDefault();act(kind);if(kind==='attack'){dragStrike=true;b.setPointerCapture(e.pointerId);}});if(kind==='attack')b.addEventListener('lostpointercapture',()=>dragStrike=false);}
touchButton('jump','jump');touchButton('strike','attack');
const stick=id('stick'),knob=id('knob');
function releaseStick(){stickID=null;touchVec={x:0,z:0};knob.style.transform='translate(0px,0px)';}
function updateStick(e){
  const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dz=e.clientY-r.top-r.height/2;
  const max=r.width*.34,dist=Math.hypot(dx,dz),den=Math.max(dist,max);
  touchVec={x:dx/den,z:dz/den};
  knob.style.transform='translate('+touchVec.x*max+'px,'+touchVec.z*max+'px)';
}
stick.addEventListener('pointerdown',e=>{if(stickID!==null)return;e.preventDefault();if(mode==='ready')play();stickID=e.pointerId;stick.setPointerCapture(e.pointerId);updateStick(e);});
stick.addEventListener('pointermove',e=>{if(e.pointerId===stickID)updateStick(e);});stick.addEventListener('lostpointercapture',releaseStick);
function inputs(){
  const any=(...codes)=>codes.some(k=>keys.has(k))?1:0;
  const right=any('KeyD','ArrowRight')-any('KeyA','ArrowLeft')+touchVec.x;
  const down=any('KeyS','ArrowDown')-any('KeyW','ArrowUp')+touchVec.z;
  return {x:right*Math.cos(yaw)+down*Math.sin(yaw),z:-right*Math.sin(yaw)+down*Math.cos(yaw),jump:pendingJump,attack:pendingStrike||keys.has('KeyJ')||dragStrike};
}
let lastHealth=-1;
function updateHUD(){
  const p=state.player;
  if(p.hp!==lastHealth){lastHealth=p.hp;id('health').style.setProperty('--health',(100*p.hp/p.maxHp)+'%');id('hp').textContent=p.hp+' / '+p.maxHp;}
  const h=quest.hud(), dest=h.target;
  const distance=dest?Math.round(Math.hypot(dest.x-p.x,dest.z-p.z)):0;
  const bearing=dest?Math.atan2(dest.x-p.x,dest.z-p.z)-yaw:0;
  const arrow=['↓','↘','→','↗','↑','↖','←','↙'][((Math.round(bearing/(Math.PI/4))%8)+8)%8];
  id('hint').textContent=h.hint+(distance>3?'　'+arrow+' '+distance+' 格':'');
  id('score').textContent=h.count+' / 3';
  id('mission-title').textContent=h.title;
  id('region').textContent=h.region;
  id('foe').hidden=!h.boss;
  if(h.boss){id('boss-hp').max=h.boss.maxHp;id('boss-hp').value=h.boss.hp;}
  document.body.dataset.region=env.regionAt(p.x,p.z);
  id('items').textContent=h.items.join(' · ');
  id('message').textContent=aiming?'松开投石 · 对准要引诱角兽的位置':h.message;
  id('context').hidden=!h.action;
  id('context').textContent='E · '+h.action;
  id('stone').hidden=!quest.flags.stone;
  id('stone').disabled=!h.stoneReady&&!aiming;
  drawChart(id('minimap'),p,h);
}
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;
  const pixelSize=Math.max(1,Math.round(Math.min(w,h)/370));
  renderer.setPixelRatio(1);renderer.setSize(Math.max(1,Math.round(w/pixelSize)),Math.max(1,Math.round(h/pixelSize)),false);
}
new ResizeObserver(resize).observe(canvas);resize();setMode(quest.flags.won?'won':'ready');updateHUD();
function frame(ms){
  requestAnimationFrame(frame);
  const dt=Math.min((ms-(previousTime||ms))*.001,.08);previousTime=ms;
  if(document.hidden)return;
  frameTime+=dt;
  yaw+=((keys.has('KeyC')?1:0)-(keys.has('KeyQ')?1:0))*dt*1.75;
  pitch=clamp(pitch+((keys.has('PageUp')?1:0)-(keys.has('PageDown')?1:0))*dt,.12,1.44);
  if(mode==='playing'){
    accumulator+=dt;
    const oldHp=state.player.hp,oldKills=state.kills,oldAttack=state.player.attackT;
    while(accumulator>=1/60){
      env.advanceMechanisms?.(1/60);game.step(1/60,inputs());quest.tick(1/60);pendingJump=false;pendingStrike=false;accumulator-=1/60;
      if(state.status==='won'){accumulator=0;setMode('won');updateHUD();break;}
    }
    if(state.player.hp<oldHp){beep(132,.18,'triangle',.05,50);id('impact').animate([{opacity:.35},{opacity:0}],{duration:310});}
    if(state.kills>oldKills)beep(490,.23,'sine',.05,870);
    else if(state.player.attackT>0 && oldAttack===0)beep(260,.09,'triangle',.025,75);
    if(frameTime-hudAt>.1){updateHUD();hudAt=frameTime;}
  }
  const hero=state.player, showing=mode==='ready';
  const overview=showing&&Math.hypot(hero.x,hero.z)<15;
  const cleared=mode==='won';
  const desiredX=cleared?env.beacon.x:overview?0:hero.x;
  const desiredZ=cleared?env.beacon.z+2:overview?-.65:hero.z;
  const follow=1-Math.exp(-dt*4.8);
  target.x+=(desiredX-target.x)*follow;target.z+=(desiredZ-target.z)*follow;
  target.y+=((showing?.15:Math.max(0,hero.y*.55)+.55)-target.y)*follow;
  const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
  const base=showing?Math.max(18.8,35/aspect):Math.max(10.2,11.6/aspect);
  span+=(base/zoom-span)*(1-Math.exp(-dt*3.5));
  camera.left=-span*aspect/2;camera.right=-camera.left;camera.top=span/2;camera.bottom=-camera.top;camera.updateProjectionMatrix();
  const rad=48*Math.cos(pitch);
  sun.position.set(target.x-16,26,target.z+11);sun.target.position.set(target.x,0,target.z);
  camera.position.set(target.x+rad*Math.sin(yaw),target.y+48*Math.sin(pitch),target.z+rad*Math.cos(yaw));camera.lookAt(target);
  actorCount=0;window.drawVaultActors(state,addActor);actors.instanceMatrix.needsUpdate=true;
  for(const [j,stream] of env.streams.entries()){
    for(let k=0;k<2;k++){
      const fall=(frameTime*(1.5+j*.06)+k*stream.drop*.5+j*.82)%stream.drop;
      addActor({x:stream.x,y:-fall-.08,z:stream.z,w:.055+(j%2)*.033,h:.21+(j%3)*.14,d:.035,color:k?0xa1e3d1:0x78d2ca});
    }
  }
  for(const box of env.dynamicBoxes())addActor(box);
  for(const box of quest.boxes())addActor(box);
  if(!hero.grounded){
    const floor=env.heightAt(hero.x,hero.z);
    if(floor>-4){
      for(let i=0;i<4;i++){
        const a=i*Math.PI*.5;
        addActor({x:hero.x+.36*Math.sin(a),z:hero.z+.36*Math.cos(a),y:floor+.095,
          w:.09,h:.025,d:.16,ry:a,color:0xffdeb1});
      }
    }
  }
  for(let i=0;i<14;i++){
    const travel=(frameTime*.65+i/14)%1;
    addActor({x:46.3+4.8*travel,z:Math.sin(i*29)*1.5,y:.28+1.6*travel+.28*Math.sin(i),
      w:.34,h:.055,d:.07,color:i%3?0xabebcb:0xffdf9c});
  }
  if(aiming){
    aimAtMouse();
    const end=quest.aimPoint(aimAngle);
    for(let i=1;i<=12;i++){
      const t=i/12,d=t*end.range,x=hero.x+Math.sin(aimAngle)*d,z=hero.z+Math.cos(aimAngle)*d;
      addActor({x,z,y:end.y*t+(hero.y+1)*(1-t)+.12+1.5*Math.sin(t*Math.PI),w:i===12?.32:.10,h:.08,d:i===12?.32:.10,color:i===12?0xffcd76:0xaee7d1});
    }
  }
  actors.count=actorCount;
  if(actors.instanceColor)actors.instanceColor.needsUpdate=true;
  updateTells();motes.position.set(target.x,.17*Math.sin(frameTime*.85),target.z);
  const pulse=1+.06*Math.sin(frameTime*3.8);
  beaconGlow.scale.setScalar((cleared?8:2.2)*pulse);
  beaconGlow.material.opacity=cleared?.95:.36;
  renderer.render(scene,camera);
}
requestAnimationFrame(frame);
