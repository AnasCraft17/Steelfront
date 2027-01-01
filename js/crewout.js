// How a man climbs: out of his hatch, down the side of a chassis, up the ladder to a gun on the ground (emplace.js gives the way, crew.js the pose).
// Every climb is a table over its time u 0..1, so it runs backwards just as well. Places are [left, height, ahead] of a frame that looks the way he faces.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = u => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
// keys [u, ...values], eased from one to the next
export const along = (L, u) => { let i = 1; while (i < L.length - 1 && L[i][0] < u) i++; const a = L[i - 1], b = L[i], f = ease((u - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * f); };
// body: [u, ahead, height] of his soles with straight legs. feet (left, right): from where, then steps [u0, u1, left, height, ahead]; a step without a start hangs
// with the body. hands: [u on, u held, u letting go, u off, left, height, ahead]. lean: [u, degrees]
const HATCH = { time: 2.8, body: [[0, 0, -1.9], [0.28, 0, -1.02], [0.42, 0, -0.96], [0.62, 0.05, -0.4], [0.8, 0.26, -0.1], [1, 0.55, 0]],
  feet: [[null, [0.64, 0.84, 0.13, 0, 0.52]], [null, [0.44, 0.62, -0.13, 0, 0.36]]], hands: [[0.1, 0.24, 0.6, 0.76, 0.35, 0.03, 0.14]], lean: [[0, 3], [0.3, 8], [0.5, 42], [0.64, 50], [0.8, 34], [1, 4]] };
// (heights over the ground, ahead = towards the hull from 2.12 m off its middle: the roof's edge, the bottom edge of the sloping side, a road wheel, the ground)
const SIDE = { time: 3.2, body: [[0, 0.98, 1.93], [0.24, 0.92, 1.93], [0.42, 0.56, 1.44], [0.48, 0.5, 1.4], [0.56, 0.32, 1.1], [0.64, 0.27, 0.8], [0.8, 0.12, 0.08], [1, 0, 0]],
  feet: [[[0.2, 1.93, 0.9], [0.45, 0.66, 0.14, 0.8, 0.56], [0.81, 0.96, 0.13, 0, 0.02]], [[-0.13, 1.93, 0.92], [0.26, 0.42, -0.14, 1.47, 0.5], [0.65, 0.82, -0.13, 0, 0.08]]], hands: [[0.24, 0.36, 0.6, 0.66, 0.24, 1.95, 1.04], [0.62, 0.68, 0.84, 0.95, 0.27, 1.48, 0.52]], lean: [[0, 3], [0.24, 16], [0.42, 58], [0.5, 54], [0.66, 24], [0.82, 12], [1, 4]] };
// (heights: 0 the ground, 1 the deck; ahead from 2.25 m off the gun's middle)
const LADDER = { time: 1.9, body: [[0, 0, 0], [0.24, 0.07, 0], [0.5, 0.16, 0.37], [0.76, 0.27, 0.69], [1, 0.51, 1]],
  feet: [[[0.12, 0, 0], [0.28, 0.5, 0.12, 0.69, 0.36], [0.77, 0.98, 0.12, 1, 0.53]], [[-0.12, 0, 0], [0.04, 0.24, -0.12, 0.37, 0.36], [0.53, 0.75, -0.12, 1, 0.6]]], hands: [[0.04, 0.16, 0.76, 0.92, 0.37, 0, 0.38]], lean: [[0, 4], [0.24, 13], [0.76, 20], [1, 4]] };
export const CLIMB = { hatch: HATCH, side: SIDE, ladder: LADDER };
export const bodyAt = (k, u) => along(CLIMB[k].body, u); // [ahead, height]
// his limbs at u. at(left, height, ahead): a place of the climb's frame in the frame the men stand in; down: how far the body is (bodyAt) -> { feet: [{ p, tip }], hands: [{ p, w }], lean }
export function limbs(k, u, at) {
  const C = CLIMB[k], [b, h] = bodyAt(k, u), feet = C.feet.map((L, i) => { const m = i ? -1 : 1, hang = [0.1 * m, h, b - 0.06]; let p = L[0] || hang, tip = L[0] ? 0 : -0.5; for (const s of L.slice(1)) { if (u <= s[0]) break; const q = [s[2], s[3], s[4]], f = Math.min(1, (u - s[0]) / (s[1] - s[0])), e = ease(f), c = Math.sin(f * Math.PI), dn = q[1] < p[1]; if (dn) { const y = ease((f - 0.15) / 0.85); p = [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * y, p[2] + (q[2] - p[2]) * e - (p[2] > 0.7 ? 0.5 : 0.16) * c]; } else { const y = ease(f / 0.75); p = [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * y + 0.05 * c, p[2] + (q[2] - p[2]) * ease((f - 0.2) / 0.8) - 0.05 * c]; } tip = -0.35 * c + tip * (1 - e); } return { p: at(...p), tip }; });
  let hands = [0, 1].map(() => ({ p: null, w: 0 })); for (const [a, c, d, e, x, y, z] of C.hands) { const w = ease((u - a) / (c - a)) * (1 - ease((u - d) / (e - d))); if (w <= 0) continue; hands = hands.map((H, i) => { const p = at(i ? -x : x, y, z, true); return H.p ? { p: H.p.lerp(p, w / (w + H.w)), w: Math.max(w, H.w) } : { p, w }; }); }
  return { feet, hands, lean: along(C.lean, u)[0] };
}
