// Loading the Sturmtiger, as it was done: one man pushes the hatch in the roof open, another climbs out through the hatch in the rear plate, winds
// up the crane's mast, swings the jib out over the rocket on the ground, hoists it and lets it down through the roof, where the first man takes it,
// lays it on the tray and pushes it into the mortar. The crane goes back to its rest, the men go in, the hatches are shut. All of it follows
// Tank.rlF (0..1 of the time to load); the parts are made in stkit.js. Metres in the hull's frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Man, POSES, crewReady, crewSkin } from './crew.js';
import { kitOf } from './crewkit.js';
import { stepFeet } from './feet.js';
import { GRIP, IN } from './grip.js';
import { buildRound, SCALE } from './rounds.js';
import { LEN, RAD } from './stkit.js';
const K = 1 / 0.92, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = u => { u = clamp(u); return u * u * (3 - 2 * u); }, ramp = (f, a, b) => ease((f - a) / (b - a)), mix = (a, b, u) => a + (b - a) * u, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// when each thing happens (share of the loading time)
export const ST = { lid: [0.03, 0.09], rear: [0.045, 0.08], out: [0.08, 0.135], stand: [0.135, 0.16], walk: [0.155, 0.19], mast: [0.2, 0.255], swing: [0.245, 0.3], pay: [0.3, 0.375], hook: 0.392, lift: [0.4, 0.505], cross: [0.505, 0.615], down: [0.635, 0.765], free: 0.79, lay: [0.795, 0.85], push: [0.86, 0.905], reel: [0.8, 0.84], back: [0.835, 0.885], sink: [0.875, 0.905], home: [0.905, 0.935], crouch: [0.93, 0.95], in: [0.95, 0.985], shut: [0.94, 0.99], rearShut: [0.984, 1] };
const LIFT = 0.88, OPEN = 1.85, ROPE0 = 0.3, SLING = 0.1;
const R = (f, k) => ramp(f, ...ST[k]);
let ROUND = null; // the rocket, nose at the origin and pointing along +y, in metres, without the fuze's screw-on tip
function roundGeo() {
  if (ROUND) return ROUND; const { g } = buildRound({ g: 'rw61', t: 'HE' }), L = []; g.updateMatrixWorld(true);
  g.traverse(o => { if (!o.isMesh || o.userData.over || !o.geometry.attributes.color) return; const q = o.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); q.applyMatrix4(o.matrixWorld); L.push(q); });
  const eye = new THREE.TorusGeometry(0.035 * SCALE, 0.01 * SCALE, 7, 16).toNonIndexed(); eye.translate(0, 0.03 * SCALE, 0); eye.deleteAttribute('uv'); eye.setAttribute('color', new THREE.BufferAttribute(new Float32Array(eye.attributes.position.count * 3).fill(0.25), 3)); L.push(eye); // the ring it hangs by
  ROUND = mergeGeometries(L, false); ROUND.scale(1 / SCALE, 1 / SCALE, 1 / SCALE); return ROUND;
}
const lit = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25, side: THREE.DoubleSide, ...o });
let MAT = null, WOODM = null, ROPEM = null;
export function setupST(t, model, mk) {
  const A = t.M.stload; t.st = null; if (!A || !model.parts.stmast) return; MAT ||= lit(); WOODM ||= new THREE.MeshStandardMaterial({ color: 0x6b4f30, roughness: 0.9 }); ROPEM ||= new THREE.MeshStandardMaterial({ color: 0x1c1b19, roughness: 0.8, metalness: 0.4 });
  const g = (key, x, y, z, par = t.body) => { const q = new THREE.Group(); q.position.set(x, y, z).multiplyScalar(K); par.add(q); mk(key, q); return q; }, free = (geo, m) => { const o = new THREE.Mesh(geo, m); o.scale.setScalar(K); o.castShadow = o.receiveShadow = true; o.userData.extra = true; o.visible = false; t.body.add(o); return o; };
  const s = t.st = { A, room: g('stroom', 0, 0, 0), lid: g('stdoor', A.door.x, A.roof + 0.045, A.door.z - A.door.l / 2 - 0.05), rear: g('strear', 0, A.rear.y0, A.rear.z0), mast: g('stmast', A.post.x, 0, A.post.z), crank: g('stcrank', A.crank.x, A.crank.y, A.crank.z), hook: g('sthook', 0, 0, 0), men: null, on: false };
  s.rear.rotation.order = 'YXZ'; s.jib = g('stjib', 0, 0, 0, s.mast); s.room.visible = false; s.jib.position.set(0, 0, 0);
  const rope = new THREE.CylinderGeometry(0.009, 0.009, 1, 6); rope.translate(0, -0.5, 0); s.rope = free(rope, ROPEM); s.shell = free(roundGeo(), MAT); s.blocks = [0, 1].map(() => free(new THREE.BoxGeometry(0.62, 0.1, 0.12), WOODM)); s.gy = null;
  s.play = t.M.design && t.M.design.bp.gun.id === 'rw61'; poseST(t, 1, 0);
}
// the crane at f: the mast's rise, the jib's bearing and pitch, the hook's place; the rocket's nose and axis, how it hangs or lies
export function craneState(A, f, ground) {
  const up = LIFT * (R(f, 'mast') - R(f, 'sink')), work = R(f, 'mast') * (1 - R(f, 'back')), out = R(f, 'swing') - R(f, 'cross'), over = R(f, 'cross') - R(f, 'back'), yaw = A.rest + (A.side - A.rest) * out + (A.over - A.rest) * over, pitch = mix(-0.1, 0.13, work);
  const head = A.roof + 0.94 + up, tip = V(A.post.x + Math.sin(yaw) * A.reach * Math.cos(pitch), head + 0.03 + Math.sin(pitch) * A.reach, A.post.z + Math.cos(yaw) * A.reach * Math.cos(pitch));
  const nose0 = ground + 0.1 + RAD, inn = A.roof - 0.14, high = tip.y - ROPE0; let hy = high; // (the hook's height)
  if (f < ST.cross[0]) hy = mix(high, nose0 + SLING, clamp(R(f, 'pay') - R(f, 'lift'))); else hy = mix(high, inn + SLING, clamp(R(f, 'down') - R(f, 'reel')));
  return { up, yaw, pitch, head, tip, hook: V(tip.x, hy, tip.z), nose0, inn };
}
export function rocketAt(A, f, ground) {
  const c = craneState(A, f, ground); if (f < ST.free) { const at = craneState(A, 0.35, ground).tip; // on the ground, its nose under the jib; then tail and nose come up in turn
    if (f < ST.lift[0]) return { nose: V(at.x, c.nose0, at.z), ax: V(0, 0, 1), c, lies: true };
    const nose = c.hook.clone(); nose.y -= SLING; const h = clamp((nose.y - c.nose0) / LEN), ax = V(0, h, Math.sqrt(1 - h * h)), sw = 0.05 * Math.sin((f - ST.cross[0]) * 90) * Math.exp(-Math.max(0, f - ST.cross[1]) * 60) * (f > ST.cross[0] ? 1 : 0); ax.x += sw; ax.normalize(); return { nose, ax, c, lies: h < 1 }; }
  // inside: tipped forward on to the tray, then pushed into the breech
  const n0 = V(A.door.x, c.inn, A.door.z), u = R(f, 'lay'), p = R(f, 'push'), a = u * Math.PI / 2, ax = V(0, Math.cos(a), Math.sin(a)), mid0 = n0.clone().addScaledVector(UP, -LEN / 2), mid1 = V(A.gun.x, A.tray + RAD, A.door.z + 0.42), m = mid0.lerp(mid1, u); m.z += p * 1.15; return { nose: m.addScaledVector(ax, LEN / 2), ax, c, inside: true, u, p };
}
const key = (L, f) => { let i = 0; while (i < L.length - 2 && f > L[i + 1][0]) i++; const a = L[i], b = L[i + 1], u = ease((f - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => mix(v, b[j + 1], u)); };
const CRAWL = { ...POSES.stand, lean: 84, neck: [-34, 0, 0], head: [-16, 0, 0], kL: [0.2, -0.42, 0.9], kR: [0.2, -0.3, 0.95], aL: [0, -0.45, -0.9], aR: [0, -0.5, -0.86], rel: 1, hL: [0.05, -0.42, 0.2], hR: [0.05, -0.42, 0.24], pL: [0.6, 0.1, -1], pR: [0.6, 0.1, -1], dL: [0, -0.35, 1], dR: [0, -0.35, 1], nL: [0, -1, -0.3], nR: [0, -1, -0.3], gL: GRIP.flat, gR: GRIP.flat };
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
const rodHand = (p, d, n) => ({ w: p.clone().addScaledVector(d, -IN.rod[0]).addScaledVector(n, -IN.rod[1]), d, n, g: GRIP.rod });
export function poseST(t, f, h = 0.03) {
  const s = t.st; if (!s) return; const A = s.A, busy = s.play && f < 1 && f > 0 && t.alive, D = A.door;
  // where the ground is beside the tank: the rocket lies there
  if (busy && (s.gy === null || f < ST.lift[0]) && t.game.world && t.body.matrixWorld) { const p = craneState(A, 0.35, 0).tip, w = t.body.localToWorld(V(p.x, 0, p.z - LEN / 2).multiplyScalar(K)), y = t.game.world.groundAt(w.x, w.z, w.y + 1.2); if (Number.isFinite(y)) s.gy = clamp(t.body.worldToLocal(V(w.x, y, w.z)).y / K, -0.6, 0.6); }
  if (!busy) s.gy = null; const gy = s.gy || 0, r = rocketAt(A, busy ? f : 1, gy), c = r.c;
  // hatches
  const lid = busy ? R(f, 'lid') - R(f, 'shut') : 0, rear = busy ? R(f, 'rear') - R(f, 'rearShut') : 0, a = lid * OPEN; s.lid.rotation.x = -a; s.rear.rotation.x = A.rear.a - rear * (Math.PI / 2 + A.rear.a + 0.12); s.room.visible = lid > 0.01 || rear > 0.01;
  // crane
  s.mast.position.y = c.head * K; s.mast.rotation.y = c.yaw; s.jib.rotation.x = -c.pitch; s.hook.position.copy(c.hook).multiplyScalar(K); const top = c.tip.y - 0.06; s.rope.visible = s.hook.visible = true; s.rope.position.set(c.tip.x, top, c.tip.z).multiplyScalar(K); s.rope.scale.set(K, K * Math.max(0.02, top - c.hook.y - 0.09), K);
  const turn = -(c.up * 9 + (c.tip.y - c.hook.y) * 7); s.crank.rotation.x = turn;
  // the rocket and the two beams it lay on
  const still = Math.abs(t.v || 0) < 0.4 && Math.abs(t.yawRate || 0) < 0.12; s.shell.visible = busy && (f >= ST.lift[0] || still) && !(r.p >= 0.98); if (s.shell.visible) { s.shell.position.copy(r.nose).multiplyScalar(K); s.shell.quaternion.setFromUnitVectors(UP, r.ax); }
  s.blocks.forEach((b, i) => { b.visible = busy && still && f < 0.97; if (b.visible) { const p = craneState(A, 0.35, gy).tip; b.position.set(p.x, gy + 0.05, p.z - (i ? 1.1 : 0.42)).multiplyScalar(K); } });
  const L = busy ? men(s, t) : s.men; if (!L) return; const crew = busy && t.modules.loader && t.modules.loader.hp > 0; L.a.m.visible = crew && f > ST.rear[0] + 0.02 && f < ST.in[1]; L.b.m.visible = crew && f > 0.012 && f < 0.997; if (!crew) { L.a.ft = L.b.ft = null; return; }
  if (L.a.m.visible) { // the man outside
    const zD = A.rear.z0, y = A.deck, cz = A.crank.z - 0.5, cx = A.crank.x + 0.02, Q = [[ST.out[0], 0, zD + 0.75, 1, Math.PI], [ST.out[1], 0, zD - 0.42, 1, Math.PI], [ST.stand[1], -0.1, zD - 0.6, 0, Math.PI], [ST.walk[1], cx, cz, 0, Math.PI * 2], [ST.home[0], cx, cz, 0, Math.PI * 2], [ST.home[1], -0.05, zD - 0.62, 0, Math.PI * 2], [ST.crouch[1], 0, zD - 0.55, 1, Math.PI * 2], [ST.in[1], 0, zD + 0.75, 1, Math.PI * 2]], [x, z, cr, yaw] = key(Q, f);
    const at = V(x, mix(y, y + 0.02, cr), z), go = f > ST.walk[1] - 0.005 && f < ST.home[0], hw = ramp(f, ST.walk[1] - 0.008, ST.walk[1] + 0.006) * (1 - ramp(f, ST.home[0] - 0.012, ST.home[0])), bar = V(A.crank.x, A.crank.y + 0.15 * Math.cos(turn), A.crank.z + 0.15 * Math.sin(turn)), d = V(0, -0.1, 1).normalize(), n = V(0, -1, -0.1).normalize();
    put(L.a, h, at, yaw, blend(POSES.stand, CRAWL, ease(cr)), { hands: [0.07, -0.07].map(q => rodHand(bar.clone().add(V(q, 0, 0)), d.clone(), n.clone())), hw: go ? [hw, hw] : [0, 0], feet: cr < 0.05, look: go ? (f > ST.pay[0] && f < ST.free ? r.nose : c.tip) : null, st: { w: 0.14 * hw, f: 0.18 * hw } }); }
  if (L.b.m.visible) { // the man inside
    const hi = A.roof + 0.05 - 1.17, lo = A.room.y0 + 0.02, X = D.x + 0.5, Q = [[0, D.x, D.z + 0.02, lo + 0.02, Math.PI], [ST.lid[0], D.x, D.z + 0.02, lo + 0.04, Math.PI], [ST.lid[1], D.x, D.z + 0.02, hi, Math.PI], [0.14, D.x, D.z + 0.02, hi, Math.PI], [0.28, D.x, D.z + 0.02, hi, Math.PI * 1.35], [0.4, D.x, D.z + 0.02, hi, Math.PI * 1.5], [0.475, D.x, D.z + 0.02, hi, Math.PI * 1.5], [0.52, X, D.z - 0.02, lo, Math.PI * 1.5], [ST.push[0], X, D.z - 0.02, lo, Math.PI * 1.5], [ST.push[1], X - 0.12, D.z + 0.05, lo, Math.PI * 1.85], [ST.shut[0], D.x, D.z + 0.02, hi - 0.04, Math.PI], [ST.shut[1], D.x, D.z + 0.02, lo + 0.04, Math.PI], [1, D.x, D.z + 0.02, lo, Math.PI]], [x, z, y, yaw] = key(Q, f), at = V(x, y, z), up = clamp((y - lo) / (hi - lo));
    // on the lid: its inside handle while it is within his reach
    const l = D.l - 0.05 + 0.17, hinge = V(D.x, A.roof + 0.045, D.z - D.l / 2 - 0.05), rr = V(0, Math.sin(a), Math.cos(a)), nn = V(0, Math.cos(a), -Math.sin(a)), H = hinge.clone().addScaledVector(rr, D.l / 2 + 0.05 + 0.17).addScaledVector(nn, -0.09), wl = f < 0.2 ? ramp(f, 0.012, ST.lid[0]) * (1 - ramp(f, ST.lid[1] - 0.012, ST.lid[1] + 0.012)) : ramp(f, ST.shut[0] - 0.02, ST.shut[0]) * (1 - ramp(f, 0.992, 1));
    const wr = f > 0.6 && f < ST.push[1] + 0.012 ? ramp(f, ST.down[0] + 0.02, ST.down[0] + 0.05) * (1 - ramp(f, ST.push[1] - 0.004, ST.push[1] + 0.01)) : 0; let hands = null, hw = [0, 0];
    if (wl > 0) { const d = nn.clone().addScaledVector(rr, 0.25).normalize(), n = rr.clone().negate(); hands = [-0.06, 0.06].map(q => rodHand(H.clone().add(V(q, 0, 0)), d.clone(), n.clone())); hw = [wl, wl]; }
    else if (wr > 0) { // both hands round the rocket: it slides down between them, then he tips it over and pushes
      const ax = r.ax, tail = r.nose.clone().addScaledVector(ax, -LEN), hy = A.roof - 0.62, along = p => clamp((p - tail.y) / Math.max(0.2, ax.y), 0.2, 1.1), u = r.u || 0, s0 = mix(along(hy), 0.75, u), sd = V(Math.sin(yaw), 0, Math.cos(yaw)), wd = V(Math.cos(yaw), 0, -Math.sin(yaw));
      hands = [1, -1].map(m => { const o = wd.clone().multiplyScalar(m * mix(1, 0.75, u)).addScaledVector(sd, -0.45).addScaledVector(UP, u * 0.7); o.addScaledVector(ax, -o.dot(ax)).normalize(); const p = tail.clone().addScaledVector(ax, s0 - (r.p || 0) * 0.55 + m * 0.05 * (1 - u) - m * 0.16 * u).addScaledVector(o, RAD + 0.02), d = sd.clone().addScaledVector(UP, 0.1); d.addScaledVector(o, -d.dot(o)).normalize(); return { w: p.addScaledVector(d, -0.08), d, n: o.negate(), g: GRIP.cup }; }); hw = [wr, wr]; }
    const base = blend(POSES.stand, POSES.commander, wl > 0 || wr > 0 ? 0 : ramp(up, 0.85, 1));
    put(L.b, h, at, yaw, up > 0.05 && up < 0.98 || lid < 0.1 ? { ...base, kL: [0.12, -0.8, 0.55], kR: [0.12, -0.9, 0.35], aL: [0, -0.8, -0.55], aR: [0, -0.9, -0.3] } : base, { hands, hw, feet: false, look: f > 0.12 && f < 0.6 ? (f < 0.4 ? V(A.crank.x, A.deck + 1.6, A.crank.z - 0.5) : r.nose) : wr ? r.nose : null, high: up > 0.4 ? 1 : 0 }); }
}
// a loading that waits: the rocket cannot be hoisted while the vehicle moves
export const holdST = t => !!(t.st && t.st.play && t.loading && (Math.abs(t.v || 0) > 0.6 || Math.abs(t.yawRate || 0) > 0.2) && (t.rlF || 0) < ST.free);
// what is heard: hatches, the ratchet of the winch, the hook, the rocket on the tray and the breech
const CLICK = [['mast', 1], ['swing', 0], ['pay', 0.7], ['lift', 1], ['cross', 0], ['down', 0.6], ['reel', 0.7], ['sink', 0.8]], NOISE = [[ST.lid[0], 0.5, 0.75], [ST.lid[1], 0.7, 0.55], [ST.rear[1], 0.8, 0.5], [ST.swing[1], 0.35, 0.9], [ST.hook, 0.5, 1.25], [ST.free, 0.4, 1.3], [ST.lay[1], 0.8, 0.45], [ST.back[1], 0.4, 0.85], [ST.shut[1], 0.9, 0.5], [0.997, 0.9, 0.45]];
export function soundST(t, f, wait) {
  const s = t.st, A = t.game.audio, f0 = s.f0 !== undefined && s.f0 <= f ? s.f0 : f; s.f0 = f; if (wait || f0 === f || !A || !A.sfx) return; const own = !!t.isPlayer, pos = own ? null : t.root.position, on = a => f0 < a && f >= a;
  const play = (n, vol, rate) => A.sfx(n, pos, own ? { vol, rate, own: true } : { vol, rate, ref: 9 });
  for (const [a, vol, rate] of NOISE) if (on(a)) play('metal_fall', vol * 0.6, rate);
  for (const [k, v] of CLICK) if (v && f > ST[k][0] && f < ST[k][1]) { const n = t.reloadDuration() * 3.4; if (Math.floor(f0 * n) !== Math.floor(f * n)) play('gear', 0.16 * v, 1.9); }
  if (own && on(ST.push[0]) && A.reload) A.reload(1); if (own && on(0.94) && A.reload) A.reload(2);
}
