// The artillery missions ("Misi artileri"): five tasks for guns, rocket launchers and the Scud, on any map. The player stands at a base, the target area
// lies DIST metres ahead of it; an observer there puts the targets on the map. Who has no artillery chosen gets the 155 mm lorry on loan.
import * as THREE from 'three';
import { BOOM } from './tank.js';
import { GUNS } from './design.js';
import { PRESETS, newBlueprint } from './builder.js';
import { findWay } from './nav.js';
import { HALF } from './terrain.js';
export const ARTM = [
  { id: 'park', name: 'Tembakan pertama', text: 'Lima kendaraan musuh terparkir di titik kumpul dan sudah ditandai pengamat. Buka kamera artileri, arahkan ke tanda, lalu hancurkan semuanya sebelum mereka berangkat.', time: 420, par: 200 },
  { id: 'convoy', name: 'Hentikan konvoi', text: 'Enam kendaraan musuh melintas dalam satu barisan. Peluru butuh waktu untuk sampai, jadi bidik jalan di depan mereka. Jangan biarkan lebih dari dua lolos.', par: 150 },
  { id: 'duel', name: 'Duel artileri', text: 'Tiga artileri musuh menembaki posisi Anda. Letaknya baru ketahuan setelah mereka menembak. Kalau Anda diam, tembakan mereka makin tepat: tembak, lalu pindah.', par: 260 },
  { id: 'line', name: 'Lindungi garis depan', text: 'Tiga tank sekutu bertahan di garis depan melawan tiga gelombang musuh. Bantu mereka dengan tembakan dari belakang, dan jangan kenai kawan sendiri.', par: 300 },
  { id: 'call', name: 'Panggilan tembak', text: 'Pengamat meminta lima tembakan satu per satu, tiap kali di tempat lain. Hancurkan sasarannya sebelum waktunya habis. Empat dari lima harus berhasil.', par: 330 },
];
const DIST = 720, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + Math.random() * (b - a), any = l => l[Math.floor(Math.random() * l.length)];
const SOFT = ['m3ht', 'sws', 'sdkfz250'], GUN = ['arty', 'koksan'];
// can this design fight from far behind: a howitzer, rockets or the ballistic missile
export const isGun = bp => { const g = bp && bp.gun && GUNS[bp.gun.id]; return !!g && !(bp.add && bp.add.noGun) && (!!g.howitzer || !!(g.mis && bp.base === 'scud')); };
export const loaner = bp => isGun(bp) ? null : newBlueprint('arty');
// types that are built behind the loading screen
export const artTypes = i => { const k = ARTM[i].id; return k === 'convoy' ? SOFT.filter(x => PRESETS[x]) : k === 'duel' ? GUN : null; };
export const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
export class ArtyMission {
  constructor(g, bases, idx) {
    this.g = g; this.idx = idx; this.M = ARTM[idx]; this.k = this.M.id; this.t = 0; this.stage = 0; this.left = 0; this.done = this.lost = 0; this.list = []; this.seen = new Map(); this.pals = []; this.gapT = 0; this.dryT = 0;
    // a base with open country ahead; for the convoy a way across it that can be driven from end to end
    const all = [...bases].sort(() => Math.random() - 0.5); let best = null;
    for (const [a, b] of all) { for (const turn of [0, 0.35, -0.35, 0.7, -0.7]) {
      const h = g.spawnSpot(a[0], a[1]), y = Math.atan2(b[0] - h.x, b[1] - h.z) + turn, c = { x: h.x + Math.sin(y) * DIST, z: h.z + Math.cos(y) * DIST }; if (!g.inMap(c.x, c.z) || !g.inMap(h.x, h.z)) continue;
      const s = { h, yaw: y, c: g.spawnSpot(c.x, c.z) }; if (flat(s.c, h) < DIST * 0.8) continue; if (this.k === 'convoy' && !(s.way = this.road(s))) continue; best = s; break; } if (best) break; }
    if (!best) { const [a, b] = all[0], h = g.spawnSpot(...a); best = { h, yaw: Math.atan2(b[0] - h.x, b[1] - h.z), c: g.spawnSpot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; }
    Object.assign(this, best); this.dir = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.side = V(this.dir.z, 0, -this.dir.x);
  }
  get start() { return [this.h.x, this.h.z, this.yaw]; }
  at(a, b, from = this.c) { return this.g.spawnSpot(from.x + this.dir.x * a + this.side.x * b, from.z + this.dir.z * a + this.side.z * b); }
  // the convoy's way, from one flank to the other: [[x, z], ...] or null
  road(s) {
    const g = this.g, x = Math.cos(s.yaw), z = -Math.sin(s.yaw);
    for (const L of [420, 330, 250]) for (const q of [1, -1]) { const a = { x: s.c.x + x * L * q, z: s.c.z + z * L * q }, b = { x: s.c.x - x * L * q, z: s.c.z - z * L * q }; if (!g.inMap(a.x, a.z) || !g.inMap(b.x, b.z)) continue; const A = g.spawnSpot(a.x, a.z), B = g.spawnSpot(b.x, b.z), w = findWay(g.world, A.x, A.z, B.x, B.z); if (!w || w.length < 20) continue;
      let l = 0; for (let i = 1; i < w.length; i++) l += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); if (l > L * 3.4 || w.some(p => Math.hypot(p[0] - s.h.x, p[1] - s.h.z) < 320)) continue; return w; }
    return null;
  }
  // slow loaders get more time, and slower convoys
  get slack() { const P = this.g.player, r = P ? P.reloadDuration() * (P.M.rocket ? 0.4 : 1) : 9; return Math.min(3, Math.max(1, (r / 9) ** 0.75)); }
  foe(p, yaw, o) { const t = this.g.addEnemy(p.x, p.z, yaw, o); this.list.push(t); return t; }
  begin() {
    const g = this.g, k = this.k, face = this.yaw + Math.PI; this.k0 = this.slack; if (this.M.time) this.left = this.M.time * this.k0;
    if (k === 'park') for (let i = 0; i < 5; i++) this.foe(this.at((i % 2) * 24 - 12, (i - 2) * 20), face + rnd(-0.6, 0.6), { static: true, passive: true });
    if (k === 'convoy') this.stage = 1, this.gapT = 12; // (time to get ready)
    if (k === 'duel') { this.guns = []; for (let i = 0; i < 3; i++) { const t = this.foe(this.at(rnd(20, 160), (i - 1) * 190 + rnd(-40, 40)), face, { static: true, passive: true, preset: GUN[i % GUN.length] }); this.guns.push({ t, next: 18 + i * 9, err: 85, at: null }); } }
    if (k === 'line') { const pal = [null, ...(g.roster || []).filter(q => q !== 'b' && PRESETS[q] && !(g.presetModel(q).mdl.prof.travLim < 2))]; /* (a gun in a casemate cannot follow them from a fixed place) */ for (let i = 0; i < 3; i++) this.pals.push(this.pal(this.at(-60, (i - 1) * 55), any(pal))); this.gapT = 14; }
    if (k === 'call') this.gapT = 8;
    g.msg({ park: 'Sasaran ditandai di peta. Buka kamera artileri', convoy: 'Konvoi musuh mendekat, siapkan meriam', duel: 'Artileri musuh ada di depan. Jangan diam terlalu lama', line: 'Sekutu sudah di garis depan, musuh segera datang', call: 'Tunggu panggilan dari pengamat' }[k], 5);
  }
  pal(p, preset) {
    const g = this.g, t = g.spawnTank({ team: 0, x: p.x, z: p.z, yaw: this.yaw, camo: g.player.camo, model: preset ? 'c' : 'b', preset: preset || undefined, name: 'Sekutu', load: { APFSDS: 24, HEAT: 10, HE: 6, SMOKE: 0 } }); t.manual = false; t.tough = 2;
    const ai = g.palAI(t); t.ai = ai; g.ais.push(ai); return t;
  }
  alive() { return this.list.filter(t => t.alive); }
  // an enemy the observer sees: on the map whatever lies between
  sees(t) { if (!this.list.includes(t)) return false; if (this.k === 'duel') return (this.seen.get(t) || 0) > this.t; if (this.k === 'line') return this.pals.some(p => p.alive && flat(p.pos, t.pos) < 520); return true; }
  // the places worth a shell now, as marks on the map and in the picture: a group gets one, guns and what comes up to the front one each
  focus() { const L = this.alive(); if (!L.length) return this.k === 'line' ? [this.c] : this.k === 'convoy' && this.way ? [{ x: this.way[0][0], z: this.way[0][1] }] : []; if (this.k === 'duel' || this.k === 'line') return L.filter(t => this.sees(t)).map(t => t.pos); if (this.k === 'convoy') return [L[0].pos]; const p = L.reduce((a, t) => a.add(t.pos), V()).multiplyScalar(1 / L.length); return [p]; }
  marks() { const g = this.g, S = g.support; S.marks = S.marks.filter(m => !m.artm); for (const p of this.focus()) S.marks.push({ k: 'mark', artm: true, by: null, t: null, x: p.x, y: g.world.groundAt(p.x, p.z, 300), z: p.z, left: 1 }); }
  text() {
    const n = this.alive().length, s = Math.max(0, Math.ceil(this.left)), clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (this.k === 'park') return `Sasaran tersisa: ${n}/5 · ${clock}`;
    if (this.k === 'convoy') return this.stage === 1 ? 'Konvoi belum terlihat' : `Konvoi: ${n} kendaraan · lolos ${this.lost}/2`;
    if (this.k === 'duel') return `Artileri musuh: ${n}/3`;
    if (this.k === 'line') return `Gelombang ${this.stage}/3 · musuh ${n} · sekutu ${this.pals.filter(t => t.alive).length}/3`;
    return this.gapT > 0 || !n ? `Panggilan tembak ${this.stage}/5 · berhasil ${this.done}` : `Panggilan tembak ${this.stage}/5 · berhasil ${this.done} · ${clock}`;
  }
  remove(t) { const g = this.g, i = g.tanks.indexOf(t); if (i < 0) return; if (g.support.lock === t) g.support.lock = null; g.spotted.delete(t); t.dispose(); g.tanks.splice(i, 1); g.ais = g.ais.filter(a => a.t !== t); }
  end(win, why) {
    const g = this.g; g.ended = true; this.won = win; this.stars = win ? 1 + (this.t < this.M.par * this.k0 ? 1 : 0) + (this.lost || this.pals.some(t => !t.alive) ? 0 : 1) : 0; g.msg(why, 4);
    setTimeout(() => g.artm === this && g.running && g.finish(win), 3200);
  }
  // rounds: a little comes up by itself, so that nobody is left without (every gun carries its own number)
  supply(n) { const P = this.g.player, k = P.M.mis ? 'HEAT' : 'HE'; P.addAmmo(k, P.M.rocket || n); if (!P.loaded && !P.loading && !(P.rails > 0)) { P.selAmmo = k; P.startReload(); } }
  update(dt) {
    const g = this.g, P = g.player; if (g.ended || !P || !P.alive) return; this.t += dt; if ((this.markT = (this.markT || 0) - dt) <= 0) { this.markT = 0.25; this.marks(); } const k = this.k, n = this.alive().length;
    if ((!P.loaded || P.loaded === 'SMOKE') && (P.M.rocket ? !(P.rails > 0) : P.loading !== 'HE' && P.loading !== 'HEAT') && !((P.ammo.HE || 0) + (P.ammo.HEAT || 0))) { if ((this.dryT += dt) > 15) { this.dryT = 0; this.supply(4); g.msg('Amunisi tambahan tiba', 2.5); } } else this.dryT = 0;
    if (k === 'park') { this.left -= dt; if (!n) return this.end(true, 'Semua sasaran hancur'); if (this.left <= 0) { this.lost = n; return this.end(false, 'Waktu habis, musuh sudah berangkat'); } }
    if (k === 'convoy') this.convoy(dt, n); if (k === 'duel') this.duel(dt, P, n); if (k === 'line') this.line(dt, n); if (k === 'call') this.call(dt, n);
  }
  convoy(dt, n) {
    const g = this.g; if (this.stage === 1) { if ((this.gapT -= dt) > 0) return; this.stage = 2; const w = this.way || this.road(this) || [[this.c.x + this.side.x * 300, this.c.z + this.side.z * 300], [this.c.x - this.side.x * 300, this.c.z - this.side.z * 300]], e = w[w.length - 1], home = V(e[0], 0, e[1]), types = SOFT.filter(x => PRESETS[x]);
      // one behind the other along the beginning of the way, the first one ahead
      let d = 0, i = 0; const spots = []; for (let j = 1; j < w.length && i < 6; j++) { const L = Math.hypot(w[j][0] - w[j - 1][0], w[j][1] - w[j - 1][1]); while (d + L >= i * 17 && i < 6) { const u = L ? (i * 17 - d) / L : 0; spots.push({ x: w[j - 1][0] + (w[j][0] - w[j - 1][0]) * u, z: w[j - 1][1] + (w[j][1] - w[j - 1][1]) * u, yaw: Math.atan2(w[j][0] - w[j - 1][0], w[j][1] - w[j - 1][1]) }); i++; } d += L; }
      spots.reverse().forEach((p, j) => { const t = this.foe(p, p.yaw, { passive: true, home, preset: types[j % types.length] }); t.ai.vmax = 4.6 / Math.sqrt(this.k0); }); g.msg('Konvoi terlihat! Bidik di depan kendaraan pertama', 4); this.home = home; this.was = 6; return; }
    if (n < this.was) { this.was = n; this.haltT = 7; } // (a wreck in the column: the others stop short for a moment)
    this.haltT = (this.haltT || 0) - dt; for (const t of this.alive()) { t.ai.hold = this.haltT > 0; if (flat(t.pos, this.home) < 45) { this.lost++; this.list.splice(this.list.indexOf(t), 1); this.was--; this.remove(t); g.msg(`Satu kendaraan lolos (${this.lost})`, 2.5); } }
    if (this.lost > 2) return this.end(false, 'Konvoi lolos'); if (!this.alive().length) this.end(true, 'Konvoi dihentikan');
  }
  // the enemy's guns: each fires in turn at the place where the player stood; the longer he stays, the closer the shells fall
  duel(dt, P, n) {
    const g = this.g; if (!n) return this.end(true, 'Artileri musuh dibungkam');
    for (const q of this.guns) { if (!q.t.alive || (q.next -= dt) > 0) continue; q.next = rnd(26, 34) * Math.sqrt(this.k0) / Math.sqrt(g.diff || 1); q.err = q.at && flat(q.at, P.pos) < 40 ? Math.max(14, q.err * 0.6) : 85; q.at = P.pos.clone(); this.seen.set(q.t, this.t + 24);
      const o = q.t.root.position, a = Math.atan2(P.pos.x - o.x, P.pos.z - o.z); q.t.aimYaw = a; g.fx.explosion(V(o.x + Math.sin(a) * 7, o.y + 4, o.z + Math.cos(a) * 7), 0.5); g.audio.sfx('cannon', V(o.x, o.y + 3, o.z), { vol: 0.9 }); g.spotT = 0;
      const c = Math.random() * 6.283, r = Math.sqrt(Math.random()) * q.err, x = P.pos.x + Math.cos(c) * r, z = P.pos.z + Math.sin(c) * r, J = g.support.jobs; J.push({ t: 11.5, zone: true, x, y: g.world.groundAt(x, z, 300), z, r: 18 });
      for (let i = 0; i < 3; i++) { const u = Math.random() * 6.283, d = Math.random() * 14, X = x + Math.cos(u) * d, Z = z + Math.sin(u) * d; J.push({ t: 7.5 + i * 0.9, fn: () => g.artm === this && g.support.shell(q.t, X, Z, V(Math.sin(a) * 70, -190, Math.cos(a) * 70), 2, BOOM.m8) }); }
      g.msg('Artileri musuh menembak! Posisinya terlihat di peta', 3); }
  }
  line(dt, n) {
    const g = this.g; if (!this.pals.some(t => t.alive)) return this.end(false, 'Garis depan jebol'); this.age = (this.age || 0) + dt; const late = this.stage && this.age > 150 * this.k0; if (n && !late) return; /* (who hides does not hold up the battle) */ if (this.stage >= 3) return n > 4 ? this.end(false, 'Garis depan jebol') : this.end(true, 'Garis depan bertahan'); if (!late && (this.gapT -= dt) > 0) return;
    this.stage++; this.age = 0; this.gapT = 9 * this.k0; this.supply(4); const m = 2 + this.stage + (g.diff > 1.05 ? 1 : 0), mid = this.pals.find(t => t.alive);
    for (let i = 0; i < m; i++) { let p = null; for (let j = 0; j < 12; j++) { const a = rnd(300, 420) - j * 12, b = (i - (m - 1) / 2) * 60 + rnd(-25, 25), x = this.c.x + this.dir.x * a + this.side.x * b, z = this.c.z + this.dir.z * a + this.side.z * b; if (!g.inMap(x, z)) continue; p = g.spawnSpot(x, z); break; } p = p || this.at(150, i * 20); const t = this.foe(p, this.yaw + Math.PI, { skill: 1.1 }); t.ai.help = { t: mid, left: 1e9 }; t.ai.vmax = 4.5; }
    g.msg(`Gelombang ${this.stage}/3`, 3);
  }
  call(dt, n) {
    const g = this.g; if (this.gapT > 0) { if ((this.gapT -= dt) > 0) return; for (const t of this.alive()) this.remove(t); this.list = []; this.stage++; this.left = 75 * this.k0; this.supply(3); this.n0 = this.stage > 2 ? 3 : 2; const p = this.at(rnd(-260, 220), rnd(-280, 280)); this.mark = p;
      for (let i = 0; i < this.n0; i++) this.foe(g.spawnSpot(p.x + (i - 1) * 15, p.z + (i % 2) * 13), this.yaw + Math.PI + rnd(-1, 1), { static: true, passive: true }); g.spotT = 0; /* (the observer's figures go straight to the gunner: his camera looks there) */ if (g.view === 'arty' && g.artyT) { g.artyT.x = p.x; g.artyT.z = p.z; g.artyMove(0, 0); } else g.artyT = null; g.msg(`Panggilan tembak ${this.stage}: sasaran ditandai`, 3.5); return; }
    this.left -= dt; if (n && this.left > 0) return; if (n) { this.lost++; g.msg('Terlambat, sasaran berpindah', 3); } else { this.done++; g.msg('Tembakan tepat!', 3); }
    if (this.lost > 1) return this.end(false, 'Terlalu banyak panggilan gagal'); if (this.stage >= 5) return this.end(true, 'Semua panggilan selesai'); this.gapT = 5;
  }
}
