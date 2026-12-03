// Simulation coordinates are world X/Z with feet at Y. Positive Z is heading zero.
(() => {
  'use strict';

  const tuning = {
    ram:   { hp: 3, radius: .57, speed: 2.35, notice: 5.9, reach: 4.5, windup: .85, attack: .56, recover: 1.18 },
    wisp:  { hp: 2, radius: .40, speed: 2.05, notice: 7.05, reach: 6.9, windup: 1.0, attack: .24, recover: 1.55 },
    golem: { hp: 5, radius: .64, speed: 1.53, notice: 6.1, reach: 2.55, windup: 1.05, attack: .42, recover: 1.6 }
  };

  function createVaultGame(world) {
    const state = { time: 0, player: null, enemies: [], projectiles: [], effects: [], status: 'playing', kills: 0, total: 0 };
    const swordReach = 2.45, swingDuration = .43;
    let swingAge = -1, bufferedAttack = 0, coyoteTime = 0, jumpBuffer = 0, windJump = false;
    const swordHits = new Set();

    function actor(type, x, z, hp, seed = 0) {
      return {
        type, x, y: world.heightAt(x,z), z, angle: type === 'hero' ? Math.PI : seed, hp, maxHp: hp,
        moving: false, grounded: true, phase: type === 'hero' ? 'idle' : 'roam',
        phaseAge: 0, phaseT: 0, attackT: 0, hurt: 0, vy: 0, invulnerable: 0,
        homeX: x, homeZ: z, seed, engaged: false, fired: false, sidestep: seed > 2 ? -1 : 1,
        lure: null, lureImpact: null, attackKind: 'slam'
      };
    }
    function reset() {
      state.time = 0;
      state.player = actor('hero',0,3,6);
      state.enemies = [];
      state.projectiles = []; state.effects = [];
      state.status = 'playing'; state.kills = 0; state.total = 0;
      swingAge = -1; bufferedAttack = 0; coyoteTime = .1; jumpBuffer = 0; windJump = false;
      swordHits.clear();
      return state;
    }
    function spawnEnemy(type,x,z,hp = tuning[type].hp) {
      const e = actor(type,x,z,hp,(state.total*2.4+1.3)%(Math.PI*2));
      state.enemies.push(e); state.total++;
      return e;
    }
    function lureRam(x,z) {
      let nearest = null, range = 20;
      for (const e of state.enemies) {
        const d = Math.hypot(x-e.x,z-e.z);
        if (e.type !== 'ram' || e.hp <= 0 || d >= range) continue;
        nearest = e; range = d;
      }
      if (!nearest) return null;
      nearest.lureImpact = null;
      nearest.lure = {x,z,distance:range+3};
      nearest.angle = Math.atan2(x-nearest.x,z-nearest.z);
      nearest.engaged = true;
      changePhase(nearest,'windup');
      return nearest;
    }
    function effect(type,x,y,z,angle = 0, life = .38) {
      state.effects.push({type,x,y,z,angle,t:0,life});
    }
    function changePhase(a, phase) {
      a.phase = phase; a.phaseAge = 0; a.phaseT = 0; a.fired = false;
    }
    function stepAxis(a, dx, dz, radius) {
      const x = a.x + dx, z = a.z + dz;
      // Enemies stop before an edge. The hero can run off or cross it in flight.
      if (world.blocked(x,z,radius) || (a.type !== 'hero' && !world.walkable(x,z,radius))) return false;
      const ground = world.heightAt(x,z);
      const supported = a.type !== 'hero' || world.walkable(x,z,.04);
      if (supported && (!Number.isFinite(ground) || ground > a.y + (a.grounded ? .47 : .0001))) return false;
      a.x = x; a.z = z;
      if (a.grounded && supported && ground >= a.y - .47) a.y = ground;
      else if (!supported || ground < a.y - .47) a.grounded = false;
      return true;
    }
    function translate(a, angle, distance, radius) {
      const dx = Math.sin(angle) * distance, dz = Math.cos(angle) * distance;
      if (stepAxis(a,dx,dz,radius)) return true;
      const slideX = Math.abs(dx) > .001 && stepAxis(a,dx,0,radius);
      const slideZ = Math.abs(dz) > .001 && stepAxis(a,0,dz,radius);
      return slideX || slideZ;
    }
    function walk(a, angle, speed, dt) {
      const r = a.type === 'hero' ? .34 : tuning[a.type].radius;
      const d = speed * dt;
      a.moving = translate(a,angle,d,r);
      if (!a.moving && a.type !== 'hero') {
        a.moving = translate(a,angle + a.sidestep * 1.1,d,r);
      }
    }
    function vertical(a, dt) {
      // Check the supporting foot rather than the full shoulder radius at a ledge.
      const floor = world.walkable(a.x,a.z,.04) ? world.heightAt(a.x,a.z) : -Infinity;
      if (a.grounded && a.y <= floor + .001) { a.y = floor; return; }
      a.grounded = false;
      a.vy -= 18 * dt; a.y += a.vy * dt;
      if (a.y <= floor) { a.y = floor; a.vy = 0; a.grounded = true; }
    }
    function angleTo(a,b) { return Math.atan2(b.x-a.x,b.z-a.z); }
    function dist(a,b) { return Math.hypot(b.x-a.x,b.z-a.z); }
    function turn(a, target, speed, dt) {
      const delta = Math.atan2(Math.sin(target-a.angle), Math.cos(target-a.angle));
      a.angle += Math.sign(delta) * Math.min(Math.abs(delta), speed * dt);
    }
    function hitHero(damage, from) {
      const p = state.player;
      if (p.invulnerable > 0 || p.hp <= 0) return false;
      p.hp = Math.max(0,p.hp-damage); p.hurt = 1; p.invulnerable = .97;
      effect('hit',p.x,p.y+.85,p.z,angleTo(from,p));
      if (!p.hp) {
        changePhase(p,'dead'); p.moving = false; p.attackT = 0;
        effect('defeat',p.x,p.y+.7,p.z,p.angle,.7);
      }
      return true;
    }
    function beginSwing() {
      const p = state.player;
      let closest = swordReach + .6, target = null;
      for (const e of state.enemies) {
        if (e.hp <= 0 || Math.abs(e.y - p.y) > 1.9) continue;
        const d = dist(p,e), alignment = Math.cos(angleTo(p,e)-p.angle);
        if (d < closest && alignment > .52) { closest = d; target = e; }
      }
      if (target) turn(p,angleTo(p,target),1,.48);
      swingAge = 0; swordHits.clear(); bufferedAttack = 0;
      changePhase(p,'attack');
    }
    function swing(dt) {
      const p = state.player;
      swingAge += dt; p.attackT = p.phaseT = Math.min(1,swingAge/swingDuration);
      if (swingAge >= .09 && swingAge < .27) {
        if (!p.fired) { effect('swing',p.x,p.y+.92,p.z,p.angle,.23); p.fired = true; }
        for (const e of state.enemies) {
          if (e.hp <= 0 || swordHits.has(e) || dist(p,e) > swordReach+tuning[e.type].radius*.4) continue;
          const difference = e.y - p.y;
          if (difference > 1.65 || difference < (e.type==='golem'?-2.35:-1.6)) continue;
          if (Math.cos(angleTo(p,e)-p.angle) < -.03) continue;
          swordHits.add(e); e.hp--; e.hurt = 1; e.engaged = true;
          effect('hit',e.x,e.y+.82,e.z,p.angle);
          if (e.hp === 0) {
            changePhase(e,'dead'); e.moving = false; state.kills++;
            effect('defeat',e.x,e.y+.76,e.z,p.angle,.65);
          }
        }
      }
      if (swingAge >= swingDuration) { swingAge = -1; p.attackT = 0; changePhase(p,'idle'); }
    }
    function advanceHero(dt,input) {
      const p = state.player;
      p.moving = false;
      coyoteTime = p.grounded ? .10 : Math.max(0,coyoteTime-dt);
      if (jumpBuffer > 0 && coyoteTime > 0) {
        windJump = !!world.windAt?.(p.x,p.z);
        p.vy = windJump ? 10.4 : 7.8; p.grounded = false; coyoteTime = 0; jumpBuffer = 0;
      }
      jumpBuffer = Math.max(0,jumpBuffer-dt);
      const x = input.x || 0, z = input.z || 0, strength = Math.hypot(x,z);
      if (strength > .02 || windJump) {
        const speed = swingAge >= 0 ? 2.55 : 4.45;
        const normalizer = Math.max(1,strength);
        const vx = speed*x/normalizer + (windJump ? 6.9 : 0), vz = speed*z/normalizer;
        const direction = Math.atan2(vx,vz);
        if (swingAge < 0) p.angle = direction;
        walk(p,direction,Math.hypot(vx,vz),dt);
      }
      vertical(p,dt);
      if (p.grounded) windJump = false;
      if (bufferedAttack > 0 && swingAge < 0) beginSwing();
      bufferedAttack = Math.max(0,bufferedAttack-dt);
      if (swingAge >= 0) swing(dt);
    }
    function updateRoam(e,dt) {
      const a = e.seed + state.time * .53;
      const x = e.homeX + Math.sin(a) * 1.5, z = e.homeZ + Math.sin(a * .79 + e.seed) * 1.25;
      if (Math.hypot(x-e.x,z-e.z) < .15) return;
      turn(e,Math.atan2(x-e.x,z-e.z),2.8,dt);
      walk(e,e.angle,.8,dt);
    }
    function updateChase(e,cfg,dt) {
      const p = state.player, d = dist(e,p), aim = angleTo(e,p);
      turn(e,aim,7,dt);
      const reach = e.boss && e.attackKind==='rush' ? 6.2 : cfg.reach;
      if (e.phaseAge > .22 && d <= reach && Math.abs(p.y-e.y) <= 2.4) {
        e.angle = aim;
        changePhase(e,'windup');
      } else {
        walk(e,aim,cfg.speed,dt);
      }
    }
    function shoot(e) {
      const p = state.player;
      const y = e.y+1.27, travel = Math.max(.19,dist(p,e)/5.3);
      const vy = Math.max(-2.6,Math.min(2.6,(p.y+.86-y)/travel));
      state.projectiles.push({x:e.x+Math.sin(e.angle)*.55,y,z:e.z+Math.cos(e.angle)*.55,
        angle:e.angle,vx:Math.sin(e.angle)*5.3,vz:Math.cos(e.angle)*5.3,vy,age:0});
    }
    function charge(e,cfg,dt) {
      const p = state.player;
      const speed = e.boss ? 9 : 10.3;
      const sx = Math.sin(e.angle), sz = Math.cos(e.angle);
      const dx = sx*speed*dt, dz = sz*speed*dt;
      e.moving = stepAxis(e,dx,dz,cfg.radius);
      if (!e.moving) {
        // A cue can land just before the wall. Only contact during the dash reports an impact.
        if (e.lure && world.blocked(e.x+dx,e.z+dz,cfg.radius)) {
          e.lureImpact = {x:e.x+dx+sx*cfg.radius,z:e.z+dz+sz*cfg.radius,
            targetX:e.lure.x,targetZ:e.lure.z};
          effect('hit',e.lureImpact.x,e.y+.7,e.lureImpact.z,e.angle);
        }
        e.phaseT = 1;
      }
      if (!e.fired && dist(e,p)<1.14 && p.y<e.y+1.05 && p.y>e.y-1.2) {
        hitHero(e.boss ? 2 : 1,e); e.fired = true;
      }
    }
    function advanceEnemy(e,dt) {
      if (!e.hp) return;
      const p = state.player, cfg = tuning[e.type], d = dist(e,p);
      if (d>24 && !e.lure) { e.moving = false; return; }
      const aim = angleTo(e,e.lure || p);
      e.phaseAge += dt; e.moving = false;
      const homeDistance = Math.hypot(e.x-e.homeX,e.z-e.homeZ);
      const playerHomeDistance = Math.hypot(p.x-e.homeX,p.z-e.homeZ);
      if (e.engaged && !e.lure && (playerHomeDistance>13 || homeDistance>14)) {
        e.engaged = false;
        changePhase(e,'return');
      }
      if (e.phase==='roam' && (e.engaged || d < cfg.notice) && playerHomeDistance<12) {
        e.engaged = true; changePhase(e,'chase');
      }
      switch (e.phase) {
      case 'roam': updateRoam(e,dt); break;
      case 'return':
        if (homeDistance<.5) { changePhase(e,'roam'); break; }
        turn(e,Math.atan2(e.homeX-e.x,e.homeZ-e.z),6,dt);
        walk(e,e.angle,cfg.speed,dt);
        break;
      case 'chase': updateChase(e,cfg,dt); break;
      case 'windup':
        e.phaseT = Math.min(1,e.phaseAge / cfg.windup);
        if (!e.lure && (e.phaseT < .54 || e.type === 'wisp')) turn(e,aim,e.type === 'wisp' ? 3.1 : 1.8,dt);
        if (e.phaseT >= 1) changePhase(e,'attack');
        break;
      case 'attack': {
        const rush = e.boss && e.attackKind==='rush';
        const attackDuration = e.lure ? e.lure.distance/10.3 : rush ? .64 : cfg.attack;
        e.phaseT = Math.min(1,e.phaseAge/attackDuration);
        if (e.type === 'ram' || rush) {
          charge(e,cfg,dt);
        } else if (!e.fired) {
          e.fired = true;
          if (e.type==='wisp') shoot(e);
          if (e.type==='golem') {
            effect('slam',e.x,e.y+.06,e.z,e.angle,.55);
            if (d < 3.25 && p.y-e.y<.85 && p.y-e.y>-.9) hitHero(2,e);
          }
        }
        if (e.phaseT>=1) { e.lure = null; changePhase(e,'recover'); }
        break;
      }
      case 'recover':
        e.phaseT = Math.min(1,e.phaseAge/cfg.recover);
        if (e.type==='wisp') {
          const retreat = d<3.15 ? Math.PI*.76 : Math.PI*.5;
          walk(e,aim+e.sidestep*retreat,1.35,dt); turn(e,aim,4,dt);
        }
        if (e.phaseT>=1) {
          if (e.boss) e.attackKind = e.attackKind==='slam' ? 'rush' : 'slam';
          changePhase(e,'chase');
        }
        break;
      }
      vertical(e,dt);
    }
    function advanceBolts(dt) {
      const p = state.player;
      for (let i=state.projectiles.length-1;i>=0;i--) {
        const b=state.projectiles[i];
        b.x+=b.vx*dt; b.y+=b.vy*dt; b.z+=b.vz*dt; b.age+=dt;
        const contact=dist(b,p)<.55 && b.y>=p.y+.06 && b.y<p.y+1.8;
        if (contact) hitHero(1,b);
        if (contact || b.age>2.9 || !world.walkable(b.x,b.z,0) || b.y<=world.heightAt(b.x,b.z)
          || world.blocked(b.x,b.z,.1)) {
          effect('spark',b.x,b.y,b.z,b.angle,.2); state.projectiles.splice(i,1);
        }
      }
    }
    function step(dt,input = {}) {
      if (!Number.isFinite(dt) || dt<=0) return;
      if (state.status==='playing') {
        if (input.attack) bufferedAttack = .17;
        if (input.jump) jumpBuffer = .12;
      }
      const duration = Math.min(dt,.12), ticks = Math.max(1,Math.ceil(duration/(1/90))), delta = duration/ticks;
      for (let i=0;i<ticks;i++) {
        state.time += delta;
        for (const a of [state.player,...state.enemies]) {
          a.hurt = Math.max(0,a.hurt-delta*3.8);
          a.invulnerable = Math.max(0,a.invulnerable-delta);
        }
        state.effects = state.effects.filter(e => (e.t += delta/e.life)<1);
        if (state.status!=='playing' || state.player.hp<=0) continue;
        advanceHero(delta,input);
        if (state.status!=='playing') continue;
        for (const e of state.enemies) {
          if (state.status!=='playing') break;
          advanceEnemy(e,delta);
        }
        if (state.status==='playing') advanceBolts(delta);
      }
    }
    reset();
    return {state,step,reset,spawnEnemy,lureRam};
  }

  window.createVaultGame = createVaultGame;
})();
