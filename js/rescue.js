// Mission "Kawal kendaraan derek": a Bergepanzer IV or a Sd.Kfz. 9/1 hauls a knocked-out tank back to the base, enemies come from the
// front and the sides; the player and a team mate guard it. Who drives a recovery vehicle does the hauling and is guarded by two
import * as THREE from 'three';
import { AI } from './ai.js';
import { riverSide } from './terrain.js';
import { NO_AI, PRESETS } from './builder.js';
import { foesOf } from './classes.js';
const WRECKS = ['pz4j', 'tiger1', 'stug3g', 'panther', 'pz3n'], WAVES = [[0.05, 2], [0.32, 2], [0.62, 3]], TOUGH = 4, V = (x, z) => new THREE.Vector3(x, 0, z);
export class Rescue {
  constructor(g, bases) {
    this.g = g; const at = (x, z) => g.spawnSpot(x, z), all = [...bases].sort(() => Math.random() - 0.5); let best = null;
    // a base and a place 600 m from it towards the enemy, both on the same bank of the river
    for (const D of [600, 480, 360]) { for (const [a, b] of all) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < D + 150) continue; const s = at(a[0] + (b[0] - a[0]) * D / L, a[1] + (b[1] - a[1]) * D / L), h = at(...a); if (riverSide(s.x, s.z) !== riverSide(h.x, h.z)) continue; best = { h, s, b }; break; } if (best) break; }
    if (!best) { const [a, b] = all[0]; best = { h: at(...a), s: at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b }; } Object.assign(this, best);
    const dx = this.h.x - this.s.x, dz = this.h.z - this.s.z, L = Math.hypot(dx, dz); this.D = L; this.dir = V(dx / L, dz / L); this.side = V(dz / L, -dx / L); this.yaw = Math.atan2(dx, dz); this.waves = 0; this.done = false; this.t = 0; this.slowT = 0;
  }
  spot(a, b, from = this.s) { return this.g.spawnSpot(from.x + this.dir.x * a + this.side.x * b, from.z + this.dir.z * a + this.side.z * b); }
  // where the player's vehicle begins: beside the wreck; in a recovery vehicle in front of it
  get start() { const p = this.spot(16, 20); return [p.x, p.z, this.yaw]; }
  friend(preset, p, name, yaw = this.yaw) { const g = this.g, t = g.spawnTank({ team: 0, x: p.x, z: p.z, yaw, camo: g.player.camo, model: preset ? 'c' : 'b', preset: preset || undefined, name, load: { APFSDS: 24, HEAT: 10, HE: 6, SMOKE: 0 } }); t.manual = false; return t; }
  begin() {
    const g = this.g, P = g.player, own = !!P.rc, R = g.recovery; g.home = { x: this.h.x, z: this.h.z, yaw: this.yaw + Math.PI }; this.own = own;
    const ks = WRECKS.filter(k => PRESETS[k]), kw = ks[Math.floor(Math.random() * ks.length)], w = this.wreck = this.friend(kw, this.s, 'Tank rusak'); w.enemyKind = PRESETS[kw].name; w.quiet = true; w.knockOut('Rusak berat');
    const kinds = Math.random() < 0.5 ? ['bergepz4', 'sdkfz9'] : ['sdkfz9', 'bergepz4'];
    if (own) this.tug = P; else { const f = V(this.dir.x, this.dir.z), p = { x: w.pos.x + f.x * 13, z: w.pos.z + f.z * 13 }, t = this.tug = this.friend(kinds[0], p, 'Derek'); t.tough = TOUGH; const ai = this.ai = new AI(g, t, { passive: true, home: V(this.h.x, this.h.z) }); ai.hold = true; ai.vmax = 5; t.ai = ai; g.ais.push(ai); }
    // the other one waits at the base, its crane up beside an engine
    const q = this.spot(this.D + 16, -16), b = this.second = this.friend(kinds[1], q, 'Derek markas'); b.tough = TOUGH; b.rc.want = true; const A = b.rc.A, side = 1, z = A.kind === 'sdkfz9' ? -0.2 : 0.4, pt = b.body.localToWorld(new THREE.Vector3(side * 3.4, 0, z).multiplyScalar(1 / 0.92)); this.engine = R.addLoad('engine', pt.x, pt.z, b.yaw);
    const pal = foesOf(g.battleClass(), ['m1', ...g.foeTypes()].filter(k => !NO_AI.includes(k) || k === 'm1')); for (let i = 0; i < (own ? 2 : 1); i++) { const k = pal[Math.floor(Math.random() * pal.length)], t = this.friend(k === 'm1' ? null : k, this.spot(10, i ? 26 : -22), 'Sekutu'), ai = new AI(g, t, { skill: 1 }); ai.help = { t: this.tug, left: 1e9 }; t.ai = ai; g.ais.push(ai); }
    R.onHome = (t, o) => { if (o === this.wreck && t === this.tug) this.home(); };
    if (own) g.msg('Mundurkan ekor kendaraan ke tank rusak, lalu Kaitkan kabel dan tarik ke markas', 6); else { R.hitch(this.tug, w, 1); g.msg('Lindungi kendaraan derek sampai ke markas', 5); }
  }
  left() { const p = this.wreck.pos; return Math.max(0, Math.hypot(p.x - this.h.x, p.z - this.h.z) - 45); }
  text() { const t = this.tug, n = this.g.enemiesAlive(); if (this.done) return 'Tank rusak sudah di markas'; return `${this.own ? 'Evakuasi' : 'Kawal derek'} · sisa ${Math.round(this.left() / 10) * 10} m · musuh ${n}${this.own ? '' : ` · derek ${Math.round((t.alive ? t.tough : 0) / TOUGH * 100)}%`}`; }
  wave(n) {
    const g = this.g, c = this.tug.pos, away = V(-this.dir.x, -this.dir.z); this.waves++; g.wave = this.waves; const m = n + (g.diff > 1.05 ? 1 : 0);
    for (let i = 0; i < m; i++) for (let k = 0; k < 14; k++) { const s = (i + k) % 2 ? 1 : -1, a = s * (0.7 + Math.random() * 0.9), r = 330 + Math.random() * 130, x = c.x + (away.x * Math.cos(a) - away.z * Math.sin(a)) * r, z = c.z + (away.z * Math.cos(a) + away.x * Math.sin(a)) * r; if (!g.inMap(x, z)) continue; const p = g.spawnSpot(x, z); if (riverSide(p.x, p.z) !== riverSide(c.x, c.z) && k < 10) continue; g.addEnemy(p.x, p.z, Math.atan2(c.x - p.x, c.z - p.z), { skill: 0.75 }); break; }
    g.msg(`Musuh mendekat! Gelombang ${this.waves}/${WAVES.length}`, 3);
  }
  home() { this.done = true; if (this.ai) this.ai.hold = true; const g = this.g; g.ended = true; g.msg('Tank rusak sampai di markas', 4); if (this.second.alive && this.second.rc.up >= 1) g.recovery.hookKey(this.second); if (!this.own) g.reward(150, 400); setTimeout(() => g.rescue === this && g.running && g.finish(true), 6500); }
  update(dt) {
    const g = this.g, t = this.tug; if (this.done || g.ended) return; this.t += dt;
    if (!t.alive) { if (t !== g.player) { g.ended = true; g.msg('Kendaraan derek hancur', 4); setTimeout(() => g.rescue === this && g.running && g.finish(false), 3500); } return; }
    if (this.waves < WAVES.length && 1 - this.left() / (this.D - 45) >= WAVES[this.waves][0] && this.t > 8) this.wave(WAVES[this.waves][1]);
    if (!this.ai) return; const r = t.rc, w = r.tow, A = this.ai; // its crew: takes hold, winds in, drives; hitches again when the cable has snapped
    if (!w) { A.hold = true; if (Math.abs(t.v) < 0.5) { const q = g.recovery.target(t); if (q && q.o === this.wreck) g.recovery.hitch(t, q.o, q.s, q.d); else { A.hold = false; } } } else A.hold = w.state === 'reel';
    if ((this.fixT = (this.fixT || 0) - dt) <= 0) { this.fixT = 6; if (t.needsRepair()) { t.finishRepair(); t.engineOn = true; } if (t.fire && t.extinguish) t.extinguish(false); for (const id of t.crewIds()) t.modules[id].hp = Math.max(t.modules[id].hp, 60); }
  }
}
