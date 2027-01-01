// The second pass over the vehicles traced from blueprints: weld seams along the plates' real edges, screws round the decks, lamps on the
// tail, painted marks and what the crew has tied on. Works from the same sections as the plates (pack.js), so it always lies on them
import { V } from './packkit.js';
import { STOW } from './packstow.js';
// body = sections front to rear; j = 1..3: corners of the profile. style: 'weld', 'rivet' (rows of bolts along the edges), 'cast' (nothing)
function edges(k, S, style, lo = 1, back = false) { // back: open behind, nothing runs across there
  const P = (i, j, s) => V(s * S[i].p[j][0], S[i].p[j][1], S[i].z), nf = (a, b, c) => b.clone().sub(a).cross(c.clone().sub(a)), line = (a, b, n) => { const l = a.distanceTo(b); if (l < 0.12) return; if (style === 'weld') k.seam(a.clone().addScaledVector(n, 0.001), b.clone().addScaledVector(n, 0.001), n); else { const m = Math.min(40, Math.round(l / 0.13)); for (let i = 0; i <= m; i++) k.hex(a.clone().lerp(b, (i + 0.5) / (m + 1)).addScaledVector(n, -0.004), n, 0.011); } };
  const J = S[0].p.length - 1, seen = [], once = (a, b) => { const m = a.clone().add(b).multiplyScalar(0.5); if (seen.some(q => q.distanceToSquared(m) < 1e-3)) return false; seen.push(m); return true; };
  for (const s of [1, -1]) for (let i = 0; i + 1 < S.length; i++) { const dz = S[i].z - S[i + 1].z; if (dz < 0.02) continue;
    // along the sides: the normals of the strips above and below each corner
    for (let j = lo; j <= J; j++) { const a = P(i, j, s), b = P(i + 1, j, s), d = b.clone().sub(a), below = [a.clone().sub(P(i, j - 1, s)), b.clone().sub(P(i + 1, j - 1, s))].sort((x, y) => y.lengthSq() - x.lengthSq())[0], above = j < J ? [P(i, j + 1, s).sub(a), P(i + 1, j + 1, s).sub(b)].sort((x, y) => y.lengthSq() - x.lengthSq())[0] : V(-s, 0, 0); if (below.lengthSq() < 9e-4 || above.lengthSq() < 9e-4) continue;
      const n1 = below.clone().cross(d).multiplyScalar(-s).normalize(), n2 = above.clone().cross(d).multiplyScalar(-s).normalize(); if (n1.dot(n2) > 0.93 || n1.y < -0.7) continue; if (once(a, b)) { const n = n1.add(n2).normalize(), off = style === 'rivet' ? V(-s * 0.045, 0, 0) : V(0, 0, 0); line(a.add(off), b.add(off), style === 'rivet' ? n2 : n); } } }
  // across: wherever the roof line bends
  const slope = i => Math.atan2(S[i].p[J][1] - S[i + 1].p[J][1], Math.max(1e-3, S[i].z - S[i + 1].z)); // (rising towards the front = positive)
  for (let i = 0; i < S.length - (back ? 2 : 0); i++) { const f = i ? slope(i - 1) : -1.3, r = i + 1 < S.length ? slope(i) : 1.3; if (Math.abs(f - r) < 0.2) continue; const n = V(0, Math.cos((f + r) / 2), -Math.sin((f + r) / 2)).normalize(), a = P(i, J, 1), b = P(i, J, -1); if (n.y < 0.05 || !once(a, b)) continue; line(a, b, n); }
}
export function fineHull(k, p, { skirt }) {
  const X = STOW[p.id] || {}, S = p.hs, st = X.hull || 'weld'; if (st !== 'cast') edges(k, S, st, 2);
  // flush screws round the engine deck and along the roof's edge
  const zr = S[S.length - 1].z + 0.08, zf = p.tz - (X.deck === undefined ? 0.9 : X.deck); for (let z = zr; z < zf; z += 0.21) for (const s of [1, -1]) { const P = p.surf.at(z); if (!P) continue; const x = P[P.length - 1][0] - 0.07, q = k.on(s * x, z); if (q && q.n.y > 0.8 && x > 0.3) k.add(k.cylY(0.016, 0.01, s * x, q.y + 0.004, z, k.PAINT, 8), k.box(0.022, 0.003, 0.005, s * x, q.y + 0.0105, z, k.DARK)); }
  if (X.onHull) X.onHull(k, { skirt, p });
  for (const m of X.marks || []) if (m[0] === 'hull' && !(skirt && m[5] === 'bare')) { const [, kind, z, y, h, , up = 0.004] = m; for (const s of [1, -1]) { const f = k.side(k.Z(z), k.Y(y), s); k.mark(kind, f.c.addScaledVector(f.n, up), f.n, h); } }
  for (const m of X.marks || []) if (m[0] === 'front' || m[0] === 'rear') { const [w, kind, x, y, h] = m, f = k[w](x, k.Y(y)); k.mark(kind, f.c.addScaledVector(f.n, 0.004), f.n, h); }
  if (X.num) { const [z, y, h, x, n = [1, 0, 0]] = X.num, f = x ? { c: V(x, k.Y(y), k.Z(z)), n: V(...n).normalize() } : k.side(k.Z(z), k.Y(y), 1); return { c: f.c, n: f.n, h }; } // (where the number 17 goes, on vehicles whose free places are doors and seams)
}
export function fineTurret(k, p) {
  const X = STOW[p.id] || {}, S = p.tsurf.S, st = X.tur || (p.tur.cast ? 'cast' : 'weld'); if (st !== 'cast') edges(k, S, st, 1, !!p.tur.back);
  if (X.onTurret) X.onTurret(k, { p });
  if (X.tnum) { const [z, y, h] = X.tnum, f = k.side(k.Z(z), k.Y(y), 1); k.tnum = { c: f.c, n: f.n, h }; } // (the number on the turret's wall)
  for (const m of X.marks || []) if (m[0] === 'tur') { const [, kind, z, y, h, out = 0] = m; for (const s of [1, -1]) { const f = k.side(k.Z(z), k.Y(y), s); if (out === 'skirt') k.mark(kind, V(s * (X.sx || 1.2), k.Y(y), k.Z(z)), V(s, 0, 0), h); else k.mark(kind, f.c.addScaledVector(f.n, 0.004), f.n, h); } }
}
