// Real road surfaces on top of the terrain splat: the terrain only tints its 4 m cells with asphalt (jagged
// edges, no markings), so every paved road (terrain.js ROADS) also gets a ribbon mesh draped on the ground:
// asphalt with tyre polish, patches and cracks, a gravel shoulder each side, solid white edge lines and a dashed
// centre line (double lines on the 14 m main roads). Markings stop at junctions and the ribbon stops at the
// bridge (it has its own deck) and over water. Heights follow the terrain mesh as drawn at the current quality
// (coarser triangles at terrainStep 2), lifted a few cm, with polygon offset against z-fighting.
import * as THREE from 'three';
import { ROADS, DIRT_ROADS, PAVED_TO_DIRT, BRIDGE, WATER_Y, HALF, CELL, N } from './terrain.js';

const STEP = 2;          // metres between cross-sections along a road
export const SHOULDER = 1.3;    // gravel shoulder width (m)
const LIFT = 0.07;

// height of the terrain mesh as drawn with grid step `st` (same triangle split as Terrain.heightAt)
function meshHeight(T, x, z, st) {
  const c = CELL * st, n = Math.floor((N - 1) / st);
  const fx = Math.min(n - 1e-3, Math.max(0, (x + HALF) / c)), fz = Math.min(n - 1e-3, Math.max(0, (z + HALF) / c));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const g = (a, b) => T.h[Math.min(N - 1, b * st) * N + Math.min(N - 1, a * st)];
  const a = g(i, j), b = g(i + 1, j), cc = g(i, j + 1), d = g(i + 1, j + 1);
  return u + v <= 1 ? a + (b - a) * u + (cc - a) * v : d + (cc - d) * (1 - u) + (b - d) * (1 - v);
}
// a draped point: highest of the drawn mesh and the exact field, so the ribbon never dips under the ground
function groundY(T, x, z, st) { return Math.max(meshHeight(T, x, z, st), T.heightAt(x, z)); }

export function onBridge(x, z) { return Math.abs(x - BRIDGE.x) < BRIDGE.len / 2 + 2 && Math.abs(z - BRIDGE.z) < BRIDGE.w + 4; }

// asphalt texture: u across the carriageway (0..1), v along it (one tile = 16 m). Wheel paths polished darker,
// aggregate speckle, a few cracks and patch repairs. Markings are separate meshes.
export function asphaltTexture() {
  const W = 256, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); if (!g || !g.createImageData) return null;
  const im = g.createImageData(W, H), d = im.data;
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, o = (y * W + x) * 4;
    // tyre polish: two wheel paths per lane (lanes either side of the centre)
    const lane = u < 0.5 ? u * 2 : (u - 0.5) * 2, wp = Math.exp(-((lane - 0.3) ** 2) / 0.004) + Math.exp(-((lane - 0.72) ** 2) / 0.004);
    let v = 62 + (rnd() - 0.5) * 26 - wp * 9;
    if (rnd() < 0.02) v += 30 * rnd(); // light aggregate stones
    d[o] = v; d[o + 1] = v; d[o + 2] = v * 1.03; d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  // patch repairs (darker, fresher asphalt) and cracks
  for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(30,30,32,${0.08 + rnd() * 0.1})`; g.fillRect(rnd() * W * 0.8, rnd() * H, 20 + rnd() * 60, 20 + rnd() * 70); }
  g.strokeStyle = 'rgba(18,18,18,.65)'; g.lineWidth = 1.2;
  for (let k = 0; k < 14; k++) { let x = rnd() * W, y = rnd() * H; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (rnd() - 0.5) * 22; y += (rnd() - 0.3) * 26; g.lineTo(x, y); } g.stroke(); }
  // edges slightly dusty where they meet the shoulder
  const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(120,110,95,.35)'); gr.addColorStop(0.05, 'rgba(120,110,95,0)'); gr.addColorStop(0.95, 'rgba(120,110,95,0)'); gr.addColorStop(1, 'rgba(120,110,95,.35)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function gravelTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); if (!g || !g.createImageData) return null;
  const im = g.createImageData(S, S), d = im.data; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < S * S; i++) { const v = 95 + (rnd() - 0.5) * 60, o = i * 4; d[o] = v * 1.05; d[o + 1] = v; d[o + 2] = v * 0.88; d[o + 3] = 255; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// packed-earth track: two worn wheel ruts, a grassy crown between them, grass creeping in from the edges
function dirtTexture() {
  const W = 128, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); if (!g || !g.createImageData) return null;
  const im = g.createImageData(W, H), d = im.data; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = new Float32Array(W * H); for (let i = 0; i < W * H; i++) noise[i] = rnd();
  const sm = (x, y) => { let a = 0; for (let k = -2; k <= 2; k++) a += noise[((y + H) % H) * W + ((x + k * 3 + W) % W)] + noise[((y + k * 4 + H) % H) * W + x]; return a / 10; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / (W - 1), n = noise[y * W + x], m = sm(x, y), wob = Math.sin(y / H * Math.PI * 6 + 1.3) * 0.015;
    const rut = Math.max(Math.exp(-((u - 0.28 - wob) ** 2) / 0.004), Math.exp(-((u - 0.72 - wob) ** 2) / 0.004));
    const grassC = Math.exp(-((u - 0.5) ** 2) / 0.006) * (0.55 + m * 0.6), grassE = Math.max(0, 1 - Math.min(u, 1 - u) / 0.12) * (0.7 + m * 0.5);
    const gr = Math.min(1, Math.max(grassC, grassE) * (n > 0.35 ? 1 : 0.6));
    let r = 122 + (m - 0.5) * 50 + (n - 0.5) * 22, gg = 102 + (m - 0.5) * 44 + (n - 0.5) * 18, b = 74 + (m - 0.5) * 34 + (n - 0.5) * 14; // earth
    r -= rut * 26; gg -= rut * 24; b -= rut * 18;                                                              // ruts: darker, compacted
    if (n > 0.93) { r += 30; gg += 28; b += 24; }                                                              // pebbles
    const G = [72 + n * 30, 92 + n * 36, 44 + n * 16];
    const o = (y * W + x) * 4; d[o] = r + (G[0] - r) * gr; d[o + 1] = gg + (G[1] - gg) * gr; d[o + 2] = b + (G[2] - b) * gr; d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// cross-section samples of one road polyline: centre point, unit left normal, distance along
export function sampleRoad(r) {
  const out = []; let s0 = 0;
  for (let i = 0; i < r.pts.length - 1; i++) {
    const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
    const n = Math.max(1, Math.round(L / STEP));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n; let nx = -dz, nz = dx;
      // mitre at inner corners: average the normals of both segments
      if (k === n && i < r.pts.length - 2) { const [cx, cz] = r.pts[i + 2], L2 = Math.hypot(cx - bx, cz - bz); nx = (nx - (cz - bz) / L2) / 2; nz = (nz + (cx - bx) / L2) / 2; const l = Math.hypot(nx, nz); nx /= l; nz /= l; }
      out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, nx, nz, s: s0 + L * t });
    }
    s0 += L;
  }
  return out;
}
// other paved roads' carriageways (to stop markings at junctions)
export function inOtherRoad(x, z, self, pad) {
  for (const r of ROADS) {
    if (r === self || r.surf < 0) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      let t = ((x - ax) * dx + (z - az) * dz) / l2; t = Math.max(0, Math.min(1, t));
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) < r.w + pad) return true;
    }
  }
  return false;
}

// strip builder: for each sample, a row of vertices from offset o0 to o1 (metres from the centre line), split
// every <= 2 m across so the strip follows the ground's camber; each vertex sits on the highest ground within
// 1 m of it (the terrain mesh bulges between samples on banks and crests). skip(sample) breaks the strip
function strip(T, st, S, o0, o1, skip, u0, u1, vLen, lift) {
  const pos = [], uv = [], idx = [], cols = Math.max(1, Math.ceil((o1 - o0) / 2)); let prev = -1;
  for (const p of S) {
    if (skip(p)) { prev = -1; continue; }
    const base = pos.length / 3;
    for (let c = 0; c <= cols; c++) {
      const o = o0 + (o1 - o0) * c / cols, x = p.x + p.nx * o, z = p.z + p.nz * o;
      let y = groundY(T, x, z, st);
      for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) y = Math.max(y, groundY(T, x + ex, z + ez, st));
      pos.push(x, y + lift, z); uv.push(u0 + (u1 - u0) * c / cols, p.s / vLen);
    }
    if (prev >= 0) for (let c = 0; c < cols; c++) idx.push(prev + c, prev + c + 1, base + c, prev + c + 1, base + c + 1, base + c); // counter-clockwise from above (faces up)
    prev = base;
  }
  return { pos, uv, idx };
}
function merge(parts) {
  const pos = [], uv = [], idx = [], col = [];
  for (const p of parts) { const b = pos.length / 3; for (const v of p.pos) pos.push(v); for (const v of p.uv) uv.push(v); if (p.col) for (const v of p.col) col.push(v); for (const i of p.idx) idx.push(i + b); }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); if (col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

// The drawn road surface sits a little above the terrain (highest ground within 1 m, plus LIFT): tanks, cars and
// debris must stand on that surface, not on the terrain under it, or the asphalt shows through their wheels.
// A 2 m grid of the surface height over every paved road and shoulder; T.roadAt(x, z) reads it (bilinear;
// -Infinity off the road).
const RG = 2;
function roadHeightGrid(T, st) {
  const n = Math.ceil(2 * HALF / RG) + 1, g = new Float32Array(n * n).fill(-Infinity);
  for (const r of ROADS) {
    if (r.surf < 0) continue;
    const S = sampleRoad(r), W = r.w + SHOULDER;
    for (const p of S) for (let o = -W; o <= W + 1e-6; o += 1) {
      const x = p.x + p.nx * o, z = p.z + p.nz * o;
      if (onBridge(x, z) || T.heightAt(x, z) < WATER_Y + 0.1) continue;
      let y = groundY(T, x, z, st);
      for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) y = Math.max(y, groundY(T, x + ex, z + ez, st));
      y += LIFT;
      const i = Math.round((x + HALF) / RG), j = Math.round((z + HALF) / RG); if (i < 0 || j < 0 || i >= n || j >= n) continue;
      if (y > g[j * n + i]) g[j * n + i] = y;
    }
  }
  T.roadAt = (x, z) => {
    const fx = (x + HALF) / RG, fz = (z + HALF) / RG, i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return -Infinity;
    const a = g[j * n + i], b = g[j * n + i + 1], c = g[(j + 1) * n + i], d = g[(j + 1) * n + i + 1];
    if (a === -Infinity && b === -Infinity && c === -Infinity && d === -Infinity) return -Infinity;
    const h = T.heightAt(x, z), u = fx - i, v = fz - j, A = a === -Infinity ? h : a, B = b === -Infinity ? h : b, C = c === -Infinity ? h : c, D = d === -Infinity ? h : d;
    return (A * (1 - u) + B * u) * (1 - v) + (C * (1 - u) + D * u) * v;
  };
}
// T.roadAt from the drawn road triangles themselves: a point on the road gets the height of the asphalt (or
// shoulder) triangle over it, so a track or tyre stands exactly on the drawn surface. The 2 m height grid this
// replaces sampled the ground between the strip's vertices, which is lower than the drawn (straight) triangles
// in dips and at the road's edges: tracks sank 5-12 cm into the asphalt on sloping roads. Triangles are bucketed
// in 4 m cells; off the road it returns -Infinity (terrain).
function roadSurface(T, parts) {
  const C = 4, n = Math.ceil(2 * HALF / C) + 2, cells = new Map();
  let nt = 0; for (const p of parts) nt += p.idx.length / 3;
  const tv = new Float32Array(nt * 9); let t = 0;
  for (const p of parts) for (let i = 0; i < p.idx.length; i += 3, t++) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < 3; k++) { const v = p.idx[i + k] * 3; for (let c = 0; c < 3; c++) tv[t * 9 + k * 3 + c] = p.pos[v + c]; x0 = Math.min(x0, p.pos[v]); x1 = Math.max(x1, p.pos[v]); z0 = Math.min(z0, p.pos[v + 2]); z1 = Math.max(z1, p.pos[v + 2]); }
    for (let ci = Math.floor((x0 + HALF) / C); ci <= Math.floor((x1 + HALF) / C); ci++) for (let cj = Math.floor((z0 + HALF) / C); cj <= Math.floor((z1 + HALF) / C); cj++) {
      const key = cj * n + ci; let a = cells.get(key); if (!a) cells.set(key, a = []); a.push(t);
    }
  }
  const grid = T.roadAt;
  T.roadAt = (x, z) => {
    const a = cells.get(Math.floor((z + HALF) / C) * n + Math.floor((x + HALF) / C)); if (!a) return -Infinity;
    let best = -Infinity;
    for (const i of a) {
      const o = i * 9, ax = tv[o], ay = tv[o + 1], az = tv[o + 2], bx = tv[o + 3], by = tv[o + 4], bz = tv[o + 5], cx = tv[o + 6], cy = tv[o + 7], cz = tv[o + 8];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v;
      if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      const y = u * ay + v * by + w * cy; if (y > best) best = y;
    }
    return best === -Infinity && grid ? -Infinity : best;
  };
}
// ---------------------------------------------------------------- soft ends and junctions
// Paved roads that run out in the country, the dirt streets and their junctions are drawn with a vertex alpha: the
// asphalt narrows and breaks up into the earth, dirt streets melt into each other over a patch of packed earth with
// rounded corners, and tracks fade into the grass where they end.
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), k = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - k); return (hash(i, k) * (1 - u) + hash(i + 1, k) * u) * (1 - v) + (hash(i, k + 1) * (1 - u) + hash(i + 1, k + 1) * u) * v; };
const rough = (x, z) => noise(x * 0.9, z * 0.9) * 0.6 + noise(x * 2.3 + 9, z * 2.3) * 0.4; // 0..1, metre-sized
function drapeY(T, st, x, z) { let y = groundY(T, x, z, st); for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) y = Math.max(y, groundY(T, x + ex, z + ez, st)); return y; }
const endLen = 18; // m of a paved road's end drawn soft
// strip between offsets o0(p), o1(p) with an alpha per vertex
function softStrip(T, st, S, o0, o1, u0, u1, vLen, lift, alpha, cols, skip) {
  const pos = [], uv = [], col = [], idx = []; let prev = -1;
  for (const p of S) {
    if (skip && skip(p)) { prev = -1; continue; }
    const a0 = o0(p), a1 = o1(p), base = pos.length / 3;
    for (let c = 0; c <= cols; c++) { const f = c / cols, o = a0 + (a1 - a0) * f, x = p.x + p.nx * o, z = p.z + p.nz * o; pos.push(x, drapeY(T, st, x, z) + lift, z); uv.push(u0 + (u1 - u0) * f, p.s / vLen); col.push(1, 1, 1, alpha(p, x, z, f)); }
    if (prev >= 0) for (let c = 0; c < cols; c++) idx.push(prev + c, prev + c + 1, base + c, prev + c + 1, base + c + 1, base + c);
    prev = base;
  }
  return { pos, uv, col, idx };
}
// finer cross-sections for the soft parts
function refine(S, n) { const out = []; for (let i = 0; i + 1 < S.length; i++) { const a = S[i], b = S[i + 1]; for (let k = 0; k < n; k++) { const t = k / n, q = {}; for (const c of ['x', 'z', 'nx', 'nz', 's']) q[c] = a[c] + (b[c] - a[c]) * t; const l = Math.hypot(q.nx, q.nz) || 1; q.nx /= l; q.nz /= l; out.push(q); } } if (S.length) out.push(S[S.length - 1]); return out; }
const roadEdge = (r, x, z) => { let d = 1e9; for (let i = 0; i < r.pts.length - 1; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return d - r.w; };
// does the paved road's end (point e) lie open, i.e. neither on another paved road nor at the edge of the map
const roadDistPaved = (x, z) => Math.min(...ROADS.filter(r => r.surf >= 0).map(r => roadEdge(r, x, z)));
const openEnd = (r, e) => Math.max(Math.abs(e[0]), Math.abs(e[1])) < HALF - 60 && !inOtherRoad(e[0], e[1], r, 2);
function junctions() {
  const out = [], add = (x, z, R) => { if (!out.some(q => Math.hypot(q.x - x, q.z - z) < 6)) out.push({ x, z, R }); };
  for (const [x, z] of PAVED_TO_DIRT) add(x, z, 21);
  for (const r of DIRT_ROADS) for (const e of [r.pts[0], r.pts[r.pts.length - 1]]) {
    const pv = ROADS.find(q => q.surf >= 0 && roadEdge(q, e[0], e[1]) < SHOULDER + 2); if (pv) { add(e[0], e[1], 17); continue; }
    if (DIRT_ROADS.some(q => q !== r && roadEdge(q, e[0], e[1]) < 1)) add(e[0], e[1], 13);
  }
  for (const a of DIRT_ROADS) for (const b of DIRT_ROADS) if (a !== b) for (const p of a.pts) if (b.pts.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1)) add(p[0], p[1], 13);
  return out;
}
// patch of packed earth over a junction: a smooth union of the roads that meet there
function apron(T, st, J, roadTop) {
  const pos = [], uv = [], col = [], idx = [], n = Math.ceil(J.R), m = 2 * n + 1, K = 3.2;
  const arms = [...DIRT_ROADS, ...ROADS.filter(r => r.surf >= 0)].filter(r => roadEdge(r, J.x, J.z) < J.R);
  const thru = ROADS.filter(r => r.surf >= 0 && roadEdge(r, J.x, J.z) < J.R && !PAVED_TO_DIRT.some(p => Math.hypot(p[0] - J.x, p[1] - J.z) < 6)); // a paved road that carries on past the junction stays on top
  for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) {
    const x = J.x + i, z = J.z + k, R = Math.hypot(i, k); let e = 0; for (const r of arms) e += Math.exp(-(roadEdge(r, x, z) + (r.dirt ? 0 : 1)) / K);
    const d = -K * Math.log(Math.max(1e-9, e)), q = rough(x, z); let a = smooth(0.5, -1.1, d + (q - 0.5) * 1.6) * (1 - smooth(J.R * 0.5, J.R * 0.95, R + (q - 0.5) * 3));
    for (const r of thru) a *= smooth(-1.6, 0.6, roadEdge(r, x, z) + (q - 0.5) * 1.4); // a little earth dragged onto its edge
    const top = roadTop(x, z); pos.push(x, Math.max(drapeY(T, st, x, z) + 0.055, thru.length && top > -1e6 ? top + 0.015 : -1e9), z); uv.push(x / 5, z / 5); col.push(1, 1, 1, a);
  }
  for (let k = 0; k < m - 1; k++) for (let i = 0; i < m - 1; i++) { const a = k * m + i, b = a + 1, c = a + m, d = c + 1; if (col[a * 4 + 3] + col[b * 4 + 3] + col[c * 4 + 3] + col[d * 4 + 3] > 0.01) idx.push(a, c, b, b, c, d); }
  return { pos, uv, col, idx };
}
// packed earth without ruts, tiling both ways, in the dirt road's colours
function earthTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); if (!g || !g.createImageData) return null;
  const im = g.createImageData(S, S), d = im.data; let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lat = {}, L = (n, i, k) => { const q = lat[n] || (lat[n] = Array.from({ length: n * n }, rnd)); return q[((k + n) % n) * n + (i + n) % n]; };
  const sm = (n, x, y) => { const fx = x / S * n, fy = y / S * n, i = Math.floor(fx), k = Math.floor(fy), u = smooth(0, 1, fx - i), v = smooth(0, 1, fy - k); return (L(n, i, k) * (1 - u) + L(n, i + 1, k) * u) * (1 - v) + (L(n, i, k + 1) * (1 - u) + L(n, i + 1, k + 1) * u) * v; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const m = sm(6, x, y) * 0.5 + sm(17, x, y) * 0.3 + sm(47, x, y) * 0.2 - 0.5, n = rnd(), p = n > 0.94 ? 26 : 0, o = (y * S + x) * 4;
    d[o] = 114 + m * 34 + (n - 0.5) * 22 + p; d[o + 1] = 95 + m * 30 + (n - 0.5) * 18 + p; d[o + 2] = 69 + m * 23 + (n - 0.5) * 14 + p * 0.85; d[o + 3] = 255; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function buildRoads(T, scene, step = 1) {
  const group = new THREE.Group(); group.name = 'roads';
  const asph = [], shoulder = [], marks = [], softA = [], softS = [];
  for (const r of ROADS) {
    if (r.surf < 0) continue;
    const S = sampleRoad(r), w = r.w;
    // stop on the bridge deck itself (overlapping its first cells so the road surface runs on seamlessly), not before it
    const deck = p => Math.abs(p.x - BRIDGE.x) < BRIDGE.len / 2 + 9 && Math.abs(p.z - BRIDGE.z) < BRIDGE.w / 2; // the bridge's own approach slabs take over 10 m out
    const S1 = S[S.length - 1].s, e0 = openEnd(r, r.pts[0]), e1 = openEnd(r, r.pts[r.pts.length - 1]), left = p => Math.min(e0 ? p.s : 1e9, e1 ? S1 - p.s : 1e9); // metres to the road's open end
    const wet = p => deck(p) || (!onBridge(p.x, p.z) && T.heightAt(p.x, p.z) < WATER_Y + 0.1);
    const far = p => wet(p) || left(p) < endLen - 1e-3;
    asph.push(strip(T, step, S, -w, w, far, 0, 1, 16, LIFT));
    for (const [on, end] of [[e0, r.pts[0]], [e1, r.pts[r.pts.length - 1]]]) if (on) { // the open end: narrower, crumbling, gone
      const P = refine(S.filter(p => (end === r.pts[0] ? p.s : S1 - p.s) <= endLen + STEP + 1e-3), 4);
      const we = PAVED_TO_DIRT.some(e => Math.hypot(e[0] - end[0], e[1] - end[1]) < 1) ? 3.4 : w * 0.85, wd = p => w + (we - w) * smooth(endLen, 3, left(p));
      const al = (p, x, z, f) => left(p) > endLen - 1 ? 1 : smooth(0, 1, (left(p) - 2.5 - rough(x, z) * 8) / 2.2 + 0.4) * (1 - smooth(12, 2, left(p)) * smooth(0.55, 1, Math.abs(f * 2 - 1)));
      softA.push(softStrip(T, step, P, p => -wd(p), wd, 0, 1, 16, LIFT, al, Math.ceil(w * 2 / 0.7), wet));
      const ash = (p, x, z) => smooth(3, 11, left(p) + (rough(x, z) - 0.5) * 5);
      for (const sd of [1, -1]) softS.push(softStrip(T, step, P, sd > 0 ? wd : p => -wd(p) - SHOULDER, sd > 0 ? p => wd(p) + SHOULDER : p => -wd(p), 0, 0.5, 4, LIFT - 0.02, ash, 2, wet));
    }
    // shoulders (skipped where they would lie on another road's carriageway)
    const sk = side => p => far(p) || inOtherRoad(p.x + p.nx * side * (w + 0.6), p.z + p.nz * side * (w + 0.6), r, 0);
    shoulder.push(strip(T, step, S, w, w + SHOULDER, sk(1), 0, 0.5, 4, LIFT - 0.02), strip(T, step, S, -w - SHOULDER, -w, sk(-1), 0, 0.5, 4, LIFT - 0.02));
    // markings: edge lines 0.4 m in from each edge, dashed centre (3 m line / 6 m gap); 14 m roads: double solid centre
    const nm = p => far(p) || inOtherRoad(p.x, p.z, r, 3);
    const lw = 0.15;
    marks.push(strip(T, step, S, w - 0.55, w - 0.55 + lw, nm, 0, 1, 1, LIFT + 0.015), strip(T, step, S, -w + 0.55 - lw, -w + 0.55, nm, 0, 1, 1, LIFT + 0.015));
    if (w >= 7) marks.push(strip(T, step, S, 0.1, 0.1 + lw, nm, 0, 1, 1, LIFT + 0.015), strip(T, step, S, -0.1 - lw, -0.1, nm, 0, 1, 1, LIFT + 0.015));
    else { const dash = p => nm(p) || (p.s % 9) > 3; marks.push(strip(T, step, S, -lw / 2, lw / 2, dash, 0, 1, 1, LIFT + 0.015)); }
  }
  // unpaved village streets / farm tracks: a thin earth ribbon just over the ground (tanks drive on the terrain)
  const dirt = [];
  for (const r of DIRT_ROADS) {
    const S = sampleRoad(r), S1 = S[S.length - 1].s, wet = p => T.heightAt(p.x, p.z) < WATER_Y + 0.1;
    const open = [r.pts[0], r.pts[r.pts.length - 1]].map(([x, z]) => !DIRT_ROADS.some(q => q !== r && roadEdge(q, x, z) < 1) && !(roadDistPaved(x, z) < SHOULDER + 2));
    const left = p => Math.min(open[0] ? p.s : 1e9, open[1] ? S1 - p.s : 1e9);
    dirt.push(softStrip(T, step, S, () => -r.w, () => r.w, 0, 1, 2 * r.w * 2, 0.04, (p, x, z) => smooth(0, 14, left(p) - rough(x, z) * 5), Math.max(2, Math.ceil(r.w)), wet));
  }
  roadHeightGrid(T, step);
  roadSurface(T, [...asph, ...shoulder, ...softA]); // exact: the height of the drawn asphalt / shoulder triangles
  const J0 = junctions(), aprons = J0.map(J => apron(T, step, J, T.roadAt));
  group.userData.bare = J0.map(J => ({ x: J.x, z: J.z, hx: J.R * 0.2, hz: J.R * 0.2 })); // no grass tufts there
  // polygon offset: only a little slope factor (the strips already sit 5-7 cm over the terrain); a large factor
  // pulls the road toward the camera at grazing angles on low-precision mobile depth buffers, so it was drawn over
  // the bottom of the tracks standing on it
  const off = (m, f) => { m.polygonOffset = true; m.polygonOffsetFactor = Math.max(f, -1); m.polygonOffsetUnits = f; return m; };
  const at = asphaltTexture(), gt = gravelTexture();
  const mats = [
    [merge(asph), off(new THREE.MeshStandardMaterial({ map: at, color: at ? 0xffffff : 0x3b3b3d, roughness: 0.93, metalness: 0 }), -2)],
    [merge(shoulder), off(new THREE.MeshStandardMaterial({ map: gt, color: gt ? 0xffffff : 0x7a7060, roughness: 1 }), -1)],
    [merge(marks), off(new THREE.MeshStandardMaterial({ color: 0xd8d6cc, roughness: 0.7 }), -4)],
  ];
  for (const [g, m] of mats) { if (!g) continue; const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; group.add(mesh); }
  // the soft layers, bottom to top, before every other transparent thing; they write no depth, so where they overlap
  // the later one simply lies on top
  const soft = (map, color) => { const m = off(new THREE.MeshStandardMaterial({ map, color, roughness: 1, vertexColors: true, transparent: true }), -2); m.depthWrite = false; return m; };
  const softs = [[merge(dirt), soft(dirtTexture(), 0xffffff)], [merge(aprons), soft(earthTexture(), 0xffffff)], [merge(softS), soft(gt, gt ? 0xffffff : 0x7a7060)], [merge(softA), soft(at, at ? 0xffffff : 0x3b3b3d)]];
  softs.forEach(([g, m], i) => { if (!g) return; const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.renderOrder = -0.9 + i * 0.1; mesh.name = 'roadSoft' + i; group.add(mesh); });
  scene.add(group);
  return group;
}
