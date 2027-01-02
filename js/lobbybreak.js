// A break in the hall (lobbycrew.js): where a man can lean against the front of the vehicle, and the mug of coffee in a man's hand.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRIP } from './grip.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, L3 = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const TRY = [-0.85, 0.85, -1.1, 1.1, -0.6, 0.6, -1.35, 1.35], BACK = 0.135, DY = 0.07, NB = 30, HIP = 0.93; // places beside the gun; from his middle to his back (m); the front's outline in steps of 7 cm

// the outline of the vehicle's front at every place: how far forward (z) it stands at each height
function outlines(t, R) {
  const O = TRY.map(() => new Float32Array(NB).fill(-99)), P = new Float32Array(9), far = Math.max((R.z0 + R.z1) / 2 + 0.3, R.z1 - 4.6); // (the gun may stand out far)
  const put = (x, y, z) => { const b = Math.floor(y / DY); if (b < 0 || b >= NB) return; for (let k = 0; k < TRY.length; k++) if (Math.abs(x - TRY[k]) < 0.21 && z > O[k][b]) O[k][b] = z; };
  t.root.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.visible || o.userData.crew || o.userData.batch || o.userData.bush || !o.geometry.attributes.position) return;
    const p = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : p.count, e = o.matrixWorld.elements;
    for (let i = 0; i + 2 < n; i += 3) {
      let zm = -99, ym = 99, xa = 99, xb = -99; for (let c = 0; c < 3; c++) { const v = I ? I.getX(i + c) : i + c, x = p.getX(v), y = p.getY(v), z = p.getZ(v), Z = e[2] * x + e[6] * y + e[10] * z + e[14], Yy = e[1] * x + e[5] * y + e[9] * z + e[13], X = e[0] * x + e[4] * y + e[8] * z + e[12]; P[c * 3] = X; P[c * 3 + 1] = Yy; P[c * 3 + 2] = Z; if (Z > zm) zm = Z; if (Yy < ym) ym = Yy; if (X < xa) xa = X; if (X > xb) xb = X; }
      if (zm < far || ym > 2.1 || xa > 1.6 || xb < -1.6) continue;
      const l = Math.max(Math.hypot(P[0] - P[3], P[1] - P[4], P[2] - P[5]), Math.hypot(P[3] - P[6], P[4] - P[7], P[5] - P[8]), Math.hypot(P[6] - P[0], P[7] - P[1], P[8] - P[2])), m = Math.min(50, Math.ceil(l / 0.06));
      for (let a = 0; a <= m; a++) for (let b = 0; a + b <= m; b++) { const u = m ? a / m : 0, v = m ? b / m : 0, w = 1 - u - v; put(P[0] * w + P[3] * u + P[6] * v, P[1] * w + P[4] * u + P[7] * v, P[2] * w + P[5] * u + P[8] * v); } } });
  return O;
}
// t: the vehicle at the origin, R: its room on the floor -> { x, z: where his feet stand, zf: the front there, hz: his hips behind his feet, lean (deg, backwards < 0),
// out: z where he is clear of the gun } or null. He leans as far back as the front slopes: flat on a glacis, upright against a wall, the seat on the edge of a low bonnet,
// the shoulders against a nose that stands out high up
export function frontOf(t, R) {
  const O = outlines(t, R), Z1 = Math.max(...O.map(F => Math.max(...F.slice(7, 18)))), at = b => (b + 0.5) * DY, lo = Math.round(0.63 / DY), hi = Math.round(1.5 / DY); let best = null;
  TRY.forEach((x, k) => { const F = O[k], low = Math.max(...F.slice(0, Math.round(0.56 / DY))), head = Math.max(...F.slice(hi, Math.round(1.85 / DY)));
    for (let a = 3; a <= 32; a++) { const T = Math.tan(a / 57.3); let H = -99; for (let b = lo; b < hi; b++) if (F[b] > -90) H = Math.max(H, F[b] + T * (at(b) - HIP)); if (H < Z1 - 0.8 || H < -90) continue;
      let n = 0, span = [9, 0]; for (let b = lo; b < hi; b++) if (F[b] > -90 && H - T * (at(b) - HIP) - F[b] < 0.05) { n += at(b) > 1 ? 1.3 : 1; span = [Math.min(span[0], b), b]; }
      const d = 0.2 + 0.62 * T, z = Math.max(H + BACK + d, low + 0.17), dd = z - H - BACK; if (dd > 0.62 || head > H - T * (1.68 - HIP) + 0.1) continue; // (his feet would be too far away; something in the way of his head)
      const q = n + (span[1] - span[0]) * 0.3 - Math.abs(a - 9) * 0.06 - Math.abs(Math.abs(x) - 0.85) * 1.2 - (dd - d) * 4; if (!best || q > best.q) best = { q, x, z, zf: H, hz: -dd, lean: -a, out: Math.max(R.z1, H) + 1.1 }; } });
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
