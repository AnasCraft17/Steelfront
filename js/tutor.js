// The tutorial ("Tutorial" in the mode list): a guided drive on the training ground in the standard tank. One step at a time,
// each passed by really doing it: drive, turn, stop, look round, open the sight, hit, destroy, change the round, leave the sight,
// repair a broken track, put out a fire. The button a step needs glows; a marker points at the target. Nothing shoots back,
// nothing is used up from the player's stock.
import * as THREE from 'three';
import { askConfirm } from './confirm.js';
import { S as CFG, save } from './config.js';

const $ = id => document.getElementById(id), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), V = new THREE.Vector3();
const heal = P => { for (const k in P.modules) if (!P.isCrew(k)) P.modules[k].hp = P.modules[k].max || 100; }; // (a repair kit alone leaves a broken part at 60 %)
// t: text for touch, k: for keyboard and mouse; hi: what glows; begin(T, P); at(T, P, dt) -> 0..1, 1 = done; mark: point at the target
export const STEPS = [
  { t: 'Geser stik di kiri bawah ke depan untuk maju.', k: 'Tekan W untuk maju.', hi: ['#joyBase'],
    begin: T => { T.sum = 0; }, at: (T, P, dt) => (T.sum += Math.max(0, P.v) * dt) / 15 },
  { t: 'Geser stik ke kiri atau kanan untuk berbelok.', k: 'Tekan A atau D untuk berbelok.', hi: ['#joyBase'],
    begin: (T, P) => { T.sum = 0; T.yaw = P.yaw; }, at: (T, P) => { T.sum += Math.abs(wrap(P.yaw - T.yaw)); T.yaw = P.yaw; return T.sum / 0.8; } },
  { t: 'Lepaskan stik, lalu tunggu tank berhenti.', k: 'Lepaskan semua tombol atau tahan Spasi sampai tank berhenti.',
    begin: T => { T.sum = 0; }, at: (T, P, dt) => (T.sum = Math.abs(P.v) < 0.5 ? T.sum + dt : 0) / 1.2 },
  { t: 'Geser layar di sisi kanan untuk melihat sekeliling. Turret ikut berputar.', k: 'Gerakkan mouse untuk melihat sekeliling. Turret ikut berputar.',
    begin: T => { T.sum = 0; T.yaw = T.g.camYaw; }, at: T => { const y = T.g.camYaw; T.sum += Math.abs(wrap(y - T.yaw)); T.yaw = y; return T.sum / 1.2; } },
  { t: 'Arahkan kamera ke sasaran, lalu ketuk Zoom untuk membuka bidikan.', k: 'Arahkan kamera ke sasaran, lalu klik kanan untuk membuka bidikan.', hi: ['zoom'], mark: true,
    at: T => +(T.g.view === 'gunner') },
  { t: 'Taruh titik bidik di sasaran, tunggu meriam selesai berputar, lalu ketuk tombol tembak yang besar.', k: 'Taruh titik bidik di sasaran, tunggu meriam selesai berputar, lalu klik kiri untuk menembak.', hi: ['fire'], mark: true,
    begin: T => { T.n0 = T.g.stats.hits; }, at: T => +(T.g.stats.hits > T.n0 || T.g.stats.kills > T.k0) },
  { t: 'Kena! Bidik turretnya, di atas rantai, dan tembak terus sampai hancur. Meriam perlu beberapa detik untuk isi ulang.', k: 'Kena! Bidik turretnya, di atas rantai, dan tembak terus sampai hancur. Meriam perlu beberapa detik untuk isi ulang.', hi: ['fire'], mark: true,
    begin: T => { T.n0 = T.g.stats.hits; }, at: (T, P) => { if (T.g.stats.hits >= T.n0 + 3 && T.g.stats.kills === T.k0) { const t = T.near(P); if (t) t.cookOff(false); } return +(T.g.stats.kills > T.k0); } }, // (a round into the track does not get through: three more hits are enough for a learner)
  { t: 'Ganti peluru: ketuk kartu lain di bawah. AP untuk lapis baja, HE untuk bangunan dan kendaraan ringan. Tahan kartu untuk memilih jenis lain.', k: 'Ganti peluru dengan tombol 1 sampai 4. AP untuk lapis baja, HE untuk bangunan dan kendaraan ringan.', hi: ['#shells'],
    begin: (T, P) => { T.sel = P.selAmmo; }, at: (T, P) => +(P.selAmmo !== T.sel) },
  { t: 'Ketuk tombol Tutup di atas Zoom untuk kembali ke belakang tank.', k: 'Klik kanan lagi untuk menutup bidikan.', hi: ['unzoom'],
    at: T => +(T.g.view === 'third') },
  { t: 'Rantai kiri putus! Tetap diam, lalu ketuk Perbaiki dan tunggu kru selesai.', k: 'Rantai kiri putus! Tetap diam, lalu tekan H dan tunggu kru selesai.', hi: ['#btnRep'],
    begin: (T, P) => { P.repairKits = Math.max(1, P.repairKits); P.modules.trackL.hp = 0; P.breakTrack('L'); T.n0 = P.repairKits; }, at: (T, P) => P.repairKits >= T.n0 ? 0 : P.repairing > 0 ? Math.min(0.97, 1 - P.repairing / 8) : (heal(P), 1) },
  { t: 'Mesin terbakar! Ketuk Pemadam sebelum api menyebar.', k: 'Mesin terbakar! Tekan X sebelum api menyebar.', hi: ['#btnExt'],
    begin: (T, P) => { P.extinguishers = Math.max(1, P.extinguishers); P.ignite('engine'); },
    at: (T, P) => { if (!P.fire) { P.modules.engine.hp = P.modules.engine.max || 100; return 1; } P.fire.t = Math.min(P.fire.t, 4); P.modules.engine.hp = Math.max(70, P.modules.engine.hp); return 0; } }, // (the fire waits for the learner)
];

export class Tutor {
  constructor(g) {
    this.g = g; this.i = -1; this.wait = 0; this.k0 = g.stats.kills; this.kbd = !g.coarse; this.glow = [];
    const d = this.el = document.createElement('div'); d.id = 'tutBox';
    d.innerHTML = '<div class="tutH"><b></b><button id="tutSkip"></button><button id="tutQuit">Keluar</button></div><p role="status"></p><div class="tutP"><i></i></div>';
    const m = this.mk = document.createElement('div'); m.id = 'tutMark'; m.className = 'hidden'; m.textContent = '▼';
    $('ctl').append(d, m); document.body.classList.add('tut');
    $('tutSkip').textContent = this.kbd ? 'Lewati (Enter)' : 'Lewati'; $('tutSkip').onclick = () => this.skip(); $('tutQuit').onclick = () => { this.seen(); g.endGame(); };
    this.key = e => { if (e.code === 'Enter' && !g.paused && g.running && !document.querySelector('.cfmWrap')) { e.preventDefault(); this.skip(); } }; addEventListener('keydown', this.key);
    this.next();
  }
  get step() { return STEPS[this.i]; }
  seen() { CFG.tut = 1; save(); }
  light(ids) {
    for (const e of this.glow) e.classList.remove('tutHi');
    this.glow = (this.kbd ? [] : ids || []).map(q => q[0] === '#' ? document.querySelector(q) : this.g.input.btnEls[q]).filter(Boolean); for (const e of this.glow) e.classList.add('tutHi');
  }
  next() {
    this.i++; this.wait = 0; this.P = this.g.player; const q = this.step; if (!q) { this.end(); return; }
    this.el.querySelector('b').textContent = `Tutorial ${this.i + 1}/${STEPS.length}`; this.el.querySelector('p').textContent = this.kbd ? q.k : q.t; this.el.classList.remove('ok'); this.bar(0);
    this.light(q.hi); if (q.begin) q.begin(this, this.P);
  }
  bar(f) { this.el.querySelector('i').style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; }
  // a step left out must not leave its damage behind
  skip() { if (this.wait || !this.step) return; const P = this.g.player; if (P && P.alive) { if (P.fire) P.extinguish(true); if (P.needsRepair()) { P.repairing = 0; P.finishRepair(); heal(P); } } this.next(); }
  update(dt) {
    const P = this.g.player, q = this.step; if (!q || !P || !P.alive) { this.mk.classList.add('hidden'); return; }
    if (this.wait) { if ((this.wait -= dt) <= 0) this.next(); return; } // (the green tick stays for a moment)
    if (P !== this.P) { this.P = P; if (q.begin) q.begin(this, P); }
    const f = q.at(this, P, dt); this.bar(f); this.point(q.mark);
    if (f >= 1) { this.wait = 0.9; this.light(); this.el.classList.add('ok'); this.mk.classList.add('hidden'); this.g.audio.click(); }
  }
  near(P) { let T = null, D = 1e9; for (const t of this.g.tanks) if (t.alive && t.team !== P.team) { const d = t.pos.distanceTo(P.pos); if (d < D) { D = d; T = t; } } return T; }
  // the marker over the nearest target; at the edge of the picture when it lies outside
  point(on) {
    const g = this.g, P = g.player; const T = on ? this.near(P) : null;
    this.mk.classList.toggle('hidden', !T); if (!T) return;
    const cam = g.camera; V.copy(T.pos); V.y += 4.2; const W = innerWidth, H = innerHeight, b = V.clone().applyMatrix4(cam.matrixWorldInverse).z > 0; V.project(cam);
    let x = V.x, s = '▼'; if (b || Math.abs(x) > 0.92) { const right = b ? x < 0 : x > 0; x = right ? 0.92 : -0.92; s = right ? '▶' : '◀'; }
    if (this.mk.textContent !== s) this.mk.textContent = s; this.mk.style.left = (x + 1) / 2 * W + 'px'; this.mk.style.top = (s === '▼' ? Math.max(0.3, Math.min(0.8, (1 - V.y) / 2)) : 0.5) * H + 'px';
  }
  async end() {
    this.seen(); this.light(); this.el.classList.add('hidden'); this.mk.classList.add('hidden'); const g = this.g; if (document.exitPointerLock) document.exitPointerLock();
    const go = await askConfirm('Tutorial selesai! Kumpulkan XP dan Kr di pertempuran, lalu buka kendaraan baru di Tech tree.', 'Bertempur', 'Menu utama');
    if (g.tutor !== this) return; if (go) g.launch('combat'); else g.endGame();
  }
  dispose() { this.light(); this.el.remove(); this.mk.remove(); removeEventListener('keydown', this.key); document.body.classList.remove('tut'); }
}
// a new player's first tap on "Main": the tutorial is offered once
export const offer = () => !CFG.tut && !CFG.profile.matches;
export async function offerTutor(g) { CFG.tut = 1; save(); if (await askConfirm('Baru pertama main? Tutorial singkat mengajarkan cara mengemudi, membidik, menembak dan memperbaiki tank.', 'Mulai tutorial', 'Nanti saja')) g.launch('tutor'); }
