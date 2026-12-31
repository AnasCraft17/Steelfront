// Procedural battlefield: heightfield, surface types, roads, river, biomes.
import * as THREE from 'three';
import { terrainMaterial, waterMaterial } from './gfx.js';
import { MAP_ID } from './maps.js';
import * as KOTA from './map_kota.js';
import * as DANAU from './map_danau.js';
import * as GURUN from './map_gurun.js';

const K = { kota: KOTA, danau: DANAU, gurun: GURUN }[MAP_ID] || null; // the layout of the second or third map (null: the first map, laid out below)
const O = K && K.DESERT ? K : null; // the fourth map: nothing but desert
const W = K && K.WILD && !O ? K : null; // the third map: open country, no town
export const LAYOUT = K, OPEN = !!O;
export const viewOf = v => O ? Math.max(v, 4200) : v; // how far one sees (m): over the open desert from end to end, whatever the setting

export const WORLD = O ? O.SIZE : 3200; // metres, square map
export const HALF = WORLD / 2;
export const CELL = WORLD / 800;    // grid spacing (m): 4, in the big desert 8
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
  { name: 'Salju',  rr: 0.08, mu: 0.62, dust: [0.90, 0.93, 0.97], col: [0.88, 0.90, 0.93] }, // (training place only)
  { name: 'Ladang', rr: 0.09, mu: 0.66, dust: [0.46, 0.38, 0.27], col: [0.36, 0.27, 0.18] }, // ploughed (third map)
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
const FORDS_X = z => riverX(z);
export const riverX = z => -250 + 30 * Math.sin(z / 120) + 12 * Math.sin(z / 47);
export const AREAS = K ? K.AREAS : [
  { id: 'city', name: 'Kota', x: 0, z: 0, r: 200, h: 2, surf: 5 },
  { id: 'village', name: 'Desa', x: -440, z: -170, r: 120, h: 3, surf: 0, village: true },
  { id: 'industry', name: 'Industri', x: 390, z: -320, r: 130, h: 4, surf: 5 },
  { id: 'base', name: 'Pangkalan', x: -390, z: 400, r: 140, h: 1, surf: 5 },
  // the outer country, 800 m and more from the centre
  { id: 'east', name: 'Kota gurun', x: 1000, z: 0, r: 175, h: 4, surf: 5, town: true },
  { id: 'south', name: 'Kota selatan', x: 0, z: 1110, r: 170, h: 4, surf: 5, town: true },
  { id: 'village2', name: 'Desa barat', x: -1090, z: 190, r: 130, h: 4, surf: 0, village: true },
  { id: 'village3', name: 'Desa hutan', x: 170, z: -1130, r: 130, h: 5, surf: 0, village: true },
  { id: 'airfield', name: 'Lapangan terbang', x: 1060, z: 950, r: 170, h: 2, surf: 5 },
];
// mountains: a ring along the map's edge, and separate massifs inside it (radius, height)
const EDGE0 = HALF - 260, EDGE1 = HALF - 30;
const MASSIFS = K ? K.MASSIFS : [[-640, -560, 190, 75], [-590, 690, 165, 62], [370, -700, 170, 68], [640, 560, 150, 46],
  [-1240, -560, 190, 85], [1230, -620, 200, 90], [1240, 440, 160, 60], [-1230, 850, 180, 80], [560, 1240, 150, 60], [-560, -1240, 170, 70]];
const massif = (x, z) => { let m = 0, h = 0; for (const [cx, cz, r, H] of MASSIFS) { const dx = x - cx, dz = z - cz, q = dx * dx + dz * dz; if (q > r * r * 1.7) continue; const t = sstep(r, r * 0.3, Math.sqrt(q) + (fbm(x / 95 + cx, z / 95, 3) - 0.45) * r * 1.1); m = Math.max(m, t); h += t * H; } return [m, h]; };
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
export const ROADS = K ? K.ROADS.map(r => ({ pts: r.p.length > 2 ? winding(r.p.map(K.P)) : r.p.map(K.P), w: r.w, surf: 1, bare: !r.main })) : [
  { pts: [[-1560, 0], [1560, 0]], w: 7, surf: 1 },
  { pts: [[0, -1560], [0, 1560]], w: 7, surf: 1 },
  { pts: winding([[-300, 0], [-316, -48], [-368, -88], [-408, -116], [-440, -170]]), w: 5, surf: 1 },                       // to the village
  { pts: winding([[-60, 120], [-118, 186], [-186, 212], [-250, 272], [-298, 338], [-346, 360], [-390, 400]]), w: 5, surf: 1 }, // to the base (through the ford)
  { pts: winding([[60, -120], [128, -148], [188, -214], [258, -244], [330, -266], [390, -320]]), w: 6, surf: 1 },          // to the industrial estate
  { pts: winding([[320, 0], [388, 28], [438, 94], [518, 138], [600, 220], [720, 268], [860, 262], [995, 240]]), w: 5, surf: 1 },
  { pts: [[-560, 520], [400, 520]], w: 30, surf: -1 }, // firing range corridor (flattened, not paved)
  // ring road through the outer country, about 1 km out: it crosses the river at two more fords
  { pts: winding([[0, -1000], [-120, -1008], [FORDS_X(-1000), -1000], [-400, -985], [-640, -900], [-860, -700], [-980, -430], [-1010, -200], [-1000, 0]]), w: 5, surf: 1 },
  { pts: winding([[-1000, 0], [-985, 90], [-960, 200], [-965, 330], [-940, 450], [-840, 700], [-620, 900], [-400, 985], [FORDS_X(1000), 1000], [-120, 1008], [0, 1000]]), w: 5, surf: 1 },
  { pts: winding([[0, 1000], [220, 1000], [480, 940], [760, 780], [930, 520], [995, 240], [1000, 0]]), w: 5, surf: 1 },
  { pts: winding([[1000, 0], [1010, -240], [930, -520], [760, -760], [480, -930], [200, -1000], [0, -1000]]), w: 5, surf: 1 },
  { pts: winding([[390, -320], [500, -400], [610, -500], [700, -640], [760, -760]]), w: 5, surf: 1 },                  // industrial estate - ring
  { pts: winding([[-390, 400], [-470, 415], [-600, 430], [-780, 470], [-940, 450]]), w: 5, surf: 1 },                  // base - ring
  { pts: winding([[760, 780], [850, 880], [905, 960], [920, 1040]]), w: 5, surf: 1 },                                   // ring - airfield
  { pts: [[790, 1040], [1330, 1040]], w: 45, surf: -1 },                                                                // the runway's flat ground ...
  { pts: [[800, 1040], [1320, 1040]], w: 18, surf: 1, runway: true },                                                   // ... and the runway
];
// Unpaved village streets and farm tracks (packed earth, two wheel ruts, grass in the middle): drawn as their own
// ribbon by roads.js, surface 7 'Jalan tanah'. Not in ROADS: no asphalt, lamps, signs or parking along them.
export const DIRT_ROADS = K ? K.PATHS.map(([w, ...p]) => ({ pts: winding(p.map(K.P)), w })) : [
  { pts: winding([[-585, -148], [-530, -160], [-478, -172], [-440, -170], [-398, -186], [-346, -200], [-298, -206]]), w: 3.2 }, // village main street (W-E)
  { pts: winding([[-458, -305], [-449, -238], [-440, -170], [-458, -112], [-488, -62], [-512, -22], [-522, -6]]), w: 2.8 },    // N-S street, on to the main road
  { pts: winding([[-530, -160], [-548, -222], [-592, -272], [-660, -300]]), w: 2.3 },                                          // farm track to the fields (SW)
  { pts: winding([[-398, -186], [-372, -246], [-330, -282], [-268, -300]]), w: 2.3 },                                          // farm track (SE)
  { pts: winding([[-449, -238], [-505, -250], [-560, -244]]), w: 2.4 },                                                        // back lane
  // western village: main street to the ring road, cross street to the main road, back lane
  { pts: winding([[-1235, 168], [-1180, 180], [-1135, 194], [-1090, 190], [-1045, 180], [-1000, 192], [-960, 200]]), w: 3.2 },
  { pts: winding([[-1118, 330], [-1100, 255], [-1090, 190], [-1078, 120], [-1086, 60], [-1092, 6]]), w: 2.8 },
  { pts: winding([[-1100, 255], [-1160, 266], [-1218, 248]]), w: 2.4 },
  // forest village: main street to the main road, cross street to the ring road
  { pts: winding([[6, -1122], [70, -1138], [120, -1126], [170, -1130], [235, -1142], [310, -1115]]), w: 3.2 },
  { pts: winding([[200, -1000], [188, -1060], [170, -1130], [182, -1195], [160, -1262]]), w: 2.8 },
];
for (const r of DIRT_ROADS) r.dirt = true;
// where a paved road runs out into the dirt streets: its last metres are packed earth already (roads.js fades the asphalt)
export const PAVED_TO_DIRT = ROADS.filter(r => r.surf >= 0).flatMap(r => [r.pts[0], r.pts[r.pts.length - 1]]).filter(([x, z]) => DIRT_ROADS.some(d => d.pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 1)));
// distance from a point to the edge of the nearest dirt road (negative inside it)
export function dirtDist(x, z) {
  let best = 1e9; for (const { r, s } of near(x, z)) if (r.dirt) best = Math.min(best, segDist(x, z, s) - r.w);
  return best;
}
for (const r of [...ROADS, ...DIRT_ROADS]) { // bounding boxes: distance queries skip roads that are far away
  const xs = r.pts.map(p => p[0]), zs = r.pts.map(p => p[1]);
  r.bb = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}
// ---- the river ----
// the first map's river is a function of z; the second map's winds, so it is a line of points. riverDist: metres from its
// middle line (1e9 = far off); riverSide: +1 / -1, the bank a point lies on; riverPoints: places on it near a point
const RIV = K && !O && winding(K.RIVER, 12), rivBox = RIV && new Map();
const RR = W ? 140 : 80; // how far from the river its distance is known
if (RIV) for (let i = 0; i < RIV.length - 1; i++) { const [ax, az] = RIV[i], [bx, bz] = RIV[i + 1], g = v => Math.floor(v / 80);
  for (let a = g(Math.min(ax, bx) - RR); a <= g(Math.max(ax, bx) + RR); a++) for (let b = g(Math.min(az, bz) - RR); b <= g(Math.max(az, bz) + RR); b++) { const k = a * 4096 + b; let l = rivBox.get(k); if (!l) rivBox.set(k, l = []); l.push(ax, az, bx, bz); } }
// (wild country: still water counts too, its shore as far off as the river's bank, 26 m)
const lineDist = O ? () => 1e9 : K ? (x, z) => { const l = rivBox.get(Math.floor(x / 80) * 4096 + Math.floor(z / 80)); return l ? segDist(x, z, l) : 1e9; } : (x, z) => Math.abs(x - riverX(z));
const LK = W && W.LAKES.map(([a, b, rx, rz, t, k]) => ({ a, b, rx, rz, k, c: Math.cos(t), s: Math.sin(t) })); // (asked for thousands of times a second: nothing is allocated)
const lakeDist = (x, z) => { let d = 1e9; for (let i = 0; i < LK.length; i++) { const L = LK[i], dx = x - L.a, dz = z - L.b, D = Math.sqrt(dx * dx + dz * dz); if (D > L.rx + 200) continue; const u = (dx * L.c + dz * L.s) / L.rx, v = (dz * L.c - dx * L.s) / L.rz, e = Math.sqrt(u * u + v * v); d = Math.min(d, (e < 0.05 ? -L.rz : D - D / e) + L.k * (fbm(x / 70 + L.a, z / 70, 3) - 0.45) * 1.6); } return d; };
export const riverDist = W ? (x, z) => Math.min(lineDist(x, z), Math.max(0, 26 + lakeDist(x, z))) : lineDist;
const rivPoly = RIV && (W ? [...RIV, [9e3, 9e3], [9e3, -9e3], [RIV[0][0], -9e3]] : [...RIV, [9e3, RIV[RIV.length - 1][1]], [9e3, -9e3], [-9e3, -9e3], [-9e3, RIV[0][1]]]);
const rivX = rivPoly && Float64Array.from(rivPoly, p => p[0]), rivZ = rivPoly && Float64Array.from(rivPoly, p => p[1]);
export const riverSide = O ? () => 1 : K ? (x, z) => { let c = false; for (let n = rivX.length, i = 0, j = n - 1; i < n; j = i++) { const zi = rivZ[i], zj = rivZ[j]; if ((zi > z) === (zj > z)) continue; const xi = rivX[i], xj = rivX[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c ? 1 : -1; } : (x, z) => Math.sign(x - riverX(z));
export const riverPoints = (x, z, R) => { const o = []; if (O) return o; if (K) { for (let i = 0; i < RIV.length; i += 2) if (Math.hypot(RIV[i][0] - x, RIV[i][1] - z) < R) o.push(RIV[i]); } else for (let d = -360; d <= 360; d += 30) { const X = riverX(z + d); if (Math.hypot(X - x, d) < R) o.push([X, z + d]); } return o; };
if (K && !W) for (const r of DIRT_ROADS) for (const p of r.pts) for (let n = 0; n < 6; n++) { const d = riverDist(...p); if (d > 27) break; const gx = riverDist(p[0] + 1, p[1]) - d, gz = riverDist(p[0], p[1] + 1) - d, l = Math.hypot(gx, gz) || 1; p[0] += gx / l * (27.5 - d); p[1] += gz / l * (27.5 - d); } // the quay paths keep to the top of the bank
export const RIVER_CLEAR = K ? 32 : 70; // metres from the middle of the river in which no tank is put down
export const DECKS = K ? K.DECKS : []; // small concrete bridges (citybits.js)
export const BRIDGE = O ? { x: 1e6, z: 1e6, len: 0, w: 0 } : K ? { x: W ? W.BRIDGE_X : K.P([440, 693])[0], z: 0, len: 66, w: 19.5 } : { x: riverX(0), z: 0, len: 126, w: 19.5 }; // total width: 14 m carriageway (= main road) + 2 × 2.3 m footway + parapets
export const FORD = O ? null : K ? K.FORD : { x: riverX(272), z: 272 };
export const FORDS = K ? K.FORDS || [FORD] : [FORD, ...[-1000, 1000].map(z => ({ x: riverX(z), z }))];
// every place where a tank gets over the river: middle, direction (ux, uz) across it, half length, half width of the lane
export const CROSSINGS = O ? [] : [{ x: BRIDGE.x, z: BRIDGE.z, ux: 1, uz: 0, hl: BRIDGE.len / 2 + 6, lane: 3.5 }, ...DECKS.map(d => ({ x: d.x, z: d.z, ux: d.ux, uz: d.uz, hl: d.len / 2 + 2, lane: 2 })), ...FORDS.map(F => ({ x: F.x, z: F.z, ux: F.ux ?? 1, uz: F.uz ?? 0, hl: 24, lane: 4 }))];
for (const c of CROSSINGS) c.side = riverSide(c.x + c.ux * c.hl, c.z + c.uz * c.hl); // the bank at its far end

function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az; const l2 = dx * dx + dz * dz;
  let t = ((px - ax) * dx + (pz - az) * dz) / l2; t = Math.max(0, Math.min(1, t));
  const x = ax + dx * t - px, z = az + dz * t - pz; return Math.sqrt(x * x + z * z);
}
// every road's straight pieces, listed per 40 m square with all that come within 110 m of it: a query looks at a handful
const GC = 40, GN = Math.ceil(WORLD / GC) + 2, REACH = 110; let GRID = null;
export function near(x, z) {
  if (!GRID) { GRID = new Array(GN * GN).fill(null);
    for (const r of [...ROADS, ...DIRT_ROADS]) for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], g = v => Math.max(0, Math.min(GN - 1, Math.floor((v + HALF) / GC)));
      for (let k = g(Math.min(az, bz) - REACH); k <= g(Math.max(az, bz) + REACH); k++) for (let j = g(Math.min(ax, bx) - REACH); j <= g(Math.max(ax, bx) + REACH); j++) {
        if (distSeg((j + 0.5) * GC - HALF, (k + 0.5) * GC - HALF, ax, az, bx, bz) > REACH + GC * 0.71) continue;
        const l = GRID[k * GN + j] || (GRID[k * GN + j] = []); let e = l.find(e => e.r === r); if (!e) l.push(e = { r, s: [] }); e.s.push(ax, az, bx, bz); }
    } }
  const j = Math.floor((x + HALF) / GC), k = Math.floor((z + HALF) / GC); return (j < 0 || k < 0 || j >= GN || k >= GN ? null : GRID[k * GN + j]) || NONE;
}
const NONE = []; export function segDist(x, z, s) { let d = 1e9; for (let i = 0; i < s.length; i += 4) d = Math.min(d, distSeg(x, z, s[i], s[i + 1], s[i + 2], s[i + 3])); return d; }
// distance to the edge of the nearest road (exact up to about 100 m; further off just "far", 1e9)
export function roadDist(x, z, filterPaved = false) {
  let best = 1e9, road = null;
  for (const { r, s } of near(x, z)) { if (r.dirt || (filterPaved && r.surf < 0)) continue; const d = segDist(x, z, s) - r.w; if (d < best) { best = d; road = r; } }
  return { d: best, road };
}

// the desert: the south-east quarter; beyond the core its border wanders instead of running straight
export function desertAt(x, z) {
  if (K) return 0;
  if (x < 60 || z < -420) return 0; const k = sstep(560, 800, Math.max(Math.abs(x), Math.abs(z)));
  const w = k > 0 ? k * (fbm(x / 170 + 9, z / 170 + 2, 3) - 0.45) * 420 : 0; return sstep(280, 400, x + w) * sstep(-220, -120, z + w);
}
// second map: 1 in the built-up part (nearly flat), falling to 0 over 150 m around it; and its concrete yards
const cityT = (x, z) => { if (W || O) return 0; const C = K.CITY; let d = Math.hypot(Math.max(C.x0 - x, 0, x - C.x1), Math.max(C.z0 - z, 0, z - C.z1)); for (const q of K.DUST) { const e = Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.z0 - z, 0, z - q.z1)); if (e < d) d = e; } return sstep(150, 0, d); };
const dustT = (x, z) => { let t = 0; if (W || O) return 0; for (const q of K.DUST) t = Math.max(t, sstep(60, -20, Math.max(q.x0 - x, x - q.x1, q.z0 - z, z - q.z1) + 24 * (fbm(x / 40 + 3, z / 40, 2) - 0.5))); return t; }; // how dusty: the outer quarters
const LOTS = K ? K.LOTS.map(l => [...K.P([l[0], l[1]]), ...K.P([l[2], l[3]])]) : [];
const inLot = (x, z) => LOTS.some(l => x > l[0] && x < l[2] && z > l[1] && z < l[3]);
// ---- the third map: still water, fields and woods ----
function inLake(x, z) { return lakeDist(x, z) < 0; }
export function fieldAt(x, z) { for (const f of W.FIELDS) { const dx = x - f[0], dz = z - f[1], c = Math.cos(f[4]), s = Math.sin(f[4]); if (Math.abs(dx * c + dz * s) < f[2] && Math.abs(dz * c - dx * s) < f[3]) return f; } return null; }
// how thickly wooded: 0 open .. 1 forest. Forest in the north and the far west, copses and shelter belts among the fields
export function woodAt(x, z) {
  const n = fbm(x / 120 + 5, z / 120, 3) - 0.47, big = Math.max(sstep(-330, -470, z), sstep(-640, -740, x), sstep(690, 800, x), sstep(740, 860, z)) * 0.42;
  let t = sstep(0.06, 0.15, n + big - 0.02); for (const [a, b, r] of W.OPEN) t *= sstep(r * 0.8, r * 1.25, Math.hypot(x - a, z - b)); return t;
}
// ---- the fourth map: desert ----
// a wide swelling plain, dry valleys cut into it, fields of dunes with a steep side to the south-east, table mountains with a flat top; the sum is
// smooth enough for the 8 m grid. dunesAt: 0 .. 1, how much of a dune field a place lies in
const dunesAt = (x, z) => sstep(0.5, 0.58, fbm(x / 640 + 20, z / 640 + 3, 2) / 0.75);
const desertHeight = (x, z) => {
  let h = 24 + (fbm(x / 820 + 3.1, z / 820 - 7.3, 4) - 0.47) * 74 + (fbm(x / 85 + 9, z / 85, 2) - 0.37) * 3.4;
  const R = Math.sqrt(x * x + z * z); h += 26 * sstep(250, 1900, R); // a shallow basin of 4 km: from its rim one looks across all of it
  h -= 6.5 * sstep(0.035, 0.004, Math.abs(fbm(x / 1150 + 50, z / 1150 + 8, 3) - 0.44));
  if (h < 6) h = 6 + (h - 6) * 0.2;
  const d = dunesAt(x, z) * (0.45 + 0.55 * sstep(500, 1500, R)); if (d > 0) { const u = (x * 0.8 + z * 0.6) / 165 + 1.5 * fbm(x / 330, z / 330 + 60, 3), f = u - Math.floor(u), a = f < 0.68 ? f / 0.68 : (1 - f) / 0.32; h += d * (3.2 + 9 * fbm(x / 260 + 12, z / 260, 2)) * a * a * (3 - 2 * a); }
  let e = 0; for (const [cx, cz, r, H] of MASSIFS) { const D = Math.hypot(x - cx, z - cz); if (D > r * 1.75) continue; const q = D + (fbm(x / 130 + cx, z / 130, 4) - 0.47) * r * 1.3; e = Math.max(e, H * (0.4 * sstep(r * 1.15, r * 0.72, q) + 0.6 * sstep(r * 0.74, r * 0.56, q)) + H * 0.12 * (fbm(x / 60, z / 60 + cx, 3) - 0.45) * sstep(r * 0.8, r * 0.5, q)); }
  const E = Math.max(Math.abs(x), Math.abs(z)), m = sstep(HALF - 420, HALF - 60, E + (fbm(x / 210, z / 210 + 30, 3) - 0.45) * 190); if (m > 0) e = Math.max(e, m * (55 + 170 * fbm(x / 260 + 4, z / 260, 4)));
  return h + e;
};
function rawHeight(x, z) {
  if (O) return desertHeight(x, z);
  const macro = (fbm(x / 220 + 3.1, z / 220 - 7.3, 4) - 0.5) * 34;
  const detail = (fbm(x / 35, z / 35, 3) - 0.5) * 3.5;
  let h = macro + detail + 6;
  if (h < 1.5) h = 1.5 + (h - 1.5) * 0.15; // no stray lakes: only the river holds water
  const wd = desertAt(x, z); let dune = 0;
  if (wd > 0) { const s = Math.sin(x / 23 + 2.5 * fbm(x / 90, z / 90, 3)) * 0.5 + 0.5; dune = wd * s * s * 7; h += dune; }
  const e = Math.max(Math.abs(x), Math.abs(z));
  const m = sstep(EDGE0, EDGE1, e), [mm, mh] = massif(x, z);
  if (m > 0 || mm > 0) { // mountains; paved roads run up a valley / pass instead of climbing straight over the ridges
    let rv = 0;
    for (const { r, s } of near(x, z)) {
      if (r.dirt || r.surf < 0) continue; const d = segDist(x, z, s);
      rv = Math.max(rv, sstep(95, r.w + 6, d));
    }
    const rk = fbm(x / 110, z / 110, 5);
    h += (m * (W ? 60 + rk * 260 : 40 + rk * 150) + mh * (0.45 + rk * 1.1)) * (1 - 0.88 * rv);
  }
  if (K) { const t = cityT(x, z); if (t > 0) h = lerp(h, 3 + macro * 0.09 + detail * 0.28, t); }
  for (const a of AREAS) {
    if (a.soft) break; if (W) h = lerp(h, a.h + macro * 0.12 + detail * 0.3, sstep(a.r * (a.hill ? 3.4 : 1.7), a.r * 0.8, Math.hypot(x - a.x, z - a.z)));
    const d = Math.hypot(x - a.x, z - a.z);
    const t = sstep(a.r, a.r * 0.7, d);
    if (t > 0) { h = lerp(h, a.h + detail * 0.1, t); dune *= 1 - t; }
  }
  // roads smooth the ground under them. Where two roads meet, the strongest influence applies once (applying
  // each road in turn took the small-scale relief off twice and left a hump or dip up to ~1.6 m at junctions)
  let tp = 0, tc = 0;
  for (const { r, s } of near(x, z)) {
    const d = segDist(x, z, s);
    const t = sstep(r.w * 2.2, r.w * 0.9, d);
    if (r.surf < 0) tc = Math.max(tc, t); else tp = Math.max(tp, t);
  }
  if (tp > 0) h -= (detail * 0.92 + dune * 0.85) * tp;
  if (tc > 0) h = lerp(h, 2 + detail * 0.2, tc);
  if (K) { // the winding river: steeper banks; a dry sandbank under the big bridge; level ground at the small bridges' ends
    const d = riverDist(x, z);
    if (W && d < 125) { h = lerp(h, Math.min(h, 2.3 + detail * 0.25), sstep(125, 30, d)); h = lerp(h, 3, sstep(70, 34, Math.abs(x - BRIDGE.x)) * sstep(30, 12, Math.abs(z))); }
    if (d > 60) return h;
    for (const q of DECKS) { const a = Math.abs((x - q.x) * q.ux + (z - q.z) * q.uz), b = Math.abs((x - q.x) * q.uz - (z - q.z) * q.ux); const t = sstep(q.len / 2 + 16, q.len / 2 + 2, a) * sstep(q.w / 2 + 12, q.w / 2 + 2, b); if (t > 0) h = lerp(h, K.DECK_Y - 0.12, t); }
    const t = sstep(26, 6, d); if (t <= 0) return h;
    let f = 0; for (const F of FORDS) f = Math.max(f, Math.hypot(x - F.x, z - F.z) < 60 ? sstep(24, 10, Math.abs((x - F.x) * F.uz - (z - F.z) * F.ux)) : 0); const sb = W ? 0 : Math.hypot((x - BRIDGE.x), 0) < 60 ? sstep(46, 30, Math.abs(z)) : 0;
    if (W) { const s = lineDist(x, z) > 26 || !inLake(x, z) ? sstep(26, 6, d) : 1, q = lakeDist(x, z); if (q < 0 && lineDist(x, z) > 20) return lerp(h, -4.4, sstep(2, -46, q) * 0.72 + sstep(4, -6, q) * 0.28); return lerp(h, lerp(-4.2, -1.75, f) + d * 0.02, s); }
    return lerp(h, lerp(lerp(-4.2, -1.75, f), -0.55, sb) + d * 0.02, t);
  }
  const dx = Math.abs(x - riverX(z));
  const tr = sstep(58, 13, dx);
  if (tr > 0) {
    let ford = 0; for (const F of FORDS) ford = Math.max(ford, sstep(34, 18, Math.abs(z - F.z)));
    const bed = lerp(-4.4, -1.75, ford) + dx * 0.02;
    h = lerp(h, bed, tr);
  }
  return h;
}

// open ground beyond the core with no road, settlement or river bank near it
const plain = (x, z) => {
  if (O) return Math.max(Math.abs(x), Math.abs(z)) > 1700;
  if (Math.max(Math.abs(x), Math.abs(z)) < (K ? 1010 : 808) || riverDist(x, z) < 70) return false;
  for (const a of AREAS) if (Math.hypot(x - a.x, z - a.z) < a.r + 8) return false;
  for (const { r, s } of near(x, z)) if (segDist(x, z, s) < r.w * 2.3 + 8) return false;
  return true;
};
// the third map's ground from above: dry autumn grass, dark forest floor, golden wheat, brown furrows, snow on the heights.
// rows: which way a field was worked, times how deep its furrows are (gfx.js draws them)
function wildTint(c, k, x, z, y, q, f, rows) {
  const dry = fbm(x / 60 + 21, z / 60, 3), wd = woodAt(x, z), o = k * 3; let t = [1.2 + dry * 0.8, 0.84 + dry * 0.2, 0.56];
  if (!f || f > 4) t = t.map((v, i) => v * lerp(1, [0.7, 0.62, 0.66][i], wd)); // needles and moss under the trees
  else { const F = fieldAt(x, z); t = [0, [2.9, 1.72, 0.9], [1, 1, 1], [2.3, 1.5, 0.95], [1.02, 1.02, 0.55]][f].map(v => v * (0.94 + dry * 0.12)); if (F) { const a = [0, 0.35, 1, 0.55, 0.12][f]; rows[k * 2] = Math.cos(F[4]) * a; rows[k * 2 + 1] = Math.sin(F[4]) * a; } }
  for (let i = 0; i < 3; i++) c[o + i] *= q[0] * t[i] + (1 - q[0]) * (q[3] > 0.3 ? 0.95 : 0.9);
  const s = sstep(74, 104, y + (fbm(x / 26, z / 26, 3) - 0.5) * 46); if (s > 0) for (let i = 0; i < 3; i++) c[o + i] = lerp(c[o + i], [2.35, 2.45, 2.6][i], s);
}
// the desert's colours: ochre sand on the dunes, pale gravel on the plains, reddish weathered rock with its layers
function sandTint(c, k, x, z, y, q) {
  const a = fbm(x / 210 + 5, z / 210, 3), b = fbm(x / 28, z / 28 + 9, 2), d = dunesAt(x, z), o = k * 3, r = q[3], L = 0.9 + 0.16 * Math.sin(y * 0.55 + a * 5);
  const S = [lerp(1.12, 1.34, d) + a * 0.12, lerp(1.0, 1.08, d) + a * 0.1, lerp(0.86, 0.78, d) + a * 0.05], v = 0.9 + b * 0.26; for (let i = 0; i < 3; i++) c[o + i] *= (1 - r) * S[i] * v + r * [1.62, 1.16, 0.82][i] * L;
}
export class Terrain {
  constructor() {
    this.h = new Float32Array(N * N);
    this.s = new Uint8Array(N * N); if (W) this.f = new Uint8Array(N * N); // what grows on a field (map_danau.js), 5: forest floor
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      // the plain country outside the old 1.6 km core is computed every 8 m and interpolated (a third of the time)
      const x = -HALF + i * CELL, z = -HALF + j * CELL;
      if ((i | j) & 1 && plain(x, z)) { this.h[j * N + i] = NaN; continue; }
      this.h[j * N + i] = rawHeight(x, z);
    }
    { const h = this.h, at = (i, j) => { const v = h[j * N + i]; return v === v ? v : rawHeight(-HALF + i * CELL, -HALF + j * CELL); };
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (h[k] === h[k]) continue; const a = i & 1, b = j & 1;
        h[k] = a && b ? (at(i - 1, j - 1) + at(i + 1, j - 1) + at(i - 1, j + 1) + at(i + 1, j + 1)) / 4 : a ? (at(i - 1, j) + at(i + 1, j)) / 2 : (at(i, j - 1) + at(i, j + 1)) / 2; } }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -HALF + i * CELL, z = -HALF + j * CELL, k = j * N + i;
      const h = this.h[k];
      const sl = this.slopeIdx(i, j);
      let s = 0;
      const rd = roadDist(x, z, true).d;
      const dx = riverDist(x, z);
      const desert = desertAt(x, z);
      const mount = Math.max(sstep(EDGE0, EDGE1, Math.max(Math.abs(x), Math.abs(z))), massif(x, z)[0]);
      if (O) s = sl > 0.52 ? 4 : 2;
      else if (h < WATER_Y + 0.15) s = 6;
      else if (rd < 0) s = PAVED_TO_DIRT.some(p => Math.hypot(x - p[0], z - p[1]) < 9) ? 7 : 1;
      else if (dirtDist(x, z) < 0.4) s = 7;
      else if (AREAS.some(a => a.surf === 5 && Math.hypot(x - a.x, z - a.z) < a.r * 0.78)) s = 5;
      else if (W) { const F = dx > 33 && rd > 2 && dirtDist(x, z) > 2.4 ? fieldAt(x, z) : null, k = F ? F[5] : woodAt(x, z) > 0.5 ? 5 : 0; this.f[j * N + i] = k; s = k === 2 ? 9 : k && k < 5 ? 0 : dx < 28 && h < 1 ? (fbm(x / 40 + 7, z / 40, 2) > 0.5 ? 2 : 3) : sl > 0.62 || mount > 0.6 ? 4 : 0; }
      else if (K) s = inLot(x, z) ? 5 : dx < 27 && h < 1.9 ? 2 : mount > 0.45 || sl > 0.6 ? 4 : fbm(x / 34 + 40, z / 34, 3) > 0.62 ? 3 : dustT(x, z) > 0.35 + 0.5 * fbm(x / 13, z / 13, 2) ? 2 : 0;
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
    const Z = this.zone; if (Z && x > Z.x0 && x < Z.x1 && z > Z.z0 && z < Z.z1) return Z.f ? Z.y + Z.f(x, z) : Z.y; // a dedicated test map (flat ground away from the main map)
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
    const Z = this.zone; if (Z && x > Z.x0 && x < Z.x1 && z > Z.z0 && z < Z.z1) return Z.surf || 0;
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
    const splat = new Float32Array(n * n * 4), paved = new Float32Array(n * n), rows = W ? new Float32Array(n * n * 2) : null;
    // per-surface: splat channel (grass / soil / paved / rock), tint, concrete flag
    const SPL = [[0, [1, 1, 1], 0], [2, [1, 1, 1], 0], [1, [1.32, 1.18, 0.98], 0], [1, [0.62, 0.52, 0.42], 0], [3, [1, 1, 1], 0], [2, [1, 1, 1], 1], [1, [0.5, 0.45, 0.38], 0], [2, [0.92, 0.8, 0.66], 0], [0, [1, 1, 1], 0], [1, [0.86, 0.66, 0.5], 0]];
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
      const forest = (z < -250 && x < 250 && !O) ? 0.82 : 1;
      col[k * 3] = r / cnt * nz * forest; col[k * 3 + 1] = g / cnt * nz * (forest < 1 ? 0.92 : 1); col[k * 3 + 2] = b / cnt * nz * forest;
      if (O) sandTint(col, k, x, z, pos[k * 3 + 1], w.map(v => v / cnt)); else if (W) wildTint(col, k, x, z, pos[k * 3 + 1], w.map(v => v / cnt), this.f[gk], rows);
      else if (K) { const q = w.map(v => v / cnt), dry = fbm(x / 70 + 21, z / 70, 3); col[k * 3] *= q[0] * (0.74 + dry * 0.24) + q[1] * 0.68 + q[2] * 0.57 + q[3] * 0.8; col[k * 3 + 1] *= q[0] * (0.56 + dry * 0.12) + q[1] * 0.66 + q[2] * 0.62 + q[3] * 0.8; col[k * 3 + 2] *= q[0] * 0.56 + q[1] * 0.66 + q[2] * 0.78 + q[3] * 0.8; } // a neglected, dry town
      for (let c = 0; c < 4; c++) splat[k * 4 + c] = w[c] / cnt;
      paved[k] = pc ? pv / pc : 0;
      uv[k * 2] = x / 6; uv[k * 2 + 1] = z / 6;
    }
    // normals once for the whole grid (seamless between tiles)
    const full = new THREE.BufferGeometry(); full.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    { const all = new Uint32Array((n - 1) * (n - 1) * 6); let q = 0;
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; all[q++] = a; all[q++] = c; all[q++] = b; all[q++] = b; all[q++] = c; all[q++] = d; }
      full.setIndex(new THREE.BufferAttribute(all, 1)); full.computeVertexNormals(); }
    const nor = full.attributes.normal.array;
    // square tiles with their own vertices: three.js frustum-culls each one, and all of them use the same small index
    // buffer (16 bit), which together with byte / short attributes keeps the 3.2 km map's memory down
    const TS = Math.round(64 / step), B = 16 / CELL / step, V = TS + 1, idx = new Uint16Array(TS * TS * 6);
    { let q = 0; for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) { const a = j * V + i, b = a + 1, c = a + V, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; } }
    // far tiles of plain country: one quad per 16 m, only the tile's border keeps every vertex (no cracks to its neighbours)
    const far = []; if (B > 1) for (let j = 0; j < TS; j += B) for (let i = 0; i < TS; i += B) {
      const at = (a, b) => (j + b) * V + i + a, W = i === 0, E = i + B === TS, N0 = j === 0, S0 = j + B === TS;
      if (!(W || E || N0 || S0)) { far.push(at(0, 0), at(0, B), at(B, 0), at(B, 0), at(0, B), at(B, B)); continue; }
      const ring = []; for (let k = 0; k < B; k++) if (!k || W) ring.push(at(0, k)); for (let k = 0; k < B; k++) if (!k || S0) ring.push(at(k, B));
      for (let k = B; k > 0; k--) if (k === B || E) ring.push(at(B, k)); for (let k = B; k > 0; k--) if (k === B || N0) ring.push(at(k, 0));
      const c = at(B / 2, B / 2); for (let k = 0; k < ring.length; k++) far.push(c, ring[k], ring[(k + 1) % ring.length]);
    }
    const farIndex = new THREE.BufferAttribute(new Uint16Array(far), 1);
    const index = new THREE.BufferAttribute(idx, 1), v = new THREE.Vector3();
    const mat = terrainMaterial(texQ, !!W), group = new THREE.Group(); group.name = 'terrain'; group.material = mat;
    for (let tj = 0; tj < n - 1; tj += TS) for (let ti = 0; ti < n - 1; ti += TS) {
      const P = new Float32Array(V * V * 3), M = new Int16Array(V * V * 4), C = new Float32Array(V * V * 3), U = new Float32Array(V * V * 2), W = new Uint8Array(V * V * 4), D = new Float32Array(V * V), RW = rows && new Float32Array(V * V * 2), bb = new THREE.Box3();
      for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
        const k = Math.min(n - 1, tj + j) * n + Math.min(n - 1, ti + i), o = j * V + i;
        for (let c = 0; c < 3; c++) { P[o * 3 + c] = pos[k * 3 + c]; M[o * 4 + c] = Math.round(nor[k * 3 + c] * 32767); C[o * 3 + c] = col[k * 3 + c]; }
        for (let c = 0; c < 4; c++) W[o * 4 + c] = Math.round(splat[k * 4 + c] * 255);
        U[o * 2] = uv[k * 2]; U[o * 2 + 1] = uv[k * 2 + 1]; D[o] = paved[k]; if (RW) { RW[o * 2] = rows[k * 2]; RW[o * 2 + 1] = rows[k * 2 + 1]; } bb.expandByPoint(v.set(P[o * 3], P[o * 3 + 1], P[o * 3 + 2]));
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('splat', new THREE.BufferAttribute(W, 4, true)); g.setAttribute('paved', new THREE.BufferAttribute(D, 1)); if (RW) g.setAttribute('row', new THREE.BufferAttribute(RW, 2));
      g.setIndex(index); g.boundingBox = bb; g.boundingSphere = bb.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'terrainTile'; m.matrixAutoUpdate = false; group.add(m);
      // roads, streets, paved lots and the river lie exactly on the fine mesh: those tiles always keep it
      let plainT = B > 1; for (let j = tj * step; plainT && j <= Math.min(N - 1, (tj + TS) * step); j++) for (let i = ti * step; i <= Math.min(N - 1, (ti + TS) * step); i++) { const s = this.s[j * N + i]; if (s === 1 || s === 5 || s === 6 || s === 7) { plainT = false; break; } }
      if (plainT) { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(farIndex); q.boundingBox = bb; q.boundingSphere = g.boundingSphere; m.userData.lod = [g, q]; }
    }
    return group;
  }
}

// plain tiles more than 450 m from the camera switch to the coarse mesh; and the ground is drawn after everything that
// stands on it, near tiles first (renderOrder), so the pixels behind tanks, houses and hills are not shaded for nothing
export function terrainLod(group, cam, far = 450) {
  for (const m of group.children) { const L = m.userData.lod, b = m.geometry.boundingBox, dx = Math.max(b.min.x - cam.x, 0, cam.x - b.max.x), dz = Math.max(b.min.z - cam.z, 0, cam.z - b.max.z), d2 = dx * dx + dz * dz; m.renderOrder = 1 + Math.sqrt(d2) * 1e-4; if (!L) continue; const g = L[d2 > far * far ? 1 : 0]; if (m.geometry !== g) m.geometry = g; }
}
export function makeWater() {
  const geo = new THREE.PlaneGeometry(WORLD, WORLD, 1, 1); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, waterMaterial(WORLD, N)); m.position.y = WATER_Y; m.name = 'water';
  return m;
}
