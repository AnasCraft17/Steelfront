// Three main battle tanks of the workshop with shapes of their own: the T-72B3 (2016), the T-62 and the Leopard 2A4. Turrets (tur.type),
// gun mantlets and the fittings of their hulls (hull.cab). Metres, x left +, y up, z forward. Reached through ww2.js; Q: builder.js's tools
import * as THREE from 'three';
import { bar, bolts, dome, handle, hatch, turnY } from './ww2.js';
import { cageRun } from './cage.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, u) => a + (b - a) * u, UP = V(0, 1, 0);
export const isMbt = k => k === 't72' || k === 't62' || k === 'leo2';

// a round casting: cross-sections from the front to the rear; e, q: how full its profile is
function castSecs(R, Lf, Lr, H, e, q) {
  const h = r => H * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, r), e)), q), out = [];
  for (const t of [0.985, 0.93, 0.8, 0.6, 0.32, 0, -0.32, -0.6, -0.8, -0.93, -0.985]) { const c = Math.sqrt(1 - t * t), at = u => [R * c * u, h(Math.hypot(t, c * u))]; out.push([t > 0 ? t * Lf : -t * -Lr, [R * c, 0], at(0.86), at(0.5)]); }
  return out;
}
export const MBT_T = {
  t62: { W: 2.56, Lf: 1.32, Lr: 1.3, H: 0.8, gun: 0.42, mw: 0.62, mh: 0.42, out: 0.34, cast: true, walk: true, mg: 'hat', rim: [0.33, 0.275, 0.12], cup: [0.45, -0.34, 0.36], hat: [-0.45, -0.28, 0.3], sgt: [0.36, 0.38, 0.12], sec: castSecs(1.28, 1.32, 1.3, 0.8, 2.7, 0.62) },
  t72: { W: 2.7, Lf: 1.3, Lr: 1.35, H: 0.6, gun: 0.42, mw: 0.6, mh: 0.36, out: 0.42, cast: true, walk: true, petals: true, rim: [0.34, 0.28, 0.14], cup: [-0.5, -0.3, 0.4], hat: [0.5, -0.1, 0.3], sgt: [0.56, 0.36, 0.2], sec: castSecs(1.35, 1.3, 1.35, 0.6, 3.4, 0.6) },
  leo2: { W: 2.8, Lf: 1.62, Lr: 2.95, H: 0.83, gun: 0.43, mw: 0.78, mh: 0.5, out: 0.34, walk: true, mg: 'hat', rim: [0.33, 0.275, 0.09], cup: [-0.5, -0.42, 0.36], hat: [0.52, -0.42, 0.3], sgt: [-0.6, 0.72, 0.24],
    sec: [[1.62, [0.98, 0], [0.96, 0.38], [0.84, 0.76]], [1.5, [1.03, 0], [1.0, 0.4], [0.86, 0.79]], [0.45, [1.36, 0], [1.34, 0.45], [1.1, 0.83]], [-1.6, [1.4, 0], [1.38, 0.45], [1.14, 0.83]], [-1.75, [1.36, 0.1], [1.35, 0.45], [1.12, 0.83]], [-2.95, [1.08, 0.12], [1.07, 0.45], [0.95, 0.81]]] },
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
const mast = (Q, o, x, y, z, h) => o.push(Q.cylY(0.035, 0.12, x, y + 0.05, z, Q.PAINT, 12), Q.cylY(0.018, 0.12, x, y + 0.16, z, Q.DARK, 8), Q.cylY(0.007, h, x, y + 0.2 + h / 2, z, Q.DARK, 6));
const tow = (Q, o, x, y, z, d) => { o.push(Q.boxM(0.05, 0.14, 0.12, x, y, z + d * 0.04, Q.PAINT), Q.boxM(0.05, 0.05, 0.1, x, y - 0.05, z + d * 0.12, Q.METAL), Q.boxM(0.05, 0.11, 0.04, x, y - 0.01, z + d * 0.16, Q.METAL)); };
const cupola = (Q, o, c, n, r, h) => { for (let i = 0; i < n; i++) { const a = n > 6 ? i / n * Math.PI * 2 : -1.3 + i * 2.6 / (n - 1); if (n > 6 && Math.cos(a) < -0.85) continue; const sx = Math.sin(a), cz = Math.cos(a); o.push(Q.boxM(0.15, h, 0.07, c.x + sx * r, c.y + h / 2 - 0.01, c.z + cz * r, Q.PAINT, a), Q.boxM(0.115, h * 0.5, 0.012, c.x + sx * (r + 0.036), c.y + h * 0.55, c.z + cz * (r + 0.036), Q.GLASS, a)); } };

// ---- turrets. wall(a, y): the armour at bearing a (0 = ahead, + = left) and height y over the ring -> { c, n }
export function mbtTurret(Q, tu, O, { ty0, tz, hat, sgt, cup, roof, wall, era, rk, kz }) {
  const aerial = (...a) => rk || mast(...a); // (no aerials under a rocket launcher)
  const o = [], H = tu.H, kx = tu.W / O.W, top = (x, z) => { const y = roof(x, z); return y === null ? ty0 + H * 0.8 : y; };
  if (tu.type === 't62') {
    hatch(Q, o, hat.x, hat.y + 0.05, hat.z, 0.29, 0); o.push(turnY(Q, [[0.36, -0.1], [0.36, 0.05], [0.33, 0.07], [0.3, 0.07]], hat.x, hat.y, hat.z, Q.PAINT, 28)); // the loader's turning hatch ring, which carries the machine gun
    cupola(Q, o, cup, 5, 0.36, 0.12); { const x = cup.x + 0.02, z = cup.z + 0.36, y = cup.y + 0.33; lamp(Q, o, x, y, z, 0.13, FILTER, 0.12); } // the commander's searchlight
    dome(Q, o, sgt.x, sgt.y, sgt.z, 0.1, 0.07); o.push(Q.boxM(0.1, 0.05, 0.03, sgt.x, sgt.y + 0.09, sgt.z + 0.09, Q.GLASS));
    { const z = tz + kz(-0.88), y = top(0, z); o.push(turnY(Q, [[0.17, -0.06], [0.17, 0.05], [0.13, 0.1], [0.05, 0.12], [0, 0.12]], 0, y, z, Q.PAINT, 22)); // ventilator, the port for spent cases behind it
      const w = wall(Math.PI, H * 0.45); if (w) o.push(Q.orientedBox(0.36, 0.26, 0.05, w.c, w.n, Q.PAINT), Q.orientedBox(0.3, 0.2, 0.07, w.c, w.n, shade(Q, 0.94)), Q.orientedBox(0.34, 0.03, 0.1, w.c.clone().add(V(0, 0.13, 0.03)), w.n, Q.METAL)); }
    if (era === 'none') for (const s of [1, -1]) for (const [a0, a1, y] of [[0.75, 1.25, 0.44], [1.5, 2.0, 0.44], [2.25, 2.65, 0.44]]) { // grab rails round the casting
      const P = []; for (let i = 0; i <= 6; i++) { const w = wall(s * lerp(a0, a1, i / 6), H * y); if (w) P.push(w.c.addScaledVector(w.n, i && i < 6 ? 0.075 : 0)); } if (P.length > 3) o.push(tube(Q, P, 0.013, Q.PAINT, 24)); }
    for (const s of [1, -1]) for (const a of [0.62, 2.4]) { const w = wall(s * a, H * 0.7); if (w) o.push(Q.orientedBox(0.05, 0.1, 0.09, w.c, w.n, Q.PAINT)); }
    { const z = tz + kz(-0.72), x = 0.42 * kx; aerial(Q, o, x, top(x, z), z, 1.9); }
    { const w = wall(Math.PI - 0.55, H * 0.3); if (w) { const P = []; for (let i = -5; i <= 5; i++) { const q = wall(Math.PI + i * 0.13, H * 0.22); if (q) P.push(q.c.addScaledVector(q.n, 0.09)); } if (P.length > 6) o.push(tube(Q, P, 0.075, Q.PAINT, 26)); } } // the snorkel's roll round the back
    return o;
  }
  if (tu.type === 't72') {
    // commander's turning cupola on the right, with periscopes; the gunner's hatch on the left; sights
    o.push(turnY(Q, [[0.47, -0.12], [0.47, 0.03], [0.42, 0.07], [0.33, 0.07]], cup.x, cup.y, cup.z, Q.PAINT, 30)); cupola(Q, o, { x: cup.x, y: cup.y + 0.03, z: cup.z }, 5, 0.38, 0.11); lamp(Q, o, cup.x + 0.02, cup.y + 0.27, cup.z + 0.4, 0.075, FILTER, 0.08);
    hatch(Q, o, hat.x, hat.y + 0.04, hat.z, 0.29, 0); o.push(turnY(Q, [[0.36, -0.1], [0.36, 0.045], [0.3, 0.045]], hat.x, hat.y, hat.z, Q.PAINT, 28));
    { const { x, y, z } = sgt; o.push(Q.boxM(0.34, 0.4, 0.42, x, y - 0.03, z, Q.PAINT), Q.boxM(0.38, 0.025, 0.5, x, y + 0.18, z + 0.03, shade(Q, 1.04)), Q.boxM(0.26, 0.15, 0.02, x, y + 0.08, z + 0.212, Q.GLASS), Q.boxM(0.02, 0.17, 0.05, x + 0.04, y + 0.08, z + 0.22, Q.PAINT)); for (const q of [-1, 1]) o.push(Q.boxM(0.025, 0.2, 0.1, x + q * 0.175, y + 0.07, z + 0.23, Q.PAINT)); } // Sosna-U in its armoured box
    { const x = 0.24 * kx, z = tz + kz(0.62), y = top(x, z); o.push(Q.boxM(0.2, 0.17, 0.26, x, y + 0.06, z, Q.PAINT), Q.boxM(0.14, 0.08, 0.02, x, y + 0.08, z + 0.135, Q.GLASS)); } // the old gunner's sight
    { const x = -0.12 * kx, z = tz + kz(-0.72), y = top(x, z); o.push(Q.cylY(0.028, 0.62, x, y + 0.3, z, Q.PAINT, 10), Q.cylY(0.045, 0.12, x, y + 0.63, z, Q.DARK, 12), Q.boxM(0.14, 0.1, 0.14, x, y + 0.03, z, Q.PAINT)); aerial(Q, o, 0.62 * kx, top(0.62 * kx, tz + kz(-0.8)), tz + kz(-0.8), 1.7); } // wind sensor
    for (const [x, z] of [[0, 0.36], [0, 0.08], [0, -0.2]]) { const X = x * kx, Z = tz + kz(z), y = top(X, Z); for (const s of [-1, 1]) o.push(Q.boxM(0.2, 0.05, 0.24, X + s * 0.11, y + 0.02, Z, shade(Q, 0.95))); } // blocks on the roof
    // boxes along both sides, the wading tube across the back, bars behind them
    const R = tu.W / 2; for (const s of [1, -1]) {
      const z0 = tz + kz(0.28), z1 = tz + kz(-1.5), n = 3, y0 = ty0 + H * 0.14, h = H * 0.68, xa = R * 0.94, xb = R * 0.94 - 0.12, w = 0.36; for (let i = 0; i < n; i++) { const a = lerp(z0, z1, (i + 0.02) / n), b = lerp(z0, z1, (i + 0.98) / n), xo = u => s * (lerp(xa, xb, u * u) + 0.0), P = (z, u) => { const x = xo(u) + s * 0.0; return [V(x, y0, z), V(x + s * w, y0 + 0.02, z), V(x + s * w, y0 + h * 0.8, z), V(x + s * (w - 0.08), y0 + h, z), V(x - s * 0.1, y0 + h, z)]; };
        o.push(prism(Q, P(a, i / n), P(b, (i + 1) / n), shade(Q, i % 2 ? 0.97 : 1.02))); const m = (a + b) / 2, xm = xo((i + 0.5) / n) + s * w; for (const q of [-0.3, 0.3]) o.push(Q.boxM(0.02, 0.1, 0.05, xm + s * 0.006, y0 + h * 0.72, m + q * (a - b), Q.METAL)); o.push(Q.boxM(0.012, 0.02, Math.abs(a - b) * 0.7, xm + s * 0.004, y0 + h * 0.3, m, shade(Q, 0.86))); }
      if (tu.H > 0.35) o.push(Q.boxM(0.5, 0.04, 0.06, s * (R * 0.8), y0 - 0.02, lerp(z0, z1, 0.3), Q.METAL), Q.boxM(0.6, 0.04, 0.06, s * (R * 0.78), y0 - 0.02, lerp(z0, z1, 0.8), Q.METAL));
    }
    { const z = tz + kz(-1.5) - 0.02, y = ty0 + H * 0.52; o.push(Q.cylX(0.12, R * 1.25, 0, y + 0.12, z, Q.PAINT, 24), Q.cylX(0.095, R * 1.35, 0, y - 0.14, z + 0.03, Q.PAINT, 22)); for (const x of [-0.5, 0, 0.5]) o.push(Q.cylX(0.132, 0.05, x * R, y + 0.12, z, Q.METAL, 24), Q.boxM(0.05, 0.4, 0.05, x * R, y, z + 0.14, Q.METAL)); }
    return o;
  }
  // Leopard 2A4: the EMES 15's box let into the front of the roof, the panoramic sight, hatches, launchers, baskets, door
  const side = (z, y, s) => wall(null, y, s, z);
  { const { x, y } = sgt, w = 0.62 * kx, zf = tz + kz(1.33); o.push(Q.boxM(w, 0.13, 0.84, x, y + 0.02, zf - 0.42, Q.PAINT), Q.boxM(w + 0.02, 0.02, 0.86, x, y + 0.09, zf - 0.42, shade(Q, 1.04)));
    o.push(slab(Q, [[zf + 0.01, y + 0.06], [zf + 0.13, y - 0.24], [zf - 0.05, y - 0.24], [zf - 0.05, y + 0.06]], x - w * 0.4, x + w * 0.4, Q.DARK), Q.boxM(w * 0.62, 0.19, 0.02, x - w * 0.03, y - 0.1, zf + 0.09, Q.GLASS)); for (const s of [-1, 1]) o.push(slab(Q, [[zf + 0.03, y + 0.08], [zf + 0.2, y - 0.27], [zf - 0.05, y - 0.27], [zf - 0.05, y + 0.08]], x + s * w * 0.42, x + s * w * 0.5, Q.PAINT)); o.push(Q.boxM(w, 0.03, 0.14, x, y - 0.26, zf + 0.12, Q.PAINT)); }
  { const x = -0.62 * kx, z = tz + kz(0.12), y = top(x, z); o.push(Q.cylY(0.16, 0.1, x, y + 0.04, z, Q.PAINT, 26), Q.cylY(0.125, 0.2, x, y + 0.18, z, Q.PAINT, 26), turnY(Q, [[0.13, 0], [0.12, 0.05], [0.07, 0.08], [0, 0.085]], x, y + 0.28, z, Q.PAINT, 24), Q.boxM(0.13, 0.11, 0.03, x, y + 0.2, z + 0.115, Q.GLASS)); } // PERI R17
  cupola(Q, o, cup, 7, 0.37, 0.08); hatch(Q, o, hat.x, hat.y + 0.03, hat.z, 0.29, 0); o.push(turnY(Q, [[0.37, -0.04], [0.37, 0.04], [0.31, 0.04]], hat.x, hat.y, hat.z, Q.PAINT, 28), Q.boxM(0.16, 0.08, 0.08, hat.x, hat.y + 0.04, hat.z + 0.42, Q.PAINT), Q.boxM(0.12, 0.04, 0.012, hat.x, hat.y + 0.05, hat.z + 0.462, Q.GLASS));
  { const x = -0.12 * kx, z = tz + kz(0.95), y = top(x, z); o.push(Q.boxM(0.16, 0.12, 0.3, x + 0.35, y + 0.05, z, Q.PAINT), Q.boxM(0.1, 0.05, 0.02, x + 0.35, y + 0.06, z + 0.155, Q.GLASS)); } // the auxiliary sight's cover
  { const y = top(0, tz + kz(-1.4)); for (const [x, z, w, l] of [[0.34, -1.3, 0.5, 0.62], [-0.34, -1.3, 0.5, 0.62], [0, -2.25, 1.35, 0.92]]) o.push(Q.boxM(w * kx, 0.025, l, x * kx, y + 0.012, tz + kz(z), shade(Q, 1.03))); for (const x of [-0.5, 0, 0.5]) for (const z of [-1.9, -2.6]) o.push(Q.cylY(0.022, 0.03, x * kx, y + 0.035, tz + kz(z), Q.METAL, 8)); // panels over the ammunition
    for (const s of [1, -1]) for (const z of [0.9, -2.5]) { const X = s * 0.88 * kx, Z = tz + kz(z); o.push(Q.boxM(0.04, 0.1, 0.12, X, top(X, Z) + 0.03, Z, Q.PAINT)); } }
  for (const s of [1, -1]) {
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const w = side(tz + kz(-1.25 - i * 0.24 - r * 0.1), H * (0.36 + r * 0.24), s); if (!w) continue; // eight launchers a side, in two rows, turned outwards and up
      const d = w.n.clone().setY(0).normalize().multiplyScalar(0.75).add(V(0, 0.5, 0.45)).normalize(), g = new THREE.CylinderGeometry(0.048, 0.044, 0.25, 12); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)); const c = w.c.clone().addScaledVector(d, 0.1); g.translate(c.x, c.y, c.z); o.push(Q.paint(g, Q.PAINT)); const g2 = new THREE.CylinderGeometry(0.038, 0.038, 0.01, 12); g2.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)); const e = w.c.clone().addScaledVector(d, 0.226); g2.translate(e.x, e.y, e.z); o.push(Q.paint(g2, Q.DARK)); }
    for (const [z0, z1, y] of [[0.05, -0.75, 0.5]]) { const a = side(tz + kz(z0), H * y, s), b = side(tz + kz(z1), H * y, s); if (a && b) handle(Q, o, a.c, b.c, a.n, 0.07); }
    { const w = side(tz + kz(0.95), H * 0.62, s); if (w) o.push(Q.orientedBox(0.05, 0.12, 0.1, w.c, w.n, Q.PAINT)); }
  }
  { const w = side(tz + kz(-0.72), H * 0.36, 1); if (w && era === 'none') o.push(Q.orientedBox(0.5, 0.34, 0.03, w.c, w.n, Q.PAINT), Q.orientedBox(0.44, 0.28, 0.05, w.c, w.n, shade(Q, 1.03))); } // the loader's ammunition port
  { const z = tz - tu.Lr, y0 = ty0 + H * 0.2, W = tu.W * 0.34, h = H * 0.62; for (const s of [1, -1]) { const x0 = s * 0.08, x1 = s * W * 1.02; // two baskets on the back plate
      for (const y of [0, 0.33, 0.66, 1]) o.push(bar(Q, V(x0, y0 + h * y, z - 0.3), V(x1, y0 + h * y, z - 0.3), 0.011, Q.PAINT), bar(Q, V(x1, y0 + h * y, z - 0.3), V(x1, y0 + h * y, z + 0.02), 0.011, Q.PAINT), bar(Q, V(x0, y0 + h * y, z - 0.3), V(x0, y0 + h * y, z + 0.02), 0.011, Q.PAINT));
      for (let i = 0; i <= 5; i++) { const x = lerp(x0, x1, i / 5); o.push(bar(Q, V(x, y0, z - 0.3), V(x, y0 + h, z - 0.3), 0.009, Q.PAINT), bar(Q, V(x, y0, z - 0.3), V(x, y0, z + 0.02), 0.009, Q.PAINT)); } o.push(Q.boxM(Math.abs(x1 - x0) * 0.86, h * 0.42, 0.2, (x0 + x1) / 2, y0 + h * 0.22, z - 0.16, Q.CAN)); } }
  for (const s of [1, -1]) { const x = s * 0.8 * kx, z = tz + kz(-2.72); aerial(Q, o, x, top(x, z), z, 1.9); } { const x = 0, z = tz + kz(-2.78), y = top(x, z); o.push(Q.cylY(0.022, 0.5, x, y + 0.24, z, Q.PAINT, 8), Q.cylY(0.04, 0.1, x, y + 0.52, z, Q.DARK, 10)); }
  return o;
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
export function mbtCage(Q, { tz, ty0, H, W, z, tris }) { const y0 = ty0 + H * 0.1, h = Math.max(0.3, H * 0.86), x = W * 0.5; return ['r', 1, -1].map(k => k === 'r' ? cageRun(Q, V(x, y0, z - 0.42), V(-x, y0, z - 0.42), h, V(0, 0, -1), tris, 1.3) : cageRun(Q, V(k * (x + 0.02), y0, z + 0.05), V(k * (x + 0.02), y0, z - 0.4), h, V(k, 0, 0), tris, 1.3)); }

// ---- the armour round the gun, tipping with it. z = the front plate at the bore's height, z1 = where the tube comes out
export function mbtMant(Q, type, { gx, gy, z, z1, mw, mh, k }) {
  const o = [], L = z1 - z, ring = (zz, w, h, c, dy = 0) => [[-0.5 + c, -0.5], [0.5 - c, -0.5], [0.5, -0.5 + c], [0.5, 0.5 - c], [0.5 - c, 0.5], [-0.5 + c, 0.5], [-0.5, 0.5 - c], [-0.5, -0.5 + c]].map(([x, y]) => V(gx + x * w, gy + y * h + dy, zz)), hull = (R, col = Q.PAINT) => { for (let i = 0; i + 1 < R.length; i++) o.push(prism(Q, R[i], R[i + 1], col)); };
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
export function mbtHull(Q, cab, { W, yt, yb, zN, zfT, zrT, zR0, tz, swept, on, top, trackX, tw, ends, tail, fend, front, runTop }) {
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
    const e1 = tz - swept - 0.1, e0 = zrT + 0.08, el = e1 - e0; if (el > 0.6) { const w = Math.min(W * 0.9, 1.8), zr = lerp(e0, e1, 0.55), zg = lerp(e0, e1, 0.17); louvres(Q, o, 0, top(zr), zr, w, el * 0.28, 9); louvres(Q, o, 0, top(zg), zg, w, el * 0.24, 8); for (const s of [1, -1]) o.push(Q.boxM(w * 0.47, 0.025, el * 0.24, s * w * 0.25, top(e1) + 0.012, lerp(e0, e1, 0.86), Q.PAINT)); bolts(Q, o, V(0, top(zg) + 0.01, lerp(e0, e1, 0.36)), UP, V(1, 0, 0), V(0, 0, 1), w, el * 0.06, 8, 1); }
    if (fend) { const { y, z0, z1, x1 } = fend, x0 = W / 2 + 0.02, xm = (x0 + x1) / 2, w = (x1 - x0) * 0.9, Lz = z1 - z0; // right: three flat fuel tanks and a bin; left: bins, the exhaust's box
      for (const [s, u, l, h] of [[-1, 0.7, 0.15, 0.24], [-1, 0.51, 0.17, 0.24], [-1, 0.32, 0.17, 0.24], [1, 0.72, 0.17, 0.2], [1, 0.52, 0.17, 0.26], [1, 0.33, 0.15, 0.2]]) { const z = z0 + Lz * u, len = l * Lz;
        if (s < 0) { o.push(slab(Q, [[z - len / 2, y], [z - len / 2, y + h - 0.05], [z - len / 2 + 0.05, y + h], [z + len / 2 - 0.05, y + h], [z + len / 2, y + h - 0.05], [z + len / 2, y]], s * (xm - w / 2), s * (xm + w / 2), Q.PAINT), Q.cylY(0.045, 0.03, s * xm, y + h + 0.01, z + len * 0.3, Q.METAL, 12)); for (const q of [-0.32, 0.32]) o.push(Q.boxM(w + 0.02, h + 0.015, 0.04, s * xm, y + h / 2, z + q * len, shade(Q, 0.8))); for (const q of [-0.15, 0.15]) o.push(Q.boxM(w * 0.86, 0.02, 0.03, s * xm, y + h, z + q * len, Q.PAINT)); }
        else bin(Q, o, s * xm, y, z, w, h, len, s, 3); }
      { const z = z0 + Lz * 0.14; bin(Q, o, -xm, y, z, w, 0.2, Lz * 0.13, -1, 2); }
      const P = [0.05, 0.12, 0.2, 0.28, 0.36].map((u, i) => V(xm + (i % 2 ? 0.1 : -0.1), y + 0.285, z0 + Lz * (0.44 + u * 0.4))); o.push(tube(Q, P, 0.018, Q.METAL, 30)); }
    // two drums and the log at the stern
    { const R = 0.24, y = yt + 0.14, z = zR0 - R - 0.1, l = 0.86; for (const s of [1, -1]) { const x = s * (l / 2 + 0.09); o.push(Q.cylX(R, l, x, y, z, Q.PAINT, 30)); for (const e of [-0.49, -0.3, 0, 0.3, 0.49]) o.push(Q.cylX(R + (Math.abs(e) > 0.4 ? 0.012 : 0.009), 0.03, x + e * l, y, z, Math.abs(e) === 0.3 ? Q.METAL : Q.PAINT, 30)); for (const e of [-0.3, 0.3]) o.push(slab(Q, [[zR0 + 0.03, y - 0.05], [zR0 + 0.03, y - 0.42], [z, y - R - 0.05], [z - R * 0.8, y - R * 0.75], [z - R * 0.65, y - R * 0.62], [z, y - R + 0.005], [z + R * 0.75, y - R * 0.6]], x + e * l - 0.02, x + e * l + 0.02, Q.METAL)); o.push(Q.cylX(0.04, 0.02, x + s * (l / 2 + 0.01), y + 0.1, z, Q.METAL, 12)); }
      const yl = y - R - 0.26; o.push(Q.cylX(0.11, W * 1.0, 0, yl, tail(yl) - 0.13, Q.WOOD, 16)); for (const s of [1, -1]) o.push(Q.cylX(0.118, 0.04, s * W * 0.3, yl, tail(yl) - 0.13, Q.METAL, 16)); }
    for (const s of [1, -1]) if (fend) o.push(Q.boxM(0.09, 0.08, 0.05, s * (E - 0.12), fend.y + 0.06, fend.z0 + 0.04, red));
    return o;
  }
  if (cab === 't72') {
    { const z = Math.max(zfT - 0.1, tz + 1.62), y = Math.min(top(z), (on(0, z) || { y: yt }).y); hatch(Q, o, 0, y + 0.03, z, 0.27, Math.PI / 2); o.push(Q.boxM(0.3, 0.12, 0.1, 0, y + 0.03, z + 0.36, Q.PAINT), Q.boxM(0.24, 0.05, 0.015, 0, y + 0.05, z + 0.415, Q.GLASS)); } // driver on the centre line
    if (fend) { const { y, z0, z1, x1 } = fend, h = yt - y, x0 = W / 2 - 0.01, a = z0 + 0.1, b = Math.min(z1 - 0.15, zfT + 0.55); // tanks and bins fill the fenders up to the deck
      for (const s of [1, -1]) { o.push(slab(Q, [[a, y - 0.01], [a, yt - 0.08], [a + 0.08, yt - 0.01], [b - 0.75, yt - 0.01], [b, y + h * 0.35], [b + 0.1, y - 0.01]], s * x0, s * x1, Q.PAINT)); const w = x1 - x0 - 0.12, xm = (x0 + x1) / 2, n = 5, l = (b - 0.8 - a) / n; for (let i = 0; i < n; i++) { const z = a + l * (i + 0.5) + 0.04; o.push(Q.boxM(w, 0.022, l - 0.06, s * xm, yt, z, shade(Q, i % 2 ? 0.96 : 1.03))); if (i % 2 === (s > 0 ? 1 : 0)) o.push(Q.cylY(0.05, 0.03, s * xm, yt + 0.02, z, Q.METAL, 14)); else for (const q of [-0.25, 0.25]) o.push(Q.boxM(0.05, 0.02, 0.14, s * (xm + w * 0.3), yt + 0.015, z + q * l, Q.METAL)); }
        const n2 = 9; for (let i = 0; i < n2; i++) o.push(Q.boxM(0.012, h * 0.8, 0.012, s * (x1 + 0.004), y + h * 0.5, lerp(a + 0.1, b - 0.8, i / (n2 - 1)), Q.DARK)); } }
    // the nose of the fenders: rounded, reaching past the glacis
    guard(F, 1, 1.5, tw + 0.16, trackX + 0.03, ro(F) + 0.08); for (const s of [1, -1]) o.push(slab(Q, Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 1.5; return [F.z + Math.sin(a) * (ro(F) + 0.08), F.y + Math.cos(a) * (ro(F) + 0.08)]; }).concat([[F.z, F.y]]), s * (trackX - tw / 2 - 0.05), s * (trackX - tw / 2 - 0.035), Q.PAINT));
    for (const s of [1, -1]) { const z = lerp(zfT, zN, 0.62), x = s * W * 0.4, p = on(x, z); if (p) { lamp(Q, o, x, p.y + 0.22, z, 0.09, s > 0 ? GLOW : FILTER); const G = [[-0.15, 0], [-0.15, 0.26], [0, 0.36], [0.15, 0.26], [0.15, 0]].map(([q, h]) => V(x + q, p.y + h, z + 0.12)); o.push(tube(Q, G, 0.013, Q.PAINT, 24)); } const z2 = lerp(zfT, zN, 0.9), q = on(s * W * 0.32, z2); if (q) tow(Q, o, s * W * 0.32, q.y, z2 + 0.06, 1); tow(Q, o, s * W * 0.34, yb + 0.34, tail(yb + 0.34), -1); }
    { const y = lerp(yb, yt, 0.3), z = front(y); o.push(Q.boxM(W * 0.86, 0.22, 0.05, 0, y - 0.02, z + 0.05, shade(Q, 0.9))); } // the dozer blade under the nose
    // engine deck: covers, two big grilles
    const e1 = tz - 1.5, e0 = zrT + 0.06, el = e1 - e0; if (el > 0.6) { const w = Math.min(W * 0.94, 1.95); for (const s of [1, -1]) louvres(Q, o, s * w * 0.25, top(e0), lerp(e0, e1, 0.34), w * 0.46, el * 0.6, 14); o.push(Q.boxM(w, 0.025, el * 0.26, 0, top(e1) + 0.012, lerp(e0, e1, 0.83), Q.PAINT)); for (const s of [1, -1]) o.push(Q.boxM(0.3, 0.02, 0.03, s * 0.4, top(e1) + 0.05, lerp(e0, e1, 0.83), Q.METAL)); }
    // the log and two drums' brackets behind, the round fan cover in the tail plate
    { const y = yt - 0.2, z = tail(y) - 0.2; o.push(Q.cylX(0.105, E * 1.72, 0, y, z, [0.24, 0.07, 0.035], 18)); for (const s of [1, -1]) { o.push(Q.cylX(0.113, 0.04, s * 0.55, y, z, Q.METAL, 18), Q.boxM(0.05, 0.07, 0.26, s * 0.55, y - 0.1, z + 0.08, Q.METAL)); const P = [V(s * 0.95, yt + 0.02, zR0 + 0.05), V(s * 0.95, yt + 0.12, zR0 - 0.25), V(s * 0.95, yt - 0.05, zR0 - 0.42), V(s * 0.95, yt - 0.3, zR0 - 0.3)]; o.push(tube(Q, P, 0.02, Q.METAL, 18)); }
      const y2 = lerp(yb, yt, 0.4); o.push(Q.cylX(0.16, W * 0.7, 0, y2, tail(y2) - 0.06, Q.PAINT, 24)); for (const s of [1, -1]) o.push(Q.boxM(0.1, 0.09, 0.05, s * (E - 0.18), yt - 0.12, (fend ? fend.z0 + 0.1 : zR0) - 0.02, red)); }
    // reactive panels on the front two thirds of the skirts: two rows, bevelled at the front
    if (fend) { const x = E + 0.075, y0 = runTop * 0.5, y1 = yt - 0.05, zb = zN - 0.35, za = zb - 4.0, n = 6, l = (zb - za) / n; for (const s of [1, -1]) for (let i = 0; i < n; i++) for (let r = 0; r < 2; r++) { const a = za + i * l + 0.012, b = a + l - 0.024, m = lerp(y0, y1, 0.5), lo = r ? m + 0.01 : y0, hi = r ? y1 : m - 0.01, last = i === n - 1; const P = last ? r ? [[a, lo], [b, lo], [b - l * 0.35, hi], [a, hi]] : [[a, lo], [a + l * 0.35, lo], [b, hi], [a, hi]] : [[a, lo], [b, lo], [b, hi], [a, hi]];
      o.push(slab(Q, P, s * x, s * (x + 0.06), shade(Q, (i + r) % 2 ? 0.97 : 1.03))); for (const [q, v] of [[0.1, 0.12], [0.1, 0.88]]) o.push(Q.cylX(0.014, 0.014, s * (x + 0.066), lerp(lo, hi, v), lerp(a, b, q), Q.METAL, 6)); } }
    return o;
  }
  // Leopard 2A4
  { const x = -W * 0.26, z = Math.min(zfT - 0.05, tz + 2.18), y = top(z); hatch(Q, o, x, y + 0.02, z, 0.28, 0); for (const i of [-1, 0, 1]) o.push(Q.boxM(0.2, 0.11, 0.1, x + i * 0.25, y + 0.03, z + 0.4 - Math.abs(i) * 0.07, Q.PAINT, i * 0.35), Q.boxM(0.155, 0.055, 0.015, x + i * 0.268, y + 0.045, z + 0.453 - Math.abs(i) * 0.07, Q.GLASS, i * 0.35)); }
  for (const s of [1, -1]) { const x = s * (E - 0.24), z = zN - 0.3, p = on(x, z) || on(s * W * 0.4, z); if (p) { lamp(Q, o, x, p.y + 0.17, z, 0.095); o.push(Q.boxM(0.09, 0.08, 0.1, x - s * 0.19, p.y + 0.12, z, Q.PAINT), Q.boxM(0.07, 0.055, 0.01, x - s * 0.19, p.y + 0.12, z + 0.053, [0.6, 0.22, 0.02])); const G = [[-0.13, 0], [-0.13, 0.24], [0, 0.31], [0.13, 0.24], [0.13, 0]].map(([a, h]) => V(x + a, p.y + h, z + 0.1)); o.push(tube(Q, G, 0.012, Q.PAINT, 24)); }
    const zm = zN - 0.95, m = on(x, zm); if (m) o.push(bar(Q, V(x + s * 0.1, m.y, zm), V(x + s * 0.2, m.y + 0.42, zm), 0.012, Q.METAL), Q.boxM(0.2, 0.14, 0.03, x + s * 0.2, m.y + 0.48, zm, Q.PAINT)); // mirror
    { const y = lerp(yb, yt, 0.42), zz = front(y); o.push(Q.boxM(0.06, 0.18, 0.18, s * W * 0.3, y, zz + 0.05, Q.PAINT), Q.cylX(0.045, 0.09, s * W * 0.3, y - 0.01, zz + 0.12, Q.METAL, 14)); tow(Q, o, s * W * 0.32, yb + 0.35, tail(yb + 0.35), -1); } }
  // grousers for ice across the glacis's foot, a seam, the bolted cover plates
  for (let r = 0; r < 2; r++) for (let i = -4; i <= 4; i++) { if (!i) continue; lay(i * 0.2, zN - 0.34 - r * 0.24, 0.15, 0.17, 0.05, Q.DARK, 0.02); } for (const u of [0.45]) for (let i = -9; i <= 9; i++) lay(i * W * 0.075, lerp(zfT, zN, u), 0.022, 0.022, 0.014, Q.METAL);
  // the thick boxes of the side skirts' front third
  { const x = E + 0.08, y1 = Math.min(yt - 0.12, runTop + 0.28), y0 = runTop * 0.52, zb = zN - 0.5, n = 3, l = 0.72; for (const s of [1, -1]) for (let i = 0; i < n; i++) { const b = zb - i * l, a = b - l + 0.03; o.push(slab(Q, i ? [[a, y0], [b, y0], [b, y1], [a, y1]] : [[a, y0], [b - 0.2, y0], [b, y0 + 0.22], [b, y1 - 0.16], [b - 0.4, y1], [a, y1]], s * x, s * (x + 0.1), shade(Q, i % 2 ? 0.97 : 1.02)), Q.boxM(0.02, 0.06, 0.12, s * (x + 0.108), y1 - 0.08, (a + b) / 2, Q.METAL), Q.boxM(0.02, 0.06, 0.12, s * (x + 0.108), y0 + 0.32, (a + b) / 2 - 0.05, Q.METAL)); } }
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) o.push(Q.boxM(0.014, 0.012, 0.5, s * (E + 0.02), yt - 0.1, zrT + 0.6 + i * 0.62, shade(Q, 0.85))); // rail under the deck's edge
  // engine deck: two round fan grilles, covers, inlets
  { const r = Math.min(0.46, W * 0.24), z = zrT + r + 0.16; for (const s of [1, -1]) { const x = s * (r + 0.06), y = top(z); o.push(Q.cylY(r + 0.05, 0.05, x, y + 0.02, z, Q.PAINT, 36), Q.cylY(r, 0.012, x, y + 0.047, z, Q.DARK, 36)); for (const q of [0.28, 0.5, 0.72, 0.93]) { const g = new THREE.TorusGeometry(r * q, 0.011, 5, 34); g.rotateX(Math.PI / 2); g.translate(x, y + 0.06, z); o.push(Q.paint(g, Q.PAINT)); } for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; o.push(Q.boxM(0.018, 0.014, r * 0.8, x + Math.sin(a) * r * 0.58, y + 0.06, z + Math.cos(a) * r * 0.58, Q.PAINT, a)); } o.push(Q.cylY(r * 0.2, 0.03, x, y + 0.055, z, Q.PAINT, 18)); }
    const z1 = z + r + 0.1, l = 0.55; for (const s of [1, -1]) { o.push(Q.boxM(W * 0.42, 0.028, l, s * W * 0.22, top(z1 + l / 2) + 0.012, z1 + l / 2, shade(Q, 1.03))); louvres(Q, o, s * (E - 0.34), top(z), z + 0.12, 0.42, 0.9, 10); } }
  // the tail: the wide cooling grille, lamps, a tow rope, the convoy lamp's plate
  { const y = lerp(yb, yt, 0.78), z = tail(y), w = W * 0.62, h = Math.min(0.34, (yt - yb) * 0.3); o.push(Q.boxM(w, h, 0.05, 0, y, z - 0.01, Q.DARK), Q.boxM(w + 0.08, 0.04, 0.09, 0, y + h / 2, z - 0.03, Q.PAINT), Q.boxM(w + 0.08, 0.04, 0.09, 0, y - h / 2, z - 0.03, Q.PAINT)); for (let i = 0; i < 7; i++) o.push(Q.boxM(w, 0.012, 0.07, 0, y - h / 2 + h * (i + 0.5) / 7, z - 0.045, shade(Q, 0.85), 0, -0.6)); for (const q of [-0.5, -0.17, 0.17, 0.5]) o.push(Q.boxM(0.03, h, 0.09, q * w, y, z - 0.03, Q.PAINT));
    for (const s of [1, -1]) { o.push(Q.boxM(0.16, 0.09, 0.06, s * (E - 0.2), yt - 0.16, zR0 - 0.03, Q.PAINT), Q.boxM(0.07, 0.06, 0.012, s * (E - 0.17), yt - 0.16, zR0 - 0.066, red)); if (B) o.push(Q.boxM(tw, 0.3, 0.02, s * trackX, runTop - 0.2, zR0 + 0.03, Q.RUBBER)); }
    const y3 = lerp(yb, yt, 0.42), zt = tail(y3) - 0.05; o.push(Q.cylZ(0.09, 0.1, 0, y3 + 0.08, zt, Q.PAINT, 18)); }
  return o;
}
// bars over the engine's sides of the T-72B3
export function hullBars(Q, { E, y0, y1, z0, z1, walls }) { return [1, -1].map(s => cageRun(Q, V(s * E, y0, z1), V(s * E, y0, z0), y1 - y0, V(s, 0, 0), walls, 0.9)); }
// where their engines breathe out. -> { outlets, geo, p }
export function mbtExhaust(Q, cab, { fend, zrT, zR0, yt, yb, W, E, tail, V3 }) {
  const geo = [], outlets = []; if (cab === 'leo2') { const y = lerp(yb, yt, 0.74), z = tail(y); for (const s of [1, -1]) { const x = s * W * 0.415; geo.push(Q.cylZ(0.15, 0.1, x, y, z - 0.03, Q.PAINT, 26), Q.cylZ(0.128, 0.02, x, y, z - 0.075, [0.006, 0.006, 0.006], 26)); for (const q of [-0.06, 0, 0.06]) geo.push(Q.boxM(0.24, 0.012, 0.03, x, y + q, z - 0.082, Q.METAL)); outlets.push({ p: V3(x, y, z - 0.12), d: V3(0, 0.12, -1).normalize(), r: 0.13 }); } return { geo, outlets, p: [W * 0.415, y, z] }; }
  const y = fend ? fend.y + 0.12 : yt - 0.16, z = zrT + 0.62, x = E - 0.16, l = 0.62; geo.push(slab(Q, [[z - l / 2, y - 0.12], [z - l / 2, y + 0.06], [z - l / 2 + 0.05, y + 0.11], [z + l / 2 - 0.05, y + 0.11], [z + l / 2, y + 0.06], [z + l / 2, y - 0.12]], x - 0.2, x + 0.17, [0.17, 0.12, 0.062]), Q.boxM(0.02, 0.13, l - 0.12, x + 0.175, y - 0.02, z, [0.006, 0.006, 0.006])); for (let i = 0; i < 5; i++) geo.push(Q.boxM(0.03, 0.13, 0.012, x + 0.18, y - 0.02, z + (i / 4 - 0.5) * (l - 0.14), [0.085, 0.07, 0.062]));
  outlets.push({ p: V3(x + 0.2, y - 0.02, z), d: V3(1, 0.12, -0.35).normalize(), r: 0.12 }); return { geo, outlets, p: [x, y, z] };
}
