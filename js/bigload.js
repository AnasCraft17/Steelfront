// How the two biggest weapons are loaded (the parts: loadkit.js). Everything follows from the share of the loading time that is over (Tank.rlF), so it
// looks the same for every player.
// 28 cm DKM 44: the barrel is laid level and the breech's door swung open; a gantry on the girders lifts a shell out of its cup on the gangway, runs back
// with it, tips it level and lets it down into the trough; the chain rammer pushes it home; then the charge the same way; door shut, barrel up again.
// Scud-B: the empty cradle is laid down, a loader lorry drives up beside it, its two arms lift the new missile over and lay it in the cradle, it drives on.
import * as THREE from 'three';
import { DK, TZM } from './loadkit.js';
const K = 1 / 0.92, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = v => Math.min(1, Math.max(0, v)), sm = (f, a, b) => { const u = clamp((f - a) / (b - a)); return u * u * (3 - 2 * u); }, mix = (a, b, u) => a + (b - a) * u;
// a course of keys [f, value]: eased from one to the next
export const keyed = (L, f) => { if (f <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (f <= L[i][0]) return mix(L[i - 1][1], L[i][1], sm(f, L[i - 1][0], L[i][0])); return L[L.length - 1][1]; };
// ---- 28 cm DKM 44
export const DKL = { level: 0.96, take: 0.2, laid: 0.45, home: 0.55, take2: 0.625, laid2: 0.79, home2: 0.85, refill: [0.64, 0.76] };
const Z0 = DK.park, YS = DK.deck + 0.01 + DK.Ls / 2, YC = DK.deck + 0.01 + DK.Lc / 2, HI = 3.58, TOP = 2.8; // (the middle of a standing shell, of a charge; how high a lying round crosses the girders; the yoke's pins at rest)
const GZ = [[0.07, Z0], [0.13, DK.zs], [0.27, DK.zs], [0.34, Z0], [0.5, Z0], [0.56, DK.zc], [0.67, DK.zc], [0.73, Z0]], GX = [[0.07, 0], [0.13, 1], [0.35, 1], [0.4, 0], [0.5, 0], [0.56, 1], [0.72, 1], [0.76, 0]], GL = [[0.01, 0.06], [0.07, 1], [0.84, 1], [0.91, 0.06]];
const GY = [[0.01, TOP], [0.07, HI], [0.14, HI], [0.19, YS], [0.205, YS], [0.27, HI], [0.4, HI], [0.445, DK.ax], [0.455, DK.ax], [0.5, HI], [0.57, HI], [0.615, YC], [0.63, YC], [0.67, HI], [0.755, HI], [0.785, DK.ax], [0.795, DK.ax], [0.84, HI], [0.91, TOP]];
// the gantry at f: how far along, across (share of the way to the side), raised, the yoke's height
export const gantry = f => ({ z: keyed(GZ, f), x: keyed(GX, f), up: keyed(GL, f) * DK.lift, y: keyed(GY, f) });
const RAM0 = DK.ram, SH = Z0 - DK.Ls / 2, CH = Z0 - DK.Lc / 2, SHZ = 0.1 - DK.Ls / 2, CHZ = -0.88 - DK.Lc / 2; // (the rammer's head: at rest, against a round's base, where it leaves it)
const RAM = [[0.475, RAM0], [0.49, SH], [0.55, SHZ], [0.56, SHZ], [0.615, RAM0], [0.8, RAM0], [0.813, CH], [0.85, CHZ], [0.857, CHZ], [0.9, RAM0]];
// shell and charge at f -> { p, a: how far tipped from standing (0) to level (1), up: hangs on the yoke }, null: fired or in the breech
export function roundsAt(f, s) {
  const g = gantry(f), r = keyed(RAM, f), at = (take, laid, home, z, y, tip, l) => f < take ? { p: V(s * DK.x, y, z), a: 0 } : f < laid ? { p: V(s * DK.x * g.x, g.y, g.z), a: sm(f, ...tip), up: true } : f < home ? { p: V(0, DK.ax, Math.max(Z0, r + l / 2)), a: 1 } : null;
  return [at(DKL.take, DKL.laid, DKL.home, DK.zs, YS, [0.285, 0.335], DK.Ls), at(DKL.take2, DKL.laid2, DKL.home2, DK.zc, YC, [0.68, 0.72], DK.Lc)];
}
function setupDK(t, mk) {
  const T = t.turretMesh, g = (n, par = T) => { const q = new THREE.Group(); par.add(q); mk('ld_' + n, q); return q; }, b = { kind: 'dkm44', side: 1, cups: [] };
  for (const n of ['gb', 'gt', 'gh', 'gy', 'rope', 'tr', 'rh', 'rc']) b[n] = g(n); b.sh = g('sh'); b.ch = g('ch'); g('bo', t.mantletMesh);
  b.dr = g('dr', t.mantletMesh); b.dr.position.set(...DK.door).multiplyScalar(K); b.dl = g('dl', b.dr); b.dl.position.set(-DK.door[0] * K, 0, -0.06 * K);
  for (const s of [1, -1]) b.cups.push({ s, sh: g('sh'), ch: g('ch') }); return b;
}
const ammoLeft = t => t.puppet || !t.ammo ? 9 : Object.values(t.ammo).reduce((a, n) => a + (n || 0), 0) + (t.hullAmmo ? Object.values(t.hullAmmo).reduce((a, n) => a + (n || 0), 0) : 0);
function poseDK(t, b, f) {
  if (f < 1 && b.f >= 1) b.side = -b.side; b.f = f; const s = b.side, G = gantry(f), R = roundsAt(f, s), set = (q, x, y, z) => q.position.set(x, y, z).multiplyScalar(K), busy = f < 1;
  set(b.gb, 0, 0, G.z); set(b.gt, 0, G.up, G.z); set(b.gh, s * DK.x * G.x, G.up, G.z); set(b.gy, s * DK.x * G.x, G.y, G.z); { const a = 3.5 + G.up, e = G.y + DK.yoke + 0.04; set(b.rope, s * DK.x * G.x, a, G.z); b.rope.scale.y = Math.max(0.01, a - e); }
  [[b.sh, R[0]], [b.ch, R[1]]].forEach(([q, r], i) => { const on = q.visible = !!(busy && r && f >= (i ? DKL.take2 : DKL.take)); if (on) { set(q, r.p.x, r.p.y, r.p.z); q.rotation.x = r.a * Math.PI / 2; } });
  // what stands in the cups: the ones that are not being loaded, and new ones coming up through the deck from the platform's magazine
  const left = ammoLeft(t); for (const c of b.cups) { const mine = busy && c.s === s, have = left >= (c.s === s && !busy ? 2 : 1), rise = sm(f, ...DKL.refill); [[c.sh, DK.zs, YS, DKL.take, 0], [c.ch, DK.zc, YC, DKL.take2, 0.04]].forEach(([q, z, y, take, d]) => { const r = mine ? sm(f, DKL.refill[0] + d, DKL.refill[1] + d) : 1, old = mine && f < take; q.visible = old || have && (!mine || r > 0); set(q, c.s * DK.x, y - (old ? 0 : (1 - r) * 1.3), z); }); void rise; }
  const h = keyed(RAM, f); set(b.rh, 0, DK.ax, h); set(b.rc, 0, DK.ax, h - 0.05); b.rc.scale.z = Math.max(0.02, h - RAM0 + 0.05);
  set(b.tr, 0, DK.ax, mix(-2.72, -1.76, sm(f, 0.4, 0.44) * (1 - sm(f, 0.885, 0.91)))); const open = sm(f, 0.11, 0.17) * (1 - sm(f, 0.915, 0.955)); b.dr.rotation.y = open * 1.75; b.dl.rotation.z = -1.5 * (sm(f, 0.085, 0.11) * (1 - sm(f, 0.955, 0.985)));
}
// has the man at this side (+1 left) a round to lay his hands on? -> how far it has been lifted off its cup (m), null: none
export function cupRound(t, m) { const b = t.bl; if (!b || b.kind !== 'dkm44') return 0; const f = b.f; if (f >= 1 || b.side !== m) return b.cups[m > 0 ? 0 : 1].sh.visible ? 0 : null; if (f < 0.215) return Math.max(0, roundsAt(f, m)[0].p.y - YS); return f > DKL.refill[1] + 0.01 ? 0 : null; }

// ---- Scud-B
export const SCL = { come: [0.07, 0.26], jaw0: [0.27, 0.295], lift: [0.3, 0.37], over: [0.37, 0.47], down: [0.475, 0.535], laid: 0.54, jaw1: [0.545, 0.57], back: [0.575, 0.65], go: [0.655, 0.82], up: 0.82, lie: 0.13 };
const X0 = 3.75, MID = 5.45, FAR = 48; // the lorry's distance from the launcher's middle; the missile's middle from its tail; how far off it appears and is gone
function setupScud(t, mk) {
  const b = { kind: 'scud', on: false, wheels: [], arms: [] }, N = new THREE.Group(); b.g = N; const g = (n, par = N, ...p) => { const q = new THREE.Group(); q.position.set(...(p.length ? p : [0, 0, 0])).multiplyScalar(K); par.add(q); mk('ld_' + n, q); return q; };
  g('trk'); for (const z of TZM.wheels) for (const s of [1, -1]) { const p = new THREE.Group(); p.position.set(s * TZM.wx, TZM.wy, z).multiplyScalar(K); N.add(p); b.wheels.push(g('tw', p)); }
  for (const z of TZM.arm) { const a = { z, a1: g('a1', N, TZM.px, TZM.py, z), r1: g('r1', N, TZM.rx, TZM.ry, z + 0.02), r2: g('r2'), hk: g('hk') }; a.a2 = g('a2', a.a1); a.a3 = g('a3', a.a1); a.jaws = [0, 1].map(i => { const h = new THREE.Group(); h.position.set((i ? -1 : 1) * TZM.jaw[0], -TZM.chain - 0.44 + TZM.jaw[1], 0).multiplyScalar(K); h.rotation.y = i * Math.PI; a.hk.add(h); return g('hj', h); }); b.arms.push(a); }
  // the missile on the lorry: the launcher's own, about its middle
  const R = t.rocketMesh; b.rk = new THREE.Group(); b.m = new THREE.Mesh(R.geometry, R.material); b.m.castShadow = true; b.m.matrixAutoUpdate = false; b.m.userData.extra = true; b.rk.add(b.m); N.add(b.rk); b.C = null; N.traverse(o => { o.frustumCulled = false; }); return b;
}
// the missile's frame (its middle, its axis) in the mesh of the launcher, and in the vehicle with the cradle down
function launcherFrame(t, b) {
  const g = t.rocketMesh.geometry; g.computeBoundingBox(); const B = g.boundingBox, tilt = t.M.mis.tilt || 0, c = B.getCenter(V()), m = new THREE.Matrix4(); t.rocketMesh.getMatrixAt(0, m); b.C = new THREE.Matrix4().makeRotationX(-tilt).setPosition(c); b.m.matrix.copy(b.C).invert(); b.m.matrixWorldNeedsUpdate = true; b.at = m.multiply(b.C); return b.at;
}
const Q1 = new THREE.Quaternion(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), P1 = V(), P2 = V(), ONE = V(1, 1, 1), XA = V(1, 0, 0);
function poseScud(t, b, f) {
  const on = f > SCL.come[0] && f < SCL.go[1]; b.f = f; if (on !== b.on) { b.on = on; if (on) t.body.add(b.g); else t.body.remove(b.g); } if (!on) return; const L = launcherFrame(t, b), E = L.elements, mid = P1.setFromMatrixPosition(L).divideScalar(K);
  // the lorry: in from behind, slowing down beside the launcher; away ahead. It follows the ground under its axles
  const u = clamp((f - SCL.come[0]) / (SCL.come[1] - SCL.come[0])), w = clamp((f - SCL.go[0]) / (SCL.go[1] - SCL.go[0])), d = -FAR * (1 - u) ** 1.7 + FAR * w ** 1.7, N = b.g, X = -X0, Z = mid.z + d, W = t.game.world, near = 1 - clamp(Math.abs(d) / 3);
  const body = t.body.matrixWorld, inv = M1.copy(body).invert(), gr = (x, z) => { P2.set(x * K, 0, z * K).applyMatrix4(body); P2.y = W.groundAt(P2.x, P2.z, t.y + 2); return P2.applyMatrix4(inv).y / K; }, A = gr(X + 1.2, Z + 3.4), B = gr(X - 1.2, Z + 3.4), C = gr(X + 1.2, Z - 2.6), D = gr(X - 1.2, Z - 2.6), pitch = -Math.atan((A + B - C - D) / 12), roll = Math.atan((A + C - B - D) / 4.8), h = (A + B + C + D) / 4; void near;
  N.position.set(X, h, Z).multiplyScalar(K); N.rotation.set(pitch, 0, roll, 'YXZ'); N.updateMatrix(); for (const q of b.wheels) q.rotation.x = d / TZM.r;
  // the missile, in the lorry's frame: from its saddles to the cradle
  const G = M2.copy(N.matrix).invert().multiply(L), e = V().setFromMatrixPosition(G).divideScalar(K), qe = new THREE.Quaternion().setFromRotationMatrix(G), go = sm(f, ...SCL.over), top = Math.max(TZM.y, e.y) + 1.0, up = sm(f, ...SCL.lift), dn = sm(f, ...SCL.down), bk = sm(f, ...SCL.back), p = V(mix(0, e.x, go), f < SCL.over[1] ? mix(TZM.y, top, up) : mix(top, e.y, dn), mix(0, e.z, go)); void E;
  b.rk.visible = f < SCL.laid; b.rk.position.copy(p).multiplyScalar(K); b.rk.quaternion.identity().slerp(qe, go);
  const jaw = 1 - sm(f, ...SCL.jaw0) + sm(f, ...SCL.jaw1), ax = V(0, 0, 1).applyQuaternion(b.rk.quaternion);
  for (const a of b.arms) { const c = f < SCL.laid ? p.clone().addScaledVector(ax, a.z) : e.clone().addScaledVector(V(0, 0, 1).applyQuaternion(qe), a.z); // (over the missile's middle line)
    if (f >= SCL.laid) { const k = sm(f, SCL.jaw1[1], SCL.jaw1[1] + 0.03); c.y = mix(c.y, top + 0.2, k) - Math.max(0, bk - 0.55) / 0.45 * (top + 0.2 - TZM.y - 0.3); c.x = mix(c.x, 0, bk); } c.z = a.z;
    const H = V(c.x, c.y + TZM.chain + 0.44, a.z), dx = H.x - TZM.px, dy = H.y - TZM.py, l = Math.hypot(dx, dy), th = Math.atan2(-dx, dy); a.a1.rotation.z = th; a.a2.position.y = Math.max(0.03, (l - TZM.L) / 2) * K; a.a3.position.y = (l - TZM.L) * K; a.hk.position.copy(H).multiplyScalar(K);
    a.jaws.forEach(j => { j.rotation.z = jaw * 1.1; }); const r0 = V(TZM.rx, TZM.ry, a.z + 0.02), r1 = V(0.12, 0.85, 0.02).applyAxisAngle(V(0, 0, 1), th).add(V(TZM.px, TZM.py, a.z)), rz = Math.atan2(-(r1.x - r0.x), r1.y - r0.y); a.r1.rotation.z = a.r2.rotation.z = rz; a.r2.position.copy(r1).multiplyScalar(K); }
}
export function setupBig(t, model, mk) { t.bl = null; const k = t.M.bload; if (!k || !model.parts['ld_' + (k === 'scud' ? 'trk' : 'gb')]) return; t.bl = k === 'scud' ? setupScud(t, mk) : setupDK(t, mk); poseBig(t, 1); }
export function poseBig(t, f) { const b = t.bl; if (!b) return; if (t.sp && t.deploy < 1) f = 1; if (b.kind === 'scud') poseScud(t, b, f); else poseDK(t, b, f); }
// the Scud's missile lies in the cradle again; its clamps stand open until the lorry's arms are away
export const scudLaid = t => (t.rlF === undefined ? 1 : t.rlF) >= SCL.laid;
export const scudClamp = t => { const f = t.rlF === undefined ? 1 : t.rlF; return f < 1 ? sm(f, SCL.come[1] - 0.05, SCL.come[1]) * (1 - sm(f, SCL.back[1] - 0.03, SCL.back[1] + 0.01)) : 0; };
// loading waits: the gun must stand ready, the launcher must stand still with its cradle down; driving off with the lorry beside it starts it over
export function holdBig(t) {
  const b = t.bl; if (!b || !t.loading) return null; if (b.kind === 'dkm44') return t.deploy < 1 ? 'Turunkan meriam dulu: pelurunya dimuat dengan derek di atas meriam' : null;
  const f = 1 - t.reloadT / t.reloadDuration(); if (Math.abs(t.v || 0) > 0.6 || Math.abs(t.yawRate || 0) > 0.2) { if (f > SCL.come[0] && f < SCL.up) t.reloadT = t.reloadDuration() * (1.002 - SCL.come[0]); return f < SCL.up ? 'Berhenti dulu: rudal baru dimuat dari truk pemuat' : null; }
  return f > SCL.lie && f < SCL.up && t.deploy > 0.02 ? 'Berhenti dulu: rudal baru dimuat dari truk pemuat' : null;
}
