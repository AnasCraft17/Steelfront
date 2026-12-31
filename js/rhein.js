// The Rheintochter R1 on its ramp: the rocket (on the rail and in flight) and the launcher that turns on the Panther's roof. Traced from the drawing
// of the project (Panther Ausf. D mit Rheintochter R1): 103 pixels = 1 m. u = metres along the rocket from its nozzle, forward
import * as THREE from 'three';
import { makeKit, V } from './packkit.js';
const BROWN = [0.2, 0.075, 0.035], STEEL = [0.3, 0.31, 0.32], GREY = [0.1, 0.11, 0.125], COAL = [0.05, 0.052, 0.056], RED = [0.24, 0.012, 0.016], BLACK = [0.02, 0.02, 0.02], S2 = [1, -1], PI = Math.PI;
export const RHEIN_L = 5.53, RHEIN_TILT = 0.3; // the ramp stands this much steeper (rad) than the sight looks
// make(geometry, colour) paints one part
export function rheinRocket(make) {
  const o = [], lathe = (pts, col, seg = 28) => { const g = new THREE.LatheGeometry(pts.map(([u, r]) => new THREE.Vector2(r, u)), seg); g.rotateX(PI / 2); o.push(make(g, col)); };
  const fin = (pts, a, t, col) => { const sh = new THREE.Shape(pts.map(([u, r]) => new THREE.Vector2(r, u))), g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.012, bevelSegments: 1 }); g.translate(0, 0, -t / 2); g.rotateX(PI / 2); g.rotateZ(a); o.push(make(g, col)); };
  const box = (w, h, l, r, u, a, col) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(0, r, u); g.rotateZ(a); o.push(make(g, col)); };
  // booster: seven nozzles in a skirt, the tube, the dark collar that carries the tail, the ring where it parts
  lathe([[0.02, 0.001], [0.02, 0.2]], BLACK); lathe([[0, 0.2], [0, 0.22], [0.05, 0.222], [0.3, 0.212]], BROWN); lathe([[0.05, 0.2], [0, 0.2]], BLACK); for (let i = 0; i < 7; i++) { const a = i * PI / 3, r = i < 6 ? 0.13 : 0, g = new THREE.CylinderGeometry(0.035, 0.055, 0.09, 12, 1, true); g.rotateX(PI / 2); g.translate(Math.cos(a) * r, Math.sin(a) * r, 0.03); const m = make(g, STEEL); m.computeVertexNormals(); o.push(m); }
  for (let i = 0; i < 12; i++) box(0.018, 0.016, 0.26, 0.218, 0.14, i * PI / 6, BROWN);
  lathe([[0.3, 0.212], [0.3, 0.226], [1.0, 0.226], [1.0, 0.212]], COAL); for (const u of [0.34, 0.96]) for (let i = 0; i < 16; i++) box(0.018, 0.012, 0.018, 0.23, u, i * PI / 8 + 0.1, GREY); lathe([[1.0, 0.212], [1.68, 0.212]], BROWN);
  lathe([[1.68, 0.212], [1.68, 0.24], [1.73, 0.246], [1.78, 0.24], [1.78, 0.226], [1.81, 0.226], [1.81, 0.24], [1.84, 0.236], [1.84, 0.19]], BROWN); lathe([[1.84, 0.19], [2.05, 0.18]], STEEL); lathe([[2.05, 0.18], [2.05, 0.194], [2.09, 0.194], [2.12, 0.186], [2.3, 0.228], [2.5, 0.256], [2.66, 0.265]], COAL);
  // the missile: wing section with its covers, burner, warhead behind the silver nose
  lathe([[2.66, 0.265], [2.66, 0.276], [3.2, 0.276], [3.2, 0.265]], COAL); for (const u of [2.7, 3.16]) for (let i = 0; i < 20; i++) box(0.016, 0.01, 0.016, 0.279, u, i * PI / 10, GREY); for (let i = 0; i < 4; i++) { const a = i * PI / 2; box(0.12, 0.03, 0.26, 0.275, 2.93, a, BLACK); box(0.05, 0.05, 0.2, 0.28, 2.93, a, GREY); box(0.035, 0.05, 0.34, 0.24, 2.42, a + 0.2, COAL); }
  lathe([[3.2, 0.265], [3.94, 0.265]], BROWN); lathe([[3.94, 0.265], [3.94, 0.27], [3.99, 0.27], [3.99, 0.266], [4.03, 0.266], [4.03, 0.27], [4.06, 0.27], [4.06, 0.264]], BROWN); lathe([[4.06, 0.264], [4.45, 0.262], [4.76, 0.246]], GREY); lathe([[4.76, 0.247], [4.77, 0.243], [5.02, 0.2], [5.22, 0.14], [5.23, 0.136]], STEEL); lathe([[5.23, 0.138], [5.4, 0.066], [RHEIN_L, 0.001]], STEEL);
  for (let i = 0; i < 4; i++) { const x = PI / 4 + i * PI / 2, c = i * PI / 2; // tail and wings in an X, the paddles at the nose in a cross
    fin([[0.36, 0.2], [1.2, 0.2], [-0.12, 1.02], [-0.5, 1.05], [-0.18, 0.8]].reverse(), x, 0.022, BROWN); fin([[2.6, 0.25], [2.61, 0.45], [2.55, 0.74], [2.13, 1.5], [2.36, 1.52], [3.22, 0.25]], x, 0.028, BROWN); box(0.05, 0.03, 0.34, 0.285, 2.95, x, COAL);
    fin([[5.02, 0.24], [4.98, 0.46], [5.02, 0.53], [5.1, 0.555], [5.19, 0.53], [5.22, 0.46], [5.17, 0.24]].reverse(), c, 0.03, BROWN); box(0.05, 0.1, 0.1, 0.2, 5.08, c, STEEL); }
  return o;
}
// P = { x, y (the trunnions' height), z (the turning axis), r (how far ahead of it the trunnions lie: here behind) }, D = the roof
export function rheinMount(Q, P, D) {
  const f = makeKit(Q, { o: [] }), t = makeKit(Q, { o: [] }), c = makeKit(Q, { o: [] }), { x, y, z } = P, gz = z + P.r, { PAINT, METAL, DARK } = t, zz = p => z + (388 - p) / 103, yy = p => y + (355 - p) / 103;
  // the turntable on the hull roof and the pedestal
  f.lathe([[0.92, -0.02], [0.92, 0.06], [0.89, 0.07], [0.89, 0.12], [0.87, 0.13], [0.84, 0.21], [0.82, 0.22], [0.36, 0.22]], x, D, z, PAINT, 'y', 48); for (let i = 0; i < 30; i++) { const a = i / 30 * PI * 2; f.hex(V(x + Math.sin(a) * 0.905, D + 0.07, z + Math.cos(a) * 0.905), V(0, 1, 0), 0.014); } for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; f.hex(V(x + Math.sin(a) * 0.76, D + 0.222, z + Math.cos(a) * 0.76), V(0, 1, 0), 0.018); }
  const F = yy(397); t.lathe([[0.36, D + 0.2 - F], [0.36, 0.01]], x, F, z, METAL, 'y', 36); t.lathe([[0.42, -0.07], [0.42, 0]], x, F, z, PAINT, 'y', 36);
  // the carriage: floor, two walls, cross plates; its cut-out shield in front, open above for the ramp
  t.slab([[zz(240), F], [zz(516), F], [zz(516), F + 0.035], [zz(240), F + 0.035]], x - 0.34, x + 0.34);
  for (const s of S2) { const X = x + s * 0.335, wall = [[262, 275], [310, 288], [345, 297], [400, 323], [445, 336], [510, 344], [519, 352], [522, 366], [519, 386], [511, 397], [240, 397], [240, 320]].map(([a, b]) => [zz(a), yy(b)]);
    t.slab(wall, x + s * 0.3, X); t.slab([[zz(362), yy(312)], [zz(400), yy(329)], [zz(445), yy(342)], [zz(505), yy(350)], [zz(505), yy(391)], [zz(362), yy(391)]], X, X + s * 0.012);
    for (const [a, b] of [[353, 307], [335, 337], [443, 344]]) t.cylN(V(X + s * 0.012, yy(b), zz(a)), V(s, 0, 0), 0.03, 0.03, RED, 14); // pins
    for (const b of [355, 390]) { t.cylN(V(X + s * 0.03, yy(b), zz(b < 370 ? 505 : 500)), V(s, 0, 0), 0.085, 0.07, PAINT, 22); t.cylN(V(X + s * 0.07, yy(b), zz(b < 370 ? 505 : 500)), V(s, 0, 0), 0.05, 0.03, RED, 18); for (let i = 0; i < 6; i++) { const a = i * PI / 3; t.hex(V(X + s * 0.066, yy(b) + Math.cos(a) * 0.066, zz(b < 370 ? 505 : 500) + Math.sin(a) * 0.066), V(s, 0, 0), 0.01); } }
    for (const [b, a1] of [[350, 474], [383, 474]]) { // the two balancing cylinders one above the other, in their brackets
      t.add(t.cylZ(0.032, (a1 - 372) / 103, X + s * 0.075, yy(b), zz((a1 + 372) / 2), PAINT, 16), t.cylZ(0.044, 0.09, X + s * 0.075, yy(b), zz(467), METAL, 16), t.cylZ(0.018, 0.16, X + s * 0.075, yy(b), zz(370), METAL, 12)); for (const [a, w, h] of [[368, 0.05, 0.2], [385, 0.13, 0.17], [455, 0.06, 0.13]]) t.add(t.box(0.1, h, w, X + s * 0.05, yy(b - 4), zz(a), PAINT)); for (const a of [379, 391]) t.hex(V(X + s * 0.102, yy(b - 9), zz(a)), V(s, 0, 0), 0.013); t.cylN(V(X + s * 0.1, yy(b - 10), zz(455)), V(s, 0, 0), 0.022, 0.03, METAL, 10); }
    t.add(t.box(0.03, 0.02, 0.44, X + s * 0.03, yy(371), zz(421), METAL)); 
    t.slab([[306, 305], [318, 313], [345, 316], [345, 360], [313, 360], [303, 351], [303, 342], [299, 336], [304, 328], [301, 317]].map(([a, b]) => [zz(a), yy(b)]), X, X + s * 0.03); // the armoured cover over the laying gear
    t.cylN(V(X + s * 0.05, yy(338), zz(324)), V(s, 0, 0), 0.05, 0.05, METAL, 16); t.cylN(V(X + s * 0.14, yy(338), zz(324)), V(s, 0, 0), 0.012, 0.16, METAL, 8); { const g = new THREE.TorusGeometry(0.11, 0.011, 7, 24); g.rotateY(PI / 2); g.translate(X + s * 0.2, yy(338), zz(324)); t.add(Q.paint(g, METAL)); for (let i = 0; i < 3; i++) { const a = i * PI / 3 * 2; t.rod(V(X + s * 0.2, yy(338), zz(324)), V(X + s * 0.2, yy(338) + Math.cos(a) * 0.11, zz(324) + Math.sin(a) * 0.11), 0.007, METAL, 6); } }
    t.add(t.box(0.012, 0.1, 0.2, X + s * 0.006, yy(373), zz(289.5), RED), t.box(0.02, 0.012, 0.2, X + s * 0.008, yy(379), zz(289.5), PAINT));
    t.rivets && [[250, 392], [270, 392], [290, 392], [330, 392], [346, 380], [346, 366]].forEach(([a, b]) => t.hex(V(X, yy(b), zz(a)), V(s, 0, 0), 0.011));
    // the shield, one half: sloping plate, upright skirt, stays to the wall, seat behind it
    const P1 = [[263, 270], [239, 322], [239, 411]].map(([a, b]) => [zz(a), yy(b)]), th = 0.03; t.slab([P1[0], P1[1], [P1[1][0] - th, P1[1][1]], [P1[0][0] - th, P1[0][1] - 0.012]], x + s * 0.47, x + s * 0.92); t.slab([P1[1], P1[2], [P1[2][0] - th, P1[2][1]], [P1[1][0] - th, P1[1][1]]], x, x + s * 0.92); t.slab([[zz(263), yy(270)], [zz(280), yy(262)], [zz(281), yy(264.5)], [zz(264), yy(273)]], x + s * 0.47, x + s * 0.92);
    for (const [a, b] of [[329, 275], [371, 254]]) t.slab([[zz(240), yy(a - 1.5)], [zz(b), yy(a - 1.5)], [zz(b), yy(a + 1.5)], [zz(240), yy(a + 1.5)]], X, x + s * 0.9); t.slab([[zz(262), yy(276)], [zz(241), yy(322)], [zz(241), yy(330)], [zz(276), yy(330)]], x + s * 0.895, x + s * 0.92);
    for (let i = 0; i < 6; i++) t.hex(V(x + s * (0.52 + i * 0.072), yy(405), zz(239) + 0.002), V(0, 0, 1), 0.012); for (const b of [335, 352, 369, 387]) t.hex(V(x + s * 0.895, yy(b), zz(239) + 0.002), V(0, 0, 1), 0.012); for (const a of [0.52, 0.7, 0.88]) for (const b of [0.15, 0.85]) t.hex(V(x + s * a, P1[0][1] + (P1[1][1] - P1[0][1]) * b, P1[0][0] + (P1[1][0] - P1[0][0]) * b + 0.004), V(0, 0.42, 0.91), 0.012); t.add(t.box(0.2, 0.09, 0.02, x + s * 0.7, yy(309), zz(243) + 0.012, DARK));
    t.lathe([[0.02, -0.28], [0.03, -0.03], [0.13, -0.02], [0.14, 0.02], [0.1, 0.03], [0, 0.025]], x + s * 0.62, yy(352), zz(300), DARK, 'y', 18); t.rod(V(x + s * 0.62, yy(380), zz(300)), V(x + s * 0.3, yy(388), zz(300)), 0.022, METAL, 8); }
  for (const a of [300, 420, 490]) t.add(t.box(0.62, 0.06, 0.05, x, F + 0.06, zz(a), PAINT)); { const a = V(x, F + 0.06, zz(300)); t.cylN(a, V(1, 0, 0), 0.05, 0.3, METAL, 14); }
  // the ramp, drawn level about its trunnions, then tipped up by the tilt: two riveted webs, flanges, guide rails, cross pieces
  const r = makeKit(Q, { o: [] }), ax = 0.558, W = 0.19, side = [[-0.55, 0.3], [-0.55, -0.05], [-0.1, -0.09], [0.12, -0.05], [4.23, 0.0], [4.25, 0.28], [4.18, 0.285]]; for (const s of S2) { r.slab(side, s * (W - 0.012), s * W, RED); r.slab([[-0.55, 0.275], [4.24, 0.262], [4.24, 0.285], [-0.55, 0.3]], s * (W - 0.05), s * (W + 0.02), RED); r.slab([[0.12, -0.052], [4.24, 0], [4.24, 0.02], [0.12, -0.03]], s * (W - 0.05), s * (W + 0.02), RED); r.add(r.box(0.03, 0.03, 4.7, s * 0.12, ax - 0.25, 1.84, METAL));
    for (let i = 0; i < 34; i++) { const zc = -0.45 + i * 0.139; for (const v of [0.245, 0.035]) r.hex(V(s * W, v - 0.01, zc), V(s, 0, 0), 0.011); if (i % 3 === 1) r.hex(V(s * W, 0.14, zc + 0.05), V(s, 0, 0), 0.011); } for (const zc of [0.5, 1.1, 1.75, 2.42, 2.85, 3.3, 3.75]) { r.cylN(V(s * (W + 0.008), 0.14, zc), V(s, 0, 0), 0.05, 0.02, RED, 20); r.cylN(V(s * (W + 0.018), 0.14, zc), V(s, 0, 0), 0.03, 0.02, DARK, 16); }
    r.add(r.box(0.016, 0.09, 0.14, s * (W + 0.006), 0.15, 4.08, DARK), r.box(0.02, 0.03, 0.18, s * (W + 0.006), 0.2, 4.08, RED)); r.cylN(V(s * 0.25, 0, 0), V(s, 0, 0), 0.075, 0.11, METAL, 20); }
  for (let i = 0; i < 12; i++) r.add(r.box(2 * W - 0.02, 0.2, 0.02, 0, 0.13, -0.42 + i * 0.42, RED)); r.slab([[-0.5, 0.0], [4.2, 0.02], [4.2, 0.03], [-0.5, 0.012]], -W, W, RED); r.add(r.box(0.36, 0.26, 0.02, 0, 0.14, 4.235, DARK), r.box(0.3, 0.07, 0.05, 0, 0.3, -0.52, METAL)); r.lathe([[0.26, -0.02], [0.3, -0.02], [0.3, 0.02], [0.26, 0.02]], 0, 0.0, 0, METAL, 'x', 30); for (let i = 0; i < 22; i++) { const a = PI * 0.62 + i / 21 * PI * 0.76; r.add(r.box(0.05, 0.03, 0.03, 0, Math.cos(a) * 0.31, Math.sin(a) * 0.31, METAL)); }
  for (const g of r.o) { g.rotateX(-RHEIN_TILT); g.translate(x, y, gz); c.o.push(g); }
  const b = makeKit(Q, { o: [] }); b.add(b.box(0.04, 0.04, 0.04, x, y, gz, DARK));
  return { fixed: f.o, turn: t.o, cradle: c.o, barrel: b.o, gz, muzzle: 4.6, rOut: 0.05 };
}
// where the rocket lies: its nozzle, from the trunnions (y up, z forward), before the tilt
export const RHEIN_AT = [0.558, -0.7];
// The sight looks further down and up than the ramp can go (its fins would strike the deck): the ramp stops at its limits and the rocket turns onto the
// line by itself. -> how much steeper the ramp stands than the sight's own tilt (rad)
export const RAMP = [-4 / 57.2958, 11 / 57.2958];
export function rheinRamp(t) {
  const d = Math.min(RAMP[1], Math.max(RAMP[0], t.gunElev)) - t.gunElev; if (t._rampD !== d) { t._rampD = d; const P = t.M.gunPivot, c = Math.cos(d), s = Math.sin(d); for (const m of [t.mantletMesh, t.rocketMesh]) if (m) { m.rotation.x = -d; m.position.set(0, P.y - (P.y * c + P.z * s), P.z - (P.z * c - P.y * s)); m.updateMatrix(); } } return d;
}
