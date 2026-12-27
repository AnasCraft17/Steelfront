// The studio's emblem on every vehicle: painted on a flat, free place on its left and right (assets/tex/emblem.webp). The places are looked
// for on the finished model, as large as they come: turret walls first, on open gun carriages the hull or the cab.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { depth, findPort } from './breech.js';

const S = 0.92, L = { a: 2, b: 1, d: 0, s: 1, c: 0 }, R = { a: 2, b: 1, d: 0, s: -1, c: 0 }, REAR = { a: 0, b: 1, d: 2, s: -1, c: 0 }, FRONT = { a: 0, b: 1, d: 2, s: 1, c: 0 };
const SIZES = [0.3, 0.23, 0.17, 0.12, 0.09]; // half its width (metres)
const pos = P => P.geos.map(q => Float32Array.from((q.geo.index ? q.geo.toNonIndexed() : q.geo).attributes.position.array, v => v * S));
const range = (list, k) => { let a = 1e9, b = -1e9; for (const p of list) for (let i = k; i < p.length; i += 3) { if (p[i] < a) a = p[i]; if (p[i] > b) b = p[i]; } return [a, b]; };
const made = new WeakMap();
// -> [{ part: 'turret' | 'hull', geo }] (model units)
export function emblemPlaces(model) {
  if (made.has(model)) return made.get(model); const parts = model.parts, out = {}, res = [];
  const T = parts.turret && pos(parts.turret), H = parts.hull && pos(parts.hull), other = H ? Object.keys(parts).filter(k => /^(wheel|track|skirt|arms)/i.test(k)).flatMap(k => pos(parts[k])) : [];
  const src = { turret: T && T.length && { wall: T, all: T }, hull: H && H.length && { wall: H, all: [...H, ...other] } }; for (const k in src) if (src[k]) { const y = range(src[k].wall, 1), z = range(src[k].wall, 2); src[k].want = { x: 0, y: k === 'turret' ? y[0] + (y[1] - y[0]) * 0.55 : y[1] - 0.35, z: (z[0] + z[1]) / 2 }; }
  const order = model.prof && model.prof.loadAt ? ['hull', 'turret'] : ['turret', 'hull'], place = side => { const M = {}; for (const h of SIZES) for (const k of order) { const q = src[k]; if (!q) continue; if (!M[k]) { const W = depth(q.wall, side, 0.2); M[k] = [W, q.all === q.wall ? W : depth(q.all, side, 0.2)]; } const P = findPort(q.all, q.wall, 0, q.want, { sides: [side], r: h * 1.2, tol: 0.02, maps: M[k] }); if (P) { (out[k] ||= []).push([P, h]); return true; } } return false; };
  const l = place(L), r = place(R); if (!l && !r && !place(REAR)) place(FRONT);
  for (const k in out) { const geo = mergeGeometries(out[k].map(([P, h]) => { const n = P.n, x = new THREE.Vector3(0, 1, 0).cross(n).normalize(), y = n.clone().cross(x), g = new THREE.PlaneGeometry(2 * h, 2 * h); g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, n).setPosition(P.p.clone().addScaledVector(n, P.tol + 0.006))); g.scale(1 / S, 1 / S, 1 / S); return g; }), false); res.push({ part: k, geo, n: out[k].length }); }
  made.set(model, res); return res;
}
let MAT = null, BURNT = null;
function mats() {
  if (MAT) return; const f = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); MAT = f(0xcfccc0); BURNT = f(0x2c2824);
  if (typeof window !== 'undefined' && typeof Image !== 'undefined') new THREE.TextureLoader().load('assets/tex/emblem.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; for (const m of [MAT, BURNT]) { m.map = t; m.needsUpdate = true; } });
}
// on a tank: one mesh for each part that carries it
export function putEmblem(t, model) {
  mats(); t.emblems = emblemPlaces(model).map(({ part, geo }) => { const m = new THREE.Mesh(geo, MAT); m.userData.decal = m.userData.extra = m.userData.emblem = true; m.renderOrder = 1; m.receiveShadow = true; m.raycast = () => {}; (part === 'hull' ? t.body : t.turretMesh).add(m); return m; });
}
export function emblemState(t) { if (t.emblems && t._embA !== t.alive) { t._embA = t.alive; for (const m of t.emblems) m.material = t.alive === false ? BURNT : MAT; } }
