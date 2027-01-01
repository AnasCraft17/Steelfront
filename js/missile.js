// Guided missiles (Wiesel TOW, Kalajengking, Strela-10): they fly at one speed without dropping and steer themselves back to the line the launcher
// points along, so whoever fired one keeps the sight on the target until it hits, or the player steers it himself (misview.js: Tank.misDir). Dead gunner or wrecked launcher: it flies straight on
import * as THREE from 'three';
export const MIS_VM = 0.17; // of the HEAT round's 1,140 m/s: 194 m/s. The gun is laid straight at the target for it (Ballistics.superelevation)
export const CLIMB = 2.2, MAXV = 40; // the ballistic missile: straight up for so long, burns out (s)
const TURN = 1.3, LEAD = 45, LIFE = 18; // rad/s; how far ahead on the line it aims (m); burns out after 3.5 km
const T = new THREE.Vector3(), D = new THREE.Vector3(), AX = new THREE.Vector3();
export const guided = (owner, type) => type === 'HEAT' && !!(owner && owner.M && owner.M.mis);
// where the launcher's line of sight ends: on a vehicle beside it or on the ground (the Scud dives onto it from above)
const A = new THREE.Vector3(), N = new THREE.Vector3();
function spot(o, out) {
  const g = o.game, d = o.gunDirWorld(), m = o.muzzleWorld(); let end = 1200; for (let s = 30; s < 1200; s += 6) if (m.y + d.y * s < g.world.groundAt(m.x + d.x * s, m.z + d.z * s, m.y + d.y * s + 30)) { end = s; break; }
  const free = s => { for (let k = 20; k < s - 8; k += 8) { const f = k / s; if (m.y + (N.y - m.y) * f < g.world.groundAt(m.x + (N.x - m.x) * f, m.z + (N.z - m.z) * f, m.y + 30)) return false; } return true; }; // (no hill between)
  let best = null; for (const t of g.tanks) { if (t === o || !t.alive) continue; N.set(t.pos.x, t.y + 1, t.pos.z); const s = A.copy(N).sub(m).dot(d), e = N.distanceTo(A.copy(m).addScaledVector(d, s)); if (s < 20 || e > 4 + s * 0.004 || best !== null && e / s >= best || s > end + 12 && !free(s)) continue; best = e / s; out.copy(N); }
  if (best !== null) return out; out.copy(m).addScaledVector(d, end); out.y = g.world.groundAt(out.x, out.z, out.y); return out; // (a sight in the sky: the ground below its end)
}
export function guide(p, dt) {
  const o = p.owner, B = o && o.M && o.M.mis && o.M.mis.vert; if (B) { p.vel.setLength(Math.max(9, Math.min(194, 9 + p.life * p.life * 14 + p.life * 20) * (p.slow || 1))); if (p.life > MAXV) { p.alive = false; return; } if (p.life < CLIMB) return; } // (the big one lifts off slowly, straight up, then leans over)
  const sp = p.vel.length(); if (p.life > LIFE && !B) { p.alive = false; return; } if (p.life < (o && o.M && o.M.mis && o.M.mis.tilt ? 0.05 : 0.12) || !o || !o.alive || !o.modules || o.modules.breech.hp <= 0 || o.modules.gunner && o.modules.gunner.hp <= 0) return;
  if (o.misDir) D.copy(o.misDir); else if (B) { if (!p.spot || p.life > p.spotT) { p.spot = spot(o, p.spot || new THREE.Vector3()); p.spotT = p.life + 0.25; } const h = Math.hypot(p.spot.x - p.pos.x, p.spot.z - p.pos.z); D.copy(p.spot).sub(p.pos); D.y += Math.max(0, h - 120) * 0.55; D.normalize(); } else { const d = o.gunDirWorld(), m = o.muzzleWorld(), t = T.copy(p.pos).sub(m).dot(d) + LEAD; D.copy(m).addScaledVector(d, t).sub(p.pos).normalize(); } // the wanted direction
  T.copy(p.vel).divideScalar(sp); const a = Math.acos(Math.max(-1, Math.min(1, T.dot(D)))); if (a < 1e-4 || a > (B ? 3.1 : 1.5)) { o.lastMis = p; return; } // (turned too far away: lost)
  if (B) p.slow = (p.slow || 1) + (Math.max(0.42, 1.1 - a * 0.6) - (p.slow || 1)) * Math.min(1, dt * 2.5); // (slower while it leans over, so that it comes round)
  AX.crossVectors(T, D).normalize(); p.vel.applyAxisAngle(AX, Math.min(a, (o.M.mis.turn || TURN) * dt)); o.lastMis = p;
}
