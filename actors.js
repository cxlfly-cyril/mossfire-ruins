// Original voxel figures for the Moss Vault arena. Dimensions are in world units.
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  function mix(a, b, t) {
    const r = Math.round((a >> 16) * (1 - t) + (b >> 16) * t);
    const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
    const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
    return (r << 16) | (g << 8) | bl;
  }
  // All figures share a local coordinate system with their face toward +Z.
  function rig(actor, add, time) {
    const yaw = actor.angle || 0, s = Math.sin(yaw), c = Math.cos(yaw);
    const flash = Math.min(0.76, Math.max(0, actor.hurt || 0));
    return (x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0, glow = 0) => {
      add({x: actor.x + x * c + z * s, y: actor.y + y, z: actor.z + z * c - x * s,
        w, h, d, color: flash ? mix(color, 0xfff4d8, flash) : color,
        ry: yaw + ry, rx, rz, glow});
    };
  }
  const heroInk = {dark:0x23374b, tunic:0x245c75, leather:0x7f4736, boot:0x423b42,
    belt:0x543a31, skin:0xe3aa80, shade:0xbe7b57, hair:0x5d3933,
    ivory:0xffe9bc, seam:0xd6bb91, red:0xbb3e37, scarlet:0xff664c,
    steel:0x58b8ce, edge:0xc1fcf2, brass:0xf5bd64};
  function hero(actor, add, time) {
    const part=rig(actor,add,time), p=heroInk;
    const size=1.13;
    const b=(x,y,z,w,h,d,...ink)=>part(x*size,y*size,z*size,w*size,h*size,d*size,...ink);
    const step = actor.moving ? Math.sin(time * 11.5) : 0;
    const up = actor.grounded === false;
    const stride = up ? 0.52 : step;
    const bob = up ? 0.03 : Math.abs(step) * 0.045;
    const swing = actor.attackT || 0;
    // Boot, cuff, knee, and bent thigh on each side provide a readable walking cycle.
    for (const side of [-1,1]) {
      const forward = side * stride;
      const legY = up ? (side === 1 ? 0.22 : 0.12) : Math.max(0,forward) * 0.08;
      b(side*.168,.20+legY,.08+forward*.22,.258,.23,.39,p.boot,0,forward*.12);
      b(side*.168,.326+legY,.014+forward*.17,.245,.09,.267,p.leather);
      b(side*.168,.492+legY*.5,.014+forward*.12,.236,.30,.244,p.dark,0,-forward*.40);
      b(side*.168,.48+legY*.45,.132+forward*.12,.19,.085,.058,p.tunic,0,-forward*.4);
    }
    b(0,.72+bob,0,.54,.30,.32,p.dark);
    b(0,1.02+bob,0,.57,.46,.35,p.tunic);
    b(0,.848+bob,.018,.59,.103,.36,p.belt);
    b(-.065,.85+bob,.211,.105,.10,.034,p.brass);
    b(-.285,.83+bob,-.025,.16,.18,.22,p.leather);
    b(.09,1.035+bob,.19,.085,.36,.042,p.leather,0,0,-.57);
    // Brass clasp, scarf and two trailing ends stay visible from a rear camera.
    b(0,1.28+bob,.005,.59,.14,.41,p.red);
    b(-.12,1.21+bob,.21,.26,.113,.056,p.scarlet);
    b(.24,1.27+bob,.217,.068,.07,.043,p.brass);
    b(-.215,1.03+bob,-.26,.125,.42,.11,p.red,0,.22,-.09);
    b(-.23,.81+bob,-.35+Math.sin(time*6)*.04,.13,.13,.12,p.scarlet);
    b(.04,1.02+bob,-.23,.30,.33,.15,p.leather);
    b(.04,1.085+bob,-.323,.32,.12,.065,p.seam);
    b(.04,1.02+bob,-.358,.06,.08,.028,p.brass);
    // Ivory hood frames an open face with an asymmetric dark fringe.
    b(0,1.54+bob,-.03,.55,.48,.48,p.ivory);
    b(0,1.81+bob,-.032,.43,.079,.39,p.ivory);
    b(0,1.53+bob,.207,.396,.305,.069,p.skin);
    b(-.213,1.55+bob,.203,.075,.39,.11,p.seam);
    b(.213,1.55+bob,.203,.075,.39,.11,p.ivory);
    b(0,1.715+bob,.212,.48,.105,.108,p.seam);
    b(-.05,1.656+bob,.25,.28,.086,.052,p.hair);
    b(-.145,1.607+bob,.25,.077,.11,.056,p.hair);
    b(-.093,1.546+bob,.249,.047,.059,.031,p.dark);
    b(.102,1.546+bob,.249,.047,.059,.031,p.dark);
    b(.019,1.484+bob,.258,.059,.043,.049,p.shade);
    b(.15,1.437+bob,.251,.043,.039,.027,p.shade);
    // Enamel helmet with a brass brow and a swept vermilion horsehair crest.
    b(0,1.76+bob,-.03,.60,.15,.535,0x24475d);
    b(0,1.86+bob,-.045,.49,.13,.46,0x32758a);
    b(-.09,1.94+bob,-.09,.25,.06,.28,0x64a3a0);
    b(0,1.716+bob,.254,.52,.055,.065,p.brass);
    for(const side of [-1,1]){
      b(side*.275,1.57+bob,-.03,.085,.27,.36,0x37677b);
      b(side*.312,1.62+bob,.085,.055,.105,.094,p.brass);
      b(side*.19,1.43+bob,-.228,.173,.14,.08,0x2e5268);
    }
    for(let j=0;j<6;j++){
      const wave=Math.sin(time*6-j*.6)*(actor.moving?.047:.018);
      b(wave,2.0+bob+.11*Math.sin(j*.72)-.031*j,-.04-j*.102,
        .13+.028*Math.sin(j*.6),.18,.13,j<2?0xffad65:j<4?0xf5634a:0xa7354d);
    }
    // Embroidered half-cloak, stepped hem bending back with the walk cycle.
    const mantle=['ddrrrrr','drrrrhr','rrrrrhr','rrgrrrr','rgwgrrr','rrgrrrd','rrrrrdd','rrrdd  ','rr     '];
    const dye={d:0x882d49,r:0xcc3c48,h:0xf36a51,g:0xffbf70,w:0xffe3ac};
    mantle.forEach((row,j)=>{
      const z=-.343-j*.017+(actor.moving?.028:.012)*Math.sin(time*6-j*.46);
      for(let k=0;k<row.length;k++)if(dye[row[k]])b((k-3)*.094-.055,1.32+bob-j*.081,z,.094,.082,.083,dye[row[k]]);
    });
    b(-.39,1.26+bob,-.01,.29,.14,.35,0x9d6945);
    b(-.40,1.34+bob,-.025,.24,.095,.31,p.brass);
    b(-.427,1.397+bob,-.02,.13,.045,.20,p.ivory);
    // Sword is carried on the right; the whole blade, guard and hand pivot together.
    const cut = swing ? Math.sin(Math.PI * swing) : 0;
    const az = swing ? -1.2 + 2.65 * swing : .28;
    const lean = swing ? .59 + .82 * cut : .50;
    const armZ = swing ? .26 + .10 * cut : .045 - step*.115;
    b(.37,1.14+bob,.01,.215,.215,.29,p.seam);
    b(.38,.985+bob,armZ*.6,.204,.234,.217,p.tunic,0,lean*.2);
    b(.397,.86+bob,armZ,.19,.16,.199,p.leather,0,lean*.3);
    b(-.365,1.13+bob,-.009,.196,.22,.28,p.seam);
    b(-.382,.98+bob,step*.104,.175,.24,.202,p.tunic,0,-step*.33);
    b(-.378,.818+bob,step*.13,.17,.13,.185,p.skin);
    function swordPiece(at,w,h,d,col,g=0) {
      const radius=at*Math.sin(lean);
      b(.43+Math.sin(az)*radius,.86+bob+Math.cos(lean)*at,armZ+Math.cos(az)*radius,
        w,h,d,col,az,lean,0,g);
    }
    swordPiece(-.11,.115,.09,.116,p.brass);
    swordPiece(.045,.094,.25,.095,p.belt);
    swordPiece(.195,.36,.09,.13,p.brass);
    swordPiece(.52,.215,.59,.084,p.steel);
    swordPiece(.78,.15,.25,.077,p.edge,.11);
    swordPiece(.934,.087,.13,.068,p.edge,.16);
    if (swing>.12 && swing<.84) {
      for (let i=0;i<4;i++) {
        const a=az-.17*i;
        b(.4+Math.sin(a)*.89,1.22+bob+.04*i,.23+Math.cos(a)*.89,
          .23-.034*i,.047,.076,i%2?0x9be4dc:0xe4ffef,a,0,0,.35);
      }
    }
  }

  const terracotta={hide:0xb7613e, hot:0xef9151, mane:0x713e42, feet:0x473a48,
    horns:0xe6bf88, tip:0xffe9b4, eye:0xffd76a};
  function ram(a,add,time) {
    const b=rig(a,add,time), p=terracotta;
    const wind=a.phase==='windup', dash=a.phase==='attack', step=a.moving?Math.sin(time*(dash?21:10)):0;
    const dip=wind?-.16:dash?-.1:0, bob=.045*Math.abs(step);
    for (const x of [-.35,.35]) for (const z of [-.35,.34]) {
      const k = step * (x*z>0 ? 1 : -1);
      b(x,.32+.06*Math.max(0,k),z+.09*k,.22,.32,.235,p.mane,0,-.34*k);
      b(x,.13+.08*Math.max(0,k),z+.14*k+.035,.24,.18,.29,p.feet);
    }
    b(0,.65+bob,-.07,.91,.6,1.16,p.hide);
    b(0,.9+bob,-.09,.75,.25,.96,p.hot);
    b(0,.75+bob,-.69,.27,.21,.33,p.mane,0,-.45);
    b(0,.85+bob,.40,.99,.63,.49,p.mane);
    for (let i=0;i<3;i++) b(0,1.14+bob+.05*i,.17+i*.15,.35+.08*i,.10,.18,p.hot);
    b(0,.88+bob+dip,.72,.65,.5,.46,p.hide);
    b(0,.7+bob+dip,.98,.54,.22,.28,p.mane);
    for (const side of [-1,1]) {
      b(side*.27,.93+bob+dip,.946,.117,.083,.042,wind?0xfff1c7:p.eye,0,0,-side*.22,.25);
      b(side*.36,1.02+bob+dip,.65,.24,.28,.34,p.horns,0,0,-side*.45);
      b(side*.54,1.17+bob+dip,.69,.25,.24,.29,p.horns,0,0,-side*.44);
      b(side*.66,1.23+bob+dip,.85,.16,.18,.32,p.tip,0,-.24);
      b(side*.66,1.16+bob+dip,1.03,.13,.16,.16,p.tip,0,-.3);
      b(side*.218,.717+bob+dip,1.118,.087,.17,.10,p.tip,0,.22);
    }
    // Segmented dorsal plates and warm bands give the charging beast a ridged back.
    for(let j=0;j<5;j++){
      const z=-.48+j*.175, lift=.13*Math.sin((j+1)*.5);
      b(0,1.08+bob+lift,z,.26,.26,.14,0xb85637,0,-.22);
      b(0,1.24+bob+lift,z-.036,.16,.12,.11,0xffc166);
      for(const side of [-1,1])b(side*.462,.73+bob,z,.045,.21,.07,0xe89548,0,-.28);
    }
    if (wind) {
      for(let i=0;i<3;i++) b(0,.049,1.45+i*.64,.24-i*.045,.035,.36,0xf38947,0,0,0,.4);
    }
  }

  function wisp(a,add,time) {
    const b=rig(a,add,time), wind=a.phase==='windup', attack=a.phase==='attack';
    const float=1.1+Math.sin(time*2.9+a.x*.31)*.13;
    const spread=wind?.19:attack?.32:0;
    b(0,float,0,.59,.72,.52,0x513f86);
    b(0,float+.42,0,.44,.20,.43,0x8464af);
    b(0,float+.56,-.035,.26,.13,.25,0xb58dd1);
    b(0,float-.27,.01,.72,.17,.56,0x7661a6);
    b(0,float-.445,.005,.46,.19,.43,0x574b8c);
    b(0,float-.62,-.05,.22,.16,.26,0x8a71c3);
    b(0,float+.025,.28,.45,.285,.085,0x302e57);
    b(0,float+.033,.336,.22,.14,.045,0xffc4ff,0,0,0,.62);
    b(0,float+.033,.36,.07,.18,.029,0xfff3ec,0,0,0,.75);
    for(const side of [-1,1]) {
      b(side*.337,float+.055,-.04,.15,.44,.33,0xae82cf,0,0,-side*.32);
      b(side*(.48+spread),float+.09,-.05,.20,.36,.21,0x8454a7,0,.11,side*.47);
      b(side*(.66+spread),float+.32,-.079,.14,.30,.16,0xd09de8,0,.15,side*.55,.1);
      b(side*(.72+spread),float+.485,-.12,.105,.14,.13,0xf5c8ff,0,.17,side*.48,.26);
      const orbit=time*2.2+side*Math.PI*.5;
      b(.68*Math.sin(orbit),float-.48+.12*Math.cos(orbit),.49*Math.cos(orbit),
        .115,.18,.115,0xc89cf7,orbit,.11,.45,.32);
    }
    for(let j=0;j<6;j++){
      const turn=j*TAU/6+time*.95, r=.70+spread;
      b(Math.sin(turn)*r,float+.63+Math.sin(turn*2)*.085,Math.cos(turn)*r,.11,.24,.11,0xefa1ff,turn,.10,.30,.5);
    }
    if(wind || attack) {
      const power=wind?.12+.29*a.phaseT:.38;
      b(0,float+.045,.61,power,power,power,0xf6b4ff,time*4,.48,.69,.75);
    }
  }

  function golem(a,add,time) {
    const b=rig(a,add,time), wind=a.phase==='windup', swing=a.phase==='attack';
    const power=wind?a.phaseT:swing?Math.max(0,1-a.phaseT*2.7):0;
    const step=a.moving?.12*Math.sin(time*6):0;
    const stone=0x486b69, shadow=0x374f54, chalk=0x7d9e8d, moss=0x86a166, amber=0xffcf75;
    for(const s of [-1,1]) {
      b(s*.41,.20+Math.max(0,s*step),s*step*1.3+.09,.49,.37,.62,shadow,0,s*step);
      b(s*.4,.51+Math.max(0,s*step),s*step,.46,.39,.48,stone,0,s*step);
      b(s*.41,.68,0,.41,.21,.4,chalk);
    }
    b(0,.89,0,.89,.37,.6,shadow);
    b(0,1.36,0,1.17,.70,.74,stone);
    b(0,1.63,.02,1.26,.26,.78,chalk);
    b(0,1.38,.397,.36,.40,.068,shadow);
    b(.005,1.39,.441,.158,.265,.038,0x7dd9b4,0,0,-.29,.24);
    b(.13,1.30,.445,.087,.059,.04,0xaaaa76,0,0,0,.17);
    b(0,1.84,-.04,.52,.33,.44,shadow);
    b(0,2.10,.06,.71,.47,.62,chalk);
    b(0,2.14,.39,.57,.18,.09,shadow);
    b(0,2.14,.44,.48,.061,.028,wind?0xffe5a3:amber,0,0,0,.44);
    b(-.16,2.36,-.03,.54,.13,.52,moss);
    b(-.29,2.46,-.06,.17,.18,.15,0xa8ba77);
    b(.226,2.38,-.13,.22,.12,.22,0xb4b59a);
    for(const s of [-1,1]) {
      const bias=s<0?-.055:.055;
      b(s*.79,1.65+.28*power,-.035,.57,.47,.66,chalk,0,0,s*(.06+.30*power));
      b(s*.80,1.89+.27*power,-.06,.53,.11,.59,moss);
      b(s*.90,1.42+.54*power,bias+.13*power,.39,.42,.45,shadow,0,-power*.83,s*.15);
      b(s*.986,1.10+power*1.04,bias+.10+.21*power,.52,.55,.53,stone,0,-power*.65,s*(.10+.2*power));
      b(s*.99,.849+power*1.04,bias+.165+.21*power,.54,.19,.59,chalk,0,-power*.45);
      for (let k=0;k<2;k++) b(s*(.89+k*.19),.96+power*1.04,bias+.405+.12*power,.095,.12,.055,0x8eaa96);
    }
    // A brazier-like core and sprouts make the guardian readable from the rear.
    for(const side of [-1,1]){
      b(side*.29,1.41,-.40,.134,.40,.095,0x1e5057);
      b(side*.29,1.45,-.46,.067,.19,.035,0x86f4d4,0,0,0,.45);
      b(side*.79,2.02+.27*power,-.09,.18,.24,.18,0x58866a);
      b(side*.84,2.17+.27*power,-.12,.11,.16,.10,0xc1d86b);
    }
    if(wind) {
      const r=1.65+power*.73;
      for(let i=0;i<16;i++) {
        const a=i*TAU/16;
        b(r*Math.sin(a),.053,r*Math.cos(a),.39,.04,.09,0xe0aa5e,a,0,0,.25);
      }
    }
  }

  function effects(state,add) {
    for (const p of state.projectiles || []) {
      const t=state.time*5;
      add({x:p.x,y:p.y,z:p.z,w:.22,h:.22,d:.34,ry:p.angle||0,rz:t,color:0xffb8ff,glow:.65});
      add({x:p.x,y:p.y,z:p.z,w:.135,h:.39,d:.135,rx:t,ry:t,rz:.55,color:0xd885ef,glow:.45});
    }
    for(const fx of state.effects || []) {
      const t=Math.max(0,Math.min(1,fx.t||0)), left=1-t;
      const count=fx.type==='slam'?16:fx.type==='defeat'?11:fx.type==='swing'?0:6;
      for(let j=0;j<count;j++) {
        const a=j*TAU/count+(fx.angle||0), slam=fx.type==='slam';
        const r=slam?.5+t*2.15:.12+t*(.5+.55*(j%3)/2);
        const size=slam?.16+left*.12:.07+left*.069;
        const y=slam?.08: .27+Math.sin(Math.PI*t)*(.35+.13*(j%4));
        add({x:fx.x+r*Math.sin(a),y:fx.y+y,z:fx.z+r*Math.cos(a),
          w:slam?.42:size,h:slam?.065:size,d:slam?.12:size,ry:a,rz:slam?0:a+t,
          color:slam?0xffce71:fx.type==='defeat'?0xacccc1:0xffe6a1,glow:.26});
      }
    }
  }

  window.drawVaultActors = (state,add) => {
    hero(state.player,add,state.time);
    for(const actor of state.enemies) {
      if (actor.hp<=0) continue;
      if (actor.type==='ram') ram(actor,add,state.time);
      if (actor.type==='wisp') wisp(actor,add,state.time);
      if (actor.type==='golem') golem(actor,add,state.time);
    }
    effects(state,add);
  };
})();
