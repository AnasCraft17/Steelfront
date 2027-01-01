// What loads the two biggest weapons, as loose parts (metres, each round its own place): the travelling hoist, the trough, the rammer and the
// breech's door of the 28 cm DKM 44; the loader lorry with its two gantry cranes that brings a new R-17 to the Scud's launcher. bigload.js moves them
import * as THREE from 'three';
import { conv, makeKit, V } from './packkit.js';
import { CAB, COVER, mazFront, podsOf } from './pack-bereg.js';
import { chassis, tools } from './pack-beregs.js';
import { spare } from './packtruck.js';
const PI = Math.PI, S2 = [1, -1], UP = V(0, 1, 0), BRASS = [0.42, 0.29, 0.08];
// ---- DKM 44: places in the vehicle's frame (pack-dkm.js: y and z of the drawing's pixels)
const y = v => (632 - 2.91 * v - 128.4) / 103, z = v => (969 + 259.4 - 2.91 * v) / 103;
export const DK = { ax: y(82.5), x: 1.17, deck: y(129.5), zs: z(455), zc: z(469), park: -3.05, rest: 3.3, lift: 1.16, yoke: 0.75, Ls: 1.25, Lc: 0.95, door: [-0.4, y(82.5), -1.37], face: -1.34, ram: -4.2, tray: -2.15 };
const LEG = 0.7;
// half a tube, open above: radius, length, the middle of its length, how far up its sides go (rad)
export const half = (k, r, l, z0, a, col, y = 0) => { const t = 0.014, g = new THREE.LatheGeometry([[r - t, -l / 2], [r, -l / 2], [r, l / 2], [r - t, l / 2], [r - t, -l / 2]].map(([q, u]) => new THREE.Vector2(q, u)), 22, -a, 2 * a); g.rotateX(PI / 2); g.translate(0, y, z0); k.add(k.Q.paint(g, col)); };
function dkm(Q) {
  const P = {}, part = (n, f) => { const k = makeKit(Q, { o: [] }); f(k, k); P[n] = k.o; };
  // a gantry on the girders: at its four corners a pair of rollers on their upper edge and a sleeve down the outer side, out of which a leg slides up; so wide
  // that a round can pass lying between the legs. Across it the beam for the trolley
  part('gb', k => { for (const s of S2) { for (const e of S2) { k.add(k.box(0.24, 0.05, 0.3, s * 0.87, 3.27, e * LEG, k.PAINT), k.box(0.07, 0.66, 0.12, s * 0.96, 2.94, e * LEG, k.PAINT)); for (const q of [-0.09, 0.09]) { k.cylN(V(s * 0.79, 3.235, e * LEG + q), V(1, 0, 0), 0.043, 0.13, k.METAL, 16); k.hex(V(s * 0.998, 2.94 + q * 2, e * LEG), V(s, 0, 0), 0.012); } } k.add(k.box(0.05, 0.07, 2 * LEG, s * 0.965, 3.0, 0, k.PAINT)); k.add(k.box(0.1, 0.12, 0.2, s * 0.95, 3.08, -0.48, k.PAINT)); k.cylN(V(s * 0.95, 3.08, -0.34), V(0, 0, 1), 0.045, 0.08, k.METAL, 14); } });
  part('gt', k => { for (const s of S2) { for (const e of S2) { k.cylN(V(s * 0.96, 2.76, e * LEG), UP, 0.026, 1.22, k.METAL, 14); } k.add(k.box(0.07, 0.09, 2 * LEG + 0.08, s * 0.96, 3.345, 0, k.PAINT)); for (const e of S2) k.rod(V(s * 0.96, 3.02, e * LEG), V(s * 0.96, 3.32, e * 0.42), 0.016, k.PAINT, 6); } for (const q of [-0.055, 0.055]) k.add(k.box(2.9, 0.12, 0.018, 0, 3.44, q, k.PAINT)); k.add(k.box(2.9, 0.014, 0.14, 0, 3.505, 0, k.PAINT)); for (const s of S2) k.add(k.box(0.03, 0.14, 0.14, s * 1.45, 3.44, 0, k.PAINT)); for (let i = 0; i < 12; i++) for (const q of S2) k.hex(V(-1.32 + i * 0.24, 3.44, q * 0.064), V(0, 0, q), 0.01); });
  part('gh', k => { k.add(k.box(0.24, 0.09, 0.2, 0, 3.56, 0, k.PAINT)); k.cylN(V(0, 3.6, 0), V(1, 0, 0), 0.065, 0.16, k.METAL, 18); k.cylN(V(0.13, 3.6, 0), V(1, 0, 0), 0.05, 0.12, k.PAINT, 16); for (const a of S2) for (const q of S2) k.cylN(V(a * 0.08, 3.525, q * 0.085), V(0, 0, 1), 0.03, 0.03, k.METAL, 12); });
  // the yoke: hook block, two arms down to the pins that hold the round by its middle (origin: the middle of the round)
  part('gy', k => { const h = DK.yoke; k.cylN(V(0, h, 0), V(1, 0, 0), 0.055, 0.07, k.METAL, 18); k.add(k.box(0.11, 0.13, 0.05, 0, h, 0, k.PAINT), k.box(0.4, 0.05, 0.06, 0, h - 0.09, 0, k.PAINT)); for (const s of S2) { k.add(k.box(0.018, h - 0.06, 0.05, s * 0.185, (h - 0.1) / 2 - 0.0, 0, k.METAL)); k.cylN(V(s * 0.178, 0, 0), V(1, 0, 0), 0.045, 0.05, k.METAL, 16); } });
  part('rope', k => { k.cylN(V(0, -0.5, 0), UP, 0.011, 1, k.DARK, 6); });
  part('sh', k => { k.lathe([[0, 0], [0.13, 0], [0.138, 0.03], [0.146, 0.1], [0.146, 0.15], [0.138, 0.16], [0.138, 0.72], [0.12, 0.92], [0.08, 1.1], [0.035, 1.22], [0.02, 1.25], [0, 1.25]], 0, -0.625, 0, k.METAL, 'y', 26); k.lathe([[0.139, 0], [0.148, 0.005], [0.148, 0.04], [0.139, 0.045]], 0, -0.52, 0, BRASS, 'y', 26); });
  part('ch', k => { k.lathe([[0, 0], [0.158, 0], [0.158, 0.02], [0.146, 0.03], [0.146, 0.05], [0.15, 0.06], [0.146, 0.94], [0.135, 0.95], [0, 0.94]], 0, -0.475, 0, BRASS, 'y', 26); k.cylN(V(0, -0.476, 0), UP, 0.03, 0.01, k.METAL, 14); });
  // the trough's front piece, pushed up to the breech; the rammer's head and its stiff chain (drawn 1 m long)
  part('tr', k => { half(k, 0.166, 0.78, 0, 1.15, k.METAL); for (const q of [-0.3, 0.3]) k.add(k.box(0.34, 0.03, 0.06, 0, -0.185, q, k.PAINT)); });
  part('rh', k => { k.cylN(V(0, 0, -0.03), V(0, 0, 1), 0.115, 0.06, k.METAL, 22); k.cylN(V(0, 0, 0.005), V(0, 0, 1), 0.1, 0.02, k.RUBBER, 22); });
  part('rc', k => { for (const q of S2) k.add(k.box(0.012, 0.07, 1, q * 0.035, 0, -0.5, k.METAL)); for (let i = 0; i < 12; i++) k.cylN(V(0, 0, -0.04 - i / 12), V(1, 0, 0), 0.02, 0.09, k.DARK, 8); });
  // the breech's door with its screw, lever and hinge; origin: the hinge
  part('dr', k => { const x = -DK.door[0]; k.lathe([[0, -0.1], [0.15, -0.1], [0.155, 0], [0.3, 0], [0.3, 0.05], [0.16, 0.05], [0.15, 0.035], [0, 0.035]], x, 0, 0, k.METAL, '-z', 32); for (let i = 0; i < 8; i++) { const a = i * PI / 4; k.hex(V(x + Math.cos(a) * 0.235, Math.sin(a) * 0.235, -0.05), V(0, 0, -1), 0.018); } k.add(k.box(0.24, 0.13, 0.05, 0.1, 0, -0.045, k.PAINT)); k.cylN(V(0, 0, -0.03), UP, 0.04, 0.34, k.METAL, 16); });
  part('dl', k => { k.rod(V(0, 0, 0), V(0.2, 0.12, -0.02), 0.02, k.METAL, 8); k.rod(V(0.2, 0.12, -0.02), V(0.2, 0.12, -0.14), 0.016, k.METAL, 8); k.cylN(V(0, 0, 0), V(0, 0, 1), 0.05, 0.05, k.METAL, 16); });
  part('bo', k => { k.cylN(V(0, DK.ax, DK.face - 0.002), V(0, 0, 1), 0.166, 0.004, k.DARK, 28); k.lathe([[0.166, 0], [0.166, 0.022], [0.19, 0.022], [0.2, 0]], 0, DK.ax, DK.face, k.METAL, '-z', 28); });
  return P;
}
// ---- the loader: origin on the ground under the middle of the missile on its saddles, which lies nose forward at TZM.y
const PX = { s: 181, c: 1295, g: 739 }, { Z, Y } = conv(PX);
export const TZM = { y: 2.42, arm: [2.9, -2.6], mx: -1.2, y0: Y(425), m: 1.78, park: 3.66, back: 0.25, S: 2, hang: 0.3, jaw: [0.27, 0.45], wheels: [498, 901, 1496, 1892].map(v => Z(v)), wy: Y(604), wx: 1.2, r: 0.75, chain: 0.5 };
function tzm(Q) {
  const P = {}, part = (n, f) => { const k = makeKit(Q, { px: PX, o: [] }); f(k); P[n] = k.o; };
  part('trk', k => { const { add, box, PAINT, METAL, DARK, RUBBER } = k, t = tools(k, Z), b = (x, za, zb, ya, yb, X = 0, c = PAINT) => add(box(x * 2, (yb - ya) / 181, (zb - za) / 181, X, Y((ya + yb) / 2), Z((za + zb) / 2), c));
    { const L = []; for (const q of podsOf([[1, CAB], [-1, COVER]], Z, Y)) L.push(q.a, q.b, q.c); k.tris(L, PAINT); }
    k.slab([[72, 405], [72, 500], [135, 536], [355, 536], [436, 444], [436, 405]].map(([a, c]) => [Z(a), Y(c)]), -1.488, 1.488); k.slab([[135, 536], [215, 612], [285, 667], [436, 667], [560, 626], [2074, 616], [2078, 440], [135, 440]].map(([a, c]) => [Z(a), Y(c)]), -0.55, 0.55); b(1.49, 436, 2424, 425, 444); k.slab([[2040, 444], [2056, 549], [2343, 549], [2420, 515], [2420, 444]].map(([a, c]) => [Z(a), Y(c)]), -1.48, 1.48);
    mazFront(k, Z); chassis(k, t, Z);
    // a low bulwark and deck planks; four saddles; the beams that carry the cranes, whose masts stand at the far side, so that nothing is in the missile's way to the launcher
    for (const s of S2) { add(box(0.03, 0.16, (2418 - 505) / 181, s * 1.475, Y(425) + 0.08, Z(1461), PAINT)); k.rod(V(s * 1.475, Y(425) + 0.165, Z(505)), V(s * 1.475, Y(425) + 0.165, Z(2418)), 0.018, PAINT, 8); for (let i = 0; i < 9; i++) add(box(0.02, 0.15, 0.05, s * 1.497, Y(425) + 0.08, Z(560 + i * 226), PAINT)); } for (let i = 0; i < 20; i++) add(box(2.9, 0.012, 0.04, 0, Y(425) + 0.006, Z(540 + i * 97), PAINT));
    for (const q of [-4.2, -1.3, 1.3, 3.2]) { k.slab([[q - 0.07, 0], [q + 0.07, 0], [q + 0.07, 0.2], [q - 0.07, 0.2]].map(([a, c]) => [a, Y(425) + c]), -0.5, 0.5); for (let i = 0; i < 9; i++) { const a = -0.95 + i * 0.2375, n = V(Math.sin(a), -Math.cos(a), 0); add(k.ob(0.11, 0.14, 0.03, V(n.x * 0.462, TZM.y + n.y * 0.462, q), n, PAINT), k.ob(0.11, 0.12, 0.012, V(n.x * 0.445, TZM.y + n.y * 0.445, q), n, RUBBER)); } for (const s of S2) k.rod(V(s * 0.48, Y(425), q), V(s * 0.4, TZM.y - 0.24, q), 0.035, PAINT, 8); }
    for (const a of TZM.arm) { const y = TZM.y0, x = TZM.mx; for (const d of [-0.15, 0.15]) add(box(2.6, 0.14, 0.05, -0.05, y + 0.07, a + d, PAINT)); add(box(0.36, 0.05, 0.44, x, y + 0.165, a, PAINT)); for (const d of S2) for (const e of S2) k.cylN(V(x + e * 0.14, y + 0.2, a + d * 0.18), UP, 0.022, 0.03, METAL, 6);
      add(box(0.24, TZM.m, 0.014, x, y + TZM.m / 2, a - 0.113, PAINT), box(0.24, TZM.m, 0.014, x, y + TZM.m / 2, a + 0.113, PAINT), box(0.014, TZM.m, 0.24, x - 0.113, y + TZM.m / 2, a, PAINT), box(0.014, TZM.m, 0.24, x + 0.113, y + TZM.m / 2, a, PAINT)); for (const h of [0.75, TZM.m - 0.04]) add(box(0.27, 0.07, 0.27, x, y + h, a, PAINT));
      for (const d of S2) k.rod(V(x, y + 0.14, a + d * 0.75), V(x, y + 0.95, a + d * 0.13), 0.035, PAINT, 10); k.cylN(V(x - 0.2, y + 0.83, a), UP, 0.052, 1.5, PAINT, 18); k.cylN(V(x - 0.2, y + 1.56, a), UP, 0.06, 0.06, METAL, 18); k.pipe([V(x - 0.2, y + 0.2, a + 0.05), V(x - 0.1, y + 0.2, a + 0.3), V(0, y + 0.16, a + 0.22), V(0.9, y + 0.16, a + 0.22)], 0.014, DARK); } });
  part('tw', k => { spare(k, 0, 0, 0, TZM.r, 0.5, 'x'); for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; for (const s of S2) k.add(k.ob(0.23, 0.075, 0.03, V(s * 0.125, Math.cos(a + s * 0.06) * (TZM.r - 0.006), Math.sin(a + s * 0.06) * (TZM.r - 0.006)), V(0, Math.cos(a), Math.sin(a)), k.RUBBER)); } });
  // a crane: the mast's inner box (m2, its origin at the jib's middle line), the jib of three boxes that slide out of one another (drawn along +x), the
  // trolley under it, a metre of cable to be stretched, and the hook block with a cross bar on chains and two jaws that grip the missile above its middle
  const n0 = V(0, 0, 1), { S, m } = TZM, sq = (k, w, x0, l, col) => { for (const s of S2) k.add(k.box(l, 0.014, w, x0 + l / 2, s * (w / 2 - 0.007), 0, col), k.box(l, w, 0.014, x0 + l / 2, 0, s * (w / 2 - 0.007), col)); };
  part('m2', k => { for (const s of S2) k.add(k.box(0.19, m, 0.014, 0, -m / 2 - 0.1, s * 0.088, k.METAL), k.box(0.014, m, 0.19, s * 0.088, -m / 2 - 0.1, 0, k.METAL)); k.add(k.box(0.3, 0.05, 0.3, 0, -0.125, 0, k.PAINT)); for (const s of S2) { k.slab([[s * 0.1, -0.15], [s * 0.1 + 0.02 * s, -0.15], [s * 0.1 + 0.02 * s, 0.13], [s * 0.1, 0.13]], -0.15, 0.15); k.slab([[s * 0.06 - 0.01, -0.42], [s * 0.06 + 0.01, -0.42], [s * 0.06 + 0.01, -0.13], [s * 0.06 - 0.01, -0.13]], 0.09, 0.3); } k.cylN(V(-0.2, -0.95, 0), UP, 0.03, 1.6, k.METAL, 14); k.add(k.box(0.24, 0.05, 0.12, -0.12, -0.14, 0, k.PAINT)); });
  part('j1', k => { sq(k, 0.2, -TZM.back, S, k.PAINT); for (const x of [-TZM.back + 0.04, S - TZM.back - 0.04]) k.add(k.box(0.06, 0.225, 0.225, x, 0, 0, k.PAINT)); k.cylN(V(-TZM.back + 0.12, 0.2, 0), n0, 0.09, 0.2, k.METAL, 18); for (const s of S2) k.cylN(V(-TZM.back + 0.12, 0.2, s * 0.1), n0, 0.13, 0.02, k.PAINT, 20); k.cylN(V(0.75, 0.14, 0), V(1, 0, 0), 0.035, 1.3, k.PAINT, 12); });
  part('j2', k => { sq(k, 0.165, 0, S, k.METAL); k.add(k.box(0.05, 0.185, 0.185, S - 0.03, 0, 0, k.PAINT)); }); part('j3', k => { sq(k, 0.13, 0, S - 0.03, k.PAINT); k.add(k.box(0.03, 0.17, 0.17, S - 0.015, 0, 0, k.PAINT)); });
  part('tl', k => { for (const s of S2) { k.add(k.box(0.26, 0.34, 0.02, 0, -0.03, s * 0.135, k.PAINT)); for (const x of S2) k.cylN(V(x * 0.09, 0.14, s * 0.1), n0, 0.03, 0.06, k.METAL, 12); } for (const x of S2) k.cylN(V(x * 0.09, -0.145, 0), n0, 0.03, 0.27, k.METAL, 12); k.cylN(V(0, -0.17, 0), n0, 0.05, 0.1, k.METAL, 16); });
  part('cb', k => { for (const s of S2) k.cylN(V(0, -0.5, s * 0.035), UP, 0.011, 1, k.DARK, 6); });
  const y0 = -TZM.chain - 0.44;
  part('hk', k => { k.cylN(V(0, 0, 0), n0, 0.06, 0.07, k.METAL, 16); for (const s of S2) { const a = V(0, -0.05, 0), b = V(s * 0.3, y0 + 0.53, 0), d = b.clone().sub(a), m = 9; for (let i = 0; i < m; i++) k.rod(a.clone().addScaledVector(d, i / m), a.clone().addScaledVector(d, (i + 0.85) / m), i % 2 ? 0.011 : 0.017, k.METAL, 6); k.cylN(V(s * TZM.jaw[0], y0 + TZM.jaw[1], 0), n0, 0.035, 0.2, k.METAL, 14); } k.add(k.box(0.72, 0.07, 0.12, 0, y0 + 0.5, 0, k.PAINT)); });
  part('hj', k => { const r = 0.475, [X0, Y0] = TZM.jaw; for (let i = 0; i < 7; i++) { const a = 0.55 + (i + 0.5) * 0.11, n = V(Math.sin(a), Math.cos(a), 0); k.add(k.ob(0.06, 0.2, 0.035, V(n.x * (r + 0.01) - X0, n.y * (r + 0.01) - Y0, 0), n, k.PAINT)); if (i > 2) k.add(k.ob(0.06, 0.22, 0.022, V(n.x * (r - 0.02) - X0, n.y * (r - 0.02) - Y0, 0), n, k.RUBBER)); } k.add(k.box(0.06, 0.07, 0.12, 0.0, 0.01, 0, k.PAINT)); });
  return P;
}
export const LOADERS = { dkm44: dkm, scud: tzm };
