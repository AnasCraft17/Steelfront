// Steel Front's own main battle tank, built entirely from code (no downloaded model): boxes, prisms, lathes and
// convex plates in the game's model frame (x left, y up, z forward, track bottom y = -0.04, about 1 unit = 1 m).
// One mesh per part the game animates or destroys. usage: node tools/build_mbt.mjs [out.js]
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import fs from 'fs';
const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const TAN = lin(0x93805a), TAN2 = lin(0x75643f), GRIP = lin(0x6d6146), SEAM = lin(0x4d4229), WHL = lin(0x857450), DARK = lin(0x3a372f), STEEL = lin(0x55544e), GUN = lin(0x2b2a28), RUB = lin(0x23221f), LINK = lin(0x46433d),
  GLASS = lin(0x16242c), OPT = lin(0x3d1f18), CLOTH = lin(0x5e5a3c), CLOTH2 = lin(0x4a4a34), RED = lin(0x5c1712), LAMP = lin(0xb9b7a6), HOLE = lin(0x0e0d0c), ROPE = lin(0x4b463c);
const parts = {};
function add(part, g, col, attrs) {
  g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (attrs) for (const [k, v] of Object.entries(attrs)) { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(v, i * 3); g.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
  (parts[part] ||= []).push(g); return g;
}
// ---- shapes
const hull = (part, pts, col = TAN) => add(part, new ConvexGeometry(pts.map(p => V(...p))), col);
// box with chamfered edges: centre, size, chamfer, optional rotation
function boxG(c, s, b = 0.012, rot) {
  if (!b || Math.max(...s) < 0.1) { const g = new THREE.BoxGeometry(...s); if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))); g.translate(...c); return g; }
  const h = s.map(v => v / 2); b = Math.min(b, ...h.map(v => v * 0.8)); const p = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) p.push(V(x * (h[0] - b), y * (h[1] - b), z * h[2]), V(x * (h[0] - b), y * h[1], z * (h[2] - b)), V(x * h[0], y * (h[1] - b), z * (h[2] - b)));
  const g = new ConvexGeometry(p); if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))); g.translate(...c); return g;
}
const box = (part, c, s, col = TAN, b, rot) => add(part, boxG(c, s, b, rot), col);
const flat = (part, c, s, col, rot) => { const g = new THREE.BoxGeometry(...s); if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))); g.translate(...c); return add(part, g, col); };
const pbox = (c, s) => { const g = new THREE.BoxGeometry(...s); g.translate(...c); return g; };
// cylinder between two points
function cylG(a, b, r0, r1 = r0, seg = 14, open = false) {
  a = V(...a); b = V(...b); const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1, open);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate(...a.add(b).multiplyScalar(0.5).toArray()); return g;
}
const cyl = (part, a, b, r0, col = TAN, r1, seg) => add(part, cylG(a, b, r0, r1, seg), col);
const rod = (part, pts, r, col = TAN, seg = 6) => { for (let i = 0; i + 1 < pts.length; i++) cyl(part, pts[i], pts[i + 1], r, col, r, seg); };
// lathe round an axis: profile [radius, along], axis 'x' | 'y' | 'z'
function lathe(part, prof, c, axis, col, seg = 24) {
  let g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])), seg).toNonIndexed();
  const P = g.attributes.position, keep = []; // no zero-area triangles at the axis
  for (let t = 0; t < P.count; t += 3) { const a = V().fromBufferAttribute(P, t), b = V().fromBufferAttribute(P, t + 1), d = V().fromBufferAttribute(P, t + 2); if (b.sub(a).cross(d.sub(a)).length() > 1e-9) keep.push(t, t + 1, t + 2); }
  const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const A = g.attributes[k], n = new Float32Array(keep.length * 3); keep.forEach((v, i) => n.set([A.getX(v), A.getY(v), A.getZ(v)], i * 3)); o.setAttribute(k, new THREE.BufferAttribute(n, 3)); }
  // faces outward: compare the winding with the lathe normals
  const Q = o.attributes.position, N = o.attributes.normal; for (let t = 0; t < Q.count; t += 3) { const a = V().fromBufferAttribute(Q, t), n = V().fromBufferAttribute(Q, t + 1).sub(a).cross(V().fromBufferAttribute(Q, t + 2).sub(a)); if (n.dot(V().fromBufferAttribute(N, t)) < 0) for (const A of [Q, N]) for (let k = 0; k < 3; k++) { const x = A.array[(t + 1) * 3 + k]; A.array[(t + 1) * 3 + k] = A.array[(t + 2) * 3 + k]; A.array[(t + 2) * 3 + k] = x; } }
  if (axis === 'x') o.rotateZ(-PI / 2); if (axis === 'z') o.rotateX(PI / 2); o.translate(...c); return add(part, o, col);
}
const bolt = (part, c, axis, r = 0.018, h = 0.014, col = TAN2) => { if (/^(wheel|skirt)/.test(part)) return flat(part, c, [Math.abs(h) * 2, r * 1.7, r * 1.7], col); const d = axis === 'x' ? [h, 0, 0] : axis === 'y' ? [0, h, 0] : [0, 0, h]; cyl(part, c, c.map((v, i) => v + d[i]), r, col, r, 6); };
const both = f => { f(1); f(-1); };

// ================= hull =================
const H = 'hull', NZ = 4.02, DY = 1.655;
// tub between the tracks: belly, lower front plate, nose
hull(H, [[1.09, 0.48, 3.12], [-1.09, 0.48, 3.12], [1.09, 0.48, -3.55], [-1.09, 0.48, -3.55], [1.09, 0.8, -3.82], [-1.09, 0.8, -3.82], [1.09, 1.3, -3.9], [-1.09, 1.3, -3.9], [1.09, 1.12, NZ - 0.04], [-1.09, 1.12, NZ - 0.04], [1.09, 1.3, 3.4], [-1.09, 1.3, 3.4]]);
// upper hull: nearly flat glacis, then the deck
hull(H, [[1.09, 1.12, NZ - 0.04], [-1.09, 1.12, NZ - 0.04], [1.09, 1.2, NZ], [-1.09, 1.2, NZ], [1.09, DY, 1.95], [-1.09, DY, 1.95], [1.09, DY, -3.86], [-1.09, DY, -3.86], [1.09, 1.25, -3.9], [-1.09, 1.25, -3.9]]);
both(s => {
  // sponson with chamfered outer edge, tapering to the front mudguard
  hull(H, [[1.05, 1.27, 2.1], [1.82, 1.27, 2.1], [1.05, 1.27, -3.86], [1.82, 1.27, -3.86], [1.86, 1.31, 2.1], [1.86, 1.31, -3.84], [1.86, 1.57, 1.95], [1.86, 1.57, -3.82], [1.05, DY, 1.95], [1.78, DY, 1.95], [1.05, DY, -3.82], [1.78, DY, -3.82]].map(p => [p[0] * s, p[1], p[2]]));
  hull(H, [[1.05, 1.27, 2.1], [1.86, 1.27, 2.1], [1.05, DY, 1.95], [1.78, DY, 1.95], [1.86, 1.57, 1.95], [1.05, 1.235, NZ], [1.84, 1.235, NZ], [1.05, 1.195, NZ], [1.84, 1.195, NZ], [1.05, 1.22, 3.1], [1.86, 1.22, 3.1]].map(p => [p[0] * s, p[1], p[2]]));
  box(H, [s * 1.45, 1.12, NZ - 0.01], [0.74, 0.2, 0.025], RUB, 0.008, [0.12, 0, 0]); // rubber flap
  // front: tow eyes, headlight cluster with guard
  box(H, [s * 0.72, 0.86, 3.72], [0.07, 0.24, 0.26], TAN2, 0.02); lathe(H, [[0.045, -0.05], [0.085, -0.05], [0.085, 0.05], [0.045, 0.05]], [s * 0.72, 0.84, 3.88], 'x', STEEL, 14);
  box(H, [s * 0.93, 1.41, 3.36], [0.24, 0.1, 0.14], TAN2, 0.02); for (const dx of [-0.06, 0.06]) { cyl(H, [s * 0.93 + dx, 1.42, 3.4], [s * 0.93 + dx, 1.42, 3.445], 0.045, DARK, 0.048, 14); cyl(H, [s * 0.93 + dx, 1.42, 3.445], [s * 0.93 + dx, 1.42, 3.45], 0.038, LAMP, 0.038, 14); }
  for (const dx of [-0.15, 0, 0.15]) rod(H, [[s * 0.93 + dx, 1.3, 3.56], [s * 0.93 + dx, 1.5, 3.5], [s * 0.93 + dx, 1.52, 3.26]], 0.011, TAN2, 5);
  rod(H, [[s * 0.93 - 0.15, 1.5, 3.5], [s * 0.93 + 0.15, 1.5, 3.5]], 0.011, TAN2, 5);
  // fuel filler caps, lifting eyes, deck edge panels
  cyl(H, [s * 1.3, DY - 0.03, 1.7], [s * 1.3, DY + 0.025, 1.7], 0.13, TAN2, 0.125, 18); box(H, [s * 1.3, DY + 0.03, 1.7], [0.16, 0.02, 0.03], TAN, 0.005);
  for (const z of [1.92, -3.7]) lathe(H, [[0.022, -0.014], [0.05, -0.014], [0.05, 0.014], [0.022, 0.014]], [s * 1.62, DY + 0.035, z], 'x', TAN2, 12);
  for (const [z0, z1] of [[-3.7, -2.75], [-2.7, -1.75], [-1.7, -0.85]]) { box(H, [s * 1.46, DY + 0.008, (z0 + z1) / 2], [0.6, 0.02, z1 - z0], TAN, 0.006); for (const x of [1.2, 1.72]) for (const z of [z0 + 0.06, z1 - 0.06]) bolt(H, [s * x, DY + 0.018, z], 'y', 0.014, 0.01); box(H, [s * 1.46, DY + 0.03, z1 - 0.16], [0.16, 0.02, 0.025], TAN2, 0.004); }
  // rear: tail lights, tow pintle eyes, mud flaps, vertical final drive housing
  box(H, [s * 1.58, 1.46, -3.88], [0.2, 0.11, 0.05], TAN2, 0.01); flat(H, [s * 1.54, 1.46, -3.908], [0.06, 0.05, 0.01], RED); flat(H, [s * 1.63, 1.46, -3.908], [0.05, 0.05, 0.01], LAMP);
  box(H, [s * 1.45, 1.13, -3.86], [0.7, 0.3, 0.025], RUB, 0.008, [-0.06, 0, 0]);
  box(H, [s * 0.78, 0.78, -3.86], [0.07, 0.2, 0.18], TAN2, 0.02); lathe(H, [[0.04, -0.045], [0.08, -0.045], [0.08, 0.045], [0.04, 0.045]], [s * 0.78, 0.76, -3.97], 'x', STEEL, 14);
  cyl(H, [s * 1.0, 0.75, -3.17], [s * 1.16, 0.75, -3.17], 0.24, TAN2, 0.2, 20);
  // suspension arms and return rollers behind the wheels
  for (let i = 1; i <= 7; i++) { const z = roadZ(i); hull(H, [[1.1, 0.47, z + 0.38], [1.1, 0.6, z + 0.4], [1.1, 0.36, z - 0.02], [1.1, 0.46, z - 0.04], [1.16, 0.47, z + 0.38], [1.16, 0.6, z + 0.4], [1.16, 0.36, z - 0.02], [1.16, 0.46, z - 0.04]].map(p => [p[0] * s, p[1], p[2]]), DARK); }
  for (const z of [-1.2, 1.2]) cyl(H, [s * 1.08, 0.99, z], [s * 1.36, 0.99, z], 0.075, DARK, 0.075, 14);
  // tow cable along the hull side deck
  rod(H, [[s * 1.72, DY + 0.03, -0.7], [s * 1.74, DY + 0.035, 0.3], [s * 1.7, DY + 0.03, 1.2], [s * 1.62, DY + 0.03, 1.6]], 0.018, ROPE, 6);
  for (const z of [-0.5, 0.5, 1.15]) box(H, [s * 1.725, DY + 0.03, z], [0.08, 0.05, 0.03], TAN2, 0.006);
});
function roadZ(i) { return -2.36 + (i - 1) * 0.805; }
// weld seam lines across the glacis, splash board, driver's hatch with periscopes
const gy = z => 1.2 + (DY - 1.2) * (NZ - z) / (NZ - 1.95);
const gl = Math.atan2(DY - 1.2, NZ - 1.95);
box(H, [0, gy(3.0) + 0.012, 3.0], [1.9, 0.02, 0.05], TAN2, 0.006, [gl, 0, 0]); both(s => box(H, [s * 0.42, gy(2.98) + 0.03, 2.98], [0.88, 0.05, 0.018], TAN, 0.004, [gl, -s * 0.12, 0]));
hull(H, [[0.42, 1.55, 2.62], [-0.42, 1.55, 2.62], [0.44, 1.6, 1.9], [-0.44, 1.6, 1.9], [0.34, 1.7, 2.42], [-0.34, 1.7, 2.42], [0.38, 1.7, 1.95], [-0.38, 1.7, 1.95]], TAN);
cyl(H, [0, 1.69, 2.14], [0, 1.72, 2.14], 0.24, TAN2, 0.23, 20);
for (const [x, a] of [[0, 0], [0.24, -0.5], [-0.24, 0.5]]) { box(H, [x, 1.665, 2.5 - Math.abs(x) * 0.3], [0.17, 0.07, 0.09], TAN2, 0.01, [0, -a, 0]); flat(H, [x - Math.sin(a) * 0.047, 1.67, 2.547 - Math.abs(x) * 0.33], [0.13, 0.04, 0.008], GLASS, [0, -a, 0]); }
// anti-slip patches and plate seams
const deck = (x, z, w, l, c = GRIP) => flat(H, [x, DY + 0.002, z], [w, 0.006, l], c);
both(s => { deck(s * 1.42, 0.4, 0.5, 1.9); flat(H, [s * 0.66, gy(2.45) + 0.004, 2.45], [0.5, 0.006, 0.7], GRIP, [gl, 0, 0]); flat(H, [s * 1.092, DY + 0.002, -1.0], [0.012, 0.005, 5.6], SEAM);
  for (const z of [-2.72, -0.83, 1.93]) flat(H, [s * 1.862, 1.44, z], [0.004, 0.24, 0.012], SEAM); flat(H, [s * 1.863, 1.315, -0.95], [0.004, 0.01, 5.7], SEAM); });
flat(H, [0, gy(3.55) + 0.003, 3.55], [2.1, 0.005, 0.014], SEAM, [gl, 0, 0]);
// engine deck: raised cover, grilles, access doors
hull(H, [[1.0, 1.65, -1.25], [-1.0, 1.65, -1.25], [1.0, 1.65, -3.8], [-1.0, 1.65, -3.8], [0.98, 1.7, -1.35], [-0.98, 1.7, -1.35], [0.98, 1.7, -3.76], [-0.98, 1.7, -3.76]], TAN);
for (const [x, w, z0, z1] of [[0.5, 0.86, -2.35, -1.5], [-0.5, 0.86, -2.35, -1.5], [0, 1.86, -3.65, -2.6]]) {
  flat(H, [x, 1.702, (z0 + z1) / 2], [w, 0.006, z1 - z0], HOLE); const n = Math.round((z1 - z0) / 0.07);
  for (let i = 0; i <= n; i++) flat(H, [x, 1.712, z0 + (z1 - z0) * i / n], [w, 0.02, 0.026], TAN2, [0.5, 0, 0]);
  for (const e of [-1, 1]) box(H, [x + e * w / 2, 1.712, (z0 + z1) / 2], [0.035, 0.03, z1 - z0 + 0.04], TAN, 0.006);
  if (w > 1) for (const e of [-0.33, 0.33]) box(H, [e, 1.714, (z0 + z1) / 2], [0.03, 0.03, z1 - z0], TAN, 0.006);
}
// rear plate: the big exhaust louvres of a turbine tank
box(H, [0, 1.42, -3.9], [1.9, 0.36, 0.05], TAN, 0.012); flat(H, [0, 1.43, -3.927], [1.62, 0.28, 0.004], HOLE);
for (let i = 0; i < 6; i++) flat(H, [0, 1.31 + i * 0.048, -3.935], [1.62, 0.012, 0.045], TAN2, [-0.6, 0, 0]);
for (const x of [-0.81, -0.41, 0, 0.41, 0.81]) box(H, [x, 1.43, -3.945], [0.03, 0.3, 0.04], TAN, 0.006);
box(H, [0, 0.98, -3.9], [0.5, 0.3, 0.06], TAN2, 0.015); cyl(H, [0, 0.72, -3.8], [0, 0.72, -3.98], 0.05, STEEL, 0.045, 12); box(H, [-1.22, 1.45, -3.89], [0.16, 0.24, 0.09], TAN2, 0.015);

// ================= side skirts: the game's nine panels per side =================
const SB = [-3.80, -3.40, -2.55, -1.70, -0.85, 0, 0.85, 1.70, 2.55, 4.0];
const bot = z => z < -3.4 ? 1.02 : z < -2.75 ? 1.02 - (z + 3.4) / 0.65 * 0.3 : z < 2.5 ? 0.72 : 0.72 + (z - 2.5) / 1.5 * 0.3, top = z => z < 2.1 ? 1.262 : 1.262 - (z - 2.1) / 1.9 * 0.04;
both(s => { for (let i = 0; i < 9; i++) {
  const n = 'skirt' + (s > 0 ? 'L' : 'R') + i, z0 = SB[i] + (i ? 0.009 : 0), z1 = SB[i + 1] - (i < 8 ? 0.009 : 0), thick = i >= 6 ? 0.075 : 0.05, x0 = 1.825, x1 = x0 + thick, b = 0.014, p = [];
  for (const z of [z0, ...[-2.75, 2.5].filter(z => z > z0 + 0.03 && z < z1 - 0.03), z1]) { const e = z === z0 ? b : z === z1 ? -b : 0; p.push([s * x0, bot(z), z], [s * x0, top(z), z], [s * (x1 - b), bot(z), z], [s * (x1 - b), top(z), z], [s * x1, bot(z) + b, z + e], [s * x1, top(z) - b, z + e]); }
  // (each panel is convex except where the lower edge bends upward: split there)
  const zs = [...new Set(p.map(q => q[2]))]; hull(n, p, TAN);
  const zm = (z0 + z1) / 2, xo = s * (x1 + 0.001);
  for (const z of [z0 + 0.09, z1 - 0.09]) { box(n, [s * (x1 + 0.008), top(z) - 0.06, z], [0.022, 0.07, 0.06], TAN2, 0); for (const y of [top(z) - 0.17, bot(z) + 0.07]) bolt(n, [xo, y, z], 'x', 0.016, s * 0.012); }
  if (z1 - z0 > 0.6) rod(n, [[s * x1, 0.98, zm - 0.09], [s * (x1 + 0.03), 0.98, zm - 0.08], [s * (x1 + 0.03), 0.98, zm + 0.08], [s * x1, 0.98, zm + 0.09]], 0.008, TAN2, 5);
} });

// ================= running gear =================
const CX = 1.445, RR = 0.312, TT = 0.1, SPR = { z: -3.17, y: 0.75, r: 0.285 }, IDL = { z: 3.42, y: 0.77, r: 0.275 };
const stations = [];
for (let i = 0; i <= 8; i++) {
  const road = i > 0 && i < 8, S = road ? { z: roadZ(i), y: TT + RR, r: RR } : i ? IDL : SPR;
  stations[i] = { z: +S.z.toFixed(3), y: +S.y.toFixed(3), r: road ? RR : 0, rr: road ? undefined : S.r, road };
  both(s => { const n = 'wheel' + (s > 0 ? 'L' : 'R') + i, c = x => [s * x, S.y, S.z], r = S.r;
    for (const [xa, xb, out] of [[1.17, 1.4, -1], [1.49, 1.72, 1]]) { // a pair of discs with the guide horns running between them
      const m = (xa + xb) / 2, w = (xb - xa) / 2, L = (prof, col, seg) => lathe(n, s * out > 0 ? prof : prof.map(q => [q[0], -q[1]]).reverse(), c(m), 'x', col, seg);
      if (i) { L([[r - 0.055, -w], [r, -w + 0.015], [r, w - 0.015], [r - 0.055, w]], RUB, 26);
        L([[r - 0.055, w - 0.004], [r - 0.075, w - 0.012], [r - 0.09, w - 0.07], [0.15, w - 0.085], [0.125, w - 0.03], [0.115, w - 0.012]], WHL, 26); L([[0.02, -w + 0.04], [r - 0.055, -w + 0.004]], DARK, 14); }
      else { // sprocket: ring with eleven teeth
        const k = 11, sh = new THREE.Shape(); for (let j = 0; j < k * 4; j++) { const a = j / (k * 4) * 2 * PI, q = [r + 0.045, r + 0.045, r - 0.015, r - 0.015][j % 4]; sh[j ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
        const h = new THREE.Path(); h.absarc(0, 0, 0.13, 0, 2 * PI, true); sh.holes.push(h);
        const g = new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: false, curveSegments: 10 }); g.rotateY(PI / 2); g.translate(s * (out > 0 ? 1.66 : 1.23) - 0.0225, S.y, S.z); add(n, g, STEEL);
        if (out > 0) L([[0.215, w - 0.05], [0.2, w - 0.02], [0.13, w - 0.015], [0.12, w]], TAN, 24); }
    }
    cyl(n, c(1.2), c(1.68), i ? 0.12 : 0.17, DARK, undefined, 10);
    // hub: cap, bolt circle
    lathe(n, (s > 0 ? 1 : -1) > 0 ? [[0.125, 0], [0.12, 0.02], [0.075, 0.028], [0.07, 0.055], [0.055, 0.066], [0, 0.068]] : [[0.125, 0], [0.12, -0.02], [0.075, -0.028], [0.07, -0.055], [0.055, -0.066], [0, -0.068]].reverse(), c(1.695), 'x', TAN2, 14);
    for (let j = 0; j < 8; j++) { const a = j / 8 * 2 * PI; bolt(n, [s * 1.712, S.y + Math.sin(a) * 0.098, S.z + Math.cos(a) * 0.098], 'x', 0.011, s * 0.014, STEEL); }
    if (road) for (let j = 0; j < 6; j++) { const a = (j + 0.5) / 6 * 2 * PI; bolt(n, [s * 1.63, S.y + Math.sin(a) * 0.2, S.z + Math.cos(a) * 0.2], 'x', 0.013, s * 0.012, TAN2); }
  });
}
// ---- track: the convex line round sprocket, road wheels and idler, cut into equal links
{
  const o = 0.055, pts = []; for (const S of [{ ...SPR }, { z: roadZ(1), y: TT + RR, r: RR }, { z: roadZ(7), y: TT + RR, r: RR }, { ...IDL }]) for (let j = 0; j < 240; j++) { const a = j / 240 * 2 * PI; pts.push([S.z + Math.cos(a) * (S.r + o), S.y + Math.sin(a) * (S.r + o)]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = P => { const h = []; for (const p of P) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const H0 = [...half(pts), ...half([...pts].reverse())].reverse(); // clockwise in (z, y): forward along the top, as the game's belt runs
  const L = [0]; for (let i = 0; i < H0.length; i++) { const a = H0[i], b = H0[(i + 1) % H0.length]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = L[H0.length], N = Math.round(len / 0.19), pitch = len / N, at = s => { s = (s % len + len) % len; let i = 0; while (L[i + 1] < s) i++; const a = H0[i], b = H0[(i + 1) % H0.length], t = (s - L[i]) / (L[i + 1] - L[i] || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const K = []; let last = null; for (let i = 0; i < N; i++) { const a = at((i - 0.5) * pitch), b = at((i + 0.5) * pitch); let an = Math.atan2(b[1] - a[1], b[0] - a[0]); if (last !== null) { while (an - last > PI) an -= 2 * PI; while (an - last < -PI) an += 2 * PI; } last = an; K.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, an]); }
  both(s => { const n = 'track' + (s > 0 ? 'L' : 'R'); K.forEach((k, i) => { const q = K[(i + 1) % N]; let da = q[2] - k[2]; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI;
    const at0 = { _lc0: k, _lc1: [q[0], q[1], k[2] + da] }, put = (g, c) => { g.rotateX(-k[2]); g.translate(s * CX, k[1], k[0]); add(n, g, c, at0); }; // local frame: z along the belt, y outward
    const P = pitch;
    for (const x of [-0.145, 0.145]) { put(pbox([x, -0.002, 0], [0.265, 0.058, P * 0.86]), LINK); put(new ConvexGeometry([-1, 1].flatMap(a => [-1, 1].flatMap(b => [V(x + a * 0.12, 0.02, b * P * 0.33), V(x + a * 0.105, 0.07, b * P * 0.27)]))), RUB); }
    for (const x of [-0.292, 0.292]) put(pbox([x, 0, P / 2], [0.026, 0.066, P * 0.62]), STEEL); // end connectors over the joint
    put(new ConvexGeometry([[-0.022, -0.02, -0.05], [0.022, -0.02, -0.05], [-0.022, -0.02, 0.05], [0.022, -0.02, 0.05], [-0.01, -0.125, -0.018], [0.01, -0.125, -0.018], [-0.01, -0.125, 0.018], [0.01, -0.125, 0.018]].map(p => V(...p))), LINK); // guide horn (inward)
  }); });
  stations.links = { pitch: +pitch.toFixed(4) };
}

// ================= turret =================
const T = 'turret', RZ = 0.42, YB = 1.735, YR = 2.32, GY = 1.875; // ring centre, underside, roof, gun axis
cyl(T, [0, 1.6, RZ], [0, 1.76, RZ], 0.98, DARK, 0.98, 36);
// centre body between the cheeks, crew compartment and bustle
hull(T, [[1.0, YB, 1.6], [-1.0, YB, 1.6], [1.66, YB, 0.75], [-1.66, YB, 0.75], [1.62, YB, -0.95], [-1.62, YB, -0.95], [0.95, 2.255, 1.62], [-0.95, 2.255, 1.62], [1.52, YR, 0.55], [-1.52, YR, 0.55], [1.47, YR, -0.95], [-1.47, YR, -0.95]]);
hull(T, [[1.62, YB, -0.9], [-1.62, YB, -0.9], [1.47, YR, -0.9], [-1.47, YR, -0.9], [1.42, 1.83, -2.28], [-1.42, 1.83, -2.28], [1.3, YR - 0.01, -2.3], [-1.3, YR - 0.01, -2.3], [1.6, YB, -1.25], [-1.6, YB, -1.25]]);
both(s => {
  // cheek: the long flat face raked back in plan, a chamfered lower edge
  const m = q => q.map(p => [p[0] * s, p[1], p[2]]);
  hull(T, m([[0.4, YB + 0.03, 1.2], [0.42, YB + 0.03, 2.2], [0.42, YB + 0.1, 2.3], [0.42, 2.17, 2.22], [0.42, 2.2, 2.14], [0.4, 2.3, 1.2], [1.66, YB + 0.02, 0.7], [1.74, YB + 0.03, 1.32], [1.74, YB + 0.1, 1.4], [1.62, 2.23, 1.31], [1.58, 2.26, 1.24], [1.52, YR, 0.6]]));
  // weld bead between cheek and side, armour cover plate bolts
  for (let j = 0; j < 4; j++) { const t = 0.14 + j * 0.24, x = 0.42 + 1.32 * t, z = 2.3 - 0.9 * t; lathe(T, [[0.02, -0.012], [0.02, 0.012], [0, 0.013]], [s * (x - 0.03), 2.245 + t * 0.02, z - 0.16], 'y', TAN2, 8); }
  box(T, [s * 1.1, 1.985, 1.86], [0.34, 0.3, 0.015], TAN2, 0.005, [-0.11, s * 0.6, 0]); // identification panel
  // smoke dischargers on the turret side front
  const g0 = [s * 1.74, 1.98, 0.86]; box(T, [s * 1.7, 1.96, 0.86], [0.12, 0.16, 0.42], TAN2, 0.015);
  for (let r = 0; r < 2; r++) for (let j = 0; j < 3; j++) { const a = [g0[0] + s * 0.01, g0[1] - 0.045 + r * 0.095, g0[2] - 0.12 + j * 0.125], d = [s * 0.13, 0.08, 0.07 + j * 0.02]; cyl(T, a, a.map((v, i) => v + d[i]), 0.036, DARK, 0.036, 12); cyl(T, a.map((v, i) => v + d[i] * 0.98), a.map((v, i) => v + d[i] * 1.01), 0.028, HOLE, 0.028, 10); }
  // stowage boxes along the side, with lids, latches and a rail
  for (const [z0, z1] of [[-0.98, -0.28], [-0.24, 0.48]]) { const zc = (z0 + z1) / 2, w = z1 - z0; box(T, [s * 1.7, 2.0, zc], [0.24, 0.34, w], TAN, 0.02); box(T, [s * 1.705, 2.18, zc], [0.26, 0.03, w + 0.015], TAN2, 0.008); for (const d of [-0.22, 0.22]) box(T, [s * 1.828, 2.14, zc + d], [0.02, 0.08, 0.05], STEEL, 0.004); }
  rod(T, [[s * 1.6, 2.24, -2.2], [s * 1.66, 2.24, -1.05]], 0.012, TAN2); rod(T, [[s * 1.6, 2.02, -2.2], [s * 1.66, 2.02, -1.05]], 0.012, TAN2);
  for (const t of [0, 0.33, 0.66, 1]) { const z = -2.2 + 1.15 * t, x = 1.6 + 0.06 * t; rod(T, [[s * (x - 0.16), 2.24, z], [s * x, 2.24, z], [s * x, 1.86, z], [s * (x - 0.12), 1.86, z]], 0.012, TAN2); }
  // rolled bags tied to the side rail
  for (const [z0, z1, y, c] of [[-2.12, -1.5, 2.07, CLOTH], [-1.45, -1.08, 2.08, CLOTH2]]) { cyl(T, [s * 1.53, y, z0], [s * 1.56, y, z1], 0.1, c, 0.1, 12); for (const t of [0.25, 0.75]) cyl(T, [s * 1.53, y, z0 + (z1 - z0) * t - 0.012], [s * 1.531, y, z0 + (z1 - z0) * t + 0.012], 0.105, DARK, 0.105, 12); }
  // lifting eyes and aerial mounts
  for (const [x, z] of [[1.3, 0.75], [1.2, -2.1]]) lathe(T, [[0.02, -0.013], [0.046, -0.013], [0.046, 0.013], [0.02, 0.013]], [s * x, YR + 0.03, z], 'x', TAN2, 12);
  cyl(T, [s * 1.18, YR - 0.01, -1.85], [s * 1.18, YR + 0.11, -1.85], 0.045, DARK, 0.03, 12); cyl(T, [s * 1.18, YR + 0.1, -1.85], [s * 1.2, 3.38, -1.95], 0.009, GUN, 0.004, 5);
});
// roof between the cheeks, carried forward to the gun shield
hull(T, [-0.43, 0.43].flatMap(x => [[x, 1.76, 1.2], [x, 1.76, 1.74], [x, 2.302, 1.15], [x, 2.226, 1.74]]));
hull(T, [-0.43, 0.43].flatMap(x => [[x, 2.18, 1.6], [x, 2.243, 1.6], [x, 2.178, 1.97], [x, 2.2, 1.97]]));
// anti-slip roof patches, seams of the armour modules
flat(T, [0, YR + 0.002, -0.3], [0.34, 0.006, 1.2], GRIP); flat(T, [1.18, YR + 0.002, -0.35], [0.4, 0.006, 1.3], GRIP); flat(T, [-1.28, YR + 0.002, -0.35], [0.2, 0.006, 1.3], GRIP);
flat(T, [0, YR + 0.003, -1.22], [2.7, 0.005, 0.014], SEAM);
// roof: blow-off panels over the ammunition, seams
for (const x of [-0.62, 0.62]) { box(T, [x, YR + 0.004, -1.72], [1.02, 0.03, 0.92], TAN, 0.01); flat(T, [x, YR + 0.021, -1.72], [0.8, 0.004, 0.68], GRIP); for (const dx of [-0.45, 0, 0.45]) for (const dz of [-0.4, 0.4]) bolt(T, [x + dx, YR + 0.018, -1.72 + dz], 'y', 0.016, 0.012); box(T, [x, YR + 0.025, -1.72], [0.3, 0.02, 0.03], TAN2, 0.004); }
// commander's station (right): ring of vision blocks, hatch, remote .50
{ const c = [-0.68, -0.42]; lathe(T, [[0.44, 0], [0.44, 0.05], [0.4, 0.1], [0.3, 0.13], [0.29, 0.1]], [c[0], YR - 0.01, c[1]], 'y', TAN, 28);
  for (let j = 0; j < 8; j++) { const a = j / 8 * 2 * PI + 0.39, x = c[0] + Math.sin(a) * 0.37, z = c[1] + Math.cos(a) * 0.37; box(T, [x, YR + 0.1, z], [0.17, 0.09, 0.08], TAN2, 0.012, [0, a, 0]); flat(T, [x + Math.sin(a) * 0.042, YR + 0.107, z + Math.cos(a) * 0.042], [0.13, 0.05, 0.006], GLASS, [0, a, 0]); }
  // the hatch is open (the commander stands in it, js/crew.js): a dark well, the lid thrown back on its hinge
  lathe(T, [[0.3, 0.122], [0.297, 0.02], [0, 0.02]], [c[0], YR, c[1]], 'y', HOLE, 24); box(T, [c[0], YR + 0.14, c[1] - 0.33], [0.2, 0.06, 0.08], STEEL, 0.01);
  for (const [prof, col] of [[[[0, 0], [0.28, 0], [0.28, 0.035], [0.2, 0.06], [0, 0.07]], TAN2], [[[0, -0.012], [0.23, -0.012], [0.25, 0]], DARK]]) { const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])), 24); g.translate(0, 0, -0.29); g.rotateX(1.92); g.translate(c[0], YR + 0.16, c[1] - 0.34); add(T, g, col); }
  mg([c[0] + 0.02, YR + 0.33, c[1] + 0.44], 1); }
// loader's hatch (left) with its race ring and 7.62
{ const c = [0.6, -0.38]; lathe(T, [[0.4, 0], [0.4, 0.045], [0.34, 0.05], [0.33, 0.02]], [c[0], YR - 0.005, c[1]], 'y', STEEL, 28); lathe(T, [[0.31, 0], [0.31, 0.03], [0.26, 0.045], [0, 0.048]], [c[0], YR, c[1]], 'y', TAN, 24); box(T, [c[0], YR + 0.06, c[1] - 0.08], [0.05, 0.03, 0.2], TAN2, 0.006); box(T, [c[0] + 0.1, YR + 0.07, c[1] + 0.14], [0.16, 0.07, 0.08], TAN2, 0.01);
  mg([c[0], YR + 0.24, c[1] + 0.42], 0.72); }
// a roof machine gun: receiver, barrel with cooling holes, ammunition box, pintle
function mg(p, k) {
  const [x, y, z] = p, q = (a, b, c) => [x + a * k, y + b * k, z + c * k];
  cyl(T, [x, YR + 0.03, z - 0.05], q(0, -0.03, -0.05), 0.028, STEEL, 0.022, 10); box(T, q(0, -0.02, -0.03), [0.1 * k, 0.05 * k, 0.3 * k], STEEL, 0.008);
  box(T, q(0, 0.045, -0.02), [0.085 * k, 0.1 * k, 0.56 * k], GUN, 0.01); box(T, q(0, 0.1, 0.02), [0.075 * k, 0.03 * k, 0.3 * k], DARK, 0.006);
  cyl(T, q(0, 0.05, 0.25), q(0, 0.05, 0.62), 0.032 * k, GUN, 0.03 * k, 10); cyl(T, q(0, 0.05, 0.6), q(0, 0.05, 1.12), 0.016 * k, GUN, 0.015 * k, 8); cyl(T, q(0, 0.05, 1.08), q(0, 0.05, 1.18), 0.022 * k, GUN, 0.022 * k, 8);
  for (const s of [-1, 1]) { cyl(T, q(s * 0.035, 0.03, -0.29), q(s * 0.05, 0.03, -0.4), 0.013 * k, DARK, 0.013 * k, 6); } box(T, q(0.13, 0.0, 0.04), [0.13 * k, 0.17 * k, 0.26 * k], CLOTH2, 0.01);
}
// gunner's primary sight (right front of the roof): armoured housing with doors
box(T, [-0.72, 2.385, 0.93], [0.52, 0.2, 0.56], TAN, 0.03); hull(T, [[-0.98, 2.28, 1.2], [-0.46, 2.28, 1.2], [-0.98, 2.28, 1.42], [-0.46, 2.28, 1.42], [-0.96, 2.42, 1.2], [-0.48, 2.42, 1.2]], TAN);
flat(T, [-0.82, 2.405, 1.214], [0.17, 0.12, 0.012], OPT); flat(T, [-0.6, 2.405, 1.214], [0.15, 0.12, 0.012], GLASS); box(T, [-0.72, 2.5, 0.93], [0.4, 0.02, 0.4], TAN2, 0.006);
// commander's panoramic sight (left front)
cyl(T, [0.66, YR - 0.03, 0.62], [0.66, YR + 0.12, 0.62], 0.19, TAN2, 0.18, 22); cyl(T, [0.66, YR + 0.12, 0.62], [0.66, YR + 0.42, 0.62], 0.165, TAN, 0.155, 22); cyl(T, [0.66, YR + 0.42, 0.62], [0.66, YR + 0.46, 0.62], 0.155, TAN2, 0.11, 22); box(T, [0.66, YR + 0.29, 0.75], [0.2, 0.19, 0.07], TAN2, 0.012); flat(T, [0.66, YR + 0.29, 0.788], [0.15, 0.13, 0.008], OPT);
// wind sensor, small roof fittings
cyl(T, [0, YR, -1.1], [0, YR + 0.42, -1.1], 0.016, STEEL, 0.012, 8); cyl(T, [0, YR + 0.42, -1.1], [0, YR + 0.5, -1.1], 0.03, DARK, 0.03, 10); box(T, [0.05, YR + 0.03, 0.3], [0.3, 0.05, 0.22], TAN2, 0.012); cyl(T, [-0.05, YR, 0.85], [-0.05, YR + 0.05, 0.85], 0.07, TAN2, 0.06, 14);
// bustle rack: tube frame with boxes and bags
{ const y0 = 1.86, y1 = 2.26, z0 = -2.3, z1 = -2.72, X = 1.32;
  for (const y of [y0, (y0 + y1) / 2, y1]) rod(T, [[X, y, z0], [X, y, z1], [-X, y, z1], [-X, y, z0]], 0.015, TAN2);
  for (let j = 0; j <= 8; j++) { const x = -X + 2 * X * j / 8; rod(T, [[x, y1, z1], [x, y0, z1], [x, y0, z0]], 0.011, TAN2, 5); }
  box(T, [-0.92, 2.0, -2.5], [0.58, 0.27, 0.3], CLOTH2, 0.02); box(T, [-0.3, 1.98, -2.5], [0.5, 0.23, 0.28], CLOTH, 0.02); box(T, [0.24, 2.01, -2.5], [0.42, 0.29, 0.3], TAN2, 0.02); cyl(T, [0.55, 2.0, -2.5], [1.22, 2.0, -2.5], 0.13, CLOTH, 0.13, 14); cyl(T, [-1.15, 2.22, -2.5], [0.1, 2.22, -2.5], 0.09, CLOTH2, 0.09, 12);
  for (const x of [0.72, 1.05]) cyl(T, [x - 0.015, 2.0, -2.5], [x + 0.015, 2.0, -2.5], 0.135, DARK, 0.135, 14); }

// ================= gun =================
const M = 'mantlet', B = 'barrel', MZ = 5.59;
// the gun shield is a drum round the trunnion, so it closes the slot between the cheeks at every elevation
{ const PZ = 2.05, R = 0.3, prof = []; for (let a = -38; a <= 215; a += 11) prof.push([Math.max(1.7, GY + Math.sin(a * PI / 180) * R), PZ + Math.cos(a * PI / 180) * R]);
  hull(M, [-0.405, 0.405].flatMap(x => prof.map(q => [x, q[0], q[1]])));
  hull(M, [[0.36, 1.74, 2.2], [-0.36, 1.74, 2.2], [0.36, 2.07, 2.2], [-0.36, 2.07, 2.2], [0.35, 1.75, 2.38], [-0.35, 1.75, 2.38], [0.35, 2.03, 2.36], [-0.35, 2.03, 2.36], [0.31, 1.79, 2.42], [-0.31, 1.79, 2.42], [0.31, 2.0, 2.4], [-0.31, 2.0, 2.4]]); }
lathe(M, [[0.2, 0], [0.2, 0.05], [0.17, 0.14], [0.135, 0.18], [0.1, 0.18]], [0, GY, 2.4], 'z', TAN, 24);
cyl(M, [-0.27, 1.86, 2.36], [-0.27, 1.86, 2.52], 0.036, GUN, 0.03, 12); cyl(M, [-0.27, 1.86, 2.52], [-0.27, 1.86, 2.525], 0.018, HOLE, 0.018, 8); cyl(M, [0.27, 1.97, 2.37], [0.27, 1.97, 2.435], 0.04, TAN2, 0.04, 12); cyl(M, [0.27, 1.97, 2.43], [0.27, 1.97, 2.44], 0.028, GLASS, 0.028, 12);
// barrel: thermal sleeve in sections with clamps, bore evacuator, muzzle reference sensor, open muzzle
lathe(B, [[0.0, 2.53], [0.105, 2.53], [0.102, 3.35], [0.112, 3.37], [0.112, 3.41], [0.1, 3.43], [0.1, 3.52], [0.135, 3.6], [0.14, 3.68], [0.14, 4.12], [0.13, 4.2], [0.094, 4.28], [0.09, 4.82], [0.1, 4.84], [0.1, 4.88], [0.088, 4.9], [0.085, 5.42], [0.095, 5.44], [0.095, MZ - 0.02], [0.088, MZ], [0.062, MZ], [0.06, MZ - 0.3], [0, MZ - 0.3]].map(p => [p[0], p[1]]), [0, GY, 0], 'z', TAN, 26);
for (const z of [2.72, 3.1, 4.5]) lathe(B, [[0.1, z - 0.014], [0.112, z - 0.012], [0.112, z + 0.012], [0.1, z + 0.014]], [0, GY, 0], 'z', TAN2, 22);
box(B, [0, GY + 0.11, 5.5], [0.06, 0.05, 0.09], DARK, 0.01); cyl(B, [0, GY, MZ - 0.29], [0, GY, MZ - 0.285], 0.06, HOLE, 0.06, 14);

// ================= write =================
const prof = { name: 'Steel Front MBT', ownWheels: true, stations: [...stations], links: stations.links, turretPivot: [0, 1.6, RZ], gunPivot: [0, GY, 2.05], muzzle: [0, GY, MZ], trackTop: TT, ring: { r: 0.95, y: 1.712 } };
const bin = [], views = [], accs = [], meshes = [], nodes = []; let off = 0, tris = 0;
const push = (arr, target) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - b.length % 4) % 4; views.push({ buffer: 0, byteOffset: off, byteLength: b.length, target }); bin.push(b, Buffer.alloc(pad)); off += b.length + pad; return views.length - 1; };
for (const [key, list] of Object.entries(parts)) {
  const m = new THREE.BufferGeometry(); for (const name of Object.keys(list[0].attributes)) { const arr = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0)); let o = 0; for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } m.setAttribute(name, new THREE.BufferAttribute(arr, 3)); }
  const g = mergeVertices(m, 1e-5), attrs = {}; tris += g.index.count / 3; const vert = [];
  for (const [name, a] of Object.entries(g.attributes)) {
    let arr = Float32Array.from(a.array), ct = 5126, size = 3, norm; if (name === 'color') { arr = new Uint8Array(a.count * 4).fill(255); for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) arr[i * 4 + k] = Math.round(a.array[i * 3 + k] * 255); ct = 5121; size = 4; norm = true; }
    const acc = { bufferView: push(arr, 34962), componentType: ct, count: a.count, type: 'VEC' + size, normalized: norm }; if (name === 'position') { const bb = new THREE.Box3().setFromBufferAttribute(a); acc.min = bb.min.toArray(); acc.max = bb.max.toArray(); }
    accs.push(acc); attrs[{ position: 'POSITION', normal: 'NORMAL', color: 'COLOR_0' }[name] || name.toUpperCase()] = accs.length - 1; }
  accs.push({ bufferView: push(Uint32Array.from(g.index.array), 34963), componentType: 5125, count: g.index.count, type: 'SCALAR' });
  meshes.push({ name: key, primitives: [{ attributes: attrs, indices: accs.length - 1, material: 0 }] }); nodes.push({ name: key, mesh: meshes.length - 1 });
}
const json = { asset: { version: '2.0', generator: 'steelfront build_mbt' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i), extras: prof }], nodes, meshes, accessors: accs, bufferViews: views, buffers: [{ byteLength: off }], materials: [{ name: 'body', pbrMetallicRoughness: { metallicFactor: 0.15, roughnessFactor: 0.8 } }] };
let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]); const body = Buffer.concat(bin), head = Buffer.alloc(12); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + body.length, 8);
const ch = (b, t) => { const h = Buffer.alloc(8); h.writeUInt32LE(b.length, 0); h.write(t, 4); return Buffer.concat([h, b]); }, glb = Buffer.concat([head, ch(js, 'JSON'), ch(body, 'BIN\0')]);
fs.writeFileSync(process.argv[2] || new URL('../assets/models/mbt_glb.js', import.meta.url), `// Steel Front's own main battle tank, built from code by tools/build_mbt.mjs; base64 GLB\nexport default "${glb.toString('base64')}";\n`);
console.log('parts', nodes.length, 'triangles', tris, 'MB', (glb.length / 1e6).toFixed(2));
