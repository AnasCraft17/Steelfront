// The recovery vehicles at work: the Bergepanzer IV and the Sd.Kfz. 9/1 (shapes in recokit.js). Their crane is put up, swung, raised and lets
// its hook down; it lifts engines, crates and blown-off turrets and changes the engine of a damaged friend; the winch takes hold of a wreck,
// hauls it in and tows it to the base; the Bergepanzer's plough clears the way. Metres in the hull's frame (K: to the model's units)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const K = 1 / 0.92, S = 0.92, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = u => { u = clamp(u); return u * u * (3 - 2 * u); }, ramp = (f, a, b) => ease((f - a) / (b - a)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), go = (v, to, d) => v < to ? Math.min(to, v + d) : Math.max(to, v - d);
export const TOW = { reach: 40, gap: 1.7, winch: 1.4, snap: 9, base: 45 }, L0 = 0.34; // m: how far the cable goes, the gap kept, m/s it is wound in, overstretch that breaks it, the base's radius; the hook's shortest rope
const RATE = { a: 0.42, e: 0.22, l: 0.75, x: 0.45 }, UPT = { bergepz4: 7, sdkfz9: 3.5 };
let ROPEM = null, ROPEG = null; const ropeMat = () => ROPEM ||= new THREE.MeshStandardMaterial({ color: 0x1d1c1a, roughness: 0.75, metalness: 0.45 }), ropeGeo = () => ROPEG ||= new THREE.CylinderGeometry(1, 1, 1, 7);
const Y1 = V(0, 1, 0), _d = V(), _q = new THREE.Quaternion();
// a cylinder of one metre laid from a to b
const span = (o, a, b, r) => { _d.subVectors(b, a); const l = _d.length(); o.visible = l > 0.02; if (!o.visible) return; o.position.copy(a).addScaledVector(_d, 0.5); o.quaternion.setFromUnitVectors(Y1, _d.divideScalar(l)); o.scale.set(r, l, r); };
const jibQ = (a, e, out) => { const y = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), x = V(Math.cos(a), 0, -Math.sin(a)); return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
const tubeQ = d => { const y = V(...d).normalize(), x = Math.abs(y.y) > 0.98 ? V(1, 0, 0) : V(0, 1, 0).cross(y).normalize(); if (Math.abs(y.y) > 0.98) x.addScaledVector(y, -x.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };

export function setupReco(t, model, mk) {
  const A = t.M.reco; t.rc = null; if (!A || !model.parts.rc_hook) return; const g = {}, root = new THREE.Group(); root.scale.setScalar(K); t.body.add(root);
  // (the parts were given in the model's units: here they hang under a frame in metres)
  const part = (key, n = key) => { const o = new THREE.Group(); root.add(o); const i = mk('rc_' + key, o); i.scale.setScalar(1 / K); g[n] = o; return o; };
  for (const k of ['mast', 'base', 'jib', 'boom', 's1', 's2', 'hook', 'wheel', 'blade', 'arms']) if (model.parts['rc_' + k]) part(k); if (A.jacks) A.jacks.forEach((p, i) => part('jack', 'jack' + i));
  const rope = () => { const o = new THREE.Mesh(ropeGeo(), ropeMat()); o.castShadow = true; o.userData.extra = true; o.visible = false; root.add(o); return o; };
  t.rc = { A, g, root, up: 0, want: false, a: A.a0, e: A.e0, x: 0, l: L0, blade: 0, bladeWant: false, sw: V(), sv: V(), in: { slew: 0, luff: 0, hoist: 0, ext: 0 }, load: null, tow: null, job: null, auto: null, spin: 0, ropes: { luff: [rope(), rope()], hoist: [rope(), rope()] }, hookP: V(), tip: V(), foot: null, said: 0 };
  poseReco(t);
}
export const jibHinge = (A, a) => V(A.piv[0] + Math.sin(a) * A.hr, A.piv[1] + A.hy, A.piv[2] + Math.cos(a) * A.hr);
const jibTip = (A, a, e, x) => { const l = A.len + x; return jibHinge(A, a).add(V(Math.sin(a) * Math.cos(e) * l, Math.sin(e) * l, Math.cos(a) * Math.cos(e) * l)); };
// the least the jib has to be raised at a bearing: over the cab it has to clear the roof and the machine gunner
const lowest = (A, a) => A.eFront ? A.eMin + (A.eFront - A.eMin) * ease((1.15 - Math.abs(wrap(a))) / 0.35) : A.eMin;
export const clampYaw = (A, a) => A.aSpan ? A.aMid + clamp(wrap(a - A.aMid), -A.aSpan, A.aSpan) : wrap(a);
export function poseReco(t) {
  const r = t.rc; if (!r) return; const { A, g } = r, u = r.up, B = A.tubes, h = jibHinge(A, r.a), tip = jibTip(A, r.a, r.e, r.x), jq = jibQ(r.a, r.e, new THREE.Quaternion());
  const tube = (o, T, m, q1) => { const w = ramp(u, ...T.w), arc = Math.sin(w * Math.PI) * 0.5; o.position.set(...T.s.p).lerp(m, w); o.position.y += arc; o.quaternion.copy(tubeQ(T.s.d)).slerp(q1, w); };
  if (B) { tube(g.mast, B.mast, V(...B.mast.m.p), new THREE.Quaternion().setFromAxisAngle(UP, r.a)); for (const k of ['s1', 's2']) tube(g[k], B[k], V(...B[k].m.p), tubeQ(B[k].m.d)); tube(g.jib, B.jib, h, jq); }
  else { g.base.position.set(...A.piv); g.base.rotation.set(0, r.a, 0); g.jib.position.copy(h); g.jib.quaternion.copy(jq); g.boom.position.copy(h).addScaledVector(V(0, 1, 0).applyQuaternion(jq), r.x); g.boom.quaternion.copy(jq); }
  // the hook hangs under the jib's end (swinging a little); laid on the deck while the tubes are stowed
  const w = B ? ramp(u, 0.94, 1) : 1, hk = tip.clone().add(V(r.sw.x, -r.l, r.sw.z)); r.tip.copy(tip); r.hookP.copy(hk); if (B) { g.hook.position.set(...A.hook0).lerp(hk, w); g.hook.rotation.set((1 - w) * 1.45, (1 - w) * 0.5, 0); } else { g.hook.position.copy(hk); g.hook.rotation.set(0, r.a, 0); }
  const head = V(A.piv[0] + Math.sin(r.a) * A.headR, A.piv[1] + A.headY, A.piv[2] + Math.cos(r.a) * A.headR), sd = V(Math.cos(r.a), 0, -Math.sin(r.a)), on = w > 0.99, two = !B;
  for (const i of [0, 1]) { const q = i ? -1 : 1, L = r.ropes.luff[i], H = r.ropes.hoist[i]; if (!on || (i && !two)) { L.visible = H.visible = false; continue; } const d = two ? sd.clone().multiplyScalar(q * 0.05) : V(); span(L, head.clone().add(d), tip.clone().add(d), 0.011); span(H, tip.clone().add(d), hk.clone().add(d.multiplyScalar(0.7)), 0.01); }
  if (g.wheel) { g.wheel.position.set(...A.wheel); g.wheel.rotation.set(0, r.spin, 0); }
  if (g.blade) { const b = ease(r.blade), P = A.blade, y = P.up + (P.dn - P.up) * b, an = Math.asin(clamp((y) / P.l, -1, 1) * 0.8); g.arms.position.set(...P.p); g.arms.rotation.set(-an, 0, 0); g.blade.position.set(P.p[0], P.p[1] + Math.sin(an) * P.l + (y - Math.sin(an) * P.l) * 1, P.p[2] + Math.cos(an) * P.l + 0.3); }
  if (A.jacks) A.jacks.forEach((p, i) => { const f = r.foot ? r.foot[i] : 0; g['jack' + i].position.set(p[0], p[1] - ramp(u, 0, 1) * clamp(p[1] - A.foot - f, 0, 0.82), p[2]); });
}
// what others see of it, over the network
export const packReco = t => { const r = t.rc; if (!r) return undefined; return [r.up, r.a, r.e, r.x, r.l, r.blade].map(v => +v.toFixed(2)).concat(r.tow ? [r.tow.t.netId || r.tow.t.id, +r.tow.L.toFixed(1), r.tow.end] : [0]).join(); };
export function readReco(t, s, find) {
  const r = t.rc; if (!r || typeof s !== 'string') return; const v = s.split(',').map(Number); if (v.length < 7 || v.some(q => !Number.isFinite(q))) return; r.net = v;
  const o = v[6] ? find(v[6]) : null; if (!o) r.tow = null; else if (!r.tow || r.tow.t !== o) r.tow = { t: o, L: v[7], end: v[8] === -1 ? -1 : 1, run: 0 }; else r.tow.L = v[7];
}

// ---------------------------------------------------------------- loads the crane can lift
const paintG = (g, c) => { if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g; };
const bx = (w, h, l, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(x, y, z); return paintG(g, c); }, cy = (r, h, x, y, z, c, ax = 'y', r2 = r, n = 16) => { const g = new THREE.CylinderGeometry(r2, r, h, n); if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); g.translate(x, y, z); return paintG(g, c); };
const IRON = [0.11, 0.11, 0.105], GREY = [0.2, 0.21, 0.2], ALU = [0.34, 0.34, 0.32], WOODC = [0.2, 0.12, 0.055], CONC = [0.42, 0.41, 0.38], REDC = [0.3, 0.04, 0.02];
const GEO = {}, MATL = () => GEO.m ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });
// origin: the middle of its underside; h: how high its lifting ring is
export const KINDS = {
  engine: { name: 'Mesin V12', mass: 1.0, h: 1.14, draw() { const o = [bx(0.5, 0.34, 1.05, 0, 0.42, 0, GREY), bx(0.62, 0.12, 1.1, 0, 0.2, 0, IRON), bx(0.12, 0.16, 1.5, 0.34, 0.08, 0, WOODC), bx(0.12, 0.16, 1.5, -0.34, 0.08, 0, WOODC), cy(0.24, 0.12, 0, 0.42, -0.58, IRON, 'z'), cy(0.09, 0.14, 0, 0.36, 0.6, IRON, 'z'), cy(0.12, 0.2, 0.2, 0.66, 0.42, ALU), cy(0.12, 0.2, -0.2, 0.66, 0.42, ALU)]; // crankcase on its skid, two banks of six
      for (const s of [1, -1]) { const g = bx(0.24, 0.34, 1.02, 0, 0.17, 0, ALU), c = bx(0.2, 0.05, 0.98, 0, 0.36, 0, IRON); for (const q of [g, c]) { q.rotateZ(-s * 0.52); q.translate(s * 0.12, 0.5, 0); o.push(q); } for (let i = 0; i < 6; i++) { const p = cy(0.035, 0.2, s * 0.42, 0.62, -0.42 + i * 0.165, REDC, 'x'); o.push(p); } o.push(cy(0.055, 1.05, s * 0.5, 0.6, 0.02, REDC, 'z')); } for (const z of [0.3, -0.3]) o.push(cy(0.012, 0.44, 0, 0.98, z / 2, IRON, 'y')); const g = new THREE.TorusGeometry(0.05, 0.014, 7, 16); g.translate(0, 1.1, 0); o.push(paintG(g, IRON)); for (const z of [1, -1]) for (const x of [1, -1]) { const a = V(x * 0.2, 0.86, z * 0.4), b = V(0, 1.08, 0), d = b.clone().sub(a), c = new THREE.CylinderGeometry(0.01, 0.01, d.length(), 6); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y1, d.normalize())); c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); o.push(paintG(c, IRON)); } return o; } },
  gearbox: { name: 'Girboks', mass: 0.7, h: 0.86, draw() { const o = [bx(0.6, 0.46, 0.7, 0, 0.39, 0, GREY), cy(0.26, 0.2, 0, 0.42, 0.42, IRON, 'z'), cy(0.13, 0.5, 0, 0.4, -0.5, IRON, 'z'), bx(0.12, 0.16, 1.1, 0.26, 0.08, 0, WOODC), bx(0.12, 0.16, 1.1, -0.26, 0.08, 0, WOODC), bx(0.3, 0.06, 0.4, 0, 0.65, 0, IRON), cy(0.02, 0.2, 0, 0.74, 0, IRON)]; const g = new THREE.TorusGeometry(0.05, 0.014, 7, 16); g.translate(0, 0.83, 0); o.push(paintG(g, IRON)); for (let i = 0; i < 5; i++) o.push(bx(0.62, 0.38, 0.02, 0, 0.4, -0.28 + i * 0.14, IRON)); return o; } },
  weight: { name: 'Beban beton', mass: 4, h: 1.2, draw() { const o = [bx(1.2, 1.04, 1.2, 0, 0.6, 0, CONC), bx(0.14, 0.1, 1.24, 0.45, 0.05, 0, WOODC), bx(0.14, 0.1, 1.24, -0.45, 0.05, 0, WOODC), bx(1.21, 0.12, 1.21, 0, 0.6, 0, REDC)]; const g = new THREE.TorusGeometry(0.09, 0.02, 8, 18); g.translate(0, 1.14, 0); o.push(paintG(g, IRON)); return o; } },
  crate: { name: 'Peti amunisi', mass: 0.5, h: 0.92, draw() { const o = [bx(1.1, 0.6, 0.8, 0, 0.4, 0, WOODC)]; for (const x of [-0.4, 0.4]) o.push(bx(0.08, 0.64, 0.84, x, 0.4, 0, [0.15, 0.09, 0.04]), bx(0.1, 0.1, 0.84, x, 0.05, 0, WOODC)); for (const s of [1, -1]) for (const z of [1, -1]) { const a = V(s * 0.4, 0.72, z * 0.3), b = V(0, 0.88, 0), d = b.clone().sub(a), c = new THREE.CylinderGeometry(0.008, 0.008, d.length(), 5); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y1, d.normalize())); c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); o.push(paintG(c, IRON)); } const g = new THREE.TorusGeometry(0.045, 0.012, 7, 16); g.translate(0, 0.9, 0); o.push(paintG(g, IRON)); return o; } },
};
export const loadMesh = kind => { const G = GEO[kind] ||= mergeGeometries(KINDS[kind].draw(), false), m = new THREE.Mesh(G, MATL()); m.castShadow = m.receiveShadow = true; return m; };

export class Recovery {
  constructor(g) { this.g = g; this.loads = []; this.cables = new Map(); this.done = []; this.yard = null; }
  clear() { for (const l of this.loads) if (!l.of) this.g.scene.remove(l.o); this.loads = []; for (const c of this.cables.values()) this.g.scene.remove(c); this.cables.clear(); this.done = []; this.yard = null; }
  addLoad(kind, x, z, yaw = 0) { const o = loadMesh(kind), l = { kind, o, h: KINDS[kind].h, mass: KINDS[kind].mass, name: KINDS[kind].name, r: 0.7, vy: 0, held: null, yaw }; o.position.set(x, this.g.world.groundAt(x, z, 200), z); o.rotation.y = yaw; this.g.scene.add(o); this.loads.push(l); return l; }
  // turrets lying about after an explosion can be lifted too
  scan() {
    for (const t of this.g.tanks) { const f = t.flyingTurret; if (!f || !f.rest || f.load) continue; f.obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(f.obj), m = t.M.design && t.M.design.stats && t.M.design.stats.mass, y = f.obj.position.y;
      f.load = { of: t, o: f.obj, h: b.max.y - y + 0.05, low: b.min.y - y, mass: m ? Math.max(1.5, (m.turret || 2) + (m.gun || 1) + (m.turT || 0)) : 20, name: 'Turret', r: 1.4, vy: 0, held: null, yaw: 0 }; this.loads.push(f.load); }
    this.loads = this.loads.filter(l => !l.of || this.g.tanks.includes(l.of));
  }
  world(t, p, out = V()) { return t.body.localToWorld(out.copy(p).multiplyScalar(K)); }
  local(t, p) { return t.body.worldToLocal(p.clone()).divideScalar(K); }
  say(t, m, s = 2) { if (t.isPlayer) this.g.msg(m, s); }
  // -------------------------------------------------- crane
  toggleCrane(t) {
    const r = t.rc; if (!r || !t.alive) return; if (!r.want && Math.abs(t.v) > 0.5) return this.say(t, 'Berhenti dulu untuk memasang derek', 2); if (!r.want && r.tow && r.tow.state === 'reel') return this.say(t, 'Tunggu sampai kabel derek selesai digulung', 2);
    if (r.want && r.load) return this.say(t, 'Turunkan muatan dulu', 2); r.want = !r.want; r.auto = null; r.job = null; r.said = 0; if (r.want && r.bladeWant === false && r.A.jacks) this.feet(t);
    this.g.audio.sfx('metal_fall', t.isPlayer ? null : t.root.position, { vol: 0.2, rate: 0.9, own: t.isPlayer }); this.say(t, r.want ? (r.A.jacks ? 'Kaki penyangga turun, derek disiapkan' : 'Kru memasang derek') : 'Derek dibereskan', 2.5);
  }
  feet(t) { const r = t.rc; r.foot = r.A.jacks.map(p => { const w = this.world(t, V(p[0], p[1], p[2])), y = this.g.world.groundAt(w.x, w.z, w.y); return clamp(this.local(t, V(w.x, y, w.z)).y, -0.3, 0.5); }); }
  ringOf(l) { return V(l.o.position.x, l.o.position.y + l.h, l.o.position.z); }
  // where the crane has to stand to bring its hook's bend to a place in the hull's frame; null: out of reach
  solve(A, p, high = 0) {
    const dx = p.x - A.piv[0], dz = p.z - A.piv[2], R = Math.hypot(dx, dz) - A.hr, a = clampYaw(A, Math.atan2(dx, dz)); if (Math.abs(wrap(a - Math.atan2(dx, dz))) > 0.05) return null; const lo = lowest(A, a), y0 = A.piv[1] + A.hy;
    for (let x = 0; x <= A.ext + 1e-6; x += 0.1) { const c = R / (A.len + x); if (c > Math.cos(lo) || c < Math.cos(A.eMax)) continue; const e = Math.acos(c), l = y0 + Math.sin(e) * (A.len + x) + A.seat - p.y; if (l < L0 + high) continue; return { a, e, x, l }; } return null;
  }
  // the nearest thing it can take hold of
  nearest(t) {
    const r = t.rc, A = r.A; let best = null, bd = 1e9; for (const l of this.loads) { if (l.held) continue; const q = this.ringOf(l), d = Math.hypot(q.x - t.pos.x, q.z - t.pos.z); if (d > 11 || d > bd) continue; const p = this.local(t, q); bd = d; best = { l, p, s: this.solve(A, p) }; } return best;
  }
  patient(t) { let best = null, bd = 1e9; for (const o of this.g.tanks) { if (o === t || !o.alive || o.team !== t.team || Math.abs(o.v) > 0.4 || !(o.needsRepair() || o.crewAlive && o.needsMed())) continue; for (const k of [-0.55, -0.2, 0.2, 0.55]) { const p = this.world2deck(o, k), d = Math.hypot(p.x - t.pos.x, p.z - t.pos.z); if (d > 12) continue; const q = this.local(t, p), A = t.rc.A, u = Math.hypot(q.x - A.piv[0], q.z - A.piv[2]); q.x += (A.piv[0] - q.x) / u * 0.5; q.z += (A.piv[2] - q.z) / u * 0.5; const s = this.solve(A, q.clone().add(V(0, KINDS.engine.h - 0.6, 0))), c = d + (s ? 0 : 50) + (k > -0.5 ? 0.5 : 0); if (c < bd) { bd = c; best = { o, k, p: q, s }; } } } return best; }
  world2deck(o, k = -0.55) { return o.body.localToWorld(V(0, Math.min((o.M.hh || 3) * 0.62, 1.75), -(o.M.hl || 4) * -k)); }
  // the button: hold / let go. The crane swings over by itself; the sticks may always do it by hand
  hookKey(t) {
    const r = t.rc; if (!r || !t.alive) return; if (r.up < 1 || !r.want) return this.say(t, 'Pasang derek dulu', 2); if (r.job) { r.job = null; this.dropJob(t); return this.say(t, 'Perbaikan dihentikan', 1.5); }
    if (r.load) { const l = r.load, w = l.o.position, y = this.g.world.groundAt(w.x, w.z, w.y) - (l.low || 0); r.auto = { put: true, y }; return this.say(t, 'Menurunkan ' + l.name, 1.5); }
    this.scan(); const n = this.nearest(t), P = this.patient(t);
    if (n && n.s && (!P || !P.s || n.p.distanceTo(r.hookP) < P.p.distanceTo(r.hookP))) { if (n.l.mass > r.A.cap) return this.say(t, `Terlalu berat: ${n.l.mass.toFixed(1)} t · derek ini kuat ${r.A.cap} t`, 3); r.auto = { take: n.l, s: n.s, k: 0 }; return this.say(t, 'Kait menuju ' + n.l.name, 1.5); }
    if (P && P.s) { r.job = { o: P.o, k: P.k, t: 0, s: P.s, st: 0 }; return this.say(t, 'Perbaikan lapangan: mengganti mesin', 2.5); }
    this.say(t, n || P ? 'Di luar jangkauan derek: dekatkan kendaraan' : 'Tidak ada muatan atau tank rusak di dekat derek', 2.5);
  }
  dropJob(t) { const r = t.rc; if (r.eng) { this.g.scene.remove(r.eng); r.eng = null; } r.auto = null; }
  // carries the crane towards a place, rope last; true when it is there
  reachTo(r, s, dt, k = 1) { const up = r.l > s.l + 0.05 && Math.abs(wrap(r.a - s.a)) > 0.06 ? Math.min(s.l, 0.9) : null, d = wrap(s.a - r.a); if (up !== null && r.l > up + 0.02) { r.l = go(r.l, up, RATE.l * dt * 1.4); return false; } r.a = clampYaw(r.A, r.a + clamp(d, -RATE.a * dt * k, RATE.a * dt * k)); r.e = go(r.e, Math.max(s.e, lowest(r.A, r.a)), RATE.e * dt * k * 1.4); r.x = go(r.x, s.x, RATE.x * dt * k); if (Math.abs(d) > 0.02 || Math.abs(r.e - s.e) > 0.015 || Math.abs(r.x - s.x) > 0.02) return false; r.l = go(r.l, s.l, RATE.l * dt); return Math.abs(r.l - s.l) < 0.02; }
  crane(t, dt) {
    const r = t.rc, A = r.A, T = UPT[A.kind], was = { a: r.a, tip: r.tip.clone() }; if (r.net) { const [u, a, e, x, l, b] = r.net, f = Math.min(1, dt * 8); r.up += (u - r.up) * f; r.a = wrap(r.a + wrap(a - r.a) * f); r.e += (e - r.e) * f; r.x += (x - r.x) * f; r.l += (l - r.l) * f; r.blade += (b - r.blade) * f; if (r.up > 0.2 && A.jacks && !r.foot) this.feet(t); return; }
    r.blade = go(r.blade, r.bladeWant && t.alive ? 1 : 0, dt / 1.6); if (!t.alive) { if (r.load) this.letGo(t); return; }
    if (!r.want) { // back to its rest, then the tubes come down
      if (r.up <= 0) return; if (r.up >= 1) { const s = { a: A.a0, e: A.e0, x: 0, l: L0 }; r.l = go(r.l, L0, RATE.l * dt * 1.6); if (r.l > 0.9) return; if (!this.reachTo(r, s, dt, 1.3)) return; } r.up = Math.max(0, r.up - dt / T); if (r.up <= 0) r.foot = null; return; }
    if (r.up < 1) { r.up = Math.min(1, r.up + dt / T); if (r.up >= 1) this.say(t, 'Derek siap · tongkat kiri: putar dan naikkan lengan', 4); return; }
    const I = r.in, manual = Math.abs(I.slew) + Math.abs(I.luff) + Math.abs(I.hoist) + Math.abs(I.ext) > 0.05, slow = r.load ? 0.6 : 1;
    if (manual) { if (r.auto && !r.auto.lift) r.auto = null; if (r.job) { r.job = null; this.dropJob(t); } r.a = clampYaw(A, r.a - I.slew * RATE.a * slow * dt); r.x = clamp(r.x + I.ext * RATE.x * dt, 0, A.ext); r.e = clamp(r.e + I.luff * RATE.e * slow * dt, A.eMin, A.eMax); r.l = clamp(r.l - I.hoist * RATE.l * slow * dt, L0, 7); }
    const lo = lowest(A, r.a); if (r.e < lo) r.e = Math.min(lo, r.e + dt * 0.5);
    if (r.auto && r.auto.take) { const q = r.auto, l = q.take; if (l.held || !this.loads.includes(l)) r.auto = null; else if (this.reachTo(r, q.s, dt)) { this.take(t, l); r.auto = { lift: 1.1 }; } }
    else if (r.auto && r.auto.lift) { const d = Math.min(r.auto.lift, RATE.l * 0.5 * dt); r.l = Math.max(L0, r.l - d); r.auto.lift -= d; if (r.auto.lift <= 0 || r.l <= L0) r.auto = null; }
    else if (r.auto && r.auto.put && r.load) { r.l = Math.min(7, r.l + RATE.l * 0.7 * dt); }
    if (r.job) this.job(t, dt);
    // the ground stops the hook, or what hangs on it
    const w = this.world(t, V(r.tip.x, r.tip.y - r.l + A.seat, r.tip.z)), y = this.g.world.groundAt(w.x, w.z, w.y) + (r.load ? r.load.h - (r.load.low !== undefined ? r.load.h + r.load.low - r.load.h : 0) : 0.05), over = (y - w.y) / S; if (over > 0) { r.l = Math.max(L0, r.l - over); if (r.load && r.auto && r.auto.put) this.letGo(t); }
    // the rope swings behind the jib's end
    const m = jibTip(A, r.a, r.e, r.x).sub(was.tip); if (m.length() < 1) { const k = 9.8 / Math.max(0.6, r.l); r.sv.x += (-r.sw.x * k - r.sv.x * 0.9) * dt; r.sv.z += (-r.sw.z * k - r.sv.z * 0.9) * dt; r.sw.x = clamp(r.sw.x + r.sv.x * dt - m.x * 0.8, -0.3, 0.3) ; r.sw.z = clamp(r.sw.z + r.sv.z * dt - m.z * 0.8, -0.3, 0.3); }
    r.spin += (Math.abs(I.hoist) > 0.05 || r.auto || r.job ? 2.4 : 0) * dt * (I.hoist < 0 ? -1 : 1);
  }
  take(t, l) { const r = t.rc; r.load = l; l.held = t; l.yaw = l.o.rotation.y - t.yaw - r.a; l.q0 = l.of ? l.o.quaternion.clone() : null; this.g.audio.clank && this.g.audio.clank(l.o.position, 0.6); this.say(t, `${l.name} terkait · ${l.mass.toFixed(1)} t`, 2); }
  letGo(t) { const r = t.rc, l = r.load; if (!l) return; r.load = null; l.held = null; l.vy = 0; r.auto = null; this.g.audio.clank && this.g.audio.clank(l.o.position, 0.8); this.say(t, l.name + ' diturunkan', 1.6); }
  // field repair of a friend: the crane lifts the old engine out and puts a new one in
  job(t, dt) {
    const r = t.rc, j = r.job, o = j.o, bad = !o.alive || !this.g.tanks.includes(o) || Math.abs(o.v) > 1 || Math.abs(t.v) > 0.5; if (bad) { r.job = null; this.dropJob(t); return this.say(t, 'Perbaikan terputus', 2); } const s = j.s;
    if (j.st === 0) { if (this.reachTo(r, s, dt)) { j.st = 1; j.t = 0; r.eng = loadMesh('engine'); this.g.scene.add(r.eng); this.g.audio.clank && this.g.audio.clank(o.root.position, 0.8); } }
    else { j.t += dt; const T = 11, u = clamp(j.t / T), h = Math.min(1.3, s.l - L0) * (ramp(u, 0, 0.35) - ramp(u, 0.6, 0.95)); r.l = s.l - h; r.a = s.a + (r.A.aSpan ? -0.35 : 0.5) * (ramp(u, 0.3, 0.45) - ramp(u, 0.5, 0.65)); if (Math.random() < dt * 3 && this.g.fx) this.g.fx.sparks(this.world2deck(o, j.k), 5);
      if (u >= 1) { r.job = null; this.dropJob(t); o.finishRepair(); for (const m of Object.values(o.modules)) m.hp = Math.max(m.hp, m.max || 100); if (o.applyWheelMask) o.applyWheelMask(0); o.engineOn = true; r.auto = { lift: 0.8 }; this.g.stats && t.isPlayer && (this.g.stats.fixed = (this.g.stats.fixed || 0) + 1); this.say(t, `${o.name || 'Tank'} selesai diperbaiki`, 3); if (this.onFixed) this.onFixed(t, o); } }
  }
  // -------------------------------------------------- winch and towing
  stern(t) { return this.world(t, V(...t.rc.A.stern)); }
  end(o, s, out = V()) { return o.body.localToWorld(out.set(0, Math.max(0.45, (o.M.cgY || 1) * 0.6) / S, s * ((o.M.hl || 4) - 0.1))); }
  // a wreck of either side, or a friend that cannot drive on
  towable(t, o) { return o !== t && !o.netHidden && !o.remote && !o.evac && !(o.isPlayer && !o.alive) && Math.abs(o.v) < 1.5 && (!o.alive || (o.team === t.team && !o.isPlayer && !o.puppet && (!o.canDrive() || o.stranded || o.modules.engine.hp <= 0))) && ![...this.g.tanks].some(q => q.rc && q.rc.tow && q.rc.tow.t === o); }
  target(t) { const h = this.stern(t); let best = null, bd = TOW.reach; for (const o of this.g.tanks) { if (!this.towable(t, o)) continue; for (const s of [1, -1]) { const d = this.end(o, s).distanceTo(h); if (d < bd) { bd = d; best = { o, s, d }; } } } return best; }
  towKey(t) {
    const r = t.rc; if (!r || !t.alive) return; if (r.tow) { this.release(t); return this.say(t, 'Kabel dilepas', 1.6); }
    const q = this.target(t); if (!q) return this.say(t, `Tidak ada tank rusak dalam ${TOW.reach} m di belakang`, 2.5); this.hitch(t, q.o, q.s, q.d); this.say(t, `Kabel terkait: ${q.o.enemyKind || q.o.M.name || 'tank'} · ${(q.o.mass / 1000).toFixed(0)} t`, 2.5);
  }
  hitch(t, o, s, d) { const H = this.homeOf(); t.rc.tow = { t: o, far: !H || Math.hypot(H.x - o.pos.x, H.z - o.pos.z) > TOW.base, end: s, L: d ?? this.end(o, s).distanceTo(this.stern(t)), run: 0, state: 'reel' }; this.g.audio.clank && this.g.audio.clank(o.root.position, 0.7); }
  douse(o) { o.fire = null; if (this.g.fx.douse && this.g.fx.douse(o.root)) this.g.fx.dust(V(o.pos.x, o.y + 2, o.pos.z), [0.9, 0.9, 0.9], 20, 3, 3, 4); }
  release(t) { const r = t.rc; if (!r.tow) return; const o = r.tow.t; r.tow = null; if (!r.net) t.towF = 0; o.towed = null; }
  tow(t, dt) {
    const r = t.rc, w = r.tow; t.towF = 0; if (!w) return; const o = w.t; if (!t.alive || !this.g.tanks.includes(o) || (o.alive && o.team !== t.team)) return this.release(t); o.towed = t;
    if (!w.cold) { w.cold = true; this.douse(o); } // (nobody hauls a burning tank away)
    const H = this.stern(t), E = this.end(o, w.end), d = V().subVectors(H, E); d.y = 0; const l = d.length() || 1e-3; d.divideScalar(l);
    if (!r.net && w.state === 'reel') { if (Math.abs(t.v) < 2.5) w.L = Math.max(TOW.gap, Math.min(w.L, l + 0.1) - TOW.winch * clamp(r.A.pull * 1000 / o.mass, 0.2, 1.5) * dt); r.spin += dt * 3; if (w.L <= TOW.gap) { w.state = 'tow'; this.say(t, 'Tank rusak siap ditarik ke markas', 2.5); } }
    const over = l - w.L; if (over > 0 && !o.puppet) { if (over > TOW.snap * Math.sqrt((r.A.pull || 20) / 20)) { if (!r.net) { this.release(t); this.say(t, 'Kabel putus! Kaitkan lagi', 2.5); } return; }
      // the pulled end follows the cable: along its length the wreck rolls, sideways it mostly turns
      const f = o.forward.multiplyScalar(w.end), al = d.dot(f), hl = (o.M.hl || 4) * S, sx = d.x - f.x * al, sz = d.z - f.z * al, mv = Math.min(over, dt * 9); o.pos.x += (f.x * al + sx * 0.3) * mv; o.pos.z += (f.z * al + sz * 0.3) * mv; const cr = f.z * d.x - f.x * d.z; o.yaw += cr * mv * 0.7 / hl; o.vL = o.vR = 0;
      if (!o.unseen) for (const side of ['L', 'R']) { const T = o.tracks[side]; if (T && T.g) T.off += al * w.end * mv / S * (o.trackUV ? o.trackUV.k : 1); } for (const wh of o.wheels || []) if (!wh.gone) wh.ang += al * w.end * mv / (wh.spinR * S);
      if (al * mv > 0.004 && this.g.fx.dust && Math.random() < 0.12) this.g.fx.dust(o.pos.clone().setY(o.y + 0.2), [0.32, 0.27, 0.2], 1, 1.4, 0.8, 1); }
    if (over > -0.1 && !r.net) { const own = t.mass * 9.8; t.towF = Math.min(own * 0.34, o.mass * 9.8 * (0.05 + Math.max(0, Math.sin((o.pitch || 0) * w.end)))) + own * 0.12 * Math.max(0, Math.abs(t.v) - 5); if (w.state !== 'reel') w.run += Math.max(0, t.v) * dt; }
  }
  // cable between the two, hanging through when it is slack
  cable(t) {
    let c = this.cables.get(t); const w = t.rc && t.rc.tow; if (!w || !t.root.visible) { if (c) c.visible = false; return; } if (!c) { c = new THREE.InstancedMesh(ropeGeo(), ropeMat(), 9); c.frustumCulled = false; c.castShadow = true; this.g.scene.add(c); this.cables.set(t, c); } c.visible = true;
    const a = this.stern(t), b = this.end(w.t, w.end), l = a.distanceTo(b), sag = Math.min(0.7, Math.sqrt(Math.max(0, w.L - l) + 0.0004 * l * l) * 0.5), n = c.count, P = i => { const u = i / n, p = a.clone().lerp(b, u); p.y -= 4 * u * (1 - u) * sag; p.y = Math.max(p.y, this.g.world.T.heightAt(p.x, p.z) + 0.03); return p; }, m = new THREE.Matrix4(); let p = P(0); for (let i = 0; i < n; i++) { const q = P(i + 1); _d.subVectors(q, p); const s = _d.length(); m.compose(p.clone().lerp(q, 0.5), _q.setFromUnitVectors(Y1, _d.divideScalar(s || 1)), V(0.019, s, 0.019)); c.setMatrixAt(i, m); p = q; } c.instanceMatrix.needsUpdate = true;
  }
  // home with it: a haul long enough counts, the wreck goes to the workshop
  homeOf() { return this.g.base || this.g.basePoint && this.g.basePoint() || null; }
  arrive(t) {
    const r = t.rc, w = r.tow, g = this.g; if (!w || w.state === 'reel' || r.net || !w.far || w.t.evac) return; const at = this.homeOf(); if (!at || Math.hypot(at.x - w.t.pos.x, at.z - w.t.pos.z) > TOW.base) return;
    const o = w.t; o.evac = true; this.release(t); if (t.isPlayer) { g.stats.evac = (g.stats.evac || 0) + 1; if (g.reward && !g.coop.active) { g.reward(150, 400); this.say(t, 'Tank rusak sampai di markas! +150 XP · +400 Kr', 3.5); } else this.say(t, 'Tank rusak sampai di markas!', 3.5); } if (this.onHome) this.onHome(t, o); else if (!g.coop.active && !o.alive) this.done.push({ o, t: 5 });
  }
  // the plough: what lies in front of it is pushed aside
  plough(t, dt) {
    const r = t.rc, W = this.g.world; if (r.blade < 0.9 || !t.alive) { t.ploughing = false; return; } t.ploughing = true; if (t.v < 0.3) return; const f = t.forward, R = t.right, L = (t.M.hl || 3) * S + 0.6;
    for (const d of W.deb || []) { if (!d.on) continue; const x = d.p.x - t.pos.x, z = d.p.z - t.pos.z, a = x * f.x + z * f.z, b = x * R.x + z * R.z; if (a < L - 0.6 || a > L + 0.9 || Math.abs(b) > r.A.blade.w || Math.abs(d.p.y - t.y) > 2) continue; const s = b >= 0 ? 1 : -1; d.sleep = 0; d.v.set(f.x * t.v * 1.1 + R.x * s * 2, 0.7, f.z * t.v * 1.1 + R.z * s * 2); }
    if (this.g.fx.dust && Math.random() < dt * 14) { const s = Math.random() * 2 - 1; this.g.fx.dust(V(t.pos.x + f.x * L + R.x * s * 1.3, t.y + 0.15, t.pos.z + f.z * L + R.z * s * 1.3), [0.34, 0.28, 0.2], 1, 1.3, 0.9, 1.2); }
  }
  update(dt) {
    const g = this.g; if ((this.scanT = (this.scanT || 0) - dt) <= 0) { this.scanT = 1; if (g.tanks.some(t => t.rc)) this.scan(); if (g.mode === 'free' && g.running && g.player && g.player.rc && !this.yard) this.makeYard(g.player); }
    for (const t of g.tanks) if (t.rc) { this.crane(t, dt); this.tow(t, dt); this.arrive(t); this.plough(t, dt); if (t.root.visible) poseReco(t); else { const r = t.rc; r.tip.copy(jibTip(r.A, r.a, r.e, r.x)); r.hookP.copy(r.tip).add(V(r.sw.x, -r.l, r.sw.z)); } this.cable(t);
        if (r_(t).eng) this.hang(t, r_(t).eng, KINDS.engine.h, 0); }
    for (const l of this.loads) { const o = l.o; if (l.held) { if (!g.tanks.includes(l.held) || !l.held.rc || l.held.rc.load !== l) l.held = null; else { this.hang(l.held, o, l.h, l.yaw, l.q0); continue; } }
      const y = g.world.groundAt(o.position.x, o.position.z, o.position.y + 0.5) - (l.low || 0); if (o.position.y > y + 0.01) { l.vy -= 9.8 * dt; o.position.y = Math.max(y, o.position.y + l.vy * dt); if (o.position.y <= y) l.vy = 0; } }
    for (const t of this.cables.keys()) if (!g.tanks.includes(t)) { g.scene.remove(this.cables.get(t)); this.cables.delete(t); }
    for (const d of [...this.done]) { d.t -= dt; if (d.t <= 0) { this.done.splice(this.done.indexOf(d), 1); if (g.tanks.includes(d.o)) g.removeTank(d.o); } }
  }
  hang(t, o, h, yaw, q0) { const r = t.rc, w = this.world(t, V(r.hookP.x, r.hookP.y + r.A.seat, r.hookP.z)); o.position.set(w.x, w.y - h, w.z); if (q0) return; o.rotation.set(0, t.yaw + r.a + yaw, 0); }
  // free drive with a recovery vehicle: something to try it on beside the start (the engine and the assault gun within the crane's reach)
  makeYard(t) {
    const g = this.g, f = t.forward, R = t.right, at = (a, b) => g.spawnSpot(t.pos.x + f.x * a + R.x * b, t.pos.z + f.z * a + R.z * b), put = (x, z, yaw, preset) => { const o = g.spawnTank({ team: t.team, x, z, yaw, camo: g.player.camo, model: 'c', preset, name: 'Sekutu', load: { APFSDS: 0, HEAT: 0, HE: 0, SMOKE: 0 } }); o.manual = false; return o; };
    this.yard = {}; const a = at(70, 14), w = put(a.x, a.z, t.yaw + 0.5, 'pz4j'); w.quiet = true; w.knockOut('Rusak berat'); const far = t.rc.A.kind === 'sdkfz9', by = (a, l) => ({ x: t.pos.x + f.x * a - R.x * l, z: t.pos.z + f.z * a - R.z * l }), b = far ? by(-7.4, 0) : by(-2.2, 3.7), s = put(b.x, b.z, t.yaw, 'stug3g'); s.modules.engine.hp = 0; s.stranded = true; s.modules.trackL.hp = 20; Object.assign(this.yard, { wreck: w, sick: s });
    ['engine', 'gearbox', 'crate', 'weight'].forEach((k, i) => { const p = i ? by(3 - i * 2.6, -5.2) : far ? by(-0.9, 3.9) : by(2.5, 3.1); this.addLoad(k, p.x, p.z, t.yaw); }); g.msg('Latihan evakuasi: tank rusak, StuG mogok, dan muatan ada di dekat markas', 5);
  }
  text(t) { const r = t.rc; if (!r) return ''; if (r.job) return r.job.st ? 'Mengganti mesin' : 'Kait menuju tank rusak'; if (r.up > 0 && r.up < 1) return r.want ? 'Memasang derek' : 'Membereskan derek'; if (r.up >= 1) { if (r.load) return `${r.load.name} · ${r.load.mass.toFixed(1)} t`; const n = this.nearest(t); if (n && n.s && n.l.mass <= r.A.cap) return n.l.name + ' dalam jangkauan'; const P = this.patient(t); if (P && P.s) return 'Tank rusak dalam jangkauan'; return 'Derek siap'; } if (r.tow) return r.tow.state === 'reel' ? `Menggulung kabel · ${r.tow.L.toFixed(0)} m` : `Menarik ${(r.tow.t.mass / 1000).toFixed(0)} t`; const q = this.target(t); return q ? `Tank rusak · ${q.d.toFixed(0)} m` : ''; }
}
const r_ = t => t.rc;
