// Loading the Sturmtiger, as it was done: one man pushes the hatch in the roof open, another climbs out through the hatch in the rear plate, winds
// up the crane's mast, swings the jib out over the rocket on the ground, hoists it and lets it down through the roof, where the first man takes it,
// lays it on the tray and pushes it into the mortar. The crane goes back to its rest, the men go in, the hatches are shut. All of it follows
// Tank.rlF (0..1 of the time to load); the parts are made in stkit.js. Metres in the hull's frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Man, POSES, crewReady, crewSkin, restOf } from './crew.js';
import { kitOf } from './crewkit.js';
import { stepFeet } from './feet.js';
import { GRIP, IN } from './grip.js';
import { buildRound, SCALE } from './rounds.js';
import { LEN, RAD } from './stkit.js';
const K = 1 / 0.92, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = u => { u = clamp(u); return u * u * (3 - 2 * u); }, ramp = (f, a, b) => ease((f - a) / (b - a)), mix = (a, b, u) => a + (b - a) * u, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// when each thing happens (share of the loading time)
export const IN_RACK = 6; // rockets in the racks inside, used first, with the hatches shut; only then the crane fetches those lying outside
// of each kind in turn into the racks, the rest outside
export function stowST(rk) { const all = {}, k = Object.keys(rk.ready); for (const q of k) { all[q] = (rk.ready[q] || 0) + (rk.hull[q] || 0); rk.ready[q] = 0; } for (let n = 0; n < IN_RACK && k.some(q => all[q] > 0);) for (const q of k) if (all[q] > 0 && n < IN_RACK) { all[q]--; rk.ready[q]++; n++; } for (const q of k) rk.hull[q] = all[q]; }
export const ST = { lid: [0.03, 0.085], rear: [0.045, 0.085], out: [0.085, 0.2], walk: [0.205, 0.245], mast: [0.255, 0.3], swing: [0.29, 0.34], pay: [0.335, 0.395], hook: 0.405, lift: [0.412, 0.492], cross: [0.492, 0.588], down: [0.6, 0.725], free: 0.74, lay: [0.745, 0.785], push: [0.8, 0.858], reel: [0.755, 0.795], back: [0.79, 0.835], sink: [0.825, 0.852], home: [0.852, 0.882], in: [0.884, 0.968], shut: [0.94, 0.99], rearShut: [0.968, 0.996] };
const LIFT = 0.88, OPEN = 1.72, ROPE0 = 0.3, HANG = 0.46, GRIPS = 0.34; // (the hook over the middle of the rocket, which hangs level; its two bands from the middle)
const R = (f, k) => ramp(f, ...ST[k]);
let ROUND = null; // the rocket, nose at the origin and pointing along +y, in metres, without the fuze's screw-on tip
function roundGeo() {
  if (ROUND) return ROUND; const { g } = buildRound({ g: 'rw61', t: 'HE' }), L = []; g.updateMatrixWorld(true);
  g.traverse(o => { if (!o.isMesh || o.userData.over || !o.geometry.attributes.color) return; const q = o.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); q.applyMatrix4(o.matrixWorld); L.push(q); });
  const eye = new THREE.TorusGeometry(0.035 * SCALE, 0.01 * SCALE, 7, 16).toNonIndexed(); eye.translate(0, 0.03 * SCALE, 0); eye.deleteAttribute('uv'); eye.setAttribute('color', new THREE.BufferAttribute(new Float32Array(eye.attributes.position.count * 3).fill(0.25), 3)); L.push(eye); // the ring it hangs by
  ROUND = mergeGeometries(L, false); ROUND.scale(1 / SCALE, 1 / SCALE, 1 / SCALE); return ROUND;
}
const lit = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25, side: THREE.DoubleSide, ...o });
let BAND = null, MAT = null, WOODM = null, ROPEM = null;
export function setupST(t, model, mk) {
  const A = t.M.stload; t.st = null; if (!A || !model.parts.stmast) return; MAT ||= lit(); WOODM ||= new THREE.MeshStandardMaterial({ color: 0x6b4f30, roughness: 0.9 }); ROPEM ||= new THREE.MeshStandardMaterial({ color: 0x1c1b19, roughness: 0.8, metalness: 0.4 });
  const g = (key, x, y, z, par = t.body) => { const q = new THREE.Group(); q.position.set(x, y, z).multiplyScalar(K); par.add(q); mk(key, q); return q; }, free = (geo, m) => { const o = new THREE.Mesh(geo, m); o.scale.setScalar(K); o.castShadow = o.receiveShadow = true; o.userData.extra = true; o.visible = false; t.body.add(o); return o; };
  const s = t.st = { A, room: g('stroom', 0, 0, 0), lids: [1, -1].map(q => g(q > 0 ? 'stdoor' : 'stdoor2', A.door.x + q * (A.door.w / 2 + 0.03), A.roof + 0.045, A.door.z)), rear: g('strear', 0, A.rear.y0, A.rear.z0), mast: g('stmast', A.post.x, 0, A.post.z), crank: g('stcrank', A.crank.x, A.crank.y, A.crank.z), hook: g('sthook', 0, 0, 0), tray: g('sttray', A.gun.x, 0, A.trayZ), leg: g('sttrayleg', A.gun.x, 0, A.trayZ), men: null, on: false };
  s.rear.rotation.order = 'YXZ'; s.jib = g('stjib', 0, 0, 0, s.mast); s.room.visible = false; s.jib.position.set(0, 0, 0);
  const rope = new THREE.CylinderGeometry(0.009, 0.009, 1, 6); rope.translate(0, -0.5, 0); s.rope = free(rope, ROPEM); s.shell = free(roundGeo(), MAT); BAND ||= new THREE.CylinderGeometry(RAD + 0.007, RAD + 0.007, 0.055, 26, 1, true); s.bands = [1, -1].map(q => { const o = new THREE.Mesh(BAND, ROPEM); o.position.y = -LEN / 2 + q * GRIPS; o.castShadow = true; o.userData.extra = true; s.shell.add(o); return o; }); s.legs = [0, 1].map(() => free(rope, ROPEM)); s.blocks = [0, 1].map(() => free(new THREE.BoxGeometry(0.62, 0.1, 0.12), WOODM)); s.gy = null;
  s.play = t.M.design && t.M.design.bp.gun.id === 'rw61'; poseST(t, 1, 0);
}
// the crane at f: the mast's rise, the jib's bearing and pitch, the hook's place; the rocket's nose and axis, how it hangs or lies
export function craneState(A, f, ground) {
  const up = LIFT * (R(f, 'mast') - R(f, 'sink')), work = R(f, 'mast') * (1 - R(f, 'back')), out = R(f, 'swing') - R(f, 'cross'), over = R(f, 'cross') - R(f, 'back'), yaw = A.rest + (A.side - A.rest) * out + (A.over - A.rest) * over, pitch = mix(-0.1, 0.13, work);
  const head = A.roof + 0.94 + up, tip = V(A.post.x + Math.sin(yaw) * A.reach * Math.cos(pitch), head + 0.03 + Math.sin(pitch) * A.reach, A.post.z + Math.cos(yaw) * A.reach * Math.cos(pitch));
  const nose0 = ground + 0.1 + RAD, inn = A.tray + RAD, high = tip.y - ROPE0; let hy = high; // (the hook's height)
  if (f < ST.cross[0]) hy = mix(high, nose0 + HANG, clamp(R(f, 'pay') - R(f, 'lift'))); else hy = mix(high, inn + HANG, clamp(R(f, 'down') - R(f, 'reel')));
  return { up, yaw, pitch, head, tip, hook: V(tip.x, hy, tip.z), nose0, inn };
}
export function rocketAt(A, f, ground) {
  const c = craneState(A, f, ground), ax = V(0, 0, 1); if (f < ST.free) { const at = craneState(A, 0.35, ground).tip, lies = f < ST.lift[0]; // it lies under the jib, is lifted level in its two bands and let down level through the long hatch
    const t = f - ST.lift[0], k = lies ? 0 : Math.sin(t * 70) * Math.min(1, t * 40) * (1 - ramp(f, ST.cross[1], ST.down[0] + 0.02)), mid = lies ? V(at.x, c.nose0, at.z) : c.hook.clone().addScaledVector(UP, -HANG); ax.set(k * 0.06, k * 0.014, 1).normalize(); mid.x += k * 0.025;
    return { nose: mid.clone().addScaledVector(ax, LEN / 2), ax, c, lies, mid, u: 0, p: 0 }; }
  // on the tray: set straight behind the breech, then pushed into it
  const u = R(f, 'lay'), p = R(f, 'push'), mid = V(mix(A.door.x, A.gun.x, u), c.inn, A.door.z + p * 1.15); return { nose: mid.clone().addScaledVector(ax, LEN / 2), ax, c, inside: true, u, p, mid };
}
// the top of the lifting table: low while the man stands on it, raised with him to the hatch; up at the breech for the rocket
const TLOW = 0.1, tableAt = (A, f) => { const lo = A.room.y0 + TLOW - 0.01, man = Math.max(key([[0, 0], [0.05, 0], [0.095, 0.44], [0.46, 0.44], [0.5, 0], [1, 0]], f)[0], key([[0, 0], [0.915, 0], [0.935, 0.44], [0.942, 0.44], [0.966, 0], [1, 0]], f)[0]); return Math.max(lo + man, mix(lo, A.tray, ramp(f, 0.555, 0.6) * (1 - ramp(f, 0.861, 0.875)))); };
const key = (L, f) => { let i = 0; while (i < L.length - 2 && f > L[i + 1][0]) i++; const a = L[i], b = L[i + 1], u = ease((f - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => mix(v, b[j + 1], u)); };
// The man through the rear hatch, key by key: [time, hips forward of the sill, hips over the deck, back bent, pelvis bent, his ankles and his wrists
// (left, right): [x, height, forward]]. A limb that stands has the same place in two keys running; only one is moved at a time. Standing bent inside he
// puts his hands through, draws one knee on to the sill and the other after it, crawls over the open hatch, sets a foot down and stands up. He goes in
// the same way backwards, feet first. FL: the floor inside (under the deck), LID: height of the open hatch's inner side, 0 beyond it
const LID = d => d > 0.66 ? 0 : d < 0 ? 0.13 : 0.13 - 0.12 * d, AN = 0.0962;
const crawlKeys = FL => { const f = (x, d, h = 0) => [x, FL + AN + h, d], k = (x, d, h = 0.075) => [x, LID(d + 0.2) + h, d], g = (x, d, h = 0.045) => [x, LID(d) + h, d], S = (x, d) => [x, LID(d) + AN, d], sill = x => [x, 0.17, -0.03];
  return [
    [0, -0.8, FL + 0.62, 24, 8, f(0.13, -0.5), f(-0.13, -0.68), sill(0.22), sill(-0.22)],
    [0.1, -0.55, FL + 0.72, 58, 28, f(0.13, -0.5), f(-0.13, -0.68), sill(0.22), sill(-0.22)],
    [0.16, -0.43, FL + 0.86, 76, 42, f(0.13, -0.5), f(-0.13, -0.5, 0.09), sill(0.22), g(-0.19, 0.16, 0.13)],
    [0.22, -0.36, FL + 0.95, 84, 52, f(0.13, -0.5), f(-0.13, -0.34), sill(0.22), g(-0.2, 0.34)],
    [0.28, -0.3, FL + 0.99, 86, 58, f(0.13, -0.46, 0.06), f(-0.13, -0.34), g(0.2, 0.26, 0.12), g(-0.2, 0.34)],
    [0.34, -0.24, FL + 1.04, 86, 62, f(0.15, -0.5, 0.3), f(-0.13, -0.34, 0.03), g(0.2, 0.46), g(-0.2, 0.34)],
    [0.41, -0.13, 0.35, 85, 66, k(0.15, -0.42), f(-0.13, -0.38, 0.16), g(0.2, 0.46), g(-0.2, 0.34)],
    [0.47, -0.02, 0.39, 85, 68, k(0.15, -0.4), f(-0.14, -0.5, 0.52), g(0.2, 0.46), g(-0.2, 0.5, 0.11)],
    [0.53, 0.07, 0.42, 84, 70, k(0.15, -0.4), k(-0.14, -0.28), g(0.2, 0.46), g(-0.2, 0.68)],
    [0.59, 0.19, 0.44, 84, 70, k(0.14, -0.22, 0.13), k(-0.14, -0.28), g(0.2, 0.66, 0.11), g(-0.2, 0.68)],
    [0.65, 0.3, 0.45, 82, 68, k(0.14, -0.04), k(-0.14, -0.28), g(0.19, 0.84), g(-0.2, 0.68)],
    [0.71, 0.39, 0.47, 78, 62, k(0.14, -0.04), [-0.15, 0.2, 0.18], g(0.19, 0.84), g(-0.2, 0.7)],
    [0.78, 0.47, 0.52, 62, 42, k(0.14, 0.0), S(-0.15, 0.7), g(0.19, 0.86), g(-0.2, 0.8, 0.16)],
    [0.85, 0.53, 0.6, 42, 22, k(0.13, 0.04, 0.085), S(-0.15, 0.7), [0.17, 0.44, 0.82], [-0.13, 0.56, 0.8]],
    [0.92, 0.6, 0.76, 28, 10, [0.13, 0.2, 0.36], S(-0.14, 0.7), [0.22, 0.72, 0.74], [-0.15, 0.6, 0.82]],
    [1, 0.68, restOf('th.L').y - 0.02, 4, 0, S(0.12, 0.68), S(-0.12, 0.7), [0.25, 0.92, 0.81], [-0.25, 0.92, 0.81]]]; };
const blend = (A, B, u) => { if (u <= 0) return A; if (u >= 1) return B; const P = { ...A }; for (const k in A) { const a = A[k], b = B[k]; if (typeof a === 'number' && typeof b === 'number' && k !== 'rel') P[k] = mix(a, b, u); else if (Array.isArray(a) && Array.isArray(b)) P[k] = a.map((v, i) => mix(v, b[i], u)); } if (!!A.rel !== !!B.rel) { P.rel = 0; P.mixRel = [A, B, u]; } return P; };
function men(s, t) {
  if (s.men || !crewReady()) return s.men; const one = () => { const o = new Man(false, crewSkin(false), kitOf(t.M, 'loader')), m = o.m; m.castShadow = m.receiveShadow = true; m.userData.crew = m.userData.extra = true; m.visible = false; m.scale.setScalar(K); t.body.add(m); return { o, m, q: { s: 1 } }; }; return s.men = { a: one(), b: one() };
}
// a man at `at` (his soles) facing yaw in the pose P; hands: [{ w, d, n, g }] places of the hull his hands take hold of, hw: how far they are there
function put(c, h, at, yaw, P, { hands = null, hw = [0, 0], feet = true, look = null, st = { w: 0.04, f: 0 }, high = 0 } = {}) {
  const dir = v => v.clone().applyAxisAngle(UP, -yaw), to = p => p.clone().sub(at).applyAxisAngle(UP, -yaw); c.m.position.copy(at).multiplyScalar(K); c.m.rotation.y = yaw;
  if (feet) { const F = stepFeet(c, h, at, yaw, 1, st); P = { ...P, feet: F.feet.map(f => ({ p: to(f.p), t: dir(f.t), k: dir(f.k) })), hx: F.hx, dy: (P.dy || 0) - F.dip }; } else c.ft = null;
  if (hands && hw[0] + hw[1] > 0) { const dy = c.o.drop(P); P = c.o.hold(P, hands.map((g, i) => { const e = i ? 'R' : 'L', m = i ? -1 : 1, a = P['h' + e], d = P['d' + e], n = P['n' + e], u = hw[i], z = V(a[0] * m, a[1] + dy, a[2]); return { w: z.lerp(to(g.w), u), d: V(d[0] * m, d[1], d[2]).lerp(dir(g.d), u), n: V(n[0] * m, n[1], n[2]).lerp(dir(g.n), u), p: g.p || [1, -0.7, -0.6], g: P['g' + e].map((v, j) => mix(v, (g.g || GRIP.cup)[j], u)) }; }), high ? null : c, h); } else c.bend = c.squat = 0;
  if (look) { const o = to(look); o.y -= 1.6 - (1 - Math.cos((P.lean || 0) * 0.017)) * 0.6; look = [clamp(Math.atan2(o.x, o.z) * 57.3, -75, 75), clamp(-Math.atan2(o.y, Math.hypot(o.x, o.z)) * 57.3, -45, 40)]; } c.o.set(P, look);
}
// one of those keys' poses at u (0 inside .. 1 standing on the deck); grab: his hands on the hatch itself
function crawl(c, L, u, at, grab) {
  let i = 0; while (i < L.length - 2 && u > L[i + 1][0]) i++; const a = L[i], b = L[i + 1], v = clamp((u - a[0]) / (b[0] - a[0])), e = ease(v), m = (p, q) => p.map((x, j) => mix(x, q[j], e)), g = j => mix(a[j], b[j], mix(v, e, 0.35)), up = ramp(u, 0.7, 1), bent = clamp(g(3) / 80);
  c.ft = null; c.bend = c.squat = 0; c.m.position.copy(at).multiplyScalar(K); c.m.rotation.y = Math.PI;
  const foot = (p, j) => { const kn = clamp((restOf('th.L').y - 0.2 - (g(2) - p[1])) / 0.35) * clamp((g(1) - p[2]) / 0.2); return { p: V(...p), t: V(0, mix(-0.3, -0.45, kn), mix(1, -0.9, kn)), k: V(j ? -0.16 : 0.16, mix(0.05, -0.5, kn), 1) }; }; // (kneeling: the shin lies back, the toes behind)
  const P = { ...POSES.stand, lean: g(3), pel: g(4), side: 3.5 * Math.sin(u * 21) * bent, tw: 5 * Math.cos(u * 21) * bent, neck: [-26 * bent, 0, 0], head: [-16 * bent, 0, 0], hz: g(1), dy: g(2) - restOf('th.L').y, kL: [0, -1, 0], kR: [0, -1, 0], aL: [0, -1, 0], aR: [0, -1, 0], feet: [foot(m(a[5], b[5]), 0), foot(m(a[6], b[6]), 1)] };
  const dy = c.o.drop(P); [m(a[7], b[7]), m(a[8], b[8])].forEach((p, j) => { const E = j ? 'R' : 'L', s = j ? -1 : 1; if (grab) p = p.map((x, q) => mix(x, grab.at[j][q], grab.w)); P['h' + E] = [p[0] * s, p[1] - dy, p[2]]; const fl = 1 - up; P['d' + E] = [0.12 * fl - 0.05 * up, mix(-0.12, -1, up), mix(1, 0.25, up)]; P['n' + E] = [-up, -fl, 0]; P['p' + E] = [mix(0.45, 1, ramp(u, 0.3, 0.45)), mix(0, -0.1, up), mix(-0.9, mix(-0.35, -0.75, up), ramp(u, 0.3, 0.45))]; if (grab) for (const q of ['d', 'n']) P[q + E] = P[q + E].map((x, k) => mix(x, grab[q][k], grab.w)); P['g' + E] = GRIP.flat.map((x, q) => mix(x, POSES.stand['g' + E][q], up)); });
  c.o.set(P);
}
const rodHand = (p, d, n) => ({ w: p.clone().addScaledVector(d, -IN.rod[0]).addScaledVector(n, -IN.rod[1]), d, n, g: GRIP.rod });
export function poseST(t, f, h = 0.03) {
  const s = t.st; if (!s) return; const A = s.A, busy = s.play && f < 1 && f > 0 && t.alive && !!t.fromHull, D = A.door;
  // where the ground is beside the tank: the rocket lies there
  if (busy && (s.gy === null || f < ST.lift[0]) && t.game.world && t.body.matrixWorld) { const p = craneState(A, 0.35, 0).tip, w = t.body.localToWorld(V(p.x, 0, p.z).multiplyScalar(K)), y = t.game.world.groundAt(w.x, w.z, w.y + 1.2); if (Number.isFinite(y)) s.gy = clamp(t.body.worldToLocal(V(w.x, y, w.z)).y / K, -0.6, 0.6); }
  if (!busy) s.gy = null; const gy = s.gy || 0, r = rocketAt(A, busy ? f : 1, gy), c = r.c;
  // hatches
  const lid = busy ? R(f, 'lid') - R(f, 'shut') : 0, rear = busy ? R(f, 'rear') - R(f, 'rearShut') : 0, a = lid * OPEN; s.lids.forEach((l, i) => l.rotation.z = (i ? 1 : -1) * a); s.rear.rotation.x = A.rear.a - rear * (Math.PI / 2 + A.rear.a + 0.12); s.room.visible = s.tray.visible = s.leg.visible = lid > 0.01 || rear > 0.01;
  const tb = tableAt(A, busy ? f : 1); s.tray.position.y = tb * K; s.leg.position.y = (A.room.y0 + 0.01) * K; s.leg.scale.y = tb - 0.06 - A.room.y0;
  // crane
  s.mast.position.y = c.head * K; s.mast.rotation.y = c.yaw; s.jib.rotation.x = -c.pitch; s.hook.position.copy(c.hook).multiplyScalar(K); const top = c.tip.y - 0.06; s.rope.visible = s.hook.visible = true; s.rope.position.set(c.tip.x, top, c.tip.z).multiplyScalar(K); s.rope.scale.set(K, K * Math.max(0.02, top - c.hook.y - 0.09), K);
  const turn = -(c.up * 9 + (c.tip.y - c.hook.y) * 7); s.crank.rotation.x = turn;
  // the rocket and the two beams it lay on
  const still = Math.abs(t.v || 0) < 0.4 && Math.abs(t.yawRate || 0) < 0.12; s.shell.visible = busy && (f >= ST.lift[0] || still) && !(r.p >= 0.98); if (s.shell.visible) { s.shell.position.copy(r.nose).multiplyScalar(K); s.shell.quaternion.setFromUnitVectors(UP, r.ax); }
  s.legs.forEach((l, i) => { l.visible = s.bands[i].visible = s.shell.visible && f < ST.free + 0.008; l.visible &&= f > ST.hook; if (!l.visible) return; const a = c.hook.clone().addScaledVector(UP, -0.1), b = r.mid.clone().addScaledVector(r.ax, (i ? -1 : 1) * GRIPS).addScaledVector(UP, RAD + 0.01), d = b.clone().sub(a); l.position.copy(a).multiplyScalar(K); l.scale.set(K * 1.2, K * d.length(), K * 1.2); l.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); });
  s.blocks.forEach((b, i) => { b.visible = busy && still && f < 0.97; if (b.visible) { const p = craneState(A, 0.35, gy).tip; b.position.set(p.x, gy + 0.05, p.z + (i ? -0.42 : 0.42)).multiplyScalar(K); } });
  const L = busy ? men(s, t) : s.men; if (!L) return; const crew = busy && t.modules.loader && t.modules.loader.hp > 0; L.a.m.visible = crew && f > ST.rear[0] - 0.004 && f < ST.rearShut[1]; L.b.m.visible = crew && f > 0.012 && f < 0.997; if (!crew) { L.a.ft = L.b.ft = null; return; }
  if (L.a.m.visible) { // the man outside
    const zD = A.rear.z0, y = A.deck, cz = A.crank.z - 0.5, cx = A.crank.x + 0.02, go = f > ST.walk[1] - 0.005 && f < ST.home[0];
    const open = f < 0.5 ? 1 - ramp(f, ST.rear[1] - 0.012, ST.rear[1]) : 0, pull = ramp(f, ST.in[1] - 0.004, ST.in[1] + 0.006); // (his hands on the hatch)
    if (f < ST.out[1] || f > ST.in[0]) { // through the hatch: his frame stands on the sill, looking to the rear
      const u = f < 0.5 ? clamp((f - ST.out[0]) / (ST.out[1] - ST.out[0])) : 1 - clamp((f - ST.in[0]) / (ST.in[1] - ST.in[0])), w = Math.max(open, pull), B = s.rear.rotation.x, hp = (b, n) => [b, Math.sin(Math.PI / 2 + B) * A.rear.h * 0.72 + Math.sin(B) * -n + A.rear.y0 - y, -(Math.cos(Math.PI / 2 + B) * -A.rear.h * 0.72 + Math.cos(B) * n)];
      crawl(L.a, s.keys ||= crawlKeys(A.room.y0 + 0.02 - y), u, V(0, y, zD), w > 0 ? { w, at: [hp(0.1, 0.1), hp(-0.1, 0.1)], d: [0, Math.sin(Math.PI / 2 + B), Math.cos(Math.PI / 2 + B)], n: [0, Math.sin(B), -Math.cos(B) * -1] } : null); }
    else {
      const Q = [[ST.out[1], 0, zD - 0.69, Math.PI], [ST.walk[1], cx, cz, Math.PI * 2], [ST.home[0], cx, cz, Math.PI * 2], [ST.home[1], 0, zD - 0.69, Math.PI]], [x, z, yaw] = key(Q, f);
      const at = V(x, y, z), hw = ramp(f, ST.walk[1] - 0.008, ST.walk[1] + 0.006) * (1 - ramp(f, ST.home[0] - 0.012, ST.home[0])), bar = V(A.crank.x, A.crank.y + 0.15 * Math.cos(turn), A.crank.z + 0.15 * Math.sin(turn)), d = V(0, -0.1, 1).normalize(), n = V(0, -1, -0.1).normalize();
      put(L.a, h, at, yaw, POSES.stand, { hands: [0.07, -0.07].map(q => rodHand(bar.clone().add(V(q, 0, 0)), d.clone(), n.clone())), hw: go ? [hw, hw] : [0, 0], look: go ? (f > ST.pay[0] && f < ST.free ? r.nose : c.tip) : null, st: { w: 0.14 * hw, f: 0.18 * hw } }); } }
  if (L.b.m.visible) { // the man inside
    const lo = A.room.y0 + TLOW, hi = lo + 0.44, T = A.gun.x - 0.04, X = D.x + 0.62, zb = A.room.z0 + 0.27, pz = D.z + 0.3, P = Math.PI, Q = [[0, T, pz, lo, P], [0.05, T, pz, lo, P], [0.095, T, pz, hi, P], [0.15, T, pz, hi, P],
      [0.27, T, pz, hi, P * 1.35], [0.4, T, pz, hi, P * 1.5], [0.44, T, pz, hi, P * 1.5], [0.46, T, pz, hi, P], [0.5, T, pz, lo, P], [0.53, T, zb, lo, P], [0.55, X, zb, lo - TLOW, P * 1.4], [ST.lay[1], X, zb, lo - TLOW, P * 1.5], [ST.push[0], X, zb, lo - TLOW, P * 1.55], [ST.push[1], X - 0.14, zb + 0.04, lo - TLOW, P * 1.75],
      [0.872, X, zb, lo - TLOW, P * 1.5], [0.886, T, zb + 0.06, lo, P * 1.9], [0.902, T, pz, lo, P * 2], [0.915, T, pz, lo, P], [0.935, T, pz, hi, P], [0.942, T, pz, hi, P], [0.966, T, pz, lo, P], [1, T, pz, lo, P]], [x, z, y, yaw] = key(Q, f), at = V(x, y, z), up = clamp((y - lo) / (hi - lo));
    // (the table under him goes up and down with him)
    // on the two leaves: a hand under each, and while he looks out they rest on the edges of the open leaves
    const wl = f < 0.2 ? ramp(f, 0.022, ST.lid[0] + 0.004) * (1 - ramp(f, ST.lid[1] - 0.012, ST.lid[1] + 0.004)) : ramp(f, ST.shut[0] - 0.014, ST.shut[0]) * (1 - ramp(f, 0.992, 1));
    const sd = V(Math.sin(yaw), 0, Math.cos(yaw)), wd = V(Math.cos(yaw), 0, -Math.sin(yaw)), leaf = m => { const q = m * wd.x >= 0 ? 1 : -1, dir = V(-q * Math.cos(a), Math.sin(a), 0), ins = V(-q * Math.sin(a), -Math.cos(a), 0); return { w: V(D.x + q * (D.w / 2 + 0.03), A.roof + 0.045, z).addScaledVector(dir, 0.2).addScaledVector(ins, 0.13 + 0.16 * (1 - wl)).addScaledVector(sd, 0.12), d: dir, n: ins.negate(), g: GRIP.flat, p: [-0.35, -1, 0.35] }; };
    const wr = f > ST.down[0] - 0.01 && f < ST.push[1] + 0.012 ? ramp(f, ST.down[0] + 0.02, ST.down[0] + 0.05) * (1 - ramp(f, ST.push[1] - 0.004, ST.push[1] + 0.01)) : 0; let hands = null, hw = [0, 0];
    const pick = (L, w) => { hands = L; hw = L.map(q => w * (1 - ramp(Math.hypot(q.w.x - x, q.w.y - y - 1.42 + 0.3 * (1 - up), q.w.z - z), 0.55, 0.72))); };
    if (wl > 0) pick([1, -1].map(leaf), wl);
    else if (wr > 0) { // both hands on the rocket: he steadies it on its way down to the tray, sets it straight and pushes it home
      const fi = 0.6, out = V(Math.cos(fi), Math.sin(fi), 0), d = V(-Math.sin(fi), Math.cos(fi), 0), back = Math.max(ramp(f, ST.lay[1], ST.push[0]), r.p); pick([1, -1].map(m => ({ w: r.mid.clone().addScaledVector(r.ax, -m * mix(0.24, 0.1, back) - 0.5 * back).addScaledVector(out, RAD + 0.025).addScaledVector(d, -0.09), d, n: out.clone().negate(), g: GRIP.cup })), wr); }
    const base = POSES.stand;
    const so = Math.max(ramp(Math.abs(x - D.x), 0.05, 0.2), 1 - ramp(up, 0.04, 0.25)), low = (a, b) => a.map((v, i) => mix(v, b[i], so)); // (under the roof he cannot stand upright)
    put(L.b, h, at, yaw, { ...base, lean: base.lean * (1 - so), kL: low(base.kL, [0.2, -0.56, 0.8]), kR: low(base.kR, [0.2, -0.6, 0.76]), aL: low(base.aL, [0, -0.58, -0.8]), aR: low(base.aR, [0, -0.62, -0.76]) }, { hands, hw, feet: false, look: f > 0.12 && f < 0.6 ? (f < 0.4 ? V(A.crank.x, A.deck + 1.6, A.crank.z - 0.5) : r.nose) : wr ? r.nose : null, high: up > 0.4 ? 1 : 0 }); }
}
// a loading that waits: the rocket cannot be hoisted while the vehicle moves
export const holdST = t => !!(t.st && t.st.play && t.fromHull && t.loading && (Math.abs(t.v || 0) > 0.6 || Math.abs(t.yawRate || 0) > 0.2) && (t.rlF || 0) < ST.free);
// what is heard: hatches, the ratchet of the winch, the hook, the rocket on the tray and the breech
const CLICK = [['mast', 1], ['swing', 0], ['pay', 0.7], ['lift', 1], ['cross', 0], ['down', 0.6], ['reel', 0.7], ['sink', 0.8]], NOISE = [[ST.lid[0], 0.5, 0.75], [ST.lid[1], 0.7, 0.55], [ST.rear[1], 0.8, 0.5], [ST.swing[1], 0.35, 0.9], [ST.hook, 0.5, 1.25], [ST.free, 0.4, 1.3], [ST.lay[1], 0.8, 0.45], [ST.back[1], 0.4, 0.85], [ST.shut[1], 0.9, 0.5], [0.997, 0.9, 0.45]];
export function soundST(t, f, wait) {
  const s = t.st, A = t.game.audio, f0 = s.f0 !== undefined && s.f0 <= f ? s.f0 : f; s.f0 = f; if (wait || f0 === f || !A || !A.sfx) return; const own = !!t.isPlayer, pos = own ? null : t.root.position, on = a => f0 < a && f >= a;
  const play = (n, vol, rate) => A.sfx(n, pos, own ? { vol, rate, own: true } : { vol, rate, ref: 9 });
  for (const [a, vol, rate] of NOISE) if (on(a)) play('metal_fall', vol * 0.6, rate);
  for (const [k, v] of CLICK) if (v && f > ST[k][0] && f < ST[k][1]) { const n = t.reloadDuration() * 3.4; if (Math.floor(f0 * n) !== Math.floor(f * n)) play('gear', 0.16 * v, 1.9); }
  if (own && on(ST.push[0]) && A.reload) A.reload(1); if (own && on(0.94) && A.reload) A.reload(2);
}
