// The crew as people: a soldier in field uniform for every post (assets/models/crew.glb, tools/build_crew.py), with a small
// skeleton that is posed here by where the hands are, so the same man drives, lays the gun, loads and looks out.
//  * those who can be seen from outside (the commander in his open hatch, the crew of open vehicles) are drawn on the tank and move:
//    CrewView. They can be hit there by a machine gun or a shell: crewBoxes
//  * everybody, inside too, in the garage's x-ray, the hit camera and the kill camera: crewInner
// A man's origin is the seat under his hips, or his soles when he stands; metres, z ahead, x to his left.
import { cupRound } from './bigload.js';
import { podMan } from './podload.js';
import * as THREE from 'three';
import { stepCab } from './cabin.js';
import { stepControls, driverLimbs } from './controls.js';
import { stepFeet } from './feet.js';
import { bodyIn, standOn } from './footing.js';
import { MEN, manAt, manReal, menOut } from './emplace.js';
import { limbs } from './crewout.js';
import { GRIP, IN } from './grip.js';
import { kitGeo, kitOf, setKitModel } from './crewkit.js';
import { sinkAt, lidOpen, grasp, stepHatch, HANDLE } from './hatch.js';
import { roundAt, trayAt, gunPoint, gripOf, karlRound, crankGrip, PICKS, LAID, PUSHED, HOME, turnQ, gunFromHull } from './breech.js';

const K = 1 / 0.92, H = { sit: 0.97, stand: 1.82, load: 1.72 }; // height of the helmet over the origin
const SEATED = new Set(['driver', 'gunner', 'sit']);

const NEAR = 28, FAR = 260; // (m) the finer model up to here; nobody drawn beyond
let RIG = null; // { bones, J: joints, fin, inv }
const mats = {}, mat = (k, f) => mats[k] || (mats[k] = f()), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), D2R = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const TEX = {}; // the texture sheet: colour, relief, gloss (assets/models/crew_c, _n, _r.webp)
export function setCrewTex(c, n, r) { Object.assign(TEX, { c, n, r }); for (const k of ['field', 'burnt']) if (mats[k]) wear(mats[k]); }
const wear = m => { if (!TEX.c) return m; m.map = TEX.c; m.normalMap = TEX.n; m.normalScale.set(1, 1); m.roughnessMap = TEX.r; m.roughness = 1; m.needsUpdate = true; return m; };
const skin = (burnt, far) => mat((burnt ? 'burnt' : 'field') + (far ? 'F' : ''), () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, color: 0x4a423b }); if (!burnt) m.color.setRGB(1.12, 1.1, 1.06); return far ? m : wear(m); });
export const crewSkin = skin;
const PAR = { spA: 'root', spB: 'spA', neck: 'spB', head: 'neck', ...Object.fromEntries(['.L', '.R'].flatMap(s => [['ua' + s, 'spB'], ['fa' + s, 'ua' + s], ['ha' + s, 'fa' + s], ['th' + s, 'root'], ['sh' + s, 'th' + s], ['ft' + s, 'sh' + s], ...[1, 2, 3, 4, 5].flatMap(f => [['f' + f + 'a' + s, 'ha' + s], ['f' + f + 'b' + s, 'f' + f + 'a' + s]])])) };

export function setCrewModels(gltf) {
  const x = gltf.scene.userData, G = {}; gltf.scene.traverse(o => { if (o.isMesh) { const g = new THREE.BufferGeometry(), A = o.geometry.attributes; for (const k of ['position', 'normal', 'color', 'uv', 'skinIndex', 'skinWeight']) if (A[k]) g.setAttribute(k, A[k]); g.setIndex(o.geometry.index); G[o.name] = g; } });
  setRig(x, G);
}
export function setRig(x, G) {
  if (!x || !x.joints || !G.near) return; const J = Object.fromEntries(Object.entries(x.joints).map(([k, v]) => [k, V(...v)]));
  setKitModel(x, G);
  // each finger's bending axes, at rest: towards the palm, the thumb also across it
  const fin = []; for (const s of ['.L', '.R']) { const m = s === '.L' ? 1 : -1, D = J['fin' + s].clone().sub(J['ha' + s]).normalize(), S = J['side' + s].clone().sub(J['ha' + s]); S.addScaledVector(D, -S.dot(D)).normalize(); const palm = D.clone().cross(S).multiplyScalar(m), ax = (n, a, b, to) => { const d = J[b].clone().sub(J[a]).normalize(); fin.push([n, d.cross(to).normalize()]); };
    for (let f = 2; f < 6; f++) { ax('f' + f + 'a' + s, 'f' + f + 'a' + s, 'f' + f + 'b' + s, palm); ax('f' + f + 'b' + s, 'f' + f + 'b' + s, 'f' + f + 't' + s, palm); }
    ax('f1a' + s, 'f1a' + s, 'f1b' + s, palm); ax('f1b' + s, 'f1b' + s, 'f1t' + s, S.clone().negate().addScaledVector(palm, 0.12)); }
  RIG = { fin, bones: x.bones, J, inv: x.bones.map(b => new THREE.Matrix4().makeTranslation(-J[b].x, -J[b].y, -J[b].z)) };
}
export const crewReady = () => !!RIG, restOf = n => RIG.J[n];

// ---------------------------------------------------------------- poses. Hands: h = place of the wrist, p = where the elbow points, d = direction of
// the hand, n = way the palm faces, for the left; the right hand's are mirrored. rel: the hands hang from the shoulders
const pose = (o, both) => { const P = { lean: 0, side: 0, tw: 0, neck: [0, 0, 0], head: [0, 0, 0], rel: 0, by: 0, dy: 0, ...o }; for (const s of ['L', 'R']) P['g' + s] ||= o.g || GRIP.rest; delete P.g; for (const c of ['k', 'a', 't']) for (const s of ['L', 'R']) P[c + s] ||= o[c] || { k: [0.1, -1, 0.06], a: [0.02, -1, -0.04], t: [0.12, -0.25, 1] }[c]; for (const c of ['h', 'p', 'd', 'n']) for (const s of ['L', 'R']) P[c + s] ||= o[c]; for (const c of 'katpdnh') delete P[c]; return P; };
const RIMP = [1, -0.55, -0.7], KNEE = { k: [0.30, 0, 1], a: [0, -1, 0.1] };
const lerpG = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
export const POSES = {
  driver: pose({ g: GRIP.rod, lean: -4, neck: [8, 0, 0], k: [0.24, 0.10, 1], a: [0, -0.62, 0.78], t: [0.1, 0.45, 1], h: [0.16, 1.15, 0.40], p: [0.9, -0.8, -0.2], d: [-0.15, 0.35, 1], n: [-1, -0.3, 0] }),
  gunner: pose({ g: GRIP.rod, lean: 13, neck: [-4, 0, 0], head: [-4, 0, 0], ...KNEE, hL: [0.135, 1.142, 0.47], hR: [0.11, 1.262, 0.46], p: [1, -0.7, -0.3], dL: [-0.5, -0.1, 1], dR: [-0.35, 0.2, 1], nL: [-0.4, -1, 0], nR: [-1, -0.1, 0] }),
  commander: pose({ g: GRIP.rod, lean: 5, hL: [0.255, 1.207, 0.30], hR: [0.245, 1.217, 0.31], p: RIMP, dL: [-0.35, -0.12, 1], dR: [-0.5, -0.1, 1], n: [0, -1, 0.05] }),
  bino: pose({ g: GRIP.cup, lean: 3, neck: [2, 0, 0], h: [0.075, 1.585, 0.20], p: [1, -1.1, 0.25], d: [-0.16, 0.9, 0.42], n: [-1, 0, 0] }),
  duck: pose({ g: GRIP.rod, lean: 24, neck: [18, 0, 0], head: [10, 0, 0], k: [0.2, -0.86, 0.5], a: [0.02, -0.9, -0.44], hL: [0.24, 1.30, 0.34], hR: [0.24, 1.30, 0.34], p: RIMP, d: [-0.4, 0, 1], n: [0, -1, 0] }),
  mg: pose({ g: GRIP.rod, lean: 6, neck: [4, 0, 0], h: [0.075, 1.215, 0.30], p: [1, -0.8, -0.35], d: [-0.05, 0.25, 1], n: [-1, -0.1, 0], kL: [0.12, -1, 0.2], kR: [0.16, -1, -0.12], aL: [0.02, -1, -0.12] }),
  stand: pose({ lean: 3, h: [0.25, 0.93, 0.13], p: [0.5, -0.1, -1], d: [-0.05, -1, 0.25], n: [-1, 0, 0] }),
  loader: null, // = stand
  sit: pose({ lean: 3, ...KNEE, h: [0.15, 1.017, 0.33], p: [1, -0.4, -0.7], d: [-0.25, -0.15, 1], n: [0, -1, 0] }),
  // he sinks into his hatch: chest and head on the front of the ring, the arms hang down inside it, clear of roof and walls
  slump: pose({ lean: 12, neck: [16, 0, 0], head: [10, 0, 6], k: [0.12, -0.95, 0.4], a: [0.02, -1, -0.4], h: [0.13, 1.30, 0.17], p: [0.25, -1, -0.5], d: [-0.3, 0.2, 1], n: [0, -1, 0], dy: -0.06 }),
  deadstand: pose({ lean: 21, side: 5, neck: [30, 0, 4], head: [22, 0, 12], k: [0.12, -0.8, 0.62], a: [0.02, -0.85, -0.6], rel: 1, hL: [-0.055, -0.50, -0.05], hR: [-0.06, -0.49, -0.02], p: [0.1, -0.2, -1], d: [-0.05, -1, 0.1], n: [-1, 0, -0.2], dy: -0.09 }),
  deadsit: pose({ lean: 24, side: -12, tw: 8, neck: [26, 0, 0], head: [16, 0, -14], k: [0.42, 0, 1], a: [0.1, -1, 0.2], rel: 1, h: [0.035, -0.53, 0.05], p: [1, 0, -0.7], d: [0, -1, 0.2], n: [-1, 0, 0.1] }),
};
POSES.loader = POSES.stand;
export function mix(A, B, u) { if (u <= 0) return A; if (u >= 1) return B; const P = {}; for (const k in A) { const a = A[k], b = B[k]; if (k === 'feet') { P.feet = a; P.fw = (A.fw ?? 1) * (1 - u); continue; } if (k === 'fw') continue; if (b === undefined) { P[k] = typeof a === 'number' ? a * (1 - u) : a; continue; } P[k] = typeof a === 'number' ? a + (b - a) * u : a.map((v, i) => v + (b[i] - v) * u); } if (A.rel !== B.rel) P.mixRel = [A, B, u]; return P; }

const blend = (A, B, u) => { const P = { ...A }; for (const k of ['lean', 'side', 'tw']) P[k] = A[k] + (B[k] - A[k]) * u; for (const k of ['hL', 'hR', 'dL', 'dR', 'nL', 'nR', 'pL', 'pR', 'neck', 'gL', 'gR']) P[k] = lerpG(A[k], B[k], u); return P; }; // (the arms and the back; the legs are A's)
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), q0 = Q(), q1 = Q(), v0 = V(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), v6 = V(), v7 = V();
const ramp = (f, a, b) => ease((f - a) / (b - a));
const spin = (q, ax, deg) => q.premultiply(q0.setFromAxisAngle(ax, deg * D2R));
// walking: each arm swings with the opposite leg, the shoulders against the hips, the body leans into it. How much: c.gt, by his speed
export function gait(P, F, c, h) {
  const w = c.gt = (c.gt || 0) + clamp(clamp((F.v - 0.2) / 0.6, 0, 1) - (c.gt || 0), -4 * h, 4 * h), want = clamp((F.ahead[0] - F.ahead[1]) * 1.1, -0.5, 0.5), d = c.sw = (c.sw || 0) + (want - (c.sw || 0)) * Math.min(1, h * 11); if (w <= 0) return P;
  const arm = (a, z) => [a[0] - 0.01 * w, a[1] + w * (0.05 + 0.22 * Math.abs(z) + 0.1 * Math.max(0, z)), a[2] + w * (z * 0.62 - 0.02)], dir = (a, z) => [a[0], a[1], a[2] + w * (0.5 + 1.4 * z)]; // (behind him the arm is straight, ahead the elbow bends)
  return { ...P, hL: arm(P.hL, -d), hR: arm(P.hR, d), dL: dir(P.dL, -d), dR: dir(P.dR, d), tw: P.tw + 16 * d * w, side: P.side + 2.5 * d * w, lean: P.lean + w * (3 + 2.5 * clamp(F.fwd, -1, 2)) };
}
export class Man {
  // seat: his origin is the seat (else the soles); kit: what he wears (crewkit.js)
  constructor(seat, material, kit = 'de') {
    const R = RIG; this.seat = seat; this.B = {}; this.W = {}; this.P = {}; const bones = R.bones.map(n => { const b = new THREE.Bone(); b.name = n; this.B[n] = b; this.W[n] = Q(); this.P[n] = V(); return b; });
    this.kit = kit; this.geo = kitGeo(kit, false, !seat); const m = this.m = new THREE.SkinnedMesh(this.geo, material); for (const n of R.bones) { const p = PAR[n]; if (p) { this.B[p].add(this.B[n]); this.B[n].position.copy(R.J[n]).sub(R.J[p]); } else { m.add(this.B[n]); this.B[n].position.copy(R.J[n]); } }
    this.sk = new THREE.Skeleton(bones, R.inv); m.bind(this.sk, new THREE.Matrix4()); this.still(); m.boundingSphere = new THREE.Sphere(V(0, seat ? 0.35 : 0.9, 0.1), 1.25); m.raycast = () => {}; m.userData.man = this; this.hands = [V(), V()];
  }
  // His bones are worked out in his own frame, and only when his pose has changed: the vehicle carrying him about does not touch them
  // (three.js would work out all of them and send them to the phone again for every picture)
  still() {
    const m = this.m, sk = this.sk, up = sk.update, B = this.B, S = this; m.bindMode = 'detached'; m.bindMatrixInverse.identity(); B.root.updateMatrixWorld = () => {}; this.fresh = true;
    for (const n of RIG.bones) B[n].matrixAutoUpdate = false;
    sk.update = function () { if (!S.fresh) return; S.fresh = false; S.place(); up.call(this); };
  }
  place() { const B = this.B; for (const n of RIG.bones) { const b = B[n], p = PAR[n]; b.updateMatrix(); if (p) b.matrixWorld.multiplyMatrices(B[p].matrixWorld, b.matrix); else b.matrixWorld.copy(b.matrix); } }
  // something he holds before his eyes goes with his head
  onHead(o) { this.head = o; this.headAt = new THREE.Matrix4().makeTranslation(o.position.x, o.position.y, o.position.z); o.matrixAutoUpdate = false; this.m.add(o); }
  // where a joint stands, from its parent's place and turn
  joint(n) { const p = PAR[n]; return this.P[n].copy(this.B[n].position).applyQuaternion(this.W[p]).add(this.P[p]); }
  turnTo(n, tip, dir) { // the bone from n to `tip` (rest places) points along dir, turned as little as possible from its parent
    const J = RIG.J, w = this.W[n].copy(this.W[PAR[n]]); v0.copy(J[tip]).sub(J[n]).normalize().applyQuaternion(w); return w.premultiply(q0.setFromUnitVectors(v0, v1.copy(dir).normalize()));
  }
  spine(P) {
    const W = this.W, J0 = RIG.J.root; this.P.root.set(J0.x + (P.hx || 0), J0.y, J0.z + (P.hz || 0)); W.root.identity(); if (P.pel) spin(W.root, X, P.pel); if (P.hr) spin(W.root, Z, P.hr); if (P.hy) spin(W.root, Y, P.hy); /* (on all fours the pelvis lies with the back) */ const ln = (P.lean - (P.pel || 0)) / 2; let q = W.spA.copy(W.root); spin(q, X, ln); spin(q, Z, P.side / 2); spin(q, Y, P.tw / 2); this.joint('spA'); q = W.spB.copy(W.spA); spin(q, X, ln); spin(q, Z, P.side / 2); spin(q, Y, P.tw / 2); this.joint('spB');
  }
  // how far he is shifted up (seat) or down (bent legs): what set() adds after the arms
  drop(P) {
    const J = RIG.J; if (this.seat) return 0.115 - J.root.y + P.dy; const l1 = J['th.L'].distanceTo(J['sh.L']), l2 = J['sh.L'].distanceTo(J['ft.L']), n = a => a[1] / Math.hypot(...a);
    let dy = J['ft.L'].y - J['th.L'].y - Math.min(l1 * n(P.kL) + l2 * n(P.aL), l1 * n(P.kR) + l2 * n(P.aR)) + P.dy;
    if (P.feet) { const w = P.fw ?? 1, L = (l1 + l2) * 0.992; let d1 = dy; P.feet.forEach((f, i) => { const o = J[i ? 'th.R' : 'th.L'], h = Math.hypot(f.p.x - o.x - (P.hx || 0), f.p.z - o.z - (P.hz || 0)); d1 = Math.min(d1, f.p.y + Math.sqrt(Math.max(0.3, L * L - h * h)) - o.y); }); dy += (d1 - dy) * w; } // (both feet reach the ground)
    return dy;
  }
  // pose P with the hands at H = [left, right], each { w: wrist, d, n } in his own frame (over his seat or soles); standing, he bends
  // his back and, for something low, his knees just as far as his arms need
  hold(P, H, mem = null, h = 0) { // mem: he bends and rises no faster than a man does (kept in mem.bend)
    const put = R0 => { const dy = this.drop(R0); H.forEach((q, i) => { const c = i ? 'R' : 'L', m = i ? -1 : 1; R0['h' + c] = [q.w.x * m, q.w.y - dy, q.w.z]; R0['d' + c] = [q.d.x * m, q.d.y, q.d.z]; R0['n' + c] = [q.n.x * m, q.n.y, q.n.z]; if (q.g) R0['g' + c] = q.g; if (q.p) R0['p' + c] = q.p; }); return R0; };
    if (this.seat) return put({ ...P }); let squat = clamp((1.0 - Math.min(H[0].w.y, H[1].w.y)) / 0.4, 0, 1); if (mem) squat = mem.squat = mem.squat === undefined ? squat : mem.squat + clamp(squat - mem.squat, -2.2 * h, 2.2 * h); const L = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
    const at = u => { const c = u * squat, R0 = { ...P, lean: P.lean + u * 58 }; for (const e of 'LR') { R0['k' + e] = L(P['k' + e], [0.3, -0.52, 0.85], c); R0['a' + e] = L(P['a' + e], [-0.02, -0.74, -0.67], c); } R0.neck = [P.neck[0] + 6 - u * 14, P.neck[1], 0]; return put(R0); };
    const far = R0 => { this.spine(R0); let d = 0; for (const e of 'LR') { const o = this.joint('ua.' + e), h = R0['h' + e]; d = Math.max(d, Math.hypot(h[0] * (e === 'R' ? -1 : 1) - o.x, h[1] - o.y, h[2] - o.z)); } return d; };
    let a = 0, b = 1; if (far(at(0)) <= 0.49) b = 0; else for (let i = 0; i < 7; i++) { const u = (a + b) / 2; if (far(at(u)) > 0.49) a = u; else b = u; }
    if (mem) b = mem.bend = mem.bend === undefined ? b : mem.bend + clamp(b - mem.bend, -2.2 * h, 2.2 * h); return at(b);
  }
  set(P, look = null) {
    const J = RIG.J, W = this.W, S = this.P, B = this.B, k = [1, -1]; let q; this.spine(P);
    for (const n of ['neck', 'head']) { this.joint(n); q = W[n].copy(W[PAR[n]]); const a = P[n]; spin(q, Z, a[2]); spin(q, X, a[0] + (look ? look[1] / 2 : 0)); spin(q, Y, a[1] + (look ? look[0] / 2 : 0)); }
    let low = 9; const F = P.feet, fw = F ? P.fw ?? 1 : 0, dy0 = F ? this.drop(P) : 0;
    for (let i = 0; i < 2; i++) { const s = i ? '.R' : '.L', c = i ? 'R' : 'L', m = k[i]; this.joint('th' + s); const a = P['k' + c], b = P['a' + c], t = P['t' + c];
      const f0 = F && F[i], th = v5.set(a[0] * m, a[1], a[2]).normalize(), sh = v6.set(b[0] * m, b[1], b[2]).normalize(), to = v7.set(t[0] * m, t[1], t[2]).normalize();
      if (f0) { // the leg to where the foot stands: thigh and shin, the knee forwards (and a little outwards)
        const T = v2.copy(f0.p).sub(S['th' + s]); T.y -= dy0; const l1 = B['sh' + s].position.length(), l2 = B['ft' + s].position.length(), d = clamp(T.length(), 0.25, (l1 + l2) * 0.998); T.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
        const pl = v3.copy(f0.k || v4.set(0.16 * m, 0.1, 1)); pl.addScaledVector(T, -pl.dot(T)).normalize(); const k0 = v4.copy(T).multiplyScalar(x).addScaledVector(pl, y); T.multiplyScalar(d).sub(k0).normalize(); th.lerp(k0.normalize(), fw); sh.lerp(T, fw); to.lerp(f0.t, fw); }
      this.turnTo('th' + s, 'sh' + s, th); this.joint('sh' + s); this.turnTo('sh' + s, 'ft' + s, sh); low = Math.min(low, this.joint('ft' + s).y); this.turnTo('ft' + s, 'toe' + s, to);
      // the arm: two bones to the wrist's place, the elbow towards the pole
      const u = 'ua' + s, f = 'fa' + s, h = 'ha' + s, o = this.joint(u), T = v4; if (P.mixRel) { const [A, C, w] = P.mixRel, g = (R0, z) => { const e = R0['h' + c]; z.set(e[0] * m, e[1], e[2]); return R0.rel ? z.add(o) : z; }; g(A, T).lerp(g(C, v3), w); } else { const e = P['h' + c]; T.set(e[0] * m, e[1], e[2]); if (P.rel) T.add(o); }
      const l1 = B[f].position.length(), l2 = B[h].position.length(); T.sub(o); const d = clamp(T.length(), 0.08, (l1 + l2) * 0.995); T.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pl = P['p' + c];
      v2.set(pl[0] * m, pl[1], pl[2]); v2.addScaledVector(T, -v2.dot(T)).normalize().multiplyScalar(y).addScaledVector(T, x); this.turnTo(u, f, v2); this.joint(f); v2.copy(T).multiplyScalar(d).add(o).sub(S[f]); this.turnTo(f, h, v2); this.joint(h);
      const dd = P['d' + c], nn = P['n' + c], w = this.turnTo(h, 'fin' + s, v2.set(dd[0] * m, dd[1], dd[2])); v2.normalize(); v3.copy(J['side' + s]).sub(J[h]).applyQuaternion(w); const n0 = v0.crossVectors(v2, v3).multiplyScalar(m); n0.addScaledVector(v2, -n0.dot(v2)); const n1 = v1.set(nn[0] * m, nn[1], nn[2]); n1.addScaledVector(v2, -n1.dot(v2)); w.premultiply(q0.setFromAxisAngle(v2, Math.atan2(v3.crossVectors(n0, n1).dot(v2), n0.dot(n1))));
      this.hands[i].copy(J['fin' + s]).sub(J[h]).applyQuaternion(w).add(S[h]); }
    const dy = this.dy = F ? dy0 : (this.seat ? 0.115 - J.root.y : J['ft.L'].y - low) + P.dy; B.root.position.set(J.root.x + (P.hx || 0), J.root.y + dy, J.root.z + (P.hz || 0)); B.root.quaternion.copy(W.root); this.hands[0].y += dy; this.hands[1].y += dy;
    for (const n of RIG.bones) { const p = PAR[n]; if (p && !(n[0] === 'f' && n[2] !== '.')) B[n].quaternion.copy(q1.copy(W[p]).invert()).multiply(W[n]); }
    for (const [n, a] of RIG.fin) B[n].quaternion.setFromAxisAngle(a, P[n[4] === 'R' ? 'gR' : 'gL'][n[1] === '1' ? (n[2] === 'a' ? 2 : 3) : n[2] === 'a' ? 0 : 1] * D2R);
    this.fresh = true; if (this.head && this.head.visible) { this.place(); this.head.matrix.multiplyMatrices(B.head.matrixWorld, this.headAt); this.head.matrixWorldNeedsUpdate = true; }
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
    if (q) { L.push({ id: m.id, pose: q.pose, part: q.part || m.part, p: q.p.map(v => v * K), yaw: q.yaw || 0, s: q.s || 1, out: q.out !== false, cab: !!q.cab, y0: (q.y0 !== undefined ? q.y0 : q.p[1] - (SEATED.has(q.pose) ? 0.1 : 0)) * K, grip: q.grip, fix: q.fix, kn: q.kn }); continue; }
    const h = (m.max[1] - m.min[1]) / K, x = (m.min[0] + m.max[0]) / 2, z = (m.min[2] + m.max[2]) / 2;
    let ps = m.id === 'driver' ? 'driver' : m.id === 'gunner' ? 'gunner' : m.id === 'loader' ? 'loader' : 'sit', s, y;
    if (ps === 'loader') { const room = (m.max[1] - (m.part === 'hull' ? m.min[1] : Math.min(floor, m.min[1]))) / K; if (room < 1.25) ps = 'sit'; else { s = clamp(room / 1.76, 0.72, 1); y = m.max[1] - 0.03 - H.load * s * K; } }
    if (ps !== 'loader') { s = clamp(h / (ps === 'driver' ? 1.22 : 1.05), 0.74, 1); y = m.max[1] - 0.02 - H.sit * s * K; }
    L.push({ id: m.id, pose: ps, part: m.part, p: [x, y, ps === 'driver' ? m.min[2] + 0.3 * K : z - 0.1], yaw: 0, s, out: false });
  }
  return M._crewSpots = L;
}
// men besides the stations' (prof.helpers): drawn and hit like the others in the open
const helperSpots = M => M._helpSpots || (M._helpSpots = (M.helpers || []).map(({ id, role, q }) => ({ id, role, pose: q.pose, part: q.part, p: q.p.map(v => v * K), yaw: q.yaw || 0, s: 1, out: true, y0: q.p[1] * K })));
// men who come out of their hatches to serve a gun on the ground (emplace.js)
const outSpots = M => M._outSpots || (M._outSpots = M.emplace ? MEN.map(({ id }, i) => ({ id, oi: i, pose: 'loader', part: 'hull', p: [0, 0, 0], yaw: 0, s: 1, out: true, y0: 0 })) : []);
const deadPose = q => q.pose === 'commander' || q.pose === 'mg' ? POSES.deadstand : POSES.deadsit;
// in a hatch the hands first come off the rim, over it, then drop inside
const fallPose = (A, q, u) => q.pose !== 'commander' ? mix(A, deadPose(q), u) : u < 0.45 ? mix(A, POSES.slump, u / 0.45) : mix(POSES.slump, POSES.deadstand, (u - 0.45) / 0.55);
// a loader who falls sits on the floor
function settle(o, q, k) { o.position.set(...q.p); if (q.pose === 'loader') o.position.y -= 0.72 * q.s * K * k; o.position.y -= (o.userData.sink || 0) * K; o.scale.setScalar(K * q.s); }
const man = (q, material, kit) => { const o = new Man(SEATED.has(q.pose), material, kit); settle(o.m, q, 0); o.m.rotation.y = q.yaw; o.m.userData.spot = q; return o; };

// ---------------------------------------------------------------- the x-ray pictures
let LIT = null;
function litGeo() { // the light painted in, for the unlit pictures
  if (LIT) return LIT; const s = kitGeo('de', false, false), g = LIT = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(k, s.attributes[k]); g.setIndex(s.index); const N = g.attributes.normal, A = s.attributes.color, C = new THREE.BufferAttribute(new Float32Array(A.count * 3), 3); g.setAttribute('color', C);
  for (let i = 0; i < N.count; i++) { const l = 0.62 + 0.75 * Math.max(0, N.getX(i) * 0.35 + N.getY(i) * 0.75 + N.getZ(i) * 0.55) + 0.2 * Math.max(0, -N.getZ(i)); C.setXYZ(i, 0.115 * l, 0.12 * l, 0.105 * l); }
  return g;
}
const XCOL = { crew: [2.1, 2.1, 2.1], dmg: [3.2, 2.1, 0.7], dead: [4.2, 0.5, 0.35] };
const crewXray = k => mat('x' + k, () => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.color.setRGB(...XCOL[k]); return m; });
// one man in his part's frame. k: crew | dmg | dead; solid: lit material (the garage)
export function crewInner(M, id, k, solid = false) {
  if (!RIG) return null; const q = crewSpots(M).find(v => v.id === id); if (!q) return null;
  const o = man(q, solid ? skin(false) : crewXray(k), solid ? kitOf(M, id) : 'de'); if (!solid) o.m.geometry = litGeo(); o.m.renderOrder = 3; o.m.userData.shared = true; o.set(poseOf(q)); if (k === 'dead') crewFall(o.m, 1); return o.m;
}
// kn: how far he spreads his knees on a narrow seat
const poseOf = q => { if (!q.kn) return POSES[q.pose]; if (!q.P0) { const k = [q.kn, 0, 1]; q.P0 = { ...POSES[q.pose], kL: k, kR: k }; } return q.P0; };
export function crewSink(m, d) { m.userData.sink = d; settle(m, m.userData.spot, 0); } // the commander down in his turret
export function crewState(m, k) { m.material = crewXray(k); }
export function crewFall(m, u) { const q = m.userData.spot; u = ease(u); m.userData.man.set(fallPose(POSES[q.pose], q, u)); settle(m, q, u); } // u 0..1: collapsing
export const crewWarm = () => RIG ? ['crew', 'dmg', 'dead'].map(k => { const o = new Man(true, crewXray(k)); o.set(POSES.sit); return o.m; }) : [];

// ---------------------------------------------------------------- the men who can be seen on a tank in the field
let BINO = null;
const binoMesh = () => { if (!BINO) { const c = (r0, r1, l, x, z) => { const g = new THREE.CylinderGeometry(r1, r0, l, 10); g.rotateX(Math.PI / 2); g.translate(x, 0, z); return g; }, L = [c(0.019, 0.026, 0.1, 0.034, 0.05), c(0.019, 0.026, 0.1, -0.034, 0.05), c(0.014, 0.014, 0.05, 0.032, -0.02), c(0.014, 0.014, 0.05, -0.032, -0.02), c(0.01, 0.01, 0.07, 0, 0.03)]; BINO = join(L); } return new THREE.Mesh(BINO, mat('bino', () => new THREE.MeshStandardMaterial({ color: 0x15160f, roughness: 0.6 }))); };
const join = L => { const n = L.reduce((a, g) => a + g.toNonIndexed().attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0; for (const g0 of L) { const g = g0.toNonIndexed(); P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g; };
const TWIST = 65 * D2R; // how far the commander turns in his hatch to either side
const LOOKS = { commander: 75, mg: 60, gunner: 55, driver: 55, loader: 70, sit: 75 }; // how far a head turns (degrees)
export class CrewView {
  constructor(tank) {
    this.t = tank; this.list = []; this.fire = -99; this.now = 0; this.look = 0; this.foe = null; if (!RIG) return;
    for (const q of [...crewSpots(tank.M), ...helperSpots(tank.M), ...outSpots(tank.M)]) { if (!(q.out || q.cab) || !tank.frames[q.part]) continue; const o = man(q, skin(false), kitOf(tank.M, q.id)), m = o.m; m.castShadow = !q.cab; m.receiveShadow = true; m.userData.crew = true; o.set(poseOf(q)); tank.frames[q.part].add(m);
      const c = { q, o, m, down: 0, yaw: 0, pit: 0, by: 0, bino: 0, turn: 0, ph: 0, seen: 0, n: 0 };
      if (q.pose === 'commander') { const b = c.glass = binoMesh(), e = RIG.J.head; b.position.set(0, 1.664 - e.y, 0.205 - e.z); b.visible = false; b.raycast = () => {}; b.userData.crew = true; o.onHead(b); }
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
    const T = this.t, g = T.game, L = this.list;
    const real = g.running ? g.clock || 0 : performance.now() / 1000, dt = clamp(real - (this.real ?? real), 0, 0.1); this.real = real; this.now += dt; stepHatch(T, dt); if (!L.length && !T.cab && !T.win) return;
    const inside = T.isPlayer && g.running && (g.view === 'gunner' || g.view === 'driver' || g.view === 'commander' || g.view === 'loader'), d = g.running && g.camera ? Math.hypot(g.camera.position.x - T.pos.x, g.camera.position.z - T.pos.z) * (g.camera.fov ? g.camera.fov / 60 : 1) : 0, far = d > (g.tankLod && g.tankLod.gov.k > 1.5 ? 12 : NEAR);
    const cab = stepCab(T, d) || T.cab && T.mats[0].m.transparent; // (x-ray: the men are seen through the walls)
    stepControls(T, dt, inside ? 999 : d, !T.cab || cab);
    const seen = !inside && d < (g.tankLod && g.tankLod.gov.k > 1.5 ? 130 : FAR) && !T.catastrophic; for (const c of L) c.m.visible = seen && (!c.q.cab || cab) && (c.q.oi === undefined || menOut(T, c.q.oi)); if (!seen) { if (T.hbr && T.hbr.cs && T.hbr.A.kind !== 'karl') T.hbr.cs.visible = T.hbr.cc.visible = false; return; }
    this.acc = (this.acc || 0) + dt; this.n = (this.n || 0) + 1; if (this.n > 2 && far && this.acc < (d > 80 ? 0.25 : 0.07)) return; const h = this.acc; this.acc = 0; // far away: fewer steps
    if ((this.look -= h) <= 0) { this.look = 0.35; this.foe = this.target(); }
    // how fast the gun and the hull are being turned (from their angles, so other players' tanks show it too)
    const r = (a, k) => { const v = this[k] === undefined || h <= 0 ? 0 : wrap(a - this[k]) / h; this[k] = a; return clamp(v, -2, 2); }, tv = r(T.turretYaw || 0, '_ty'), ev = r(T.gunElev || 0, '_el'), yv = r(T.yaw, '_yw');
    const now = this.now, since = now - this.fire, jolt = since < 0.5 ? Math.exp(-since * 7) * Math.sin(Math.min(1, since * 14) * Math.PI / 2) : 0, id = T.id * 1.7;
    for (const c of L) if (!c.q.cab || cab) this.step(c, h, { T, far, tv, ev, yv, now, since, jolt, id });
  }
  step(c, h, s) {
    const { q, o, m } = c, { T, now, since, jolt } = s, M = T.modules[q.id], dead = !M || M.hp <= 0 || !T.alive, mv = (a, b, v) => a + clamp(b - a, -v * h, v * h), first = !c.n++;
    m.geometry = s.far ? kitGeo(o.kit, true, !o.seat) : o.geo; const mt = skin(!T.alive, s.far); if (m.material !== mt) m.material = mt;
    const cf = q.pose === 'commander' && T.lid ? T.cmdF : 0, sink = sinkAt(cf); m.userData.sink = sink; if (cf >= 0.99) { m.visible = false; if (c.glass) c.glass.visible = false; return; } // (down in the turret, the hatch shut)
    if (q.oi !== undefined && !menOut(T, q.oi)) { c.ft = null; c.down = 0; c.n = 0; return; }
    if (dead && q.oi !== undefined) { c.down = first ? 1 : Math.min(1, c.down + h / 0.55); const u = ease(c.down), r = manReal(T, q.oi); o.set(fallPose(c.P || POSES.stand, q, u)); m.position.copy(r.p).multiplyScalar(K); m.position.y -= 0.72 * K * u; m.rotation.y = c.yw ?? r.yaw; return; }
    if (dead) { if (c.down >= 1) return; c.down = first ? 1 : Math.min(1, c.down + h / 0.55); if (c.glass) c.glass.visible = false; const u = ease(c.down); o.set(fallPose(c.P || POSES[q.pose], q, u)); settle(m, q, u); if (c.at) { m.position.x = c.at.x * K; m.position.z = c.at.z * K; if (T.hbr.A.kind !== 'karl') T.hbr.cs.visible = T.hbr.cc.visible = false; } return; }
    if (c.down) { c.down = 0; settle(m, q, 0); }
    // where the enemy is, seen from his place
    let yaw = 26 * Math.sin(now * 0.31 + s.id + c.q.p[0] * 3) + 9 * Math.sin(now * 0.83 + s.id), pit = 2, foe = this.foe && this.foe.alive ? this.foe : null, dist = 0;
    const base = T.yaw + (q.part === 'hull' ? 0 : T.turretYaw || 0) + q.yaw; let brg = 0;
    if (foe) { const dx = foe.pos.x - T.pos.x, dz = foe.pos.z - T.pos.z; dist = Math.hypot(dx, dz); brg = wrap(Math.atan2(dx, dz) - base); pit = clamp(-Math.atan2((foe.y || 0) + 1.2 - ((T.y || 0) + 2.4), dist) / D2R, -30, 25); c.seen += h; } else c.seen = 0;
    let P = poseOf(q), by = 0;
    if (q.pose === 'commander') { // turns in his hatch to the enemy; further away he takes the glasses
      // (he stands in one place: his body turns to either side only as far as a man can, the head does the rest; never right round. An enemy straight behind: he stays on the side he is on)
      by = foe ? clamp(Math.abs(brg) > 2.6 && c.by ? Math.abs(brg) * Math.sign(c.by) : brg, -TWIST, TWIST) : 0.3 * Math.sin(now * 0.17 + s.id); c.by += clamp(by - c.by, -1.1 * h, 1.1 * h); by = c.by;
      c.bino = mv(c.bino, foe && dist > 70 && since > 1.5 && c.seen > 0.8 && now % 13 < 9 && Math.abs(wrap(brg - c.by)) < 0.5 ? 1 : 0, 2.4); P = mix(P, POSES.bino, ease(c.bino)); c.glass.visible = c.bino > 0.75 && !s.far; if (jolt > 0.02) P = mix(P, POSES.duck, Math.min(1, jolt * 1.1));
      if (cf > 0) { // down into the turret: the left hand holds the rim, the right one the handle inside the lid, which it pulls over him; both stay within the ring
        const w = grasp(cf), a = lidOpen(cf), D = T.M.lid, l = D.r + 0.045 + D.r * HANDLE, hx = D.p.x / K, hy = D.p.y / K, hz = D.p.z / K, y0 = q.p[1] / K - sink; by = c.by * (1 - ease(Math.min(1, cf * 5))); c.glass.visible = false; const B0 = mix(P, POSES.commander, Math.min(1, cf * 6)), yw = q.yaw + by;
        const at = (x, y, z) => this.toMan(c, V(x, y, z), q.p[0] / K, y0, q.p[2] / K, yw), vec = (x, y, z) => V(x, y, z).applyAxisAngle(Y, -yw), L = (A, B, u) => A.map((v, i) => v + (B[i] - v) * u);
        const r = V(0, Math.sin(a), Math.cos(a)), n = V(0, Math.cos(a), -Math.sin(a)), R0 = at(hx - r.x * 0.08, hy + r.y * (l - 0.08) - n.y * 0.075, hz + r.z * (l - 0.08) - n.z * 0.075), dr = vec(...r.toArray()), nr = vec(...n.toArray()), d = ramp(cf, 0.45, 0.8), G = at(hx + 0.17, hy + 0.03, hz + 0.335 + 0.16).lerp(at(hx + 0.1, hy - 0.45, hz + 0.335 + 0.14), d), dl = vec(0.55, 0.1, 0.8);
        P = { ...B0, hL: L(B0.hL, G.toArray(), w), dL: L(B0.dL, dl.toArray(), w), nL: L(B0.nL, [0, -1, 0.1], w), pL: L(B0.pL, [0.1, -1, -0.2], w), hR: L(B0.hR, [-R0.x, R0.y, R0.z], w), dR: L(B0.dR, [-dr.x, dr.y, dr.z], w), nR: L(B0.nR, [-nr.x, nr.y, nr.z], w), pR: L(B0.pR, [0.12, -0.3, 1], w), tw: (B0.tw || 0) - 24 * w * Math.min(1, a / 1.6), neck: [B0.neck[0] + 26 * ramp(cf, 0.25, 0.7), 0, 0] };
        const u = ramp(cf, 0.1, 0.6); for (const e of 'LR') { P['k' + e] = L(B0['k' + e], [0.1, -1, 0.3], u); P['a' + e] = L(B0['a' + e], [0.02, -1, -0.3], u); } }
      m.position.y = q.p[1] - sink * K;
    } else if (q.pose === 'gunner') { // his hands go round with the two handwheels, which are geared to the gun; he keeps to his sight while laying
      const w = Math.abs(s.tv) + Math.abs(s.ev) > 0.004; c.busy = mv(c.busy || 0, w || since < 1 ? 1 : 0, 2.5); P = { ...P, lean: P.lean - 5 * jolt, neck: [P.neck[0] + 16 * jolt, 0, 0] };
      if (T.hw) P = o.hold(P, T.hw.slice(0, 2).map((w, i) => { const d = i ? V(-0.12, -0.12, 1).normalize() : V(-0.72, 0.05, 0.68).normalize(), n = V(0, -1, i ? -0.1 : 0); return { w: this.toMan(c, gripOf(w), q.p[0] / K, q.p[1] / K, q.p[2] / K, q.yaw).addScaledVector(d, -IN.rod[0]).addScaledVector(n, -IN.rod[1]), d, n }; }));
    } else if (q.pose === 'mg' && T.pod && T.pod.w > 0) { [P, by] = this.podding(c, s, h);
    } else if (q.pose === 'mg') { if (c.pd) { c.pd = 0; c.at = null; m.position.set(...q.p); } // behind the machine gun: holds its grips, up and down with it, shaken when it fires
      const el = T.gunElev || 0, on = T.mgAmmo !== undefined && c.am !== undefined && T.mgAmmo < c.am; c.am = T.mgAmmo; c.sh = mv(c.sh || 0, on || T._mgSeen && now - T._mgSeen < 0.2 ? 1 : 0, 8); const k = c.sh * 0.012 * Math.sin(now * 75), g = q.grip || [0.075, 1.215, 0.30], pv = T.M.gunPivot, s1 = q.s || 1, py = pv ? (pv.y - q.p[1]) / K / s1 : g[1], pz = pv ? (pv.z - q.p[2]) / K / s1 : g[2] + 0.34, a = g[1] - py, b = g[2] - pz, y = py + a * Math.cos(el) + b * Math.sin(el), z = pz + b * Math.cos(el) - a * Math.sin(el) + k; // (his hands go round the gun's trunnion with its grips)
      let hL = [g[0], y, z], hR = hL; if (q.fix && T.M.turretPivot) { // he stands in a hatch of his own: turns to the gun as far as he can reach it, then holds on to the rim
        const t = T.turretYaw || 0, tp = T.M.turretPivot, over = a => Math.min(...[0, Math.PI].map(o => Math.abs(wrap(a + o - Math.atan2(q.p[0] - tp.x, q.p[2] - tp.z))))), low = Math.min(over(t), over(t + (T.turretRate || 0) * 0.25)); c.dk = mv(c.dk || 0, 1 - ramp(low, 0.28, 0.34), 3.5);
        const x0 = (q.p[0] - tp.x) / K, z0 = (q.p[2] - tp.z) / K + z * s1, x1 = x0 * Math.cos(t) + z0 * Math.sin(t) - x0, z1 = z0 * Math.cos(t) - x0 * Math.sin(t) - (q.p[2] - tp.z) / K; by = clamp(t, -0.8, 0.8) * 0.8; const e = t - by, cx = (x1 * Math.cos(by) - z1 * Math.sin(by)) / s1, cz = (z1 * Math.cos(by) + x1 * Math.sin(by)) / s1, f = ramp(Math.abs(t), 0.75, 1.05), mixed = (a, b) => a.map((v, i) => v + (b[i] - v) * f);
        hL = mixed([cx + g[0] * Math.cos(e), y, cz - g[0] * Math.sin(e)], [0.2, 1.0, 0.2]); hR = mixed([-cx + g[0] * Math.cos(e), y, cz + g[0] * Math.sin(e)], [0.2, 1.0, 0.2]);
        P = { ...P, side: P.side - 9 * (1 - ramp(low, 0.3, 0.44)) * (1 - c.dk) }; if (c.dk > 0.01) { const u = ease(c.dk), to = (a, b) => a.map((v, i) => v + (b[i] - v) * u); hL = to(hL, [0.13, 1.0, 0.2]); hR = to(hR, [0.13, 1.0, 0.2]); for (const e of 'LR') { P['k' + e] = to(P['k' + e], [0.12, -0.15, 1]); P['a' + e] = to(P['a' + e], [0.02, -1, -0.25]); } } m.position.y = q.p[1] - 0.66 * ease(c.dk) * K; } // (the launcher's tube swings over his hatch: he ducks)
      P = { ...P, hL, hR, lean: P.lean + 7 * c.sh - 14 * Math.max(0, -el), /* (aiming down, the butt comes up in front of his chest: he leans back from it) */ neck: [P.neck[0] - el / D2R * 0.5 + k * 60, 0, 0] };
    } else if (q.pose === 'driver' && T.ctl) { // hands on the wheel's rim and the gear lever, feet on the pedals (controls.js)
      const L = driverLimbs(T), I = q.p.map(v => v / K), dir = v => v.applyAxisAngle(Y, -q.yaw), acc = clamp(T.ctl.acc, -6, 6); L.hands.forEach((g, i) => { g.w = this.toMan(c, g.w, ...I, q.yaw); dir(g.d); dir(g.n); g.p = i ? [0.8, -0.9, -0.35] : [0.8, -0.9, -0.35]; });
      P = o.hold({ ...P, lean: P.lean + 11 - acc * 0.7 + 8 * jolt + 9 * L.reach, tw: P.tw - 14 * L.reach, side: P.side + clamp(s.yv * (T.v || 0) * 0.8, -6, 6), neck: [P.neck[0] + 10 * jolt, 0, 0] }, L.hands); P.feet = L.feet.map(f => ({ p: this.toMan(c, f.p, ...I, q.yaw), t: dir(f.t) }));
    } else if (q.pose === 'driver') { // steering levers: he pulls the one on the inside of the turn
      c.turn = mv(c.turn, clamp(s.yv * 2.2, -1, 1), 3); const a = c.turn, l = u => { const e = ease(u); return [0.17, 1.10 - 0.04 * e, 0.43 - 0.17 * e]; }; P = { ...P, hL: l(a), hR: l(-a), dL: [-0.1, 0.5, 0.8], dR: [-0.1, 0.5, 0.8], gL: GRIP.rod, gR: GRIP.rod, tw: 6 * a, neck: [P.neck[0] + 10 * jolt, 0, 0] };
    } else if (q.oi !== undefined) [P, by] = this.outside(c, s, h); else if (q.pose === 'loader') { [P, by] = this.loading(c, s, h); } else if (jolt > 0.02) P = { ...P, lean: P.lean + 10 * jolt, neck: [14 * jolt, 0, 0] };
    if (T.M.footing && q.pose === 'mg' && T.M.turretPivot) P = this.onBed(c, P, s, h, by, cf); else if (!s.far && q.pose !== 'loader') P = this.legs(c, P, s, h, by, cf);
    const lim = LOOKS[q.pose], busy = c.busy || 0; if (foe) yaw = clamp(wrap(brg - by) / D2R, -lim, lim); else if (q.pose === 'driver') yaw *= 0.4; if (q.pose === 'gunner' || q.pose === 'loader') { yaw *= 1 - 0.85 * busy; pit *= 1 - busy; } if (q.pose === 'commander' && c.bino > 0.5) yaw *= 0.6;
    if (first) { c.yaw = yaw; c.pit = pit; } c.yaw = mv(c.yaw, yaw, 150); c.pit = mv(c.pit, pit, 90); c.P = P; m.rotation.y = q.yaw + by; o.set(P, [c.yaw, c.pit]);
  }
  // on the bed of a pick-up, going round with his gun: his feet stay on the bed and step after it, up onto what stands in the way or the rim; where the cab is close
  // behind him he comes nearer to the gun, his hands still on its grips
  onBed(c, P, s, h, by, cf) {
    const T = this.t, { q } = c, tp = T.M.turretPivot, t = T.turretYaw || 0, sn = Math.sin(t), cs = Math.cos(t), p = c.pd && c.at ? c.at : V(...q.p).divideScalar(K), px = tp.x / K, pz = tp.z / K, hull = (x, z) => V(px + (x - px) * cs + (z - pz) * sn, p.y, pz - (x - px) * sn + (z - pz) * cs), ya = q.yaw + by;
    const want = c.pd ? 0 : bodyIn(T.M.footing, d => hull(p.x + Math.sin(ya) * d, p.z + Math.cos(ya) * d)); c.near = c.near === undefined ? want : c.near + clamp(want - c.near, -0.5 * h, 0.5 * h);
    const a = V(p.x + Math.sin(ya) * c.near, p.y, p.z + Math.cos(ya) * c.near), at = hull(a.x, a.z), yaw = ya + t; if (!c.pd) c.m.position.set(a.x * K, q.p[1], a.z * K); c.bed = { at, yaw };
    if (c.near > 0 && !c.pd) P = { ...P, hL: [P.hL[0], P.hL[1], P.hL[2] - c.near / q.s], hR: [P.hR[0], P.hR[1], P.hR[2] - c.near / q.s], lean: P.lean - 20 * c.near };
    if (s.far) return P; const st = { ...(c.pd && c.st || { w: 0.07, f: 0.12, hz: 0, dy: 0 }) }; st.place = standOn(T.M.footing, at, c); const F = stepFeet(c, h, at, yaw, q.s, st), up = F.feet.map(f => f.p.y - at.y - 0.0962 * q.s), low = Math.max(0, Math.min(...up)), hi = Math.max(...up); if (st.walk) P = gait(P, F, c, h);
    const mid = F.L0; void mid; c.up = (c.up || 0) + clamp(Math.min(0.1, low * 0.4) - (c.up || 0), -0.5 * h, 0.5 * h); const w = v => this.toMan(c, v, at.x, at.y, at.z, yaw), fx = F.feet.map(f => w(f.p)), cx = (fx[0].x + fx[1].x) / 2, cz = (fx[0].z + fx[1].z) / 2;
    return { ...P, feet: F.feet.map((f, i) => { const lift = clamp((up[i] - Math.max(0, low)) / 0.3, 0, 1), k = f.k.applyAxisAngle(Y, -yaw); k.x += (i ? -1 : 1) * 0.55 * lift; return { p: fx[i], t: f.t.applyAxisAngle(Y, -yaw), k }; }), hx: F.hx + clamp(cx * 0.5, -0.06, 0.06) + (st.hx || 0), hz: st.hz + clamp(cz * 0.45, -0.07, 0.07), dy: P.dy + st.dy - 0.05 * s.jolt - F.dip - 0.05 * clamp((hi - low) / 0.3, 0, 1) };
  }
  // his legs. On his feet he steps wherever he goes or turns, never slides; seated, his feet shift now and then and brace when the gun fires
  legs(c, P, s, h, by, cf) {
    const { q } = c, k = q.s, id = s.id + q.p[0] * 5 + q.p[2] * 3;
    if (P.feet) return P;
    if (!SEATED.has(q.pose)) {
      if (cf > 0) { c.ft = null; return P; } const ld = q.pose === 'loader', at = ld || c.pd ? c.at : c.home || (c.home = V(...q.p).divideScalar(K)), yaw = ld ? c.yw : q.yaw + by, st = (ld || c.pd) && c.st || { w: 0, f: q.pose === 'mg' ? 0.2 : 0, hz: 0, dy: 0 };
      const F = stepFeet(c, h, at, yaw, k, st), sway = st.f || st.w || F.go ? 0 : 0.028 * clamp(1.6 * Math.sin(s.now * 0.45 + id), -1, 1); c.sway = (c.sway || 0) + clamp(sway - (c.sway || 0), -0.06 * h, 0.06 * h);
      if (st.walk) P = gait(P, F, c, h);
      return { ...P, feet: F.feet.map(f => ({ p: this.toMan(c, f.p, at.x, at.y, at.z, yaw), t: f.t.applyAxisAngle(Y, -yaw), k: f.k.applyAxisAngle(Y, -yaw) })), hx: c.sway + F.hx + (st.hx || 0), hz: st.hz + (P.lean > 20 ? -0.0025 * (P.lean - 20) : 0), dy: P.dy + st.dy - 0.05 * s.jolt - F.dip };
    }
    const w = (e, r) => { const u = (s.now * r + id + e * 0.43) % 1; return u < 0.06 ? ease(u / 0.06) : u < 0.5 ? 1 : u < 0.56 ? 1 - ease((u - 0.5) / 0.06) : 0; }, tap = e => { const u = (s.now * 0.09 + id * 0.7 + e * 0.5) % 1; return u < 0.12 ? Math.max(0, Math.sin(u / 0.12 * Math.PI * 6)) : 0; }, R = { ...P }, tr = q.pose === 'gunner' && s.since < 0.35 ? 1 : 0;
    ['L', 'R'].forEach((e, i) => { const a = P['a' + e], t = P['t' + e], n = P['k' + e], g = w(i, 0.055 + 0.013 * i); R['a' + e] = [a[0] + 0.05 * g, a[1], a[2] + 0.16 * g - 0.12 * s.jolt]; R['k' + e] = [n[0] + 0.06 * g, n[1] + 0.05 * s.jolt, n[2]]; R['t' + e] = [t[0], t[1] + 0.32 * tap(i) + (i ? -0.25 * tr : 0) + 0.3 * s.jolt, t[2]]; });
    return R;
  }
  // a point of the turret (metres) seen by a man at x, y, z turned by yaw
  toMan(c, p, x, y, z, yaw) { return p.clone().sub(v3.set(x, y, z)).applyAxisAngle(Y, -yaw).divideScalar(c.q.s); }
  // the loader: goes to the ready ammunition, takes the next round out of it, carries it to the breech. The rounds are the real ones of breech.js:
  // he moves them (hbr.cs shell, hbr.cc charge) and has his hands on them
  loading(c, s, h) {
    const T = this.t, q = c.q, B = T.hbr, A = B && B.A, f = T.rlF === undefined ? 1 : T.rlF, busy = !!A && f < 1 && (T.puppet || !!T.loading), y0 = q.p[1] / K, home = V(q.p[0] / K, y0, q.p[2] / K), idle = s.jolt > 0.02 ? mix(POSES.stand, POSES.duck, s.jolt * 0.6) : POSES.stand;
    c.busy = busy ? 1 : 0; const at = home.clone(); let yaw = q.yaw, R0 = null, hw = [0, 0], G = null, st = null;
    if (busy && A.kind === 'tray') { const k = f < 0.31 ? 0 : 1, id = k ? 'C' : 'S', a = PICKS.tray[k], b = LAID[k], v = (f - a) / (b - a), [p0, q0] = roundAt(T, id, B.slot || 0);
      const u = ramp(f, k ? 0.32 : 0.03, a - 0.025) * (1 - ramp(v, 0.3, 0.85)), box = V(clamp(p0.x, A.x[0], A.x[1]), y0, A.z); at.lerp(box, u); let yb = Math.atan2(p0.x - box.x, p0.z - box.z); if (yb < 0) yb += Math.PI * 2; yaw += (yb - yaw) * u;
      const [p1, q1] = trayAt(T, id); let p = p0, r = q0, flat = 0;
      if (v > 0) { p = p0.clone(); p.y += 0.38 * ramp(v, 0, 0.3); const g = ramp(v, 0.24, 0.9), m = home.clone().lerp(box, 0.4).add(V(0.36, 1.12, -0.3)), e = p1.clone(); e.y += 0.1 * (1 - ramp(v, 0.86, 1)); p = p.lerp(m, g).lerp(m.lerp(e, g), g); flat = ramp(v, 0.35, 0.85); r = q0.clone().slerp(q1, flat); }
      if (v >= 0 && v < 1) R0 = [k ? B.cc : B.cs, p, r]; if (v >= 1) { p = p1; r = q1; flat = 1; }
      G = this.grips(p, r, T.M.hbr.cal * (k ? 0.6 : 0.5), k ? [[0.0, 0.17], [-0.17, 0.17]] : [[-0.04, 0.16], [-0.22, 0.16]], flat, yaw); hw = [0, 1].map(() => ramp(f, a - 0.05, a) * (1 - ramp(f, b + 0.012, b + 0.05)));
      { const l = ramp(f, a - 0.05, a) * (1 - ramp(v, 0.2, 0.4)), e = ramp(v, 0.7, 0.92) * (1 - ramp(f, b + 0.01, b + 0.04)); st = { w: 0.08 * l + 0.03 * e, f: 0.1 * l + 0.3 * e, hz: 0.07 * e, dy: -0.03 * e }; } // feet apart to lift, a step forward to lay it on the tray
    } else if (busy && A.kind === 'hand') { const a = PICKS.hand[0], v = (f - a) / (PUSHED - a), [p0, q0] = roundAt(T, 'S', B.slot || 0), h2 = B.halfC, g = T.gun.quaternion, pull = ramp(v, 0, 0.3), over = ramp(v, 0.22, 0.62), push = ramp(v, 0.66, 1), p = p0.clone(), r = q0.clone().slerp(g, over), ax = V(0, 0, 1).applyQuaternion(r);
      // (side: hardly any room behind the breech: he keeps beside it and swings the round in, its nose first, straightening it as it goes home)
      const sd = A.side, ln = h2 + T.M.casing.cal * 3.24, tilt = sd ? 1.25 * (1 - ramp(push, 0.04, 0.42)) : 0; if (sd) r.multiply(new THREE.Quaternion().setFromAxisAngle(Y, tilt * over)), ax.set(0, 0, 1).applyQuaternion(r);
      const nz = sd ? -sd - 0.03 + push * (0.25 + h2 + ln) : 0, b1 = sd ? gunPoint(T, V(-Math.sin(tilt) * ln, 0, nz - Math.cos(tilt) * ln)) : gunPoint(T, V(0, 0, -1.62 + push * (0.72 + h2))); p.z -= (sd ? 0.5 : 0.74) * pull; if (sd) p.y += 0.16 * pull * (1 - over); p.lerp(b1, over); p.y += 0.1 * Math.sin(over * Math.PI);
      const on = ramp(f, 0, a) * (1 - ramp(f, PUSHED + 0.02, PUSHED + 0.2)), w = V(p.x - 0.47, y0, p.z + 0.17 + 0.03 * over); if (sd) { const q = over * (1 - ramp(f, PUSHED + 0.03, PUSHED + 0.2)); yaw += Math.PI * (0.76 - 0.2 * push) * q; at.z -= (0.24 - 0.06 * push) * q; at.x -= 0.03 * q; } else { at.lerp(w, on); yaw += Math.PI / 2 * on; } // (beside the round, his face to the gun: so he keeps within the circle the shield turns in, clear of the cab and on the deck)
      if (v >= 0 && f < PUSHED + 0.05) R0 = [B.cs, p, r]; G = this.grips(p, r, T.M.casing.r, [[-0.3, 0.12], [-0.3, 0.12]], 1, yaw); const palm = p.clone().addScaledVector(ax, -h2 - 0.02), d = V(0, 1, 0.15).normalize(), e = ramp(v, 0.6, 0.68);
      G[0].w.lerp(palm.addScaledVector(d, -0.08), e); G[0].d.lerp(d, e); G[0].n.lerp(ax, e); G[0].g = lerpG(GRIP.cup, GRIP.flat, e); hw = [ramp(f, a - 0.06, a) * (1 - ramp(f, PUSHED + 0.01, PUSHED + 0.06)), ramp(f, a - 0.06, a) * (1 - ramp(v, 0.7, 0.85))];
      { const l = ramp(f, a - 0.05, a) * (1 - ramp(v, 0.5, 0.65)); st = { w: 0.07 * l + 0.1 * push * (1 - ramp(f, PUSHED, PUSHED + 0.05)), f: 0, hz: 0, dy: -0.04 * l, hx: 0.06 * push * (1 - ramp(f, PUSHED, PUSHED + 0.05)) }; } // legs apart with the round's weight; his weight goes with the push
    } else if (busy && A.kind === 'shelf') { // a gun open behind: he draws the round out of its rack on this side or that, turns to it, steps sideways with it to the breech and pushes it home
      const a = PICKS.shelf[0], v = (f - a) / (HOME - a), [p0, q0] = roundAt(T, 'S', B.slot || 0), m = p0.x < 0 ? -1 : 1, h2 = B.halfC, zb = p0.z - h2, pull = ramp(v, 0, 0.34), over = ramp(v, 0.36, 0.72), push = ramp(v, 0.76, 1), g = turnQ(T).multiply(T.gun.quaternion);
      const b1 = gunFromHull(T, V(0, 0, A.rear - T.M.casing.len / 2 - T.M.casing.cal * 3.3 - 0.03 + push * (T.M.casing.len + T.M.casing.cal * 3.3 + 0.02))), p = V(p0.x, p0.y, p0.z - (h2 * 2 + T.M.casing.cal * 3.24 + 0.06) * pull), r = q0.clone().slerp(g, over), ax = V(0, 0, 1).applyQuaternion(r);
      p.lerp(b1, over); p.y += 0.06 * Math.sin(over * Math.PI) + 0.012 * ramp(v, 0, 0.06) * (1 - over); // (lifted out of its cradles)
      const go = ramp(f, 0.02, a - 0.03), back = ramp(f, HOME + 0.04, 0.95), rack = V(m * (Math.abs(p0.x) - 0.17 - 0.24 * pull), y0, zb - 0.36 - 0.5 * pull), gunAt = V(-m * 0.47, y0, gunFromHull(T, V(0, 0, A.rear)).z - 0.3), way = (s, e, u) => { const o = s.clone().lerp(e, u); if (s.x * e.x < 0) o.z = Math.min(o.z, Math.max(s.z, e.z) + (gunAt.z - 0.12 - Math.max(s.z, e.z)) * Math.min(1, Math.sin(u * Math.PI) * 1.7)); return o; }; // (round the end of the gun, never through it)
      at.copy(back > 0 ? way(gunAt, home, back) : over > 0 ? rack.lerp(gunAt, over) : way(home, rack, go)); const face = ramp(v, 0.16, 0.5); yaw += m * Math.PI / 2 * face * (1 - back); const off = m > 0 ? [-0.2, 0.08] : [0.08, -0.2], ready = [-h2 + 0.1, -h2 + 0.1], o1 = [0, 1].map(i => ready[i] + (off[i] - ready[i]) * ramp(v, 0.12, 0.4));
      if (v >= 0 && f < HOME + 0.03) R0 = [B.cs, p, r]; G = this.grips(p, r, T.M.casing.r, [o1, o1], 1, yaw, 1 - face); const palm = p.clone().addScaledVector(ax, -h2 - 0.02), d = V(0, 1, 0.15).normalize(), e = ramp(v, 0.74, 0.82), i = m > 0 ? 0 : 1; // (the hand that is further back pushes)
      G[i].w.lerp(palm.addScaledVector(d, -0.08), e); G[i].d.lerp(d, e); G[i].n.lerp(ax, e); G[i].g = lerpG(GRIP.cup, GRIP.flat, e); const on = ramp(f, a - 0.05, a); hw = [0, 0]; hw[i] = on * (1 - ramp(f, HOME + 0.01, HOME + 0.06)); hw[1 - i] = on * (1 - ramp(v, 0.78, 0.9));
      { const l = on * (1 - ramp(v, 0.7, 0.85)); st = { w: 0.06 * l + 0.09 * push * (1 - back), f: 0.12 * on * (1 - face), hz: 0.05 * on * (1 - pull), dy: -0.04 * l }; }
    } else if (A && A.kind === 'karl' && q.role === 'crane') { // at the crane's winch: both hands on the crank
      const d = V(1, -0.1, 0).normalize(), n = V(0, -1, 0), l = [0, 1].map(i => crankGrip(T, i)); if (l[0].z > l[1].z) l.reverse(); hw = busy && f < 0.76 ? [1, 1].map(() => ramp(f, 0, 0.02) * (1 - ramp(f, 0.73, 0.76))) : hw;
      G = l.map(p => ({ w: p.addScaledVector(d, -IN.rod[0]).addScaledVector(n, -IN.rod[1]), d: d.clone(), n: n.clone(), g: GRIP.rod }));
    } else if (busy && A.kind === 'karl') { // shell and charge weigh too much for them: from both sides of the rail they turn them down on it and push along
      const m = home.x < 0 ? -1 : 1, k = f < 0.5 ? 'S' : 'C', e = f < 0.86 ? karlRound(T, k, f) : null, far = v => c.on = clamp((c.on || 0) + clamp(v - (c.on || 0), -3 * h, 3 * h), 0, 1);
      if (e) { const [p, r, go, hl, rad] = e, ax = V(0, 0, 1).applyQuaternion(r), flat = clamp(1 - ax.y, 0, 1); at.z = clamp(p.z + (go > 0 ? -0.1 : 0.2), home.z, home.z + 0.75); const s0 = clamp((at.z - p.z) * flat, -hl * 0.72, hl * 0.6), cp = p.clone().addScaledVector(ax, s0), gone = go > 0 ? Math.abs(at.z - cp.z) : 0;
        far(f > (k === 'S' ? 0.18 : 0.54) && Math.abs(p.x) < 0.14 && gone < 0.3 ? 1 : 0); c.gp = [cp, ax, rad]; } else far(0);
      if (c.at) at.z = c.at.z + clamp(at.z - c.at.z, -1.1 * h, 1.1 * h); // (on foot)
      if (c.on > 0 && c.gp) { st = { w: 0.05 * c.on, f: -m * 0.0 + 0.22 * c.on, hz: 0.05 * c.on, dy: -0.07 * c.on }; hw = [c.on, c.on]; const [cp, ax, rad] = c.gp, n = V(-m * 0.8, -0.6, 0), d = V(-m * 0.6, 0.8, 0); G = [m, -m].map(z => ({ w: cp.clone().addScaledVector(ax, -0.0).add(V(m * rad * 0.8, rad * 0.6, z * -0.17)).addScaledVector(d, -0.08).addScaledVector(n, -0.02), d: d.clone(), n: n.clone() })); }
    }
    // he walks there (his feet: legs, feet.js). st: how he stands to it, { w: wider, f: left foot ahead of the right, hz: his weight forward, dy: knees bent }
    c.at = at; c.yw = yaw; c.m.position.set(at.x * K, q.p[1], at.z * K); c.st = st; let P = s.far ? idle : this.legs(c, idle, s, h, 0, 0);
    if (R0 && c.m.visible) { const [m, p, r] = R0; m.visible = true; m.position.copy(p).multiplyScalar(K); m.quaternion.copy(r); }
    if (!(G && hw[0] + hw[1] > 0) && c.bend > 0) { const dy = c.o.drop(P); P = c.o.hold(P, [0, 1].map(i => { const e = i ? 'R' : 'L', m = i ? -1 : 1, a = P['h' + e], d = P['d' + e], n = P['n' + e]; return { w: V(a[0] * m, a[1] + dy, a[2]), d: V(d[0] * m, d[1], d[2]), n: V(n[0] * m, n[1], n[2]) }; }), c, h); }
    if (G && hw[0] + hw[1] > 0) { const dy = c.o.drop(P); P = c.o.hold(P, G.map((g, i) => { const e = i ? 'R' : 'L', m = i ? -1 : 1, a = P['h' + e], d = P['d' + e], n = P['n' + e], u = hw[i], dir = v => v.applyAxisAngle(Y, -yaw), z = Math.sin(u * Math.PI) * 0.08;
      return { w: V(a[0] * m, a[1] + dy, a[2] + z).lerp(this.toMan(c, g.w, at.x, at.y, at.z, yaw), u), d: V(d[0] * m, d[1], d[2]).lerp(dir(g.d), u), n: V(n[0] * m, n[1], n[2]).lerp(dir(g.n), u), p: [1, -0.5 - 0.3 * u, -0.7], g: lerpG(P['g' + e], g.g || GRIP.cup, u) }; }), c, h); }
    return [P, yaw - q.yaw];
  }
  // on foot to a gun on the ground: walks, climbs, then turns his handwheel or has his hands on the next shell while the gun is loaded
  outside(c, s, h) {
    const T = this.t, E = T.sp.E, r = manReal(T, c.q.oi), f = manAt(T, c.q.oi), turn = wrap(r.yaw - (c.yw ?? r.yaw)), w = c.tv = (c.tv || 0) + clamp(clamp(turn * 7, -4.6, 4.6) - (c.tv || 0), -22 * h, 22 * h); c.yw = (c.yw ?? r.yaw) + (Math.abs(w * h) > Math.abs(turn) ? turn : w * h); c.at = r.p; c.st = { w: r.there ? 0.08 : 0, f: 0, hz: 0, dy: 0, walk: !r.there }; c.m.position.copy(r.p).multiplyScalar(K);
    const mv = (a, b) => a + clamp(b - a, -2.5 * h, 2.5 * h), ready = r.there && Math.abs(turn) < 0.2 && T.alive; const up = r.first ? cupRound(T, r.m) : 0; c.hold = mv(c.hold || 0, ready && up !== null && up < 0.3 && (!r.first || T.loading) ? 1 : 0); c.busy = r.act ? 0.9 : r.walk ? 0.6 : c.hold * (r.first ? 1 : 0.6);
    const idle = s.jolt > 0.02 ? mix(POSES.stand, POSES.duck, s.jolt * 0.6) : POSES.stand; if (r.act && (c.ce || Math.abs(turn) < 0.7)) { c.ce = 1; return [this.climb(c, r, idle, h), c.yw]; } c.ce = 0; c.lb = null; let P = this.legs(c, idle, s, h, 0, 0); if (c.cw) { c.cw = Math.max(0, c.cw - 3.5 * h); if (c.cP) P = blend(P, c.cP, ease(c.cw)); } if (s.far || c.hold <= 0) return [P, c.yw];
    let G; if (r.first) G = this.grips(V(r.m * E.shell[0], E.shell[1] + 0.33 + Math.min(up === null ? 0.3 : up, 0.3), E.shell[2]), Q().setFromAxisAngle(X, -Math.PI / 2), 0.188, [[-0.05, 0.05], [-0.05, 0.05]], 0, f.yaw);
    else { const w = T.sp.wheels[r.m > 0 ? 0 : 1].rotation.x, l = V(0, 0, r.m), d = l.clone().addScaledVector(V(-r.m, 0, 0), 0.35).normalize(), n = V(0, -1, 0), k = V(r.m * (E.wheel[0] + 0.09), E.wheel[1] - Math.sin(w) * 0.2, E.wheel[2] + r.m * Math.cos(w) * 0.2); G = [null, { w: k.addScaledVector(d, -IN.rod[0]).addScaledVector(n, -IN.rod[1]), d, n, g: GRIP.rod }]; }
    const dy = c.o.drop(P), u = ease(c.hold), dir = v => v.applyAxisAngle(Y, -f.yaw);
    P = c.o.hold(P, G.map((g, i) => { const e = i ? 'R' : 'L', m = i ? -1 : 1, a = P['h' + e], d = P['d' + e], n = P['n' + e], w0 = V(a[0] * m, a[1] + dy, a[2]), d0 = V(d[0] * m, d[1], d[2]), n0 = V(n[0] * m, n[1], n[2]); if (!g) return { w: w0, d: d0, n: n0 }; return { w: w0.lerp(this.toMan(c, g.w, f.p.x, f.p.y, f.p.z, f.yaw), u), d: d0.lerp(dir(g.d), u), n: n0.lerp(dir(g.n), u), p: [1, -0.7, -0.6], g: lerpG(P['g' + e], g.g || GRIP.cup, u) }; }), c, h);
    return [P, c.yw];
  }
  // round the rocket pod to its muzzles, and one rocket after the other into it (podload.js)
  podding(c, s, h) {
    const T = this.t, q = c.q, g = podMan(T), o = T.M.gunPivot, at = p => V(o.x / K + p.x, o.y / K + p.y, o.z / K + p.z), by = g.yaw - q.yaw, w = ease(clamp(T.pod.w * 7, 0, 1)); c.pd = 1; c.at = at(g.p); c.at.y = q.p[1] / K; c.m.position.set(c.at.x * K, q.p[1], c.at.z * K); c.st = { w: g.go ? 0 : 0.1, f: g.go ? 0 : 0.1, hz: 0, dy: 0, walk: g.go }; c.busy = g.go ? 0.5 : 0.9;
    const P = mix(POSES.mg, POSES.stand, w); if (s.far || !g.L) { c.gw = 0; return [P, by]; } c.gw = Math.min(1, (c.gw || 0) + h * 4); const dy = c.o.drop(P), yaw = g.yaw, dir = v => v.clone().applyAxisAngle(Y, -yaw);
    return [c.o.hold(P, [g.L, g.R].map((a, i) => { const e = i ? 'R' : 'L', m = i ? -1 : 1, p = P['h' + e], d = P['d' + e], n = P['n' + e], u = ease(a.w ?? 1) * ease(c.gw), k = at(a.c).addScaledVector(a.n, -0.024 - 0.022 * (1 - a.flat)).addScaledVector(a.d, -0.075);
      return { w: V(p[0] * m, p[1] + dy, p[2]).lerp(this.toMan(c, k, c.at.x, c.at.y, c.at.z, yaw), u), d: V(d[0] * m, d[1], d[2]).lerp(dir(a.d), u), n: V(n[0] * m, n[1], n[2]).lerp(dir(a.n), u), p: [0.9, -0.9, -0.5], g: lerpG(P['g' + e], lerpG(GRIP.rod, GRIP.flat, a.flat), u) }; })), by];
  }
  // in a climb (crewout.js): hands and feet on their holds, the back bent as far as it takes
  climb(c, r, idle, h) {
    const { k, u, at } = r.act, L = limbs(k, u, at), yaw = c.yw, man = p => this.toMan(c, p, r.p.x, r.p.y, r.p.z, yaw), s = Math.sin(yaw), cs = Math.cos(yaw), B = c.lb || (c.lb = L.feet.map((f, i) => c.ft && u > 0.02 && c.ft.L[i] ? V(c.ft.L[i].x, r.p.y, c.ft.L[i].z) : f.p.clone()));
    L.feet.forEach((f, i) => { const d = f.p.clone().sub(B[i]), m = 3.6 * h, l = d.length(); B[i].add(l > m ? d.multiplyScalar(m / l) : d); }); // (from where he stood to the first hold no faster than a leg moves)
    c.ft = { at: r.p.clone(), yaw, vx: 0, vz: 0, wait: 0, L: B.map((p, i) => ({ x: p.x, z: p.z, a: yaw + (i ? -0.14 : 0.14), u: 1 })) };
    const feet = B.map((p, i) => { const y = -0.3 + L.feet[i].tip, n = Math.hypot(1, y), q = man(p); q.y += 0.0962; return { p: q, t: V(0, y / n, 1 / n), k: V((i ? -1 : 1) * (0.25 + 1.5 * clamp((q.y - 0.3) / 0.35, 0, 1)), 0.1, 1) }; }), P = { ...idle, feet, lean: L.lean, neck: [idle.neck[0] - L.lean * 0.25 + 8, 0, 0], tw: 0 }, dy = c.o.drop(P);
    L.hands.forEach((H, i) => { if (H.w <= 0) return; const e = i ? 'R' : 'L', m = i ? -1 : 1, top = k === 'ladder', w = man(H.p), to = (a, b) => a.map((v, j) => v + (b[j] - v) * H.w), d = top ? [0.25, 0.1, 1] : [-0.1, 0.1, 1]; w.z -= 0.08; w.y += 0.025; P['h' + e] = to(P['h' + e], [w.x * m, w.y - dy, w.z]); P['d' + e] = to(P['d' + e], d); P['n' + e] = to(P['n' + e], top ? [-0.6, -0.7, 0] : [0, -1, 0.1]); P['p' + e] = to(P['p' + e], [0.8, -0.5, -0.8]); P['g' + e] = lerpG(P['g' + e], top ? GRIP.rod : GRIP.flat, H.w); });
    c.cw = 1; c.cP = P; c.gt = c.sw = 0; return P;
  }
  // both hands on a round at p, turned by r, radius rad: standing (flat 0) held at its sides, lying (1) carried from below; off: [left, right] along its axis, standing and lying
  grips(p, r, rad, off, flat, yaw, end = 0) { // end 0..1: he stands at its end, a hand on either side
    const ax = V(0, 0, 1).applyQuaternion(r), left = V(Math.cos(yaw), 0, -Math.sin(yaw)), fwd = V(Math.sin(yaw), 0, Math.cos(yaw));
    return [1, -1].map((m, i) => { const o = V().addScaledVector(left, m * (1 - flat + 0.75 * flat * end)).addScaledVector(Y, -flat).addScaledVector(fwd, -0.15 * flat * (1 - end)); o.addScaledVector(ax, -o.dot(ax)).normalize(); const d = fwd.clone().addScaledVector(Y, 0.1); d.addScaledVector(o, -d.dot(o)).normalize();
      return { w: p.clone().addScaledVector(ax, off[0][i] + (off[1][i] - off[0][i]) * flat).addScaledVector(o, rad + 0.022).addScaledVector(d, -0.07), d, n: o.multiplyScalar(-1), g: GRIP.cup }; });
  }
}
// what of him stands clear: chest and head, in his part's frame -> [{ id, part, min, max }]
export function crewBoxes(M) {
  if (M._crewBoxes) return M._crewBoxes; const L = [];
  for (const q of [...crewSpots(M), ...helperSpots(M)]) { if (!q.out) continue; const f = K * q.s, top = q.p[1] + (SEATED.has(q.pose) ? H.sit : q.pose === 'loader' ? H.load : H.stand) * f, [x, , z] = q.p, dz = 0.08 * f;
    L.push({ id: q.id, part: q.part, min: [x - 0.13 * f, top - 0.32 * f, z - 0.1 * f], max: [x + 0.13 * f, top, z + 0.2 * f] }, { id: q.id, part: q.part, min: [x - 0.23 * f, Math.min(q.y0, top - 0.5 * f), z + dz - 0.17 * f], max: [x + 0.23 * f, top - 0.32 * f, z + dz + 0.15 * f] }); }
  return M._crewBoxes = L;
}
