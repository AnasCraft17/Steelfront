// The commander's hatch: he goes down into the turret and pulls its lid shut, or opens it and stands up (Tank.cmdIn = wanted,
// Tank.cmdF 0 = out .. 1 = in and closed). Standing outside he sees further: Game.updateSpotting
import * as THREE from 'three';
export const LID_OPEN = 1.83, IN_T = 2.3; // (rad) thrown back; (s) all the way
export const NEAR0 = 120, CMD_NEAR = 330, FAR0 = 2000, CMD_FAR = 3000; // (m) enemies noticed without a line of sight / at the most: usual, and with him outside
const ramp = (f, a, b) => { const u = Math.min(1, Math.max(0, (f - a) / (b - a))); return u * u * (3 - 2 * u); };
// first his hands find the rim and the lid's handle, then the lid comes over and he goes down just as far as it leaves room and his arm still reaches
const DOWN = [[1.83, 0.12], [1.57, 0.18], [0.785, 0.36], [0.35, 0.53], [0, 0.7]];
export const lidOpen = f => LID_OPEN * (1 - ramp(f, 0.24, 1)), grasp = f => ramp(f, 0.02, 0.22);
export function sinkAt(f) { const a = lidOpen(f); let i = 1; while (i < DOWN.length - 1 && a < DOWN[i][0]) i++; const [a0, s0] = DOWN[i - 1], [a1, s1] = DOWN[i]; return (s0 + (s1 - s0) * (a0 - a) / (a0 - a1)) * ramp(f, 0.06, 0.24); } // (m) how far he is down
export const HANDLE = 0.4; // where the inside handle is: lid radii beyond its middle
// a round hole through everything between two heights: the pieces of each triangle outside the shaft are kept
export function cutWell(geo, cx, cz, r, y0, y1, n = 24) {
  const R = r * Math.cos(Math.PI / n); return cutPrism(geo, Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [c, s, R + cx * c + cz * s]; }), y0, y1);
}
// the same for any upright shaft: E = its walls [nx, nz, distance]
export function cutPrism(geo, E, y0, y1) {
  const A = Object.entries(geo.attributes), P = geo.attributes.position, I = geo.index, cnt = I ? I.count : P.count, out = A.map(() => []);
  const size = A.map(([, a]) => a.itemSize), corner = i => A.map(([, a]) => { const v = []; for (let k = 0; k < a.itemSize; k++) v.push(a.array[i * a.itemSize + k]); return v; }), ip = A.findIndex(([k]) => k === 'position'), mix = (a, b, u) => a.map((v, i) => v.map((w, k) => w + (b[i][k] - w) * u));
  const put = poly => { for (let i = 1; i + 1 < poly.length; i++) for (const c of [poly[0], poly[i], poly[i + 1]]) c.forEach((v, k) => out[k].push(...v)); };
  for (let i = 0; i < cnt; i += 3) {
    let T = [0, 1, 2].map(j => corner(I ? I.getX(i + j) : i + j)); const ys = T.map(c => c[ip][1]), D = ([x, , z], [a, b, c]) => x * a + z * b - c;
    if (Math.max(...ys) < y0 || Math.min(...ys) > y1 || E.some(e => T.every(c => D(c[ip], e) >= 0))) { put(T); continue; }
    for (const e of E) { const ins = [], ext = []; for (let k = 0; k < T.length; k++) { const a = T[k], b = T[(k + 1) % T.length], da = D(a[ip], e), db = D(b[ip], e); (da > 0 ? ext : ins).push(a); if (da > 0 !== db > 0) { const m = mix(a, b, da / (da - db)); ins.push(m); ext.push(m); } } if (ext.length > 2) put(ext); T = ins; if (T.length < 3) break; }
  }
  const g = new THREE.BufferGeometry(); A.forEach(([k, a], i) => g.setAttribute(k, new THREE.BufferAttribute(new a.array.constructor(out[i]), size[i], a.normalized))); return g;
}
// what is seen down the hatch: the light grey walls of the fighting compartment, darker further down, his seat, a radio set, a step
// bare: without the furniture, for a man who stands in it
export function wellGeo(x, y, z, r, depth, bare = false) {
  const P = [], N = [], C = [], shade = v => Math.max(0.1, 0.85 - 0.75 * Math.min(1, (y - v) / 0.75)), add = (g, c, flip) => { const q = g.index ? g.toNonIndexed() : g, a = q.attributes.position.array, b = q.attributes.normal.array;
    for (let i = 0; i < a.length; i += 9) for (const j of flip ? [0, 6, 3] : [0, 3, 6]) { const v = a[i + j + 1], s = shade(v); P.push(a[i + j] + x, v, a[i + j + 2] + z); for (let k = 0; k < 3; k++) N.push(flip ? -b[i + j + k] : b[i + j + k]); C.push(c[0] * s, c[1] * s, c[2] * s); } };
  const L = (pts, c, flip, dx = 0, dz = 0) => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(Math.max(1e-4, a), y + b)), 24); g.translate(dx, 0, dz); add(g, c, flip); }, B = (w, h, l, a, b, c, col) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(a, y + b, c); add(g, col); };
  const W = [0.4, 0.4, 0.35], D = [0.05, 0.05, 0.045], S = [0.16, 0.09, 0.05], d = -depth, R = r + 0.07, k = Math.min(1, depth / 0.5);
  L([[R, d], [R, d * 0.75], [R, d * 0.5], [R, d * 0.25], [R, Math.max(d * 0.2, -0.06)], [r, Math.max(d * 0.15, -0.05)], [r, 0]], W, true); L([[R, d], [0, d]], [0.2, 0.2, 0.18], false);
  if (depth > 0.2 && !bare) { L([[0.03, d], [0.03, d + 0.17 * k], [0.15, d + 0.18 * k], [0.16, d + 0.22 * k], [0.14, d + 0.24 * k], [0, d + 0.235 * k]], S, false, 0, -0.06); B(0.24, 0.2 * k, 0.04, 0, d + 0.36 * k, -R + 0.05, S); // seat and its back
    B(0.2, 0.16 * k, 0.09, -R + 0.13, d + 0.5 * k, 0.14, [0.1, 0.12, 0.09]); B(0.05, 0.03, 0.01, -R + 0.13, d + 0.52 * k, 0.09, [0.5, 0.42, 0.2]); B(0.18, 0.025, 0.05, 0.05, d + 0.34 * k, R - 0.04, D); B(0.03, 0.4 * k, 0.03, R - 0.05, d + 0.45 * k, -0.08, D); }
  const g = new THREE.BufferGeometry(); for (const [n, v] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(n, new THREE.Float32BufferAttribute(v, 3)); return g;
}
// the lid, closed, its hinge at the origin and its middle a hinge arm in front of it; r = radius, k = scale of the model
export function lidGeo(r, k, paint, inner) {
  const P = [], N = [], C = [], add = (g, c) => { const q = g.index ? g.toNonIndexed() : g; P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) C.push(...c); }, a = r + 0.045;
  const disc = (pts, c) => { const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(1e-4, x), y)), 26); g.translate(0, 0, a); add(g, c); }, bar = (w, h, l, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(x, y, z); add(g, c); };
  disc([[0, 0], [r, 0], [r, 0.028], [r * 0.93, 0.042], [r * 0.6, 0.05], [0, 0.052]], paint);
  disc([[0, -0.024], [r * 0.8, -0.024], [r * 0.86, 0.001]], inner); // padded inside
  for (const s of [1, -1]) { bar(0.05, 0.03, 0.2, s * 0.07, 0.03, 0.08, paint); bar(0.014, 0.05, 0.014, s * 0.07, 0.07, a + 0.02, inner); }
  bar(0.154, 0.014, 0.014, 0, 0.095, a + 0.02, inner); bar(0.13, 0.014, 0.014, 0, -0.05, a + r * HANDLE, inner); for (const s of [1, -1]) bar(0.014, 0.03, 0.014, s * 0.06, -0.035, a + r * HANDLE, inner); // handles outside and inside
  const g = new THREE.BufferGeometry(); for (const [n, v] of [['position', P.map(q => q * k)], ['normal', N], ['color', C]]) g.setAttribute(n, new THREE.Float32BufferAttribute(v, 3)); g.computeBoundingBox(); return g;
}
// the stock M1's own lid is part of its turret: cut out there, and the moving one takes its place (model units)
export function cutLid(parts, prof, cup) {
  const T = parts.turret; if (!T) return; let col = null; const [cx, cy, cz] = cup;
  for (const q of T.geos) { const P = q.geo.attributes.position, keep = []; if (q.geo.index) continue;
    for (let i = 0; i < P.count; i += 3) { const v = [0, 1, 2].map(j => [P.getX(i + j) - cx, P.getY(i + j) - cy, P.getZ(i + j) - cz]);
      const lid = v.every(([x, y, z]) => Math.abs(x) < 0.31 && y > 0.135 && y < 0.8 && z < -0.04 && z > -0.46), box = v.every(([x, y]) => Math.abs(x) < 0.105 && y < 0.18);
      if (!lid || box) keep.push(i, i + 1, i + 2); else { const C = q.geo.attributes.color, c = [C.getX(i), C.getY(i), C.getZ(i)]; if (!col || c[0] > col[0]) col = c; } }
    if (keep.length === P.count) continue; const g = new THREE.BufferGeometry();
    for (const [n, a] of Object.entries(q.geo.attributes)) { const s = a.itemSize, o = new a.array.constructor(keep.length * s); keep.forEach((k, i) => { for (let j = 0; j < s; j++) o[i * s + j] = a.array[k * s + j]; }); g.setAttribute(n, new THREE.BufferAttribute(o, s, a.normalized)); }
    g.computeBoundingBox(); q.geo = g; }
  for (const q of T.geos) if (!q.geo.index) { q.geo = cutWell(q.geo, cx, cz, 0.3, cy - 0.54, cy + 0.125); q.geo.computeBoundingBox(); }
  T.geos.push({ geo: wellGeo(cx, cy + 0.12, cz, 0.3, 0.64), mat: T.geos[0].mat, mi: T.geos[0].mi });
  if (!col) return; parts.lid = { geos: [{ geo: lidGeo(0.29, 1, col, [0.05, 0.048, 0.042]), mat: T.geos[0].mat, mi: 0 }] }; prof.lid = { p: new THREE.Vector3(cx, cy + 0.13, cz - 0.335), r: 0.29 };
}
export function setupHatch(t, mk) { // (mk: Tank's part maker)
  const L = t.M.lid, q = t.M.crewAt && t.M.crewAt.commander; t.lid = null; t.cmdIn = !!(L && L.shut); t.cmdF = t.cmdIn ? 1 : 0; if (!L || !t.model.parts.lid) return;
  const g = t.lid = new THREE.Group(); g.position.copy(L.p); t.frames[q.part].add(g); mk('lid', g); g.rotation.x = -lidOpen(t.cmdF);
}
export const cmdAlive = t => !!(t.alive && t.modules.commander && t.modules.commander.hp > 0);
export const cmdOut = t => !!((t.lid ? t.cmdF < 0.3 : openTop(t)) && cmdAlive(t)); // (no roof over him: he always sees out)
const openTop = t => { const q = t.M.crewAt && t.M.crewAt.commander; return !!(q && q.open); };
export function stepHatch(t, dt) {
  if (!t.lid || !cmdAlive(t)) return; const w = t.cmdIn ? 1 : 0, f = t.cmdF; if (f === w) return;
  t.cmdF = Math.min(1, Math.max(0, f + Math.sign(w - f) * dt / IN_T)); if ((f - w) * (t.cmdF - w) < 0) t.cmdF = w; t.lid.rotation.x = -lidOpen(t.cmdF);
}
