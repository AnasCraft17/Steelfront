// Add-on armour of the workshop that goes on any vehicle with plates of its own: thick composite modules, or thin spaced
// plates on brackets, along the sides of the hull and round the front and sides of the turret. Everything is laid out from
// the plates below it (any outline, cast or welded). Also what each of them weighs and the surfaces a shell meets.
// (The Leopard 2's own modules, drawn after the real ones, are in mbt.js.)
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, u) => a + (b - a) * u, shade = (Q, k) => Q.PAINT.map(v => v * k);
export const ADD_KINDS = ['none', 'sp', 'com'], ADD_LIM = { comD: [0.1, 0.4, 0.01], spT: [5, 30, 1], spD: [0.1, 0.45, 0.01] };
const RHO = { com: 1.95, sp: 7.85 }; // t/m3
// a solid between two outlines with as many points: its outward faces (A, the side on the old plate, only when asked for)
function solid(A, B, inner = false) {
  const n = A.length, c = [...A, ...B].reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(2 * n), out = [], tri = (a, b, d) => { const m = b.clone().sub(a).cross(d.clone().sub(a)), area = m.length() / 2; if (area < 1e-6) return; m.normalize(); const o = m.dot(a.clone().add(b).add(d).divideScalar(3).sub(c)) >= 0; out.push({ a: a.clone(), b: (o ? b : d).clone(), c: (o ? d : b).clone(), n: o ? m : m.negate(), key: 'add', area }); };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(A[i], A[j], B[j]); tri(A[i], B[j], B[i]); } for (const P of inner ? [A, B] : [B]) for (let i = 1; i + 1 < n; i++) tri(P[0], P[i], P[i + 1]); return out;
}
const draw = (Q, T, col) => { const p = new Float32Array(T.length * 9); T.forEach((t, i) => [t.a, t.b, t.c].forEach((v, k) => p.set([v.x, v.y, v.z], i * 9 + k * 3))); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.computeVertexNormals(); return Q.paint(g, col); };
// where a plane (axis = value) cuts the plates
function cut(tris, ax, v) { const o = []; for (const t of tris) { const P = [t.a, t.b, t.c], L = []; for (let i = 0; i < 3; i++) { const a = P[i], b = P[(i + 1) % 3], da = a[ax] - v, db = b[ax] - v; if (da * db < 0) L.push(a.clone().lerp(b, da / (da - db))); else if (da === 0) L.push(a.clone()); } if (L.length >= 2) o.push([L[0], L[1]]); } return o; }

// ---- the hull: one side's plates, mirrored. X: where they begin (outside the skirts), y0: their lower edge
export function hullAdd(Q, kind, { tris, E, X, y0, yt, D, mm, shelf, mud }) {
  const near = E - 0.35, top = z => { let y = -1e9; for (const [p, q] of cut(tris, 'z', z)) { let a = V(Math.abs(p.x), p.y, 0), b = V(Math.abs(q.x), q.y, 0); if (a.x < b.x) [a, b] = [b, a]; if (a.x < near) continue; y = Math.max(y, a.y); if (b.x >= near) y = Math.max(y, b.y); else y = Math.max(y, lerp(a.y, b.y, (a.x - near) / Math.max(1e-6, a.x - b.x))); } return Math.min(yt, y); };
  const zs = tris.flatMap(t => [t.a.z, t.b.z, t.c.z]), lo = Math.min(...zs), hi = Math.max(...zs), sp = kind === 'sp', N = 72, P = [], wide = (() => { let k = 0; for (let i = 1; i < 12; i++) if (top(lerp(lo, hi, i / 12)) > shelf + 0.1) k++; return k > 5; })(); /* (the hull reaches out over the track) */ if (sp && !wide) shelf = yt - 0.02; else shelf = Math.min(shelf, yt); for (let i = 0; i <= N; i++) { const z = lerp(lo + 0.03, hi - 0.03, i / N); let y = top(z); if (y < shelf) y = y > y0 && y > shelf - 0.3 ? y : shelf; P.push([z, y + 0.004]); } // (over an open track the top is at the mudguard)
  for (let i = N >> 1; i < N; i++) if (P[i][1] - P[i + 1][1] > 0.22) { P.length = i + 1; break; } for (let i = (P.length - 1) >> 1; i > 0; i--) if (P[i][1] - P[i - 1][1] > 0.22) { P.splice(0, i); break; } // (an upright front or tail: they end there)
  const ok = P.filter(p => p[1] > y0 + 0.16); if (ok.length < 6) return null; const za = ok[0][0], zb = ok[ok.length - 1][0], at = z => { let i = P.findIndex(p => p[0] >= z); if (i <= 0) i = 1; const [a, b] = [P[i - 1], P[i]]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0])))); };
  const n = Math.max(2, Math.round((zb - za) / (sp ? 1.1 : 0.86))), l = (zb - za) / n, geo = [], hit = []; let mass = 0; const T = sp ? Math.max(0.008, mm / 1000) : D, x0 = sp ? X + D : X;
  for (let i = 0; i < n; i++) { const a = za + i * l + 0.008, b = za + (i + 1) * l - 0.008, first = i === n - 1, last = i === 0, c = Math.min(0.16, l * 0.25);
    const prof = (d, e, a, b) => { const Y = z => Math.max(y0 + e + 0.03, at(z) - d), ya = Y(a), yb = Y(b), L = [[a, last ? Math.min(y0 + e + c, ya - 0.02) : y0 + e]]; if (last) L.push([a + c, y0 + e]); if (first) L.push([b - c, y0 + e]); L.push([b, first ? Math.min(y0 + e + c, yb - 0.02) : y0 + e], [b, yb]); for (const u of [0.75, 0.5, 0.25]) L.push([lerp(a, b, u), Y(lerp(a, b, u))]); L.push([a, ya]); return L; };
    const h = at((a + b) / 2) - y0, area = h * l, bev = Math.min(0.09, h * 0.2);
    for (const s of [1, -1]) { const ring = (L, x) => L.map(([z, y]) => V(s * x, y, z)), I = ring(prof(0, 0, a, b), x0), M = ring(prof(0, 0, a, b), x0 + (sp ? T : T * 0.62)), col = shade(Q, i % 2 ? 0.98 : 1.02); geo.push(draw(Q, solid(I, M, sp), col)); if (!sp) geo.push(draw(Q, solid(M, ring(prof(bev, bev * 0.5, a, b - (first ? bev : 0)), x0 + T)), col));
      hit.push(...solid(ring(prof(0, 0, a - 0.008, b + 0.008), x0), ring(prof(0, 0, a - 0.008, b + 0.008), x0 + T)).filter(t => sp ? t.n.x * s > 0.5 : first || last || Math.abs(t.n.z) < 0.9)); mass += area * (sp ? mm / 1000 : T) * RHO[kind];
      for (const q of [0.14, 0.86]) { const z = lerp(a, b, q), y = at(z); for (const v of [0.24, 0.76]) geo.push(Q.cylX(0.017, 0.016, s * (x0 + T + 0.004), lerp(y0, y, v), z, Q.METAL, 6)); if (sp) for (const v of wide ? [0.45, 0.85] : [0]) geo.push(Q.boxM(D + (X - E) + 0.06, 0.035, 0.035, s * (x0 - (D + X - E + 0.06) / 2), v ? lerp(y0, y, v) : mud, z, Q.METAL)); else geo.push(Q.boxM(0.05, 0.03, 0.09, s * (x0 + 0.05), y + 0.008, z, Q.METAL)); } } }
  return { geo, hit, mass };
}

// ---- the turret. The outline seen from above, simplified to straight runs
function outline(tris, ys) {
  const p = ys.flatMap(y => cut(tris, 'y', y).flat()).flatMap(q => [[q.x, q.z], [-q.x, q.z]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 6) return null;
  const X = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = L => { const h = []; for (const q of L) { while (h.length > 1 && X(h[h.length - 2], h[h.length - 1], q) <= 1e-7) h.pop(); h.push(q); } h.pop(); return h; }; return [...half(p), ...half([...p].reverse())];
}
const reach = (H, o, d) => { let r = null; H.forEach((a, i) => { const b = H[(i + 1) % H.length], ex = b[0] - a[0], ez = b[1] - a[1], k = d[0] * ez - d[1] * ex; if (Math.abs(k) < 1e-9) return; const t = ((a[0] - o[0]) * ez - (a[1] - o[1]) * ex) / k, u = ((a[0] - o[0]) * d[1] - (a[1] - o[1]) * d[0]) / k; if (t > 0 && u > -1e-6 && u < 1 + 1e-6) r = Math.max(r || 0, t); }); return r; };
const thin = (L, e) => { if (L.length < 3) return L; const [a, b] = [L[0], L[L.length - 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let m = 0, k = 0; L.forEach((p, i) => { const q = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / d; if (q > m) { m = q; k = i; } }); return m > e ? [...thin(L.slice(0, k + 1), e).slice(0, -1), ...thin(L.slice(k), e)] : [a, b]; };
export const turEnd = tris => { const z = tris.flatMap(t => [t.a.z, t.b.z, t.c.z]), a = Math.min(...z), b = Math.max(...z); return lerp(a, b, 0.34); }; // (behind it: launchers, baskets, the loading door)
export const bulge = (kind, v) => kind === 'sp' ? 1 : v < 0.42 ? lerp(0.55, 1, v / 0.42) : lerp(1, 0.35, Math.min(1, (v - 0.42) / 0.5)); // how far out it stands at a height (0..1)
export function turretAdd(Q, kind, { tris, y0, y1, free, D, mm }) {
  { // the walls themselves: without a cupola on the roof or a narrow ring below
    const wide = y => { const q = outline(tris, [y]); return q ? q.reduce((m, p, i) => { const r = q[(i + 1) % q.length]; return m + p[0] * r[1] - r[0] * p[1]; }, 0) / 2 : 0; }, L = Array.from({ length: 30 }, (_, i) => lerp(y0, y1, (i + 0.5) / 30)), W = L.map(y => Math.abs(wide(y))), m = Math.max(...W); let k = W.indexOf(m), a = k, b = k; while (a > 0 && W[a - 1] > m * 0.5) a--; while (b < 29 && W[b + 1] > m * 0.5) b++; const h = y1 - y0; y1 = y0 + h * (b + 1) / 30; y0 += h * a / 30;
  }
  const H = y1 - y0; if (H < 0.2) return null; const Y = [0.08, 0.42, 0.88].map(v => y0 + v * H), S = Y.map(y => outline(tris, [y])), all = outline(tris, Y); if (!all || S.some(q => !q)) return null;
  const zz = all.map(p => p[1]), zM = Math.max(...zz), o = [0, (Math.min(...zz) + zM) / 2], zE = turEnd(tris), sp = kind === 'sp';
  // the right half, from the gun to the last plate: points by their angle
  const A0 = (() => { for (let a = 0.02; a < 1.4; a += 0.01) { const r = reach(all, o, [Math.sin(a), Math.cos(a)]); if (r && r * Math.sin(a) >= free) return a; } return 0.6; })(), R = a => { const d = [Math.sin(a), Math.cos(a)], r = reach(all, o, d) || 0; return [o[0] + d[0] * r, o[1] + d[1] * r]; }; let A1 = Math.PI / 2; for (let a = A0; a < 3; a += 0.01) { if (R(a)[1] <= zE) break; A1 = a; }
  const ang = p => Math.atan2(p[0] - o[0], p[1] - o[1]), pts = [R(A0), ...all.filter(p => p[0] > 0 && ang(p) > A0 + 0.02 && ang(p) < A1 - 0.02).sort((p, q) => ang(p) - ang(q)), R(A1)], L0 = thin(pts, 0.045), L = [L0[0]];
  for (let i = 1; i < L0.length; i++) { const a = L0[i - 1], b = L0[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(d / (sp ? 1.1 : 0.85))); if (d < 0.14 && i < L0.length - 1) continue; for (let j = 1; j <= k; j++) L.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]); } if (L.length < 2) return null;
  const nr = L.slice(1).map((b, i) => { const a = L[i], x = b[0] - a[0], z = b[1] - a[1], d = Math.hypot(x, z) || 1; return [-z / d, x / d]; }), out = L.map((p, i) => { const a = nr[Math.max(0, i - 1)], b = nr[Math.min(nr.length - 1, i)], x = a[0] + b[0], z = a[1] + b[1], d = Math.hypot(x, z) || 1, c = Math.max(0.6, (x * a[0] + z * a[1]) / d); return [x / d / c, z / d / c]; });
  const base = (i, lev) => { const p = L[i], d = [p[0] - o[0], p[1] - o[1]], m = Math.hypot(...d), r = reach(S[lev], o, [d[0] / m, d[1] / m]) || m; return [o[0] + d[0] / m * r, o[1] + d[1] / m * r]; }, geo = [], hit = []; let mass = 0;
  const T = sp ? Math.max(0.008, mm / 1000) : D; for (let i = 0; i + 1 < L.length; i++) for (const s of [1, -1]) {
    const pt = (j, lev, k, c) => { let b = base(j, lev); if (sp) { const p = L[j], u = [0.9, 0.9, 0.45][lev]; b = [lerp(b[0], p[0], u), lerp(b[1], p[1], u)]; } const m = out[j], w = j === i ? i + 1 : i, q = L[w], e = L[j], g = Math.hypot(q[0] - e[0], q[1] - e[1]) || 1; return V(s * (b[0] + m[0] * k + (q[0] - e[0]) / g * c), Y[lev], b[1] + m[1] * k + (q[1] - e[1]) / g * c); };
    const col = shade(Q, i % 2 ? 0.98 : 1.02), quad = (l0, l1, k0, k1, c) => [pt(i, l0, k0, c), pt(i + 1, l0, k0, c), pt(i + 1, l1, k1, c), pt(i, l1, k1, c)], n = nr[i], N = V(s * n[0], 0, n[1]); let face;
    if (sp) { face = quad(0, 2, D + T, D + T, 0.008); geo.push(draw(Q, solid(quad(0, 2, D, D, 0.008), face, true), col)); hit.push(...solid(quad(0, 2, D, D, 0), quad(0, 2, D + T, D + T, 0)).filter(t => t.n.dot(N) > 0.5)); }
    else { const b = [0, 1, 2].map(v => bulge(kind, [0, 0.42, 0.92][v]) * D); for (const [l0, l1] of [[0, 1], [1, 2]]) { const A = c => quad(l0, l1, -0.03, -0.03, c), B = c => quad(l0, l1, b[l0], b[l1], c); geo.push(draw(Q, solid(A(0.008), B(0.008)), col)); hit.push(...solid(A(0), B(0)).filter(t => Math.abs(t.n.y) < 0.9 || l1 === 2 && t.n.y > 0)); } face = quad(1, 2, b[1], b[2], 0.008); }
    const fn = face[1].clone().sub(face[0]).cross(face[3].clone().sub(face[0])).normalize(); if (fn.dot(N) < 0) fn.negate(); const P = (u, v) => face[0].clone().lerp(face[1], u).lerp(face[3].clone().lerp(face[2], u), v), w = face[0].distanceTo(face[1]); mass += w * (Y[2] - Y[0]) * (sp ? mm / 1000 : D * 0.8) * RHO[kind];
    for (const u of w > 0.35 ? [0.14, 0.86] : [0.5]) for (const v of [0.16, 0.84]) { const p = P(u, v); geo.push(Q.orientedBox(0.04, 0.04, 0.02, p, fn, Q.METAL)); if (sp) { const q = p.clone().addScaledVector(N, -D - T - 0.06), g = Q.orientedBox(0.035, 0.035, D + 0.06, p.clone().add(q).multiplyScalar(0.5), N, Q.METAL); geo.push(g); } }
  }
  return { geo, hit, mass };
}
