// What stands on the roof of the vehicles without a turret of their own (pack-whl.js): remote-controlled machine gun, shielded machine gun
// on a hatch, missile launchers. As mgGeo in spg.js: -> fixed (on the hull), turn (goes round), cradle (tips), barrel, gz = pivot, muzzle.
// P = { x, y (the bore), z, r (how far ahead of the turning axis the pivot lies) }, D = the roof's height. Metres
import { makeKit, V } from './packkit.js';
export const kits = (Q, P) => { const o = { fixed: [], turn: [], cradle: [], barrel: [] }, k = {}; for (const n in o) k[n] = makeKit(Q, { o: o[n] }); return { o, ...k, gz: P.z + P.r, x: P.x, y: P.y }; };
const S2 = [1, -1];
// .50 receiver with its cover, feed and barrel: shared by both machine-gun mounts
function m2(K, k, bar) {
  const { x, y, gz } = K, { box, cylZ, cylX, DARK, METAL } = k, B = (w, h, l, dx, dy, dz, c = DARK) => k.add(box(w, h, l, x + dx, y + dy, gz + dz, c));
  B(0.075, 0.13, 0.42, 0, 0, -0.14); B(0.085, 0.028, 0.36, 0, 0.077, -0.15, METAL); B(0.05, 0.07, 0.12, -0.06, 0.02, -0.07, METAL); B(0.02, 0.02, 0.1, -0.09, 0.0, -0.2, METAL); B(0.012, 0.04, 0.02, 0, 0.11, -0.3); k.add(cylX(0.028, 0.18, x, y - 0.09, gz, METAL, 10)); for (let i = 0; i < 4; i++) k.add(cylX(0.008, 0.09, x, y - 0.03 + 0.02 * (i % 2), gz - 0.3 + i * 0.1, METAL, 6));
  bar.add(bar.cylZ(0.036, 0.26, x, y, gz + 0.19, METAL, 14), bar.cylZ(0.017, 1.0, x, y, gz + 0.74, DARK, 12)); bar.lathe([[0.017, 0], [0.03, 0.02], [0.03, 0.07], [0.022, 0.12], [0.009, 0.12]], x, y, gz + 1.2, DARK, 'z', 12); for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI * 2 + i * 0.5; bar.add(bar.cylZ(0.009, 0.03, x + Math.cos(a) * 0.031, y + Math.sin(a) * 0.031, gz + 0.12 + i * 0.075, DARK, 6)); } bar.add(bar.box(0.008, 0.04, 0.015, x, y + 0.035, gz + 1.18, DARK));
  return 1.32;
}
// a bank of smoke tubes at c, on side s: side by side across the way they point, close together, each turned out a little more than the one before,
// so none runs into its neighbour; a base plate with its bolts, behind each tube its cap and lead, in front a rim round the rubber cover
export const smokeBank = (k, c, s, { n = 3, az = 0.8, fan = 0.05, el = 0.7, r = 0.038, len = 0.22, col = k.PAINT, foot = null } = {}) => {
  const { METAL, DARK } = k, gap = r * 2 + 0.017, /* (their clamps are 7 mm proud: 3 mm of air) */ dir = (a, e) => V(s * Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), row = V(s * Math.cos(az), 0, -Math.sin(az)), m = dir(az, el), up = m.clone().cross(row).multiplyScalar(-s); if (up.y < 0) up.negate();
  k.add(k.ob(n * gap + 0.02, r * 2 + 0.03, 0.018, c, m, col));
  for (const a of S2) for (const b of S2) k.hex(c.clone().addScaledVector(row, a * n * gap / 2).addScaledVector(up, b * (r + 0.002)).addScaledVector(m, 0.009), m, 0.007);
  for (let i = 0; i < n; i++) {
    const q = i - (n - 1) / 2, a = c.clone().addScaledVector(row, q * gap), d = dir(az + q * fan, el), at = t => a.clone().addScaledVector(d, t);
    k.rod(at(0), at(len), r, col, 16); k.cylN(at(0.035), d, r + 0.007, 0.03, METAL, 16); k.cylN(at(len - 0.012), d, r + 0.006, 0.024, col, 16); k.cylN(at(len + 0.001), d, r - 0.003, 0.006, DARK, 16);
    k.cylN(at(-0.02), d, r * 0.62, 0.03, METAL, 12);
    if (foot) k.rod(at(-0.03), foot.clone().addScaledVector(row, q * 0.02), 0.005, DARK, 5); // its firing lead
  }
  if (foot) k.rod(foot, c.clone().addScaledVector(m, -0.008), 0.02, col, 10);
};
// Pindad's remote weapon station: a slewing ring, a fork, the gun in the middle, ammunition box on one side and the sight on the other
export function rcws(Q, P, D) {
  const K = kits(Q, P), { x, y, gz, fixed: f, turn: t, cradle: c } = K, { PAINT, DARK, METAL, GLASS } = t; const z = P.z, y0 = y - 0.2;
  f.lathe([[0.4, 0], [0.4, 0.05], [0.33, 0.07], [0.33, 0.02]], x, D, z, PAINT, 'y', 34); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; f.add(f.cylY(0.014, 0.02, x + Math.sin(a) * 0.37, D + 0.062, z + Math.cos(a) * 0.37, METAL, 6)); }
  t.lathe([[0, 0.02], [0.32, 0.02], [0.32, 0.1], [0.26, 0.14], [0, 0.14]], x, D, z, PAINT, 'y', 32); t.lathe([[0.19, 0.1], [0.17, y0 - D - 0.04], [0, y0 - D - 0.04]], x, D, z, PAINT, 'y', 24); t.add(t.box(0.5, 0.05, 0.36, x, y0 - 0.05, z, PAINT), t.box(0.16, 0.16, 0.2, x - 0.02, D + 0.2, z - 0.2, PAINT));
  for (const s of S2) { t.slab([[z - 0.17, y0 - 0.05], [gz + 0.13, y0 - 0.05], [gz + 0.09, y + 0.07], [gz - 0.09, y + 0.07]], x + s * 0.17, x + s * 0.2); t.add(t.cylX(0.065, 0.05, x + s * 0.21, y - 0.0, gz, METAL, 18), t.cylX(0.03, 0.03, x + s * 0.24, y, gz, DARK, 6)); }
  t.add(t.box(0.26, 0.34, 0.44, x + 0.37, y - 0.05, gz - 0.12, PAINT), t.box(0.28, 0.02, 0.46, x + 0.37, y + 0.13, gz - 0.12, PAINT), t.box(0.03, 0.07, 0.05, x + 0.505, y + 0.08, gz - 0.02, METAL), t.box(0.03, 0.07, 0.05, x + 0.505, y + 0.08, gz - 0.24, METAL)); for (const q of [-0.1, 0, 0.1]) t.add(t.box(0.01, 0.26, 0.02, x + 0.503, y - 0.07, gz - 0.12 + q * 1.4, PAINT)); // ammunition box with its pressed ribs
  for (let i = 0; i < 7; i++) t.add(t.cylZ(0.011, 0.11, x + 0.23 - i * 0.026, y + 0.03 + Math.sin(i / 6 * Math.PI) * 0.045, gz - 0.1, METAL, 6)); // the belt across
  c.add(c.box(0.1, 0.035, 0.52, x, y - 0.105, gz - 0.1, PAINT), c.box(0.17, 0.05, 0.06, x, y - 0.1, gz + 0.12, PAINT)); const m = m2(K, c, K.barrel);
  // sight: day camera, thermal camera and range finder behind their windows, tipping with the gun
  c.add(c.cylX(0.03, 0.18, x - 0.25, y, gz, METAL, 10), c.box(0.2, 0.24, 0.3, x - 0.4, y + 0.02, gz + 0.02, PAINT), c.box(0.22, 0.02, 0.36, x - 0.4, y + 0.15, gz + 0.05, PAINT)); for (const [dx, dy, r] of [[-0.05, 0.05, 0.045], [0.05, 0.05, 0.034], [0, -0.055, 0.03]]) { c.lathe([[r + 0.014, 0], [r + 0.014, 0.022], [r, 0.022], [r, 0.004]], x - 0.4 + dx, y + 0.02 + dy, gz + 0.17, DARK, 'z', 18); c.add(c.cylZ(r, 0.004, x - 0.4 + dx, y + 0.02 + dy, gz + 0.176, GLASS, 18)); }
  for (const s of S2) smokeBank(t, V(x + s * 0.65, y0 - 0.02, z - 0.06), s, { foot: V(x + s * 0.23, y0 - 0.055, z - 0.1) }); t.antenna(x - 0.12, y0 - 0.03, z - 0.22, 0.5, 0.025);
  return { ...K.o, gz, muzzle: m };
}
// a heavy machine gun on the ring of an open hatch behind a small bent shield (VAB)
export function shieldMg(Q, P, D) {
  const K = kits(Q, P), { x, y, gz, fixed: f, turn: t, cradle: c } = K, { PAINT, DARK, METAL, CAN } = t, yr = Math.min(D + 0.17, y - 0.22);
  f.lathe([[P.r + 0.06, 0], [P.r + 0.06, yr - D - 0.03], [P.r + 0.02, yr - D], [P.r - 0.03, yr - D], [P.r - 0.03, 0]], x, D, P.z, PAINT, 'y', 40); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; f.add(f.cylY(0.012, 0.016, x + Math.sin(a) * (P.r - 0.005), yr + 0.006, P.z + Math.cos(a) * (P.r - 0.005), METAL, 6)); }
  t.add(t.box(0.22, 0.05, 0.13, x, yr + 0.035, gz, METAL), t.cylY(0.028, y - 0.14 - yr, x, (y - 0.14 + yr) / 2, gz, METAL, 12), t.box(0.15, 0.03, 0.09, x, y - 0.15, gz, PAINT)); for (const s of S2) t.add(t.box(0.015, 0.15, 0.09, x + s * 0.07, y - 0.08, gz, PAINT));
  // shield: a middle plate with the gun's opening, two wings bent back, stays
  const pl = (x0, x1, z0, z1, y0, y1) => { const a = V(x + x0, y0, gz + z0), b = V(x + x1, y0, gz + z1), n = V(-(z1 - z0), 0, x1 - x0).normalize(); if (n.z < 0) n.negate(); t.add(t.ob(a.distanceTo(b), y1 - y0, 0.014, a.clone().add(b).multiplyScalar(0.5).setY((y0 + y1) / 2), n, PAINT)); };
  const b = y - 0.15, h = y + 0.3; pl(-0.32, -0.08, 0.3, 0.3, b, h); pl(0.08, 0.32, 0.3, 0.3, b, h); pl(-0.08, 0.08, 0.3, 0.3, y + 0.13, h); pl(0.32, 0.5, 0.3, 0.1, b, h); pl(-0.5, -0.32, 0.1, 0.3, b, h); for (const s of S2) { t.rod(V(x + s * 0.07, y - 0.1, gz), V(x + s * 0.24, y - 0.08, gz + 0.29), 0.013, METAL, 8); for (const q of [-0.1, 0.05, 0.2]) { t.hex(V(x + s * 0.29, y + q, gz + 0.309), V(0, 0, 1), 0.01); t.hex(V(x + s * 0.12, y + q * 0.5 + 0.18, gz + 0.309), V(0, 0, 1), 0.008); } }
  const m = m2(K, c, K.barrel); c.add(c.box(0.09, 0.05, 0.44, x, y - 0.095, gz - 0.08, PAINT), c.box(0.17, 0.19, 0.28, x + 0.17, y - 0.03, gz - 0.06, CAN), c.box(0.18, 0.012, 0.29, x + 0.17, y + 0.07, gz - 0.06, METAL)); for (const s of S2) c.rod(V(x + s * 0.05, y + 0.05, gz - 0.42), V(x + s * 0.05, y - 0.08, gz - 0.42), 0.014, DARK, 8); for (const q of [0.05, -0.08]) c.add(c.box(0.12, 0.02, 0.09, x, y + q, gz - 0.38, DARK));
  return { ...K.o, gz, muzzle: m };
}
// the TOW launcher M220: launch tube, bridge clamp, the optical sight with its hand controls beside it on a traversing unit
export function tow(Q, P, D) {
  const K = kits(Q, P), { x, y, gz, fixed: f, turn: t, cradle: c, barrel: b } = K, { PAINT, DARK, METAL, GLASS, CAN } = t;
  f.lathe([[0.3, 0], [0.3, 0.02], [0.17, 0.035], [0.15, 0.03]], x, D, gz, PAINT, 'y', 28); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; f.add(f.cylY(0.014, 0.018, x + Math.sin(a) * 0.25, D + 0.034, gz + Math.cos(a) * 0.25, METAL, 6)); } for (const a of [0.7, 2.44, 3.84, 5.58]) f.rod(V(x + Math.sin(a) * 0.26, D + 0.02, gz + Math.cos(a) * 0.26), V(x + Math.sin(a) * 0.1, y - 0.24, gz + Math.cos(a) * 0.1), 0.018, PAINT, 8);
  t.lathe([[0.1, 0.02], [0.1, y - 0.24 - D], [0.15, y - 0.22 - D], [0.15, y - 0.17 - D], [0, y - 0.17 - D]], x, D, gz, PAINT, 'y', 24); for (const s of S2) t.slab([[gz - 0.1, y - 0.19], [gz + 0.1, y - 0.19], [gz + 0.05, y + 0.03], [gz - 0.05, y + 0.03]], x + s * 0.135, x + s * 0.165); 
  // bridge clamp and sight, tipping with the tube
  c.add(c.cylX(0.04, 0.36, x, y, gz, METAL, 14)); for (const q of [-0.16, 0.16]) c.lathe([[0.108, -0.03], [0.128, -0.03], [0.128, 0.03], [0.108, 0.03], [0.108, -0.03]], x, y, gz + q, PAINT, 'z', 26); c.add(c.box(0.06, 0.06, 0.4, x, y + 0.13, gz, PAINT), c.box(0.05, 0.05, 0.07, x + 0.05, y + 0.17, gz + 0.12, METAL));
  const sx = x - 0.29; c.add(c.box(0.2, 0.2, 0.36, sx, y - 0.02, gz + 0.02, PAINT), c.box(0.14, 0.13, 0.12, sx, y + 0.0, gz + 0.25, PAINT), c.box(0.2, 0.17, 0.26, sx, y + 0.17, gz + 0.02, PAINT), c.box(0.09, 0.05, 0.06, x - 0.17, y - 0.02, gz, METAL)); c.lathe([[0.056, 0], [0.056, 0.03], [0.045, 0.03], [0.045, 0.004]], sx, y, gz + 0.31, DARK, 'z', 20); c.add(c.cylZ(0.045, 0.004, sx, y, gz + 0.318, GLASS, 20)); c.lathe([[0.07, 0], [0.07, 0.028], [0.058, 0.028], [0.058, 0.004]], sx, y + 0.17, gz + 0.15, DARK, 'z', 20); c.add(c.cylZ(0.058, 0.004, sx, y + 0.17, gz + 0.158, GLASS, 20));
  c.rod(V(sx, y + 0.02, gz - 0.15), V(sx, y + 0.05, gz - 0.27), 0.026, DARK, 12); c.lathe([[0.03, -0.03], [0.042, -0.02], [0.042, 0.02], [0.02, 0.03]], sx, y + 0.053, gz - 0.28, DARK, '-z', 16); for (const s of S2) { c.add(c.box(0.02, 0.05, 0.06, sx + s * 0.09, y - 0.12, gz - 0.14, METAL), c.cylX(0.03, 0.03, sx + s * 0.115, y - 0.14, gz - 0.18, DARK, 14)); c.rod(V(sx + s * 0.115, y - 0.14, gz - 0.18), V(sx + s * 0.115, y - 0.1, gz - 0.27), 0.013, DARK, 8); }
  // the tube with the missile's container in it: rings, the flared front, the open rear
  b.lathe([[0.001, -0.6], [0.085, -0.6], [0.085, -0.72], [0.105, -0.73], [0.11, -0.7], [0.1, -0.66], [0.1, 0.62], [0.104, 0.64], [0.104, 0.7], [0.125, 0.78], [0.125, 0.8], [0.1, 0.8], [0.082, 0.7], [0.082, 0.66], [0.001, 0.66]], x, y, gz, PAINT, 'z', 30); for (const q of [-0.5, -0.3, 0.34, 0.54]) b.lathe([[0.098, -0.012], [0.109, -0.01], [0.109, 0.01], [0.098, 0.012]], x, y, gz + q, METAL, 'z', 28); b.add(b.cylZ(0.081, 0.006, x, y, gz + 0.664, CAN, 24), b.cylZ(0.084, 0.006, x, y, gz - 0.604, DARK, 24), b.box(0.03, 0.03, 0.3, x + 0.0, y + 0.107, gz + 0.42, PAINT)); b.handle(V(x + 0.09, y + 0.05, gz - 0.44), V(x + 0.09, y + 0.05, gz - 0.56), V(1, 0.4, 0).normalize(), 0.05, 0.008);
  return { ...K.o, gz, muzzle: 0.82, rOut: 0.13 };
}
// the Kalajengking's launcher: four containers in a tilting frame, the camera pod under it, the search radar's dome on a mast behind
export function quad(Q, P, D) {
  const K = kits(Q, P), { x, y, gz, fixed: f, turn: t, cradle: c, barrel: b } = K, { PAINT, DARK, METAL, GLASS, CAN } = t, z = P.z;
  f.lathe([[0.46, 0], [0.46, 0.06], [0.38, 0.09], [0.38, 0.03]], x, D, z, PAINT, 'y', 36); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; f.add(f.cylY(0.014, 0.02, x + Math.sin(a) * 0.425, D + 0.08, z + Math.cos(a) * 0.425, METAL, 6)); }
  t.lathe([[0, 0.03], [0.37, 0.03], [0.37, 0.13], [0.3, 0.18], [0, 0.18]], x, D, z, PAINT, 'y', 34); t.slab([[z - 0.34, D + 0.14], [z + 0.3, D + 0.14], [z + 0.2, D + 0.36], [z - 0.24, D + 0.36]], x - 0.24, x + 0.24); for (const s of S2) { t.slab([[z - 0.24, D + 0.3], [z + 0.2, D + 0.3], [gz + 0.1, y - 0.02], [gz, y + 0.08], [gz - 0.1, y - 0.02]], x + s * 0.4, x + s * 0.45); t.add(t.cylX(0.08, 0.05, x + s * 0.47, y - 0.02, gz, METAL, 20), t.box(0.2, 0.08, 0.36, x + s * 0.32, D + 0.32, z - 0.02, PAINT)); for (const q of [-0.13, 0, 0.1]) t.hex(V(x + s * 0.45, D + 0.36, z + q), V(s, 0, 0), 0.012); }
  // elevating jack, sensor pod ahead, dome on its post behind
  t.rod(V(x, D + 0.34, z - 0.18), V(x, y - 0.2, gz - 0.28), 0.045, PAINT, 14); t.rod(V(x, y - 0.3, gz - 0.24), V(x, y - 0.16, gz - 0.3), 0.03, METAL, 12);
  { const px = x - 0.02, py = D + 0.24, pz = z + 0.42; t.add(t.box(0.34, 0.24, 0.24, px, py, pz, PAINT), t.box(0.36, 0.02, 0.3, px, py + 0.13, pz + 0.02, PAINT)); for (const [dx, dy, r] of [[-0.09, 0.02, 0.06], [0.07, 0.05, 0.04], [0.07, -0.05, 0.03]]) { t.lathe([[r + 0.014, 0], [r + 0.014, 0.024], [r, 0.024], [r, 0.004]], px + dx, py + dy, pz + 0.12, DARK, 'z', 20); t.add(t.cylZ(r, 0.004, px + dx, py + dy, pz + 0.127, GLASS, 20)); } }
  { const px = x, pz = z - 0.36; t.rod(V(px, D + 0.16, pz), V(px, y + 0.2, pz), 0.04, PAINT, 14); t.lathe([[0.001, 0], [0.13, 0], [0.15, 0.03], [0.15, 0.1], [0.12, 0.18], [0.06, 0.225], [0.001, 0.235]], px, y + 0.2, pz, PAINT, 'y', 28); }
  for (const s of S2) smokeBank(t, V(x + s * 0.66, D + 0.3, z + 0.02), s, { n: 4, foot: V(x + s * 0.4, D + 0.3, z - 0.02) });
  // frame and the four containers: end caps, bands, plugs, lettering strips
  const w = 0.2, L0 = -0.62, L1 = 0.88; for (const q of [-0.38, 0.1, 0.55]) { c.add(c.box(0.06, 0.06, 0.04, x, y, gz + q, PAINT)); for (const s of S2) c.add(c.box(0.76, 0.03, 0.06, x, y + s * 0.215, gz + q, PAINT), c.box(0.03, 0.43, 0.06, x + s * 0.375, y, gz + q, PAINT)); c.add(c.box(0.72, 0.018, 0.05, x, y, gz + q, PAINT)); } for (const s of S2) c.add(c.box(0.03, 0.05, 0.98, x + s * 0.385, y - 0.02, gz + 0.09, PAINT));
  { const a = gz + L0 + 0.03, e = gz + L1 - 0.1, m = (a + e) / 2, l = e - a; // the armoured box round them: bolted plates, ribs, a hinged side cover, lifting eyes, the mouths' frame with its dark ground
    for (const s of S2) { c.add(c.box(0.02, 0.47, l, x + s * 0.4, y, m, PAINT), c.box(0.82, 0.02, l, x, y + s * 0.235, m, PAINT)); c.add(c.box(0.026, 0.3, 0.62, x + s * 0.408, y, m - 0.12, PAINT)); for (let i = 0; i < 9; i++) for (const v of S2) c.hex(V(x + s * 0.41, y + v * 0.205, a + 0.05 + (l - 0.1) * i / 8), V(s, 0, 0), 0.009); for (const v of S2) for (const q of [-0.26, 0, 0.26]) c.hex(V(x + s * 0.421, y + v * 0.125, m - 0.12 + q), V(s, 0, 0), 0.008);
      for (const q of [-0.2, 0.2]) c.add(c.box(0.03, 0.05, 0.09, x + s * 0.424, y + 0.14, m - 0.12 + q, METAL)); c.handle(V(x + s * 0.421, y - 0.07, m - 0.22), V(x + s * 0.421, y - 0.07, m - 0.02), V(s, 0, 0), 0.035, 0.008); for (const q of [a + 0.12, e - 0.12]) c.eye(x + s * 0.3, y + 0.245, q); for (const q of [a, e]) c.add(c.box(0.045, 0.51, 0.045, x + s * 0.395, y, q, PAINT), c.box(0.83, 0.045, 0.045, x, y + s * 0.235, q, PAINT)); }
    c.add(c.box(0.78, 0.45, 0.012, x, y, e - 0.03, DARK), c.box(0.78, 0.45, 0.012, x, y, a + 0.03, DARK)); for (const q of [-0.4, 0, 0.4]) c.add(c.box(0.78, 0.022, 0.035, x, y + 0.25, m + q, PAINT)); for (const s of S2) c.add(c.box(0.09, 0.004, 0.05, x + s * 0.2, y + 0.248, e - 0.2, [0.5, 0.36, 0.03])); }
  for (const s of S2) for (const v of S2) { const X = x + s * 0.18, Y = y + v * 0.105; b.lathe([[0.001, L0], [0.07, L0], [0.088, L0 + 0.03], [0.096, L0 + 0.03], [0.096, L0 + 0.09], [0.088, L0 + 0.1], [0.088, L1 - 0.12], [0.098, L1 - 0.11], [0.098, L1], [0.084, L1], [0.084, L1 - 0.03], [0.001, L1 - 0.02]], X, Y, gz, PAINT, 'z', 26); b.lathe([[0.083, 0], [0.05, 0.012], [0.001, 0.016]], X, Y, gz + L1 - 0.03, CAN, 'z', 22); b.add(b.box(0.035, 0.012, 0.22, X, Y + 0.09, gz + 0.3, CAN)); b.lathe([[0.001, 0], [0.05, 0], [0.05, 0.015], [0.001, 0.02]], X, Y, gz + L0, DARK, '-z', 16); }
  return { ...K.o, gz, muzzle: L1 + 0.02, rOut: 0.3 };
}
