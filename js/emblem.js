// The studio's emblem on every vehicle: a small relief on a flat, free place on its left and right, in the paint of that wall. The places are
// looked for on the finished model: turret walls first, on open gun carriages the hull or the cab.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { depth, findPort, GRID } from './breech.js';
import { PAINT } from './design.js';

const S = 0.92, L = { a: 2, b: 1, d: 0, s: 1, c: 0 }, R = { a: 2, b: 1, d: 0, s: -1, c: 0 }, REAR = { a: 0, b: 1, d: 2, s: -1, c: 0 }, FRONT = { a: 0, b: 1, d: 2, s: 1, c: 0 };
// half its width and how uneven the place may be (metres): clear of the welds and joints first, then rounded walls
const SIZES = [[0.16, 0.006], [0.13, 0.006], [0.16, 0.02], [0.13, 0.02], [0.1, 0.02], [0.08, 0.02]];
const RISE = 0.026, SINK = 0.03, BEVEL = 0.006; // how far it stands out, how deep it sits in the wall, its rounded edge
const pos = P => P.geos.map(q => Float32Array.from((q.geo.index ? q.geo.toNonIndexed() : q.geo).attributes.position.array, v => v * S));
const range = (list, k) => { let a = 1e9, b = -1e9; for (const p of list) for (let i = k; i < p.length; i += 3) { if (p[i] < a) a = p[i]; if (p[i] > b) b = p[i]; } return [a, b]; };
const beltTop = p => Math.max(0, ...((p && p.stations) || []).map(q => (q.y + q.r) * S)) + 0.08; // over the wheels (metres)
const made = new WeakMap();
// -> [{ part: 'turret' | 'hull', geo }] (model units)
export function emblemPlaces(model) {
  if (made.has(model)) return made.get(model); const parts = model.parts, out = {}, res = [];
  const T = parts.turret && pos(parts.turret), H = parts.hull && pos(parts.hull), other = H ? Object.keys(parts).filter(k => /^(wheel|track|skirt|arms)/i.test(k)).flatMap(k => pos(parts[k])) : [];
  const src = { turret: T && T.length && { wall: T, all: T }, hull: H && H.length && { wall: H, all: [...H, ...other] } }; for (const k in src) if (src[k]) { const y = range(src[k].wall, 1), z = range(src[k].wall, 2); src[k].want = { x: 0, y: k === 'turret' ? y[0] + (y[1] - y[0]) * 0.55 : y[1] - 0.35, z: (z[0] + z[1]) / 2 }; }
  // (the hull: above the running gear first)
  const order = model.prof && model.prof.loadAt ? ['hull', 'turret'] : ['turret', 'hull'], low = beltTop(model.prof), place = side => { const M = {}; for (const free of [true, false]) for (const [h, tol] of SIZES) for (const k of order) { const q = src[k]; if (!q) continue; if (!M[k]) { const W = depth(q.wall, side, 0.2); M[k] = [W, q.all === q.wall ? W : depth(q.all, side, 0.2)]; } const P = findPort(q.all, q.wall, 0, q.want, { sides: [side], r: h * 1.2, tol, maps: free && k === 'hull' ? [(x, y) => y * GRID < low ? undefined : M[k][0](x, y), M[k][1]] : M[k] }); if (P) { (out[k] ||= []).push([P, h]); return true; } } return false; };
  const l = place(L), r = place(R); if (!l && !r && !place(REAR)) place(FRONT);
  for (const k in out) res.push({ part: k, geo: mergeGeometries(out[k].map(([P, h]) => relief(P, h, parts[k])), false), n: out[k].length, h: out[k].map(q => q[1]) });
  made.set(model, res); return res;
}
// the emblem's outline (the logo's own drawing, 256 px across, y down): a rounded square with four openings
let SHAPE = null;
function outline() {
  if (SHAPE) return SHAPE; const box = (o, a, b, c, d, r) => { o.moveTo(a + r[0], b); o.lineTo(c - r[1], b); if (r[1]) o.quadraticCurveTo(c - r[1] * 0.2, b + r[1] * 0.2, c, b + r[1]); o.lineTo(c, d - r[2]); if (r[2]) o.quadraticCurveTo(c - r[2] * 0.2, d - r[2] * 0.2, c - r[2], d); o.lineTo(a + r[3], d); if (r[3]) o.quadraticCurveTo(a + r[3] * 0.2, d - r[3] * 0.2, a, d - r[3]); o.lineTo(a, b + r[0]); if (r[0]) o.quadraticCurveTo(a + r[0] * 0.2, b + r[0] * 0.2, a + r[0], b); return o; };
  SHAPE = box(new THREE.Shape(), 7, 7, 249, 249, [68, 68, 68, 68]); const poly = a => new THREE.Path(a.map(q => new THREE.Vector2(q[0], q[1])));
  SHAPE.holes.push(box(new THREE.Path(), 38, 38, 112, 112, [37, 0, 0, 0]), box(new THREE.Path(), 38, 144, 112, 218, [0, 0, 0, 37]),
    poly([[144, 38], [181, 38], [193, 41], [144, 90]]), poly([[144, 166], [193, 215], [181, 218], [144, 218]]), poly([[150, 128], [215, 63], [218, 75], [218, 181], [215, 193]])); return SHAPE;
}
// cast in relief on the wall at P, in the wall's own paint; dirt gathers at its foot, its edges are worn a little lighter
function relief(P, h, part) {
  const k = 121 / h, top = P.tol + RISE, H = SINK + top, g0 = new THREE.ExtrudeGeometry(outline(), { depth: (H - BEVEL) * k, bevelEnabled: true, bevelThickness: BEVEL * k, bevelSize: BEVEL * k, bevelOffset: -BEVEL * k, bevelSegments: 2, curveSegments: 6 }), g = g0.index ? g0.toNonIndexed() : g0; g.deleteAttribute('uv');
  const n = P.n, x = new THREE.Vector3(0, 1, 0).cross(n).normalize(), y = n.clone().cross(x), p = g.attributes.position, c = wallColor(P, part), col = new Float32Array(p.count * 3);
  g.translate(-128, -128, 0); g.scale(1 / k, -1 / k, 1 / k); for (let i = 0; i < p.count; i += 3) for (const a of [p, g.attributes.normal]) { const u = [a.getX(i), a.getY(i), a.getZ(i)]; a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, ...u); } // (y turned over: so is each triangle)
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), f = z > H - BEVEL * 0.1 ? 1.03 : z > H - BEVEL * 1.1 ? 1.3 : 0.3; for (let j = 0; j < 3; j++) col[i * 3 + j] = c[j] * f; } g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, n).setPosition(P.p.clone().addScaledVector(n, -SINK))); return g.scale(1 / S, 1 / S, 1 / S);
}
// the paint of the wall there (unless the ray meets a joint or a fitting)
function wallColor(P, part) {
  const o = P.p.clone().addScaledVector(P.n, 0.1).divideScalar(S), ray = new THREE.Ray(o, P.n.clone().negate()), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(); let best = 0.4, col = null;
  for (const { geo } of part.geos) { const p = geo.attributes.position, C = geo.attributes.color, I = geo.index; if (!C) continue; for (let i = 0, n = I ? I.count : p.count; i < n; i += 3) { const v = I ? [I.getX(i), I.getX(i + 1), I.getX(i + 2)] : [i, i + 1, i + 2]; a.fromBufferAttribute(p, v[0]); b.fromBufferAttribute(p, v[1]); c.fromBufferAttribute(p, v[2]); if (!ray.intersectTriangle(a, b, c, true, q)) continue; const d = q.distanceTo(o); if (d < best) { best = d; col = [C.getX(v[0]), C.getY(v[0]), C.getZ(v[0])]; } } }
  return col && col[0] > PAINT[0] * 0.6 && col[0] < PAINT[0] * 1.5 ? col : PAINT;
}
// on a tank: one mesh for each part that carries it, of the part's own material: its camouflage, dust and burnt paint are the emblem's too
export function putEmblem(t, model) {
  t.emblems = emblemPlaces(model).map(({ part, geo }) => { let mat = null, any = null; (part === 'hull' ? t.hullMesh : t.turretMesh).traverse(o => { if (!o.isMesh) return; any = any || o.material; if (!mat && o.material.vertexColors) mat = o.material; }); mat = mat || any; const m = new THREE.Mesh(geo, mat); m.userData.extra = m.userData.emblem = true; m.receiveShadow = true; m.raycast = () => {}; (part === 'hull' ? t.body : t.turretMesh).add(m); return m; });
}
