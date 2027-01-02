// Ammunition for the vehicle in the hall (lobbycrew.js): one man pulls a hand pallet truck with rounds from the store to its side, stands by it for a while
// and takes it back. (Nobody carries or loads the rounds.)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRIP } from './grip.js';
import { gunIdOf } from './shells.js';
import { gunOf } from './design.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, lerp = (a, b, u) => a + (b - a) * u;
const N = 8, DECK = 0.26, BAR = 1.3, HOLD = 0.34, STORE = V(9.4, 0, 19.2); // rounds on the pallet; its deck's height; from its middle to the handle's end; where the hand is behind the man
const tint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const box = (c, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return tint(g, c); }, cyl = (c, r, l, x, y, z, ax = 'x') => { const g = new THREE.CylinderGeometry(r, r, l, 14); if (ax === 'x') g.rotateZ(Math.PI / 2); else if (ax === 'z') g.rotateX(Math.PI / 2); g.translate(x, y, z); return tint(g, c); };

export class AmmoTeam {
  constructor(scene) {
    const mat = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 }), add = (L, to) => { const o = new THREE.Mesh(mergeGeometries(L), mat); o.castShadow = o.receiveShadow = true; to.add(o); return o; }; this.g = new THREE.Group(); scene.add(this.g); this.cart = new THREE.Group(); this.g.add(this.cart);
    // nose to +z: two forks with their rollers, the pump with the steering wheel, on them a wooden pallet with two battens that keep the rounds apart
    const L = []; for (const s of [-1, 1]) L.push(box(0x8f4714, 0.16, 0.05, 1.12, s * 0.2, 0.1, 0), cyl(0x1d1e1f, 0.04, 0.09, s * 0.2, 0.04, -0.48)); L.push(box(0x8f4714, 0.56, 0.3, 0.1, 0, 0.22, 0.61), cyl(0x3b3e40, 0.045, 0.34, 0, 0.3, 0.7, 'y'), cyl(0x1d1e1f, 0.09, 0.13, 0, 0.09, 0.7));
    for (const x of [-0.38, 0, 0.38]) L.push(box(0x7d6440, 0.1, 0.08, 1.1, x, 0.17, 0)); for (let i = 0; i < 7; i++) L.push(box(i % 2 ? 0x94794f : 0x8a7048, 0.86, 0.025, 0.13, 0, 0.222, -0.48 + i * 0.16)); for (const x of [-0.25, 0.25]) L.push(box(0x6e5636, 0.05, 0.045, 1.02, x, DECK, 0)); add(L, this.cart);
    this.bar = new THREE.Group(); this.bar.position.set(0, 0.34, 0.72); this.cart.add(this.bar); add([cyl(0x8f4714, 0.02, 0.86, 0, 0, 0.43, 'z'), cyl(0x1b1c1d, 0.019, 0.3, 0, 0, 0.88)], this.bar);
    this.a = V(); this.h = V(); this.yaw = 0; this.stock = null; this.state = 'load';
  }
  // a new vehicle: what it fires; the pallet already stands beside it
  around(t, R) {
    this.R = R; const G = gunOf(gunIdOf(t.M)) || {}, cal = +G.cal || 0, bp = t.M.design && t.M.design.bp, shell = cal >= 45 && !t.post && !G.rocket && !G.mis; const r = this.r = shell ? clamp(cal / 2000 * 1.12, 0.032, 0.078) : 0.1, l = this.l = shell ? clamp(cal / 1000 * 7.2, 0.5, 0.78) : 0.42; this.shell = shell;
    if (this.stock) { this.cart.remove(this.stock); this.stock.dispose(); this.geo.dispose(); }
    if (shell) { const c = l * 0.56, P = [[0, -l / 2], [r * 1.07, -l / 2], [r * 1.07, -l / 2 + 0.012], [r, -l / 2 + 0.02], [r, -l / 2 + c * 0.9], [r * 0.9, -l / 2 + c], [r * 0.9, 0.16 * l], [r * 0.72, 0.3 * l], [r * 0.4, 0.43 * l], [0, l / 2]].map(([x, y]) => new THREE.Vector2(x, y)), lathe = L => { const g = new THREE.LatheGeometry(L, 14); g.rotateX(Math.PI / 2); return g; }; this.geo = mergeGeometries([tint(lathe(P.slice(0, 6)), 0x8f7030), tint(lathe([P[5], P[6]]), 0x59603f), tint(lathe([P[6], ...P.slice(7)]), 0x8f8f86)]); }
    else this.geo = mergeGeometries([box(0x4a5236, 0.2, 0.19, l, 0, 0, 0), box(0x3c432c, 0.21, 0.03, l + 0.012, 0, 0.1, 0), box(0x23261c, 0.03, 0.025, 0.14, 0, 0.125, 0)]);
    const M = this.stock = new THREE.InstancedMesh(this.geo, this.mat, N); M.castShadow = M.receiveShadow = true; M.frustumCulled = false; const q = new THREE.Matrix4(); for (let i = 0; i < N; i++) M.setMatrixAt(i, q.makeRotationY(Math.PI / 2).setPosition(...this.slot(i).toArray())); this.cart.add(M);
    this.stop = V(R.x + 2.75, 0, (R.z0 + R.z1) / 2 - 1.3); this.park(); this.boss = null;
  }
  // the pallet beside the vehicle
  park() { this.state = 'load'; this.h.copy(this.stop); this.a.set(this.stop.x, 0, this.stop.z + BAR + HOLD); this.yaw = Math.PI; this.lay(); }
  slot(i) { const k = i >> 2, r = this.r, w = this.shell ? Math.max(r * 2.5, 0.15) : 0.25; return V(0, DECK + 0.022 + (this.shell ? r : 0.1) + k * (this.shell ? r * 2.05 : 0.225), ((i % 4) - 1.5) * w); }
  lay() { this.cart.position.copy(this.a).setY(0); this.cart.rotation.y = this.yaw; }
  near(p) { return Math.hypot(p.x - this.a.x, p.z - this.a.z); }
  // who does it: the last man of a team of two or three, the third of a larger one; a man alone has no pallet
  cast(men) { const b = men.length > 2 ? men[2] : men[1] || null; if (b === this.boss) return; if (this.boss) { this.boss.pull = null; this.boss.plan = null; } this.boss = b; this.g.visible = !!b; if (!b) return; this.park(); b.at.copy(this.stop).add(V(0.25, 0, -0.5)); b.ft = null; b.way = []; b.left = 0; }
  // the next thing to do for this man: { at | way, yaw, act, t, end }; null: nothing, he is free
  task(m) {
    if (m !== this.boss) return null; const E = V(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      if (this.state === 'load') return { at: V(this.stop.x + 0.3, 0, this.stop.z - 0.45), yaw: -0.7, act: Math.random() < 0.5 ? 'hips' : 'fold', t: 18, end: () => { this.state = 'back'; } };
      if (this.state === 'back') return { at: this.grip(E), yaw: this.yaw, act: 'stand', t: 0.7, end: () => { this.state = 'tow'; m.pull = 1; } };
      if (this.state === 'tow') { const x = this.stop.x, z = this.stop.z; return { way: [V(x + 0.5, 0, z - 1.3), V(x + 1.9, 0, z - 2), V(x + 3.3, 0, z - 1), V(Math.min(x + 4, 9.4), 0, z + 2), V(9.4, 0, 13), STORE.clone()], yaw: 0, act: 'stand', t: 0.6, end: () => { m.pull = null; this.state = 'fill'; } }; }
      if (this.state === 'fill') return { at: V(STORE.x + 1, 0, STORE.z - BAR - 0.3), yaw: -Math.PI / 2, act: 'work', t: 7, end: () => { this.state = 'come'; } };
      if (this.state === 'come') return { at: this.grip(E), yaw: this.yaw, act: 'stand', t: 0.7, end: () => { this.state = 'ride'; m.pull = 1; } };
      if (this.state === 'ride') { const x = this.stop.x, z = this.stop.z; return { way: [V(8.9, 0, 20.5), V(7.4, 0, 20.6), V(6.5, 0, 19), V(x, 0, Math.max(z + 7, 11)), V(x, 0, z + 2), this.stop.clone()], yaw: Math.PI, act: 'stand', t: 0.6, end: () => { m.pull = null; this.state = 'load'; } }; }
    return null;
  }
  grip(E) { return this.a.clone().addScaledVector(E, BAR + HOLD).setY(0); }
  // ---------------- called for every man before his pose is set: his arm at the handle
  arms(m, P) {
    if (m === this.boss) { m.pu = clamp((m.pu || 0) + (m.pull ? 0.06 : -0.06), 0, 1); if (m.pu > 0) { const w = ease(m.pu), L = (a, b) => a.map((v, i) => v + (b[i] - v) * w); P = { ...P, lean: P.lean + 5 * w, tw: P.tw * (1 - w) - 9 * w, hR: L(P.hR, [0.15, 0.86, -HOLD + 0.06]), dR: L(P.dR, [-0.1, -0.75, -0.65]), nR: L(P.nR, [-0.3, 0.6, -0.7]), pR: L(P.pR, [1, 0.1, -0.5]), gR: GRIP.rod }; } } return P;
  }
  after(m, h) { // the truck goes behind him
    if (m === this.boss) { if (m.pull) { this.h.copy(m.at).add(V(-0.12, 0, -HOLD).applyAxisAngle(Y, m.yaw)); const dx = this.h.x - this.a.x, dz = this.h.z - this.a.z, d = Math.hypot(dx, dz) || 1, yw = Math.atan2(dx, dz), t = Math.atan2(Math.sin(yw - this.yaw), Math.cos(yw - this.yaw)); this.yaw += clamp(t, -2.5 * h, 2.5 * h); const k = (d - BAR) * Math.min(1, h * 12); this.a.x += dx / d * k; this.a.z += dz / d * k; this.lay(); }
      const up = m.pull ? -Math.asin(clamp((0.83 - 0.34) / 0.88, 0, 1)) : -1.25, e = Math.min(1, h * 5); this.bar.rotation.x += (up - this.bar.rotation.x) * e; const sw = m.pull ? clamp(Math.atan2(Math.sin(m.yaw - this.yaw), Math.cos(m.yaw - this.yaw)), -0.5, 0.5) : 0; this.bar.rotation.y += (sw - this.bar.rotation.y) * e; this.bar.rotation.order = 'YXZ'; }
  }
}
