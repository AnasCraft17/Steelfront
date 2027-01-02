// Three main battle tanks of the workshop with shapes of their own: the T-72B3 (2016), the T-62 and the Leopard 2A4. Turrets (tur.type),
// gun mantlets and the fittings of their hulls (hull.cab). Metres, x left +, y up, z forward. Reached through ww2.js; Q: builder.js's tools
import * as THREE from 'three';
import { bar, bolts, dome, handle, hatch, turnY } from './ww2.js';
import { tagAer, whipGeo } from './aerial.js';
import { cageRun } from './cage.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, u) => a + (b - a) * u, UP = V(0, 1, 0);
export const isMbt = k => k === 't72' || k === 't62' || k === 'leo2';

// a round casting: cross-sections from the front to the rear; e, q: how full its profile is
function castSecs(R, Lf, Lr, H, e, q) {
  const h = r => H * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, r), e)), q), out = [];
  for (const t of [0.985, 0.93, 0.8, 0.6, 0.32, 0, -0.32, -0.6, -0.8, -0.93, -0.985]) { const c = Math.sqrt(1 - t * t), at = u => [R * c * u, h(Math.hypot(t, c * u))]; out.push([t > 0 ? t * Lf : -t * -Lr, [R * c, 0], at(0.86), at(0.5)]); }
  return out;
}
// the T-62's casting: a long rising front, steep sides and rear round a flat top
function t62Secs(R, Lf, Lr, H) {
  const q = 0.55, h = (t, x) => { const r = Math.min(1, Math.hypot(t, x)), c = r ? t / r : 0, e = c > 0 ? lerp(4.4, 1.75, c * c) : lerp(4.4, 5.4, c * c); return H * Math.pow(Math.max(0, 1 - Math.pow(r, e)), q); }, out = [];
  for (const t of [0.985, 0.93, 0.8, 0.6, 0.32, 0, -0.32, -0.6, -0.8, -0.93, -0.985]) { const c = Math.sqrt(1 - t * t), at = u => [R * c * u, h(t, c * u)]; out.push([t > 0 ? t * Lf : -t * -Lr, [R * c, 0], at(0.88), at(0.56)]); }
  return out;
}
export const MBT_T = {
  t62: { W: 2.56, Lf: 1.32, Lr: 1.3, H: 0.8, gun: 0.42, mw: 0.62, mh: 0.42, out: 0.34, cast: true, walk: true, mg: 'hat', rim: [0.33, 0.275, 0.12], cup: [0.45, -0.34, 0.36], hat: [-0.45, -0.28, 0.3], sgt: [0.36, 0.38, 0.12], sec: t62Secs(1.28, 1.32, 1.3, 0.8) },
  t72: { W: 2.7, Lf: 1.3, Lr: 1.35, H: 0.6, gun: 0.6, mw: 0.6, mh: 0.36, out: 0.42, cast: true, walk: true, petals: true, rim: [0.34, 0.28, 0.14], cup: [-0.5, -0.3, 0.4], hat: [0.5, -0.4, 0.3], sgt: [0.72, 0.13, 0.2], sec: castSecs(1.35, 1.3, 1.35, 0.6, 3.4, 0.6) },
  leo2: { W: 2.8, Lf: 1.62, Lr: 2.95, H: 0.83, gun: 0.43, mw: 0.78, mh: 0.5, out: 0.34, walk: true, mg: 'hat', rim: [0.33, 0.275, 0.09], cup: [-0.5, -0.42, 0.36], hat: [0.52, -0.42, 0.3], sgt: [-0.6, 0.72, 0.24],
    sec: [[1.62, [0.78, 0], [0.76, 0.36], [0.66, 0.65]], [0.98, [1.36, 0], [1.34, 0.42], [1.06, 0.72]], [0.12, [1.4, 0], [1.38, 0.45], [1.1, 0.83]], [-1.0, [1.4, 0], [1.38, 0.45], [1.12, 0.83]], [-1.75, [1.36, 0.15], [1.34, 0.45], [1.12, 0.82]], [-2.4, [1.27, 0.17], [1.26, 0.45], [1.08, 0.79]], [-2.95, [0.9, 0.18], [0.89, 0.45], [0.8, 0.75]]] },
};

const tube = (Q, pts, r, col, n = 20) => Q.paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 7), col);
const shade = (Q, k) => Q.PAINT.map(v => v * k), GLOW = [0.62, 0.6, 0.52], FILTER = [0.1, 0.03, 0.04];
const lathe = (Q, pts, x, y, z, sx, sy, col) => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(Math.max(a, 1e-4), b)), 26); g.rotateX(Math.PI / 2); g.scale(sx, sy, 1); g.translate(x, y, z); return Q.paint(g, col); };
// a round lamp facing forward (or back) on a stalk
const lamp = (Q, o, x, y, z, r, glass = GLOW, stalk = 0.1) => o.push(lathe(Q, [[r * 0.45, -r * 0.9], [r * 0.85, -r * 0.55], [r, 0], [r, r * 0.35], [r * 0.9, r * 0.35]], x, y, z, 1, 1, Q.PAINT), Q.cylZ(r * 0.9, 0.012, x, y, z + r * 0.28, glass, 22), Q.cylY(0.022, stalk + r * 0.5, x, y - r - stalk / 2 + r * 0.25, z - r * 0.2, Q.METAL, 8));
// a prism between two outlines of the same length (each: points in order); it closes both ends
function prism(Q, A, B, col) {
  const pos = [], c = [...A, ...B].reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(A.length + B.length), tri = (a, b, d) => { const n = b.clone().sub(a).cross(d.clone().sub(a)), m = a.clone().add(b).add(d).divideScalar(3).sub(c); pos.push(...(n.dot(m) >= 0 ? [a, b, d] : [a, d, b]).flatMap(p => [p.x, p.y, p.z])); };
  for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; tri(A[i], A[j], B[j]); tri(A[i], B[j], B[i]); } for (const P of [A, B]) for (let i = 1; i + 1 < P.length; i++) tri(P[0], P[i], P[i + 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return Q.paint(g, col);
}
// an outline in the plane of (length along u, height), pushed w wide along x: gussets, boxes with sloping ends
const slab = (Q, P, x0, x1, col) => prism(Q, P.map(([z, y]) => V(x0, y, z)), P.map(([z, y]) => V(x1, y, z)), col);
// a stowage bin with a lid's lip, hasps and hinges on side s
const bin = (Q, o, x, y, z, w, h, l, s, n = 2) => { o.push(Q.boxM(w, h - 0.03, l, x, y + (h - 0.03) / 2, z, Q.PAINT), Q.boxM(w + 0.018, 0.035, l + 0.018, x, y + h - 0.02, z, shade(Q, 1.04))); for (let i = 0; i < n; i++) o.push(Q.boxM(0.018, 0.09, 0.05, x + s * (w / 2 + 0.008), y + h - 0.075, z + ((i + 0.5) / n - 0.5) * l * 0.9, Q.METAL)); };
const louvres = (Q, o, x, y, z, w, l, n) => { o.push(Q.boxM(w, 0.02, l, x, y + 0.01, z, Q.DARK), Q.boxM(0.03, 0.05, l + 0.03, x - w / 2, y + 0.02, z, Q.PAINT), Q.boxM(0.03, 0.05, l + 0.03, x + w / 2, y + 0.02, z, Q.PAINT)); for (const q of [-1, 1]) o.push(Q.boxM(w + 0.03, 0.05, 0.03, x, y + 0.02, z + q * l / 2, Q.PAINT)); for (let i = 0; i < n; i++) o.push(Q.boxM(w - 0.02, 0.012, l / n * 0.8, x, y + 0.035, z + l * ((i + 0.5) / n - 0.5), shade(Q, 0.85), 0, 0.55)); };
// a frame of four bars lying on a deck
const frame = (Q, o, x, y, z, w, l, t = 0.03, h = 0.03) => { for (const q of [-1, 1]) o.push(Q.boxM(t, h, l, x + q * (w - t) / 2, y + h / 2, z, Q.PAINT), Q.boxM(w, h, t, x, y + h / 2, z + q * (l - t) / 2, Q.PAINT)); };
// a grille of thin slats along the vehicle in a frame, n x m fields
const grid = (Q, o, x, y, z, w, l, n, m) => { o.push(Q.boxM(w, 0.02, l, x, y + 0.012, z, [0.02, 0.02, 0.02])); frame(Q, o, x, y, z, w, l, 0.035, 0.045); for (let i = 1; i < n; i++) o.push(Q.boxM(0.022, 0.04, l, x + w * (i / n - 0.5), y + 0.022, z, Q.PAINT)); for (let i = 1; i < m; i++) o.push(Q.boxM(w, 0.04, 0.022, x, y + 0.022, z + l * (i / m - 0.5), Q.PAINT)); const k = Math.round(w / 0.055); for (let i = 1; i < k; i++) o.push(Q.boxM(0.011, 0.02, l - 0.04, x + w * (i / k - 0.5), y + 0.028, z, shade(Q, 0.62))); };
// a box strapped down on a fender: two rails along it, straps across
const strapped = (Q, o, x, y, z, w, l, h = 0.05) => { o.push(Q.boxM(w * 0.62, h, l, x, y + h / 2, z, shade(Q, 1.03))); for (const q of [-1, 1]) o.push(Q.cylZ(0.014, l + 0.06, x + q * w * 0.4, y + h * 0.8, z, Q.PAINT, 7)); for (const q of [-0.36, 0, 0.36]) o.push(Q.boxM(w * 0.9, 0.014, 0.03, x, y + h + 0.006, z + q * l, Q.METAL)); };
const mast = (Q, o, x, y, z, h) => o.push(Q.cylY(0.035, 0.12, x, y + 0.05, z, Q.PAINT, 12), ...tagAer([Q.cylY(0.018, 0.12, x, y + 0.16, z, Q.DARK, 8), Q.paint(whipGeo(0.008, h, x, y + 0.2, z), Q.DARK)]));
const tow = (Q, o, x, y, z, d) => { o.push(Q.boxM(0.05, 0.14, 0.12, x, y, z + d * 0.04, Q.PAINT), Q.boxM(0.05, 0.05, 0.1, x, y - 0.05, z + d * 0.12, Q.METAL), Q.boxM(0.05, 0.11, 0.04, x, y - 0.01, z + d * 0.16, Q.METAL)); };
const cupola = (Q, o, c, n, r, h) => { for (let i = 0; i < n; i++) { const a = n > 6 ? i / n * Math.PI * 2 : -1.3 + i * 2.6 / (n - 1); if (n > 6 && Math.cos(a) < -0.85) continue; const sx = Math.sin(a), cz = Math.cos(a); o.push(Q.boxM(0.15, h, 0.07, c.x + sx * r, c.y + h / 2 - 0.01, c.z + cz * r, Q.PAINT, a), Q.boxM(0.115, h * 0.5, 0.012, c.x + sx * (r + 0.036), c.y + h * 0.55, c.z + cz * (r + 0.036), Q.GLASS, a)); } };

// ---- turrets. wall(a, y): the armour at bearing a (0 = ahead, + = left) and height y over the ring -> { c, n }
// a driver's mirror: foot with two screws, bent tube, ball joint and clamp, a rounded housing with its rim, the glass looking back
function rearView(Q, o, s, f) {
  const at = (x, y, z = 0) => V(f.x + s * x, f.y + y, f.z + z); o.push(Q.boxM(0.07, 0.014, 0.1, f.x, f.y + 0.006, f.z, Q.PAINT), Q.cylY(0.02, 0.05, f.x, f.y + 0.03, f.z, Q.METAL, 10)); for (const q of [-0.035, 0.035]) o.push(Q.cylY(0.009, 0.012, f.x + s * 0.02, f.y + 0.018, f.z + q, Q.METAL, 6));
  o.push(tube(Q, [at(0, 0.03), at(0.005, 0.2), at(0.03, 0.33), at(0.1, 0.4, -0.01), at(0.155, 0.41, -0.015)], 0.0095, Q.DARK, 20)); o.push(Q.cylX(0.016, 0.035, f.x + s * 0.15, f.y + 0.41, f.z - 0.015, Q.METAL, 10));
  const c = at(0.215, 0.43, -0.045), yaw = s * 0.16, turn = g => { g.rotateX(0.05); g.rotateY(yaw); g.translate(c.x, c.y, c.z); return g; }, W = 0.078, H = 0.118, R = 0.03, rr = (w, h, r, z) => { const P = []; for (const [x, y, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 4; i++) { const a = (a0 + i / 4) * Math.PI / 2; P.push(V(x * (w - r) + Math.cos(a) * r, y * (h - r) + Math.sin(a) * r, z)); } return P; };
  const L = [[W - 0.03, H - 0.035, 0.028, 0.04], [W - 0.008, H - 0.01, R, 0.024], [W, H, R, 0], [W, H, R, -0.016]].map(q => rr(q[0], q[1], Math.min(q[2], R), q[3])); for (let i = 0; i < 3; i++) o.push(turn(prism(Q, L[i], L[i + 1], Q.DARK))); // housing, domed in front
  o.push(turn(prism(Q, rr(W - 0.009, H - 0.009, 0.024, -0.014), rr(W - 0.009, H - 0.009, 0.024, -0.0185), [0.5, 0.56, 0.6])));
}
export function mbtTurret(Q, tu, O, { ty0, tz, hat, sgt, cup, roof, wall, era, rk, kz, smoke, mg }) {
  const aerial = (...a) => rk || mast(...a); // (no aerials under a rocket launcher)
  const o = [], H = tu.H, kx = tu.W / O.W, top = (x, z) => { const y = roof(x, z); return y === null ? ty0 + H * 0.8 : y; };
  // a plate lying on the roof as it slopes there, turned by yaw
  const pad = (x, z, w, l, t, yaw = 0, col = Q.PAINT, up = 0) => { const e = 0.08, y = top(x, z), n = V(top(x - e, z) - top(x + e, z), 2 * e, top(x, z - e) - top(x, z + e)).normalize(); o.push(Q.orientedBox(w, l, t, V(x, y, z).addScaledVector(n, up), n, col, V(Math.sin(yaw), 0, Math.cos(yaw)))); return { y, n }; };
  const rim = (c, r, n, y = 0) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; o.push(Q.cylY(0.016, 0.02, c.x + Math.sin(a) * r, c.y + y, c.z + Math.cos(a) * r, Q.METAL, 6)); } }; // bolts round a hatch
  if (tu.type === 't62') {
    hatch(Q, o, hat.x, hat.y + 0.05, hat.z, 0.29, 0); o.push(turnY(Q, [[0.36, -0.1], [0.36, 0.05], [0.33, 0.07], [0.3, 0.07]], hat.x, hat.y, hat.z, Q.PAINT, 28), turnY(Q, [[0.45, -0.12], [0.45, 0.0], [0.41, 0.018], [0.35, 0.018]], hat.x, hat.y, hat.z, Q.PAINT, 30), turnY(Q, [[0.45, -0.12], [0.45, 0.0], [0.41, 0.018], [0.33, 0.018]], cup.x, cup.y, cup.z, Q.PAINT, 30)); rim(hat, 0.41, 20, 0.022); rim(cup, 0.42, 20, 0.022); // the loader's turning hatch ring, which carries the machine gun
    cupola(Q, o, cup, 5, 0.36, 0.12); { const x = cup.x + 0.02, z = cup.z + 0.36, y = cup.y + 0.33; lamp(Q, o, x, y, z, 0.13, FILTER, 0.12); } // the commander's searchlight
    dome(Q, o, sgt.x, sgt.y, sgt.z, 0.1, 0.07); o.push(Q.boxM(0.1, 0.05, 0.03, sgt.x, sgt.y + 0.09, sgt.z + 0.09, Q.GLASS));
    { const z = tz + kz(-0.88), y = top(0, z); o.push(turnY(Q, [[0.17, -0.06], [0.17, 0.05], [0.13, 0.1], [0.05, 0.12], [0, 0.12]], 0, y, z, Q.PAINT, 22)); // ventilator, the port for spent cases behind it
      const w = wall(Math.PI, H * 0.45); if (w) o.push(Q.orientedBox(0.36, 0.26, 0.05, w.c, w.n, Q.PAINT), Q.orientedBox(0.3, 0.2, 0.07, w.c, w.n, shade(Q, 0.94)), Q.orientedBox(0.34, 0.03, 0.1, w.c.clone().add(V(0, 0.13, 0.03)), w.n, Q.METAL)); }
    if (era === 'none') for (const s of [1, -1]) for (const [a0, a1, y] of [[0.72, 1.6, 0.5], [1.72, 2.62, 0.5]]) { // grab rails round the casting
      const P = []; for (let i = 0; i <= 10; i++) { const w = wall(s * lerp(a0, a1, i / 10), H * y); if (w) P.push(w.c.addScaledVector(w.n, i && i < 10 ? 0.075 : 0)); } if (P.length > 3) o.push(tube(Q, P, 0.013, Q.PAINT, 24)); }
    for (const s of [1, -1]) for (const a of [0.62, 2.4]) { const w = wall(s * a, H * 0.7); if (w) o.push(Q.orientedBox(0.05, 0.1, 0.09, w.c, w.n, Q.PAINT)); }
    { const z = tz + kz(-0.72), x = 0.42 * kx; aerial(Q, o, x, top(x, z), z, 1.9); }
    { const w = wall(-0.44, H * 0.42); if (w) o.push(Q.orientedBox(0.13, 0.15, 0.09, w.c, w.n, Q.PAINT), Q.orientedBox(0.03, 0.03, 0.2, w.c, w.n, Q.METAL)); } // the infrared lamp's junction box
    { const z = tz + kz(-0.98), x = 0.4 * kx; pad(x, z, 0.24, 0.24, 0.05); const z2 = tz + kz(0.2), x2 = 0.14 * kx; pad(x2, z2, 0.1, 0.24, 0.05); pad(-0.02 * kx, tz + kz(-0.02), 0.14, 0.14, 0.05); }
    return o;
  }
  if (tu.type === 't72') {
    // commander's turning cupola on the right, with periscopes; the gunner's hatch on the left; sights
    o.push(turnY(Q, [[0.47, -0.12], [0.47, 0.03], [0.42, 0.07], [0.33, 0.07]], cup.x, cup.y, cup.z, Q.PAINT, 30)); cupola(Q, o, { x: cup.x, y: cup.y + 0.03, z: cup.z }, 5, 0.38, 0.11); lamp(Q, o, cup.x + 0.02, cup.y + 0.27, cup.z + 0.4, 0.075, FILTER, 0.08);
    hatch(Q, o, hat.x, hat.y + 0.04, hat.z, 0.29, 0); o.push(turnY(Q, [[0.36, -0.1], [0.36, 0.045], [0.3, 0.045]], hat.x, hat.y, hat.z, Q.PAINT, 28));
    { const { x, y, z } = sgt; o.push(Q.boxM(0.34, 0.4, 0.42, x, y - 0.03, z, Q.PAINT), Q.boxM(0.38, 0.025, 0.5, x, y + 0.18, z + 0.03, shade(Q, 1.04)), Q.boxM(0.26, 0.15, 0.02, x, y + 0.08, z + 0.212, Q.GLASS), Q.boxM(0.02, 0.17, 0.05, x + 0.04, y + 0.08, z + 0.22, Q.PAINT)); for (const q of [-1, 1]) o.push(Q.boxM(0.025, 0.2, 0.1, x + q * 0.175, y + 0.07, z + 0.23, Q.PAINT)); } // Sosna-U in its armoured box
    { const x = 0.24 * kx, z = tz + kz(0.62), y = top(x, z); o.push(Q.boxM(0.2, 0.17, 0.26, x, y + 0.06, z, Q.PAINT), Q.boxM(0.14, 0.08, 0.02, x, y + 0.08, z + 0.135, Q.GLASS)); } // the old gunner's sight
    { const x = -0.12 * kx, z = tz + kz(-0.72), y = top(x, z); o.push(Q.cylY(0.028, 0.62, x, y + 0.3, z, Q.PAINT, 10), Q.cylY(0.045, 0.12, x, y + 0.63, z, Q.DARK, 12), Q.boxM(0.14, 0.1, 0.14, x, y + 0.03, z, Q.PAINT)); aerial(Q, o, 0.62 * kx, top(0.62 * kx, tz + kz(-0.8)), tz + kz(-0.8), 1.7); } // wind sensor
    // Kontakt-1 blocks in rows on the roof, plates behind the wedges, small pads turned with the front
    for (const [z, x0, n] of [[0.42, -0.36, 5], [0.13, -0.05, 3], [-0.14, 0.05, 1], [-1.0, -0.18, 3]]) for (let i = 0; i < n; i++) pad((x0 + i * 0.145) * kx, tz + kz(z), 0.135, 0.25, 0.09, 0, shade(Q, i % 2 ? 0.96 : 1.03), 0.03);
    for (const s of [1, -1]) { for (const [x, z, w, l] of [[0.52, 0.72, 0.3, 0.3], [0.76, 0.55, 0.3, 0.3], [0.96, 0.32, 0.28, 0.26]]) { if (s > 0 && x > 0.9) continue; pad(s * x * kx, tz + kz(z), w, l, 0.035, s * Math.atan2(x, z), shade(Q, 1.02), 0.02); }
      for (const [x, z] of s < 0 ? [[0.4, 0.46], [0.6, 0.3], [0.86, 0.12]] : [[0.88, -0.62], [0.72, -0.78]]) pad(s * x * kx, tz + kz(z), 0.13, 0.27, 0.06, s * (Math.atan2(x, Math.abs(z)) + (z < 0 ? 0.9 : 0.75)), shade(Q, 0.97), 0.02); }
    // boxes along both sides, running inwards to the rear, with the white number
    const R = tu.W / 2 / 1.35, y0 = ty0 + H * 0.12, h = H * 0.72, yh = y0 + h; for (const s of [1, -1]) {
      const n = s < 0 ? 5 : 4, A = s < 0 ? [1.66, 0.13] : [1.62, -0.2], B = s < 0 ? [0.97, -1.12] : [0.99, -1.14], P = u => V(s * lerp(A[0], B[0], u) * R, 0, tz + kz(lerp(A[1], B[1], u))), d = P(1).sub(P(0)), len = d.length(); d.normalize(); const out = V(-d.z * s, 0, d.x * s); if (out.x * s < 0) out.negate(); const at = (u, q, y) => P(u).addScaledVector(out, q).setY(y);
      for (let i = 0; i < n; i++) { const a = (i + 0.012) / n, b = (i + 0.988) / n, F = u => [at(u, 0, y0 + 0.03), at(u, 0, yh), at(u, -0.05, yh + 0.025), at(u, -0.3, yh + 0.025), at(u, -0.3, y0), at(u, -0.03, y0)]; o.push(prism(Q, F(a), F(b), shade(Q, i % 2 ? 0.97 : 1.03)));
        for (const q of [0.12, 0.88]) for (const v of [0.12, 0.88]) o.push(Q.orientedBox(0.026, 0.026, 0.012, at(lerp(a, b, q), 0.004, lerp(y0, yh, v)), out, Q.METAL)); }
      for (const u of [0.25, 0.8]) o.push(bar(Q, at(u, -0.28, y0 - 0.02), at(u, -0.62, y0 - 0.02), 0.03, Q.METAL));
      for (const y of [yh - 0.04, y0 + 0.08]) o.push(bar(Q, at(0.98, -0.1, y), V(s * 0.5 * R, y, tz - tu.Lr * 1.12 - 0.4), 0.02, Q.PAINT)); } // pipes back to the cage
    // eight smoke launchers standing behind the left wedges
    if (smoke) { for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const x = (1.27 + i * 0.1) * R, z = tz + kz(0.2 - r * 0.13), y = yh + 0.02 - i * 0.025, g = -0.16 - i * 0.03; o.push(Q.cylY(0.043, 0.3, x, y, z, Q.PAINT, 12), Q.cylY(0.047, 0.03, x, y + 0.07, z, shade(Q, 0.85), 12), turnY(Q, [[0.043, 0], [0.036, 0.025], [0, 0.04]], x, y + 0.15, z, shade(Q, 0.8), 12)); } o.push(Q.boxM(0.44 * R, 0.05, 0.27, 1.4 * R, yh - 0.13, tz + kz(0.135), Q.METAL), Q.boxM(0.3, 0.04, 0.06, 1.12 * R, yh - 0.14, tz + kz(0.135), Q.METAL)); }
    // the commander's tall shield with its window, a slot for the machine gun
    if (mg) { const z = mg.z + 0.3, y = cup.y + 0.03, w = 0.25, S = [[-w, 0], [-w, 0.5], [-w * 0.72, 0.68], [w * 0.72, 0.68], [w, 0.5], [w, 0]], gy = mg.y + 0.02 - y; // the window lies over the gun's tube
      const strip = (L, z1 = z) => o.push(prism(Q, L.map(([a, b]) => V(cup.x + a, y + b, z1 - b * 0.1)), L.map(([a, b]) => V(cup.x + a, y + b, z1 + 0.022 - b * 0.1)), Q.PAINT)), g1 = gy + 0.06, w0 = gy + 0.1, w1 = Math.min(0.62, w0 + 0.14);
      strip([[-w, 0.02], [-w, g1], [-0.055, g1], [-0.055, 0.02]]); strip([[w, 0.02], [w, g1], [0.055, g1], [0.055, 0.02]]); strip([[-w, g1], [-w, w0], [w, w0], [w, g1]]); strip([[-w, w0], [-w, 0.5], [-w * 0.86, w1], [-0.12, w1], [-0.12, w0]]); strip([[w, w0], [w, 0.5], [w * 0.86, w1], [0.12, w1], [0.12, w0]]); strip([[-w * 0.86, w1], [-w * 0.72, w1 + 0.07], [w * 0.72, w1 + 0.07], [w * 0.86, w1]]);
      const ym = (w0 + w1) / 2; for (const [a, b, c, d] of [[0, w0, 0.26, 0.018], [0, w1, 0.26, 0.018], [-0.12, ym, 0.018, w1 - w0], [0.12, ym, 0.018, w1 - w0]]) o.push(Q.boxM(c, d, 0.045, cup.x + a, y + b, z + 0.01 - b * 0.1, shade(Q, 0.85)));
      for (const q of [-1, 1]) o.push(slab(Q, [[z + 0.01, y], [z + 0.01, y + 0.42], [z - 0.12, y + 0.36], [z - 0.16, y]], cup.x + q * w - 0.008, cup.x + q * w + 0.008, Q.PAINT), bar(Q, V(cup.x + q * 0.2, y + 0.04, z), V(cup.x + q * 0.2, y + 0.0, z - 0.4), 0.018, Q.METAL)); }
    return o;
  }
  // Leopard 2A4: the EMES 15's box let into the front of the roof, the panoramic sight, hatches, launchers, baskets, door
  const side = (z, y, s) => { const w = wall(null, y, s, z); if (w && Q.amap) w.c.x += s * 0.52 * Q.amap; return w; }; if (Q.amap) amapTurret(Q, o, { H, kx, kz, tz, ty0 });
  { const { x, y } = sgt, w = 0.62 * kx, zf = tz + kz(1.33); o.push(Q.boxM(w, 0.13, 0.84, x, y + 0.02, zf - 0.42, Q.PAINT), Q.boxM(w + 0.02, 0.02, 0.86, x, y + 0.09, zf - 0.42, shade(Q, 1.04)));
    o.push(slab(Q, [[zf + 0.01, y + 0.06], [zf + 0.13, y - 0.24], [zf - 0.05, y - 0.24], [zf - 0.05, y + 0.06]], x - w * 0.4, x + w * 0.4, Q.DARK), Q.boxM(w * 0.62, 0.19, 0.02, x - w * 0.03, y - 0.1, zf + 0.09, Q.GLASS)); for (const s of [-1, 1]) o.push(slab(Q, [[zf + 0.03, y + 0.08], [zf + 0.2, y - 0.27], [zf - 0.05, y - 0.27], [zf - 0.05, y + 0.08]], x + s * w * 0.42, x + s * w * 0.5, Q.PAINT)); o.push(Q.boxM(w, 0.03, 0.14, x, y - 0.26, zf + 0.12, Q.PAINT)); }
  { const x = -0.8 * kx, z = tz + kz(0.16), y = top(x, z); o.push(Q.cylY(0.16, 0.1, x, y + 0.04, z, Q.PAINT, 26), Q.cylY(0.125, 0.2, x, y + 0.18, z, Q.PAINT, 26), turnY(Q, [[0.13, 0], [0.12, 0.05], [0.07, 0.08], [0, 0.085]], x, y + 0.28, z, Q.PAINT, 24), Q.boxM(0.13, 0.11, 0.03, x, y + 0.2, z + 0.115, Q.GLASS)); } // PERI R17
  for (const c of [cup, hat]) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.26; if (c === cup) continue; o.push(Q.boxM(0.05, 0.035, 0.17, c.x + Math.sin(a) * 0.12, c.y + 0.1, c.z + Math.cos(a) * 0.12, Q.PAINT, a)); }
  cupola(Q, o, cup, 7, 0.37, 0.08); hatch(Q, o, hat.x, hat.y + 0.03, hat.z, 0.29, 0); o.push(turnY(Q, [[0.37, -0.04], [0.37, 0.04], [0.31, 0.04]], hat.x, hat.y, hat.z, Q.PAINT, 28), Q.boxM(0.16, 0.08, 0.08, hat.x, hat.y + 0.04, hat.z + 0.42, Q.PAINT), Q.boxM(0.12, 0.04, 0.012, hat.x, hat.y + 0.05, hat.z + 0.462, Q.GLASS));
  { const x = -0.12 * kx, z = tz + kz(0.95), y = top(x, z); o.push(Q.boxM(0.16, 0.12, 0.3, x + 0.35, y + 0.05, z, Q.PAINT), Q.boxM(0.1, 0.05, 0.02, x + 0.35, y + 0.06, z + 0.155, Q.GLASS)); } // the auxiliary sight's cover
  { const y = top(0, tz + kz(-1.4)); for (const [x, z, w, l] of [[0.55, -1.62, 0.86, 1.05], [-0.62, -1.58, 0.72, 1.1], [0, -2.52, 1.3, 0.62]]) o.push(Q.boxM(w * kx, 0.025, l, x * kx, y + 0.012, tz + kz(z), shade(Q, 1.03))); for (const [x0, w, z0, l] of [[0.55, 0.86, -1.62, 1.05], [-0.62, 0.72, -1.58, 1.1]]) for (let i = 0; i <= 5; i++) for (const q of [-1, 1]) for (const [a, b] of [[q * w * 0.47, (i / 5 - 0.5) * l * 0.92], [(i / 5 - 0.5) * w * 0.92, q * l * 0.47]]) { const X = (x0 + a) * kx, Z = tz + kz(z0 + b); o.push(Q.boxM(0.02, 0.012, 0.02, X, y + 0.027, Z, Q.METAL)); }
    for (const s of [1, -1]) o.push(Q.cylY(0.07, 0.03, s * 0.62 * kx, y + 0.025, tz + kz(-2.05), Q.PAINT, 16)); // panels over the ammunition
    for (const s of [1, -1]) for (const z of [0.9, -2.5]) { const X = s * (z > 0 ? 0.88 : 0.72) * kx, Z = tz + kz(z); o.push(Q.boxM(0.04, 0.1, 0.12, X, top(X, Z) + 0.03, Z, Q.PAINT)); } }
  for (const s of [1, -1]) {
    if (smoke) for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const w = side(tz + kz(-0.98 - i * 0.27 - r * 0.56), H * (0.36 + r * 0.29), s); if (!w) continue; // eight launchers a side, in two rows, turned outwards and up
      const d = w.n.clone().setY(0).normalize().multiplyScalar(0.75).add(V(0, 0.5, 0.45)).normalize(), g = new THREE.CylinderGeometry(0.048, 0.044, 0.25, 12); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)); const c = w.c.clone().addScaledVector(d, 0.1); g.translate(c.x, c.y, c.z); o.push(Q.paint(g, Q.PAINT)); const g2 = new THREE.CylinderGeometry(0.038, 0.038, 0.01, 12); g2.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)); const e = w.c.clone().addScaledVector(d, 0.226); g2.translate(e.x, e.y, e.z); o.push(Q.paint(g2, Q.DARK)); }
    if (!Q.amap) for (const [z0, z1, y] of [[0.05, -0.75, 0.5]]) { const a = side(tz + kz(z0), H * y, s), b = side(tz + kz(z1), H * y, s); if (a && b) handle(Q, o, a.c, b.c, a.n, 0.07); }
    { const w = side(tz + kz(0.95), H * 0.62, s); if (w && !Q.amap) o.push(Q.orientedBox(0.05, 0.12, 0.1, w.c, w.n, Q.PAINT)); }
  }
  { const w = side(tz + kz(-0.72), H * 0.36, 1); if (w && era === 'none' && !Q.amap) o.push(Q.orientedBox(0.5, 0.34, 0.03, w.c, w.n, Q.PAINT), Q.orientedBox(0.44, 0.28, 0.05, w.c, w.n, shade(Q, 1.03))); } // the loader's ammunition port
  { const z = tz - tu.Lr, y0 = ty0 + H * 0.24, W = tu.W * 0.28, h = H * 0.6; for (const s of [1, -1]) { const x0 = s * 0.08, x1 = s * W * 1.02; // two baskets on the back plate
      for (const y of [0, 0.33, 0.66, 1]) o.push(bar(Q, V(x0, y0 + h * y, z - 0.3), V(x1, y0 + h * y, z - 0.3), 0.011, Q.PAINT), bar(Q, V(x1, y0 + h * y, z - 0.3), V(x1, y0 + h * y, z + 0.02), 0.011, Q.PAINT), bar(Q, V(x0, y0 + h * y, z - 0.3), V(x0, y0 + h * y, z + 0.02), 0.011, Q.PAINT));
      for (let i = 0; i <= 5; i++) { const x = lerp(x0, x1, i / 5); o.push(bar(Q, V(x, y0, z - 0.3), V(x, y0 + h, z - 0.3), 0.009, Q.PAINT), bar(Q, V(x, y0, z - 0.3), V(x, y0, z + 0.02), 0.009, Q.PAINT)); } o.push(Q.boxM(Math.abs(x1 - x0) * 0.86, h * 0.42, 0.2, (x0 + x1) / 2, y0 + h * 0.22, z - 0.16, Q.CAN)); } }
  for (const s of [1, -1]) { const x = s * 0.72 * kx, z = tz + kz(-2.55); aerial(Q, o, x, top(x, z), z, 1.9); } { const x = 0, z = tz + kz(-2.78), y = top(x, z); o.push(Q.cylY(0.022, 0.5, x, y + 0.24, z, Q.PAINT, 8), Q.cylY(0.04, 0.1, x, y + 0.52, z, Q.DARK, 10)); }
  return o;
}
// ---- the Leopard 2RI's composite armour (Q.amap): thick modules outside the old plates
// the turret's modules: tall, nearly upright blocks level with the roof, set in below. Plan points A (at the wall), C (at the roof's edge) and B (out in front)
function amapTurret(Q, o, { H, kx, kz, tz, ty0 }) {
  Q.amapTris = []; const D = Q.amap / 0.25, at = (x, y, z) => V(x * kx, ty0 + y * H, tz + kz(z)), lid = z => z > 1.5 ? 0.845 : z > 0.4 ? lerp(0.97, 0.845, (z - 0.4) / 1.1) : 0.97;
  const block = (s, A, C, B, cap) => { const ring = (L, y, q) => [...L, ...B.map(([x, z], i) => [L[i][0] + (x - L[i][0]) * q * D, L[i][1] + (z - L[i][1]) * q * D]).reverse()].map(([x, z]) => { const top = cap || lid(z); return at(s * x, y < 0 ? top + y : y, z); }); return [ring(A, 0.03, 0.5), ring(A, 0.27, 1), ring(C, -0.1, 0.985), ring(C, -1e-4, 0.84)]; };
  for (const s of [1, -1]) {
    const inner = s > 0 ? [[[[0.47, 1.58], [0.8, 1.56], [1.06, 1.3]], [[0.47, 1.5], [0.72, 1.45], [0.84, 1.2]], [[0.49, 2.24], [1.0, 2.14], [1.5, 1.72]]]]
      : [[[[0.47, 1.58], [0.86, 1.52]], [[0.47, 1.58], [0.86, 1.52]], [[0.49, 2.26], [0.95, 2.18]], 0.5], [[[0.88, 1.5], [1.06, 1.3]], [[0.88, 1.2], [0.9, 1.1]], [[0.97, 2.17], [1.5, 1.72]]]]; // (on the right a low block, the gunner's sight looks over it)
    const L = [...inner, [[[1.08, 1.28], [1.36, 0.96], [1.38, 0.5]], [[0.86, 1.18], [1.04, 0.9], [1.08, 0.5]], [[1.52, 1.7], [1.74, 1.2], [1.74, 0.5]]], [[[1.38, 0.48], [1.4, -0.2]], [[1.08, 0.48], [1.1, -0.2]], [[1.74, 0.48], [1.74, -0.2]]], [[[1.4, -0.22], [1.4, -0.92]], [[1.1, -0.22], [1.1, -0.92]], [[1.74, -0.22], [1.72, -0.92]]]], last = L.length - 1;
    L.forEach((m, i) => { const [A, C, B, cap] = m, R = block(s, A, C, B, cap), n = A.length, N = R[0].length, col = shade(Q, i % 2 ? 0.98 : 1.02); for (let k = 0; k < 3; k++) o.push(prism(Q, R[k], R[k + 1], col));
      // what it stops (builder.js): the same faces, without the gap to the next module
      const nx = L[i + 1], join = k => nx && !cap ? [...m[k].slice(0, -1), nx[k][0]] : m[k], S = block(s, join(0), join(1), join(2), cap), mid = S[1].concat(S[2]).reduce((a, p) => a.add(p), V(0, 0, 0)).divideScalar(2 * N), tri = (a, b, c) => { const w = b.clone().sub(a).cross(c.clone().sub(a)), area = w.length() / 2; if (area < 1e-5) return; w.normalize(); const out = w.dot(a.clone().add(b).add(c).divideScalar(3).sub(mid)) >= 0; Q.amapTris.push({ a: a.clone(), b: (out ? b : c).clone(), c: (out ? c : b).clone(), n: out ? w : w.negate(), key: 'amap', area }); };
      for (let e = n - (i === last ? 1 : 0); e < N - (i && !(s < 0 && i === 1) ? 1 : 0); e++) { const f = (e + 1) % N; for (let k = 0; k < 3; k++) { tri(S[k][e], S[k][f], S[k + 1][f]); tri(S[k][e], S[k + 1][f], S[k + 1][e]); } }
      for (let e = n; e < N - 1; e++) { const face = [R[1][e], R[1][e + 1], R[2][e + 1], R[2][e]], w = face[1].clone().sub(face[0]).cross(face[3].clone().sub(face[0])).normalize(); if (w.x * s + w.z < 0) w.negate(); if (face[0].distanceTo(face[1]) < 0.3) continue;
        for (const u of [0.12, 0.88]) for (const v of [0.12, 0.88]) { const p = face[0].clone().lerp(face[1], u).lerp(face[3].clone().lerp(face[2], u), v); o.push(Q.orientedBox(0.035, 0.035, 0.016, p, w, Q.METAL)); } // screws
        if (i === last && Q.indo) { const c = face.reduce((a, p) => a.add(p), V(0, 0, 0)).divideScalar(4), up = face[3].clone().sub(face[0]).normalize(); for (const [d, k] of [[1, [0.55, 0.02, 0.02]], [-1, [0.82, 0.82, 0.8]]]) o.push(Q.orientedBox(0.3, 0.1, 0.012, c.clone().addScaledVector(up, d * 0.05).addScaledVector(w, 0.004), w, k)); } } // the flag
      if (!cap) { const p = R[3].reduce((a, q) => a.add(q), V(0, 0, 0)).divideScalar(N); o.push(Q.cylY(0.022, 0.05, p.x, p.y + 0.012, p.z, Q.METAL, 8)); } }); // lifting eye
    o.push(slab(Q, [[tz + kz(-0.95), ty0 + H * 0.22], [tz + kz(-1.72), ty0 + H * 0.24], [tz + kz(-1.72), ty0 + H * 0.56], [tz + kz(-0.95), ty0 + H * 0.56]], s * 1.33 * kx, s * 1.5 * kx, Q.PAINT)); }
}
// the angular block over the gun's armour, tipping with it: a long flat top, both cheeks drawn in towards the tube
function amapMant(Q, o, { gx, gy, z, L, mw, mh, ring, hull }) {
  const D = Q.amap / 0.25, e = z + L * 0.5 + 0.34 * D; hull([ring(z - 0.28, mw * 1.08, mh * 1.3, 0.03, 0.03), ring(z + 0.1, mw * 1.08, mh * 1.3, 0.03, 0.03), ring(e - 0.1, mw * 0.78, mh * 1.16, 0.06, 0.06), ring(e, mw * 0.66, mh * 0.98, 0.1, 0.05)]);
  o.push(Q.cylZ(mh * 0.37, 0.06, gx, gy, e + 0.005, Q.DARK, 24), Q.cylZ(mh * 0.34, 0.16, gx, gy, e + 0.03, Q.PAINT, 24)); // the tube's opening and collar
  o.push(Q.cylZ(0.055, 0.14, gx + mw * 0.3, gy + mh * 0.34, e - 0.05, Q.PAINT, 14), Q.cylZ(0.036, 0.146, gx + mw * 0.3, gy + mh * 0.34, e - 0.045, Q.DARK, 12)); // coaxial gun
}
function amapSides(Q, o, { E, W, yt, yb, y0, zN, zfT, zR0, on, top, front }) {
  const X = Math.max(E, W / 2) + 0.02, T = Q.amap, n = 4, l = Math.min(0.88, (zN - zR0) * 0.13), zb = zN + 0.06, za = zb - n * l, zm = zN - 0.05, sl = z => { const p = on(W * 0.42, z) || on(W * 0.3, z); return p ? p.y : top(z); }, k = (sl(zm - 0.3) - sl(zm)) / 0.3, yT = z => (z > zm ? sl(zm) - (z - zm) * k : z > zfT ? sl(z) : yt) + 0.004, ridge = (a, b, d) => zfT > a + 0.03 && zfT < b - 0.03 ? [[zfT, yT(zfT - 0.01) - d]] : []; /* (level with the deck, then down with the sloping plate in front) */ for (const s of [1, -1]) {
    for (let i = 0; i < n; i++) { const b = zb - i * l, a = b - l + 0.018, nose = i === 0, sh = shade(Q, i % 2 ? 0.98 : 1.02), P = (d, e, c) => (nose ? [[a, y0 + e], [b - 0.15 - c, y0 + e], [b - c, y0 + 0.12 + e], [b - c, yT(b - c) - d], ...ridge(a, b, d), [a, yT(a) - d]] : [[a, y0 + e], [b, y0 + e], [b, yT(b) - d], ...ridge(a, b, d), [a, yT(a) - d]]), at = (L, x) => L.map(([z, y]) => V(s * x, y, z)), I = at(P(0, 0, 0), X), M = at(P(0, 0, nose ? 0.05 : 0), X + T * 0.62), O = at(P(0.1, 0.05, nose ? 0.17 : 0), X + T);
      o.push(prism(Q, I, M, sh), prism(Q, M, O, sh)); const ym = (y0 + yT(a)) / 2; for (const q of [0.14, 0.5, 0.82]) for (const v of [0.14, 0.8]) o.push(Q.cylX(0.017, 0.016, s * (X + T + 0.004), lerp(y0 + (nose && q > 0.6 ? 0.1 : 0), yT(lerp(a, b, q)) - 0.06, v), lerp(a, b, nose ? q * 0.9 : q), Q.METAL, 6)); o.push(Q.boxM(0.012, 0.016, l - 0.14, s * (X + T + 0.002), ym + 0.06, (a + b) / 2 - (nose ? 0.06 : 0), shade(Q, 0.86)));
      for (const q of [0.25, 0.75]) { const z = lerp(a, b, q); o.push(Q.boxM(0.05, 0.035, 0.09, s * (X + 0.05), yT(z) + 0.012, z, Q.METAL)); } }
    const ze = zR0 + 0.05, m = (za - ze) / 3, t = 0.13; for (let i = 0; i < 3; i++) { const b = za - i * m, a = b - m + 0.016, e = i === 2, y1 = yt - 0.07; o.push(slab(Q, e ? [[a, y1], [a, y0 + 0.34], [lerp(a, b, 0.45), y0 + 0.05], [b, y0 + 0.05], [b, y1]] : [[a, y0 + 0.05], [b, y0 + 0.05], [b, y1], [a, y1]], s * X, s * (X + t), shade(Q, i % 2 ? 0.97 : 1.01)));
      for (const q of [0.1, 0.5, 0.9]) for (const v of [0.45, 0.92]) o.push(Q.cylX(0.015, 0.014, s * (X + t + 0.004), lerp(y0, y1, v), lerp(a, b, q), Q.METAL, 6)); o.push(Q.boxM(0.03, 0.03, 0.2, s * (X + t + 0.02), lerp(y0, y1, 0.68), (a + b) / 2, Q.PAINT)); } }
  if (Q.indo) { const y = lerp(yb, yt, 0.44), z = front(y) + 0.03; o.push(Q.boxM(0.56, 0.12, 0.02, 0, y, z, [0.42, 0.02, 0.02])); for (let i = 0; i < 7; i++) o.push(Q.boxM(0.03 + (i % 3) * 0.008, 0.05, 0.006, -0.2 + i * 0.067, y, z + 0.011, [0.75, 0.6, 0.1])); } // its number on a red plate
}
// the T-72B3's reactive armour: wedge-shaped boxes standing round the turret's front, an upper and a lower face meeting in an edge
export function wedges(Q, { wall, ty0, H, free, tz, R }) {
  const o = [], n = 5, a0 = Math.asin(Math.min(0.8, (free + 0.06) / R)), a1 = 1.36; for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const A = lerp(a0, a1, (i + 0.07) / n), B = lerp(a0, a1, (i + 0.93) / n), m = (A + B) / 2, w = wall(s * m, H * 0.4); if (!w) continue; const r = Math.hypot(w.c.x, w.c.z - tz), at = (a, q, y) => V(s * Math.sin(a) * (r + q), ty0 + H * y, tz + Math.cos(a) * (r + q));
    const P = a => [at(a, 0.06, 0.02), at(a, 0.4, 0.4), at(a, 0.4, 0.5), at(a, -0.36, 1.06), at(a, -0.42, 0.98), at(a, -0.1, 0.3)]; o.push(prism(Q, P(A), P(B), shade(Q, i % 2 ? 0.98 : 1.03)));
    const nn = V(s * Math.sin(m) * 0.44, 0.9, Math.cos(m) * 0.44).normalize(); for (const q of [-1, 1]) for (const e of [0.24, -0.24]) { const u = V(s * Math.cos(m), 0, -Math.sin(m)).multiplyScalar(q * (B - A) * r * 0.36), v = V(s * Math.sin(m) * 0.8, -0.36, Math.cos(m) * 0.8).multiplyScalar(e); const p = at(m, 0.02, 0.785).add(u).add(v); o.push(Q.orientedBox(0.035, 0.035, 0.02, p, nn, Q.METAL)); }
  } return o;
}
// bars behind the turret
export function mbtCage(Q, { tz, ty0, H, W, z, tris }) { const y0 = ty0 + H * 0.1, h = Math.max(0.3, H * 0.86), x = W * 0.38; return ['r', 1, -1].map(k => k === 'r' ? cageRun(Q, V(x, y0, z - 0.42), V(-x, y0, z - 0.42), h, V(0, 0, -1), tris, 1.3) : cageRun(Q, V(k * (x + 0.02), y0, z + 0.05), V(k * (x + 0.02), y0, z - 0.4), h, V(k, 0, 0), tris, 1.3)); }

// ---- the armour round the gun, tipping with it. z = the front plate at the bore's height, z1 = where the tube comes out
export function mbtMant(Q, type, { gx, gy, z, z1, mw, mh, k }) {
  const o = [], L = z1 - z, ring = (zz, w, h, c, dy = 0) => [[-0.5 + c, -0.5], [0.5 - c, -0.5], [0.5, -0.5 + c], [0.5, 0.5 - c], [0.5 - c, 0.5], [-0.5 + c, 0.5], [-0.5, 0.5 - c], [-0.5, -0.5 + c]].map(([x, y]) => V(gx + x * w, gy + y * h + dy, zz)), hull = (R, col = Q.PAINT) => { for (let i = 0; i + 1 < R.length; i++) o.push(prism(Q, R[i], R[i + 1], col)); };
  if (type === 'leo2' && Q.amap) { amapMant(Q, o, { gx, gy, z, L, mw, mh, ring, hull }); return o; }
  if (type === 'leo2') { // the square block with its chamfered edges, the round collar, coax port and the auxiliary sight
    hull([ring(z - 0.3, mw, mh * 1.2, 0.05), ring(z + L * 0.45, mw, mh * 1.2, 0.05), ring(z + L * 0.75, mw * 0.8, mh * 0.94, 0.12)]);
    o.push(lathe(Q, [[mh * 0.42, L * 0.7], [mh * 0.41, L * 0.92], [mh * 0.33, L], [0, L]], gx, gy, z, 1, 1, Q.PAINT)); for (const [x, r, c] of [[0.36, 0.035, Q.DARK], [-0.36, 0.045, Q.GLASS]]) o.push(Q.cylZ(r + 0.02, 0.03, gx + x * mw, gy + mh * 0.12, z + L * 0.6, Q.PAINT, 14), Q.cylZ(r, 0.034, gx + x * mw, gy + mh * 0.12, z + L * 0.61, c, 14));
    for (const s of [1, -1]) for (const y of [-0.45, 0, 0.45]) o.push(Q.boxM(0.02, 0.04, 0.04, gx + s * mw * 0.505, gy + y * mh, z + L * 0.3, Q.METAL)); return o; }
  // Soviet guns: a cast collar in a canvas cover, folded where it meets the turret
  const cloth = type === 't62' ? [0.2, 0.17, 0.085] : [0.13, 0.12, 0.07], n = 5; { const P = [[0.5, -0.16]]; for (let i = 0; i <= n; i++) { const u = i / n; P.push([lerp(0.5, 0.29, u), lerp(-0.02, L * 0.86, u)], [lerp(0.5, 0.29, u) - 0.03, lerp(-0.02, L * 0.86, u) + L * 0.09]); } P.push([0, L * 0.98]); o.push(lathe(Q, P.map(([r, zz]) => [r * mh, zz]), gx, gy, z, mw / mh, 1, cloth)); }
  o.push(lathe(Q, [[mh * 0.3, L * 0.8], [mh * 0.31, L * 0.97], [mh * 0.25, L], [0, L]], gx, gy, z, 1.1, 1.1, Q.PAINT));
  o.push(Q.cylZ(0.035, 0.12, gx - mw * 0.44, gy + 0.02, z + 0.05, Q.PAINT, 12), Q.cylZ(0.02, 0.02, gx - mw * 0.44, gy + 0.02, z + 0.115, Q.DARK, 10)); // coaxial machine gun's port
  if (type === 't62') { // the infrared lamp beside the gun
    const x = gx - 0.44 * k, y = gy + 0.42, zz = z + 0.16; lamp(Q, o, x, y, zz, 0.18 * k, FILTER, 0.02); o.push(Q.boxM(0.05, 0.36, 0.05, x, y - 0.3, zz - 0.05, Q.METAL), bar(Q, V(x, y - 0.44, zz - 0.05), V(gx - mh * 0.3, gy, zz), 0.028, Q.METAL)); }
  return o;
}

// ---- hulls
export function mbtHull(Q, cab, { W, yt, yb, zN, zfT, zrT, zR0, tz, swept, on, top, trackX, tw, ends, tail, fend, front, runTop, skirt }) {
  const o = [], lay = (x, z, w, h, t, col = Q.PAINT, up = 0) => { const p = on(x, z); if (p) o.push(Q.orientedBox(w, h, t, V(x, p.y, z).addScaledVector(p.n, up), p.n, col)); return p; };
  const E = trackX + tw / 2, F = ends[0], B = ends[1], ro = e => (e.r || e.rr) + 0.13, red = [0.5, 0.05, 0.04];
  // mudguards bent round the ends of the tracks
  const guard = (e, d, a1, w, x, r = ro(e)) => { const p = [], q = [], m = 10; for (let i = 0; i <= m; i++) { const a = -0.15 + i / m * (a1 + 0.15); p.push([e.z + d * Math.sin(a) * r, e.y + Math.cos(a) * r]); q.push([e.z + d * Math.sin(a) * (r - 0.02), e.y + Math.cos(a) * (r - 0.02)]); } for (const s of [1, -1]) for (let i = 0; i < m; i++) o.push(slab(Q, [p[i], p[i + 1], q[i + 1], q[i]], s * (x - w / 2), s * (x + w / 2), Q.PAINT)); };
  const driver = (x, z, wide) => { const y = top(z); hatch(Q, o, x, y + 0.02, z, 0.27, 0); for (const i of wide ? [-1, 0, 1] : [-0.5, 0.5]) o.push(Q.boxM(0.18, 0.09, 0.09, x + i * 0.24, y + 0.045, z + 0.37 - Math.abs(i) * 0.06, Q.PAINT, i * 0.35), Q.boxM(0.14, 0.05, 0.015, x + i * 0.255, y + 0.055, z + 0.418 - Math.abs(i) * 0.06, Q.GLASS, i * 0.35)); };
  if (cab === 't62') {
    driver(W * 0.27, Math.max(zfT - 0.42, tz + 1.12), false);
    { const u = 0.45, z = lerp(zfT, zN, u), p = on(0, z); if (p) for (const s of [1, -1]) o.push(prism(Q, [[0, 0.1], [0, -0.02]].map(([a, h]) => V(a, p.y + h, z + 0.22)).concat([[0, -0.02], [0, 0.1]].map(([a, h]) => V(a, p.y + h, z + 0.2))), [[0.1], [-0.02]].map(([h]) => V(s * W * 0.47, p.y + h + 0.08, z - 0.02)).concat([[-0.02], [0.1]].map(([h]) => V(s * W * 0.47, p.y + h + 0.08, z - 0.04))), Q.PAINT)); } // splash board
    { const z = lerp(zfT, zN, 0.42), x = -W * 0.36, p = on(x, z); if (p) { lamp(Q, o, x + 0.11, p.y + 0.19, z, 0.09); lamp(Q, o, x - 0.11, p.y + 0.19, z, 0.09, FILTER); const G = [[-0.25, 0], [-0.25, 0.26], [-0.12, 0.33], [0.12, 0.33], [0.25, 0.26], [0.25, 0]].map(([a, b]) => V(x + a, p.y + b, z + 0.13)); o.push(tube(Q, G, 0.013, Q.PAINT, 30), bar(Q, V(x, p.y, z + 0.14), V(x, p.y + 0.33, z + 0.13), 0.012, Q.PAINT)); } }
    for (const s of [1, -1]) { const z = lerp(zfT, zN, 0.8), p = on(s * W * 0.37, z); if (p) tow(Q, o, s * W * 0.37, p.y + 0.03, z + 0.05, 1); tow(Q, o, s * W * 0.36, yb + 0.32, tail(yb + 0.32), -1); }
    guard(F, 1, 1.25, tw + 0.1, trackX + 0.01); guard(B, -1, 1.0, tw + 0.1, trackX + 0.01);
    // engine deck: radiator louvres across it, covers, the fan's grille behind
    const e1 = tz - swept - 0.06, e0 = zrT + 0.04, el = e1 - e0; if (el > 0.6) { const w = Math.min(W * 0.92, 1.86), at = (u, x) => [x, top(e1 - el * u), e1 - el * u];
      { const [x, y, z] = at(0.3, 0), l = el * 0.26; o.push(Q.boxM(w, 0.03, l, x, y + 0.015, z, Q.PAINT)); for (let i = 0; i < 16; i++) o.push(Q.boxM(0.05, 0.016, l * 0.78, x + w * ((i + 0.5) / 16 - 0.5), y + 0.034, z, shade(Q, 1.03))); frame(Q, o, x, y, z, w + 0.05, l + 0.05, 0.03, 0.045); } // the ribbed cover over the radiators
      { const [, y, z] = at(0.475, 0); o.push(Q.cylX(0.02, w, 0, y + 0.025, z, Q.METAL, 8)); for (const q of [-0.42, -0.14, 0.14, 0.42]) o.push(Q.boxM(0.09, 0.05, 0.09, q * w, y + 0.02, z, Q.PAINT)); }
      { const [, y, z] = at(0.65, 0), l = el * 0.25; for (const s of [1, -1]) louvres(Q, o, s * w * 0.25, y, z, w * 0.48, l, 5); }
      { const [, y, z] = at(0.92, 0), l = el * 0.13; louvres(Q, o, w * 0.24, y, z, w * 0.46, l, 3); for (let i = 1; i < 8; i++) o.push(Q.boxM(0.02, 0.035, l, w * (0.24 + 0.46 * (i / 8 - 0.5)), y + 0.035, z, Q.PAINT)); o.push(Q.boxM(w * 0.36, 0.025, l * 0.95, -w * 0.16, y + 0.013, z, shade(Q, 1.03)), Q.cylY(0.065, 0.04, -w * 0.42, y + 0.02, z + l * 0.3, Q.PAINT, 16), Q.cylY(0.03, 0.05, -w * 0.42, y + 0.025, z + l * 0.3, Q.METAL, 8)); }
      for (const s of [1, -1]) for (const u of [0.1, 0.8]) { const [x, y, z] = at(u, s * w * 0.46); o.push(Q.boxM(0.05, 0.07, 0.07, x, y + 0.03, z, Q.PAINT)); } }
    if (fend) { const { y, z0, z1, x1 } = fend, x0 = W / 2 + 0.02, xm = (x0 + x1) / 2, w = (x1 - x0) * 0.9, Lz = z1 - z0; // right: three flat fuel tanks and a bin; left: bins, the exhaust's box
      const zu = u => z0 + Lz * u;
      for (const u of [0.825, 0.28, 0.095]) { const s = -1, h = 0.25, z = zu(u), len = 0.176 * Lz; // flat fuel tanks with a cross pressed into the lid
        o.push(slab(Q, [[z - len / 2, y], [z - len / 2, y + h - 0.05], [z - len / 2 + 0.05, y + h], [z + len / 2 - 0.05, y + h], [z + len / 2, y + h - 0.05], [z + len / 2, y]], s * (xm - w / 2), s * (xm + w / 2), Q.PAINT)); const a = Math.atan2(w, len);
        for (const e of [1, -1]) for (const d of [-0.32, 0.32]) o.push(Q.boxM(0.045, 0.014, 0.24, s * xm + e * Math.sin(a) * d, y + h + 0.004, z + Math.cos(a) * d, shade(Q, 1.05), e * a)); o.push(Q.cylY(0.075, 0.016, s * xm, y + h + 0.006, z, shade(Q, 1.05), 18), Q.cylY(0.04, 0.03, s * (xm - w * 0.36), y + h + 0.01, z + len * 0.38, Q.METAL, 12));
        for (const q of [-0.47, 0.47]) o.push(Q.boxM(w + 0.02, h + 0.012, 0.03, s * xm, y + h / 2, z + q * len, shade(Q, 0.82)), Q.boxM(0.05, 0.05, 0.06, s * (xm - w * 0.1), y + h + 0.01, z + q * len, Q.METAL)); }
      bin(Q, o, -xm, y, zu(0.63), w, 0.13, Lz * 0.19, -1, 3); for (const q of [-0.35, 0.35]) o.push(Q.boxM(0.02, 0.03, 0.14, -(x1 + 0.0), y + 0.17, zu(0.63) + q * 0.6, Q.METAL)); for (const u of [0.43, 0.48]) o.push(Q.cylY(0.05, 0.03, -xm - 0.05, y + 0.015, zu(u), Q.METAL, 14));
      { const z = zu(0.82), l = Lz * 0.22, h = 0.24; bin(Q, o, xm, y, z, w, h, l, 1, 5); for (let i = 0; i < 9; i++) o.push(Q.boxM(w * 0.74, 0.016, 0.035, xm - 0.02, y + h + 0.004, z + l * ((i + 0.5) / 9 - 0.5) * 0.92, shade(Q, 1.05))); }
      for (let i = 0; i < 4; i++) { const z = zu(0.63) + (i - 1.5) * 0.16; o.push(Q.boxM(0.36, 0.05, 0.13, xm + 0.03, y + 0.03, z, Q.METAL), Q.boxM(0.09, 0.1, 0.05, xm + 0.03, y + 0.07, z, Q.METAL), Q.cylX(0.022, 0.4, xm + 0.03, y + 0.035, z + 0.08, Q.DARK, 6)); } // spare track links
      bin(Q, o, x1 - 0.13, y, zu(0.39), 0.25, 0.2, Lz * 0.22, 1, 4); bin(Q, o, xm, y, zu(0.09), w, 0.22, Lz * 0.16, 1, 2); o.push(Q.boxM(0.2, 0.014, Lz * 0.1, xm, y + 0.224, zu(0.09), shade(Q, 1.05)));
      { const P = [0, 0.25, 0.5, 0.75, 1].map((u, i) => V(x0 + 0.08 + (i % 2 ? 0.05 : 0), y + 0.04, zu(0.3 + u * 0.24))); o.push(tube(Q, P, 0.018, Q.METAL, 30)); }
      for (const s of [1, -1]) { const zg = zu(0.955); o.push(Q.boxM(x1 - x0, 0.2, 0.02, s * xm, y + 0.09, zg, Q.PAINT, s * 0.12)); // the splash board, ribs pressed into both ends of the mudguards
        for (const [e, d] of [[F, 1], [B, -1]]) for (const q of [-0.3, 0, 0.3]) for (let i = 0; i < 5; i++) { const a = 0.12 + i * 0.17, r = ro(e) + 0.008; o.push(Q.orientedBox(0.03, r * 0.18, 0.014, V(s * (trackX + q * tw), e.y + Math.cos(a) * r, e.z + d * Math.sin(a) * r), V(0, Math.cos(a), d * Math.sin(a)), shade(Q, 1.04))); } } }
    // two drums and the log at the stern
    { const R = 0.24, y = yt + 0.14, z = zR0 - R - 0.1, l = 0.86; for (const s of [1, -1]) { const x = s * (l / 2 + 0.09); o.push(Q.cylX(R, l, x, y, z, Q.PAINT, 30)); for (const e of [-0.49, -0.3, 0, 0.3, 0.49]) o.push(Q.cylX(R + (Math.abs(e) > 0.4 ? 0.012 : 0.009), 0.03, x + e * l, y, z, Math.abs(e) === 0.3 ? Q.METAL : Q.PAINT, 30)); for (const e of [-0.3, 0.3]) o.push(slab(Q, [[zR0 + 0.03, y - 0.05], [zR0 + 0.03, y - 0.42], [z, y - R - 0.05], [z - R * 0.8, y - R * 0.75], [z - R * 0.65, y - R * 0.62], [z, y - R + 0.005], [z + R * 0.75, y - R * 0.6]], x + e * l - 0.02, x + e * l + 0.02, Q.METAL)); o.push(Q.cylX(0.04, 0.02, x + s * (l / 2 + 0.01), y + 0.1, z, Q.METAL, 12)); }
      const yl = y - R - 0.26; o.push(Q.cylX(0.11, W * 1.0, 0, yl, tail(yl) - 0.13, Q.WOOD, 16)); for (const s of [1, -1]) o.push(Q.cylX(0.118, 0.04, s * W * 0.3, yl, tail(yl) - 0.13, Q.METAL, 16)); }
    for (const s of [1, -1]) if (fend) o.push(Q.boxM(0.09, 0.08, 0.05, s * (E - 0.12), fend.y + 0.06, fend.z0 + 0.04, red));
    return o;
  }
  if (cab === 't72') {
    { const z = Math.max(zfT - 0.1, tz + 1.62), y = Math.min(top(z), (on(0, z) || { y: yt }).y); hatch(Q, o, 0, y - 0.045, z, 0.27, Math.PI / 2); o.push(Q.boxM(0.3, 0.12, 0.1, 0, y - 0.03, z + 0.36, Q.PAINT), Q.boxM(0.24, 0.05, 0.015, 0, y - 0.005, z + 0.415, Q.GLASS)); } // driver on the centre line: flat in the deck, the gun has to dip over it
    if (fend) { const { y, z0, z1, x1 } = fend, h = yt - y, x0 = W / 2 - 0.01, a = z0 + 0.1, b = Math.min(z1 - 0.15, zfT + 0.55); // tanks and bins fill the fenders up to the deck
      for (const s of [1, -1]) { o.push(slab(Q, [[a, y - 0.01], [a, yt - 0.08], [a + 0.08, yt - 0.01], [b - 0.05, yt - 0.01], [b + 0.05, y - 0.01]], s * x0, s * x1, Q.PAINT)); const w = x1 - x0 - 0.1, xm = (x0 + x1) / 2, n = 6, l = (b - 0.1 - a) / n;
        for (let i = 0; i < n; i++) { const z = a + l * (i + 0.5) + 0.03, box = s > 0 && i !== 1; o.push(Q.boxM(w, 0.022, l - 0.05, s * xm, yt, z, shade(Q, i % 2 ? 0.96 : 1.03)));
          if (box) strapped(Q, o, s * xm, yt + 0.01, z, w, l * 0.78); else for (const q of [-1, 1]) for (const e of [-0.24, 0.24]) o.push(Q.boxM(0.04, 0.016, l * 0.36, s * xm + q * w * 0.27, yt + 0.015, z + e * l, shade(Q, 0.8)));
          for (const q of [-1, 1]) o.push(Q.boxM(0.05, 0.035, 0.09, s * xm + q * w * 0.2, yt + 0.02, z + l * 0.48, Q.METAL)); if (!box && i % 2) o.push(Q.cylY(0.05, 0.03, s * xm, yt + 0.02, z + 0.02, Q.METAL, 14)); }
        const n2 = 9; for (let i = 0; i < n2; i++) o.push(Q.boxM(0.012, h * 0.8, 0.012, s * (x1 + 0.004), y + h * 0.5, lerp(a + 0.1, b - 0.8, i / (n2 - 1)), Q.DARK)); } }
    // the nose of the fenders: a smooth beak from the last panel to a blunt point, rounded in plan
    { const za = zN - 0.8, x0 = trackX - tw / 2 - 0.1, x1 = E + 0.13, n = 8, yT = fend ? yt - 0.015 : yt - 0.1, tip = Math.max(F.y + 0.36, yt - 0.42), P = u => { const q = u * 2 - 1, back = 0.3 * Math.pow(Math.abs(q), 3); return [[za, yT], [zN - 0.32 - back * 0.7, yT - 0.09], [zN - 0.1 - back, yT - 0.24], [zN + 0.06 - back, tip + 0.02], [zN + 0.05 - back, tip - 0.03]]; };
      for (const s of [1, -1]) { for (let i = 0; i < n; i++) { const A = P(i / n), D = P((i + 1) / n), xa = s * lerp(x0, x1, i / n), xb = s * lerp(x0, x1, (i + 1) / n); for (let k = 0; k + 1 < A.length; k++) o.push(prism(Q, [V(xa, A[k][1], A[k][0]), V(xa, A[k + 1][1], A[k + 1][0]), V(xa, A[k + 1][1] - 0.025, A[k + 1][0] - 0.02), V(xa, A[k][1] - 0.025, A[k][0] - 0.005)], [V(xb, D[k][1], D[k][0]), V(xb, D[k + 1][1], D[k + 1][0]), V(xb, D[k + 1][1] - 0.025, D[k + 1][0] - 0.02), V(xb, D[k][1] - 0.025, D[k][0] - 0.005)], Q.PAINT)); }
        for (const [u, low] of [[0, tip - 0.1], [1, yt - 0.66]]) { const x = s * (u ? x1 : x0), S = P(u); o.push(prism(Q, [...S, [za, low]].map(([z, y]) => V(x, y, z)), [...S, [za, low]].map(([z, y]) => V(x - s * (u ? 0.02 : -0.02), y, z)), Q.PAINT)); } // its cheeks
        for (const q of [0.25, 0.5, 0.75]) o.push(Q.boxM(0.035, 0.014, 0.3, s * lerp(x0, x1, q), yT - 0.035, za + 0.24, shade(Q, 0.82), 0, 0.19)); for (let i = 0; i < 3; i++) o.push(Q.cylX(0.013, 0.012, s * (x1 + 0.004), yT - 0.05 - i * 0.02, za + 0.05 + i * 0.07, Q.METAL, 6)); } }
    for (const s of [1, -1]) { const z = lerp(zfT, zN, 0.62), x = s * W * 0.4, p = on(x, z); if (p) { lamp(Q, o, x, p.y + 0.22, z, 0.09, s > 0 ? GLOW : FILTER); const G = [[-0.15, 0], [-0.15, 0.26], [0, 0.36], [0.15, 0.26], [0.15, 0]].map(([q, h]) => V(x + q, p.y + h, z + 0.12)); o.push(tube(Q, G, 0.013, Q.PAINT, 24)); } const z2 = lerp(zfT, zN, 0.9), q = on(s * W * 0.32, z2); if (q) tow(Q, o, s * W * 0.32, q.y, z2 + 0.06, 1); tow(Q, o, s * W * 0.34, yb + 0.34, tail(yb + 0.34), -1); }
    // square bolted covers on the glacis, bolts in rows, a bar across it
    for (const [u, X] of [[0.44, [0.2, 0.6]], [0.19, [0.3]]]) for (const s of [1, -1]) for (const x of X) { const z = lerp(zfT, zN, u); { const h = u < 0.3 ? 0.07 : 0.17; /* (the upper ones flat: under the gun) */ if (lay(s * x, z, 0.23, 0.27, h, shade(Q, 1.05), h - 0.095)) for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) lay(s * x + a * 0.09, z + b * 0.1, 0.03, 0.03, 0.02, Q.METAL, h); } }
    for (const s of [1, -1]) for (const x of [0.76, 0.86]) for (let i = 0; i < 5; i++) lay(s * x, lerp(zfT, zN, 0.12 + i * 0.1), 0.045, 0.045, 0.02, shade(Q, 0.8), 0.13);
    { const z = lerp(zfT, zN, 0.32), p = on(0, z); if (p) for (const s of [1, -1]) o.push(Q.cylX(0.022, W * 0.36, s * W * 0.24, p.y + 0.05, z, Q.METAL, 8)); }
    { const y = lerp(yb, yt, 0.3), z = front(y); o.push(Q.boxM(W * 0.86, 0.22, 0.05, 0, y - 0.02, z + 0.05, shade(Q, 0.9))); } // the dozer blade under the nose
    // engine deck: covers, two big grilles
    const e1 = tz - 1.5, e0 = zrT + 0.04, el = e1 - e0; if (el > 0.6) { const w = Math.min(W * 0.94, 1.95), at = u => e1 - el * u;
      { const z = at(0.21), y = top(z), l = el * 0.34, a = w * 0.47, c = 0.2, P = (k, dz) => [[-a + c, -l / 2], [a - c, -l / 2], [a, -l / 2 + c * 0.7], [a, l / 2 - c * 0.7], [a - c, l / 2], [-a + c, l / 2], [-a, l / 2 - c * 0.7], [-a, -l / 2 + c * 0.7]].map(([x, q]) => [x * k, z + q * dz]), A = P(1, 1), D = P(0.9, 0.78); // the eight-cornered cover behind the turret, ribbed inside
        for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, v = (q, h) => V(q[0], y + h, q[1]); o.push(prism(Q, [v(A[i], 0), v(A[j], 0), v(A[j], 0.05), v(A[i], 0.05)], [v(D[i], 0), v(D[j], 0), v(D[j], 0.05), v(D[i], 0.05)], Q.PAINT)); }
        o.push(Q.boxM(w * 0.82, 0.02, l * 0.78, 0, y + 0.01, z, shade(Q, 0.9))); for (let i = 0; i < 13; i++) o.push(Q.boxM(0.035, 0.022, l * 0.5, w * 0.8 * ((i + 0.5) / 13 - 0.5), y + 0.028, z, Q.PAINT)); }
      { const z = at(0.61), y = top(z); for (const s of [1, -1]) grid(Q, o, s * w * 0.245, y, z, w * 0.46, el * 0.34, 2, 2); }
      { const z = at(0.905), y = top(z), l = el * 0.13; for (const s of [1, -1]) { o.push(Q.boxM(w * 0.4, 0.03, l, s * w * 0.23, y + 0.015, z, Q.PAINT)); for (const q of [-1, 1]) o.push(Q.cylY(l / 2, 0.03, s * w * 0.23 + q * w * 0.2, y + 0.015, z, Q.PAINT, 18)); o.push(Q.boxM(w * 0.36, 0.014, l * 0.5, s * w * 0.23, y + 0.034, z, shade(Q, 0.88))); } o.push(Q.cylY(0.06, 0.04, -w * 0.5, y + 0.02, z + 0.08, Q.PAINT, 14)); } }
    // the log and two drums' brackets behind, the round fan cover in the tail plate
    { const y = yt - 0.2, z = tail(y) - 0.2; o.push(Q.cylX(0.105, E * 1.72, 0, y, z, [0.24, 0.07, 0.035], 18)); for (const s of [1, -1]) { o.push(Q.cylX(0.113, 0.04, s * 0.55, y, z, Q.METAL, 18), Q.boxM(0.05, 0.07, 0.26, s * 0.55, y - 0.1, z + 0.08, Q.METAL)); const P = [V(s * 0.95, yt + 0.02, zR0 + 0.05), V(s * 0.95, yt + 0.12, zR0 - 0.25), V(s * 0.95, yt - 0.05, zR0 - 0.42), V(s * 0.95, yt - 0.3, zR0 - 0.3)]; o.push(tube(Q, P, 0.02, Q.METAL, 18)); }
      const y2 = lerp(yb, yt, 0.4); o.push(Q.cylX(0.16, W * 0.7, 0, y2, tail(y2) - 0.06, Q.PAINT, 24)); for (const s of [1, -1]) o.push(Q.boxM(0.1, 0.09, 0.05, s * (E - 0.18), yt - 0.12, (fend ? fend.z0 + 0.1 : zR0) - 0.02, red)); }
    // the skirts: reactive panels in two rows on six fields, a rubber row with a waved edge under them, a plain sheet behind
    if (fend && skirt) { const x = E + 0.075, yT = yt - 0.005, yM = yt - 0.31, yL = yt - 0.68, yr = yt - 1.05, zb = zN - 0.75, za = zb - 3.9, n = 6, l = (zb - za) / n, zR = B.z - 0.1; for (const s of [1, -1]) { for (let i = 0; i < n; i++) { const a = za + i * l + 0.008, b = a + l - 0.016;
          for (const [lo, hi] of [[yM + 0.008, yT], [yL + 0.008, yM - 0.008]]) { o.push(slab(Q, [[a, lo], [b, lo], [b, hi], [a, hi]], s * x, s * (x + 0.06), shade(Q, (i + (lo > yM ? 1 : 0)) % 2 ? 0.97 : 1.02)), Q.boxM(0.012, 0.03, l * 0.96, s * (x + 0.064), lo + 0.025, (a + b) / 2, shade(Q, 0.9))); for (const q of [0.1, 0.5, 0.9]) o.push(Q.cylX(0.013, 0.014, s * (x + 0.07), lo + 0.025, lerp(a, b, q), Q.METAL, 6)); for (const v of [0.86]) for (const q of [0.06, 0.94]) o.push(Q.cylX(0.013, 0.014, s * (x + 0.066), lerp(lo, hi, v), lerp(a, b, q), Q.METAL, 6)); }
          const e = i === n - 1, lo = i === 0 ? [[a, yr + 0.08], [lerp(a, b, 0.35), yr]] : [[a, yr + 0.07], [lerp(a, b, 0.25), yr + 0.02], [lerp(a, b, 0.5), yr]]; o.push(slab(Q, [[a, yL], ...lo, ...(e ? [[b, yL - 0.05]] : [[lerp(a, b, 0.75), yr + 0.02], [b, yr + 0.07]]), [b, yL]], s * (x + 0.012), s * (x + 0.042), shade(Q, 0.93)), Q.boxM(0.03, 0.05, 0.06, s * (x + 0.05), yL, a, Q.METAL)); }
        for (const [a, b, up] of [[za - 0.9, za - 0.02, 0], [zR, za - 0.92, 1]]) o.push(slab(Q, up ? [[a, yT - 0.3], [b, yL - 0.06], [b, yT - 0.02], [a, yT - 0.02]] : [[a, yL - 0.06], [b, yr + 0.08], [b, yT - 0.02], [a, yT - 0.02]], s * (x + 0.005), s * (x + 0.025), shade(Q, 0.95))); } }
    return o;
  }
  // Leopard 2A4
  { const x = -W * 0.26, z = Math.min(zfT - 0.05, tz + 2.18), y = top(z); hatch(Q, o, x, y + 0.02, z, 0.28, 0); for (const i of [-1, 0, 1]) o.push(Q.boxM(0.2, 0.11, 0.1, x + i * 0.25, y + 0.03, z + 0.4 - Math.abs(i) * 0.07, Q.PAINT, i * 0.35), Q.boxM(0.155, 0.055, 0.015, x + i * 0.268, y + 0.045, z + 0.453 - Math.abs(i) * 0.07, Q.GLASS, i * 0.35)); }
  for (const s of [1, -1]) { const x = s * (E - 0.24), z = zN - 0.3, p = on(x, z) || on(s * W * 0.4, z); if (p) { lamp(Q, o, x, p.y + 0.17, z, 0.095); o.push(Q.boxM(0.09, 0.08, 0.1, x - s * 0.19, p.y + 0.12, z, Q.PAINT), Q.boxM(0.07, 0.055, 0.01, x - s * 0.19, p.y + 0.12, z + 0.053, [0.6, 0.22, 0.02])); const G = [[-0.13, 0], [-0.13, 0.24], [0, 0.31], [0.13, 0.24], [0.13, 0]].map(([a, h]) => V(x + a, p.y + h, z + 0.1)); o.push(tube(Q, G, 0.012, Q.PAINT, 24)); }
    const zm = zN - 0.95, m = on(x, zm); if (m) rearView(Q, o, s, V(x + s * 0.06, m.y, zm));    { const y = lerp(yb, yt, 0.42), zz = front(y); o.push(Q.boxM(0.06, 0.18, 0.18, s * W * 0.3, y, zz + 0.05, Q.PAINT), Q.cylX(0.045, 0.09, s * W * 0.3, y - 0.01, zz + 0.12, Q.METAL, 14)); tow(Q, o, s * W * 0.32, yb + 0.35, tail(yb + 0.35), -1); } }
  // grousers for ice across the glacis's foot, a seam, the bolted cover plates
  for (let r = 0; r < 2; r++) for (let i = -4; i <= 4; i++) { if (!i) continue; lay(i * 0.2, zN - 0.34 - r * 0.24, 0.15, 0.17, 0.05, Q.DARK, 0.02); } for (const u of [0.45]) for (let i = -9; i <= 9; i++) lay(i * W * 0.075, lerp(zfT, zN, u), 0.022, 0.022, 0.014, Q.METAL);
  // the side skirts: four heavy boxes in front, three long panels with rounded lower edges behind
  if (Q.amap) amapSides(Q, o, { E, W, yt, yb, y0: Math.min(yt - 0.3, runTop + 0.15) - 0.48, zN, zfT, zR0, on, top, front });
  else if (skirt) { const x = E + 0.05, y1 = Math.min(yt - 0.3, runTop + 0.15), y0 = y1 - 0.44, zb = zN - 0.14, l = 0.585; for (const s of [1, -1]) { for (let i = 0; i < 4; i++) { const b = zb - i * l, a = b - l + 0.02, m = (a + b) / 2, r = i ? 0.1 : 0.24;
        o.push(slab(Q, [[a, y0 + 0.05], [a + 0.12, y0], [b - r, y0], [b - r * 0.3, y0 + r * 0.3], [b, y0 + r], [b, y1], [a, y1]], s * x, s * (x + 0.1), shade(Q, i % 2 ? 0.97 : 1.02)), Q.boxM(0.015, 0.05, 0.13, s * (x + 0.106), y1 - 0.05, m, Q.METAL), Q.boxM(0.06, 0.035, 0.1, s * (x + 0.05), y1 + 0.015, m, Q.METAL), Q.boxM(0.05, 0.05, 0.09, s * (x + 0.05), y0 - 0.01, m, Q.PAINT)); for (const q of [-0.36, 0.36]) o.push(Q.cylX(0.016, 0.014, s * (x + 0.104), y0 + 0.13, m + q * l, Q.METAL, 6)); }
      const za = zR0 + 0.05, zc = zb - 4 * l, m = (zc - za) / 3; for (let i = 0; i < 3; i++) { const b = zc - i * m, a = b - m + 0.014, last = i === 2; o.push(slab(Q, last ? [[a, y1 - 0.1], [lerp(b, a, 0.5), y0 + 0.02], [b - 0.3, y0 - 0.03], [b - 0.08, y0], [b, y0 + 0.06], [b, y1], [a, y1]] : [[a, y0 + 0.06], [a + 0.08, y0], [a + 0.45, y0 - 0.04], [b - 0.45, y0 - 0.04], [b - 0.08, y0], [b, y0 + 0.06], [b, y1], [a, y1]], s * (x + 0.02), s * (x + 0.045), shade(Q, i % 2 ? 1.02 : 0.98)), Q.boxM(0.014, 0.022, m - 0.05, s * (x + 0.052), y1 - 0.035, (a + b) / 2, Q.PAINT), Q.cylX(0.028, 0.02, s * (x + 0.052), lerp(y0, y1, 0.6), lerp(a, b, 0.4), Q.METAL, 10));
        if (!last) o.push(Q.boxM(0.02, 0.05, 0.24, s * (x + 0.05), y0 + 0.07, a, Q.METAL), Q.boxM(0.014, y1 - y0 - 0.1, 0.03, s * (x + 0.05), (y0 + y1) / 2 + 0.03, a, shade(Q, 0.86))); } } }
  // the sponsons' sides over the skirts: tools, bins' doors, a louvre, the tow cable's bow; ribbed flaps over the tracks in front
  { const X = W / 2, yS = runTop + 0.2, yE = yt - 0.06, h = yE - yS, ym = (yS + yE) / 2; if (h > 0.12 && !Q.amap) for (const s of [1, -1]) { const door = (z, l, k = 0.86) => o.push(Q.boxM(0.03, h * k, l, s * (X + 0.008), ym, z, shade(Q, 1.03)), Q.boxM(0.014, 0.03, l * 0.3, s * (X + 0.03), ym + h * 0.25, z, Q.METAL)), rod = (z0, z1, r, col, dy = 0) => o.push(Q.cylZ(r, Math.abs(z1 - z0), s * (X + 0.035), ym + dy, (z0 + z1) / 2, col, 8));
      door(tz - 1.02, 0.86); door(zrT + 1.1, 0.8); for (const [a, b] of [[0.55, 0.36], [0.34, 0.16]]) { const z = tz - 1.72 + (a + b) / 2 - 0.35; o.push(Q.boxM(0.02, h * 0.8, 0.17, s * (X + 0.006), ym, z, Q.DARK)); for (let i = 0; i < 5; i++) o.push(Q.boxM(0.035, 0.012, 0.17, s * (X + 0.012), ym + h * 0.8 * ((i + 0.5) / 5 - 0.5), z, Q.PAINT)); }
      if (s > 0) { rod(tz + 1.05, tz + 0.35, 0.018, Q.WOOD, 0.04); o.push(Q.boxM(0.03, 0.15, 0.2, s * (X + 0.03), ym + 0.03, tz + 1.15, Q.METAL)); rod(tz + 0.2, tz - 0.42, 0.016, Q.WOOD, -0.03); o.push(Q.boxM(0.05, 0.12, 0.06, s * (X + 0.035), ym - 0.03, tz + 0.2, Q.METAL)); } else { rod(tz + 1.1, tz - 0.3, 0.022, Q.METAL, 0.05); rod(tz + 1.0, tz + 0.1, 0.015, Q.WOOD, -0.05); }
      { const z = zrT + 0.36, P = [[-0.36, -0.42], [-0.26, 0.1], [-0.05, 0.36], [0.12, 0.3], [0.36, -0.42]].map(([a, b]) => V(s * (X + 0.03), ym + b * h, z - a)); o.push(tube(Q, P, 0.018, Q.METAL, 22), Q.boxM(0.03, h * 0.5, 0.09, s * (X + 0.02), ym, z, Q.METAL)); } }
    for (const s of [1, -1]) { for (let i = 0; i < 3; i++) lay(s * (E - 0.3), zN - 0.12 - i * 0.15, tw * 0.94, 0.045, 0.03, shade(Q, 1.05), 0.012); o.push(slab(Q, [[zN - 0.02, (runTop + 0.08)], [zN + 0.1, (runTop + 0.08) - 0.06], [zN + 0.07, (runTop + 0.08) - 0.2], [zN + 0.03, (runTop + 0.08) - 0.2], [zN + 0.04, (runTop + 0.08) - 0.08], [zN - 0.06, (runTop + 0.08) - 0.02]], s * (trackX - tw / 2), s * (E + 0.03), Q.RUBBER)); } }
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) o.push(Q.boxM(0.014, 0.012, 0.5, s * (E + 0.02), yt - 0.1, zrT + 0.6 + i * 0.62, shade(Q, 0.85))); // rail under the deck's edge
  // engine deck: two round fan grilles, covers, inlets
  { const r = Math.min(0.46, W * 0.24), z = zrT + r + 0.16; for (const s of [1, -1]) { const x = s * (r + 0.06), y = top(z); o.push(Q.cylY(r + 0.05, 0.05, x, y + 0.02, z, Q.PAINT, 36), Q.cylY(r, 0.012, x, y + 0.047, z, Q.DARK, 36)); for (const q of [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.98]) { const g = new THREE.TorusGeometry(r * q, 0.011, 5, 34); g.rotateX(Math.PI / 2); g.translate(x, y + 0.06, z); o.push(Q.paint(g, Q.PAINT)); } for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; o.push(Q.boxM(0.018, 0.014, r * 0.8, x + Math.sin(a) * r * 0.58, y + 0.06, z + Math.cos(a) * r * 0.58, Q.PAINT, a)); } o.push(Q.cylY(r * 0.2, 0.03, x, y + 0.055, z, Q.PAINT, 18)); }
    const z1 = z + r + 0.1, l = 0.55; for (const s of [1, -1]) { o.push(Q.boxM(W * 0.42, 0.028, l, s * W * 0.22, top(z1 + l / 2) + 0.012, z1 + l / 2, shade(Q, 1.03))); louvres(Q, o, s * (E - 0.34), top(z), z + 0.12, 0.42, 0.9, 10); } }
  // the tail: the wide cooling grille, lamps, a tow rope, the convoy lamp's plate
  { const y = lerp(yb, yt, 0.78), z = tail(y), w = W * 0.6, h = Math.min(0.38, (yt - yb) * 0.3); o.push(Q.boxM(w, h, 0.05, 0, y, z - 0.01, Q.DARK), Q.boxM(w + 0.08, 0.04, 0.09, 0, y + h / 2, z - 0.03, Q.PAINT), Q.boxM(w + 0.08, 0.04, 0.09, 0, y - h / 2, z - 0.03, Q.PAINT)); for (let i = 0; i < 7; i++) o.push(Q.boxM(w, 0.012, 0.07, 0, y - h / 2 + h * (i + 0.5) / 7, z - 0.045, shade(Q, 0.85), 0, -0.6)); for (const q of [-0.5, -0.17, 0.17, 0.5]) o.push(Q.boxM(0.03, h, 0.09, q * w, y, z - 0.03, Q.PAINT));
    for (const s of [1, -1]) { o.push(Q.boxM(0.16, 0.09, 0.06, s * (E - 0.2), yt - 0.16, zR0 - 0.03, Q.PAINT), Q.boxM(0.07, 0.06, 0.012, s * (E - 0.17), yt - 0.16, zR0 - 0.066, red)); if (B) o.push(Q.boxM(tw, 0.3, 0.02, s * trackX, runTop - 0.2, zR0 + 0.03, Q.RUBBER)); }
    const y3 = lerp(yb, yt, 0.42), zt = tail(y3) - 0.05; o.push(Q.cylZ(0.09, 0.1, 0, y3 + 0.08, zt, Q.PAINT, 18)); }
  return o;
}
// bars over the engine's sides of the T-72B3
export function hullBars(Q, { E, y0, y1, z0, z1, walls }) { return [1, -1].map(s => cageRun(Q, V(s * E, y0, z1), V(s * E, y0, z0), y1 - y0, V(s, 0, 0), walls, 0.9)); }
// where their engines breathe out. -> { outlets, geo, p }
export function mbtExhaust(Q, cab, { fend, zrT, zR0, yt, yb, W, E, tail, V3 }) {
  const geo = [], outlets = []; if (cab === 'leo2') { const y = lerp(yb, yt, 0.74), z = tail(y); for (const s of [1, -1]) { const x = s * W * 0.415; geo.push(Q.cylZ(0.15, 0.1, x, y, z - 0.03, Q.PAINT, 26), Q.cylZ(0.128, 0.02, x, y, z - 0.075, [0.006, 0.006, 0.006], 26)); for (const q of [-0.06, 0, 0.06]) geo.push(Q.boxM(0.24, 0.012, 0.03, x, y + q, z - 0.082, Q.METAL)); outlets.push({ p: V3(x, y, z - 0.12), d: V3(0, 0.12, -1).normalize(), r: 0.13 }); } return { geo, outlets, p: [W * 0.415, y, z] }; }
  const y = fend ? fend.y + 0.12 : yt - 0.16, z = zrT + (cab === 't62' ? 1.5 : 0.62), x = E - 0.16, l = 0.62; geo.push(slab(Q, [[z - l / 2, y - 0.12], [z - l / 2, y + 0.06], [z - l / 2 + 0.05, y + 0.11], [z + l / 2 - 0.05, y + 0.11], [z + l / 2, y + 0.06], [z + l / 2, y - 0.12]], x - 0.2, x + 0.17, [0.17, 0.12, 0.062]), Q.boxM(0.02, 0.13, l - 0.12, x + 0.175, y - 0.02, z, [0.006, 0.006, 0.006])); for (let i = 0; i < 5; i++) geo.push(Q.boxM(0.03, 0.13, 0.012, x + 0.18, y - 0.02, z + (i / 4 - 0.5) * (l - 0.14), [0.085, 0.07, 0.062]));
  outlets.push({ p: V3(x + 0.2, y - 0.02, z), d: V3(1, 0.12, -0.35).normalize(), r: 0.12 }); return { geo, outlets, p: [x, y, z] };
}
