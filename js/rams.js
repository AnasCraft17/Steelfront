// Hydraulic rams and equilibrators of the open gun mounts: pinned to the mount below and to the cradle above, they turn on their lower
// pin and slide out, tube by tube, as the gun goes up. builder.js gives the two pins at zero elevation, Tank moves them (stepRams)
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), v0 = V(0, 0, 0), v1 = V(0, 0, 0);
// where the upper pin e stands with the gun raised by a about its trunnions
const pin = (r, a, out) => { const c = Math.cos(a), s = Math.sin(a); return out.set(r.e.x, r.p.y + r.e.y * c + r.e.z * s, r.p.z + r.e.z * c - r.e.y * s); };
// list: { b: lower pin, e: upper pin, r: radius, web: [half width, top] of the block that carries the upper pins, or shaft } in metres; piv: the trunnions [y, z]; elev: the gun's range in degrees; k: model units per metre.
// cut < 1: a shorter cylinder, so the bright rod shows at any elevation; hose: with its oil line and clamps
// -> the rams for the model's profile, their parts, and the brackets that belong to the mount (fix) and to the cradle (tip), metres
export function ramSet(Q, list, piv, elev, k) {
  const rams = [], parts = {}, fix = [], tip = [], D2R = Math.PI / 180;
  for (const { b, e, r, shaft, web, cut = 1, hose } of list) for (const s of [1, -1]) {
    const R = { b: V(s * b[0], b[1], b[2]), p: V(0, piv[0], piv[1]), e: V(s * e[0], e[1] - piv[0], e[2] - piv[1]) }; let lo = 9, hi = 0;
    for (let i = 0; i <= 12; i++) { const d = pin(R, (elev[0] + (elev[1] - elev[0]) * i / 12) * D2R, v0).distanceTo(R.b); lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const len = Math.max(0.2, (lo - r * 0.9) * cut), n = Math.min(4, Math.max(1, Math.ceil((hi - len) / (len * 0.86)))), id = rams.length, tube = (rr, l, col, cap) => { const o = [Q.cylY(rr, l, 0, l / 2, 0, col, 18)]; if (cap) o.push(Q.cylY(rr * 1.13, Math.min(0.06, l * 0.12), 0, l - 0.03, 0, Q.METAL, 18)); return o; };
    // the cylinder with its foot, and the inner tubes, each a little thinner, drawn down from its upper end
    parts[id + '_0'] = [...tube(r, len, Q.PAINT, true), Q.cylX(r * 0.75, r * 2.1, 0, 0, 0, Q.PAINT, 16)];
    if (hose) { const g = [0.16, 0.9].map(u => Q.cylX(r * 0.3, r * 0.9, s * r * 1.1, len * u, 0, Q.METAL, 10)); parts[id + '_0'].push(...g, Q.cylY(r * 0.2, len * 0.74, s * r * 1.45, len * 0.53, 0, Q.DARK || [0.05, 0.05, 0.05], 8), Q.cylY(r * 1.16, r * 0.5, 0, len * 0.55, 0, Q.PAINT, 18), Q.cylY(r * 1.16, r * 0.5, 0, r * 1.5, 0, Q.PAINT, 18)); }
    for (let i = 1; i <= n; i++) { const rr = r * (i === n ? 0.52 : 1 - 0.2 * i), o = tube(rr, len, i === n ? [0.62, 0.64, 0.66] : Q.METAL, i < n); if (i === n) o.push(Q.cylX(r * 0.7, r * 1.7, 0, len, 0, Q.METAL, 16)); for (const g of o) g.translate(0, -len, 0); parts[id + '_' + i] = o; }
    const ear = (o, x, y, z, up) => { for (const q of [1, -1]) o.push(Q.boxM(0.03, r * 2.4, r * 2, x + q * (r * 1.05 + 0.018), y + up * r * 0.6, z, Q.PAINT)); o.push(Q.cylX(r * 0.36, r * 2.1 + 0.09, x, y, z, Q.METAL, 12)); };
    ear(fix, R.b.x, R.b.y, R.b.z, -1); if (shaft) { const xi = Math.min(shaft, e[0]), w = e[0] - xi + r * 1.3; tip.push(Q.cylX(r * 0.42, w, s * (xi + w / 2), e[1], e[2], Q.METAL, 14)); } else ear(tip, s * e[0], e[1], e[2], 1);
    if (web && s > 0) tip.push(Q.cylX(r * 0.62, 2 * (e[0] + r * 1.05), 0, e[1], e[2], Q.PAINT, 16), Q.boxM(2 * web[0], web[1] - e[1] + r * 0.8, r * 3, 0, (web[1] + e[1] - r * 0.8) / 2, e[2], Q.PAINT)); // a cross-shaft between the two pins, carried by a block under the cradle
    for (const q of ['b', 'p', 'e']) R[q].multiplyScalar(k); R.len = len * k; R.n = n; rams.push(R);
  }
  return { rams, parts, fix, tip };
}
export function setupRams(t, mk) {
  t.rams = null; const L = t.M.rams; if (!L || !L.length) return; const o = t.M.turretPivot;
  t.rams = L.map((R, i) => { const g = new THREE.Group(); g.position.copy(R.b).sub(o); t.turret.add(g); return { R, g, t: Array.from({ length: R.n }, (_, j) => mk(`ram${i}_${j + 1}`, g)), c: mk(`ram${i}_0`, g) }; }); stepRams(t);
}
// the cylinders of a tail spade: pinned to the hull and to the spade's arm, they push it down and pull it up again (deploy)
// F: the small ones between the spade's arm and the plate hinged to its end (they ride on the arm)
export function setupSpadeRams(t, mk, L, F) {
  const set = (L, name, to, o) => L && L.length ? L.map((R, i) => { const g = new THREE.Group(); g.position.copy(R.b).sub(o); to.add(g); return { R, g, t: Array.from({ length: R.n }, (_, j) => mk(`${name}${i}_${j + 1}`, g)), c: mk(`${name}${i}_0`, g) }; }) : null;
  t.sRams = set(L, 'sram', t.body, V(0, 0, 0)); t.fRams = set(F, 'fram', t.spade, t.spade.position); t._sramA = null; stepSpadeRams(t);
}
export function stepSpadeRams(t) { const a = -t.spade.rotation.x; if (t._sramA === a) return; t._sramA = a; for (const q of t.sRams || []) lay(q, a); if (t.fRams) for (const q of t.fRams) lay(q, t.spadeFoot ? -t.spadeFoot.rotation.x : 0); }
function lay({ R, g, t: T }, a) { const d = pin(R, a, v0).sub(R.b), l = d.length(); g.quaternion.setFromUnitVectors(UP, v1.copy(d).divideScalar(l)); T.forEach((q, i) => { q.position.y = R.len + (l - R.len) * (i + 1) / R.n; }); }
export function stepRams(t) {
  if (!t.rams) return; const a = -t.gun.rotation.x; if (t._ramA === a) return; t._ramA = a;
  for (const q of t.rams) lay(q, a);
}
