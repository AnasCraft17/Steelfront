// Converts the user's M1 Abrams OBJ (tools/src/m1b) into the game's split model assets/models/m1b_glb.js.
// The model is moved into the game's model frame (x left, y up, z forward, track bottom at y≈-0.05, the hull
// centred on x = z = 0, scaled so the hull is as long as the original GLB's), split into the parts the game
// animates and destroys (hull, turret, mantlet, barrel, each road wheel / sprocket / idler per side, both
// tracks, 9 side-skirt panels per side) and saved as a GLB (one mesh per part, vertex colours from the MTL).
// Track links carry their rest centre / angle and the next link's (_LC0, _LC1) so the shader can move them
// round the belt.        usage: node tools/convert_m1b.mjs
import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import fs from 'fs';
const DIR = new URL('./src/m1b/', import.meta.url), OUT = new URL('../assets/models/m1b_glb.js', import.meta.url);
const K = 2.83, CX = 0.34, CZ = -0.96, Y0 = -0.25; // raw OBJ -> game model frame
// MTL diffuse colours (linear). The body paint ('Materiais', a saturated orange in the source) becomes a neutral
// desert tan so the game's camouflage tints and paint patterns read right.
const KD = {}; { let cur; for (const l of fs.readFileSync(new URL('m1abrams.mtl', DIR), 'utf8').split('\n')) { const w = l.trim().split(/\s+/); if (w[0] === 'newmtl') cur = w[1]; else if (w[0] === 'Kd') KD[cur] = w.slice(1).map(Number); } }
const srgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }; // THREE.Color(hex) is linear in r160 with colour management
KD['Materiais'] = srgb(0x93805a); KD['Materiais.001'] = srgb(0x5a5a55); KD['Materiais.002'] = srgb(0x2b2622); KD['Materiais.003'] = srgb(0x6b5a3e);
KD['Materiais.004'] = srgb(0x4a1a14); KD['None'] = srgb(0x55544e);
const TRK = [srgb(0x46433d), srgb(0x22201d)];

const root = new OBJLoader().parse(fs.readFileSync(new URL('m1abrams.obj', DIR), 'utf8'));
const objs = {};
root.traverse(o => {
  if (!o.isMesh || !o.geometry.attributes.position.count) return;
  const g = o.geometry.clone(); g.translate(-CX, -Y0, -CZ); g.scale(K, K, K); g.translate(0, -0.05, 0);
  const mats = Array.isArray(o.material) ? o.material : [o.material], n = g.attributes.position.count;
  const isTrack = o.name === 'Cubo.003' || o.name === 'Cubo.011_Cubo.005'; // the source paints the track links in the body colour: make them steel
  const col = new Float32Array(n * 3), mi = new Array(n / 3).fill(0);
  if (g.groups.length) for (const gr of g.groups) for (let t = gr.start / 3; t < (gr.start + gr.count) / 3; t++) mi[t] = gr.materialIndex;
  for (let t = 0; t < n / 3; t++) { const nm = mats[mi[t]].name, c = isTrack ? (nm === 'Materiais' ? TRK[0] : TRK[1]) : KD[nm] || [0.6, 0.6, 0.6]; for (let k = 0; k < 3; k++) col.set(c, (t * 3 + k) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.clearGroups();
  objs[o.name] = g;
});
const tri = (g, t) => { const P = g.attributes.position, c = new THREE.Vector3(); for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(P, t * 3 + k)); return c.divideScalar(3); };
function pick(g, test) { // triangles of g passing test(centroid, t) -> new geometry (or null)
  const keep = []; for (let t = 0; t < g.attributes.position.count / 3; t++) if (test(tri(g, t), t)) keep.push(t);
  if (!keep.length) return null;
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) { const s = a.itemSize, arr = new Float32Array(keep.length * 3 * s); keep.forEach((t, j) => arr.set(a.array.subarray(t * 3 * s, t * 3 * s + 3 * s), j * 3 * s)); out.setAttribute(name, new THREE.BufferAttribute(arr, s)); }
  return out;
}
function merge(list) { list = list.filter(Boolean); const out = new THREE.BufferGeometry();
  for (const name of Object.keys(list[0].attributes)) { const s = list[0].attributes[name].itemSize, arr = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0)); let o = 0; for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(arr, s)); }
  return out; }
// connected pieces (shared corner positions) -> arrays of triangle indices
function pieces(g) {
  const P = g.attributes.position, n = P.count / 3, par = Int32Array.from({ length: n }, (_, i) => i);
  const f = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, own = new Map();
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const i = t * 3 + k, key = `${Math.round(P.getX(i) * 2000)},${Math.round(P.getY(i) * 2000)},${Math.round(P.getZ(i) * 2000)}`; if (own.has(key)) { const a = f(own.get(key)), b = f(t); if (a !== b) par[a] = b; } else own.set(key, t); }
  const C = new Map(); for (let t = 0; t < n; t++) { const r = f(t); if (!C.has(r)) C.set(r, []); C.get(r).push(t); } return [...C.values()];
}
const parts = {};
// ---- side skirts: the source models each skirt as 4 thin boxes (x 1.82..1.90, y 0.71..1.25) joined to the
// sponson. They are rebuilt as the game's 9 panels per side with the same side profile (sloped ends), each a
// closed box, so every panel can fly off on its own; the source boxes are dropped from the hull.
const SKIRT_B = [-4.05, -3.40, -2.55, -1.70, -0.85, 0, 0.85, 1.70, 2.55, 4.0];
const isSkirt = (g, t) => { const P = g.attributes.position; for (let k = 0; k < 3; k++) { if (Math.abs(P.getX(t * 3 + k)) < 1.815 || P.getY(t * 3 + k) > 1.262) return false; } return true; };
const BOT = [[-3.81, 1.0], [-3.57, 0.73], [1.92, 0.70], [3.69, 0.83], [3.87, 1.0], [4.04, 1.15]], TOP = [[4.04, 1.15], [3.93, 1.21], [3.76, 1.23], [1.92, 1.25], [-3.81, 1.26]];
const lerpY = (pts, z) => { for (let i = 0; i + 1 < pts.length; i++) { const [za, ya] = pts[i], [zb, yb] = pts[i + 1]; if ((z - za) * (z - zb) <= 0) return ya + (yb - ya) * (z - za) / (zb - za || 1); } return pts[0][1]; };
function skirtPanel(z0, z1, sg) {
  const zs = [z0, ...BOT.map(p => p[0]).filter(z => z > z0 && z < z1), z1];
  const sh = new THREE.Shape(); sh.moveTo(z0, lerpY(BOT, z0)); for (const z of zs.slice(1)) sh.lineTo(z, lerpY(BOT, z));
  const zt = [z1, ...TOP.map(p => p[0]).filter(z => z > z0 && z < z1).sort((a, b) => b - a), z0]; for (const z of zt) sh.lineTo(z, lerpY(TOP, z));
  const e = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false, curveSegments: 1 }); // shape (z, y), extruded along +x'
  // shape x -> model z, shape y -> y, extrude z -> model x
  const P = e.attributes.position, N = e.attributes.normal;
  for (let i = 0; i < P.count; i++) { const sx = P.getX(i), sy = P.getY(i), sz = P.getZ(i); P.setXYZ(i, sg * (1.82 + sz), sy, sx); const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i); N.setXYZ(i, sg * nz, ny, nx); }
  let g = e.toNonIndexed(); g.deleteAttribute('uv');
  if (sg < 0) { const P2 = g.attributes.position, N2 = g.attributes.normal; for (let t = 0; t < P2.count; t += 3) for (const A of [P2, N2]) { for (let c = 0; c < 3; c++) { const a = A.array[(t + 1) * 3 + c]; A.array[(t + 1) * 3 + c] = A.array[(t + 2) * 3 + c]; A.array[(t + 2) * 3 + c] = a; } } }
  const col = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) col.set(KD['Materiais'], i); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
for (const sg of [1, -1]) for (let i = 0; i < SKIRT_B.length - 1; i++) {
  const z0 = Math.max(SKIRT_B[i], -3.81) + (i ? 0.008 : 0), z1 = Math.min(SKIRT_B[i + 1], 4.04) - (i < SKIRT_B.length - 2 ? 0.008 : 0);
  parts['skirt' + (sg > 0 ? 'L' : 'R') + i] = skirtPanel(z0, z1, sg);
}
parts.hull = pick(objs['Cubo'], (c, t) => !isSkirt(objs['Cubo'], t));
// ---- turret, MGs; gun = mantlet (breech end + coax) + barrel
parts.turret = merge([objs['Cubo.001'], objs['Cube.001_Cube.000'], objs['Cube.002_Cube.001']]);
parts.mantlet = pick(objs['Cilindro'], c => c.z < 2.55 || c.x < -0.2);
parts.barrel = pick(objs['Cilindro'], c => !(c.z < 2.55 || c.x < -0.2));
// ---- running gear: stations rear -> front: 0 sprocket, 1..7 road wheels, 8 idler
const road = ['Cubo.010_Cubo.029', 'Cubo.009_Cubo.028', 'Cubo.008_Cubo.027', 'Cubo.007_Cubo.026', 'Cubo.006_Cubo.025', 'Cubo.005_Cubo.024', 'Cubo.004'];
const stations = [];
const station = (s, list, isRoad) => {
  for (const side of ['L', 'R']) { const g = merge(list.map(n => pick(objs[n], c => side === 'L' ? c.x > 0 : c.x < 0))); parts['wheel' + side + s] = g; }
  const bb = new THREE.Box3().setFromBufferAttribute(parts['wheelL' + s].attributes.position);
  const r = (bb.max.y - bb.min.y) / 2; stations[s] = { z: +((bb.max.z + bb.min.z) / 2).toFixed(3), y: +((bb.max.y + bb.min.y) / 2).toFixed(3), r: isRoad ? +r.toFixed(3) : 0, rr: isRoad ? undefined : +r.toFixed(3), road: isRoad };
};
station(0, ['Cilindro.002_Cilindro.003', 'Cilindro.003_Cilindro.001'], false);
road.forEach((n, i) => station(i + 1, [n], true));
station(8, ['Cilindro.001_Cilindro.002'], false);
// ---- tracks: 87 separate links per side; order them round the belt (top run forward) and give each its own
// and the next link's centre and angle in the side view
let pitch = 0;
for (const [side, name] of [['L', 'Cubo.003'], ['R', 'Cubo.011_Cubo.005']]) {
  const g = objs[name], P = g.attributes.position, links = pieces(g);
  const L = links.map(tris => { let z = 0, y = 0, n = 0; for (const t of tris) for (let k = 0; k < 3; k++) { z += P.getZ(t * 3 + k); y += P.getY(t * 3 + k); n++; } return { tris, z: z / n, y: y / n }; });
  const cz = L.reduce((s, l) => s + l.z, 0) / L.length, cy = L.reduce((s, l) => s + l.y, 0) / L.length;
  L.sort((a, b) => Math.atan2(b.y - cy, b.z - cz) - Math.atan2(a.y - cy, a.z - cz));
  const n = L.length; let len = 0;
  for (let i = 0; i < n; i++) { const p = L[(i + n - 1) % n], q = L[(i + 1) % n]; L[i].a = Math.atan2(q.y - p.y, q.z - p.z); len += Math.hypot(q.z - L[i].z, q.y - L[i].y); }
  pitch = len / n;
  const C0 = new Float32Array(P.count * 3), C1 = new Float32Array(P.count * 3);
  L.forEach((l, i) => { const q = L[(i + 1) % n]; let da = q.a - l.a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (const t of l.tris) for (let k = 0; k < 3; k++) { C0.set([l.z, l.y, l.a], (t * 3 + k) * 3); C1.set([q.z, q.y, l.a + da], (t * 3 + k) * 3); } });
  g.setAttribute('_lc0', new THREE.BufferAttribute(C0, 3)); g.setAttribute('_lc1', new THREE.BufferAttribute(C1, 3));
  parts['track' + side] = g;
}
// ---- profile the game reads (model units)
// turret ring centre: the turret's round base plate (y 1.42..1.62, the 32-face piece under the roof line; Ø 2.18)
const ringC = (() => { const g = objs['Cubo.001']; for (const tris of pieces(g)) { const bb = new THREE.Box3(); for (const t of tris) for (let k = 0; k < 3; k++) bb.expandByPoint(new THREE.Vector3().fromBufferAttribute(g.attributes.position, t * 3 + k)); if (bb.max.y < 1.65 && bb.max.x - bb.min.x > 1.8) return bb.getCenter(new THREE.Vector3()); } throw new Error('turret base not found'); })();
const gunBB = new THREE.Box3().setFromBufferAttribute(parts.barrel.attributes.position);
const gy = +((gunBB.max.y + gunBB.min.y) / 2).toFixed(3), gx = +((gunBB.max.x + gunBB.min.x) / 2).toFixed(3);
const prof = {
  name: 'M1 Abrams (model baru)', stations, links: { pitch: +pitch.toFixed(4) },
  turretPivot: [+ringC.x.toFixed(3), 1.6, +ringC.z.toFixed(3)],
  gunPivot: [gx, gy, 2.2], muzzle: [gx, gy, +gunBB.max.z.toFixed(3)], trackTop: 0.1, ring: { r: 0.95, y: 1.712 },
};
console.log(JSON.stringify(prof));
// ---- write the GLB: one mesh per part (indexed), node name = part key; profile in scene extras
const bin = [], views = [], accs = [], meshes = [], nodes = []; let off = 0;
const push = (arr, target) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const pad = (4 - (b.length % 4)) % 4; views.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) }); bin.push(b, Buffer.alloc(pad)); off += b.length + pad; return views.length - 1; };
const TYPES = { 1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4' };
for (const [key, g0] of Object.entries(parts)) {
  const g = mergeVertices(g0, 1e-5), attrs = {};
  for (const [name, a] of Object.entries(g.attributes)) {
    let arr = a.array, ct = 5126, norm = false, size = a.itemSize;
    if (name === 'color') { const u = new Uint8Array(a.count * 4); for (let i = 0; i < a.count; i++) { u[i * 4] = Math.round(a.getX(i) * 255); u[i * 4 + 1] = Math.round(a.getY(i) * 255); u[i * 4 + 2] = Math.round(a.getZ(i) * 255); u[i * 4 + 3] = 255; } arr = u; ct = 5121; norm = true; size = 4; }
    else arr = Float32Array.from(arr);
    const acc = { bufferView: push(arr, 34962), componentType: ct, count: a.count, type: TYPES[size], ...(norm ? { normalized: true } : {}) };
    if (name === 'position') { const bb = new THREE.Box3().setFromBufferAttribute(a); acc.min = bb.min.toArray(); acc.max = bb.max.toArray(); }
    accs.push(acc); attrs[{ position: 'POSITION', normal: 'NORMAL', color: 'COLOR_0' }[name] || name.toUpperCase()] = accs.length - 1;
  }
  const idx = Uint32Array.from(g.index.array); accs.push({ bufferView: push(idx, 34963), componentType: 5125, count: idx.length, type: 'SCALAR' });
  meshes.push({ name: key, primitives: [{ attributes: attrs, indices: accs.length - 1, material: 0 }] }); nodes.push({ name: key, mesh: meshes.length - 1 });
}
const json = { asset: { version: '2.0', generator: 'steelfront convert_m1b' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i), extras: prof }], nodes, meshes, accessors: accs, bufferViews: views, buffers: [{ byteLength: off }],
  materials: [{ name: 'body', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.15, roughnessFactor: 0.8 } }] };
let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
const body = Buffer.concat(bin), head = Buffer.alloc(12); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + body.length, 8);
const ch = (b, t) => { const h = Buffer.alloc(8); h.writeUInt32LE(b.length, 0); h.write(t, 4); return Buffer.concat([h, b]); };
const glb = Buffer.concat([head, ch(js, 'JSON'), ch(body, 'BIN\0')]);
fs.writeFileSync(OUT, `// M1 Abrams model supplied by the user (OBJ, tools/src/m1b), converted by tools/convert_m1b.mjs; base64 GLB\nexport default "${glb.toString('base64')}";\n`);
console.log('parts', Object.keys(parts).length, 'glb', (glb.length / 1e6).toFixed(2), 'MB');
