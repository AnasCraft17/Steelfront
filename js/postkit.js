// What stands on the roof of the Bereg battery's command post: a launcher with four attack drones, their wings folded, in the middle, and a search
// radar on a mast behind it. Metres of the vehicle's sheet (pack-beregs.js). The box, its stand and the mast's foot belong to the hull; the radar
// and the noses in the cells are parts of their own (kamikaze.js turns the one and takes the others out).
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), S2 = [1, -1];
const E = 15 * Math.PI / 180, W = 1.1, H = 0.82, L = 2.1, Z0 = -3.42, LIFT = 0.13, N = V(0, Math.sin(E), Math.cos(E)), B = V(0, -Math.sin(E), -Math.cos(E)), X = V(1, 0, 0);
export const CELLS = [[0.27, 0.61], [-0.27, 0.61], [0.27, 0.22], [-0.27, 0.22]], RAD_Z = -4.95, RISE = 1.0;
// a place of the tilted box: to the left, up from its floor, forward from its rear
const at = (T, x, v, u) => V(x, T + LIFT + v * Math.cos(E) + u * Math.sin(E), Z0 + u * Math.cos(E) - v * Math.sin(E));
export const postFixed = (k, T) => {
  const { add, ob, PAINT, METAL, DARK } = k, p = (x, v, u) => at(T, x, v, u), t = 0.03;
  for (const s of S2) add(ob(t, H, L, p(s * (W / 2 - t / 2), H / 2, L / 2), N, PAINT)); for (const v of [t / 2, H - t / 2]) add(ob(W, t, L, p(0, v, L / 2), N, PAINT));
  add(ob(W - t, H - t, 0.04, p(0, H / 2, 0.02), N, PAINT), ob(W - 0.06, H - 0.06, 0.02, p(0, H / 2, 0.5), N, DARK), ob(0.03, H - 0.04, L - 0.1, p(0, H / 2, L / 2 + 0.04), N, PAINT), ob(W - 0.04, 0.03, L - 0.1, p(0, H / 2, L / 2 + 0.04), N, PAINT));
  // a frame round the front, ribs along the box, lids of the cells folded back over the edges
  for (const s of S2) { add(ob(0.05, H + 0.06, 0.06, p(s * (W / 2 + 0.005), H / 2, L - 0.02), N, PAINT)); for (const u of [0.42, 0.95, 1.5]) add(ob(0.03, H + 0.04, 0.05, p(s * (W / 2 + 0.005), H / 2, u), N, PAINT)); k.handle(p(s * (W / 2 + 0.005), 0.55, 0.12), p(s * (W / 2 + 0.005), 0.55, 0.3), V(s, 0, 0), 0.05, 0.012); }
  for (const v of [-0.01, H + 0.01]) { add(ob(W + 0.06, 0.05, 0.06, p(0, v, L - 0.02), N, PAINT)); for (const u of [0.42, 0.95, 1.5]) add(ob(W + 0.03, 0.03, 0.05, p(0, v, u), N, PAINT)); }
  for (const s of S2) add(ob(0.46, 0.36, 0.02, p(s * 0.27, H + 0.08, L - 0.27), V(0, Math.cos(E), -Math.sin(E)), PAINT));
  for (const s of S2) for (const v of [0.12, 0.34, 0.5, 0.72]) for (const u of [0.68, 1.22, 1.8]) k.hex(p(s * (W / 2), v, u), V(s, 0, 0), 0.012);
  // its stand: two runners on the roof, the hinge at the rear, two struts under the front, the cable box
  for (const s of S2) { add(k.box(0.09, 0.07, 2.25, s * 0.44, T + 0.035, Z0 + 1.02, PAINT)); k.cylN(V(s * 0.44, T + 0.1, Z0 + 0.05), X, 0.05, 0.14, METAL, 16); k.rod(V(s * 0.44, T + 0.06, Z0 + 1.25), p(s * 0.44, 0, 1.75), 0.035, METAL, 12); k.rod(V(s * 0.44, T + 0.06, Z0 + 2.05), p(s * 0.44, 0, 1.75), 0.028, PAINT, 12); for (const z of [0.3, 1.1, 1.95]) k.hex(V(s * 0.53, T + 0.008, Z0 + z), UP, 0.014); }
  add(k.box(0.42, 0.2, 0.3, 0, T + 0.1, Z0 + 1.35, PAINT)); k.rod(V(0, T + 0.16, Z0 + 1.2), p(0, 0.01, 0.7), 0.02, DARK, 8);
  // the radar's foot
  k.lathe([[0.3, 0], [0.3, 0.025], [0.2, 0.04], [0.17, 0.12], [0.14, 0.13], [0.001, 0.13]], 0, T, RAD_Z, PAINT, 'y', 28); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.hex(V(Math.sin(a) * 0.26, T + 0.022, RAD_Z + Math.cos(a) * 0.26), UP, 0.014); }
};
// the head of the radar on its tube, drawn let down; it turns about its foot
export const postRadar = (k, T) => {
  const { add, ob, box, PAINT, METAL, DARK } = k, z = RAD_Z, n = V(0, 0.12, 1).normalize(), c = V(0, T + 0.58, z + 0.1), up = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), q = (x, v, d) => c.clone().add(V(x, 0, 0)).addScaledVector(up, v).addScaledVector(n, d);
  k.cylN(V(0, T - 0.42, z), UP, 0.085, 1.1, METAL, 20); k.lathe([[0.17, 0], [0.19, 0.02], [0.19, 0.12], [0.1, 0.16], [0.001, 0.16]], 0, T + 0.13, z, PAINT, 'y', 24);
  add(box(0.5, 0.1, 0.16, 0, T + 0.27, z - 0.02, PAINT)); for (const s of S2) add(ob(0.05, 0.5, 0.1, V(s * 0.26, T + 0.48, z - 0.01), n, PAINT));
  // the flat array: its case, the face with the rows of radiators, cooling fins and the electronics behind, the narrow interrogator bar on top
  add(ob(1.3, 0.54, 0.1, q(0, 0, 0), n, PAINT), ob(1.22, 0.46, 0.02, q(0, 0, 0.052), n, DARK)); for (let i = 0; i < 9; i++) add(ob(1.18, 0.02, 0.012, q(0, -0.2 + i * 0.05, 0.066), n, METAL)); for (const x of [-0.63, 0.63]) add(ob(0.04, 0.56, 0.13, q(x, 0, 0), n, PAINT));
  for (let i = 0; i < 11; i++) add(ob(0.02, 0.4, 0.05, q(-0.5 + i * 0.1, 0, -0.072), n, PAINT)); add(ob(0.36, 0.26, 0.16, q(0, 0, -0.14), n, PAINT)); for (const s of S2) k.hex(q(s * 0.14, 0.09, -0.222), n.clone().negate(), 0.012);
  add(ob(1.0, 0.09, 0.07, q(0, 0.34, 0), n, PAINT), ob(0.94, 0.05, 0.012, q(0, 0.34, 0.038), n, DARK)); for (const s of S2) k.rod(q(s * 0.36, 0.26, 0), q(s * 0.36, 0.31, 0), 0.018, METAL, 8);
};
// a drone in its cell: the nose and the folded wings along the body
export const postNose = (k, T, i) => {
  const { add, ob, METAL, DARK } = k, [x, v] = CELLS[i], m = u => at(T, x, v, u), ring = (L2, M) => { for (let j = 0; j < L2.length - 1; j++) k.cylN(m((L2[j][0] + L2[j + 1][0]) / 2), N, L2[j][1], L2[j + 1][0] - L2[j][0], M, 16, L2[j + 1][1]); };
  ring([[0.6, 0.108], [1.34, 0.12]], METAL); ring([[1.34, 0.123], [1.41, 0.123]], DARK); ring([[1.41, 0.12], [1.6, 0.114], [1.74, 0.099], [1.85, 0.073], [1.91, 0.047], [1.945, 0.02], [1.955, 0.003]], METAL); for (const s of S2) add(ob(0.03, 0.2, 1.1, m(1.1).add(V(s * 0.15, 0.01, 0)), N, METAL)); void B;
};
