// Guided missiles (Wiesel TOW, Kalajengking, Strela-10): they fly at one speed without dropping and steer themselves back to the line the launcher
// points along, so whoever fired one keeps the sight on the target until it hits, or the player steers it himself (misview.js: Tank.misDir). Dead gunner or wrecked launcher: it flies straight on
import * as THREE from 'three';
export const MIS_VM = 0.17; // of the HEAT round's 1,140 m/s: 194 m/s. The gun is laid straight at the target for it (Ballistics.superelevation)
const TURN = 1.3, LEAD = 45, LIFE = 18; // rad/s; how far ahead on the line it aims (m); burns out after 3.5 km
const T = new THREE.Vector3(), D = new THREE.Vector3(), AX = new THREE.Vector3();
export const guided = (owner, type) => type === 'HEAT' && !!(owner && owner.M && owner.M.mis);
export function guide(p, dt) {
  const o = p.owner, sp = p.vel.length(); if (p.life > LIFE) { p.alive = false; return; } if (p.life < (o && o.M && o.M.mis && o.M.mis.tilt ? 0.05 : 0.12) || !o || !o.alive || !o.modules || o.modules.breech.hp <= 0 || o.modules.gunner && o.modules.gunner.hp <= 0) return;
  if (o.misDir) D.copy(o.misDir); else { const d = o.gunDirWorld(), m = o.muzzleWorld(), t = T.copy(p.pos).sub(m).dot(d) + LEAD; D.copy(m).addScaledVector(d, t).sub(p.pos).normalize(); } // the wanted direction
  T.copy(p.vel).divideScalar(sp); const a = Math.acos(Math.max(-1, Math.min(1, T.dot(D)))); if (a < 1e-4 || a > 1.5) { o.lastMis = p; return; } // (turned too far away: lost)
  AX.crossVectors(T, D).normalize(); p.vel.applyAxisAngle(AX, Math.min(a, (o.M.mis.turn || TURN) * dt)); o.lastMis = p;
}
