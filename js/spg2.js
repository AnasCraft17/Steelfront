// More shapes of particular vehicles for the workshop's builder: the Karl-Gerät's mortar and decks, the 88 mm Flak 18 with the armoured
// Sd.Kfz. 8 under it ("Bufla"), and the fittings of the turretless Strv 103. Metres, z forward, x left, y up; see spg.js
import * as THREE from 'three';
import { tools } from './spg.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), WHITE = [0.62, 0.62, 0.58], WICKER = [0.3, 0.19, 0.075], WICKER2 = [0.2, 0.12, 0.045], BRASS = [0.5, 0.33, 0.1], BLACK = [0.008, 0.008, 0.008], S2 = [1, -1];
const lathe = (q, prof, z0, x, y, col, seg = 32) => { const g = new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), seg); g.rotateX(Math.PI / 2); g.translate(x, y, z0); return q.paint(g, col); }; // [r, z]: from the axis at the front end round to the rear
const hand = (q, t, o, x, y, z, r = 0.16) => { o.push(t.ring(r, 0.014, x, y, z, q.METAL, 'x'), t.tube(V(x, y, z), V(x - Math.sign(x) * 0.16, y, z), 0.022, q.METAL, 8)); for (const a of [0.3, 2.4, 4.5]) o.push(t.tube(V(x, y, z), V(x, y + Math.cos(a) * r, z + Math.sin(a) * r), 0.01, q.METAL, 5)); };
const grate = (q, o, x0, x1, z0, z1, y) => { const w = Math.abs(x1 - x0), xm = (x0 + x1) / 2, l = z1 - z0; o.push(q.boxM(w, 0.02, l, xm, y - 0.03, (z0 + z1) / 2, q.DARK)); for (let z = z0 + 0.05; z < z1; z += 0.12) o.push(q.boxM(w, 0.03, 0.022, xm, y - 0.005, z, q.METAL)); for (const x of [x0, x1]) o.push(q.boxM(0.04, 0.09, l, x, y - 0.03, (z0 + z1) / 2, q.PAINT)); };

// ------------------------------------------------------------------------------------------------- Karl-Gerät: the 60 cm mortar
export const KARL_X = 0.98; // the cheeks' place
export function karlMount(q, { y0, H, tz }) {
  const { boxM, cylX, cylY, PAINT, DARK, METAL } = q, t = tools(q), o = [], gy = y0 + H * 0.95, X = KARL_X;
  o.push(boxM(2 * X + 0.24, 0.16, 4.3, 0, y0 + 0.08, tz + 0.1, PAINT));
  for (const s of S2) {
    o.push(t.slab([[-2.0, 0.14], [2.3, 0.14], [2.2, 0.42], [1.2, 0.6], [0.45, H * 0.95 + 0.28], [-0.45, H * 0.95 + 0.28], [-1.2, 0.75], [-1.95, 0.45]].map(([z, y]) => [z + tz, y + y0]), s * X - 0.07, s * X + 0.07));
    o.push(cylX(0.36, 0.2, s * X, gy, tz, PAINT, 30), cylX(0.27, 0.25, s * X, gy, tz, METAL, 26), cylX(0.1, 0.3, s * X, gy, tz, DARK, 16)); for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI; o.push(cylX(0.022, 0.23, s * X, gy + Math.cos(a) * 0.315, tz + Math.sin(a) * 0.315, METAL, 6)); }
    for (const z of [-1.5, -0.8, 1.0, 1.7]) o.push(boxM(0.05, 0.34, 0.06, s * (X + 0.09), y0 + 0.3, tz + z, PAINT)); for (let i = 0; i < 11; i++) o.push(cylX(0.018, 0.03, s * (X + 0.075), y0 + 0.2, tz - 1.8 + i * 0.4, METAL, 6));
    // the laying gear: gearbox, big handwheel, dial
    o.push(boxM(0.22, 0.42, 0.55, s * (X + 0.17), y0 + 0.62, tz + 0.8, PAINT), cylX(0.2, 0.1, s * (X + 0.2), y0 + 0.68, tz + 1.2, PAINT, 22), cylX(0.13, 0.13, s * (X + 0.2), y0 + 0.68, tz + 1.2, METAL, 18)); hand(q, t, o, s * (X + 0.46), y0 + 0.7, tz + 0.72, 0.3); hand(q, t, o, s * (X + 0.4), y0 + 0.42, tz + 1.15, 0.15);
  }
  o.push(boxM(0.36, 0.06, 0.36, X + 0.36, y0 + 0.36, tz - 0.05, DARK), boxM(0.34, 0.34, 0.05, X + 0.36, y0 + 0.56, tz - 0.25, DARK, 0, -0.12), t.tube(V(X + 0.05, y0 + 0.2, tz - 0.05), V(X + 0.36, y0 + 0.34, tz - 0.05), 0.04, METAL, 8), cylY(0.03, 0.5, X + 0.22, y0 + 1.0, tz + 0.42, METAL, 8), boxM(0.14, 0.12, 0.2, X + 0.22, y0 + 1.28, tz + 0.42, DARK));
  return o;
}
// what tips: the sleeve, the recoil gear's housing on top with the name on it, the breech
export function karlCradle(q, { gy, pz }) {
  const { boxM, cylX, cylZ, PAINT, DARK, METAL } = q, t = tools(q), o = [], at = (r, l, x, y, z, c = PAINT, n = 30) => o.push(cylZ(r, l, x, gy + y, pz + z, c, n));
  at(0.71, 3.0, 0, 0, 1.0); at(0.75, 0.12, 0, 0, 2.48); at(0.75, 0.1, 0, 0, 0.9); at(0.77, 0.14, 0, 0, -0.45); at(0.66, 0.5, 0, 0, -0.7, METAL);
  o.push(boxM(1.28, 1.16, 0.62, 0, gy, pz - 1.2, PAINT), boxM(0.9, 0.86, 0.12, 0, gy + 0.02, pz - 1.55, METAL), boxM(0.62, 0.62, 0.05, 0, gy + 0.02, pz - 1.63, DARK), cylX(0.09, 1.5, 0, gy - 0.3, pz - 1.35, METAL, 16)); for (const s of S2) for (const y of [-0.45, 0.45]) at(0.05, 0.08, s * 0.54, y, -1.53, METAL, 8);
  // housing with a gabled roof
  const y1 = 0.56, y2 = 1.12, y3 = 1.24, z0 = 0.62, z1 = 2.55, X = 0.6, sh = new THREE.Shape([[-X, 0.2], [X, 0.2], [X, y2], [X * 0.45, y3], [-X * 0.45, y3], [-X, y2]].map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false }); g.translate(0, gy, pz + z0); g.deleteAttribute('uv'); o.push(q.paint(g, PAINT));
  o.push(boxM(2 * X + 0.05, 0.05, z1 - z0 + 0.04, 0, gy + y1 + 0.02, pz + (z0 + z1) / 2, PAINT)); for (const z of [z0 + 0.02, z1 - 0.02]) o.push(boxM(2 * X + 0.05, y2 - y1, 0.05, 0, gy + (y1 + y2) / 2, pz + z, PAINT));
  for (const x of [-0.36, 0, 0.36]) { at(0.14, 0.34, x, 0.84, z1 + 0.13, PAINT, 22); at(0.1, 0.38, x, 0.84, z1 + 0.15, METAL, 20); at(0.05, 0.42, x, 0.84, z1 + 0.16, DARK, 12); at(0.13, 0.2, x, 0.84, z0 - 0.08, METAL, 20); } // recoil cylinders
  for (const s of S2) { o.push(cylX(0.3, 0.12, s * 0.74, gy + 0.05, pz + 1.55, PAINT, 26), cylX(0.22, 0.17, s * 0.74, gy + 0.05, pz + 1.55, METAL, 24)); for (let i = 0; i < 8; i++) o.push(cylX(0.02, 0.03, s * (X + 0.02), gy + y1 + 0.07, pz + z0 + 0.12 + i * 0.24, METAL, 6)); for (const z of [z0 + 0.5, z1 - 0.5]) o.push(t.ring(0.055, 0.014, s * 0.3, gy + y3 + 0.02, pz + z, METAL, 'x')); }
  // "Eva" in white strokes: [z from the left edge, y] as read from outside
  const L = [[[[0.2, 0.28], [0, 0.28]], [[0, 0.28], [0, 0]], [[0, 0], [0.2, 0]], [[0, 0.14], [0.15, 0.14]]], [[[0.27, 0.18], [0.34, 0]], [[0.34, 0], [0.41, 0.18]]], [[[0.49, 0.18], [0.63, 0.18]], [[0.63, 0.18], [0.63, 0]], [[0.63, 0], [0.49, 0]], [[0.49, 0], [0.49, 0.1]], [[0.49, 0.1], [0.63, 0.1]]]].flat();
  for (const s of S2) for (const [a, b] of L) { const p = ([u, v]) => V(s * (X + 0.012), gy + 0.7 + v, pz + 1.6 - s * (0.32 - u) * -1 * -1), A = p(a), B = p(b); if (s > 0) { A.z = pz + 1.6 + 0.32 - a[0]; B.z = pz + 1.6 + 0.32 - b[0]; } else { A.z = pz + 1.6 - 0.32 + a[0]; B.z = pz + 1.6 - 0.32 + b[0]; } o.push(t.tube(A, B, 0.019, WHITE, 6)); }
  return o;
}
// the short fat tube, z from the trunnions to the muzzle
export const karlTube = (q, x, gy, z0, z1, cal) => { const l = z1 - z0, b = cal / 2; return [lathe(q, [[b, l - 0.01], [b + 0.13, l], [b + 0.15, l - 0.05], [b + 0.15, l - 0.2], [b + 0.17, l - 0.24], [b + 0.32, l - 1.35], [b + 0.33, l - 1.5], [b + 0.33, 0]].reverse(), z0, x, gy, q.PAINT, 36), lathe(q, [[b, l], [b, l - 1.2], [0, l - 1.2]], z0, x, gy, [0.03, 0.03, 0.03], 32)].map(g => { const S = g.clone(); return S; }); };
// decks, railings, ladder, the loading tray with a shell on its bridge at the tail
export function karlHull(q, { W, L, yt, tw, wy }) {
  const { boxM, cylX, cylY, cylZ, PAINT, DARK, METAL, LAMP } = q, t = tools(q), o = [], xi = W / 2 + 0.02, xo = W / 2 + tw + 0.34, R = -L / 2, F = L / 2, zA = R + 0.25, zB = F - 0.3;
  for (const s of S2) {
    grate(q, o, s * xi, s * xo, zA, zB, wy); for (let z = zA + 0.35; z < zB; z += 1.02) { o.push(t.slab([[z - 0.02, wy - 0.06], [z + 0.02, wy - 0.06], [z + 0.02, wy - 0.3], [z - 0.02, wy - 0.3]], s * xi, s * (xi + 0.12)), t.tube(V(s * xi, wy - 0.34, z), V(s * (xo - 0.12), wy - 0.06, z), 0.022, PAINT, 6)); }
    const n = 9, h = 0.72; for (let i = 0; i <= n; i++) { const z = zA + 0.05 + (zB - zA - 0.1) * i / n; o.push(t.tube(V(s * xo, wy, z), V(s * xo, wy + h, z), 0.017, PAINT, 6)); } for (const y of [0.4, h]) o.push(t.tube(V(s * xo, wy + y, zA + 0.05), V(s * xo, wy + y, zB - 0.05), 0.016, PAINT, 6));
    // side of the upper hull: bolted panels, long pipe, tool boxes
    for (let i = 0; i < 9; i++) { const z = R + 0.9 + i * (L - 1.8) / 8.3; o.push(boxM(0.02, yt - wy - 0.1, 0.95, s * (W / 2 + 0.008), (yt + wy) / 2, z, PAINT)); for (const k of [-0.42, 0.42]) for (const y of [0.28, 0.72]) o.push(cylX(0.016, 0.03, s * (W / 2 + 0.02), wy + (yt - wy) * y, z + k, METAL, 6)); }
    o.push(t.tube(V(s * (W / 2 + 0.1), wy + 0.14, R + 1.4), V(s * (W / 2 + 0.1), wy + 0.14, F - 1.6), 0.05, METAL, 12)); for (const z of [R + 2.2, F - 2.6]) o.push(boxM(0.34, 0.26, 0.95, s * (W / 2 + 0.24), wy + 0.13, z, PAINT), boxM(0.36, 0.03, 0.97, s * (W / 2 + 0.24), wy + 0.27, z, METAL));
    o.push(cylZ(0.11, 0.14, s * (W / 2 - 0.22), yt + 0.16, F - 0.24, PAINT, 18), cylZ(0.095, 0.02, s * (W / 2 - 0.22), yt + 0.16, F - 0.165, LAMP, 18), boxM(0.1, 0.2, 0.08, s * (W / 2 - 0.22), yt + 0.05, F - 0.3, PAINT));
    for (const z of [R - 0.02, F + 0.02]) o.push(t.ring(0.11, 0.028, s * 0.62, yt - 1.0, z, METAL, 'x'), boxM(0.1, 0.24, 0.05, s * 0.62, yt - 0.92, z, METAL));
  }
  // both ends: doors, bolts and a ladder
  for (const [z, d] of [[F, 1], [R, -1]]) { o.push(boxM(0.6, 0.5, 0.03, -0.45, yt - 0.42, z + d * 0.012, PAINT), boxM(0.03, 0.12, 0.05, -0.22, yt - 0.42, z + d * 0.035, METAL)); for (const y of [-0.24, -0.6]) o.push(boxM(0.14, 0.05, 0.04, -0.72, yt + y, z + d * 0.03, METAL));
    for (const x of [0.2, 0.55]) o.push(t.tube(V(x, yt + 0.02, z + d * 0.08), V(x, yt - 1.45, z + d * 0.14), 0.018, METAL, 6)); for (let i = 0; i < 6; i++) o.push(t.tube(V(0.2, yt - 0.1 - i * 0.24, z + d * (0.085 + i * 0.01)), V(0.55, yt - 0.1 - i * 0.24, z + d * (0.085 + i * 0.01)), 0.014, METAL, 6)); }
  // front deck: driver's hatch and louvres of the engine room
  o.push(boxM(0.75, 0.06, 0.95, 0.42, yt + 0.02, F - 1.0, PAINT), boxM(0.66, 0.04, 0.86, 0.42, yt + 0.06, F - 1.0, PAINT)); for (const x of [0.22, 0.62]) o.push(boxM(0.2, 0.1, 0.1, x, yt + 0.08, F - 0.46, DARK)); o.push(boxM(0.8, 0.03, 1.0, -0.42, yt + 0.01, F - 1.0, DARK)); for (let i = 0; i < 9; i++) o.push(boxM(0.78, 0.035, 0.05, -0.42, yt + 0.035, F - 1.44 + i * 0.11, PAINT, 0, 0.5));
  // the bridge at the tail: two rails on posts, cross beams, the tray with a shell, drums
  const a = R + 2.95, b = R + 0.05, y = yt + 0.62; for (const s of S2) { o.push(boxM(0.08, 0.12, a - b, s * 0.36, y, (a + b) / 2, PAINT), boxM(0.05, 0.05, a - b + 0.5, s * 0.3, y + 0.3, (a + b) / 2 - 0.1, METAL)); for (const z of [a - 0.1, (a + b) / 2, b + 0.25]) o.push(boxM(0.08, y - yt, 0.08, s * 0.36, (y + yt) / 2, z, PAINT), boxM(0.05, 0.3, 0.05, s * 0.34, y + 0.18, z, PAINT)); o.push(t.tube(V(s * 0.36, yt + 0.02, a - 0.75), V(s * 0.36, y, a - 0.15), 0.028, PAINT, 8)); }
  for (const z of [a - 0.1, (a + b) / 2, b + 0.25]) o.push(boxM(0.8, 0.08, 0.08, 0, y - 0.02, z, PAINT)); o.push(t.tube(V(0.75, yt, a - 0.05), V(0.75, yt + 1.0, a - 0.05), 0.035, PAINT, 8), t.tube(V(0.75, yt + 0.98, a - 0.05), V(0, yt + 1.02, a - 0.05), 0.03, PAINT, 8));
  { const g = new THREE.LatheGeometry([[0, -0.95], [0.27, -0.95], [0.29, -0.9], [0.29, 0.35], [0.24, 0.75], [0.12, 1.1], [0.04, 1.22], [0, 1.22]].map(([r, z]) => new THREE.Vector2(r, z)), 26); g.rotateX(Math.PI / 2); g.translate(0, y + 0.36, (a + b) / 2 + 0.1); o.push(q.paint(g, [0.05, 0.055, 0.05])); for (const z of [-0.75, 0.3]) o.push(cylZ(0.297, 0.05, 0, y + 0.36, (a + b) / 2 + 0.1 + z, BRASS, 26)); }
  for (const s of S2) { o.push(cylY(0.27, 0.62, s * 0.66, yt + 0.31, R + 0.42, DARK, 22)); for (const k of [0.12, 0.31, 0.5]) o.push(cylY(0.28, 0.025, s * 0.66, yt + k, R + 0.42, METAL, 22)); }
  for (const s of S2) o.push(boxM(0.42, 0.24, 0.8, s * 0.72, yt + 0.12, R + 1.5, PAINT), boxM(0.44, 0.03, 0.82, s * 0.72, yt + 0.25, R + 1.5, METAL));
  return o;
}

// ------------------------------------------------------------------------------------------------- 88 mm Flak 18 on its pedestal
// the shield: bottom and top edge ahead of the pedestal; its halves leave a slot for the barrel
const SH = { zb: 0.86, zt: 0.3, yb: 0.42, yt: 1.95, x: 1.08, slot: 0.2 }, shZ = y => SH.zb + (SH.zt - SH.zb) * (y - SH.yb) / (SH.yt - SH.yb);
export const flakShield = (y0, tz) => { const p = (x, y, d) => V(x, y0 + y, tz + shZ(y) + d), f = d => [p(-SH.x, SH.yb, d), p(SH.x, SH.yb, d), p(SH.x, SH.yt - 0.16, d), p(SH.x - 0.16, SH.yt, d), p(-SH.x + 0.16, SH.yt, d), p(-SH.x, SH.yt - 0.16, d)], A = f(0.012), B = f(-0.012); return [{ pts: A, lab: 'f' }, { pts: B, lab: 'r' }, ...A.map((a, i) => { const j = (i + 1) % A.length; return { pts: [a, A[j], B[j], B[i]], lab: 's' }; })]; };
export function flakMount(q, { y0, H, tz }) {
  const { boxM, cylX, cylY, PAINT, DARK, METAL, GLASS } = q, t = tools(q), o = [], gy = y0 + H * 0.95, p = (x, y, d = 0) => V(x, y0 + y, tz + shZ(y) + d);
  { const g = new THREE.LatheGeometry([[0.6, 0.02], [0.6, 0.07], [0.5, 0.09], [0.36, 0.3], [0.31, 0.62], [0.34, 0.66], [0.34, 0.74], [0, 0.74]].map(([r, y]) => new THREE.Vector2(r, y)), 32); g.translate(0, y0, tz); o.push(q.paint(g, PAINT)); }
  for (let i = 0; i < 14; i++) { const a = i / 7 * Math.PI; o.push(cylY(0.022, 0.03, Math.sin(a) * 0.54, y0 + 0.09, tz + Math.cos(a) * 0.54, METAL, 6)); } for (let i = 0; i < 6; i++) { const a = i / 3 * Math.PI; o.push(boxM(0.03, 0.4, 0.14, Math.sin(a) * 0.42, y0 + 0.28, tz + Math.cos(a) * 0.42, PAINT, a)); }
  for (const s of S2) { o.push(t.slab([[-0.36, 0.7], [0.3, 0.7], [0.2, H * 0.95 + 0.16], [-0.24, H * 0.95 + 0.16]].map(([z, y]) => [z + tz, y + y0]), s * 0.27 - 0.03, s * 0.27 + 0.03), cylX(0.13, 0.12, s * 0.28, gy, tz, METAL, 20), cylX(0.06, 0.16, s * 0.28, gy, tz, DARK, 12));
    o.push(boxM(0.2, 0.3, 0.3, s * 0.42, y0 + 0.78, tz - 0.05, PAINT)); hand(q, t, o, s * 0.68, y0 + 0.82, tz - 0.08, 0.15); hand(q, t, o, s * 0.62, y0 + 0.62, tz - 0.34, 0.11);
    // half of the shield, bent back at its outer edge, with struts, bolts and a sight flap
    const X = SH.x, a = SH.slot; o.push(t.plate(s > 0 ? [p(a, SH.yb), p(X, SH.yb), p(X, SH.yt - 0.16), p(X - 0.16, SH.yt), p(a, SH.yt)] : [p(-X, SH.yb), p(-a, SH.yb), p(-a, SH.yt), p(-X + 0.16, SH.yt), p(-X, SH.yt - 0.16)], 0.02));
    { const w = [p(s * X, SH.yb + 0.06), p(s * X, SH.yt - 0.18), p(s * (X + 0.05), SH.yt - 0.3, -0.42), p(s * (X + 0.05), SH.yb + 0.3, -0.36)]; o.push(t.plate(s > 0 ? w : w.reverse(), 0.016)); }
    for (const [y, x] of [[0.6, 0.95], [1.7, 0.85]]) o.push(t.tube(p(s * x, y, -0.02), V(s * 0.3, y0 + Math.min(1.2, y * 0.8 + 0.2), tz - 0.02), 0.022, METAL, 7)); for (const y of [0.52, 0.9, 1.3, 1.7]) for (const x of [0.28, 0.98]) o.push(t.tube(p(s * x, y, -0.02), p(s * x, y, 0.022), 0.016, METAL, 6));
    o.push(t.tube(p(s * 0.55, SH.yb, -0.03), V(s * 0.42, y0 + 0.08, tz + 0.5), 0.022, METAL, 7)); }
  o.push(t.plate([p(-SH.slot, SH.yt - 0.24), p(SH.slot, SH.yt - 0.24), p(SH.slot, SH.yt), p(-SH.slot, SH.yt)], 0.02)); { const c = p(0.6, 1.42, 0.02); o.push(boxM(0.2, 0.12, 0.03, c.x, c.y, c.z, DARK, 0, -0.35)); }
  // ready rounds in their rack behind the right half, seats
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { const y = y0 + 1.12 + i * 0.15, x = -0.62 - k * 0.15, z = tz + shZ(1.12 + i * 0.15) - 0.42; o.push(q.cylZ(0.055, 0.5, x, y, z, BRASS, 14), q.cylZ(0.06, 0.02, x, y, z - 0.25, METAL, 14)); } o.push(boxM(0.4, 0.03, 0.42, -0.7, y0 + 1.03, tz + 0.24, PAINT), boxM(0.03, 0.5, 0.36, -0.48, y0 + 1.25, tz + 0.2, PAINT));
  o.push(boxM(0.34, 0.05, 0.32, 0.72, y0 + 0.42, tz - 0.42, DARK), t.tube(V(0.72, y0 + 0.4, tz - 0.42), V(0.34, y0 + 0.24, tz - 0.12), 0.03, METAL, 8), boxM(0.12, 0.16, 0.16, 0.42, gy + 0.12, tz + 0.05, DARK), boxM(0.07, 0.05, 0.02, 0.42, gy + 0.15, tz + 0.14, GLASS));
  return o;
}
export function flakCradle(q, { gy, pz }) {
  const { boxM, cylX, cylZ, PAINT, DARK, METAL } = q, t = tools(q), o = [], C = (r, l, x, y, z, c = PAINT) => o.push(cylZ(r, l, x, gy + y, pz + z, c, 20));
  o.push(boxM(0.3, 0.14, 2.3, 0, gy - 0.17, pz + 0.55, PAINT)); for (const z of [0.1, 0.75, 1.4]) o.push(boxM(0.32, 0.34, 0.07, 0, gy - 0.05, pz + z, PAINT)); C(0.13, 0.4, 0, 0, 1.5);
  C(0.115, 1.6, 0, 0.27, 0.35); C(0.125, 0.06, 0, 0.27, 1.1, METAL); C(0.125, 0.06, 0, 0.27, -0.42, METAL); C(0.06, 0.12, 0, 0.27, 1.2, METAL); // recuperator over the barrel, recoil brake under it
  C(0.09, 1.7, 0, -0.33, 0.6); C(0.05, 0.3, 0, -0.33, 1.55, METAL); C(0.1, 0.05, 0, -0.33, 1.44, METAL);
  { const g = new THREE.TorusGeometry(0.52, 0.045, 6, 24, 1.9); g.rotateZ(Math.PI + 0.3); g.rotateY(-Math.PI / 2); g.translate(0.13, gy - 0.02, pz - 0.05); o.push(q.paint(g, DARK)); } // toothed elevation arc
  o.push(boxM(0.36, 0.38, 0.44, 0, gy, pz - 0.72, METAL), boxM(0.05, 0.05, 0.9, 0.24, gy - 0.12, pz - 1.2, METAL), boxM(0.05, 0.05, 0.9, -0.1, gy - 0.18, pz - 1.2, METAL), boxM(0.3, 0.02, 0.8, 0.07, gy - 0.18, pz - 1.25, PAINT), boxM(0.08, 0.1, 0.5, 0.26, gy + 0.05, pz - 1.0, PAINT), t.tube(V(0.26, gy + 0.05, pz - 1.2), V(0.26, gy + 0.05, pz - 1.75), 0.018, METAL, 7), cylX(0.03, 0.3, 0.2, gy + 0.2, pz - 0.75, METAL, 10));
  return o;
}
// the armoured Sd.Kfz. 8: bonnet widening from a narrow front, cab with a flap, round wings, sheet over the tracks, bed with wicker cases
export function buflaBody(q, c) {
  const { boxM, cylX, cylY, cylZ, orientedBox, PAINT, DARK, METAL, LAMP, RED, CHASSIS, WOOD } = q, t = tools(q), o = [], { D, yb, FW, tx } = c, F = c.L / 2, R = -F + 0.08, y0 = D - 0.18, z1 = F - 0.32, zc = F - 2.25, zr = F - 3.88, X = tx;
  const sec = (z, a, b, ya, yb1, dz = 0) => [V(a, ya, z), V(b, yb1, z + dz), V(-b, yb1, z + dz), V(-a, ya, z)], A = sec(z1, 0.44, 0.42, y0 - 0.06, D + 0.6, -0.2), B = sec(zc, 1.0, 0.92, y0, D + 0.71), E = sec(zr + 0.95, 1.14, 0.74, y0, D + 1.07), G = sec(zr, 1.14, 0.8, y0, D + 1.0, 0.42);
  for (const [n, P, Q1, z] of [['bonnet', A, B, 'Kap mesin'], ['cabF', B, E, 'Kabin'], ['cabR', E, G, 'Kabin']]) { const f = t.loft(P, Q1); o.push(q.solidGeo(f, PAINT)); c.plates.push(q.convexPlate(n, 'hull', f, l => l === 'f' ? c.t.uf : l === 'r' ? c.t.rear : l === 'u' ? c.t.roof : c.t.side, () => z, z, {})); }
  // front: two tall flaps with a middle seam, hinges, tow rail, number-plate board, lamps
  { const n = V(0, 0.24, 1).normalize(), at = (x, v, d = 0.01) => V(x, y0 + 0.02 + v * 0.74, z1 - 0.015 - v * 0.19).addScaledVector(n, d); for (const s of S2) { o.push(orientedBox(0.36, 0.62, 0.02, at(s * 0.2, 0.52), n, PAINT)); for (const v of [0.2, 0.85]) o.push(orientedBox(0.1, 0.05, 0.03, at(s * 0.36, v, 0.02), n, METAL)); } o.push(orientedBox(0.02, 0.66, 0.02, at(0, 0.52, 0.02), n, DARK), orientedBox(0.05, 0.12, 0.05, at(0, 0.5, 0.03), n, METAL)); }
  o.push(t.tube(V(-1.12, yb + 0.28, F + 0.04), V(1.12, yb + 0.28, F + 0.04), 0.045, PAINT, 14)); for (const s of S2) { o.push(t.tube(V(s * 0.36, yb + 0.28, F + 0.04), V(s * 0.36, yb + 0.26, F - 0.7), 0.04, PAINT, 10)); const x = s * 0.72; o.push(cylZ(0.1, 0.15, x, D + 0.12, F - 0.5, PAINT, 20), cylZ(0.088, 0.02, x, D + 0.12, F - 0.42, LAMP, 20), boxM(0.13, 0.05, 0.02, x, D + 0.17, F - 0.405, PAINT), cylY(0.02, 0.24, x, D - 0.06, F - 0.52, METAL, 8), t.tube(V(s * 1.05, D - 0.1, F - 0.45), V(s * 1.07, D + 0.42, F - 0.43), 0.009, METAL, 6), cylY(0.028, 0.05, s * 1.07, D + 0.44, F - 0.43, WHITE, 10)); }
  // bonnet's and cab's sides: doors, flaps with slits, hinges, louvre; roof hatch box
  const side = (P, Q1, s, u, v, w, h, d, col) => { const a = P[s > 0 ? 0 : 3].clone().lerp(P[s > 0 ? 1 : 2], v), b = Q1[s > 0 ? 0 : 3].clone().lerp(Q1[s > 0 ? 1 : 2], v), p = a.clone().lerp(b, u), up = P[s > 0 ? 1 : 2].clone().sub(P[s > 0 ? 0 : 3]), n = b.clone().sub(a).cross(up).normalize(); if (n.x * s < 0) n.negate(); return orientedBox(w, h, 0.02, p.addScaledVector(n, d), n, col); };
  for (const s of S2) { for (const u of [0.3, 0.68]) { o.push(side(A, B, s, u, 0.6, 0.52, 0.42, 0.008, PAINT), side(A, B, s, u, 0.42, 0.14, 0.03, 0.026, METAL)); for (const k of [-0.09, 0.09]) o.push(side(A, B, s, u + k, 0.86, 0.08, 0.045, 0.022, METAL)); } o.push(side(A, B, s, 0.985, 0.5, 0.012, 0.8, 0.008, DARK), side(B, E, s, 0.55, 0.42, 0.5, 0.62, 0.01, PAINT), side(B, E, s, 0.62, 0.4, 0.14, 0.03, 0.03, METAL), side(E, G, s, 0.2, 0.74, 0.34, 0.15, 0.012, PAINT), side(E, G, s, 0.2, 0.74, 0.22, 0.025, 0.026, DARK));
    for (let i = 0; i < 6; i++) o.push(side(A, B, s, 0.06 + i * 0.17, 0.05, 0.022, 0.022, 0.01, METAL), side(E, G, s, 0.08 + i * 0.16, 0.06, 0.022, 0.022, 0.01, METAL)); o.push(boxM(0.05, 0.035, 0.95, s * 1.2, D + 0.05, zr + 0.62, WOOD)); }
  { const a = B[1], b = E[1], n = V(0, b.z - a.z, a.y - b.y).normalize().negate(); if (n.y < 0) n.negate(); for (const x of [0.36, -0.36]) { const p = V(x, a.y + (b.y - a.y) * 0.62, a.z + (b.z - a.z) * 0.62); o.push(orientedBox(0.46, 0.3, 0.03, p.clone().addScaledVector(n, 0.012), n, PAINT), orientedBox(0.3, 0.04, 0.02, p.clone().addScaledVector(n, 0.032), n, DARK)); } o.push(boxM(0.5, 0.04, 0.5, 0.36, D + 1.075, zr + 0.72, PAINT), boxM(0.12, 0.03, 0.05, 0.36, D + 1.1, zr + 0.55, METAL)); }
  // wings over the front tyres running on over the tracks to the tail
  const wing = c.wing.filter(([z, y]) => z > FW.z - FW.r - 0.24 && (y > yb + 0.15 || z < FW.z)).map(([z, y]) => [z, y]), w0 = wing[0], path = [[R - 0.06, D - 0.42], [R + 0.06, D - 0.16], [R + 0.24, D + 0.0], [R + 0.45, D + 0.03], [w0[0] - 0.62, D + 0.03], [w0[0] - 0.4, D - 0.04], [w0[0] - 0.2, D - 0.22], [w0[0] - 0.08, Math.min(D - 0.4, w0[1])], ...wing];
  for (const s of S2) o.push(c.swp(path, 0.52, X, s)); o.push(boxM(2 * X - 0.3, 0.04, zr - R - 0.3, 0, D + 0.01, (zr + R + 0.3) / 2, PAINT)); for (let z = R + 0.5; z < zr; z += 0.24) for (const s of S2) o.push(boxM(0.4, 0.008, 0.02, s * (X - 0.28), D + 0.045, z, METAL));
  // wicker ammunition cases, one leaning over the tail
  const wick = (w, h, l, x, y, z, rx = 0) => { const g = [boxM(w, h, l, 0, 0, 0, WICKER)]; const n = Math.round(l / 0.1); for (let i = 0; i < n; i++) g.push(boxM(w + 0.016, h + 0.012, 0.028, 0, 0, -l / 2 + (i + 0.5) * l / n, i % 2 ? WICKER : WICKER2)); for (const k of [-0.28, 0, 0.28]) g.push(boxM(w + 0.026, 0.018, l + 0.01, 0, k * h, 0, WICKER2)); for (const k of [-0.32, 0.32]) g.push(boxM(w + 0.034, h + 0.03, 0.035, 0, 0, k * l, [0.1, 0.055, 0.025])); for (const q0 of g) { if (rx) q0.rotateX(rx); q0.translate(x, y, z); o.push(q0); } };
  for (const s of S2) { wick(0.3, 0.3, 1.05, s * (X - 0.2), D + 0.2, R + 1.0); wick(0.26, 0.28, 0.95, s * (X - 0.52), D + 0.19, R + 0.92); } wick(1.05, 0.34, 0.85, 0, D + 0.36, R + 0.42, 0.42); o.push(boxM(1.2, 0.05, 0.1, 0, D + 0.12, R + 0.1, METAL)); for (const s of S2) o.push(t.tube(V(s * 0.56, D + 0.03, R + 0.02), V(s * 0.56, D + 0.62, R - 0.16), 0.02, METAL, 7), cylZ(0.05, 0.03, s * (X - 0.14), D - 0.2, R - 0.09, RED, 14));
  // tail: cross beam, tow coupling with its springs, front axle's steering arms
  o.push(boxM(1.45, 0.16, 0.1, 0, yb + 0.3, R - 0.02, CHASSIS), cylZ(0.07, 0.24, 0, yb + 0.28, R - 0.12, METAL, 16), boxM(0.14, 0.12, 0.14, 0, yb + 0.28, R - 0.3, METAL), t.ring(0.07, 0.022, 0, yb + 0.28, R - 0.4, METAL, 'x'), cylY(0.018, 0.2, 0, yb + 0.33, R - 0.32, METAL, 8)); for (const s of S2) o.push(boxM(0.08, 0.14, 1.2, s * 0.4, yb + 0.1, F - 0.95, CHASSIS)); o.push(cylX(0.06, 2 * FW.x - FW.w, 0, FW.r, FW.z, METAL, 14));
  return { o, zc, zw: z1 - 1, area: 9 };
}

// ------------------------------------------------------------------------------------------------- Strv 103: fittings of the turretless wedge
// g: { zN, yn, zfT, yt, hw, trackX, tw, ys, zR0, tz, Lf, Lr, ty0, H, gy, gx, fz, zrT, yb, W }
export function strvKit(q, g) {
  const { boxM, cylX, cylY, cylZ, orientedBox, PAINT, DARK, METAL, GLASS, LAMP, CAN } = q, t = tools(q), o = [], X = g.hw, l = Math.hypot(g.zN - g.zfT, g.yt - g.yn), n = V(0, g.zN - g.zfT, g.yt - g.yn).normalize(), rx = Math.atan2(g.yt - g.yn, g.zN - g.zfT);
  const at = (x, u, d = 0) => V(x, g.yn + (g.yt - g.yn) * u, g.zN + (g.zfT - g.zN) * u).addScaledVector(n, d), pb = (w, h, len, x, u, d, c) => { const b = boxM(w, h, len, 0, 0, 0, c), p = at(x, u, d); b.rotateX(rx); b.translate(p.x, p.y, p.z); o.push(b); };
  for (const s of S2) {
    // ribbed panels either side of the gun, spare links below them, corner boxes with the lamps
    for (const [x, w] of [[0.62, 0.62], [1.2, 0.4]]) { if (x + w / 2 > X - 0.08) continue; pb(w, 0.02, l * 0.52, s * x, 0.68, 0.01, PAINT); const m = Math.floor(l * 0.5 / 0.12); for (let i = 0; i < m; i++) pb(w - 0.06, 0.03, 0.045, s * x, 0.43 + 0.5 * (i + 0.5) / m, 0.03, i % 2 ? PAINT : DARK); }
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { pb(0.16, 0.05, 0.13, s * (0.34 + i * 0.2), 0.2 + k * 0.07, 0.03, METAL); pb(0.05, 0.09, 0.1, s * (0.34 + i * 0.2), 0.2 + k * 0.07, 0.035, DARK); }
    pb(0.56, 0.2, 0.92, s * (X - 0.32), 0.38, 0.1, PAINT); pb(0.58, 0.03, 0.94, s * (X - 0.32), 0.38, 0.21, PAINT); pb(0.12, 0.05, 0.04, s * (X - 0.32), 0.23, 0.16, METAL);
    { const p = at(s * (X - 0.24), 0.09, 0.14); o.push(boxM(0.36, 0.26, 0.3, p.x, p.y, p.z - 0.02, PAINT), cylZ(0.08, 0.06, p.x + s * 0.07, p.y + 0.02, p.z + 0.15, DARK, 18), cylZ(0.068, 0.02, p.x + s * 0.07, p.y + 0.02, p.z + 0.182, LAMP, 18), cylZ(0.045, 0.05, p.x - s * 0.09, p.y + 0.02, p.z + 0.15, LAMP, 14)); }
    // horizontal pressings along the side, tool panels, the row of fuel cans over the tracks
    const xs = X + 0.02, z0 = g.zR0 + 0.35, z1 = g.zN - 1.75, hs = g.yt - g.ys, slope = (g.zN - g.zfT) / Math.max(0.05, g.yt - g.yn); for (let i = 0; i < 6; i++) { const y = g.ys + 0.04 + i * (hs - 0.08) / 5, e = Math.min(g.zN - 0.12, g.zfT + (g.yt - y) * slope - 0.16); o.push(boxM(0.05, 0.04, e - z0, s * xs, y, (z0 + e) / 2, PAINT)); }
    o.push(t.slab([[z1 + 0.12, g.ys + 0.02], [g.zN - 0.06, g.ys - 0.02], [g.zN - 0.14, g.ys - 0.12], [z1 + 0.45, g.ys - 0.42], [z1 + 0.12, g.ys - 0.42]], s * (g.trackX + g.tw / 2 + 0.03), s * (g.trackX + g.tw / 2 + 0.05))); for (let i = 0; i < 4; i++) o.push(boxM(0.03, 0.2, 0.025, s * (g.trackX + g.tw / 2 + 0.055), g.ys - 0.17, z1 + 0.9 + i * 0.07, PAINT));
    for (const z of [g.zfT - 0.35, g.zfT - 0.8]) o.push(boxM(0.09, hs * 0.75, 0.34, s * xs, g.ys + hs / 2, z, PAINT), boxM(0.1, 0.05, 0.16, s * xs, g.ys + hs * 0.62, z, DARK));
    const xc = g.trackX + g.tw / 2 + 0.075, m = 9, st = (z1 - z0 + 0.25) / m; for (let i = 0; i < m; i++) { const z = z0 + st * (i + 0.5) - 0.1; o.push(boxM(0.13, 0.36, st - 0.035, s * xc, g.ys - 0.17, z, PAINT), boxM(0.145, 0.03, st - 0.1, s * xc, g.ys - 0.08, z, PAINT), boxM(0.145, 0.03, st - 0.1, s * xc, g.ys - 0.26, z, PAINT), cylY(0.028, 0.04, s * xc, g.ys + 0.02, z + 0.08, METAL, 8)); } o.push(boxM(0.1, 0.05, z1 - z0 + 0.25, s * xc, g.ys + 0.02, (z0 + z1) / 2, METAL));
    // stowage boxes over the tail, their lids and struts
    o.push(boxM(0.74, 0.42, 0.62, s * (X - 0.5), g.yt - 0.12, g.zR0 - 0.2, PAINT), boxM(0.76, 0.03, 0.64, s * (X - 0.5), g.yt + 0.1, g.zR0 - 0.2, PAINT), t.tube(V(s * (X - 0.4), g.yt - 0.34, g.zR0 - 0.42), V(s * (X - 0.4), g.yb + 0.5, g.zR0 + 0.05), 0.02, METAL, 7)); for (const k of [-0.2, 0.2]) o.push(boxM(0.06, 0.08, 0.02, s * (X - 0.5) + k, g.yt + 0.05, g.zR0 - 0.52, METAL));
    // grilles on the deck behind the superstructure, louvres beside it
    { const a = g.tz - g.Lr - 0.08, b = g.zrT + 0.1, m2 = Math.max(3, Math.floor((a - b) / 0.075)); if (a - b > 0.25) { o.push(boxM(0.86, 0.03, a - b, s * 0.6, g.yt + 0.012, (a + b) / 2, DARK)); for (let i = 0; i < m2; i++) o.push(boxM(0.84, 0.04, 0.03, s * 0.6, g.yt + 0.03, b + (a - b) * (i + 0.5) / m2, PAINT, 0, 0.5)); } }
    { const x = s * (X - 0.24), z = g.tz + 0.2; o.push(boxM(0.34, 0.03, 0.6, x, g.yt + 0.012, z, DARK)); for (let i = 0; i < 8; i++) o.push(boxM(0.32, 0.035, 0.025, x, g.yt + 0.03, z - 0.26 + i * 0.074, PAINT, 0, 0.5)); o.push(boxM(0.4, 0.16, 0.8, x, g.yt + 0.08, z - 1.15, PAINT)); }
    { const p = at(s * 0.95, 0.0, 0); o.push(boxM(0.1, 0.16, 0.12, p.x, p.y - 0.06, p.z + 0.03, METAL), t.ring(0.09, 0.024, p.x, p.y - 0.13, p.z + 0.12, METAL, 'x')); }
  }
  // the fence of bars across the bow, with a gap for the gun
  { const z = g.zN + 0.1, y = g.yn - 0.02, h = 0.62, xe = Math.min(X - 0.02, 1.6), e = k => V(k, y + h, z - 0.12); for (let i = 0; i < 27; i++) { const x = -xe + 2 * xe * i / 26; if (Math.abs(x) < 0.17) continue; const d = i % 2 ? 0.05 : 0; o.push(t.tube(V(x, y - 0.08, z), V(x, y + h - d, z - 0.12), 0.0125, METAL, 6)); } for (const v of [0.12, 0.45]) for (const s of S2) o.push(t.tube(V(s * 0.17, y + h * v, z - 0.12 * v + 0.016), V(s * xe, y + h * v, z - 0.12 * v + 0.016), 0.016, PAINT, 6)); for (const s of S2) for (const x of [0.4, xe - 0.1]) o.push(t.tube(V(s * x, y + h * 0.45, z - 0.06), V(s * x, y + 0.14, z - 0.42), 0.016, METAL, 6)); }
  // dozer blade folded under the nose
  o.push(t.slab([[g.zN + 0.04, g.yn - 0.1], [g.zN + 0.1, g.yn - 0.16], [g.zN - 0.06, g.yn - 0.42], [g.zN - 0.3, g.yn - 0.56], [g.zN - 0.34, g.yn - 0.52], [g.zN - 0.12, g.yn - 0.4]], -X + 0.05, X - 0.05), boxM(2 * X - 0.1, 0.03, 0.08, 0, g.yn - 0.55, g.zN - 0.33, METAL)); for (const s of S2) o.push(boxM(0.1, 0.1, 0.7, s * 0.7, g.yn - 0.36, g.zN - 0.55, METAL));
  // gun: fairing where the barrel leaves the front plate, its bracket on the bow
  o.push(lathe(q, [[0.24, -0.35], [0.22, 0.3], [0.13, 1.15], [0.1, 1.2]], g.fz, g.gx, g.gy, PAINT, 22)); { const z = g.zN - 0.55, p = at(0, Math.min(0.9, 0.55 / Math.max(0.1, g.zN - g.zfT))); for (const s of S2) o.push(t.tube(V(s * 0.24, p.y, z), V(s * 0.1, g.gy - 0.05, z), 0.035, PAINT, 10)); o.push(cylZ(0.125, 0.1, g.gx, g.gy, z, PAINT, 22), boxM(0.6, 0.04, 0.16, 0, p.y + 0.02, z, METAL)); }
  { const y = g.ty0 + g.H, z = g.tz - 0.4; o.push(boxM(0.62, 0.05, 0.52, 0.55, y + 0.02, z + 0.65, PAINT), boxM(0.5, 0.1, 0.12, 0.55, y + 0.06, z + 0.98, PAINT), boxM(0.42, 0.06, 0.02, 0.55, y + 0.075, z + 1.045, GLASS)); for (let i = 0; i < 5; i++) o.push(cylZ(0.05, 0.62, -0.05 + i * 0.105, y + 0.05, z - 0.75, CAN, 12)); o.push(boxM(0.66, 0.03, 0.04, 0.16, y + 0.1, z - 0.6, METAL), boxM(0.66, 0.03, 0.04, 0.16, y + 0.1, z - 0.9, METAL)); }
  return o;
}
