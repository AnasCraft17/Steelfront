// The bed of the Sd.Kfz. 9 with the 8.8 cm Flak: as soon as it stands still its walls fold down to a platform for the gun crew, the barrel's rest
// goes down and four arms swing out and put their foot plates on the ground; when it is to drive on, all of it comes up again. Everything follows
// from Tank.fold (0 = on the road, 1 = ready), which every player's game works out by itself from the vehicle's speed. Shapes: pack-half.js, fold
import * as THREE from 'three';
const K = 1 / 0.92, sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, ph = (u, a, b) => sm((u - a) / (b - a));
export const DOWN_T = 3.2, UP_T = 1.7, OUT = 1.2, DIP = 0.5; // seconds to unfold and to fold up; how far an arm swings out and dips (rad)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _p = V(), _i = new THREE.Matrix4(), KEYS = ['aFL', 'aFR', 'aRL', 'aRR'];
// what the profile keeps of the parts: hinges in model units
export const foldProf = P => Object.fromEntries(Object.entries(P).map(([k, v]) => [k, { p: v.p.map(q => q * K), l: (v.l || 0) * K, s: v.s || 0, drop: (v.drop || 0) * K }]));
export function setupFold(t, model, mk) {
  const F = t.M.fold; t.bed = null; if (!F) return; const g0 = (key, par, p) => { const g = new THREE.Group(); g.userData.still = true; g.position.set(...p); par.add(g); if (key) mk('fd_' + key, g); return g; }, B = t.bed = { root: g0('hinge', t.body, F.hinge.p), arms: [], still: 0, bad: 0 };
  for (const k of ['wL', 'wR', 'gT', 'rS']) B[k] = g0(k, B.root, F[k].p);
  for (const k of KEYS) { const f = F[k], g = g0(null, B.root, f.p), a = g0(k, g, [0, 0, 0]), e = g0(null, a, [0, 0, f.l]), s = g0('screw', e, [0, 0, 0]), q = g0('foot', e, [0, 0, 0]); g.rotation.order = 'YXZ'; B.arms.push({ f, g, e, s, q, d: Math.sign(f.l), h: 0.5 }); }
  t.fold = 0; poseFold(t);
}
// room beside it for the platform and the arms?
function room(t) {
  const w = t.game.world, f = t.forward; if (!w || !w.tankContacts || !f) return true;
  return !w.tankContacts(t.pos, f, 3.6, 2.2, t.y, t.y + 2.4, 0, 25000, []).some(h => h.kind !== 'tree' && h.kind !== 'fence' && h.kind !== 'pole') && !(t.game.tanks || []).some(q => q !== t && Math.hypot(q.pos.x - t.pos.x, q.pos.z - t.pos.z) < 5);
}
export function foldStep(t, dt) {
  const B = t.bed; if (!B || t.garage) return; const v = Math.max(Math.abs(t.v || 0), Math.abs(t.vL || 0), Math.abs(t.vR || 0));
  if (v > 0.45 || t.airborne) { B.still = 0; B.bad = 0; } else B.still += dt;
  if (t.alive === false) return poseFold(t); // (a wreck keeps it as it was)
  if (B.still > 1 && t.fold === 0) { if ((B.bad -= dt) <= 0 && !room(t)) B.bad = 2; }
  const up = B.still > 1 && B.bad <= 0, was = t.fold; t.fold = Math.min(1, Math.max(0, t.fold + (up ? dt / DOWN_T : -dt / UP_T)));
  if (t.isPlayer && t.fold !== was && (was === 0 && up || was === 1 && !up)) t.game.msg(up ? 'Bak direbahkan, penyangga diturunkan' : 'Bak dan penyangga dilipat', 1.6);
  if (t.isPlayer) { const a = Math.atan2(Math.sin(t.aimYaw - t.yaw), Math.cos(t.aimYaw - t.yaw)); B.cabT = t.aimPitch < t.depressionAt(a) + t.pitch * Math.cos(a) - 0.03 && Math.abs(a) < 0.75 ? (B.cabT || 0) + dt : Math.min(0, B.cabT || 0); if (B.cabT > 2) { B.cabT = -12; t.game.msg('Kabin menghalangi laras: putar kendaraan ke samping', 2.6); } } // (the gun looks over the cab only when raised)
  poseFold(t);
}
export function poseFold(t) {
  const B = t.bed; if (!B) return; const u = t.fold, w = ph(u, 0.08, 0.6) * Math.PI / 2; B.wL.rotation.z = -w; B.wR.rotation.z = w; B.gT.rotation.x = -ph(u, 0.2, 0.72) * Math.PI / 2; B.rS.rotation.x = 0; B.rS.scale.y = 1 - 0.93 * ph(u, 0, 0.3); // (the rest sinks into the bed: its frame folds flat)
  const near = u > 0.4 && u < 1 || u === 1 && B.done !== 1; if (near) { t.body.updateWorldMatrix(true, false); _i.copy(t.body.matrixWorld).invert(); } B.done = u;
  for (const a of B.arms) { const s = a.f.s, sw = ph(u, 0.1, 0.55), dip = ph(u, 0.4, 0.7), d = ph(u, 0.55, 1); a.g.rotation.y = s * a.d * OUT * sw; a.g.rotation.x = a.d * DIP * dip; a.e.rotation.x = -a.d * DIP * dip;
    if (near) { a.e.updateWorldMatrix(true, false); a.e.getWorldPosition(_p); const top = _p.y, y = t.game && t.game.world && t.game.world.groundAt ? t.game.world.groundAt(_p.x, _p.z, t.y + 1.2) : t.y; a.h = Math.min(1.35, Math.max(0.12, (top - y - 0.03) / 0.92)); } // (as far as the ground is there, model units)
    const l = a.f.drop + (a.h - a.f.drop) * d, flat = ph(u, 0.35, 0.65); a.s.scale.y = Math.max(0.02, l); a.q.position.set(s * 0.03 * (1 - flat), -l, 0); a.q.rotation.z = -s * Math.PI / 2 * (1 - flat); }
}
