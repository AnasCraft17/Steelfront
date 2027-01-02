// The glass house of the rounded pick-ups (pack-pick.js): one pressed skin. The side wall rolls over a radius into the windscreen's pillars, the roof and the rear corners;
// the roof and the windscreen are arched across. Windows with rounded corners in flat black seals, a black centre post, the black corner the mirror stands on.
// All is drawn upright, cab() leans it in afterwards.
import * as THREE from 'three';
import { V } from './packkit.js';
import { grid, mesh, round } from './pick-nose.js';
const S2 = [1, -1], PI = Math.PI, BLACK = [0.016, 0.016, 0.017], RUB = [0.01, 0.01, 0.01], LINER = [0.16, 0.155, 0.14], sm = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// what of a convex outline lies on the inner side of a line through p with the inward normal n
const cut = (P, p, n) => { const o = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], da = (a[0] - p[0]) * n[0] + (a[1] - p[1]) * n[1], db = (b[0] - p[0]) * n[0] + (b[1] - p[1]) * n[1]; if (da >= 0) o.push(a); if (da * db < 0) { const f = da / (da - db); o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } }); return o; };
// corners made round
export const fillet = (P, r, n = 5) => { P = P.filter((p, i) => { const q = P[(i + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; }); return P.flatMap((b, i) => { const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), co = (u[0] * v[0] + u[1] * v[1]) / lu / lv; if (co < -0.97) return [b]; const d = Math.min(r, lu * 0.45, lv * 0.45), p = [b[0] + u[0] / lu * d, b[1] + u[1] / lu * d], q = [b[0] + v[0] / lv * d, b[1] + v[1] / lv * d]; return Array.from({ length: n + 1 }, (_, j) => { const t = j / n, s = 1 - t; return [0, 1].map(e => p[e] * s * s + b[e] * 2 * s * t + q[e] * t * t); }); }); };
// its lines in metres: the outline from the windscreen's foot over the roof down to the belt, outward normals, radius and arch at each point
const made = new WeakMap();
export function house(S) {
  if (made.has(S.glass)) return made.get(S.glass); const Z = z => (S.px.c - z) / S.px.s, Y = y => (S.px.g - y) / S.px.s, yb = Y(S.belt), G = S.glass, m = ([z, y]) => [Z(z), Y(y)];
  const raw = round([...G, ...S.roof.slice(1), [S.cabR, S.belt]], 3).map(m), d0 = [raw[1][0] - raw[0][0], raw[1][1] - raw[0][1]], l0 = Math.hypot(...d0), src = [[raw[0][0] - d0[0] / l0 * 0.07, raw[0][1] - d0[1] / l0 * 0.07], ...raw], P = []; // (begun a little under the bonnet)
  for (let i = 0; i + 1 < src.length; i++) { const [a, b] = [src[i], src[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.045)); for (let j = 0; j < n; j++) P.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } P.push(src[src.length - 1]);
  const head = m(G[G.length - 1]), yr = Math.max(...P.map(q => q[1])), zr = Z(S.cabR), L = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1, n = [dy / l, -dz / l], f = sm(n[1], 0.8, 0.97), back = n[0] < 0 ? 1 - f : 0, r = 0.04 + 0.026 * f + 0.012 * back, c = (0.055 * (1 - f) + 0.032 * f) * (1 - back); return { p, n, r, c, f, back }; });
  // an outline drawn in by d(front, top, back), open below at y0, between two posts
  const inn = (d, y0, z0, z1) => { let Q = [[z1, y0], [z0, y0], [z0, yr + 1], [z1, yr + 1]]; for (let i = 1; i + 1 < L.length; i++) { const q = L[i], t = q.n[0] < 0 ? d[2] * (1 - q.f) + d[1] * q.f : d[0] * (1 - q.f) + d[1] * q.f; Q = cut(Q, [q.p[0] - q.n[0] * t, q.p[1] - q.n[1] * t], [-q.n[0], -q.n[1]]); } return Q; };
  const o = { Z, Y, yb, L, head, zr, yr, inn, W: S.W }; made.set(S.glass, o); return o;
}
// the line along which the roof's radius begins: the top of the flat side wall, front to rear
export const wallTop = S => house(S).L.map(q => [q.p[0] - q.n[0] * q.r, q.p[1] - q.n[1] * q.r]);
// the windows: [{ out, in: glass inside the seal, shut, z0, z1 }]
export function windows(S) {
  const H = house(S), d = [0.092, 0.112, 0.15], y0 = H.yb + 0.012, B = S.posts.map(H.Z), L = [];
  for (let i = 0; i <= S.posts.length; i++) { const zf = i ? B[i - 1] - 0.05 : H.Z(S.fw) + 1, zb = B.length > i && S.posts.length > i ? B[i] + 0.05 : H.zr; const w = q => H.inn(d.map(v => v + q), y0 + q, zb + q, zf - q); void w; L.push([w, i]); }
  return L.map(([w, i]) => { const a = w(0), zmax = Math.max(...a.map(q => q[0])), f = i === 0 ? zmax - 0.15 : 9, lim = (P, q) => i === 0 ? cut(P, [f - q, 0], [-1, 0]) : P; return { out: fillet(lim(a, 0), 0.04), in: fillet(lim(w(0.014), 0.014), 0.03), full: a, shut: i > 0, f, tip: zmax }; });
}
export function greenhouse(k, S) {
  const { PAINT, GLASS, add, box } = k, H = house(S), { L, W, yb, head, zr } = H, n0 = L.findIndex(q => q.p[1] > H.Y(S.glass[0][1]) + 0.025), nh = L.findIndex(q => Math.hypot(q.p[0] - head[0], q.p[1] - head[1]) < 0.055), nr = L.findIndex(q => q.back > 0.55), N = 7;
  const fm = q => PI / 2 - Math.atan2(2 * q.c, W - q.r), Xe = q => W - q.r * (1 - Math.cos(fm(q))), pt = (q, x, d = 0) => { const X = Xe(q), u = x / X, e = q.r * (1 - Math.sin(fm(q))), h = q.c * (1 - u * u) - e, n = V(2 * q.c * u / X, q.n[1], q.n[0]).normalize(); return [V(x, q.p[1] + q.n[1] * h, q.p[0] + q.n[0] * h).addScaledVector(n, d), n]; };
  // the rolled edge on both sides, and what one sees of it from inside
  for (const s of S2) { const R = L.map(q => Array.from({ length: N + 1 }, (_, j) => { const a = fm(q) * j / N, d = q.r * (1 - Math.sin(a)); return [V(s * (W - q.r * (1 - Math.cos(a))), q.p[1] - q.n[1] * d, q.p[0] - q.n[0] * d), V(s * Math.cos(a), q.n[1] * Math.sin(a), q.n[0] * Math.sin(a))]; })); mesh(k, grid(R, s > 0), PAINT);
    const I = L.map(q => [[V(s * (W - 0.03), q.p[1] - q.n[1] * (q.r + 0.004), q.p[0] - q.n[0] * (q.r + 0.004)), 0], [V(s * (Xe(q) - 0.012), q.p[1] - q.n[1] * (0.03 + q.r * 0.35), q.p[0] - q.n[0] * (0.03 + q.r * 0.35)), 0], [pt(q, s * (Xe(q) - 0.03), -0.012)[0], 0]].map(([p]) => [p, V(-s * 0.8, -q.n[1] * 0.6, -q.n[0] * 0.6)])); mesh(k, grid(I, s < 0), LINER); }
  // across: the windscreen in its black edge, the sheet above it, the roof, down to the rear window
  const strip = (i0, i1, xs, col, d = 0, flip = false) => { const G = []; for (let i = i0; i <= i1; i++) { const X = Xe(L[i]); G.push(xs.map(u => { const [p, n] = pt(L[i], Math.sign(u) * Math.max(0, X - (1 - Math.abs(u)) * W), d); return [p, flip ? n.clone().negate() : n]; })); } mesh(k, grid(G, flip), col); }, U = Array.from({ length: 17 }, (_, i) => i / 8 - 1), e = 0.036 / W, edge = [1 - e, 1];
  strip(0, n0, U, BLACK); strip(nh, nr, U, PAINT); strip(nh - 1, nh, U, BLACK, -0.001); strip(nh, nr, U.map(u => u * 0.98), LINER, -0.02, true); strip(n0, nh, edge, BLACK, -0.001); strip(n0, nh, edge.map(v => -v).reverse(), BLACK, -0.001); strip(n0, nh - 1, U.map(u => u * (1 - e)), GLASS, -0.003);
  for (const s of S2) { const P = []; for (let i = n0; i <= nh; i++) P.push(pt(L[i], s * (Xe(L[i]) + 0.001), 0.0005)[0]); k.tube(P, 0.0032, RUB, P.length * 2, 5); } k.tube(U.map(u => pt(L[nh], u * Xe(L[nh]), 0.0005)[0]), 0.0032, RUB, 24, 5);
  // the wall behind: its window in a broad seal
  { const a = L[nr].p, yt = a[1], lean = (a[0] - zr) / Math.max(0.1, yt - yb), zz = y => zr + Math.max(0, y - yb) * lean, X = W - 0.056, xw = W * 0.69, y0 = yb + 0.07, y1 = yt - 0.05, P = (x, y, o = 0) => V(x, y, zz(y) + o), face = (sh, hole, o, col, t = 0.022) => { const s = new THREE.Shape(sh.map(q => new THREE.Vector2(...q))); if (hole) s.holes.push(new THREE.Path(hole.map(q => new THREE.Vector2(...q)))); let g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); if (g.index) g = g.toNonIndexed(); const A = g.attributes.position; for (let i = 0; i < A.count; i++) A.setZ(i, A.getZ(i) + o + zz(A.getY(i))); g.computeVertexNormals(); k.add(k.Q.paint(g, col)); };
    const rect = q => fillet([[xw - q, y0 + q], [xw - q, y1 - q], [-xw + q, y1 - q], [-xw + q, y0 + q]], 0.05 - q * 0.6, 6); face([[X, yb], [X, yt + 0.004], [-X, yt + 0.004], [-X, yb]], rect(0), 0, PAINT); face(rect(-0.003), rect(0.022), -0.003, RUB, 0.02); face(rect(0.02), null, 0.006, GLASS, 0.004); if (S.slide) for (const x of [-0.16, 0.16]) k.rod(P(x, y0 + 0.02, 0.002), P(x, y1 - 0.02, 0.002), 0.008, RUB, 8);
    add(box(0.3, 0.028, 0.02, 0, yt + 0.0, zz(yt) - 0.004, [0.3, 0.015, 0.01])); }
  // seals, glass, centre post and sill trim, all but flush with the wall
  const ring = (s, w, x0 = W - 0.02, x1 = W + 0.0015) => k.slab(w.out, s * x0, s * x1, RUB, [w.in]), WN = windows(S);
  for (const s of S2) { for (const w of WN) { ring(s, w); if (w.shut) k.slab(w.in, s * (W - 0.014), s * (W - 0.01), GLASS); else { const lo = Math.min(...w.in.map(q => q[1])), z0 = Math.min(...w.in.map(q => q[0])) + 0.012, z1 = Math.max(...w.in.map(q => q[0])) - 0.004; k.slab([[z0, lo - 0.01], [z0, lo + 0.03], [z1 - 0.01, lo + 0.03], [z1, lo - 0.01]], s * (W - 0.016), s * (W - 0.012), GLASS); } }
    { const w = WN[0], T = fillet(cut(w.full, [w.f + 0.004, 0], [1, 0]), 0.008, 3); if (T.length > 2) k.slab(T, s * (W - 0.02), s * (W + 0.002), BLACK); } // (the corner the mirror stands on)
    if (WN[1]) { const a = WN[0].out, b = WN[1].out, zs = [Math.max(...b.map(q => q[0])) - 0.012, Math.min(...a.map(q => q[0])) + 0.012], y0 = yb + 0.012, tp = Math.min(Math.max(...a.map(q => q[1])), Math.max(...b.map(q => q[1]))); k.slab([[zs[0], y0], [zs[0], tp - 0.004], [zs[1], tp - 0.004], [zs[1], y0]], s * (W - 0.01), s * (W + 0.001), BLACK); }
    const z0 = Math.min(...WN[WN.length - 1].out.map(q => q[0])) - 0.02, z1 = WN[0].tip + 0.03; k.slab([[z0, yb - 0.006], [z0, yb + 0.012], [z1 - 0.014, yb + 0.012], [z1, yb - 0.006]], s * (W - 0.004), s * (W + 0.005), RUB); }
}
// the gap round a door: up over the window along the roof, below as the drawing has it
export function doorLine(S, d, i) {
  const H = house(S), zs = d.p.map(q => H.Z(q[0])), z1 = Math.max(...zs), z0 = Math.min(...d.p.filter(q => q[1] <= S.belt + 12).map(q => H.Z(q[0]))), pm = S.posts.map(H.Z), f = i ? pm[i - 1] - 0.003 : z1, b = S.posts.length > i ? pm[i] + 0.003 : z0, top = H.inn([0.052, 0.074, 0.1], H.yb, b, f).filter(q => q[1] > H.yb + 1e-4).sort((p, q) => q[0] - p[0] || p[1] - q[1]), low = d.p.map(([z, y]) => [H.Z(z), H.Y(y)]).filter(q => q[1] < H.yb - 0.03), zm = (f + b) / 2;
  const F = low.filter(q => q[0] >= zm).sort((p, q) => p[1] - q[1]), R = low.filter(q => q[0] < zm).sort((p, q) => q[1] - p[1]), at = H.inn([0.052, 0.074, 0.1], H.yb, b, f).filter(q => q[1] <= H.yb + 1e-4).map(q => q[0]), z9 = Math.max(...at, zm);
  return [...F, [Math.min(f, z9), H.yb], ...top.filter(q => q[0] < Math.min(f, z9) + 1e-6), [b, H.yb], ...R];
}
// a mirror of today: a housing in the car's colour on a black foot, its glass to the rear
export function mirror(k, s, c, lean, col) {
  const R = (z, w, h, o = 0) => Array.from({ length: 24 }, (_, i) => { const a = i / 24 * 2 * PI, e = 0.5, p = v => Math.sign(v) * Math.abs(v) ** e; return V(s * (0.135 + o + p(Math.cos(a)) * w), 0.075 + p(Math.sin(a)) * h + 0.1 * w * p(Math.cos(a)), z + 0.16 * p(Math.cos(a)) * w * -1).add(c); }), ring = [R(-0.05, 0.088, 0.07), R(-0.045, 0.094, 0.076), R(0.0, 0.094, 0.076), R(0.03, 0.084, 0.066), R(0.048, 0.06, 0.044), R(0.055, 0.03, 0.02)], ctr = ring.map(r => r.reduce((a, p) => a.add(p), V(0, 0, 0)).divideScalar(24));
  const G = ring.map((r, i) => [...r, r[0]].map(p => { const n = p.clone().sub(ctr[i]).normalize(); n.z += [-0.6, -0.1, 0.25, 0.7, 1.4, 3][i]; return [p, n.normalize()]; })); const T = grid(G, s > 0), t = T[40], f = t[1][0].clone().sub(t[0][0]).cross(t[2][0].clone().sub(t[0][0])).dot(t[0][1]); mesh(k, f > 0 ? T : T.map(q => [q[0], q[2], q[1]]), col || BLACK);
  const cap = (r, n, col) => { const m = r.reduce((a, p) => a.add(p), V(0, 0, 0)).divideScalar(r.length), P = []; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; P.push(m, p, q, m, q, p); }); k.tris(P, col); }; cap(ring[0], 0, RUB); cap(R(-0.0515, 0.078, 0.06), 0, [0.3, 0.33, 0.36]); cap(ring[5], 1, col || BLACK);
  k.tube([c.clone().add(V(-s * 0.012, 0.0, 0)), c.clone().add(V(s * 0.03, 0.012, 0)), c.clone().add(V(s * 0.07, 0.045, 0))], 0.021, BLACK, 12, 10);
}
