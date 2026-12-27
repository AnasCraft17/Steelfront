// Smoke grenade launchers on the turret (prof.smokeL): a salvo of six grenades is thrown out in a fan ahead of the turret, each bursts
// into a cloud (fx.smokeScreen) that hides the vehicle for about twenty seconds. The AI's side of it is in ai.js
import * as THREE from 'three';
export const SMK_SALVOS = 2, SMK_WAIT = 8, SMK_LIFE = 24;
const N = 6, ARC = 48 * Math.PI / 180, V0 = 26, EL = 32 * Math.PI / 180, FUSE = 1.55;

export class Smokes {
  constructor(g) { this.g = g; this.list = []; }
  // may t throw now? -> 'ok' or why not
  can(t) { return !t.M.smokeL ? 'none' : !t.alive ? 'dead' : t.smkCd > 0 ? 'wait' : t.smkN > 0 ? 'ok' : 'empty'; }
  // a crew presses the button. The other players hear of it through the same message as a shot
  use(t) {
    const r = this.can(t); if (r !== 'ok') return r; t.smkN--; t.smkCd = SMK_WAIT;
    const a = t.yaw + t.turretYaw, pos = t.root.position.clone(); pos.y += 2.2; this.salvo(t, pos, new THREE.Vector3(Math.sin(a), 0, Math.cos(a))); return 'ok';
  }
  // what is seen and heard of a salvo (also another player's)
  salvo(t, pos, dir) {
    const g = this.g, a0 = Math.atan2(dir.x, dir.z); if (g.coop && g.coop.active && !g.coop._spawning) g.coop.onSpawnProjectile(t, 'SMK', pos, dir, false);
    for (let i = 0; i < N; i++) { const a = a0 + ARC * (2 * i / (N - 1) - 1), d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), p = pos.clone().addScaledVector(d, 1.3);
      this.list.push({ p, v: d.multiplyScalar(V0 * Math.cos(EL)).setY(V0 * Math.sin(EL)), t: -i * 0.05 }); g.fx.dust(p, [0.8, 0.8, 0.78], 5, 0.8, 0.6, 0.8); }
    if (g.audio) { const own = t && t === g.player; for (let i = 0; i < 3; i++) g.audio.noise(own ? null : pos, { dur: 0.22, f0: 900 - i * 120, f1: 160, vol: 0.5, own }); }
  }
  update(dt) {
    const g = this.g; for (const t of g.tanks) if (t.smkCd > 0) t.smkCd -= dt;
    for (let i = this.list.length - 1; i >= 0; i--) { const q = this.list[i]; q.t += dt; if (q.t < 0) continue;
      q.v.y -= 9.81 * dt; q.p.addScaledVector(q.v, dt); g.fx.smoke.emit(q.p.x, q.p.y, q.p.z, 0, 0.2, 0, 0.35, 0.85, 0.85, 0.83, 0.5, 0.7, 0.8, 0.5, 0, 0.1);
      const y = g.world.groundAt(q.p.x, q.p.z, q.p.y + 1); if (q.t < FUSE && q.p.y > y + 0.3) continue;
      this.list.splice(i, 1); const c = g.fx.smokeScreen(new THREE.Vector3(q.p.x, y, q.p.z), 8.5, SMK_LIFE); for (let k = 0; k < g.fx.n(9); k++) { const a = Math.random() * 6.28, s = 3 + Math.random() * 5; g.fx.smoke.emit(q.p.x, q.p.y, q.p.z, Math.cos(a) * s, -Math.random() * 4, Math.sin(a) * s, 2.5 + Math.random() * 2, 0.88, 0.88, 0.86, 0.7, 4 + Math.random() * 2, 3, 1.2, 0.1, 0.4); }
      if (g.audio) g.audio.noise(c.pos, { dur: 0.5, f0: 1400, f1: 200, vol: 0.35 }); }
  }
  clear() { this.list.length = 0; }
}
