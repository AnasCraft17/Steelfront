// The 155 mm artillery lorry's own body: an armoured cab over the engine, a ladder frame with its axles, springs and shafts, the gun's bed on
// outriggers, what hangs under it (tank, lockers, air bottles) and the tail. Metres, in the design frame.
import * as THREE from 'three';
const D2R = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), S2 = [1, -1];
const SEAM = [0.035, 0.035, 0.03], BLACK = [0.045, 0.047, 0.045], GREY = [0.16, 0.165, 0.16];
export function truckKit(q, c) {
  const { boxM, cylX, cylY, cylZ, orientedBox, frustum, solidGeo, paint, PAINT, DARK, METAL, GLASS, LAMP, RED, RUBBER } = q, { zfT, L, yb, yt, w, W, trackX, tw, R, axles, AMBER, edge = () => trackX - tw / 2 } = c;
  const o = [], add = (...g) => { o.push(...g); }, two = f => { for (const s of S2) add(...[].concat(f(s))); };
  const tube = (a, b, r, col = METAL, n = 10) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); return paint(g, col); };
  const bent = (P, r, col = METAL) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, 'catmullrom', 0.08), P.length * 6, r, 8, false), col);
  // a box with rounded edges along z ('z') or x ('x')
  const round = (ax, wd, ht, len, r, x, y, z, col) => { const a = wd / 2, b = ht / 2, s = new THREE.Shape(); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
    const bv = Math.min(0.012, r * 0.5), g = new THREE.ExtrudeGeometry(s, { depth: len - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -len / 2 + bv); if (ax === 'x') g.rotateY(Math.PI / 2); if (ax === 'y') g.rotateX(-Math.PI / 2); g.translate(x, y, z); return paint(g, col); };
  const prismX = (P, x0, x1, col) => { const s = new THREE.Shape(P.map(([z, y]) => new THREE.Vector2(z, y))), g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(x1, 0, 0); return paint(g, col); }; // a side view [z, y] drawn out across the vehicle
  const bolts = (P, n, r = 0.011) => P.map(p => { const g = new THREE.CylinderGeometry(r, r, 0.014, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); g.translate(p.x + n.x * 0.005, p.y + n.y * 0.005, p.z + n.z * 0.005); return paint(g, METAL); });
  const z1 = zfT + 0.02, z0 = z1 - 2.12, y0 = yt - 0.2, y1 = yt + 0.5, y2 = yt + 1.22, y3 = y2 + 0.09, cc = 0.15, lab = f => ({ ...f, lab: typeof f.lab === 'number' ? ['f', 's', 's', 'r', 's', 's'][f.lab] : f.lab });
  const plan = (a, zf, zr, k) => [[a - k, zf], [-a + k, zf], [-a, zf - k], [-a, zr], [a, zr], [a, zf - k]];
  const lean = 13, sl = 5, t = d => Math.tan(d * D2R), zt = z1 - (y1 - y0) * t(2), zt2 = zt - (y2 - y1) * t(lean), w2 = w - (y2 - y1) * t(sl);
  const low = frustum(plan(w, z1, z0, cc), y0, y1, [2, 1.4, 0, 0, 0, 1.4]).faces.map(lab), up = frustum(plan(w, zt, z0, cc), y1, y2, [lean, 9, sl, 1, sl, 9]).faces.map(lab), cap = frustum(plan(w2, zt2, z0 + 0.013, cc * 0.8), y2, y3, [62, 58, 52, 30, 52, 58]).faces.map(lab);
  // ---- cab: glass
  const wins = [], ym = (y1 + y2) / 2 + 0.005, zw = zt - (ym - y1) * t(lean), nf = V(0, Math.sin(lean * D2R), Math.cos(lean * D2R)), half = w - cc - 0.02, doors = [[z1 - 0.7, 0.76], [z0 + 0.5, 0.64]], ns = s => V(s * Math.cos(sl * D2R), Math.sin(sl * D2R), 0), xs = y => w - (y - y1) * t(sl);
  two(s => { const r = [], x = s * half * 0.5, ww = half * 0.86;
    wins.push({ p: V(x, ym, zw), n: nf, w: ww, h: 0.46, f: 0.035 });
    { const at = (a, b) => V(x + a, ym, zw).add(V(0, Math.cos(lean * D2R), -Math.sin(lean * D2R)).multiplyScalar(b)).addScaledVector(nf, 0.014), P = []; for (let i = 0; i <= 6; i++) for (const b of [0.262, -0.262]) P.push(at((i / 6 - 0.5) * (ww + 0.02), b)); r.push(...bolts(P, nf, 0.009)); } // the clamped armour glass
    { const p0 = V(x + s * 0.3, ym - 0.28, zt - (0.03) * t(lean) + 0.02), p1 = p0.clone().add(V(-s * 0.16, 0.34, -0.34 * t(lean) + 0.01)); r.push(tube(p0, p1, 0.007, BLACK, 6), cylZ(0.018, 0.03, p0.x, p0.y, p0.z, BLACK, 8)); const a = p1.clone().add(V(s * 0.05, 0.1, -0.1 * t(lean))), b = p1.clone().add(V(-s * 0.06, -0.24, 0.24 * t(lean))); r.push(tube(a, b, 0.008, BLACK, 6)); }
    return r; });
  add(orientedBox(0.07, 0.56, 0.02, V(0, ym, zw + 0.006), nf, PAINT)); // the post between the panes
  { const g = prismX([[zt2 + 0.005, y2 + 0.005], [zt2 + 0.2, y2 - 0.045], [zt2 + 0.2, y2 - 0.06], [zt2 + 0.005, y2 - 0.015]], -half, half, PAINT); add(g); two(s => [boxM(0.02, 0.04, 0.16, s * half * 0.96, y2 - 0.03, zt2 + 0.1, PAINT), boxM(0.02, 0.04, 0.16, s * 0.05, y2 - 0.03, zt2 + 0.1, PAINT)]); } // sun visor
  // ---- cab: front panel and grille
  const yg = y0 + 0.33, gw = 1.3, gh = 0.36, zg = z1 - (yg - y0) * t(2);
  add(boxM(gw, gh, 0.02, 0, yg, zg - 0.004, BLACK)); for (const [a, b, x, y] of [[gw + 0.1, 0.05, 0, gh / 2 + 0.025], [gw + 0.1, 0.05, 0, -gh / 2 - 0.025], [0.05, gh, gw / 2 + 0.025, 0], [0.05, gh, -gw / 2 - 0.025, 0]]) add(boxM(a, b, 0.045, x, yg + y, zg + 0.012, PAINT));
  for (let i = 0; i < 6; i++) { const g = new THREE.BoxGeometry(gw, 0.012, 0.05); g.rotateX(0.55); g.translate(0, yg - gh / 2 + 0.035 + i * (gh - 0.07) / 5, zg + 0.016); add(paint(g, PAINT)); } for (const x of [-0.4, 0, 0.4]) add(boxM(0.02, gh, 0.03, x, yg, zg + 0.026, PAINT));
  add(boxM(half * 2 + 0.06, 0.035, 0.05, 0, y1 - 0.01, zt + 0.02, PAINT), boxM(1.62, 0.02, 0.02, 0, y1 - 0.075, zt + 0.012, SEAM)); // cowl, and the flap's upper seam
  two(s => [boxM(0.012, 0.44, 0.012, s * 0.8, y1 - 0.3, z1 - 0.008, SEAM), bent([V(s * 0.9, y1 - 0.08, zt + 0.0), V(s * 0.9, y1 - 0.085, zt + 0.07), V(s * 0.9, y1 - 0.3, zt + 0.08), V(s * 0.9, y1 - 0.31, zt + 0.01)], 0.011, BLACK), ...bolts([V(s * 0.72, y1 - 0.045, zt + 0.045), V(s * 0.3, y1 - 0.045, zt + 0.045)], V(0, 0, 1)), cylZ(0.02, 0.014, s * 0.6, y1 - 0.045, zt + 0.048, BLACK, 10)]);
  add(boxM(half * 2 - 0.1, 0.14, 0.03, 0, y0 - 0.06, z1 - 0.05, PAINT)); for (let i = 0; i < 9; i++) add(boxM(0.14, 0.022, 0.012, (i - 4) * 0.2, y0 - 0.05, z1 - 0.03, BLACK)); // valance under the flap, slotted
  // ---- bumper: a folded steel one with swept-back ends, lamps behind guards, tow hooks
  const bz = z1 + 0.16, by0 = yb + 0.02, by1 = yb + 0.5, bw = w - 0.33;
  const bp = frustum([[bw, bz], [-bw, bz], [-w - 0.01, bz - 0.24], [-w - 0.01, bz - 0.52], [w + 0.01, bz - 0.52], [w + 0.01, bz - 0.24]], by0 + 0.13, by1, [0, 0, 0, 0, 0, 0]).faces, bq = frustum([[bw, bz - 0.09], [-bw, bz - 0.09], [-w + 0.03, bz - 0.3], [-w + 0.03, bz - 0.5], [w - 0.03, bz - 0.5], [w - 0.03, bz - 0.3]], by0, by0 + 0.13, [-34, -25, -10, 0, -10, -25]).faces; add(solidGeo(bp, PAINT), solidGeo(bq, PAINT));
  for (let i = 0; i < 9; i++) add(boxM(0.11, 0.008, 0.09, -bw * 0.84 + i * bw * 0.21, by1 + 0.004, bz - 0.07, METAL)); // tread plate to stand on
  add(boxM(0.86, 0.17, 0.02, 0, by1 - 0.17, bz + 0.002, BLACK), boxM(0.5, 0.11, 0.012, 0, by1 - 0.17, bz + 0.016, [0.5, 0.5, 0.46])); for (const x of [-0.34, 0.34]) add(cylX(0.022, 0.1, x, by1 - 0.19, bz + 0.03, METAL, 10));
  two(s => { const n = V(s * 0.24, 0, 0.34).normalize(), u = V(0.34 * s, 0, -0.24).normalize(), C = V(s * (bw + 0.17), by1 - 0.16, bz - 0.12), at = (a, b, d) => C.clone().addScaledVector(u, a).add(V(0, b, 0)).addScaledVector(n, d), disc = (a, b, d, r, l, col) => { const g = new THREE.CylinderGeometry(r, r, l, 20); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); const p = at(a, b, d); g.translate(p.x, p.y, p.z); return paint(g, col); }, r = [orientedBox(0.36, 0.21, 0.03, at(0, 0, 0.0), n, BLACK)];
    for (const a of [-0.085, 0.075]) { const k = a < 0 ? 0.07 : 0.055; r.push(disc(a, 0.01, 0.014, k + 0.014, 0.03, METAL), disc(a, 0.01, 0.022, k, 0.03, LAMP), disc(a, 0.01, 0.03, k * 0.3, 0.03, [0.8, 0.8, 0.74])); }
    r.push(orientedBox(0.05, 0.11, 0.03, at(0.15, 0.01, 0.012), n, AMBER)); for (const b of [-0.1, 0.01, 0.115]) r.push(tube(at(-0.175, b, 0.055), at(0.175, b, 0.055), 0.007, METAL, 6)); for (const a of [-0.175, 0.175]) r.push(tube(at(a, -0.1, 0.055), at(a, 0.115, 0.055), 0.007, METAL, 6), tube(at(a, 0.01, 0), at(a, 0.01, 0.055), 0.007, METAL, 6)); // lamps and their guard
    const ring = new THREE.TorusGeometry(0.05, 0.016, 8, 18); ring.rotateY(Math.PI / 2); ring.translate(s * 0.62, by1 - 0.27, bz + 0.05); r.push(paint(ring, METAL), boxM(0.07, 0.1, 0.05, s * 0.62, by1 - 0.22, bz + 0.012, METAL)); // towing eye
    return r; });
  // ---- cab: the sides
  const fa = axles.length ? Math.max(...axles) : -99, arch = R + 0.1; // (front axle; the arch over its wheel)
  two(s => { const r = [], X = s * w;
    for (const [k, [zc, wd]] of doors.entries()) { const a = zc - wd / 2 - 0.05, b = zc + wd / 2 + 0.05, xh = s * (w + 0.002); wins.push({ p: V(s * xs(ym), ym, zc + (k ? 0 : -0.01)), n: ns(s), w: wd - 0.14, h: 0.42, f: 0.04 });
      r.push(boxM(0.008, y1 - y0 - 0.05, 0.012, xh, (y0 + y1) / 2 + 0.02, a, SEAM), boxM(0.008, y1 - y0 - 0.05, 0.012, xh, (y0 + y1) / 2 + 0.02, b, SEAM), boxM(0.008, 0.012, b - a, xh, y0 + 0.045, (a + b) / 2, SEAM));
      for (const z of [a, b]) r.push(orientedBox(0.012, y2 - y1, 0.008, V(s * (xs(ym) + 0.001), ym, z), ns(s), SEAM)); r.push(orientedBox(b - a, 0.012, 0.008, V(s * (xs(y2 - 0.03) + 0.001), y2 - 0.03, (a + b) / 2), ns(s), SEAM));
      r.push(round('z', 0.02, 0.09, 0.2, 0.008, X + s * 0.004, y1 - 0.13, a + 0.17, BLACK), round('z', 0.022, 0.026, 0.15, 0.01, X + s * 0.022, y1 - 0.125, a + 0.17, METAL)); // handle in its dish
      for (const y of [y0 + 0.16, y1 - 0.1]) r.push(cylY(0.018, 0.1, X + s * 0.014, y, b + 0.02, METAL, 10), boxM(0.012, 0.07, 0.1, X + s * 0.004, y, b - 0.04, PAINT)); // hinges
      const P = []; for (let i = 0; i <= 4; i++) for (const y of [0.245, -0.245]) P.push(V(s * (xs(ym + y) + 0.012), ym + y, zc + (i / 4 - 0.5) * (wd - 0.12))); r.push(...bolts(P, ns(s), 0.009));
      r.push(boxM(0.01, 0.16, wd - 0.2, X + s * 0.003, y0 + 0.2, zc, PAINT)); // the stiffening of the door's armour
    }
    // gutter, grab rail, mirrors on a tubular frame
    r.push(boxM(0.03, 0.02, z1 - z0 - 0.5, s * (w2 + 0.01), y2 - 0.005, (zt2 + z0) / 2 - 0.02, PAINT), bent([V(X, y1 - 0.02, z1 - 1.16), V(X + s * 0.06, y1 - 0.02, z1 - 1.16), V(X + s * 0.06, y0 + 0.12, z1 - 1.16), V(X, y0 + 0.12, z1 - 1.16)], 0.012, BLACK));
    const mz = z1 - 0.16, mx = s * (w + 0.24); r.push(bent([V(s * xs(y2 - 0.1), y2 - 0.1, mz - 0.16), V(mx, y2 - 0.05, mz), V(mx, y1 - 0.02, mz), V(s * w, y1 - 0.06, mz - 0.1)], 0.013, BLACK), round('z', 0.23, 0.38, 0.07, 0.04, mx, ym + 0.1, mz - 0.03, BLACK), round('z', 0.19, 0.34, 0.01, 0.03, mx, ym + 0.1, mz - 0.068, [0.3, 0.36, 0.38]), round('z', 0.21, 0.17, 0.07, 0.04, mx, ym - 0.2, mz - 0.03, BLACK), round('z', 0.17, 0.13, 0.01, 0.03, mx, ym - 0.2, mz - 0.068, [0.3, 0.36, 0.38]));
    r.push(boxM(0.04, 0.05, 0.1, X + s * 0.015, y0 + 0.3, z1 - 0.2, AMBER)); // repeater
    // the sheet under the doors, cut out round the wheel; the steps
    const pl = (za, zb, lo) => { const P = [[za, y0 + 0.02], [zb, y0 + 0.02]], n = 8, ar = z => { const d = Math.abs(z - fa); return d >= arch ? lo : Math.max(lo, R + Math.sqrt(arch * arch - d * d)); }; for (let i = 0; i <= n; i++) { const z = zb + (za - zb) * i / n; P.push([z, Math.min(y0 + 0.01, ar(z))]); } return prismX(P, X - (s > 0 ? 0.03 : 0), X + (s > 0 ? 0 : 0.03), PAINT); };
    if (z1 - 0.3 > fa + arch * 0.72) r.push(pl(fa + arch * 0.72, z1 - 0.3, by0 + 0.16)); if (fa - arch * 0.72 > z0) r.push(pl(z0, fa - arch * 0.72, yb + 0.06));
    for (const y of [yb - 0.16, yb + 0.14]) r.push(round('x', 0.34, 0.03, 0.22, 0.01, X - s * 0.1, y, z0 + 0.2, METAL), boxM(0.2, 0.006, 0.28, X - s * 0.1, y + 0.018, z0 + 0.2, BLACK)); r.push(bent([V(X - s * 0.02, yb + 0.24, z0 + 0.05), V(X - s * 0.02, yb - 0.16, z0 + 0.05), V(X - s * 0.02, yb - 0.16, z0 + 0.35), V(X - s * 0.02, yb + 0.24, z0 + 0.35)], 0.014, METAL));
    if (z1 - 0.5 > fa + arch * 0.9) r.push(boxM(0.14, 0.03, 0.2, X - s * 0.05, by0 + 0.1, z1 - 0.3, METAL));
    return r; });
  // ---- cab: roof
  const zr = (zt2 + z0) / 2, hx = 0.45, hz = zr - 0.12; add(cylY(0.35, 0.05, hx, y3 + 0.015, hz, PAINT, 28), cylY(0.31, 0.05, hx, y3 + 0.05, hz, PAINT, 28), cylY(0.05, 0.02, hx, y3 + 0.085, hz, METAL, 12)); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; add(cylY(0.011, 0.014, hx + Math.cos(a) * 0.33, y3 + 0.045, hz + Math.sin(a) * 0.33, METAL, 6)); }
  for (const a of [-0.5, 0, 0.5]) add(boxM(0.13, 0.08, 0.08, hx + Math.sin(a) * 0.46, y3 + 0.03, hz + Math.cos(a) * 0.46, PAINT, a), boxM(0.1, 0.045, 0.012, hx + Math.sin(a) * 0.502, y3 + 0.035, hz + Math.cos(a) * 0.502, GLASS, a)); add(boxM(0.2, 0.05, 0.05, hx, y3 + 0.05, hz - 0.35, METAL));
  add(round('z', 0.78, 0.17, 0.7, 0.05, -0.48, y3 + 0.075, z0 + 0.5, PAINT)); for (let i = 0; i < 7; i++) add(boxM(0.6, 0.008, 0.026, -0.48, y3 + 0.163, z0 + 0.26 + i * 0.075, BLACK)); for (let i = 0; i < 4; i++) add(boxM(0.56, 0.014, 0.01, -0.48, y3 + 0.035 + i * 0.03, z0 + 0.853, BLACK)); // air conditioner
  two(s => [cylY(0.045, 0.07, s * 0.88, y3 + 0.03, z0 + 0.16, BLACK, 12), cylY(0.022, 0.16, s * 0.88, y3 + 0.13, z0 + 0.16, METAL, 8), cylY(0.008, 1.6, s * 0.88, y3 + 0.95, z0 + 0.16, BLACK, 6), boxM(0.1, 0.035, 0.05, s * 0.66, y3 + 0.012, zt2 - 0.13, AMBER), boxM(0.05, 0.05, 0.03, s * (w2 - 0.12), y3 - 0.02, zt2 - 0.08, AMBER)]);
  add(cylY(0.06, 0.03, -0.1, y3 + 0.01, zr + 0.22, BLACK, 14), cylY(0.052, 0.1, -0.1, y3 + 0.07, zr + 0.22, AMBER, 14)); two(s => bent([V(s * 1.0, y3 - 0.02, zr - 0.42), V(s * 1.0, y3 + 0.07, zr - 0.38), V(s * 1.0, y3 + 0.07, zr + 0.22), V(s * 1.0, y3 - 0.02, zr + 0.26)].map(p => p.setX(s * Math.min(1.0, w2 - 0.12))), 0.012, METAL)); // beacon, rails
  // ---- frame: two channels, cross tubes, the engine and its sump under the cab, axles with springs and shafts
  const fx = 0.43, fy = yb + 0.32, zT = -L / 2 + 0.05, fl = z1 - 0.1 - zT, fm = (z1 - 0.1 + zT) / 2;
  two(s => [boxM(0.012, 0.28, fl, s * fx, fy, fm, GREY), boxM(0.09, 0.014, fl, s * (fx - 0.04), fy + 0.14, fm, GREY), boxM(0.09, 0.014, fl, s * (fx - 0.04), fy - 0.14, fm, GREY), boxM(0.014, 0.1, fl - 2.3, s * (fx + 0.008), fy, fm - 1.15, BLACK)]);
  for (let z = zT + 0.3; z < z0; z += 0.85) add(boxM(2 * fx, 0.16, 0.08, 0, fy, z, GREY)); add(boxM(0.72, 0.62, 1.25, 0, yb + 0.4, z1 - 0.95, BLACK), round('z', 0.5, 0.2, 0.8, 0.06, 0, yb + 0.02, z1 - 0.95, GREY), boxM(1.0, 0.5, 0.1, 0, yb + 0.5, z1 - 0.2, BLACK), boxM(0.46, 0.4, 0.8, 0, yb + 0.3, z1 - 2.0, GREY));
  const ax = [...axles].sort((a, b) => b - a), ay = R; let last = z1 - 2.4; for (const [i, z] of ax.entries()) { const xh = edge(z) + 0.05, ball = new THREE.SphereGeometry(0.2, 18, 12); ball.scale(1, 1, 0.9); ball.translate(0.06, ay, z); add(paint(ball, GREY), cylX(0.075, xh * 2, 0, ay, z, GREY, 14), cylZ(0.13, 0.1, 0.06, ay, z + 0.18, GREY, 16));
    two(s => { const x = s * (fx + 0.11), lo = ay + 0.1, r = []; for (let k = 0; k < 5; k++) r.push(boxM(0.085, 0.016, 1.05 - k * 0.17, x, lo + 0.03 + (4 - k) * 0.018, z, BLACK)); r.push(boxM(0.11, 0.13, 0.12, x, lo + 0.05, z, GREY), cylY(0.035, Math.max(0.1, fy + 0.1 - lo), x + s * 0.09, (lo + fy + 0.1) / 2, z + 0.16, BLACK, 10), cylY(0.12, 0.16, s * Math.max(0.3, Math.min(xh - 0.22, trackX - tw / 2 - 0.07)), ay + 0.17, z - 0.14, GREY, 14)); return r; }); // leaf springs, damper, brake chamber
    if (i) add(tube(V(0.06, fy - 0.1, last - 0.05), V(0.06, ay + 0.02, z + 0.24), 0.045, GREY, 12)); last = i ? z - 0.2 : z1 - 2.4; }
  // ---- the bed: a deck plate on outriggers, its edge channel with lashing rings, tread strips
  const dz1 = z0 - 0.04, dz0 = -L / 2, dl = dz1 - dz0, dm = (dz0 + dz1) / 2; add(boxM(2 * w, 0.05, dl, 0, yt - 0.025, dm, PAINT), boxM(2 * w - 0.1, 0.16, 0.05, 0, yt - 0.12, dz0 + 0.03, PAINT), boxM(2 * w - 0.1, 0.16, 0.05, 0, yt - 0.12, dz1 - 0.03, PAINT));
  two(s => { const r = [boxM(0.014, 0.17, dl, s * (w - 0.05), yt - 0.13, dm, PAINT), boxM(0.06, 0.014, dl, s * (w - 0.03), yt - 0.212, dm, PAINT), boxM(0.07, 0.1, dl, s * (fx + 0.0), yt - 0.1, dm, GREY)], n = Math.round(dl / 0.62);
    for (let i = 0; i <= n; i++) { const z = dz0 + 0.05 + (dl - 0.1) * i / n; r.push(boxM(0.05, 0.165, 0.07, s * (w - 0.025), yt - 0.13, z, PAINT)); if (i < n) { const g = new THREE.TorusGeometry(0.035, 0.008, 6, 14); g.rotateY(Math.PI / 2); g.translate(s * (w + 0.004), yt - 0.15, z + dl / n / 2); r.push(paint(g, METAL)); } }
    return r; });
  for (let z = dz0 + 0.35; z < dz1; z += 0.62) add(boxM(2 * w - 0.14, 0.11, 0.06, 0, yt - 0.11, z, GREY));
  const grip = (x0, x1, za, zb) => { for (let z = za; z < zb; z += 0.09) add(boxM(x1 - x0, 0.005, 0.014, (x0 + x1) / 2, yt + 0.002, z, METAL)); }; two(s => { const a = s > 0 ? [w - 0.42, w - 0.06] : [-w + 0.06, -w + 0.42]; grip(a[0], a[1], dz0 + 0.1, dz1 - 1.5); return []; });
  return { o, low, up, cap, wins, z1, z0, y0, y1, y2: y3, zt2, round, bent, bolts, tube, dz0, fy, bz };
}
// the tail's furniture and what hangs under the bed between the axles
export function truckUnder(q, k, { w, yb, yt, L, za, zb, trackX, tw, AMBER }) {
  const { boxM, cylX, cylY, cylZ, paint, PAINT, DARK, METAL, RED, RUBBER } = q, { round, bolts, dz0 } = k, o = [], lt = zb - za, top = yt - 0.24, hb = Math.min(0.62, top - yb + 0.14), yc = top - hb / 2, xo = w - 0.3, wd = 0.56;
  const cupb = (s, z0, z1, n) => { const l = z1 - z0; o.push(round('z', wd, hb, l, 0.03, s * xo, yc, (z0 + z1) / 2, PAINT)); for (let i = 0; i < n; i++) { const a = z0 + l * i / n + 0.03, b = z0 + l * (i + 1) / n - 0.03, X = s * (xo + wd / 2); o.push(round('x', b - a, hb - 0.08, 0.02, 0.03, X + s * 0.004, yc, (a + b) / 2, PAINT), boxM(0.02, 0.05, 0.1, X + s * 0.018, yc + 0.05, (a + b) / 2, BLACK), boxM(0.016, 0.018, 0.08, X + s * 0.03, yc + 0.05, (a + b) / 2, METAL)); for (const z of [a + 0.06, b - 0.06]) o.push(cylZ(0.014, 0.07, X + s * 0.018, yc + hb / 2 - 0.05, z, METAL, 8)); } };
  if (lt > 0.9) {
    { const z1 = zb, z0 = zb - lt * 0.5, l = z1 - z0; o.push(round('z', wd, hb, l, 0.16, xo, yc, (z0 + z1) / 2, [0.2, 0.205, 0.2])); for (const f of [0.14, 0.5, 0.86]) o.push(round('z', wd + 0.02, hb + 0.02, 0.045, 0.165, xo, yc, z0 + l * f, BLACK)); o.push(cylY(0.06, 0.06, xo + 0.1, yc + hb / 2 + 0.02, z1 - 0.2, BLACK, 16), round('z', 0.2, 0.014, l * 0.5, 0.004, xo + 0.05, yc + hb / 2 + 0.014, (z0 + z1) / 2 - 0.1, METAL)); cupb(1, za, z0 - 0.06, lt > 2 ? 2 : 1); } // fuel tank, lockers
    cupb(-1, zb - lt * 0.55, zb, lt > 1.6 ? 2 : 1); for (const [y, r] of [[yc + 0.13, 0.11], [yc - 0.13, 0.11]]) { const l = lt * 0.36; o.push(cylZ(r, l, -xo, y, za + l / 2 + 0.05, BLACK, 20)); for (const e of [0, 1]) { const g = new THREE.SphereGeometry(r, 16, 10); g.scale(1, 1, 0.45); g.translate(-xo, y, za + 0.05 + l * e); o.push(paint(g, BLACK)); } for (const f of [0.25, 0.75]) o.push(cylZ(r + 0.008, 0.03, -xo, y, za + 0.05 + l * f, METAL, 20)); }
    for (const s of S2) { for (const y of [yc - hb / 2 - 0.05]) o.push(round('z', 0.03, 0.09, lt + 0.1, 0.01, s * (w - 0.02), y, (za + zb) / 2, PAINT)); for (const z of [za + 0.15, (za + zb) / 2, zb - 0.15]) o.push(boxM(0.03, 0.14, 0.05, s * (w - 0.05), yc - hb / 2 + 0.01, z, METAL)); } // under-run rail
  }
  for (const s of S2) { // lamps in a guarded box, mud flaps with a weight, the spade's hinge lugs
    o.push(round('x', 0.05, 0.16, 0.46, 0.015, s * (w - 0.27), yt - 0.3, dz0 - 0.01, BLACK)); for (const [x, c] of [[0.1, RED], [0.23, RED], [0.36, AMBER], [0.45, [0.6, 0.6, 0.55]]]) o.push(cylZ(x === 0.45 ? 0.03 : 0.05, 0.03, s * (w - x + 0.0), yt - 0.3, dz0 - 0.035, c, 16));
    for (const y of [-0.215, -0.385]) o.push(cylX(0.007, 0.46, s * (w - 0.27), yt + y, dz0 - 0.07, METAL, 6)); for (const x of [0.05, 0.49]) o.push(cylY(0.007, 0.17, s * (w - x), yt - 0.3, dz0 - 0.07, METAL, 6));
    o.push(boxM(tw + 0.04, 0.46, 0.014, s * trackX, 0.7, dz0 + 0.14, RUBBER), boxM(tw + 0.04, 0.04, 0.024, s * trackX, 0.49, dz0 + 0.138, METAL), boxM(tw + 0.04, 0.05, 0.024, s * trackX, 0.93, dz0 + 0.14, METAL), ...[-0.15, 0.15].map(x => boxM(0.04, Math.max(0.05, yt - 1.1), 0.02, s * trackX + x, (0.92 + yt - 0.18) / 2, dz0 + 0.14, METAL)), boxM(0.05, 0.3, 0.3, s * 0.47, yb + 0.3, dz0 - 0.04, METAL), boxM(0.05, 0.3, 0.3, s * 0.63, yb + 0.3, dz0 - 0.04, METAL));
  }
  o.push(boxM(1.5, 0.2, 0.06, 0, yb + 0.3, dz0 + 0.02, PAINT), boxM(0.2, 0.2, 0.05, 0, yb + 0.3, dz0 - 0.03, METAL), cylZ(0.05, 0.14, 0, yb + 0.3, dz0 - 0.08, METAL, 14), ...bolts([[-0.07, 0.07], [0.07, 0.07], [-0.07, -0.07], [0.07, -0.07]].map(([x, y]) => V(x, yb + 0.3 + y, dz0 - 0.055)), V(0, 0, -1), 0.013));
  return o;
}
// the tail spade: two arms on the frame's cross-shaft, pushed down by rams that lie in the frame under the bed, and the toothed blade
// hinged to the arms' ends, which small rams swing until its teeth point straight down. Drawn folded up.
export function truckSpade(q, k, ramSet, K, hy, hz) {
  const { boxM, cylX, paint, PAINT, METAL } = q, { round } = k, A = 0.95, B = 0.57, th = Math.acos(Math.max(-0.95, Math.min(-0.05, (B - 0.05 - hy) / A))), py = hy + A, arm = [cylX(0.07, 1.36, 0, hy, hz, METAL, 16)], bl = [];
  for (const s of S2) { arm.push(round('y', 0.12, 0.17, A - 0.04, 0.02, s * 0.55, hy + A / 2 - 0.02, hz, PAINT), cylX(0.1, 0.16, s * 0.55, hy, hz, PAINT, 20), cylX(0.085, 0.13, s * 0.55, py, hz, PAINT, 20), cylX(0.035, 0.2, s * 0.55, py, hz, METAL, 12), boxM(0.1, 0.16, 0.12, s * 0.55, hy + 0.3, hz + 0.1, PAINT), boxM(0.1, 0.14, 0.14, s * 0.55, hy + 0.35, hz - 0.1, PAINT)); }
  arm.push(cylX(0.032, 1.1, 0, hy + 0.3, hz + 0.1, METAL, 14), cylX(0.03, 1.1, 0, hy + 0.35, hz - 0.14, METAL, 14));
  const y0 = py + 0.02, zb = hz + 0.02; bl.push(round('x', 0.05, 0.42, 2.1, 0.012, 0, y0 + 0.21, zb, PAINT), cylX(0.03, 2.06, 0, y0 + 0.01, zb, PAINT, 14), boxM(2.1, 0.08, 0.03, 0, y0 + 0.4, zb - 0.03, METAL));
  for (const s of S2) { bl.push(boxM(0.05, 0.42, 0.2, s * 1.03, y0 + 0.21, zb - 0.08, PAINT)); for (const x of [0.46, 0.64]) bl.push(boxM(0.035, 0.34, 0.15, s * x, y0 + 0.1, zb - 0.06, PAINT)); } // end plates; the lugs that hold the hinge pins
  for (const x of [-0.84, 0, 0.84]) bl.push(boxM(0.025, 0.34, 0.1, x, y0 + 0.21, zb - 0.06, PAINT)); bl.push(boxM(1.95, 0.05, 0.1, 0, y0 + 0.3, zb - 0.06, PAINT));
  for (let i = -4; i <= 4; i++) { const g = new THREE.CylinderGeometry(0.018, 0.062, 0.14, 4, 1); g.rotateY(Math.PI / 4); g.scale(1, 1, 0.4); g.translate(i * 0.24, y0 + 0.48, zb); bl.push(paint(g, METAL), boxM(0.07, 0.1, 0.06, i * 0.24, y0 + 0.4, zb, METAL)); }
  const flat = -(Math.PI - th), R = ramSet(q, [{ b: [0.25, hy + 0.25, hz + 0.78], e: [0.25, hy + 0.3, hz + 0.1], r: 0.055, hose: true }], [hy, hz], [0, th / D2R], K), F = ramSet(q, [{ b: [0.36, hy + 0.35, hz - 0.14], e: [0.36, py + 0.24, hz - 0.14], r: 0.036, hose: true }], [py, hz], [0, -flat / D2R], K);
  arm.push(...R.tip, ...F.fix); bl.push(...F.tip); const fix = [...R.fix, boxM(0.86, 0.12, 0.1, 0, hy + 0.2, hz + 0.84, PAINT)]; // (the beam in the frame that the big rams push against)
  return { fix, spade: { g: arm, pivot: V(0, hy * K, hz * K), down: -th, rams: R, foot: { g: bl, at: [0, py, hz], flat, rams: [], set: F } } };
}
