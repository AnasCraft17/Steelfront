// Object 279 (USSR 1959): the boat-shaped hull and the cast turret of the workshop, and the four-track running gear (run.quad) that
// any tracked vehicle of the workshop can have: two belts a side on a hollow beam, all four under the hull. Metres, x left +, y up, z forward
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, u) => a + (b - a) * u, c01 = v => Math.min(1, Math.max(0, v));

// ---- four tracks
export const BEAM_MIN = 0.2, quadMaxTw = W => W / 2 - 0.02 - BEAM_MIN;
// dx: from the outer belt's middle to the inner one's; beam: the space between them
export function quadOf(W, tw) { const beam = Math.max(BEAM_MIN, Math.min(0.28, W / 2 - 0.03 - tw)); return { beam, dx: tw + beam }; }
// the beams with a boss for every road wheel, and the pylons that carry the hull
export function beamGeo(Q, { x, beam, y0, y1, yb, zR, zF, road, wy, rs, rr }) {
  const o = [], w = beam - 0.05, z0 = zR + rr * 0.35, z1 = zF - rs * 0.35;
  for (const s of [1, -1]) {
    const c = Math.min(0.16, (y1 - y0) * 0.45), sh = new THREE.Shape([[-z0, y0 + c], [-z0 - c, y0], [-z1 + c, y0], [-z1, y0 + c], [-z1, yb + 0.04], [-z0, yb + 0.04]].map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
    g.rotateY(Math.PI / 2); g.translate(s * x - w / 2, 0, 0); o.push(Q.paint(g.index ? g.toNonIndexed() : g, Q.PAINT));
    for (const z of road) o.push(Q.cylX(0.105, beam - 0.012, s * x, wy, z, Q.METAL, 16));
    for (let i = 0; i + 1 < road.length; i++) { const z = (road[i] + road[i + 1]) / 2; o.push(Q.cylX(0.05, beam - 0.03, s * x, wy + 0.06, z, Q.METAL, 10)); }
  }
  return o;
}

// ---- the hull: a flat oval with a sharp edge all round (the thin outer shield shaped like a boat), sections [z, 4 points] front to rear
const LEN = 6.77, FRONT = [0, 0.1, 0.28, 0.55, 0.9, 1.3, 1.75, 2.3], REAR = [1.5, 0.75, 0.45, 0.2, 0.06, 0];
export function boatSecs({ L, E, yb, yt }) {
  const H = yt - yb, k = L / LEN, e0 = yb + H * 0.4, out = [], half = L / 2, HW = 0.71;
  const add = (z, w, a, b) => { // a: how far the deck, b: how far the bottom has come out of the edge line
    const ye = e0 + H * (z > 0 ? -0.13 * Math.pow(c01((z / k - 0.7) / 2.685), 1.5) : 0.05 * c01(-z / 3)), yT = lerp(ye + 0.05, yt, a), yB = lerp(ye - 0.03, yb, b), wB = w * lerp(0.93, 0.6, b);
    out.push({ z: +z.toFixed(4), p: [[wB, yB], [w, ye], [w * lerp(0.97, 0.88, a), lerp(ye, yT, 0.58)], [w * lerp(0.92, HW, a), yT]].map(v => v.map(q => +q.toFixed(4))) }); };
  for (const d of FRONT) { const u = c01(d / 2.3), w = E * lerp(0.2, 1, Math.pow(1 - Math.pow(1 - u, 2.3), 1 / 2.0)); add(half - d * k, w, Math.sin(c01(d / 1.75) * Math.PI / 2), Math.sin(c01(d / 1.1) * Math.PI / 2)); }
  for (const d of REAR) { const u = c01(d / 0.75), w = E - 0.62 * E / 1.7 * (1 - Math.sqrt(1 - (1 - u) * (1 - u))); add(-half + d * k, w, lerp(0.62, 1, Math.sin(c01(d / 0.45) * Math.PI / 2)), lerp(0.35, 1, c01(d / 0.75))); }
  return { sec: out, ft: {} };
}
// normals shared between plates that meet at less than the given angle: a cast or pressed surface instead of flat facets
export function soften(g, deg = 38) {
  const p = g.attributes.position, n = p.count, F = [], M = new Map(), lim = Math.cos(deg * Math.PI / 180), nor = new Float32Array(n * 3), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), key = i => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
  for (let t = 0; t < n; t += 3) { a.fromBufferAttribute(p, t); b.fromBufferAttribute(p, t + 1); c.fromBufferAttribute(p, t + 2); const m = b.clone().sub(a).cross(c.clone().sub(a)), f = { m, u: m.clone().normalize() }; F.push(f); for (let k = 0; k < 3; k++) { const q = key(t + k); (M.get(q) || M.set(q, []).get(q)).push(f); } }
  for (let i = 0; i < n; i++) { const f = F[i / 3 | 0], s = V(0, 0, 0); for (const q of new Set(M.get(key(i)))) if (q.u.dot(f.u) > lim) s.add(q.m); s.normalize(); nor.set([s.x, s.y, s.z], i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g;
}

const turn = (Q, pts, x, y, z, col, seg = 24) => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(Math.max(a, 1e-4), b)), seg); g.translate(x, y, z); return Q.paint(g, col); };
const tube = (Q, pts, r, col, n = 24) => Q.paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 6), col);
const lamp = (Q, o, x, y, z, r = 0.1) => { o.push(Q.cylZ(r, 0.11, x, y, z, Q.PAINT, 18), Q.cylZ(r * 0.86, 0.02, x, y, z + 0.06, Q.LAMP, 18), Q.boxM(0.035, 0.12, 0.05, x, y - r, z - 0.02, Q.METAL)); };

// the hull's fittings: seams of the shield, lamps with guards, the driver's hatch, louvres, rails, two fuel drums at the stern, tow rope
export function boatKit(Q, { S, yt, zfT, zR0, tz, swept, on, top }) {
  const o = [], n = S.length, at = (i, k, u, s) => { const a = S[i].p[k], b = S[i].p[k + 1]; return V(s * lerp(a[0], b[0], u), lerp(a[1], b[1], u), S[i].z); };
  const run = (k, u, i0, i1, off, r) => { for (const s of [1, -1]) { const P = []; for (let i = i0; i <= i1; i++) { const q = at(i, k, u, s); q.x += s * off; q.y += off * (k ? 0.7 : -0.7); P.push(q); } o.push(tube(Q, P, r, Q.PAINT, (i1 - i0) * 5)); } };
  run(1, 0.02, 0, n - 1, 0.004, 0.022); for (const u of [0.2, 0.4, 0.6, 0.8, 1]) run(1, u, 0, n - 3, 0.004, 0.013); for (const u of [0.25, 0.75]) run(2, u, 0, 6, 0.003, 0.012); run(2, 0.5, 0, 7, 0.002, 0.009); for (const u of [0.35, 0.7]) run(0, u, 0, n - 3, 0.002, 0.009);
  // the ribs of the bow: arcs one inside the other, following the hull's outline over the front plate
  for (let m = 1; m <= 7; m++) { const f = 1 - m * 0.075, zc = S[7].z, P = []; for (let i = 7; i >= -7; i--) { const q = S[Math.abs(i)], x = (i < 0 ? -1 : 1) * q.p[1][0] * f * (i ? 1 : 0), z = zc + (q.z - zc) * f, h = on(x, z); if (h) P.push(V(x, h.y + 0.004, z)); } if (P.length > 6) o.push(tube(Q, P, 0.013, Q.PAINT, 60)); }
  // seams across the shield
  for (const s of [1, -1]) for (let i = 3; i < n - 1; i++) { const m = i === 7 ? 3 : 1; for (let j = 0; j < m; j++) { const f = (a, k, u) => a.clone().lerp(at(i + 1, k, u, s), j / m), P = [f(at(i, 1, 0, s), 1, 0), f(at(i, 1, 0.5, s), 1, 0.5), f(at(i, 1, 1, s), 1, 1)]; o.push(tube(Q, P, 0.01, Q.PAINT, 6)); } }
  const place = (x, z) => { const p = on(x, z); return p ? { c: V(x, p.y, z), n: p.n } : null; };
  // driver's hatch on the centre line, ahead of the turret, with its periscopes
  { const z = Math.max(tz + swept + 0.42, zfT + 0.18), p = place(0, z); if (p) { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), p.n), lay = (g, d) => { g.applyQuaternion(q); g.translate(p.c.x + p.n.x * d, p.c.y + p.n.y * d, p.c.z + p.n.z * d); o.push(g); };
    lay(Q.cylY(0.31, 0.05, 0, 0, 0, Q.PAINT, 26), 0.012); lay(Q.cylY(0.27, 0.05, 0, 0, 0, Q.PAINT, 26), 0.035); lay(Q.boxM(0.18, 0.05, 0.07, 0, 0, -0.3, Q.METAL), 0.03); lay(Q.boxM(0.14, 0.02, 0.02, 0, 0, 0.1, Q.METAL), 0.075);
    for (const i of [-1, 0, 1]) { const r = place(i * 0.24, z + 0.36 - Math.abs(i) * 0.07); if (r) o.push(Q.orientedBox(0.17, 0.09, 0.09, r.c.clone().addScaledVector(r.n, 0.03), r.n, Q.PAINT), Q.boxM(0.13, 0.05, 0.02, r.c.x, r.c.y + 0.045, r.c.z + 0.06, Q.GLASS)); } } }
  for (const s of [1, -1]) { // headlamps under a bent guard, tow eyes
    const p = place(s * 0.98, S[4].z - 0.12); if (p) { const { c } = p; lamp(Q, o, c.x, c.y + 0.15, c.z); lamp(Q, o, c.x - s * 0.23, c.y + 0.14, c.z + 0.03, 0.075);
      const G = [[0.17, 0], [0.17, 0.22], [0.02, 0.3], [-0.28, 0.3], [-0.38, 0.2], [-0.38, 0.02]].map(([a, b]) => V(c.x + s * a, c.y + b, c.z + 0.1)); o.push(tube(Q, G, 0.013, Q.PAINT)); }
    const h = place(s * 0.62, S[2].z); if (h) o.push(Q.boxM(0.05, 0.12, 0.16, h.c.x, h.c.y + 0.03, h.c.z, Q.METAL), Q.cylX(0.035, 0.09, h.c.x, h.c.y + 0.08, h.c.z + 0.05, Q.METAL, 10));
    // hand rail along the shoulder and a stowage box each side of the engine deck
    const z0 = tz + 0.9, z1 = tz - 1.25, X = z => { let i = 0; while (i < n - 2 && S[i + 1].z > z) i++; const u = c01((S[i].z - z) / Math.max(1e-6, S[i].z - S[i + 1].z)); return at(i, 2, 0.3, s).lerp(at(i + 1, 2, 0.3, s), u); }, A = X(z0), B = X(z1), up = v => v.clone().add(V(s * 0.05, 0.09, 0)); o.push(tube(Q, [A, up(A), up(A.clone().lerp(B, 0.33)), up(A.clone().lerp(B, 0.67)), up(B), B], 0.013, Q.PAINT, 30));
  }
  // engine deck: long louvres either side of the cover plate, seams, the cooling exhaust grille
  const ze0 = tz - swept - 0.12, ze1 = zR0 + 0.42, el = ze0 - ze1; if (el > 0.4) { const y = z => top(z), zm = (ze0 + ze1) / 2, w = S[7].p[3][0] * 2;
    o.push(Q.boxM(w * 0.32, 0.03, el * 0.86, 0, y(zm) + 0.015, zm, Q.PAINT)); for (const z of [-0.3, 0.3]) o.push(Q.boxM(0.16, 0.02, 0.02, 0, y(zm) + 0.06, zm + z * el, Q.METAL));
    for (const s of [1, -1]) { const x = s * w * 0.33; o.push(Q.boxM(w * 0.25, 0.035, el * 0.9, x, y(zm) + 0.017, zm, Q.PAINT)); const m = Math.max(5, Math.round(el * 11)); for (let i = 0; i < m; i++) o.push(Q.boxM(w * 0.22, 0.03, 0.035, x, y(zm) + 0.035, ze1 + el * (0.1 + 0.8 * (i + 0.5) / m), i % 2 ? Q.PAINT : Q.DARK)); } }
  // two drums across the stern in their brackets, the unditching log's hooks, rear lamps
  { const q = S[n - 1], R = 0.215, y = lerp(q.p[1][1], q.p[3][1], 0.55) + 0.02, l = Math.max(0.5, q.p[1][0] * 0.84), z = zR0 - R - 0.03; for (const s of [1, -1]) { const x = s * (l / 2 + 0.03); o.push(Q.cylX(R, l, x, y, z, Q.PAINT, 28), Q.cylX(R * 0.8, l + 0.03, x, y, z, Q.PAINT, 24)); for (const e of [-0.32, 0.32]) o.push(Q.cylX(R + 0.012, 0.05, x + e * l, y, z, Q.METAL, 28), Q.boxM(0.05, 0.3, 0.14, x + e * l, y - 0.02, zR0 - 0.02, Q.METAL)); o.push(Q.cylY(0.04, 0.05, x + s * l * 0.12, y + R + 0.01, z, Q.METAL, 12)); }
    for (const s of [1, -1]) o.push(Q.boxM(0.1, 0.09, 0.05, s * (q.p[1][0] - 0.12), q.p[1][1] + 0.16, zR0 - 0.02, Q.PAINT), Q.boxM(0.07, 0.06, 0.02, s * (q.p[1][0] - 0.12), q.p[1][1] + 0.16, zR0 - 0.05, [0.5, 0.05, 0.04])); }
  return o;
}

// the turret's fittings: loader's domed hatch, the sight's armoured hood, infrared lamp beside the gun, searchlight on the cupola, rails
export function dishKit(Q, { hat, sgt, cup, wall, ty0, H, top, k }) {
  const o = [];
  o.push(turn(Q, [[0.31, -0.05], [0.31, 0.02], [0.27, 0.035], [0.25, 0.07], [0.17, 0.12], [0.08, 0.14], [0, 0.145]], hat.x, hat.y, hat.z, Q.PAINT, 28), Q.boxM(0.16, 0.05, 0.1, hat.x, hat.y + 0.02, hat.z - 0.3, Q.METAL), Q.boxM(0.02, 0.02, 0.14, hat.x, hat.y + 0.155, hat.z, Q.METAL));
  o.push(turn(Q, [[0.2, -0.06], [0.2, 0.05], [0.17, 0.12], [0.1, 0.16], [0, 0.17]], sgt.x, sgt.y, sgt.z, Q.PAINT, 24), Q.boxM(0.17, 0.09, 0.06, sgt.x, sgt.y + 0.08, sgt.z + 0.17, Q.PAINT), Q.boxM(0.13, 0.055, 0.02, sgt.x, sgt.y + 0.08, sgt.z + 0.205, Q.GLASS));
  for (let i = 0; i < 5; i++) { const a = -1.2 + i * 0.6; o.push(Q.boxM(0.11, 0.06, 0.05, cup.x + Math.sin(a) * 0.36, cup.y + 0.05, cup.z + Math.cos(a) * 0.36, Q.PAINT, a), Q.boxM(0.085, 0.035, 0.01, cup.x + Math.sin(a) * 0.387, cup.y + 0.055, cup.z + Math.cos(a) * 0.387, Q.GLASS, a)); } // the cupola's vision blocks
  { const x = cup.x - 0.45, z = cup.z + 0.2, y = cup.y; o.push(Q.cylY(0.025, 0.34, x, y + 0.05, z, Q.METAL, 10)); lamp(Q, o, x, y + 0.27, z + 0.03, 0.095); }
  for (const s of [1, -1]) { // grab rails and lifting eyes on the casting
    const P = [0.05, 0.05, 0.3, 0.62, 0.9, 0.9].map((u, i) => { const w = wall(u, 0.34, s); return i && i < 5 ? w.c.addScaledVector(w.n, 0.07) : w.c; }); o.push(tube(Q, P, 0.013, Q.PAINT, 30));
    for (const u of [-0.3, 1.25]) { const w = wall(u, 0.75, s); o.push(Q.orientedBox(0.06, 0.11, 0.09, w.c, w.n, Q.PAINT)); } }
  { const w = wall(-0.45, 0.62, -1), c = w.c.clone().add(V(0, 0.1, 0.08)); o.push(Q.cylZ(0.14, 0.14, c.x, c.y, c.z, Q.PAINT, 22), Q.cylZ(0.12, 0.02, c.x, c.y, c.z + 0.075, [0.1, 0.03, 0.04], 22), Q.cylY(0.03, 0.16, c.x, c.y - 0.14, c.z - 0.03, Q.METAL, 8)); } // infrared lamp
  { const y = top(0, -0.62 * k); if (y !== null) o.push(turn(Q, [[0.15, -0.04], [0.15, 0.04], [0.11, 0.08], [0, 0.09]], 0, y, dishKit.tz - 0.62 * k, Q.PAINT, 20)); }
  return o;
}
