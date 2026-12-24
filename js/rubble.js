// Rubble as ground: the tops of the rubble pieces (street heaps, remains of shot-up buildings) in a sparse height map,
// so wheels, tracks and loose parts ride on them. Heights are kept above the bare ground, on a 0.25 m grid in 8 m
// tiles; a lookup is one bilinear sample, however many pieces lie there.
import * as THREE from 'three';
const G = 0.25, N = 32, TS = G * N, KEY = (i, k) => (i + 2048) * 4096 + k + 2048, MAXH = 0.6;
const CH = 0.53; // rubble chunk (gfx.js chunkGeometry): mean radius of the unit piece
export class RubbleField {
  constructor(world) { this.w = world; this.tiles = new Map(); this.live = new Set(); }
  // on the first look, once the map is complete (heights are measured from the finished ground)
  init() { const H = this.w.rubbleHeaps; this.w.rubbleHeaps = null; for (const h of H) this.heap(h); this.heaps = H; }
  // height of the rubble above the bare ground
  at(x, z) {
    if (this.w.rubbleHeaps) this.init();
    const i = Math.floor(x / TS), k = Math.floor(z / TS), t = this.tiles.get(KEY(i, k)); if (!t) return 0;
    const u = (x - i * TS) / G, v = (z - k * TS) / G, a = Math.min(N - 1, u | 0), b = Math.min(N - 1, v | 0), fu = u - a, fv = v - b, c = t.cur, o = b * (N + 1) + a;
    return (c[o] * (1 - fu) + c[o + 1] * fu) * (1 - fv) + (c[o + N + 1] * (1 - fu) + c[o + N + 2] * fu) * fv;
  }
  // a piece: centre, rotation, half size (box) or radii (chunk); base: the bare ground height under it
  piece(x, y, z, q, hx, hy, hz, box) {
    const m = new THREE.Matrix4().makeRotationFromQuaternion(q).elements, h = [hx, hy, hz], P = { x, y, z, h, box, m, r: box ? Math.hypot(hx, hy, hz) : Math.max(hx, hy, hz), tiles: [] };
    return P;
  }
  // top of a piece at (x, z), or null beside it: a vertical line against the turned box / ellipsoid
  top(P, x, z) {
    const dx = x - P.x, dz = z - P.z, m = P.m; let t0 = -1e9, t1 = 1e9, A = 0, B = 0, C = -1;
    for (let i = 0; i < 3; i++) { const o = m[i * 4] * dx + m[i * 4 + 2] * dz, d = m[i * 4 + 1], h = P.h[i]; // local coordinate = o + d * (height above the centre)
      if (P.box) { if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) return null; continue; } const a = (-h - o) / d, b = (h - o) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) return null; }
      else { A += d * d / (h * h); B += o * d / (h * h); C += o * o / (h * h); } }
    if (P.box) return P.y + t1; const D = B * B - A * C; return D < 0 ? null : P.y + (-B + Math.sqrt(D)) / A;
  }
  // nearest piece on the segment p0 + d * (0..max): {t, n} or null. The stones themselves, so a shot through a gap passes
  ray(p0, d, max) {
    if (this.w.rubbleHeaps) this.init();
    if (!this.tiles.size) return null;
    let bt = max, best = null; const seen = new Set();
    for (let s = 0, e = Math.ceil(max / (TS / 8)); s <= e; s++) { const t = Math.min(max, s * TS / 8); if (t - TS > bt) break;
      const T = this.tiles.get(KEY(Math.floor((p0.x + d.x * t) / TS), Math.floor((p0.z + d.z * t) / TS))); if (!T || seen.has(T)) continue; seen.add(T);
      for (const P of T.list) { const x = P.x - p0.x, y = P.y - p0.y, z = P.z - p0.z, c = x * d.x + y * d.y + z * d.z; if (c < -P.r || c - P.r > bt || x * x + y * y + z * z - c * c > P.r * P.r) continue; const h = this.hit(P, p0, d, bt); if (h) { bt = h.t; best = h; } } }
    return best;
  }
  hit(P, p0, d, max) {
    const m = P.m, dx = p0.x - P.x, dy = p0.y - P.y, dz = p0.z - P.z, n = new THREE.Vector3(); let t = -1e9, t1 = 1e9, ax = 0, sg = 1, A = 0, B = 0, C = -1; const O = [], D = [];
    for (let i = 0; i < 3; i++) { const a = m[i * 4], b = m[i * 4 + 1], c = m[i * 4 + 2], h = P.h[i], o = a * dx + b * dy + c * dz, v = a * d.x + b * d.y + c * d.z; O.push(o); D.push(v);
      if (P.box) { if (Math.abs(v) < 1e-9) { if (Math.abs(o) > h) return null; continue; } const q = (-Math.sign(v) * h - o) / v, w = (Math.sign(v) * h - o) / v; if (q > t) { t = q; ax = i; sg = -Math.sign(v); } if (w < t1) t1 = w; if (t > t1) return null; }
      else { A += v * v / (h * h); B += o * v / (h * h); C += o * o / (h * h); } }
    if (P.box) n.set(m[ax * 4], m[ax * 4 + 1], m[ax * 4 + 2]).multiplyScalar(sg);
    else { const Q = B * B - A * C; if (Q < 0) return null; t = (-B - Math.sqrt(Q)) / A; for (let i = 0; i < 3; i++) { const g = (O[i] + D[i] * t) / (P.h[i] * P.h[i]); n.x += m[i * 4] * g; n.y += m[i * 4 + 1] * g; n.z += m[i * 4 + 2] * g; } n.normalize(); }
    return t >= 0 && t < max ? { t, n } : null; // (a shot that starts inside a stone leaves it)
  }
  tile(i, k) { const key = KEY(i, k); let t = this.tiles.get(key); if (!t) { t = { i, k, h: new Float32Array((N + 1) * (N + 1)), cur: new Float32Array((N + 1) * (N + 1)), g: new Float32Array((N + 1) * (N + 1)).fill(NaN), list: new Set() }; this.tiles.set(key, t); } return t; }
  raster(t, P) {
    const a0 = Math.max(0, Math.ceil((P.x - P.r - t.i * TS) / G)), a1 = Math.min(N, Math.floor((P.x + P.r - t.i * TS) / G)), b0 = Math.max(0, Math.ceil((P.z - P.r - t.k * TS) / G)), b1 = Math.min(N, Math.floor((P.z + P.r - t.k * TS) / G));
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const x = t.i * TS + a * G, z = t.k * TS + b * G, y = this.top(P, x, z); if (y === null) continue; const o = b * (N + 1) + a;
      if (Number.isNaN(t.g[o])) t.g[o] = this.w.groundAt(x, z, -1e3, true); const h = y - t.g[o]; if (h > t.h[o]) t.h[o] = h; }
  }
  add(P, now = false) {
    for (let i = Math.floor((P.x - P.r) / TS); i <= Math.floor((P.x + P.r) / TS); i++) for (let k = Math.floor((P.z - P.r) / TS); k <= Math.floor((P.z + P.r) / TS); k++) { const t = this.tile(i, k); t.list.add(P); P.tiles.push(t); this.raster(t, P); if (now) t.cur.set(t.h); else this.live.add(t); }
    return P;
  }
  remove(...list) {
    const T = new Set(), H = new Set(); for (const P of list) { for (const t of P.tiles) { t.list.delete(P); T.add(t); } P.tiles = []; }
    for (const t of T) { t.h.fill(0); for (const q of t.list) this.raster(t, q); this.live.add(t); if (t.heaps) for (const h of t.heaps) H.add(h); }
    for (const h of H) this.close(h.s.filter(P => P.tiles.length), false);
  }
  // pieces an explosion at p smashes: those within r of it that have lain there for a moment (not what this same shot brought down)
  within(p, r, now) {
    if (this.w.rubbleHeaps) this.init();
    const out = new Set(); for (let i = Math.floor((p.x - r - 1) / TS); i <= Math.floor((p.x + r + 1) / TS); i++) for (let k = Math.floor((p.z - r - 1) / TS); k <= Math.floor((p.z + r + 1) / TS); k++) { const t = this.tiles.get(KEY(i, k)); if (t) for (const P of t.list) if (Math.hypot(P.x - p.x, P.y - p.y, P.z - p.z) - P.r * 0.5 < r && !(now - P.born < 1)) out.add(P); }
    return [...out];
  }
  // the pieces of a street heap left hanging in the air once those in the list are gone come down with them
  loose(list) {
    const out = new Set(list);
    for (const h of new Set(list.map(P => P.heap).filter(Boolean))) for (let more = true; more;) { more = false; const L = h.s.filter(P => P.tiles.length && !out.has(P));
      for (const P of L) { const m = P.m, low = P.y - Math.abs(m[1]) * P.h[0] - Math.abs(m[5]) * P.h[1] - Math.abs(m[9]) * P.h[2]; if (low < this.w.groundAt(P.x, P.z, -1e3, true) + 0.12) continue;
        if (!L.some(q => { if (q === P || out.has(q) || q.y >= P.y || Math.hypot(q.x - P.x, q.z - P.z) > q.r) return false; const y = this.top(q, P.x, P.z); return y !== null && y > low - 0.12; })) { out.add(P); more = true; } } }
    return [...out];
  }
  heap(h) { for (const P of h.s) { this.add(P, true); P.heap = h; for (const t of P.tiles) (t.heaps || (t.heaps = new Set())).add(h); } this.close(h.s, true); }
  // a street heap: the gaps between its pieces are bridged (a wheel does not drop into them)
  close(list, now) {
    if (!list.length) return;
    const T = new Set(); for (const P of list) for (const t of P.tiles) T.add(t);
    const x0 = Math.min(...list.map(p => p.x - p.r)), x1 = Math.max(...list.map(p => p.x + p.r)), z0 = Math.min(...list.map(p => p.z - p.r)), z1 = Math.max(...list.map(p => p.z + p.r));
    const nx = Math.ceil((x1 - x0) / G) + 5, nz = Math.ceil((z1 - z0) / G) + 5, X = Math.floor(x0 / G) - 2, Z = Math.floor(z0 / G) - 2, H = new Float32Array(nx * nz), D = new Float32Array(nx * nz);
    const node = (a, b, f) => { for (const t of T) { const u = a - t.i * N, v = b - t.k * N; if (u >= 0 && u <= N && v >= 0 && v <= N) f(t, v * (N + 1) + u); } }; // (tiles share their edge nodes)
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) node(X + a, Z + b, (t, o) => { H[b * nx + a] = Math.max(H[b * nx + a], t.h[o]); });
    const ext = (S, a, b, f, e) => { let m = e; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const A = a + i, B = b + j; m = f(m, A < 0 || B < 0 || A >= nx || B >= nz ? 0 : S[B * nx + A]); } return m; };
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) D[b * nx + a] = ext(H, a, b, Math.max, 0);
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const h = Math.max(H[b * nx + a], ext(D, a, b, Math.min, 1e9)); if (h > 0) node(X + a, Z + b, (t, o) => { t.h[o] = Math.max(t.h[o], h); if (now) t.cur[o] = t.h[o]; }); }
  }
  // a settled chunk of a building (unit chunk scaled by s); returns the piece and how far it has to sink so that
  // nothing stands taller than a tank can climb over
  chunk(x, y, z, q, sx, sy, sz) {
    const P = this.piece(x, y, z, q, sx * CH, sy * CH, sz * CH, false), g = this.w.groundAt(x, z, -1e3, true), m = P.m;
    const up = Math.hypot(m[1] * P.h[0], m[5] * P.h[1], m[9] * P.h[2]), over = Math.max(0, y + up - g - MAXH); P.y -= over; P.over = over;
    return P;
  }
  // new rubble rises under a tank that stands there instead of throwing it up
  update(dt) {
    const st = 0.8 * dt; for (const t of this.live) { let busy = false; const h = t.h, c = t.cur; for (let i = 0; i < h.length; i++) if (c[i] !== h[i]) { const d = h[i] - c[i]; if (Math.abs(d) <= st) c[i] = h[i]; else { c[i] += Math.sign(d) * st; busy = true; } } if (!busy) this.live.delete(t); }
  }
}
