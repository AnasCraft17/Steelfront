// Workshop UI (garage, sandbox): edits the blueprint in CFG.bp tab by tab, rebuilds the display vehicle live and
// shows its numbers (mass, power to weight, line-of-sight armour, penetration, ground pressure) and warnings.
import { ADD_LIM } from './addarmor.js';
import { BASE_CAP, BASE_PULL, BLADES, RECO, RECO_LIM, recoOpt } from './recokit.js';
import * as THREE from 'three';
import { S as CFG, save } from './config.js';
import { ENGINES, TRANS, SUSP, DRIVES, TURRET_TYPES, isCas, ARMOR_MATS, PRESETS, LIMITS, ownWings, wheelGap, frontWheel, sidePlate, beltTop, PLATES, PLATE_ENDS, BUMPERS, WINGS, rollerLayout, stagCount, LAYS, WHEELS, TREADS, SIDEWALLS, RIMS, newBlueprint, addCount, addRange, addFits, rkPerTier, rkTiers, rkWidth, canBare, steerOf, sanitizeBP, builderModel, getK, setK, toFree, sortedSecs, insertSection, removeSection, shiftSections, centreTurret, FENDERS, SIDEKITS, CABS, FLEET, OWNED, bpSlot, plainM1, QUADS, quadFits, DUALS } from './builder.js';
import { OWN_T } from './ww2.js';
import { CLASSES, classOf, classOfBp, classTabs } from './classes.js';
import { setIcon } from './icons.js';
import { has as hasTank } from './tech.js';
import { quadOf, quadMaxTw } from './o279.js';
import { GUNS, gunOf, openOnly } from './design.js';
import { PARTS as DONOR, setGun, take } from './donor.js';
import { AMMO, mgPen } from './tank.js';
import { XG_LIM, XG_MAX, roundsOf, xgKind } from './xguns-build.js';
import { askConfirm } from './confirm.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const f1 = v => (Math.round(v * 10) / 10).toLocaleString('id-ID');
const TABS = [['hull', 'Lambung'], ['shape', 'Bentuk'], ['pos', 'Posisi'], ['run', 'Gerak'], ['power', 'Mesin'], ['tur', 'Turret'], ['gun', 'Meriam'], ['arm', 'Armor'], ['add', 'Ekstra'], ['donor', 'Ambil bagian'], ['crew', 'Kru'], ['stat', 'Statistik']];
const CREW = { driver: 'Pengemudi', radio: 'Operator radio', gunner: 'Penembak', commander: 'Komandan', loader: 'Pengisi' };
// parts that can be moved over the vehicle (tab Posisi); their places and limits come from the build (design.mv)
const PARTS = { tur: 'Turret + meriam', gun: 'Laras + mantlet', driver: 'Kabin pengemudi', engine: 'Mesin', trans: 'Transmisi', cup: 'Kubah komandan', hat: 'Palka pengisi', sgt: 'Optik penembak', cam: 'Kamera bidik', gunner: 'Kursi penembak', box: 'Kotak peralatan', exh: 'Knalpot', rkR: 'Rak amunisi siap pakai', rkH: 'Rak amunisi lambung', rkE: 'Rak amunisi tambahan' };
const EDGE_H = ['Sisi bawah', 'Sisi sponson (lantai)', 'Sisi atas', 'Atap'], EDGE_T = ['Sisi bawah', 'Sisi atas', 'Atap'];

export function blueprint() { return CFG.bp ? sanitizeBP(CFG.bp) : newBlueprint('sov'); }
export function customModel(game) { return builderModel(blueprint(), game.models.b.parts.hull.geos[0].mat); }

// the kinds the weapons are listed under, and which vehicles carry each
const GUN_KINDS = { roc: { name: 'Roket & rudal', is: g => !!(g.rocket || g.mis || g.rap && g.rap.rk) }, auto: { name: 'Senapan mesin & otomatis', is: g => !!(g.mg || g.rap) }, how: { name: 'Howitzer & mortir', is: g => !!g.howitzer }, gun: { name: 'Meriam', is: () => true } };
let USERS = null; const gunUsers = () => { if (!USERS) { USERS = {}; for (const id of Object.keys(PRESETS)) { const b = newBlueprint(id); for (const k of new Set([b.gun.id, ...(b.guns || []).map(g => g.id)])) (USERS[k] = USERS[k] || []).push(id); } } return USERS; };
const XN = { tur: 'Di turret', hull: 'Di badan' }, TURN = { 0: 'Depan', 90: 'Kiri', '-90': 'Kanan', 180: 'Belakang' };
export class Workshop {
  constructor(game) { this.g = game; this.tab = 'hull'; this.open = false; this.t = 0; this.part = 'hull'; this.si = 0; this.pi = 1; this.crewSel = 'driver'; this.mvSel = 'tur'; this.rolSel = 0;
    this.hist = []; this.hi = -1; this.settle = false; this.down = 0; // undo / redo: the designs of this session, and the one shown
    addEventListener('pointerdown', () => { this.down = 1; }, true); for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { this.down = 0; }, true);
    $('wsUndo').onclick = () => this.step(-1); $('wsRedo').onclick = () => this.step(1);
    addEventListener('keydown', e => { if (!this.open || !(e.ctrlKey || e.metaKey) || /^(text|search)$/.test(e.target.type || '')) return; const k = e.key.toLowerCase(), d = k === 'z' ? (e.shiftKey ? 1 : -1) : k === 'y' ? 1 : 0; if (d) { e.preventDefault(); this.step(d); } });
  }
  // ---- undo / redo. One step = one finished change: a slider or dot is recorded when it has been let go
  snap() { return JSON.stringify(CFG.bp, (k, v) => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 || 0 : v); }
  note() {
    clearTimeout(this.ht); this.ht = 0; const s = this.snap(); if (s === this.hist[this.hi]) return;
    this.hist.length = this.hi + 1; this.hist.push(s); if (this.hist.length > 100) this.hist.shift(); this.hi = this.hist.length - 1; this.histUI();
  }
  noteSoon() { clearTimeout(this.ht); this.ht = setTimeout(() => { if (!this.open) return; if (this.down) this.noteSoon(); else this.note(); }, 300); }
  step(d) {
    if (this.down && this.dg) return; if (!this.settle) this.note(); // (a change made just now counts as a step first)
    const i = this.hi + d; if (i < 0 || i >= this.hist.length) return;
    this.hi = i; CFG.bp = JSON.parse(this.hist[i]); this.edge = null; this.settle = true; save(); this.histUI(); this.changed(true);
  }
  histUI() { const u = $('wsUndo'), r = $('wsRedo'); for (const b of [u, r]) b.classList.toggle('hidden', !this.open); u.disabled = this.hi < 1; r.disabled = this.hi >= this.hist.length - 1; }
  show() {
    this.fromM1 = !CFG.useBp; // the M1 is chosen: its own design is opened (the player's other designs stay where they are)
    if (this.fromM1) this.swap('m1'); if (!CFG.bp) CFG.bp = newBlueprint('sov'); save();
    this.open = true; this.g.wsOpen = true; this.frame(true);
    $('garagePanel').classList.add('hidden'); $('wsPanel').classList.remove('hidden'); $('wsBtn').classList.add('hidden');
    this.g.setInspect('normal'); this.g.gBushSel = null; this.g.makeGTank(); this.g.bushRebuild(); this.g.drawGarageTitle(); this.draw();
    clearTimeout(this.ht); if (this.snap() !== this.hist[this.hi]) { this.hist = [this.snap()]; this.hi = 0; } this.histUI(); // another design than the one left here: a new history
  }
  // put the design away in its place and take out the one of another vehicle
  swap(id) { const b = CFG.bp, S = bpSlot(id); if (b && b.base === id) return; if (b) CFG[bpSlot(b.base)] = b; const o = CFG[S]; CFG.bp = o && (o.base === id || S === 'bpOwn') ? o : newBlueprint(id); }
  hide() {
    if (CFG.useBp && plainM1(CFG.bp)) { CFG.useBp = false; save(); } // nothing changed on it: the M1 as it is
    this.note(); this.open = false; this.g.wsOpen = false; this.frame(false); this.histUI(); this.highlight();
    if (this.g.wsInGame) { $('wsPanel').classList.add('hidden'); $('garagePanel').classList.remove('hidden'); $('wsBtn').classList.remove('hidden'); this.g.closeWorkshopInGame(); return; }
    $('garagePanel').classList.remove('hidden'); $('wsPanel').classList.add('hidden'); $('wsBtn').classList.remove('hidden');
    this.g.setInspect('normal'); this.g.makeGTank(); this.g.bushRebuild(); this.g.drawGarage();
  }
  // what belongs to the workshop around the panel: its way back and the switch for how the tank is shown
  frame(on) { $('garageUI').classList.toggle('ws', on); for (const id of ['wsBack', 'wsInsp', 'wsDemo']) $(id).classList.toggle('hidden', !on); $('garageBack').classList.toggle('hidden', on); this.models(false); }
  models(on) { $('wsPanel').classList.toggle('pick', on); setIcon($('wsModel'), on ? 'done' : 'swap', on ? 'Selesai' : 'Ganti model'); $('wsModel').classList.toggle('on', on); $('wsPanel').scrollTop = 0; }
  // the blueprint changed: rebuild the display vehicle (debounced while a slider is dragged)
  changed(full) {
    clearTimeout(this.t); if (full) this.full = true;
    // while a finger still drags, a slow device waits for a longer rest: no picture freezes in the middle of the movement
    this.t = setTimeout(() => {
      const t0 = performance.now(); full = !!this.full; this.full = false;
      CFG.bp = sanitizeBP(CFG.bp);
      if (this.g.wsInGame && !CFG.useBp) { CFG.useBp = true; save(); full = true; } // building in the middle of a battle: that design is the one to drive
      if (this.fromM1 && CFG.bp.base === 'm1' && !plainM1(CFG.bp)) { this.fromM1 = false; if (!CFG.useBp) { CFG.useBp = true; save(); full = true; } } // the changed M1 is the one to drive
      const insp = this.g.gInspect; this.g.setInspect('normal'); this.g.makeGTank(); this.g.bushRebuild(); if (insp && insp !== 'normal') this.g.setInspect(insp);
      this.g.drawGarageTitle(); if (full) this.draw(); else this.drawStats();
      this.highlight();
      if (this.settle) { this.settle = false; clearTimeout(this.ht); this.hist[this.hi] = this.snap(); this.histUI(); } else this.noteSoon();
      this.cost = performance.now() - t0;
    }, this.down ? Math.min(450, Math.max(90, (this.cost || 0) * 1.5)) : 30);
  }
  // ---- moving parts: sliders and dragging the dots on the model
  mv(id) { const T = this.g.gTank, m = T && T.M.design && T.M.design.mv; return m && m[id]; }
  setMv(id, x, z, y) {
    const bp = CFG.bp, m = this.mv(id); if (!m) return; const c = (v, l) => l ? Math.round(Math.min(l[1], Math.max(l[0], v)) * 100) / 100 : 0; x = c(x, m.x); z = c(z, m.z);
    if (/^xg/.test(id)) { const g = bp.guns && bp.guns[+id.slice(2)]; if (!g) return; y = c(y === undefined ? m.v[2] : y, m.y); g.x = x; g.z = z; g.y = y; return [x, z, y]; }
    if (/^rol/.test(id)) { this.ownRollers(); bp.run.ro[+id.slice(3)] = z; return [0, z]; }
    if (id === 'tur') bp.tur.z = z; else if (id === 'engine') bp.hull.engZ = z; else if (id === 'driver' || id === 'gunner') (bp.crew.pos || (bp.crew.pos = {}))[id] = [x, z]; else if (id === 'cam' || id === 'gun') { y = c(y === undefined ? m.v[2] : y, m.y); (bp.off || (bp.off = {}))[id] = [x, z, y]; return [x, z, y]; } else (bp.off || (bp.off = {}))[id] = [x, z];
    return [x, z];
  }
  // the automatic rollers become the user's own as soon as one of them is moved
  ownRollers() { const r = CFG.bp.run; if (r.rn < 0) { const z = rollerLayout(CFG.bp).rollers.map(q => q.z); r.rn = z.length; r.ro = []; const even = rollerLayout(CFG.bp).rollers; r.ro = z.map((v, i) => Math.round((v - even[i].z) * 100) / 100); /* they stay where they stood */ } if (!Array.isArray(r.ro)) r.ro = []; for (let i = 0; i < r.rn; i++) r.ro[i] = r.ro[i] || 0; }
  posBody(bp) {
    const id = this.mvSel, m = this.mv(id), row = (ax, lab) => { const l = m && m['xzy'[ax]]; if (!l || l[1] - l[0] < 0.02) return ''; const v = m.v[ax]; return `<div class="wsr"><label>${lab}</label><b id="wsMv${ax}">${v.toFixed(2)} m</b><input type="range" data-mv="${ax}" min="${l[0].toFixed(2)}" max="${l[1].toFixed(2)}" step="0.01" value="${v.toFixed(2)}"></div>`; };
    return `<p class="note">Pilih bagian lalu geser dengan slider, atau seret titiknya langsung di model. Titik kuning = bagian terpilih, biru = kamera bidik.</p>
      <div class="chips wsc">${Object.entries(PARTS).map(([k, l]) => `<button class="chip ${id === k ? 'on' : ''}" data-part2="${k}">${k === 'tur' && isCas(bp.tur.type) ? 'Kasemat + meriam' : l}</button>`).join('')}</div>
      ${row(1, 'Geser maju (+) / mundur (−)')}${row(0, id === 'box' || (id === 'exh' && !['truck', 'bonnet'].includes(bp.hull.cab)) ? 'Geser keluar (+) / ke tengah (−)' : 'Geser kiri (+) / kanan (−)')}${id === 'cam' || id === 'gun' ? row(2, 'Naik (+) / turun (−)') : ''}
      ${id === 'gun' ? '<p class="note">' + (m ? 'Laras bergeser bersama mantlet, sungsang, dan senapan koaksial. Di model, seret titiknya ke samping atau ke atas dan bawah; maju mundur lewat slider. Laras hanya bisa digeser sejauh masih ada pelat depan di belakang mantlet.' : 'Meriam pada dudukan terbuka terikat di penyangganya, jadi tidak bisa digeser sendiri.') + '</p>' : ''}
      ${id === 'cam' ? '<p class="note">Tempat mata Anda saat mode bidik. Jaraknya dihitung dari optik penembak dan ikut bergeser bersamanya. Kamera tinggi bisa mengintip dari balik gundukan, tetapi laras belum tentu bebas dari rintangan.</p>' : ''}
      ${id === 'gunner' ? '<p class="note">Kursi penembak di dalam turret. Letaknya menentukan bagian mana yang mengenai penembak saat armor tertembus. Lihat hasilnya di tampilan Modul &amp; kru.</p>' : ''}
      ${id === 'driver' ? this.chips('hull.cab', CABS, 'Bentuk kabin pengemudi') + '<p class="note">Kursi pengemudi ikut bergeser bersama kabinnya. Kabin menonjol punya armor sendiri dan bisa ditembak.</p>' : ''}
      ${id === 'engine' ? this.toggle('hull.engFront', 'Mesin di depan') + '<p class="note">Kisi mesin, knalpot, dan titik berat ikut bergeser. Mesin di depan melindungi kru, tapi mudah rusak saat tertembus.</p>' : ''}
      ${id === 'trans' ? '<p class="note">Angkanya dihitung dari tengah lambung. ' + (bp.drive === 'wheel' ? '' : 'Roda gigi penggerak rantai selalu ada di ujung yang lebih dekat dengan transmisi. ') + 'Transmisi di depan mudah kena tembakan dari depan; di belakang mudah kena dari belakang. Titik berat kendaraan ikut bergeser.</p>' : ''}
      ${/^rk/.test(id) ? '<p class="note">' + (m ? 'Rak yang terkena bisa meledak, jadi taruh di balik armor tebal atau jauh dari arah musuh. Lihat letaknya di tampilan Modul &amp; kru.' + (id === 'rkR' ? ' Rak siap pakai di bustle punya panel blow-off; bila digeser masuk ke ruang turret, ledakannya menghancurkan kendaraan.' : id === 'rkE' ? ' Rak tambahan hanya terisi bila peluru di lambung lebih dari 10.' : '') : 'Kendaraan ini tidak punya rak itu, atau raknya menyatu dengan senjata.') + '</p>' : ''}
      ${id === 'exh' ? '<p class="note">' + (bp.hull.cab === 'truck' ? 'Cerobong berdiri di belakang kabin; digeser mundur ia naik ke atas peti amunisi. Asap selalu keluar dari ujungnya.' : 'Kiri dan kanan bergeser bersama. Digeser maju, knalpot pindah dari pelat belakang ke sisi lambung, di bawah atap supaya turret dan meriam bebas berputar; digeser mundur sampai habis, kembali ke pelat belakang. Asap selalu keluar dari ujung pipanya.') + '</p>' : ''}
      ${id === 'box' ? '<p class="note">Kotak selalu berada di luar jalur putar turret. Bila dek tidak cukup, kotak digantung di sisi lambung.</p>' : ''}
      ${id === 'tur' ? `<p class="note">Seluruh turret bergeser bersama cincin, meriam, dan krunya.${bp.tur.free ? ' Bila badan turret jauh dari cincinnya, pusatkan porosnya.' : ''}</p>` + (bp.tur.free ? '<div class="chips wsc"><button class="chip" id="wsMvCtr">Pusatkan poros di badan turret</button></div>' : '') : ''}
      <div class="chips wsc"><button class="chip" id="wsMvRst">Kembalikan posisi bagian ini</button></div>`;
  }
  wirePos() {
    const B = $('wsBody');
    B.querySelectorAll('[data-part2]').forEach(b => b.onclick = () => { this.mvSel = b.dataset.part2; this.draw(); });
    B.querySelectorAll('[data-mv]').forEach(el => { const ax = +el.dataset.mv; el.oninput = () => { const v = this.mv(this.mvSel).v.slice(); v[ax] = +el.value; B.querySelectorAll('[data-mv]').forEach(o => { v[+o.dataset.mv] = +o.value; }); this.setMv(this.mvSel, v[0], v[1], v[2]); $('wsMv' + ax).textContent = (+el.value).toFixed(2) + ' m'; this.changed(false); }; el.onchange = () => { save(); this.changed(true); }; });
    $('wsMvRst').onclick = () => { const id = this.mvSel, bp = CFG.bp; if (id === 'tur') bp.tur.z = PRESETS[bp.base].tur.z; else if (id === 'engine') bp.hull.engZ = 0; else if (id === 'driver' || id === 'gunner') { if (bp.crew.pos) delete bp.crew.pos[id]; } else if (bp.off) delete bp.off[id]; save(); this.changed(true); };
    if ($('wsMvCtr')) $('wsMvCtr').onclick = () => { centreTurret(CFG.bp); save(); this.changed(true); };
  }
  // ---- more guns (bp.guns, xguns-build.js): a list, and the settings of the chosen one; its dot is dragged on the model
  xgBody(bp) {
    const L = bp.guns || [], i = this.xgSel = Math.min(L.length - 1, Math.max(0, this.xgSel || 0)), g = L[i], k = a => `guns.${i}.${a}`, cas = isCas(bp.tur.type);
    const s = (a, l, u, n) => this.slider(k(a), l, u, n, XG_LIM[a]), head = `<div class="wsl">Meriam tambahan (${L.length}/${XG_MAX})</div><div class="chips wsc">${L.map((q, j) => `<button class="chip ${j === i ? 'on' : ''}" data-xg="${j}">${j + 1} · ${esc(gunOf(q.id).short)}</button>`).join('')}${L.length < XG_MAX ? '<button class="chip" id="xgAdd">+ Tambah meriam</button>' : ''}</div>`;
    if (!g) return head + '<p class="note">Pasang sampai enam meriam lagi, di mana saja pada turret atau badan kendaraan. Semuanya ikut membidik dan menembak dengan tombol tembak, dan masing-masing mengisi pelurunya sendiri.</p>';
    const q = gunOf(g.id), list = Object.keys(GUNS).filter(xgKind), [ap, he] = roundsOf(q.cal);
    return head + `<p class="note">Seret titik kuning di model, atau pakai slider. Meriam yang diletakkan di dalam badan otomatis maju sampai ke pelat; yang di luar diberi dudukan.</p>
      <div class="chips wsc"><button class="chip ${this.xgUp ? '' : 'on'}" data-xgup="0">Seret: maju & samping</button><button class="chip ${this.xgUp ? 'on' : ''}" data-xgup="1">Seret: naik & samping</button></div>
      ${s('x', 'Geser kiri (+) / kanan (−)', ' m')}${s('y', 'Naik (+) / turun (−)', ' m')}${s('z', 'Geser maju (+) / mundur (−)', ' m')}
      ${cas ? '' : this.chips(k('on'), XN, 'Terpasang')}${this.chips(k('r'), TURN, 'Arah hadap')}${s('r', 'Arah hadap', '°', 'kiri (+) / kanan (−)')}${s('lim', 'Busur putar', '°', 'ke tiap sisi; 0 = hanya naik turun')}
      ${this.gunChips(k('id'), list, 'Jenis meriam tambahan')}<p class="note">${esc(q.note || '')}</p>${this.slider(k('L'), 'Panjang laras', ' kal.', `${f1(q.cal * g.L / 1000)} m · ${ap} AP + ${he} HE`, [q.Lmin, q.Lmax, 0.5])}
      ${this.chips(k('brake'), { none: 'Tanpa rem moncong', baffle: 'Rem moncong ganda', multi: 'Rem moncong multi-lubang' }, 'Rem moncong')}
      ${s('rp', 'Pelat rak amunisi', ' mm', 'melindungi peluru siap pakai dari depan, samping, dan atas')}
      <div class="chips wsc"><button class="chip" id="xgDemo">Putar animasi isi ulang</button>${L.length < XG_MAX ? '<button class="chip" id="xgCopy">Salin ke sisi lain</button>' : ''}<button class="chip" id="xgDel">✖ Hapus meriam ini</button>${L.length > 1 ? '<button class="chip" id="xgDelAll">✖ Hapus semua meriam tambahan</button>' : ''}</div>
      <div class="wsl">Cara menembak</div><div class="chips wsc"><button class="chip ${bp.gunsSeq ? '' : 'on'}" data-xgq="0">Semua bersamaan</button><button class="chip ${bp.gunsSeq ? 'on' : ''}" data-xgq="1">Bergantian</button></div>`;
  }
  wireXg(B) {
    const bp = CFG.bp, done = () => { save(); this.changed(true); }, c = (id, f) => { const e = $(id); if (e) e.onclick = f; };
    B.querySelectorAll('[data-xg]').forEach(b => b.onclick = () => { this.xgSel = +b.dataset.xg; const y = B.scrollTop; this.draw(); B.scrollTop = y; this.markers(); });
    B.querySelectorAll('[data-xgup]').forEach(b => b.onclick = () => { this.xgUp = b.dataset.xgup === '1'; const y = B.scrollTop; this.draw(); B.scrollTop = y; });
    B.querySelectorAll('[data-xgq]').forEach(b => b.onclick = () => { if (b.dataset.xgq === '1') bp.gunsSeq = true; else delete bp.gunsSeq; done(); });
    // a new one: beside the main gun, or in the bow where the gun stands in the hull; the next one on the other side, then a little higher
    c('xgAdd', () => { const L = bp.guns || (bp.guns = []), n = L.length, T = this.g.gTank, cas = isCas(bp.tur.type) || bp.tur.type === 'open', s = n % 2 ? -1 : 1, sh = T && T.M.design && T.M.design.shape, gy = T ? T.M.gunPivot.y * 0.92 : 2, ty0 = T ? T.M.turretPivot.y * 0.92 : 1.5;
      const id = GUNS[bp.gun.id] && gunOf(bp.gun.id).era === 'ww2' ? 'm6_37' : xgKind('kwk39') ? 'kwk39' : Object.keys(GUNS).find(xgKind); L.push({ id, L: gunOf(id).L, on: cas ? 'hull' : 'tur', x: s * (cas ? 0.7 : Math.max(0.45, bp.tur.W * 0.3)), y: cas ? Math.max(0.6, ty0 - 0.25) : gy - ty0 + Math.floor(n / 2) * 0.3, z: 0, r: 0, lim: 15, brake: 'none' }); this.xgSel = n; done(); });
    c('xgCopy', () => { const g = bp.guns[this.xgSel]; bp.guns.push({ ...g, x: Math.abs(g.x) < 0.1 ? 0.5 : -g.x, r: Math.abs(g.r) === 180 ? g.r : -g.r }); this.xgSel = bp.guns.length - 1; done(); });
    c('xgDemo', () => { const T = this.g.gTank; if (!T || !T.xg) return; const G = T.xg[this.xgSel].G; if (!G.see && (this.g.gInspect || 'normal') === 'normal') { this.g.setInspect('interior'); const y = B.scrollTop; this.draw(); B.scrollTop = y; } T.xgDemo = 0; });
    c('xgDelAll', () => { delete bp.guns; this.xgSel = 0; done(); });
    c('xgDel', () => { bp.guns.splice(this.xgSel, 1); this.xgSel = Math.max(0, this.xgSel - 1); done(); });
  }
  // dots on the movable parts (always on top, constant size on the screen)
  markers() {
    if (this.dots) { this.dots.forEach(o => { o.parent && o.parent.remove(o); o.material.dispose(); }); this.dots = null; }
    const T = this.g.gTank; if (!T || !this.open || !['pos', 'run', 'gun'].includes(this.tab) || !T.M.design || !T.M.design.mv) return;
    if (!this.dotTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.fillStyle = 'rgba(10,14,11,.75)'; q.beginPath(); q.arc(32, 32, 30, 0, 7); q.fill(); q.fillStyle = '#fff'; q.beginPath(); q.arc(32, 32, 20, 0, 7); q.fill(); this.dotTex = new THREE.CanvasTexture(c); }
    this.dots = (this.tab === 'run' || this.tab === 'gun' ? Object.keys(T.M.design.mv).filter(k => (this.tab === 'run' ? /^rol/ : /^xg/).test(k)) : Object.keys(PARTS)).map(id => { const m = T.M.design.mv[id]; if (!m) return null; const sel = id === this.dotSel();
      const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dotTex, color: sel ? 0xffd24a : id === 'cam' ? 0x6cc4ff : 0xc9d4c4, depthTest: false, transparent: true, sizeAttenuation: false })); o.scale.setScalar(sel ? 0.06 : 0.042); o.renderOrder = 20; o.userData.mv = id;
      o.position.set(m.p[0], m.p[1], m.p[2]).multiplyScalar(1 / 0.92); T.frames.hull.add(o); return o; }).filter(Boolean);
  }
  dotSel() { return this.tab === 'run' ? 'rol' + this.rolSel : this.tab === 'gun' ? 'xg' + (this.xgSel || 0) : this.mvSel; }
  // press on a dot: pick that part up. The finger's movement on the screen is turned into metres over the vehicle
  grab(e) {
    if (!['pos', 'run', 'gun'].includes(this.tab) || !this.dots) return false;
    const r = this.g.renderer.domElement.getBoundingClientRect(), cam = this.g.camera, scr = v => { v.project(cam); return [(v.x + 1) / 2 * r.width + r.left, (1 - v.y) / 2 * r.height + r.top]; };
    this.g.gTank.root.updateMatrixWorld(true);
    let best = null, bd = 34; for (const o of this.dots) { const [x, y] = scr(o.getWorldPosition(new THREE.Vector3())), d = Math.hypot(x - e.clientX, y - e.clientY) - (o.userData.mv === this.dotSel() ? 14 : 0); if (d < bd) { bd = d; best = o; } }
    if (!best) return false;
    const id = best.userData.mv, m = this.mv(id), F = this.g.gTank.frames.hull, up = id === 'gun' || this.tab === 'gun' && !!this.xgUp, at = (dx, dz) => scr(F.localToWorld(new THREE.Vector3(m.p[0] + dx, m.p[1] + (up ? dz : 0), m.p[2] + (up ? 0 : dz)).multiplyScalar(1 / 0.92)));
    const o = at(0, 0), X = at(0.5, 0), Z = at(0, 0.5);
    this.dg = { id, up, x0: e.clientX, y0: e.clientY, v: m.v.slice(), p: m.p.slice(), sx: m.x ? [(X[0] - o[0]) * 2, (X[1] - o[1]) * 2] : [0, 0], sz: [(Z[0] - o[0]) * 2, (Z[1] - o[1]) * 2], t: 0, lim: m };
    if (this.dotSel() !== id) { if (this.tab === 'run') this.rolSel = +id.slice(3); else if (this.tab === 'gun') this.xgSel = +id.slice(2); else this.mvSel = id; this.draw(); this.markers(); }
    return true;
  }
  dragTo(e) {
    const d = this.dg; if (!d) return; const mx = e.clientX - d.x0, my = e.clientY - d.y0, [a, b] = d.sx, [c, f] = d.sz, L = 300; // damped least squares: steady even when an axis points at the camera
    const A = a * a + b * b + L, B = a * c + b * f, D = c * c + f * f + L, u = a * mx + b * my, v = c * mx + f * my, det = A * D - B * B;
    const n0 = d.v[0] + (D * u - B * v) / det, n1 = (A * v - B * u) / det, q = d.up ? this.setMv(d.id, n0, d.v[1], d.v[2] + n1) : this.setMv(d.id, n0, d.v[1] + n1); if (!q) return; // the gun is dragged over the turret's front: sideways and up
    const o = this.dots && this.dots.find(o => o.userData.mv === d.id); if (o) { o.position.x = (d.p[0] + q[0] - d.v[0]) / 0.92; o.position.z = (d.p[2] + q[1] - d.v[1]) / 0.92; if (d.up) o.position.y = (d.p[1] + q[2] - d.v[2]) / 0.92; }
    [0, 1, 2].forEach(i => { const el = document.querySelector(`[data-mv="${i}"]`); if (el) { el.value = q[i]; $('wsMv' + i).textContent = q[i].toFixed(2) + ' m'; } });
    if (/^xg/.test(d.id)) ['x', 'z', 'y'].forEach((a, i) => { const k = `guns.${d.id.slice(2)}.${a}`, el = document.querySelector(`[data-k="${k}"]`); if (el) { el.value = q[i]; $('wsv_' + k.replace(/\./g, '_')).textContent = q[i].toFixed(2) + ' m'; } });
    if (/^rol/.test(d.id)) { const k = d.id.slice(3), el = document.querySelector(`[data-k="run.ro.${k}"]`); if (el) { el.value = q[1]; $('wsv_run_ro_' + k).textContent = q[1].toFixed(2) + ' m'; } }
    const now = performance.now(); if (now - d.t > Math.max(140, (this.cost || 0) * 2.5)) { d.t = now; this.g.setInspect('normal'); this.g.makeGTank(); this.g.bushRebuild(); this.highlight(); }
  }
  drop() { if (!this.dg) return; this.dg = null; save(); this.changed(true); }
  draw() {
    const bp = CFG.bp = sanitizeBP(CFG.bp);
    $('wsName').value = bp.name; $('wsName').onchange = () => { CFG.bp.name = $('wsName').value.slice(0, 32) || 'Rancangan'; save(); this.noteSoon(); this.g.drawGarageTitle && this.g.drawGarageTitle(); };
    // which vehicle the player drives (in every mode)
    $('wsDrive').parentNode.classList.toggle('hidden', !hasTank(CFG, 'm1')); // (nothing to choose without the M1)
    $('wsDrive').querySelectorAll('[data-d]').forEach(b => { b.classList.toggle('on', +b.dataset.d === (CFG.useBp ? 1 : 0)); b.onclick = () => { CFG.useBp = b.dataset.d === '1'; save(); this.draw(); }; });
    $('wsReset').onclick = async () => { const base = PRESETS[CFG.bp.base] ? CFG.bp.base : 'mbt';
      if (!await askConfirm(`Kembalikan rancangan ke model dasar "${PRESETS[base].name}"? Semua perubahan akan hilang.`, 'Reset')) return;
      CFG.bp = newBlueprint(base); this.si = 0; this.pi = 0; this.edge = null; save(); this.models(false); this.changed(true); this.g.msg && this.g.msg('Model dikembalikan ke awal', 1.6); };
    $('wsBack').onclick = () => this.hide(); $('wsModel').onclick = () => this.models(!$('wsPanel').classList.contains('pick'));
    const insp = [['normal', 'Eksterior', 'eye'], ['armor', 'Tebal armor', 'arm'], ['modules', 'Modul & kru', 'mods']];
    $('wsInsp').innerHTML = insp.map(([k]) => `<button class="gi ${(this.g.gInspect || 'normal') === k ? 'on' : ''}" data-i="${k}"></button>`).join(''); insp.forEach(([, l, ic], i) => setIcon($('wsInsp').children[i], ic, l));
    $('wsInsp').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { this.g.setInspect(b.dataset.i); this.draw(); });
    $('wsPre').innerHTML = Object.entries(PRESETS).filter(([k]) => hasTank(CFG, k)).map(([k, p]) => `<button class="chip ${CFG.bp.base === k ? 'on' : ''}" data-p="${k}" data-cls="${classOf(k)}">${esc(p.name)}</button>`).join('');
    $('wsPre').querySelectorAll('[data-p]').forEach(b => b.onclick = async () => { const id = b.dataset.p, S = bpSlot(id), now = bpSlot(CFG.bp.base), o = CFG[S];
      if (S === now) { if (!await askConfirm(`Ganti rancangan dengan model "${PRESETS[id].name}"? Rancangan sekarang akan hilang.`, 'Ganti')) return; CFG.bp = newBlueprint(id); }
      else if (OWNED.includes(id)) this.swap(id); // (it has a place of its own: nothing is lost)
      else { if (o && !await askConfirm(`Ganti rancangan bengkel "${o.name}" dengan model "${PRESETS[id].name}"? Rancangan itu akan hilang.`, 'Ganti')) return; CFG[now] = CFG.bp; CFG.bp = newBlueprint(id); }
      this.models(false); this.si = 0; this.pi = 0; this.edge = null; save(); this.changed(true); });
    classTabs($('wsPre'), [...$('wsPre').children], CFG.bp.base, classOf(CFG.bp.base));
    { let n = $('wsCls'); if (!n) { n = document.createElement('p'); n.id = 'wsCls'; n.className = 'note'; $('wsPre').after(n); } n.textContent = `Kelas mengikuti lambung: ${CLASSES[classOfBp(CFG.bp)]}. Mengganti turret atau meriam tidak mengubah kelas.`; }
    const rec = !!RECO[CFG.bp.hull.cab], tabs = rec ? [['reco', 'Derek'], ...TABS.filter(([k]) => !['shape', 'tur', 'gun'].includes(k))] : TABS; if (!tabs.some(([k]) => k === this.tab)) this.tab = tabs[0][0];
    $('wsTabs').innerHTML = tabs.map(([k]) => `<button class="gi ${this.tab === k ? 'on' : ''}" data-t="${k}"></button>`).join(''); tabs.forEach(([k, l], i) => setIcon($('wsTabs').children[i], k === 'power' ? 'engine' : k, l));
    $('wsTabs').querySelectorAll('[data-t]').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.models(false); this.draw(); });
    $('wsBody').innerHTML = `<div class="wsT">${tabs.find(([k]) => k === this.tab)[1]}</div>` + this.body(bp); { const n = $('wsBody').querySelector('.note'); if (n) n.onclick = () => n.classList.toggle('all'); } // (a tap shows the whole note)
    this.wire();
    if (this.tab === 'donor') this.wireDonor(); if (this.tab === 'shape') this.wireShape(); if (this.tab === 'pos') this.wirePos();
    this.highlight();
    this.drawStats();
  }
  // ---- controls
  slider(k, label, unit = '', note = '', lim, val) {
    const [a, b, st] = lim || LIMITS[k], v = val !== undefined ? val : getK(CFG.bp, k);
    return `<div class="wsr"><label>${label}${note ? `<small>${note}</small>` : ''}</label><b id="wsv_${k.replace(/\./g, '_')}">${fmt(v, st)}${unit}</b><input type="range" data-k="${k}" data-u="${unit}" min="${a}" max="${b}" step="${st}" value="${v}"></div>`;
  }
  // wheeled: spacing between neighbouring axles (starts at the automatic layout; "Otomatis" returns to it)
  gapSlider(bp) {
    const w = wheelGap(bp), r2 = x => Math.round(x * 100) / 100;
    return this.slider('run.gap', 'Jarak depan–belakang (antar gandar)', ' m', w.custom ? 'diatur sendiri' : 'otomatis', [r2(w.min), r2(Math.max(w.max, w.min + 0.01)), 0.01], r2(w.gap))
      + (w.custom ? '<div class="chips wsc"><button class="chip" id="wsGapAuto">Otomatis</button></div>' : '');
  }
  layNote(bp) {
    if (!LAYS[bp.run.lay] || bp.run.lay === 'single') return ''; if (bp.run.lay === 'bogie') return `<p class="note">${esc(LAYS.bogie.note)}</p>`; const w = rollerLayout(bp), c = Math.round((bp.run.D - w.pitch) * 100);
    return `<p class="note">${esc(LAYS[bp.run.lay].note)} ${c > 0 ? `Roda saling menutupi ${c} cm.` : 'Roda belum saling menutupi: tambah jumlah roda atau diameternya.'} Diameter dibatasi agar roda pada bidang yang sama tidak bersentuhan.</p>`;
  }
  // tracked: the return rollers under the top run (number, spacing, place along the hull, height)
  rollerSliders(bp) {
    const w = rollerLayout(bp), r2 = x => Math.round(x * 100) / 100, a = w.auto ? 'otomatis' : 'diatur sendiri', S = (k, l, u, nt, lo, hi, v) => this.slider(k, l, u, nt, [r2(lo), r2(Math.max(hi, lo + 0.01)), 0.01], r2(v));
    return '<div class="wsl">Rol penahan rantai atas</div>' + this.slider('run.rn', 'Jumlah rol per sisi', '', w.n ? a : a + ' · tanpa rol, rantai bertumpu di roda jalan', [0, 8, 1], w.n)
      + (w.n > 1 ? S('run.rgap', 'Jarak antar rol', ' m', '', w.min, w.max, w.gap) : '') + (w.n ? S('run.rz', 'Geser semua rol maju (+) / mundur (−)', ' m', '', w.lo, w.hi, w.off) + S('run.rh', 'Tinggi rol tambahan', ' m', w.need > 0.005 ? 'sudah dinaikkan sedikit agar tidak menabrak roda jalan' : '', 0, Math.min(0.35, Math.max(0, w.roof - w.need)), w.auto ? 0 : Math.max(0, w.lift - w.need)) : '')
      + this.eachRoller(w, S)
      + (w.auto ? '' : '<div class="chips wsc"><button class="chip" id="wsRolAuto">Otomatis</button></div>');
  }
  // tracked: length and place of the whole track, and the bogies' spacing
  trackSliders(bp) {
    const w = rollerLayout(bp), r2 = x => Math.round(x * 100) / 100, S = (k, l, nt, lo, hi, v) => hi - lo < 0.02 ? '' : this.slider(k, l, ' m', nt, [Math.ceil(lo * 100 - 0.01) / 100, Math.floor(hi * 100 + 0.01) / 100, 0.01], r2(v)), R = bp.run;
    return '<div class="wsl">Panjang dan letak rantai</div>' + S('run.tl', 'Panjang rantai (poros depan ke poros belakang)', (R.tl > 0 ? 'diatur sendiri' : 'otomatis') + ' · paling pendek sampai roda jalan hampir bersentuhan', w.lenMin, w.lenMax, w.len)
      + S('run.tz', 'Geser rantai maju (+) / mundur (−)', '', w.tzLo, w.tzHi, w.tShift) + (w.own0 ? '<div class="chips wsc"><button class="chip" id="wsTrkAuto">Rantai otomatis</button></div>' : '')
      + (w.bogies.length ? '<div class="wsl">Letak dan ukuran bogie</div>' + (w.bogies.length > 1 ? S('run.bgap', 'Jarak antar bogie', R.bgap > 0 ? 'diatur sendiri' : 'otomatis (merata)', w.bMin, w.bMax, w.bGap) : '') + S('run.bz', 'Geser semua bogie maju (+) / mundur (−)', '', -w.bRoom, w.bRoom, w.bOff)
        + (w.bogies.length > 1 && w.bRoom < 0.02 ? '<p class="note">Bogie sudah memenuhi panjang rantai. Kurangi jaraknya dulu untuk menggesernya.</p>' : '') + S('run.bpair', 'Jarak dua roda dalam satu bogie', (R.bpair > 0 ? 'diatur sendiri' : 'otomatis') + ' · dari poros ke poros', w.pairMin, w.pairMax, w.pair) + this.slider('run.bsz', 'Tebal dan besar rangka saja', '×', 'rangka, lengan, dan pegas tanpa roda · makin besar makin berat', [0.6, 1.6, 0.05])
        + (R.bgap > 0 || R.bz || R.bpair > 0 || R.bsz !== 1 ? '<div class="chips wsc"><button class="chip" id="wsBogAuto">Bogie bawaan</button></div>' : '') : '') + this.transChips(bp);
  }
  // a half-track's front wheels
  frontSliders(bp) {
    const w = frontWheel(bp), lo = v => Math.ceil(v * 100 - 0.01) / 100, hi = v => Math.floor(v * 100 + 0.01) / 100;
    return '<div class="wsl">Roda depan</div>' + this.slider('run.fw.D', 'Diameter roda depan', ' m', '', [0.6, 1.4, 0.01], w.D) + this.slider('run.fw.w', 'Lebar ban depan', ' m', '', [0.18, 0.6, 0.01], w.w)
      + this.slider('run.fw.z', 'Geser roda depan maju (+) / mundur (−)', ' m', 'makin maju makin stabil, tetapi radius putar lebih besar', [lo(w.lo), hi(w.hi), 0.01], w.dz) + this.slider('run.fw.x', 'Geser roda depan ke luar', ' m', '', [lo(w.xLo), 0.5, 0.01], w.dx) + (w.moved ? this.dflt('fw', 'Roda depan bawaan') : '');
  }
  dflt(k, label) { return `<div class="chips wsc"><button class="chip" data-dflt="${k}">${label}</button></div>`; }
  // the plate along the hull over the tracks, and a bonneted lorry's bumper and wings
  sideBody(bp) {
    const d = bp.drive, R = bp.run, r2 = v => Math.round(v * 100) / 100; let h = '';
    if (d !== 'wheel') { const top = beltTop(bp), p = sidePlate(bp, top), S = (k, l, n, a, v) => this.slider('run.pl.' + k, l, ' m', n, a, v), in2 = (v, [a, b]) => r2(Math.min(b, Math.max(a, v)));
      h += '<div class="wsl">Fender rantai</div>' + (bp.hull.spon ? '<p class="note">Lambung ini memakai sponson, jadi fender rantai tertutup lambung. Matikan Sponson di tab Lambung untuk memakainya.</p>'
        : this.chips('run.pl.k', PLATES, '', p.k) + (p.k === 'none' ? '' : S('f', 'Ujung depan maju (+) / mundur (−)', d === 'half' && p.ef === 'flat' ? 'otomatis berhenti di belakang roda depan · bila dilewati, fender terpotong di roda' : '', [r2(p.fr[0]), r2(p.fr[1]), 0.01], in2(p.f, p.fr)) + S('r', 'Ujung belakang maju (+) / mundur (−)', '', [r2(p.rr[0]), r2(p.rr[1]), 0.01], in2(p.r, p.rr))
          + this.chips('run.pl.ef', PLATE_ENDS, 'Bentuk ujung depan fender', p.ef) + this.chips('run.pl.er', PLATE_ENDS, 'Bentuk ujung belakang fender', p.er) + (p.ef !== 'flat' || p.er !== 'flat' ? S('d', 'Ujung fender turun sejauh', 'lebih pendek sendiri bila terhalang roda depan', [0.08, 0.6, 0.01], p.d) : '')
          + S('w', 'Lebar fender ditambah (+) / dikurangi (−)', '', [-0.2, 0.4, 0.01], p.w) + (p.k !== 'flat' && p.w >= -0.02 ? S('ed', 'Tinggi tepi samping fender', 'tepi yang menutup sisi rantai · bukan armor', [0.03, 0.4, 0.01], p.ed) : '') + S('y', 'Fender lebih tinggi', '', [0, 0.5, 0.01], p.y) + this.slider('run.pl.t', 'Tebal fender', ' mm', 'makin tebal makin berat · bukan armor', [3, 50, 1], p.t) + this.slider('run.pl.bx', 'Kotak alat di atas fender', '', 'per sisi', [0, 4, 1], p.bx))
          + (R.pl && Object.keys(R.pl).length ? this.dflt('pl', 'Fender bawaan') : '')); }
    if (bp.hull.cab === 'bonnet') { const b = { k: 'std', w: 0, h: 0.19, y: 0, z: 0, wg: 'full', ...R.bm }, S = (k, l, a) => this.slider('run.bm.' + k, l, ' m', '', a, b[k]);
      h += this.chips('run.bm.k', BUMPERS, 'Bumper depan') + (b.k === 'none' ? '' : S('w', 'Lebar bumper ditambah (+) / dikurangi (−)', [-1.2, 0.6, 0.01]) + S('h', 'Tinggi profil bumper', [0.1, 0.5, 0.01]) + S('y', 'Bumper naik (+) / turun (−)', [-0.25, 0.5, 0.01]) + S('z', 'Bumper maju', [0, 0.6, 0.01]))
        + this.chips('run.bm.wg', WINGS, 'Sepatbor depan dan pijakan pintu') + (b.k !== 'std' || b.w || b.y || b.z || b.wg !== 'full' || Math.abs(b.h - 0.19) > 1e-6 ? this.dflt('bm', 'Bumper dan sepatbor bawaan') : ''); }
    return h;
  }
  // the whole bogie follows its wheels' diameter: wheels, arms, frame and the space between the wheels
  bogieSize(bp) {
    const q = JSON.parse(JSON.stringify(bp)); let hi = 0.4; for (let D = 0.41; D <= 1.2; D += 0.01) { q.run.D = D; if (bp.run.bpair > 0) q.run.bpair = bp.run.bpair * D / bp.run.D; if (!rollerLayout(q).fits) break; hi = D; }
    hi = Math.max(bp.run.D, Math.round(hi * 100) / 100);
    return this.slider('run.D', 'Ukuran bogie beserta rodanya', ' m', `diameter roda; rangka, lengan, dan jarak rodanya ikut membesar · paling besar ${hi.toFixed(2)} m untuk ${bp.run.n / 2} bogie`, [0.4, Math.max(hi, 0.41), 0.01]);
  }
  transChips(bp) {
    const t = bp.off && bp.off.trans, m = this.mv('trans'), f = t && (m ? m.v[1] > (m.z[0] + m.z[1]) / 2 : t[1] > 0), B = (id, on, l) => `<button class="chip ${on ? 'on' : ''}" data-tr="${id}">${l}</button>`;
    return `<div class="wsl">Posisi transmisi</div><div class="chips wsc">${B('auto', !t, 'Bawaan')}${B('front', t && f, 'Depan')}${B('rear', t && !f, 'Belakang')}</div><p class="note">${bp.drive === 'wheel' ? '' : `Roda gigi penggerak rantai sekarang di ${rollerLayout(bp).sprFront ? 'depan' : 'belakang'}. `}Untuk menggeser halus, buka tab Posisi lalu pilih Transmisi.</p>`;
  }
  // one roller at a time, numbered from the front; its dot can be dragged on the model too
  eachRoller(w, S) {
    if (!w.n) return ''; this.rolSel = Math.min(this.rolSel, w.n - 1); const i = this.rolSel, e = w.each[i];
    return `<div class="wsl">Geser satu rol (nomor 1 = paling depan)</div><p class="note">Pilih rol di sini, atau seret titiknya langsung di model.</p><div class="chips wsc">${w.each.map((q, k) => [k, `<button class="chip ${k === i ? 'on' : ''}" data-rol="${k}">Rol ${w.n - k}${Math.abs(q.v) > 0.005 ? ' •' : ''}</button>`]).reverse().map(q => q[1]).join('')}</div>`
      + S('run.ro.' + i, `Rol ${w.n - i}: maju (+) / mundur (−)`, ' m', '', e.lo, e.hi, e.v) + (w.own ? '<div class="chips wsc"><button class="chip" id="wsRolRow">Ratakan kembali semua rol</button></div>' : '');
  }
  chips(k, opts, label, val) {
    const v = val !== undefined ? val : getK(CFG.bp, k);
    return `${label ? `<div class="wsl">${label}</div>` : ''}<div class="chips wsc">${Object.entries(opts).map(([id, o]) => `<button class="chip ${String(v) === String(id) ? 'on' : ''}" data-c="${k}" data-v="${id}" title="${esc(o.note || '')}">${esc(o.name || o)}</button>`).join('')}</div>`;
  }
  rkSum(g, bp) { return `Lebar ${rkWidth(g, bp).toFixed(1)} m · ${rkPerTier(g, bp)} roket × ${rkTiers(g, bp)} tingkat = ${addCount(g, bp)} roket`; }
  // steering of each axle: fixed, with the stick, the other way round; how far it turns
  steerBody(bp) {
    const S = steerOf(bp), n = S.length, same = f => S.every((v, i) => Math.abs(v - f[i]) < 0.02), set = this.steerSets(n);
    const row = (v, i) => `<div class="wsl">Gandar ${i + 1}${n > 1 && !i ? ' (depan)' : n > 1 && i === n - 1 ? ' (belakang)' : ''}</div><div class="chips wsc">${[['0', 'Lurus', !v], ['1', 'Belok', v > 0], ['-1', 'Belok terbalik', v < 0]].map(([k, t, on]) => `<button class="chip ${on ? 'on' : ''}" data-st="${i}:${k}">${t}</button>`).join('')}</div>`
      + (v ? `<div class="wsr"><label>Sudut belok</label><b id="wsSt${i}">${Math.round(Math.abs(v) * 34)}°</b><input type="range" data-sta="${i}" min="0.15" max="1" step="0.05" value="${Math.abs(v)}"></div>` : '');
    return `<div class="wsl">Kemudi roda</div>${n > 1 ? `<div class="chips wsc"><button class="chip ${bp.run.st ? '' : 'on'}" data-sts="auto">Otomatis</button>${Object.entries(set).map(([k, q]) => `<button class="chip ${bp.run.st && same(q.f) ? 'on' : ''}" data-sts="${k}">${q.name}</button>`).join('')}</div>` : ''}${S.map(row).join('')}
      <p class="note">Roda belakang yang dibalik membuat radius putar lebih kecil. Semua roda searah membuat kendaraan bergerak menyamping.</p>`;
  }
  steerSets(n) {
    const f = g => Array.from({ length: n }, (_, i) => g(i)), mid = (n - 1) / 2;
    return { f1: { name: 'Depan saja', f: f(i => i ? 0 : 1) }, ...(n > 1 ? { fr: { name: 'Depan + belakang terbalik', f: f(i => i === 0 ? 1 : i === n - 1 ? -1 : 0) }, r1: { name: 'Belakang saja', f: f(i => i === n - 1 ? -1 : 0) }, crab: { name: 'Semua searah (kepiting)', f: f(() => 1) } } : {}), ...(n > 3 ? { all: { name: 'Semua roda, radius kecil', f: f(i => Math.round((mid - i) / mid * 100) / 100) } } : {}) };
  }
  setSteer(st) { CFG.bp.run.st = st; this.steerShow = performance.now() + 7000; save(); const B = $('wsBody'), y = B.scrollTop; this.changed(true); B.scrollTop = y; }
  countSlider(g, bp) { return this.slider('add.rkN', 'Lebar peluncur', ' roket', 'makin lebar makin banyak roket di tiap tingkat', addRange(g), rkPerTier(g, bp)) + this.slider('add.rkT', 'Jumlah tingkat', '', '', [1, 10, 1], rkTiers(g, bp)) + `<p class="note" id="wsRkSum">${this.rkSum(g, bp)}</p><p class="note">Makin banyak roket makin berat: kendaraan berjalan lebih pelan. Di PvP dan 10 vs 10 paling banyak 5 tingkat.</p>`; }
  // what the vehicle is armed with: a gun, a gun and rockets, rockets on a turret without a gun, or rockets on the bare hull
  rkOnly(bp) { return bp.tur.type === 'open' && !!gunOf(bp.gun.id).rocket; }
  armsOf(bp) { return this.rkOnly(bp) && !(bp.add && bp.add.noGun) ? 'only' : bp.add && bp.add.rk && bp.add.rk !== 'none' ? bp.add.noGun ? 'tur0' : 'both' : bp.add && bp.add.noGun ? 'none' : 'gun'; }
  armsBody(bp) {
    if (FLEET.includes(bp.base)) return ''; const now = this.armsOf(bp), A = bp.add || {}, opt = { gun: 'Meriam saja', both: 'Meriam + roket', tur0: 'Roket di turret, tanpa meriam', only: 'Roket di hull, tanpa turret' }; if (isCas(bp.tur.type)) delete opt.tur0; if (bp.tur.type === 'open' && (now === 'gun' || now === 'none')) return '';
    let o = `<div class="wsl">Susunan senjata</div><div class="chips wsc">${Object.entries(opt).map(([k, n]) => `<button class="chip ${k === now ? 'on' : ''}" data-arms="${k}">${n}</button>`).join('')}</div>`;
    if (now !== 'both' && now !== 'tur0') return o; const g = GUNS[A.rk];
    return o + this.chips('add.rk', Object.fromEntries(Object.keys(GUNS).filter(k => GUNS[k].rocket).map(k => [k, { name: `${GUNS[k].short} · ${addCount(GUNS[k], bp)} roket`, note: GUNS[k].note }])), 'Jenis roket') + `<p class="note">${esc(g.note)}</p>`
      + (now === 'both' || !isCas(bp.tur.type) ? this.chips('add.rkPos', { tur: isCas(bp.tur.type) ? 'Di atas kasemat' : 'Di atas turret', hull: 'Di atas hull' }, 'Tempat peluncur') : '') + (A.rkPos !== 'hull' && !isCas(bp.tur.type) ? this.chips('add.rkM', { mid: 'Di tengah (Katyusha)', side: 'Di samping turret (Calliope)' }, 'Dudukan peluncur') : '') + this.countSlider(g, bp)
      + this.slider('add.rkZ', 'Peluncur maju/mundur', ' m', '', [-2.5, 2.5, 0.05]) + this.slider('add.rkH', 'Peluncur lebih tinggi', ' m', '', [0, 0.8, 0.02])
      + `<p class="note">${now === 'tur0' ? 'Tombol TEMBAK dan ROKET meluncurkan roket ke titik bidik.' : 'Tombol ROKET (tombol N) meluncurkan roket ke titik bidik; tekan lagi untuk berhenti. Meriam tetap bisa dipakai.'}</p>${A.rkPos === 'hull' && !isCas(bp.tur.type) ? '<p class="note">Peluncur di belakang turret menghalangi: turret otomatis tidak bisa berputar 360°, hanya sampai laras atau badan turret hampir menyentuh peluncur.</p>' : now === 'both' && !isCas(bp.tur.type) ? '<p class="note">Peluncur dihubungkan ke meriam dengan batang penyangga seperti T34 Calliope: roket naik turun bersama meriam.</p>' : ''}`;
  }
  setArms(k) {
    const bp = CFG.bp, was = this.armsOf(bp), A = bp.add || (bp.add = {}); if (k === was) return;
    if (was === 'only') { const P = A.prev; if (P) { bp.tur = P.tur; bp.gun = P.gun; } else { const D = newBlueprint(PRESETS[bp.base] && PRESETS[bp.base].tur.type !== 'open' ? bp.base : 'mbt'); bp.tur = D.tur; bp.gun = D.gun; } } delete A.prev;
    if (k === 'gun') { A.rk = 'none'; A.noGun = false; }
    else if (k === 'only') { const id = A.rk && A.rk !== 'none' ? A.rk : 'm13', prev = JSON.parse(JSON.stringify({ tur: bp.tur, gun: bp.gun })), D = newBlueprint('katyusha'), z = bp.tur.z; A.rk = 'none'; A.noGun = false; A.prev = prev; bp.tur = { ...D.tur, z: Math.min(0, z), free: null }; bp.gun = { ...D.gun, id }; }
    else { if (!A.rk || A.rk === 'none') A.rk = was === 'only' ? 'm13' : 'm8'; if (A.rkS === undefined) A.rkS = 1; A.rkZ = A.rkZ || 0; A.rkH = A.rkH || 0; A.rkPos = A.rkPos || 'tur'; A.rkM = A.rkM || 'mid'; A.noGun = k === 'tur0'; }
    if (k === 'gun' && bp.tur.type !== 'open') delete A.prev; save(); this.changed(true);
  }
  // ---- every weapon of the game, by kind. The ones that stand in the open came with their vehicles: one that carries it must be unlocked
  gunFree(k) { if (!openOnly(gunOf(k)) && !gunOf(k).rap) return true; const U = gunUsers()[k]; return !U || U.some(id => hasTank(CFG, id)); }
  gunChips(key, ids, label) {
    const cur = getK(CFG.bp, key), kinds = Object.entries(GUN_KINDS).filter(([, q]) => ids.some(k => q.is(gunOf(k)))), of = k => kinds.find(([, q]) => q.is(gunOf(k)))[0], G = this.gunKind || (this.gunKind = {}), slot = key === 'gun.id' ? 'main' : 'more';
    if (G[slot + 'Of'] !== cur || !kinds.some(([k]) => k === G[slot])) { G[slot + 'Of'] = cur; G[slot] = of(ids.includes(cur) ? cur : ids[0]); }
    const fr = k => k === cur || this.gunFree(k) ? 0 : 1, list = ids.filter(k => of(k) === G[slot]).sort((a, b) => fr(a) - fr(b)), era = g => g.era === 'ww2' ? 'PD II' : g.era === 'cold' ? 'Perang Dingin' : 'Modern';
    return `<div class="wsl">${label}</div><div class="chips wsc">${kinds.map(([k, q]) => `<button class="chip ${k === G[slot] ? 'on' : ''}" data-gk="${slot}:${k}">${q.name}</button>`).join('')}</div><div class="chips wsc wsGuns">${list.map(k => { const g = gunOf(k), ok = k === cur || this.gunFree(k); return `<button class="chip ${k === cur ? 'on' : ''} ${ok ? '' : 'lock'}" ${ok ? `data-c="${key}" data-v="${k}"` : `data-glock="${k}"`} title="${esc(era(g) + ': ' + (g.note || ''))}">${ok ? '' : '🔒 '}${esc(g.short)} · ${g.cal} mm</button>`; }).join('')}</div>`;
  }
  bareBody(bp) {
    if (!canBare(bp)) return ''; const off = !!bp.add.noGun, P = bp.add.prev;
    return `<div class="chips wsc"><button class="chip ${off ? 'on' : 'del'}" id="wsBare">${off ? '+ Pasang lagi meriam utama' : '✖ Hapus meriam utama'}</button>${P && bp.tur.type === 'open' && !this.rkOnly(bp) ? '<button class="chip" id="wsPrev">↺ Kembalikan turret semula</button>' : ''}</div>`
      + (off ? '<p class="note">Meriam utama dilepas. Kendaraan tetap bisa memakai meriam tambahan dan peluncur roket.</p>' : '');
  }
  // ---- parts of other vehicles (donor.js)
  donorBody(bp) {
    const rec = !!RECO[bp.hull.cab], id = this.dn && PRESETS[this.dn] && hasTank(CFG, this.dn) ? this.dn : '', R = id && RECO[newBlueprint(id).hull.cab], list = Object.entries(DONOR).filter(([k]) => !['gun', 'tur'].includes(k) || !rec && !R);
    return `<p class="note">Pilih kendaraan yang sudah Anda buka, lalu ambil bagiannya untuk rancangan ini. Kendaraan bergembok harus dibuka dulu di tech tree.</p>
      <div class="chips wsc" id="wsDn"></div>
      ${id ? `<div class="wsl">Ambil dari ${esc(PRESETS[id].name)}</div><div class="chips wsc">${list.map(([k, n]) => `<button class="chip" data-take="${k}">${n}</button>`).join('')}</div><p class="note">Ukuran yang tidak cocok disesuaikan sendiri. Salah ambil? Tekan tombol urungkan di atas.</p>` : ''}`;
  }
  wireDonor() {
    const W = $('wsDn'); if (!W) return; const tip = id => this.g.msg && this.g.msg(`Buka dulu ${PRESETS[id].name} di tech tree`, 2.2);
    W.innerHTML = Object.entries(PRESETS).map(([k, p]) => { const ok = hasTank(CFG, k); return `<button class="chip ${this.dn === k ? 'on' : ''} ${ok ? '' : 'lock'}" data-dn="${k}" data-cls="${classOf(k)}">${ok ? '' : '🔒 '}${esc(p.name)}</button>`; }).join('');
    const again = () => { const B = $('wsBody'), y = B.scrollTop; this.draw(); B.scrollTop = y; };
    W.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { const id = b.dataset.dn; if (!hasTank(CFG, id)) { tip(id); return; } this.dn = id; again(); });
    const c = this.dnCls || classOf(this.dn || CFG.bp.base); classTabs(W, [...W.children], this.dn || '', c, () => { this.dnCls = W.previousElementSibling._cls; });
    $('wsBody').querySelectorAll('[data-take]').forEach(b => b.onclick = () => { const k = b.dataset.take; if (!hasTank(CFG, this.dn)) return; this.note(); CFG.bp = take(CFG.bp, this.dn, k); this.edge = null; this.si = this.pi = 0; save(); this.changed(true); this.g.msg && this.g.msg(`${DONOR[k]} dari ${PRESETS[this.dn].name} terpasang`, 1.8); });
  }
  quadBody(bp) {
    if (bp.drive !== 'track') return ''; if (!quadFits(bp)) return '<p class="note">Empat rantai tidak bisa dipasang pada bodi ini.</p>'; const q = quadOf(bp.hull.W, bp.run.tw);
    return `<div class="wsl">Jumlah rantai</div><div class="chips">${Object.entries(QUADS).map(([k, n]) => `<button class="chip ${!!bp.run.quad === (k === 'four') ? 'on' : ''}" data-quad="${k}">${n}</button>`).join('')}</div>` + (bp.run.quad ? `<p class="note">Dua rantai per sisi pada balok berongga (celah ${Math.round(q.beam * 100)} cm). Tekanan tanah kira-kira setengahnya, tetapi lebih berat dan lantai lambung naik di atas rantai. Lebar rantai paling besar ${quadMaxTw(bp.hull.W).toFixed(2)} m: lebarkan lambung untuk rantai yang lebih lebar.</p>` : ''); }
  // thick composite modules and spaced plates for the sides (addarmor.js)
  sideBody(bp) {
    const F = addFits(bp), A = bp.add, N = { none: 'Tanpa', sp: 'Spaced armor', com: 'Komposit tebal' }, has = k => F.hull && A.sideH === k || F.tur && A.sideT === k; if (!F.hull && !F.tur) return '<p class="note">Spaced armor dan armor komposit tidak bisa dipasang di kendaraan ini.</p>';
    return `${F.hull ? this.chips('add.sideH', N, 'Armor tambahan sisi lambung') : ''}${F.tur ? A.era === 'none' ? this.chips('add.sideT', N, 'Armor tambahan depan & sisi turret') : '<p class="note">Lepas ERA dulu untuk memasang armor tambahan di turret.</p>' : ''}
        ${has('sp') ? this.slider('add.spT', 'Tebal pelat spaced', ' mm', '', ADD_LIM.spT) + this.slider('add.spD', 'Jarak pelat spaced', ' m', '', ADD_LIM.spD) : ''}${has('com') ? this.slider('add.comD', 'Tebal modul komposit', ' m', '', ADD_LIM.comD) : ''}
        <p class="note">Spaced armor: pelat tipis berjarak, ringan, melemahkan HEAT. Komposit tebal: jauh lebih kuat terhadap HEAT dan peluru kinetik, tetapi menambah beberapa ton dan membuat kendaraan lebih lebar.</p>`;
  }
  toggle(k, label) { return `<div class="chips wsc"><button class="chip ${getK(CFG.bp, k) ? 'on' : ''}" data-tg="${k}">${label}</button></div>`; }
  body(bp) {
    const d = bp.drive, tr = bp.tur.type;
    switch (this.tab) {
      case 'hull': return `<p class="note">Lambung dibangun dari pelat. Sudut diukur dari tegak lurus: makin miring, makin tebal armor yang harus ditembus (tebal ÷ cos sudut) dan makin mudah peluru memantul.</p>
        ${this.slider('hull.L', 'Panjang', ' m')}${this.slider('hull.W', 'Lebar lambung', ' m', 'di antara rantai/roda')}${this.slider('hull.H', 'Tinggi lambung', ' m')}${this.slider('hull.clr', 'Jarak ke tanah', ' m')}
        ${bp.base === 'm1' || bp.hull.cab === 'm1' ? this.chips('hull.cab', { m1: 'M1 Abrams (bentuk asli)', hatch: 'Pelat biasa' }, 'Bentuk bodi', bp.hull.cab === 'm1' ? 'm1' : 'hatch') : ''}${bp.hull.cab === 'm1' ? '<p class="note">Bodi M1 mengikuti ukuran, rantai, dan jarak ke tanah. Untuk mengatur sudut pelatnya, pilih Pelat biasa, atau ubah titik-titiknya di tab Bentuk.</p>' : `
        ${this.slider('hull.ufA', 'Sudut glacis atas', '°')}${this.slider('hull.lfA', 'Sudut pelat depan bawah', '°')}${this.slider('hull.nose', 'Tinggi hidung depan', '', 'pertemuan pelat atas & bawah')}
        ${this.slider('hull.urA', 'Sudut belakang atas', '°')}${this.slider('hull.lrA', 'Sudut belakang bawah', '°')}${this.slider('hull.rnose', 'Tinggi hidung belakang')}
        ${this.slider('hull.sideA', 'Sudut sisi atas', '°', 'miring ke dalam')}
        ${this.toggle('hull.spon', 'Sponson (lambung atas melebar di atas rantai/roda)')}${this.toggle('hull.engFront', 'Mesin di depan')}`}`;
      case 'run': return `${this.chips('drive', DRIVES, 'Jenis penggerak')}
        ${d === 'wheel' ? this.slider('run.n', 'Jumlah gandar', '', `${bp.run.n * 2}x${bp.run.n * 2} · semua roda penggerak`, [2, 6, 1]) : bp.run.lay === 'bogie' ? this.slider('run.n', 'Jumlah roda bogie per sisi', '', `${bp.run.n / 2} bogie × 2 roda · tiap langkah menambah atau mengurangi satu bogie · bila tidak muat, diameter roda mengecil sendiri`, [2, 10, 2]) : this.slider('run.n', 'Roda jalan per sisi', '', '', [2, 10, 1])}
        ${d !== 'wheel' ? this.chips('run.wm', WHEELS, 'Model roda jalan') + '<div class="chips wsc"><button class="chip" id="wsSherman">Pasang set Sherman (roda jari-jari + bogie)</button></div>' + this.quadBody(bp) + this.chips('run.lay', bp.run.quad ? Object.fromEntries(Object.entries(LAYS).filter(([k]) => k !== 'bogie')) : LAYS, 'Susunan roda jalan') + this.layNote(bp) : ''}
        ${d !== 'wheel' && bp.run.lay === 'bogie' ? this.bogieSize(bp) : this.slider('run.D', d === 'wheel' ? 'Diameter ban' : 'Diameter roda jalan', ' m')}${d === 'wheel' && bp.run.n >= 3 ? this.toggle('run.mid', 'Roda tengah baja (bisa diangkat)') : ''}${this.slider('run.tw', d === 'wheel' ? 'Lebar ban' : 'Lebar rantai', ' m', d === 'wheel' ? '' : 'lebih lebar = tekanan tanah lebih kecil')}
        ${d === 'wheel' ? this.gapSlider(bp) + this.chips('run.dual', DUALS, 'Ban ganda (dually)', bp.run.dual || 'none') + '<p class="note">Dua ban berdampingan di tiap ujung gandar. Pijakan lebih lebar dan stabil, sedikit lebih berat. Pada truk, ban kedua masuk ke bawah bak; pada kendaraan lain ban kedua dipasang di sisi luar.</p>' + this.slider('run.side', 'Jarak samping (roda keluar)', ' m', `lebar jejak kiri–kanan ${(bp.hull.W + 0.08 + bp.run.tw + 2 * (bp.run.side || 0)).toFixed(2)} m · lebih lebar = lebih stabil, tidak mudah terguling`) : ''}${d === 'half' ? this.frontSliders(bp) : ''}${this.sideBody(bp)}${d !== 'track' ? this.steerBody(bp) : ''}${d !== 'wheel' ? this.trackSliders(bp) : ''}${d !== 'wheel' ? this.rollerSliders(bp) : ''}
        ${d !== 'track' ? this.chips('run.tt', TREADS, 'Pola tapak ban', bp.run.tt || 'std') + this.chips('run.ts', SIDEWALLS, 'Dinding samping ban', bp.run.ts || 'std') + this.chips('run.tr', RIMS, 'Model velg', bp.run.tr || 'disc') + '<p class="note">Model ban dan velg hanya mengubah tampilan; cengkeraman dan berat tetap sama.</p>' : ''}
        ${d === 'track' ? '' : ownWings(bp) ? '<p class="note">Model fender roda: kendaraan ini memakai sepatbor bawaannya sendiri.</p>' : this.chips('run.fender', FENDERS, 'Model fender roda')}${d === 'wheel' ? this.chips('run.kit', SIDEKITS, 'Detail samping di sekitar roda (panel, pintu, kisi, lampu)') : ''}
        ${d === 'wheel' ? '<p class="note">Kendaraan roda memakai suspensi koil independen (atau hidropneumatik).</p>' + this.chips('run.susp', { coil: SUSP.coil, hydro: SUSP.hydro }, 'Suspensi') : this.chips('run.susp', Object.fromEntries(Object.entries(SUSP).filter(([k]) => k !== 'coil')), 'Suspensi')}
        <p class="note">${esc(SUSP[bp.run.susp].note)} Frekuensi ${SUSP[bp.run.susp].f} Hz, travel +${Math.round(SUSP[bp.run.susp].bump * 100)}/−${Math.round(SUSP[bp.run.susp].droop * 100)} cm.</p>
        ${d !== 'track' ? '<p class="note">Roda membelok seperti mobil (tidak bisa berputar di tempat), cepat di jalan, lebih mudah selip & amblas di lumpur.</p>' : ''}`;
      case 'power': return `${this.chips('eng', ENGINES, 'Mesin')}<p class="note">${esc(ENGINES[bp.eng].note)} Massa ${f1(ENGINES[bp.eng].t)} t.</p>
        ${this.chips('trans', TRANS, 'Transmisi')}<p class="note">${esc(TRANS[bp.trans].note)} ${TRANS[bp.trans].tc > 1 ? 'Konverter torsi: tarikan kuat dari diam.' : 'Kopling: tidak ada pelipat torsi.'}</p>
        ${this.transChips(bp)}
        ${this.slider('vmax', 'Kecepatan maks (governor)', ' km/j', 'rasio gigi akhir')}`;
      case 'tur': return `${this.chips('tur.type', TURRET_TYPES, 'Jenis')}
        ${isCas(tr) ? '<p class="note">Kasemat: meriam di bangunan atas lambung, putar ±12°. Lebih rendah & tebal, tapi lambung harus diarahkan.</p>' : this.slider('tur.ring', 'Diameter cincin turret', ' m', `meriam ${gunOf(bp.gun.id).short} butuh ≥ ${(0.6 + gunOf(bp.gun.id).cal * 0.011).toFixed(2)} m`)}
        ${this.slider('tur.W', 'Lebar', ' m')}${this.slider('tur.Lf', 'Panjang depan (dari poros)', ' m')}${this.slider('tur.Lr', 'Panjang belakang', ' m')}${this.slider('tur.H', 'Tinggi turret', ' m')}
        ${tr === 'm1' || OWN_T[tr] ? '' : this.slider('tur.fA', 'Sudut depan', '°') + this.slider('tur.sA', 'Sudut samping', '°') + this.slider('tur.rA', 'Sudut belakang', '°')}
        ${this.slider('tur.z', 'Posisi maju/mundur', ' m')}${!isCas(tr) && !OWN_T[tr] ? this.slider('tur.bustle', 'Bustle (rak amunisi belakang)', ' m', '0 = tanpa bustle') : ''}`;
      case 'gun': {
        const g = gunOf(bp.gun.id), bare = this.bareBody(bp), all = Object.keys(GUNS);
        const arm = this.armsOf(bp), head = bare + this.armsBody(bp); if (arm === 'tur0' || arm === 'none') return head + this.xgBody(bp); if (arm === 'only') return `${head}${this.gunChips('gun.id', all, 'Jenis senjata')}<p class="note">${esc(g.note || '')}</p>${this.countSlider(gunOf(bp.gun.id), bp)}${this.slider('tur.z', 'Posisi maju/mundur', ' m')}`;
        const more = this.xgBody(bp);
        if (g.mg) return `${head}${this.gunChips('gun.id', all, 'Senjata utama')}<p class="note">${esc(g.note || '')}</p>${bp.hull.cab === 'm3a1' || bp.hull.cab === 'm2' ? '' : this.slider('tur.z', 'Posisi maju/mundur', ' m')}${more}`;
        return `${head}${this.gunChips('gun.id', all, 'Senjata utama')}<p class="note">${esc(g.note || '')} ${bp.tur.type === 'open' ? '' : 'Senjata terbuka (senapan mesin, roket, rudal) menggantikan turret; turret lama kembali saat Anda memilih meriam turret.'}</p>
          ${this.slider('gun.L', 'Panjang laras', ' kal.', `${f1(g.cal * bp.gun.L / 1000)} m · lebih panjang = lebih cepat & tembus, lebih berat`, [g.Lmin, g.Lmax, 0.5])}
          ${this.chips('gun.brake', { none: 'Tanpa rem moncong', baffle: 'Rem moncong ganda', multi: 'Rem moncong multi-lubang' }, 'Rem moncong (mengurangi rekoil)')}
          ${this.chips('gun.evac', { auto: 'Ekstraktor: bawaan', none: 'Tanpa', concentric: 'Konsentris', eccentric: 'Eksentrik' }, 'Ekstraktor asap (bore evacuator)')}
          ${this.toggle('gun.sleeve', 'Selubung termal')}${this.toggle('gun.mrs', 'Sensor referensi moncong (MRS)')}
          ${this.toggle('crew.auto', 'Autoloader (tanpa kru pengisi)')}${more}`;
      }
      case 'arm': return `<p class="note">Tebal dalam mm (setara baja RHA terhadap peluru kinetik). Komposit: ±50% lebih ringan per mm dan 1,6x lebih kuat terhadap HEAT. Lihat warnanya di "Ketebalan armor".</p>
        ${this.chips('hull.mat', ARMOR_MATS, 'Material lambung')}
        ${this.slider('hull.t.uf', 'Glacis (depan atas)', ' mm')}${this.slider('hull.t.lf', 'Depan bawah', ' mm')}${this.slider('hull.t.side', 'Samping', ' mm')}${this.slider('hull.t.rear', 'Belakang', ' mm')}${this.slider('hull.t.roof', 'Atap', ' mm')}${this.slider('hull.t.floor', 'Lantai', ' mm', 'ranjau')}
        ${d !== 'wheel' ? this.slider('hull.skirt', 'Rok samping (spaced)', ' mm', '0 = tanpa') : ''}
        ${this.chips('tur.mat', ARMOR_MATS, isCas(tr) ? 'Material kasemat' : 'Material turret')}
        ${this.slider('tur.t.f', 'Depan', ' mm')}${this.slider('tur.t.s', 'Samping', ' mm')}${this.slider('tur.t.r', 'Belakang', ' mm')}${this.slider('tur.t.u', 'Atap', ' mm')}`;
      case 'reco': { const k = bp.hull.cab, o = recoOpt(bp.reco);
        return `<p class="note">Peralatan evakuasi. Lengan lebih panjang menjangkau lebih jauh, derek lebih kuat mengangkat turret yang lebih berat, winch lebih kuat menarik tank berat lebih cepat dan kabelnya lebih sulit putus. Semuanya menambah berat.</p>
        ${this.slider('reco.jib', 'Panjang lengan derek', '×', '', RECO_LIM.jib, o.jib)}${this.slider('reco.cap', 'Kekuatan derek', '×', `bawaan ${BASE_CAP[k]} ton`, RECO_LIM.cap, o.cap)}${this.slider('reco.winch', 'Kekuatan winch', '×', `bawaan ${BASE_PULL[k]} ton`, RECO_LIM.winch, o.winch)}
        ${k === 'bergepz4' ? this.chips('reco.blade', BLADES, 'Bilah depan') : ''}`; }
      case 'donor': return this.donorBody(bp);
      case 'stat': return '<div id="wsStatFull"></div>';
      case 'shape': return this.shapeBody(bp);
      case 'pos': return this.posBody(bp);
      case 'add': return `<p class="note">Armor tambahan dipasang mengikuti bentuk pelat di bawahnya.</p>
        ${this.chips('add.era', { none: 'Tanpa ERA', k1: 'ERA Kontakt-1', k5: 'ERA Kontakt-5' }, 'Armor reaktif (ERA)')}
        <p class="note">Bata ERA meledak ke arah jet HEAT: Kontakt-1 ≈ +400 mm terhadap HEAT (tidak menahan peluru kinetik); Kontakt-5 ≈ +450 mm HEAT dan +60 mm terhadap APFSDS. Di lambung depan dan turret depan/pipi.</p>
        ${this.slider('add.app', 'Pelat tambahan (applique) depan', ' mm', '0 = tanpa · dibaut di depan lambung & turret', [0, 80, 1])}
        ${this.sideBody(bp)}${this.toggle('add.slat', 'Armor slat (sangkar batang) di turret & belakang')}<p class="note">Slat ±35 cm dari pelat: hulu ledak HEAT hancur atau meledak terlalu dini (≈ −45% tembus + 240 mm). Tidak berguna terhadap peluru kinetik.</p>
        ${this.toggle('add.det', 'Detail samping body & turret (kotak, kabel derek, alat, jeriken, pegangan)')}${this.toggle('add.spare', 'Rantai cadangan di glacis (+15 mm)')}${this.toggle('add.mg', 'Senapan mesin berat komandan')}${this.toggle('add.smoke', 'Pelontar granat asap (tombol ASAP / J)')}`;
      case 'crew': {
        const ids = Object.keys(CREW).filter(k => k !== 'radio' || bp.crew.radio).filter(k => k !== 'loader' || !bp.crew.auto);
        if (!ids.includes(this.crewSel)) this.crewSel = ids[0];
        const q = (bp.crew.pos || {})[this.crewSel] || [0, 0], dm = this.mv(this.crewSel), lx = dm ? dm.x : [-1, 1], lz = dm ? dm.z : [-1.5, 1.5];
        return `<p class="note">Geser kursi kru. Kru di belakang armor tebal & jauh dari amunisi lebih selamat; lihat posisinya di "Modul & kru".</p>
          ${bp.tur.type !== 'open' ? this.toggle('crew.out', 'Komandan berdiri di palka terbuka (bisa tertembak dari luar)') : ''}${this.toggle('crew.radio', 'Kru ke-5: operator radio + senapan mesin lambung')}${this.toggle('crew.auto', 'Autoloader (tanpa kru pengisi)')}
          <div class="chips wsc">${ids.map(k => `<button class="chip ${this.crewSel === k ? 'on' : ''}" data-crew="${k}">${CREW[k]}</button>`).join('')}</div>
          <div class="wsr"><label>Geser kiri (+) / kanan (−)</label><b id="wsCx">${q[0].toFixed(2)} m</b><input type="range" id="wsCxR" min="${lx[0].toFixed(2)}" max="${lx[1].toFixed(2)}" step="0.01" value="${q[0]}"></div>
          <div class="wsr"><label>Geser maju (+) / mundur (−)</label><b id="wsCz">${q[1].toFixed(2)} m</b><input type="range" id="wsCzR" min="${lz[0].toFixed(2)}" max="${lz[1].toFixed(2)}" step="0.01" value="${q[1]}"></div>
          <div class="chips wsc"><button class="chip" id="wsCrst">Kembalikan posisi</button></div>`;
      }
    }
    return '';
  }
  wire() {
    const B = $('wsBody');
    const ra = $('wsRolAuto'); if (ra) ra.onclick = () => { Object.assign(CFG.bp.run, { rn: -1, rgap: 0, rz: 0, rh: 0, ro: [] }); save(); this.changed(true); };
    const sh = $('wsSherman'); if (sh) sh.onclick = () => { const w = rollerLayout(CFG.bp); // as many bogies as the track length asks for (Sherman: three)
      Object.assign(CFG.bp.run, { wm: 'spoke', lay: 'bogie', D: 0.52, n: 2 * Math.max(1, Math.min(4, Math.round((w.zF - w.zR) / 1.75))), susp: 'vvss', rn: -1, rgap: 0, rz: 0, rh: 0, ro: [] }); save(); this.changed(true); };
    const ta = $('wsTrkAuto'); if (ta) ta.onclick = () => { CFG.bp.run.tl = CFG.bp.run.tz = 0; save(); this.changed(true); };
    const ba = $('wsBogAuto'); if (ba) ba.onclick = () => { CFG.bp.run.bgap = CFG.bp.run.bz = CFG.bp.run.bpair = 0; CFG.bp.run.bsz = 1; save(); this.changed(true); };
    B.querySelectorAll('[data-dflt]').forEach(b => b.onclick = () => { delete CFG.bp.run[b.dataset.dflt]; CFG.bp = sanitizeBP(CFG.bp); save(); this.changed(true); });
    B.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { const o = CFG.bp.off || (CFG.bp.off = {}), m = this.mv('trans'), v = b.dataset.tr; if (v === 'auto') delete o.trans; else o.trans = [0, m ? m.z[v === 'front' ? 1 : 0] : v === 'front' ? 6 : -6]; save(); this.changed(true); });
    const rr = $('wsRolRow'); if (rr) rr.onclick = () => { CFG.bp.run.ro = []; save(); this.changed(true); };
    B.querySelectorAll('[data-rol]').forEach(b => b.onclick = () => { this.rolSel = +b.dataset.rol; const y = B.scrollTop; this.draw(); B.scrollTop = y; this.markers(); });
    this.wireXg(B); const ga = $('wsGapAuto'); if (ga) ga.onclick = () => { CFG.bp.run.gap = 0; save(); this.changed(true); };
    B.querySelectorAll('input[type=range]').forEach(el => {
      el.oninput = () => { const k = el.dataset.k, st = +el.step; if (/^run\.r(gap|z|h$|o\.)/.test(k)) this.ownRollers(); if (k === 'run.rn') CFG.bp.run.ro = []; if (k === 'run.D' && CFG.bp.run.lay === 'bogie' && CFG.bp.run.bpair > 0) CFG.bp.run.bpair *= +el.value / CFG.bp.run.D; setK(CFG.bp, k, +el.value); const lab = $('wsv_' + k.replace(/\./g, '_')); if (lab) lab.textContent = fmt(+el.value, st) + el.dataset.u; this.changed(false); };
      el.onchange = () => { save(); if (/^run\.(ro\.|fw\.|pl\.|bm\.|t[lz]$|b(gap|z|pair|sz)$)/.test(el.dataset.k) || ['run.n', 'run.D', 'run.halfLen', 'run.rn', 'run.rgap', 'run.rz', 'run.rh', 'run.gap', 'run.side', 'gun.L'].includes(el.dataset.k)) this.changed(true); };
    });
    B.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      const k = b.dataset.c; let v = b.dataset.v; if (!isNaN(+v) && k !== 'gun.id' && k !== 'eng' && k !== 'trans') v = +v; if (k === 'eng' && this.g && this.g.audio) this.g.audio.tryEngine(v); // (hear it: revved up once)
      if (k === 'gun.id') setGun(CFG.bp, v); else setK(CFG.bp, k, v); if (/^guns\.\d\.id$/.test(k)) CFG.bp.guns[+k[5]].L = gunOf(v).L;
      if (k === 'drive') { if (v === 'wheel') { CFG.bp.run.susp = 'coil'; CFG.bp.run.n = Math.min(CFG.bp.run.n, 4); CFG.bp.run.D = Math.max(CFG.bp.run.D, 1.0); CFG.bp.trans = 'auto6'; } else if (CFG.bp.run.susp === 'coil') CFG.bp.run.susp = 'torsion'; }
      if (k === 'run.lay') { // overlapping needs more axles; back in one row there is only room for wheels side by side
        const R = CFG.bp.run, w = rollerLayout(CFG.bp); if (v === 'bogie') R.n = Math.min(R.n, 2 * Math.max(1, Math.floor(((w.zB - w.zA) / (R.D + 0.04) + 1) / 2))); else R.n = v === 'single' ? Math.max(2, Math.min(R.n, Math.floor((w.zB - w.zA) / (R.D + 0.01)) + 1)) : Math.max(R.n, stagCount(CFG.bp)); }
      save(); this.changed(true);
    });
    B.querySelectorAll('[data-sts]').forEach(b => b.onclick = () => this.setSteer(b.dataset.sts === 'auto' ? null : this.steerSets(steerOf(CFG.bp).length)[b.dataset.sts].f));
    B.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const [i, v] = b.dataset.st.split(':').map(Number), S = [...steerOf(CFG.bp)]; S[i] = v * (Math.abs(S[i]) || 1); this.setSteer(S); });
    B.querySelectorAll('[data-sta]').forEach(el => { el.oninput = () => { $('wsSt' + el.dataset.sta).textContent = Math.round(el.value * 34) + '°'; }; el.onchange = () => { const i = +el.dataset.sta, S = [...steerOf(CFG.bp)]; S[i] = Math.sign(S[i]) * +el.value; this.setSteer(S); }; });
    B.querySelectorAll('[data-gk]').forEach(b => b.onclick = () => { const [s, k] = b.dataset.gk.split(':'); this.gunKind[s] = k; const y = B.scrollTop; this.draw(); B.scrollTop = y; });
    B.querySelectorAll('[data-glock]').forEach(b => b.onclick = () => { const k = b.dataset.glock, U = gunUsers()[k] || []; this.g.msg && U[0] && this.g.msg(`Buka dulu ${PRESETS[U[0]].name} di tech tree`, 2.2); });
    { const q = $('wsBare'), p = $('wsPrev'), A = CFG.bp.add; if (q) q.onclick = () => { A.noGun = !A.noGun; save(); this.changed(true); }; if (p) p.onclick = () => { const P = A.prev; CFG.bp.tur = P.tur; CFG.bp.gun = P.gun; A.noGun = false; delete A.prev; save(); this.changed(true); }; }
    B.querySelectorAll('[data-arms]').forEach(b => b.onclick = () => this.setArms(b.dataset.arms));
    B.querySelectorAll('[data-quad]').forEach(b => b.onclick = () => { if (b.dataset.quad === 'four') CFG.bp.run.quad = true; else delete CFG.bp.run.quad; save(); this.changed(true); });
    B.querySelectorAll('[data-tg]').forEach(b => b.onclick = () => { const k = b.dataset.tg; setK(CFG.bp, k, !getK(CFG.bp, k)); save(); this.changed(true); });
    B.querySelectorAll('[data-crew]').forEach(b => b.onclick = () => { this.crewSel = b.dataset.crew; this.draw(); });
    const cs = (i, el, lab) => { if (!el) return; el.oninput = () => { const P = CFG.bp.crew.pos || (CFG.bp.crew.pos = {}); const q = P[this.crewSel] || (P[this.crewSel] = [0, 0]); q[i] = +el.value; $(lab).textContent = (+el.value).toFixed(2) + ' m'; this.changed(false); }; el.onchange = () => save(); };
    cs(0, $('wsCxR'), 'wsCx'); cs(1, $('wsCzR'), 'wsCz');
    if ($('wsCrst')) $('wsCrst').onclick = () => { if (CFG.bp.crew.pos) delete CFG.bp.crew.pos[this.crewSel]; save(); this.changed(true); };
    if (this.tab === 'crew' && this.g.gInspect !== 'modules') { this.g.setInspect('modules'); $('wsInsp').querySelectorAll('[data-i]').forEach(b => b.classList.toggle('on', b.dataset.i === 'modules')); }
  }

  // ---- free shape editor: side view (sections along the hull, drag sideways to move one) and the cross-section of
  // the selected one (drag its points; the left half mirrors the right). Tap a side of the outline to pick a plate.
  freeOf(bp) { return this.part === 'hull' ? bp.hull.free : bp.tur.free; }
  shapeBody(bp) {
    const F = this.freeOf(bp), nm = this.part === 'hull' ? 'lambung' : (isCas(bp.tur.type) ? 'kasemat' : 'turret');
    const head = `<div class="chips wsc"><button class="chip ${this.part === 'hull' ? 'on' : ''}" data-part="hull">Lambung</button><button class="chip ${this.part === 'tur' ? 'on' : ''}" data-part="tur">${isCas(bp.tur.type) ? 'Kasemat' : 'Turret'}</button></div>`;
    if (!F) return head + `<p class="note">Bentuk ${nm} sekarang mengikuti slider di tab ${this.part === 'hull' ? 'Lambung' : 'Turret'}. Ubah ke bentuk bebas untuk menggeser titik-titiknya satu per satu, menambah penampang, dan mengatur tebal setiap pelat. Bentuk & tebal sekarang dipakai sebagai awal.</p>
      <div class="chips wsc"><button class="chip on" id="wsToFree">✏ Ubah ${nm} ke bentuk bebas</button></div>`;
    const S = sortedSecs(F); this.si = Math.min(this.si, S.length - 1); const sec = S[this.si], N = sec.p.length; this.pi = Math.min(this.pi, N - 1);
    const E = this.part === 'hull' ? EDGE_H : EDGE_T, e = this.edge ?? N - 1, ft = F.ft || {};
    const thk = (k, lab) => `<div class="wsr"><label>${lab}</label><b id="wst_${k}">${ft[k] ?? '—'} mm</b><input type="range" data-ft="${k}" min="5" max="${this.part === 'hull' ? 700 : 900}" step="1" value="${ft[k] ?? 20}"></div>`;
    const eName = e === N ? 'Lantai/dasar' : E[e] || 'Sisi';
    const p = sec.p[this.pi];
    return head + `<p class="note">Atas: tampak samping (depan di kanan), ketuk garis penampang untuk memilih, geser ke kiri/kanan untuk memindahkannya. Bawah: penampang terpilih, geser titiknya; ketuk sisi untuk memilih pelat.</p>
      <canvas id="wsSide" style="width:100%;height:120px;touch-action:none;background:#0d120f;border-radius:6px"></canvas>
      <canvas id="wsSec" style="width:100%;height:170px;touch-action:none;background:#0d120f;border-radius:6px;margin-top:6px"></canvas>
      <div class="chips wsc"><button class="chip" id="wsSp">◀</button><b style="align-self:center">Penampang ${this.si + 1}/${S.length}</b><button class="chip" id="wsSn">▶</button>
        <button class="chip" id="wsIns">+ Sisipkan</button><button class="chip" id="wsDel" ${S.length <= 2 ? 'disabled' : ''}>Hapus</button></div>
      <div class="wsr"><label>Geser seluruh ${nm}<small>semua penampang sekaligus</small></label><b id="wsAv">${((S[0].z + S[S.length - 1].z) / 2).toFixed(2)} m</b><input type="range" id="wsA" min="-3" max="3" step="0.01" value="${(S[0].z + S[S.length - 1].z) / 2}"></div>
      <div class="wsr"><label>Posisi penampang (maju/mundur)</label><b id="wsZv">${sec.z.toFixed(2)} m</b><input type="range" id="wsZ" min="${this.part === 'hull' ? -6 : -3}" max="${this.part === 'hull' ? 6 : 3}" step="0.01" value="${sec.z}"></div>
      <div class="wsr"><label>Titik ${this.pi + 1}: lebar (dari tengah)</label><b id="wsXv">${p[0].toFixed(2)} m</b><input type="range" id="wsX" min="0" max="${this.part === 'hull' ? 2.5 : 2.2}" step="0.01" value="${p[0]}"></div>
      <div class="wsr"><label>Titik ${this.pi + 1}: tinggi</label><b id="wsYv">${p[1].toFixed(2)} m</b><input type="range" id="wsY" min="${this.part === 'hull' ? 0.1 : 0}" max="${this.part === 'hull' ? 3 : 1.6}" step="0.01" value="${p[1]}"></div>
      <div class="wsl">Tebal pelat terpilih: ${eName}</div>
      ${this.si > 0 ? thk((this.si - 1) + '_' + e, 'Ke depan dari penampang ini') : ''}${this.si < S.length - 1 ? thk(this.si + '_' + e, 'Ke belakang dari penampang ini') : ''}
      ${this.si === 0 ? thk('cf', 'Tutup depan') : ''}${this.si === S.length - 1 ? thk('cr', 'Tutup belakang') : ''}
      <div class="chips wsc"><button class="chip" id="wsAllT">Samakan tebal sisi ini di semua penampang</button><button class="chip" id="wsParam">↺ Kembali ke bentuk slider</button></div>`;
  }
  wireShape() {
    const B = $('wsBody');
    B.querySelectorAll('[data-part]').forEach(b => b.onclick = () => { this.part = b.dataset.part; this.si = 0; this.edge = null; this.draw(); });
    if ($('wsToFree')) { $('wsToFree').onclick = () => { const f = toFree(CFG.bp, this.part); if (this.part === 'hull') CFG.bp.hull.free = f; else CFG.bp.tur.free = f; this.si = 0; save(); this.changed(true); }; return; }
    const F = () => this.freeOf(CFG.bp), S = () => sortedSecs(F()), redraw = () => this.drawShape();
    const bump = () => { save(); this.changed(false); redraw(); };
    $('wsSp').onclick = () => { this.si = Math.max(0, this.si - 1); this.draw(); };
    $('wsSn').onclick = () => { this.si = Math.min(S().length - 1, this.si + 1); this.draw(); };
    $('wsIns').onclick = () => { if (S().length >= 16) return; const i = this.si < S().length - 1 ? this.si : this.si - 1; insertSection(F(), i); this.si = i + 1; save(); this.changed(true); };
    $('wsDel').onclick = () => { removeSection(F(), this.si); this.si = Math.max(0, this.si - 1); save(); this.changed(true); };
    $('wsParam').onclick = async () => { if (!await askConfirm('Buang bentuk bebas dan kembali ke bentuk dari slider?', 'Buang')) return; if (this.part === 'hull') CFG.bp.hull.free = null; else CFG.bp.tur.free = null; save(); this.changed(true); };
    $('wsAllT').onclick = () => { const e = this.edge ?? S()[0].p.length - 1, v = F().ft[this.si + '_' + e] ?? F().ft[(this.si - 1) + '_' + e]; if (v === undefined) return; for (let i = 0; i + 1 < S().length; i++) F().ft[i + '_' + e] = v; if (this.part === 'hull' && e < S()[0].p.length - 1) { /* both sides share keys */ } save(); this.changed(true); };
    $('wsA').oninput = () => { const q = S(), m = (q[0].z + q[q.length - 1].z) / 2; shiftSections(F(), +$('wsA').value - m, this.part === 'hull' ? 6 : 3); const n = S(); $('wsAv').textContent = ((n[0].z + n[n.length - 1].z) / 2).toFixed(2) + ' m'; $('wsZ').value = n[this.si].z; $('wsZv').textContent = n[this.si].z.toFixed(2) + ' m'; bump(); };
    const zr = (i) => [i < S().length - 1 ? S()[i + 1].z + 0.02 : -9, i > 0 ? S()[i - 1].z - 0.02 : 9];
    $('wsZ').oninput = () => { const [a, b] = zr(this.si); S()[this.si].z = Math.min(b, Math.max(a, +$('wsZ').value)); $('wsZv').textContent = S()[this.si].z.toFixed(2) + ' m'; bump(); };
    const setP = (k, v) => { S()[this.si].p[this.pi][k] = v; this.keepOrder(S()[this.si].p, this.pi); bump(); $('wsXv').textContent = S()[this.si].p[this.pi][0].toFixed(2) + ' m'; $('wsYv').textContent = S()[this.si].p[this.pi][1].toFixed(2) + ' m'; };
    $('wsX').oninput = () => setP(0, +$('wsX').value); $('wsY').oninput = () => setP(1, +$('wsY').value);
    B.querySelectorAll('[data-ft]').forEach(el => { el.oninput = () => { F().ft[el.dataset.ft] = +el.value; $('wst_' + el.dataset.ft).textContent = el.value + ' mm'; this.changed(false); }; el.onchange = () => save(); });
    // pointer editing on the two canvases
    const side = $('wsSide'), cs = $('wsSec');
    const drag = (cv, down, move) => {
      let on = false;
      cv.onpointerdown = ev => { on = true; cv.setPointerCapture(ev.pointerId); down(this.cvPos(cv, ev)); };
      cv.onpointermove = ev => { if (on) move(this.cvPos(cv, ev)); };
      cv.onpointerup = cv.onpointercancel = () => { if (on) { on = false; save(); this.draw(); this.noteSoon(); } };
    };
    drag(side, q => { const m = this.sideMap; if (!m) return; let bi = this.si, bd = 1e9; S().forEach((s2, i) => { const d = Math.abs(m.X(s2.z) - q.x); if (d < bd) { bd = d; bi = i; } }); if (bi !== this.si) { this.si = bi; this.pi = Math.min(this.pi, S()[bi].p.length - 1); } this.dragZ = bd < 18; redraw(); },
      q => { if (!this.dragZ) return; const m = this.sideMap, [a, b] = zr(this.si); S()[this.si].z = Math.min(b, Math.max(a, m.iX(q.x))); bump(); });
    drag(cs, q => { const m = this.secMap; if (!m) return; const P = S()[this.si].p; let bi = -1, bd = 1e9;
        P.forEach((v, i) => { const d = Math.hypot(m.X(v[0]) - Math.abs(q.x - m.cx) - m.cx, m.Y(v[1]) - q.y); if (d < bd) { bd = d; bi = i; } });
        if (bd < 22) { this.pi = bi; this.dragP = true; } else { this.dragP = false; this.edge = this.pickEdge(P, q, m); } redraw(); this.syncShapeLabels(); },
      q => { if (!this.dragP) return; const m = this.secMap, P = S()[this.si].p; P[this.pi][0] = Math.max(0, Math.min(this.part === 'hull' ? 2.5 : 2.2, Math.abs(m.iX(q.x)))); P[this.pi][1] = Math.max(this.part === 'hull' ? 0.1 : 0, Math.min(this.part === 'hull' ? 3 : 1.6, m.iY(q.y))); this.keepOrder(P, this.pi); bump(); this.syncShapeLabels(); });
    redraw();
  }

  // ---- touch the tank: the armour plate under the finger becomes the one being reshaped
  pick(e) {
    const g = this.g, T = g.gTank; if (!T || this.tab === 'pos') return;
    const r = g.rayFrom(e).ray; T.root.updateMatrixWorld(true);
    const body = ['hull', 'hullU', 'turret', 'turretTop', 'casemate'];
    const h = T.raycastPlates(r.origin, r.direction, 120).find(q => body.includes(q.plate.id));
    if (!h) return;
    const part = h.plate.id === 'casemate' || h.plate.part === 'turret' ? 'tur' : 'hull', bp = CFG.bp;
    this.tab = 'shape'; this.part = part; this.edge = null;
    const F = this.freeOf(bp);
    if (F && h.plate.tris) {
      const k = +h.face.slice(1), key = h.plate.tris.keys[k], S = sortedSecs(F), N = S[0].p.length;
      // hit point in metres, in the frame the sections are written in
      const sh = T.M.design.shape, lp = h.lp.clone().multiplyScalar(0.92); if (part === 'tur') { lp.z -= sh.tz; lp.y -= sh.ty0; }
      if (key === 'cf') { this.si = 0; this.edge = null; }
      else if (key === 'cr') { this.si = S.length - 1; this.edge = null; }
      else {
        const [i, m] = key.split('_').map(Number);
        this.si = Math.abs(S[i].z - lp.z) <= Math.abs(S[Math.min(i + 1, S.length - 1)].z - lp.z) ? i : Math.min(i + 1, S.length - 1);
        this.edge = m;
        const P = S[this.si].p, near = j => Math.hypot(P[j][0] - Math.abs(lp.x), P[j][1] - lp.y);
        this.pi = m === N ? 0 : m === N - 1 ? N - 1 : near(m) <= near(m + 1) ? m : m + 1;
      }
      g.msg && g.msg(`Penampang ${this.si + 1} · ${h.name || 'pelat'} dipilih`, 1.6);
    } else g.msg && g.msg(`${part === 'hull' ? 'Lambung' : 'Turret'} dipilih — ubah ke bentuk bebas untuk menggeser pelatnya`, 2.4);
    this.draw();
    const el = $('wsSec') || $('wsToFree'); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); // show the editor of the picked plate
  }
  // orange overlay on the selected plate(s) of a free shape + the selected cross-section as a yellow outline
  highlight() {
    this.markers();
    const T = this.g.gTank; if (this.hl) { this.hl.forEach(o => { o.parent && o.parent.remove(o); o.geometry.dispose(); }); this.hl = null; }
    if (!T || !this.open || this.tab !== 'shape') return;
    const F = this.freeOf(CFG.bp); if (!F) return;
    const S = sortedSecs(F), N = S[0].p.length, e = this.edge ?? N - 1, si = Math.min(this.si, S.length - 1);
    const keys = new Set([si + '_' + e, (si - 1) + '_' + e]); if (si === 0 && this.edge == null) keys.add('cf'); if (si === S.length - 1 && this.edge == null) keys.add('cr');
    const id = this.part === 'hull' ? 'hull' : isCas(CFG.bp.tur.type) ? 'casemate' : 'turret';
    const pl = T.M.plates.find(q => q.id === id && q.tris); if (!pl) return;
    const P = pl.tris.P, Nn = pl.tris.N, pos = [];
    for (let k = 0; k < pl.tris.keys.length; k++) if (keys.has(pl.tris.keys[k])) for (let v = 0; v < 3; v++) { const o = k * 9 + v * 3; pos.push(P[o] + Nn[k * 3] * 0.02, P[o + 1] + Nn[k * 3 + 1] * 0.02, P[o + 2] + Nn[k * 3 + 2] * 0.02); }
    const fr = T.frames[pl.part]; this.hl = [];
    if (pos.length) {
      const gq = new THREE.BufferGeometry(); gq.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const m = new THREE.Mesh(gq, new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
      m.renderOrder = 5; fr.add(m); this.hl.push(m);
    }
    const sh = T.M.design.shape, K = 1 / 0.92, sec = S[si], dz = this.part === 'tur' ? sh.tz : 0, dy = this.part === 'tur' ? sh.ty0 : 0, ln = [];
    const R = sec.p.map(([x, y]) => [x, y]), O = R.concat(R.slice().reverse().map(([x, y]) => [-x, y]));
    for (const [x, y] of O) ln.push(new THREE.Vector3(x * K * 1.004, (y + dy) * K, (sec.z + dz) * K));
    const lg = new THREE.BufferGeometry().setFromPoints(ln), loop = new THREE.LineLoop(lg, new THREE.LineBasicMaterial({ color: 0xffd24a, depthTest: false, transparent: true }));
    loop.renderOrder = 6; fr.add(loop); this.hl.push(loop);
  }
  // points stay ordered bottom to top (an outline that folds over itself is not a solid)
  keepOrder(P, i) { for (let k = i + 1; k < P.length; k++) P[k][1] = Math.max(P[k][1], P[k - 1][1]); for (let k = i - 1; k >= 0; k--) P[k][1] = Math.min(P[k][1], P[k + 1][1]); }
  syncShapeLabels() { const S = sortedSecs(this.freeOf(CFG.bp)), p = S[this.si].p[this.pi]; if ($('wsXv')) { $('wsXv').textContent = p[0].toFixed(2) + ' m'; $('wsYv').textContent = p[1].toFixed(2) + ' m'; $('wsX').value = p[0]; $('wsY').value = p[1]; } }
  cvPos(cv, ev) { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) * cv.width / r.width, y: (ev.clientY - r.top) * cv.height / r.height }; }
  pickEdge(P, q, m) { // nearest side of the outline (mirrored): 0..N-2 sides, N-1 roof, N floor
    const N = P.length, pts = P.map(v => [m.X(v[0]), m.Y(v[1])]), mx = x => 2 * m.cx - x, segs = [];
    for (let i = 0; i + 1 < N; i++) { segs.push([pts[i], pts[i + 1], i]); segs.push([[mx(pts[i][0]), pts[i][1]], [mx(pts[i + 1][0]), pts[i + 1][1]], i]); }
    segs.push([pts[N - 1], [mx(pts[N - 1][0]), pts[N - 1][1]], N - 1], [pts[0], [mx(pts[0][0]), pts[0][1]], N]);
    let best = N - 1, bd = 1e9;
    for (const [a, b, k] of segs) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((q.x - a[0]) * dx + (q.y - a[1]) * dy) / L)), d = Math.hypot(a[0] + dx * t - q.x, a[1] + dy * t - q.y); if (d < bd) { bd = d; best = k; } }
    return best;
  }
  drawShape() {
    const F = this.freeOf(CFG.bp); if (!F) return; this.highlight(); const S = sortedSecs(F), side = $('wsSide'), cs = $('wsSec'); if (!side || !cs) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const cv of [side, cs]) { const r = cv.getBoundingClientRect(); cv.width = Math.max(200, r.width * dpr); cv.height = Math.max(80, r.height * dpr); }
    const col = { line: '#c8e64a', dim: '#4d5a50', sel: '#ffd24a', pt: '#e9f0e6', plate: '#ff8a4a' };
    // side view: top and bottom of every section, joined
    let c = side.getContext('2d'), W = side.width, H = side.height; c.clearRect(0, 0, W, H);
    const zs = S.map(q => q.z), ys = S.flatMap(q => q.p.map(v => v[1])), z0 = Math.min(...zs) - 0.4, z1 = Math.max(...zs) + 0.4, y1 = Math.max(...ys) + 0.3;
    const k = Math.min(W / (z1 - z0), H / (y1 + 0.1)), ox = (W - (z1 - z0) * k) / 2, X = z => ox + (z - z0) * k, Y = y => H - 6 - y * k;
    this.sideMap = { X, iX: x => (x - ox) / k + z0 };
    c.strokeStyle = col.dim; c.beginPath(); c.moveTo(0, Y(0)); c.lineTo(W, Y(0)); c.stroke();
    for (let j = 0; j < S[0].p.length; j++) { c.strokeStyle = j === S[0].p.length - 1 || j === 0 ? col.line : col.dim; c.lineWidth = dpr * (j === 0 || j === S[0].p.length - 1 ? 2 : 1); c.beginPath(); S.forEach((q, i) => { const x = X(q.z), y = Y(q.p[j][1]); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); }
    S.forEach((q, i) => { c.strokeStyle = i === this.si ? col.sel : col.dim; c.lineWidth = dpr * (i === this.si ? 2.5 : 1); c.beginPath(); c.moveTo(X(q.z), Y(q.p[0][1])); c.lineTo(X(q.z), Y(q.p[q.p.length - 1][1])); c.stroke(); });
    c.fillStyle = col.dim; c.font = `${11 * dpr}px sans-serif`; c.fillText('depan →', W - 60 * dpr, 14 * dpr);
    // cross-section: neighbours faint, the selected one bright with its points; the picked plate in orange
    c = cs.getContext('2d'); W = cs.width; H = cs.height; c.clearRect(0, 0, W, H);
    const xs = S.flatMap(q => q.p.map(v => v[0])), xm = Math.max(...xs) + 0.25, k2 = Math.min(W / (2 * xm), (H - 12) / (y1 + 0.1)), cx = W / 2, X2 = x => cx + x * k2, Y2 = y => H - 6 - y * k2;
    this.secMap = { X: X2, Y: Y2, cx, iX: x => (x - cx) / k2, iY: y => (H - 6 - y) / k2 };
    const outline = (P, st, lw) => { c.strokeStyle = st; c.lineWidth = lw; c.beginPath(); P.forEach((v, i) => i ? c.lineTo(X2(v[0]), Y2(v[1])) : c.moveTo(X2(v[0]), Y2(v[1]))); for (let i = P.length - 1; i >= 0; i--) c.lineTo(X2(-P[i][0]), Y2(P[i][1])); c.closePath(); c.stroke(); };
    c.strokeStyle = col.dim; c.beginPath(); c.moveTo(0, Y2(0)); c.lineTo(W, Y2(0)); c.moveTo(cx, 0); c.lineTo(cx, H); c.stroke();
    S.forEach((q, i) => { if (i !== this.si) outline(q.p, 'rgba(120,140,120,0.35)', dpr); });
    const P = S[this.si].p, N = P.length; outline(P, col.line, 2 * dpr);
    const e = this.edge ?? N - 1; c.strokeStyle = col.plate; c.lineWidth = 4 * dpr; c.beginPath();
    if (e < N - 1) { c.moveTo(X2(P[e][0]), Y2(P[e][1])); c.lineTo(X2(P[e + 1][0]), Y2(P[e + 1][1])); c.moveTo(X2(-P[e][0]), Y2(P[e][1])); c.lineTo(X2(-P[e + 1][0]), Y2(P[e + 1][1])); }
    else { const v = e === N - 1 ? P[N - 1] : P[0]; c.moveTo(X2(v[0]), Y2(v[1])); c.lineTo(X2(-v[0]), Y2(v[1])); }
    c.stroke();
    P.forEach((v, i) => { c.fillStyle = i === this.pi ? col.sel : col.pt; c.beginPath(); c.arc(X2(v[0]), Y2(v[1]), (i === this.pi ? 7 : 5) * dpr, 0, 7); c.fill(); c.fillStyle = '#0d120f'; c.font = `bold ${9 * dpr}px sans-serif`; c.fillText(String(i + 1), X2(v[0]) - 3 * dpr, Y2(v[1]) + 3 * dpr); });
  }
  // ---- numbers
  drawStats() {
    { const e = document.getElementById('wsRkSum'), bp = CFG.bp; if (e) e.textContent = this.rkSum(gunOf(this.rkOnly(bp) ? bp.gun.id : bp.add.rk), bp); }
    const T = this.g.gTank; if (!T || !T.M.design) return;
    const st = T.M.design.stats, bp = CFG.bp, g = gunOf(bp.gun.id);
    const ap = Math.round(AMMO.APFSDS.pen(0, 1650) * st.penMul.APFSDS), ap1k = Math.round(AMMO.APFSDS.pen(1000) * st.penMul.APFSDS * Math.pow(Math.min(1, 1 - 0.0), 1));
    const ke = g.era === 'ww2' ? 'AP' : g.ap ? 'AP' : 'APFSDS';
    const top = Math.max(...T.GEARS) * 3.6;
    $('wsSum').innerHTML = `<div class="wsstat"><span><b>${f1(st.massT)} t</b>massa</span><span><b>${Math.round(top)}</b>km/j</span><span><b>${st.losHull}</b>mm depan</span><span><b>${bp.add.noGun ? '–' : ap}</b>mm tembus</span></div>` +
      (st.warn.length ? `<div class="wswarn">${st.warn.map(w => `⚠ <span>${esc(w)}</span>`).join('<br>')}</div>` : '');
    const full = $('wsStatFull'); if (!full) return;
    const M = st.mass, rows = [['Armor', M.armour], ['Struktur & peralatan', M.structure + M.misc], ['Mesin', M.engine], ['Transmisi', M.trans], ['Suspensi', M.susp], ['Rantai', M.tracks], ['Roda', M.wheels], ['Meriam', M.gun], ['Meriam tambahan', M.xg || 0], ['Peluncur roket', M.launcher || 0], ['Cincin & penggerak turret', M.turret], ['Amunisi (60)', M.ammo], ['BBM', M.fuel], ['Kru', M.crew]].filter(r => r[1] > 0.005);
    full.innerHTML = `<table class="wst">${[
      ['Massa total', f1(st.massT) + ' t'], ['Tenaga', `${Math.round(st.kW * 1.36)} hp (${Math.round(st.kW)} kW) · ${f1(st.hpT)} hp/t`],
      ['Kecepatan maks', `${Math.round(top)} km/j maju · ${Math.round(-Math.min(...T.GEARS) * 3.6)} km/j mundur · ${T.GEARS.length - 1 - T.NI} gigi`],
      ['Tekanan tanah', bp.drive === 'wheel' ? '— (ban)' : `${Math.round(st.groundP)} kPa`],
      ['Meriam', bp.add.noGun ? esc(st.gunName) : `${esc(st.gunName)} · ${ke} ${Math.round(st.v.APFSDS)} m/s`], ...(bp.add.noGun ? [] : [['Penetrasi ' + ke, `${ap} mm (moncong) · ${ap1k} mm (1 km)`]]),
      ['Penetrasi senapan mesin', `${mgPen({ mgun: gunOf(bp.gun.id).mg, rap: gunOf(bp.gun.id).rap, reco: bp.reco })} mm (moncong)`],
      ['HEAT / HE', `${Math.round(600 * st.penMul.HEAT)} mm / ledakan ${f1(st.blastMul)}x`],
      ['Isi ulang', `${f1(st.reload)} s${bp.crew.auto ? ' (autoloader)' : ''}`], ['Putar turret', isCas(bp.tur.type) ? '±12° (kasemat)' : `${st.addRk && st.addRk.lim ? `±${Math.round(st.addRk.lim * 180 / Math.PI)}° · ` : ''}${Math.round(st.trav)}°/s`],
      ['Armor depan (garis pandang)', `lambung ${st.losHull} mm · turret ${st.losTur} mm`],
    ].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <div class="wsl">Rincian massa</div><table class="wst">${rows.map(([a, b]) => `<tr><td>${a}</td><td>${f1(b)} t</td></tr>`).join('')}</table>`;
  }
}
function fmt(v, st) { return st >= 1 ? Math.round(v) : st >= 0.1 ? (+v).toFixed(1) : (+v).toFixed(2); }
