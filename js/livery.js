// The makers' stripes of the pick-ups: eight patterns in six sets of colours, chosen for each vehicle in the garage (CFG.paint.liv: { vehicle: [pattern, colours, rust] }); and the rust
// of an old body (drawn by the paint's shader: camoShader, tank.js). As they come they are plain and rusty.
// A pattern is drawn once for all bodies: u runs from the door's front edge (0) to the tail (1; the wings before it are below 0), v from the belt line (0) down to the
// sill (1). It is laid on the skin as one more mesh, cut out round the wheels and at the joint before the bed. The colours have a hue of their own, so the player's
// camouflage leaves them out (camoShader, tank.js)
import * as THREE from 'three';
import { PAINT } from './design.js';
import { skin } from './pick-nose.js';
import { PICKUPS } from './pack-pick.js';
const K = 1 / 0.92, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const LIVERIES = [['none', 'Polos'], ['wave', 'Gelombang'], ['retro', 'Retro 80-an'], ['bolt', 'Kilat'], ['rally', 'Reli'], ['duo', 'Dua warna'], ['shard', 'Pecahan'], ['flame', 'Lidah api'], ['claw', 'Cakar']];
export const LIVERY_COLS = [['navy', 'Biru tua · oranye'], ['red', 'Merah · biru tua'], ['blue', 'Biru · perak'], ['green', 'Hijau · oranye'], ['gold', 'Oranye · biru tua'], ['black', 'Hitam · merah']];
export const RUSTS = [[0, 'Bersih'], [1, 'Sedikit karat'], [2, 'Berkarat'], [3, 'Karat parah']];
const NAVY = [0.03, 0.04, 0.062], FIRE = [0.52, 0.045, 0.025], SUN = [0.76, 0.33, 0.03], ICE = [0.56, 0.63, 0.72], SILVER = [0.3, 0.34, 0.4], BLUE = [0.025, 0.1, 0.42], GREEN = [0.02, 0.2, 0.07], COAL = [0.012, 0.016, 0.024];
const SETS = { navy: [NAVY, SUN, ICE, SUN, NAVY], red: [FIRE, NAVY, SILVER, SUN, FIRE], blue: [BLUE, ICE, NAVY, ICE, BLUE], green: [GREEN, SUN, ICE, SUN, GREEN], gold: [SUN, NAVY, ICE, SUN, FIRE], black: [COAL, FIRE, SILVER, FIRE, COAL] }; // (the last two: the heart and the edge of a flame)
// what each comes with
const FIRST = { tekub32: ['none', 'navy', 2], tekdshk: ['none', 'red', 2], tekzpu1: ['none', 'red', 2], tek106: ['none', 'red', 1], tek106b: ['none', 'red', 1] }, PLAIN = ['none', 'navy', 2];
export const liveryCab = M => { const p = M && (M.prof || M); return p && p.skin0 && PICKUPS[p.skin0.id] ? p.skin0.id : null; };
export function liveryOf(id, paint) { const q = paint && paint.liv && paint.liv[id], f = FIRST[id] || PLAIN, a = Array.isArray(q) ? q : f; return [LIVERIES.some(l => l[0] === a[0]) ? a[0] : f[0], SETS[a[1]] ? a[1] : f[1], RUSTS.some(r => r[0] === a[2]) ? a[2] : f[2]]; }

// ---------------------------------------------------------------- the patterns: [colour 0 main, 1 second, 2 light; outline as [u, top, bottom] from front to rear]
// a smooth band through [u, v, half width]
const band = (c, P) => { const C = new THREE.CatmullRomCurve3(P.map(([u, v, w]) => V(u, v, w)), false, 'centripetal'); return [c, C.getPoints(P.length * 12).map(q => [q.x, q.y - Math.max(0.001, q.z), q.y + Math.max(0.001, q.z)])]; };
const line = (c, P) => [c, P.map(([u, v, w]) => [u, v - w, v + w])]; // the same with sharp bends
// a convex piece from its corners
const piece = (c, Q) => { const us = [...new Set(Q.map(q => q[0]))].sort((a, b) => a - b); return [c, us.map(u => { let a = 9, b = -9; Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length], [l, r] = p[0] <= q[0] ? [p, q] : [q, p]; if (u < l[0] - 1e-9 || u > r[0] + 1e-9) return; for (const v of r[0] - l[0] < 1e-9 ? [l[1], r[1]] : [l[1] + (r[1] - l[1]) * (u - l[0]) / (r[0] - l[0])]) { a = Math.min(a, v); b = Math.max(b, v); } }); return [u, a, b]; })]; };
const bar = (c, u, w, sl, v0, v1) => piece(c, [[u, v1], [u + w, v1], [u + w + sl, v0], [u + sl, v0]]);
const DRAW = {
  none: () => [],
  wave: () => [band(0, [[-0.1, 0.25, 0], [0.01, 0.27, 0.028], [0.15, 0.39, 0.05], [0.27, 0.46, 0.073], [0.37, 0.43, 0.09], [0.48, 0.33, 0.073], [0.61, 0.24, 0.045], [0.8, 0.185, 0.022], [0.96, 0.165, 0]]), band(1, [[0.01, 0.38, 0], [0.15, 0.53, 0.024], [0.27, 0.62, 0.04], [0.37, 0.585, 0.05], [0.48, 0.46, 0.04], [0.59, 0.35, 0.018], [0.66, 0.315, 0]]), band(2, [[-0.05, 0.18, 0], [0.1, 0.25, 0.014], [0.27, 0.32, 0.017], [0.42, 0.25, 0.017], [0.59, 0.15, 0.017], [0.8, 0.11, 0.012], [0.97, 0.1, 0]]), band(2, [[0.17, 0.65, 0], [0.29, 0.74, 0.017], [0.38, 0.7, 0.017], [0.49, 0.56, 0]])],
  // three straight ones that step up over the doors
  retro: () => { const o = [], st = (c, d, w) => o.push(line(c, [[0.01 + d * 0.35, 0.47 + d, 0.001], [0.035 + d * 0.35, 0.47 + d, w], [0.25, 0.47 + d, w], [0.42, 0.13 + d, w], [0.985, 0.13 + d, w]])); st(0, 0, 0.036); st(1, 0.092, 0.036); st(2, 0.18, 0.032); return o; },
  bolt: () => { const P = [[-0.16, 0.22, 0.001], [0.2, 0.3, 0.06], [0.235, 0.56, 0.085], [0.5, 0.2, 0.09], [0.545, 0.36, 0.07], [0.985, 0.12, 0.006]], s = (c, d, w, a = 0) => line(c, P.map(([u, v, q]) => [u + a, v + d, q * w])); return [s(1, 0.155, 0.45, 0.012), s(0, 0, 1), s(2, -0.125, 0.2, -0.01)]; },
  // slanted bars that get thinner towards the tail, a thin line through
  rally: () => { const o = []; for (let i = 0; i < 9; i++) o.push(bar(i % 3 === 1 ? 1 : i % 3 === 2 ? 2 : 0, 0.08 + i * 0.062 - i * i * 0.0011, 0.046 * (1 - i * 0.085), 0.1, 0.13 + i * 0.006, 0.93 - i * 0.02)); o.push(line(0, [[-0.27, 0.2, 0.017], [0.13, 0.2, 0.017]]), line(0, [[0.72, 0.2, 0.017], [0.985, 0.2, 0.017]])); return o; },
  duo: () => [line(0, [[-0.02, 0.83, 0.16], [0.56, 0.83, 0.16]]), line(1, [[-0.02, 0.622, 0.018], [0.56, 0.622, 0.018]]), line(2, [[-0.27, 0.2, 0.02], [0.985, 0.2, 0.02]]), line(0, [[-0.27, 0.135, 0.03], [0.985, 0.135, 0.03]])],
  // a broken edge: shards, big at the front, small and far apart behind
  shard: () => { const o = [], r = i => { const s = Math.sin(i * 91.7 + 3.1) * 4375.5; return s - Math.floor(s); }; o.push(piece(0, [[0.1, 0.12], [0.24, 0.12], [0.14, 0.95], [0.0, 0.95]]), piece(2, [[0.072, 0.12], [0.088, 0.12], [-0.012, 0.95], [-0.028, 0.95]]), piece(1, [[0.255, 0.12], [0.3, 0.12], [0.2, 0.95], [0.155, 0.95]])); for (let i = 0; i < 26; i++) { const u = 0.27 + (i / 26) ** 0.9 * 0.68, h = 0.3 * (1 - i / 34) * (0.5 + 0.8 * r(i)), v = 0.14 + r(i + 40) * (u > 0.56 ? 0.16 : 0.66 - h), w = h * 0.22; o.push(r(i + 9) < 0.45 ? piece(i % 4 === 1 ? 2 : i % 3 ? 0 : 1, [[u, v + h], [u + w * 0.9, v + h * 0.75], [u + w * 1.5, v]]) : piece(i % 4 === 1 ? 1 : i % 3 ? 0 : 2, [[u, v + h], [u + w, v + h], [u + w * 1.55, v], [u + w * 0.55, v]])); } return o; },
  // tongues of fire from the wing over the doors, each with a brighter heart
  flame: () => { const T = [[0.16, 0.86, 0.06], [0.3, 0.5, 0.052], [0.44, 0.66, 0.062], [0.585, 0.44, 0.052], [0.72, 0.56, 0.058], [0.86, 0.36, 0.05]], tongue = (c, [v, e, w], k, i) => band(c, [[-0.2 * k, v + 0.03, 0], [-0.07, v + 0.005, w * k * 0.8], [0.05, v + 0.035, w * k * 1.15], [0.05 + e * 0.28, v - 0.035, w * k * 0.85], [0.05 + e * 0.55, v + 0.045, w * k * 0.5], [0.05 + e * 0.8, v - 0.005, w * k * 0.25], [0.05 + e * k ** 0.5, v - 0.07, 0]]); return [...T.map((t, i) => tongue(4, t, 1, i)), ...T.map((t, i) => tongue(3, t, 0.5, i))]; },
  claw: () => [0, 1, 2, 3].flatMap(i => { const d = i * 0.085, q = (c, w, a) => band(c, [[0.12 + d + a, 1 - i * 0.02, 0], [0.19 + d + a, 0.72, w * 0.9], [0.27 + d + a, 0.46, w], [0.37 + d + a, 0.24, w * 0.6], [0.5 + d + a, 0.1, 0]]); return [q(0, 0.085 - i * 0.008, 0), q(1, 0.02, 0.055)]; }).concat([band(2, [[-0.27, 0.16, 0.012], [0, 0.17, 0.02], [0.2, 0.18, 0]])]),
};

// ---------------------------------------------------------------- onto the body
const made = new Map();
export function liveryGeo(M, paint) {
  const p = M.prof || M, id = liveryCab(M); if (!id) return null; const [kind, col] = liveryOf(id, paint), m = p.skin0, key = [id, kind, col, m.kx, m.ky, m.dy, m.kz].join(); if (made.has(key)) return made.get(key);
  const S = PICKUPS[id].look, px = S.px, Z = z => (px.c - z) / px.s, Y = y => (px.g - y) / px.s, N = S.prof && skin(S), z1 = S.bed[1] - 4, U = u => S.fw + u * (S.bed[1] - S.fw), W = v => S.belt + v * (S.sill - S.belt), uOf = z => (z - S.fw) / (S.bed[1] - S.fw), zMin = S.open ? S.bed[0] : S.noWing ? S.fw : S.hood[0][0] + (S.prof ? 60 : 12), lift = S.prof ? 0.003 : 0.0085;
  const at = (L, z) => { for (let i = 0; i + 1 < L.length; i++) if (z >= L[i][0] && z <= L[i + 1][0]) return L[i][1] + (L[i + 1][1] - L[i][1]) * (z - L[i][0]) / Math.max(1e-6, L[i + 1][0] - L[i][0]); return 1e4; }, edge = 0.066 * px.s, low = z => { let y = (z < S.cabR ? S.sill : z > S.archR[S.archR.length - 1][0] ? S.bedLowR || S.sill : S.bedLow || S.sill) - 5; for (const A of [S.archF, S.archR]) for (const d of [-1, -0.7, -0.35, 0, 0.35, 0.7, 1]) y = Math.min(y, at(A, z + d * edge) - edge * Math.sqrt(1 - d * d * 0.98)); return y; };
  const hi = z => z < S.fw ? S.belt + 4 + (S.prof ? 32 : 10) * clamp((S.fw - z) / 150, 0, 1) : z > S.bed[0] ? (S.rail1 ? S.rail + (S.rail1 - S.rail) * (z - S.bed[0]) / (S.bed[1] - S.bed[0]) : S.rail) + 9 : S.belt + 4, X = (z, y) => N && z > N.zb ? N.X(z, y) : S.W;
  const nrm = (s, z, y) => { const e = 0.012, a = X(z + e, y) - X(z - e, y), b = X(z, y + e) - X(z, y - e); return V(s, -b / 2 / e, -a / 2 / e).normalize(); }, pos = [], nor = [], cl = [];
  // columns at the same places for every piece: their triangles lie on each other exactly, the later ones a hair higher
  const grid = []; for (let z = zMin; z < z1; z += 5) grid.push(z); for (const A of [S.archF, S.archR]) for (const q of A) if (q[0] > zMin && q[0] < z1) grid.push(q[0]); const joints = [S.fw, S.cabR - 0.5, S.cabR, S.bed[0], S.bed[0] + 0.5];
  DRAW[kind]().forEach(([c, L], n) => { const color = SETS[col][c], d = lift + n * 0.00022, u0 = Math.max(zMin, U(L[0][0])), u9 = Math.min(z1, U(L[L.length - 1][0])), zs = [...new Set([...grid, ...joints, ...L.map(q => U(q[0])), u0, u9])].filter(z => z >= u0 - 1e-6 && z <= u9 + 1e-6).sort((a, b) => a - b);
    const col2 = z => { const u = uOf(z); let i = 0; while (i + 2 < L.length && L[i + 1][0] <= u) i++; const a = L[i], b = L[i + 1], f = clamp((u - a[0]) / Math.max(1e-9, b[0] - a[0]), 0, 1), lo = low(z), h = hi(z); return [1, 2].map(j => clamp(W(a[j] + (b[j] - a[j]) * f), h, Math.max(h, lo))); };
    for (let i = 0; i + 1 < zs.length; i++) { const a = zs[i], b = zs[i + 1]; if (b - a < 1e-3 || (a + b) / 2 > S.cabR && (a + b) / 2 < S.bed[0]) continue; const A = col2(a), B = col2(b); if (A[1] - A[0] < 0.05 && B[1] - B[0] < 0.05) continue; const m2 = Math.max(1, Math.ceil(Math.max(A[1] - A[0], B[1] - B[0]) / (a < S.fw ? 7 : 40)));
      for (const s of [1, -1]) { const at2 = (z, C, f) => { const ym = Y(C[0] + (C[1] - C[0]) * f), zm = Z(z), nn = nrm(s, zm, ym); return [V(s * X(zm, ym), ym, zm).addScaledVector(nn, d), nn]; }; for (let j = 0; j < m2; j++) { const q = [at2(a, A, j / m2), at2(a, A, (j + 1) / m2), at2(b, B, (j + 1) / m2), at2(b, B, j / m2)]; for (const t of s > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) for (const e of t) { const [v, w] = q[e]; pos.push(v.x * m.kx * K, (m.dy + v.y * m.ky) * K, v.z * m.kz * K); nor.push(w.x, w.y, w.z); cl.push(...color); } } } } });
  let g = null; if (pos.length) { g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.userData.shared = true; }
  if (made.size > 40) made.clear(); made.set(key, g); return g;
}
// on a tank, of the body's own material: its dust and burnt paint are the stripes' too
export function putLivery(t) {
  if (!liveryCab(t.M)) return; rusty(t); const g = liveryGeo(t.M, t.paint); if (t.livery && t.livery.geometry === g) return; if (t.livery) { t.livery.removeFromParent(); t.livery = null; } if (!g) return;
  let mat = null; t.hullMesh.traverse(o => { if (!mat && o.isMesh && o.material.vertexColors) mat = o.material; }); if (!mat) return; const m = t.livery = new THREE.Mesh(g, mat); m.userData.extra = m.userData.number = true; m.receiveShadow = true; m.raycast = () => {}; t.body.add(m);
}
// ---------------------------------------------------------------- the rust: where the body's sills, arches and edges are, and which colours are its paint
export const rustU = () => ({ uRust: { value: 0 }, uRustC: { value: Array.from({ length: 6 }, () => V(-1, -1, -1)) }, uRustZ: { value: new THREE.Vector4() }, uRustW: { value: new THREE.Vector4() } });
function rusty(t) {
  const U = t.camoU, m = (t.M.prof || t.M).skin0, S = PICKUPS[m.id].look, px = S.px, Z = z => (px.c - z) / px.s * m.kz, Y = y => m.dy + (px.g - y) / px.s * m.ky, [, col, n] = liveryOf(m.id, t.paint), ax = A => { const a = A[0], b = A[A.length - 1]; return [Z((a[0] + b[0]) / 2), Math.abs(b[0] - a[0]) / 2 / px.s, Math.max(...A.map(q => Y(q[1])))]; }, f = ax(S.archF), r = ax(S.archR), R = (f[1] + r[1]) / 2;
  U.uRust.value = [0, 0.55, 1, 1.45][n]; U.uRustZ.value.set(Y(S.sill), Y(S.belt), Y(S.rail), [...m.id].reduce((a, c) => a * 31 + c.charCodeAt(0) & 255, 7) * 0.37); U.uRustW.value.set(f[0], r[0], (f[2] + r[2]) / 2 - R, R); [S.body || PAINT, ...SETS[col]].forEach((c, i) => U.uRustC.value[i].set(...c));
}
