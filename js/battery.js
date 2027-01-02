// The two vehicles that go with the Bereg battery, and what they do for their side. The command post (prof.cpost: height of its lookout, m): standing
// still for a few seconds its crew scans the country, and whatever it has in sight is on the map of every one of its team. The support vehicle
// (prof.depot: how far it reaches, m): standing on its jacks it is a base for the vehicles that halt beside it: ammunition and slow repairs.
import * as THREE from 'three';
import { AI } from './ai.js';
import { RADAR_R, radarOn, stepPost } from './kamikaze.js';
export const POST_FAR = 3000, POST_T = 3, FIX_T = 4, FIX = 15, FIX_MAX = 75;
const flat = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z), V = new THREE.Vector3();
export class Battery {
  constructor(game) { this.g = game; this.posts = []; this.radars = []; }
  // the command posts of the player's team that are at work
  update(dt) {
    const g = this.g, P = g.player; this.posts.length = this.radars.length = 0; if (!P) return;
    for (const t of g.tanks) {
      if (t.post) { stepPost(t, dt); if (t.team === P.team && radarOn(t)) this.radars.push(t); }
      if (t.M.cpost) { t.postT = t.alive && Math.abs(t.v || 0) < 0.3 && !(t.drowned) ? (t.postT || 0) + dt : 0; if (t.postT >= POST_T && t.team === P.team) this.posts.push(t); if (t === P && t.postT >= POST_T && t.postT - dt < POST_T) g.msg('Pos komando bekerja: musuh yang terlihat muncul di peta tim', 3); }
    }
    for (const t of g.tanks) if (t.alive && !t.puppet && !t.remote) this.fix(t, dt);
  }
  sees(t) { return this.posts.some(p => flat(p, t) < POST_FAR && AI.prototype.hasLOS.call({ g: this.g }, V.set(p.pos.x, p.y + p.M.cpost, p.pos.z), t.root.position.clone().setY(t.y + 1.8))); }
  radar(t) { return this.radars.some(p => p.alive && flat(p, t) < RADAR_R); } // (an enemy its radar has found: hills do not hide him)
  // the support vehicle a tank stands beside (not itself), null: none
  depotOf(t) { if (Math.abs(t.v || 0) > 2.5) return null; for (const d of this.g.tanks) if (d !== t && d.M.depot && d.alive && d.team === t.team && d.deploy >= 1 && flat(d, t) < d.M.depot) return d; return null; }
  fix(t, dt) {
    const D = this.g.tanks.some(d => d.M.depot) && Math.abs(t.v || 0) < 0.3 ? this.depotOf(t) : null; if (!D) { t._fixT = 0; return; }
    if ((t._fixT = (t._fixT || 0) + dt) < FIX_T) return; t._fixT = 0; if (!t.isPlayer && t.ammoShort && t.ammoShort() > 0) t.resupply();
    let w = null; for (const [id, m] of Object.entries(t.modules)) if (!t.isCrew(id) && m.hp < FIX_MAX && (!w || m.hp < t.modules[w].hp)) w = id; if (!w) return; const m = t.modules[w], was = m.hp;
    if (t.isPlayer && !t._fixSaid) { t._fixSaid = true; this.g.msg('Kendaraan pendukung memperbaiki kerusakan', 3); } m.hp = Math.min(FIX_MAX, Math.max(0, was) + FIX);
    if (was <= 0) { if (w === 'trackL' || w === 'trackR') t.restoreTrack(w === 'trackL' ? 'L' : 'R'); if (w === 'engine' && !t.engineOn && t.isPlayer) t.engineOn = true; }
  }
}
