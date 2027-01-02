// A recovery vehicle with its crane up or a wreck on its cable: the player works the crane, and the man at the machine gun looks after the vehicle himself.
// He picks the nearest enemy he can see and reach, lays his gun on it and fires in bursts. Looking through the sight, or holding the fire
// button, the player has the gun (for two more seconds after letting go). On / off: the button beside the crane's (setting autoGun)
import * as THREE from 'three';
import { AI } from './ai.js';
import { concealment } from './bush.js';
import { S as CFG } from './config.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), V = () => new THREE.Vector3(), D = Math.PI / 180;
export const REACH = 900; // m
export class AutoGunner {
  constructor(g) { this.g = g; this.reset(); }
  reset() { this.foe = null; this.t = 0; this.own = 0; this.burst = 0; this.react = 0; this.ex = this.ey = 0; this.on = false; }
  ready(P) { return !!(P && P.alive && P.rc && (P.rc.want || P.rc.tow) && P.M.mgun && CFG.autoGun !== false && P.mgAmmo > 0 && P.modules.breech.hp > 0 && (!P.modules.gunner || P.modules.gunner.hp > 0)); }
  // the direction to lay on a target (drop and lead allowed for); null where the mount or the vehicle itself is in the way
  lay(P, o) {
    const g = this.g, a = P.muzzleWorld(), b = o.root.position.clone(); b.y += 1.25; const k = P.vMul('MG'), d = a.distanceTo(b); b.addScaledVector(o.forward, (o.v || 0) * g.ballistics.timeOfFlight('MG', d, k));
    const c = P.turret.getWorldPosition(V()), h = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - c.x, b.z - c.z), pitch = Math.atan2(b.y - a.y, h) + g.ballistics.superelevation('MG', h, k);
    const q = wrap(yaw - P.yaw), e = pitch - (P.pitch * Math.cos(q) + P.roll * Math.sin(q)); if (e < Math.max(P.depressionAt(q), P.M.elev[0] * D) - 0.01 || e > P.M.elev[1] * D || P.M.travLim && Math.abs(wrap(q - (P.M.travMid || 0))) > P.M.travLim) return null; return { yaw, pitch, h, e, q };
  }
  sees(P, o, d) {
    const a = P.muzzleWorld(), b = o.root.position.clone(); b.y += 1.6; if (d > 40 && performance.now() / 1000 - (o.lastShotT || -99) > 6 && Math.abs(o.v || 0) < 3 && concealment(o, a) >= 0.65) return false; // (hidden under its branches)
    return AI.prototype.hasLOS.call(this, a, b);
  }
  pick(P) {
    const L = this.g.tanks.filter(o => o !== P && o.alive && o.team !== P.team && !o.netHidden && !o.evac).map(o => ({ o, d: o.pos.distanceTo(P.pos) * (o === this.foe ? 0.8 : 1) })).filter(q => q.d < REACH).sort((a, b) => a.d - b.d); // (he stays with the one he has, unless another is clearly nearer)
    for (const { o, d } of L.slice(0, 6)) if (this.lay(P, o) && this.sees(P, o, d)) return o; return null;
  }
  friendAhead(P, yaw, far) { const s = Math.sin(yaw), c = Math.cos(yaw); return this.g.tanks.some(o => { if (o === P || o.team !== P.team || !o.alive) return false; const x = o.pos.x - P.pos.x, z = o.pos.z - P.pos.z, d = x * s + z * c; return d > 0 && d < far && Math.abs(x * c - z * s) < 3.5; }); }
  // after the player's own input, before the tanks move
  update(dt) {
    const P = this.g.player; if (!this.ready(P) || this.g.view === 'gunner') { if (this.on) this.reset(); return; } this.on = true;
    if (P.input.mg) this.own = 2; else if (this.own > 0) this.own -= dt; if (this.own > 0) { this.foe = null; this.t = 0; return; }
    if ((this.t -= dt) <= 0) { this.t = 0.3; const was = this.foe; this.foe = this.pick(P); if (this.foe && this.foe !== was) { this.react = 0.5; this.burst = 0; if (this.g.msg && !(this.g.clock - this.said < 20)) { this.said = this.g.clock; this.g.msg('Gunner menembak musuh', 2); } } }
    const o = this.foe, l = o && o.alive ? this.lay(P, o) : null; if (!l) { this.foe = null; return; }
    P.aimYaw = l.yaw + this.ex; P.aimPitch = l.pitch + this.ey; this.react -= dt;
    const laid = Math.abs(wrap(P.turretYaw - l.q - this.ex)) < 0.012 && Math.abs(P.gunElev - l.e - this.ey) < 0.012;
    if (this.react > 0 || !laid && this.burst <= 0) return;
    if (this.burst <= 0) { this.burst = 0.9 + Math.random() * 0.8; }
    this.burst -= dt; if (this.burst <= 0) { this.react = 0.35 + Math.random() * 0.5; this.ex = (Math.random() - 0.5) * 0.004; this.ey = (Math.random() - 0.5) * 0.003; return; }
    if (P.mgHeat > 0.85) this.rest = true; else if (P.mgHeat < 0.35) this.rest = false; // (he lets it cool before it is too hot)
    if (laid && !this.rest && !this.friendAhead(P, l.yaw, l.h)) P.input.mg = true;
  }
}
