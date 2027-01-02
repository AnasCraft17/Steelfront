// The steps of a man on his feet: each foot stands on its spot until he has moved or turned too far from it, then it is lifted and set
// down where he is going; the other one stays. So the feet never slide and nobody floats round the gun.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const HALF = 0.115, ANKLE = 0.0962, STEP = 0.15, OUT = 0.14; // half the width of his stance, the ankle over the sole; how far from its place a foot may stay behind (m); toes a little outwards (rad)
// c: the man (keeps his feet in c.ft); at: where he stands, yaw: his front; k: his size; st: { w, f } a wider stance, the left foot ahead of the right.
// place(spot, foot): where on uneven ground the foot can really stand, { x, z, a, y: height over at.y }
// -> feet [{ p: ankle, t: toes, k: knee }] in the same frame as at, go: he is stepping, hx: hips over the standing foot, dip
export function stepFeet(c, h, at, yaw, k, st) {
  const s = Math.sin(yaw), cs = Math.cos(yaw), spot0 = i => { const m = i ? -1 : 1, x = m * (HALF + st.w * 0.5) * k, z = m * st.f * 0.5 * k; return { x: at.x + cs * x + s * z, z: at.z - s * x + cs * z, a: yaw + m * OUT, y: 0 }; }, spot = i => st.place ? st.place(spot0(i), i) : spot0(i);
  let F = c.ft; if (!F || Math.hypot(F.at.x - at.x, F.at.z - at.z) > 1) F = c.ft = { at: at.clone(), yaw, vx: 0, vz: 0, wait: 0, L: [0, 1].map(i => ({ ...spot(i), u: 1 })) };
  if (h > 0) { const e = Math.min(1, h * 12); F.vx += ((at.x - F.at.x) / h - F.vx) * e; F.vz += ((at.z - F.at.z) / h - F.vz) * e; } F.at.copy(at); const v = Math.hypot(F.vx, F.vz), T = clamp(0.36 - 0.1 * v, 0.17, 0.36);
  const want = i => { const q = spot0(i), l = Math.min(0.2, T * 0.9); q.x += F.vx * l; q.z += F.vz * l; return st.place ? st.place(q, i) : q; }, err = F.L.map((f, i) => { const q = want(i); return Math.hypot(f.x - q.x, f.z - q.z) + 0.5 * Math.abs((f.y || 0) - q.y) + 0.16 * Math.abs(wrap(f.a - q.a)); });
  const up = F.L.findIndex(f => f.u < 1), i = err[0] >= err[1] ? 0 : 1; F.wait = Math.max(...err) > 0.035 ? F.wait + h : 0;
  if ((up < 0 || F.L[up].u > 0.85 && up !== i && err[i] > 0.3) && F.L[i].u >= 1 && (err[i] > (STEP + (st.walk ? 0.32 * Math.min(2, v) : 0)) * k || F.wait > 0.45 && err[i] > 0.035)) { const f = F.L[i]; f.u = 0; f.x0 = f.x; f.z0 = f.z; f.a0 = f.a; f.y0 = f.y || 0; F.wait = 0; } // (standing still for a moment he sets the feet straight)
  let hx = 0, dip = 0; const feet = F.L.map((f, j) => {
    let lift = 0, tip = 0; const m = j ? -1 : 1;
    if (f.u < 1) { f.u = Math.min(1, f.u + h / T); const q = want(j), e = ease(f.u), far = Math.hypot(q.x - f.x0, q.z - f.z0); f.x = f.x0 + (q.x - f.x0) * e; f.z = f.z0 + (q.z - f.z0) * e; f.a = f.a0 + wrap(q.a - f.a0) * e; f.y = f.y0 + (q.y - f.y0) * (q.y > f.y0 ? ease(f.u * 1.9) : ease(f.u * 1.9 - 0.9)); const b = Math.sin(f.u * Math.PI); lift = (0.045 + Math.min(0.07, far * 0.14)) * b; tip = -0.75 * Math.max(0, Math.sin(f.u * Math.PI * 1.6)) * (1 - f.u) + 0.35 * Math.max(0, f.u - 0.55) / 0.45 * (f.u < 0.97 ? 1 : 0.3); hx -= m * 0.03 * b; dip += 0.012 * b; }
    // he has gone on over it: the heel comes up, he stands on the ball of the foot
    const sx = Math.sin(f.a), sz = Math.cos(f.a), gone = (at.x - f.x) * sx + (at.z - f.z) * sz, heel = f.u < 1 || st.place ? 0 : clamp((gone / k - 0.16) * 0.7, 0, 0.13); tip -= heel * 5;
    const y = -0.3 + tip, l = Math.hypot(1, y); return { p: V(f.x + sx * heel * 0.35 * k, at.y + (f.y || 0) + (ANKLE + heel + lift) * k, f.z + sz * heel * 0.35 * k), t: V(sx / l, y / l, sz / l), k: V(Math.sin(f.a + m * 0.12), 0.05, Math.cos(f.a + m * 0.12)) }; });
  return { feet, go: F.L.some(f => f.u < 1), hx, dip, v, fwd: F.vx * s + F.vz * cs, ahead: F.L.map(f => (f.x - at.x) * s + (f.z - at.z) * cs) };
}
