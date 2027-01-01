// Steering a missile by hand: the camera flies behind it and dragging turns it (js/missile.js flies it). Off: it follows the sight.
// The player's choice stays (CFG.misCam). State: game.mr = { p, yaw, pitch, end }; Tank.misDir = the direction wanted, as others receive it too
import * as THREE from 'three';
import { S as CFG, save } from './config.js';
import { CLIMB } from './missile.js';
const OFF = 0.55, HOLD = 1.1, F = new THREE.Vector3(), Q = new THREE.Vector3(); // how far ahead of its nose it may be steered (rad); how long the hit is watched (s)
export const misOf = (g, t) => g.ballistics.list.find(p => p.mis && p.alive && p.owner === t) || null;
const flat = v => Math.atan2(v.x, v.z), rise = v => Math.asin(Math.max(-1, Math.min(1, v.y / v.length()))), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), lim = (v, m) => Math.max(-m, Math.min(m, v));
export function toggleMisCam(g) { CFG.misCam = CFG.misCam === false; save(); if (!CFG.misCam) stopMis(g); g.msg(CFG.misCam ? 'Kamera rudal: geser layar untuk membelokkan' : 'Rudal mengikuti bidikan', 2); }
export function stopMis(g) { if (g.mr && g.mr.P) g.mr.P.misDir = null; g.mr = null; }
// true while the picture belongs to the missile (a moment longer, to see it hit)
export function riding(g, dt) {
  const P = g.player; let R = g.mr; if (R && (R.P !== P || !P.alive)) { stopMis(g); R = null; }
  if (!P || !P.M.mis || !P.alive || CFG.misCam === false || g.view === 'arty' || g.view === 'free') { if (R) stopMis(g); return false; }
  const p = misOf(g, P); if (p && (!R || R.p !== p) && p.life > 0.1) R = g.mr = { P, p, yaw: flat(p.vel), pitch: rise(p.vel), end: HOLD, cam: p.pos.clone(), dir: p.vel.clone().normalize() };
  if (!R) return false; if (!R.p.alive) { P.misDir = null; R.end -= dt; if (R.end <= 0) { g.mr = null; return false; } } return true;
}
// a drag or the aim stick (radians): where it shall go
export function steerMis(g, dy, dp) {
  const R = g.mr; if (!R || !R.p.alive) return; const big = R.P.M.mis.vert; if (big && !R.man) { if (Math.abs(dy) + Math.abs(dp) < 1e-4 || R.p.life < CLIMB) return; R.man = true; R.yaw = flat(R.p.vel); R.pitch = rise(R.p.vel); } // (the ballistic one finds its own way until the player drags)
  const y = flat(R.p.vel), q = rise(R.p.vel);
  R.yaw = y + lim(wrap(R.yaw + dy - y), OFF); R.pitch = lim(q + lim(R.pitch + dp - q, OFF), big ? 1.5 : 1.2); const c = Math.cos(R.pitch); (R.P.misDir || (R.P.misDir = new THREE.Vector3())).set(Math.sin(R.yaw) * c, Math.sin(R.pitch), Math.cos(R.yaw) * c);
}
export function misCamera(g, dt) {
  const R = g.mr, cam = g.camera; if (R.P.M.mis.vert) { // the big one: seen from behind and to one side, clear of its flame; at first from the ground beside the launcher
    if (R.p.alive) { const k = 1 - Math.exp(-dt * 4); if (R.hd === undefined) R.hd = R.P.yaw + R.P.turretYaw; R.dir.lerp(F.copy(R.p.vel).normalize(), k).normalize(); const f = Math.hypot(R.p.vel.x, R.p.vel.z); if (f > 30) R.hd += lim(wrap(flat(R.p.vel) - R.hd), 3) * k;
      const s = Math.sin(R.hd), c = Math.cos(R.hd); R.cam.copy(R.p.pos).addScaledVector(R.dir, -20); R.cam.x += -s * 20 + c * 12; R.cam.z += -c * 20 - s * 12; R.cam.y += 5; R.cam.y = Math.max(R.cam.y, g.world.groundAt(R.cam.x, R.cam.z, R.cam.y) + 1.6); Q.copy(R.p.pos).addScaledVector(R.dir, 9); R.at = (R.at || new THREE.Vector3()).copy(Q); }
    cam.position.copy(R.cam); cam.lookAt(R.at || Q); if (cam.fov !== 60) { cam.fov = 60; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); return;
  }
  if (R.p.alive) { R.dir.lerp(F.copy(R.p.vel).normalize(), 1 - Math.exp(-dt * 9)).normalize(); R.cam.copy(R.p.pos).addScaledVector(R.dir, -Math.min(5.5, 1 + R.p.life * 9)); R.cam.y += 0.75; R.cam.y = Math.max(R.cam.y, g.world.groundAt(R.cam.x, R.cam.z, R.cam.y) + 0.5); }
  cam.position.copy(R.cam); cam.lookAt(Q.copy(R.cam).addScaledVector(R.dir, 60)); if (cam.fov !== 60) { cam.fov = 60; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
}
// over the picture: a bracket where it is being steered to, a ring where it flies, its range and fuel
export function drawMis(g, c, W, H, r) {
  const R = g.mr, p = R.p; if (!p.alive) return; const big = R.P.M.mis.vert, put = d => { const q = (big ? F.copy(p.pos).addScaledVector(d, 45) : F.copy(g.camera.position).addScaledVector(d, 900)).project(g.camera); return q.z < 1 ? [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H] : null; }, w = R.P.misDir || R.dir, a = put(p.vel.clone().normalize()), b = put(w), s = 15 * r;
  c.lineWidth = 2 * r; c.strokeStyle = 'rgba(0,0,0,.5)'; for (const k of [0, 1]) { if (k) { c.lineWidth = 1.2 * r; c.strokeStyle = '#ffd27a'; } if (a) { c.beginPath(); c.arc(a[0], a[1], 5 * r, 0, 7); c.stroke(); } if (b) for (const x of [-1, 1]) for (const y of [-1, 1]) { c.beginPath(); c.moveTo(b[0] + x * s, b[1] + y * s * 0.5); c.lineTo(b[0] + x * s, b[1] + y * s); c.lineTo(b[0] + x * s * 0.5, b[1] + y * s); c.stroke(); } }
  if (b) { c.font = `600 ${12 * r}px 'Barlow Condensed', sans-serif`; c.textAlign = 'center'; c.lineWidth = 3 * r; c.strokeStyle = 'rgba(0,0,0,.6)'; c.fillStyle = '#ffd27a'; const t = `${Math.round(p.traveled)} m · ${Math.max(0, (p.owner && p.owner.M.mis && p.owner.M.mis.vert ? 40 : 18) - p.life).toFixed(0)} s`; c.strokeText(t, b[0], b[1] + s + 15 * r); c.fillText(t, b[0], b[1] + s + 15 * r); }
}
// over the network: where the missile is and where it is being steered
const R2 = v => Math.round(v * 100) / 100;
export const packMis = t => { const p = t.misDir && t.lastMis; return p && p.alive ? [...p.pos.toArray().map(R2), ...p.vel.clone().normalize().toArray().map(v => Math.round(v * 1e4) / 1e4)] : 0; };
export function readMis(g, t, k) {
  if (!Array.isArray(k) || k.length !== 6 || !k.every(Number.isFinite)) { if (t.misDir && !k) t.misDir = null; return; }
  const p = misOf(g, t); if (!p) return; const at = new THREE.Vector3(k[0], k[1], k[2]), d = new THREE.Vector3(k[3], k[4], k[5]); if (d.lengthSq() < 0.5 || at.distanceTo(p.pos) > 150) return;
  const sp = p.vel.length() || 194; p.pos.copy(at); p.vel.copy(d.normalize()).multiplyScalar(sp); (t.misDir || (t.misDir = new THREE.Vector3())).copy(d);
}
