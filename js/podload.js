// Filling the rocket pod (pod.js) by hand, from the front: the gun is laid level and straight, its man walks round to the cone, takes one S-5 after the other out of
// the box beside him, tail first into a mouth, slides it in and pushes the nose home with his palm; ring by ring, the three tubes of the tip last. Each rocket that
// is in the pod is drawn in its tube. It follows from the number of rockets (mgAmmo) and how far he is (w: on his way, u: with this rocket), so every player sees it
import * as THREE from 'three';
import { FREE, FREE_IN } from './breech.js';
import { POD, TUBES } from './pod.js';
const K = 1 / 0.92, N = TUBES.length, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (f, a, b) => { const u = clamp((f - a) / (b - a)); return u * u * (3 - 2 * u); };
export const PODT = { one: 1.5, walk: 1.7, grab: 0.1, tip: 0.4, home: 0.84, spare: N }, BIN = { x: 0.56, z: 1.0, nose: 0.97 - POD.deck }; // s per rocket, s to walk there; shares of one rocket; spare rockets on board; the box: metres from the pivot
const slot = i => [BIN.x + (i % 4 - 1.5) * 0.058, BIN.z + ((i >> 2) - 1) * 0.06];
let GEO = null;
// an S-5 rocket, its nose at the origin, flying towards +z: yellow head, black ribbed band, grey mottled motor, black nozzle with the folded fins
export function s5Geo() {
  if (GEO) return GEO; const Y = [0.5, 0.36, 0.03], B = [0.012, 0.012, 0.012], A = [0.3, 0.31, 0.31], L = POD.len, P = [[0, 0, 'A'], [0.005, 0.002, 'A'], [0.007, 0.018, 'A'], [0.012, 0.022, Y], [0.0195, 0.06, Y], [0.0222, 0.1, Y], [0.0222, 0.17, Y], [0.0222, 0.171, B]];
  for (let i = 0; i < 9; i++) P.push([i % 2 ? 0.0222 : 0.0208, 0.176 + i * 0.008, B]); P.push([0.0222, 0.243, 'A']); for (let i = 1; i <= 26; i++) P.push([0.0222, 0.243 + i / 26 * 0.49, 'A']); P.push([0.0222, 0.735, B], [0.022, 0.752, B], [0.013, 0.765, B], [0.013, L - 0.045, B], [0.02, L - 0.02, B], [0.02, L, B], [0, L - 0.004, B]);
  const g = new THREE.LatheGeometry(P.map(([r, z]) => new THREE.Vector2(r, z)), 16), c = [], p = g.attributes.position, m = P.length; for (let i = 0; i < p.count; i++) { const q = P[i % m], s = Math.sin(i * 12.9898) * 43758.5453, h = s - Math.floor(s); c.push(...(q[2] === 'A' ? A.map(v => v * (h < 0.4 ? 0.3 : 0.75 + h * 0.5)) : q[2])); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.rotateX(-Math.PI / 2); g.deleteAttribute('uv'); return GEO = g; // (the lathe's +y goes to -z: the nose stays in front)
}
export function setupPod(t) {
  t.pod = null; if (!t.M.rap || t.M.rap.boom !== 's5') return; const p = t.pod = { w: 0, u: 0, hold: 0, sup: 0, on: false, k: -1, kb: -1, n: N, lent: t.M.design.bp.hull.cab !== 'tekub32' }; t.podRes = p.lent ? 0 : PODT.spare; // (lent: on another vehicle, without the box of spare rockets: filled at the base)
  const own = o => { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.userData.extra = true; return o; }, o = t.M.gunPivot, X = new THREE.Matrix4(), at = (par, turn) => { const g = new THREE.Group(); g.position.copy(o); g.scale.setScalar(K); par.add(g); void turn; return g; };
  const I = p.in = own(new THREE.InstancedMesh(s5Geo(), FREE_IN, N)); TUBES.forEach((q, i) => I.setMatrixAt(i, X.makeTranslation(q.x, q.y, q.z))); at(t.gunFrame).add(I);
  const J = p.box = own(new THREE.InstancedMesh(s5Geo(), FREE_IN, 12)), up = new THREE.Matrix4().makeRotationX(-Math.PI / 2); for (let i = 0; i < 12; i++) { const [x, z] = slot(i); J.setMatrixAt(i, X.makeTranslation(x, BIN.nose - (i % 3) * 0.006, z).multiply(up)); } at(t.body).add(J); J.visible = !p.lent;
  p.one = own(new THREE.Mesh(s5Geo(), FREE)); at(t.turretMesh).add(p.one); p.one.visible = false; posePod(t);
}
export const podCount = t => Math.max(0, Math.min(N, Math.floor((t.mgAmmo + 0.5) / t.M.rap.use)));
// held level and straight while he fills it (tank.js: parkLay)
export const podLay = t => t.pod && (t.pod.want || t.pod.w > 0) ? 0 : null;
export const podBusy = t => !!t.pod && t.pod.w > 0;
// where the next rocket leaves: the mouth of the tube filled last -> out (world)
export function podMuzzle(t, out) { const q = TUBES[Math.max(0, podCount(t))] || TUBES[N - 1]; return t.gunFrame.localToWorld(out.set(q.x, q.y, q.out).multiplyScalar(K).add(t.M.gunPivot)); }
// another player's pod: a shot was heard of
export function podShot(t) { if (!t.pod) return; t.mgAmmo = Math.max(0, t.mgAmmo - t.M.rap.use); t.pod.hold = 2; t.pod.w = t.pod.u = 0; t.pod.on = false; }
export function podStep(t, dt) {
  const p = t.pod; if (!p) return; if (!t.alive) { p.one.visible = false; p.want = false; return; }
  if (p.lent) { if (p.sup > 0 && podCount(t) < N) { t.mgAmmo = Math.min(N * t.M.rap.use, t.mgAmmo + t.M.rap.use); p.sup = 0; } posePod(t); return; }
  const me = t.isPlayer && !t.puppet, n = podCount(t), fire = !t.puppet && t.input && t.input.mg && n > 0, slow = Math.abs(t.v || 0) < 2.5, man = !t.modules.gunner || t.modules.gunner.hp > 0; p.hold = fire ? 2 : Math.max(0, p.hold - dt); p.sup = Math.max(0, p.sup - dt); if (fire) p.on = false;
  if (!n && !p.on && p.hold <= 0 && t.podRes > 0) { p.on = true; if (me) t.game.msg(slow ? `Mengisi roket · ${t.podRes} cadangan di bak` : 'Berhenti untuk mengisi roket', 2.5); } if (n >= N || t.podRes <= 0) p.on = false;
  const want = p.want = man && slow && p.hold <= 0 && n < N && (p.sup > 0 || p.on), laid = t.puppet || Math.abs(t.turretYaw) < 0.02 && Math.abs(t.gunElev) < 0.03, q = p.hold > 0 ? 1.8 : 1;
  if (p.u > 0 || want && p.w >= 1 && laid) { const a = p.u; p.u = Math.min(1, p.u + dt * q / PODT.one); if (a < PODT.home && p.u >= PODT.home && n < N) { t.mgAmmo = Math.min(N * t.M.rap.use, t.mgAmmo + t.M.rap.use); if (p.sup <= 0) t.podRes = Math.max(0, t.podRes - 1); if (me) t.game.audio.sfx('thump', null, { vol: 0.2, rate: 1.7, own: true }); } if (p.u >= 1) p.u = 0; }
  else if (want && (laid || p.w < 0.5 && Math.abs(t.turretYaw) < 0.3)) p.w = Math.min(1, p.w + dt / PODT.walk); else if (!want) p.w = Math.max(0, p.w - dt * q / PODT.walk);
  posePod(t);
}
// the rocket in his hands at u, for tube i: { nose, dir } from the pivot; null: none
export function rocketAt(u, i, b = 0) {
  if (u >= PODT.home || u <= 0) return null; const T = TUBES[i], [bx, bz] = slot(b), a = sm(u, PODT.grab, PODT.tip), e = sm(u, 0.2, PODT.tip), l = sm(u, PODT.tip, PODT.home), th = e * Math.PI / 2, dir = V(0, Math.cos(th), Math.sin(th)), z1 = T.out + 0.04 + POD.len;
  const nose = V(bx + (T.x - bx) * sm(u, 0.22, PODT.tip), BIN.nose + (T.y - BIN.nose) * a + Math.sin(a * Math.PI) * 0.34, bz + (z1 - bz) * e); nose.z += (T.z - z1) * l; return { nose, dir, a, e, l, T };
}
const Q0 = new THREE.Quaternion(), Z = V(0, 0, 1);
export function posePod(t) {
  const p = t.pod, n = podCount(t), busy = p.u > 0 && p.u < PODT.home; if (p.k !== n) { p.k = n; p.in.count = n; p.in.visible = n > 0; } const left = Math.min(12, Math.max(p.sup > 0 ? N : 0, t.podRes)), b = busy ? left - 1 : left; if (p.kb !== b) { p.kb = b; p.box.count = Math.max(0, b); p.box.visible = b > 0; }
  const r = busy && n < N ? rocketAt(p.u, n, Math.max(0, left - 1)) : null; p.r = r; p.one.visible = !!r; if (r) { p.one.position.copy(r.nose); p.one.quaternion.copy(Q0.setFromUnitVectors(Z, r.dir)); }
}
// the man: where he stands (from the pivot; y: his soles), which way he faces, and his two hands on the rocket -> { p, yaw, L, R } each hand { c: on the rocket, d, n, w }
const HOME = -0.86, mixV = (a, b, u) => a.clone().lerp(b, u).normalize();
export function podMan(t) {
  const p = t.pod, n = podCount(t), T = TUBES[Math.min(N - 1, n)], zs = 0.56 + (T.out - 0.46) * 0.42, w = p.w, a = sm(w, 0, 0.42), b = clamp((w - 0.3) / 0.7), pos = V(0.61 * a, -POD.deck, HOME + 0.2 * a + (zs - HOME - 0.2) * b * b * (3 - 2 * b)), yaw = -Math.PI / 2 * sm(w, 0.72, 1); p.zs = p.zs === undefined || w < 1 ? pos.z : p.zs + clamp(pos.z - p.zs, -0.012, 0.012); pos.z = p.zs;
  const out = { p: pos, yaw, go: w > 0 && w < 1 }; if (w < 1) return out; const u = p.u, [bx, bz] = slot(Math.max(0, Math.min(12, p.sup > 0 ? 12 : t.podRes) - 1)), r = p.r || { nose: V(bx, BIN.nose, bz), dir: V(0, 1, 0), e: 0, l: 0 };
  // the left hand carries it by the head, slides up to its nose and pushes; afterwards it goes back to the box
  const push = p.r ? sm(u, 0.56, 0.7) : 0, s = Math.max(0.11, (r.nose.z - (pos.z + 0.42)) * r.e), c = r.nose.clone().addScaledVector(r.dir, -s), d = mixV(V(-0.1, 0, 1), V(-0.9, 0.3, 0), r.e), nn = mixV(V(-1, 0, -0.1), V(0.3, 0.9, 0), r.e);
  if (u >= PODT.home) { const k = sm(u, PODT.home, 1); const e = V(T.x, T.y, T.z + 0.012); out.L = { c: e.lerp(V(bx, BIN.nose - 0.11, bz), k).add(V(0.12 * Math.sin(k * Math.PI), 0, 0.1 * Math.sin(k * Math.PI))), d: mixV(V(-0.75, 0.15, -0.5), V(-0.1, 0, 1), k), n: mixV(V(-0.5, 0, -0.85), V(-1, 0, -0.1), k), flat: 1 - k }; }
  else out.L = { c: c.lerp(r.nose.clone().add(V(0, 0, 0.012)), push), d: d.lerp(V(-0.75, 0.15, -0.5), push).normalize(), n: nn.lerp(V(-0.5, 0, -0.85), push).normalize(), flat: push };
  // the right one steadies the tail while it finds the mouth
  const g = p.r ? sm(u, 0.22, 0.38) * (1 - sm(u, 0.56, 0.7)) : 0, zc = Math.max(T.out + 0.1, r.nose.z - POD.len + 0.16); out.R = { c: p.r ? r.nose.clone().addScaledVector(r.dir, -Math.min(0.72, Math.max(0.3, r.e > 0.98 ? r.nose.z - zc : 0.66))) : V(0.3, -0.1, 0.5), d: V(-0.9, 0.3, 0).normalize(), n: V(0.3, 0.9, 0).normalize(), flat: 0, w: g };
  return out;
}
