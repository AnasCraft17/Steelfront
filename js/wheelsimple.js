// The wheels of everybody else's vehicles: turned from the real ones as a plain disc with the same outline, the same dish and rim
// and the same colours, about 300 triangles instead of one to five thousand. Only the player's own vehicle keeps every bolt.
// Used for drawing only (partbatch.js): hits, torn-off wheels and the hit camera work on the real wheel.
import * as THREE from 'three';
const EDGE = [0, 0.2, 0.4, 0.6, 0.75, 0.84, 0.92, 1], SEG = 18, BINS = 24;

// the wheel's surface as little patches: [x, radius, area, nx, geo index, corner, which 48th of the circle]
function patches(P) {
  const L = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), py = P.pivot.y, pz = P.pivot.z;
  P.geos.forEach(({ geo }, gi) => { const p = geo.attributes.position, I = geo.index, n = I ? I.count : p.count, at = i => I ? I.getX(i) : i;
    for (let i = 0; i < n; i += 3) { const i0 = at(i); a.fromBufferAttribute(p, i0); b.fromBufferAttribute(p, at(i + 1)); c.fromBufferAttribute(p, at(i + 2)); u.subVectors(b, a); v.subVectors(c, a); u.cross(v); const l = u.length(); if (l < 1e-9) continue;
      const e = Math.max(u.length(), v.length(), b.distanceTo(c)), n = Math.min(24, Math.ceil(e / 0.025)), A = l / 2 / (n * n); // (long slices of a disc reach from the hub to the rim: looked at every 2-3 cm)
      for (let k = 0; k < n; k++) for (let m = 0; m < n - k; m++) for (let h = 0; h < (m < n - k - 1 ? 2 : 1); h++) { const s = (k + (h ? 2 : 1) / 3) / n, t = (m + (h ? 2 : 1) / 3) / n, r = 1 - s - t;
        const y = a.y * r + b.y * s + c.y * t - py, z = a.z * r + b.z * s + c.z * t - pz; L.push([a.x * r + b.x * s + c.x * t, Math.hypot(y, z), A, u.x / l, gi, i0, Math.min(47, Math.floor((Math.atan2(y, z) / Math.PI + 1) * 24))]); } } });
  return L;
}
// two wheels of a vehicle that are the same but for their place: the same corners in the same order
function twin(P, Q) { const a = P.pivot, b = Q.pivot; return P.geos.length === Q.geos.length && P.geos.every((g, i) => { const h = Q.geos[i], p = g.geo.attributes.position, q = h.geo.attributes.position; if (g.mat !== h.mat || p.count !== q.count || !g.geo.index !== !h.geo.index) return false; const C = g.geo.attributes.color, D = h.geo.attributes.color; if (!C !== !D) return false;
  for (let i = 0, n = Math.max(1, Math.floor(p.count / 400)); i < p.count; i += n) if (Math.abs(p.getX(i) - q.getX(i)) > 1e-3 || Math.abs(p.getY(i) - a.y - q.getY(i) + b.y) > 1e-3 || Math.abs(p.getZ(i) - a.z - q.getZ(i) + b.z) > 1e-3 || C && Math.abs(C.getX(i) - D.getX(i)) > 0.01) return false; return true; }); }
// -> [{ geo, mat, mi, noShadow }] like a part's own list, or null when it is no wheel to speak of; all: the vehicle's parts
export function simpleWheel(P, all = null) {
  if (P.simple !== undefined) return P.simple; P.simple = null; if (!P.pivot || !P.geos.length) return null;
  if (all) for (const k in all) { const Q = all[k]; if (Q !== P && Q.simpleBy && twin(P, Q)) return P.simple = put(P, P.simpleBy = Q.simpleBy); }
  const by = turn(P); return by ? P.simple = put(P, P.simpleBy = by) : null;
}
// the plain disc for a wheel, its corners seen from the pivot: per material { pos, nor, src (the real corner whose colour it has) }
function turn(P) {
  const L = patches(P); if (L.length < 200) return null; // (simple already)
  let R = 0, x0 = Infinity, x1 = -Infinity; for (const q of L) { if (q[1] > R) R = q[1]; } const cover = new Float32Array(BINS); for (const q of L) cover[Math.min(BINS - 1, Math.floor(q[1] / R * BINS))] += q[2];
  // (the teeth of a sprocket are no disc: its rim is where the metal still goes most of the way round)
  let k = BINS - 1; while (k > 8 && cover[k] < 0.45 * Math.PI * R * R * ((k + 1) ** 2 - k * k) / BINS / BINS) k--; const RT = k === BINS - 1 ? R : R * (k + 1) / BINS;
  for (const q of L) if (q[1] > RT * 0.8 && q[1] <= RT * 1.001) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; } if (!(x1 > x0)) return null;
  const out = (x0 + x1) / 2 >= 0 ? 1 : -1, mid = (x0 + x1) / 2, by = P.geos.map(() => ({ pos: [], nor: [], src: [] }));
  // (corners of one colour go together: a big dark bolt head must not paint the whole ring)
  const tint = (g, i) => { const a = P.geos[g].geo.attributes.color; return a ? g * 4096 + (Math.round(a.getX(i) * 15) << 8 | Math.round(a.getY(i) * 15) << 4 | Math.round(a.getZ(i) * 15)) : g * 4096; };
  // the surface seen from one side between two radii: how far out, which material, which corner gives the colour
  // (looked at square by square, as the eye sees it: what lies on top there; the colour that shows most gets the whole ring, so a row of holes leaves no dark band)
  const look = (s, r0, r1) => { const top = new Array(144), W = new Map(); for (const q of L) { if (q[1] < r0 || q[1] >= r1 || q[3] * s <= 0.3) continue; const c = Math.min(2, Math.floor((q[1] - r0) / (r1 - r0) * 3)) * 48 + q[6], o = top[c]; if (!o || (q[0] - o[0]) * s > 1e-4) top[c] = q; }
    for (const q of top) { if (!q) continue; const t = tint(q[4], q[5]), w = W.get(t) || { n: 0, x: 0, g: q[4], c: q[5] }; w.n++; w.x += q[0]; W.set(t, w); }
    if (!W.size) return null; const l = [...W.values()].sort((a, b) => b.n - a.n), lum = w => { const c = P.geos[w.g].geo.attributes.color; return c ? c.getX(w.c) + c.getY(w.c) + c.getZ(w.c) : 0; }; let w = l[0]; if (l[1] && lum(l[1]) > lum(w) * 1.5 && w.n < l[1].n * 4) w = l[1]; /* (dark between light: holes, not rubber) */ return { x: w.x / w.n, g: w.g, c: w.c }; };
  const ring = (g, c, rA, xA, rB, xB, s, seg = SEG) => { const o = by[g], dr = rB - rA, dx = xB - xA, n = Math.hypot(dr, dx) || 1, nx = s * Math.abs(dr) / n, nr = s * -dx * Math.sign(dr || 1) / n * (dr ? 1 : 0) || (dr ? 0 : 1);
    for (let i = 0; i < seg; i++) { const a = i / seg * 2 * Math.PI, b = (i + 1) / seg * 2 * Math.PI, V = [[rA, xA, a], [rB, xB, a], [rB, xB, b], [rA, xA, a], [rB, xB, b], [rA, xA, b]], T = rA < 1e-6 ? V.slice(0, 3) : V; const flip = s < 0;
      for (let t = 0; t < T.length; t += 3) for (const j of flip ? [t, t + 2, t + 1] : [t, t + 1, t + 2]) { const [r, x, w] = T[j]; o.pos.push(x, Math.cos(w) * r, Math.sin(w) * r); o.nor.push(nx, Math.cos(w) * nr, Math.sin(w) * nr); o.src.push(c); } } };
  const S = []; for (let i = 0; i + 1 < EDGE.length; i++) { const q = look(out, EDGE[i] * RT, EDGE[i + 1] * RT * 1.001); if (q) S.push({ a: EDGE[i] * RT, b: EDGE[i + 1] * RT, ...q }); } if (S.length < 2) return null;
  // every ring keeps its own colour up to its edges; the surface runs smoothly from one to the next
  const e = S.at(-1), rim = out > 0 ? x1 : x0, at = i => i <= 0 ? S[0].x : i >= S.length ? e.x : (S[i - 1].x + S[i].x) / 2; S.forEach((q, i) => ring(q.g, q.c, i ? S[i - 1].b : 0, at(i), q.b, at(i + 1), out));
  const inn = look(-out, 0.3 * RT, RT) || e, xi = out > 0 ? x0 : x1; ring(inn.g, inn.c, 0, xi, RT, xi, -out, 12);
  { const l = L.filter(q => q[1] > RT * 0.9 && Math.abs(q[3]) < 0.5), W = {}; for (const q of l) W[q[4]] = (W[q[4]] || 0) + q[2]; const g = +(Object.entries(W).sort((a, b) => b[1] - a[1])[0] || [e.g])[0], f = l.find(q => q[4] === g); // the tread
    const c = f ? f[5] : e.c, a = Math.min(xi, rim), b = Math.max(xi, rim), o = by[g]; for (let i = 0; i < SEG; i++) { const w = [i, i + 1].map(j => j / SEG * 2 * Math.PI); for (const [x, j] of [[a, 0], [b, 1], [b, 0], [a, 0], [a, 1], [b, 1]]) { const cs = Math.cos(w[j]), sn = Math.sin(w[j]); o.pos.push(x, cs * RT, sn * RT); o.nor.push(0, cs, sn); o.src.push(c); } } }
  return by;
}
function put(P, by) { const at = [0, P.pivot.y, P.pivot.z];
  const list = []; by.forEach((o, gi) => { if (!o.pos.length) return; const G = P.geos[gi], A = G.geo.attributes, g = new THREE.BufferGeometry(), n = o.src.length;
    for (const k of Object.keys(A)) { const a = A[k], s = a.itemSize; if (k === 'position' || k === 'normal') { const f = k === 'position' ? o.pos : o.nor, v = k === 'position' ? at : [0, 0, 0], d = new a.array.constructor(n * 3), q = new THREE.BufferAttribute(d, 3, a.normalized); for (let i = 0; i < n; i++) q.setXYZ(i, f[i * 3], f[i * 3 + 1] + v[1], f[i * 3 + 2] + v[2]); g.setAttribute(k, q); continue; }
      const d = new a.array.constructor(n * s); for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) d[i * s + c] = a.array[o.src[i] * s + c]; g.setAttribute(k, new THREE.BufferAttribute(d, s, a.normalized)); }
    if (G.geo.index) g.setIndex(Array.from({ length: n }, (_, i) => i)); list.push({ ...G, geo: g }); });
  return list;
}
