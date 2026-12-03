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
scene.add(sun);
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
const env=window.VaultWorld;
const land=boxBatch(env.boxes.length);
paintLandscape(land,env.boxes);
env.boxes.forEach((b,i)=>put(land,i,b));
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
  const a=i*2*Math.PI/68,distance=53+noise(i)*28,x=Math.sin(a)*distance,z=Math.cos(a)*distance;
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
let state=game.state;
const rings=new Group(); scene.add(rings);
const tellMeshes=new Map();
function ringFor(e) {
  if(tellMeshes.has(e))return tellMeshes.get(e);
  const ring=new Mesh(new RingGeometry(.90,1,40),new MeshBasicMaterial({color:0xff955e,transparent:true,opacity:.8,depthWrite:false,side:DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}));
  ring.rotation.x=-Math.PI/2;rings.add(ring);tellMeshes.set(e,ring);return ring;
}
function updateTells() {
  for(const e of state.enemies){
    const m=ringFor(e);m.visible=e.hp>0&&e.phase==='windup';
    if(!m.visible)continue;
    const r=e.type==='golem'?3.0:e.type==='ram'?1.12:.85;
    m.position.set(e.x,env.heightAt(e.x,e.z)+.085,e.z);m.scale.setScalar(r);
    m.material.color.setHex(e.type==='wisp'?0xd892ff:e.type==='golem'?0xff9869:0xffcc6d);
    m.material.opacity=.46+.4*(e.phaseT||0);
  }
}
let mode='ready', yaw=.47, pitch=.59, zoom=1, span=25, pendingJump=false, pendingStrike=false;
let pointer=null, touchVec={x:0,z:0}, stickID=null, keys=new Set(), dragStrike=false;
let frameTime=0, previousTime=0, accumulator=0, audio=null, muted=true;
const target=new Vector3(0,.15,-.65);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const tiers={ram:'琥珀角兽',wisp:'紫晶浮灵',golem:'苔石守卫'};
function beep(freq,duration,wave='sine',volume=.028,finish=freq){
  if(muted||!audio)return;
  const t=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
  osc.type=wave;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(finish,t+duration);
  gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+duration);
}
function setMode(next) {
  mode=next;document.body.dataset.mode=next;
  const text={ready:['进入遗迹','清除遗迹中的三名守卫'],paused:['继续探索','已暂停'],won:['再次挑战','遗迹已点亮'],lost:['重新挑战','守护者击倒了你']};
  if(text[next]){id('start').textContent=text[next][0];id('tip').textContent=text[next][1];}
  id('pause').disabled=!['playing','paused'].includes(next);
  id('pause').textContent=next==='paused'?'▶':'Ⅱ';
  id('pause').setAttribute('aria-label',next==='paused'?'继续游戏':'暂停游戏');
  if(next!=='playing'){keys.clear();pendingJump=false;pendingStrike=false;dragStrike=false;releaseStick();}
}
function reset(){
  game.reset();state=game.state;
  for(const ring of tellMeshes.values()){rings.remove(ring);ring.geometry.dispose();ring.material.dispose();}tellMeshes.clear();
  yaw=.47;pitch=.59;zoom=1;target.set(0,.15,-.65);span=25;accumulator=0;
  updateHUD();setMode('ready');
}
function play(){if(mode==='won'||mode==='lost')reset();setMode('playing');canvas.focus({preventScroll:true});audio?.resume();}
function act(kind){if(mode==='ready')play();if(mode!=='playing')return;
  if(kind==='jump')pendingJump=true;else pendingStrike=true;
}
id('start').addEventListener('click',play);
id('restart').addEventListener('click',reset);
function pause(){if(mode==='playing')setMode('paused');else if(mode==='paused')play();}
id('pause').addEventListener('click',pause);
id('audio').addEventListener('click',()=>{if(!audio)audio=new AudioContext();audio.resume();muted=!muted;id('audio').setAttribute('aria-pressed',String(!muted));id('audio').textContent=muted?'音效 关':'音效 开';beep(560,.12);});
const handled=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyJ','KeyQ','KeyE','KeyR','Escape','PageUp','PageDown']);
window.addEventListener('keydown',e=>{
  if(!handled.has(e.code)||e.ctrlKey||e.metaKey||e.altKey) return;
  if(e.code==='Space' && e.target.tagName==='BUTTON')return;
  e.preventDefault();
  if(e.code==='Escape'){if(!e.repeat)pause();return;}
  if(e.code==='KeyR'){if(!e.repeat)reset();return;}
  if(mode==='ready' && !['KeyQ','KeyE','PageUp','PageDown'].includes(e.code))play();
  keys.add(e.code);
  if(e.repeat)return;
  if(e.code==='Space')act('jump');if(e.code==='KeyJ')act('attack');
});
window.addEventListener('keyup',e=>keys.delete(e.code));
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
let lastHealth=-1,lastKills=-1;
function updateHUD(){
  const p=state.player;
  if(p.hp!==lastHealth){lastHealth=p.hp;id('health').style.setProperty('--health',(100*p.hp/p.maxHp)+'%');id('hp').textContent=p.hp+' / '+p.maxHp;}
  if(state.kills!==lastKills){lastKills=state.kills;id('score').textContent=state.kills+' / '+state.total;id('targets').replaceChildren(...state.enemies.map(e=>{const item=document.createElement('li');item.dataset.type=e.type;item.classList.toggle('defeated',e.hp<=0);item.textContent=tiers[e.type];return item;}));}
}
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;
  const pixelSize=Math.max(1,Math.round(Math.min(w,h)/370));
  renderer.setPixelRatio(1);renderer.setSize(Math.max(1,Math.round(w/pixelSize)),Math.max(1,Math.round(h/pixelSize)),false);
}
new ResizeObserver(resize).observe(canvas);resize();setMode('ready');updateHUD();
function frame(ms){
  requestAnimationFrame(frame);
  const dt=Math.min((ms-(previousTime||ms))*.001,.08);previousTime=ms;
  if(document.hidden)return;
  frameTime+=dt;
  yaw+=((keys.has('KeyE')?1:0)-(keys.has('KeyQ')?1:0))*dt*1.75;
  pitch=clamp(pitch+((keys.has('PageUp')?1:0)-(keys.has('PageDown')?1:0))*dt,.12,1.44);
  if(mode==='playing'){
    accumulator+=dt;
    const oldHp=state.player.hp,oldKills=state.kills,oldAttack=state.player.attackT;
    while(accumulator>=1/60){
      game.step(1/60,inputs());pendingJump=false;pendingStrike=false;accumulator-=1/60;
      if(state.status!=='playing'){accumulator=0;setMode(state.status);break;}
    }
    if(state.player.hp<oldHp){beep(132,.18,'triangle',.05,50);id('impact').animate([{opacity:.35},{opacity:0}],{duration:310});}
    if(state.kills>oldKills)beep(490,.23,'sine',.05,870);
    else if(state.player.attackT>0 && oldAttack===0)beep(260,.09,'triangle',.025,75);
    updateHUD();
  }
  const hero=state.player, showing=mode==='ready';
  const cleared=mode==='won';
  const desiredX=cleared?env.beacon.x:showing?0:hero.x*.79;
  const desiredZ=cleared?env.beacon.z+2:showing?-.65:hero.z*.79;
  const follow=1-Math.exp(-dt*4.8);
  target.x+=(desiredX-target.x)*follow;target.z+=(desiredZ-target.z)*follow;
  target.y+=((showing?.15:env.heightAt(hero.x,hero.z)+.5)-target.y)*follow;
  const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
  const base=showing?Math.max(18.8,35/aspect):Math.max(10.2,11.6/aspect);
  span+=(base/zoom-span)*(1-Math.exp(-dt*3.5));
  camera.left=-span*aspect/2;camera.right=-camera.left;camera.top=span/2;camera.bottom=-camera.top;camera.updateProjectionMatrix();
  const rad=48*Math.cos(pitch);
  camera.position.set(target.x+rad*Math.sin(yaw),target.y+48*Math.sin(pitch),target.z+rad*Math.cos(yaw));camera.lookAt(target);
  actorCount=0;window.drawVaultActors(state,addActor);actors.instanceMatrix.needsUpdate=true;
  for(const [j,stream] of env.streams.entries()){
    for(let k=0;k<2;k++){
      const fall=(frameTime*(1.5+j*.06)+k*stream.drop*.5+j*.82)%stream.drop;
      addActor({x:stream.x,y:-fall-.08,z:stream.z,w:.055+(j%2)*.033,h:.21+(j%3)*.14,d:.035,color:k?0xa1e3d1:0x78d2ca});
    }
  }
  actors.count=actorCount;
  if(actors.instanceColor)actors.instanceColor.needsUpdate=true;
  updateTells();motes.position.y=.17*Math.sin(frameTime*.85);
  const pulse=1+.06*Math.sin(frameTime*3.8);
  beaconGlow.scale.setScalar((cleared?8:2.2)*pulse);
  beaconGlow.material.opacity=cleared?.95:.36;
  renderer.render(scene,camera);
}
requestAnimationFrame(frame);
