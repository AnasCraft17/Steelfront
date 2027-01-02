// A break in the hall (lobbycrew.js): where a man can lean against the front of the vehicle, and the mug of coffee in a man's hand.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRIP } from './grip.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, L3 = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const TRY = [-0.85, -1.1, -0.6, 0.85, 1.1, 0.6], BANDS = [[0.05, 0.55], [0.66, 1.04], [1.12, 1.55], [1.6, 2]], RAYS = [[0.25, 0.45], [0.7, 0.85, 1], [1.2, 1.4], [1.7, 1.9]], BACK = 0.15; // beside the gun; shins, seat, shoulders, head; from his middle to his back (m)

// t: the vehicle at the origin, R: its room on the floor -> { x, z: where his feet stand, zf: the front there, hz: his hips behind his feet, lean (deg), out: z where he is clear of the gun } or null
export function frontOf(t, R) {
  const top = TRY.map(() => BANDS.map(() => -99)), w = V(), mid = (R.z0 + R.z1) / 2;
  t.root.traverse(o => { if (!o.isMesh || !o.visible || o.userData.crew || !o.geometry.attributes.position) return; const P = o.geometry.attributes.position, s = Math.max(1, Math.floor(P.count / 6000)); for (let i = 0; i < P.count; i += s) { w.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (w.y > 2 || w.y < 0.05 || w.z < mid) continue; const b = BANDS.findIndex(([a, c]) => w.y >= a && w.y <= c); if (b >= 0) for (let k = 0; k < TRY.length; k++) if (Math.abs(w.x - TRY[k]) < 0.26 && w.z > top[k][b]) top[k][b] = w.z; } });
  let best = null; TRY.forEach((x, k) => {
    const T = top[k]; RAYS.forEach((L, b) => { for (const y of L) { const H = t.raycastPlates(V(x, y, R.z1 + 1), V(0, 0, -1), R.z1 + 1 - mid).sort((p, q) => p.t - q.t)[0]; if (H) T[b] = Math.max(T[b], R.z1 + 1 - H.t); } });
    const [low, hip, back, head] = T; if (hip < mid || low - hip > 0.3 || back - hip > 0.1 || head - hip > 0.15) return; const z = Math.max(hip + BACK + 0.27, low + 0.17), hz = hip + BACK - z, far = Math.max(low, hip) - hip + Math.abs(Math.abs(x) - 0.85) * 0.3 + (x > 0 ? 0.1 : 0); if (!best || far < best.far) best = { far, x, z, zf: hip, hz, lean: clamp(Math.atan2(back + 0.03 - hip, 0.45) * 57.3, -13, -4), out: Math.max(R.z1, hip) + 1.1 }; });
  return best;
}

// ---------------- the mug
let GEO = null, MAT = null, FOG = null;
function steam() { const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d'); for (const [x, y, r, a] of [[16, 54, 8, 0.5], [13, 42, 9, 0.4], [18, 30, 10, 0.3], [14, 16, 11, 0.16]]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 64); } return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.35 }); }
export function mug() {
  if (!GEO) { const tint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }, wall = [[0.001, -0.046], [0.036, -0.046], [0.039, -0.04], [0.039, 0.046], [0.035, 0.046], [0.035, 0.03]].map(([r, y]) => new THREE.Vector2(r, y));
    GEO = mergeGeometries([tint(new THREE.LatheGeometry(wall, 16), 0xe4e0d4), tint(new THREE.TorusGeometry(0.0395, 0.0022, 5, 18).rotateX(Math.PI / 2).translate(0, 0.045, 0), 0x24406b), tint(new THREE.CircleGeometry(0.035, 14).rotateX(-Math.PI / 2).translate(0, 0.031, 0), 0x2b1708), tint(new THREE.TorusGeometry(0.024, 0.005, 6, 12, Math.PI).rotateZ(-Math.PI / 2).translate(0.038, 0, 0), 0xe4e0d4)]); MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, side: THREE.DoubleSide }); FOG = steam(); }
  const m = new THREE.Mesh(GEO, MAT), s = new THREE.Sprite(FOG); m.castShadow = true; s.scale.set(0.07, 0.15, 1); s.position.y = 0.12; m.add(s); m.userData.steam = s; return m;
}
const HOLD = { h: [0.14, 1.15, 0.28], d: [-0.35, 0.12, 1], n: [-1, 0, 0.1], p: [0.8, -1, -0.4] }, SIP = { h: [0.085, 1.47, 0.235], d: [-0.5, 0.35, 0.8], n: [-1, 0, -0.3], p: [1, -0.75, -0.1] };
// his right arm with it: before his chest, now and then up to his mouth (m.sip: seconds into it)
export function drink(m, P, h, still) {
  m.hold = clamp((m.hold ?? 1) + h * 2, 0, 1); if (m.sip === undefined) m.sip = -2 - 3 * Math.random(); if (m.sip >= 0 || still) m.sip += h; if (m.sip > 4) m.sip = -5 - 6 * Math.random(); const u = m.sip <= 0 ? 0 : ease(m.sip / 1.1) * (1 - ease((m.sip - 2.7) / 1.2)), k = m.tilt = ease((m.sip - 1) / 0.5) * (1 - ease((m.sip - 2.4) / 0.5)), sw = 0.008 * Math.sin(m.now * 1.7 + m.id), w = ease(m.hold), A = L3(HOLD.h, SIP.h, u), ln = Math.sin(P.lean * Math.PI / 180) * 0.45;
  A[1] += sw; A[2] += ln + (P.hz || 0); return { ...P, hR: L3(P.hR, A, w), dR: L3(P.dR, L3(HOLD.d, SIP.d, u), w), nR: L3(P.nR, L3(HOLD.n, SIP.n, u), w), pR: L3(P.pR, L3(HOLD.p, SIP.p, u), w), gR: GRIP.cup, neck: [P.neck[0] - 7 * k + 5 * u, P.neck[1], P.neck[2]] };
}
export function carry(m, g) { // the mug goes with his hand, upright but for a sip
  if (!m.cup) { m.cup = mug(); g.add(m.cup); } const c = m.cup, o = m.o.hands[1]; c.position.set(o.x + 0.045, o.y + 0.005, o.z + 0.005).applyAxisAngle(Y, m.yaw).add(m.at); c.rotation.set(-0.55 * (m.tilt || 0), m.yaw, 0, 'YXZ'); const s = c.userData.steam; s.visible = !(m.tilt > 0.05); s.position.y = 0.115 + 0.012 * Math.sin(m.now * 1.3); s.scale.x = 0.07 + 0.012 * Math.sin(m.now * 2.1);
}
