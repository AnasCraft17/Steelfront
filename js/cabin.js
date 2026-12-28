// The inside of a closed cab with windows (lorries, the 203 mm carriage): the walls get real openings, with clear glass, a lining, seats,
// dashboard, wheel and the men in their seats. Drawn only from close by, and only when the setting "Interior kabin" is on; otherwise the
// windows are the dark panes they always were (parts cabIn + cabGlass against cabShut).
import * as THREE from 'three';
import { S as CFG } from './config.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), NEAR = 42;
const LINING = [0.13, 0.135, 0.11], FLOOR = [0.05, 0.048, 0.042], ROOF = [0.17, 0.17, 0.145], SEAT = [0.075, 0.045, 0.025], DASH = [0.06, 0.062, 0.055], DIAL = [0.55, 0.55, 0.47];
// the axes of a flat place, the same as the builder's orientedBox uses
const axes = n => { const z = n.clone().normalize(), x = Y.clone().cross(z); if (x.lengthSq() < 1e-4) x.set(1, 0, 0).cross(z); x.normalize(); return [x, z.clone().cross(x), z]; };
const soup = (pos, col) => { const g = new THREE.BufferGeometry(), c = new Float32Array(pos.length); for (let i = 0; i < c.length; i++) c[i] = col[i % 3]; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
// the sheets of a convex body with the windows cut out. inset: the lining, that far inside and facing inwards. col: a colour, or one by the face's label (null: left out)
function sheets(faces, wins, col, inset = 0) {
  const C = V(); let n = 0; for (const f of faces) for (const p of f.pts) { C.add(p); n++; } C.divideScalar(n); const out = [];
  for (const f of faces) {
    const c = typeof col === 'function' ? col(f.lab) : col; if (!c || f.pts.length < 3) continue;
    const N = f.pts[1].clone().sub(f.pts[0]).cross(f.pts[2].clone().sub(f.pts[0])).normalize(); if (N.dot(f.pts[0].clone().sub(C)) < 0) N.negate();
    const [x, y] = axes(N), o = f.pts[0], uv = p => new THREE.Vector2(p.clone().sub(o).dot(x), p.clone().sub(o).dot(y)), at = q => o.clone().addScaledVector(x, q.x).addScaledVector(y, q.y).addScaledVector(N, -inset);
    let ring = f.pts.map(uv); if (THREE.ShapeUtils.isClockWise(ring)) ring = ring.reverse();
    const holes = wins.filter(w => w.n.dot(N) > 0.995 && Math.abs(w.p.clone().sub(o).dot(N)) < 0.08).map(w => { const m = uv(w.p), a = w.w / 2, b = w.h / 2; return [[-a, -b], [-a, b], [a, b], [a, -b]].map(q => new THREE.Vector2(m.x + q[0], m.y + q[1])); });
    const P = [...ring, ...holes.flat()].map(at), pos = []; for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(ring, holes)) for (const i of inset ? [a, d, b] : [a, b, d]) pos.push(P[i].x, P[i].y, P[i].z);
    if (inset) for (const h of holes) { const I = h.map(at); for (let i = 0; i < 4; i++) { const a = I[i], b = I[(i + 1) % 4], a1 = a.clone().addScaledVector(N, inset), b1 = b.clone().addScaledVector(N, inset); for (const q of [a, a1, b1, a, b1, b]) pos.push(q.x, q.y, q.z); } } // the window's reveal
    out.push(soup(pos, c));
  }
  return out;
}
// q: the builder's shapes; bodies: the cab's convex bodies, from below to the roof; wins: [{ p, n, w, h, f }] glass size, f: width of the dark frame round it.
// men: { id: [x, y, z] } the seats (y: the cushion), metres; floor: its height; front: [z, y] the dashboard's upper edge; wheel: with a steering wheel
export function buildCab(q, { bodies, wins, men, floor, front, back, half, wheel = true }) {
  const { boxM, cylX, cylY, cylZ, orientedBox, paint, PAINT, DARK, METAL, GLASS, RED } = q, last = bodies.length - 1, out = [], o = [], glass = [], shut = [];
  bodies.forEach((B, i) => { const open = l => l === 'd' && i > 0 || l === 'u' && i < last; // (no sheet between two bodies)
    out.push(...sheets(B, wins, l => open(l) ? null : PAINT)); o.push(...sheets(B, wins, l => open(l) ? null : l === 'd' ? FLOOR : l === 'u' ? ROOF : LINING, 0.025)); });
  for (const { p, n, w, h, f } of wins) { const [x, y] = axes(n), bar = (a, b, c, d) => out.push(orientedBox(a, b, 0.03, p.clone().addScaledVector(x, c).addScaledVector(y, d), n, DARK));
    for (const s of [1, -1]) { bar(f, h + 2 * f, s * (w + f) / 2, 0); bar(w, f, 0, s * (h + f) / 2); }
    glass.push(orientedBox(w, h, 0.012, p, n, [1, 1, 1])); shut.push(orientedBox(w, h, 0.045, p, n, GLASS)); }
  // seats
  const box = (w, h, d, x, y, z, c, rx = 0) => o.push(boxM(w, h, d, x, y, z, c, 0, rx));
  for (const id in men) { const [x, y, z] = men[id], w = Math.min(0.48, 2 * (half - Math.abs(x)) - 0.06); box(w, 0.1, 0.46, x, y - 0.05, z + 0.15, SEAT); box(w, 0.5, 0.09, x, y + 0.24, z - 0.13, SEAT, -0.12); if (y - 0.12 - floor > 0.04) box(w * 0.8, y - 0.1 - floor, 0.34, x, (y - 0.1 + floor) / 2, z + 0.13, DASH); }
  // dashboard: a panel with its dials, a grab rail before the passenger, map case
  const [fz, fy] = front, W = 2 * half - 0.12, [dx, dy, dz] = men.driver;
  box(W, 0.2, 0.2, 0, fy - 0.12, fz - 0.13, DASH); box(W, 0.02, 0.26, 0, fy - 0.01, fz - 0.14, LINING);
  for (const [x, r] of [[-0.17, 0.045], [-0.055, 0.034], [0.035, 0.034], [0.145, 0.045]]) o.push(cylZ(r + 0.006, 0.012, dx + x, fy - 0.11, fz - 0.235, METAL, 16), cylZ(r, 0.014, dx + x, fy - 0.11, fz - 0.237, [0.02, 0.02, 0.02], 16), orientedBox(0.006, r * 0.85, 0.004, V(dx + x + r * 0.2, fy - 0.1, fz - 0.246), V(0, 0, -1), DIAL, V(0.5, 0.8, 0)));
  for (let i = 0; i < 4; i++) o.push(cylZ(0.01, 0.03, dx - 0.12 + i * 0.075, fy - 0.185, fz - 0.24, i === 3 ? RED : METAL, 8));
  o.push(cylX(0.011, 0.34, -dx, fy - 0.07, fz - 0.27, METAL, 8)); box(0.3, 0.12, 0.015, -dx, fy - 0.15, fz - 0.235, METAL);
  if (wheel) { // wheel on its column, levers, pedals; the doors' handles, armrests and pockets
    const c = V(dx, dy + 0.275, dz + 0.37), rod = (a, b, r, k) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); o.push(paint(g, k)); };
    const g = new THREE.TorusGeometry(0.165, 0.013, 7, 26); g.rotateX(-0.9); g.translate(c.x, c.y, c.z); o.push(paint(g, DARK)); rod(V(dx, floor + 0.12, fz - 0.16), c, 0.018, METAL); for (const a of [0.5, 2.64, 4.71]) rod(c, V(c.x + Math.cos(a) * 0.16, c.y + Math.sin(a) * 0.16 * Math.cos(0.9), c.z - Math.sin(a) * 0.16 * Math.sin(0.9)), 0.008, DARK);
    for (const [x, l, k] of [[0, 0.5, DARK], [0.09, 0.34, RED]]) { const a = V(x, floor, dz + 0.36), b = V(x + 0.02, floor + l, dz + 0.27); rod(a, b, 0.01, METAL); o.push(cylY(0.022, 0.05, b.x, b.y + 0.015, b.z, k, 10)); }
    for (const x of [-0.13, 0, 0.12]) o.push(boxM(0.07, 0.1, 0.02, dx + x, floor + 0.12, fz - 0.14, METAL, 0, -0.5));
    for (const s of [1, -1]) { box(0.03, 0.05, 0.3, s * (half - 0.06), fy - 0.16, dz + 0.24, SEAT); box(0.02, 0.16, 0.34, s * (half - 0.05), fy - 0.42, dz + 0.26, DASH); o.push(cylX(0.012, 0.05, s * (half - 0.07), fy - 0.06, dz + 0.42, METAL, 8)); }
  }
  else box(2 * half, 0.012, fz - back - 0.06, 0, floor + 0.015, (fz + back) / 2, FLOOR); // over the hull's roof
  // on the rear wall: extinguisher, radio
  o.push(cylY(0.05, 0.3, 0, floor + 0.42, back + 0.1, RED, 12), cylY(0.018, 0.05, 0, floor + 0.6, back + 0.1, METAL, 8)); box(0.26, 0.17, 0.12, -dx, fy + 0.02, back + 0.09, DASH);
  for (const x of [-0.06, 0.05]) o.push(cylZ(0.02, 0.02, -dx + x, fy + 0.04, back + 0.155, DIAL, 10));
  return { out, in: o, glass, shut, men };
}
let PANE = null; // clear, slightly green glass that mirrors the sky; one material for all
export const pane = () => PANE || (PANE = new THREE.MeshStandardMaterial({ color: 0x33423f, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false }));

// ---------------------------------------------------------------- on a tank
export function setupCab(t, mk) {
  t.cab = null; if (!t.model.parts.cabIn) return; const c = t.cab = { in: mk('cabIn', t.body), glass: mk('cabGlass', t.body), shut: mk('cabShut', t.body), on: null, dark: false };
  for (const k of ['in', 'glass']) c[k].traverse(o => { if (o.isMesh) { o.userData.extra = true; o.castShadow = false; o.raycast = () => {}; } }); c.glass.traverse(o => { o.renderOrder = 2; });
}
// d: distance to the camera (0 in the garage). -> whether the inside is drawn
export function stepCab(t, d) {
  const c = t.cab; if (!c) return false; const on = CFG.gfx.cabin !== 0 && d < (c.on ? NEAR + 4 : NEAR);
  if (on !== c.on) { c.on = on; c.in.visible = c.glass.visible = on; c.shut.visible = !on; }
  if (t.modules && !t.alive && !c.dark) { c.dark = true; c.in.traverse(o => { if (o.isMesh) o.material.color.multiplyScalar(0.25); }); } // burnt out
  return on;
}
