// Tools for lorries traced from a side view: bodies cut out of a side outline and as wide as a function of height and length says, lofted
// bodies, and what is fixed to their walls (doors, windows, slats, steps). Each body also gives its plates as armour triangles
import * as THREE from 'three';
import { V } from './packkit.js';
export const S2 = [1, -1], UP = V(0, 1, 0);
const PI = Math.PI, E = 1e-6;
// a polygon [z, y] cut by a level: the part above (d = 1) or below (d = -1) v on the axis i
const clip = (P, i, v, d) => { const o = []; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], p = (a[i] - v) * d, q = (b[i] - v) * d; if (p >= -E) o.push(a); if (p > E && q < -E || p < -E && q > E) { const u = p / (p - q); o.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } } return o; };
const split = (L, i, c) => { const v = [-99, ...c.slice().sort((a, b) => a - b), 99]; return L.flatMap(P => v.slice(1).map((hi, k) => clip(clip(P, i, v[k], 1), i, hi, -1)).filter(q => q.length > 2)); };
const tri = (o, a, b, c, n0) => { const n = b.clone().sub(a).cross(c.clone().sub(a)), area = n.length() / 2; if (area < 1e-6) return; n.normalize(); const f = n.dot(n0) >= 0; if (!f) n.negate(); o.push({ a, b: f ? b : c, c: f ? c : b, n, area }); };
// body: { P: outline [z, y] in metres (any shape, no crossings), W(z, y): half width, X: where its left side is when it does not stand astride, ys, zs: heights and lengths where W bends }
export function shellTris({ P, W, X = null, ys = [], zs = [] }) {
  const o = [], ar = P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), L = (z, y) => W(z, y), R = (z, y) => X ? X(z, y) : -W(z, y);
  for (const C of split(split([P], 1, ys), 0, zs)) for (const t of THREE.ShapeUtils.triangulateShape(C.map(q => new THREE.Vector2(...q)), [])) for (const [f, s] of [[L, 1], [R, -1]]) tri(o, ...t.map(i => V(f(...C[i]), C[i][1], C[i][0])), V(s, 0, 0));
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = V(0, -(b[0] - a[0]), b[1] - a[1]).multiplyScalar(ar > 0 ? 1 : -1), cut = [0, 1]; for (const [k, l] of [[1, ys], [0, zs]]) for (const v of l) { const u = (v - a[k]) / (b[k] - a[k]); if (u > E && u < 1 - E) cut.push(u); } cut.sort((p, q) => p - q);
    for (let j = 0; j + 1 < cut.length; j++) { const [p, q] = [cut[j], cut[j + 1]].map(u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]), Q = [V(L(...p), p[1], p[0]), V(L(...q), q[1], q[0]), V(R(...q), q[1], q[0]), V(R(...p), p[1], p[0])]; tri(o, Q[0], Q[1], Q[2], n); tri(o, Q[0], Q[2], Q[3], n); } }
  return o;
}
// a body through half outlines, front to rear: [[x, y, z] from the bottom to the top]...; both sides, floor, roof and ends
export function loftTris(secs) {
  const o = [], full = s => [...s.map(([x, y, z]) => V(x, y, z)), ...s.slice().reverse().map(([x, y, z]) => V(-x, y, z))], R = secs.map(full), mid = R.map(r => r.reduce((a, q) => a.add(q), V(0, 0, 0)).divideScalar(r.length));
  for (let i = 0; i + 1 < R.length; i++) { const m = mid[i].clone().add(mid[i + 1]).divideScalar(2), N = R[i].length; for (let j = 0; j < N; j++) { const q = (j + 1) % N, A = R[i][j], B = R[i][q], C = R[i + 1][q], D = R[i + 1][j], n = A.clone().add(B).add(C).add(D).divideScalar(4).sub(m); tri(o, A, B, C, n); tri(o, A, C, D, n); } }
  for (const [r, c, n] of [[R[0], mid[0], mid[0].clone().sub(mid[1])], [R[R.length - 1], mid[mid.length - 1], mid[mid.length - 1].clone().sub(mid[mid.length - 2])]]) for (let j = 0; j < r.length; j++) tri(o, c.clone(), r[j], r[(j + 1) % r.length], n);
  return o;
}
export const draw = (k, T, col) => { const P = []; for (const t of T) P.push(t.a, t.b, t.c); return k.tris(P, col || k.PAINT); };
// what is fixed to the walls of a body of half width W (metres). Points are given in the drawing's pixels; s: side
export function walls(k, W, X = null) {
  const { Z, Y } = k, x = (z, y, s) => s > 0 || !X ? s * W(z, y) : X(z, y), e = 0.02;
  const n = (px, py, s) => { const z = Z(px), y = Y(py); return V(s, -s * (x(z, y + e, s) - x(z, y - e, s)) / (2 * e), -s * (x(z + e, y, s) - x(z - e, y, s)) / (2 * e)).normalize(); };
  const w = (px, py, s, d = 0) => { const z = Z(px), y = Y(py); return V(x(z, y, s), y, z).addScaledVector(n(px, py, s), d); };
  const line = (L, s, r = 0.006, col = k.DARK, d = 0.002) => { for (let i = 0; i + 1 < L.length; i++) k.rod(w(...L[i], s, d), w(...L[i + 1], s, d), r, col, 6); };
  const loop = (L, s, r, col, d) => line([...L, L[0]], s, r, col, d);
  const fan = (L, s, d, col) => { const P = [], q = L.map(p => w(...p, s, d)), f = n(...L[0], s); for (let i = 1; i + 1 < q.length; i++) { const c = q[i].clone().sub(q[0]).cross(q[i + 1].clone().sub(q[0])).dot(f) > 0; P.push(q[0], q[c ? i : i + 1], q[c ? i + 1 : i]); } k.tris(P, col); };
  // a window: rubber, frame, bolts
  const win = (L, s, bolts = true) => { fan(L, s, 0.006, k.GLASS); loop(L, s, 0.013, k.DARK, 0.004); const c = L.reduce((a, p) => [a[0] + p[0] / L.length, a[1] + p[1] / L.length], [0, 0]), f = 1.13, O = L.map(p => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f]); loop(O, s, 0.011, k.PAINT, 0.004); if (bolts) O.forEach((p, i) => { const q = O[(i + 1) % O.length]; for (const u of [0, 0.5]) k.hex(w(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, s, 0.008), n(...p, s), 0.009); }); };
  // a raised plate with its edge
  const plate = (L, s, t = 0.02, col) => { fan(L, s, t, col || k.PAINT); const P = []; L.forEach((p, i) => { const q = L[(i + 1) % L.length], a = w(...p, s, 0), b = w(...q, s, 0), c = w(...q, s, t), d = w(...p, s, t); P.push(a, b, c, a, c, d, a, c, b, a, d, c); }); k.tris(P, col || k.PAINT); };
  const hinge = (px, py, s, l = 0.13) => { const c = w(px, py, s, 0.014); k.cylN(c, UP, 0.02, l, k.PAINT, 10); k.add(k.ob(0.1, l * 0.7, 0.012, w(px, py, s, 0.006), n(px, py, s), k.PAINT)); };
  const grip = (a, b, s, h = 0.05, r = 0.011) => k.handle(w(...a, s), w(...b, s), n(...a, s), h, r);
  const bolts = (a, b, m, s, r = 0.011) => { for (let i = 0; i <= m; i++) { const p = [a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m]; k.hex(w(...p, s), n(...p, s), r); } };
  // slats over a dark opening: L = four corners (front upper, rear upper, rear lower, front lower); dir 'h' level, 'd' slanting
  const slats = (L, s, m, dir = 'h', r = 0.012) => { fan(L, s, 0.003, k.DARK); loop(L, s, 0.014, k.PAINT, 0.006); const at = (u, v) => { const a = [L[0][0] + (L[1][0] - L[0][0]) * u, L[0][1] + (L[1][1] - L[0][1]) * u], b = [L[3][0] + (L[2][0] - L[3][0]) * u, L[3][1] + (L[2][1] - L[3][1]) * u]; return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v]; }; for (let i = 1; i < m; i++) { const t = i / m; if (dir === 'h') k.rod(w(...at(0, t), s, 0.008), w(...at(1, t), s, 0.008), r, k.PAINT, 6); else { const q = t * 2 - 1, a = q < 0 ? [0, -q] : [q, 0], b = q < 0 ? [1 + q, 1] : [1, 1 - q]; k.rod(w(...at(...a), s, 0.008), w(...at(...b), s, 0.008), r, k.PAINT, 6); } } };
  return { w, n, line, loop, fan, win, plate, hinge, grip, bolts, slats };
}
// a box with a lid, its seams, two latches and bolts: middle x, px z0..z1, py y0..y1 (upper, lower), width; s: the side its front looks to
export const locker = (k, x, z0, z1, y0, y1, wd, s, { lid = 0, col, latch = 2 } = {}) => { const a = k.Z(z0), b = k.Z(z1), t = k.Y(y0), u = k.Y(y1), c = (a + b) / 2, f = x + s * (wd / 2 + 0.002), C = col || k.PAINT, N = V(s, 0, 0); k.add(k.box(wd, t - u, a - b, x, (t + u) / 2, c, C)); const r = (p, q) => k.rod(V(f, p[1], p[0]), V(f, q[1], q[0]), 0.006, k.DARK, 5), m = lid ? t - (t - u) * lid : t - 0.02; r([a - 0.02, m], [b + 0.02, m]); r([a - 0.02, u + 0.02], [b + 0.02, u + 0.02]); r([a - 0.02, m], [a - 0.02, u + 0.02]); r([b + 0.02, m], [b + 0.02, u + 0.02]); for (let i = 0; i < latch; i++) { const z = a + (b - a) * (i + 0.5) / latch; k.add(k.box(0.02, 0.07, 0.05, f + s * 0.006, m - 0.01, z, k.METAL)); k.cylN(V(f + s * 0.018, m + 0.012, z), V(0, 0, 1), 0.01, 0.07, k.METAL, 8); } for (const z of [a - 0.045, b + 0.045]) for (const y of [u + 0.05, t - 0.04]) k.hex(V(f, y, z), N, 0.009); };
// a ladder of steps hanging under a door
export const ladder = (k, x, z0, z1, y0, y1, n, d = 0.16) => { for (const z of [z0, z1]) k.rod(V(x, k.Y(y0), k.Z(z)), V(x, k.Y(y1), k.Z(z)), 0.016, k.PAINT, 8); for (let i = 0; i < n; i++) { const y = k.Y(y1) + (k.Y(y0) - k.Y(y1)) * i / n; k.add(k.box(d, 0.022, k.Z(z0) - k.Z(z1), x, y, (k.Z(z0) + k.Z(z1)) / 2, k.PAINT)); for (let j = 1; j < 5; j++) k.add(k.box(d - 0.03, 0.006, 0.012, x, y + 0.013, k.Z(z0) + (k.Z(z1) - k.Z(z0)) * j / 5, k.METAL)); } };
// a mirror on its two stays, looking back
export const mirror = (k, a, b, w = 0.2, h = 0.36) => { k.tube([a, a.clone().lerp(b, 0.5).add(V(0, 0.05, 0.02)), b.clone().add(V(0, h * 0.4, 0))], 0.012, k.DARK, 14, 7); k.rod(a.clone().add(V(0, -h * 0.6, 0)), b.clone().add(V(0, -h * 0.35, 0)), 0.01, k.DARK, 7); k.add(k.box(w, h, 0.05, b.x, b.y, b.z, k.DARK), k.box(w - 0.03, h - 0.03, 0.006, b.x, b.y, b.z - 0.028, k.METAL)); };
// a spare wheel lying against something: middle, radius, width, axis along x
export const spare = (k, x, y, z, r, w, ax = 'x') => { const t = [[r * 0.58, -w * 0.42], [r * 0.66, -w * 0.5], [r * 0.9, -w * 0.5], [r * 0.985, -w * 0.36], [r, -w * 0.18], [r, w * 0.18], [r * 0.985, w * 0.36], [r * 0.9, w * 0.5], [r * 0.66, w * 0.5], [r * 0.58, w * 0.42]]; k.lathe(t, x, y, z, k.RUBBER, ax, 44); k.lathe([[0.0, -w * 0.2], [r * 0.2, -w * 0.22], [r * 0.22, -w * 0.1], [r * 0.46, -w * 0.05], [r * 0.54, -w * 0.38], [r * 0.6, -w * 0.43], [r * 0.6, w * 0.43], [r * 0.54, w * 0.38], [r * 0.46, w * 0.05], [r * 0.22, w * 0.1], [r * 0.2, w * 0.22], [0, w * 0.2]], x, y, z, k.PAINT, ax, 34);
  const u = ax === 'x' ? V(1, 0, 0) : ax === 'y' ? UP : V(0, 0, 1), p = ax === 'x' ? V(0, 0, 1) : V(1, 0, 0), q = u.clone().cross(p), c = V(x, y, z); for (let i = 0; i < 10; i++) { const a = i / 5 * PI, d = p.clone().multiplyScalar(Math.cos(a)).addScaledVector(q, Math.sin(a)); for (const s of S2) k.cylN(c.clone().addScaledVector(d, r * 0.33).addScaledVector(u, s * w * 0.1), u, 0.016, 0.05, k.METAL, 6); } const m = 34; for (let i = 0; i < m; i++) { const a = i / m * 2 * PI, d = p.clone().multiplyScalar(Math.cos(a)).addScaledVector(q, Math.sin(a)); for (const s of S2) { const g = k.ob(w * 0.4, 0.05, 0.03, c.clone().addScaledVector(d, r * 0.995).addScaledVector(u, s * w * 0.27), d, k.RUBBER, q.clone().multiplyScalar(Math.cos(a)).addScaledVector(p, -Math.sin(a)).addScaledVector(u, s * 0.5).normalize()); k.add(g); } } };
// a rear lamp group and a lamp behind a frame
export const tailLamp = (k, x, y, z, w = 0.3, h = 0.14) => { k.add(k.box(w, h, 0.07, x, y, z, k.PAINT)); for (const [d, c] of [[-0.3, [0.42, 0.015, 0.01]], [0, [0.5, 0.2, 0.02]], [0.3, [0.5, 0.5, 0.46]]]) k.add(k.box(w * 0.25, h * 0.6, 0.02, x + d * w, y, z - 0.04, c)); };
// a gun drawn tipped up by the slope t round the point PV: L(px, py) = the same point with the gun level, [forward of PV, over the bore] in metres
export const level = (PV, t, S) => { const a = Math.atan(t), c = Math.cos(a), s = Math.sin(a); return (x, y) => [-((x - PV[0]) * c + (y - PV[1]) * s) / S, ((x - PV[0]) * s - (y - PV[1]) * c) / S]; };
// a two-chamber muzzle brake, open at both sides, on a bore of radius B: from z0 to the muzzle z1, R = its greatest radius
export function bigBrake(k, gy, pz, z0, z1, B, R) {
  const { add, box, PAINT, DARK } = k, l = z1 - z0, u = f => z0 + l * f, lt = P => k.lathe(P, 0, gy, pz, PAINT, 'z', 30); lt([[B, z0], [B + 0.033, z0 + 0.02], [R * 0.9, u(0.3)], [R * 0.98, u(0.37)], [B, u(0.37)]]); lt([[B, u(0.62)], [R, u(0.62)], [R, u(0.69)], [B, u(0.69)]]); lt([[B, u(0.92)], [R * 0.98, u(0.92)], [R * 0.95, z1], [B, z1]]); k.lathe([[B + 0.012, u(0.35)], [B + 0.012, u(0.97)]], 0, gy, pz, DARK, 'z', 24);
  for (const s of S2) for (const [a, b] of [[u(0.35), u(0.64)], [u(0.67), u(0.94)]]) { add(box(R * 1.28, 0.045, b - a, 0, gy + s * R * 0.8, pz + (a + b) / 2, PAINT)); for (const q of S2) add(k.ob(0.06, b - a, 0.03, V(q * R * 0.67, gy + s * R * 0.69, pz + (a + b) / 2), V(q, s, 0).normalize(), PAINT, V(0, 0, 1))); } k.cylN(V(0, gy, pz + z1 - 0.002), V(0, 0, 1), B, 0.006, DARK, 22);
}
// a turning race with its bolts on the deck
export const race = (k, y0, tz, r, h = 0.05) => { k.lathe([[r * 0.6, -0.06], [r, -0.06], [r, h * 0.6], [r - 0.06, h], [0, h]], 0, y0, tz, k.PAINT, 'y', 48); const m = Math.round(r * 36); for (let i = 0; i < m; i++) { const a = i / m * 2 * PI; k.hex(V(Math.sin(a) * (r - 0.03), y0 + h * 0.8, tz + Math.cos(a) * (r - 0.03)), UP, 0.013); } };
// the edge of a mudguard that follows the wheels: px points, from x0 out to x1, its lip lip px deep
export const mudguard = (k, L, x0, x1, lip = 0.1) => { const P = L.map(([a, b]) => [k.Z(a), k.Y(b)]); for (const s of S2) { k.sheet(P, s * x0, s * x1, 0.022); k.sheet(P.map(([a, b]) => [a, b - 0.012]), s * (x1 - 0.02), s * x1, lip); for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5)); for (let j = 0; j < m; j++) { const u = (j + 0.5) / m; k.hex(V(s * x1, a[1] + (b[1] - a[1]) * u - lip * 0.45, a[0] + (b[0] - a[0]) * u), V(s, 0, 0), 0.012); } } } };
// an arm of the rear spade, its blade and ribs are the caller's; turns what was drawn since n0 by a round the hinge H
export const turned = (k, n0, H, a) => { for (let i = n0; i < k.o.length; i++) { const g = k.o[i]; g.translate(0, -H.y, -H.z); g.rotateX(a); g.translate(0, H.y, H.z); } };
// a wiper at rest along the lower edge of a pane of height h (f = face() of that pane): spindle in the wall under the glass, its cap, the sprung arm, the clip, and the
// blade lying on the glass: bridge, two claws and the rubber. u0: where the spindle stands, L: the blade's length, dir: the side it lies to
export function wiper(k, f, u0, h, L = 0.5, dir = 1) {
  const { DARK, METAL } = k, N = f(0, 0, 1).sub(f(0, 0, 0)).normalize(), g = 0.036, v0 = -h / 2 - 0.068, v1 = -h / 2 + 0.05, um = u0 + dir * 0.4, bar = (a, b, w, t, col = DARK) => { const n = b.clone().sub(a), l = n.length(); k.add(k.ob(w, t, l, a.clone().add(b).multiplyScalar(0.5), n.normalize(), col, N)); };
  k.cylN(f(u0, v0, 0.022), N, 0.02, 0.07, DARK, 16); k.cylN(f(u0, v0, 0.062), N, 0.026, 0.02, DARK, 18); k.hex(f(u0, v0, 0.072), N, 0.011, METAL);
  const A = t => f(u0 + (um - u0) * t, v0 + (v1 - v0) * t, 0.07 + 0.004 * Math.sin(Math.PI * t) - 0.004 * t); bar(A(-0.03), A(0.3), 0.026, 0.016); bar(A(0.28), A(0.72), 0.017, 0.01); bar(A(0.7), A(1), 0.012, 0.008); k.rod(A(0.1), A(0.3), 0.005, METAL, 6); k.cylN(A(0.3), N, 0.007, 0.022, METAL, 8);
  k.add(k.ob(0.05, 0.022, 0.02, f(um, v1, g + 0.026), N, DARK, f(0, 1, 0).sub(f(0, 0, 0)))); const B = (t, d) => f(um + t * L / 2, v1, d); for (const e of [-1, 1]) { bar(B(0, g + 0.026), B(e * 0.55, g + 0.017), 0.011, 0.007); bar(B(e * 0.28, g + 0.011), B(e * 0.55, g + 0.018), 0.008, 0.005); bar(B(e * 0.55, g + 0.018), B(e * 0.94, g + 0.01), 0.008, 0.005); }
  bar(B(-1, g + 0.0085), B(1, g + 0.0085), 0.011, 0.005); bar(B(-1, g + 0.0035), B(1, g + 0.0035), 0.005, 0.009);
}
