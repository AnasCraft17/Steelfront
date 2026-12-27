// The M1 Abrams in the workshop: the game's own tank model (tools/build_mbt.mjs) stretched to a blueprint's sizes. The hull ('m1' body)
// and the turret ('m1' type) keep their real shape; the armour the shells meet are plates laid along the same outlines (sections as in
// the free shapes of builder.js), moved by the same measures. Metres; x left, y up, z forward.
import * as THREE from 'three';

const S = 0.92; // model units -> metres
let STOCK = null; // { parts } of the stock tank
export const setStock = m => { STOCK = m; };
export const hasStock = () => !!STOCK;

// a chain of straight pieces through [from, to] pairs, the end pieces going on as they are: value and slope
const chain = P => v => { let i = 0; while (i < P.length - 2 && v > P[i + 1][0]) i++; const [a, A] = P[i], [b, B] = P[i + 1]; if (v < P[0][0]) return [A + v - a, 1]; if (v > P[P.length - 1][0]) return [P[P.length - 1][1] + v - P[P.length - 1][0], 1]; const k = (B - A) / (b - a); return [A + (v - a) * k, k]; };
const odd = f => v => { const [q, k] = f(Math.abs(v)); return [v < 0 ? -q : q, k]; };

// ---- the hull. The stock one: floor 0.442, sponsons from 1.168, deck 1.523; 1.003 to each side between the tracks, 1.711 over them
export const M1_DECK = 1.5226;
export function hullMap(h, trackX, tw, runTop) {
  const yt = h.clr + h.H, k = h.H / (M1_DECK - 0.4416), ys = Math.min(yt - 0.12, Math.max(h.clr + (1.168 - 0.4416) * k, runTop + 0.05)), z = h.L / 7.4;
  return { x: odd(chain([[0, 0], [1.0028, h.W / 2], [1.711, trackX + tw / 2 + 0.1]])), y: chain([[0.4416, h.clr], [1.168, ys], [M1_DECK, yt]]), z: v => [v * z, z], tight: runTop + 0.05 > yt - 0.12 };
}
const HULL = [[4.02, [1.09, 1.12], [1.09, 1.16], [1.84, 1.195], [1.84, 1.235]], [3.12, [1.09, 0.48], [1.09, 1.195], [1.84, 1.2], [1.8, 1.398]], [1.95, [1.09, 0.48], [1.09, 1.27], [1.86, 1.27], [1.82, 1.655]], [-3.55, [1.09, 0.48], [1.09, 1.27], [1.86, 1.27], [1.82, 1.655]], [-3.86, [1.09, 0.8], [1.09, 1.27], [1.86, 1.27], [1.82, 1.655]]];
export const hullSecs = m => ({ sec: HULL.map(([z, ...p]) => ({ z: m.z(z * S)[0], p: p.map(([x, y]) => [m.x(x * S)[0], m.y(y * S)[0]]) })), ft: {} });

// ---- the turret, from its ring's axis and the deck: roof 0.612 up, 1.73 to the front, 1.25 to the back, then the bustle
const RING = 0.3864, ROOF = 2.32 * S - M1_DECK;
export const bustleOf = tu => Math.max(0.3, tu.bustle);
export function turretMap(tu) {
  const b = bustleOf(tu), z = chain([[-2.5, -tu.Lr - b], [-1.25, -tu.Lr], [0, 0], [1.73, tu.Lf]]);
  return { x: v => [v * tu.W / 3.2, tu.W / 3.2], y: v => { const [q, k] = chain([[0.05, 0.05], [ROOF, tu.H]])(v - M1_DECK); return [q, k]; }, z: v => z(v - RING) };
}
const TURRET = [[2.3, [0.42, 1.8], [0.43, 1.98], [0.42, 2.15]], [1.4, [1.66, 1.765], [1.74, 1.9], [1.6, 2.24]], [0.75, [1.66, 1.735], [1.7, 1.95], [1.52, 2.32]], [-0.95, [1.62, 1.735], [1.55, 2.03], [1.47, 2.32]], [-2.29, [1.42, 1.83], [1.36, 2.07], [1.3, 2.31]]];
export const turretSecs = m => ({ sec: TURRET.map(([z, ...p]) => ({ z: m.z(z * S)[0], p: p.map(([x, y]) => [m.x(x * S)[0], m.y(y * S)[0]]) })), ft: {} });

// ---- the stock parts, stretched. keep(triangle's corners) -> false: left out, or a map of its own for that triangle
function stretch(keys, m, keep) {
  const pos = [], nor = [], col = [], p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3();
  for (const k of keys) for (const { geo } of (STOCK.parts[k] || { geos: [] }).geos) {
    const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color, I = geo.index, cnt = I ? I.count : P.count;
    for (let i = 0; i < cnt; i += 3) {
      const v = [0, 1, 2].map(j => I ? I.getX(i + j) : i + j); v.forEach((q, j) => p[j].fromBufferAttribute(P, q).multiplyScalar(S)); const f = keep ? keep(p) : m; if (!f) continue; const u = f === true ? m : f;
      v.forEach((q, j) => { const x = u.x(p[j].x), y = u.y(p[j].y), z = u.z(p[j].z); pos.push(x[0], y[0], z[0]); n.fromBufferAttribute(N, q); n.set(n.x / x[1], n.y / y[1], n.z / z[1]).normalize(); nor.push(n.x, n.y, n.z); col.push(C.getX(q), C.getY(q), C.getZ(q)); });
    }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g;
}
const SKIRTS = [0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap(i => ['skirtL' + i, 'skirtR' + i]), ROAD = [-2.17, -1.43, -0.69, 0.05, 0.79, 1.53, 2.27];
// run: { road: the road wheels' z, y: their height, D, W } — the swing arms go to the wheels there are
export function hullSkin(m, run, skirts) {
  const c = run.D / 0.574, arm = i => ({ x: odd(v => [run.W / 2 + v - 1.0028, 1]), y: v => [run.y + (v - 0.38) * c, c], z: v => [run.road[i] + (v - ROAD[i]) * c, c] }), arms = ROAD.map((_, i) => i < run.road.length ? arm(i) : null);
  const g = [stretch(['hull'], m, p => { if (!p.every(v => Math.abs(v.x) > 0.99 && v.y < 0.62)) return true; const z = (p[0].z + p[1].z + p[2].z) / 3 - 0.17; let b = 0; ROAD.forEach((r, i) => { if (Math.abs(r - z) < Math.abs(ROAD[b] - z)) b = i; }); return arms[b]; })];
  if (skirts) g.push(stretch(SKIRTS, m)); return g;
}
// at = [the ring's z, the deck's height]; low: without the machine guns and aerials (a rocket launcher stands over the roof)
export function turretSkin(m, at, low) {
  const top = M1_DECK + ROOF + 0.2, g = stretch(['turret'], m, low ? p => !p.some(v => v.y > top) : null); g.translate(0, at[1], at[0]); return g;
}
// the gun shield round its trunnion (gX, gy, pivZ), as wide as the gun asks for
export function shieldSkin(k, x, y, z) { const f = o => v => [(v - o) * k, k]; const g = stretch(['mantlet'], { x: f(0), y: f(1.725), z: f(1.886) }); g.translate(x, y, z); return g; }
// a road wheel or an end wheel of the stock tank with another radius and width; side 1 left, -1 right
export function wheelSkin(kind, r, w, side, x, y, z) {
  const i = kind === 'road' ? 3 : kind === 'sprocket' ? 0 : 8, key = 'wheel' + (side > 0 ? 'L' : 'R') + i, c = STOCK.parts[key].pivot, kr = r / (kind === 'road' ? 0.287 : kind === 'sprocket' ? 0.262 : 0.253), kx = w / 0.56;
  const f = (o, k) => v => [(v - o * S) * k, k], g = stretch([key], { x: f(c.x, kx), y: f(c.y, kr), z: f(c.z, kr) }); g.translate(x, y, z); return g;
}
export const EXHAUST = [-0.506, 0, 0.506].map(x => [x, 1.086, -3.7]);
