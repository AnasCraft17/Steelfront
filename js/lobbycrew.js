// The crew going about in the hall of the main menu: they walk round the vehicle, stop, look it over, bend down to its wheels, work at the bench.
// One leans against its front, one drinks his coffee beside him (lobbybreak.js); with few men one does it all.
// They are the men of crew.js, walking as walk.js says; fewer of them on weak phones.
import * as THREE from 'three';
import { Man, POSES, crewReady, crewSkin, mix } from './crew.js';
import { kitGeo, kitOf } from './crewkit.js';
import { walk } from './walk.js';
import { S as CFG } from './config.js';
import { AmmoTeam } from './lobbyammo.js';
import { carry, drink, frontOf } from './lobbybreak.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = u => u * u * (3 - 2 * u), mv = (a, b, d) => a + clamp(b - a, -d, d);
export const crewCount = () => CFG.gfx.texture < 1 ? 1 : CFG.preset === 'Low' || CFG.gfx.pixel < 0.9 ? 2 : CFG.gfx.texture > 1 ? 5 : 4;
const S = POSES.stand, LOOK = { ...S, lean: 0, hL: [0.1, 1.17, 0.27], hR: [0.13, 1.14, 0.25], dL: [-0.9, 0.1, 0.35], dR: [-0.9, 0.05, 0.35], nL: [0, 0, -1], nR: [0, 0, -1], pL: [1, -0.8, -0.3], pR: [1, -0.8, -0.3] }; // arms folded before him
const DOES = {
  lean: { P: { ...LOOK, neck: [5, 0, 0] }, t: [40, 75] }, // (how far back: step())
  coffee: { P: { ...S, lean: 0, hL: [0.2, 1.05, 0.06], dL: [-0.75, -0.35, 0.5], nL: [-0.5, 0, -0.9], pL: [1, 0, -0.5] }, t: [25, 45] },
  stand: { P: S, t: [3, 6] }, fold: { P: LOOK, t: [5, 10] },
  hips: { P: { ...S, lean: -1, hL: [0.2, 1.05, 0.06], hR: [0.2, 1.05, 0.06], dL: [-0.75, -0.35, 0.5], dR: [-0.75, -0.35, 0.5], nL: [-0.5, 0, -0.9], nR: [-0.5, 0, -0.9], pL: [1, 0, -0.5], pR: [1, 0, -0.5] }, t: [4, 8] },
  bend: { P: { ...S, lean: 46, neck: [-16, 0, 0], head: [-8, 0, 0], kL: [0.2, -0.9, 0.36], kR: [0.2, -0.9, 0.36], aL: [0, -0.96, -0.22], aR: [0, -0.96, -0.22], hL: [0.2, 0.66, 0.34], hR: [0.2, 0.66, 0.34], dL: [-0.2, -0.75, 0.6], dR: [-0.2, -0.75, 0.6], nL: [0, -0.6, -0.8], nR: [0, -0.6, -0.8], pL: [1, 0.3, -0.5], pR: [1, 0.3, -0.5] }, t: [4, 7] },
  point: { P: { ...S, hR: [0.16, 1.5, 0.5], dR: [-0.1, 0.25, 1], nR: [-0.2, -1, 0], pR: [0.6, -1, -0.2] }, t: [2.5, 4] },
  squat: { P: { ...S, dy: -0.44, lean: 24, neck: [-6, 0, 0], head: [-4, 0, 0], hL: [0.16, 1.05, 0.5], hR: [0.13, 1.16, 0.5], dL: [-0.2, 0.1, 1], dR: [-0.2, 0.25, 1], nL: [0, -0.5, 1], nR: [0, -0.5, 1], pL: [1, -0.6, -0.4], pR: [1, -0.6, -0.4] }, t: [4, 7], move: 1 },
  touch: { P: { ...S, lean: 7, neck: [-4, 0, 0], hR: [0.16, 1.36, 0.47], dR: [-0.1, 0.55, 0.85], nR: [0, -0.5, 1], pR: [1, -0.7, -0.3] }, t: [3, 5], move: 1 },
  work: { P: { ...S, lean: 20, neck: [12, 0, 0], hL: [0.17, 1.12, 0.42], hR: [0.17, 1.12, 0.42], dL: [-0.3, -0.2, 1], dR: [-0.3, -0.2, 1], nL: [0, -1, 0], nR: [0, -1, 0], pL: [1, -0.7, -0.5], pR: [1, -0.7, -0.5] }, t: [7, 13], move: 1 },
};
// places along the walls: where he stands, which way he looks
const SPOTS = [[-12.15, 13.2, -Math.PI / 2, 'work'], [-12.15, 15.4, -Math.PI / 2, 'work'], [-11.3, 7, -Math.PI / 2, 'hips'], [-11.3, -2.2, -Math.PI / 2, 'work'], [11.15, 5.6, Math.PI / 2, 'hips'], [10.9, -6.4, Math.PI / 2, 'fold'], [11.2, 14.4, Math.PI / 4, 'fold']];

export class LobbyCrew {
  constructor(scene) { this.g = new THREE.Group(); scene.add(this.g); this.men = []; this.ammo = new AmmoTeam(this.g); this.R = { x: 2, z0: -4, z1: 4 }; }
  // the room the vehicle takes up on the floor, up to a man's height; what he wears is its army's
  around(t) {
    this.tank = t; t.root.updateMatrixWorld(true); const w = V(); let x = 1.2, z0 = -2, z1 = 2;
    t.root.traverse(o => { if (!o.isMesh || !o.visible || o.userData.crew || !o.geometry.attributes.position) return; const P = o.geometry.attributes.position, s = Math.max(1, Math.floor(P.count / 400)); for (let i = 0; i < P.count; i += s) { w.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (w.y > 2.05 || w.y < -0.2) continue; x = Math.max(x, Math.abs(w.x)); z0 = Math.min(z0, w.z); z1 = Math.max(z1, w.z); } });
    this.R = { x: Math.min(x, 6), z0: Math.max(z0, -15), z1: Math.min(z1, 15) }; this.dock = frontOf(t, this.R); this.ammo.around(t, this.R); this.kit = kitOf(t.M, 'loader'); for (const m of this.men) { if (m.o.kit !== this.kit) { m.o.kit = this.kit; m.o.geo = kitGeo(this.kit, false, true); m.o.m.geometry = m.o.geo; } if (this.inside(m.at, 0.45)) { m.at.copy(this.out(m.at, 1)); m.ft = null; m.way = []; } m.plan = m.task = m.carry = m.pull = m.goal = null; m.left = 0; if (m.way.length) m.way = []; this.settle(m); }
  }
  // ---------------- a break. What each is there for: 'lean', 'coffee', 'both' (one of few), or nothing of the kind
  role(m) { const i = this.men.indexOf(m), n = this.men.length; return n < 3 ? (i ? '' : 'both') : i === 1 ? 'coffee' : i === 3 ? 'lean' : ''; }
  spot(act) { const D = this.dock, R = this.R; if (act === 'lean' && D) return { at: V(D.x, 0, D.z), yaw: 0, act }; const s = D ? Math.sign(D.x) : -1, z = D ? Math.min(D.zf + 0.55, R.z1) : R.z1 - 0.4, x = s * (R.x + 0.85); return { at: V(x, 0, z), yaw: Math.atan2((D ? D.x : 0) - x, (D ? D.z : z) - z) * 0.75, act: 'coffee' }; }
  settle(m) { // he is at it already when the picture opens
    const r = this.role(m); m.brk = 0; if (!r) return; const q = this.spot(r === 'coffee' ? 'coffee' : 'lean'); m.mug = r !== 'lean' || q.act === 'coffee'; m.at.copy(q.at); m.goal = q.at; m.yaw = m.face = q.yaw; m.act = q.act; m.v = 0; m.w = 1; m.ft = m.wk = null; m.dk = q.act === 'lean'; m.way = []; m.left = 35 + Math.random() * 25; m.brk = 1; }
  docked(m) { const D = this.dock; return !!D && !!m.dk && Math.abs(m.at.x - D.x) < 0.5 && m.at.z > D.z - 0.12 && m.at.z < D.out + 0.3; } // in the lane beside the gun, where he may be
  route(m, b) { const D = this.dock, L = []; let a = m.at; if (D && this.docked(m) && this.inside(a, 0.6)) { a = V(D.x, 0, D.out); L.push(a); } if (D && b.x === D.x && b.z === D.z) { m.dk = 1; return [...L, ...(L.length ? [] : this.path(a, V(D.x, 0, D.out))), b]; } return [...L, ...this.path(a, b)]; }
  rest(m) { // the next part of his break; null: something else now
    const r = this.role(m), n = m.brk++; if (!r) return null; const bench = on => ({ ...this.bench(), act: 'work', stay: 5, end: () => { m.mug = on; m.hold = 0; } });
    if (r === 'lean') return n % 3 === 0 ? this.spot('lean') : null; if (r === 'coffee') return n % 3 === 0 ? this.spot('coffee') : n % 3 === 1 ? null : bench(true);
    return [this.spot('lean'), this.spot('coffee'), bench(false), null, null, null, null, bench(true)][n % 8]; }
  bench() { const s = SPOTS[this.men.length > 2 ? 1 : 0]; return { at: V(s[0], 0, s[1]), yaw: s[2] }; }
  inside(p, d) { const R = this.R; return Math.abs(p.x) < R.x + d && p.z > R.z0 - d && p.z < R.z1 + d; }
  out(p, d) { const R = this.R, c = [[(p.x < 0 ? -1 : 1) * (R.x + d), p.z], [p.x, R.z1 + d], [p.x, R.z0 - d]]; c.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z)); return V(c[0][0], 0, c[0][1]); }
  clear(a, b, d = 0.6) { const n = Math.ceil(a.distanceTo(b) / 0.25), p = V(); for (let i = 0; i <= n; i++) if (this.inside(p.copy(a).lerp(b, n ? i / n : 0), d)) return false; return true; }
  path(a, b) { // straight there, or round the vehicle's corners
    if (this.clear(a, b)) return [b]; const R = this.R, d = 1.1, C = [V(R.x + d, 0, R.z1 + d), V(R.x + d, 0, R.z0 - d), V(-R.x - d, 0, R.z0 - d), V(-R.x - d, 0, R.z1 + d)]; let best = null, bl = 1e9;
    for (let i = 0; i < 4; i++) for (const s of [1, 3]) for (let n = 1; n <= 3; n++) { const L = []; for (let j = 0; j < n; j++) L.push(C[(i + j * s) % 4]); if (!this.clear(a, L[0]) || !this.clear(L[n - 1], b)) continue; let l = a.distanceTo(L[0]) + L[n - 1].distanceTo(b); for (let j = 1; j < n; j++) l += L[j].distanceTo(L[j - 1]); if (l < bl) { bl = l; best = [...L.map(v => v.clone()), b]; } } return best || [b];
  }
  // now and then one of them checks the vehicle: along one side from wheel to wheel, a look at the front or the back, and along the other side
  round(m) {
    const R = this.R, L = [], s0 = m.at.x < 0 ? -1 : 1, f = m.at.z > (R.z0 + R.z1) / 2 ? 1 : -1, len = R.z1 - R.z0, side = (s, dir, n) => { for (let i = 0; i < n; i++) { const u = (i + 0.35 + Math.random() * 0.3) / n, act = i % 2 ? 'touch' : Math.random() < 0.75 ? 'squat' : 'bend'; L.push({ at: V(s * (R.x + (act === 'bend' ? 0.7 : 0.56)), 0, dir > 0 ? R.z0 + 0.5 + u * (len - 1) : R.z1 - 0.5 - u * (len - 1)), yaw: -s * Math.PI / 2, act }); } };
    side(s0, -f, len > 9 ? 4 : 3); const e = -f; L.push({ at: V(0.5 * s0, 0, e > 0 ? R.z1 + 0.9 : R.z0 - 0.9), yaw: e > 0 ? Math.PI : 0, act: 'bend' }); side(-s0, f, 2); L.push({ at: V(-s0 * (R.x + 2.2), 0, (R.z0 + R.z1) / 2), yaw: s0 * Math.PI / 2, act: 'fold' }); return L;
  }
  next(m) { // where he goes now, and what he does there
    const T = m.task = this.ammo.task(m); if (T) { m.goal = T.way ? T.way[T.way.length - 1] : T.at; m.face = T.yaw; m.act = T.act; m.way = T.way || this.route(m, m.goal); m.left = 0; m.plan = null; return; }
    const B = m.plan && m.plan.length ? null : this.rest(m); if (B) { m.goal = B.at; m.face = B.yaw; m.act = B.act; m.stay = B.stay || 0; m.done = B.end || null; m.way = this.route(m, B.at); m.left = 0; return; } m.stay = 0;
    if (!m.mug && (!m.plan || !m.plan.length)) { m.rest = (m.rest ?? 1) - 1; if (m.rest < 0 && !this.men.some(o => o !== m && o.plan && o.plan.length)) { m.plan = this.round(m); m.rest = 2 + Math.floor(Math.random() * 3); } }
    if (m.plan && m.plan.length) { const q = m.plan.shift(); m.goal = q.at; m.face = q.yaw; m.act = q.act; m.way = this.route(m, m.goal); m.left = 0; return; }
    const R = this.R, r = Math.random(), free = p => this.men.every(o => o === m || (o.goal || o.at).distanceTo(p) > 1.6) && (!this.ammo.boss || this.ammo.near(p) > 1.9); let at, yaw, act;
    for (let k = 0; k < 8; k++) {
      if (r < 0.22) { const s = SPOTS[Math.floor(Math.random() * SPOTS.length)]; if (Math.abs(s[0]) < R.x + 0.9) continue; at = V(s[0], 0, s[1]); yaw = s[2]; act = s[3]; }
      else { const s = Math.random() < 0.5 ? -1 : 1, e = Math.random(); act = ['fold', 'hips', 'stand', 'point', 'bend', 'bend'][Math.floor(Math.random() * 6)]; const d = act === 'bend' ? 0.75 : 1.1 + Math.random() * 1.3; if (e < 0.72) { at = V(s * (R.x + d), 0, R.z0 + 0.6 + Math.random() * (R.z1 - R.z0 - 1.2)); yaw = -s * Math.PI / 2; } else { const f = e < 0.86; at = V((Math.random() - 0.5) * R.x, 0, f ? R.z1 + d + 0.3 : R.z0 - d - 0.3); yaw = f ? Math.PI : 0; } if (m.mug && act === 'bend') at.x += Math.sign(at.x) * 0.6; if (act !== 'bend') yaw += (Math.random() - 0.5) * 0.5; }
      if (free(at)) break; } m.goal = at || m.at.clone(); m.face = yaw ?? m.yaw; m.act = m.mug ? 'coffee' : act || 'stand'; m.way = this.route(m, m.goal); m.left = 0;
  }
  add(i) {
    const o = new Man(false, crewSkin(false), this.kit || 'nato'), R = this.R, m = { o, at: V((i % 2 ? -1 : 1) * (R.x + 1.5), 0, [2.5, -2, 0.5][i % 3]), yaw: i, v: 0, way: [], left: 2 + i * 1.5, act: i % 2 ? 'hips' : 'fold', w: 1, P: S, now: i * 7, id: i * 2.3, look: [0, 0], rest: i ? 2 + i : 0 }; m.face = m.at.x > 0 ? -Math.PI / 2 : Math.PI / 2; m.yaw = m.face; m.brk = 0;
    o.m.castShadow = true; o.m.receiveShadow = true; o.m.userData.crew = true; this.g.add(o.m); this.men.push(m); m.fresh = 1;
  }
  update(t, dt, on) {
    this.g.visible = on; if (!on || !crewReady() || !t) return; if (t !== this.tank) this.around(t); const n = crewCount(); if (this.men.length < n) { while (this.men.length < n) this.add(this.men.length); for (const m of this.men) if (m.fresh) { m.fresh = 0; this.settle(m); } } while (this.men.length > n) { const m = this.men.pop(); this.g.remove(m.o.m); if (m.cup) this.g.remove(m.cup); m.o.dispose(); }
    this.ammo.cast(this.men); for (const m of this.men) this.step(m, Math.min(dt, 0.1));
  }
  step(m, h) {
    m.now += h; let want = 0, yaw = m.face; const top = 1.2 + 0.1 * Math.sin(m.id * 3); /* (each his own pace) */ const to = m.way[0];
    if (to) { const dx = to.x - m.at.x, dz = to.z - m.at.z, d = Math.hypot(dx, dz), last = m.way.length === 1; if (d < (last ? 0.06 : 0.55)) { m.way.shift(); if (last) { const q = DOES[m.act].t; m.left = m.task ? m.task.t : m.stay ? m.stay : q[0] + Math.random() * (q[1] - q[0]); } } else { yaw = Math.atan2(dx, dz); const turn = Math.abs(wrap(yaw - m.yaw)); want = (last ? Math.min(top, 0.28 + d * 1.1) : top) * clamp(1.3 - turn, 0, 1); } }
    else { const T = m.task; if (!T || Math.abs(wrap(m.face - m.yaw)) < 0.12 || m.left < T.t) { m.left -= h; if (T && T.tick && m.left > -h) T.tick(clamp(1 - m.left / T.t, 0, 1)); } if (m.left <= 0 && T) { m.task = null; if (T.end) T.end(); } if (!T && m.done && m.left <= 1.5) { m.done(); m.done = null; } if (m.left <= 0 && m.w < (T ? 0.9 : 0.05) || m.left <= 0 && T && m.act === 'stand') this.next(m); } // (first he straightens up)
    // he gives way to the others, and to the pallet
    let px = 0, pz = 0; const A0 = this.ammo; if (to && A0.boss && m !== A0.boss) { const dx = m.at.x - A0.a.x, dz = m.at.z - A0.a.z, d = Math.hypot(dx, dz) || 1; if (d < 1.35) { const k = (1.35 - d) * 2.2; px += (dx / d + dz / d * 0.8) * k; pz += (dz / d - dx / d * 0.8) * k; } } for (const o of this.men) { if (o === m || m.pull) continue; const dx = m.at.x - o.at.x, dz = m.at.z - o.at.z, d = Math.hypot(dx, dz) || 1; if (d < 1.1 && to) { const k = (1.1 - d) * 1.6; px += (dx / d + dz / d * 0.8) * k; pz += (dz / d - dx / d * 0.8) * k; want *= 0.6; } }
    const tv = clamp(wrap(yaw - m.yaw) * 5, -3.2, 3.2); m.tv = mv(m.tv || 0, tv, 16 * h); m.yaw = wrap(m.yaw + m.tv * h); m.v = mv(m.v, want, 1.8 * h); m.at.x += (Math.sin(m.yaw) * m.v + px) * h; m.at.z += (Math.cos(m.yaw) * m.v + pz) * h; if (this.inside(m.at, 0.5) && !this.docked(m)) { const q = this.out(m.at, 0.5); m.at.x = q.x; m.at.z = q.z; }
    if (m.dk && m.act !== 'lean' && !this.inside(m.at, 0.5)) m.dk = 0; const A = DOES[m.act], still = !m.way.length && m.left > 0 && Math.abs(wrap(m.face - m.yaw)) < 0.25; m.w = mv(m.w, still ? 1 : 0, h * 1.5); let P = mix(S, A.P, ease(m.w)); if (P.mixRel) P = S; if (m.act === 'lean' && this.dock) P = { ...P, lean: P.lean + this.dock.lean * ease(m.w) };
    if (A.move && m.w > 0.5) { const a = Math.sin(m.now * 3.1 + m.id), b = Math.sin(m.now * 2.3 + m.id * 2), k = m.w * 0.05; P = { ...P, hL: [P.hL[0] + k * 0.6 * b, P.hL[1] + k * 0.3 * a, P.hL[2] + k * b], hR: [P.hR[0] + k * a, P.hR[1], P.hR[2] + k * a] }; }
    const F = walk(m, h, P), hz = m.act === 'lean' && this.dock ? this.dock.hz * ease(m.w) : 0; P = this.ammo.arms(m, F.P); if (hz) { P = { ...P, hL: [P.hL[0], P.hL[1], P.hL[2] + hz - 0.05 * m.w], hR: [P.hR[0], P.hR[1], P.hR[2] + hz - 0.05 * m.w], hz }; } if (m.mug) P = drink(m, P, h, still && m.act !== 'work'); const loc = p => p.sub(m.at).applyAxisAngle(Y, -m.yaw), br = Math.sin(m.now * 1.5 + m.id) * 0.6, sway = still ? 0.02 * Math.sin(m.now * 0.45 + m.id) : 0; m.sw1 = mv(m.sw1 || 0, sway, 0.05 * h);
    P = { ...P, lean: P.lean + br * 0.5, feet: F.feet.map(f => ({ p: loc(f.p), t: f.t.applyAxisAngle(Y, -m.yaw), k: f.k.applyAxisAngle(Y, -m.yaw) })), hx: F.hx + m.sw1, hz: hz || (P.lean > 20 ? -0.0025 * (P.lean - 20) : 0), dy: P.dy - F.dip };
    const ly = still ? 24 * Math.sin(m.now * 0.5 + m.id) : clamp(wrap(yaw - m.yaw) * 30, -40, 40), lp = still && !DOES[m.act].move && m.act !== 'bend' ? -6 + 6 * Math.sin(m.now * 0.37 + m.id) : 2; m.look[0] = mv(m.look[0], ly, 90 * h); m.look[1] = mv(m.look[1], lp, 40 * h);
    m.P = P; m.o.set(P, m.look); m.o.m.position.copy(m.at); m.o.m.rotation.y = m.yaw; this.ammo.after(m, h); if (m.mug) carry(m, this.g); if (m.cup) m.cup.visible = !!m.mug;
  }
}
