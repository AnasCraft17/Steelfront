// The number on both sides of every vehicle: "17" in faded white, on a flat, free, painted place looked for on the finished model.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { depth, findPort, GRID } from './breech.js';
import { PAINT } from './design.js';

const S = 0.92, L = { a: 2, b: 1, d: 0, s: 1, c: 0 }, R = { a: 2, b: 1, d: 0, s: -1, c: 0 };
const pos = P => P.geos.map(({ geo }) => { const p = geo.attributes.position.array, I = geo.index && geo.index.array, n = I ? I.length : p.length / 3, o = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0, j = (I ? I[i] : i) * 3; k < 3; k++) o[i * 3 + k] = p[j + k] * S; return o; });
const range = (list, k) => { let a = 1e9, b = -1e9; for (const p of list) for (let i = k; i < p.length; i += 3) { if (p[i] < a) a = p[i]; if (p[i] > b) b = p[i]; } return [a, b]; };
const beltTop = p => Math.max(0, ...((p && p.stations) || []).map(q => (q.y + q.r) * S)) + 0.08; // over the wheels (metres)
// the paint of the wall there (unless the ray meets a joint or a fitting)
function rawColor(P, part) {
  const o = P.p.clone().addScaledVector(P.n, 0.1).divideScalar(S), ray = new THREE.Ray(o, P.n.clone().negate()), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(); let best = 0.4, col = null;
  for (const { geo } of part.geos) { const p = geo.attributes.position, C = geo.attributes.color, I = geo.index; if (!C) continue; for (let i = 0, n = I ? I.count : p.count; i < n; i += 3) { const v = I ? [I.getX(i), I.getX(i + 1), I.getX(i + 2)] : [i, i + 1, i + 2]; a.fromBufferAttribute(p, v[0]); b.fromBufferAttribute(p, v[1]); c.fromBufferAttribute(p, v[2]); if (!ray.intersectTriangle(a, b, c, true, q)) continue; const d = q.distanceTo(o); if (d < best) { best = d; col = [C.getX(v[0]), C.getY(v[0]), C.getZ(v[0])]; } } }
  return col;
}
const painted = (P, part) => { const c = rawColor(P, part); return !c || c[0] > PAINT[0] * 0.6 && c[0] < PAINT[0] * 1.5; }; // (not on glass, spare tracks or a grille)
// "17" in faded white on the largest flat, painted place of each side: the middle of a lorry's door, else the turret's wall first, else the hull's or the cab's
const NUM = [[0.34, 0.008], [0.3, 0.008], [0.26, 0.008], [0.34, 0.02], [0.3, 0.02], [0.26, 0.02], [0.22, 0.02], [0.18, 0.02], [0.14, 0.02], [0.11, 0.025]], WHITE = [0.5, 0.49, 0.44], nums = new WeakMap();
let N17 = null; const figures = () => N17 ||= [[[0.02, 0.32], [0.02, 0.2], [0.13, 0.27], [0.13, -0.5], [0.27, -0.5], [0.27, 0.5], [0.15, 0.5]], [[-0.02, 0.5], [-0.02, 0.35], [0.38, 0.35], [0.1, -0.5], [0.26, -0.5], [0.54, 0.36], [0.54, 0.5]]].map((p, i) => new THREE.Shape(p.map(q => new THREE.Vector2(q[0] + (i ? 0.02 : -0.46), q[1])))); // (a unit high)
export function numberPlaces(model) {
  if (nums.has(model)) return nums.get(model); const parts = model.parts, T = parts.turret && pos(parts.turret), H = parts.hull && pos(parts.hull), res = []; nums.set(model, res); if (model.prof && model.prof.numbered) return res; // (it carries the number of its drawing)
  const over = Object.keys(parts).filter(k => /^(wheel|track|skirt|arms)/i.test(k)).flatMap(k => pos(parts[k])), low = beltTop(model.prof), src = {}; if (T && T.length) src.turret = [T, T]; if (H && H.length) src.hull = [H, [...H, ...over]];
  const order = (model.prof && model.prof.loadAt ? ['hull', 'turret'] : ['turret', 'hull']).filter(k => src[k]);
  for (const side of [L, R]) { const M = {}, seek = () => { for (const free of [true, false]) for (const [h, tol] of NUM) for (const k of order) { if (!free && k === 'turret') continue; const [wall, all] = src[k], W = M[k] ||= [depth(wall, side, 0.2), depth(all, side, 0.2)], y = range(wall, 1), z = range(wall, 2), not = M['not' + k] ||= [];
    for (let n = 0; n < 12; n++) { const P = findPort(all, wall, 0, { x: 0, y: k === 'turret' ? y[0] + (y[1] - y[0]) * 0.5 : y[1] - 0.35, z: (z[0] + z[1]) / 2 }, { sides: [side], r: h * 0.7 - 0.02, tol, maps: [(x, y) => free && k === 'hull' && y * GRID < low || not.some(q => Math.hypot(q[0] - x * GRID, q[1] - y * GRID) < 0.12) ? undefined : W[0](x, y), W[1]] });
      if (!P) break; if (Math.abs(P.n.x) > 0.6 && painted(P, parts[k])) return [k, P, h]; not.push([P.p.z, P.p.y]); } } return null; };
    const dr = model.prof && model.prof.door, f = dr && H ? [dr.part || 'hull', { p: new THREE.Vector3(side.s * (dr.x + (side.s < 0 && dr.right || 0)), dr.y, dr.z), n: dr.n ? dr.n.clone().multiply(new THREE.Vector3(side.s, 1, 1)) : new THREE.Vector3(side.s, 0, 0), tol: 0.004 }, dr.h] : seek(); if (!f) continue; const [k, P, h] = f, g0 = mergeGeometries(figures().map(s => new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false })), false), g = g0.index ? g0.toNonIndexed() : g0; g.deleteAttribute('uv');
    const n = P.n, x = new THREE.Vector3(0, 1, 0).cross(n).normalize(), y = n.clone().cross(x), c = new Float32Array(g.attributes.position.count * 3).map((_, i) => (model.prof && model.prof.numCol || WHITE)[i % 3]), D = P.tol + 0.008; g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.computeBoundingBox(); g.translate(-(g.boundingBox.min.x + g.boundingBox.max.x) / 2, 0, 0); g.scale(h, h, D + 0.004); g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, n).setPosition(P.p.clone().addScaledVector(n, -D / 2))); res.push({ part: k, geo: g.scale(1 / S, 1 / S, 1 / S), h, side: side.s }); }
  return res;
}
// on a tank: one mesh for each part that carries it, of the part's own material: its camouflage, dust and burnt paint are the number's too
export function putNumber(t, model) {
  const put = list => list.map(({ part, geo }) => { let mat = null, any = null; (part === 'hull' ? t.hullMesh : part === 'gun' ? t.mantletMesh : t.turretMesh).traverse(o => { if (!o.isMesh) return; any = any || o.material; if (!mat && o.material.vertexColors) mat = o.material; }); mat = mat || any; const m = new THREE.Mesh(geo, mat); m.userData.extra = m.userData.number = true; m.receiveShadow = true; m.raycast = () => {}; (part === 'hull' ? t.body : part === 'gun' ? t.mantletMesh : t.turretMesh).add(m); return m; });
  t.numbers = put(numberPlaces(model)); // (Tank.applyPaint hides the number when it is switched off)
}
