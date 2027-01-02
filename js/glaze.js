// Windows one can look through, for the vehicles whose cab is not drawn by cabin.js: the dark panes are taken out of the body, the plate behind them is
// cut open, the walls get an inside, and seats with a dashboard and a wheel stand in it. The panes become one part of clear glass (cabin.js: shown near by;
// on the low settings left out, so that the windows are open holes). Metres, in the design frame.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), LINING = [0.115, 0.12, 0.1], SEAT = [0.075, 0.045, 0.025], DASH = [0.06, 0.062, 0.055], BLACK = [0.03, 0.03, 0.028], DEPTH = 0.14;
const near = (a, b) => Math.abs(a - b) < 0.012;
function hull2(P) { // convex outline, counter-clockwise
  P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = L => { const H = []; for (const p of L) { while (H.length > 1 && cr(H[H.length - 2], H[H.length - 1], p) <= 1e-7) H.pop(); H.push(p); } H.pop(); return H; };
  return [...half(P), ...half(P.reverse())];
}
// the flat faces of a pane: [{ n, c, area, pts }]
function faces(g) {
  const p = g.attributes.position.array, F = [], a = V(), b = V(), c = V();
  for (let i = 0; i + 8 < p.length; i += 9) { a.fromArray(p, i); b.fromArray(p, i + 3); c.fromArray(p, i + 6); const n = b.clone().sub(a).cross(c.clone().sub(a)), A = n.length() / 2; if (A < 1e-7) continue; n.divideScalar(2 * A);
    let f = F.find(q => q.n.dot(n) > 0.985 && Math.abs(q.pts[0].clone().sub(a).dot(q.n)) < 0.02); if (!f) F.push(f = { n, area: 0, pts: [] }); f.area += A; f.pts.push(a.clone(), b.clone(), c.clone()); }
  return F;
}
const plain = g => g.index ? g.toNonIndexed() : g;
// geos: the body's shapes (changed in place). own: it has an inside of its own, only the panes are taken out. -> the glass shapes, or null
export function glaze(geos, q, own, stand = []) { // stand: [x, z] where a man's legs come down through the roof: no seat there
  const G = q.GLASS, W = [], take = new Set(); let side = 0, cab = [];
  geos.forEach((g0, i) => {
    const C = g0 && g0.attributes.color; if (!C || ![0, C.count >> 1, C.count - 1].every(k => near(C.getX(k), G[0]) && near(C.getY(k), G[1]) && near(C.getZ(k), G[2]))) return;
    const L = faces(plain(g0)), big = Math.max(0, ...L.map(f => f.area)); if (big < 0.035) return;
    for (const f of L) { if (f.area < big * 0.3) continue; f.c = f.pts.reduce((s, p) => s.add(p), V()).divideScalar(f.pts.length); W.push({ i, ...f }); }
  });
  for (const w of W) if (Math.abs(w.n.x) > 0.7) { side = Math.max(side, Math.abs(w.c.x)); cab.push(w.c.z); }
  const mid = cab.length ? cab.reduce((a, b) => a + b, 0) / cab.length : -1e9, P = [];
  for (const w of W) { // the outer face only; no mirrors
    const n = w.n, out = Math.abs(n.x) > 0.7 ? n.x * w.c.x > 0 : Math.abs(n.y) > 0.8 ? n.y > 0 : n.z * (w.c.z - mid) > 0; if (!out || Math.abs(n.x) < 0.5 && Math.abs(w.c.x) > (side || 1.15) + 0.03) continue;
    const x = V(0, 1, 0).cross(n); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const y = n.clone().cross(x), R = hull2(w.pts.map(p => [p.clone().sub(w.c).dot(x), p.clone().sub(w.c).dot(y)])); if (R.length < 3) continue;
    const ext = k => Math.max(...R.map(r => r[k])) - Math.min(...R.map(r => r[k])); if (Math.min(ext(0), ext(1)) < 0.12) continue;
    take.add(w.i); P.push({ ...w, x, y, R, d0: Math.max(...w.pts.map(p => p.clone().sub(w.c).dot(n))), h: ext(1), w: ext(0), hit: 0 });
  }
  if (!P.length) return null; const glass = [], body = [];
  geos.forEach((g, i) => { if (!take.has(i)) body.push(g); });
  for (const p of P) { const pos = [], at = r => p.c.clone().addScaledVector(p.x, r[0]).addScaledVector(p.y, r[1]); for (let k = 1; k + 1 < p.R.length; k++) for (const r of [p.R[0], p.R[k], p.R[k + 1]]) pos.push(...at(r).toArray()); glass.push(q.paint(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), [1, 1, 1]));
    p.f = [v => p.n.x * (v[0] - p.c.x) + p.n.y * (v[1] - p.c.y) + p.n.z * (v[2] - p.c.z) + DEPTH, v => 0.006 - (p.n.x * (v[0] - p.c.x) + p.n.y * (v[1] - p.c.y) + p.n.z * (v[2] - p.c.z)), ...p.R.map((a, k) => { const b = p.R[(k + 1) % p.R.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, N = p.x.clone().multiplyScalar(nx).addScaledVector(p.y, ny), o = N.dot(p.c) + a[0] * nx + a[1] * ny + 0.003; return v => N.x * v[0] + N.y * v[1] + N.z * v[2] - o; })];
    p.box = new THREE.Box3().setFromPoints(p.pts).expandByScalar(DEPTH); }
  if (own) { geos.length = 0; geos.push(...body); return glass; }
  // ---- the walls round the windows, seen from inside
  const area = new THREE.Box3(); for (const p of P) area.union(new THREE.Box3().setFromPoints(p.pts)); area.min.y -= 0.8; area.max.y += 0.5; area.min.z -= 0.7; area.max.z += 0.7; area.min.x -= 0.5; area.max.x += 0.5;
  const inner = []; { const a = V(), b = V(), c = V(), bx = new THREE.Box3(); for (const g0 of body) { if (!g0.attributes.color) continue; const g = plain(g0), C = g.attributes.color, p = g.attributes.position.array; for (let i = 0; i + 8 < p.length; i += 9) { if (near(C.array[i], C.array[i + 2]) && C.array[i] < 0.06) continue; a.fromArray(p, i); b.fromArray(p, i + 3); c.fromArray(p, i + 6); if (b.clone().sub(a).cross(c.clone().sub(a)).length() < 0.05) continue; bx.setFromPoints([a, b, c]); if (bx.intersectsBox(area)) inner.push(...p.slice(i, i + 3), ...p.slice(i + 6, i + 9), ...p.slice(i + 3, i + 6)); } } }
  if (inner.length) body.push(Object.assign(q.paint(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(inner, 3)), LINING), { userData: { lining: true } }));
  // ---- the openings
  const done = body.map(g => { if (!g.attributes.color) return g; g.computeBoundingBox(); const Q = P.filter(p => p.box.intersectsBox(g.boundingBox)); if (!Q.length) return g; const s = plain(g), r = cut(s, Q); return r || g; }).filter(g => g.attributes.position.count);
  if (!P.some(p => p.hit > 0.5 * p.area)) { geos.length = 0; geos.push(...done.filter(g => !g.userData.lining && g !== body[body.length - 1])); return glass; } // (a screen that stands free)
  for (const p of P) { if (p.hit < 0.3 * p.area) continue; const pos = [], at = (r, d) => p.c.clone().addScaledVector(p.x, r[0]).addScaledVector(p.y, r[1]).addScaledVector(p.n, -d); p.R.forEach((a, k) => { const b = p.R[(k + 1) % p.R.length], A = at(a, -0.004), B = at(b, -0.004), A1 = at(a, 0.07), B1 = at(b, 0.07); for (const v of [A, B1, B, A, A1, B1]) pos.push(...v.toArray()); }); done.push(q.paint(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), BLACK)); } // the reveal
  // ---- seats, dashboard and wheel behind each windscreen
  const F = P.filter(p => p.n.z > 0.5).sort((a, b) => a.c.x - b.c.x), S = []; for (const p of F) { const x0 = Math.min(...p.pts.map(v => v.x)), x1 = Math.max(...p.pts.map(v => v.x)), y = Math.min(...p.pts.map(v => v.y)), z = Math.max(...p.pts.map(v => v.z)), l = S[S.length - 1]; if (l && x0 - l.x1 < 0.3 && Math.abs(l.z - z) < 0.5) { l.x1 = Math.max(l.x1, x1); l.y = Math.min(l.y, y); l.z = Math.min(l.z, z); } else S.push({ x0, x1, y, z }); }
  const { boxM } = q; let first = true; for (const s of S) { const w = s.x1 - s.x0, xs = w > 1.05 ? [s.x0 + w * 0.27, s.x1 - w * 0.27] : [(s.x0 + s.x1) / 2], sz = s.z - 0.98, sy = s.y - 0.3; if (w < 0.25) continue;
    done.push(boxM(w - 0.06, 0.16, 0.24, (s.x0 + s.x1) / 2, s.y - 0.13, s.z - 0.24, DASH));
    for (const x of xs) if (!stand.some(m => Math.abs(m[0] - x) < 0.42 && Math.abs(m[1] - sz + 0.05) < 0.46)) done.push(boxM(0.44, 0.1, 0.44, x, sy, sz, SEAT), boxM(0.44, 0.52, 0.09, x, sy + 0.28, sz - 0.24, SEAT, 0, -0.14), boxM(0.26, 0.15, 0.07, x, sy + 0.62, sz - 0.29, SEAT), boxM(0.3, 0.3, 0.3, x, sy - 0.2, sz, DASH));
    if (first) { const x = xs[xs.length - 1], g = new THREE.TorusGeometry(0.19, 0.014, 6, 24); g.rotateX(0.9); g.translate(x, s.y - 0.03, s.z - 0.46); done.push(q.paint(g, BLACK), boxM(0.34, 0.012, 0.03, x, s.y - 0.03, s.z - 0.46, BLACK), boxM(0.035, 0.035, 0.22, x, s.y - 0.1, s.z - 0.37, BLACK, 0, 0.7)); first = false; } }
  geos.length = 0; geos.push(...done); return glass;
}
// what lies in a window's opening is taken out of a shape (convex clipping, the colours and normals go along); null: nothing
function cut(g, P) {
  const A = ['position', 'normal', 'color'], src = A.map(k => g.attributes[k].array), out = []; let any = false;
  const emit = R => { for (let i = 1; i + 1 < R.length; i++) out.push(R[0], R[i], R[i + 1]); };
  for (let t = 0; t + 8 < src[0].length; t += 9) { let L = [[0, 1, 2].map(k => src.flatMap(a => [a[t + k * 3], a[t + k * 3 + 1], a[t + k * 3 + 2]]))];
    for (const p of P) { const next = []; for (const R0 of L) { let R = R0; const outs = [];
      for (const f of p.f) { const D = R.map(f); if (D.every(d => d <= 1e-6)) { outs.push(R); R = null; break; } if (D.every(d => d >= -1e-6)) continue; const I = [], O = [];
        R.forEach((v, i) => { const j = (i + 1) % R.length, w = R[j]; (D[i] >= 0 ? I : O).push(v); if (D[i] * D[j] < 0) { const u = D[i] / (D[i] - D[j]), m = v.map((a, k) => a + (w[k] - a) * u); I.push(m); O.push(m); } });
        if (O.length > 2) outs.push(O); R = I; if (R.length < 3) { R = null; break; } }
      if (R) { any = true; for (let i = 1; i + 1 < R.length; i++) { const a = V(...R[0]), n = V(...R[i]).sub(a).cross(V(...R[i + 1]).sub(a)); p.hit += Math.max(0, n.dot(p.n)) / 2; } next.push(...outs); } else next.push(R0); } L = next; }
    L.forEach(emit); }
  if (!any) return null; const h = new THREE.BufferGeometry(); h.userData = g.userData; A.forEach((k, j) => { const a = new Float32Array(out.length * 3); out.forEach((v, i) => a.set(v.slice(j * 3, j * 3 + 3), i * 3)); h.setAttribute(k, new THREE.BufferAttribute(a, 3)); }); return h;
}
