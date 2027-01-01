// The UB-32 rocket pod on the bed of a pick-up (pack-pick.js): its shape. The muzzles are in the POINTED end: a drum of weathered steel whose front is a cone, and
// the cone's skin cuts the tubes obliquely: two rings of long oval mouths with worn bright edges, and at the tip three tubes that stand out of it.
// Metres from the gun's pivot on the pod's axis, +z = the way it fires. podload.js puts the rockets in
import * as THREE from 'three';
import { kits } from './mounts.js';
import { V } from './packkit.js';
const PI = Math.PI, S2 = [1, -1], UP = V(0, 1, 0);
export const POD = { R: 0.235, back: -0.5, z1: 0.3, z2: 0.77, r1: 0.229, r2: 0.07, tip: 0.92, a: 0.0235, b: 0.0285, deck: 1.18, len: 0.88 };
const SL = (POD.r1 - POD.r2) / (POD.z2 - POD.z1), zAt = r => POD.z1 + (POD.r1 - r) / SL, RINGS = [[17, 0.196, 0.3, 0.498], [12, 0.125, 0.498, 0.7], [3, 0.042]];
// the 32 tubes in the order they are filled (each ring from below upwards, the tip last; fired the other way round). z: where a loaded rocket's nose is, out: the mouth's front end
export const TUBES = RINGS.flatMap(([n, r], j) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 2 * PI - PI / 2 - PI / n * (j === 2 ? 0 : 1), y = Math.sin(a) * r, x = Math.cos(a) * r; return j < 2 ? { x, y, r, a, n, z: zAt(r) - 0.01, out: zAt(r - POD.a) } : { x, y, r, a, n, z: POD.tip + 0.02, out: POD.tip }; }).sort((p, q) => p.y - q.y));
const STEEL = [0.105, 0.095, 0.085], WORN = [0.42, 0.41, 0.39], BORE = [0.05, 0.048, 0.045], BLACK = [0.004, 0.004, 0.004], FRAME = [0.085, 0.1, 0.06];
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
// old paint: paler and darker clouds, brown where it has gone down to the primer
const old = p => { const a = Math.atan2(p.y, p.x), u = Math.cos(a) * 3 + 9, v = Math.sin(a) * 3 + p.z * 9 + 7, n = noise(u * 1.7, v * 1.7) * 0.6 + noise(u * 5, v * 5) * 0.4, k = 0.72 + n * 0.6, b = Math.max(0, noise(u * 2.6 + 31, v * 2.6) - 0.62) * 2.2; return [STEEL[0] * k + b * 0.07, STEEL[1] * k + b * 0.012, STEEL[2] * k - b * 0.01]; };
// triangles with a normal and a colour at every corner: [p, n, col] x 3
const mesh = (k, T, at) => { const g = new THREE.BufferGeometry(), p = [], n = [], c = []; for (const t of T) for (const [a, b, q] of t) { p.push(a.x + at.x, a.y + at.y, a.z + at.z); n.push(b.x, b.y, b.z); c.push(...q); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); k.Q.paint(g, STEEL); g.attributes.color.array.set(c); k.add(g); };
const face = (T, a, b, c) => { const n = V(0, 0, 0).subVectors(b[0], a[0]).cross(V(0, 0, 0).subVectors(c[0], a[0])); T.push(n.dot(a[1]) >= 0 ? [a, b, c] : [a, c, b]); };
const quad = (T, a, b, c, d) => { face(T, a, b, c); face(T, a, c, d); };
const coneN = a => V(Math.cos(a), Math.sin(a), SL).normalize(), onCone = (a, z) => { const r = POD.r1 - (z - POD.z1) * SL; return V(Math.cos(a) * r, Math.sin(a) * r, z); };
function shell(k, at, b) {
  const T = [], N = 68, R = POD.R, drum = [[R - 0.014, POD.back], [R, POD.back + 0.014], ...Array.from({ length: 11 }, (_, i) => [R, POD.back + 0.014 + (i + 1) / 11 * (POD.z1 - POD.back - 0.026)]), [POD.r1, POD.z1]];
  for (let j = 0; j + 1 < drum.length; j++) for (let i = 0; i < N; i++) { const q = (m, l) => { const a = m / N * 2 * PI, p = V(Math.cos(a) * drum[l][0], Math.sin(a) * drum[l][0], drum[l][1]); return [p, V(Math.cos(a), Math.sin(a), l === 0 ? -0.8 : 0).normalize(), old(p)]; }; quad(T, q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)); }
  // the cone: one piece of skin round every tube, its mouth cut out where the tube's bore meets the cone
  for (const t of TUBES) { if (t.n === 3) continue; const [, , za, zb] = RINGS.find(q => q[0] === t.n), M = 30, w = PI / t.n, mouth = b => Array.from({ length: M }, (_, i) => { const q = i / M * 2 * PI, x = t.r + Math.cos(q) * b, y = Math.sin(q) * b; return [t.a + Math.atan2(y, x), zAt(Math.hypot(x, y))]; });
    const H = mouth(POD.a), B = []; for (let i = 0; i <= 8; i++) B.push([t.a - w + 2 * w * i / 8, za]); for (let i = 8; i >= 0; i--) B.push([t.a - w + 2 * w * i / 8, zb]);
    const f = ([a, z]) => new THREE.Vector2(a * t.r, z), all = [...B, ...[...H].reverse()], v = all.map(([a, z]) => { const p = onCone(a, z); return [p, coneN(a), old(p)]; });
    const tri = (A, C) => { for (const i of THREE.ShapeUtils.triangulateShape(A.map(f), [C.map(f)])) face(T, ...i.map(l => v[l])); }; tri(B, [...H].reverse());
    // the worn edge, a hair over the skin, and the bore behind it, darker the deeper it goes
    const E = mouth(POD.a + 0.0042), lift = (a, z, d) => onCone(a, z).addScaledVector(coneN(a), d), zd = za - 0.16, side = (i, z, c) => { const q = i / M * 2 * PI, a = t.a + q, p = V(Math.cos(t.a) * t.r + Math.cos(a) * POD.a, Math.sin(t.a) * t.r + Math.sin(a) * POD.a, z); return [p, V(-Math.cos(a), -Math.sin(a), 0), c]; };
    for (let i = 0; i < M; i++) { const j = (i + 1) % M, e = (P, l, d, c) => [lift(P[l][0], P[l][1], d), coneN(P[l][0]), c], g = l => 0.6 + 0.8 * hash(l * 3.1 + t.a * 7, t.r * 90), c = l => WORN.map(u => u * g(l)); quad(T, e(H, i, 0.0012, c(i)), e(H, j, 0.0012, c(j)), e(E, j, 0.0002, old(onCone(...E[j]))), e(E, i, 0.0002, old(onCone(...E[i]))));
      quad(T, side(i, H[i][1], WORN.map(u => u * 0.75)), side(j, H[j][1], WORN.map(u => u * 0.75)), side(j, H[j][1] - 0.05, BORE), side(i, H[i][1] - 0.05, BORE)); quad(T, side(i, H[i][1] - 0.05, BORE), side(j, H[j][1] - 0.05, BORE), side(j, zd, BLACK), side(i, zd, BLACK)); }
    k.add(k.cylZ(POD.a, 0.003, at.x + t.x, at.y + t.y, at.z + zd, BLACK, 16)); }
  // the last bit of the cone, and the three tubes that come out of it
  const z3 = RINGS[1][3]; for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const q = (m, l) => { const a = m / N * 2 * PI, p = onCone(a, z3 + (POD.z2 - z3) * l / 3); return [p, coneN(a), old(p)]; }; quad(T, q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)); }
  mesh(k, T, at); k.add(k.cylZ(POD.r2 - 0.001, 0.004, at.x, at.y, at.z + POD.z2 - 0.003, BORE, 40)); k.add(k.cylZ(R - 0.014, 0.006, at.x, at.y, at.z + POD.back + 0.002, STEEL, 48));
  for (const t of TUBES) if (t.n === 3) { k = b; k.lathe([[POD.b, z3], [POD.b, POD.tip - 0.006], [POD.b - 0.002, POD.tip]], at.x + t.x, at.y + t.y, at.z, STEEL, 'z', 24); k.lathe([[POD.b - 0.002, POD.tip], [POD.a, POD.tip + 0.0005], [POD.a, POD.tip - 0.02]], at.x + t.x, at.y + t.y, at.z, WORN, 'z', 24); k.lathe([[POD.a, POD.tip - 0.02], [POD.a, POD.tip - 0.2], [0, POD.tip - 0.2]], at.x + t.x, at.y + t.y, at.z, BLACK, 'z', 20); }
}
export function podMount(Q, P, D) {
  const K = kits(Q, P), { x, y, gz, fixed: f, turn: t, cradle: c } = K, { DARK, METAL } = t, R = POD.R, yt = y - 0.52, at = V(x, y, gz), RUB = [0.02, 0.02, 0.02];
  // the post on its foot, welded to the bed
  f.add(f.box(0.66, 0.02, 0.66, x, D + 0.01, gz, FRAME)); for (const a of S2) for (const b of S2) f.hex(V(x + a * 0.28, D + 0.02, gz + b * 0.28), UP, 0.014); f.lathe([[0.1, 0.02], [0.1, 0.05], [0.064, 0.07], [0.064, yt - D - 0.1], [0.085, yt - D - 0.08], [0.085, yt - D - 0.03], [0, yt - D - 0.03]], x, D, gz, FRAME, 'y', 28);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, u = V(Math.sin(a), 0, Math.cos(a)); f.rod(V(x, D + 0.02, gz).addScaledVector(u, 0.34), V(x, D + 0.62, gz).addScaledVector(u, 0.06), 0.017, FRAME, 9); }
  // the head: turntable, two cheeks with the trunnion bolts
  t.lathe([[0, -0.028], [0.095, -0.028], [0.095, 0.02], [0.07, 0.03], [0, 0.03]], x, yt, gz, METAL, 'y', 28); for (let i = 0; i < 8; i++) { const a = i / 4 * PI; t.hex(V(x + Math.sin(a) * 0.08, yt + 0.022, gz + Math.cos(a) * 0.08), UP, 0.009); } t.add(t.box(0.3, 0.03, 0.2, x, yt + 0.04, gz, FRAME));
  for (const s of S2) { t.slab([[gz + 0.1, yt + 0.05], [gz + 0.045, yt + 0.235], [gz - 0.045, yt + 0.235], [gz - 0.1, yt + 0.05]], x + s * 0.13, x + s * 0.146, FRAME, [[[gz + 0.045, yt + 0.085], [gz + 0.025, yt + 0.15], [gz - 0.025, yt + 0.15], [gz - 0.045, yt + 0.085]]]); t.cylN(V(x + s * 0.15, yt + 0.195, gz), V(s, 0, 0), 0.03, 0.02, METAL, 18); t.hex(V(x + s * 0.162, yt + 0.195, gz), V(s, 0, 0), 0.014); }
  // the cradle: two channels under the drum tied together, saddles, steel straps with their tightening bolts
  const yc = y - R - 0.055; for (const s of S2) { c.add(c.box(0.045, 0.05, 0.72, x + s * 0.09, yc, gz - 0.1, FRAME)); c.add(c.box(0.02, 0.1, 0.12, x + s * 0.105, yc - 0.045, gz, FRAME)); } for (const q of [-0.4, -0.1, 0.2]) c.add(c.box(0.2, 0.03, 0.05, x, yc - 0.01, gz + q, FRAME));
  for (const q of [-0.3, 0.1]) { for (const s of S2) c.add(c.box(0.05, 0.05, 0.05, x + s * 0.09, yc + 0.04, gz + q, DARK)); c.lathe([[R, -0.02], [R + 0.005, -0.019], [R + 0.005, 0.019], [R, 0.02]], x, y, gz + q, [0.13, 0.13, 0.12], 'z', 60); for (const s of S2) { c.add(c.box(0.03, 0.045, 0.036, x + s * (R + 0.014), y - 0.02, gz + q, METAL)); c.hex(V(x + s * (R + 0.014), y + 0.004, gz + q), UP, 0.009); } }
  shell(c, at, K.barrel);
  // rivets round the joint of drum and cone and at the back, a seam, the lugs it hung by, the cable's socket
  const riv = (z, n, r) => { for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 2 * PI, u = V(Math.cos(a), Math.sin(a), 0); c.cylN(V(x, y, gz + z).addScaledVector(u, r), u, 0.0075, 0.007, [0.2, 0.19, 0.18], 9, 0.005); } }; riv(POD.z1 - 0.045, 26, R); riv(POD.back + 0.05, 26, R); for (const q of [POD.z1 - 0.02, POD.back + 0.085]) c.lathe([[R - 0.001, -0.003], [R + 0.0015, 0], [R - 0.001, 0.003]], x, y, gz + q, [0.05, 0.045, 0.04], 'z', 60);
  for (const q of [-0.22, 0.02]) { c.add(c.box(0.05, 0.014, 0.1, x, y + R + 0.005, gz + q, METAL)); c.lathe([[0.012, -0.007], [0.022, -0.007], [0.022, 0.007], [0.012, 0.007], [0.012, -0.007]], x, y + R + 0.028, gz + q, METAL, 'x', 18); } c.add(c.box(0.05, 0.022, 0.07, x, y + R + 0.009, gz - 0.1, DARK));
  // the back: a ring, the tubes' ends with their contacts, and the two grips of the man behind it with the firing button
  c.lathe([[R - 0.03, -0.02], [R - 0.012, -0.018], [R - 0.012, 0.002], [R - 0.03, 0.002]], x, y, gz + POD.back, DARK, 'z', 56); for (const q of TUBES) { c.lathe([[0.012, 0.002], [0.026, 0.002], [0.026, 0.01], [0.012, 0.01]], x + q.x, y + q.y, gz + POD.back, [0.2, 0.19, 0.17], '-z', 16); c.add(c.cylZ(0.0125, 0.004, x + q.x, y + q.y, gz + POD.back - 0.004, BLACK, 10)); }
  for (const s of S2) { c.tube([V(x + s * 0.09, yc, gz - 0.44), V(x + s * 0.1, yc, gz - 0.54), V(x + s * 0.17, yc + 0.02, gz - 0.6), V(x + s * 0.2, yc + 0.08, gz - 0.61), V(x + s * 0.2, yc + 0.13, gz - 0.61)], 0.013, FRAME, 30, 10); c.rod(V(x + s * 0.2, yc + 0.12, gz - 0.61), V(x + s * 0.2, yc + 0.26, gz - 0.61), 0.018, RUB, 14); } c.rod(V(x - 0.19, yc + 0.06, gz - 0.61), V(x + 0.19, yc + 0.06, gz - 0.61), 0.01, FRAME, 9); c.cylN(V(x + 0.2, yc + 0.268, gz - 0.61), UP, 0.009, 0.014, [0.4, 0.02, 0.02], 12);
  c.tube([V(x + 0.2, yc + 0.12, gz - 0.625), V(x + 0.13, yc + 0.03, gz - 0.64), V(x + 0.03, yc - 0.05, gz - 0.52), V(x + 0.02, yc - 0.06, gz - 0.2), V(x, yc - 0.02, gz - 0.1)], 0.006, RUB, 34, 6);
  // what he aims with: a notch at the back, a post in front of it on the drum
  for (const s of S2) c.add(c.box(0.012, 0.03, 0.006, x + s * 0.012, y + R + 0.045, gz - 0.44, DARK)); c.add(c.box(0.04, 0.034, 0.01, x, y + R + 0.016, gz - 0.44, DARK)); c.rod(V(x, y + R, gz + 0.22), V(x, y + R + 0.056, gz + 0.22), 0.004, DARK, 7);
  return { ...K.o, gz, muzzle: POD.tip, rOut: 0.06 };
}
