// The buttons round the fight: artillery and air strikes, a scout drone, extra engine power, the gun locked on a target, the hull
// locked, cruise control, marks and quick messages for the team. Rounds of a strike are ordinary shells of the ballistics; online
// the host fires them and everybody sees them (net.js: 'sup' messages and 'S' events).
import * as THREE from 'three';
import { BOOM } from './tank.js';
import { AI } from './ai.js';
import { startRadar } from './kamikaze.js';
import { HALF } from './terrain.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $ = id => document.getElementById(id);
export const COOL = { nitro: 20, fuel: 60, art: 45, air: 70, drone: 45, help: 20, mark: 2, chat: 2, radar: 60 }; // seconds until the button works again
export const LIMIT = { art: 3, air: 2 }; // strikes in one battle (the sandbox modes: as many as one likes)
const NAME = { nitro: 'Nitro', fuel: 'Bensin', art: 'Artileri', air: 'Udara', drone: 'Drone', help: 'Bantuan', mark: 'Tandai', chat: 'Pesan' };
export const CHAT = ['Serang!', 'Bertahan!', 'Butuh bantuan!', 'Rebut markas!', 'Mundur!', 'Siap!'];
const NEAR_OWN = 45, SCOUT_R = 600, SCOUT_T = 25, G = 9.81;
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const esc = x => String(x).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]);

export class Support {
  constructor(g) { this.g = g; this.reset(); }
  reset() {
    this.cd = {}; this.used = {}; this.peers = {}; this.jobs = []; this.marks = []; this.scoutT = 0; this.lock = null; this.cruise = 0; this.braking = false; this.hullLock = false; this.foes = {};
    for (const k of ['plane', 'quad']) if (this[k]) { this.g.scene.remove(this[k]); this[k] = null; } this.closeChat();
  }
  // ---------------- buttons
  // strikes left in this battle, null: no limit. U: what was used (the host keeps one for every player)
  left(kind, U = this.used) { return !LIMIT[kind] || this.g.sandboxMode ? null : Math.max(0, LIMIT[kind] - (U[kind] || 0)); }
  peerUse(peer, kind) { const U = this.peers[peer] || (this.peers[peer] = {}); if (this.left(kind, U) === 0) return false; U[kind] = (U[kind] || 0) + 1; return true; }
  use(kind) {
    const g = this.g, P = g.player; if (!P || !P.alive) return;
    if (this.left(kind) === 0) { g.msg(kind === 'art' ? 'Jatah artileri sudah habis' : 'Jatah serangan udara sudah habis', 1.8); g.audio.click(); return; }
    if (this.cd[kind] > 0) { g.msg(`${NAME[kind]} siap dalam ${Math.ceil(this.cd[kind])} dtk`, 1.4); g.audio.click(); return; }
    let ok = true;
    if (kind === 'nitro') { if (!P.engineOn) { g.msg('Mesin mati', 1.5); return; } P.nitroT = 5; g.msg('Nitro aktif!', 1.5); g.audio.sfx('rocket', null, { vol: 0.25, rate: 0.7, own: true }); }
    else if (kind === 'fuel') { P.fuelT = 30; g.msg('Bensin oktan tinggi: tenaga mesin naik 30 detik', 2); g.audio.sfx('splash', null, { vol: 0.2, own: true }); }
    else if (kind === 'art' || kind === 'air') ok = this.strike(kind);
    else if (kind === 'drone') { this.scoutT = SCOUT_T; g.spotT = 0; g.msg(`Drone pengintai terbang · musuh sampai ${SCOUT_R} m terlihat di peta`, 2.5); g.audio.noise(null, { dur: 2, f0: 900, f1: 1500, q: 6, vol: 0.12, attack: 0.4, type: 'bandpass', own: true }); }
    else if (kind === 'mark') ok = this.mark();
    else if (kind === 'help') { this.tell({ k: 'help', x: P.pos.x, z: P.pos.z }); g.msg('Meminta bantuan sekutu', 1.6); }
    if (ok) { this.cd[kind] = COOL[kind]; if (LIMIT[kind]) this.used[kind] = (this.used[kind] || 0) + 1; } else g.audio.click();
  }
  // where the sight is laid; null: the sky or out of reach
  spot() { const g = this.g, P = g.player, T = g.view === 'arty' ? g.artyT : g.aimPoint; if (!T) return null; const gy = g.world.groundAt(T.x, T.z, 300); return Math.abs(T.y - gy) > 25 || Math.abs(T.x) > HALF && !g.terrain.zone ? null : V(T.x, gy, T.z); }
  strike(k) {
    const g = this.g, P = g.player, T = this.spot(), d = T ? Math.hypot(T.x - P.pos.x, T.z - P.pos.z) : 0;
    if (!T || d > 2400) { g.msg('Arahkan bidikan ke tanah dulu', 1.8); return false; } if (d < NEAR_OWN) { g.msg('Terlalu dekat dengan tank Anda', 1.8); return false; }
    const m = { k, x: Math.round(T.x * 10) / 10, z: Math.round(T.z * 10) / 10, a: Math.round(Math.atan2(T.x - P.pos.x, T.z - P.pos.z) * 1000) / 1000, s: 1 + Math.floor(Math.random() * 1e6) };
    this.launch(P, m); this.tell(m); g.msg(k === 'art' ? 'Artileri menuju target' : 'Serangan udara dipanggil', 2); g.crewVoice('radio'); return true;
  }
  // the shells of a strike, one job each: { t: seconds left, fn }
  launch(owner, m) {
    const g = this.g, r = rng(m.s), y = g.world.groundAt(m.x, m.z, 300), at = (t, fn) => this.jobs.push({ t, fn });
    this.jobs.push({ t: m.k === 'art' ? 9 : 7, zone: true, x: m.x, y, z: m.z, r: m.k === 'art' ? 20 : 26 });
    if (m.k === 'art') { for (let i = 0; i < 8; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 18, x = m.x + Math.cos(a) * d, z = m.z + Math.sin(a) * d; at(3 + i * 0.55 + r() * 0.3, () => this.shell(owner, x, z, V(Math.sin(m.a) * 70, -190, Math.cos(m.a) * 70), 2, BOOM.m8)); } return; }
    // the aircraft comes over the caller towards the target and lets its bombs go so that they fall in a line
    const v = 105, h = 95, tf = Math.sqrt(2 * h / G), f = V(Math.sin(m.a), 0, Math.cos(m.a)), run = 2.6 + tf; this.fly(V(m.x, y + h, m.z), f, v, run);
    for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 13, x = m.x + f.x * u + (r() - 0.5) * 5, z = m.z + f.z * u + (r() - 0.5) * 5; at(2.6 + u / v, () => this.shell(owner, x, z, f.clone().multiplyScalar(v), tf, BOOM.m13)); }
  }
  // a shell that lands at x, z after t seconds, arriving from its velocity v at the start
  shell(owner, x, z, v, t, hw) {
    const g = this.g, y = g.world.groundAt(x, z, 300), p0 = V(x - v.x * t, y - v.y * t + 0.5 * G * t * t, z - v.z * t), co = g.coop, was = co && co._spawning; if (co) co._spawning = true;
    const p = g.ballistics.spawn(owner, 'HE', p0, v, true); if (co) co._spawning = was;
    if (p.trail) { g.fx.endTrail(p.trail); p.trail = null; } Object.assign(p, { arty: true, rocket: false, hw, penMul: 1, blastMul: 1, vMul: 1, strike: true });
    g.audio.noise(V(x, y + 20, z), { dur: Math.min(1.6, t), f0: 1900, f1: 500, q: 5, vol: 0.5, attack: 0.3, type: 'bandpass', ref: 60 });
  }
  fly(over, f, v, t) {
    const g = this.g; if (this.plane) g.scene.remove(this.plane); const m = this.plane = planeMesh(); m.userData = { over, f, v, t: -t }; m.rotation.y = Math.atan2(f.x, f.z); g.scene.add(m);
    g.audio.noise(over, { dur: t + 3, f0: 240, f1: 150, q: 1.2, vol: 1.6, attack: t * 0.8, ref: 90 });
  }
  // ---------------- the drone: what it sees
  sees(t) { const P = this.g.player; if (this.g.battery && t.alive && this.g.battery.radar(t)) return true; return this.scoutT > 0 && !!P && t.alive && Math.hypot(t.pos.x - P.pos.x, t.pos.z - P.pos.z) < SCOUT_R; }
  // ---------------- the gun locked on a target
  toggleLock() {
    const g = this.g, P = g.player; if (this.lock) { this.lock = null; g.msg('Kunci target dilepas', 1.2); return; } if (!P || !P.alive || g.view === 'arty' || P.M.noGun) return;
    const c = g.camera, d = V(0, g.view === 'third' ? 1 - 2 * g.aimScreenY : 0, 0.5).unproject(c).sub(c.position).normalize(); let best = null, ba = g.view === 'gunner' ? 0.21 / g.zoom * 2 : 0.2;
    for (const t of g.tanks) { if (!t.alive || t.team === P.team || t.netHidden) continue; const q = this.centre(t).sub(c.position), a = q.angleTo(d); if (a < ba && this.clear(t)) { ba = a; best = t; } }
    if (!best) { g.msg('Tidak ada musuh di dekat bidikan', 1.6); g.audio.click(); return; }
    if (g.look) g.endLook(); this.lock = { t: best, off: 0, blind: 0, chk: 0 }; g.msg('Target terkunci', 1.2); g.audio.click();
  }
  centre(t) { return t.root.position.clone().setY(t.root.position.y + 1.3); }
  clear(t) { return AI.prototype.hasLOS.call({ g: this.g }, this.g.player.sightWorld(), this.centre(t)); }
  follow(dt, moved) { // every frame, after the player's own aiming (a clear drag takes the gun back)
    const g = this.g, L = this.lock, P = g.player; if (!L) return; L.off = Math.max(0, L.off + moved - dt * 60);
    if (!L.t.alive || !g.tanks.includes(L.t) || !P.alive || g.view === 'arty' || g.look && !g.look.sight) { this.lock = null; return; } if (g.look) g.endLook(); // (out of the sight: goes on)
     if (L.off > 45) { this.lock = null; g.msg('Kunci target dilepas', 1.2); return; }
    if ((L.chk -= dt) <= 0) { L.chk = 0.3; L.blind = this.clear(L.t) ? 0 : L.blind + 0.3; if (L.blind > 2) { this.lock = null; g.msg('Target hilang dari pandangan', 1.4); return; } }
    const T = this.centre(L.t); if (g.view === 'third') { g.aimCam(P, T); return; } const s = P.sightWorld(), d = T.sub(s); g.camYaw = Math.atan2(d.x, d.z); g.camPitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  }
  // ---------------- driving: cruise control, brake key, hull lock
  drive(P, d) {
    const g = this.g, stick = Math.abs(d.y) > 0.3; if (stick) { this.cruise = 0; this.braking = false; }
    if (this.hullLock) { if (Math.hypot(d.x, d.y) > 0.3 && !((this.saidT || 0) > g.clock)) { this.saidT = g.clock + 3; g.msg('Bodi terkunci · tekan KUNCI BODI untuk jalan', 2); } P.input.throttle = P.input.steer = 0; P.input.brake = true; return; }
    if (this.cruise && !stick) P.input.throttle = this.cruise === 1 ? 1 : -1;
    if (this.braking) { if (Math.abs(P.v) < 0.15) this.braking = false; else { P.input.throttle = 0; P.input.brake = true; } }
  }
  setCruise(v) { const g = this.g; if (this.hullLock && v) { this.hullLock = false; g.msg('Kunci bodi dilepas', 1.2); } this.cruise = this.cruise === v ? 0 : v; this.braking = !v; g.audio.click(); }
  toggleHull() { this.hullLock = !this.hullLock; this.cruise = 0; this.g.msg(this.hullLock ? 'Bodi tank dikunci' : 'Kunci bodi dilepas', 1.4); this.g.audio.click(); }
  // ---------------- the team: marks, calls, messages
  mark() {
    const g = this.g, P = g.player, c = g.camera, T = this.spot() || g.aimPoint; if (!T) return false; let best = null, bd = 0.05;
    const d = V(0, g.view === 'third' ? 1 - 2 * g.aimScreenY : 0, 0.5).unproject(c).sub(c.position).normalize();
    for (const t of g.tanks) if (t.alive && t.team !== P.team && !t.netHidden) { const a = this.centre(t).sub(c.position).angleTo(d); if (a < bd && this.clear(t)) { bd = a; best = t; } }
    const q = best ? best.pos : T; if (!best && Math.hypot(q.x - P.pos.x, q.z - P.pos.z) > 2400) { g.msg('Arahkan bidikan ke tanah dulu', 1.8); return false; }
    this.tell({ k: 'mark', x: Math.round(q.x), z: Math.round(q.z), id: best ? (best.netId ?? best.id) : 0 }); g.msg(best ? 'Posisi musuh ditandai' : 'Titik ditandai', 1.6); return true;
  }
  chatPanel() { const el = $('qchat'); if (!el) return; if (!el.children.length) CHAT.forEach((c, i) => { const b = document.createElement('button'); b.textContent = c; b.onclick = e => { e.stopPropagation(); this.closeChat(); if (this.cd.chat > 0) return; this.cd.chat = COOL.chat; this.tell({ k: 'chat', i }); if (i === 2) { const P = this.g.player; if (P) this.tell({ k: 'help', x: P.pos.x, z: P.pos.z, q: 1 }); } }; el.appendChild(b); }); el.classList.toggle('hidden'); }
  closeChat() { const el = $('qchat'); if (el) el.classList.add('hidden'); }
  // one of our own orders: shown here, acted on by the team's AI crews (host and alone), sent to the others
  tell(m) { const g = this.g, P = g.player, co = g.coop; if (m.k !== 'art' && m.k !== 'air') this.take(P, m, g.playerName()); if (co && co.active) co.sendSup(m); }
  take(from, m, name) { // an order or message of a team mate (or our own) arrives
    const g = this.g, own = from === g.player, who = `<span class="a">${esc(name || 'Sekutu')}</span>`;
    if (m.k === 'chat') { const c = CHAT[m.i | 0]; if (c) g.hud.feed(`${who} <i>${c}</i>`); if (own && !(g.coop && g.coop.active)) { const a = this.friends(from)[0]; if (a) setTimeout(() => g.running && g.hud.feed(`<span class="a">${esc(a.t.name || 'Sekutu')}</span> <i>Siap!</i>`), 1200); } return; }
    if (m.k === 'radar') { if (!own) { startRadar(from); g.hud.feed(`${who} <i>menyalakan radar</i>`); } return; }
    if (!Number.isFinite(m.x) || !Number.isFinite(m.z)) return; const t = m.k === 'mark' && m.id ? g.tanks.find(o => (o.netId ?? o.id) === m.id) : null, y = g.world.groundAt(m.x, m.z, 300);
    this.marks = this.marks.filter(q => q.by !== from || q.k !== m.k); this.marks.push({ k: m.k, by: from, t, x: m.x, y, z: m.z, left: m.k === 'mark' ? 20 : 25 });
    this.order(from, m);
    if (!m.q) g.hud.feed(`${who} <i>${m.k === 'help' ? 'butuh bantuan' : t ? 'menandai musuh' : 'menandai titik'}</i>`); if (t && from) g.spotted.add(t);
  }
  order(from, m) { // what the team's AI crews make of it
    if (!from) return; const t = m.k === 'mark' && m.id ? this.g.tanks.find(o => (o.netId ?? o.id) === m.id) : null; if (t) this.foes[from.team] = { t, left: 25 };
    if (m.k === 'help') for (const a of this.friends(from).slice(0, 3)) a.help = { t: from, left: 45 };
  }
  friends(P) { return P ? this.g.ais.filter(a => a.t !== P && a.t.alive && a.t.team === P.team && !a.static && !a.passive).sort((a, b) => a.t.pos.distanceTo(P.pos) - b.t.pos.distanceTo(P.pos)) : []; }
  // a marked enemy is the first target of the marking team's AI crews near it
  foe(t) { const m = this.foes[t.team]; return m && m.t.alive && m.t.team !== t.team && m.t.pos.distanceTo(t.pos) < 1300 ? m.t : null; }
  // ----------------
  update(dt) {
    const g = this.g, P = g.player; for (const k in this.cd) if ((this.cd[k] -= dt) <= 0) delete this.cd[k];
    if (this.scoutT > 0) this.scoutT -= dt; for (const k in this.foes) if ((this.foes[k].left -= dt) <= 0 || !this.foes[k].t.alive) delete this.foes[k];
    for (const m of this.marks) { m.left -= dt; if (m.t) { if (!m.t.alive) m.left = 0; else { m.x = m.t.pos.x; m.z = m.t.pos.z; m.y = m.t.root.position.y; } } } this.marks = this.marks.filter(m => m.left > 0);
    for (const j of [...this.jobs]) if ((j.t -= dt) <= 0) { this.jobs.splice(this.jobs.indexOf(j), 1); if (j.fn) j.fn(); }
    const A = this.plane; if (A) { const u = A.userData; u.t += dt; A.position.copy(u.over).addScaledVector(u.f, u.v * u.t); A.position.y += Math.max(0, u.t - 0.5) ** 2 * 7; A.rotation.set(-Math.min(0.35, Math.max(0, u.t - 0.5) * 0.25), A.rotation.y, 0, 'YXZ'); for (const p of A.children) if (p.userData.prop) p.rotation.z += dt * 60; if (u.t > 7) { g.scene.remove(A); this.plane = null; } }
    if (this.scoutT > 0 && P && P.alive) { const q = this.quad || (g.scene.add(this.quad = quadMesh()), this.quad), a = (this.qa = (this.qa || 0) + dt * 0.35), k = Math.min(1, (SCOUT_T - this.scoutT) / 3); q.position.set(P.pos.x + Math.cos(a) * 22 * k, P.y + 3 + 24 * k + Math.sin(a * 5) * 0.3, P.pos.z + Math.sin(a) * 22 * k); q.rotation.y = -a; for (const p of q.children) if (p.userData.prop) p.rotation.y += dt * 50; }
    else if (this.quad) { g.scene.remove(this.quad); this.quad = null; }
  }
}
// ---------------------------------------------------------------- models
let PM = null, QM = null; const lam = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide });
function wing(span, root, tip, sweep, th) { // one half, along +x
  const P = [], q = (z0, z1, x, t) => [[x, 0, z0], [x, t, z0 * 0.65 + z1 * 0.35], [x, 0, z1], [x, -t * 0.4, (z0 + z1) / 2]], a = q(root / 2, -root / 2, 0, th), b = q(tip / 2 - sweep, -tip / 2 - sweep, span, th * 0.4);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; P.push(...a[i], ...b[i], ...a[j], ...a[j], ...b[i], ...b[j]); } P.push(...b[0], ...b[1], ...b[2], ...b[0], ...b[2], ...b[3]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
function planeMesh() { // a single-engined ground attack aircraft, nose to +z
  if (PM) return PM.clone(); const g = PM = new THREE.Group(), body = lam(0x4a5340), dark = lam(0x20231f), glass = new THREE.MeshStandardMaterial({ color: 0x223038, roughness: 0.15, metalness: 0.3 }), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const f = new THREE.LatheGeometry([[0, 5.6], [0.18, 5.55], [0.34, 5.2], [0.58, 4.9], [0.66, 4], [0.74, 2.2], [0.72, 0.4], [0.55, -2], [0.32, -4.2], [0.12, -5.4], [0, -5.5]].reverse().map(([r, z]) => new THREE.Vector2(Math.max(r, 1e-3), z)), 18); f.rotateX(Math.PI / 2); f.scale(1, 1.15, 1); add(f, body);
  for (const s of [1, -1]) { const w = add(wing(6.6, 2.7, 1.3, 0.4, 0.2), body, s * 0.4, -0.35, 1.1); w.scale.x = s; w.rotation.z = s * 0.07; const t = add(wing(2.3, 1.2, 0.7, 0.25, 0.08), body, s * 0.15, 0.25, -4.7); t.scale.x = s; for (const x of [1.7, 2.6]) { const b = new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8); b.rotateX(Math.PI / 2); add(b, dark, s * x, -0.25, 2.7); } }
  const v = add(wing(1.7, 1.5, 0.7, 0.45, 0.08), body, 0, 0.3, -4.6); v.rotation.z = Math.PI / 2;
  const c = new THREE.SphereGeometry(0.52, 14, 8); c.scale(0.8, 0.85, 2.5); add(c, glass, 0, 0.75, 1.1); const e = new THREE.CylinderGeometry(0.2, 0.26, 1.6, 12); e.rotateX(Math.PI / 2); add(e, dark, 0, -0.75, 2.4);
  const p = add(new THREE.BoxGeometry(3.4, 0.22, 0.05), dark, 0, 0, 5.35); p.userData.prop = 1; const p2 = add(new THREE.BoxGeometry(0.22, 3.4, 0.05), dark, 0, 0, 5.36); p2.userData.prop = 1; return g.clone();
}
function quadMesh() {
  if (QM) return QM.clone(); const g = QM = new THREE.Group(), dark = lam(0x2a2d2b), arm = lam(0x474c48), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.BoxGeometry(0.34, 0.14, 0.5), arm); add(new THREE.SphereGeometry(0.09, 12, 8), dark, 0, -0.12, 0.2);
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const a = add(new THREE.BoxGeometry(0.05, 0.04, 0.62), arm, x * 0.26, 0.02, z * 0.28); a.rotation.y = x * z * 0.75; add(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10), dark, x * 0.48, 0.07, z * 0.48); const p = add(new THREE.BoxGeometry(0.5, 0.01, 0.04), dark, x * 0.48, 0.13, z * 0.48); p.userData.prop = 1; add(new THREE.BoxGeometry(0.02, 0.16, 0.02), dark, x * 0.16, -0.14, z * 0.16); }
  return g.clone();
}
