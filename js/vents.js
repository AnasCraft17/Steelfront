// Where fire and smoke get out of a vehicle: through its openings, not through the plates over the fire. Hatches, the windows (burst once it is lost), the
// side doors of a cab, the radiator grille in front or the engine deck, the open ring when the turret is gone.
// A vent: { obj, p (in obj's frame), d (the way out, obj's frame), w: its share }
import * as THREE from 'three';
import { LID_OPEN } from './hatch.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// the panes of a vehicle's windows: middle, normal and size, from the glass itself
function panes(geo) {
  const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, F = [], a = V(), b = V(), c = V();
  for (let i = 0; i + 2 < n; i += 3) { [a, b, c].forEach((v, k) => v.fromBufferAttribute(P, I ? I.getX(i + k) : i + k)); const N = b.clone().sub(a).cross(c.clone().sub(a)), A = N.length() / 2; if (A < 1e-5) continue; N.normalize(); const m = a.clone().add(b).add(c).divideScalar(3);
    const f = F.find(q => q.n.dot(N) > 0.97 && q.c.distanceTo(m) < 0.9); if (f) { f.c.lerp(m, A / (f.A + A)); f.A += A; } else F.push({ n: N, c: m, A }); }
  return F.sort((p, q) => q.A - p.A);
}
// src: the part that burns; lost: knocked out (the glass is gone, the hatches are open)
export function ventsOf(t, src, lost) {
  const L = [], M = t.M, body = t.body, mod = id => M.modules.find(m => m.id === id), mid = m => V((m.min[0] + m.max[0]) / 2, (m.min[1] + m.max[1]) / 2, (m.min[2] + m.max[2]) / 2); t.root.updateMatrixWorld(true);
  const H = M.plates.filter(p => p.part === 'hull' && p.type === 'main'); if (!H.length) return L; const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9); for (const p of H) { lo.min(V(...p.min)); hi.max(V(...p.max)); }
  const probe = (from, d) => { const a = body.localToWorld(from.clone()), e = body.localToWorld(from.clone().add(d)).sub(a).normalize(), h = t.raycastPlates(a, e, 20).find(q => q.plate.part === 'hull' && q.plate.type === 'main' && q.lp); return h ? h.lp.clone() : null; };
  const add = (obj, p, d, w) => { if (p && !L.some(q => q.obj === obj && q.p.distanceTo(p) < 0.35)) L.push({ obj, p, d: d.normalize(), w }); };
  const E = mod('engine'), eng = src === 'engine' || src === 'trans', k = lost ? 1 : 0.5;
  if (E && (eng || lost)) { const e = mid(E), w = eng ? 2 : 0.5, half = Math.max(0.25, (hi.x - lo.x) * 0.2);
    if (e.z > (lo.z + hi.z) / 2) for (const s of [1, -1]) { add(body, probe(V(s * half, Math.max(e.y, lo.y + (hi.y - lo.y) * 0.45), hi.z + 3), V(0, 0, -1)), V(0, 0.25, 1), w); add(body, probe(V(s * hi.x + s * 2, e.y, e.z), V(-s, 0, 0)), V(s, 0.3, 0), w * 0.25); } // the radiator grille, the joints of the bonnet
    else { for (const s of [1, -1]) { const h = t.hotSpot('engine'); h.p.x += s * half; add(h.obj, h.p, V(0, 1, 0), w * 0.8); } add(body, probe(V(0, e.y, lo.z - 3), V(0, 0, 1)), V(0, 0.3, -1), w * 0.6); } } // the grilles of the engine deck and the exhaust side
  const gone = !!t.flyingTurret, S = src && mod(src);
  if (S && !eng && !gone) { const h = t.hotSpot(src); add(h.obj, h.p, V(0, 1, 0), 0.8); }
  if (gone) { const c = M.turretPivot, s = S ? mid(S).sub(c).setY(0).clampLength(0, 0.55) : V(); add(body, V(c.x + s.x, c.y + 0.1, c.z + s.z), V(s.x * 0.4, 1, s.z * 0.4), 3); } // the hole the turret sat in, on the side of the fire
  const cab = t.model.parts.cabGlass || t.model.parts.winGlass;
  let n = 0; for (const m of M.modules) { if (!m.crew || gone && m.part === 'turret' || n > 2) continue; if (cab && m.id === 'driver') continue; if (!lost && m.id !== 'commander' && m.id !== 'gunner') continue; const h = t.hotSpot(m.id); if (!h) continue; const q = L.length; add(h.obj, h.p, V(0, 1, 0), (eng ? 0.5 : 1.3) * k); if (L.length > q) n++; } // the hatches over the men
  if (cab && lost) { const seen = []; for (const g of cab.geos) for (const f of panes(g.geo)) if (seen.length < 5 && f.A > 0.05) { seen.push(f); add(body, f.c, f.n.clone().add(V(0, 0.35, 0)), 0.5 + Math.min(1, f.A)); } // burst windows
    const D = seen.find(f => Math.abs(f.n.x) > 0.7); if (D) for (const s of [1, -1]) add(body, V(s * (Math.abs(D.c.x) + 0.02), D.c.y - 0.55, D.c.z), V(s, 0.25, 0), 0.5); } // and the doors under them
  return L;
}
export function openLid(t) { if (t.lid) { t.cmdIn = false; t.cmdF = 0; t.lid.rotation.x = -LID_OPEN; } }
// the emitter of a burning vehicle: fx.fire that comes out of those places
export function burn(t, src, ttl, scale, lost) { const h = t.hotSpot(src), f = t.game.fx.fire(h.obj, h.p, ttl, scale); if (f) { let L = []; try { L = ventsOf(t, src, lost); } catch (e) { console.warn('vents', e); } if (L.length) { f.vents = L; f.sum = L.reduce((s, v) => s + v.w, 0); f.ef = f.es = 0; } } return f; }
