// Moss Vault — a hand-composed, seeded voxel island. All boxes are centre-based.
(() => {
  "use strict";
  const boxes = [];
  const obstacles = [];
  let seed = 302475;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const choose = (array) => array[Math.floor(random() * array.length)];
  const cube = (x, y, z, w, h, d, color) => boxes.push({ x, y, z, w, h, d, color });
  const stone = [0x637c81, 0x728589, 0x526e76, 0x79908c, 0x506a72];
  const brick = [0x839794, 0x768e8a, 0x688388, 0x8e9b8d, 0x829291];
  const moss = [0x82a65e, 0x86aa63, 0x8bae65, 0x7fa260, 0x83a864];
  const side = [0x536264, 0x586769, 0x516468, 0x4e636a, 0x635f5a];
  function obstacle(x, z, width, depth) {
    obstacles.push({ x, z, hx: width / 2, hz: depth / 2 });
  }
  function touchesBox(x, z, r, box) {
    const dx = Math.max(0, Math.abs(x-box.x) - box.hx);
    const dz = Math.max(0, Math.abs(z-box.z) - box.hz);
    return dx * dx + dz * dz <= r * r;
  }
  const blocked = (x, z, r=0.32) => obstacles.some(o => touchesBox(x, z, r, o));

  // Each silhouette row has a specified shore pair, descending from the north parapet.
  const outline = [
    [-6,3],[-8,6],[-10,8],[-11,10],[-12,11],[-12,12],[-12,12],
    [-13,12],[-13,13],[-13,13],[-13,13],[-12,13],[-12,13],[-13,12],
    [-12,12],[-12,12],[-11,11],[-10,11],[-10,10],[-9,9],[-7,7],[-5,6],[-2,3]
  ];
  const firstZ = -11;
  function contains(tx, tz) {
    const row = outline[tz - firstZ];
    return !!row && tx >= row[0] && tx <= row[1];
  }
  function tileHeight(tx, tz) {
    if (!contains(tx,tz)) return 0;
    let tier = 0;
    if (tz <= -8 && tx >= -7 && tx <= 7) tier = -tz-7;
    if (tx <= -7 && tz >= -5 && tz <= 4) tier = Math.max(tier, -tx-6);
    if (tx >= 8 && tz >= -5 && tz <= 3) tier = Math.max(tier, tx-7);
    return Math.min(tier, 3) * 0.45;
  }
  const heightAt = (x,z) => tileHeight(Math.floor(x+0.5), Math.floor(z+0.5));
  function walkable(x, z, r=0.32) {
    for (let tz = Math.floor(z-r+0.5); tz <= Math.floor(z+r+0.5); tz++) {
      for (let tx = Math.floor(x-r+0.5); tx <= Math.floor(x+r+0.5); tx++) {
        if (!contains(tx,tz) && touchesBox(x,z,r,{x:tx,z:tz,hx:.5,hz:.5})) return false;
      }
    }
    return true;
  }

  // Skin over a single continuous volume. Only shore cells receive exposed strata.
  for (let tz=firstZ; tz<firstZ+outline.length; tz++) {
    for (let tx=outline[tz-firstZ][0]; tx<=outline[tz-firstZ][1]; tx++) {
      const floor = tileHeight(tx,tz);
      const shore = !contains(tx+1,tz) || !contains(tx-1,tz) || !contains(tx,tz+1) || !contains(tx,tz-1);
      const inside = !shore && (!contains(tx,tz+2)||!contains(tx,tz-2)||!contains(tx-2,tz)||!contains(tx+2,tz));
      const bed = shore ? -2.9-random()*1.5 : inside ? -3.6 : -3.9;
      cube(tx,(bed+floor-.23)/2,tz,1,floor-.23-bed,1,choose(side));
      cube(tx,floor-.115,tz,1,.23,1,choose(moss));
      if (shore) {
        const bandY = -1.1-Math.floor(random()*3)*.2;
        cube(tx+.04*(Number(!contains(tx+1,tz))-Number(!contains(tx-1,tz))),bandY,tz+.04*(Number(!contains(tx,tz+1))-Number(!contains(tx,tz-1))),.98,.30,.98,choose([0x837769,0x6c7472,0x727875]));
        cube(tx,bed-.3,tz,.8,.78,.81,choose([0x4b5864,0x4e6068,0x505865]));
        if (random()<.28) cube(tx,bed-.87,tz,.49,.65,.52,0x435367);
        if (random()<.33) {
          const dx=contains(tx+1,tz)?(contains(tx-1,tz)?0:-1):1;
          const dz=dx===0?(contains(tx,tz+1)?-1:1):0;
          const vine = .45+random()*1.4;
          cube(tx+dx*.503,floor-.2-vine/2,tz+dz*.503,dx?.09:.29,vine,dz?.09:.29,0x57866d);
        }
      }
    }
  }

  // A broad processional road opens into a broken turquoise seal in the central court.
  const flag = [0x9ca195,0x919d97,0x8c9a91,0xa4a89a,0x889b94];
  function slab(x,z,w,d,c) {
    cube(x,heightAt(x,z)+.018,z,w,.037,d,c);
  }
  for (let z=-9;z<=8;z++) {
    const bend = z>3 ? .95*(z-3)/5 : .12;
    for (let i=-1;i<=1;i++) {
      if ((Math.abs(z)<=3) || random()<.18) continue;
      const x=i*.99+bend+(z%2)*.11;
      slab(x,z+(random()-.5)*.08,.80+random()*.11,.74+random()*.16,choose(flag));
    }
  }
  for (let z=-4;z<=4;z++) for(let x=-4;x<=4;x++){
    const d=x*x+z*z;
    if(d>14 || d<4 || (x===-2&&z===-1)) continue;
    const c=d>=9 ? choose([0x557d78,0x719487,0x65857d]):choose(flag);
    slab(x,z,.93,.91,c);
  }
  slab(0,0,1.58,1.58,0x7e928d);
  const seal=['...g...','..gtg..','.gtttg.','gtgwgtg','.gtttg.','..gtg..','...g...'];
  const enamel={g:0xdab96a,t:0x25757a,w:0xffe8a2};
  seal.forEach((row,j)=>[...row].forEach((key,i)=>{
    if(enamel[key])cube((i-3)*.19,.052,(j-3)*.19,.19,.024,.19,enamel[key]);
  }));

  function tuft(x,z,c=0x63885c){
    const h=heightAt(x,z);
    cube(x,h+.14,z,.095,.28,.11,c);
    cube(x+.14,h+.09,z-.06,.09,.18,.09,0x9da55a);
  }
  for(let i=0;i<135;i++){
    const x=(random()-.5)*25,z=(random()-.5)*20;
    if(walkable(x,z,.1)&&Math.hypot(x*.8,z)>4.3 && Math.abs(x)>1.8)tuft(x,z);
  }

  function shrub(x,z,size){
    const y=heightAt(x,z);
    cube(x,y+.27*size,z,1.25*size,.56*size,1*size,0x52705d);
    cube(x-.1*size,y+.58*size,z-.06*size,.84*size,.22*size,.72*size,0x779058);
    cube(x+.44*size,y+.26*size,z+.3*size,.64*size,.32*size,.53*size,0x647f55);
  }
  function pine(x,z,size,basal=heightAt(x,z)){
    cube(x,basal+1.15*size,z,.39*size,2.3*size,.42*size,0x675e50);
    const widths=[2.65,2.07,1.46,.91,.41];
    const colors=[0x345d57,0x38675d,0x427366,0x528269,0x719275];
    widths.forEach((w,i)=>{
      const y=basal+(1.16+i*.56)*size, b=w*size;
      cube(x,y,z,b,.52*size,b*.66,colors[i]);
      cube(x,y+.04*size,z,b*.62,.53*size,b,colors[i]);
      if(i<3)cube(x-.18*b,y+.30*size,z+.05*b,b*.52,.12*size,b*.46,colors[i+1]);
    });
    obstacle(x,z,.66*size,.66*size);
  }
  const canopy=[0x994547,0xbd5342,0xde6d40,0xf59a49,0xffca61];
  function maple(x,z,size){
    const ground=heightAt(x,z);
    const part=(dx,dy,dz,w,h,d,c)=>cube(x+dx*size,ground+dy*size,z+dz*size,w*size,h*size,d*size,c);
    part(0,1.15,0,.43,2.3,.46,0x664344);
    part(-.34,1.65,.05,.65,.30,.31,0x79504b);
    part(-.56,2.00,.06,.27,.66,.28,0x79504b);
    part(.38,2.15,-.12,.69,.29,.32,0x79504b);
    part(.65,2.45,-.13,.22,.52,.24,0x805248);
    for(const [cx,cy,cz,w] of [[-.98,2.33,.12,1.7],[.95,2.8,-.22,1.56],[-.10,3.22,-.23,2.0],[-.12,2.73,.80,1.42]]){
      part(cx,cy,cz,w*.81,.38,w*.73,canopy[0]);
      part(cx,cy+.28,cz,w,.40,w*.83,canopy[1]);
      part(cx-.08,cy+.55,cz+.06,w*.87,.32,w*.74,canopy[2]);
      part(cx-.22,cy+.78,cz+.09,w*.58,.20,w*.50,canopy[3]);
      part(cx-.31,cy+.94,cz+.12,w*.29,.13,w*.26,canopy[4]);
    }
    obstacle(x,z,.66*size,.66*size);
  }
  [[-10.4,-6.8,1.36],[-8.7,-7.4,.91],[-11.2,-3.2,1.14],[-11.1,2.4,.85],
   [9.5,-7.3,1.22],[11.1,-5.8,.87],[10.7,.5,1.01],[9.5,6.4,.71],
   [-7.9,6.8,.70],[-6.6,7.8,.54]].forEach(([x,z,s],i)=>([0,3,4,8].includes(i)?maple:pine)(x,z,s));
  [[-5,-8,.95],[-10,-4,.8],[-9.5,3.5,1.1],[11,2,.95],[8.4,-7.5,.91],
   [-6.4,6.4,1],[6.5,6,.8],[7.2,6.6,.55],[4.4,-8,.83]].forEach(([x,z,s])=>shrub(x,z,s));

  // Keyed dry-stone arch assembled from offset courses, each with a readable joint.
  function pillar(x,z,levels,w=1.4){
    const y=heightAt(x,z);
    cube(x,y+.15,z,w+.38,.30,w+.42,0x617a7a);
    for(let i=0;i<levels;i++){
      const width=w*(i===0?1.02:.92), d=w*(.95+.03*(i%2));
      const c=choose(brick);
      if(i%3===1){
        for(const shift of [-1,1])cube(x+shift*width*.251,y+.3+(i+.5)*.48,z,width*.487,.463,d,c);
      }else cube(x,y+.3+(i+.5)*.48,z,width,.463,d,c);
    }
    const h=y+.30+levels*.48;
    cube(x,h+.10,z,w+.19,.2,w+.19,0x77928d);
    cube(x-.04,h+.24,z+.02,w*.9,.09,w*.82,0x829659);
    obstacle(x,z,w+.22,w+.22);
    return h+.20;
  }
  const gz=-9.15,gx=-.3,span=3.35;
  const shoulder=pillar(gx-span,gz,8,1.65);
  pillar(gx+span,gz,8,1.65);
  for(let j=0;j<3;j++){
    for(const sign of [-1,1]){
      const x=gx+sign*(span-.48*(j+1));
      cube(x,shoulder+.28+j*.47,gz,2.08,.455,1.38,choose(brick));
      cube(x+sign*.33,shoulder+.55+j*.47,gz,1.06,.08,1.14,0x788a61);
    }
  }
  for(const sign of [-1,1])cube(gx+sign*.83,shoulder+1.57,gz,1.62,.39,1.3,0x87988e);
  cube(gx,shoulder+1.60,gz,.56,.86,1.49,0x546f70);
  cube(gx,shoulder+1.62,gz+.775,.28,.47,.10,0xf6ca74);
  // Woven standards in stepped rows; the diamond is inlaid on both faces.
  for(const side of [-1,1]){
    const bx=gx+side*(span+.65),bz=gz+.98,top=shoulder+.12;
    cube(bx,top+.12,bz,1.56,.14,.18,0xd2a05b);
    const pattern=['ggggggg','rrrgrrr','rrgggrr','rggrggr','rrgggrr','rrrgrrr','rrrrrrr','rrrrrrr','r rrr r','   r   '];
    const threads={g:0xffc66a,r:0xa63340,b:0x422e45};
    pattern.forEach((row,j)=>{for(let k=0;k<row.length;k++){
      if(row[k]===' ')continue;
      cube(bx+(k-3)*.16,top-j*.19,bz,.16,.19,.10,threads[row[k]]);
    }});
  }
  // Suspended amber relic prismatic silhouette, surrounded by broken bronze brackets.
  const by=heightAt(gx,gz);
  cube(gx,by+.28,gz,1.62,.56,1.43,0x577572);
  cube(gx,by+.67,gz,1.2,.22,1.22,0x99a587);
  cube(gx,by+.86,gz,.64,.17,.68,0x514f46);
  const orbY=by+2;
  [[.28,.27,-.61],[.58,.30,-.35],[.86,.45,0],[.60,.28,.36],[.27,.30,.64]].forEach(([w,h,offset],i)=>{
    cube(gx,orbY+offset,gz,w,h,w,i<2?0xde9650:i===2?0xffcf76:0xffe3a0);
  });
  cube(gx-.17,orbY+.03,gz+.44,.12,.24,.08,0xffedbf);
  for(const s of [-1,1]){
    cube(gx+s*.95,orbY-.21,gz,.18,.72,.22,0xa18e64);
    cube(gx+s*.80,orbY-.59,gz,.45,.17,.23,0xc1a668);
  }
  obstacle(gx,gz,1.62,1.43);

  // Weathered low curtain walls flank the gate. Their gaps frame the approach.
  function wall(x,z,columns,rows,direction){
    for(let j=0;j<columns;j++){
      const xx=x+direction[0]*j*.95, zz=z+direction[1]*j*.95;
      const h=rows-(j===columns-1?1:0);
      const base=heightAt(xx,zz);
      for(let i=0;i<h;i++)cube(xx,base+.23+i*.46,zz,.926,.446,.926,choose(stone));
      if(h)cube(xx,base+.46*h+.055,zz,.89,.11,.86,choose(moss));
      if(h)obstacle(xx,zz,.93,.93);
    }
  }
  wall(-8,-8.55,4,4,[1,0]);wall(4.4,-8.55,4,3,[1,0]);
  pillar(-8.35,-2.6,4,1.21); pillar(8.45,-1.6,3,1.17);
  wall(-8.8,2.7,3,2,[0,1]);
  wall(7.8,4.1,2,2,[1,0]);
  // A pair of bronze braziers lights the entrance. Front edge stays open.
  function brazier(x,z){
    const y=heightAt(x,z);
    cube(x,y+.17,z,.85,.34,.85,0x6c827a);
    cube(x,y+.60,z,.44,.56,.44,0x62736b);
    cube(x,y+.98,z,.83,.23,.83,0x8d7557);
    cube(x,y+1.23,z,.49,.36,.46,0xf0a351);
    cube(x-.06,y+1.47,z,.23,.31,.25,0xffdf90);
    obstacle(x,z,.80,.80);
  }
  brazier(-3.1,-6.8);brazier(3.1,-6.8);
  function crystals(x,z,s){
    const y=heightAt(x,z);
    for(const [dx,dz,h,w] of [[0,0,1.12,.42],[.30,.14,.69,.30],[-.26,-.10,.52,.28]]){
      cube(x+dx*s,y+h*s/2,z+dz*s,w*s,h*s,w*s,0x59afaa);
      cube(x+dx*s,y+(h+.09)*s,z+dz*s,.63*w*s,.19*s,.63*w*s,0x9ddac7);
    }
  }
  crystals(-9.3,.2,1);crystals(8.8,-5.2,1.16);crystals(5.6,7.1,.63);
  for(const [x,z] of [[-8.8,4.8],[-7.8,5.8],[7,7.4],[9.7,3.7],[-6.5,-6.6],[5.7,-7.8]]){
    for(let i=0;i<7;i++){
      const xx=x+(random()-.5)*1.15,zz=z+(random()-.5)*.80,y=heightAt(xx,zz);
      cube(xx,y+.13,zz,.05,.26,.05,0x6a8c63);
      cube(xx,y+.30,zz,.15,.12,.14,choose([0xd5b76a,0xf1d894,0xc2bb83]));
    }
  }

  function islet(x,z,scale,y,tree){
    const w=2.5*scale,d=1.8*scale;
    cube(x,y-.2*scale,z,w,.4*scale,d,0x839766);
    cube(x,y-.82*scale,z,w*.96,1.0*scale,d*.96,0x566b70);
    cube(x+.12*scale,y-1.5*scale,z,w*.74,.76*scale,d*.76,0x4c5d68);
    cube(x+.12*scale,y-2.06*scale,z,w*.43,.60*scale,d*.55,0x455364);
    if(tree)pine(x-.15*scale,z,.65*scale,y);
  }
  islet(-16.8,-4,1.12,-.86,true);islet(16.7,-5.2,.91,-.65,false);
  islet(11.5,-13.6,1.13,-1.45,true);islet(-12,11.5,.52,-2.8,false);
  islet(-2.7,-15.8,.56,-2.24,false);
  // Bioluminescent bracket mushrooms at the forest edge.
  for(const [cx,cz] of [[-7,5.2],[7.5,-5.9],[-9,-4.6],[6.6,6.7],[-6.4,-7.4]]){
    for(let i=0;i<5;i++){
      const x=cx+(random()-.5)*1.6,z=cz+(random()-.5)*1.1,y=heightAt(x,z),h=.22+random()*.27;
      cube(x,y+h/2,z,.10,h,.11,0xf8dbaf);
      cube(x,y+h+.03,z,h,.11,h*.86,0xb84a51);
      cube(x-.018,y+h+.12,z,h*.72,.09,h*.61,0xfa7660);
      cube(x-.05,y+h+.18,z,.082,.03,.071,0xffdcaa);
    }
  }
  // A spring follows a seam to the lip of the island. Each ribbon has its
  // own depth, giving the cascade a stepped silhouette from a side view.
  const streams=[];
  const water=[0x28697b,0x3899a3,0x65c8bd,0x3fa6af,0x9bdfc8,0x529fa9,0x337885];
  for(let j=0;j<water.length;j++){
    const x=-4.18+(j-3)*.18,z=10.53+.035*Math.cos(j),drop=4.5+.22*(j%3);
    cube(x,.046,9.88,.18,.052,1.30,water[j]);
    cube(x,.10-drop/2,z,.18,drop,.12,water[j]);
    streams.push({x,z:z+.084,drop});
  }
  for(const [dx,dz,w] of [[-.85,-.64,.53],[.79,-.58,.58],[-.55,-1.38,.42],[.39,-1.52,.39]]){
    cube(-4.18+dx,.17,10+dz,w,.34,w*.7,0x526d73);
    cube(-4.18+dx-.023,.37,10+dz,w*.83,.09,w*.63,0x93ab66);
  }
  const stoneColors=new Set([...brick,...stone,...flag,...side,0x557d78,0x719487,0x65857d,0x87988e,0x7e928d]);
  const leaves=new Set([...canopy,0x345d57,0x38675d,0x427366,0x528269,0x719275]);
  for(const box of boxes){
    if(moss.includes(box.color))box.surface=1;
    else if(stoneColors.has(box.color))box.surface=2;
    else if(leaves.has(box.color))box.surface=3;
  }
  const beacon=Object.freeze({x:gx,y:orbY,z:gz});
  window.VaultWorld=Object.freeze({boxes,heightAt,walkable,blocked,beacon,streams});
})();
