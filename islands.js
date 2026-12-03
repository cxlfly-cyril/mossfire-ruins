// Three hand-dressed islands around the original Moss Vault. U always points away from camp.
(() => {
  'use strict';
  const VOID = -20;
  const GRID = 225, HALF = 110;
  const key = (x,z) => (z+HALF)*GRID+x+HALF;
  const round = n => Math.floor(n+.5);
  const hash = (x,z,n=0) => {
    let h = Math.imul(x+4397,374761393) + Math.imul(z+2083,668265263) + Math.imul(n,1274126177);
    h = Math.imul(h ^ (h >>> 13),1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const pick = (colors,noise) => colors[Math.min(colors.length-1,Math.floor(noise*colors.length))];
  const themes = {
    wind: {index:1,land:[0xa8ac66,0xbbb777,0xb0b36d,0x9aa668,0xb2b76e], rock:[0x818477,0x9b9179,0x6c7b78], stripe:0xcebd86, road:[0xc7b78a,0xb8a779,0xcebf91], trim:0x29867e, light:0xa9f3d1},
    mine: {index:2,land:[0x657e86,0x68858b,0x738e91,0x617d81,0x77898b], rock:[0x434e65,0x595974,0x59687c], stripe:0x9993aa, road:[0x839291,0x8b9998,0x7a8c8d], trim:0x4d908d, light:0x9ff7e5},
    ash:  {index:3,land:[0x846d6b,0x8d7066,0x766568,0x917669,0x8a6c63], rock:[0x504e59,0x66585d,0x615563], stripe:0xae8272, road:[0xac8974,0x9b8073,0xb08c76], trim:0x9d5448, light:0xffb465}
  };
  const names = Object.keys(themes);
  const point = (region,u,v) => region==='wind' ? [u,v] : region==='mine' ? [v,-u] : [-u,v];
  const orient = (region,x,z) => region==='wind' ? [x,z] : region==='mine' ? [-z,x] : [-x,z];
  const circRect = (x,z,r,cx,cz,hx,hz) => {
    const dx=Math.max(0,Math.abs(x-cx)-hx), dz=Math.max(0,Math.abs(z-cz)-hz);
    return dx*dx+dz*dz<=r*r;
  };
  const bounds = (x,z) => Math.abs(x)<105 && Math.abs(z)<105;
  const sideRooms = { wind:[39,11], mine:[38,12], ash:[38,-12] };
  function outline(region,u,v) {
    const index=themes[region].index,along=(u-55)/34;
    if (Math.abs(along)>=1) return false;
    const ridge=Math.sqrt(1-along*along);
    const shift=(Math.sin(u*.139+index*1.9)*1.55 + Math.sin(u*.067-index)*1.9)*ridge;
    const scallop=2.1*Math.sin(u*.27+index*1.7+Math.sign(v)*2.08)+.85*Math.cos(u*.66+index);
    return Math.abs(v-shift) < ridge*(28.284+scallop);
  }
  // Keep the main approaches, gate shoulders and optional camp clearings level.
  function elevation(region,u,v) {
    if (u<22) return Math.max(0,1.35-Math.max(0,u-14)*.225);
    if(region==='wind'&&u>=38&&u<=40&&v>=10&&v<=12)return 1.08;
    if(region==='wind'&&u>=47&&u<=59&&v>=5&&v<=9)return 0;
    const [roomU,roomV]=sideRooms[region];
    const weight=Math.max(0,Math.min(1,(Math.abs(v)-3)/7, (Math.hypot(u-roomU,v-roomV)-3)/5));
    const k=themes[region].index;
    const relief=1.20+.91*Math.sin(u*.129+k)*Math.cos(v*.14)+.66*Math.sin(v*.19+k)+Math.max(0,(Math.abs(v)-15)/12);
    return Math.max(0,Math.round(weight*relief/.27)*.27);
  }

  window.createExpeditionWorld = function createExpeditionWorld(base,flags) {
    const boxes=base.boxes.slice(), tiles=new Map(), mapCells=[], obstacles=new Map();
    const dynamic={ door:[], opened:[], trail:[], wall:[], rubble:[], raft:[], lowWater:[], highWater:[], bridge:[] };
    const block=(target,x,y,z,w,h,d,color,surface=0,rotation=null)=>{
      const b={x,y,z,w,h,d,color};
      if(surface)b.surface=surface;
      if(rotation)Object.assign(b,rotation);
      target.push(b);
    };
    function makeObstacle(x,z,w,d) {
      const ob={x,z,w:w/2,d:d/2};
      for(let ix=Math.floor((x-ob.w-1)/5);ix<=Math.floor((x+ob.w+1)/5);ix++){
        for(let iz=Math.floor((z-ob.d-1)/5);iz<=Math.floor((z+ob.d+1)/5);iz++){
          const id=key(ix,iz);
          if(!obstacles.has(id))obstacles.set(id,[]);
          obstacles.get(id).push(ob);
        }
      }
    }
    function setTile(x,z,region,h,bridge=false) {
      if(tiles.has(key(x,z)))return;
      const tile={x,z,region,h,bridge};
      tiles.set(key(x,z),tile);
      mapCells.push({x,z,region});
    }
    for(let z=-13;z<=13;z++)for(let x=-14;x<=14;x++){
      if(base.walkable(x,z,0))setTile(x,z,'hub',base.heightAt(x,z));
    }
    let wallMin=0,wallMax=0;
    for(const region of names){
      for(let u=11;u<=90;u++)for(let v=-36;v<=36;v++){
        const island=outline(region,u,v);
        const approach=u<=30 && Math.abs(v)<=2;
        if(!island&&!approach)continue;
        if(region==='wind'&&u>=50&&u<=54)continue;
        if(region==='mine'&&u>=49&&u<=54)continue;
        if(region==='ash'&&u===49){
          wallMin=Math.min(wallMin,v);wallMax=Math.max(wallMax,v);continue;
        }
        const [x,z]=point(region,u,v);
        setTile(x,z,region,elevation(region,u,v),!island);
      }
    }
    function tileAt(x,z) { return bounds(x,z)?tiles.get(key(round(x),round(z))):undefined; }
    const isSecretOpen=()=>!!(flags.trail||flags.secret);
    function fixedFloor(x,z) {
      const land=tileAt(x,z); if(land)return land.h;
      const tx=round(x), tz=round(z);
      if(flags.bridge && tx>=50&&tx<=54&&tz>=6&&tz<=8)return 0;
      if(flags.wall && tx===-49&&Math.abs(tz)<=2)return 0;
      return VOID;
    }
    // The saved state is already settled. A newly pulled chain moves both the model and its supporting surface.
    let progress=flags.sluice?1:0, raftX=flags.sluice?0:6.25, raftY=flags.sluice ? .75 : -2.25, waterY=flags.sluice?-4:-1.8;
    function advanceMechanisms(dt) {
      const next=flags.sluice?Math.min(1,progress+Math.max(0,dt)):0;
      if(next===progress)return;
      progress=next;
      const eased=progress*progress*(3-2*progress);
      raftX=6.25*(1-eased); raftY=-2.25+3*eased; waterY=-1.8-2.2*eased;
    }
    const onRaft=(x,z,r)=>flags.sluice && Math.abs(x-raftX)+r<=1.7 && Math.abs(z+51.5)+r<=1;
    const heightAt=(x,z)=>onRaft(x,z,0)?raftY:fixedFloor(x,z);
    function walkable(x,z,r=.32) {
      if(onRaft(x,z,r))return true;
      if(fixedFloor(x,z)===VOID)return false;
      for(let tx=round(x-r);tx<=round(x+r);tx++)for(let tz=round(z-r);tz<=round(z+r);tz++){
        if(fixedFloor(tx,tz)===VOID && circRect(x,z,r,tx,tz,.5,.5))return false;
      }
      return true;
    }
    function blocked(x,z,r=.32) {
      if(Math.abs(x+49)<=.52+r && z>=wallMin-5-r&&z<=wallMax+5+r &&
         (!flags.wall||Math.abs(z)+r>=2.5))return true;
      if(!isSecretOpen()&&circRect(x,z,r,1,8.30,1.24,.26))return true;
      if(Math.abs(x)<19 && Math.abs(z)<19 && base.blocked(x,z,r))return true;
      const nearby=obstacles.get(key(Math.floor(x/5),Math.floor(z/5)));
      return nearby?nearby.some(o=>circRect(x,z,r,o.x,o.z,o.w,o.d)):false;
    }
    const regionAt=(x,z)=>{
      const land=tileAt(x,z);if(land)return land.region;
      if(Math.max(Math.abs(x),-z)<15)return 'hub';
      return -z>Math.abs(x)?'mine':x>=0?'wind':'ash';
    };
    const windAt=(x,z)=> x>=44.5&&x<=49.5&&Math.abs(z)<=2.2;

    // Helpers in the island's local frame. Travel and landmarks share the same collision coordinates.
    function kit(region) {
      const swap=region==='mine',theme=themes[region];
      const height=(u,v)=>{const [x,z]=point(region,u,v);return heightAt(x,z);};
      function part(u,y,v,w,h,d,color,surface=0,target=boxes,rotation=null){
        const [x,z]=point(region,u,v);
        block(target,x,y,z,swap?d:w,h,swap?w:d,color,surface,rotation);
      }
      function solid(u,v,w,d){
        const [x,z]=point(region,u,v);makeObstacle(x,z,swap?d:w,swap?w:d);
      }
      return {height,part,solid,theme,region};
    }
    const kits=Object.fromEntries(names.map(n=>[n,kit(n)]));
    // Fissure shores have exposed, layered rock. The interior is a continuous relief mesh of box strips.
    for(const region of names){
      const {part,theme}=kits[region];
      for(let u=11;u<=90;u++){
        let start=null,lastColor=0,lastHeight=null;
        function finish(v){
          if(start===null)return;
          const covered=v-start;
          part(u,lastHeight-.18,(start+v-1)/2,1,.36,covered,lastColor,region==='wind'?1:2);
          part(u,(lastHeight-2.8)/2-.18,(start+v-1)/2,1,lastHeight+2.44,covered,theme.rock[0],2);
          start=null;
        }
        for(let v=-36;v<=37;v++){
          const [x,z]=point(region,u,v),tile=tileAt(x,z);
          if(tile?.region!==region || tile.bridge){finish(v);continue;}
          const n=hash(u,v,theme.index);
          const n2=hash(Math.floor(u/3),Math.floor(v/3),theme.index);
          const color=pick(theme.land,n2*.76+n*.24), floor=tile.h;
          if(start===null||color!==lastColor||floor!==lastHeight){finish(v);start=v;lastColor=color;lastHeight=floor;}
          const exposed=[[1,0],[-1,0],[0,1],[0,-1]].filter(([du,dv])=>{
            const [xx,zz]=point(region,u+du,v+dv);return !tileAt(xx,zz);
          });
          if(!exposed.length)continue;
          const depth=3.5+n*2.0;
          part(u,(floor-depth)/2-.19,v,.99,floor+depth-.38,.99,pick(theme.rock,n),2);
          for(const [du,dv] of exposed){
            const stripeY=-.85-.26*Math.floor(n*4);
            part(u+du*.507,stripeY,v+dv*.507,du?.07:.96,.18+n*.15,dv?.07:.96,theme.stripe,2);
            if(n>.64)part(u+du*.51,stripeY-.68,v+dv*.51,du?.12:.65,.15,dv?.12:.65,theme.rock[1],2);
          }
          if(n>.50)part(u,-depth-.34,v,.72,.78,.73,theme.rock[0],2);
          if(region==='mine'&&n>.90)part(u,-depth-.96,v,.36,1,.34,0x81b8ba,2);
        }
      }
      // Long timber causeways are visible from camp; their outer margins are open at each end.
      const bridgeTiles=mapCells.filter(t=>t.region===region&&tileAt(t.x,t.z)?.bridge);
      for(const {x,z} of bridgeTiles){
        const [u,v]=orient(region,x,z),y=heightAt(x,z);
        part(u,y-.15,v,.985,.30,1,pick([0x9d8362,0xa68e67,0xac926c],hash(u,v)),2);
        if(Math.abs(v)===2){
          part(u,y-.37,v,1,.23,.35,0x635e55);
          if(u%3===0){
            part(u,y+.48,v,.21,.96,.21,0x77664f);
            part(u,y+.87,v,.31,.12,.31,theme.stripe);
          }
          if(u>=15&&u<=20)part(u,y+.61,v,1,.075,.085,0xb29c78);
        }
      }
    }
    // The three portals are readable at ground level well before the interactive puzzle.
    function standard(k,u,v,direction=1) {
      const {part,height,theme,solid}=k,y=height(u,v);
      part(u,y+.20,v,.72,.40,.74,theme.rock[1],2);
      part(u,y+1.85,v,.16,3.35,.16,0x815f45);
      part(u,y+3.45,v+direction*.62,.16,.13,1.53,0xd6ae6a);
      for(let j=0;j<5;j++){
        const depth=1.20-j*.095, mid=v+direction*(.12+depth/2);
        part(u,y+3.25-j*.27,mid,.09,.274,depth,j===1?theme.stripe:theme.trim);
      }
      part(u,y+3.70,v,.18,.26,.18,theme.light);
      solid(u,v,.4,.4);
    }
    function lamp(k,u,v) {
      const {height,part,theme,solid}=k,y=height(u,v);
      part(u,y+.12,v,.79,.24,.79,theme.rock[1],2);
      part(u,y+.56,v,.30,.70,.30,theme.rock[0],2);
      part(u,y+.97,v,.60,.18,.58,0xa88c64);
      part(u,y+1.22,v,.36,.38,.36,theme.light);
      part(u,y+1.47,v,.56,.12,.55,theme.rock[0]);
      solid(u,v,.43,.43);
    }
    function inlay(k,u,v,size,color){
      const y=k.height(u,v);
      if(y>VOID)k.part(u,y+.025,v,size,.048,size,color,2);
    }
    function roads(k){
      const {part,theme,height,region}=k;
      const [sideU,sideV]=sideRooms[region],dir=Math.sign(sideV);
      for(let u=20;u<=78;u++)for(let lane=-1;lane<=1;lane++){
        const v=lane+(u%2?.14:-.14),y=height(u,v);
        if(y===VOID||Math.abs(u-65)<4)continue;
        part(u,y+.020,v,.84,.040,.79,pick(theme.road,hash(u,lane)),2);
      }
      // Spurs lead from the central road to each optional reward pavilion.
      for(let i=2;i<Math.abs(sideV);i++){
        const u=sideU+Math.round(Math.cos((i-2)/Math.abs(sideV)*Math.PI)*1.5);
        for(const shift of [-.41,.41]){
          const v=i*dir, y=height(u+shift,v);
          part(u+shift,y+.025,v,.74,.05,.82,pick(theme.road,hash(u+i,i)),2);
        }
      }
      standard(k,24,-3,-1); standard(k,24,3,1);
      lamp(k,31,2.95);lamp(k,43,-3.25);lamp(k,58,3.15);lamp(k,72,-3.25);
      for(let u=57;u<=78;u+=3){
        for(const v of [-1.75,1.75]){
          if(Math.abs(u-65)<3)continue;
          inlay(k,u,v,.22,theme.stripe);
        }
      }
    }
    names.forEach(n=>roads(kits[n]));

    function tower(k){
      const {part,theme,solid,region}=k;
      const cross=region==='wind'?0xb69a6b:region==='mine'?0x689c9b:0xad7460;
      for(let du=-3;du<=3;du++)for(let dv=-3;dv<=3;dv++){
        const d=Math.abs(du)+Math.abs(dv);
        if(d>4)continue;
        const y=k.height(65+du,dv);
        part(65+du,y+.038,dv,.96,.074,.96,d===4?theme.stripe:d===3?theme.trim:theme.road[1],2);
      }
      for(const s of [-1,1]){
        const u=66,v=s*3.55,y=k.height(u,v);
        part(u,y+.22,v,1.28,.44,1.25,theme.rock[0],2);
        part(u,y+.66,v,.95,.44,.93,cross,2);
        for(let j=0;j<5;j++)part(u,y+1.06+.37*j,v,.73-.055*j,.35,.78-.05*j,j===2?theme.stripe:theme.rock[1],2);
        part(u,y+2.82,v,.83,.20,.83,cross);
        part(u,y+3.18,v,.30,.52,.30,theme.light);
        part(u,y+3.53,v,.12,.18,.12,theme.light);
        solid(u,v,1.12,1.12);
      }
    }
    names.forEach(n=>tower(kits[n]));
    // Windward grain terraces, an open reed-organ pavilion and ivory cloth wind pumps.
    function windPump(u,v,s=1){
      const {part,height,solid}=kits.wind,y=height(u,v);
      const b=(a,b,c,w,h,d,color,rotation=null)=>part(u+a*s,y+b*s,v+c*s,w*s,h*s,d*s,color,0,boxes,rotation);
      b(0,.18,0,2.2,.36,2.15,0x887b68);
      for(let j=0;j<5;j++)b(0,.64+j*.59,0,1.46-j*.15,.58,1.35-j*.12,j===1?0xa69674:0xc1ac85);
      b(0,3.43,0,1.19,.41,1.20,0x386f6e);
      b(0,3.79,0,.80,.32,.83,0x538c7d);
      b(0,3.22,.73,.52,.51,.60,0xb18a52);
      const offset=.45;
      for(let blade=0;blade<4;blade++){
        const a=offset+blade*Math.PI/2, cs=Math.cos(a),sn=Math.sin(a);
        b(1.26*cs,3.22+1.26*sn,1.04,2.50,.105,.14,0x8a7151,{rz:a});
        for(let j=0;j<5;j++){
          const r=.87+j*.32, bladeWidth=.36+j*.085;
          b(r*cs-.16*sn,3.22+r*sn+.16*cs,1.13,.335,bladeWidth,.10,
            j===3?0x6da899:j===0?0xc7bd90:0xe2cf99,{rz:a});
        }
      }
      b(0,3.22,1.27,.37,.36,.15,0xf0c674);
      solid(u,v,1.55*s,1.55*s);
    }
    windPump(34,-7,1.04); windPump(44,16,.84); windPump(61,-12,1.24);windPump(77,6,.88);
    function windOrgan(u,v){
      const k=kits.wind;
      for(const side of [-1,1]){
        for(let j=0;j<5;j++){
          const d=.44*j,h=1.15+j*.43, uu=u+side*2.40, vv=v-.90+d, y=k.height(uu,vv);
          k.part(uu,y+.18,vv,.47,.36,.72,0x988e71,2);
          k.part(uu,y+.36+h/2,vv,.29,h,.34,0xb69a62,2);
          k.part(uu,y+.36+h,vv,.40,.12,.44,0xd4b773);
          k.part(uu,y+.34+h,vv+.20,.13,.10,.055,0x526d65);
        }
        k.solid(u+side*2.40,v-.02,.70,2.30);
      }
      standard(k,u+2.1,v-1.9,-1);
      for(let j=-2;j<=2;j++)inlay(k,u+j,v, .77,0xbaba8e);
    }
    windOrgan(39,11);
    function willow(u,v,s){
      const k=kits.wind,y=k.height(u,v),b=(a,dy,c,w,h,d,color,surface=0)=>k.part(u+a*s,y+dy*s,v+c*s,w*s,h*s,d*s,color,surface);
      b(0,1.13,0,.40,2.26,.45,0x776e56);
      b(.26,1.91,-.06,.72,.27,.32,0x877a5d);
      b(.62,2.16,-.06,.25,.62,.29,0x877a5d);
      [[-.46,2.45,.35,1.8],[.54,2.85,-.09,2.1],[1.23,2.45,.05,1.38]].forEach(([a,dy,c,w],i)=>{
        b(a,dy,c,w,.53,w*.80,0x74906c,3);
        b(a+.10,dy+.34,c,w*.85,.30,w*.70,0x92a87a,3);
        b(a+.19,dy+.55,c-.06,w*.58,.17,w*.52,0xb1bd85,3);
        b(a+.27,dy-.36,c+w*.29,w*.49,.38,.23,i%2?0x859e71:0x77976e,3);
      });
      k.solid(u,v,.46*s,.48*s);
    }
    // The mining headframe, cage and rails use local U for the shaft's direction.
    function headframe(u,v,s){
      const k=kits.mine,y=k.height(u,v);
      const b=(a,dy,c,w,h,d,color,surface=0)=>k.part(u+a*s,y+dy*s,v+c*s,w*s,h*s,d*s,color,surface);
      for(const a of [-1,1])for(const c of [-1,1]){
        b(a,.20,c,.68,.4,.68,0x525c67,2);
        b(a,2.16,c,.34,3.66,.34,0x786b62);
        b(a,1.05,c,.39,.25,.39,0x495b67);
        k.solid(u+a*s,v+c*s,.43*s,.43*s);
      }
      for(const c of [-1,1]){
        b(0,2.37,c,2.32,.22,.27,0x877867);
        b(0,4.10,c,2.60,.35,.36,0x77665b);
      }
      for(const a of [-1,1])b(a,4.13,0,.36,.32,2.35,0x716157);
      b(0,4.40,0,2.86,.18,2.82,0x506e79,2);
      for(let j=0;j<3;j++)b(0,4.57+j*.19,0,2.51-j*.61,.19,2.50-j*.59,j===2?0x83a49e:0x637f86,2);
      b(0,3.28,0,.09,2,.09,0x394956);
      b(0,2.25,0,1.05,.19,1.1,0x6b857e,2);
      b(0,1.56,0,1.0,.2,1.07,0x53656b);
      for(const c of [-.44,.44])for(const a of [-.40,.40])b(a,1.9,c,.09,.6,.09,0x72aca9);
    }
    headframe(34,-8,1.12);headframe(63,12,1.40);headframe(76,-9,.76);
    function oreVein(u,v,s,n){
      const k=kits.mine,y=k.height(u,v);
      k.part(u,y+.16*s,v,1.54*s,.32*s,1.32*s,0x505b72,2);
      [[0,0,1.9,.52],[.40,.32,1.12,.34],[-.40,-.12,.87,.30],[-.15,.50,.65,.26]].forEach(([du,dv,h,w],j)=>{
        const c=(n+j)%3===0?[0x727aab,0xadb2e7,0xd3d8fc]:[0x468d96,0x87cec7,0xccedd3];
        k.part(u+du*s,y+(h*.48+.16)*s,v+dv*s,w*s,h*.96*s,w*.85*s,c[0],2);
        k.part(u+(du-.035)*s,y+(h*.78+.16)*s,v+(dv+.08)*s,w*.65*s,h*.45*s,w*.60*s,c[1]);
        k.part(u+du*s,y+(h+.22)*s,v+dv*s,w*.61*s,.20*s,w*.55*s,c[1]);
        k.part(u+du*s,y+(h+.35)*s,v+dv*s,w*.32*s,.10*s,w*.30*s,c[2]);
      });
      if(s>.74)k.solid(u,v,.95*s,.85*s);
    }
    function tramStop(u,v){
      const k=kits.mine,y=k.height(u,v);
      for(let i=-4;i<=3;i++){
        k.part(u+i,y+.046,v+2.25,.29,.09,1.52,0x736e67);
        for(const side of [-1,1])k.part(u+i,y+.12,v+2.25+side*.54,1,.11,.12,0x9baca8,2);
      }
      const cartU=u+.3,cartV=v+2.25;
      k.part(cartU,y+.55,cartV,1.63,.55,1.15,0x596e77,2);
      k.part(cartU,y+.87,cartV,1.85,.16,1.34,0xa3937b,2);
      for(let i=0;i<5;i++)k.part(cartU+(hash(i,1)-.5)*.96,y+1.04,cartV+(hash(i,3)-.5)*.69,.46,.3,.41,i%2?0x6f94a0:0x78b5b0,2);
      for(const s of [-1,1])for(const a of [-.52,.52])k.part(cartU+a,y+.28,cartV+s*.58,.35,.35,.16,0x414f61);
      k.solid(cartU,cartV,1.73,1.2);standard(k,u+2.4,v-2,1);
    }
    tramStop(38,12);
    // Charred coppices and bronze bell yards sit among the stepped basalt flows.
    function deadTree(u,v,s){
      const k=kits.ash,y=k.height(u,v);
      const b=(a,dy,c,w,h,d,color)=>k.part(u+a*s,y+dy*s,v+c*s,w*s,h*s,d*s,color,2);
      b(0,.99,0,.47,1.98,.45,0x594e53);b(-.08,2.12,0,.34,.54,.34,0x655451);
      b(-.20,2.56,0,.22,.44,.22,0x79635a);
      b(-.45,1.40,.06,.85,.22,.27,0x645151);b(-.79,1.78,.06,.20,.68,.23,0x806459);
      b(.35,1.75,-.05,.73,.25,.24,0x6a5351);b(.64,2.0,-.05,.17,.42,.18,0x9b715e);
      b(-.05,.68,.237,.055,.66,.035,0xcd7953);
      k.solid(u,v,.50*s,.50*s);
    }
    function kiln(u,v,s){
      const k=kits.ash,y=k.height(u,v);
      const b=(a,dy,c,w,h,d,color)=>k.part(u+a*s,y+dy*s,v+c*s,w*s,h*s,d*s,color,2);
      b(0,.23,0,2.65,.46,2.5,0x685b60);
      b(0,1.03,0,2.16,1.18,2.05,0x7d625b);
      b(0,1.72,0,2.37,.20,2.28,0x524f58);
      b(0,2.03,0,1.77,.45,1.66,0x947565);
      b(.32,2.80,-.18,.85,1.30,.83,0x665557);b(.32,3.51,-.18,1.05,.22,1.04,0x957b66);
      b(-1.095,.96,0,.08,.82,1.16,0x4b4850);
      for(let j=-1;j<=1;j++)b(-1.15,.71+Math.abs(j)*.035,j*.26,.10,.21,.17,j?0xc77954:0xf2ab66);
      k.solid(u,v,2.21*s,2.03*s);
    }
    kiln(31,-6,1); kiln(62,-11,1.25); kiln(73,8,.85);
    function bellCourt(u,v){
      const k=kits.ash,y=k.height(u,v);
      for(const side of [-1,1]){
        const c=v+side*2;
        k.part(u+1,y+.23,c,.94,.46,.96,0x645b62,2);
        k.part(u+1,y+1.88,c,.52,2.95,.52,0x795e51,2);
        k.part(u+1,y+2.64,c,.60,.27,.60,0xc2875d);
        k.solid(u+1,c,.85,.85);
      }
      k.part(u+1,y+3.55,v,.59,.37,4.8,0x796657,2);
      for(const side of [-1,1]){
        const c=v+side*.75;
        k.part(u+1,y+3.13,c,.09,.48,.09,0x4c5055);
        k.part(u+1,y+2.75,c,.45,.42,.47,0x9e795c);
        k.part(u+1,y+2.47,c,.67,.20,.68,0xcca16a);
        k.part(u+1,y+2.28,c,.16,.20,.16,0x755a53);
      }
      for(let i=-2;i<=2;i++)inlay(k,u+i,v,.61,0xb29477);
    }
    bellCourt(38,-12);
    function basalt(u,v,s){
      const k=kits.ash,y=k.height(u,v);
      [[0,0,1.62,.70],[.43,.16,.91,.53],[-.4,-.09,1.15,.54]].forEach(([du,dv,h,w],i)=>{
        const x=u+du*s,z=v+dv*s;
        k.part(x,y+h*s/2,z,w*s,h*s,w*.84*s,i?0x665e65:0x554f5c,2);
        k.part(x,y+(h+.045)*s,z,w*.92*s,.09*s,w*.78*s,i?0x998078:0xa9816d,2);
        if(!i)k.part(x-w*.505*s,y+h*.48*s,z,.035*s,.58*s,.055*s,0xcf7555);
      });
      if(s>.78)k.solid(u,v,1.08*s,.76*s);
    }
    // Offset groves deliberately leave the road, ledges, stations and approach lanes unoccupied.
    const reserved={
      wind:[[39,11],[34,-7],[44,16],[61,-12],[77,6],[56.5,7]],
      mine:[[38,12],[34,-8],[63,12],[76,-9]],
      ash:[[38,-12],[31,-6],[62,-11],[73,8]]
    };
    for(const region of names){
      const k=kits[region],index=k.theme.index;
      for(let u=25;u<=86;u+=3)for(let v=-28;v<=28;v+=3){
        const du=u+(hash(u,v,index)-.5)*1.45,dv=v+(hash(v,u,index)-.5)*1.45;
        const [x,z]=point(region,du,dv),y=k.height(du,dv);
        if(y===VOID|| !walkable(x,z,.8) || Math.abs(dv)<4.7)continue;
        if(reserved[region].some(([a,b])=>Math.hypot(du-a,dv-b)<4.4))continue;
        if(Math.abs(du-sideRooms[region][0])<2.6 && Math.abs(dv)<Math.abs(sideRooms[region][1])+2)continue;
        if(du>=46&&du<=56&&Math.abs(dv)<11)continue;
        const n=hash(u,v,index+74),s=.64+hash(v,u,32)*.66;
        if(region==='wind'&&n<.24)willow(du,dv,s);
        if(region==='mine'&&n<.32)oreVein(du,dv,s,Math.floor(n*42));
        if(region==='ash'&&n<.13)deadTree(du,dv,s);
        else if(region==='ash'&&n<.30)basalt(du,dv,s);
        if(n>.51&&n<.79){
          for(let j=0;j<3;j++){
            const a=du+(hash(j+u,v)-.5)*1.2,c=dv+(hash(j,v+u)-.5)*1.2,ground=k.height(a,c);
            if(ground===VOID)continue;
            if(region==='wind'){
              k.part(a,ground+.23,c,.085,.46,.085,0x81916a);
              k.part(a+.05,ground+.49,c,.13,.21,.13,j%2?0xd6c181:0xe5ca82);
            }else if(region==='mine'){
              k.part(a,ground+.16,c,.10,.32,.10,0xa8bda7);
              k.part(a,ground+.34,c,.31,.11,.31,j%2?0x63a79e:0x7db6a3);
            }else{
              k.part(a,ground+.05,c,.39,.10,.29,0x5e575d,2);
              k.part(a-.04,ground+.11,c,.17,.04,.09,j%2?0xb06b58:0xc08063);
            }
          }
        }
      }
    }
    const wk=kits.wind,mk=kits.mine,ak=kits.ash;
    // Turquoise arrow feathers and vanes face the opposite lip across a five-cell opening.
    for(const u of [45,46.4,47.8]){
      for(let step=0;step<3;step++)for(const side of (step===0?[1]:[-1,1])){
        const x=u-step*.235,z=side*step*.27;
        wk.part(x,.068,z,.40,.08,.28,step===0?0xe6d39b:0x61afa1);
      }
    }
    for(const v of [-2.75,2.75]){
      for(const u of [48.5,55.6]){
        const h=wk.height(u,v);
        wk.part(u,h+.17,v,.78,.34,.78,0x8d8c71,2);
        wk.part(u,h+1.09,v,.23,1.57,.23,0x837c66);
        wk.part(u,h+1.97,v,.25,.25,.25,0xe4c782);
        for(let j=0;j<4;j++)wk.part(u+.2+j*.31,h+1.74+j*.07,v,.32,.45-j*.06,.12,j===1?0xf0d9a2:0x5ca399);
        wk.solid(u,v,.60,.60);
      }
    }
    for(let u=50;u<=54;u++){
      for(let v=6;v<=8;v++)wk.part(u,-.13,v,.96,.26,1,hash(u,v)>.5?0xac9672:0xba9e76,2,dynamic.bridge);
      for(const v of [5.75,8.25])wk.part(u,-.36,v,1,.27,.22,0x615e56,0,dynamic.bridge);
    }
    for(const u of [49,55])for(const v of [5.43,8.56]){
      wk.part(u,.56,v,.24,1.12,.24,0x766e5b);
      wk.part(u,.88,v,.40,.19,.4,0xc8ac70);
      wk.solid(u,v,.25,.25);
    }
    // Capped rails and the winch stay put as the water drops and the central ore float rises.
    for(let u=43;u<=48;u++){
      mk.part(u,.053,0,.23,.10,2.22,0x726d67);
      for(const v of [-.83,.83])mk.part(u,.13,v,.98,.08,.15,0xa6a89a,2);
    }
    for(const side of [-1,1]){
      const v=side*2.45;
      for(const u of [47.2,55.6]){
        mk.part(u,.15,v,1.07,.30,.98,0x63777b,2);
        mk.part(u,.99,v,.57,1.40,.54,0x716a62,2);
        mk.part(u,1.73,v,.76,.20,.76,0xa0947a);
        mk.solid(u,v,.70,.70);
      }
    }
    for(const dv of [-.95,.95]){
      mk.part(51.5,.41,dv,1.92,.52,.30,0x49666f,2,dynamic.raft);
      mk.part(51.5,.65,dv,1.96,.14,.38,0xbc9b6e,2,dynamic.raft);
    }
    for(let j=0;j<5;j++)mk.part(50.7+j*.40,.65,0,.389,.20,3.4,j%2?0x94a89c:0x879c91,2,dynamic.raft);
    for(const v of [-1.43,1.43])mk.part(51.5,.765,v,1.82,.03,.09,0xf1ca88,0,dynamic.raft);
    // A pale current between the cliff faces also marks their depth. Both water states lie below the player.
    for(let v=-22;v<=22;v++){
      const low=-4.0-.07*Math.cos(v*.29),high=-1.8-.07*Math.cos(v*.29);
      const c=pick([0x447f89,0x4e8992,0x538d95],hash(v,4,16));
      mk.part(51.5,high,v,5.98,.11,.99,c,0,dynamic.highWater);
      mk.part(51.5,low,v,5.98,.11,.99,c,0,dynamic.lowWater);
      if(v%3===0){
        mk.part(51.5+.7*Math.sin(v*.6),high+.064,v,.13,.03,.82,0x8ccac2,0,dynamic.highWater);
        mk.part(51.5+.7*Math.sin(v*.6),low+.064,v,.13,.03,.82,0x7bbab9,0,dynamic.lowWater);
      }
    }
    {
      const u=48,v=5.15,y=mk.height(u,v);
      mk.part(u,y+.27,v,.80,.54,1.82,0x657479,2);
      mk.part(u,y+.95,v,.36,1.00,.35,0x7b6b5f);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        mk.part(u-.19,y+1.32+Math.cos(a)*.59,v+Math.sin(a)*.59,.19,.31,.31,0xba9970);
      }
      mk.part(u-.21,y+1.32,v,.16,1.12,.10,0x9c825f);
      mk.part(u-.21,y+1.32,v,.16,.10,1.12,0x9c825f);
      mk.solid(u,v,.62,1.6);
    }
    // Basalt curtain blocks the entire western island, including both tips. Only the scored seam breaks.
    for(let v=wallMin-3;v<=wallMax+3;v++){
      const gap=Math.abs(v)<=2, noise=hash(49,v,7),target=gap?dynamic.wall:boxes;
      const ground=ak.height(48,v);
      const foot=ground===VOID?-.65:ground;
      const top=gap?2.35+(Math.abs(v)===2?.39:0):foot+2.5+.45*Math.floor(noise*4);
      ak.part(49,(top-3.2)/2,v,1.05,top+3.2,.998,gap?0x91776d:pick(ak.theme.rock,noise),2,target);
      ak.part(49,top+.12,v,1.13,.24,.98,gap?0xb39278:0x9d8073,2,target);
      if(v%3===0 && !gap){
        ak.part(49,top+.58,v,.83,.7,.78,0x746168,2);
        ak.part(49,top+1,v,.59,.18,.68,0x967768,2);
      }
      if(gap){
        const zig=(v+2)%3*.21;
        ak.part(48.451,top*.50+zig,v,.075,.12,.75,0xf1a165,0,target);
        ak.part(48.449,top*.64+zig,v+.32,.075,.52,.09,0xd78254,0,target);
        ak.part(49,-.15,v,1,.30,1,0xa58973,2,dynamic.rubble);
        if(Math.abs(v)===2)ak.part(49,.12,v+Math.sign(v)*.17,.72,.24,.40,0x9b7d6b,2,dynamic.rubble);
      }
    }
    for(const side of [-1,1]){
      ak.part(48.21,.18,side*3,1.45,.36,1.26,0x856f64,2);
      ak.part(48.21,.80,side*3,.80,.90,.80,0x806765,2);
      ak.part(48.21,1.37,side*3,.97,.22,.95,0xc59670);
      ak.solid(48.21,side*3,.82,.90);
    }
    // A roofless chamber at the southern rim of camp. The front lintel leaves a readable doorway.
    const stone=[0x627b78,0x718680,0x788b80,0x697d77];
    const hub=(x,y,z,w,h,d,c,target=boxes)=>block(target,x,y,z,w,h,d,c,2);
    for(const x of [-.47,2.47]){
      for(let j=0;j<4;j++)for(let i=0;i<3;i++)hub(x,.24+j*.42,8.65+i*.83,.48,.40,.80,stone[(i+j)%4]);
      hub(x,1.78,9.51,.59,.15,2.66,0x8b9b70);
      makeObstacle(x,9.50,.47,2.54);
    }
    for(let i=0;i<3;i++)for(let j=0;j<4;j++)hub(-.02+i*1.02,.23+j*.42,10.91,.99,.40,.47,stone[(i+j+1)%4]);
    hub(1,1.79,10.91,3.00,.15,.59,0x87986a);
    makeObstacle(1,10.91,3.0,.47);
    for(const x of [-.43,2.43]){
      hub(x,1.08,8.28,.58,2.16,.60,0x687e79);
      hub(x,2.20,8.28,.73,.18,.73,0x94a183);
      makeObstacle(x,8.28,.58,.60);
    }
    hub(1,2.43,8.28,3.56,.36,.61,0x84948b);
    hub(1,2.68,8.28,2.70,.16,.54,0x83956b);
    for(let side of [-1,1]){
      for(let j=0;j<5;j++){
        const color=j%2?0x63807a:0x6b827c;
        hub(1+side*.59,.20+j*.405,8.30,1.15,.389,.39,color,dynamic.door);
      }
      hub(1+side*1.20,.89,8.30,.12,1.60,.47,0xae9568,dynamic.opened);
      hub(1+side*.24,1.12,8.081,.18,.18,.035,0xc8b376,dynamic.door);
    }
    for(let i=0;i<5;i++)hub(1,.055,7.29+i*.54,.40,.07,.16,0xa1d4b6,dynamic.trail);
    for(const n of names){
      const k=kits[n];
      for(const u of [16,18,20]){
        const y=k.height(u,0);
        for(const side of [-1,1])k.part(u,y+.048,side*.76,.39,.07,.15,k.theme.light,0,dynamic.trail);
      }
    }
    let stateKey=-1, lastProgress=-1, visible=[];
    function dynamicBoxes(){
      const gate=isSecretOpen();
      const current=(gate?1:0)|(flags.trail?2:0)|(flags.wall?4:0)|(flags.sluice?8:0)|(flags.bridge?16:0);
      if(current!==stateKey||progress!==lastProgress){
        stateKey=current; lastProgress=progress;
        let water=dynamic.highWater,raft=[];
        if(flags.sluice){
          water=progress===1?dynamic.lowWater:dynamic.highWater.map(b=>({...b,y:b.y+waterY+1.8}));
          raft=progress===1?dynamic.raft:dynamic.raft.map(b=>({...b,x:b.x+raftX,y:b.y+raftY-.75}));
        }
        visible=[...(gate?dynamic.opened:dynamic.door),...(flags.wall?dynamic.rubble:dynamic.wall),
          ...water,...raft,...(flags.trail?dynamic.trail:[]),...(flags.bridge?dynamic.bridge:[])];
      }
      return visible;
    }
    return {...base,boxes,heightAt,walkable,blocked,regionAt,windAt,mapCells,dynamicBoxes,advanceMechanisms};
  };
})();
