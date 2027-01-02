// Enemy tank crews: target selection with line of sight (terrain, buildings, smoke), river crossing
// via bridge or ford, obstacle avoidance, hull angling, lead + ballistic superelevation.
import * as THREE from 'three';
import { wrap, AMMO } from './tank.js';
import { riverSide, CROSSINGS, WATER_Y, HALF, LAYOUT, OPEN } from './terrain.js';
import { nearBld, nearWall } from './modelbld.js';
import { nextOnWay } from './nav.js';
import { concealment } from './bush.js';
import { camoMatch } from './camomatch.js';

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();

export class AI {
  constructor(game, tank, opts = {}) {
    this.g = game; this.t = tank; this.static = !!opts.static; this.passive = !!opts.passive; this.skill = opts.skill || 1;
    this.target = null; this.losT = 0; this.los = false; this.lastSeen = null; this.err = new THREE.Vector2();
    this.stuckT = 0; this.reverseT = 0; this.wp = null; this.thinkT = Math.random(); this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = 0;
    this.home = opts.home ? opts.home.clone() : null;
    this.reactT = 1.5 + Math.random() * 1.5; this.smoked = false; this.veilT = 0; this.veilAge = 0;
  }
  hasLOS(a, b) {
    const g = this.g;
    if (g.fx.blocksSight(a, b)) return false;
    const d = tmpA.subVectors(b, a); const L = d.length(); d.divideScalar(L);
    for (let s = 20; s < L - 5; s += 20) { const x = a.x + d.x * s, y = a.y + d.y * s, z = a.z + d.z * s; if (g.world.T.heightAt(x, z) > y) return false; }
    const hit = g.world.raycast(a, tmpB.copy(b).addScaledVector(d, -4), true);
    return !hit || hit.kind === 'fence';
  }
  update(dt) {
    const t = this.t, g = this.g; if (!t.alive) { t.input.throttle = 0; t.input.steer = 0; return; }
    const inp = t.input; if (t.M.mgun) inp.mg = false; this.clk = (this.clk || 0) + dt;
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = 0.4 + Math.random() * 0.2;
      // nearest enemy
      let best = null, bd = 1e9;
      for (const o of g.tanks) { if (o.team === t.team || !o.alive) continue; const d = o.pos.distanceTo(t.pos) * (g.rescue && g.rescue.tug === o ? 0.5 : 1); if (d < bd) { bd = d; best = o; } }
      const mk = g.support && g.support.foe(t); if (mk) { best = mk; bd = mk.pos.distanceTo(t.pos); } // (an enemy marked by a player of the team)
      this.target = best;
      if (best) {
        const eye = t.sightWorld(tmpA.clone()); const tp = best.root.position.clone(); tp.y += 1.6;
        const was = this.los;
        // bush camouflage: a covered side is spotted much later; a still tank that has not fired for 6 s and
        // shows this crew a well covered side is not spotted at all (beyond 40 m)
        const conc = concealment(best, eye), fired = performance.now() / 1000 - (best.lastShotT || -99) < 6, moving = Math.abs(best.v) > 3;
        let range = OPEN ? 3200 : 2400; this.hiddenBy = false;
        // paint that matches the ground: spotted from up to ~45% closer and noticed later (while still and quiet;
        // moving or firing gives the tank away whatever its colour)
        const cm = camoMatch(best, g.world), cmK = fired ? 0 : cm * (moving ? 0.35 : 1);
        range *= 1 - 0.45 * cmK;
        if (conc > 0.02 && !fired) {
          range = Math.max(120, range * (1 - 0.85 * conc) * (moving ? 1.6 : 1));
          if (conc >= 0.65 && !moving && bd > 40) range = 0;
          this.hiddenBy = conc > 0.3;
        }
        const veil = g.fx.blocksSight(eye, tp), wasV = this.smoked; this.smoked = veil;
        this.los = bd < range && !veil && this.hasLOS(eye, tp);
        if (this.los) { this.lastSeen = best.pos.clone(); if (!was) { this.reactT = (1.6 + Math.random() * 2.2 + conc * 3 + cmK * 1.5 + (this.veilT > 0 ? 1.5 : 0)) / this.skill; this.firstShot = true; this.lostIn = this.veilT > 0; this.veilT = 0; } }
        // a smoke screen has come between: the gun stays on a guess of where the target was, and that guess gets worse
        if (veil && !wasV) { this.veilAge = 0; this.guess = null; this.guessT = 0; this.blindShots = Math.random() < 0.4 ? 1 : 0; } if (veil) this.veilT = 6;
      }
    }
    // nobody to fight: a vehicle on its way home, or one that keeps with a team mate, drives on all the same
    const foe = this.target, tgt = foe || (this.passive && this.home ? { pos: this.home } : this.help ? { pos: this.help.t.pos } : null); if (!foe) this.los = false; if (this.smoked) this.veilAge += dt; else if (this.veilT > 0) this.veilT -= dt;
    // own smoke launchers: thrown when the tank has just been hit, then it backs away
    if (t.hurt) { t.hurt = false; if (tgt && !this.passive && g.smokes && !this.smoked && Math.random() < 0.6 && g.smokes.use(t) === 'ok' && !this.static) this.reverseT = 2.5; }
    // ---------------- movement ----------------
    let throttle = 0, steer = 0, slow = false;
    if (!this.static && tgt) {
      const dist = tgt.pos.distanceTo(t.pos);
      // without a sighting the crew only knows where it last saw the target; a camouflaged target it has never
      // seen is searched for around a rough guess instead of its real position
      if (!this.searchPt || this.searchT-- <= 0) { this.searchT = 600; const a = Math.random() * 6.28, r = 150 + Math.random() * 200; this.searchPt = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); }
      if (g.b10) this.keepGoing(dt);
      let goal = this.los ? null : this.detourT > 0 ? this.detour : (this.lastSeen || (this.hiddenBy ? tgt.pos.clone().add(this.searchPt) : tgt.pos));
      if (this.los && dist > (t.M.mgun ? 650 : OPEN ? 1900 : 1100)) goal = tgt.pos;
      if (this.help && ((this.help.left -= dt) <= 0 || !this.help.t.alive)) this.help = null; if (this.help && !this.los && this.help.t.pos.distanceTo(t.pos) > 45) goal = this.help.t.pos; // called by a team mate
      if (this.smoked && this.lastSeen && this.veilAge < 9) goal = null; // waits for the smoke to thin before it goes and looks
      const backOff = this.los && dist < 180;
      if (backOff) goal = t.pos.clone().addScaledVector(tmpA.subVectors(t.pos, tgt.pos).normalize(), 60); // back off
      // a casemate gun cannot look behind: it backs off in reverse, its nose (and gun) kept on the target
      const casemate = t.M.travLim < 0.6 && t.M.travLim > 0, revOff = casemate && backOff;
      if (revOff) goal = null;
      if (this.passive && this.home) goal = this.home.distanceTo(t.pos) > 25 ? this.home : null;
      if (goal) this.lastGoal = goal;
      // already on the bridge / in the ford: always finish the crossing first, even when engaged
      if (!goal && this.onCrossing(t.pos)) goal = this.lastGoal || tgt.pos;
      if (goal) goal = this.wayTo(t.pos, goal, dt); else this.crossing = this.near = false;
      if (goal && this.wet(goal.x, goal.z)) goal = null; // never aim for a spot in the river
      let desiredYaw, speed;
      if (goal) {
        desiredYaw = Math.atan2(goal.x - t.pos.x, goal.z - t.pos.z); speed = 0.85;
        if (this.near) speed = 0.4; else if (goal.distanceTo(t.pos) < 12) speed = 0;
      } else {
        // engaged: angle the hull ~25 degrees to the threat and creep sideways occasionally
        const toT = Math.atan2(tgt.pos.x - t.pos.x, tgt.pos.z - t.pos.z);
        this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = 4 + Math.random() * 6; this.strafe = -this.strafe; this.creep = Math.random() < 0.5; }
        desiredYaw = toT + this.strafe * 0.45; speed = this.creep ? 0.35 : 0;
        // a casemate gun only traverses a few degrees: point the whole hull at the target
        if (casemate) { desiredYaw = toT; speed = 0.01; }
        // a gun in the hull (M3 Grant): with a shell in it the hull comes round far enough for its narrow arc
        if (t.g2 && (t.g2.loaded || t.g2.reloadT < 2.5) && t.modules.gun2.hp > 0) { desiredYaw = toT + this.strafe * Math.min(0.45, t.M.gun2.lim * Math.PI / 180 * 0.5); speed = 0; }
        // a slow (hand-cranked / WW2) turret cannot hold the lay on the move: halt when the gun is loaded and fire
        if ((t.M.trav || 40) < 30 && (t.loaded || t.M.mgun)) speed = 0;
        if (this.los && !casemate && (t.M.mgun || g.light)) { const c = this.clearSide(toT, tgt, dt); if (c != null) { desiredYaw = c; speed = Math.abs(wrap(c - t.yaw)) > 0.15 ? 0.35 : 0; } } // (its own cab is in the line of fire)
      }
      // obstacle & water avoidance
      const f = t.forward;
      const probe = (ang, dist) => { const a = t.yaw + ang; const x = t.pos.x + Math.sin(a) * dist, z = t.pos.z + Math.cos(a) * dist; return this.blocked(x, z); };
      if (speed > 0) {
        const look = 10 + Math.min(20, Math.abs(t.v) * 1.2); // further ahead the faster it goes
        const wetA = (ang, d) => { const a = t.yaw + ang; return this.wet(t.pos.x + Math.sin(a) * d, t.pos.z + Math.cos(a) * d); };
        if (this.crossing) { /* on / lining up for the crossing: the river beside the deck and the parapets are not in the way */ }
        else if (t.inWater < 0.8 && (wetA(0, 8) || wetA(0, look) || wetA(0.35, look * 0.7) || wetA(-0.35, look * 0.7))) {
          // water ahead: stop and swing away towards dry ground (never "half speed on" into the river)
          const a = this.dryHeading(true); if (a !== null) desiredYaw = a; speed = wetA(0, 8) ? 0.01 : 0.3;
        } else if (probe(0, 10) || probe(0, look) || probe(0.25, look * 0.8) || probe(-0.25, look * 0.8)) {
          const l = probe(0.6, 14), r = probe(-0.6, 14);
          desiredYaw = t.yaw + (l && !r ? -0.9 : !l && r ? 0.9 : (this.strafe) * 1.2);
          speed *= 0.5;
        }
      }
      const err = wrap(desiredYaw - t.yaw);
      steer = THREE.MathUtils.clamp(-err * 2.2, -1, 1);
      throttle = speed * Math.max(0.15, Math.cos(err));
      if (Math.abs(err) > 1.2 && speed > 0) throttle = 0.1;
      // among the blocks: slowly up to a crossing and onto it, and never faster than the next corner allows
      slow = (LAYOUT || this.vmax) && !!goal && t.v > Math.min(this.vmax || 99, this.align || this.near ? 3 : this.crossing ? 7 : this.way && this.way.cross ? 5 : Math.abs(err) > 0.3 ? 5 : LAYOUT ? 11 : 99);
      if (slow) throttle = 0;
      // stuck detection
      if (speed > 0.3 && Math.abs(t.v) < 0.4) this.stuckT += dt; else this.stuckT = Math.max(0, this.stuckT - dt);
      if (this.stuckT > 2.5 || t.gunStuck > 2.5 && this.reverseT <= 0) { t.gunStuck = 0; /* or the barrel held by a wall */ this.reverseT = 2.2; this.stuckT = 0; this.strafe = -this.strafe; }
      if (this.reverseT > 0) { this.reverseT -= dt; throttle = -0.7; steer = this.crossing ? 0 : this.strafe * 0.8;
        if (probe(Math.PI, 8) || probe(Math.PI, 14)) { throttle = 0.4; this.reverseT = 0; } } // water / wall behind: don't back into it
      // backing off / creeping with the gear in reverse: same check behind
      if (revOff && Math.abs(err) < 0.3 && !t.loaded) throttle = -0.6; // reversing away while it reloads
      if (throttle < 0 && (probe(Math.PI, 8) || probe(Math.PI, 14))) throttle = 0;
      // last safety net: never drive on into water just ahead (still allowed to turn on the spot)
      if (this.crossing && throttle > 0) {
        if (this.align && Math.abs(err) > 0.35) throttle = 0; // square up to the deck before rolling on
        // one at a time: wait for a tank just ahead on the crossing instead of shoving it off the side
        for (const o of g.tanks) if (o !== t && o.alive) { const dx = o.pos.x - t.pos.x, dz = o.pos.z - t.pos.z, d = Math.hypot(dx, dz);
          if (d < 16 && (dx * Math.sin(t.yaw) + dz * Math.cos(t.yaw)) > 2) { throttle = 0; break; } }
      }
      if (!this.crossing && t.inWater < 0.8 && throttle > 0 && this.wet(t.pos.x + Math.sin(t.yaw) * 6, t.pos.z + Math.cos(t.yaw) * 6)) throttle = 0;
      // already in deep water (pushed in, or a bank gave way): head for the nearest dry ground at full power
      if (t.inWater > 0.8) { const a = this.dryHeading(); if (a !== null) { const e = wrap(a - t.yaw); steer = THREE.MathUtils.clamp(-e * 2.5, -1, 1); throttle = Math.abs(e) > 2.2 ? -1 : 1; } }
      // keep inside the map
      if (Math.abs(t.pos.x) > HALF - 120 || Math.abs(t.pos.z) > HALF - 120) { const e = wrap(Math.atan2(-t.pos.x, -t.pos.z) - t.yaw); steer = THREE.MathUtils.clamp(-e * 2, -1, 1); throttle = 0.6; }
    }
    let halt = !!this.hold || !foe && !this.passive && !!this.help && this.help.t.pos.distanceTo(t.pos) < 45; if (halt) throttle = steer = 0; if (this.route) [throttle, steer, halt] = this.route(t); // convoy on the shooting range
    if (t.repairing > 0) throttle = steer = 0; // (the crew works outside)
    if (t.v < -0.05 && t.M.drive && t.M.drive !== 'track') steer = -steer; // wheels: reversing, the nose goes the other way
    inp.throttle = throttle; inp.steer = steer; inp.brake = halt || slow || (throttle === 0 && !steer);
    // ---------------- gunnery ----------------
    if (!foe || this.passive) { t.aimYaw = t.yaw + t.turretYaw; return; }
    // a camouflaged target that is not in sight: the gun points at where it was last seen, or stays put
    if (!this.los && this.hiddenBy) { if (this.lastSeen) t.aimYaw = Math.atan2(this.lastSeen.x - t.pos.x, this.lastSeen.z - t.pos.z); else t.aimYaw = t.yaw + t.turretYaw; return; }
    const from = t.muzzleWorld(tmpA.clone());
    // aim at the centre of the visible mass (hull + turret ring), not a weak spot: what it then hits is luck
    const to = tgt.root.position.clone(), blind = this.smoked && !this.los;
    if (blind) { // (never the target's real place)
      if (!this.lastSeen) { t.aimYaw = t.yaw + t.turretYaw; return; } this.guessT -= dt;
      if (!this.guess || this.guessT <= 0) { const s = 5 + from.distanceTo(this.lastSeen) * 0.015 + this.veilAge * 0.8; this.guessT = 2.5 + Math.random() * 2; this.guess = this.lastSeen.clone(); this.guess.x += gauss() * s; this.guess.z += gauss() * s; this.guess.y = g.world.groundAt(this.guess.x, this.guess.z, this.guess.y + 4); }
      to.copy(this.guess); }
    to.y += 1.25;
    const dist = from.distanceTo(to);
    // choose ammunition
    let want = 'APFSDS'; if (!t.ammo.APFSDS && !(t.loaded === 'APFSDS')) want = t.ammo.HEAT ? 'HEAT' : 'HE';
    if (t.M.mgun) want = 'MG'; t.selAmmo = want;
    if (t.M.mgun) this.mgFill(dt); const vm = t.vMul(t.loaded || want); // a workshop gun: its own muzzle velocity
    const tof = g.ballistics.timeOfFlight(t.loaded || want, dist, vm);
    const vel = tgt.forward.multiplyScalar(blind ? 0 : tgt.v);
    to.addScaledVector(vel, tof * (0.6 + 0.4 * this.skill));
    const dx = to.x - from.x, dz = to.z - from.z, dy = to.y - from.y, hd = Math.hypot(dx, dz);
    const se = g.ballistics.superelevation(t.loaded || want, hd, vm);
    t.aimYaw = Math.atan2(dx, dz) + this.err.x;
    t.aimPitch = Math.atan2(dy, hd) + se + this.err.y;
    if (blind && this.blindShots > 0 && !this.static && t.loaded && this.veilAge > 1 && dist < 1500 && Math.abs(wrap(t.yaw + t.turretYaw - t.aimYaw)) < 0.01 && !this.friendAhead(t.aimYaw, hd)) { this.blindShots--; t.input.fire = true; } // now and then a round into the smoke
    if (t.g2 && this.los && !this.static) { // the hull's own gun: its gunner lays on the same target, and corrects after each shot
      const s = t.g2; if (s.loading && !this.g2E) this.g2E = [gauss(), gauss(), gauss()].map(v => v * dist * 0.0032 / this.skill); if (!s.loading && this.g2W !== s.loaded) this.g2T = 0.6 + Math.random() * 1.4; this.g2W = s.loaded; this.g2T = (this.g2T || 0) - dt;
      const e = this.g2E || [0, 0, 0]; s.aim = (s.aim || to.clone()).set(to.x + e[0], to.y + e[1] * 0.6, to.z + e[2]); if (s.laid && s.loaded && this.g2T <= 0 && dist < 1500 && !this.friendAhead(Math.atan2(dx, dz), hd)) { s.auto = true; this.g2E = null; } }
    if (this.los && !this.static && t.M.mgun) { this.bursts(dt, tgt, dist, hd); return; }
    if (this.los && !this.static) {
      this.reactT -= dt;
      const ty = t.yaw + t.turretYaw;
      const aligned = Math.abs(wrap(ty - t.aimYaw)) < 0.004 && Math.abs(t.gunElev - (t.aimPitch - (t.pitch * Math.cos(t.turretYaw) + t.roll * Math.sin(t.turretYaw)))) < 0.004;
      const sigma = (OPEN ? 0.0022 + dist * 0.5e-6 : 0.0032 + dist * 2.2e-6) / this.skill + Math.abs(t.v) * 0.0008 + Math.abs(tgt.v) * 0.0005;
      // first shot at a newly seen target: the gunner has not yet laid on it precisely (no perfect first-round hits)
      if (this.firstShot) { this.firstShot = false; const k = this.lostIn ? 1.8 : 1; this.lostIn = false; this.err.set(gauss() * sigma * 1.6 * k, gauss() * sigma * 1.1 * k); }
      if (this.reactT <= 0 && t.loaded && aligned && dist < (OPEN ? 2900 : 2300) && this.friendAhead(t.aimYaw, hd)) { this.reactT = 0.6; this.creep = true; } // a team mate in the line of fire: hold, and move on
      else if (this.reactT <= 0 && t.loaded && aligned && dist < (OPEN ? 2900 : 2300)) {
        t.input.fire = true;
        this.err.set(gauss() * sigma, gauss() * sigma * 0.7); // the next shot is corrected, but not perfectly
        this.reactT = 1.0 + Math.random() * 1.5;
      }
    }
  }
  // a vehicle whose main weapon is a machine gun, an automatic cannon or a rocket pod: bursts, corrected from one to the next
  bursts(dt, tgt, dist, hd) {
    const t = this.t, off = Math.max(Math.abs(wrap(t.yaw + t.turretYaw - t.aimYaw)), Math.abs(t.gunElev - (t.aimPitch - (t.pitch * Math.cos(t.turretYaw) + t.roll * Math.sin(t.turretYaw))))), R = t.M.rap, far = R && R.gren ? 700 : 1000;
    const err = k => { const s = (0.0022 + dist * 1.5e-6) / this.skill * k + Math.abs(t.v) * 0.0006 + Math.abs(tgt.v) * 0.0005; this.err.set(gauss() * s, gauss() * s * 0.7); };
    if (this.firstShot) { this.firstShot = false; this.burst = 0; err(this.lostIn ? 2.6 : 1.8); this.lostIn = false; } this.reactT -= dt;
    if (!(this.burst > 0)) { if (this.reactT > 0 || off > 0.01 || dist > far || t.mgHeat > 0.5) return; if (this.friendAhead(t.aimYaw, hd)) { this.reactT = 0.6; this.creep = true; return; } this.burst = 0.7 + Math.random() * 0.9; }
    this.burst -= dt; if (this.burst <= 0) { this.reactT = 0.7 + Math.random() * 1.3; err(1); return; }
    if (off < 0.025 && t.mgHeat < 0.9) t.input.mg = true;
  }
  // the hull heading nearest to the present one from which the gun clears the vehicle's own cab; null: it does already
  clearSide(toT, tgt, dt) {
    const t = this.t; if ((this.sideT = (this.sideT || 0) - dt) > 0) return this.side; this.sideT = 0.4;
    const d = tgt.pos.distanceTo(t.pos), need = Math.atan2(tgt.y + 1.25 - t.y - 1.9, d) - 0.03, free = yaw => t.depressionAt(wrap(toT - yaw)) < need - 0.02; // (some room for a tilted hull)
    if (this.side == null && free(t.yaw)) return null; if (this.side != null && free(this.side) && Math.abs(wrap(this.side - t.yaw)) < 2) return this.side;
    this.side = null; for (let i = 1; i <= 15; i++) for (const s of [this.strafe, -this.strafe]) if (free(t.yaw + s * i * 0.2) && free(t.yaw + s * (i + 1) * 0.2)) return this.side = wrap(t.yaw + s * (i + 0.5) * 0.2);
    return null;
  }
  mgFill(dt) { const t = this.t; if (t.pod ? t.podRes > 0 : t.mgAmmo > 100) { this.fillT = 25; return; } if ((this.fillT = (this.fillT ?? 25) - dt) <= 0) { if (t.pod) t.podRes = 16; else t.mgAmmo = 1200; } } // (the crew fetches new belts)
  // 10 vs 10 (long battles): repair an engine or track that stopped the tank, and leave a corner it has been caught in
  // for 15 s by way of another place nearby
  keepGoing(dt) {
    const t = this.t, M = t.modules, out = M.engine.hp <= 0 || M.trackL.hp <= 0 || M.trackR.hp <= 0; this.detourT = (this.detourT || 0) - dt;
    if ((this.goT = (this.goT || 15) - dt) > 0) return;
    this.goT = 15;
    if (out) { if (!t.repairing) t.startRepair(); return; }
    const p = this.goPos; this.goPos = t.pos.clone(); if (this.los || !p || p.distanceTo(t.pos) > 12) return;
    for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, r = 60 + Math.random() * 60, x = t.pos.x + Math.sin(a) * r, z = t.pos.z + Math.cos(a) * r; if (this.blocked(x, z)) continue; this.detour = new THREE.Vector3(x, 0, z); this.detourT = 14; this.strafe = -this.strafe; break; }
  }
  friendAhead(yaw, far) { const t = this.t, s = Math.sin(yaw), c = Math.cos(yaw); if (!this.g.b10 && !this.g.rescue && !this.g.light) return false;
    return this.g.tanks.some(o => { if (o === t || o.team !== t.team || !o.alive) return false; const x = o.pos.x - t.pos.x, z = o.pos.z - t.pos.z, d = x * s + z * c; return d > 0 && d < far && Math.abs(x * c - z * s) < 3.5; }); }
  // water a tank must not drive into: deeper than 0.8 m (the ford is ~0.5 m; a tank drowns past 1.2 m)
  wet(x, z) { return this.g.world.groundAt(x, z, 50) < WATER_Y - 0.8; }
  // the nearest dry heading from here (8 directions, 6..30 m out); null if none
  // the heading to the nearest dry ground; 'clear' = a heading whose whole 25 m run stays dry (for a tank still on
  // the bank, turning away from the river), else the closest dry spot (for a tank already in the water)
  dryHeading(clear) {
    const t = this.t; let best = null;
    const ok = a => { for (const r of clear ? [6, 12, 18, 25] : [0]) if (this.wet(t.pos.x + Math.sin(a) * r, t.pos.z + Math.cos(a) * r)) return false; return true; };
    if (clear) { for (let i = 0; i < 24; i++) { const a = t.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 12; if (ok(a)) return a; } return null; }
    for (const r of [6, 12, 20, 30, 45, 60, 80]) { for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, x = t.pos.x + Math.sin(a) * r, z = t.pos.z + Math.cos(a) * r;
      if (!this.wet(x, z) && (best === null || Math.abs(wrap(a - t.yaw)) < Math.abs(wrap(best - t.yaw)))) best = a; } if (best !== null) return best; }
    return null;
  }
  blocked(x, z) {
    const g = this.g;
    if (this.wet(x, z)) return true;
    if ((g.b10 || g.rescue || g.light) && !this.crossing) for (const o of g.tanks) if (o !== this.t && o.alive && o.team === this.t.team && Math.abs(o.v) < 2 && Math.hypot(o.pos.x - x, o.pos.z - z) < 5.5) return true; // go round a standing team mate instead of shoving it along
    const h0 = g.world.groundAt(this.t.pos.x, this.t.pos.z, this.t.y + 1), h1 = g.world.groundAt(x, z, this.t.y + 1);
    if (h1 - h0 > 6) return true;
    for (const b of g.world.queryBlocks(x, z, 3)) if (!b.deck && b.y + b.hy > h1 + 0.8 && Math.abs(b.x - x) < b.hx + 2.2 && Math.abs(b.z - z) < b.hz + 2.2 && b.mat !== 'sandbag') return true;
    for (const o of g.world.queryProps(x, z, 8)) if (o.kind === 'fuel' && Math.hypot(o.x - x, o.z - z) < 10) return true;
    for (const o of g.world.queryProps(x, z, 4)) if (o.kind === 'bld' && (o.enter && nearBld(o, this.t.pos.x, this.t.pos.z, 1) ? nearWall(o, x, z, 2.2) : nearBld(o, x, z, 2.5))) return true; // (already inside a hall: only its walls are in the way)
    return false;
  }
  // the crossing this tank is on (deck / ford), if any
  onCrossing(p) { for (const c of CROSSINGS) { const X = p.x - c.x, Z = p.z - c.z; if (Math.abs(X * c.ux + Z * c.uz) < c.hl && Math.abs(X * c.uz - Z * c.ux) < (c.lane <= 2 ? 3 : 9)) return c; } return null; }
  // the way is looked up ten times a second; while lining up on a deck or a ford, at every step
  wayTo(from, to, dt) {
    const R = this._rt || (this._rt = { t: 0, x: 0, z: 0, p: null }); R.t -= dt;
    if (R.t > 0 && R.p && !this.near && !this.align && !this.backOut && Math.hypot(R.x - to.x, R.z - to.z) < 12) return R.p.clone();
    R.t = 0.1; R.x = to.x; R.z = to.z; const p = this.routeRiver(from, to); R.p = p && p.clone(); return p;
  }
  routeRiver(from, to) {
    this.crossing = false; this.align = false;
    const al = (p, c) => (p.x - c.x) * c.ux + (p.z - c.z) * c.uz, off = (p, c) => Math.abs((p.x - c.x) * c.uz - (p.z - c.z) * c.ux), at = (c, a) => new THREE.Vector3(c.x + c.ux * a, 0, c.z + c.uz * a);
    // on the deck / in the ford: carry straight on along its axis to the bank we want (never cut a corner off the side)
    const on = this.onCrossing(from), sa = riverSide(from.x, from.z), sb = riverSide(to.x, to.z);
    if (on) { const dir = (LAYOUT ? (sb === on.side ? 1 : -1) : Math.sign(al(to, on))) || 1; this.crossing = true; this.align = off(from, on) > Math.min(2, on.lane - 0.5); return at(on, al(from, on) + dir * (this.align ? 14 : 20)); }
    let best = null;
    if (OPEN) return to; // (nothing to go round but boulders: the feelers do that)
    if (LAYOUT) { // among the blocks: along the way worked out on the plan of the town (nav.js)
      const w = nextOnWay(this, from, to); best = w.cross; if (!best) return w.p;
    } else {
      if (sa === sb) return to;
      let bd = 1e9; for (const c of CROSSINGS) { const d = Math.hypot(c.x - from.x, c.z - from.z) + Math.hypot(c.x - to.x, c.z - to.z); if (d < bd) { bd = d; best = c; } }
    }
    this.near = false; const e = sa === best.side ? 1 : -1, ax = al(from, best) * e; // distance out from the crossing's centre on our bank
    // a narrow deck with kerbs: onto its middle line before its end is reached; too close for that: back out first
    if (LAYOUT && best.lane <= 2 && ax < best.hl + 34 && off(from, best) > 1.6) {
      if (ax < best.hl + 5) this.backOut = true; else if (ax > best.hl + 11 || Math.hypot(ax - best.hl - 16, off(from, best)) < 6) this.backOut = false;
      this.near = this.crossing = this.align = true; return at(best, e * (best.hl + (this.backOut ? 16 : 3)));
    }
    this.backOut = false;
    // lined up in front of it: pure pursuit onto the centre line, 18 m ahead, then over
    if (ax > 0 && ax < best.hl + 34 && off(from, best) < 14) {
      const dz = off(from, best); this.crossing = true; this.align = dz > 2.5; // off the line: turn onto it on the spot first
      return at(best, e * (ax - (dz > 3 ? 14 : 18)));
    }
    // otherwise first to the waiting point in front of it, on the centre line
    return at(best, e * (best.hl + (LAYOUT ? 12 : 20)));
  }

}
function gauss() { let u = 0, v = 0; while (u === 0) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
