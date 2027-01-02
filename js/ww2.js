// The KV-2 and the T-34/76 of the workshop: turrets of their own shape (tur.type), stretched to the blueprint's sizes, gun mantlets,
// and the fittings of their hulls (hull.cab). Metres, x left +, y up, z forward. Used by builder.js, whose drawing tools come as Q
import * as THREE from 'three';
import { tagAer, whipGeo } from './aerial.js';
import { boatKit, dishKit } from './o279.js';
import { PACK_T, isPack, packMant, packTurret } from './pack.js';
import { MBT_T, isMbt, mbtHull, mbtMant, mbtTurret } from './mbt.js';
export { hullBars, isMbt, mbtCage, mbtExhaust, wedges } from './mbt.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, u) => a + (b - a) * u;
// W, Lf, Lr, H: the size it was drawn at. sec: [z, [half width, height] x 3] from the front to the rear; gun: height of the bore / H;
// cup, hat, sgt: places on the roof [x, z] at that size, their radius; rim: the commander's hatch ring [outer, inner radius, height]
export const OWN_T = {
  kv2: { W: 1.96, Lf: 1.55, Lr: 1.6, H: 1.5, gun: 0.6, mw: 0.66, mh: 0.66, out: 0.62, rim: [0.33, 0.275, 0.07], cup: [-0.4, -0.55, 0.36], hat: [0.42, -0.2, 0.24], sgt: [0.5, 0.45, 0.14],
    sec: [[1.55, [0.62, 0], [0.62, 0.03], [0.615, 0.06]], [1.13, [0.86, 0], [0.7, 0.75], [0.59, 1.5]], [0.72, [0.98, 0], [0.97, 0.75], [0.94, 1.5]], [-1.1, [0.98, 0], [0.96, 0.75], [0.92, 1.5]], [-1.6, [0.62, 0], [0.61, 0.75], [0.6, 1.5]]] },
  t34: { W: 1.94, Lf: 1.02, Lr: 1.2, H: 0.64, gun: 0.56, mw: 0.5, mh: 0.4, out: 0.52, rim: [0.315, 0.27, 0.05], cup: [-0.34, -0.3, 0.3], hat: [0.34, -0.3, 0.3], sgt: [0.36, 0.38, 0.13],
    sec: [[1.02, [0.6, 0], [0.59, 0.03], [0.58, 0.06]], [0.7, [0.79, 0], [0.66, 0.32], [0.5, 0.64]], [-0.12, [0.97, 0], [0.86, 0.32], [0.74, 0.64]], [-0.96, [0.66, 0], [0.56, 0.32], [0.47, 0.64]], [-1.2, [0.5, 0], [0.49, 0.03], [0.48, 0.06]]] },
  o279: { W: 2.5, Lf: 1.5, Lr: 1.6, H: 0.8, gun: 0.5, mw: 0.56, mh: 0.46, out: 0.42, cast: true, rim: [0.33, 0.275, 0.1], cup: [0.44, -0.12, 0.36], hat: [-0.42, -0.2, 0.3], sgt: [0.36, 0.55, 0.16],
    sec: [[1.5, [0.42, 0], [0.4, 0.14], [0.28, 0.3]], [1.4, [0.66, 0], [0.62, 0.24], [0.38, 0.48]], [1.15, [0.9, 0], [0.83, 0.34], [0.48, 0.62]], [0.8, [1.1, 0], [1.0, 0.4], [0.62, 0.72]], [0.4, [1.22, 0], [1.1, 0.43], [0.74, 0.78]], [0, [1.25, 0], [1.13, 0.44], [0.78, 0.8]], [-0.4, [1.21, 0], [1.09, 0.43], [0.74, 0.79]], [-0.8, [1.08, 0], [0.96, 0.4], [0.62, 0.73]], [-1.15, [0.86, 0], [0.77, 0.34], [0.48, 0.63]], [-1.42, [0.58, 0], [0.52, 0.25], [0.33, 0.5]], [-1.6, [0.32, 0], [0.29, 0.16], [0.2, 0.34]]] },
  ...PACK_T, // the vehicles traced from blueprints: pack.js
  ...MBT_T, // T-62, T-72B3, Leopard 2A4: mbt.js
};
const zMap = (O, tu) => z => z > 0 ? z * tu.Lf / O.Lf : z * tu.Lr / O.Lr;
export function ownSecs(tu) { const O = OWN_T[tu.type], z = zMap(O, tu), kx = tu.W / O.W, ky = tu.H / O.H; return { sec: O.sec.map(([q, ...p]) => ({ z: z(q), p: p.map(([x, y]) => [x * kx, y * ky]) })), ft: {} }; }
export function ownPlace(tu, id) { const O = OWN_T[tu.type], [x, z, r] = O[id]; return [x * tu.W / O.W, zMap(O, tu)(z), r]; }
// where the front plate stands at a height over the ring (it leans back from its foot to the roof's edge)
export function ownFront(tu, y) { const s = ownSecs(tu).sec; if (OWN_T[tu.type].walk) { for (let i = 0; i + 1 < s.length; i++) { const a = s[i].p[2][1], b = s[i + 1].p[2][1]; if (y <= a) return s[i].z; if (y <= b) return lerp(s[i].z, s[i + 1].z, (y - a) / Math.max(1e-6, b - a)); if (b < a) break; } return 0; } return lerp(s[0].z, s[1].z, Math.min(1, Math.max(0, (y - s[0].p[2][1]) / (s[1].p[2][1] - s[0].p[2][1])))); }
export const turnY = (Q, pts, x, y, z, col, seg = 22) => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(Math.max(a, 1e-4), b)), seg); g.translate(x, y, z); return Q.paint(g, col); };
export const bar = (Q, a, b, r, col) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return Q.paint(g, col); };
// a grab handle standing off a wall: from a to b, off along n
export const handle = (Q, o, a, b, n, h = 0.07) => { const A = a.clone().addScaledVector(n, h), B = b.clone().addScaledVector(n, h); o.push(bar(Q, a, A, 0.012, Q.PAINT), bar(Q, b, B, 0.012, Q.PAINT), bar(Q, A, B, 0.012, Q.PAINT)); };
export const bolts = (Q, o, c, n, u, v, w, h, nu, nv, r = 0.018) => { for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { if (i && i < nu && j && j < nv) continue; o.push(Q.orientedBox(r * 1.7, r * 1.7, 0.03, c.clone().addScaledVector(u, (i / nu - 0.5) * w).addScaledVector(v, (j / nv - 0.5) * h), n, Q.PAINT)); } };
export const dome = (Q, o, x, y, z, r, h) => o.push(turnY(Q, [[0, h + r * 0.8], [r * 0.45, h + r * 0.68], [r * 0.85, h + r * 0.3], [r, h], [r, 0.02], [r * 1.25, 0.02], [r * 1.25, -0.03]].reverse(), x, y, z, Q.PAINT));
export const hatch = (Q, o, x, y, z, r, a = 0) => { o.push(turnY(Q, [[r + 0.03, -0.03], [r + 0.03, 0.02], [r, 0.025], [r, 0.045], [r * 0.9, 0.06], [0, 0.066]], x, y, z, Q.PAINT, 26)); const c = Math.cos(a), s = Math.sin(a); for (const q of [-0.09, 0.09]) o.push(Q.boxM(0.05, 0.05, 0.14, x + q * c - s * (r + 0.01), y + 0.03, z - q * s - c * (r + 0.01), Q.PAINT, a)); o.push(Q.boxM(0.16, 0.02, 0.02, x + s * r * 0.45, y + 0.09, z + c * r * 0.45, Q.METAL, a)); };

// the turret's own fittings: hat = the second roof hatch, sgt = the gunner's periscope, roof(x, z) = height of the roof there
export function turretKit(Q, tu, { ty0, tz, hat, sgt, cup, roof, plain, wall: hit, era, rk, smoke, mg }) {
  if (isPack(tu.type)) return packTurret(Q, tu, { ty0, tz });
  if (isMbt(tu.type)) return mbtTurret(Q, tu, OWN_T[tu.type], { ty0, tz, hat, sgt, cup, roof, wall: hit, era, rk, smoke, mg, kz: zMap(OWN_T[tu.type], tu) });
  const o = [], S = ownSecs(tu).sec, P = (i, k, s) => V(s * S[i].p[k][0], S[i].p[k][1] + ty0, S[i].z + tz), H = tu.H, kz = zMap(OWN_T[tu.type], tu), kx = tu.W / OWN_T[tu.type].W;
  // a spot on side plate i (between sections i and i + 1): u along it from the front, v up; n = outward
  const wall = (i, u, v, s) => { const a = P(i, 0, s).lerp(P(i, 2, s), v), b = P(i + 1, 0, s).lerp(P(i + 1, 2, s), v), c = a.clone().lerp(b, u), up = P(i, 2, s).lerp(P(i + 1, 2, s), u).sub(P(i, 0, s).lerp(P(i + 1, 0, s), u)).normalize(), al = b.sub(a).normalize(), n = al.clone().cross(up).normalize(); if (n.x * s < 0) n.negate(); return { c, n, up, al }; };
  const top = (x, z) => { const y = roof(x, z); return y === null ? ty0 + H : y; };
  if (tu.type === 'o279') { dishKit.tz = tz; // (wall: u from the middle of the front half, 0, to the middle of the rear half, 1)
    const at = (u, v, s) => { const f = Math.min(8.98, Math.max(1.02, 3 + u * 4)), i = f | 0, w = wall(i, f - i, v, s); return w; }; return dishKit(Q, { hat, sgt, cup, wall: at, ty0, H, top: (x, z) => roof(x, tz + z), k: tu.Lr / 1.6 }); }
  dome(Q, o, sgt.x, sgt.y, sgt.z, 0.105, 0.09); o.push(Q.boxM(0.1, 0.05, 0.03, sgt.x, sgt.y + 0.1, sgt.z + 0.1, Q.GLASS));
  if (tu.type === 'kv2') {
    hatch(Q, o, hat.x, hat.y, hat.z, 0.2, Math.PI / 2);
    for (const [x, z] of [[-0.5, 0.45], [0.66, -0.62], [-0.66, -0.98], [0.34, -1.15]]) dome(Q, o, x * kx, top(x * kx, tz + kz(z)), tz + kz(z), 0.075, 0.05); // periscopes
    for (const [x, z] of [[-0.62, 0.62], [0.62, 0.62], [0, -1.35]]) { const X = x * kx, Z = tz + kz(z), y = top(X, Z); o.push(Q.boxM(0.05, 0.13, 0.1, X, y + 0.05, Z, Q.PAINT), Q.cylX(0.028, 0.056, X, y + 0.08, Z, Q.DARK, 10)); } // lifting eyes
    if (!plain) for (const s of [1, -1]) { // ladder rungs up both walls, foot rails, the seams' rivets, a vision slit and its pistol port
      for (const u of [0.1, 0.9]) for (const v of [0.24, 0.5, 0.76]) { const a = wall(2, u - 0.05, v, s), b = wall(2, u + 0.05, v, s); handle(Q, o, a.c, b.c, a.n); }
      const w = wall(2, 0.4, 0.68, s); o.push(Q.orientedBox(0.24, 0.1, 0.04, w.c, w.n, Q.PAINT), Q.orientedBox(0.15, 0.025, 0.05, w.c, w.n, Q.DARK)); const p = wall(2, 0.4, 0.52, s); o.push(Q.orientedBox(0.1, 0.1, 0.05, p.c, p.n, Q.METAL));
      for (let j = 0; j < 9; j++) for (const u of [0.035, 0.965]) { const q = wall(2, u, 0.06 + j * 0.11, s); o.push(Q.orientedBox(0.028, 0.028, 0.03, q.c, q.n, Q.PAINT)); }
      for (let j = 0; j < 12; j++) { const q = wall(2, 0.06 + j * 0.08, 0.035, s); o.push(Q.orientedBox(0.028, 0.028, 0.03, q.c, q.n, Q.PAINT)); } }
    // the big door in the back plate, through which the gun was taken out: bolted, two hinges, a pistol port
    { const z = S[4].z + tz, y = ty0 + H * 0.55, w = 0.8 * kx, h = H * 0.56, n = V(0, 0, -1); o.push(Q.orientedBox(w, h, 0.09, V(0, y, z), n, Q.PAINT)); bolts(Q, o, V(0, y, z - 0.05), n, V(1, 0, 0), V(0, 1, 0), w - 0.1, h - 0.1, 5, 5);
      for (const q of [-0.27, 0.27]) o.push(Q.cylY(0.035, 0.18, w / 2 + 0.03, y + q * h, z - 0.03, Q.METAL, 10)); o.push(Q.cylZ(0.06, 0.06, -0.12 * kx, y + 0.1, z - 0.06, Q.METAL, 12)); }
  } else {
    hatch(Q, o, hat.x, hat.y, hat.z, 0.265, 0);
    { const z = tz + kz(-0.72), y = top(0, z); o.push(turnY(Q, [[0.2, -0.04], [0.2, 0.05], [0.16, 0.1], [0.07, 0.125], [0, 0.13]], 0, y, z, Q.PAINT, 20)); } // ventilator's dome
    { const x = -0.3 * kx, z = tz + kz(0.38); dome(Q, o, x, top(x, z), z, 0.08, 0.05); }
    if (!plain) { for (const s of [1, -1]) {
      for (const [i, u0, u1] of [[1, 0.2, 0.85], [2, 0.12, 0.8]]) { const a = wall(i, u0, 0.8, s), b = wall(i, u1, 0.8, s); handle(Q, o, a.c, b.c, a.n, 0.06); } // grab rails for riding infantry
      const w = wall(1, 0.5, 0.56, s); o.push(Q.orientedBox(0.24, 0.1, 0.05, w.c, w.n, Q.PAINT), Q.orientedBox(0.15, 0.022, 0.06, w.c, w.n, Q.DARK)); const p = wall(2, 0.45, 0.42, s); o.push(Q.orientedBox(0.11, 0.11, 0.05, p.c, p.n, Q.METAL));
      for (const i of [1, 3]) { const q = P(i, 2, s).lerp(P(i, 0, s), 0.12); o.push(Q.boxM(0.04, 0.09, 0.09, q.x + s * 0.015, q.y, q.z, Q.PAINT)); } }
      const a = P(3, 2, 1).lerp(P(4, 2, 1), 0.3), b = P(3, 2, -1).lerp(P(4, 2, -1), 0.3); handle(Q, o, a.multiply(V(0.7, 1, 1)), b.multiply(V(0.7, 1, 1)), V(0, 0.35, -0.94), 0.06); const c = P(3, 2, 1).lerp(P(4, 2, 1), 0.55); o.push(Q.cylZ(0.055, 0.12, 0, c.y, c.z, Q.METAL, 12)); }
  }
  return o;
}
// the armour round the gun, in the gun's own part: it tips with it. z = the front plate at the bore's height, z1 = where the tube comes out
export function mantKit(Q, type, { gx, gy, z, z1, mw, mh, k }) {
  if (isPack(type)) return packMant(Q, type, { gx, gy, z, k });
  if (isMbt(type)) return mbtMant(Q, type, { gx, gy, z, z1, mw, mh, k });
  const o = [], ring = (z, w, h, c = 0.18) => [[-w / 2 + c * w, -h / 2], [w / 2 - c * w, -h / 2], [w / 2, -h / 2 + c * h], [w / 2, h / 2 - c * h], [w / 2 - c * w, h / 2], [-w / 2 + c * w, h / 2], [-w / 2, h / 2 - c * h], [-w / 2, -h / 2 + c * h]].map(([x, y]) => V(gx + x, gy + y, z));
  const hull = L => { const f = [{ pts: L[0].slice().reverse(), lab: 'b' }, { pts: L[L.length - 1], lab: 'f' }]; for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < 8; j++) { const q = (j + 1) % 8; f.push({ pts: [L[i][j], L[i][q], L[i + 1][q], L[i + 1][j]], lab: 's' }); } o.push(Q.solidGeo(f, Q.PAINT)); };
  const drum = (r, w, zc, yc = gy) => { const g = new THREE.CylinderGeometry(r, r, w, 30); g.rotateZ(Math.PI / 2); g.translate(gx, yc, zc); o.push(Q.paint(g, Q.PAINT)); };
  if (type === 'o279') { // a cast collar and the round snout over the recoil gear
    const lathe = (pts, sx) => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 28); g.rotateX(Math.PI / 2); g.scale(sx, 1, 1); g.translate(gx, gy, z); o.push(Q.paint(g, Q.PAINT)); }, r = mh / 2;
    lathe([[r * 1.12, -0.3], [r * 1.12, 0.02], [r * 1.02, 0.09], [r * 0.9, 0.12]], mw / mh); lathe([[r * 0.92, -0.1], [r * 0.9, 0.16], [r * 0.78, 0.27], [r * 0.62, z1 - z - 0.03], [r * 0.5, z1 - z], [0.01, z1 - z]], 1.08);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; o.push(Q.boxM(0.03, 0.03, 0.03, gx + Math.cos(a) * r * 1.0 * mw / mh, gy + Math.sin(a) * r * 1.0, z + 0.1, Q.PAINT)); }
    o.push(Q.cylZ(0.07, 0.14, gx + mw * 0.72, gy + 0.03, z + 0.0, Q.PAINT, 16), Q.cylZ(0.045, 0.02, gx + mw * 0.72, gy + 0.03, z + 0.075, Q.GLASS, 16));
  } else if (type === 'kv2') { // a broad curved mask with bolted edges, and the tapered box over the recoil gear
    const r = 0.5 * k, w = 0.98 * k, zc = z - r + 0.27; drum(r, w, zc); for (const s of [1, -1]) { o.push(Q.cylX(r + 0.02, 0.06, gx + s * (w / 2 - 0.04), gy, zc, Q.PAINT, 30)); for (let i = -4; i <= 4; i++) { const a = i * 0.24; o.push(Q.orientedBox(0.035, 0.035, 0.03, V(gx + s * (w / 2 - 0.04), gy + Math.sin(a) * (r + 0.025), zc + Math.cos(a) * (r + 0.025)), V(0, Math.sin(a), Math.cos(a)), Q.PAINT)); } }
    hull([ring(z - 0.1, mw, mh * 1.05), ring(z + 0.24, mw * 0.94, mh), ring(z1, mw * 0.62, mh * 0.62, 0.25)]);
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) o.push(Q.boxM(0.03, 0.035, 0.035, gx + s * mw * 0.475, gy + (i - 1) * mh * 0.28, z + 0.2, Q.PAINT));
  } else { // the rounded cheeks either side of the gun and the wedge-shaped cover of the recoil gear
    const r = 0.235 * k; for (const s of [1, -1]) { const g = new THREE.SphereGeometry(r, 20, 12); g.scale(0.6, 1, 1); g.translate(gx + s * 0.4 * k, gy - 0.02, z + 0.02); o.push(Q.paint(g, Q.PAINT), Q.cylX(r, 0.34 * k, gx + s * 0.23 * k, gy - 0.02, z + 0.02, Q.PAINT, 26)); }
    hull([ring(z - 0.08, mw * 0.72, mh * 1.12, 0.08), ring(z + 0.2, mw * 0.7, mh * 1.05, 0.08), ring(z + 0.3, mw * 0.6, mh * 0.82, 0.12), ring(z1, mw * 0.5, mh * 0.62, 0.2)]);
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) o.push(Q.boxM(0.02, 0.03, 0.03, gx + s * mw * 0.355, gy + (i - 1) * mh * 0.34, z + 0.05 + j * 0.12, Q.PAINT));
    o.push(Q.boxM(0.06, 0.05, 0.03, gx + mw * 0.2, gy + mh * 0.3, z + 0.27, Q.DARK)); // the sight's opening
  }
  return o;
}
// the hull's fittings. on(x, z) = { y, n } of the front plate; top(z) = the deck; wall(y, z) = half width; swept = radius the turret needs
export function hullKit(Q, cab, { W, yt, yb, yn, zN, zfT, zrT, zR0, tz, swept, on, top, wall, trackX, tw, ends, tail, fend, front, secs, runTop, skirt }) {
  if (isMbt(cab)) return mbtHull(Q, cab, { W, yt, yb, zN, zfT, zrT, zR0, tz, swept, on, top, trackX, tw, ends, tail, fend, front, runTop, skirt });
  if (cab === 'o279') return boatKit(Q, { S: secs, yt, zfT, zR0, tz, swept, on, top });
  const o = [], plate = (x, z, w, h, t, col = Q.PAINT, up = 0) => { const p = on(x, z); if (p) o.push(Q.orientedBox(w, h, t, V(x, p.y, z).addScaledVector(p.n, up), p.n, col)); return p; };
  const hook = (x, y, z, d) => { o.push(Q.boxM(0.05, 0.13, 0.13, x, y, z + d * 0.04, Q.PAINT), Q.boxM(0.05, 0.05, 0.1, x, y - 0.05, z + d * 0.12, Q.METAL), Q.boxM(0.05, 0.11, 0.04, x, y - 0.01, z + d * 0.16, Q.METAL)); };
  const ball = (x, z, r, l) => { const p = on(x, z); if (!p) return; const c = V(x, p.y, z), g = new THREE.SphereGeometry(r, 18, 12); g.translate(c.x, c.y, c.z); o.push(Q.paint(g, Q.PAINT), Q.orientedBox(r * 2.5, r * 2.5, 0.06, c, p.n, Q.PAINT), Q.cylZ(0.035, l * 0.7, x, c.y + 0.02, z + r + l * 0.25, Q.PAINT, 12), Q.cylZ(0.014, l, x, c.y + 0.02, z + r + l * 0.5, Q.DARK, 8)); };
  const lamp = (x, y, z) => o.push(Q.cylZ(0.1, 0.1, x, y, z, Q.PAINT, 18), Q.cylZ(0.088, 0.02, x, y, z + 0.052, Q.LAMP, 18), Q.boxM(0.03, 0.14, 0.05, x, y - 0.1, z - 0.02, Q.METAL));
  const horn = (x, z) => { const p = on(x, z); if (p) lamp(x, p.y + 0.15, z + 0.03); };
  if (cab === 'kv') {
    const zv = Math.min(zN - 0.35, Math.max(zfT + 0.18, zfT + (zN - zfT) * 0.32)), pv = on(0, zv); // the upright driver's plate over the flat glacis
    if (pv) { const h = Math.max(0.12, yt - pv.y), y = yt - h / 2;
      const pts = [[zfT - 0.02, yt - 0.03], [zfT - 0.02, yt + 0.012], [zv - h * 0.42, yt + 0.012], [zv + 0.02, pv.y - 0.02]].map(([z, yy]) => new THREE.Vector2(-z, yy)), g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: W - 0.02, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(-W / 2 + 0.01, 0, 0); o.push(Q.paint(g.index ? g.toNonIndexed() : g, Q.PAINT));
      const n = V(0, h * 0.42, h).normalize(), c = V(0, y, zv - h * 0.21), at = (x, v = 0) => V(x, c.y + v, c.z - v * 0.42);
      o.push(Q.orientedBox(0.46, Math.min(0.24, h * 0.7), 0.06, at(0.02), n, Q.PAINT), Q.orientedBox(0.3, 0.05, 0.08, at(0.02, 0.02), n, Q.GLASS)); for (const s of [1, -1]) o.push(Q.cylX(0.022, 0.1, 0.02 + s * 0.2, at(0, 0.1).y, at(0, 0.1).z + 0.04, Q.METAL, 8));
      const b = at(W * 0.3), g2 = new THREE.SphereGeometry(0.12, 18, 12); g2.translate(b.x, b.y, b.z); o.push(Q.paint(g2, Q.PAINT), Q.cylZ(0.035, 0.3, b.x, b.y, b.z + 0.2, Q.PAINT, 12), Q.cylZ(0.014, 0.46, b.x, b.y, b.z + 0.32, Q.DARK, 8)); lamp(-W * 0.33, pv.y + 0.13, zv + 0.12); }
    for (let i = 0; i < 13; i++) { const x = (i / 12 - 0.5) * (W - 0.1); plate(x, zN - 0.07, 0.034, 0.034, 0.03); } for (const s of [1, -1]) hook(s * W * 0.3, yn - 0.28, front(yn - 0.28), 1);
    if (zfT - 0.35 > tz + swept * 0.62) hatch(Q, o, 0.02, top(zfT - 0.3), zfT - 0.3, 0.26); // radio operator's hatch, ahead of the turret
    // engine deck: the domed cover, two round transmission covers, inlets beside them, the ledge at the stern
    const zb = zrT + 0.42, ze = Math.max(zb + 0.62, tz - swept - 0.42); if (ze > zb + 0.6 && ze < zfT) o.push(turnY(Q, [[0.42, -0.02], [0.42, 0.03], [0.36, 0.05], [0.26, 0.11], [0, 0.14]], 0, top(ze) + 0.02, ze, Q.PAINT, 30));
    for (const s of [1, -1]) { hatch(Q, o, s * W * 0.25, top(zb), zb, 0.27, Math.PI); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.4; o.push(Q.cylY(0.018, 0.05, s * W * 0.25 + Math.cos(a) * 0.32, top(zb) + 0.02, zb + Math.sin(a) * 0.32, Q.PAINT, 6)); }
      hook(s * W * 0.33, (yt + yb) / 2 - 0.05, tail((yt + yb) / 2 - 0.05), -1); }
    for (let i = 0; i < 15; i++) o.push(Q.boxM(0.03, 0.03, 0.03, (i / 14 - 0.5) * (W - 0.1), top(zrT + 0.08) + 0.01, zrT + 0.08, Q.PAINT));
    if (fend) { const { y, x0, x1, z0, z1 } = fend, xm = (x0 + x1) / 2, w = (x1 - x0) * 0.86, L = z1 - z0; // stowage bins along the fenders, a tow rope
      for (const [s, u, l] of [[1, 0.6, 0.95], [1, 0.32, 0.8], [-1, 0.62, 0.95], [-1, 0.3, 0.62]]) { const z = z0 + L * u; o.push(Q.boxM(w, 0.2, l, s * xm, y + 0.1, z, Q.PAINT), Q.boxM(w + 0.025, 0.025, l + 0.025, s * xm, y + 0.205, z, Q.PAINT)); for (const q of [-0.3, 0.3]) o.push(Q.boxM(0.025, 0.08, 0.05, s * (xm + w / 2 + 0.01), y + 0.17, z + q * l, Q.METAL)); }
      const R = [V(-xm, y + 0.03, z1 - L * 0.06), V(-xm - 0.1, y + 0.03, z1 - L * 0.12), V(-xm + 0.05, y + 0.03, z1 - L * 0.17), V(-xm - 0.05, y + 0.03, z1 - L * 0.2)]; o.push(Q.paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(R), 14, 0.018, 7), Q.METAL)); }
    return o;
  }
  // T-34: driver's hatch and the ball machine gun in the glacis, tow hooks, lamp, horn
  const zm = (u) => zfT + (zN - zfT) * u, dx = W * 0.28, zd = Math.max(zm(0.36), tz + 1.05); { const p = plate(dx, zd, 0.62, 0.62, 0.06); plate(dx, zd, 0.54, 0.54, 0.05, Q.PAINT, 0.03);
    if (p) { const u = V(0, p.n.z, -p.n.y), c = V(dx, p.y, zd); for (const s of [1, -1]) { const e = c.clone().addScaledVector(u, 0.12).addScaledVector(p.n, 0.07).add(V(s * 0.13, 0, 0)); o.push(Q.orientedBox(0.17, 0.15, 0.09, e, p.n, Q.PAINT), Q.orientedBox(0.12, 0.035, 0.1, e.clone().addScaledVector(u, -0.05), p.n, Q.GLASS)); const q = c.clone().addScaledVector(u, 0.32).addScaledVector(p.n, 0.03).add(V(s * 0.2, 0, 0)); o.push(Q.cylX(0.03, 0.13, q.x, q.y, q.z, Q.METAL, 10)); } } }
  ball(-W * 0.27, zm(0.42), 0.15, 0.42); horn(dx + W * 0.24, zm(0.6)); for (const s of [1, -1]) { const z = zm(0.86), p = on(s * W * 0.36, z); if (p) hook(s * W * 0.36, p.y + 0.02, z + 0.03, 1); }
  // spare links across the glacis's foot, engine cover with its hump, side inlets, round cover in the tail plate
  for (const x of [-0.18, 0.18]) plate(x, zm(0.82), 0.3, 0.16, 0.07, Q.METAL, 0.02);
  const zc = zrT + 1.35; if (zc + 0.4 < tz + swept * 0.2) o.push(Q.boxM(0.62, 0.05, 0.62, 0, top(zc) + 0.02, zc, Q.PAINT), Q.boxM(0.2, 0.02, 0.02, 0, top(zc) + 0.07, zc - 0.2, Q.METAL));
  for (const s of [1, -1]) { const x = Math.max(0.5, wall(yt - 0.03, zrT + 1.1) - 0.2); o.push(Q.boxM(0.2, 0.04, 1.15, s * x, top(zrT + 1.1) + 0.02, zrT + 1.1, Q.PAINT)); for (let i = 0; i < 12; i++) o.push(Q.boxM(0.16, 0.03, 0.03, s * x, top(zrT + 1.1) + 0.04, zrT + 0.6 + i * 0.09, Q.DARK)); }
  { const y = (yt + yb) / 2 + 0.16, y2 = y + 0.02, z = tail(y), a = tail(y - 0.1), n = V(0, (tail(y + 0.1) - a) / 0.2, -1).normalize(); if (n.y < 0) n.y *= -1; const g = new THREE.CylinderGeometry(0.23, 0.23, 0.05, 24); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); g.translate(0, y2, z); o.push(Q.paint(g, Q.PAINT)); for (let i = 0; i < 8; i++) { const q = i / 8 * 6.283, d = V(Math.cos(q) * 0.2, 0, 0).addScaledVector(V(0, -n.z, n.y), Math.sin(q) * 0.2); o.push(Q.orientedBox(0.03, 0.03, 0.035, V(0, y2, z).add(d).addScaledVector(n, 0.025), n, Q.PAINT)); } for (const s of [1, -1]) hook(s * W * 0.36, yb + 0.3, tail(yb + 0.3), -1); }
  // mudguards bent round the ends of the tracks
  for (const [e, d] of [[ends[0], 1], [ends[1], -1]]) { const R = (e.r || e.rr) + 0.13, p = [], q = [], m = 9, a1 = d > 0 ? 1.15 : 0.75; p.push([e.z - d * 0.25, e.y + R]); q.push([e.z - d * 0.25, e.y + R - 0.02]); for (let i = 0; i <= m; i++) { const a = i / m * a1; p.push([e.z + d * Math.sin(a) * R, e.y + Math.cos(a) * R]); q.push([e.z + d * Math.sin(a) * (R - 0.02), e.y + Math.cos(a) * (R - 0.02)]); }
    const g0 = new THREE.ExtrudeGeometry(new THREE.Shape([...p, ...q.reverse()].map(([z, y]) => new THREE.Vector2(-z, y))), { depth: tw + 0.06, bevelEnabled: false }); g0.rotateY(Math.PI / 2); for (const s of [1, -1]) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); g.translate(s * trackX - tw / 2 - 0.03, 0, 0); o.push(Q.paint(g, Q.PAINT)); } }
  // sloped sides: three oil and fuel drums, saw and grab rails
  const lie = (z0, z1, v, r) => { const y = yt - v, x = Math.max(wall(y, z0), wall(y, z1)); return { y, x: x + r * 0.8, x0: x }; };
  for (const [s, z] of [[1, zrT + 0.75], [-1, zrT + 0.75], [-1, zrT + 1.85]]) { const r = 0.17, l = 0.85, q = lie(z - l / 2, z + l / 2, 0.2, r); o.push(Q.cylZ(r, l, s * q.x, q.y + 0.04, z, Q.PAINT, 22)); for (const e of [-0.3, 0.3]) o.push(Q.cylZ(r + 0.012, 0.045, s * q.x, q.y + 0.04, z + e, Q.METAL, 22), Q.boxM(0.2, 0.03, 0.05, s * (q.x - 0.03), q.y - r + 0.02, z + e, Q.METAL)); o.push(Q.cylZ(0.035, l + 0.05, s * q.x, q.y + 0.1, z, Q.PAINT, 10)); }
  { const z = zrT + 2.1, l = 1.1, q = lie(z - l / 2, z + l / 2, 0.3, 0.12); o.push(Q.boxM(0.2, 0.2, l, q.x + 0.02, q.y, z, Q.PAINT), Q.boxM(0.215, 0.02, l + 0.02, q.x + 0.02, q.y + 0.09, z, Q.PAINT)); for (const e of [-0.35, 0.35]) o.push(Q.boxM(0.23, 0.215, 0.04, q.x + 0.02, q.y, z + e, Q.METAL)); }
  for (const s of [1, -1]) { const z0 = zfT - 0.85, z1 = zfT - 0.15, y = yt - 0.14; handle(Q, o, V(s * wall(y, z0), y, z0), V(s * wall(y, z1), y, z1), V(s * 0.75, 0.66, 0), 0.07); }
  { const z = zfT - 0.35, y = yt - 0.1, x = -wall(y, z); o.push(Q.cylY(0.03, 0.14, x, y + 0.05, z, Q.METAL, 8), ...tagAer([Q.paint(whipGeo(0.01, 1.7, x, y + 0.05, z), Q.DARK)])); }
  return o;
}
