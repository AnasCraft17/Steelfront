// The additional guns of a workshop vehicle at work (built in xguns-build.js): each lays itself on the point under the reticle as far as its arc
// goes, loads its own rounds and fires with the main gun's trigger: all at once, or one after the other (bp.gunsSeq)
import * as THREE from 'three';
import { AMMO } from './tank.js';
import { setupLoad, takeRound, updateLoad } from './xguns-load.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = THREE.MathUtils.clamp, O = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion();
// over the network their rounds go by names of their own: X, the kind (R: one round of a burst), the gun's number
export const xgType = type => { const m = /^X([AHR])([0-5])$/.exec(type); return m ? { kind: m[1] === 'A' ? 'APFSDS' : m[1] === 'R' ? 'MG' : 'HE', i: +m[2] } : null; };
export const xgStats = (M, i) => M && M.xguns && M.xguns[i] ? M.xguns[i].stats : null;
export function setupX(t, mk) {
  t.xg = null; const L = t.M.xguns; if (!L) return;
  t.xg = L.map(G => {
    const tur = G.part === 'turret', Y = new THREE.Group(), E = new THREE.Group(), R = new THREE.Group(); Y.position.copy(G.at); if (tur) Y.position.sub(t.M.turretPivot); (tur ? t.turret : t.body).add(Y); Y.rotation.y = G.yaw; mk(G.key + 'T', Y); Y.add(E); mk(G.key + 'E', E); E.add(R); mk(G.key + 'B', R);
    const s = { tp: t.M.turretPivot, G, Y, E, R, yaw: 0, el: 0, loaded: 'APFSDS', loading: null, reloadT: 0, dur: 1, ammo: { APFSDS: G.ap, HE: G.he }, rt: 9, bn: 0, bt: 0, in: false, laid: false, wait: -1 }; setupLoad(s, mk, tur ? t.turret : t.body); return s;
  });
}
const has = s => s.ammo.APFSDS + s.ammo.HE + (s.loaded || s.loading ? 1 : 0), works = (t, s) => { const m = t.modules[s.G.id]; return !m || m.hp > 0; };
export const readyX = t => t.xg ? t.xg.filter(s => s.loaded && s.in && s.wait < 0 && !s.bn && works(t, s)).length : 0;
export const shortX = t => t.xg ? t.xg.reduce((a, s) => a + s.G.ap + s.G.he + 1 - has(s), 0) : 0;
export function refillX(t) { const s = t.xg.reduce((a, b) => b.G.ap + b.G.he - has(b) > a.G.ap + a.G.he - has(a) ? b : a), k = s.ammo.APFSDS + (s.loaded === 'APFSDS' || s.loading === 'APFSDS' ? 1 : 0) <= s.G.ap ? 'APFSDS' : 'HE'; s.ammo[k]++; }
export const fillX = (t, n) => { for (const s of t.xg || []) for (const k of ['APFSDS', 'HE']) s.ammo[k] = Math.max(s.ammo[k], n); };
function load(t, s) {
  const w = t.selAmmo === 'APFSDS' ? 'APFSDS' : 'HE', k = s.ammo[w] > 0 ? w : s.ammo.APFSDS > 0 ? 'APFSDS' : s.ammo.HE > 0 ? 'HE' : null; s.loaded = null; s.loading = k; if (!k) return;
  const near = takeRound(s); s.ammo[k]--; s.reloadT = s.dur = s.G.reload * (near ? 1 : 1.5) * (t.modules.ammoRack && t.modules.ammoRack.hp <= 0 ? 1.4 : 1);
}
// FIRE was pressed. main: the main gun's own trigger (true: it fired). true: something fired or is about to
export function triggerX(t, main) {
  if (!t.xg || !t.alive) return main(); const L = t.xg.filter(s => s.loaded && s.in && s.wait < 0 && !s.bn && works(t, s)), seq = t.M.xgSeq, gun = !t.M.noGun && !t.M.rocket && !t.M.mgun;
  if (L.length && gun && !t.loaded) { (seq ? L.slice(0, 1) : L).forEach((s, i) => { s.wait = i * 0.07; }); return true; } // (the main gun is being loaded: the others fire without it)
  const f = main(); if (seq && f) return f; (seq ? L.slice(0, 1) : L).forEach((s, i) => { s.wait = (i + (f ? 1 : 0)) * 0.07; }); return f || L.length > 0;
}
export function updateX(t, dt) {
  if (!t.xg) return; const g = t.game, far = !t.puppet && t.isPlayer ? g.aimPoint : null;
  const at = far || W.set(0, Math.sin(t.gunElev), Math.cos(t.gunElev)).applyAxisAngle(O.set(0, 1, 0), t.turretYaw).transformDirection(t.body.matrixWorld).multiplyScalar(900).add(t.root.position), aim = at === W ? W.clone() : at;
  for (const s of t.xg) {
    const G = s.G; s.rt += dt; s.R.position.z = -(s.rt < 0.04 ? s.rt / 0.04 : s.rt < 0.1 ? 1 : Math.max(0, 1 - (s.rt - 0.1) / 0.55)) * Math.min(0.32, 0.06 + G.stats.cal * 0.0022) * (s.rt < 0.7 ? 1 : 0); updateLoad(t, s, dt); if (!t.alive) continue; let wy = 0, we = Math.max(0, G.lo);
    if (!t.puppet) { if (s.reloadT > 0) { s.reloadT -= dt; if (s.reloadT <= 0) { s.loaded = s.loading; s.loading = null; } } else if (!s.loaded && !s.loading) load(t, s); }
    s.in = s.laid = false;
    if (works(t, s) && !G.shut) { // the direction to the point with the drop taken off, in the frame the gun stands on
      const k = G.burst ? 'MG' : s.loaded || s.loading || 'APFSDS', o = s.E.getWorldPosition(O), dx = aim.x - o.x, dz = aim.z - o.z, r = Math.hypot(dx, dz) || 1, e = Math.atan2(aim.y - o.y, r) + (far ? g.ballistics.superelevation(k, Math.min(r, 2500), G.burst ? G.burst.v / AMMO.MG.v0 : G.stats.vMul[k]) : 0);
      const d = new THREE.Vector3(dx / r * Math.cos(e), Math.sin(e), dz / r * Math.cos(e)).applyQuaternion(s.Y.parent.getWorldQuaternion(Q).invert()), y = wrap(Math.atan2(d.x, d.z) - G.yaw), p = Math.asin(clamp(d.y, -1, 1)), lo = G.part === 'turret' && Math.abs(G.yaw) < 1 ? Math.max(G.lo, t.depressionAt(t.turretYaw)) : G.lo;
      s.in = r > 4 && Math.abs(y) <= G.lim + 0.006 && p >= lo - 0.006 && p <= G.hi + 0.006; if (Math.abs(y) < G.lim + 0.5) { wy = clamp(y, -G.lim, G.lim); we = clamp(p, lo, G.hi); } s.laid = s.in && Math.abs(wy - s.yaw) < 0.006 && Math.abs(we - s.el) < 0.006;
    }
    if (s.wait >= 0) { s.wait -= dt; if (s.wait < 0) { if (s.loaded && s.in && Math.abs(wy - s.yaw) < 0.05) shoot(t, s); s.wait = -1; } }
    if (s.bn > 0) { s.bt -= dt; if (!works(t, s) || Math.abs(wy - s.yaw) > 0.3) s.bn = 0; while (s.bn > 0 && s.bt <= 0) { s.bt += G.burst.dt; s.bn--; one(t, s); } if (!s.bn) { s.loaded = null; load(t, s); } } // (the rest of the burst, then a new belt)
    s.yaw += clamp(wy - s.yaw, -0.6 * dt, 0.6 * dt); s.el += clamp(we - s.el, -0.45 * dt, 0.45 * dt); s.Y.rotation.y = G.yaw + s.yaw; s.E.rotation.x = -s.el;
  }
}
// one round of a burst
function one(t, s) {
  const g = t.game, mz = s.E.localToWorld(new THREE.Vector3(0, 0, s.G.muzzle)), dir = new THREE.Vector3(0, 0, 1).applyQuaternion(s.E.getWorldQuaternion(Q)), r = () => (Math.random() - 0.5) * 0.007; dir.x += r(); dir.y += r(); dir.z += r(); dir.normalize();
  g.ballistics.spawn(t, 'XR' + s.G.i, mz, dir.clone().multiplyScalar(s.G.burst.v).addScaledVector(t.forward, t.v)); t.lastShotT = performance.now() / 1000; awayX(t, s.G.i, mz, dir);
}
function shoot(t, s) {
  if (s.G.burst) { s.bn = s.G.burst.n - 1; s.bt = s.G.burst.dt; one(t, s); if (t.isPlayer) t.game.stats.shots++; t.game.onShot && t.game.onShot(t); return; }
  const g = t.game, k = s.loaded, mz = s.E.localToWorld(new THREE.Vector3(0, 0, s.G.muzzle)), dir = new THREE.Vector3(0, 0, 1).applyQuaternion(s.E.getWorldQuaternion(Q)), sp = 0.0005 + 0.0012 * Math.min(1, Math.abs(t.v) / 4);
  dir.x += (Math.random() - 0.5) * 2 * sp; dir.y += (Math.random() - 0.5) * 2 * sp; dir.z += (Math.random() - 0.5) * 2 * sp; dir.normalize(); s.loaded = null;
  g.ballistics.spawn(t, 'X' + (k === 'HE' ? 'H' : 'A') + s.G.i, mz, dir.clone().multiplyScalar(AMMO[k].v0 * s.G.stats.vMul[k]).addScaledVector(t.forward, t.v)); t.lastShotT = performance.now() / 1000; awayX(t, s.G.i, mz, dir); load(t, s);
  if (t.isPlayer) g.stats.shots++; g.onShot && g.onShot(t);
}
// what is seen and heard of the shot (also for the other players' tanks)
export function awayX(t, i, mz, dir) {
  const s = t.xg && t.xg[i], g = t.game; if (!s) return; const again = s.rt < 1.5; s.rt = 0;
  if (s.G.burst) { if (t.puppet && !again) { s.demo = true; takeRound(s); } g.fx.muzzle(mz, dir, false); if (s.G.burst.rap) g.audio.autoCannon(mz, t.isPlayer && g.isOwnView()); else g.audio.mg(mz, t.isPlayer && g.isOwnView()); if (t.isPlayer && !t.puppet) t.shake(0.05); return; }
  if (t.puppet) { s.demo = true; takeRound(s); } const small = s.G.stats.cal < 45; g.fx.muzzle(mz, dir, !small, t.isPlayer && g.view === 'gunner'); g.audio.cannon(mz, t.isPlayer && g.isOwnView(), false);
  if (t.puppet) return; const J = 25000 * s.G.stats.recoil, a = (s.G.part === 'turret' ? t.turretYaw : 0) + s.G.yaw + s.yaw, w = Math.min(3, J * 0.7 / t.mass * 7.5 / (t.M.Ip || 5.5)), c = Math.cos(a); t.pv += w * c; t.vL -= J / t.mass * c; t.vR -= J / t.mass * c; if (t.isPlayer) { t.shake(small ? 0.15 : 0.4); g.camShake = Math.max(g.camShake || 0, small ? 0.2 : 0.5); }
}
