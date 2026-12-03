// Exercise a complete expedition through movement, interactions and combat on the generated map.
const assert=require('node:assert/strict');
const data=new Map();
global.window={localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}};
for(const file of ['world','islands','combat','quest'])require('./'+file+'.js');
const q=window.createExpeditionQuest(),w=window.createExpeditionWorld(window.VaultWorld,q.flags),g=window.createVaultGame(w);
q.attach(g,w);
let ticks=0, leaps=0;
function advance(x=0,z=0,jump=false,attack=false){
 if(jump)leaps++;
 w.advanceMechanisms(1/60);g.step(1/60,{x,z,jump,attack});q.tick(1/60);ticks++;
}
const player=()=>g.state.player;
const standable=w.mapCells.filter(({x,z})=>w.walkable(x,z,.32)&&!w.blocked(x,z,.32)).length;
assert(standable>=424*20*.99 && standable<=424*20*1.01);

function wait(n){while(n--)advance();}
function plan(tx,tz){
 const p=player(),start=[Math.round(p.x),Math.round(p.z)],steps=[[1,0],[-1,0],[0,1],[0,-1]];
 const k=(x,z)=>x+','+z,queue=[start],prev=new Map([[k(...start),null]]);
 let dest;
 for(let i=0;i<queue.length;i++){
  const v=queue[i];if(Math.hypot(v[0]-tx,v[1]-tz)<.76){dest=v;break;}
  for(const [dx,dz] of steps){const x=v[0]+dx,z=v[1]+dz,t=k(x,z);
   if(prev.has(t)||!w.walkable(x,z,.36)||w.blocked(x,z,.36)||Math.abs(w.heightAt(x,z)-w.heightAt(...v))>.47)continue;
   prev.set(t,v);queue.push([x,z]);
  }
 }
 if(!dest)throw Error('no ground route from '+start+' to '+[tx,tz]);
 const path=[];while(dest){path.unshift(dest);dest=prev.get(k(...dest));}return path;
}
function nav(x,z){
 for(const [tx,tz] of plan(x,z).slice(1)){
  let n=0;
  for(;n<180;n++){
   const p=player(),dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);
   if(d<.09)break;
   advance(dx/d,dz/d);
  }
  if(n===180)throw Error('stuck en route to '+[x,z]+' at '+[player().x,player().z]+' seeking '+[tx,tz]);
 }
}
function interact(key){assert(q.interact(),'no nearby action for '+key+': '+JSON.stringify(q.hud()));assert(q.flags[key],key);}
function leap(dx,dz,distance){
 const at={...player()};let flew=false;
 for(let i=0;i<150;i++){
  const p=player();const progress=(p.x-at.x)*dx+(p.z-at.z)*dz;
  const go=progress<distance;
  advance(go?dx:0,go?dz:0,i===0);
  if(!player().grounded)flew=true;
  if(i>10&&flew&&player().grounded)break;
 }
 assert(flew);
}
interact('lantern');nav(1,7);interact('trail');nav(1,10);interact('hook');
nav(48,0);leap(1,0,8.5);nav(65,0);interact('east');nav(57,7);interact('bridge');
nav(0,-46);interact('sluice');nav(0,-48);leap(0,-1,3.5);assert.equal(player().y,.75);
leap(0,-1,3.6);nav(0,-65);interact('north');
nav(0,-55);leap(0,1,3.5);leap(0,1,3.6);
nav(-41,0);assert(q.throwStone(-Math.PI/2));wait(210);
if(!q.flags.wall){assert(q.throwStone(-Math.PI/2));wait(210);}assert(q.flags.wall,'wall');
nav(-65,0);interact('west');nav(0,-6);interact('bossSummoned');
for(let i=0;i<1800&&!q.flags.won;i++){
 const p=player(),e=g.state.enemies.find(e=>e.boss&&e.hp);
 if(!e){advance();continue;}
 const dx=e.x-p.x,dz=e.z-p.z,d=Math.max(.01,Math.hypot(dx,dz));
 advance(d>1?dx/d:0,d>1?dz/d:0,e.phase==='windup'&&e.phaseT>.58&&p.grounded,d<2.35);
}
assert(q.flags.won);
console.log('Victory. Travel simulation seconds',Math.round(ticks/60),'jumps',leaps);
const loaded=window.createExpeditionQuest();assert.equal(loaded.flags.won,true);
