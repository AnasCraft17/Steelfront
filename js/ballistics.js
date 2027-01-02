// Ballistic projectiles: gravity + quadratic drag, travel time, terrain / water / structure / tank
// impacts, ricochet, over-penetration and a fire-control solver for superelevation.
import * as THREE from 'three';
import { AMMO, BOOM, HW, mgPen, bigShell, warhead } from './tank.js';
import { droneLook, droneMesh, flyDrone } from './kamikaze.js';
import { blastDrones, hitDrones } from './flak.js';
import { MIS_VM, guide, guided } from './missile.js';
import { baseKind, statsOf } from './gun2.js';
import { ammoOf, gunIdOf, kindOf } from './shells.js';
import { gunOf } from './design.js';
import { xgStats, xgType } from './xguns.js';
import { SURF, WATER_Y, HALF, OPEN } from './terrain.js';

const G = 9.81;
// Indirect fire. A real 155 mm throws its shell 5 to 40 km; this map is 3.2 km across, so the propellant charges are scaled
// down (58-204 m/s) to give true high arcs (46-70 degrees, 8 to 38 s in the air) over 250 m to the map's far corner.
export const ARTY_CHARGES = [58, 67, 77, 88, 101, 116, 134, 154, 177, 204]; // each 15% faster than the last, so that their ranges overlap
const xgShell = st => st && st.g && st.g.howitzer ? BOOM[st.g.boom] || HW : null; // an additional gun's own burst, not the main gun's
const ARTY_VMAX = 240, ARTY_DRAG = 4e-5, ARTY_LO = 46 * Math.PI / 180, ARTY_HI = 69.5 * Math.PI / 180;
const ROCKET_V = [48, 54, 60, 67, 75, 84, 94, 105, 118, 132, 148, 166, 186, 206], ROCKET_FAR = 30 * Math.PI / 180, ROCKET_NEAR = 20 * Math.PI / 180;
const speeds = rk => rk.vmax ? ROCKET_V.filter(v => v <= rk.vmax) : ROCKET_V;
const tmp = new THREE.Vector3(), p1 = new THREE.Vector3(), dir = new THREE.Vector3();

export class Ballistics {
  constructor(game) { this.game = game; this.list = []; this.cache = {}; }
  spawn(owner, type, pos, vel, tracer = true, sh = '') {
    const sent = type, kam = type === 'KAM'; if (kam) type = 'HE'; const xg = xgType(type), two = xg ? xg.kind : baseKind(type); if (two) type = two; // (the hull's own gun: gun2.js)
    const A = AMMO[type];
    const p = { owner, type, pos: pos.clone(), vel: vel.clone(), start: pos.clone(), life: 0, traveled: 0, pen: 0, alive: true, hitTanks: new Set(), ricochets: 0 };
    const RK = type === 'RKT' && owner && owner.M.addRk, DS = type !== 'MG' && type !== 'RKT' && owner && owner.M && owner.M.design && (xg && xgStats(owner.M, xg.i) || two && statsOf(owner.M) || owner.M.design.stats); if (xg) p.xg = xg.i; else if (two) p.gun2 = true; // a workshop gun: its own muzzle velocity / penetration / HE blast
    if (DS) { p.vMul = DS.vMul[type] || 1; p.penMul = DS.penMul[type] || 1; p.blastMul = DS.blastMul || 1; }
    const K = sh && !two && !xg && kindOf(type, sh); if (K) { p.sh = sh; p.cal = gunOf(gunIdOf(owner && owner.M)).cal; p.vMul = (p.vMul || 1) * (K.v || 1); if (K.prox) { p.prox = true; p.fuse = +String(sh).split(':')[1] || 0; } } // (shells.js)
    if (RK) p.blastMul = RK.blastMul; if (type === 'MG' && owner && owner.M) p.penMul = mgPen(owner.M) / 14; const XB = xg && type === 'MG' && owner && owner.M && owner.M.xguns && owner.M.xguns[xg.i] && owner.M.xguns[xg.i].burst, RP = XB ? XB.rap : owner && owner.M && owner.M.rap; if (XB) { p.xr = true; p.penMul = XB.pen / 14; } p.mis = guided(owner, type); if (type === 'MG' && RP && RP.gren) { p.gren = true; p.vMul = RP.gren / AMMO.MG.v0; p.boom = RP.boom; }
    p.hw = p.mis ? warhead(owner, type) : DS ? p.xg !== undefined ? xgShell(owner.M.xguns[p.xg].stats) : bigShell(owner) : type === 'RKT' ? warhead(owner, type) : null; p.rocket = type === 'RKT' || !!(p.hw && owner.M.rocket); p.arty = p.rocket || !p.mis && !!p.hw && vel.length() < ARTY_VMAX; // a howitzer's round or a rocket (its effect: HW / HR); fired in a high arc
    if (kam) { Object.assign(p, { mis: true, drone: true, hw: BOOM.kam, rocket: false, arty: false, penMul: 1, blastMul: 1, vMul: 1 }); if (owner) p.hitTanks.add(owner); p.tracer = droneMesh(this.game.scene); } // (an attack drone: kamikaze.js)
    else if (p.gren && RP.rk) { p.tracer = this.game.fx.rocket(RP.rk); p.fly = true; } else if (p.mis) p.tracer = this.game.fx.rocket(owner.M.mis.rk); else if (p.rocket) p.tracer = this.game.fx.rocket(RK ? RK.rk : owner && owner.M.rk);
    else if (tracer) p.tracer = this.game.fx.tracer(A.col, type === 'MG' ? (RP ? 10 : 6) : p.arty ? 2 : 16, type === 'MG' ? (RP ? 1.1 : 0.6) : p.arty ? 0.7 : 1.6);
    // main-gun rounds leave a glowing trail of where they have been: the arc of the drop is plain to see
    if (tracer && type !== 'MG' && !p.arty && !p.mis) p.trail = this.game.fx.trail(A.col);
    this.list.push(p);
    const co = this.game.coop; if (co && co.active && !co._spawning) co.onSpawnProjectile(owner, sent, pos, vel, tracer, p.sh || (sh === 'can' ? sh : ''));
    return p;
  }
  update(dt) {
    this.drones = this.list.some(p => p.drone && p.alive); for (const p of this.list) if (p.alive) this.step(p, dt);
    for (let i = this.list.length - 1; i >= 0; i--) { const p = this.list[i]; if (!p.alive) { if (p.tracer) this.game.fx.removeTracer(p.tracer); if (p.trail) this.game.fx.endTrail(p.trail, p.pos); this.list.splice(i, 1); } }
  }
  step(p, dt) {
    const A = ammoOf(AMMO, p);
    p.life += dt;
    const Z = this.game.world.T.zone, inZ = Z && p.pos.x > Z.x0 - 300 && p.pos.x < Z.x1 + 300 && p.pos.z > Z.z0 - 300 && p.pos.z < Z.z1 + 300; // a test map lies outside the main map
    if (p.life > (p.arty || p.drone ? 62 : p.mis ? 20 : OPEN || p.gren ? 12 : 7) || (!inZ && (Math.abs(p.pos.x) > HALF + 200 || Math.abs(p.pos.z) > HALF + 200)) || p.pos.y < -60) {
      p.alive = false; return;
    }
    // integrate (semi-implicit) with drag
    const sp = p.vel.length();
    if (p.arty) tmp.copy(p.vel);
    if (p.mis) { if (p.drone) flyDrone(this.game, p, dt); else guide(p, dt); if (!p.alive) { this.game.fx.explosion(p.pos, 0.6); return; } }
    else { p.vel.multiplyScalar(Math.max(0, 1 - (p.arty ? ARTY_DRAG : A.drag) * sp * dt)); p.vel.y -= G * dt; }
    if (p.arty) p1.copy(p.pos).addScaledVector(tmp, dt / 2).addScaledVector(p.vel, dt / 2); // mean velocity over the step: the same arc at any frame rate, as in indirect()
    else p1.copy(p.pos).addScaledVector(p.vel, dt);
    if (!p.drone && this.drones && hitDrones(this.game, p, p1)) return; // (one in the air can be shot down)
    if (p.prox && this.airburst(p, A, p1)) return;
    let guard = 0;
    while (p.alive && guard++ < 4) {
      const segLen = p.pos.distanceTo(p1); if (segLen < 1e-4) break;
      dir.subVectors(p1, p.pos).divideScalar(segLen);
      const hit = this.cast(p, p.pos, p1, dir, segLen);
      if (!hit) break;
      const res = this.impact(p, hit, dir);
      if (!p.alive) break;
      if (res && res.ricochet) { // continue along a new direction for the remaining time
        const speed = p.vel.length() * (A.kind === 'KE' ? 0.55 : 0.4);
        p.vel.copy(res.ricochet.dir).multiplyScalar(speed);
        p.pos.copy(res.ricochet.pos); p1.copy(p.pos).addScaledVector(p.vel, dt * 0.5);
        p.ricochets++; if (p.ricochets > 2) { p.alive = false; break; }
        p.penLoss = (p.penLoss || 0) + p.pen * 0.5;
      } else if (res && res.continueFrom) { p.pos.copy(res.continueFrom); }
      else break;
    }
    if (!p.alive) return;
    p.traveled += p.pos.distanceTo(p1);
    p.pos.copy(p1);
    if (p.tracer) {
      p.tracer.position.copy(p.pos).addScaledVector(p.vel, -0.008);
      p.tracer.lookAt(tmp.copy(p.pos).add(p.vel));
      p.tracer.visible = p.life > 0.012;
      if (p.drone) { droneLook(p, dt); return; }
      if (p.rocket || p.mis || p.fly) { this.game.fx.rocketFly(p, dt); return; }
      // keep the tracer at least a few pixels wide however far it is or however much the sight zooms
      const cam = this.game.camera;
      if (cam && cam.isPerspectiveCamera) {
        const px = cam.position.distanceTo(p.pos) * Math.tan(cam.fov * Math.PI / 360) * 2 / Math.max(300, globalThis.innerHeight || 720);
        const base = p.type === 'MG' ? 0.6 : p.arty ? 0.7 : 1.6; p.tracer.scale.x = p.tracer.scale.y = Math.max(base, px * (p.type === 'MG' || p.arty ? 2.5 : 5) / 0.12);
      }
    }
    if (p.trail) this.game.fx.trailPush(p.trail, p.pos);
  }
  cast(p, a, b, d, len) {
    const g = this.game; let best = null;
    // terrain & water (march)
    const stepL = 2.5; const n = Math.ceil(len / stepL);
    let prevAbove = true, wt = null;
    for (let i = 1; i <= n; i++) {
      const t = Math.min(len, i * stepL); const x = a.x + d.x * t, y = a.y + d.y * t, z = a.z + d.z * t;
      const h = g.world.T.heightAt(x, z);
      if (wt === null && h < WATER_Y && y < WATER_Y && a.y >= WATER_Y - 0.01) { // into the water: the shell carries on
        const tw = (WATER_Y - a.y) / (d.y || -1e-6);   // under it (a tank sitting in the river can still be hit)
        if (tw >= 0 && tw <= len) wt = tw;
      }
      if (wt !== null && t - wt > 6) break; // ~6 m of water stops it
      if (y < h) {
        // refine
        let lo = (i - 1) * stepL, hi = t;
        for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (a.y + d.y * m < g.world.T.heightAt(a.x + d.x * m, a.z + d.z * m)) hi = m; else lo = m; }
        best = { t: hi, kind: 'ground' }; break;
      }
    }
    const lim = best ? best.t : len;
    const w = g.world.raycast(a, tmp.copy(a).addScaledVector(d, lim), p.type === 'APFSDS');
    if (w && w.t < (best ? best.t : len)) best = w;
    for (const tk of g.tanks) {
      if (tk === p.owner && p.life < 0.25) continue;
      if (p.hitTanks.has(tk)) continue;
      const L = best ? best.t : len;
      if (!tk.boundsHit(a, d, L)) continue;
      const hits = tk.raycastPlates(a, d, L);
      if (hits.length && hits[0].t < L) best = { t: hits[0].t, kind: 'tank', obj: tk, first: hits[0] };
    }
    if (wt !== null) { // went into the water: a tank under / in it is still hit (water costs penetration); anything else ends as a splash
      if (best && best.kind === 'tank') best.water = wt;
      else if (!best || best.t >= wt) best = { t: wt, kind: 'water' };
    }
    if (best && !best.point) best.point = a.clone().addScaledVector(d, best.t);
    return best;
  }
  impact(p, hit, d) {
    if (p.mis && p.hw) { p.type = 'HE'; p.penMul = 2.5; } // (a big rocket's warhead works by its blast)
    if (p.gren && p.type === 'MG' && hit.kind !== 'water') { p.type = 'GREN'; p.vMul = p.penMul = 1; p.hw = BOOM[p.boom] || BOOM.g40; } // (it goes off where it strikes)
    const g = this.game, A = ammoOf(AMMO, p), pt = hit.point;
    p.pen = A.pen(p.start.distanceTo(pt), p.vel.length() / (p.vMul || 1)) * (p.penMul || 1) - (p.penLoss || 0); // striking speed, after drag (a workshop gun: scaled to its own muzzle velocity and penetration)
    const shooterIsPlayer = p.owner && p.owner.isPlayer;
    if (hit.water !== undefined && hit.kind === 'tank') { // through the surface first: splash there, lose some penetration per metre of water
      const wp = pt.clone().addScaledVector(d, hit.water - hit.t); if (p.type === 'MG') g.fx.splash(wp, 2, 0.5); else { g.fx.waterColumn(wp); g.audio.splash(wp); }
      p.pen *= Math.max(0.5, 1 - 0.06 * Math.max(0, hit.t - hit.water));
    }
    switch (hit.kind) {
      case 'water':
        if (p.type === 'MG') g.fx.splash(pt, 2, 0.5); else { g.fx.waterColumn(pt); g.audio.splash(pt); }
        if (A.kind === 'HE' || A.kind === 'CE') g.audio.explosion(pt, 0.4);
        p.alive = false; if (shooterIsPlayer && p.type !== 'MG') g.hitReport({ result: 'Air', type: p.type }); return null;
      case 'ground': {
        const s = SURF[g.world.T.surfaceAt(pt.x, pt.z)];
        const nrm = g.world.T.normalAt(pt.x, pt.z, new THREE.Vector3());
        const graze = Math.asin(Math.min(1, -d.dot(nrm))) * 180 / Math.PI;
        if (p.type === 'MG') { g.fx.dust(pt, s.dust, 1, 0.6, 1, 0.3); p.alive = false; return null; }
        if (p.type === 'SMOKE') { if (A.wp) this.phosphorus(pt, p); else g.fx.smokeScreen(pt); g.audio.noise(pt, { dur: 1.2, f0: 900, f1: 300, vol: 0.5 }); p.alive = false; return null; }
        if (A.kind === 'KE' && graze < 9 && p.ricochets < 2) { // skip off the ground
          g.fx.dust(pt, s.dust, g.fx.n(8), 2.5, 3, 2); g.audio.ricochet(pt, true);
          return { ricochet: { pos: pt.clone().addScaledVector(nrm, 0.2), dir: d.clone().reflect(nrm).normalize() } };
        }
        if (A.kind === 'KE') { g.fx.dust(pt, s.dust, g.fx.n(14), 3, 6, 2); g.audio.ground(pt); }
        else { g.fx.explosion(pt, p.hw ? p.hw.fx : A.kind === 'HE' ? 1.3 : 0.8, s.dust); g.audio.explosion(pt, p.hw ? p.hw.snd : A.kind === 'HE' ? 1 : 0.7); g.world.explode(pt, A.blast * Math.sqrt(p.blastMul || 1) * (p.hw ? p.hw.area : 1), A.bpow * (p.blastMul || 1) * (p.hw ? p.hw.pow : 1)); this.blastTanks(pt, A, p); }
        p.alive = false; if (shooterIsPlayer) g.hitReport({ result: 'Tanah', type: p.type });
        return null;
      }
      case 'block': {
        const b = hit.obj;
        if (p.type === 'MG') { if (b.mat === 'wood' || b.mat === 'sandbag') g.world.damageBlock(b, 3, d); g.fx.sparks(pt, 2, hit.normal); p.alive = false; g.world.flush(); return null; }
        if (p.type === 'SMOKE') { if (A.wp) this.phosphorus(pt.clone().addScaledVector(hit.normal, 1), p); else g.fx.smokeScreen(pt.clone().addScaledVector(hit.normal, 2)); p.alive = false; return null; }
        if (A.kind === 'KE') {
          const thick = (Math.min(b.hx, b.hz) * 2) * (b.mat === 'steel' ? 400 : b.mat === 'concrete' || b.mat === 'bridge' ? 260 : 150);
          g.world.damageBlock(b, 400, d);
          g.fx.dust(pt, [0.6, 0.6, 0.58], g.fx.n(10), 3, 3, 2); g.fx.sparks(pt, 6, hit.normal);
          g.audio.crumble(pt, 'concrete');
          g.world.flush();
          if (p.pen - thick > 60) { p.penLoss = (p.penLoss || 0) + thick; return { continueFrom: pt.clone().addScaledVector(d, 0.05) }; }
          p.alive = false; return null;
        }
        g.fx.explosion(pt, p.hw ? p.hw.fx : A.kind === 'HE' ? 1.4 : 0.8, [0.6, 0.6, 0.58]); g.audio.explosion(pt, p.hw ? p.hw.snd : A.kind === 'HE' ? 1 : 0.7);
        g.world.explode(pt.clone().addScaledVector(hit.normal, 0.2), A.blast * Math.sqrt(p.blastMul || 1) * (p.hw ? p.hw.area : 1), A.bpow * (p.blastMul || 1) * (p.hw ? p.hw.pow : 1));
        g.audio.crumble(pt, b.mat);
        this.blastTanks(pt, A, p);
        p.alive = false; if (shooterIsPlayer) g.hitReport({ result: 'Bangunan', type: p.type });
        return null;
      }
      case 'bld': { // model building: chunk takes the hit (KE punches, HE/HEAT blast it via explode)
        const o = hit.obj, mb = g.world.mb;
        if (p.type === 'SMOKE') { if (A.wp) this.phosphorus(pt.clone().addScaledVector(hit.normal, 1), p); else g.fx.smokeScreen(pt.clone().addScaledVector(hit.normal, 2)); p.alive = false; return null; }
        if (p.type === 'MG') { mb.hit(o, hit.chunk, 2, d, pt); g.fx.sparks(pt, 2, hit.normal); p.alive = false; return null; }
        if (A.kind === 'KE') { mb.hit(o, hit.chunk, 320, d, pt); g.fx.dust(pt, [0.6, 0.6, 0.58], g.fx.n(10), 3, 3, 2); g.fx.sparks(pt, 6, hit.normal); g.audio.crumble(pt, 'concrete'); p.alive = false; if (shooterIsPlayer) g.hitReport({ result: 'Bangunan', type: p.type }); return null; }
        g.fx.explosion(pt, p.hw ? p.hw.fx : A.kind === 'HE' ? 1.4 : 0.8, [0.6, 0.6, 0.58]); g.audio.explosion(pt, p.hw ? p.hw.snd : A.kind === 'HE' ? 1 : 0.7);
        mb.hit(o, hit.chunk, A.bpow * 0.6, d, pt); g.world.explode(pt.clone().addScaledVector(hit.normal, 0.2), A.blast * Math.sqrt(p.blastMul || 1) * (p.hw ? p.hw.area : 1), A.bpow * (p.blastMul || 1) * (p.hw ? p.hw.pow : 1));
        this.blastTanks(pt, A, p);
        p.alive = false; if (shooterIsPlayer) g.hitReport({ result: 'Bangunan', type: p.type });
        return null;
      }
      case 'rubble': { // broken concrete and brick: a loose heap swallows every round
        if (p.type === 'SMOKE') { g.fx.smokeScreen(pt.clone().addScaledVector(hit.normal, 1)); p.alive = false; return null; }
        if (p.type === 'MG') { g.fx.sparks(pt, 2, hit.normal); g.fx.dust(pt, [0.6, 0.6, 0.58], 1, 0.6, 1, 0.3); p.alive = false; return null; }
        if (A.kind === 'KE') { g.fx.dust(pt, [0.6, 0.6, 0.58], g.fx.n(12), 3, 4, 2); g.fx.sparks(pt, 6, hit.normal); g.audio.crumble(pt, 'concrete'); }
        else {
          g.fx.explosion(pt, p.hw ? p.hw.fx : A.kind === 'HE' ? 1.3 : 0.8, [0.6, 0.6, 0.58]); g.audio.explosion(pt, p.hw ? p.hw.snd : A.kind === 'HE' ? 1 : 0.7);
          g.world.explode(pt.clone().addScaledVector(hit.normal, 0.2), A.blast * Math.sqrt(p.blastMul || 1) * (p.hw ? p.hw.area : 1), A.bpow * (p.blastMul || 1) * (p.hw ? p.hw.pow : 1)); this.blastTanks(pt, A, p);
        }
        p.alive = false; if (shooterIsPlayer) g.hitReport({ result: 'Puing', type: p.type });
        return null;
      }
      case 'tree': case 'fence': case 'car': case 'fuel': case 'pole': {
        const o = hit.obj;
        if (hit.kind === 'pole') { if (p.type === 'MG') { g.fx.sparks(pt, 3, hit.normal); p.alive = false; return null; } o.knock(d.clone()); }
        if (hit.kind === 'tree') { if (p.type === 'GREN') ; else if (p.type !== 'MG') g.world.fellTree(o, d.clone()); else { p.alive = false; return null; } }
        if (hit.kind === 'fence') g.world.breakFence(o, d.clone());
        if (hit.kind === 'car' || hit.kind === 'fuel') { if (p.type !== 'MG' || Math.random() < 0.08) g.world.blowCar(o); else { g.fx.sparks(pt, 3, hit.normal); p.alive = false; return null; } }
        if (A.kind === 'KE' || hit.kind === 'pole' && A.kind !== 'HE' || (p.type === 'MG' && hit.kind === 'fence')) { p.penLoss = (p.penLoss || 0) + 30; return { continueFrom: pt.clone().addScaledVector(d, 0.1) }; }
        if (p.type === 'SMOKE') { if (A.wp) this.phosphorus(pt, p); else g.fx.smokeScreen(pt); p.alive = false; return null; }
        g.fx.explosion(pt, p.hw ? p.hw.fx : A.kind === 'HE' ? 1.2 : 0.7); g.audio.explosion(pt, p.hw ? p.hw.snd : 0.8); g.world.explode(pt, A.blast * Math.sqrt(p.blastMul || 1) * (p.hw ? p.hw.area : 1), A.bpow * (p.blastMul || 1) * (p.hw ? p.hw.pow : 1)); this.blastTanks(pt, A, p);
        p.alive = false; return null;
      }
      case 'tank': {
        const tk = hit.obj; p.hitTanks.add(tk);
        if (p.type === 'SMOKE') { if (A.wp) this.phosphorus(pt, p); else g.fx.smokeScreen(pt); p.alive = false; return null; }
        const co = g.coop;
        if (co && co.client) { g.fx.sparks(pt, p.type === 'MG' ? 2 : 6, d.clone().negate()); p.alive = false; return null; } // the host resolves hits
        if (co && co.friendly(p.owner, tk)) { g.fx.sparks(pt, 3, d.clone().negate()); p.alive = false; return null; }
        if (co && co.host && tk.remote) { co.forwardHit(tk, p, pt, d, hit.first); g.fx.sparks(pt, p.type === 'MG' ? 2 : 6, d.clone().negate()); p.alive = false; return null; }
        const by = tk.lastHitBy; tk.lastHitBy = p.owner; // (known before the hit is worked out: it may destroy the tank there and then)
        const pb = p.pen, live = tk.alive; const res = tk.shellHit(p, p.pos.clone(), d.clone(), hit.first); p.penLoss = (p.penLoss || 0) + Math.max(0, pb - p.pen);
        res.report.point = (res.point || pt).clone(); res.report.dir = d.clone(); if (live && !tk.alive) res.report.killed = true; if (res.ricochet) res.report.rdir = res.ricochet.dir.clone(); // for the hit camera
        if (res.report.result === 'Meleset' && tk.alive) tk.lastHitBy = by;
        if (res.report.result === 'Meleset' && !res.stop && !res.ricochet) return { continueFrom: pt.clone().addScaledVector(d, 0.3) };
        if (p.type !== 'MG' || !res.silent) {
          if (shooterIsPlayer && (p.type !== 'MG' || res.report.mgTrack)) g.hitReport(res.report);
          if (tk.isPlayer && (p.type !== 'MG' || res.report.men)) g.playerHit(res.report, p.owner);
          if (!shooterIsPlayer && p.owner && p.owner.remote && (p.type !== 'MG' || res.report.men) && co) co.sendReport(p.owner, res.report);
        }
        if (res.ricochet) { p.hitTanks.delete(tk); return res; }
        if (res.stop) { p.alive = false; if (A.kind === 'HE') this.blastTanks(pt, A, p, tk); return null; }
        return { continueFrom: pt.clone().addScaledVector(d, 0.3) };
      }
    }
    p.alive = false; return null;
  }
  // a proximity or time fuze: it goes off beside a tank, over the ground it is coming down on, or at the lased range
  airburst(p, A, to) {
    const g = this.game, gone = p.start.distanceTo(to); if (gone < 25) return false; let at = null;
    if (p.fuse && gone >= p.fuse) at = to.clone(); else { for (const t of g.tanks) { if (t === p.owner || !t.alive) continue; const c = t.root.position, dx = c.x - to.x, dy = c.y + 1.4 - to.y, dz = c.z - to.z; if (dx * dx + dy * dy + dz * dz < 30) { at = to.clone(); break; } }
      if (!at && p.vel.y < 0 && p.arty && to.y - g.world.groundAt(to.x, to.z, to.y) < 5) at = to.clone(); }
    if (!at) return false; p.alive = false; p.pos.copy(at); g.fx.explosion(at, p.hw ? p.hw.fx * 0.8 : 1.1); g.audio.explosion(at, p.hw ? p.hw.snd : 1); if (!(g.coop && g.coop.client)) g.world.explode(at, A.blast * (p.hw ? p.hw.area : 1) * 0.7, A.bpow * (p.blastMul || 1) * (p.hw ? p.hw.pow : 1)); this.blastTanks(at, A, p); return true;
  }
  // white phosphorus: a thick cloud at once; what stands in the burst is scorched
  phosphorus(pt, p) {
    const g = this.game, co = g.coop; for (let i = 0; i < 9; i++) g.fx.sparks(pt.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 1 + Math.random() * 2, (Math.random() - 0.5) * 4)), 8); g.fx.smokeScreen(pt, 11, 15); if (co && co.client) return;
    for (const t of g.tanks) { if (!t.alive || t.root.position.distanceTo(pt) > 7 || co && co.friendly(p.owner, t)) continue; if (co && co.host && t.remote) { co.forwardBlast(t, p, pt); continue; } t.scorch(p.owner); }
  }
  // HE / HEAT blast near tanks damages their external modules even without a direct hit
  blastTanks(pt, A, p, except) {
    if (!A.blast) return; if (this.drones) blastDrones(this.game, pt, 6 * (p.hw ? p.hw.area : 1), p.owner);
    if (A.kind === 'HE' || p.mis && p.hw) this.game.world.blastRubble(pt, 2.2 * Math.cbrt(p.blastMul || 1) * (p.hw ? p.hw.area : 1)); // only HE clears rubble
    const co = this.game.coop; if (co && co.client) return;
    for (const tk of this.game.tanks) {
      if (tk === except || !tk.alive) continue;
      if (co && co.friendly(p.owner, tk)) continue;
      if (co && co.host && tk.remote) { if (tk.root.position.distanceTo(pt) < (p.hw ? p.hw.near : A.blast + 3)) co.forwardBlast(tk, p, pt); continue; }
      const c = tk.root.position; const d = c.distanceTo(pt);
      if (d < (p.hw ? p.hw.near : A.blast + 3)) {
        const rep = { target: tk, type: p.type, zone: 'Ledakan dekat', result: 'Kerusakan ledakan', modules: [] };
        const by = tk.lastHitBy; tk.lastHitBy = p.owner; tk.detonateOutside(p, pt, A, rep); if (rep.men || !tk.alive) { rep.killed = !tk.alive; rep.point = pt.clone(); rep.dir = c.clone().setY(c.y + 1).sub(pt).normalize(); } if (tk.alive && !rep.modules.length) tk.lastHitBy = by;
        if (rep.modules.length) { if (p.owner && p.owner.isPlayer) this.game.hitReport(rep); if (tk.isPlayer) this.game.playerHit(rep, p.owner); if (p.owner && p.owner.remote && co) co.sendReport(p.owner, rep); }
      }
    }
  }
  // Fire control: gun elevation (rad, relative to line of sight) needed to hit a target at range r
  // vm: a workshop gun's muzzle velocity multiplier for this round (1 = the standard gun)
  superelevation(type, r, vm = 1) {
    if (!r || r < 50 || vm === MIS_VM && type === 'HEAT') return 0; // (a guided missile holds the line)
    const key = type + ':' + Math.round(r / 10) + (vm !== 1 ? ':' + vm.toFixed(3) : '');
    if (this.cache[key] !== undefined) return this.cache[key];
    const A0 = AMMO[type], A = vm !== 1 ? { ...A0, v0: A0.v0 * vm } : A0;
    let lo = -0.01, hi = 0.35;
    for (let it = 0; it < 22; it++) {
      const m = (lo + hi) / 2; const y = this.simulateDrop(A, m, r);
      if (y > 0) hi = m; else lo = m;
    }
    return (this.cache[key] = (lo + hi) / 2);
  }
  simulateDrop(A, ang, r) { // height at horizontal distance r for launch angle ang
    let x = 0, y = 0, vx = Math.cos(ang) * A.v0, vy = Math.sin(ang) * A.v0; const dt = 0.01;
    for (let i = 0; i < 2000 && x < r; i++) {
      const k = Math.max(0, 1 - A.drag * Math.sqrt(vx * vx + vy * vy) * dt);
      vx *= k; vy = vy * k - G * dt; x += vx * dt; y += vy * dt;
    }
    return y;
  }
  // high-angle fire on a point at horizontal distance R and height dh from the trunnions; Lb: trunnion to muzzle.
  // -> { v, charge, elev, tof } with the smallest charge that gets there, or { why } when it cannot
  // rockets: a flatter arc (20-30 degrees), the speed taken from a finer table so that every distance is covered
  // rocket: true, or the rocket's data (vmax: the fastest it flies)
  // maxE: how high the gun goes [rad]; one that does not reach the steep arcs throws on the low side of 45 degrees
  indirect(R, dh, Lb = 6, rocket = false, maxE = 9) {
    const shy = !rocket && maxE < 0.9;
    const CH = rocket ? speeds(rocket) : ARTY_CHARGES, LO = rocket ? ROCKET_FAR : shy ? Math.min(maxE - 0.06, 0.76) : ARTY_LO, HI = rocket ? ROCKET_NEAR : shy ? (maxE < 0.6 ? 0.26 : 0.33) : ARTY_HI; // LO throws farthest, HI nearest
    const fly = (v, a) => { // horizontal distance and time where the round comes down through the height dh
      let x = Lb * Math.cos(a), y = Lb * Math.sin(a), vx = v * Math.cos(a), vy = v * Math.sin(a), t = 0; const dt = 0.05;
      for (let i = 0; i < 1200; i++) { const sp = Math.hypot(vx, vy), k = 1 - ARTY_DRAG * sp * dt, nx = vx * k, ny = vy * k - G * dt, y1 = y + (vy + ny) / 2 * dt, x1 = x + (vx + nx) / 2 * dt;
        if (ny < 0 && y1 <= dh) { const u = Math.max(0, Math.min(1, (y - dh) / Math.max(1e-6, y - y1))); return [x + (x1 - x) * u, t + dt * u]; }
        x = x1; y = y1; vx = nx; vy = ny; t += dt; }
      return [x, t]; };
    if (R < fly(CH[0], HI)[0]) return { why: 'Terlalu dekat' };
    for (let c = 0; c < CH.length; c++) { const v = CH[c];
      if (fly(v, LO)[0] < R) continue;
      if (fly(v, HI)[0] > R + 1) return { why: 'Tidak terjangkau' }; // (between two charges: a target far above or below)
      let lo = LO, hi = HI, tof = 0; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2, [x, t] = fly(v, m); tof = t; if (x > R) lo = m; else hi = m; } // steeper = shorter
      return { v, charge: c + 1, elev: (lo + hi) / 2, tof };
    }
    return { why: 'Di luar jangkauan' };
  }
  // the flattest shot at a point near by: the highest speed whose low arc still clears minE (the lorry's own cab lies in front
  // of the gun, so close targets ahead need a slower round and those abeam get a flat one). -> as indirect(), with direct: true
  flat(R, dh, Lb, minE, rocket) {
    const CH = [34, 41, ...(rocket ? speeds(rocket) : ARTY_CHARGES)], lo0 = Math.max(-0.4, minE), HI = 0.55;
    const at = (v, a) => { let x = Lb * Math.cos(a), y = Lb * Math.sin(a), vx = v * Math.cos(a), vy = v * Math.sin(a), t = 0; const dt = 0.04; // height over R, and when
      for (let i = 0; i < 900; i++) { const k = 1 - ARTY_DRAG * Math.hypot(vx, vy) * dt, nx = vx * k, ny = vy * k - G * dt, x1 = x + (vx + nx) / 2 * dt, y1 = y + (vy + ny) / 2 * dt;
        if (x1 >= R) { const u = Math.max(0, (R - x) / (x1 - x)); return [y + (y1 - y) * u, t + dt * u]; } x = x1; y = y1; vx = nx; vy = ny; t += dt; }
      return [-1e9, t]; };
    for (let c = CH.length - 1; c >= 0; c--) { const v = CH[c]; if (at(v, lo0)[0] > dh) continue;
      if (at(v, HI)[0] < dh) return { why: 'Di luar jangkauan' };
      let lo = lo0, hi = HI, tof = 0; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2, [y, t] = at(v, m); tof = t; if (y > dh) hi = m; else lo = m; }
      return { v, charge: Math.max(1, c - 1), elev: (lo + hi) / 2, tof, direct: true }; }
    return { why: minE > 0.03 ? 'Terlalu dekat · putar truk ke samping' : 'Terlalu dekat' };
  }
  timeOfFlight(type, r, vm = 1) {
    const A = AMMO[type]; let x = 0, v = A.v0 * vm, t = 0; const dt = 0.01;
    while (x < r && t < 10) { v *= Math.max(0, 1 - A.drag * v * dt); x += v * dt; t += dt; }
    return t;
  }
}
