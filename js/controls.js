// The driver's controls as moving parts, and what he does with them: steering wheel, gear lever, clutch, brake and gas pedal.
// buildControls makes them for a cab (cabin.js) or an open half-track (spg.js); stepControls moves them by what the vehicle does and
// says where his hands and feet are (crew.js puts them there). Metres, z ahead, x to his left.
import * as THREE from 'three';
import { GRIP, IN } from './grip.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), K = 1 / 0.92, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, D2R = Math.PI / 180, NEAR = 42;
const TURN = 5, HOME = [28 * D2R, 152 * D2R], REACH = 48 * D2R; // the wheel turns 5 times as far as the road wheels; where the hands hold it (0 = his left, 90 = the top), how far they go along with it
const PEDAL = 0.2; // (m) the arm a pedal hangs on
// seat: his seat; wheel: the hub, r its radius; foot: the column's lower end; gear: the lever's foot; floor, front: the cab's floor and the wall before his feet
export function buildControls(q, { seat, wheel, r, foot, gear, floor, front }) {
  const { boxM, paint, DARK, METAL, RED } = q, c = V(...wheel), base = V(...foot), n = c.clone().sub(base), tilt = clamp(Math.atan2(n.y, -n.z), 0.45, 1.15), geos = {}, still = [], lever = seat[1] + 0.21 - gear[1]; // (its knob is within his reach)
  const rod = (a, b, rr, k, o) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(rr, rr, d.length(), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); const m = a.clone().add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); o.push(paint(g, k)); };
  rod(base, c.clone().addScaledVector(n.normalize(), -0.012), 0.018, METAL, still);
  // each moving part stands at its own hinge
  { const o = [], g = new THREE.TorusGeometry(r, 0.013, 7, 26); o.push(paint(g, DARK)); for (const a of [90, 210, 330]) rod(V(), V(Math.cos(a * D2R) * r, Math.sin(a * D2R) * r, 0), 0.009, METAL, o); const h = new THREE.CylinderGeometry(0.032, 0.032, 0.03, 12); h.rotateX(Math.PI / 2); o.push(paint(h, DARK)); geos.ctlWheel = o; }
  { const o = []; rod(V(), V(0, lever, 0), 0.01, METAL, o); const k = new THREE.SphereGeometry(0.026, 10, 8); k.translate(0, lever, 0); o.push(paint(k, DARK)); geos.ctlGear = o; still.push(boxM(0.1, 0.03, 0.12, gear[0], gear[1] + 0.012, gear[2], DARK)); }
  const z = Math.min(front - 0.1, seat[2] + 0.74), y = floor + 0.14 + PEDAL, ped = [0.15, 0.015, -0.12].map(x => [seat[0] + x, y, z]); // clutch, brake, gas: hung from above
  ped.forEach((p, i) => { const o = []; rod(V(), V(0, -PEDAL + 0.03, -0.012), 0.008, METAL, o); o.push(boxM(i === 2 ? 0.055 : 0.075, i === 2 ? 0.13 : 0.075, 0.014, 0, -PEDAL, -0.02, i === 1 ? RED : METAL, 0, 0.32)); geos['ctlP' + i] = o; });
  still.push(boxM(0.36, 0.02, 0.03, seat[0] + 0.015, y, z, DARK));
  return { still, geos, ctl: { seat, wheel, r, tilt, gear, lever, floor, ped } };
}
// ---------------------------------------------------------------- on a tank
export function setupControls(t, mk) {
  const C = t.M.ctl; t.ctl = null; if (!C) return; const G = t.ctl = { C, parts: {}, on: null, a: 0, g: 0, gx: 0, gz: 0, sh: 9, ped: [0, 0, 0], side: 0, v0: t.v || 0, acc: 0, hand: HOME.map(phi => ({ phi, u: 1, from: 0 })), look: 0 };
  if (!t.model.parts.ctlWheel) return;
  const at = { ctlWheel: C.wheel, ctlGear: C.gear, ctlP0: C.ped[0], ctlP1: C.ped[1], ctlP2: C.ped[2] };
  for (const k in at) { const g = new THREE.Group(); g.position.set(...at[k]).multiplyScalar(K); t.body.add(g); mk(k, g); g.traverse(o => { if (o.isMesh) { o.userData.extra = true; o.castShadow = false; o.raycast = () => {}; } }); G.parts[k] = g; }
}
// h: seconds; d: distance to the camera; show: the cab's inside is drawn
export function stepControls(t, h, d, show) {
  const G = t.ctl; if (!G) return; const on = show && d < NEAR; if (on !== G.on) { G.on = on; for (const k in G.parts) G.parts[k].visible = on; } if (!on || !(h > 0)) return;
  const go = (a, b, v) => a + clamp(b - a, -v * h, v * h), I = t.input || {}, v = t.v || 0, live = t.alive !== false && (!t.modules || !t.modules.driver || t.modules.driver.hp > 0);
  G.acc += ((v - G.v0) / h - G.acc) * Math.min(1, h * 4); G.v0 = v; if (t.modules && !t.alive && !G.dark) { G.dark = true; for (const k in G.parts) G.parts[k].traverse(o => { if (o.isMesh) o.material.color.multiplyScalar(0.25); }); } if (!live) return; // (burnt out)
  // what he wants: his own input, or for another player's vehicle read off its motion
  const dir = Math.abs(v) < 0.4 ? 0 : Math.sign(v), thr = t.puppet ? 0 : I.throttle || 0; let gas, brake, gear;
  if (t.puppet) { gas = Math.abs(v) > 0.3 && G.acc * dir > -0.6 ? clamp(Math.abs(v) / 22 + G.acc * dir * 0.35, 0.12, 1) : 0; brake = G.acc * dir < -1.2 ? clamp(-G.acc * dir / 4, 0.3, 1) : 0; gear = Math.abs(v) < 0.3 ? 0 : v < 0 ? -1 : 1 + Math.min(4, Math.floor(v / 3.2)); }
  else { const rev = dir && Math.sign(thr) === -dir && Math.abs(thr) > 0.05; brake = I.brake || rev ? 1 : 0; gas = brake || t.engineOn === false ? 0 : Math.abs(thr); gear = (t.gear ?? 0) - (t.NI ?? 0); }
  if (gear !== G.g && G.sh > 0.75) { G.g = gear; G.sh = 0; G.gx = gear ? (Math.min(3, Math.ceil(Math.abs(gear) / 2)) - 2) * 0.16 : 0; G.gz = gear > 0 ? (gear % 2 ? 0.2 : -0.2) : gear ? -0.24 : 0; if (gear < 0) G.gx = -0.3; } // clutch down, lever over, clutch up
  G.sh += h; const s = G.sh, clutch = s < 0.9 ? ease(s / 0.18) * (1 - ease((s - 0.62) / 0.26)) : 0; if (clutch > 0.2) gas *= 0.2;
  G.ped[0] = clutch; G.ped[1] = go(G.ped[1], brake, 6); G.ped[2] = go(G.ped[2], G.side > 0.4 ? 0 : gas, 4); G.side = go(G.side, brake ? 1 : 0, 5); // side: the right foot from the gas over to the brake
  const P = G.parts, lg = ease((s - 0.24) / 0.3), was = G.lv || (G.lv = { x: 0, z: 0, x0: 0, z0: 0 }); if (s <= h) { was.x0 = was.x; was.z0 = was.z; } was.x = was.x0 + (G.gx - was.x0) * lg; was.z = was.z0 + (G.gz - was.z0) * lg;
  // the wheel, and the hands along its rim: a hand taken too far lets go and holds it again further back, one at a time
  const a0 = G.a; G.a = go(G.a, clamp((t.steerAng || 0) * TURN, -3.6, 3.6), 5.5); const da = G.a - a0;
  if (s > 0.22 && s < 0.6 && G.hand[1].u >= 1) G.hand[1].phi = clamp(G.hand[1].phi, HOME[1] - REACH * 0.55, HOME[1] + REACH * 0.55); // (his right hand is on the lever: it will come back to a near place on the rim)
  G.hand.forEach((q, i) => { const o = G.hand[1 - i]; q.phi += q.u < 1 ? 0 : da; if (q.u >= 1 && o.u >= 1 && !(i && s < 0.8) && (Math.abs(q.phi - HOME[i]) > REACH || Math.abs(da) < 1e-4 && Math.abs(q.phi - HOME[i]) > 0.35 && Math.abs(G.a) < 0.2)) { q.u = 0; q.from = q.phi; q.to = HOME[i] - Math.sign(da) * REACH * 0.55; }
    if (q.u < 1) { q.u = Math.min(1, q.u + h / 0.24); q.phi = q.from + (q.to - q.from) * ease(q.u); } });
  if (P.ctlWheel) { P.ctlWheel.rotation.set(G.C.tilt, 0, 0); P.ctlWheel.rotateZ(G.a); P.ctlGear.rotation.set(was.z, 0, -was.x); G.ped.forEach((u, i) => { P['ctlP' + i].rotation.x = -u * 0.3; }); }
}
// his hands (wrist w, fingers d, palm n) and feet (ankle p, toes t) in the hull's frame, metres
export function driverLimbs(t) {
  const G = t.ctl, C = G.C, ct = Math.cos(C.tilt), st = Math.sin(C.tilt), U = V(0, ct, st), N = V(0, st, -ct), c = V(...C.wheel), hands = [], feet = []; let reach = 0;
  G.hand.forEach((q, i) => { const cs = Math.cos(q.phi), sn = Math.sin(q.phi), rad = V(cs, 0, 0).addScaledVector(U, sn), tan = V(-sn, 0, 0).addScaledVector(U, cs).multiplyScalar(i ? -1 : 1), up = Math.sin(q.u * Math.PI) * 0.05;
    const d = N.clone().multiplyScalar(-0.8).addScaledVector(tan, 0.45).addScaledVector(rad, -0.25).normalize(), n = rad.clone().multiplyScalar(-1).addScaledVector(N, -0.35); n.addScaledVector(d, -n.dot(d)).normalize();
    hands.push({ w: c.clone().addScaledVector(rad, C.r + up * 0.6).addScaledVector(N, up).addScaledVector(d, -IN.rod[0]).addScaledVector(n, -IN.rod[1]), d, n, g: GRIP.rod.map((v, j) => v + (GRIP.rest[j] - v) * Math.sin(q.u * Math.PI)) }); }); // (a hand on its way to another place opens)
  { const s = G.sh, u = s < 0.95 ? ease(s / 0.22) * (1 - ease((s - 0.6) / 0.3)) : 0; // over to the gear lever and back
    reach = u; if (u > 0) { const L = G.lv, k = V(0, C.lever, 0).applyEuler(new THREE.Euler(L.z, 0, -L.x)).add(V(...C.gear)), d = V(-0.1, -0.25, 1).normalize(), n = V(0.12, -1, -0.2), h = hands[1]; n.addScaledVector(d, -n.dot(d)).normalize(); const g = k.addScaledVector(d, -IN.ball[0]).addScaledVector(n, -IN.ball[1]); g.y += 0.05 * Math.sin(u * Math.PI); h.w.lerp(g, u); h.d.lerp(d, u).normalize(); h.n.lerp(n, u).normalize(); h.g = h.g.map((v, j) => v + (GRIP.ball[j] - v) * u); } }
  // heels on the floor, the balls of the feet on the pedals
  const pad = (i, u) => V(0, -PEDAL, -0.03).applyAxisAngle(V(1, 0, 0), -u * 0.3).add(V(...C.ped[i])), y = C.floor + 0.1, put = (x, z, b, lift) => { const p = V(x, y + lift, z), t = b.clone().sub(p); t.y += lift * 0.6; return { p, t: t.normalize() }; };
  { const u = G.ped[0], k = ease(Math.min(1, u * 3)), b = pad(0, u), r = V(C.ped[0][0] + 0.09, y - 0.045, C.ped[0][2] - 0.1); feet.push(put(r.x + (C.ped[0][0] - r.x) * k, C.ped[0][2] - 0.25 + 0.05 * k, r.lerp(b, k), 0.05 * Math.sin(k * Math.PI))); } // (at rest beside the clutch)
  { const k = ease(G.side), b = pad(2, G.ped[2]).lerp(pad(1, G.ped[1]), k); feet.push(put(b.x, C.ped[2][2] - 0.2, b, 0.045 * Math.sin(k * Math.PI))); }
  return { hands, feet, reach };
}
