// The hatches the gunners stand in are open down to their feet, and the men stand inside them. Run: node tests/t93_hatches.mjs
import { setup } from './harness.js';
await setup(); const B = await import('../js/builder.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('BAD', m); } else console.log(' ok', m); };
// the highest surface of the fixed hull (model units) under a point of its plan
const under = (M, x, z, y1) => { let y = -1e9; for (const { geo } of M.parts.hull.geos) { const I = geo.index, p = geo.attributes.position, n = I ? I.count : p.count, v = i => I ? I.getX(i) : i;
  for (let i = 0; i < n; i += 3) { const [a, b, c] = [v(i), v(i + 1), v(i + 2)], ax = p.getX(a), az = p.getZ(a), bx = p.getX(b) - ax, bz = p.getZ(b) - az, cx = p.getX(c) - ax, cz = p.getZ(c) - az, d = bx * cz - cx * bz; if (Math.abs(d) < 1e-9) continue;
    const u = ((x - ax) * cz - cx * (z - az)) / d, w = (bx * (z - az) - (x - ax) * bz) / d; if (u < 0 || w < 0 || u + w > 1) continue; const h = p.getY(a) + u * (p.getY(b) - p.getY(a)) + w * (p.getY(c) - p.getY(a)); if (h < y1 && h > y) y = h; } } return y; };
for (const [id, deep] of [['bergepz4', 0.6], ['vab', 0.3], ['m1025', 0.5], ['wiesel', 0.5]]) {
  const V = B.builderModel(B.sanitizeBP(B.newBlueprint(id))), M = { parts: V.parts, ...V.prof }, g = M.crewAt.gunner, q = g.p, T = M.turretPivot, feet = [];
  const scale = 1 / 0.92, px = q[0] * scale, pz = q[2] * scale, py = q[1] * scale; // (crewAt is in metres)
  const spots = g.part === 'hull' ? [[px, pz]] : [0, 1.57, 3.14, 4.71].map(a => { const dx = px - T.x, dz = pz - T.z; return [T.x + dx * Math.cos(a) + dz * Math.sin(a), T.z - dx * Math.sin(a) + dz * Math.cos(a)]; });
  for (const [x, z] of spots) feet.push(under(M, x, z, py + 1.0 * scale) - py);
  ok(feet.every(f => f < 0.06 * scale), `${id}: nothing of the hull in the gunner's legs (${feet.map(f => (f / scale).toFixed(2)).join(' ')} m from his feet)`);
  ok(feet.every(f => f > -0.4 * scale), id + ': a floor under him'); const rim = Math.max(...[0, 1, 2, 3, 4, 5, 6, 7].map(i => under(M, spots[0][0] + Math.sin(i * 0.785) * 0.62 * scale, spots[0][1] + Math.cos(i * 0.785) * 0.62 * scale, py + 1.6 * scale))) - py; ok(rim > deep * scale, `${id}: he stands ${(rim / scale).toFixed(2)} m deep in it`);
}
console.log(bad ? bad + ' BAD' : 'all ok'); process.exit(bad ? 1 : 0);
