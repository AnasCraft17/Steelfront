// Side skirts of the workshop's vehicles: separate panels hung on a rail under the hull's edge, with seams, hinges, bolts, grab handles
// and a rubber hem; the end panels are cut away in front of the sprocket and the idler. Metres; x left, y up, z forward.
import * as THREE from 'three';

// a convex plate: outline [z, y] (either way round), from x = 0 to t with a bevelled outer edge, mirrored to side s and put at x
function plate(P, t, b, s, x) {
  const n = P.length, cz = P.reduce((a, p) => a + p[0] / n, 0), cy = P.reduce((a, p) => a + p[1] / n, 0), pos = [];
  const zs = P.map(p => p[0]), ys = P.map(p => p[1]), kz = 1 - 2 * b / Math.max(0.1, Math.max(...zs) - Math.min(...zs)), ky = 1 - 2 * b / Math.max(0.1, Math.max(...ys) - Math.min(...ys));
  const A = P.map(p => [0, p[1], p[0]]), B = P.map(p => [t - b, p[1], p[0]]), C = P.map(p => [t, cy + (p[1] - cy) * ky, cz + (p[0] - cz) * kz]);
  const tri = (a, c, d) => { const e = [0, 1, 2].map(i => c[i] - a[i]), f = [0, 1, 2].map(i => d[i] - a[i]), nx = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], m = [0, 1, 2].map(i => (a[i] + c[i] + d[i]) / 3), o = [m[0] - t / 2, m[1] - cy, m[2] - cz];
    const out = nx[0] * o[0] + nx[1] * o[1] + nx[2] * o[2] > 0; for (const q of out === s > 0 ? [a, c, d] : [a, d, c]) pos.push(x + s * q[0], q[1], q[2]); };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (const [U, V] of [[A, B], [B, C]]) { tri(U[i], U[j], V[j]); tri(U[i], V[j], V[i]); } }
  for (let i = 1; i + 1 < n; i++) { tri(C[0], C[i], C[i + 1]); tri(A[0], A[i], A[i + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
// -> { geo, boxes: [[y0, y1, z0, z1]] of the armour }; x: the plate's middle, th mm; wall: the hull's side above the skirt
export function skirtKit(Q, { s, x, y0, y1, z0, z1, th, wall }) {
  const { boxM, cylX, cylZ, paint, PAINT, METAL, DARK, RUBBER } = Q, geo = [], L = z1 - z0, H = y1 - y0, n = Math.max(2, Math.round(L / 0.86)), w = L / n, t = Math.max(0.016, Math.min(0.09, th / 1000)), thin = th < 15, X = x - s * t / 2, F = x + s * t / 2, hem = thin ? 0 : Math.min(0.07, H * 0.16);
  const cut = Math.min(H * 0.55, 0.3), cl = Math.min(w * 0.75, cut * 1.7), boxes = [[y0, y1, z0 + (n > 2 ? w : 0), z1 - (n > 2 ? w : 0)]]; if (n > 2) boxes.push([y0 + cut * 0.5, y1, z0, z0 + w], [y0 + cut * 0.5, y1, z1 - w, z1]);
  const tone = k => PAINT.map(v => v * k);
  geo.push(boxM(0.012, H * 0.8, L - 0.3 - cl, X - s * 0.012, (y0 + y1) / 2 + H * 0.08, (z0 + z1) / 2, DARK)); // the dark behind the seams
  for (let i = 0; i < n; i++) {
    const a = z0 + i * w + 0.009, b = a + w - 0.018, yb = y0 + hem, P = [[a, y1], [b, y1]], first = i === 0, last = i === n - 1;
    if (last) P.push([b, y0 + cut], [b - cl, yb]); else P.push([b, yb]); if (first) P.push([a + cl, yb], [a, y0 + cut]); else P.push([a, yb]);
    geo.push(paint(plate(P, t, Math.min(0.012, t * 0.4), s, X), tone(i % 2 ? 0.97 : 1.02)));
    const f0 = first ? a + cl : a, f1 = last ? b - cl : b, zc = (f0 + f1) / 2 + (first ? -cl * 0.25 : last ? cl * 0.25 : 0), m = (a + b) / 2, yh = y0 + H * 0.55;
    if (hem) geo.push(boxM(0.014, hem + 0.02, f1 - f0 - 0.01, x, y0 + hem / 2 + 0.01, (f0 + f1) / 2, RUBBER)); // rubber hem
    const bolt = (z, y, r = 0.014) => geo.push(cylX(r, 0.016, F + s * 0.006, y, z, METAL, 6));
    for (const q of [-1, 1]) { const z = m + q * (w / 2 - 0.07);
      bolt(z, y1 - 0.045); if (!(q < 0 && first) && !(q > 0 && last)) bolt(z, yb + 0.05); bolt(z, (y1 + y0 + cut) / 2 - 0.01, 0.011); }
    if (thin) { for (const q of [-0.26, 0.26]) geo.push(boxM(0.03, 0.09, 0.05, F + s * 0.004, y1 - 0.02, m + q * w, METAL)); continue; } // hung on hooks
    for (const q of [-0.24, 0.24]) { const z = m + q * w; // hinges: a leaf on the panel, the barrel over its edge
      geo.push(boxM(0.014, 0.1, 0.09, F + s * 0.005, y1 - 0.062, z, tone(0.86)), cylZ(0.017, 0.12, F + s * 0.008, y1 - 0.004, z, METAL, 8)); for (const d of [-0.025, 0.025]) geo.push(cylX(0.008, 0.01, F + s * 0.015, y1 - 0.08, z + d, METAL, 6)); }
    geo.push(cylZ(0.009, 0.2, F + s * 0.045, yh, zc, METAL, 6)); for (const d of [-0.095, 0.095]) geo.push(cylX(0.009, 0.05, F + s * 0.022, yh, zc + d, METAL, 6)); // grab handle
    geo.push(boxM(0.012, 0.055, 0.075, F + s * 0.005, yh - H * 0.2, zc, tone(0.86)), cylX(0.015, 0.022, F + s * 0.012, yh - H * 0.2, zc, METAL, 8)); // latch
    if (th >= 40 && !first && !last) geo.push(boxM(0.01, 0.028, w * 0.62, F + s * 0.003, yb + 0.105, m, tone(0.93))); // stiffening rib
  }
  // the rail it hangs on, with its brackets to the hull's edge
  const rx = Math.max(0.05, Math.abs(F) - wall + 0.03); geo.push(boxM(rx, 0.022, L, s * (Math.abs(F) + 0.012 - rx / 2), y1 + 0.013, (z0 + z1) / 2, tone(0.92)));
  for (let i = 0; i <= n * 2; i++) geo.push(boxM(Math.min(0.05, rx), 0.012, 0.03, s * (Math.abs(F) - 0.016), y1 + 0.028, z0 + 0.03 + (L - 0.06) * i / (n * 2), METAL));
  return { geo, boxes };
}
