// Shapes of particular vehicles for the workshop's builder (js/builder.js): the American half-track's armoured body with its .50
// machine gun, and the mounts, rear spades and front cab of the big self-propelled guns. All in metres, z forward, x left, y up.
// Each function is given the builder's own shape makers (q) and returns lists of coloured geometries.
import * as THREE from 'three';

export const HALF_CABS = { m3: 'M3', m3a1: 'M3A1', m2: 'M2', sdkfz8: 'Sd.Kfz. 8 lapis baja' };
const V = (x, y, z) => new THREE.Vector3(x, y, z), D2R = Math.PI / 180;
const LEATHER = [0.12, 0.062, 0.032], CANVAS = [0.1, 0.105, 0.055];

export function tools(q) {
  const { paint, solidGeo } = q;
  // a round bar between two points
  const tube = (a, b, r, col = q.PAINT, seg = 10, r2 = r) => { const d = V(0, 0, 0).subVectors(b, a), g = new THREE.CylinderGeometry(r2, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); return paint(g, col); };
  // a side profile [[z, y], …] as a plate from x0 to x1
  const slab = (poly, x0, x1, col = q.PAINT) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(([z, y]) => new THREE.Vector2(-z, y))), { depth: Math.abs(x1 - x0), bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(Math.min(x0, x1), 0, 0); return paint(g, col); };
  // a flat steel plate with these corners, t thick, half to either side
  const plate = (pts, t = 0.014, col = q.PAINT) => { const n = V(0, 0, 0).subVectors(pts[1], pts[0]).cross(V(0, 0, 0).subVectors(pts[2], pts[0])).normalize(), A = pts.map(p => p.clone().addScaledVector(n, t / 2)), B = pts.map(p => p.clone().addScaledVector(n, -t / 2)), f = [{ pts: A, lab: 'f' }, { pts: B, lab: 'r' }];
    for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; f.push({ pts: [A[i], A[j], B[j], B[i]], lab: 's' }); } return solidGeo(f, col); };
  // a solid between two outlines with as many corners
  const loft = (A, B) => [{ pts: A, lab: 'f' }, { pts: B, lab: 'r' }, ...A.map((p, i) => { const j = (i + 1) % A.length; return { pts: [p, A[j], B[j], B[i]], lab: Math.abs(p.y - A[j].y) < 1e-6 && Math.abs(p.x + A[j].x) < 0.4 * Math.abs(p.x - A[j].x) ? (p.y > (A[0].y + A[Math.floor(A.length / 2)].y) / 2 ? 'u' : 'd') : 's' }; })];
  const ring = (R, r, x, y, z, col, ax = 'y') => { const g = new THREE.TorusGeometry(R, r, 7, 36); if (ax === 'y') g.rotateX(Math.PI / 2); else if (ax === 'x') g.rotateY(Math.PI / 2); g.translate(x, y, z); return paint(g, col); };
  return { tube, slab, plate, loft, ring };
}

// ------------------------------------------------------------------------------------------------- M2 / M3 / M3A1 half-track
// where the machine gun stands: a pedestal in the troop compartment (M3), the ring over the front right seat (M3A1), or the rail
// round the compartment (M2). r: how far ahead of its axis the gun sits
export function mgPlace(cab, D, tz, F) {
  if (cab === 'm3a1') return { kind: 'ring', x: -0.44, z: F - 2.5, y: D + 1.44, r: 0.4 };
  if (cab === 'm2') return { kind: 'rail', x: 0, z: F - 3.0, y: D + 1.16, r: 0.1 };
  return { kind: 'post', x: 0, z: tz, y: D + 1.26, r: 0 };
}
// c: { kind, D (floor), yb, L, FW (front wheel), wing ([z, y] over the wheel), swp (sheet along a path), t (armour), plates, rear (track's end) }
export function halfBody(q, c) {
  const { boxM, cylX, cylY, cylZ, orientedBox, convexPlate, PAINT, DARK, METAL, GLASS, LAMP, RED, CHASSIS, RUBBER, WOOD, CAN } = q, { tube, slab, plate, loft, ring } = tools(q), o = [];
  const { kind, D, yb, FW } = c, F = c.L / 2, R = -F + 0.05, m2 = kind === 'm2', a1 = kind === 'm3a1';
  const yB = D - 0.14, yW = D + 0.47, yT = D + 0.84, zg = F - 0.38, zw = F - 1.85, zt = zw - 0.27, zc = F - 2.74, X = 1.1, xw = 0.82, xc = 1.06, sx = z => xc + (xw - xc) * (z - zc) / (zw - zc); // body, cowl, windscreen top, rear of the cab
  // bonnet: flat plates from the armoured radiator to the cowl
  const G = [V(0.43, D - 0.2, zg), V(0.47, D + 0.16, zg), V(0.4, D + 0.24, zg), V(-0.4, D + 0.24, zg), V(-0.47, D + 0.16, zg), V(-0.43, D - 0.2, zg)], H = [V(0.78, D - 0.14, zw), V(xw, D + 0.36, zw), V(0.72, yW, zw), V(-0.72, yW, zw), V(-xw, D + 0.36, zw), V(-0.78, D - 0.14, zw)];
  const bon = loft(G, H); o.push(q.solidGeo(bon, PAINT));
  c.plates.push(convexPlate('bonnet', 'hull', bon, () => c.t.side, () => 'Kap mesin', 'Kap mesin', {}));
  const on = (s, u, v) => { const z = zg + (zw - zg) * u, a = V(0.43 + 0.35 * u, D - 0.2 + 0.06 * u, z), b = V(0.47 + (xw - 0.47) * u, D + 0.16 + 0.2 * u, z), p = a.lerp(b, v); p.x *= s; return p; }, nb = s => V(s, 0, (xw - 0.47) / (zg - zw)).normalize();
  for (const s of [1, -1]) { // seams, hinges and catches of the bonnet's side doors
    for (const u of [0.5, 0.96]) o.push(tube(on(s, u, 0.04), on(s, u, 0.97), 0.008, DARK, 5)); o.push(tube(on(s, 0.03, 0.97), on(s, 0.97, 0.97), 0.011, METAL, 6));
    for (const u of [0.2, 0.36, 0.64, 0.82]) o.push(orientedBox(0.09, 0.05, 0.02, on(s, u, 0.9), nb(s), METAL)); for (const u of [0.27, 0.73]) o.push(orientedBox(0.03, 0.1, 0.03, on(s, u, 0.35), nb(s), METAL));
    const y = u => D + 0.24 + (yW - D - 0.24) * u + 0.006; o.push(tube(V(s * 0.03, y(0.02), zg - 0.03), V(s * 0.03, y(0.98), zw + 0.03), 0.008, METAL, 5)); for (const u of [0.25, 0.7]) o.push(boxM(0.16, 0.02, 0.05, s * (0.24 + 0.12 * u), y(u) + 0.004, zg + (zw - zg) * u, METAL, 0, 0.16)); }
  // radiator behind hinged armour shutters
  o.push(boxM(0.84, 0.4, 0.03, 0, D + 0.0, zg + 0.012, DARK)); for (let i = 0; i < 5; i++) o.push(boxM(0.84, 0.085, 0.016, 0, D - 0.155 + i * 0.082, zg + 0.045, PAINT, 0, -0.5));
  for (const s of [1, -1]) o.push(boxM(0.035, 0.44, 0.1, s * 0.435, D + 0.0, zg + 0.04, PAINT), cylY(0.012, 0.42, s * 0.4, D, zg + 0.085, METAL, 6)); o.push(boxM(0.9, 0.03, 0.1, 0, D + 0.225, zg + 0.04, PAINT));
  // cab: side plates flaring back to the body, with the doors; windscreen plate with its two flaps; dashboard, wheel and seats inside
  for (const s of [1, -1]) {
    const n = V(s * (zw - zc), 0, xc - xw).normalize(), at = (z, y, d = 0) => V(s * sx(z), y, z).addScaledVector(n, d);
    o.push(plate([at(zw, yB), at(zc, yB), at(zc, yT), at(zt, yT), at(zw, yW)]));
    const d0 = zc + 0.1, d1 = zw - 0.1; for (const z of [d0, d1]) o.push(tube(at(z, yB + 0.04, 0.008), at(z, z > zt ? yW + (yT - yW) * (zw - z) / (zw - zt) - 0.02 : yT - 0.02, 0.008), 0.007, DARK, 5));
    o.push(tube(at(d0, yB + 0.04, 0.008), at(d1, yB + 0.04, 0.008), 0.007, DARK, 5), tube(at(zc + 0.02, yW, 0.01), at(zw - 0.02, yW, 0.01), 0.012, METAL, 6)); // the upper half folds down along this hinge
    const zv = (zc + zt) / 2 + 0.02; o.push(orientedBox(0.4, 0.22, 0.02, at(zv, yW + 0.19, 0.012), n, PAINT), orientedBox(0.24, 0.035, 0.012, at(zv, yW + 0.2, 0.026), n, DARK), orientedBox(0.34, 0.02, 0.03, at(zv, yW + 0.3, 0.02), n, METAL));
    o.push(orientedBox(0.14, 0.025, 0.035, at(d0 + 0.14, yW - 0.12, 0.03), n, METAL)); for (const y of [yB + 0.14, yW - 0.1]) o.push(orientedBox(0.1, 0.05, 0.025, at(d1 - 0.02, y, 0.014), n, METAL));
    for (const z of [zc + 0.05, zw - 0.04]) for (let i = 0; i < 5; i++) o.push(orientedBox(0.022, 0.022, 0.016, at(z, yB + 0.06 + i * 0.12, 0.01), n, METAL)); // bolts
    // mirror
    o.push(tube(at(zw - 0.03, yW - 0.04), at(zw + 0.02, yW + 0.12, 0.16), 0.009, METAL, 6), cylZ(0.075, 0.015, s * (sx(zw) + 0.17), yW + 0.16, zw + 0.02, PAINT, 16), cylZ(0.066, 0.004, s * (sx(zw) + 0.17), yW + 0.16, zw + 0.011, GLASS, 16));
  }
  const ws = [V(xw, yW, zw), V(sx(zt), yT, zt), V(-sx(zt), yT, zt), V(-xw, yW, zw)], nw = V(0, zw - zt, yT - yW).normalize(); o.push(plate(ws));
  for (const s of [1, -1]) { const p = V(s * 0.42, (yW + yT) / 2 + 0.01, (zw + zt) / 2); o.push(orientedBox(0.5, 0.23, 0.02, p.clone().addScaledVector(nw, 0.012), nw, PAINT), orientedBox(0.36, 0.045, 0.012, p.clone().addScaledVector(nw, 0.026), nw, DARK)); for (const k of [-0.18, 0.18]) o.push(orientedBox(0.05, 0.06, 0.03, p.clone().add(V(k, 0.1, -0.07)).addScaledVector(nw, 0.018), nw, METAL)); }
  o.push(boxM(1.5, 0.2, 0.05, 0, yW - 0.14, zw - 0.04, CHASSIS)); for (const x of [0.22, 0.42, 0.62]) o.push(cylZ(0.045, 0.02, x, yW - 0.13, zw - 0.07, METAL, 14), cylZ(0.036, 0.022, x, yW - 0.13, zw - 0.072, LAMP, 14));
  { const p = V(0.46, D + 0.52, zw - 0.36); o.push(tube(V(0.46, D + 0.05, zw - 0.08), p, 0.018, DARK, 8)); const g = new THREE.TorusGeometry(0.19, 0.013, 7, 26); g.rotateX(-0.62); g.translate(p.x, p.y, p.z); o.push(q.paint(g, DARK)); for (const a of [0, 2.1, 4.2]) o.push(tube(p, V(p.x + Math.cos(a) * 0.185, p.y + Math.sin(a) * 0.15, p.z + Math.sin(a) * 0.107), 0.008, DARK, 5)); o.push(tube(V(0.1, D, zw - 0.42), V(0.12, D + 0.42, zw - 0.5), 0.011, METAL, 6)); }
  const seat = (x, z, w = 0.44) => o.push(boxM(w, 0.26, 0.4, x, D + 0.13, z, CHASSIS), boxM(w, 0.11, 0.44, x, D + 0.31, z, LEATHER), boxM(w, 0.4, 0.09, x, D + 0.55, z - 0.24, LEATHER, 0, -0.14)); seat(0.5, zc + 0.36); if (!a1) seat(0, zc + 0.36); seat(-0.5, zc + 0.36);
  // troop compartment: open at the top, ten-millimetre sheet over the tracks, floor, benches
  o.push(boxM(2 * X, 0.025, zc - R, 0, D - 0.005, (zc + R) / 2, CHASSIS), boxM(1.6, 0.02, zw - zc, 0, D, (zw + zc) / 2, CHASSIS));
  for (const s of [1, -1]) {
    o.push(boxM(0.016, yT - yB, zc - R, s * X, (yT + yB) / 2, (zc + R) / 2, PAINT), plate([V(s * xc, yB, zc), V(s * X, yB, zc - 0.01), V(s * X, yT, zc - 0.01), V(s * xc, yT, zc)]));
    o.push(boxM(0.05, 0.025, zc - R + 0.02, s * (X + 0.005), yT, (zc + R) / 2, PAINT), boxM(0.02, 0.03, zc - R, s * (X + 0.012), yW - 0.1, (zc + R) / 2, PAINT)); // turned rim, rail half-way up
    for (let z = R + 0.09; z < zc - 0.03; z += 0.235) o.push(boxM(0.016, yW - 0.14 - yB, 0.03, s * (X + 0.012), (yW - 0.1 + yB) / 2, z, PAINT)); // pressed ribs
    for (const z of [zc - 0.04, (zc + R) / 2 - 0.1, R + 0.03]) for (let i = 0; i < 4; i++) o.push(cylX(0.012, 0.014, s * (X + 0.012), yW - 0.02 + i * 0.105, z, METAL, 6)); o.push(boxM(0.006, yT - yW + 0.08, 0.012, s * (X + 0.009), (yT + yW) / 2 - 0.04, (zc + R) / 2 - 0.1, DARK));
    if (m2) { const z = zc - 0.4, y = (yT + yW) / 2 + 0.0; o.push(boxM(0.012, 0.34, 0.62, s * (X + 0.012), y, z, DARK), boxM(0.016, 0.32, 0.6, s * (X + 0.016), y, z, PAINT), boxM(0.02, 0.05, 0.08, s * (X + 0.03), y - 0.1, z, METAL)); for (const k of [-0.2, 0.2]) o.push(cylZ(0.012, 0.09, s * (X + 0.026), y + 0.165, z + k, METAL, 8)); // the M2's ammunition lockers open outwards
      o.push(boxM(0.42, 0.66, 0.66, s * (X - 0.24), D + 0.34, z, CHASSIS)); }
    const n = m2 ? 3 : 5, z1 = zc - (m2 ? 0.95 : 0.42), st = Math.min(0.46, (z1 - R - 0.1) / n); for (let i = 0; i < n; i++) { const z = z1 - st * (i + 0.5); o.push(boxM(0.42, 0.11, st - 0.03, s * (X - 0.27), D + 0.37, z, LEATHER), boxM(0.08, 0.36, st - 0.04, s * (X - 0.08), D + 0.6, z, LEATHER)); } o.push(boxM(0.38, 0.3, st * n, s * (X - 0.28), D + 0.16, z1 - st * n / 2, CHASSIS));
    // rear: lamps, flaps behind the tracks, stowage
    o.push(boxM(0.1, 0.07, 0.04, s * (X - 0.12), yB + 0.1, R - 0.03, RED), boxM(0.34, 0.34, 0.014, s * (X - 0.24), yB - 0.18, R + 0.02, RUBBER), slab([[zc, yB], [zc, yB + 0.03], [zc + 0.34, yB - 0.26], [zc + 0.31, yB - 0.27]], s * 0.62, s * X));
  }
  o.push(boxM(2 * X, yT - yB, 0.016, 0, (yT + yB) / 2, R, PAINT), boxM(2 * X + 0.04, 0.025, 0.05, 0, yT, R, PAINT), boxM(2 * X, yW - D, 0.016, 0, (yW + D) / 2, zc - 0.02, PAINT));
  if (!m2) { o.push(boxM(0.012, yT - D - 0.02, 0.012, 0.37, (yT + D) / 2, R - 0.01, DARK), boxM(0.012, yT - D - 0.02, 0.012, -0.37, (yT + D) / 2, R - 0.01, DARK), boxM(0.74, 0.012, 0.012, 0, D + 0.02, R - 0.01, DARK), boxM(0.03, 0.03, 0.16, -0.27, D + 0.45, R - 0.03, METAL, Math.PI / 2)); for (const y of [0.15, 0.7]) o.push(boxM(0.16, 0.05, 0.02, 0.34, D + y, R - 0.014, METAL)); }
  for (const s of [1, -1]) { const x = s * 0.72; if (s > 0 && !m2) { const g = new THREE.CapsuleGeometry(0.13, 0.42, 5, 12); g.translate(x, D + 0.42, R - 0.15); o.push(q.paint(g, CANVAS)); for (const y of [0.3, 0.54]) o.push(ring(0.135, 0.01, x, D + y, R - 0.15, LEATHER)); } else o.push(boxM(0.36, 0.34, 0.13, x, D + 0.34, R - 0.075, PAINT), boxM(0.37, 0.02, 0.14, x, D + 0.49, R - 0.075, METAL)); }
  if (a1) { const x = -0.45, y = yT + 0.24, z = R + 0.08; o.push(cylY(0.022, 0.26, x, yT + 0.1, z, METAL, 10), boxM(0.06, 0.12, 0.26, x, y, z + 0.02, DARK), cylZ(0.024, 0.42, x, y + 0.02, z - 0.3, DARK, 10), cylZ(0.01, 0.16, x, y + 0.02, z - 0.58, METAL, 8), boxM(0.03, 0.09, 0.05, x, y - 0.06, z + 0.16, DARK), boxM(0.12, 0.13, 0.17, x + 0.1, y - 0.02, z, CAN), boxM(0.1, 0.12, 0.05, x, yT - 0.05, z - 0.03, METAL)); } // the .30 cal at the tail
  o.push(boxM(0.24, 0.2, 0.06, 0, yb + 0.28, -F - 0.02, METAL), cylX(0.055, 0.035, 0, yb + 0.27, -F - 0.09, METAL, 14), boxM(1.3, 0.12, 0.05, 0, yb + 0.4, -F + 0.0, CHASSIS));
  // wings and running boards, headlamps in their hoops, tools under the doors
  const yS = yb + 0.16, w = c.wing.filter(([z, y]) => y > D - 0.2 || z < FW.z), path = [[zc + 0.32, yS], ...w.map(([z, y]) => [z, y])];
  for (const s of [1, -1]) {
    o.push(c.swp(path, 0.45, Math.max(FW.x + FW.w / 2 + 0.03, 0.98), s)); const zi = FW.z - FW.r - 0.16; if (zi > zc + 0.4) o.push(boxM(0.02, yB - yS + 0.02, zi - zc - 0.1, s * 0.8, (yB + yS) / 2, (zi + zc) / 2 + 0.05, PAINT), boxM(0.3, 0.012, zi - zc - 0.4, s * 0.86, yS + 0.012, (zi + zc) / 2 + 0.16, METAL));
    const zl = zg - 0.02, yl = Math.max(...w.map(p => p[1] - Math.abs(p[0] - zl) * 9)) + 0.0, y = Math.max(D + 0.06, yl + 0.14), x = s * 0.66;
    o.push(cylZ(0.085, 0.12, x, y, zl, PAINT, 18), cylZ(0.075, 0.016, x, y, zl + 0.064, LAMP, 18), cylY(0.018, 0.2, x, y - 0.13, zl - 0.02, METAL, 8)); for (const k of [-0.1, 0.1]) o.push(tube(V(x + k, y - 0.2, zl + 0.12), V(x + k, y + 0.1, zl + 0.12), 0.009, METAL, 6), tube(V(x + k, y + 0.1, zl + 0.12), V(x + k, y - 0.12, zl - 0.16), 0.009, METAL, 6)); o.push(tube(V(x - 0.1, y + 0.1, zl + 0.12), V(x + 0.1, y + 0.1, zl + 0.12), 0.009, METAL, 6));
    const zm = (zi + zc) / 2 + 0.06; o.push(tube(V(s * 0.83, yS + 0.2, zm - 0.4), V(s * 0.83, yS + 0.2, zm + 0.3), 0.014, WOOD, 7), boxM(0.02, 0.17, 0.21, s * 0.83, yS + 0.2, zm + 0.36, METAL)); if (s < 0) o.push(tube(V(s * 0.835, yS + 0.09, zm - 0.35), V(s * 0.835, yS + 0.09, zm + 0.35), 0.014, WOOD, 7), boxM(0.024, 0.12, 0.1, s * 0.835, yS + 0.09, zm + 0.34, METAL));
    if (a1) { const p = on(s, 0.84, 0.55).addScaledVector(nb(s), 0.1); o.push(orientedBox(0.34, 0.44, 0.17, p, nb(s), CAN), orientedBox(0.36, 0.03, 0.19, p.clone().add(V(0, 0.05, 0)), nb(s), METAL), orientedBox(0.36, 0.03, 0.19, p.clone().add(V(0, -0.23, 0)), nb(s), METAL)); }
  }
  // frame horns, bumper, and in front of it the unditching roller or (M3A1) the winch
  const yf = yb + 0.2; o.push(boxM(2.02, 0.2, 0.05, 0, yf, F + (a1 ? 0.36 : 0), PAINT), boxM(2.02, 0.025, 0.09, 0, yf + 0.1, F - 0.03 + (a1 ? 0.36 : 0), PAINT), boxM(2.02, 0.025, 0.09, 0, yf - 0.1, F - 0.03 + (a1 ? 0.36 : 0), PAINT));
  for (const s of [1, -1]) { o.push(boxM(0.08, 0.14, 0.5 + (a1 ? 0.36 : 0), s * 0.44, yf, F - 0.24 + (a1 ? 0.18 : 0), CHASSIS)); if (!a1) o.push(slab([[F, yf - 0.06], [F, yf + 0.08], [F + 0.3, yf - 0.02], [F + 0.34, yf - 0.1], [F + 0.28, yf - 0.14]], s * 0.5 - 0.02, s * 0.5 + 0.02), cylX(0.03, 0.12, s * 0.5, yf - 0.08, F + 0.29, METAL, 10)); else o.push(cylZ(0.035, 0.03, s * 0.8, yf + 0.0, F + 0.4, METAL, 10), cylX(0.13, 0.03, s * 0.3, yf + 0.13, F + 0.14, PAINT, 20)); o.push(cylX(0.05, 0.03, s * 0.44, yf - 0.02, F + (a1 ? 0.45 : 0.1), METAL, 12)); }
  if (!a1) { o.push(cylX(0.145, 0.92, 0, yf - 0.08, F + 0.29, METAL, 24)); for (const x of [-0.46, 0, 0.46]) o.push(cylX(0.155, 0.03, x, yf - 0.08, F + 0.29, PAINT, 24)); }
  else { o.push(cylX(0.075, 0.6, 0, yf + 0.13, F + 0.14, METAL, 18), boxM(0.24, 0.2, 0.22, -0.46, yf + 0.13, F + 0.14, PAINT)); for (let i = 0; i < 9; i++) o.push(ring(0.084, 0.013, -0.24 + i * 0.06, yf + 0.13, F + 0.14, DARK, 'x')); o.push(boxM(0.9, 0.03, 0.34, 0, yf - 0.06, F + 0.16, CHASSIS)); }
  // what the shells meet: thin plates; the troop compartment has no roof
  const cv = (id, f, name, u) => c.plates.push(convexPlate(id, 'hull', f, l => l === 'u' ? u : l === 'd' ? 5 : l === 'f' ? c.t.uf : c.t.side, () => name, name, {}));
  cv('cabin', loft([V(xw, yB, zw), V(xw, yW, zw), V(-xw, yW, zw), V(-xw, yB, zw)], [V(xc, yB, zc), V(xc, yW, zc), V(-xc, yW, zc), V(-xc, yB, zc)]), 'Kabin half-track', 1);
  cv('cabinU', loft([V(xw, yW, zw), V(sx(zt), yT, zt), V(-sx(zt), yT, zt), V(-xw, yW, zw)], [V(xc, yW, zc), V(xc, yT, zc), V(-xc, yT, zc), V(-xc, yW, zc)]), 'Kabin half-track', 1);
  cv('troop', loft([V(X, yB, zc), V(X, yT, zc), V(-X, yT, zc), V(-X, yB, zc)], [V(X, yB, R), V(X, yT, R), V(-X, yT, R), V(-X, yB, R)]), 'Kompartemen pasukan', 1);
  return { o, zc, zw, yB, yT, X, R, area: 2 * (yT - yB) * (zw - R) + 2 * X * (yT - yB) + 3.2 };
}
// the machine gun's mount. -> fixed (on the hull), turn (goes round with it), cradle (tips with the gun), barrel, muzzle (m ahead of the pivot)
export function mgGeo(q, P, D) {
  const { boxM, cylX, cylY, cylZ, PAINT, DARK, METAL, CAN } = q, { tube, plate, ring } = tools(q), fixed = [], turn = [], cradle = [], gz = P.z + P.r, y = P.y, x = P.x, B = (w, h, l, dx, dy, dz, c) => cradle.push(boxM(w, h, l, x + dx, y + dy, gz + dz, c));
  B(0.075, 0.13, 0.42, 0, 0, -0.12, DARK); B(0.085, 0.03, 0.34, 0, 0.075, -0.14, METAL); B(0.05, 0.07, 0.12, -0.06, 0.02, -0.06, METAL); B(0.025, 0.03, 0.09, -0.1, 0.02, -0.12, METAL); B(0.09, 0.06, 0.46, 0, -0.09, -0.06, PAINT); // receiver, cover, feed, charging handle, cradle
  for (const s of [1, -1]) cradle.push(tube(V(x + s * 0.05, y + 0.05, gz - 0.42), V(x + s * 0.05, y - 0.08, gz - 0.42), 0.014, DARK, 8)); B(0.12, 0.02, 0.05, 0, 0.05, -0.38, DARK); B(0.12, 0.02, 0.05, 0, -0.08, -0.38, DARK); B(0.012, 0.05, 0.02, 0, 0.12, -0.3, DARK);
  B(0.17, 0.19, 0.28, 0.17, -0.03, -0.04, CAN); B(0.18, 0.012, 0.29, 0.17, 0.07, -0.04, METAL); cradle.push(cylX(0.03, 0.16, x, y - 0.1, gz, METAL, 10));
  const barrel = [cylZ(0.034, 0.24, x, y, gz + 0.2, METAL, 14), cylZ(0.017, 1.0, x, y, gz + 0.72, DARK, 12), cylZ(0.021, 0.05, x, y, gz + 1.2, DARK, 12), boxM(0.008, 0.04, 0.015, x, y + 0.035, gz + 1.18, DARK)]; for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + i * 0.5; barrel.push(cylZ(0.009, 0.03, x + Math.cos(a) * 0.029, y + Math.sin(a) * 0.029, gz + 0.13 + i * 0.07, DARK, 6)); }
  for (const s of [1, -1]) turn.push(boxM(0.015, 0.16, 0.09, x + s * 0.07, y - 0.14, gz, PAINT)); turn.push(boxM(0.15, 0.03, 0.09, x, y - 0.22, gz, PAINT));
  if (P.kind === 'post') { turn.push(cylY(0.03, 0.14, x, y - 0.28, gz, METAL, 12)); fixed.push(cylY(0.045, y - 0.3 - D, x, (y - 0.3 + D) / 2, gz, PAINT, 16), cylY(0.16, 0.03, x, D + 0.02, gz, METAL, 20)); for (const a of [0.8, 2.36, 3.9, 5.5]) fixed.push(tube(V(x + Math.sin(a) * 0.3, D + 0.02, gz + Math.cos(a) * 0.3), V(x, D + 0.5, gz), 0.018, PAINT, 8)); }
  else if (P.kind === 'ring') { const yr = y - 0.28; turn.push(boxM(0.26, 0.06, 0.13, x, yr + 0.04, gz + 0.0, METAL), cylY(0.03, 0.1, x, yr + 0.05, gz, METAL, 10)); fixed.push(ring(0.42, 0.024, x, yr, P.z, METAL), ring(0.47, 0.012, x, yr - 0.03, P.z, PAINT));
    const y0 = D + 0.82, h = yr - 0.02, xa = x + 0.52, xb = -1.02, zf = P.z + 0.5, zr = P.z - 0.36; // the armoured pulpit round the ring
    const pl = p => fixed.push(plate(p.map(([a, b, d]) => V(a, d, b)))), wall = (a, b) => pl([[a[0], a[1], y0], [b[0], b[1], y0], [b[0], b[1], h], [a[0], a[1], h]]); wall([xa - 0.16, zf], [xb + 0.2, zf]); wall([xb + 0.2, zf], [xb, zf - 0.22]); wall([xb, zf - 0.22], [xb, zr]); wall([xa, zf - 0.16], [xa - 0.16, zf]); wall([xa, zr], [xa, zf - 0.16]);
    for (const [a, b] of [[xa, zr], [xb, zr], [xa, zf - 0.16]]) fixed.push(tube(V(a, D + 0.0, b), V(a, h, b), 0.02, PAINT, 8)); }
  else { const yr = D + 0.82, xr = 0.98, za = P.z + 0.02, zb = za - 2.1; turn.push(cylY(0.028, y - 0.22 - yr, x, (y - 0.22 + yr) / 2, gz, METAL, 12), boxM(0.22, 0.07, 0.1, x, yr + 0.02, gz, METAL)); for (const s of [1, -1]) { fixed.push(tube(V(s * xr, yr, zb), V(s * xr, yr, za - 0.16), 0.026, METAL, 10), tube(V(s * xr, yr, za - 0.16), V(s * (xr - 0.2), yr, gz - 0.01), 0.026, METAL, 10)); for (const z of [zb + 0.1, (za + zb) / 2, za - 0.3]) fixed.push(boxM(0.14, 0.03, 0.05, s * (xr + 0.06), yr, z, PAINT)); } fixed.push(tube(V(-xr + 0.2, yr, gz - 0.01), V(xr - 0.2, yr, gz - 0.01), 0.026, METAL, 10), tube(V(-xr, yr, zb), V(xr, yr, zb), 0.026, METAL, 10)); }
  return { fixed, turn, cradle, barrel, gz, muzzle: 1.225 };
}

// ------------------------------------------------------------------------------------------------- the big guns' mounts
// k: koksan | malka | m107. y0 = deck, H = height of the mount, xc = the cheeks' x, tz = pivot. -> parts that turn with the gun
export function spgMount(q, k, { y0, H, xc, tz, ring: R, cal }) {
  const { boxM, cylX, cylY, cylZ, orientedBox, PAINT, DARK, METAL, GLASS, CAN } = q, { tube, slab, ring } = tools(q), o = [], gy = y0 + H * 0.95, s2 = [1, -1];
  o.push(cylY(R / 2, 0.14, 0, y0 + 0.1, tz, PAINT, 34), cylY(R / 2 - 0.08, 0.05, 0, y0 + 0.19, tz, METAL, 34), boxM(2 * xc + 0.22, 0.12, 1.7, 0, y0 + 0.23, tz - 0.12, PAINT));
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; o.push(cylY(0.022, 0.03, Math.sin(a) * (R / 2 - 0.05), y0 + 0.18, tz + Math.cos(a) * (R / 2 - 0.05), METAL, 6)); }
  const wheel = (x, y, z, r = 0.15) => { o.push(ring(r, 0.013, x, y, z, METAL, 'x'), tube(V(x, y, z), V(x - Math.sign(x) * 0.16, y, z), 0.02, METAL, 8)); for (const a of [0.3, 2.4, 4.5]) o.push(tube(V(x, y, z), V(x, y + Math.cos(a) * r, z + Math.sin(a) * r), 0.009, METAL, 5)); };
  const seat = (x, y, z) => o.push(boxM(0.36, 0.06, 0.36, x, y, z, DARK), boxM(0.34, 0.34, 0.05, x, y + 0.2, z - 0.19, DARK, 0, -0.12), tube(V(x, y0 + 0.24, z), V(x, y, z), 0.03, METAL, 8));
  // a grating to stand on, with a tube railing along the sides given (o outer, r rear, f front)
  const deck = (x0, x1, z0, z1, y, rail, h = 0.92) => { const xm = (x0 + x1) / 2, w = Math.abs(x1 - x0), l = z1 - z0; o.push(boxM(w, 0.02, l, xm, y - 0.02, (z0 + z1) / 2, DARK)); for (let z = z0 + 0.04; z < z1; z += 0.085) o.push(boxM(w, 0.03, 0.022, xm, y, z, METAL)); for (const x of [x0, x1]) o.push(boxM(0.04, 0.07, l, x, y - 0.01, (z0 + z1) / 2, PAINT));
    const xo = Math.abs(x1) > Math.abs(x0) ? x1 : x0, xi = xo === x1 ? x0 : x1, run = (a, b) => { const n = Math.max(1, Math.round(a.distanceTo(b) / 0.6)); for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); o.push(tube(p, p.clone().add(V(0, h, 0)), 0.016, PAINT, 6)); } for (const v of [1, 0.52]) o.push(tube(a.clone().add(V(0, h * v, 0)), b.clone().add(V(0, h * v, 0)), 0.018, PAINT, 6)); };
    if (rail.includes('o')) run(V(xo, y, z0), V(xo, y, z1)); if (rail.includes('r')) run(V(xi, y, z0), V(xo, y, z0)); if (rail.includes('f')) run(V(xi, y, z1), V(xo, y, z1)); };
  const cheek = (poly, t = 0.1) => { for (const s of s2) { o.push(slab(poly.map(([z, y]) => [z + tz, y + y0]), s * xc - t / 2, s * xc + t / 2)); o.push(cylX(0.19, t + 0.05, s * xc, gy, tz, PAINT, 24), cylX(0.13, t + 0.09, s * xc, gy, tz, METAL, 20), cylX(0.06, t + 0.12, s * xc, gy, tz, DARK, 14)); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; o.push(cylX(0.016, t + 0.07, s * xc, gy + Math.cos(a) * 0.16, tz + Math.sin(a) * 0.16, METAL, 6)); } } };
  const top = H * 0.95 + 0.2;
  if (k === 'koksan') {
    cheek([[-0.95, 0.28], [0.8, 0.28], [0.72, 0.55], [0.26, top], [-0.3, top], [-0.85, 0.75]]);
    for (const s of s2) { o.push(slab([[-0.4, 0.42], [0.36, 0.42], [0.1, top - 0.3], [-0.16, top - 0.3]].map(([z, y]) => [z + tz, y + y0]), s * (xc + 0.05), s * (xc + 0.075))); deck(s * (xc + 0.1), s * (xc + 0.78), tz - 1.85, tz + 0.35, y0 + 0.36, 'orf'); o.push(tube(V(s * 0.3, y0 + 0.3, tz + 0.75), V(s * 0.24, gy - 0.4, tz + 1.05), 0.075, PAINT, 14), tube(V(s * 0.24, gy - 0.44, tz + 1.03), V(s * 0.2, gy - 0.26, tz + 1.13), 0.045, METAL, 12)); }
    o.push(boxM(0.3, 0.44, 0.3, xc + 0.24, y0 + 0.72, tz + 0.12, PAINT), cylX(0.09, 0.2, xc + 0.2, y0 + 1.0, tz + 0.1, METAL, 14)); wheel(xc + 0.42, y0 + 0.86, tz + 0.08, 0.17); wheel(xc + 0.42, y0 + 0.62, tz - 0.22); seat(xc + 0.42, y0 + 0.74, tz - 0.5); o.push(boxM(0.4, 0.5, 0.6, -xc - 0.36, y0 + 0.62, tz + 0.0, PAINT), boxM(0.42, 0.03, 0.62, -xc - 0.36, y0 + 0.88, tz, METAL));
  } else if (k === 'malka') {
    cheek([[-1.1, 0.28], [0.95, 0.28], [0.95, 0.6], [0.34, top], [-0.36, top], [-1.05, 0.95]], 0.12);
    for (const s of s2) o.push(tube(V(s * (xc + 0.14), y0 + 0.4, tz + 0.72), V(s * (xc + 0.14), gy - 0.12, tz + 0.2), 0.085, PAINT, 16), tube(V(s * (xc + 0.14), gy - 0.2, tz + 0.23), V(s * (xc + 0.14), gy - 0.02, tz + 0.15), 0.05, METAL, 12), cylX(0.05, 0.2, s * (xc + 0.12), y0 + 0.4, tz + 0.72, METAL, 12));
    deck(xc + 0.1, xc + 0.86, tz - 1.7, tz + 0.5, y0 + 0.34, 'or'); deck(-xc - 0.1, -xc - 0.7, tz - 1.7, tz - 0.3, y0 + 0.34, 'or');
    o.push(boxM(0.42, 0.62, 0.36, xc + 0.42, y0 + 0.72, tz + 0.3, PAINT), boxM(0.34, 0.26, 0.02, xc + 0.42, y0 + 0.86, tz + 0.11, GLASS), cylY(0.05, 0.3, xc + 0.3, y0 + 1.15, tz + 0.3, METAL, 12)); wheel(xc + 0.72, y0 + 0.8, tz + 0.05); seat(xc + 0.42, y0 + 0.76, tz - 0.3); seat(xc + 0.42, y0 + 0.7, tz - 1.05);
    { const x = -xc - 0.34, p = V(x, y0 + 0.75, tz - 0.05), e = V(x, y0 + 1.5, tz - 1.25); o.push(cylY(0.17, 0.5, x, y0 + 0.5, tz - 0.05, PAINT, 20), cylX(0.13, 0.4, x, y0 + 0.78, tz - 0.05, METAL, 18), tube(p, e, 0.085, PAINT, 14), tube(V(x, y0 + 0.5, tz - 0.3), V(x, y0 + 1.15, tz - 0.75), 0.05, METAL, 12)); const g = new THREE.CylinderGeometry(cal / 2 + 0.05, cal / 2 + 0.05, 1.15, 18, 1, true, 0.35, Math.PI - 0.7); g.rotateZ(-Math.PI / 2); g.rotateY(Math.PI / 2); g.rotateZ(Math.PI / 2); const u = g.clone(); u.scale(0.96, 0.96, 1); { const I = u.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } u.computeVertexNormals(); } for (const [h, c] of [[g, PAINT], [u, METAL]]) { h.rotateX(-0.2); h.translate(e.x, e.y + 0.1, e.z - 0.1); o.push(q.paint(h, c)); } } // the loading crane with its tray
  } else {
    cheek([[-0.8, 0.28], [0.9, 0.28], [0.98, 0.5], [0.5, 0.78], [0.3, top], [-0.3, top], [-0.62, 0.8]], 0.13);
    for (const s of s2) { const x = s * (xc + 0.2); o.push(tube(V(x, y0 + 0.42, tz - 0.62), V(x, gy + 0.02, tz + 0.75), 0.105, PAINT, 18), tube(V(x, gy - 0.05, tz + 0.66), V(x, gy + 0.2, tz + 1.12), 0.055, METAL, 14), cylX(0.07, 0.3, s * (xc + 0.13), y0 + 0.42, tz - 0.62, METAL, 14), tube(V(s * 0.25, y0 + 0.28, tz + 0.8), V(s * 0.2, gy - 0.34, tz + 1.15), 0.07, PAINT, 14)); seat(s * (xc + 0.56), y0 + 0.56, tz - 0.35); o.push(boxM(0.5, 0.05, 1.0, s * (xc + 0.5), y0 + 0.25, tz - 0.2, METAL)); }
    wheel(xc + 0.55, y0 + 0.8, tz + 0.12); o.push(boxM(0.26, 0.36, 0.26, xc + 0.42, y0 + 0.66, tz + 0.26, PAINT), boxM(0.26, 0.36, 0.26, -xc - 0.42, y0 + 0.66, tz + 0.26, PAINT));
    { const x = xc + 0.16, p = V(x, y0 + 0.4, tz - 0.95), e = V(x + 0.1, y0 + 1.1, tz - 1.75); o.push(cylY(0.13, 0.3, x, y0 + 0.4, tz - 0.95, METAL, 18), tube(p, e, 0.07, PAINT, 14), tube(e, V(x - 0.2, y0 + 1.25, tz - 1.9), 0.05, METAL, 12), boxM(0.4, 0.05, 0.8, x - 0.05, y0 + 1.22, tz - 1.75, PAINT)); } // rammer and loader arm
  }
  return o;
}
// what tips with the gun: cradle, recoil brake and recuperators over and under the tube (gy, pz = the trunnions; rb = the tube's thickness there)
export function spgCradle(q, k, { gy, pz, rb }) {
  const { boxM, cylX, cylZ, PAINT, METAL, DARK } = q, o = [], w = 2 * rb + 0.16, C = (r, l, x, y, z, c = PAINT) => o.push(cylZ(r, l, x, gy + y, pz + z, c, 18)), l = k === 'malka' ? 3.2 : k === 'koksan' ? 3.0 : 2.3;
  o.push(boxM(w * 0.8, 0.15, l, 0, gy - rb - 0.1, pz + l / 2 - 0.35, PAINT)); for (let z = 0.35; z < l - 0.35; z += k === 'm107' ? 0.55 : 0.72) o.push(boxM(w, 2 * rb + 0.2, 0.08, 0, gy - 0.02, pz + z, PAINT)); C(rb + 0.05, 0.5, 0, 0, l - 0.55);
  if (k === 'm107') { for (const s of [1, -1]) { C(0.085, 1.5, s * 0.15, rb + 0.12, 0.45); C(0.05, 0.3, s * 0.15, rb + 0.12, 1.3, METAL); C(0.09, 0.05, s * 0.15, rb + 0.12, 1.2, METAL); } C(0.1, 1.7, 0, -rb - 0.26, 0.55); C(0.06, 0.3, 0, -rb - 0.26, 1.5, METAL); }
  else { const r = k === 'malka' ? 0.125 : 0.115, y = rb + r + 0.05; for (const s of [1, -1]) { C(r, l - 0.5, s * (r + 0.03), y, l / 2 - 0.45); C(r + 0.02, 0.07, s * (r + 0.03), y, l - 0.75, METAL); C(r + 0.02, 0.07, s * (r + 0.03), y, 0.1, METAL); C(r + 0.02, 0.09, s * (r + 0.03), y, -0.62, METAL); C(r * 0.55, 0.3, s * (r + 0.03), y, l - 0.62, METAL); } C(0.1, l - 0.8, 0, -rb - 0.27, l / 2 - 0.3); C(0.055, 0.4, 0, -rb - 0.27, l - 0.6, METAL); if (k === 'koksan') { C(0.075, l * 0.62, 0, y + r + 0.09, l * 0.3); C(0.085, 0.06, 0, y + r + 0.09, l * 0.6, METAL); } }
  return o;
}
// the spade at the tail, drawn folded up; Tank lowers it to the ground for firing. -> { g, pivot (m), len, y }
export function spgSpade(q, k, { W, yb, zT, yt }) {
  const { boxM, cylX, PAINT, METAL } = q, { tube, slab } = tools(q), g = [], fixed = [], hy = k === 'koksan' ? Math.max(yb + 0.35, yt - 0.35) : yb + 0.42, hz = zT - 0.14, len = k === 'koksan' ? 2.1 : k === 'malka' ? 1.75 : 1.6, xa = W * 0.36, wd = k === 'koksan' ? W * 0.95 : W * 1.12;
  g.push(cylX(0.07, 2 * xa + 0.3, 0, hy, hz, METAL, 16)); const y = v => hy + v;
  for (const s of [1, -1]) { const x = s * xa; fixed.push(boxM(0.05, 0.34, 0.3, x + 0.1, hy, zT - 0.04, PAINT), boxM(0.05, 0.34, 0.3, x - 0.1, hy, zT - 0.04, PAINT));
    if (k === 'koksan') g.push(slab([[hz + 0.09, y(-0.08)], [hz + 0.12, y(0.7)], [hz - 0.04, y(1.35)], [hz + 0.02, y(len - 0.12)], [hz - 0.12, y(len - 0.12)], [hz - 0.22, y(1.3)], [hz - 0.1, y(0.65)], [hz - 0.09, y(-0.08)]], x - 0.055, x + 0.055)); // curved arms
    else g.push(boxM(0.13, len - 0.3, 0.17, x, y((len - 0.3) / 2), hz, PAINT)); g.push(tube(V(x * 0.55, y(0.1), hz + 0.02), V(x * 0.55, y(len * 0.42), hz + 0.02), 0.06, PAINT, 14), tube(V(x * 0.55, y(len * 0.4), hz + 0.02), V(x * 0.55, y(len * 0.66), hz + 0.02), 0.036, METAL, 12)); }
  g.push(boxM(2 * xa, 0.11, 0.1, 0, y(len * 0.52), hz, PAINT), boxM(2 * xa, 0.1, 0.1, 0, y(len * 0.68), hz, PAINT));
  // the blade: a bent plate with ribs and a cutting edge
  const b0 = len - 0.52; g.push(slab([[hz - 0.06, y(b0)], [hz + 0.05, y(b0 + 0.16)], [hz + 0.07, y(b0 + 0.36)], [hz + 0.0, y(len)], [hz - 0.045, y(len)], [hz + 0.02, y(b0 + 0.36)], [hz + 0.0, y(b0 + 0.18)], [hz - 0.1, y(b0 + 0.02)]], -wd / 2, wd / 2), boxM(wd, 0.06, 0.035, 0, y(len - 0.02), hz - 0.02, METAL)); for (let i = 0; i < 7; i++) { const x = (i - 3) * wd / 6.4; g.push(slab([[hz - 0.08, y(b0 + 0.02)], [hz - 0.1, y(b0 + 0.3)], [hz - 0.03, y(len - 0.06)], [hz + 0.02, y(b0 + 0.3)]], x - 0.015, x + 0.015)); }
  return { g, fixed, y: hy, z: hz, len };
}
// the 2S7's wide low cab across the nose: sloped front with four windows, hatches on the roof. -> geometry and its plates' faces
export function wideCab(q, { yt, zF, hw, W, nose }) {
  const { boxM, cylY, cylZ, orientedBox, frustum, solidGeo, PAINT, DARK, METAL, GLASS, LAMP } = q, o = [], z1 = zF + 0.02, z0 = z1 - 2.15, y0 = yt - 0.04, H = 0.62, w = hw - 0.05, sf = 40, ss = 12;
  const f = frustum([[w - 0.3, z1], [-w + 0.3, z1], [-w, z1 - 0.45], [-w, z0], [w, z0], [w, z1 - 0.45]], y0, y0 + H, [sf, 30, ss, 16, ss, 30]).faces.map(q0 => ({ ...q0, lab: typeof q0.lab === 'number' ? ['f', 'fc', 's', 'r', 's', 'fc'][q0.lab] : q0.lab })); o.push(solidGeo(f, PAINT));
  const nf = V(0, Math.sin(sf * D2R), Math.cos(sf * D2R)), at = (x, v) => V(x, y0 + H * v, z1 - H * v * Math.tan(sf * D2R));
  for (const x of [-0.9, -0.31, 0.31, 0.9]) { if (Math.abs(x) + 0.26 > w - 0.35) continue; o.push(orientedBox(0.52, 0.34, 0.03, at(x, 0.58), nf, DARK), orientedBox(0.44, 0.26, 0.05, at(x, 0.58), nf, GLASS), orientedBox(0.54, 0.03, 0.09, at(x, 0.86).addScaledVector(nf, 0.03), nf, PAINT)); }
  for (const s of [1, -1]) { const n = V(s * Math.cos(ss * D2R), Math.sin(ss * D2R), 0), x = s * (w - H * 0.55 * Math.tan(ss * D2R)); o.push(orientedBox(0.46, 0.26, 0.03, V(x, y0 + H * 0.58, z1 - 0.95), n, DARK), orientedBox(0.38, 0.19, 0.045, V(x, y0 + H * 0.58, z1 - 0.95), n, GLASS)); for (const z of [z1 - 0.66, z1 - 1.32]) o.push(orientedBox(0.012, H * 0.95, 0.012, V(x, y0 + H * 0.5, z), n, DARK));
    o.push(cylY(0.3, 0.05, s * 0.62, y0 + H + 0.02, z0 + 0.72, METAL, 22), cylY(0.27, 0.05, s * 0.62, y0 + H + 0.05, z0 + 0.72, PAINT, 22), boxM(0.18, 0.04, 0.07, s * 0.62, y0 + H + 0.06, z0 + 0.43, METAL), boxM(0.24, 0.12, 0.12, s * 0.62, y0 + H + 0.06, z0 + 1.14, PAINT), boxM(0.18, 0.06, 0.02, s * 0.62, y0 + H + 0.08, z0 + 1.205, GLASS));
    o.push(cylZ(0.1, 0.1, s * (W / 2 + 0.05), yt - 0.12, z1 + 0.05, PAINT, 18), cylZ(0.085, 0.02, s * (W / 2 + 0.05), yt - 0.12, z1 + 0.105, LAMP, 18)); }
  if (nose) noseKit(q, o, nose, yt, zF);
  cabKit(q, o, { at, nf, w, H, y0, z0, z1, ss });
  return { o, faces: f, z0, top: y0 + H };
}

// fittings on the bow under a wide cab: splash board, spare links, hatches, bolted seams, tow shackles with a cable, steps, lamp guards
function noseKit(q, o, n, yt, zF) {
  const { orientedBox, cylX, cylZ, boxM, PAINT, DARK, METAL, LAMP, RED } = q, { tube, ring } = tools(q), X = n.hw;
  const T = V(0, yt, zF), N = V(0, n.y, n.z), B = V(0, n.yb, n.zb), un = V(0, N.z - T.z, T.y - N.y).normalize(), ln = V(0, B.z - N.z, N.y - B.y).normalize(); if (ln.z < 0) ln.negate();
  const l1 = T.distanceTo(N), l2 = N.distanceTo(B), U = (x, v, d = 0) => V(x, 0, 0).add(T.clone().lerp(N, v)).addScaledVector(un, d), L = (x, v, d = 0) => V(x, 0, 0).add(N.clone().lerp(B, v)).addScaledVector(ln, d);
  if (l1 < 0.45 || l2 < 0.3) return; // (hardly any bow plate)
  const ub = (w, h, t, x, v, d, c) => o.push(orientedBox(w, h, t, U(x, v, d), un, c)), lb = (w, h, t, x, v, d, c) => o.push(orientedBox(w, h, t, L(x, v, d), ln, c));
  // splash board: a low vee across the plate, with gussets behind it
  for (const s of [1, -1]) { const a = U(0, 0.36, 0.07), b = U(s * (X - 0.1), 0.2, 0.07), m = a.clone().lerp(b, 0.5), d = b.clone().sub(a), len = d.length(); d.normalize();
    const g = new THREE.BoxGeometry(len, 0.15, 0.016), M = new THREE.Matrix4().makeBasis(d, un, d.clone().cross(un)); M.setPosition(m); g.applyMatrix4(M); o.push(q.paint(g, PAINT));
    o.push(tube(U(0, 0.36, 0.145), U(s * (X - 0.1), 0.2, 0.145), 0.013, PAINT, 6)); for (const k of [0.25, 0.6, 0.92]) o.push(tube(U(s * (X - 0.1) * k, 0.36 - 0.16 * k, 0.12), U(s * (X - 0.1) * k, 0.24 - 0.16 * k, 0), 0.01, PAINT, 5)); }
  // rack of spare track links under it, held by a bar
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.17; ub(0.155, 0.26, 0.045, x, 0.64, 0.035, METAL); ub(0.1, 0.05, 0.06, x, 0.59, 0.04, DARK); ub(0.03, 0.12, 0.09, x, 0.66, 0.045, METAL); }
  ub(0.96, 0.035, 0.03, 0, 0.72, 0.075, PAINT); ub(0.96, 0.035, 0.05, 0, 0.8, 0.03, PAINT); for (const s of [1, -1]) ub(0.04, 0.3, 0.09, s * 0.46, 0.64, 0.045, PAINT);
  for (const s of [1, -1]) {
    // bolted cover with a handle, seam bolts along the plate's edges, grab rail and footstep up to the cab
    ub(0.3, 0.24, 0.02, s * (X - 0.31), 0.5, 0.012, PAINT); for (const a of [-1, 1]) for (const b of [-1, 1]) ub(0.025, 0.025, 0.02, s * (X - 0.31) + a * 0.125, 0.5 + b * 0.095 / l1, 0.03, METAL);
    for (let i = 0; i < 9; i++) ub(0.022, 0.022, 0.014, s * (X - 0.04), 0.06 + i * 0.105, 0.008, METAL);
    { const a = U(s * (X - 0.06), 0.42, 0.06), b = U(s * (X - 0.06), 0.08, 0.06); o.push(tube(a, b, 0.012, METAL, 7), tube(a, U(s * (X - 0.06), 0.42, 0), 0.012, METAL, 6), tube(b, U(s * (X - 0.06), 0.08, 0), 0.012, METAL, 6)); }
    // wire guard round each headlamp on the bow (Builder: lamps), width marker post on the edge
    o.push(tube(V(s * (X - 0.03), n.y + 0.05, n.z - 0.06), V(s * (X + 0.05), n.y + 0.42, n.z - 0.04), 0.008, METAL, 6)); { const g = new THREE.SphereGeometry(0.024, 10, 8); g.translate(s * (X + 0.05), n.y + 0.43, n.z - 0.04); o.push(q.paint(g, RED)); }
    // lower plate: tow bracket with its shackle, round drain plug, bolts
    const v = 0.38, x = s * X * 0.62; lb(0.2, 0.2, 0.03, x, v, 0.015, METAL); for (const k of [-0.045, 0.045]) lb(0.022, 0.13, 0.13, x + k, v, 0.075, METAL); o.push(cylX(0.022, 0.15, x, L(0, v, 0.1).y, L(0, v, 0.1).z, METAL, 10));
    { const c = L(x, v, 0.12), g = new THREE.TorusGeometry(0.06, 0.017, 8, 20); g.translate(c.x, c.y - 0.05, c.z + 0.01); o.push(q.paint(g, METAL)); }
    for (let i = 0; i < 7; i++) lb(0.022, 0.022, 0.014, s * (0.08 + i * (X - 0.14) / 6.2), 0.1, 0.008, METAL);
    // step on the hull's side
    o.push(boxM(0.09, 0.02, 0.26, s * (X + 0.045), n.y - 0.12, n.z - 0.62, METAL), tube(V(s * X, n.y - 0.02, n.z - 0.73), V(s * (X + 0.085), n.y - 0.12, n.z - 0.73), 0.01, METAL, 5), tube(V(s * X, n.y - 0.02, n.z - 0.51), V(s * (X + 0.085), n.y - 0.12, n.z - 0.51), 0.01, METAL, 5));
  }
  { const R = 0.09, c = L(0, 0.5, 0.012); lb(0.24, 0.24, 0.012, 0, 0.5, 0.006, PAINT); const g = new THREE.CylinderGeometry(R, R, 0.03, 18); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), ln)); g.translate(c.x, c.y, c.z); o.push(q.paint(g, METAL)); }
  // tow cable: from one bracket over the lip of the bow to the other, in clips
  { const P = [L(-X * 0.62, 0.2, 0.05), L(-X * 0.5, 0.02, 0.05), U(-X * 0.36, 0.93, 0.03), U(0, 0.9, 0.03), U(X * 0.36, 0.93, 0.03), L(X * 0.5, 0.02, 0.05), L(X * 0.62, 0.2, 0.05)], g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 40, 0.016, 7); o.push(q.paint(g, DARK)); for (const x of [-0.2, 0.2]) ub(0.04, 0.07, 0.05, x, 0.905, 0.025, METAL); }
}
// fittings on the wide cab itself: wipers, screen shutters' hinges, roof rails, mirrors, door handles and hinges, horn, bolts
function cabKit(q, o, { at, nf, w, H, y0, z0, z1, ss }) {
  const { orientedBox, boxM, cylX, cylY, cylZ, PAINT, DARK, METAL, GLASS } = q, { tube } = tools(q);
  for (const x of [-0.31, 0.31]) { o.push(tube(at(x + 0.12, 0.24).addScaledVector(nf, 0.04), at(x - 0.1, 0.66).addScaledVector(nf, 0.04), 0.007, DARK, 5)); o.push(orientedBox(0.05, 0.05, 0.05, at(x + 0.12, 0.24), nf, METAL)); for (const k of [-0.18, 0.18]) o.push(orientedBox(0.05, 0.05, 0.05, at(x + k, 0.9).addScaledVector(nf, 0.02), nf, METAL)); }
  for (let i = 0; i < 9; i++) { const x = (i - 4) * (w - 0.4) / 4.4; o.push(orientedBox(0.02, 0.02, 0.012, at(x, 0.07).addScaledVector(nf, 0.006), nf, METAL)); }
  for (const s of [1, -1]) { const n = V(s * Math.cos(ss * D2R), Math.sin(ss * D2R), 0), X = v => s * (w - H * v * Math.tan(ss * D2R)), p = (v, z, d) => V(X(v), y0 + H * v, z).addScaledVector(n, d);
    o.push(orientedBox(0.13, 0.025, 0.04, p(0.24, z1 - 1.18, 0.025), n, METAL)); for (const v of [0.25, 0.8]) o.push(orientedBox(0.1, 0.05, 0.03, p(v, z1 - 0.68, 0.014), n, METAL));
    const a = p(0.86, z1 - 1.42, 0.06), b = p(0.86, z1 - 1.95, 0.06); o.push(tube(a, b, 0.011, METAL, 7), tube(a, p(0.86, z1 - 1.42, 0), 0.011, METAL, 6), tube(b, p(0.86, z1 - 1.95, 0), 0.011, METAL, 6));
    const m = p(0.7, z1 - 0.5, 0.2); o.push(tube(p(0.55, z1 - 0.52, 0), m, 0.011, METAL, 6), boxM(0.15, 0.24, 0.03, m.x, m.y, m.z, PAINT), boxM(0.13, 0.21, 0.008, m.x, m.y, m.z - 0.018, GLASS));
    for (let i = 0; i < 4; i++) o.push(orientedBox(0.02, 0.02, 0.012, p(0.15 + i * 0.22, z0 + 0.1, 0.006), n, METAL)); }
  const yr = y0 + H; o.push(cylY(0.014, 0.1, 0, yr + 0.05, z0 + 0.35, METAL, 8), cylY(0.09, 0.09, 0, yr + 0.045, z0 + 0.95, PAINT, 18), cylY(0.1, 0.02, 0, yr + 0.095, z0 + 0.95, METAL, 18), cylZ(0.035, 0.2, 0.26, yr + 0.05, z1 - 0.62 - H * 0.6, METAL, 12), cylZ(0.055, 0.04, 0.26, yr + 0.05, z1 - 0.5 - H * 0.6, METAL, 14));
}
