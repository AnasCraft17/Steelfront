// "Mode tes": a proving ground with two parts.
// 1) Suspension course: concrete obstacles the road wheels really ride over (they feed world.groundAt, which every
//    road wheel samples): washboard, alternating bumps (roll), steps of 30/50/80 cm, logs, a jump ramp and three
//    climbing ramps of 20/30/40 degrees. A live read-out shows speed, pitch, roll, vertical g (peak), wheels on the
//    ground and the deepest spring travel.
// 2) Armour range: one static target tank of any type (the standard tank and every workshop preset) at 100 / 250 /
//    500 / 1000 m, turned 0-180 degrees to the shooter. Every shot is logged (round, zone, impact angle, effective
//    armour vs remaining penetration, result) and the target is rebuilt undamaged a moment later.
import * as THREE from 'three';

const CZ = 520, CX0 = 70; // course centre line (z) and start (x): a flat, dry, open strip of the map
const FP = { x: 160, z: 0, yaw: 1.5 * Math.PI }; // armour range firing point and the direction the targets stand in (clear sight to 1000 m)
const DISTS = [100, 250, 500, 1000], ANGLES = [0, 30, 45, 60, 90, 180];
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
  constructor(game) {
    this.g = game; this.group = new THREE.Group(); this.log = []; this.kind = 0; this.di = 1; this.ai = 0;
    this.prev = null; this.gPeak = 1; this.gMax = 1; this.travelMax = 0;
  }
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
    // firing line and distance boards on the armour range
    this.group.add(this.sign('Lapangan armor · garis tembak', FP.x + 6, FP.z));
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
  start() {
    this.build(); this.makePanel(); this.toCourse(); this.placeTarget();
  }
  dispose() {
    const g = this.g; g.scene.remove(this.group);
    this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    if (g.world.testCourse === this) g.world.testCourse = null;
    if (this.panel) this.panel.remove();
  }
  // move there with a fresh, undamaged tank (a crash on the course can knock out the turret drive, tracks...)
  teleport(x, z, yaw) {
    if (!this.g.player) return; this.g.respawnPlayer(true); const P = this.g.player;
    P.pos.set(x, 0, z); P.y = this.g.world.groundAt(x, z, 300) + 0.3; P.pos.y = P.y; P.yaw = yaw; P.v = 0; P.vL = P.vR = 0; P.vs = 0; P.yawRate = 0; P.turretYaw = 0;
    P.pitch = P.roll = 0; P.pv = P.rv = P.yv = 0; P.accel = 0; P.airborne = false; P.aimYaw = yaw; // upright and at rest (also after a roll-over on the course)
    P.sync && P.sync(); this.g.camYaw = yaw; this.prev = null; this.gMax = 1; this.travelMax = 0;
  }
  toCourse() { this.teleport(CX0 - 22, CZ, Math.PI / 2); this.g.msg('Lintasan suspensi · maju ke timur', 2.5); }
  toRange() { this.teleport(FP.x, FP.z, FP.yaw); this.g.msg('Lapangan armor · target di depan', 2.5); }
  types() { return this.g.testTypes(); }
  placeTarget() {
    const g = this.g; this.restT = 0; if (this.target) { g.removeTank(this.target); this.target = null; }
    const d = DISTS[this.di], x = FP.x + Math.sin(FP.yaw) * d, z = FP.z + Math.cos(FP.yaw) * d, a = FP.yaw + Math.PI + ANGLES[this.ai] * Math.PI / 180, ty = this.types()[this.kind];
    this.target = g.addEnemy(x, z, a, { static: true, passive: true, preset: ty.id });
    this.target.testTarget = true; g.spotted.add(this.target); this.refresh();
  }
  // a shot result from Game.hitReport
  onShot(r) {
    const P = this.g.player; if (!P) return;
    const range = this.target ? Math.round(this.target.pos.distanceTo(P.pos)) : 0;
    if ((r.target && r.target.testTarget) || !r.target) {
      this.log.unshift({ type: r.type, zone: r.target ? r.zone || '' : r.result, angle: r.angle, eff: r.eff, pen: r.pen, res: r.target ? r.result : 'Meleset (' + r.result.toLowerCase() + ')', range });
      this.log.length = Math.min(this.log.length, 3); this.refresh();
    }
    if (r.target && r.target.testTarget) this.restT = 2.5; // rebuilt undamaged 2.5 s (game time) after the last hit
  }
  makePanel() {
    const p = this.panel = document.createElement('div'); p.id = 'testPanel';
    p.innerHTML = `<div class="tpH"><b>MODE TES</b><button data-a="min">▾</button></div><div class="tpB">
      <div class="tpRow tpNav"><button data-a="course">Lintasan suspensi</button><button data-a="range">Lapangan armor</button></div>
      <div id="tpSusp" class="tpData"></div>
      <div class="tpRow tpRange tpCtl"><button data-a="kind" id="tpKind"></button></div>
      <div class="tpRow tpRange tpCtl"><button data-a="dist" id="tpDist"></button><button data-a="ang" id="tpAng"></button><button data-a="clr">Hapus log</button></div>
      <div id="tpLog" class="tpData tpRange"></div></div>`;
    p.addEventListener('pointerdown', e => e.stopPropagation()); p.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    p.addEventListener('click', e => { const a = e.target.dataset && e.target.dataset.a; if (!a) return; e.stopPropagation();
      if (a === 'min') { p.classList.toggle('min'); e.target.textContent = p.classList.contains('min') ? '▸' : '▾'; }
      if (a === 'course') this.toCourse(); if (a === 'range') this.toRange();
      if (a === 'kind') { this.kind = (this.kind + 1) % this.types().length; this.placeTarget(); }
      if (a === 'dist') { this.di = (this.di + 1) % DISTS.length; this.placeTarget(); }
      if (a === 'ang') { this.ai = (this.ai + 1) % ANGLES.length; this.placeTarget(); }
      if (a === 'clr') { this.log = []; this.refresh(); }
      e.target.blur && e.target.blur(); });
    document.body.appendChild(p); this.refresh();
  }
  refresh() {
    if (!this.panel) return; const q = id => this.panel.querySelector('#' + id);
    q('tpKind').textContent = 'Target: ' + this.types()[this.kind].name + ' ▸';
    q('tpDist').textContent = 'Jarak ' + DISTS[this.di] + ' m ▸';
    const A = ANGLES[this.ai]; q('tpAng').textContent = 'Sudut ' + A + '°' + (A === 0 ? ' depan' : A === 90 ? ' samping' : A === 180 ? ' belakang' : '') + ' ▸';
    const col = s => s === 'Tembus' ? '#7dff8a' : s.startsWith('Ricochet') ? '#ffd24a' : s.startsWith('Meleset') ? '#aab0a6' : '#ff8a6a';
    q('tpLog').innerHTML = this.log.length ? this.log.map(e => `<div><span style="color:${col(e.res)}">${e.res}</span> · ${e.type} · ${e.range} m${e.zone ? ' · ' + e.zone : ''}${e.eff ? ` · ${Math.round(e.angle || 0)}° · armor ${Math.round(e.eff)} / pen ${Math.max(0, Math.round(e.pen || 0))} mm` : ''}</div>`).join('')
      : '<div style="opacity:.6;white-space:normal">Tembak target: hasil tiap tembakan muncul di sini. Target dipulihkan 2,5 dtk setelah kena.</div>';
  }
  section(x, z) {
    if (Math.abs(z - CZ) > 18) return null;
    for (const s of SECTIONS) if (x >= s.x0 - 3 && x <= s.x0 + s[0] + 3) return s[1];
    return null;
  }
  update(dt) {
    const g = this.g, P = g.player; if (!this.panel || !P) return;
    this.panel.classList.toggle('hidden', !g.running || g.paused || g.inGarage);
    // only what matters where the tank is: the course read-out on the course, target controls and the log on the
    // range; through the sight just the last results (the panel must not cover the view)
    const atC = P.pos.x > CX0 - 70 && P.pos.x < CX1 + 50 && Math.abs(P.pos.z - CZ) < 70;
    this.panel.classList.toggle('atCourse', atC); this.panel.classList.toggle('atRange', !atC);
    this.panel.classList.toggle('sight', g.view === 'gunner' || g.view === 'sight');
    if (this.restT > 0 && dt > 0 && (this.restT -= dt) <= 0) this.placeTarget();
    if (!P.alive || dt <= 0) return;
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
