// A second gun in the hull with its own crew, laying and rounds (the 75 mm in the M3 Grant's sponson): it turns and tips within its narrow arc by
// itself, always towards the point under the reticle, and has its own trigger (the button and key of the rocket launcher). Data: pack `gun2`
import * as THREE from 'three';
import { AMMO } from './tank.js';
import { gunStats } from './design.js';
const D2R = Math.PI / 180, S = 0.92, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = THREE.MathUtils.clamp, KINDS = { AP2: 'APFSDS', HE2: 'HE' }, A1 = new THREE.Vector3(), Q1 = new THREE.Quaternion();
export const baseKind = type => KINDS[type] || null; // (over the network its rounds go by names of their own)
export const statsOf = M => { const G = M.gun2; return G ? G.stats || (G.stats = gunStats({ gun: G.gun, L: G.L, brake: 'none' })) : null; };
export function setupGun2(t, mk) {
  const G = t.M.gun2; t.g2 = null; if (!G) return; const s = t.g2 = { yaw: 0, el: 0, aim: null, auto: false, want: 0, loaded: 'APFSDS', loading: null, reloadT: 0, ammo: { APFSDS: G.ap, HE: G.he }, full: { APFSDS: G.ap + 1, HE: G.he }, rt: 9, laid: false, in: false };
  s.Y = new THREE.Group(); s.Y.position.copy(G.yawAt); t.body.add(s.Y); mk('g2T', s.Y).position.copy(G.yawAt).negate();
  s.E = new THREE.Group(); s.E.position.copy(G.elAt).sub(G.yawAt); s.Y.add(s.E); const f = mk('g2E', s.E); f.position.copy(G.elAt).negate(); t.frames.gun2 = f;
  s.R = new THREE.Group(); s.E.add(s.R); mk('g2B', s.R).position.copy(G.elAt).negate(); s.M = G.muzzle.clone().sub(G.elAt);
}
const muzzle2 = t => t.g2.E.localToWorld(t.g2.M.clone());
export const short2 = t => t.g2 ? t.g2.full.APFSDS + t.g2.full.HE - t.g2.ammo.APFSDS - t.g2.ammo.HE - (t.g2.loaded || t.g2.loading ? 1 : 0) : 0;
export function refill2(t) { const s = t.g2, k = s.ammo.APFSDS + (s.loaded === 'APFSDS' || s.loading === 'APFSDS' ? 1 : 0) < s.full.APFSDS ? 'APFSDS' : 'HE'; s.ammo[k]++; }
function load2(t) { const s = t.g2, w = t.selAmmo === 'APFSDS' ? 'APFSDS' : 'HE', k = s.ammo[w] > 0 ? w : s.ammo.APFSDS > 0 ? 'APFSDS' : s.ammo.HE > 0 ? 'HE' : null; s.loaded = null; s.loading = k; if (k) { s.ammo[k]--; s.reloadT = s.dur = t.M.gun2.reload * (t.modules.ammoRack && t.modules.ammoRack.hp <= 0 ? 1.4 : 1); } }
// its trigger: a shot as soon as the gun is laid; says why when it cannot
export function fire2(t) {
  const s = t.g2, G = t.M.gun2, say = m => { if (t.isPlayer) t.game.msg(m, 1.6); }; if (!s || !t.alive) return false;
  if (t.modules.gun2.hp <= 0) { say(`${G.name} rusak`); return false; }
  if (!s.loaded) { say(s.loading ? `${G.name} sedang diisi` : `Peluru ${G.name} habis · isi ulang di markas`); return false; }
  if (!s.in) { say('Di luar busur tembak: putar badan tank ke sasaran'); return false; }
  s.want = 1.2; return true;
}
export function gun2Update(t, dt) {
  const s = t.g2, G = t.M.gun2; if (!s) return; let wy = 0, we = 0; s.rt += dt;
  s.R.position.z = -(s.rt < 0.04 ? s.rt / 0.04 : s.rt < 0.1 ? 1 : Math.max(0, 1 - (s.rt - 0.1) / 0.6)) * 0.3 * (s.rt < 0.75 ? 1 : 0);
  if (t.puppet) { if (s.rt < 4) { wy = s.py || 0; we = s.pe || 0; } }
  else if (t.alive) {
    if (s.reloadT > 0) { s.reloadT -= dt; if (s.reloadT <= 0) { s.loaded = s.loading; s.loading = null; if (t.isPlayer) t.game.audio.sfx('metal_fall', null, { vol: 0.14, rate: 1.1, own: true }); } } else if (!s.loaded && !s.loading) load2(t);
    s.in = s.laid = false;
    if (s.aim && t.modules.gun2.hp > 0) { // the direction to the point with the drop taken off, turned into the hull's frame
      const st = statsOf(t.M), k = s.loaded || s.loading || 'APFSDS', o = s.E.getWorldPosition(A1), dx = s.aim.x - o.x, dz = s.aim.z - o.z, R = Math.hypot(dx, dz), e = Math.atan2(s.aim.y - o.y, R) + t.game.ballistics.superelevation(k, Math.min(R, 2500), st.vMul[k]);
      const d = new THREE.Vector3(dx / (R || 1) * Math.cos(e), Math.sin(e), dz / (R || 1) * Math.cos(e)).applyQuaternion(t.body.getWorldQuaternion(Q1).invert()), y = Math.atan2(d.x, d.z), p = Math.asin(clamp(d.y, -1, 1)), L = G.lim * D2R, lo = G.elev[0] * D2R, hi = G.elev[1] * D2R;
      wy = clamp(y, -L, L); we = clamp(p, lo, hi); if (Math.abs(y) > 1.6) wy = we = 0; s.in = R > 4 && Math.abs(wrap(y)) <= L + 0.004 && p >= lo - 0.004 && p <= hi + 0.004; s.laid = s.in && Math.abs(wy - s.yaw) < 0.004 && Math.abs(we - s.el) < 0.004; }
    if (s.want > 0) { s.want -= dt; if (s.laid && s.loaded) { s.want = 0; shoot2(t); } else if (s.want <= 0 && t.isPlayer) t.game.msg('Di luar busur tembak: putar badan tank ke sasaran', 1.6); }
    if (s.auto) { s.auto = false; if (s.laid && s.loaded) shoot2(t); }
  }
  s.yaw += clamp(wy - s.yaw, -0.45 * dt, 0.45 * dt); s.el += clamp(we - s.el, -0.3 * dt, 0.3 * dt); s.Y.rotation.y = s.yaw; s.E.rotation.x = -s.el;
}
function shoot2(t) {
  const s = t.g2, k = s.loaded, st = statsOf(t.M), g = t.game, mz = muzzle2(t), dir = new THREE.Vector3(0, 0, 1).applyQuaternion(s.E.getWorldQuaternion(Q1)), sp = 0.0004 + 0.0012 * Math.min(1, Math.abs(t.v) / 4);
  dir.x += (Math.random() - 0.5) * 2 * sp; dir.y += (Math.random() - 0.5) * 2 * sp; dir.z += (Math.random() - 0.5) * 2 * sp; dir.normalize(); s.loaded = null;
  g.ballistics.spawn(t, k === 'HE' ? 'HE2' : 'AP2', mz, dir.clone().multiplyScalar(AMMO[k].v0 * st.vMul[k]).addScaledVector(t.forward, t.v)); t.lastShotT = performance.now() / 1000; away2(t, mz, dir); load2(t);
  if (t.isPlayer) { g.stats.shots++; g.crewVoice && g.crewVoice('fire'); } g.onShot && g.onShot(t);
}
// what is seen and heard of the shot (also for the other players' tanks)
export function away2(t, mz, dir) {
  const s = t.g2, g = t.game; if (!s) return; s.rt = 0; if (t.puppet) { const l = dir.clone().applyQuaternion(t.body.getWorldQuaternion(Q1).invert()), L = t.M.gun2.lim * D2R; s.py = s.yaw = clamp(Math.atan2(l.x, l.z), -L, L); s.pe = s.el = Math.asin(clamp(l.y, -1, 1)); }
  const aim = t.isPlayer && g.view === 'gunner'; g.fx.muzzle(mz, dir, true, aim); g.audio.cannon(mz, t.isPlayer && g.isOwnView(), false);
  if (t.puppet) return; const J = 25000 * statsOf(t.M).recoil, w = Math.min(4, J * 0.7 / t.mass * 7.5 / (t.M.Ip || 5.5)); t.pv += w; t.vL -= J / t.mass; t.vR -= J / t.mass; if (t.isPlayer) { t.shake(0.4); g.camShake = Math.max(g.camShake || 0, 0.6); }
}
