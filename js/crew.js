// The crew as people: a soldier in field uniform for every post (assets/models/crew.glb, tools/build_crew.py), with a small
// skeleton that is posed here by where the hands are, so the same man drives, lays the gun, loads and looks out.
//  * those who can be seen from outside (the commander in his open hatch, the crew of open vehicles) are drawn on the tank and move:
//    CrewView. They can be hit there by a machine gun or a shell: crewBoxes
//  * everybody, inside too, in the garage's x-ray, the hit camera and the kill camera: crewInner
// A man's origin is the seat under his hips, or his soles when he stands; metres, z ahead, x to his left.
import * as THREE from 'three';

const K = 1 / 0.92, H = { sit: 0.97, stand: 1.82, load: 1.72 }; // height of the helmet over the origin
const SEATED = new Set(['driver', 'gunner', 'sit']);
const NEAR = 28, FAR = 260; // (m) the finer model up to here; nobody drawn beyond
let RIG = null; // { near, pack, far: geometries, bones, J: joints, par, inv }
const mats = {}, mat = (k, f) => mats[k] || (mats[k] = f()), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), D2R = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const skin = burnt => mat(burnt ? 'burnt' : 'field', () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, color: 0x5a5148 }); if (!burnt) m.color.setRGB(1.3, 1.24, 1.16); return m; });
const PAR = { spA: 'root', spB: 'spA', neck: 'spB', head: 'neck', ...Object.fromEntries(['.L', '.R'].flatMap(s => [['ua' + s, 'spB'], ['fa' + s, 'ua' + s], ['ha' + s, 'fa' + s], ['th' + s, 'root'], ['sh' + s, 'th' + s], ['ft' + s, 'sh' + s]])) };

export function setCrewModels(gltf) {
  const x = gltf.scene.userData, G = {}; gltf.scene.traverse(o => { if (!o.isMesh) return; const g = new THREE.BufferGeometry(), A = o.geometry.attributes;
    g.setAttribute('position', A.position); g.setAttribute('normal', A.normal); const f = new Float32Array(A.color.count * 3); for (let i = 0; i < A.color.count; i++) { f[i * 3] = A.color.getX(i); f[i * 3 + 1] = A.color.getY(i); f[i * 3 + 2] = A.color.getZ(i); } g.setAttribute('color', new THREE.BufferAttribute(f, 3)); g.setAttribute('skinIndex', A.skinIndex); g.setAttribute('skinWeight', A.skinWeight); g.setIndex(o.geometry.index); G[o.name] = g; });
  setRig(x, G);
}
export function setRig(x, G) {
  if (!x || !x.joints || !G.near) return; const J = Object.fromEntries(Object.entries(x.joints).map(([k, v]) => [k, V(...v)]));
  const body = G.near.clone(); body.setDrawRange(0, x.body); // (without the pack on his back)
  RIG = { near: body, pack: G.near, far: G.far, bones: x.bones, J, inv: x.bones.map(b => new THREE.Matrix4().makeTranslation(-J[b].x, -J[b].y, -J[b].z)) };
}
export const crewReady = () => !!RIG;

// ---------------------------------------------------------------- poses. Hands: h = place of the wrist, p = where the elbow points, d = direction of
// the hand, n = way the palm faces, for the left; the right hand's are mirrored. rel: the hands hang from the shoulders
const pose = (o, both) => { const P = { lean: 0, side: 0, tw: 0, neck: [0, 0, 0], head: [0, 0, 0], rel: 0, by: 0, dy: 0, ...o }; for (const c of ['k', 'a', 't']) for (const s of ['L', 'R']) P[c + s] ||= o[c] || { k: [0.1, -1, 0.06], a: [0.02, -1, -0.04], t: [0.12, -0.25, 1] }[c]; for (const c of ['h', 'p', 'd', 'n']) for (const s of ['L', 'R']) P[c + s] ||= o[c]; for (const c of 'katpdnh') delete P[c]; return P; };
const RIMP = [1, -0.55, -0.7], KNEE = { k: [0.30, 0, 1], a: [0, -1, 0.1] };
export const POSES = {
  driver: pose({ lean: -4, neck: [8, 0, 0], k: [0.24, 0.10, 1], a: [0, -0.62, 0.78], t: [0.1, 0.45, 1], h: [0.16, 1.15, 0.40], p: [0.9, -0.8, -0.2], d: [-0.15, 0.35, 1], n: [-1, -0.3, 0] }),
  gunner: pose({ lean: 13, neck: [-4, 0, 0], head: [-4, 0, 0], ...KNEE, hL: [0.135, 1.142, 0.47], hR: [0.11, 1.262, 0.46], p: [1, -0.7, -0.3], dL: [-0.5, -0.1, 1], dR: [-0.35, 0.2, 1], nL: [-0.4, -1, 0], nR: [-1, -0.1, 0] }),
  commander: pose({ lean: 5, hL: [0.255, 1.207, 0.30], hR: [0.245, 1.217, 0.31], p: RIMP, dL: [-0.35, -0.12, 1], dR: [-0.5, -0.1, 1], n: [0, -1, 0.05] }),
  bino: pose({ lean: 3, neck: [2, 0, 0], h: [0.075, 1.585, 0.20], p: [1, -1.1, 0.25], d: [-0.16, 0.9, 0.42], n: [-1, 0, 0] }),
  duck: pose({ lean: 24, neck: [18, 0, 0], head: [10, 0, 0], k: [0.2, -0.86, 0.5], a: [0.02, -0.9, -0.44], hL: [0.24, 1.30, 0.34], hR: [0.24, 1.30, 0.34], p: RIMP, d: [-0.4, 0, 1], n: [0, -1, 0] }),
  mg: pose({ lean: 6, neck: [4, 0, 0], h: [0.075, 1.215, 0.30], p: [1, -0.8, -0.35], d: [-0.05, 0.25, 1], n: [-1, -0.1, 0], kL: [0.12, -1, 0.2], kR: [0.16, -1, -0.12], aL: [0.02, -1, -0.12] }),
  stand: pose({ lean: 3, h: [0.25, 0.93, 0.13], p: [0.5, -0.1, -1], d: [-0.05, -1, 0.25], n: [-1, 0, 0] }),
  loader: pose({ lean: 8, neck: [10, 0, 0], k: [0.2, -0.95, 0.3], a: [0.02, -0.95, -0.26], t: [0.25, -0.2, 1], hL: [0.095, 1.152, 0.33], hR: [0.23, 1.082, 0.24], pL: [1, -0.8, -0.4], pR: [1, -0.4, -0.9], dL: [-1, 0.15, 0.35], dR: [-0.7, 0.05, 0.8], nL: [0, 1, -0.35], nR: [0, 1, -0.2] }),
  grab: pose({ lean: 46, neck: [-6, 0, 0], k: [0.25, -0.8, 0.62], a: [0.02, -0.85, -0.5], t: [0.25, -0.2, 1], hL: [0.10, 0.80, 0.56], hR: [0.20, 0.74, 0.50], p: [1, -0.1, -0.3], dL: [-1, -0.2, 0.4], dR: [-0.8, -0.2, 0.6], n: [0, 1, -0.2] }),
  ram: pose({ lean: 25, neck: [-6, 0, 0], kL: [0.12, -0.9, 0.5], kR: [0.14, -1, -0.22], aL: [0.02, -0.98, -0.2], aR: [0.02, -0.9, -0.42], hL: [0.10, 1.20, 0.60], hR: [0.10, 1.16, 0.50], p: [1, -0.8, -0.2], d: [-0.2, 0.25, 1], n: [-0.4, 0.6, 0.5] }),
  sit: pose({ lean: 3, ...KNEE, h: [0.15, 1.017, 0.33], p: [1, -0.4, -0.7], d: [-0.25, -0.15, 1], n: [0, -1, 0] }),
  deadstand: pose({ lean: 52, side: 14, neck: [22, 0, 0], head: [18, 0, 10], k: [0.12, -1, 0.28], a: [0.02, -1, -0.3], rel: 1, hL: [0.09, -0.50, 0.16], hR: [0.07, -0.46, 0.24], p: [1, 0.1, -0.6], d: [-0.1, -1, 0.3], n: [-0.2, 0, -1], dy: -0.1 }),
  deadsit: pose({ lean: 24, side: -12, tw: 8, neck: [26, 0, 0], head: [16, 0, -14], k: [0.42, 0, 1], a: [0.1, -1, 0.2], rel: 1, h: [0.035, -0.53, 0.05], p: [1, 0, -0.7], d: [0, -1, 0.2], n: [-1, 0, 0.1] }),
};
export function mix(A, B, u) { if (u <= 0) return A; if (u >= 1) return B; const P = {}; for (const k in A) { const a = A[k], b = B[k]; P[k] = typeof a === 'number' ? a + (b - a) * u : a.map((v, i) => v + (b[i] - v) * u); } if (A.rel !== B.rel) P.mixRel = [A, B, u]; return P; }

const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), q0 = Q(), q1 = Q(), v0 = V(), v1 = V(), v2 = V(), v3 = V(), v4 = V();
const spin = (q, ax, deg) => q.premultiply(q0.setFromAxisAngle(ax, deg * D2R));
export class Man {
  // seat: his origin is the seat (else the soles); pack: with the roll and bags on his back
  constructor(seat, material, pack = false) {
    const R = RIG; this.seat = seat; this.B = {}; this.W = {}; this.P = {}; const bones = R.bones.map(n => { const b = new THREE.Bone(); b.name = n; this.B[n] = b; this.W[n] = Q(); this.P[n] = V(); return b; });
    this.geo = pack ? R.pack : R.near; const m = this.m = new THREE.SkinnedMesh(this.geo, material); for (const n of R.bones) { const p = PAR[n]; if (p) { this.B[p].add(this.B[n]); this.B[n].position.copy(R.J[n]).sub(R.J[p]); } else { m.add(this.B[n]); this.B[n].position.copy(R.J[n]); } }
    this.sk = new THREE.Skeleton(bones, R.inv); m.bind(this.sk, new THREE.Matrix4()); m.boundingSphere = new THREE.Sphere(V(0, seat ? 0.35 : 0.9, 0.1), 1.25); m.raycast = () => {}; m.userData.man = this; this.hands = [V(), V()];
  }
  // where a joint stands, from its parent's place and turn
  joint(n) { const p = PAR[n]; return this.P[n].copy(this.B[n].position).applyQuaternion(this.W[p]).add(this.P[p]); }
  turnTo(n, tip, dir) { // the bone from n to `tip` (rest places) points along dir, turned as little as possible from its parent
    const J = RIG.J, w = this.W[n].copy(this.W[PAR[n]]); v0.copy(J[tip]).sub(J[n]).normalize().applyQuaternion(w); return w.premultiply(q0.setFromUnitVectors(v0, v1.copy(dir).normalize()));
  }
  set(P, look = null) {
    const J = RIG.J, W = this.W, S = this.P, B = this.B, k = [1, -1]; S.root.copy(J.root); W.root.identity();
    let q = W.spA.identity(); spin(q, X, P.lean / 2); spin(q, Z, P.side / 2); spin(q, Y, P.tw / 2); this.joint('spA'); q = W.spB.copy(W.spA); spin(q, X, P.lean / 2); spin(q, Z, P.side / 2); spin(q, Y, P.tw / 2); this.joint('spB');
    for (const n of ['neck', 'head']) { this.joint(n); q = W[n].copy(W[PAR[n]]); const a = P[n]; spin(q, Z, a[2]); spin(q, X, a[0] + (look ? look[1] / 2 : 0)); spin(q, Y, a[1] + (look ? look[0] / 2 : 0)); }
    let low = 9;
    for (let i = 0; i < 2; i++) { const s = i ? '.R' : '.L', c = i ? 'R' : 'L', m = k[i]; this.joint('th' + s); const a = P['k' + c], b = P['a' + c], t = P['t' + c];
      this.turnTo('th' + s, 'sh' + s, v2.set(a[0] * m, a[1], a[2])); this.joint('sh' + s); this.turnTo('sh' + s, 'ft' + s, v2.set(b[0] * m, b[1], b[2])); low = Math.min(low, this.joint('ft' + s).y); this.turnTo('ft' + s, 'toe' + s, v2.set(t[0] * m, t[1], t[2]));
      // the arm: two bones to the wrist's place, the elbow towards the pole
      const u = 'ua' + s, f = 'fa' + s, h = 'ha' + s, o = this.joint(u), T = v4; if (P.mixRel) { const [A, C, w] = P.mixRel, g = (R0, z) => { const e = R0['h' + c]; z.set(e[0] * m, e[1], e[2]); return R0.rel ? z.add(o) : z; }; g(A, T).lerp(g(C, v3), w); } else { const e = P['h' + c]; T.set(e[0] * m, e[1], e[2]); if (P.rel) T.add(o); }
      const l1 = B[f].position.length(), l2 = B[h].position.length(); T.sub(o); const d = clamp(T.length(), 0.08, (l1 + l2) * 0.995); T.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pl = P['p' + c];
      v2.set(pl[0] * m, pl[1], pl[2]); v2.addScaledVector(T, -v2.dot(T)).normalize().multiplyScalar(y).addScaledVector(T, x); this.turnTo(u, f, v2); this.joint(f); v2.copy(T).multiplyScalar(d).add(o).sub(S[f]); this.turnTo(f, h, v2); this.joint(h);
      const dd = P['d' + c], nn = P['n' + c], w = this.turnTo(h, 'fin' + s, v2.set(dd[0] * m, dd[1], dd[2])); v2.normalize(); v3.copy(J['side' + s]).sub(J[h]).applyQuaternion(w); const n0 = v0.crossVectors(v3, v2).multiplyScalar(m); n0.addScaledVector(v2, -n0.dot(v2)); const n1 = v1.set(nn[0] * m, nn[1], nn[2]); n1.addScaledVector(v2, -n1.dot(v2)); w.premultiply(q0.setFromAxisAngle(v2, Math.atan2(v3.crossVectors(n0, n1).dot(v2), n0.dot(n1))));
      this.hands[i].copy(J['fin' + s]).sub(J[h]).applyQuaternion(w).add(S[h]); }
    const dy = this.dy = (this.seat ? 0.115 - J.root.y : J['ft.L'].y - low) + P.dy; B.root.position.y = J.root.y + dy; this.hands[0].y += dy; this.hands[1].y += dy;
    for (const n of RIG.bones) { const p = PAR[n]; if (p) B[n].quaternion.copy(q1.copy(W[p]).invert()).multiply(W[n]); }
  }
  dispose() { this.sk.dispose(); }
}
// ---------------------------------------------------------------- where everybody is: [{ id, pose, part, p (model units), yaw, s, out, y0, br }]. A vehicle may
// say it itself (prof.crewAt, metres); the others are fitted into their stations' boxes
export function crewSpots(M) {
  if (M._crewSpots) return M._crewSpots;
  const L = [], at = M.crewAt || {}, floor = Math.min(...M.modules.filter(m => m.part === 'hull' && m.id !== 'loader').map(m => m.min[1]), 9);
  for (const m of M.modules) {
    if (!m.crew) continue; const q = at[m.id];
    if (q) { L.push({ id: m.id, pose: q.pose, part: q.part || m.part, p: q.p.map(v => v * K), yaw: q.yaw || 0, s: q.s || 1, out: q.out !== false, y0: (q.y0 !== undefined ? q.y0 : q.p[1] - (SEATED.has(q.pose) ? 0.1 : 0)) * K, grip: q.grip }); continue; }
    const h = (m.max[1] - m.min[1]) / K, x = (m.min[0] + m.max[0]) / 2, z = (m.min[2] + m.max[2]) / 2;
    let ps = m.id === 'driver' ? 'driver' : m.id === 'gunner' ? 'gunner' : m.id === 'loader' ? 'loader' : 'sit', s, y;
    if (ps === 'loader') { const room = (m.max[1] - (m.part === 'hull' ? m.min[1] : Math.min(floor, m.min[1]))) / K; if (room < 1.25) ps = 'sit'; else { s = clamp(room / 1.76, 0.72, 1); y = m.max[1] - 0.03 - H.load * s * K; } }
    if (ps !== 'loader') { s = clamp(h / (ps === 'driver' ? 1.22 : 1.05), 0.74, 1); y = m.max[1] - 0.02 - H.sit * s * K; }
    L.push({ id: m.id, pose: ps, part: m.part, p: [x, y, ps === 'driver' ? m.min[2] + 0.3 * K : z - 0.1], yaw: 0, s, out: false });
  }
  return M._crewSpots = L;
}
const deadPose = q => q.pose === 'commander' || q.pose === 'mg' ? POSES.deadstand : POSES.deadsit;
// a loader who falls sits on the floor
function settle(o, q, k) { o.position.set(...q.p); if (q.pose === 'loader') o.position.y -= 0.72 * q.s * K * k; o.scale.setScalar(K * q.s); }
const man = (q, material) => { const o = new Man(SEATED.has(q.pose), material, q.pose === 'commander'); settle(o.m, q, 0); o.m.rotation.y = q.yaw; o.m.userData.spot = q; return o; };

// ---------------------------------------------------------------- the x-ray pictures
let LIT = null;
function litGeo() { // the light painted in, for the unlit pictures
  if (LIT) return LIT; const g = LIT = RIG.near.clone(), N = g.attributes.normal, C = g.attributes.color; g.setDrawRange(0, RIG.near.drawRange.count);
  for (let i = 0; i < N.count; i++) { const l = 0.62 + 0.75 * Math.max(0, N.getX(i) * 0.35 + N.getY(i) * 0.75 + N.getZ(i) * 0.55) + 0.2 * Math.max(0, -N.getZ(i)); C.setXYZ(i, C.getX(i) * l, C.getY(i) * l, C.getZ(i) * l); }
  return g;
}
const XCOL = { crew: [2.1, 2.1, 2.1], dmg: [3.2, 2.1, 0.7], dead: [4.2, 0.5, 0.35] };
const crewXray = k => mat('x' + k, () => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.color.setRGB(...XCOL[k]); return m; });
// one man in his part's frame. k: crew | dmg | dead; solid: lit material (the garage)
export function crewInner(M, id, k, solid = false) {
  if (!RIG) return null; const q = crewSpots(M).find(v => v.id === id); if (!q) return null;
  const o = man(q, solid ? skin(false) : crewXray(k)); if (!solid) o.m.geometry = litGeo(); o.m.renderOrder = 3; o.m.userData.shared = true; o.set(POSES[q.pose]); if (k === 'dead') crewFall(o.m, 1); return o.m;
}
export function crewState(m, k) { m.material = crewXray(k); }
export function crewFall(m, u) { const q = m.userData.spot; u = ease(u); m.userData.man.set(mix(POSES[q.pose], deadPose(q), u)); settle(m, q, u); } // u 0..1: collapsing
export const crewWarm = () => RIG ? ['crew', 'dmg', 'dead'].map(k => { const o = new Man(true, crewXray(k)); o.set(POSES.sit); return o.m; }) : [];

// ---------------------------------------------------------------- the men who can be seen on a tank in the field
let BINO = null, ROUND = null;
const binoMesh = () => { if (!BINO) { const c = (r0, r1, l, x, z) => { const g = new THREE.CylinderGeometry(r1, r0, l, 10); g.rotateX(Math.PI / 2); g.translate(x, 0, z); return g; }, L = [c(0.019, 0.026, 0.1, 0.034, 0.05), c(0.019, 0.026, 0.1, -0.034, 0.05), c(0.014, 0.014, 0.05, 0.032, -0.02), c(0.014, 0.014, 0.05, -0.032, -0.02), c(0.01, 0.01, 0.07, 0, 0.03)]; BINO = join(L); } return new THREE.Mesh(BINO, mat('bino', () => new THREE.MeshStandardMaterial({ color: 0x15160f, roughness: 0.6 }))); };
const roundMesh = () => { if (!ROUND) { ROUND = new THREE.LatheGeometry([[0.001, -1.9], [0.5, -1.9], [0.5, 0.6], [0.44, 1.2], [0.3, 1.75], [0.08, 2.15], [0.001, 2.18]].map(([a, b]) => new THREE.Vector2(a, b)), 14); } return new THREE.Mesh(ROUND, mat('round', () => new THREE.MeshStandardMaterial({ color: 0x4d5138, roughness: 0.55, metalness: 0.35 }))); };
const join = L => { const n = L.reduce((a, g) => a + g.toNonIndexed().attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0; for (const g0 of L) { const g = g0.toNonIndexed(); P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g; };
const LOOKS = { commander: 75, mg: 60, gunner: 55, driver: 55, loader: 70, sit: 75 }; // how far a head turns (degrees)
export class CrewView {
  constructor(tank) {
    this.t = tank; this.list = []; this.fire = -99; this.now = 0; this.look = 0; this.foe = null; if (!RIG) return;
    for (const q of crewSpots(tank.M)) { if (!q.out || !tank.frames[q.part]) continue; const o = man(q, skin(false)), m = o.m; m.castShadow = m.receiveShadow = true; m.userData.crew = true; o.set(POSES[q.pose]); tank.frames[q.part].add(m);
      const c = { q, o, m, down: 0, yaw: 0, pit: 0, by: 0, bino: 0, turn: 0, ph: 0, seen: 0, n: 0 };
      if (q.pose === 'commander') { const b = c.glass = binoMesh(), e = RIG.J.head; b.position.set(0, 1.664 - e.y, 0.205 - e.z); b.visible = false; b.raycast = () => {}; b.userData.crew = true; o.B.head.add(b); }
      if (q.pose === 'loader') { const b = c.round = roundMesh(), d = clamp(tank.M.hbr ? tank.M.hbr.cal : 0.12, 0.09, 0.21); b.scale.setScalar(d); b.visible = false; b.raycast = () => {}; b.userData.crew = true; m.add(b); }
      this.list.push(c); }
  }
  fired() { this.fire = this.now; } // the gun went off
  dispose() { for (const c of this.list) c.o.dispose(); }
  // the nearest enemy who is known: on the map for the player's side, within sight for the others
  target() {
    const T = this.t, g = T.game, L = g.tanks; if (!L || !g.running) return null; const P = g.player, ours = !P || T.team === P.team; let best = null, bd = ours ? 1500 : 400;
    for (const e of L) { if (e === T || !e.alive || e.team === T.team || e.netHidden || (ours && P && g.spotted && !g.spotted.has(e))) continue; const d = Math.hypot(e.pos.x - T.pos.x, e.pos.z - T.pos.z); if (d < bd) { bd = d; best = e; } } return best;
  }
  update() {
    const T = this.t, g = T.game, L = this.list; if (!L.length) return;
    const real = g.running ? g.clock || 0 : performance.now() / 1000, dt = clamp(real - (this.real ?? real), 0, 0.1); this.real = real; this.now += dt;
    const inside = T.isPlayer && g.running && (g.view === 'gunner' || g.view === 'driver' || g.view === 'commander' || g.view === 'loader'), d = g.running && g.camera ? Math.hypot(g.camera.position.x - T.pos.x, g.camera.position.z - T.pos.z) * (g.camera.fov ? g.camera.fov / 60 : 1) : 0, far = d > NEAR;
    for (const c of L) c.m.visible = !inside && d < FAR && !T.catastrophic; if (inside || d >= FAR || T.catastrophic) return;
    this.acc = (this.acc || 0) + dt; this.n = (this.n || 0) + 1; if (this.n > 2 && far && this.acc < (d > 80 ? 0.25 : 0.07)) return; const h = this.acc; this.acc = 0; // far away: fewer steps
    if ((this.look -= h) <= 0) { this.look = 0.35; this.foe = this.target(); }
    // how fast the gun and the hull are being turned (from their angles, so other players' tanks show it too)
    const r = (a, k) => { const v = this[k] === undefined || h <= 0 ? 0 : wrap(a - this[k]) / h; this[k] = a; return clamp(v, -2, 2); }, tv = r(T.turretYaw || 0, '_ty'), ev = r(T.gunElev || 0, '_el'), yv = r(T.yaw, '_yw');
    const now = this.now, since = now - this.fire, jolt = since < 0.5 ? Math.exp(-since * 7) * Math.sin(Math.min(1, since * 14) * Math.PI / 2) : 0, id = T.id * 1.7;
    for (const c of L) this.step(c, h, { T, far, tv, ev, yv, now, since, jolt, id });
  }
  step(c, h, s) {
    const { q, o, m } = c, { T, now, since, jolt } = s, M = T.modules[q.id], dead = !M || M.hp <= 0 || !T.alive, mv = (a, b, v) => a + clamp(b - a, -v * h, v * h), first = !c.n++;
    m.geometry = s.far ? RIG.far : o.geo; const mt = skin(!T.alive); if (m.material !== mt) m.material = mt;
    if (dead) { if (c.down >= 1) return; c.down = first ? 1 : Math.min(1, c.down + h / 0.55); if (c.glass) c.glass.visible = false; if (c.round) c.round.visible = false; const u = ease(c.down); o.set(mix(c.P || POSES[q.pose], deadPose(q), u)); settle(m, q, u); return; }
    if (c.down) { c.down = 0; settle(m, q, 0); }
    // where the enemy is, seen from his place
    let yaw = 26 * Math.sin(now * 0.31 + s.id + c.q.p[0] * 3) + 9 * Math.sin(now * 0.83 + s.id), pit = 2, foe = this.foe && this.foe.alive ? this.foe : null, dist = 0;
    const base = T.yaw + (q.part === 'hull' ? 0 : T.turretYaw || 0) + q.yaw; let brg = 0;
    if (foe) { const dx = foe.pos.x - T.pos.x, dz = foe.pos.z - T.pos.z; dist = Math.hypot(dx, dz); brg = wrap(Math.atan2(dx, dz) - base); pit = clamp(-Math.atan2((foe.y || 0) + 1.2 - ((T.y || 0) + 2.4), dist) / D2R, -30, 25); c.seen += h; } else c.seen = 0;
    let P = POSES[q.pose], by = 0;
    if (q.pose === 'commander') { // turns in his hatch to the enemy; further away he takes the glasses
      by = foe ? brg : 0.35 * Math.sin(now * 0.17 + s.id); c.by += wrap(clamp(wrap(by - c.by), -1.5 * h, 1.5 * h)); by = c.by;
      c.bino = mv(c.bino, foe && dist > 70 && since > 1.5 && c.seen > 0.8 && now % 13 < 9 && Math.abs(wrap(brg - c.by)) < 0.5 ? 1 : 0, 2.4); P = mix(P, POSES.bino, ease(c.bino)); c.glass.visible = c.bino > 0.75 && !s.far; if (jolt > 0.02) P = mix(P, POSES.duck, Math.min(1, jolt * 1.1));
    } else if (q.pose === 'gunner') { // both handwheels go round with the gun; he keeps to his sight while laying
      c.ph += s.ev * h * 26; c.turn += s.tv * h * 16; const a = c.ph + 1.2, b = c.turn, w = Math.abs(s.tv) + Math.abs(s.ev) > 0.004; c.busy = mv(c.busy || 0, w || since < 1 ? 1 : 0, 2.5);
      P = { ...P, hR: [P.hR[0], P.hR[1] + 0.075 * Math.sin(a), P.hR[2] + 0.075 * Math.cos(a) - 0.12 * jolt], hL: [P.hL[0] + 0.07 * Math.sin(b), P.hL[1], P.hL[2] + 0.07 * Math.cos(b)], lean: P.lean - 9 * jolt, neck: [P.neck[0] + 16 * jolt, 0, 0] };
    } else if (q.pose === 'mg') { // behind the machine gun: holds its grips, up and down with it, shaken when it fires
      const el = T.gunElev || 0, on = T.mgAmmo !== undefined && c.am !== undefined && T.mgAmmo < c.am; c.am = T.mgAmmo; c.sh = mv(c.sh || 0, on || T._mgSeen && now - T._mgSeen < 0.2 ? 1 : 0, 8); const k = c.sh * 0.012 * Math.sin(now * 75), g = q.grip || [0.075, 1.215, 0.30], y = g[1] - 0.34 * Math.sin(el), z = g[2] + 0.34 * (1 - Math.cos(el)) + k;
      P = { ...P, hL: [g[0], y, z], hR: [g[0], y, z], lean: P.lean + 7 * c.sh + 20 * Math.max(0, -el), neck: [P.neck[0] - el / D2R * 0.5 + k * 60, 0, 0] };
    } else if (q.pose === 'driver') { // the wheel turns with the vehicle
      c.turn = mv(c.turn, clamp(s.yv * 1.6, -0.9, 0.9), 2.5); const a = c.turn, w = (x0, sd) => [x0 * Math.cos(a) , 1.15 + sd * x0 * Math.sin(a), 0.40]; P = { ...P, hL: w(0.16, 1), hR: w(0.16, -1), neck: [P.neck[0] + 10 * jolt, 0, 0] };
    } else if (q.pose === 'loader') { [P, by] = this.loading(c, s); } else if (jolt > 0.02) P = { ...P, lean: P.lean + 10 * jolt, neck: [14 * jolt, 0, 0] };
    const lim = LOOKS[q.pose], busy = c.busy || 0; if (foe) yaw = clamp(wrap(brg - by) / D2R, -lim, lim); else if (q.pose === 'driver') yaw *= 0.4; if (q.pose === 'gunner' || q.pose === 'loader') { yaw *= 1 - 0.85 * busy; pit *= 1 - busy; } if (q.pose === 'commander' && c.bino > 0.5) yaw *= 0.6;
    if (first) { c.yaw = yaw; c.pit = pit; } c.yaw = mv(c.yaw, yaw, 150); c.pit = mv(c.pit, pit, 90); c.P = P; m.rotation.y = q.yaw + by; o.set(P, [c.yaw, c.pit]);
    if (c.round && c.round.visible) { const [a, b] = o.hands; v0.copy(a).sub(b).normalize(); c.round.position.copy(a).add(b).multiplyScalar(0.5); c.round.position.y += 0.03 + c.round.scale.x * 0.5; if (c.push) { v0.set(0, 0.05, 1).normalize(); c.round.position.z += 0.1; } c.round.quaternion.setFromUnitVectors(Y, v0); }
  }
  // one or more turns of: round to the rack behind him, bend, lift, back to the breech, push it home
  loading(c, s) {
    const T = this.t, tot = T.reloadTime || T.M.reload || 7, busy = T.puppet ? s.since < tot : T.reloadT > 0; c.busy = busy ? 1 : 0; if (!busy) { c.round.visible = false; c.rl = Math.max(0, (c.rl || 0) - 0.05); return [mix(s.jolt > 0.02 ? mix(POSES.stand, POSES.duck, s.jolt * 0.6) : POSES.stand, POSES.loader, 0), 0]; }
    const f = clamp(T.puppet ? s.since / tot : 1 - T.reloadT / Math.max(tot, T.reloadT), 0, 0.9999), n = Math.max(1, Math.round(tot / 7)), u = f * n % 1, seg = (a, b) => ease((u - a) / (b - a)), A = 2.0; let P, by;
    if (u < 0.32) { P = mix(POSES.stand, POSES.grab, seg(0.06, 0.32)); by = A * seg(0, 0.2); } else if (u < 0.5) { P = mix(POSES.grab, POSES.loader, seg(0.36, 0.5)); by = A; } else if (u < 0.72) { P = mix(POSES.loader, POSES.ram, seg(0.64, 0.72) * 0.45); by = A * (1 - seg(0.48, 0.66)); } else if (u < 0.84) { P = mix(POSES.loader, POSES.ram, 0.45 + 0.55 * seg(0.72, 0.8)); by = 0; } else { P = mix(POSES.ram, POSES.stand, seg(0.84, 0.98)); by = 0; }
    c.round.visible = u > 0.31 && u < 0.81 && !(T.M.hbr && T.M.hbr.cal > 0.3); /* (a 2 t shell comes by crane) */ c.push = u > 0.68; return [P, by];
  }
}
// what of him stands clear: chest and head, in his part's frame -> [{ id, part, min, max }]
export function crewBoxes(M) {
  if (M._crewBoxes) return M._crewBoxes; const L = [];
  for (const q of crewSpots(M)) { if (!q.out) continue; const f = K * q.s, top = q.p[1] + (SEATED.has(q.pose) ? H.sit : q.pose === 'loader' ? H.load : H.stand) * f, [x, , z] = q.p, dz = 0.08 * f;
    L.push({ id: q.id, part: q.part, min: [x - 0.13 * f, top - 0.32 * f, z - 0.1 * f], max: [x + 0.13 * f, top, z + 0.2 * f] }, { id: q.id, part: q.part, min: [x - 0.23 * f, Math.min(q.y0, top - 0.5 * f), z + dz - 0.17 * f], max: [x + 0.23 * f, top - 0.32 * f, z + dz + 0.15 * f] }); }
  return M._crewBoxes = L;
}
