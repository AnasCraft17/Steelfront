// Custom HUD ("HUD Kustom"): every HUD element can be moved, resized, faded or hidden; settings persist in CFG.
// Elements: the touch buttons (positions shared with S.layoutWT), the joystick and the DOM panels below.
import { S, save } from './config.js';
import { BUTTONS } from './input.js';

export const PANELS = [
  { id: 'minimap', sel: '#minimap', label: 'Peta mini' },
  { id: 'dmg', sel: '#dmg', label: 'Status tank (turret & kerusakan)' },
  { id: 'tele', sel: '#tele', label: 'Kondisi, modul & kecepatan' },
  { id: 'compass', sel: '#compass', label: 'Kompas arah mata angin' },
  { id: 'topbar', sel: '#topbar', label: 'Mode & misi' },
  { id: 'bottomBar', sel: '#bottomBar', label: 'Amunisi' },
  { id: 'consBar', sel: '#consBar', label: 'Perbaiki / P3K / pemadam / bensin' },
  { id: 'hitCam', sel: '#hitCam', label: 'Hit camera' },
  { id: 'feed', sel: '#feed', label: 'Daftar kejadian (kill feed)' },
  { id: 'pauseBtn', sel: '#sysBar', label: 'Tombol jeda, pengaturan & suara' },
];
const JOY = { id: 'joy', label: 'Joystick' };
const NAMES = { fire: 'Tembak', mg: 'Senapan mesin', sight: 'Sight', zoom: 'Zoom', unzoom: 'Tutup bidikan', gearDown: 'Gigi turun', gearUp: 'Gigi naik', cam: 'Kamera (orang ketiga / aim)', radar: 'Radar', kam: 'Drone kamikaze', engine: 'Mesin', cmd: 'Komandan masuk / keluar', spade: 'Kaki penahan', look: 'Kamera bebas', rkt: 'Roket tambahan', smk: 'Granat asap', lock: 'Kunci target', art: 'Serangan artileri', air: 'Serangan udara', drone: 'Drone pengintai', chat: 'Pesan cepat', mark: 'Tandai', help: 'Minta bantuan', nitro: 'Nitro', hullLock: 'Kunci bodi', fire2: 'Tembak (kiri)', cruise1: 'Maju terus', cruise0: 'Rem', cruise2: 'Mundur terus' };

const cfg = id => (S.hud[id] = S.hud[id] || {});
export const hudScale = id => (S.hud && S.hud[id] && S.hud[id].s) || 1;
export const hudAlpha = id => ((S.hud && S.hud[id] && S.hud[id].o) ?? 1) * (S.hudOpacity ?? 1);
export const hudHidden = id => !!(S.hud && S.hud[id] && S.hud[id].h);

export class HudEditor {
  constructor(input) {
    this.input = input; this.on = false; this.selId = null;
    if (!S.hud) S.hud = {}; if (S.hudOpacity === undefined) S.hudOpacity = 1;
    this.bar = document.getElementById('editBar');
    this.bar.innerHTML = `<button id="heFold" title="Lipat / buka bilah">✎</button>
      <b id="heName" class="hint">Ketuk elemen HUD</b>
      <span class="grp" id="heSel">
        <label class="heSl" title="Ukuran"><span>Ukuran</span><input type="range" id="heSize" min="0.5" max="2" step="0.05"></label>
        <label class="heSl" title="Opasitas"><span>Pudar</span><input type="range" id="heAlpha" min="0.15" max="1" step="0.05"></label>
        <button id="heHide" title="Sembunyikan / tampilkan elemen">👁</button>
      </span>
      <label class="heSl" id="heAll" title="Opasitas semua HUD"><span>Semua</span><input type="range" id="heGlobal" min="0.2" max="1" step="0.05"></label>
      <i class="sep"></i>
      <button id="editReset" title="Kembalikan tata letak awal">↺</button><button id="editDone" class="pri">Selesai</button>`;
    const $ = id => document.getElementById(id);
    $('heSize').oninput = e => { if (!this.selId) return; cfg(this.selId).s = +e.target.value; this.apply(); };
    $('heAlpha').oninput = e => { if (!this.selId) return; cfg(this.selId).o = +e.target.value; this.apply(); };
    $('heHide').onclick = () => { if (!this.selId) return; const c = cfg(this.selId); c.h = !c.h; this.apply(); this.syncBar(); };
    $('heGlobal').oninput = e => { S.hudOpacity = +e.target.value; this.apply(); };
    // reset asks once: a second tap within 3 s confirms
    $('editReset').onclick = () => { const r = $('editReset');
      if (!r.classList.contains('on')) { r.classList.add('on'); r.textContent = 'Reset?'; clearTimeout(this.rT); this.rT = setTimeout(() => { r.classList.remove('on'); r.textContent = '↺'; }, 3000); return; }
      clearTimeout(this.rT); r.classList.remove('on'); r.textContent = '↺'; S.hud = {}; S.hudOpacity = 1; S.layoutWT = {}; this.apply(); this.syncBar(); };
    // fold the bar into a small pill so it covers nothing; the choice is remembered
    $('heFold').onclick = () => { S.hudBarMini = !S.hudBarMini; this.syncBar(); save(); };
    $('editDone').onclick = () => this.setEditing(false);
    // capture phase: while editing, a touch on any HUD element selects/drags it instead of triggering it
    addEventListener('pointerdown', e => this.down(e), true);
    addEventListener('resize', () => this.apply());
    this.apply();
  }
  items() {
    const list = PANELS.map(p => ({ ...p, el: document.querySelector(p.sel), kind: 'panel' }));
    for (const b of BUTTONS) list.push({ id: b.id, label: NAMES[b.id] || b.label, el: this.input.btnEls[b.id], kind: 'btn', b });
    list.push({ ...JOY, el: document.getElementById('joyBase'), kind: 'joy' });
    return list;
  }
  setEditing(on) {
    this.on = on; document.body.classList.toggle('hudedit', on);
    this.bar.classList.toggle('hidden', !on);
    for (const it of this.items()) it.el && it.el.classList.toggle('hed', on);
    // show the whole HUD while editing (it may be hidden behind a menu)
    for (const id of ['hud', 'ctl']) document.getElementById(id).classList.toggle('editshow', on);
    if (!on) { this.select(null); save(); this.onDone && this.onDone(); }
    this.input.editing = on; this.apply(); this.syncBar();
  }
  select(id) {
    this.selId = id; for (const it of this.items()) it.el && it.el.classList.toggle('hsel', it.id === id);
    this.syncBar();
  }
  syncBar() {
    const it = this.items().find(i => i.id === this.selId), c = (this.selId && S.hud[this.selId]) || {};
    const $ = id => document.getElementById(id);
    // one element selected: its own size / opacity / hide; nothing selected: a hint and the opacity of the whole HUD
    $('heName').textContent = it ? it.label : 'Ketuk elemen HUD'; $('heName').classList.toggle('hint', !it);
    $('heSel').style.display = it ? '' : 'none'; $('heAll').style.display = it ? 'none' : '';
    for (const id of ['heSize', 'heAlpha', 'heHide']) $(id).disabled = !it;
    $('heSize').value = c.s || 1; $('heAlpha').value = c.o ?? 1;
    $('heHide').textContent = c.h ? '🚫' : '👁'; $('heHide').classList.toggle('on', !!c.h); $('heHide').title = c.h ? 'Tampilkan lagi' : 'Sembunyikan';
    $('heGlobal').value = S.hudOpacity ?? 1;
    this.bar.classList.toggle('mini', !!S.hudBarMini); $('heFold').textContent = S.hudBarMini ? '✎ HUD Kustom' : '–'; $('heFold').title = S.hudBarMini ? 'Buka bilah' : 'Lipat bilah';
    // keep the bar off the element being edited: drop it to the bottom when that element sits near the top
    let low = false; if (it && it.el) { const r = it.el.getBoundingClientRect(); low = r.top < 90; }
    this.bar.classList.toggle('low', low);
  }
  down(e) {
    if (!this.on) return;
    const el = e.target.closest && e.target.closest('.hed');
    if (!el) { if (!this.bar.contains(e.target)) this.select(null); return; }
    const it = this.items().find(i => i.el === el); if (!it) return;
    e.preventDefault(); e.stopPropagation(); this.select(it.id);
    const r = el.getBoundingClientRect(), offX = e.clientX - (r.left + r.width / 2), offY = e.clientY - (r.top + r.height / 2);
    const move = ev => {
      const x = Math.max(0.02, Math.min(0.98, (ev.clientX - offX) / innerWidth)), y = Math.max(0.03, Math.min(0.97, (ev.clientY - offY) / innerHeight));
      if (it.kind === 'btn') S.layoutWT[it.id] = { x, y };
      else if (it.kind === 'joy') { const c = cfg(it.id); c.x = Math.min(x, 0.38); c.y = Math.max(y, 0.45); } // must stay inside the stick's touch zone
      else { const c = cfg(it.id); c.x = x; c.y = y; }
      this.apply();
    };
    const up = () => { this.syncBar(); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); };
    addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  }
  // write the saved layout into the DOM
  apply() {
    const g = S.hudOpacity ?? 1;
    for (const p of PANELS) {
      const el = document.querySelector(p.sel); if (!el) continue; const c = S.hud[p.id] || {};
      if (c.x !== undefined) { el.style.left = (c.x * 100) + '%'; el.style.top = (c.y * 100) + '%'; el.style.right = 'auto'; el.style.bottom = 'auto'; el.style.transform = 'translate(-50%,-50%)'; }
      else el.style.left = el.style.top = el.style.right = el.style.bottom = el.style.transform = '';
      el.style.scale = c.s && c.s !== 1 ? String(c.s) : '';
      el.style.opacity = (c.o ?? 1) * g; el.classList.toggle('hid', !!c.h);
    }
    this.input.layoutButtons();
    for (const b of BUTTONS) { const el = this.input.btnEls[b.id]; const c = S.hud[b.id] || {}; el.style.opacity = (c.o ?? 1) * g; el.classList.toggle('hid', !!c.h); }
    const jb = document.getElementById('joyBase'), jc = S.hud.joy || {};
    jb.style.opacity = (jc.o ?? 1) * g; jb.classList.toggle('hid', !!jc.h);
    this.input.resetStick && this.input.resetStick();
  }
}
