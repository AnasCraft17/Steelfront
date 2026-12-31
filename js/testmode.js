// Test maps: two proving grounds, each a map of its own (flat ground far outside the main map, see Terrain.zone):
// "Tes suspensi" holds only the course, "Lapangan tembak" only the armour range.
// 1) Suspension course: concrete obstacles the road wheels really ride over (they feed world.groundAt, which every
//    road wheel samples): washboard, alternating bumps (roll), steps of 30/50/80 cm, logs, a jump ramp and three
//    climbing ramps of 20/30/40 degrees. A live read-out shows speed, pitch, roll, vertical g (peak), wheels on the
//    ground and the deepest spring travel.
// 2) Armour range: a target tank (or a group, or a driving convoy) of any type (the standard tank and every workshop preset) at 100 / 250 /
//    500 / 1000 m, turned 0-180 degrees to the shooter. Every shot is logged (round, zone, impact angle, effective
//    armour vs remaining penetration, result) and the target is rebuilt undamaged a moment later.
import * as THREE from 'three';
import { S as CFG, save } from './config.js';
import { SITES, buildSite, Snowfall } from './sites.js';
import { setIcon } from './icons.js';

const CZ = 0, CX0 = 3870; // course centre line (z) and start (x), on the suspension map
const FP = { x: 0, z: 4000, yaw: 0 }; // the shooting range's firing point; the targets stand down the range (+z)
export const DISTS = [100, 250, 500, 1000, 1500, 2000], ANGLES = [0, 30, 45, 60, 90, 180];
// the two maps' ground: flat, y 0 (well above the main map's water level), with their own edges
export const ZONES = { susp: { x0: 3640, x1: 4400, z0: -260, z1: 260, y: 0 }, range: { x0: -380, x1: 380, z0: 3860, z1: 6220, y: 0 } };
// the targets' formation on the shooting range (chosen in the panel, kept in CFG.range): how many vehicles, in what order,
// how far apart, standing or driving. at(i, n, gap) -> [metres behind the first, metres to the side]
const row2 = i => Math.ceil(i / 2), flank = i => (i % 2 ? 1 : -1);
const ORDERS = [
  { name: 'Satu baris', at: (i, n, g) => [i * g, 0] },
  { name: 'Dua baris', at: (i, n, g) => [Math.floor(i / 2) * g, flank(i) * 4] },
  { name: 'Zigzag', at: (i, n, g) => [i * g * 0.6, flank(i) * 5] },
  { name: 'Baji', at: (i, n, g) => [row2(i) * g * 0.7, i ? flank(i) * row2(i) * 7 : 0] },
  { name: 'Berjajar', at: (i, n, g) => [0, (i - (n - 1) / 2) * 7] },
];
export const COUNTS = [1, 2, 3, 4, 5, 6], GAPS = [{ name: 'rapat', m: 16 }, { name: 'normal', m: 20 }, { name: 'renggang', m: 30 }], SPEED = 6.5; // m/s
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
// sections along +x from CX0: [length, name, half width, f(u along, w across) -> height above the ground]
const SECTIONS = [
  [36, 'Gelombang kecil (15 cm, 2,2 m)', 6, u => 0.075 * (1 - Math.cos(2 * Math.PI * u / 2.2))],
  [36, 'Gundukan selang-seling (roll)', 6, (u, w) => { const k = Math.floor(u / 6), s = k % 2 ? 1 : -1, p = (u % 6) / 6;
    return w * s > 0.5 ? 0.38 * Math.sin(Math.PI * p) * smooth((Math.abs(w) - 0.5) / 1.5) : 0; }],
  [44, 'Tangga 30 / 50 / 80 cm', 6, u => (u > 6 && u < 9 ? 0.3 : 0) || (u > 19 && u < 22 ? 0.5 : 0) || (u > 32 && u < 36 ? 0.8 : 0)],
  [34, 'Batang kayu (r 35 cm)', 6, u => { const d = ((u - 3) % 7 + 7) % 7 - 3.5; return u > 2 && u < 31 && Math.abs(d) < 0.35 ? Math.sqrt(0.35 * 0.35 - d * d) : 0; }],
  [42, 'Lompatan (naik 1,4 m)', 6, u => u < 4 ? 0 : u < 24 ? 1.4 * (u - 4) / 20 : u < 27 ? 1.4 : 0],
  [34, 'Tanjakan 20° / 30° / 40°', 14, (u, w) => { // three lanes 7 m wide, centred 10 m apart
    const c = Math.round(w / 10); if (Math.abs(c) > 1 || Math.abs(w - c * 10) > 3.5) return 0;
    const g = Math.tan((30 + c * 10) * Math.PI / 180), H = 3, run = H / g, top = 6;
    return u < 2 ? 0 : u < 2 + run ? (u - 2) * g : u < 2 + run + top ? H : u < 2 + 2 * run + top ? H - (u - 2 - run - top) * g : 0; }],
];
let x = CX0; for (const s of SECTIONS) { s.x0 = x; x += s[0] + 6; } const CX1 = x;

export const TEST_FP = FP; // (exported for the tests)
export class TestMode {
  constructor(game, part = 'susp') {
    this.part = part; this.g = game; this.group = new THREE.Group(); this.log = []; this.kind = 0; this.di = 1; this.ai = 0; this.men = []; this.loop = null;
    const R = CFG.range || {}, in_ = (v, l, d) => Number.isInteger(v) && v >= 0 && v < l ? v : d; // (which count, order and spacing; driving or not)
    this.ni = in_(R.n, COUNTS.length, 0); this.oi = in_(R.o, ORDERS.length, 0); this.gi = in_(R.g, GAPS.length, 1); this.moving = !!R.move;
    this.sites = SITES.filter(q => !q.only || q.only === part); this.si = Math.max(0, this.sites.findIndex(q => q.id === CFG.testSite));
    this.prev = null; this.gPeak = 1; this.gMax = 1; this.travelMax = 0;
  }
  get site() { return this.sites[this.si]; }
  // the training place: its ground, weather and scenery (sites.js); the course or the range itself stays the same
  setSite() {
    const g = this.g, S = this.site, Z = ZONES[this.part], range = this.part === 'range', x0 = CX0 - 22; this.clearSite();
    Z.surf = S.surf; Z.f = S.hill ? (range ? (x, z) => S.hill(z - FP.z, x - FP.x) : (x, z) => S.hill(x - x0, z - CZ)) : null; g.terrain.zone = Z;
    this.env = new THREE.Group(); g.scene.add(this.env); this.buildGround(); if (range) this.buildRange();
    this.forget = buildSite(S, this.part, DISTS, g.world, this.env, range ? [Z.x1, Z.z0 - FP.z, Z.z1 - FP.z] : [Z.z1, Z.x0 - x0, Z.x1 - x0], range ? (u, w) => [FP.x + w, FP.z + u, 0] : (u, w) => [x0 + u, CZ + w, -Math.PI / 2], g.world.gfx);
    if (S.snow) { this.snow = new Snowfall(Math.round(1600 * (CFG.gfx.particles || 0.5))); this.env.add(this.snow.mesh); }
    if (this.sky === undefined) this.sky = g.weather; const w = S.weather || this.sky; if (g.setWeather && g.weather !== w) g.setWeather(w);
  }
  clearSite() {
    if (this.forget) this.forget(); this.forget = this.snow = null; if (!this.env) return; this.g.scene.remove(this.env); this.drop(this.env); this.env = null;
  }
  drop(G) { G.traverse(o => { if (o.userData.keep) { o.dispose && o.dispose(); return; } if (o.isInstancedMesh || (o.parent && o.parent.isInstancedMesh)) return; if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
  // height of the course surface (absolute y) at x,z, or -Infinity off it: world.groundAt takes the higher one
  heightAt(x, z) {
    if (x < CX0 || x > CX1 || Math.abs(z - CZ) > 16) return -Infinity;
    for (const s of SECTIONS) {
      if (x < s.x0 || x > s.x0 + s[0]) continue;
      const w = z - CZ; if (Math.abs(w) > s[2]) return -Infinity;
      const f = s[3](x - s.x0, w); return f > 0.001 ? this.g.terrain.heightAt(x, z) + f : -Infinity;
    }
    return -Infinity;
  }
  build() {
    const g = this.g, T = g.terrain, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
    for (const s of SECTIONS) {
      const L = s[0], hw = s[2], du = 0.2, dw = 0.5, nu = Math.ceil(L / du) + 1, nw = Math.ceil(2 * hw / dw) + 1;
      const pos = new Float32Array(nu * nw * 3), col = new Float32Array(nu * nw * 3), idx = [];
      for (let i = 0; i < nu; i++) for (let k = 0; k < nw; k++) {
        const u = Math.min(L, i * du), w = -hw + Math.min(2 * hw, k * dw), x = s.x0 + u, z = CZ + w, f = s[3](u, w), o = (i * nw + k) * 3;
        pos[o] = x; pos[o + 1] = T.heightAt(x, z) + (f > 0.001 ? f + 0.015 : -0.06); pos[o + 2] = z;
        const stripe = u < 1 || (f > 0.001 && Math.abs(w) > hw - 0.6); // yellow edge marks
        const c = stripe ? [0.5, 0.4, 0.08] : [0.27, 0.27, 0.25]; col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2];
      }
      for (let i = 0; i < nu - 1; i++) for (let k = 0; k < nw - 1; k++) { const a = i * nw + k, b = a + nw; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setIndex(idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = true; this.group.add(m);
      this.group.add(this.sign(s[1], s.x0 - 1, CZ - s[2] - 2));
    }
    g.scene.add(this.group);
    g.world.testCourse = this;
  }
  sign(text, x, z) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const k = c.getContext('2d');
    k.fillStyle = '#1d211b'; k.fillRect(0, 0, 512, 96); k.fillStyle = '#d8c23a'; k.fillRect(0, 0, 512, 8);
    k.fillStyle = '#eef0e6'; k.font = '600 38px Barlow Condensed, sans-serif'; k.textBaseline = 'middle'; k.fillText(text, 16, 54, 480);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const grp = new THREE.Group(), y = this.g.terrain.heightAt(x, z);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.75), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    board.position.set(0, 2.1, 0); grp.add(board);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.08), new THREE.MeshStandardMaterial({ color: 0x3a3a36 })); post.position.y = 0.9; grp.add(post);
    grp.position.set(x, y, z); grp.rotation.y = 0; return grp;
  }
  // the map's own ground: a big textured field (beyond the drivable edge it carries on to the fog), edge posts
  buildGround() {
    const Z = ZONES[this.part], c = document.createElement('canvas'); c.width = c.height = 256; const k = c.getContext('2d');
    const base = this.site.base;
    k.fillStyle = `rgb(${base})`; k.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = (Math.random() - 0.5) * 34; k.fillStyle = `rgba(${base[0] + v | 0},${base[1] + v | 0},${base[2] + v * 0.6 | 0},0.55)`; k.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 2 + Math.random() * 5); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const cx = (Z.x0 + Z.x1) / 2, cz = (Z.z0 + Z.z1) / 2;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }), H = Z.f; // (behind the lines and roads painted on it; one huge triangle had too coarse a depth)
    const field = (w, d, nx, nz, y) => { const q = new THREE.PlaneGeometry(w, d, nx, nz); q.rotateX(-Math.PI / 2); q.translate(cx, 0, cz); const P = q.attributes.position, U = q.attributes.uv; for (let i = 0; i < P.count; i++) { U.setXY(i, P.getX(i) / 10, P.getZ(i) / 10); P.setY(i, y(P.getX(i), P.getZ(i))); } q.computeVertexNormals(); const m = new THREE.Mesh(q, mat); m.receiveShadow = true; this.env.add(m); };
    field(6000, 6000, 60, 60, () => Z.y - (H ? 0.6 : 0.02));
    if (H) { const M = 240, w = Z.x1 - Z.x0 + 2 * M, d = Z.z1 - Z.z0 + 2 * M; // hills: they run out beyond the edge
      field(w, d, Math.round(w / 10), Math.round(d / 10), (x, z) => { const o = Math.max(Z.x0 - x, x - Z.x1, Z.z0 - z, z - Z.z1, 0), k = Math.max(0, 1 - o / M); return Z.y + H(x, z) * k * k * (3 - 2 * k) - 0.02 - (o > 0 ? o / M * 0.7 : 0); }); }
    // the drivable area: red-white posts every 20 m along its edge
    const pm = new THREE.MeshStandardMaterial({ color: 0xd8d2c4 }), pr = new THREE.MeshStandardMaterial({ color: 0xa8322a }), pg = new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6), rg = new THREE.CylinderGeometry(0.085, 0.085, 0.3, 6);
    const post = (x, z) => { const a = new THREE.Mesh(pg, pm); const y = this.g.terrain.heightAt(x, z); a.position.set(x, y + 0.6, z); const b = new THREE.Mesh(rg, pr); b.position.set(x, y + 1.05, z); this.env.add(a, b); };
    for (let x = Z.x0 + 4; x <= Z.x1 - 4; x += 20) { post(x, Z.z0 + 4); post(x, Z.z1 - 4); }
    for (let z = Z.z0 + 4; z <= Z.z1 - 4; z += 20) { post(Z.x0 + 4, z); post(Z.x1 - 4, z); }
    // a low earth bank all round, so the field does not look like a floating plate
    const bank = new THREE.MeshStandardMaterial({ color: this.site.bank, roughness: 1 }); if (H) return;
    const wall = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, d), bank); m.position.set(x, Z.y + 0.4, z); m.castShadow = m.receiveShadow = true; this.env.add(m); };
    const W = Z.x1 - Z.x0, D = Z.z1 - Z.z0; wall(W + 20, 8, cx, Z.z0 - 6); wall(W + 20, 8, cx, Z.z1 + 6); wall(8, D, Z.x0 - 6, cz); wall(8, D, Z.x1 + 6, cz);
  }
  // the shooting range: firing line, lane and distance boards
  buildRange() {
    const Z = ZONES.range, mk = (w, d, x, z, col, on = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d, 1, 1, Math.ceil(d / 20)), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -on, polygonOffsetUnits: -8 * on })); m.position.set(x, this.g.terrain.heightAt(x, z) + 0.03 + on * 0.004, z); m.renderOrder = on; // (on: how many lie below it: road, pad, painted lines. In one plane they flickered through each other)
      m.receiveShadow = true; this.env.add(m); };
    if (this.site.surf === 5) mk(15, 1200, FP.x, FP.z + 520, 0x3d3d3e); // (a road down the lane)
    mk(40, 0.5, FP.x, FP.z + 4, 0xd8c23a, 2); mk(30, 14, FP.x, FP.z - 4, 0x55554e, 1); // firing line, concrete pad
    for (const d of DISTS) { mk(24, 0.35, FP.x, FP.z + d, 0xd8d2c4, 2); const b = this.sign(d + ' m', FP.x + 16, FP.z + d); b.rotation.y = Math.PI; this.env.add(b); }
    const b0 = this.sign('Lapangan tembak · garis tembak', FP.x - 12, FP.z + 6); b0.rotation.y = Math.PI; this.env.add(b0);
  }
  start() {
    const g = this.g; this.setSite(); if (this.part === 'susp') this.build(); else g.scene.add(this.group);
    this.makePanel();
    if (this.part === 'susp') this.toCourse(); else { this.toRange(); this.placeTarget(); }
  }
  dispose() {
    const g = this.g; this.clearSite(); if (g.setWeather && this.sky !== undefined && g.weather !== this.sky) g.setWeather(this.sky); g.scene.remove(this.group); this.drop(this.group); removeEventListener('resize', this.onSize);
    if (g.world.testCourse === this) g.world.testCourse = null;
    if (g.terrain.zone === ZONES[this.part]) g.terrain.zone = null;
    if (this.panel) this.panel.remove();
  }
  // move there with a fresh, undamaged tank (a crash on the course can knock out the turret drive, tracks...)
  teleport(x, z, yaw) {
    if (!this.g.player) return; this.g.respawnPlayer(true); const P = this.g.player;
    P.pos.set(x, 0, z); P.y = this.g.world.groundAt(x, z, 300) + 0.3; P.pos.y = P.y; P.yaw = yaw; P.v = 0; P.vL = P.vR = 0; P.vs = 0; P.yawRate = 0; P.turretYaw = P.M.yaw0 || 0;
    P.pitch = P.roll = 0; P.pv = P.rv = P.yv = 0; P.accel = 0; P.airborne = false; P.aimYaw = yaw; // upright and at rest (also after a roll-over on the course)
    P.sync && P.sync(); this.g.camYaw = yaw; this.prev = null; this.gMax = 1; this.travelMax = 0;
  }
  toCourse() { this.teleport(CX0 - 22, CZ, Math.PI / 2); this.g.msg('Lintasan suspensi · maju ke timur', 2.5); }
  toRange() { this.teleport(FP.x, FP.z, FP.yaw); this.g.msg('Lapangan tembak · target di depan', 2.5); }
  types() { return this.g.testTypes(); }
  // the targets: one tank or a whole convoy, standing or driving round a long loop at the chosen distance.
  // this.men: { ty, t (tank), restT, x, z, yaw, back, lane (place in the formation, m), s (driving: metres along the loop) }
  get target() { return this.men.length ? this.men[0].t : null; }
  placeTarget() {
    for (const m of this.men) this.takeAway(m); this.men = [];
    const d = DISTS[this.di], n = COUNTS[this.ni], gap = GAPS[this.gi].m, x = FP.x + Math.sin(FP.yaw) * d, z = FP.z + Math.cos(FP.yaw) * d, a = FP.yaw + Math.PI + ANGLES[this.ai] * Math.PI / 180, T = this.types();
    const fx = Math.sin(a), fz = Math.cos(a), P = Array.from({ length: n }, (_, i) => ORDERS[this.oi].at(i, n, gap)), deep = Math.max(...P.map(p => p[0]));
    if (this.moving) { const town = this.site.kinds || this.site.trees, r = town ? 26 : 34, L = d < 200 ? 25 : town ? 50 : 80; // (short enough for the clearing in the scenery)
      this.loop = { x, z, fx, fz, r, L, len: 4 * L + 2 * Math.PI * r }; } else this.loop = null;
    P.forEach(([back, lane], i) => {
      const m = { ty: T[(this.kind + i) % T.length], t: null, restT: 0, back, lane, s: 0, x: x + fx * (deep / 2 - back) - fz * lane, z: z + fz * (deep / 2 - back) + fx * lane, yaw: a };
      if (this.loop) { m.s = this.wrapS(this.loop.L + deep / 2 - back); const p = this.onLoop(m.s, lane); m.x = p.x; m.z = p.z; m.yaw = p.yaw; }
      this.men.push(m); this.place(m);
    });
    this.refresh();
  }
  // a fresh tank for this place in the formation; the old one goes with its flames, smoke and loose parts
  place(m) {
    const g = this.g; this.takeAway(m); m.restT = 0; m.stuck = 0;
    const t = m.t = g.addEnemy(m.x, m.z, m.yaw, { static: true, passive: true, preset: m.ty.id });
    t.testTarget = true; t.testMan = m; g.spotted.add(t);
    if (this.loop) t.ai.route = () => this.steer(m);
  }
  takeAway(m) {
    const g = this.g, t = m.t; if (!t) return; m.t = null;
    if (g.parts) for (const p of [...g.parts.list]) if (p.of === t) g.parts.remove(p);
    for (const d of g.world.deb || []) if (d.on && !d.persist && Math.hypot(d.p.x - t.pos.x, d.p.z - t.pos.z) < 14) d.ttl = Math.min(d.ttl, d.life);
    g.removeTank(t);
  }
  wrapS(s) { const l = this.loop.len; return ((s % l) + l) % l; }
  // point and heading s metres along the loop: out on the near straight, round, back on the other one
  onLoop(s, lane = 0) { // lane: metres to the right of the loop's own line
    const { x, z, fx, fz, r, L } = this.loop, arc = Math.PI * r; let u, w, h; // u along the heading, w to its right
    s = this.wrapS(s);
    if (s < 2 * L) { u = s - L; w = -r; h = 0; }
    else if (s < 2 * L + arc) { const b = (s - 2 * L) / r; u = L + Math.sin(b) * r; w = -Math.cos(b) * r; h = b; }
    else if (s < 4 * L + arc) { u = L - (s - 2 * L - arc); w = r; h = Math.PI; }
    else { const b = (s - 4 * L - arc) / r; u = -L - Math.sin(b) * r; w = Math.cos(b) * r; h = Math.PI + b; }
    u -= Math.sin(h) * lane; w += Math.cos(h) * lane;
    return { x: x + fx * u - fz * w, z: z + fz * u + fx * w, yaw: Math.atan2(fx, fz) - h };
  }
  // convoy driving: every vehicle follows its own lane of the loop and keeps its place behind the first one; it never
  // closes up on a vehicle ahead in its lane (a wreck too: the ones behind halt until it has been taken away)
  steer(m) {
    const t = m.t, P = t.pos, V = Math.abs(t.v), at = s => this.onLoop(s, m.lane); let bs = m.s, bd = 1e9;
    for (let k = -3; k <= 6; k += 0.5) { const p = at(m.s + k), d = Math.hypot(p.x - P.x, p.z - P.z); if (d < bd) { bd = d; bs = m.s + k; } }
    m.s = this.wrapS(bs); m.x = P.x; m.z = P.z;
    const { L, r, len } = this.loop, lead = this.men[0], arc = (m.s > 2 * L && m.s < 2 * L + Math.PI * r) || m.s > 4 * L + Math.PI * r, k = arc ? 1 - m.lane / r : 1; // (the inner lane of a bend is shorter)
    let v = SPEED * (arc && lead.lane === m.lane ? 1 : k);
    if (m !== lead) { const e = this.wrapS(lead.s - (m.back - lead.back) - m.s + len / 2) - len / 2; v = Math.max(0, Math.min(SPEED * 1.4 * Math.max(1, k), v + e * 0.5)); }
    for (const o of this.men) { if (o === m || !o.t || Math.abs(o.lane - m.lane) > 4) continue; const g = this.wrapS(o.s - m.s); if (g < len / 2) v = Math.min(v, Math.sqrt(Math.max(0, o.t.alive ? o.t.v : 0) ** 2 + 7 * Math.max(0, g - 11.5))); }
    const a = at(m.s + 7 + V * 0.8), err = angle(Math.atan2(a.x - P.x, a.z - P.z) - t.yaw), thr = v < 0.4 ? 0 : Math.max(0, Math.min(1, (v - t.v) * 0.6 + 0.12));
    return [thr, thr || t.v > 1 ? Math.max(-1, Math.min(1, -err * 2.2)) : 0, t.v > v + 1.2];
  }
  // a shot result from Game.hitReport
  onShot(r) {
    const P = this.g.player; if (!P) return; const m = r.target && r.target.testMan;
    const at = r.target && r.target.testTarget ? r.target : this.target, range = at ? Math.round(at.pos.distanceTo(P.pos)) : 0;
    if ((r.target && r.target.testTarget) || !r.target) {
      this.log.unshift({ type: r.type, zone: r.target ? r.zone || '' : r.result, angle: r.angle, eff: r.eff, pen: r.pen, res: r.target ? r.result : 'Meleset', range });
      this.log.length = Math.min(this.log.length, 3); this.refresh();
    }
    if (m && m.t === r.target && !(m.restT > 0 && m.down)) { m.restT = 2.5; m.down = !r.target.alive; } // replaced 2.5 s (game time) after the last hit; hits on the wreck do not put it off
  }
  // every frame: whose loose parts are whose, and which target is due for a new tank
  targets(dt) {
    const g = this.g; if (dt <= 0) return;
    if (g.parts) for (const p of g.parts.list) if (p.of === undefined) { let b = null, bd = 25; for (const m of this.men) if (m.t) { const d = Math.hypot(m.t.pos.x - p.obj.position.x, m.t.pos.z - p.obj.position.z); if (d < bd) { bd = d; b = m.t; } }
      p.of = b || null; }
    for (const m of this.men) { const t = m.t; if (!t) continue;
      if (!t.alive && !m.down) { m.down = true; if (!(m.restT > 0)) m.restT = 2.5; } // (burnt out later, or caught by the blast next to it)
      if (this.loop && t.alive && !(m.restT > 0)) { const mo = t.modules, off = k => mo[k] && mo[k].hp <= 0; if (off('trackL') || off('trackR') || off('engine') || off('trans') || off('driver')) m.restT = 2.5; } // cannot drive on: do not block the column
      if (m.restT > 0 && (m.restT -= dt) <= 0) { m.down = false; if (this.loop) { const p = this.onLoop(m.s, m.lane); m.x = p.x; m.z = p.z; m.yaw = p.yaw; } this.place(m); }
    }
  }
  // A small board of icon buttons: tap one to step through its values. It is dragged by its top bar; where it lies is kept
  makePanel() {
    const p = this.panel = document.createElement('div'), sus = this.part === 'susp'; p.id = 'testPanel';
    const B = sus ? ['home', 'place'] : ['home', 'place', 'kind', 'dist', 'ang', 'n', 'move', 'order', 'gap', 'clr'];
    p.innerHTML = `<div class="tpH"><i id="tpGrip"></i><b id="tpT"></b><button data-a="min" id="tpMin"></button></div><div class="tpB"><div class="tpGrid">${B.map(a => `<button data-a="${a}" id="tp_${a}"></button>`).join('')}</div>
      <div id="tpSusp" class="tpData"></div></div><div id="tpLog" class="tpData tpRange"></div>`;
    p.addEventListener('pointerdown', e => e.stopPropagation()); p.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    p.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-a]'); if (!b) return; e.stopPropagation(); this.press(b.dataset.a); b.blur && b.blur(); });
    const H = p.querySelector('.tpH'); let d = null;
    H.addEventListener('pointerdown', e => { if (e.target.closest('[data-a]')) return; e.preventDefault(); const r = p.getBoundingClientRect(); d = [e.clientX - r.left, e.clientY - r.top]; H.setPointerCapture && H.setPointerCapture(e.pointerId); p.classList.add('drag'); });
    H.addEventListener('pointermove', e => { if (d) this.movePanel(e.clientX - d[0], e.clientY - d[1]); });
    const end = () => { if (!d) return; d = null; p.classList.remove('drag'); const r = p.getBoundingClientRect(); CFG.tpPos = [r.left / innerWidth, r.top / innerHeight]; save(); }; H.addEventListener('pointerup', end); H.addEventListener('pointercancel', end);
    if (CFG.tpMin) p.classList.add('min'); document.body.appendChild(p); setIcon(p.querySelector('#tpGrip'), 'grip', 'Geser panel');
    this.onSize = () => { if (Array.isArray(CFG.tpPos)) this.movePanel(CFG.tpPos[0] * innerWidth, CFG.tpPos[1] * innerHeight); }; addEventListener('resize', this.onSize); this.onSize(); this.refresh();
  }
  movePanel(x, y) { const p = this.panel; if (!p) return; p.style.left = Math.max(0, Math.min(innerWidth - (p.offsetWidth || 170), x)) + 'px'; p.style.top = Math.max(0, Math.min(innerHeight - (p.offsetHeight || 60), y)) + 'px'; }
  press(a) {
    const next = (k, l) => { this[k] = (this[k] + 1) % l.length; };
    if (a === 'min') { CFG.tpMin = this.panel.classList.toggle('min') ? 1 : 0; save(); this.refresh(); this.onSize(); return; }
    if (a === 'home') { if (this.part === 'susp') this.toCourse(); else this.toRange(); }
    else if (a === 'place') { next('si', this.sites); CFG.testSite = this.site.id; save(); this.setSite(); if (this.part === 'susp') this.toCourse(); else { this.toRange(); this.placeTarget(); } }
    else if (a === 'clr') this.log = [];
    else {
      if (a === 'kind') next('kind', this.types()); if (a === 'dist') next('di', DISTS); if (a === 'ang') next('ai', ANGLES);
      if (a === 'n') { next('ni', COUNTS); if (COUNTS[this.ni] === 2 && this.ai === 0) this.ai = ANGLES.indexOf(90); } // (a column is best seen from the side)
      if (a === 'order') next('oi', ORDERS); if (a === 'gap') next('gi', GAPS); if (a === 'move') this.moving = !this.moving;
      CFG.range = { n: this.ni, o: this.oi, g: this.gi, move: this.moving ? 1 : 0 }; this.placeTarget(); save(); }
    this.said = { home: this.part === 'susp' ? 'Awal lintasan' : 'Garis tembak', place: this.site.name, kind: null, dist: 'Jarak target', ang: 'Sudut target', n: 'Jumlah target', move: 'Gerak target', order: ORDERS[this.oi].name, gap: 'Spasi target', clr: 'Log dihapus' }[a]; this.saidT = 1.6; this.refresh();
  }
  refresh() {
    if (!this.panel) return; const q = id => this.panel.querySelector('#' + id), set = (a, k, name, v) => { const b = q('tp_' + a); if (b) setIcon(b, k, name, v); }, one = COUNTS[this.ni] === 1, name = this.part === 'susp' ? 'TES SUSPENSI' : this.types()[this.kind].name;
    q('tpT').textContent = this.said || name; setIcon(q('tpMin'), this.panel.classList.contains('min') ? 'down' : 'up', 'Buka / tutup panel');
    set('home', 'home', 'Kembali ke awal', ''); set('place', 'place', 'Tempat latihan', this.site.short);
    if (this.part !== 'susp') {
      set('kind', 'target', 'Jenis target', this.kind + 1 + '/' + this.types().length); set('dist', 'dist', 'Jarak target', DISTS[this.di] + ' m'); set('ang', 'angle', 'Sudut target', ANGLES[this.ai] + '°'); set('n', 'count', 'Jumlah target', '×' + COUNTS[this.ni]);
      set('move', 'move', 'Gerak target', this.moving ? 'maju' : 'diam'); set('order', 'order', 'Formasi target', this.oi + 1 + '/' + ORDERS.length); set('gap', 'gap', 'Spasi target', GAPS[this.gi].m + ' m'); set('clr', 'clear', 'Hapus log', '');
      q('tp_move').classList.toggle('on', this.moving); q('tp_order').hidden = q('tp_gap').hidden = one; q('tp_clr').hidden = !this.log.length;
    }
    const col = s => s === 'Tembus' ? '#7dff8a' : s.startsWith('Ricochet') ? '#ffd24a' : s.startsWith('Meleset') ? '#aab0a6' : '#ff8a6a';
    q('tpLog').innerHTML = this.log.map(e => `<div><span style="color:${col(e.res)}">${e.res}</span> · ${e.type} · ${e.range} m${e.zone ? ' · ' + e.zone : ''}${e.eff ? ` · ${Math.round(e.angle || 0)}° · ${Math.round(e.eff)}/${Math.max(0, Math.round(e.pen || 0))} mm` : ''}</div>`).join('');
  }
  section(x, z) {
    if (Math.abs(z - CZ) > 18) return null;
    for (const s of SECTIONS) if (x >= s.x0 - 3 && x <= s.x0 + s[0] + 3) return s[1];
    return null;
  }
  update(dt) {
    const g = this.g, P = g.player; if (!this.panel || !P) return; if (this.snow && dt > 0 && g.camera) this.snow.update(dt, g.camera.position);
    if (this.said && (this.saidT -= dt || 0.016) <= 0) { this.said = ''; this.refresh(); }
    this.panel.classList.toggle('hidden', !g.running || g.paused || g.inGarage);
    // only what matters where the tank is: the course read-out on the course, target controls and the log on the
    // range; through the sight just the last results (the panel must not cover the view)
    const atC = this.part === 'susp';
    this.panel.classList.toggle('atCourse', atC); this.panel.classList.toggle('atRange', !atC);
    this.panel.classList.toggle('sight', g.view === 'gunner' || g.view === 'sight');
    if (!atC) this.targets(dt);
    if (!P.alive || dt <= 0 || !atC) return;
    // vertical acceleration of the hull (g units, 1 = resting), peak over the last second
    const y = P.root.position.y;
    if (this.prev) { const vy = (y - this.prev.y) / dt, ay = (vy - this.prev.vy) / dt; this.prev.ag = this.prev.ag * 0.6 + ay * 0.4;
      const gN = 1 + this.prev.ag / 9.81; this.gPeak = Math.max(gN, this.gPeak - dt * 1.5); if (g.clock > this.gArm) this.gMax = Math.max(this.gMax, this.gPeak); this.prev.y = y; this.prev.vy = vy; }
    else { this.prev = { y, vy: 0, ag: 0 }; this.gArm = (g.clock || 0) + 1; this.gPeak = 1; }
    const on = P.suspOn ? P.suspOn.reduce((a, b) => a + b, 0) : 0, n = P.suspOn ? P.suspOn.length : 0;
    // spring compression of the wheels on the ground (0 = fully extended at the droop limit is negative), and the
    // bump stop: compression past the suspension's travel
    const SP = P.M.susp, BUMP = SP ? SP.bump : 0.38;
    let tr = 0, stop = false; if (P.suspD) for (let j = 0; j < P.suspD.length; j++) if (P.suspOn[j]) { const d = Math.min(P.suspD[j], BUMP + 0.15); tr = Math.max(tr, d); if (d > BUMP) stop = true; }
    this.tr = tr; this.travelMax = Math.max(this.travelMax, tr); if (stop) this.stopT = 0.6; this.stopT = Math.max(0, (this.stopT || 0) - dt);
    if ((this.uiT = (this.uiT || 0) - dt) > 0) return; this.uiT = 0.15;
    const sec = this.section(P.pos.x, P.pos.z), deg = r => (r * 180 / Math.PI).toFixed(1);
    this.panel.querySelector('#tpSusp').innerHTML = `${sec ? '<b>' + sec + '</b><br>' : ''}${(Math.abs(P.v) * 3.6).toFixed(0)} km/j · pitch ${deg(P.pitch)}° · roll ${deg(P.roll)}°<br>`
      + `beban ${this.gPeak.toFixed(2)} g (maks ${this.gMax.toFixed(2)}) · roda di tanah ${on}/${n}<br>`
      + `${SP ? SP.name : 'Batang torsi'}: tekan ${(this.tr * 100).toFixed(0)} / ${(BUMP * 100).toFixed(0)} cm (maks ${(this.travelMax * 100).toFixed(0)})${this.stopT > 0 ? ' · <span style="color:#ff8a6a">MENTOK</span>' : ''}`;
  }
}
