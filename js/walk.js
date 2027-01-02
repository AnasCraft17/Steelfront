// How a man walks when nobody presses him (lobbycrew.js): the heel comes down first, the foot rolls over its ball, the knee gives way and swings through;
// the hips turn and tip with the legs, the shoulders and the arms against them, the head stays quiet. The foot on the ground never slides. Below a
// stroll, and while he turns on the spot, his feet are those of feet.js; what would jump between the two runs out softly.
import * as THREE from 'three';
import { stepFeet } from './feet.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, lerp = (a, b, u) => a + (b - a) * u, L3 = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
const D = Math.PI / 180, ANKLE = 0.0962, BALL = 0.13, HEEL = 0.05, DUTY = 0.61, LANE = 0.072, OUT = 0.1, OFF = 48 * D, UP = 17 * D, FLAT = Math.atan(0.3); // ankle over the sole, ball and heel from it; how long a foot is down; half the width of his track; the foot's tilt as it leaves and as it lands
// the ankle over and ahead of where it is with the foot flat there, tilted by p (> 0: the heel up, on the ball; < 0: on the heel)
const roll = p => p >= 0 ? [BALL - BALL * Math.cos(p) + ANKLE * Math.sin(p), BALL * Math.sin(p) + ANKLE * Math.cos(p)] : [-HEEL + HEEL * Math.cos(-p) - ANKLE * Math.sin(-p), HEEL * Math.sin(-p) + ANKLE * Math.cos(-p)];
const tiltDown = q => q < 0.1 ? -UP * (1 - ease(q / 0.1)) : q < 0.34 ? 0 : OFF * ((q - 0.34) / (DUTY - 0.34)) ** 1.5;

const off = u => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * OFF + (u3 - 2 * u2 + u) * OFF * 1.5 / (DUTY - 0.34) * (1 - DUTY) * 0.62 + (3 * u2 - 2 * u3) * -4 * D; }; // (goes on turning as it did on the ground, then comes back)

// c: the man (c.at, c.yaw, c.v; keeps c.wk, c.ft); P: what he does besides -> { P, feet: [{ p, t, k }], hx, dip }
export function walk(c, h, P) {
  const W = c.wk || (c.wk = { on: false, ph: 0, w: 0, at: c.at.clone(), f: null, last: null, off: null, oa: 0 }), yaw = c.yaw, s = Math.sin(yaw), cs = Math.cos(yaw), dx = c.at.x - W.at.x, dz = c.at.z - W.at.z, jump = Math.hypot(dx, dz) > 0.5; W.at.copy(c.at); if (jump) { W.on = false; W.last = null; }
  const go = W.on ? c.v > 0.16 : c.v > 0.24, vx = h > 0 && !jump ? dx / h : 0, vz = h > 0 && !jump ? dz / h : 0; let F, sw = false;
  if (go !== W.on) {
    sw = true; W.on = go; if (go) { // the foot that stands further back goes first
      const Q = c.ft ? c.ft.L : [0, 1].map(i => ({ x: c.at.x + cs * (i ? -0.1 : 0.1), z: c.at.z - s * (i ? -0.1 : 0.1), a: yaw })), b = Q.map(f => (f.x - c.at.x) * s + (f.z - c.at.z) * cs), i = b[0] <= b[1] ? 0 : 1; W.ph = ((DUTY - 0.02) + i * 0.5) % 1; W.f = Q.map(f => ({ x: f.x, z: f.z, a: f.a, up: false })); }
    else if (c.ft) { c.ft.at.copy(c.at); c.ft.vx = vx; c.ft.vz = vz; c.ft.yaw = yaw; c.ft.L = W.f.map(f => ({ x: f.x, z: f.z, a: f.a, y: 0, u: f.up ? 0.45 : 1, x0: f.x, z0: f.z, a0: f.a, y0: 0 })); } }
  if (go) {
    const S = 0.56 + 0.56 * c.v; W.ph = (W.ph + Math.hypot(vx, vz) * h / S) % 1; const ahead = S * 0.265, feet = W.f.map((f, i) => {
      const m = i ? -1 : 1, q = (W.ph + i * 0.5) % 1, da = wrap(f.a - yaw); let p, x, z, y;
      if (q < DUTY) { if (f.up) { f.up = false; f.x = f.tx; f.z = f.tz; f.a = f.ta; } if (Math.abs(da) > 0.6) f.a = yaw + Math.sign(da) * 0.6; p = tiltDown(q); const [fz, fy] = roll(p); x = f.x + Math.sin(f.a) * fz; z = f.z + Math.cos(f.a) * fz; y = fy; }
      else {
        const u = (q - DUTY) / (1 - DUTY), left = (1 - q) * S; if (!f.up) { f.up = true; f.x0 = f.x; f.z0 = f.z; f.a0 = f.a; } const l = Math.hypot(vx, vz) || 1, ux = vx / l, uz = vz / l; f.tx = c.at.x + ux * (left + ahead) + cs * m * LANE; f.tz = c.at.z + uz * (left + ahead) - s * m * LANE; f.ta = yaw + m * OUT;
        const e = ease(u), a = f.a0 + wrap(f.ta - f.a0) * ease(u); f.x = f.x0 + (f.tx - f.x0) * e; f.z = f.z0 + (f.tz - f.z0) * e; f.a = a; p = u < 0.62 ? off(u / 0.62) : lerp(-4 * D, -UP, ease((u - 0.62) / 0.38)); const [fz, fy] = roll(p); x = f.x + Math.sin(a) * fz; z = f.z + Math.cos(a) * fz; y = fy + 0.07 * Math.sin(Math.PI * u) ** 1.3 * (1.25 - 0.6 * u); }
      const b = -FLAT - p; return { p: V(x, c.at.y + y, z), t: V(Math.sin(f.a) * Math.cos(b), Math.sin(b), Math.cos(f.a) * Math.cos(b)), k: V(Math.sin(f.a + m * 0.06), 0.05, Math.cos(f.a + m * 0.06)) }; }); F = { feet, hx: 0, dip: 0 };
  } else F = stepFeet(c, h, c.at, yaw, 1, { w: 0.02, f: 0, walk: false });
  // from one way of stepping to the other: the difference runs out
  if (sw && W.last) { W.off = F.feet.map((f, i) => ({ p: W.last[i].p.clone().sub(f.p), t: W.last[i].t.clone().sub(f.t) })); W.oa = 1; } if (W.oa > 0) { W.oa = Math.max(0, W.oa - h / 0.28); const k = ease(W.oa); F.feet.forEach((f, i) => { f.p.addScaledVector(W.off[i].p, k); f.t.addScaledVector(W.off[i].t, k).normalize(); }); } W.last = F.feet.map(f => ({ p: f.p.clone(), t: f.t.clone() }));
  W.w = clamp(W.w + clamp((go ? clamp(c.v / 0.9, 0.25, 1) : 0) - W.w, -2.6 * h, 2.6 * h), 0, 1); const w = ease(W.w); if (w <= 0) return { P, ...F };
  // the body: a = 1 with the left foot landing, b = 1 with the weight on the left leg
  const th = W.ph * 2 * Math.PI, a = Math.cos(th), b = Math.sin(th - 0.2), bob = Math.cos(2 * th - 0.35), hr = 2.6 * b * w, hy = -6.5 * a * w, O = c.o.P; const arm = i => { // swinging from the shoulder, the forearm a little later; ahead the elbow bends, behind it is straight
    const m = i ? -1 : 1, q = th + i * Math.PI, al = (-19 * Math.cos(q - 0.12) - 1) * D, be = (17 - 10 * Math.cos(q - 0.55)) * D, o = O[i ? 'ua.R' : 'ua.L'], k = o.y > 0.5 ? [o.x * m, o.y, o.z] : [0.19, 1.43, 0]; return { h: [k[0] + 0.045, k[1] - 0.272 * Math.cos(al) - 0.25 * Math.cos(al + be), k[2] + 0.272 * Math.sin(al) + 0.25 * Math.sin(al + be)], d: [-0.1, -Math.cos(al + be + 0.15), Math.sin(al + be + 0.15)] }; }, AL = arm(0), AR = arm(1);
  P = { ...P, hL: L3(P.hL, AL.h, w), hR: L3(P.hR, AR.h, w), dL: L3(P.dL, AL.d, w), dR: L3(P.dR, AR.d, w), pL: L3(P.pL, [0.3, -0.1, -1], w), pR: L3(P.pR, [0.3, -0.1, -1], w), nL: L3(P.nL, [-1, 0, 0.15], w), nR: L3(P.nR, [-1, 0, 0.15], w), hy, hr, tw: P.tw - hy + 5.5 * a * w, side: P.side - hr * 1.35, lean: P.lean + w * (1.5 + 0.8 * bob), neck: [P.neck[0] - w * (1 + 0.8 * bob), P.neck[1] - 5 * a * w, P.neck[2] + hr * 0.3], dy: P.dy - w * (0.028 + 0.016 * bob) };
  return { P, feet: F.feet, hx: F.hx + 0.022 * b * w, dip: F.dip };
}
