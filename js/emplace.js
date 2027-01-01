// A gun that travels hung between two chassis (28 cm DKM 44) and is set down on the ground to fire: jacks take its weight, the barrel rises out
// of its cradle, both chassis drive out from under it, four outriggers swing out and lengthen, the gun comes down onto its platform, and the
// chassis stop beside it, the front one on the right, the rear one on the left. Everything follows from one number, Tank.deploy (0 = on the
// road, 1 = ready), so that it also runs backwards and looks the same for every player.
import * as THREE from 'three';
import { bodyAt, CLIMB } from './crewout.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), K = 1 / 0.92, sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, ph = (u, a, b) => sm((u - a) / (b - a));
export const MOVE = 16, CREW = 14.2, UP = MOVE + CREW, DOWN = 27; // seconds: the gun down and the chassis beside it, then the crew out to it; to take it all up again
const mv = u => Math.min(1, u * UP / MOVE), cs = u => Math.max(0, u * UP - MOVE); // how far the machinery is (0..1), the crew's own clock (s)
export const SIDE = 5.9, STAND = -0.4, PARK = 9 * Math.PI / 180, FREE = [0, 30]; // where the chassis stop beside the gun (m); the barrel's lay while they come and go

// ---- the model: a list of geometries (metres) sorted by what they belong to. Those that carry a tag go as a whole, the others triangle by triangle
export function splitGeo(list, cut) { // cut: [front chassis ahead of this z, rear chassis behind this z]
  const R = { A: [], B: [], base: [], up: [], cr: [] };
  for (const g0 of list) {
    if (g0.userData.grp) { R[g0.userData.grp].push(g0); continue; } const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position, n = P.count / 3, by = { A: [], B: [], base: [] };
    for (let i = 0; i < n; i++) { const z = (P.getZ(i * 3) + P.getZ(i * 3 + 1) + P.getZ(i * 3 + 2)) / 3; by[z > cut[0] ? 'A' : z < cut[1] ? 'B' : 'base'].push(i); }
    for (const k in by) { const l = by[k]; if (!l.length) continue; if (l.length === n) { R[k].push(g); break; }
      const o = new THREE.BufferGeometry(); for (const a in g.attributes) { const s = g.attributes[a], w = s.itemSize * 3, q = new s.array.constructor(l.length * w); l.forEach((t, j) => q.set(s.array.subarray(t * w, t * w + w), j * w)); o.setAttribute(a, new THREE.BufferAttribute(q, s.itemSize, s.normalized)); } R[k].push(o); }
  }
  return R;
}
// armour, modules and men go with the part they are in (cut: model units)
export function splitProf(prof, cut) {
  const of = z => z > cut[0] ? 'chA' : z < cut[1] ? 'chB' : 'turret', out = [];
  for (const p of prof.plates) {
    if (p.part !== 'hull') { out.push(p); continue; }
    if (p.tris) { const T = p.tris, n = T.names.length, by = { chA: [], hull: [], chB: [] }; if (p.id === 'casemate') { p.part = 'turret'; out.push(p); continue; }
      for (let i = 0; i < n; i++) { const z = (T.P[i * 9 + 2] + T.P[i * 9 + 5] + T.P[i * 9 + 8]) / 3, k = of(z); by[k === 'turret' ? 'hull' : k].push(i); }
      for (const part in by) { const l = by[part]; if (!l.length) continue; const b = new THREE.Box3(), P = new Float32Array(l.length * 9), N = new Float32Array(l.length * 3), t = {}; l.forEach((i, j) => { P.set(T.P.subarray(i * 9, i * 9 + 9), j * 9); N.set(T.N.subarray(i * 3, i * 3 + 3), j * 3); t['p' + j] = p.t['p' + i]; for (let q = 0; q < 3; q++) b.expandByPoint(V(P[j * 9 + q * 3], P[j * 9 + q * 3 + 1], P[j * 9 + q * 3 + 2])); });
        out.push({ ...p, id: part === 'hull' ? p.id : p.id + part, part, tris: { P, N, names: l.map(i => T.names[i]), back: l.map(i => T.back[i]), keys: l.map(i => T.keys[i]) }, t, min: b.min.toArray().map(v => v - 0.02), max: b.max.toArray().map(v => v + 0.02) }); } continue; }
    if (p.min && p.max[2] > cut[0] && p.min[2] < cut[1]) { out.push({ ...p, part: 'chA', min: [p.min[0], p.min[1], cut[0]] }, { ...p, part: 'chB', max: [p.max[0], p.max[1], cut[1]] }); continue; } // (a track's box: one for each chassis)
    p.part = p.min ? of((p.min[2] + p.max[2]) / 2) : 'turret'; out.push(p);
  }
  prof.plates = out; for (const [id, x, z] of [['driver', 0.6, 0], ['gunner', -0.6, 0], ['loader', -0.6, 1]]) { const m = prof.modules.find(v => v.id === id), E = prof.emplace, c = E.mid[z] + E.hatch[1]; if (m) { m.part = z ? 'chB' : 'chA'; m.min = [x - 0.3, 0.72, c - 0.35].map(v => v * K); m.max = [x + 0.3, 1.86, c + 0.35].map(v => v * K); } } // (their seats under the hatches)
  // the engines at the back of the chassis, the gearbox at the front, the fuel in the rear one; the commander where he stands on the gun
  for (const [id, z, dz] of [['engine', 0, -1.7], ['trans', 0, 2.75], ['fuelL', 1, -1.7], ['fuelR', 1, -1.7]]) { const m = prof.modules.find(v => v.id === id); if (m) { const d = (prof.emplace.mid[z] + dz) * K - (m.min[2] + m.max[2]) / 2; m.part = z ? 'chB' : 'chA'; m.min[2] += d; m.max[2] += d; } }
  { const m = prof.modules.find(v => v.id === 'commander'), c = prof.crewAt.commander; if (m && c) { const [x, y, z] = c.p; m.part = 'turret'; m.min = [x - 0.27, y + 0.1, z - 0.28].map(v => v * K); m.max = [x + 0.27, y + 1.3, z + 0.28].map(v => v * K); } }
  for (const m of prof.modules) if (m.part === 'hull') m.part = of((m.min[2] + m.max[2]) / 2); for (const id in prof.crewAt) { const c = prof.crewAt[id]; if (c.part === 'hull') c.part = of(c.p[2] * K); }
}

// ---- the way of the front chassis from its place under the barrel, metres from there; the rear one's is the same turned by 180 degrees.
// Out ahead in a curve to the left, then back in a curve to the right, down beside the gun. -> [x, z, heading, metres driven (backwards: less)]
const Q = Math.SQRT1_2, bez = (a, b, c, d, t) => { const s = 1 - t; return [s * s * s * a[0] + 3 * s * s * t * b[0] + 3 * s * t * t * c[0] + t * t * t * d[0], s * s * s * a[1] + 3 * s * s * t * b[1] + 3 * s * t * t * c[1] + t * t * t * d[1]]; };
const PATHS = new Map();
function pathOf(zc) { // zc: how far ahead of the gun's middle it starts
  const key = zc.toFixed(3); let L = PATHS.get(key); if (L) return L; const M = [3.4, 7.6], F = [-SIDE, STAND - zc], n = 60, leg = (p, back) => { const o = []; let d = 0; for (let i = 0; i <= n; i++) { const a = bez(...p, i / n), e = 1e-3, t = Math.min(1 - e, Math.max(e, i / n)), b = bez(...p, t - e), c = bez(...p, t + e), k = back ? -1 : 1; if (i) d += Math.hypot(a[0] - o[i - 1][0], a[1] - o[i - 1][1]); o.push([a[0], a[1], Math.atan2((c[0] - b[0]) * k, (c[1] - b[1]) * k), d]); } return o; };
  const a = leg([[0, 0], [0, 4], [M[0] - 2.4 * Q, M[1] - 2.4 * Q], M]), b = leg([M, [M[0] - 5.5 * Q, M[1] - 5.5 * Q], [F[0], F[1] + 8.5], F], true); L = { a, b, A: a[n][3], B: b[n][3] }; PATHS.set(key, L); return L;
}
const on = (l, d) => { let i = 1; while (i < l.length - 1 && l[i][3] < d) i++; const p = l[i - 1], q = l[i], f = Math.min(1, Math.max(0, (d - p[3]) / Math.max(1e-6, q[3] - p[3]))); return p.map((v, j) => v + (q[j] - v) * f); };
export function wayAt(zc, w) { const P = pathOf(zc), s = P.A / (P.A + P.B * 0.8); if (w <= s) { const d = P.A * sm(w / s), q = on(P.a, d); return [q[0], q[1], q[2], d]; } const d = P.B * sm((w - s) / (1 - s)), q = on(P.b, d); return [q[0], q[1], q[2], P.A - d]; }
export const phase = u0 => { const u = mv(u0); return { jack: ph(u, 0, 0.05), lift: 0.1 * ph(u, 0.04, 0.09), elev: ph(u, 0.07, 0.17), way: Math.min(1, Math.max(0, (u - 0.17) / 0.76)), swing: ph(u, 0.4, 0.56), reach: ph(u, 0.52, 0.64), down: ph(u, 0.58, 0.76), foot: ph(u, 0.72, 0.82) }; };

// ---- on the road: both chassis turn under the gun, which is the bridge between them: the front one into the bend, the rear one out of it. t.steerAng:
// how far (rad, + to the right; sent to the other players too). It does not turn on the spot: it needs room, forwards or backwards
export const BEND = 0.31; const SLIDE = [0.2, -0.26]; // 18 degrees; how far a chassis moves outwards on its turntable meanwhile, clear of the carriage (m)
export function bendStep(t, steer, B, dt) {
  const a0 = t.steerAng || 0, v = (t.vL + t.vR) / 2, want = t.deploy > 0 || t.down ? 0 : steer * BEND / (1 + (v / 9) ** 2), a = t.steerAng = a0 + THREE.MathUtils.clamp(want - a0, -0.28 * dt, 0.28 * dt), yr = v * Math.tan(a) / ((t.M.emplace.mid[0] - t.M.emplace.mid[1]) / 2);
  t.vL = v + yr * B / 2; t.vR = v - yr * B / 2;
}

// ---- the tank
export function setupEmplace(t, model, mk) {
  const E = t.M.emplace; if (!E || !model.parts.chA) return; const S = t.sp = { ch: [], arms: [], jacks: [], off: 0, E, gy: [0, 0, 0, 0] };
  for (const [key, e] of [['chA', 1], ['chB', -1]]) { const g = new THREE.Group(); g.userData.still = true; t.body.add(g); mk(key, g); S.ch.push({ key, e, g, zc: E.mid[e > 0 ? 0 : 1], x: 0, z: 0, yaw: 0, d: 0, vL: 0, vR: 0, b: 0, y: 0, p: 0, r: 0 }); }
  { const g = S.cr = new THREE.Group(); g.userData.still = true; S.ch[0].g.add(g); mk('cr', g); }
  for (const [x, y, z] of E.arms) { const g = new THREE.Group(), i = new THREE.Group(), f = new THREE.Group(); for (const q of [g, i, f]) q.userData.still = true; g.position.set(x, y, z).multiplyScalar(K); t.body.add(g); mk('og', g); g.add(i); mk('ogi', i); i.add(f); f.position.x = E.tip * K; mk('ogf', f); S.arms.push({ g, i, f, s: Math.sign(x), e: Math.sign(z - E.arms[0][2] + 1e-3 > 0 ? 1 : -1), x, y, z }); }
  for (const [x, z] of E.jacks) { const g = new THREE.Group(); g.userData.still = true; g.position.set(x, E.foot, z).multiplyScalar(K); t.body.add(g); mk('jk', g); S.jacks.push({ g, x, z }); }
  t.frames0 = { chA: S.ch[0].g, chB: S.ch[1].g };
}
// decks, ladders, lids and handwheels for the crew who come out (once the turret is there)
export function setupCrewGear(t, mk) {
  const S = t.sp, E = S.E, T = t.turretMesh; S.gw = []; S.lids = []; S.wheels = [];
  for (const s of [1, -1]) { const N = () => { const g = new THREE.Group(); g.userData.still = true; return g; }, g = N(), q = N(), l = N(), w = N(); g.position.set(s * 1.32, E.deck - 0.015, 0).multiplyScalar(K); T.add(g); mk(s > 0 ? 'gwL' : 'gwR', g); q.position.set(0, 0, E.gate + E.gateW / 2).multiplyScalar(K); g.add(q); mk('gt', q); l.position.set(-s * 0.02, -0.05, E.gate).multiplyScalar(K); g.add(l); mk('ld', l); w.position.set(s * E.wheel[0], E.wheel[1], E.wheel[2]).multiplyScalar(K); w.rotation.y = s > 0 ? 0 : Math.PI; const v = N(); w.add(v); T.add(w); mk('wl', v); S.gw.push({ s, g, q, l }); S.wheels.push(v);
    for (const c of S.ch) { const h = N(); h.position.set(s * (E.hatch[0] + 0.3), E.T, c.zc + E.hatch[1]).multiplyScalar(K); c.g.add(h); mk('hl', h); S.lids.push({ h, s, e: c.e }); } }
}
export const chassisOf = (t, z) => t.sp ? t.sp.ch[z > (t.sp.ch[0].zc + t.sp.ch[1].zc) / 2 * K ? 0 : 1] : null;
const _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _p = V(0, 0, 0), _e = new THREE.Euler();
// the ground under a point of the platform's own frame (metres), in that frame, as if the gun stood at its travelling height
function groundAt(t, x, z, inv, off) { _p.set(x * K, 0, z * K).applyMatrix4(t.body.matrixWorld); _p.y = t.game.world.groundAt(_p.x, _p.z, t.y + 1.5); return _p.applyMatrix4(inv).y / K + off; }
// before the frames are worked out (Tank.sync): how high the gun hangs
export function emplaceHeight(t) { const S = t.sp, f = phase(t.deploy); S.f = f; const low = S.low === undefined ? S.E.foot : S.low; t.hull.position.y = S.off = f.lift * (1 - f.down) - low * f.down; }
// after them: chassis, outriggers and jacks
export function emplacePose(t) {
  const S = t.sp, f = S.f, E = S.E, u = mv(t.deploy), body = t.body.matrixWorld, inv = _i.copy(body).invert(), off = S.off, dt = t.game.dtLast || 1 / 60;
  { const w = t.steerAng || 0; S.bend = t.puppet && S.bend !== undefined ? S.bend + Math.max(-0.4 * dt, Math.min(0.4 * dt, w - S.bend)) : w; }
  if (u > 0) { const c = E.jacks.map(([x, z]) => groundAt(t, x, z, inv, off)); S.low = Math.max(0.12, Math.min(0.75, E.foot - Math.max(...c))); S.gy = c; } // (the platform rests on the highest corner)
  for (const c of S.ch) {
    const [x, z, yaw, d] = u > 0 ? wayAt(Math.abs(c.zc), f.way) : [0, c.e * SLIDE[c.e > 0 ? 0 : 1] * sm(Math.abs(S.bend) / 0.13), -c.e * S.bend, 0], X = c.e * x, Z = c.zc + c.e * z, dy = yaw - c.yaw, dd = (d - c.d) * c.e; c.X = X; c.Z = Z;
    if (u < 1 && dt > 0) { const v = Math.max(-6, Math.min(6, dd / dt)), w = Math.max(-1.5, Math.min(1.5, dy / dt)) * t.M.trackX / K; c.vL = v - w; c.vR = v + w; } else c.vL = c.vR = 0; c.d = d; c.yaw = yaw;
    c.b = u > 0 ? sm(Math.abs(d) < 1e-6 && f.way < 0.5 ? 0 : f.way < 0.3 ? Math.abs(d) / 1.5 : 1) : 0; let y = -off, p = 0, r = 0;
    if (c.b > 0) { const s = Math.sin(yaw), q = Math.cos(yaw), at = (a, b) => groundAt(t, X + s * a + q * b, Z + q * a - s * b, inv, 0), F = [at(1.7, 1.3), at(1.7, -1.3)], G = [at(-1.7, 1.3), at(-1.7, -1.3)], a = (F[0] + F[1]) / 2, b = (G[0] + G[1]) / 2; y += ((a + b) / 2 + off) * c.b; p = -Math.atan((a - b) / 3.4) * c.b; r = Math.atan((F[0] + G[0] - F[1] - G[1]) / 2 / 2.6) * c.b; }
    c.y = y; c.p = p; c.r = r; const g = c.g; g.rotation.set(p, yaw, r, 'YXZ'); // about the middle of its tracks on the ground
    g.position.set(0, 0, -c.zc * K).applyEuler(g.rotation).add(_p.set(X * K, y * K, Z * K)); g.updateMatrix(); g.matrixWorld.multiplyMatrices(body, g.matrix);
    if (c.e > 0) { if (u > 0) { S.cr.quaternion.identity(); S.cr.position.set(0, 0, 0); } else { S.cr.quaternion.copy(g.quaternion).invert(); S.cr.position.copy(g.position).negate().applyQuaternion(S.cr.quaternion); } } // (the forks keep hold of the barrel: they stay in line with it while the chassis turns under them)
  }
  for (const a of S.arms) { const e = a.e, a0 = e * Math.PI / 2, a1 = a.s > 0 ? -e * E.fan : e * (Math.PI + E.fan), th = a0 + (a1 - a0) * f.swing; a.g.rotation.y = th; a.i.position.x = E.run * f.reach * K;
    let y = 0; if (f.foot > 0) { const l = E.tip + E.run * f.reach, gy = groundAt(t, a.x + Math.cos(th) * l, a.z - Math.sin(th) * l, inv, 0); y = Math.max(-0.75, Math.min(0.1, gy - (a.y - E.pad))) * f.foot; } a.f.position.y = y * K; }
  crewGear(t);
  for (const j of S.jacks) { const gy = u > 0 ? S.gy[S.jacks.indexOf(j)] - off : 0; j.g.position.y = (E.foot + (u > 0 ? Math.max(-0.95, Math.min(0, gy - E.foot)) * f.jack : 0)) * K; }
}
// ---- the crew: out of the four hatches, down beside the chassis, over to the gun and up its ladders: at each side one man to the shells, one to the
// handwheel. A man: { side, first: goes to the shells, id: whose health he has }. -> what each is doing, metres in the platform's frame
export const MEN = [{ e: 1, first: true, id: 'driver' }, { e: 1, first: false, id: 'gunner' }, { e: -1, first: true, id: 'loader' }, { e: -1, first: false, id: 'driver' }];
const _w = V(0, 0, 0), START = i => MEN[i].first ? 0.7 : 2.9;
export const menOut = (t, i) => !!t.sp && cs(t.deploy) > START(i) + 0.05;
const EDGE = 1.14, OFF = 2.12, FOOT = 2.25, walk = u => 0.45 * u + 0.55 * sm(u); // (m from a chassis' middle: where he turns at the roof's edge, where he stands beside it; from the gun's: the foot of its ladder)
// -> { p: his soles, yaw, there: at his post, act: the climb he is in (crewout.js): { k, u, at } }
export function manAt(t, i) {
  const S = t.sp, E = S.E, M = MEN[i], c = S.ch[M.e > 0 ? 0 : 1], m = -M.e, g = M.e, hx = (M.first ? 1 : -1) * g * E.hatch[0], hz = E.hatch[1], back = hz - 0.55, R = E.T, D = E.deck, H = CLIMB; // (m: his side of the gun, g: from the chassis towards it)
  const C = (x, y, z) => { _w.set(x, y, c.zc + z).multiplyScalar(K).applyMatrix4(c.g.matrix).divideScalar(K); return V(_w.x, _w.y, _w.z); }, inv = _i.copy(t.body.matrixWorld).invert(), G = (x, z) => V(x, groundAt(t, x, z, inv, 0), z), flat = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const edge = C(g * EDGE, R, back), L0 = C(g * OFF, R, back), L = G(L0.x, L0.z), foot = G(m * FOOT, E.gate), post = V(m * (M.first ? 1.72 : 1.66), D, M.first ? E.shell[2] : E.wheel[2]), top = V(m * (FOOT - 0.51), D, E.gate);
  const T = [H.hatch.time, M.first ? 0.75 : 1.5, H.side.time, 1.35, H.ladder.time, M.first ? 1.3 : 0.5]; let s = cs(t.deploy) - START(i), k = 0; while (k < 5 && s > T[k]) s -= T[k++]; const u = Math.min(1, Math.max(0, s / T[k])), go = t.down ? 0 : Math.PI, base = { m, first: M.first, id: M.id, on: k >= 4, there: k === 5 && u >= 1, act: null };
  // a climb: its frame stands at o, looks along yaw; h: his height there, hy: that of a hand-hold
  const climb = (name, o, yaw, h, hy = h) => { const x = Math.sin(yaw), z = Math.cos(yaw), at = (l, y, f, hand) => V(o.x + z * l + x * f, hand ? hy(y) : h(y), o.z - x * l + z * f), [f, y] = bodyAt(name, u); return { ...base, p: at(0, y, f), yaw, act: { k: name, u, at } }; };
  const stroll = (a, b, v = walk(u)) => ({ ...base, p: a.clone().lerp(b, v), yaw: (base.there ? -m * Math.PI / 2 : flat(a, b) + go), walk: !base.there });
  if (k === 0) { const o = C(hx, R, hz); return climb('hatch', o, flat(o, C(hx, R, back)), y => o.y + y); }
  if (k === 1) return stroll(C(hx, R, back), edge);
  if (k === 2) { const q = (edge.y - L.y) / 1.93; return climb('side', L, flat(L, edge), y => L.y + y * q); }
  if (k === 3) return stroll(L, foot);
  if (k === 4) return climb('ladder', foot, -m * Math.PI / 2, y => foot.y + y * (D - foot.y), () => D + 0.64);
  return stroll(top, post);
}
// where he really is: on the deck he goes round with the gun
export function manReal(t, i) { const o = manAt(t, i); if (!o.on || !t.turretYaw) return o; const z = t.M.turretPivot.z / K, s = Math.sin(t.turretYaw), q = Math.cos(t.turretYaw), x = o.p.x, w = o.p.z - z; o.p.x = q * x + s * w; o.p.z = z - s * x + q * w; o.yaw += t.turretYaw; return o; }
// chest and head of the men outside, for hits
export const manBoxes = t => { const L = []; MEN.forEach((M, i) => { if (!menOut(t, i)) return; const { p } = manReal(t, i); for (const [r, a, b] of [[0.23, 0.35, 1.45], [0.13, 1.45, 1.78]]) L.push({ id: M.id, part: 'hull', min: [(p.x - r) * K, (p.y + a) * K, (p.z - r) * K], max: [(p.x + r) * K, (p.y + b) * K, (p.z + r) * K] }); }); return L; };
// deck, gate, ladder, lids and handwheels
function crewGear(t) {
  const S = t.sp, s = cs(t.deploy), out = sm(s / 1.2), dn = sm((s - 1) / 0.8), gt = sm((s - 1.6) / 0.7);
  for (const w of S.gw) { w.g.position.x = w.s * (1.32 + 0.55 * out) * K; w.q.rotation.y = -w.s * 1.7 * gt; w.l.rotation.z = -w.s * Math.PI / 2 * (1 - dn); w.l.visible = out > 0.3; }
  for (const l of S.lids) { const g = l.e, first = l.s === g, u = sm((s - (first ? 0 : 2.1)) / 0.8); l.h.position.y = (S.E.T + 0.13 * Math.min(1, u * 4)) * K; l.h.rotation.y = (l.s > 0 ? 0 : Math.PI) + l.s * 1.75 * u; }
  S.wheels[0].rotation.x = t.gunElev * 34; S.wheels[1].rotation.x = t.turretYaw * 30;
}
// may the gun move now? What it is laid on while the chassis come and go; null: as the gunner wants
export const parkLay = t => t.sp && (t.deploy < 1 || !t.down) ? PARK * phase(t.deploy).elev : null;
export const isParked = t => Math.abs(t.turretYaw) < 0.012 && Math.abs(t.gunElev - PARK * phase(t.deploy).elev) < 0.03;
export function emplaceStep(t, dt) {
  const S = t.sp, want = t.down = t.spadeMan && t.alive, still = Math.abs(t.v) < 0.3 && !t.airborne, able = t.canDrive() && t.engineOn && !t.drowned;
  if (t.alive && able && (want ? still && Math.abs(t.steerAng || 0) < 0.01 || t.deploy > 0 : t.deploy > 0) && (t.deploy <= 0.02 || isParked(t) || want && t.deploy > 0.2)) { const was = mv(t.deploy), w0 = t.deploy; t.deploy = want ? Math.min(1, w0 + dt / UP) : Math.max(0, w0 - dt / DOWN); const now = mv(t.deploy);
    if (t.deploy !== w0) { if (now !== was) t.rpm = Math.max(t.rpm, 0.45); if (t.isPlayer && want && t.deploy >= 1) t.game.msg('Meriam siap menembak', 2); for (const [a, k] of [[0.05, 0.2], [0.56, 0.25], [0.76, 0.45]]) if ((was < a) !== (now < a)) { t.game.audio.sfx && t.game.audio.sfx('metal_fall', t.pos, { vol: k, rate: 0.7 }); if (t.isPlayer && a > 0.5) t.shake(0.25); } chassisWay(t); } }
  if (want || t.deploy > 0) { t.input.throttle = 0; t.input.steer = 0; t.input.brake = true; }
}
// where a chassis stands in the world: { x, z, f: forward }
export function chassisWorld(t, c) { const s = Math.sin(t.yaw), q = Math.cos(t.yaw), a = t.yaw + c.yaw; return { x: t.pos.x + q * c.X + s * c.Z, z: t.pos.z - s * c.X + q * c.Z, yaw: a, f: V(Math.sin(a), 0, Math.cos(a)) }; }
// what they drive over on their way: trees, fences, poles and cars, as any tank does
function chassisWay(t) {
  const w = t.game.world, out = t._spc || (t._spc = []); if (!w.tankContacts) return;
  for (const c of t.sp.ch) if (c.b > 0.5 && c.X !== undefined && Math.abs(c.vL) + Math.abs(c.vR) > 0.1) { const o = chassisWorld(t, c); for (const h of w.tankContacts(o, o.f, 3.4, 1.8, t.y - 1, t.y + 2.2, 2, 45000, out).slice()) { if (h.kind === 'tree') w.fellTree(h.obj, V(h.obj.x - o.x, 0, h.obj.z - o.z).normalize()); else if (h.kind === 'fence') w.breakFence(h.obj, o.f); else if (h.kind === 'pole') h.obj.knock(o.f); else if (h.kind === 'car') w.blowCar(h.obj, true); } }
  w.flush && w.flush();
}
// is there room? null, or why not
export function roomFor(t) {
  const w = t.game.world, S = t.sp, out = [], y0 = t.y; if (Math.abs(t.pitch) > 0.16 || Math.abs(t.roll) > 0.14) return 'Tanah terlalu miring untuk memasang meriam';
  for (const c of S.ch) for (let i = 1; i <= 16; i++) { const [x, z, yaw] = wayAt(Math.abs(c.zc), i / 16), o = chassisWorld(t, { X: c.e * x, Z: c.zc + c.e * z, yaw }), g = w.groundAt(o.x, o.z, y0 + 1.5);
    if (Math.abs(g - y0) > 2.2 || w.waterY !== undefined && g < w.waterY - 0.8) return 'Tanah terlalu miring untuk memasang meriam';
    if (w.tankContacts && w.tankContacts(o, o.f, 3.4, 1.8, g, g + 2.2, 0, 45000, out).some(h => !['tree', 'fence', 'pole', 'car'].includes(h.kind))) return 'Tempat terlalu sempit untuk memasang meriam';
    for (const q of t.game.tanks || []) if (q !== t && Math.hypot(q.pos.x - o.x, q.pos.z - o.z) < 5.2) return 'Ada kendaraan lain di dekat meriam'; }
  return null;
}
// circles for tanks that run into it: [x, z, r] in the world, only while the chassis are out
export function rowOf(t, S1) {
  if (!t.sp || t.deploy < 0.17) return null; const o = []; for (let z = -2.4; z <= 2.5; z += 1.2) o.push([t.pos.x + Math.sin(t.yaw) * z, t.pos.z + Math.cos(t.yaw) * z]); for (const c of t.sp.ch) { const q = chassisWorld(t, c); for (const z of [-1.7, 0, 1.7]) o.push([q.x + q.f.x * z, q.z + q.f.z * z]); } return o;
}
