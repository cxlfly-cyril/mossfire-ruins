// Exploration state shared by the island terrain, combat simulation, and field journal.
(() => {
  'use strict';

  const SAVE = 'mossfire.expedition.v1';
  const TAU = 2 * Math.PI;
  const camp = {x:0,z:2,label:'苔火营地'};
  const lamp = {x:0,z:4.5,label:'营地风暴灯'};
  const door = {x:1,z:7,label:'刻纹石门'};
  const kit = {x:1,z:10,label:'旧勘探队的工具箱'};
  const altar = {x:0,z:-6,label:'原岛祭坛'};
  const wind = {x:48,z:0,label:'上升风口'};
  const winch = {x:56.5,z:7,label:'吊桥绞盘'};
  const sluice = {x:0,z:-46,label:'矿渠拉环'};
  const wall = {x:-49,z:0,label:'回声裂墙'};
  const horn = {x:-42,z:2.5,label:'唤兽铜角'};
  const towers = [
    {id:'east',label:'风鸣灯塔',region:'东岛 · 风琴高地',x:65,z:0,checkpoint:{x:62,z:0},color:0xffb53e,light:0xffe8a2},
    {id:'north',label:'潮汐灯塔',region:'北岛 · 沉潮矿渠',x:0,z:-65,checkpoint:{x:0,z:-62},color:0x5cdacb,light:0xc3fff1},
    {id:'west',label:'余烬灯塔',region:'西岛 · 灰烬钟庭',x:-65,z:0,checkpoint:{x:-62,z:0},color:0xf18176,light:0xffcf95}
  ];
  const stores = [
    {id:'eastCache',label:'风琴亭遗箱',x:39,z:11,type:'wisp',dx:-1.8,dz:-2.2},
    {id:'northCache',label:'矿工补给箱',x:12,z:-38,type:'golem',dx:-2,dz:1.4},
    {id:'westCache',label:'守钟人遗箱',x:-38,z:-12,type:'golem',dx:1.7,dz:1.7}
  ];
  const patrols = [
    {id:'eastWatch',type:'ram',x:34,z:-2},
    {id:'northWatch',type:'wisp',x:-2,z:-34},
    {id:'westWatch',type:'wisp',x:-33,z:2}
  ];
  const initial = {
    lantern:false,trail:false,stone:false,hook:false,bridge:false,sluice:false,wall:false,
    east:false,north:false,west:false,eastCache:false,northCache:false,westCache:false,
    bossSummoned:false,won:false,checkpoint:'camp'
  };
  const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
  const targetAt = p => ({x:p.x,z:p.z,label:p.label});

  function createExpeditionQuest() {
    const flags = {...initial};
    let game, world, boss, gateRam, flight, clock=0, cooldown=0, lostTime=0;
    let note='', noteTime=0, saved=false;
    const waves=[], sentries=new Map();

    function readSave() {
      try {
        const data=JSON.parse(window.localStorage.getItem(SAVE));
        if (!data || data.version!==1 || !data.flags) return;
        for (const key of Object.keys(initial)) {
          if (typeof initial[key]==='boolean') flags[key]=data.flags[key]===true;
        }
        flags.checkpoint=towers.some(t=>t.id===data.flags.checkpoint && flags[t.id]) ? data.flags.checkpoint : 'camp';
        saved=true;
      } catch { /* Storage may be unavailable on private or file origins. */ }
    }
    function save() {
      try {
        window.localStorage.setItem(SAVE,JSON.stringify({version:1,flags}));
        saved=true;
      } catch { saved=false; }
    }
    readSave();
    function say(text,seconds=4) { note=text; noteTime=seconds; }
    const litCount = () => towers.filter(t=>flags[t.id]).length;
    const supplies = () => stores.filter(s=>flags[s.id]).length;
    const player = () => game.state.player;
    const at = (p,r) => distance(player(),p)<=r;
    const floor = (x,z,fallback=0) => {
      const y=world.heightAt(x,z);
      return Number.isFinite(y)&&y>-4 ? y : fallback;
    };
    function free(x,z,r=.36) {
      return Number.isFinite(world.heightAt(x,z)) && world.heightAt(x,z)>-4 &&
        (!world.walkable || world.walkable(x,z,r)) && (!world.blocked || !world.blocked(x,z,r));
    }
    function clearPoint(x,z,r) {
      if (free(x,z,r)) return {x,z};
      for (const d of [1,2,3,4]) {
        for (let i=0;i<8;i++) {
          const xx=x+d*Math.sin(i*TAU/8), zz=z+d*Math.cos(i*TAU/8);
          if (free(xx,zz,r)) return {x:xx,z:zz};
        }
      }
      return {x,z};
    }
    function spawn(type,x,z,hp) {
      const p=clearPoint(x,z,.6);
      return game.spawnEnemy(type,p.x,p.z,hp);
    }
    function heal() { const p=player(); p.maxHp=6+supplies(); p.hp=p.maxHp; }
    function makeBoss() {
      boss=spawn('golem',0,-3,12);
      boss.boss=true;
    }
    function newLife(point) {
      game.reset(); sentries.clear(); gateRam=null; boss=null;
      flight=null; waves.length=0; cooldown=0; lostTime=0;
      const p=player(), spot=clearPoint(point.x,point.z,.36);
      p.x=spot.x; p.z=spot.z; p.y=floor(p.x,p.z); p.vy=0; p.grounded=true;
      p.angle=point===camp?0:Math.atan2(-spot.x,-spot.z); p.invulnerable=1.5;
      heal();
      if (flags.won) game.state.status='won';
      else if (flags.bossSummoned && at(altar,25)) makeBoss();
    }
    function attach(simulation,terrain) {
      game=simulation; world=terrain;
      const checkpoint=towers.find(t=>t.id===flags.checkpoint && flags[t.id]);
      newLife(checkpoint ? checkpoint.checkpoint : camp);
    }
    function respawn() {
      if (!game || flags.won) return false;
      const from=player();
      const sites=[{id:'camp',label:camp.label,checkpoint:camp},...towers.filter(t=>flags[t.id])];
      sites.sort((a,b)=>distance(a.checkpoint,from)-distance(b.checkpoint,from));
      flags.checkpoint=sites[0].id;
      newLife(sites[0].checkpoint); save();
      say('在'+sites[0].label+'醒来。行囊和已开启的机关都在。');
      return true;
    }
    function restart() {
      Object.assign(flags,initial); clock=0; note=''; noteTime=0;
      if (game) newLife(camp);
      save();
    }
    function encounters() {
      for (const route of patrols) {
        if (!sentries.has(route.id) && at(route,15)) sentries.set(route.id,spawn(route.type,route.x,route.z));
      }
      for (const store of stores) {
        if (!flags[store.id] && !sentries.has(store.id) && at(store,13))
          sentries.set(store.id,spawn(store.type,store.x+store.dx,store.z+store.dz));
      }
      if (!gateRam && !flags.wall && at(horn,16)) gateRam=spawn('ram',-43,0);
      if (!boss && flags.bossSummoned && !flags.won && at(altar,22)) makeBoss();
    }
    function safe() {
      return !game.state.enemies.some(e=>e.hp>0 && distance(e,player())<6);
    }
    function use(label,run) { return {label,run}; }
    function light(t) {
      flags[t.id]=true; flags.checkpoint=t.id; heal(); save();
      waves.push({x:t.x,y:floor(t.x,t.z)+.1,z:t.z,t:0,color:t.light});
      say(litCount()===3 ? '三座灯塔已亮。回原岛祭坛，熔断最后一道封印。' :
        t.label+'已点亮。体力恢复，此处可以重生。',5);
    }
    function action() {
      if (!game || game.state.status!=='playing' || flags.won || player().y<-3) return null;
      if (!flags.lantern && at(lamp,2.6)) return use('提起风暴灯',()=>{
        flags.lantern=true; save(); say('灯芯亮了。身后的石门刻着同样的火纹。');
      });
      if (flags.lantern && !flags.trail && at(door,2.45)) return use('举灯照亮石门',()=>{
        flags.trail=true; save(); say('火纹接连亮起，石门后露出勘探队的工具箱。');
      });
      if (flags.trail && !flags.hook && at(kit,1.85)) return use('打开工具箱',()=>{
        flags.hook=true; flags.stone=true; save(); say('收到钩索和回声石。三条航线都可以出发了。',5);
      });
      if (!flags.bridge && player().grounded && player().x>=54.85 && at(winch,2.25)) return use('放下回程吊桥',()=>{
        flags.bridge=true; save(); say('吊桥落在风裂南侧。沿铜色桥面可以走回原岛。');
      });
      if (!flags.sluice && at(sluice,2.8) && flags.hook) return use('用钩索拉起水闸',()=>{
        flags.sluice=true; save(); say('水闸开启。跟着浮台向前，逐段跳过矿渠。',5);
      });
      if (!flags.wall && at(horn,2.5) && (!gateRam || !gateRam.hp || distance(gateRam,horn)>14)) return use('吹响铜角唤兽',()=>{
        if (gateRam?.hp>0) {
          const spot=clearPoint(-43,0,.6);
          Object.assign(gateRam,{x:spot.x,z:spot.z,y:floor(spot.x,spot.z),homeX:spot.x,homeZ:spot.z,vy:0,grounded:true,phase:'roam',phaseAge:0,phaseT:0,engaged:false,lure:null,lureImpact:null});
        } else gateRam=spawn('ram',-43,0);
        say('另一声兽吼从墙边传来。朝裂纹投出回声石。');
      });
      for (const s of stores) {
        if (flags[s.id] || !at(s,2.15)) continue;
        if (!sentries.has(s.id) || sentries.get(s.id).hp>0) continue;
        if (!player().grounded || Math.abs(player().y-floor(s.x,s.z))>.59) continue;
        return use('打开'+s.label,()=>{
          flags[s.id]=true; heal(); save(); say('找到一枚护心铜片。体力上限 +1，伤势已经恢复。');
        });
      }
      for (const t of towers) {
        if (!at(t,3)) continue;
        if (!flags[t.id] && flags.lantern && (t.id!=='west'||flags.wall) && (t.id!=='north'||flags.sluice))
          return use('点亮'+t.label,()=>light(t));
        if (flags[t.id] && player().hp<player().maxHp && safe()) return use('在塔火旁休息',()=>{
          heal(); flags.checkpoint=t.id; save(); say('灯火驱散了寒意，体力已恢复。');
        });
      }
      if (at(altar,3.1) && litCount()===3 && !flags.bossSummoned) return use('唤醒原岛石像',()=>{
        flags.bossSummoned=true; makeBoss(); save(); say('守岛石像苏醒了。留意蓄力的双臂，跳过地震波。',5);
      });
      if (flags.lantern && at(lamp,1.9) && player().hp<player().maxHp && safe()) return use('在营地点火休息',()=>{
        heal(); flags.checkpoint='camp'; save(); say('短暂歇脚，体力已恢复。');
      });
      return null;
    }
    function interact() {
      const option=action();
      if (!option) return false;
      option.run();
      return true;
    }
    function aimPoint(angle) {
      const p=player();
      const a=Number.isFinite(angle)?angle:p.angle;
      let range=9;
      for (let d=.25;d<=9;d+=.25) {
        const x=p.x+Math.sin(a)*d,z=p.z+Math.cos(a)*d;
        if (world.blocked?.(x,z,.04)) { range=d; break; }
      }
      const x=p.x+Math.sin(a)*range,z=p.z+Math.cos(a)*range;
      return {x,z,y:floor(x,z,p.y)+.14,range};
    }
    function throwStone(angle) {
      if (!game || !flags.stone || game.state.status!=='playing' || cooldown>0 || flight) return false;
      const p=player(), end=aimPoint(angle);
      flight={start:{x:p.x,y:p.y+1.1,z:p.z},end,t:0,duration:.22+end.range*.032};
      cooldown=1.9;
      return true;
    }
    function stonePosition() {
      const {start,end,t,duration}=flight;
      const k=Math.min(1,t/duration);
      return {x:start.x+(end.x-start.x)*k,z:start.z+(end.z-start.z)*k,y:start.y+(end.y-start.y)*k+Math.sin(Math.PI*k)*1.5};
    }
    function tick(dt) {
      if (!game || !Number.isFinite(dt) || dt<=0) return;
      clock+=dt; cooldown=Math.max(0,cooldown-dt); noteTime=Math.max(0,noteTime-dt);
      for (const w of waves) w.t+=dt;
      while (waves.length && waves[0].t>1.15) waves.shift();
      if (flags.won) return;
      if (boss && boss.hp<=0 && flags.bossSummoned) {
        flags.won=true; game.state.status='won'; save(); say('群岛复明，远征完成。',8);
        return;
      }
      const p=player();
      if (game.state.status==='lost' || p.hp<=0 || p.y < -5) {
        if (!lostTime) say('塔火正在指引归途……',2);
        game.state.status='lost'; lostTime+=dt;
        if (lostTime>=.85) respawn();
        return;
      }
      if (game.state.status!=='playing') return;
      encounters();
      if (flight && (flight.t+=dt)>=flight.duration) {
        const hit=flight.end; flight=null;
        waves.push({...hit,t:0,color:0x80f7eb});
        const ram=game.lureRam(hit.x,hit.z);
        if (ram && !flags.wall && at(wall,15)) say('角兽循声压低了双角。',2);
      }
      if (!flags.wall) for (const e of game.state.enemies) {
        const hit=e.lureImpact;
        if (!hit) continue;
        e.lureImpact=null;
        if (Math.abs(hit.x-wall.x)>1.8 || Math.abs(hit.z-wall.z)>4.3) continue;
        flags.wall=true; save(); say('角兽撞碎了裂墙。西边的灯塔就在山脊尽头。',5);
        waves.push({x:hit.x,y:floor(hit.x,hit.z)+.2,z:hit.z,t:0,color:0xffbb6c});
        break;
      }
    }
    function routeHere() {
      const p=player(), offsets=[p.x,-p.z,-p.x];
      const index=offsets.indexOf(Math.max(...offsets));
      return offsets[index]>16?towers[index]:null;
    }
    function guide() {
      const p=player(), local=routeHere(), region=local?.region||'原岛 · 苔火营地';
      const objective=(title,hint,destination)=>({title,hint,region,target:targetAt(destination)});
      if (flags.won) return objective('群岛复明','三座灯塔重新照亮了群岛的航线。',altar);
      if (!flags.lantern) return objective('从一盏灯出发','走近营地的金色提灯，将它带在身上。',lamp);
      for (const s of stores) {
        if (!flags[s.id] && at(s,5)) {
          const enemy=sentries.get(s.id);
          const hint=enemy?.hp>0?'击退守箱的巡卫，取回护心铜片。':
            s.id==='eastCache' && p.y<floor(s.x,s.z)-.59?'高台上的箱子映着微光。跳上石台，站稳后开启。':
            '打开箱子，护心铜片可以提升体力上限。';
          return objective(s.label,hint,s);
        }
      }
      if (!flags.trail && (!local || local.id!=='east')) return objective('读出石门上的火纹','营地南边的矮石门留着火纹，举起风暴灯照一照。',door);
      if (flags.trail && !flags.stone && (!local || local.id!=='east')) return objective('寻找勘探队的工具','沿发光的脚印穿过石门，打开崖边的工具箱。',kit);
      if (flags.bossSummoned) {
        const title='击败守岛石像';
        if (boss && distance(p,boss)<20) {
          const hint=boss.phase==='windup' && boss.attackKind==='rush'?'石像俯身蓄势，向侧面闪开冲锋。':
            '石像高举双臂时起跳，落拳后的空隙可以近身还击。';
          return objective(title,hint,{x:boss.x,z:boss.z,label:'守岛石像'});
        }
        return objective(title,'石像已被唤醒，返回原岛祭坛迎战。',altar);
      }
      if (local?.id==='east' && p.x>54 && !flags.bridge && (flags.east||at(winch,5))) {
        return objective('放下回程吊桥','南侧铜绞盘控制着这座吊桥，拉下它就能步行返回。',winch);
      }
      if (litCount()===3) return objective('返回原岛祭坛','三簇塔火已经连成一线。到原岛北侧祭坛唤醒石像。',altar);
      if (local && flags[local.id])
        return objective('沿航桥返回原岛','这里的塔火已经点亮。去营地路口，选一座未亮的灯塔。',camp);
      if (!local) {
        const next=towers.filter(t=>!flags[t.id]).sort((a,b)=>distance(p,a)-distance(p,b))[0];
        return objective('选择一条航线','东桥通往风口，北桥通往矿渠，西桥通往裂墙。三座灯塔可任选顺序。',next);
      }
      if (local.id==='east' && p.x<54.1)
        return objective('借风越过断崖','沿风向踏入浅金色风口，向东奔跑起跳，落到对岸。',wind);
      if (local.id==='north' && !flags.sluice)
        return objective('拉开矿渠水闸','走到水闸旁，用钩索拉动青铜拉环，让浮台升上来。',sluice);
      if (local.id==='north' && p.z>-59)
        return objective('沿浮台跳过水道','先跳上近侧浮台，站稳再向下一块起跳。',local);
      if (local.id==='west' && !flags.wall) {
        if (gateRam && (!gateRam.hp || distance(gateRam,horn)>14))
          return objective('吹响唤兽铜角','裂墙前的铜角能把角兽唤回。引它朝裂纹冲锋。',horn);
        return objective('借角兽之力破墙','对准墙面的亮色裂纹投出回声石。角兽会朝落点冲锋。',wall);
      }
      return objective('点亮'+local.label,'走到灯台前，把风暴灯的火种送入灯芯。',local);
    }
    function hud() {
      const info=guide(), items=[];
      if (flags.lantern) items.push('风暴灯');
      if (flags.stone) items.push('回声石');
      if (flags.hook) items.push('钩索');
      return {...info,action:action()?.label||'',items,count:litCount(),message:noteTime>0?note:'',
        stoneReady:flags.stone && cooldown<=0 && !flight && game.state.status==='playing',
        caches:stores.map(s=>({x:s.x,z:s.z,open:flags[s.id]})),stoneCooldown:cooldown,supplies:supplies(),boss:boss?.hp>0?{hp:boss.hp,maxHp:boss.maxHp}:null,
        beacons:towers.map(t=>({id:t.id,label:t.label,x:t.x,z:t.z,lit:flags[t.id]})),won:flags.won,saved};
    }
    function boxes() {
      const boxes=[];
      if (!world || !game) return boxes;
      const near=pos=>at(pos,40);
      const add=(x,y,z,w,h,d,color,ry=0,glow=0,rz=0,rx=0)=>boxes.push({x,y,z,w,h,d,color,ry,rz,rx,glow});
      const flicker=Math.sin(clock*4.6)*.075;
      function marker(pos,y,color) {
        const bob=.10*Math.sin(clock*2.7);
        add(pos.x,y+bob,pos.z,.20,.20,.20,color,clock*1.5,.65,.77);
        add(pos.x,y+.29+bob,pos.z,.07,.18,.07,color,0,.25);
      }
      function chest(pos,opened,accent) {
        if (!near(pos)) return;
        const {x,z}=pos, y=floor(x,z);
        add(x,y+.26,z,1.15,.48,.79,0x534047);
        add(x,y+.31,z+.38,1.02,.22,.055,0xa26943);
        add(x,y+.375,z-.39,1.04,.12,.06,0x965f43);
        add(x,y+.11,z,1.24,.13,.87,0x37434b);
        for (const s of [-1,1])
          add(x+s*.41,y+.29,z,.1,.45,.82,0xab8754);
        if (opened) {
          add(x,y+.74,z-.40,1.23,.60,.17,0x975e40,0,0,0,-.19);
          add(x,y+.49,z,1.02,.06,.64,0x333842);
        } else {
          add(x,y+.57,z,1.22,.19,.85,0x825b40);
          add(x,y+.70,z,1.07,.11,.71,0xaa7950);
          for (const s of [-1,1]) add(x+s*.41,y+.68,z,.105,.16,.82,0xcfab69);
          add(x,y+.49,z+.46,.18,.24,.085,accent,0,.4);
          marker(pos,y+1.40,accent);
        }
      }
      function lantern(x,y,z,scale,angle=0) {
        const sn=Math.sin(angle),cs=Math.cos(angle);
        const b=(xx,yy,zz,w,h,d,c,g=0)=>add(x+(xx*cs+zz*sn)*scale,y+yy*scale,z+(zz*cs-xx*sn)*scale,w*scale,h*scale,d*scale,c,angle,g);
        b(0,.08,0,.54,.13,.52,0x4f5047); b(0,.40,0,.40,.52,.39,0xffc660,.67);
        b(0,.41,.204,.17,.26,.03,0xffffbd,.85); b(0,.73,0,.57,.15,.53,0x7d6750);
        for (const xx of [-.21,.21]) for (const zz of [-.2,.2]) b(xx,.39,zz,.055,.55,.055,0x776249);
        for (const xx of [-.15,.15]) b(xx,.88,0,.055,.23,.07,0x816e54);
        b(0,1.01,0,.33,.055,.07,0xa88d5b);
      }
      if (!flags.lantern && near(lamp)) {
        const y=floor(lamp.x,lamp.z);
        add(lamp.x,y+.13,lamp.z,.94,.26,.84,0x6c776d);
        lantern(lamp.x,y+.27,lamp.z,.95,clock*.3);
        marker(lamp,y+1.72,0xffd68b);
      } else if (flags.lantern && !flags.won) {
        const p=player(),a=p.angle,off=.48;
        lantern(p.x-Math.cos(a)*off,p.y+.54+Math.sin(clock*8)*(p.moving?.045:.009),p.z+Math.sin(a)*off,.45,a);
        if (flags.stone) {
          const x=p.x+.31*Math.cos(a)-.34*Math.sin(a),z=p.z-.31*Math.sin(a)-.34*Math.cos(a);
          add(x,p.y+1.01,z,.17,.24,.15,0x3e817f,a,0,.18);
          add(x,p.y+1.14,z,.13,.17,.14,0x9df9e4,a,.55,.28);
        }
      }
      if (flags.lantern && !flags.trail && near(door)) {
        const y=floor(door.x,door.z);
        marker(door,y+1.25,0xffcb75);
      }
      if (flags.trail) chest(kit,flags.hook,0x86eee2);
      for (const s of stores) chest(s,flags[s.id],0xffbf70);
      if (!flags.sluice && near(sluice)) {
        const {x,z}=sluice,y=floor(x,z);
        add(x,y+.17,z,.85,.34,.85,0x566c6c);
        add(x,y+.54,z,.26,.49,.26,0xaf824e);
        for (const side of [-1,1]) add(x+side*.19,y+.91,z,.10,.42,.13,0xf0c67c);
        add(x,y+1.13,z,.41,.09,.13,0xffdd92);
        add(x,y+.71,z,.41,.09,.13,0xc7a164);
        marker(sluice,y+1.6,0x9ee9df);
      }
      if (!flags.bridge && near(winch)) {
        const {x,z}=winch,y=floor(x,z);
        add(x,y+.17,z,.90,.32,.8,0x696355);
        for (const s of [-1,1]) add(x+s*.32,y+.44,z,.14,.55,.46,0x80533c);
        add(x,y+.68,z,.94,.27,.30,0xb48f61);
        add(x+.47,y+.86,z,.10,.46,.13,0xddb16c);
        marker(winch,y+1.49,0xffda81);
      }
      if (!flags.wall && near(wall)) {
        const y=floor(-47,0);
        // Face the approach. A broken line of amber chips picks out the weak seam.
        for (let i=0;i<7;i++) {
          const z=[.18,.10,-.06,-.16,-.08,.03,-.09][i];
          add(-48.43,y+.35+i*.24,z,.13,.22,.18,0xffc477,0,.55);
        }
        const hx=horn.x,hz=horn.z,hy=floor(hx,hz);
        add(hx,hy+.22,hz,.68,.44,.6,0x616b63);
        add(hx,hy+.60,hz,.21,.41,.24,0x947449);
        for (let i=0;i<4;i++) add(hx+.16*i-.23,hy+.78+i*.07,hz,.21,.17+i*.06,.18+i*.065,0xd7aa63);
        if (gateRam && (!gateRam.hp || distance(gateRam,horn)>14)) marker(horn,hy+1.6,0xffcf8a);
      }
      for (const t of towers) {
        if (!near(t)) continue;
        const x=t.x,z=t.z,y=floor(x,z),lit=flags[t.id];
        add(x,y+.18,z,1.72,.36,1.72,0x526766,.25*Math.PI);
        add(x,y+.44,z,1.18,.22,1.18,0x79847b,.25*Math.PI);
        add(x,y+.83,z,.73,.62,.73,0x425761,.25*Math.PI);
        add(x,y+1.18,z,1.20,.18,1.20,0xad8960,.25*Math.PI);
        add(x,y+1.32,z,1.38,.13,1.38,0x67574c,.25*Math.PI);
        for (let i=0;i<4;i++) {
          const a=i*TAU/4,xx=x+Math.sin(a)*.56,zz=z+Math.cos(a)*.56;
          add(xx,y+1.49,zz,.14,.30,.14,0xd5ac69,a);
        }
        if (lit) {
          add(x,y+1.77+flicker,z,.67,.84,.65,t.color,clock*.7,1);
          add(x-.12,y+2.23+flicker,z+.06,.38,.64,.38,t.light,-clock,.85);
          for (let i=0;i<4;i++) {
            const a=i*1.56+clock*.8, rise=(clock*.8+i*.23)%1;
            add(x+Math.sin(a)*.28,y+2.42+rise*.7,z+Math.cos(a)*.28,.07,.13,.07,t.light,0,.85);
          }
        } else {
          add(x,y+1.48,z,.43,.18,.45,0x413f43,.35);
          marker(t,y+2.18,t.light);
        }
      }
      if (near(altar) && litCount()===3 && !flags.bossSummoned) marker(altar,floor(altar.x,altar.z)+1.86,0xffde9a);
      if (flight) {
        const s=stonePosition();
        add(s.x,s.y,s.z,.28,.25,.24,0x4abdaf,clock*8,.6,.70);
        add(s.x,s.y+.08,s.z,.15,.26,.16,0xd6ffea,-clock*6,.7);
      }
      for (const wave of waves) {
        if (!near(wave)) continue;
        const t=wave.t/1.15;
        for (let ring=0;ring<2;ring++) {
          const age=t-ring*.22;
          if (age<0 || age>.85) continue;
          const r=.35+age*4.2;
          for (let i=0;i<16;i++) {
            const a=i*TAU/16+ring*.12, x=wave.x+Math.sin(a)*r,z=wave.z+Math.cos(a)*r;
            add(x,floor(x,z,wave.y)+.09,z,.22+r*.07,.055,.080,wave.color,a,.6);
          }
        }
      }
      return boxes;
    }
    return {flags,attach,interact,throwStone,aimPoint,tick,boxes,hud,respawn,restart};
  }
  window.createExpeditionQuest=createExpeditionQuest;
})();
