// Attack drones (kamikaze.js) can be shot down: a few hits of a machine gun, one of anything bigger, or a burst close by. Vehicles of the computer
// fire their machine guns at an enemy drone coming near. In a network game the host alone decides (event 'K').
import * as THREE from 'three';
import { AMMO } from './tank.js';
import { S as CFG } from './config.js';
export const DRONE_HP = 3, FLAK_R = 300, NEAR_R = 900;
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 6.2832);
const foes = (a, b) => !(a && b && a.team === b.team), rules = g => !(g.coop && g.coop.client);

// a shot p going from p.pos to `to` in this step: whether it strikes a drone (and is used up)
export function hitDrones(g, p, to) {
  for (const d of g.ballistics.list) {
    if (!d.drone || !d.alive || d === p || d.life < 0.4 || !foes(p.owner, d.owner)) continue;
    A.subVectors(to, p.pos); const l = A.length() || 1, u = Math.max(0, Math.min(1, B.subVectors(d.pos, p.pos).dot(A) / (l * l))), r = p.prox ? 7 : p.type === 'MG' && !p.gren ? 1.25 : 1.7; if (C.copy(p.pos).addScaledVector(A, u).distanceToSquared(d.pos) > r * r) continue;
    const mg = p.type === 'MG' && !p.gren; p.pos.copy(C); p.alive = false; g.fx.sparks(d.pos, mg ? 6 : 14); if (!mg) { g.fx.explosion(C, 0.7); g.audio.explosion(C, 0.5); } if (rules(g)) hurtDrone(g, d, mg ? Math.max(1, p.penMul || 1) : DRONE_HP, p.owner); return true;
  }
  return false;
}
export function blastDrones(g, pt, r, by) { if (rules(g)) for (const d of g.ballistics.list) if (d.drone && d.alive && foes(by, d.owner) && d.pos.distanceTo(pt) < r) hurtDrone(g, d, DRONE_HP, by); }
export function hurtDrone(g, d, n, by) { d.hp = (d.hp ?? DRONE_HP) - n; if (d.hp > 0) return; if (g.coop && g.coop.host && d.owner) g.coop.events.push(['K', d.owner.id, by ? by.id : 0]); downDrone(g, d, by); }
export function downDrone(g, d, by) { // it goes up in the air
  if (!d || !d.alive) return; d.alive = false; d.shot = true; g.fx.explosion(d.pos, 1); g.audio.explosion(d.pos, 0.8); const P = g.player; if (!P) return;
  if (d.owner === P) g.msg('Drone Anda ditembak jatuh', 2.5); else if (by === P) g.msg('Drone musuh ditembak jatuh', 2.5);
}
// ---------------- the computer's vehicles: the two nearest ones fire bursts at a drone, never quite on it
export function stepFlak(g, dt) {
  if (!rules(g)) return; let any = false; for (const d of g.ballistics.list) if (d.drone && d.alive && d.life > 1.5) { any = true; const q = d.flak || (d.flak = { t: 0, by: [] });
    if ((q.t -= dt) <= 0) { q.t = 0.5; q.by = g.tanks.filter(t => t.alive && !(t.M.rap && (t.M.rap.gren || t.M.rap.rk)) && !t.isPlayer && !t.remote && !t.puppet && d.owner && t.team !== d.owner.team && t.root.position.distanceTo(d.pos) < FLAK_R).sort((a, b) => a.root.position.distanceToSquared(d.pos) - b.root.position.distanceToSquared(d.pos)).slice(0, 2).filter(t => !g.world.raycast(A.copy(t.root.position).addScaledVector(UP, 3.4), B.copy(d.pos), true)); }
    for (const t of q.by) { if (!t.alive) continue; const f = t.flak || (t.flak = { on: 0, off: 0.5 + Math.random() * 0.7, next: 0 }); if (f.at !== d) { f.at = d; f.on = 0; f.off = 0.5 + Math.random() * 0.7; }
      if (f.on <= 0) { if ((f.off -= dt) > 0) continue; f.on = 0.6 + Math.random() * 0.5; f.ey = gauss() * 0.042; f.ep = gauss() * 0.034; } if ((f.on -= dt) <= 0) { f.off = 0.5 + Math.random() * 0.8; continue; } if ((f.next -= dt) > 0) continue; f.next = 0.1;
      A.copy(t.root.position).addScaledVector(UP, 3.4); const v0 = AMMO.MG.v0, T = A.distanceTo(d.pos) / (v0 * 0.94); B.copy(d.pos).addScaledVector(d.vel, T).sub(A); B.y += 4.9 * T * T; B.normalize(); C.crossVectors(B, UP).normalize(); B.addScaledVector(C, f.ey + gauss() * 0.01); B.y += f.ep + gauss() * 0.01; B.normalize();
      const m = A.clone().addScaledVector(B, 1.2); g.ballistics.spawn(t, 'MG', m, B.clone().multiplyScalar(v0)); g.audio.mg(m, false); } }
  return any;
}
// ---------------- for the player: who is coming, and where to aim the machine gun (the ring: ahead of it by the bullet's flight)
export function drawFlak(g, c, W, H, r) {
  const P = g.player; if (!P || !P.alive) return; let near = false; for (const d of g.ballistics.list) { if (!d.drone || !d.alive || !d.owner || d.owner.team === P.team) continue; const s = d.pos.distanceTo(P.root.position); if (s > NEAR_R) continue; near = true;
    if (!d.told) { d.told = true; g.msg('⚠ Drone musuh mendekat · tembak jatuh dengan senapan mesin', 3); } if (CFG.realistic === 1) continue;
    const put = v => { const q = A.copy(v).project(g.camera); return q.z > 1 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1 ? null : [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; }, a = put(d.pos); if (!a) continue; const k = 9 * r; for (const [w, o] of [[3, 'rgba(0,0,0,.55)'], [1.6, '#ff6a4a']]) { c.lineWidth = w * r; c.strokeStyle = o; c.strokeRect(a[0] - k, a[1] - k, 2 * k, 2 * k); }
    c.font = `600 ${11 * r}px "Saira Condensed","Barlow Condensed",sans-serif`; c.textAlign = 'center'; c.lineWidth = 3 * r; c.strokeStyle = 'rgba(0,0,0,.6)'; const t = `DRONE ${Math.round(s / 10) * 10} m`; c.strokeText(t, a[0], a[1] - 15 * r); c.fillStyle = '#ffb8a6'; c.fillText(t, a[0], a[1] - 15 * r);
    if (s < 500) { const T = s / 800, b = put(B.copy(d.pos).addScaledVector(d.vel, T).addScaledVector(UP, 4.9 * T * T)); if (b) { c.beginPath(); c.arc(b[0], b[1], 5 * r, 0, 7); c.lineWidth = 1.8 * r; c.strokeStyle = '#ffd27a'; c.stroke(); } } }
  return near;
}
