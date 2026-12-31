// Pieces of the third map made in code, in the manner of ruinkit.js: an old windmill, round bales, stacked logs, boulders.
import * as THREE from 'three';
const PI = Math.PI, WOOD = 0x5f4c39, OAK = 0x74604a, STRAW = 0xb79a58, STONE = 0x9b958a, DARK = 0x101112, ROCK = 0x8a867c, SANDROCK = 0x9a7550;
// a lump of rock that fills its box exactly
function lump(k, sx, sy, sz, x, z, col) {
  const g = new THREE.IcosahedronGeometry(1, 2), P = g.attributes.position, s = k.r() * 50, b = new THREE.Box3();
  for (let i = 0; i < P.count; i++) { const a = P.getX(i), c = P.getY(i), d = P.getZ(i), f = 1 + 0.2 * Math.sin(a * 2.7 + s) * Math.sin(c * 3.1 + s * 2) + 0.16 * Math.sin(d * 4.3 - s) + 0.07 * Math.sin(a * 9 + c * 7 + d * 8 + s); P.setXYZ(i, a * f, c * f, d * f); }
  b.setFromBufferAttribute(P); const m = b.min, e = b.getSize(new THREE.Vector3());
  for (let i = 0; i < P.count; i++) P.setXYZ(i, x + ((P.getX(i) - m.x) / e.x - 0.5) * sx, (P.getY(i) - m.y) / e.y * (sy + 0.5) - 0.5, z + ((P.getZ(i) - m.z) / e.z - 0.5) * sz);
  g.computeVertexNormals(); k.add('wall', col, g, { along: 'none' });
}
const log = (k, c, r, L, x, y, z) => { const g = new THREE.CylinderGeometry(r, r * 0.92, L, 8); g.rotateZ(PI / 2); g.translate(x, y, z); k.add('wall', c, g, { along: 'none' }); for (const s of [-1, 1]) { const q = new THREE.CircleGeometry(r * 0.93, 8); q.rotateY(s * PI / 2); q.translate(x + s * (L / 2 + 0.01), y, z); k.add('wall', 0xc09a68, q, { along: 'none' }); } };
export const FARMKIT = {
  // a stone tower mill: tapering walls with bare patches, a shingled cap, four lattice sails (one broken off short)
  'k-mill': { size: { sx: 15.2, sz: 11.4, h: 19 }, solid: [[-4, -4, 4, 4, 13.5]], make(k) {
    k.cyl('wall', 0xb0a78f, 4.5, 3.1, 11, 0, 0, 0, 18); k.cyl('wall', STONE, 4.75, 4.6, 1, 0, 0, 0, 18); k.cyl('wall', 0x7d7567, 3.25, 3.25, 0.35, 0, 11, 0, 18); k.cyl('corr', 0x5b4a3a, 3.5, 0.5, 3.4, 0, 11.35, 0, 14);
    for (const [a, y] of [[0, 4.4], [0, 8], [PI, 6], [PI / 2, 5.4], [-PI / 2, 5.4], [PI / 2, 8.8]]) { const r = 4.5 - y * 0.127; k.box('wall', 0x6f6858, 1.15, 1.55, 0.3, Math.sin(a) * r, y, Math.cos(a) * r, 0, a); k.box('wall', DARK, 0.8, 1.15, 0.34, Math.sin(a) * r, y + 0.2, Math.cos(a) * r, 0, a); }
    k.box('wall', WOOD, 1.7, 2.6, 0.3, 0, 0, 4.4); k.box('wall', 0x8a8172, 2.1, 0.3, 0.5, 0, 2.6, 4.35); k.box('wall', STONE, 2.6, 0.3, 1.2, 0, 0, 5.1);
    const Z = 5.1, Y = 12.1; { const g = new THREE.CylinderGeometry(0.22, 0.22, 3.4, 8); g.rotateX(PI / 2); g.translate(0, Y, Z - 1.3); k.add('wall', WOOD, g); }
    const arm = (a, L, sheet) => { const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [u * c - v * s, Y + u * s + v * c, Z + 0.2]; k.brace(WOOD, at(0, 0), at(L, 0), 0.2); if (L < 5) return; for (const v of [0.45, 1.4]) k.brace(OAK, at(1.6, v), at(L, v), 0.07); for (let u = 1.6; u <= L + 0.01; u += 0.62) k.brace(OAK, at(u, -0.15), at(u, 1.42), 0.06); if (sheet) for (let u = 1.9; u < L - 1; u += 1.24) if (k.r() < 0.6) { const [x, y, z] = at(u + 0.6, 0.9); k.box('wall', 0xa79c84, 1.15, 0.92, 0.03, x, y - 0.46, z - 0.06, 0, 0, a); } };
    const q = 0.42; arm(q, 6.8, true); arm(q + PI / 2, 6.8, false); arm(q + PI, 6.8, true); arm(q - PI / 2, 3.1, false);
    k.box('wall', STONE, 0.4, 0.3, 0.4, -7.4, 0, 0).box('wall', STONE, 0.4, 0.3, 0.4, 7.4, 0, 0).box('wall', STONE, 0.4, 0.3, 0.4, 2, 0, -5.4); // (boundary stones: the footprint)
  } },
  'k-bale': { size: { sx: 1.5, sz: 1.5, h: 1.5 }, solid: [[-0.7, -0.7, 0.7, 0.7, 1.4]], make(k) {
    const g = new THREE.CylinderGeometry(0.75, 0.75, 1.46, 18); g.rotateZ(PI / 2); g.translate(0, 0.72, 0); k.add('wall', STRAW, g, { along: 'none' }); for (const u of [-0.45, 0, 0.45]) { const t = new THREE.CylinderGeometry(0.758, 0.758, 0.05, 18, 1, true); t.rotateZ(PI / 2); t.translate(u, 0.72, 0); k.add('wall', 0x8d7440, t, { along: 'none' }); }
    for (const s of [-1, 1]) for (const r of [0.25, 0.48]) { const t = new THREE.TorusGeometry(r, 0.03, 3, 16); t.rotateY(PI / 2); t.translate(s * 0.73, 0.72, 0); k.add('wall', 0x94793f, t, { along: 'none' }); } } },
  'k-logs': { size: { sx: 8, sz: 3.4, h: 2.4 }, solid: [[-3.9, -1.6, 3.9, 1.6, 1.7]], make(k) {
    let n = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - j; i++) log(k, n++ % 3 ? 0x6a4f3a : 0x7d5a40, 0.27, 7.3 + k.r() * 0.6, (k.r() - 0.5) * 0.12, 0.28 + j * 0.47, (i - (5 - j) / 2) * 0.55); for (const x of [-2.8, 2.8]) for (const s of [-1, 1]) k.brace(WOOD, [x, 0, s * 1.62], [x, 2.2, s * 1.66], 0.1);
  } },
  'k-rock1': { size: { sx: 4.2, sz: 3.2, h: 2.3 }, solid: [[-1.7, -1.2, 1.7, 1.2, 1.8]], make(k) { lump(k, 4.2, 2.3, 3.2, 0, 0, ROCK); } },
  'k-rock3': { size: { sx: 5.2, sz: 4.2, h: 2.9 }, solid: [[-2.1, -1.6, 2.1, 1.6, 2.3]], make(k) { lump(k, 5.2, 2.9, 4.2, 0, 0, SANDROCK); } }, // the desert's: reddish sandstone
  'k-rock4': { size: { sx: 8.4, sz: 6, h: 4.6 }, solid: [[-3.6, -2.4, 1.6, 2.4, 3.8], [1.6, -1.6, 3.7, 2.2, 1.8]], make(k) { lump(k, 6.4, 4.6, 6, -1, 0, SANDROCK); lump(k, 3.2, 2.2, 3.4, 2.6, 0.6, 0xa07c56); } },
  'k-rock2': { size: { sx: 6.4, sz: 4.6, h: 3.6 }, solid: [[-2.7, -1.8, 1.2, 1.8, 3], [1.2, -1.2, 2.8, 1.8, 1.4]], make(k) { lump(k, 4.8, 3.6, 4.6, -0.8, 0, ROCK); lump(k, 2.4, 1.7, 2.6, 2, 0.6, 0x7e7a70); } },
};
