// Procedural battlefield: heightfield, surface types, roads, river, biomes.
import * as THREE from 'three';
import { terrainMaterial, waterMaterial } from './gfx.js';

export const WORLD = 1600;          // metres, square map
export const HALF = WORLD / 2;
export const CELL = 4;              // grid spacing (m)
export const N = WORLD / CELL + 1;  // samples per side
export const WATER_Y = -1.2;

// Surface types and their physical behaviour
export const SURF = [
  { name: 'Rumput', rr: 0.06, mu: 0.80, dust: [0.42, 0.40, 0.30], col: [0.30, 0.38, 0.18] },
  { name: 'Aspal',  rr: 0.03, mu: 1.00, dust: [0.45, 0.44, 0.42], col: [0.20, 0.20, 0.20] },
  { name: 'Pasir',  rr: 0.13, mu: 0.60, dust: [0.80, 0.70, 0.50], col: [0.78, 0.66, 0.44] },
  { name: 'Lumpur', rr: 0.20, mu: 0.45, dust: [0.30, 0.24, 0.16], col: [0.30, 0.24, 0.16] },
  { name: 'Batu',   rr: 0.05, mu: 0.70, dust: [0.55, 0.53, 0.50], col: [0.44, 0.42, 0.39] },
  { name: 'Beton',  rr: 0.03, mu: 0.95, dust: [0.55, 0.55, 0.53], col: [0.33, 0.32, 0.30] },
  { name: 'Air',    rr: 0.12, mu: 0.60, dust: [0.60, 0.70, 0.80], col: [0.24, 0.22, 0.17] }, // river bed (wet ground); the water's drag comes from the depth
  { name: 'Jalan tanah', rr: 0.05, mu: 0.78, dust: [0.58, 0.50, 0.38], col: [0.46, 0.38, 0.27] },
];

// ---- noise ----
function hash(x, z) { const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, z, o = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; }
const sstep = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---- layout ----
export const riverX = z => -250 + 30 * Math.sin(z / 120) + 12 * Math.sin(z / 47);
export const AREAS = [
  { id: 'city', name: 'Kota', x: 0, z: 0, r: 200, h: 2, surf: 5 },
  { id: 'village', name: 'Desa', x: -440, z: -170, r: 120, h: 3, surf: 0 },
  { id: 'industry', name: 'Industri', x: 390, z: -320, r: 130, h: 4, surf: 5 },
  { id: 'base', name: 'Pangkalan', x: -390, z: 400, r: 140, h: 1, surf: 5 },
];
// Catmull-Rom through the waypoints, cut into ~8 m straight pieces: minor roads wind through the country like real
// ones (bends of 25–60°), and roadside.js puts curve warning signs ahead of each bend
function winding(wp, step = 8) {
  const out = [wp[0]];
  for (let i = 0; i < wp.length - 1; i++) {
    const p0 = wp[Math.max(0, i - 1)], p1 = wp[i], p2 = wp[i + 1], p3 = wp[Math.min(wp.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}
export const ROADS = [
  { pts: [[-760, 0], [760, 0]], w: 7, surf: 1 },
  { pts: [[0, -760], [0, 760]], w: 7, surf: 1 },
  { pts: winding([[-300, 0], [-316, -48], [-368, -88], [-408, -116], [-440, -170]]), w: 5, surf: 1 },                       // to the village
  { pts: winding([[-60, 120], [-118, 186], [-186, 212], [-250, 272], [-298, 338], [-346, 360], [-390, 400]]), w: 5, surf: 1 }, // to the base (through the ford)
  { pts: winding([[60, -120], [128, -148], [188, -214], [258, -244], [330, -266], [390, -320]]), w: 6, surf: 1 },          // to the industrial estate
  { pts: winding([[320, 0], [388, 28], [438, 94], [518, 138], [600, 220]]), w: 5, surf: 1 },
  { pts: [[-560, 520], [400, 520]], w: 30, surf: -1 }, // firing range corridor (flattened, not paved)
];
// Unpaved village streets and farm tracks (packed earth, two wheel ruts, grass in the middle): drawn as their own
// ribbon by roads.js, surface 7 'Jalan tanah'. Not in ROADS: no asphalt, lamps, signs or parking along them.
export const DIRT_ROADS = [
  { pts: winding([[-585, -148], [-530, -160], [-478, -172], [-440, -170], [-398, -186], [-346, -200], [-298, -206]]), w: 3.2 }, // village main street (W-E)
  { pts: winding([[-458, -305], [-449, -238], [-440, -170], [-458, -112], [-488, -62], [-512, -22], [-522, -6]]), w: 2.8 },    // N-S street, on to the main road
  { pts: winding([[-530, -160], [-548, -222], [-592, -272], [-660, -300]]), w: 2.3 },                                          // farm track to the fields (SW)
  { pts: winding([[-398, -186], [-372, -246], [-330, -282], [-268, -300]]), w: 2.3 },                                          // farm track (SE)
  { pts: winding([[-449, -238], [-505, -250], [-560, -244]]), w: 2.4 },                                                        // back lane
];
for (const r of DIRT_ROADS) r.dirt = true;
// where a paved road runs out into the dirt streets: its last metres are packed earth already (roads.js fades the asphalt)
export const PAVED_TO_DIRT = ROADS.filter(r => r.surf >= 0).flatMap(r => [r.pts[0], r.pts[r.pts.length - 1]]).filter(([x, z]) => DIRT_ROADS.some(d => d.pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 1)));
// distance from a point to the edge of the nearest dirt road (negative inside it)
export function dirtDist(x, z) {
  let best = 1e9;
  for (const r of DIRT_ROADS) {
    if (r.bb && (x < r.bb[0] - best - r.w || x > r.bb[2] + best + r.w || z < r.bb[1] - best - r.w || z > r.bb[3] + best + r.w)) continue;
    for (let i = 0; i < r.pts.length - 1; i++) best = Math.min(best, distSeg(x, z, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]) - r.w);
  }
  return best;
}
for (const r of [...ROADS, ...DIRT_ROADS]) { // bounding boxes: distance queries skip roads that are far away
  const xs = r.pts.map(p => p[0]), zs = r.pts.map(p => p[1]);
  r.bb = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}
const farFrom = (r, x, z, m) => x < r.bb[0] - m || x > r.bb[2] + m || z < r.bb[1] - m || z > r.bb[3] + m;
export const BRIDGE = { x: riverX(0), z: 0, len: 126, w: 19.5 }; // total width: 14 m carriageway (= main road) + 2 × 2.3 m footway + parapets
export const FORD = { x: riverX(272), z: 272 };

function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az; const l2 = dx * dx + dz * dz;
  let t = ((px - ax) * dx + (pz - az) * dz) / l2; t = Math.max(0, Math.min(1, t));
  const x = ax + dx * t - px, z = az + dz * t - pz; return Math.sqrt(x * x + z * z);
}
export function roadDist(x, z, filterPaved = false) {
  let best = 1e9, road = null;
  for (const r of ROADS) {
    if (filterPaved && r.surf < 0) continue;
    if (best < 1e8 && farFrom(r, x, z, best + r.w)) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const d = distSeg(x, z, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]) - r.w;
      if (d < best) { best = d; road = r; }
    }
  }
  return { d: best, road };
}

function rawHeight(x, z) {
  const macro = (fbm(x / 220 + 3.1, z / 220 - 7.3, 4) - 0.5) * 34;
  const detail = (fbm(x / 35, z / 35, 3) - 0.5) * 3.5;
  let h = macro + detail + 6;
  if (h < 1.5) h = 1.5 + (h - 1.5) * 0.15; // no stray lakes: only the river holds water
  const wd = sstep(280, 400, x) * sstep(-220, -120, z);
  if (wd > 0) { const s = Math.sin(x / 23 + 2.5 * fbm(x / 90, z / 90, 3)) * 0.5 + 0.5; h += wd * s * s * 7; }
  const e = Math.max(Math.abs(x), Math.abs(z));
  const m = sstep(540, 770, e);
  if (m > 0) { // mountains; paved roads run up a valley / pass instead of climbing straight over the ridges
    let rv = 0;
    for (const r of ROADS) {
      if (r.surf < 0 || farFrom(r, x, z, 100)) continue;
      let d = 1e9; for (let i = 0; i < r.pts.length - 1; i++) d = Math.min(d, distSeg(x, z, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]));
      rv = Math.max(rv, sstep(95, r.w + 6, d));
    }
    h += m * (40 + fbm(x / 110, z / 110, 5) * 150) * (1 - 0.88 * rv);
  }
  for (const a of AREAS) {
    const d = Math.hypot(x - a.x, z - a.z);
    const t = sstep(a.r, a.r * 0.7, d);
    if (t > 0) h = lerp(h, a.h + detail * 0.1, t);
  }
  // roads smooth the ground under them. Where two roads meet, the strongest influence applies once (applying
  // each road in turn took the small-scale relief off twice and left a hump or dip up to ~1.6 m at junctions)
  let tp = 0, tc = 0;
  for (const r of [...ROADS, ...DIRT_ROADS]) {
    if (farFrom(r, x, z, r.w * 2.3)) continue;
    let d = 1e9; for (let i = 0; i < r.pts.length - 1; i++) d = Math.min(d, distSeg(x, z, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]));
    const t = sstep(r.w * 2.2, r.w * 0.9, d);
    if (r.surf < 0) tc = Math.max(tc, t); else tp = Math.max(tp, t);
  }
  if (tp > 0) h -= detail * 0.92 * tp;
  if (tc > 0) h = lerp(h, 2 + detail * 0.2, tc);
  const dx = Math.abs(x - riverX(z));
  const tr = sstep(58, 13, dx);
  if (tr > 0) {
    const ford = Math.hypot(z - FORD.z, 0) < 34 ? sstep(34, 18, Math.abs(z - FORD.z)) : 0;
    const bed = lerp(-4.4, -1.75, ford) + dx * 0.02;
    h = lerp(h, bed, tr);
  }
  return h;
}

export class Terrain {
  constructor() {
    this.h = new Float32Array(N * N);
    this.s = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -HALF + i * CELL, z = -HALF + j * CELL;
      this.h[j * N + i] = rawHeight(x, z);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -HALF + i * CELL, z = -HALF + j * CELL, k = j * N + i;
      const h = this.h[k];
      const sl = this.slopeIdx(i, j);
      let s = 0;
      const rd = roadDist(x, z, true).d;
      const dx = Math.abs(x - riverX(z));
      const desert = sstep(280, 400, x) * sstep(-220, -120, z);
      const mount = sstep(540, 770, Math.max(Math.abs(x), Math.abs(z)));
      if (h < WATER_Y + 0.15) s = 6;
      else if (rd < 0) s = PAVED_TO_DIRT.some(p => Math.hypot(x - p[0], z - p[1]) < 9) ? 7 : 1;
      else if (dirtDist(x, z) < 0.4) s = 7;
      else if (AREAS.some(a => a.surf === 5 && Math.hypot(x - a.x, z - a.z) < a.r * 0.78)) s = 5;
      else if (dx < 75 && h < 2.2) s = 3;
      else if (sl > 0.55 || mount > 0.45) s = 4;
      else if (desert > 0.5) s = 2;
      else if (fbm(x / 60 + 40, z / 60, 3) > 0.71) s = 3;
      this.s[k] = s;
    }
  }
  slopeIdx(i, j) {
    const g = (a, b) => this.h[Math.min(N - 1, Math.max(0, b)) * N + Math.min(N - 1, Math.max(0, a))];
    const dx = (g(i + 1, j) - g(i - 1, j)) / (2 * CELL), dz = (g(i, j + 1) - g(i, j - 1)) / (2 * CELL);
    return Math.sqrt(dx * dx + dz * dz);
  }
  // height of the ground exactly as the terrain mesh draws it: with a coarse mesh (terrainStep 2: a vertex every 8 m)
  // the triangles are interpolated over the coarse grid too, so tanks, tracks, props and roads sit on what is seen
  heightAt(x, z) {
    const Z = this.zone; if (Z && x > Z.x0 && x < Z.x1 && z > Z.z0 && z < Z.z1) return Z.y; // a dedicated test map (flat ground away from the main map)
    const st = this.vstep || 1, M = N - 1;
    const fx = Math.min(M - 0.001, Math.max(0, (x + HALF) / CELL)) / st, fz = Math.min(M - 0.001, Math.max(0, (z + HALF) / CELL)) / st;
    const i0 = Math.floor(fx), j0 = Math.floor(fz), u = fx - i0, v = fz - j0, h = this.h;
    const i = i0 * st, j = j0 * st, i1 = Math.min(M, i + st), j1 = Math.min(M, j + st);
    const a = h[j * N + i], b = h[j * N + i1], c = h[j1 * N + i], d = h[j1 * N + i1];
    // match the triangle split used by the mesh (diagonal from (i,j+1) to (i+1,j))
    if (u + v <= 1) return a + (b - a) * u + (c - a) * v;
    return d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  surfaceAt(x, z) {
    const Z = this.zone; if (Z && x > Z.x0 && x < Z.x1 && z > Z.z0 && z < Z.z1) return 0;
    const i = Math.round((x + HALF) / CELL), j = Math.round((z + HALF) / CELL);
    if (i < 0 || j < 0 || i >= N || j >= N) return 4;
    return this.s[j * N + i];
  }
  normalAt(x, z, out) {
    const e = 1.5;
    out.set(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e)).normalize();
    return out;
  }
  buildMesh(step, texQ) {
    this.vstep = step;
    const n = Math.floor((N - 1) / step) + 1;
    const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
    const splat = new Float32Array(n * n * 4), paved = new Float32Array(n * n);
    // per-surface: splat channel (grass / soil / paved / rock), tint, concrete flag
    const SPL = [[0, [1, 1, 1], 0], [2, [1, 1, 1], 0], [1, [1.32, 1.18, 0.98], 0], [1, [0.62, 0.52, 0.42], 0], [3, [1, 1, 1], 0], [2, [1, 1, 1], 1], [1, [0.5, 0.45, 0.38], 0], [2, [0.92, 0.8, 0.66], 0]];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const gi = i * step, gj = j * step, k = j * n + i, gk = gj * N + gi;
      const x = -HALF + gi * CELL, z = -HALF + gj * CELL;
      pos[k * 3] = x; pos[k * 3 + 1] = this.h[gk]; pos[k * 3 + 2] = z;
      // blend neighbouring surfaces for soft edges
      let r = 0, g = 0, b = 0, cnt = 0; const w = [0, 0, 0, 0]; let pv = 0, pc = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = Math.min(N - 1, Math.max(0, gi + di)), jj = Math.min(N - 1, Math.max(0, gj + dj));
        const [ch, tint, conc] = SPL[this.s[jj * N + ii]]; w[ch] += 1; r += tint[0]; g += tint[1]; b += tint[2]; cnt++;
        if (ch === 2) { pv += conc; pc++; }
      }
      const nz = 0.88 + fbm(x / 9, z / 9, 2) * 0.24;
      const forest = (z < -250 && x < 250) ? 0.82 : 1;
      col[k * 3] = r / cnt * nz * forest; col[k * 3 + 1] = g / cnt * nz * (forest < 1 ? 0.92 : 1); col[k * 3 + 2] = b / cnt * nz * forest;
      for (let c = 0; c < 4; c++) splat[k * 4 + c] = w[c] / cnt;
      paved[k] = pc ? pv / pc : 0;
      uv[k * 2] = x / 6; uv[k * 2 + 1] = z / 6;
    }
    // split into square tiles that share the vertex buffers: three.js frustum-culls each tile separately,
    // so ground behind or beside the camera is not drawn
    const TS = Math.max(8, Math.round(32 / step)), shared = {
      position: new THREE.BufferAttribute(pos, 3), color: new THREE.BufferAttribute(col, 3), uv: new THREE.BufferAttribute(uv, 2),
      splat: new THREE.BufferAttribute(splat, 4), paved: new THREE.BufferAttribute(paved, 1) };
    // normals once for the whole grid (seamless between tiles)
    { const full = new THREE.BufferGeometry(); full.setAttribute('position', shared.position); const all = new Uint32Array((n - 1) * (n - 1) * 6); let q = 0;
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; all[q++] = a; all[q++] = c; all[q++] = b; all[q++] = b; all[q++] = c; all[q++] = d; }
      full.setIndex(new THREE.BufferAttribute(all, 1)); full.computeVertexNormals(); shared.normal = full.attributes.normal; }
    const mat = terrainMaterial(texQ), group = new THREE.Group(); group.name = 'terrain'; group.material = mat;
    for (let tj = 0; tj < n - 1; tj += TS) for (let ti = 0; ti < n - 1; ti += TS) {
      const j1 = Math.min(n - 1, tj + TS), i1 = Math.min(n - 1, ti + TS);
      const ix = new Uint32Array((j1 - tj) * (i1 - ti) * 6); let q = 0; const bb = new THREE.Box3();
      for (let j = tj; j < j1; j++) for (let i = ti; i < i1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; ix[q++] = a; ix[q++] = c; ix[q++] = b; ix[q++] = b; ix[q++] = c; ix[q++] = d; }
      const v = new THREE.Vector3(); for (let j = tj; j <= j1; j++) for (let i = ti; i <= i1; i++) { const k = (j * n + i) * 3; bb.expandByPoint(v.set(pos[k], pos[k + 1], pos[k + 2])); }
      const g = new THREE.BufferGeometry(); for (const [k, at] of Object.entries(shared)) g.setAttribute(k, at);
      g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingBox = bb; g.boundingSphere = bb.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'terrainTile'; group.add(m);
    }
    return group;
  }
}

export function makeWater(reflect) {
  const geo = new THREE.PlaneGeometry(WORLD, WORLD, 1, 1); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, waterMaterial(reflect)); m.position.y = WATER_Y; m.name = 'water';
  return m;
}
