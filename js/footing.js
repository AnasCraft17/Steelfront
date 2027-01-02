// Where a man on the bed of a pick-up can stand (M.footing, drawn up in pack-pick.js; metres in the hull): on the floor, or on what stands there: the tubs over the
// wheels, a box, the rim of the walls. Used by CrewView.onBed for the man who goes round with his gun
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), HEEL = 0.085, TOE = 0.16, SIDE = 0.055;
// half the sole's length along x and z when it points to a; the sole's middle lies ahead of the ankle
const sole = a => { const s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a)), l = (HEEL + TOE) / 2; return [s * l + c * SIDE, c * l + s * SIDE]; }, MID = (TOE - HEEL) / 2;
// the sole's middle at x, z on the floor, out of the walls and out of everything that stands on it -> [x, z]
function onFloor(F, x, z, hx, hz) {
  const X = F.x - hx - 0.02, a = F.z0 + hz + 0.02, b = F.z1 - hz - 0.045; x = clamp(x, -X, X); z = clamp(z, a, b);
  for (let n = 0; n < 4; n++) { const R = F.no.find(r => x > r[0] - hx + 1e-6 && x < r[1] + hx - 1e-6 && z > r[2] - hz + 1e-6 && z < r[3] + hz - 1e-6); if (!R) return [x, z]; const w = [[R[0] - hx, z], [R[1] + hx, z], [x, R[2] - hz], [x, R[3] + hz]].filter(q => Math.abs(q[0]) <= X + 1e-6 && q[1] >= a - 1e-6 && q[1] <= b + 1e-6).sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z))[0]; if (!w) return null; [x, z] = w; }
  return null;
}
// -> place(spot, foot) for stepFeet. He takes the nearest place, rather a low one than a high one; the two feet never stand on each other, and only one of them on the rim
export function standOn(F, at, c) {
  return (q, i) => {
    const s = Math.sin(q.a), k = Math.cos(q.a), [hx, hz] = sole(q.a), x = q.x + s * MID, z = q.z + k * MID, L = [], other = c.ft && c.ft.L[1 - i], held = c.ft && c.ft.L[i] && c.ft.L[i].on, f = onFloor(F, x, z, hx, hz); if (f) L.push([...f, F.y, 'floor']);
    for (const [n, r] of F.on.entries()) { const thin = r[0] === r[1] || r[2] === r[3], ix = thin ? 0 : Math.min((r[1] - r[0]) / 2, hx * 0.8), iz = thin ? 0 : Math.min((r[3] - r[2]) / 2, hz * 0.8); if (thin && (r[4] - F.y > 0.45 || other && other.on === 'rim')) continue; L.push([clamp(x, r[0] + ix, r[1] - ix), clamp(z, r[2] + iz, r[3] - iz), r[4], thin ? 'rim' : n]); }
    let best = null, bd = 99; for (const p of L) { let d = Math.hypot(p[0] - x, p[1] - z) + 0.28 * (p[2] - F.y) - (held === p[3] ? 0.03 : 0); if (other) { const ox = other.x + Math.sin(other.a) * MID, oz = other.z + Math.cos(other.a) * MID, g = Math.hypot(p[0] - ox, p[1] - oz); if (g < 0.16) d += (0.16 - g) * 3; } if (d < bd) { bd = d; best = p; } }
    if (!best) return { ...q, y: F.y - at.y }; if (c.ft && c.ft.L[i]) c.ft.L[i].on = best[3]; return { a: q.a, x: best[0] - s * MID, z: best[1] - k * MID, y: best[2] - at.y };
  };
}
// how far he must come nearer to the gun so that his back is clear of the cab and of bulky things and his legs of the walls: at(d) is where he stands then
export function bodyIn(F, at) {
  const R = 0.17, [[y0, z0], [y1, z1]] = F.back, wall = Math.min(...[0.85, 1.15, 1.4].map(h => { const y = F.y + h; return y > y1 + 0.02 ? 9 : z0 + (z1 - z0) * clamp((y - y0) / (y1 - y0), 0, 1); })) - R, high = F.rim - F.y > 0.45, in2 = p => !high || Math.abs(p.x) < F.x - 0.06 && p.z > F.z0 + 0.1; // (behind high walls his thighs are inside them)
  const ok = p => p.z < wall && in2(p) && !F.bulk.some(r => Math.hypot(Math.max(r[0] - p.x, 0, p.x - r[1]), Math.max(r[2] - p.z, 0, p.z - r[3])) < R - 0.03); for (let d = 0; d < 0.2; d += 0.01) if (ok(at(d))) return d; return 0.2;
}
