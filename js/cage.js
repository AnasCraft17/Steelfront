// Add-on protection of the workshop's vehicles: the slat cage (framed panels of flat steel bars on brackets, round the turret and behind
// the hull) and rows of reactive armour bricks laid out plate by plate. Metres; x left, y up, z forward. Q: the drawing helpers of builder.js
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), GAP = 0.03, BAR = 0.075; // GAP between panels, BAR: one slat to the next
export const CAGE_OFF = 0.32;

// where a ray meets the triangles (distance), or null
export function hitTris(o, d, tris) {
  const r = new THREE.Ray(o, d), q = V(0, 0, 0); let best = null; for (const t of tris) if (r.intersectTriangle(t.a, t.b, t.c, false, q)) { const l = q.distanceTo(o); if (best === null || l < best) best = l; } return best;
}
// one flat run of cage from A to B (its lower edge), h high, n pointing out; walls: what the brackets reach back to
export { run as cageRun };
function run(Q, A, B, h, n, walls, reach) {
  const { orientedBox: box, paint, PAINT, METAL } = Q, out = [], L = A.distanceTo(B), D = B.clone().sub(A).normalize(), num = Math.max(1, Math.round(L / 1.15)), w = (L - (num - 1) * GAP) / num, tone = k => PAINT.map(v => v * k), at = (s, y, o = 0) => A.clone().addScaledVector(D, s).addScaledVector(UP, y).addScaledVector(n, o);
  const ns = Math.max(3, Math.round((h - 0.05) / BAR)), arm = (s, y) => { const p = at(s, y, -0.02), l = hitTris(p, n.clone().negate(), walls); if (l === null || l > reach || l < 0.04) return; // bracket: a strut with its foot welded to the wall
    const g = new THREE.CylinderGeometry(0.015, 0.015, l, 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, n)); g.translate(...p.clone().addScaledVector(n, -l / 2).toArray()); out.push(paint(g, tone(0.85)), box(0.09, 0.09, 0.014, p.clone().addScaledVector(n, -l + 0.004), n, tone(0.9))); };
  for (let i = 0; i < num; i++) {
    const s0 = i * (w + GAP), s1 = s0 + w, m = (s0 + s1) / 2;
    for (const s of [s0 + 0.018, s1 - 0.018]) out.push(box(0.036, h, 0.05, at(s, h / 2), n, tone(0.92))); // end posts
    for (const y of [0.014, h - 0.014]) out.push(box(w, 0.028, 0.05, at(m, y), n, tone(0.92)));             // rails
    for (let k = 1; k < ns; k++) out.push(box(w - 0.05, 0.013, 0.042, at(m, 0.014 + (h - 0.028) * k / ns, 0.004), n, tone(0.62)));
    const st = Math.max(1, Math.round(w / 0.42)); for (let k = 1; k < st; k++) out.push(box(0.012, h - 0.04, 0.03, at(s0 + w * k / st, h / 2, -0.024), n, tone(0.78))); // stiffeners behind the bars
    for (const y of [h * 0.18, h * 0.82]) { for (const s of [s0 + 0.018, s1 - 0.018]) { arm(s, y); out.push(box(0.022, 0.022, 0.014, at(s, y, 0.03), n, METAL)); } }
  }
  const a = A, b = B, c = B.clone().addScaledVector(UP, h), d = A.clone().addScaledVector(UP, h), tri = (p, q, r) => ({ a: p, b: q, c: r, n: n.clone(), key: 'slat', area: L * h / 2 });
  return { geo: out, tris: [tri(a, b, c), tri(a, c, d)] };
}
const join = L => ({ geo: L.flatMap(q => q.geo), tris: L.flatMap(q => q.tris) });
// round a turret: both sides, the rear and its corners. The cage is the turret's outline seen from above, squared off; geos: what is fitted on it
export function turretCage(Q, tris, geos, y0, y1) {
  const wall = tris.flatMap(t => [t.a, t.b, t.c]).map(p => [p.x, p.z]), fit = []; for (const g of geos) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > y0 - 0.03 && y < y1 + 0.03) fit.push([P.getX(i), P.getZ(i)]); } }
  const r2 = Math.SQRT1_2, dirs = [[r2, r2], [1, 0], [r2, -r2], [0, -1], [-r2, -r2], [-1, 0], [-r2, r2]], sup = (L, d) => L.reduce((m, p) => Math.max(m, p[0] * d[0] + p[1] * d[1]), -1e9);
  const lines = dirs.map(d => ({ d, h: Math.max(sup(wall, d) + CAGE_OFF, sup(fit, d) + 0.09) })), meet = (a, b) => { const q = a.d[0] * b.d[1] - a.d[1] * b.d[0]; return [(a.h * b.d[1] - b.h * a.d[1]) / q, (a.d[0] * b.h - b.d[0] * a.h) / q]; };
  const pts = lines.slice(0, -1).map((l, i) => meet(l, lines[i + 1])), runs = [];
  for (let i = 0; i + 1 < pts.length; i++) { const d = dirs[i + 1], a = V(pts[i][0], y0, pts[i][1]), b = V(pts[i + 1][0], y0, pts[i + 1][1]), n = V(d[0], 0, d[1]), D = b.clone().sub(a); if (D.x * d[1] - D.z * d[0] < 0 === V(pts[1][0] - pts[0][0], 0, pts[1][1] - pts[0][1]).x * dirs[1][1] - (pts[1][1] - pts[0][1]) * dirs[1][0] < 0 && D.length() > 0.25) runs.push(run(Q, a, b, y1 - y0, n, tris, 0.9)); }
  return join(runs);
}
// behind the hull: one straight run as wide as the hull, clear of everything on the tail
export function tailCage(Q, tris, geos, hw, y0, y1, zMax) {
  let z = Math.min(...tris.flatMap(t => [t.a.z, t.b.z, t.c.z])) - CAGE_OFF; for (const g of geos) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > y0 - 0.03 && P.getY(i) < y1 + 0.03 && Math.abs(P.getX(i)) < hw + 0.05) z = Math.min(z, P.getZ(i) - 0.07); }
  return run(Q, V(hw, y0, Math.min(z, zMax)), V(-hw, y0, Math.min(z, zMax)), y1 - y0, V(0, 0, -1), tris, 1.2);
}

// one brick standing on c: the box, its lid and two bolts
function brick({ orientedBox: box, METAL }, w, h, d, c, n, X, Y, col) {
  const p = k => c.clone().addScaledVector(n, k), o = [box(w, h, d * 0.86, p(d * 0.43), n, col), box(w - 0.03, h - 0.03, d * 0.16, p(d * 0.93), n, col.map(v => v * 1.06))];
  for (const s of [-1, 1]) o.push(box(0.02, 0.02, 0.01, p(d + 0.003).addScaledVector(X, s * (w / 2 - 0.035)).addScaledVector(Y, h / 2 - 0.035), n, METAL)); return o;
}
// a rounded turret: level rows of bricks round its front and sides, from the gun (its half width free) backwards
export function brickRings(Q, tris, cz, [bw, bh, bd], col, free) {
  const out = [], ys = tris.flatMap(t => [t.a.y, t.b.y, t.c.y]), top = Math.max(...ys), q = V(0, 0, 0), ray = new THREE.Ray();
  const wall = (a, y) => { const d = V(-Math.sin(a), 0, -Math.cos(a)); ray.set(V(-d.x * 8, y, cz - d.z * 8), d); let l = 1e9, n = null, p = null; for (const t of tris) if (t.n.y < 0.75 && ray.intersectTriangle(t.a, t.b, t.c, false, q)) { const e = q.distanceTo(ray.origin); if (e < l) { l = e; n = t.n; p = q.clone(); } } return n && { p, n }; };
  let y = Math.min(...ys) + 0.05; for (let r = 0; r < 6 && y < top; r++) {
    const f = wall(0.6, y + 0.04); if (!f) break; const rise = Math.max(0.35, Math.hypot(f.n.x, f.n.z)), h = Math.min(bh, (top - 0.04 - y) / rise); if (h < bh * 0.55) break; const ym = y + h * rise / 2;
    for (const s of [1, -1]) for (let a = 0, k = 0; a < 2.1 && k < 40; k++) {
      const m = wall(s * a, ym); if (!m) break; const R = Math.hypot(m.p.x, m.p.z - cz), st = (bw + 0.022) / Math.max(0.3, R); if (m.p.z > cz && Math.abs(m.p.x) < free + bw / 2) { a += st * 0.25; continue; }
      if (m.n.z < -0.2 && Math.abs(m.n.x) > 0.3) break; const lo = wall(s * a, y), hi = wall(s * a, y + h * rise * 0.96); a += st; if (!lo || !hi) continue;
      const Y = hi.p.clone().sub(lo.p).normalize(), n0 = m.n.clone().setY(0).normalize().add(V(m.p.x, 0, m.p.z - cz).normalize()), X = UP.clone().cross(n0).normalize(); Y.addScaledVector(X, -Y.dot(X)).normalize(); const n = X.clone().cross(Y);
      out.push(...brick(Q, bw, h, bd, m.p.clone().addScaledVector(n, 0.02), n, X, Y, col)); }
    y += (h + 0.022) * rise;
  }
  return { geo: out, top: y }; // (top: how high the bricks reach)
}
// ---- reactive armour: on every flat face even rows of bricks that end at its edges. size [w, h, depth]; keep(point) -> false: left free
export function brickRows(Q, tris, [bw, bh, bd], col, keep, follow) {
  const faces = [], out = [], gap = 0.022;
  for (const t of tris) { const f = faces.find(f => f.n.dot(t.n) > 0.95 && Math.abs(t.a.clone().add(t.b).add(t.c).divideScalar(3).sub(f.o).dot(f.n)) < 0.1 && f.t.some(q => [q.a, q.b, q.c].filter(p => [t.a, t.b, t.c].some(r => r.distanceToSquared(p) < 1e-5)).length > 1)); if (f) { f.t.push(t); f.sum.addScaledVector(t.n, t.area); f.n.copy(f.sum).normalize(); } else faces.push({ n: t.n.clone(), sum: t.n.clone().multiplyScalar(t.area), o: t.a.clone().add(t.b).add(t.c).divideScalar(3), t: [t] }); }
  for (const f of faces) {
    const X = UP.clone().cross(f.n); if (X.lengthSq() < 1e-3) X.set(1, 0, 0); X.normalize();
    if (follow) { const E = f.t.flatMap(t => [[t.a, t.b], [t.b, t.c], [t.c, t.a]]), same = (p, q) => p.distanceToSquared(q) < 1e-5; let l = 0, e = null; // the rows follow the face's longest edge when that is near level
      for (const [p, q] of E) { if (E.filter(([u, v]) => same(p, u) && same(q, v) || same(p, v) && same(q, u)).length > 1) continue; const d = q.clone().sub(p); d.addScaledVector(f.n, -d.dot(f.n)); if (Math.abs(d.dot(X)) > d.length() * 0.95 && d.length() > l) { l = d.length(); e = d; } } if (e) X.copy(e.multiplyScalar(Math.sign(e.dot(X)))).normalize(); }
    const Y = f.n.clone().cross(X), T = f.t.map(t => [t.a, t.b, t.c].map(p => { const q = p.clone().sub(f.o); return [q.dot(X), q.dot(Y), q.dot(f.n)]; })), top = Math.max(...T.flat().map(p => p[2]));
    const ys = T.flat().map(p => p[1]), a = Math.min(...ys) + 0.02, b = Math.max(...ys) - 0.02, H = b - a, wid = y => { let x0 = 1e9, x1 = -1e9; for (const t of T) for (let i = 0; i < 3; i++) { const p = t[i], q = t[(i + 1) % 3]; if ((p[1] - y) * (q[1] - y) > 0) continue; const u = Math.abs(q[1] - p[1]) < 1e-6 ? 0 : (y - p[1]) / (q[1] - p[1]), x = p[0] + (q[0] - p[0]) * u; x0 = Math.min(x0, x); x1 = Math.max(x1, x); } return [x0, x1]; };
    if (H < 0.12) continue; const nr = Math.max(1, Math.round((H + gap) / (bh + gap))), h = Math.min(bh * 1.25, (H - (nr - 1) * gap) / nr), y0 = a + (H - nr * h - (nr - 1) * gap) / 2;
    for (let r = 0; r < nr; r++) {
      const ya = y0 + r * (h + gap), W = [ya, ya + h / 2, ya + h].map(wid), x0 = Math.max(...W.map(q => q[0])) + 0.015, x1 = Math.min(...W.map(q => q[1])) - 0.015, len = x1 - x0; if (len < bw * 0.42) continue;
      const n = Math.max(1, Math.round((len + gap) / (bw + gap))), w = (len - (n - 1) * gap) / n;
      for (let i = 0; i < n; i++) { const c = f.o.clone().addScaledVector(X, x0 + w / 2 + i * (w + gap)).addScaledVector(Y, ya + h / 2).addScaledVector(f.n, top); if (keep && !keep(c)) continue; const p = d => c.clone().addScaledVector(f.n, d);
        out.push(...brick(Q, w, h, bd, p(0.008), f.n, X, Y, col)); }
    }
  }
  return out;
}
