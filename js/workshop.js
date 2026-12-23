// Workshop UI (garage, sandbox): edits the blueprint in CFG.bp tab by tab, rebuilds the display vehicle live and
// shows its numbers (mass, power to weight, line-of-sight armour, penetration, ground pressure) and warnings.
import { S as CFG, save } from './config.js';
import { ENGINES, TRANS, SUSP, DRIVES, TURRET_TYPES, ARMOR_MATS, PRESETS, LIMITS, newBlueprint, sanitizeBP, builderModel, getK, setK } from './builder.js';
import { GUNS, gunOf } from './design.js';
import { AMMO } from './tank.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const f1 = v => (Math.round(v * 10) / 10).toLocaleString('id-ID');
const TABS = [['hull', 'Lambung'], ['run', 'Penggerak'], ['power', 'Mesin'], ['tur', 'Turret'], ['gun', 'Meriam'], ['arm', 'Armor'], ['stat', 'Statistik']];

export function blueprint() { return CFG.bp ? sanitizeBP(CFG.bp) : newBlueprint('mbt'); }
export function customModel(game) { return builderModel(blueprint(), game.models.b.parts.hull.geos[0].mat); }

export class Workshop {
  constructor(game) { this.g = game; this.tab = 'hull'; this.open = false; this.t = 0; }
  show() {
    if (!CFG.bp) { CFG.bp = newBlueprint('mbt'); save(); }
    this.open = true; this.g.wsOpen = true;
    $('garagePanel').classList.add('hidden'); $('wsPanel').classList.remove('hidden'); $('wsBtn').classList.add('hidden');
    this.g.setInspect('normal'); this.g.gBushSel = null; this.g.makeGTank(); this.g.bushRebuild(); this.g.drawGarageTitle(); this.draw();
  }
  hide() {
    this.open = false; this.g.wsOpen = false;
    $('garagePanel').classList.remove('hidden'); $('wsPanel').classList.add('hidden'); $('wsBtn').classList.remove('hidden');
    this.g.setInspect('normal'); this.g.makeGTank(); this.g.bushRebuild(); this.g.drawGarage();
  }
  // the blueprint changed: rebuild the display vehicle (debounced while a slider is dragged)
  changed(full) {
    clearTimeout(this.t);
    this.t = setTimeout(() => {
      CFG.bp = sanitizeBP(CFG.bp);
      const insp = this.g.gInspect; this.g.setInspect('normal'); this.g.makeGTank(); this.g.bushRebuild(); if (insp && insp !== 'normal') this.g.setInspect(insp);
      this.g.drawGarageTitle(); if (full) this.draw(); else this.drawStats();
    }, 90);
  }
  draw() {
    const bp = CFG.bp = sanitizeBP(CFG.bp);
    $('wsName').value = bp.name; $('wsName').onchange = () => { CFG.bp.name = $('wsName').value.slice(0, 32) || 'Rancangan'; save(); this.g.drawGarageTitle && this.g.drawGarageTitle(); };
    $('wsUse').checked = !!CFG.useBp; $('wsUse').onchange = () => { CFG.useBp = $('wsUse').checked; save(); this.g.drawGarageTitle && this.g.drawGarageTitle(); };
    $('wsBack').onclick = () => this.hide();
    const insp = [['normal', 'Eksterior'], ['armor', 'Ketebalan armor'], ['modules', 'Modul & kru']];
    $('wsInsp').innerHTML = insp.map(([k, l]) => `<button class="chip ${(this.g.gInspect || 'normal') === k ? 'on' : ''}" data-i="${k}">${l}</button>`).join('');
    $('wsInsp').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { this.g.setInspect(b.dataset.i); this.draw(); });
    $('wsPre').innerHTML = Object.entries(PRESETS).map(([k, p]) => `<button class="chip" data-p="${k}">${esc(p.name)}</button>`).join('');
    $('wsPre').querySelectorAll('[data-p]').forEach(b => b.onclick = () => { if (!confirm(`Ganti rancangan dengan templat "${PRESETS[b.dataset.p].name}"? Rancangan sekarang akan hilang.`)) return; CFG.bp = newBlueprint(b.dataset.p); save(); this.changed(true); });
    $('wsTabs').innerHTML = TABS.map(([k, l]) => `<button class="chip ${this.tab === k ? 'on' : ''}" data-t="${k}">${l}</button>`).join('');
    $('wsTabs').querySelectorAll('[data-t]').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.draw(); });
    $('wsBody').innerHTML = this.body(bp);
    this.wire();
    this.drawStats();
  }
  // ---- controls
  slider(k, label, unit = '', note = '', lim) {
    const [a, b, st] = lim || LIMITS[k], v = getK(CFG.bp, k);
    return `<div class="wsr"><label>${label}${note ? `<small>${note}</small>` : ''}</label><b id="wsv_${k.replace(/\./g, '_')}">${fmt(v, st)}${unit}</b><input type="range" data-k="${k}" data-u="${unit}" min="${a}" max="${b}" step="${st}" value="${v}"></div>`;
  }
  chips(k, opts, label) {
    const v = getK(CFG.bp, k);
    return `${label ? `<div class="wsl">${label}</div>` : ''}<div class="chips wsc">${Object.entries(opts).map(([id, o]) => `<button class="chip ${String(v) === String(id) ? 'on' : ''}" data-c="${k}" data-v="${id}" title="${esc(o.note || '')}">${esc(o.name || o)}</button>`).join('')}</div>`;
  }
  toggle(k, label) { return `<div class="chips wsc"><button class="chip ${getK(CFG.bp, k) ? 'on' : ''}" data-tg="${k}">${label}</button></div>`; }
  body(bp) {
    const d = bp.drive, tr = bp.tur.type;
    switch (this.tab) {
      case 'hull': return `<p class="note">Lambung dibangun dari pelat. Sudut diukur dari tegak lurus: makin miring, makin tebal armor yang harus ditembus (tebal ÷ cos sudut) dan makin mudah peluru memantul.</p>
        ${this.slider('hull.L', 'Panjang', ' m')}${this.slider('hull.W', 'Lebar lambung', ' m', 'di antara rantai/roda')}${this.slider('hull.H', 'Tinggi lambung', ' m')}${this.slider('hull.clr', 'Jarak ke tanah', ' m')}
        ${this.slider('hull.ufA', 'Sudut glacis atas', '°')}${this.slider('hull.lfA', 'Sudut pelat depan bawah', '°')}${this.slider('hull.nose', 'Tinggi hidung depan', '', 'pertemuan pelat atas & bawah')}
        ${this.slider('hull.urA', 'Sudut belakang atas', '°')}${this.slider('hull.lrA', 'Sudut belakang bawah', '°')}${this.slider('hull.rnose', 'Tinggi hidung belakang')}
        ${this.slider('hull.sideA', 'Sudut sisi atas', '°', 'miring ke dalam')}
        ${this.toggle('hull.spon', 'Sponson (lambung atas melebar di atas rantai/roda)')}${this.toggle('hull.engFront', 'Mesin di depan')}`;
      case 'run': return `${this.chips('drive', DRIVES, 'Jenis penggerak')}
        ${d === 'wheel' ? this.slider('run.n', 'Jumlah gandar', '', `${bp.run.n * 2}x${bp.run.n * 2} · semua roda penggerak`, [2, 6, 1]) : this.slider('run.n', 'Roda jalan per sisi', '', '', [2, 10, 1])}
        ${this.slider('run.D', d === 'wheel' ? 'Diameter ban' : 'Diameter roda jalan', ' m')}${this.slider('run.tw', d === 'wheel' ? 'Lebar ban' : 'Lebar rantai', ' m', d === 'wheel' ? '' : 'lebih lebar = tekanan tanah lebih kecil')}
        ${d === 'wheel' ? this.slider('run.steerAx', 'Gandar kemudi', '') : ''}${d === 'half' ? this.slider('run.halfLen', 'Panjang unit rantai', '', 'bagian lambung') : ''}
        ${d === 'wheel' ? '<p class="note">Kendaraan roda memakai suspensi koil independen (atau hidropneumatik).</p>' + this.chips('run.susp', { coil: SUSP.coil, hydro: SUSP.hydro }, 'Suspensi') : this.chips('run.susp', Object.fromEntries(Object.entries(SUSP).filter(([k]) => k !== 'coil')), 'Suspensi')}
        <p class="note">${esc(SUSP[bp.run.susp].note)} Frekuensi ${SUSP[bp.run.susp].f} Hz, travel +${Math.round(SUSP[bp.run.susp].bump * 100)}/−${Math.round(SUSP[bp.run.susp].droop * 100)} cm.</p>
        ${d !== 'track' ? '<p class="note">Roda membelok seperti mobil (tidak bisa berputar di tempat), cepat di jalan, lebih mudah selip & amblas di lumpur.</p>' : ''}`;
      case 'power': return `${this.chips('eng', ENGINES, 'Mesin')}<p class="note">${esc(ENGINES[bp.eng].note)} Massa ${f1(ENGINES[bp.eng].t)} t.</p>
        ${this.chips('trans', TRANS, 'Transmisi')}<p class="note">${esc(TRANS[bp.trans].note)} ${TRANS[bp.trans].tc > 1 ? 'Konverter torsi: tarikan kuat dari diam.' : 'Kopling: tidak ada pelipat torsi.'}</p>
        ${this.slider('vmax', 'Kecepatan maks (governor)', ' km/j', 'rasio gigi akhir')}`;
      case 'tur': return `${this.chips('tur.type', TURRET_TYPES, 'Jenis')}
        ${tr === 'casemate' ? '<p class="note">Kasemat: meriam di bangunan atas lambung, putar ±12°. Lebih rendah & tebal, tapi lambung harus diarahkan.</p>' : this.slider('tur.ring', 'Diameter cincin turret', ' m', `meriam ${gunOf(bp.gun.id).short} butuh ≥ ${(0.6 + gunOf(bp.gun.id).cal * 0.011).toFixed(2)} m`)}
        ${this.slider('tur.W', 'Lebar', ' m')}${this.slider('tur.Lf', 'Panjang depan (dari poros)', ' m')}${this.slider('tur.Lr', 'Panjang belakang', ' m')}${this.slider('tur.H', 'Tinggi', ' m')}
        ${this.slider('tur.fA', 'Sudut depan', '°')}${this.slider('tur.sA', 'Sudut samping', '°')}${this.slider('tur.rA', 'Sudut belakang', '°')}
        ${this.slider('tur.z', 'Posisi maju/mundur', ' m')}${tr !== 'casemate' ? this.slider('tur.bustle', 'Bustle (rak amunisi belakang)', ' m', '0 = tanpa bustle') : ''}`;
      case 'gun': {
        const g = gunOf(bp.gun.id), era = (k) => GUNS[k].era === 'ww2' ? 'PD II' : GUNS[k].era === 'cold' ? 'Perang Dingin' : 'Modern';
        const list = Object.fromEntries(Object.keys(GUNS).map(k => [k, { name: `${gunOf(k).short} · ${gunOf(k).cal} mm`, note: era(k) + ': ' + (GUNS[k].note || '') }]));
        return `${this.chips('gun.id', list, 'Meriam')}<p class="note">${esc(g.note || '')}</p>
          ${this.slider('gun.L', 'Panjang laras', ' kal.', `${f1(g.cal * bp.gun.L / 1000)} m · lebih panjang = lebih cepat & tembus, lebih berat`, [g.Lmin, g.Lmax, 0.5])}
          ${this.chips('gun.brake', { none: 'Tanpa rem moncong', baffle: 'Rem moncong ganda', multi: 'Rem moncong multi-lubang' }, 'Rem moncong (mengurangi rekoil)')}
          ${this.chips('gun.evac', { auto: 'Ekstraktor: bawaan', none: 'Tanpa', concentric: 'Konsentris', eccentric: 'Eksentrik' }, 'Ekstraktor asap (bore evacuator)')}
          ${this.toggle('gun.sleeve', 'Selubung termal')}${this.toggle('gun.mrs', 'Sensor referensi moncong (MRS)')}
          ${this.toggle('crew.auto', 'Autoloader (tanpa kru pengisi)')}`;
      }
      case 'arm': return `<p class="note">Tebal dalam mm (setara baja RHA terhadap peluru kinetik). Komposit: ±50% lebih ringan per mm dan 1,6x lebih kuat terhadap HEAT. Lihat warnanya di "Ketebalan armor".</p>
        ${this.chips('hull.mat', ARMOR_MATS, 'Material lambung')}
        ${this.slider('hull.t.uf', 'Glacis (depan atas)', ' mm')}${this.slider('hull.t.lf', 'Depan bawah', ' mm')}${this.slider('hull.t.side', 'Samping', ' mm')}${this.slider('hull.t.rear', 'Belakang', ' mm')}${this.slider('hull.t.roof', 'Atap', ' mm')}${this.slider('hull.t.floor', 'Lantai', ' mm', 'ranjau')}
        ${d !== 'wheel' ? this.slider('hull.skirt', 'Rok samping (spaced)', ' mm', '0 = tanpa') : ''}
        ${this.chips('tur.mat', ARMOR_MATS, tr === 'casemate' ? 'Material kasemat' : 'Material turret')}
        ${this.slider('tur.t.f', 'Depan', ' mm')}${this.slider('tur.t.s', 'Samping', ' mm')}${this.slider('tur.t.r', 'Belakang', ' mm')}${this.slider('tur.t.u', 'Atap', ' mm')}`;
      case 'stat': return '<div id="wsStatFull"></div>';
    }
    return '';
  }
  wire() {
    const B = $('wsBody');
    B.querySelectorAll('input[type=range]').forEach(el => {
      el.oninput = () => { const k = el.dataset.k, st = +el.step; setK(CFG.bp, k, +el.value); const lab = $('wsv_' + k.replace(/\./g, '_')); if (lab) lab.textContent = fmt(+el.value, st) + el.dataset.u; this.changed(false); };
      el.onchange = () => { save(); if (['run.n', 'gun.L'].includes(el.dataset.k)) this.changed(true); };
    });
    B.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      const k = b.dataset.c; let v = b.dataset.v; if (!isNaN(+v) && k !== 'gun.id' && k !== 'eng' && k !== 'trans') v = +v;
      setK(CFG.bp, k, v);
      if (k === 'gun.id') CFG.bp.gun.L = gunOf(v).L;
      if (k === 'drive') { if (v === 'wheel') { CFG.bp.run.susp = 'coil'; CFG.bp.run.n = Math.min(CFG.bp.run.n, 4); CFG.bp.run.D = Math.max(CFG.bp.run.D, 1.0); CFG.bp.trans = 'auto6'; } else if (CFG.bp.run.susp === 'coil') CFG.bp.run.susp = 'torsion'; }
      save(); this.changed(true);
    });
    B.querySelectorAll('[data-tg]').forEach(b => b.onclick = () => { const k = b.dataset.tg; setK(CFG.bp, k, !getK(CFG.bp, k)); save(); this.changed(true); });
  }
  // ---- numbers
  drawStats() {
    const T = this.g.gTank; if (!T || !T.M.design) return;
    const st = T.M.design.stats, bp = CFG.bp, g = gunOf(bp.gun.id);
    const ap = Math.round(AMMO.APFSDS.pen(0, 1650) * st.penMul.APFSDS), ap1k = Math.round(AMMO.APFSDS.pen(1000) * st.penMul.APFSDS * Math.pow(Math.min(1, 1 - 0.0), 1));
    const ke = g.era === 'ww2' ? 'AP' : g.ap ? 'AP' : 'APFSDS';
    const top = Math.max(...T.GEARS) * 3.6;
    $('wsSum').innerHTML = `<div class="wsstat"><span><b>${f1(st.massT)} t</b>massa</span><span><b>${f1(st.hpT)}</b>hp/t</span><span><b>${Math.round(top)}</b>km/j</span><span><b>${st.losHull}</b>mm depan</span><span><b>${st.losTur}</b>mm turret</span><span><b>${ap}</b>mm tembus</span></div>` +
      (st.warn.length ? `<div class="wswarn">${st.warn.map(w => '⚠ ' + esc(w)).join('<br>')}</div>` : '');
    const full = $('wsStatFull'); if (!full) return;
    const M = st.mass, rows = [['Armor', M.armour], ['Struktur & peralatan', M.structure + M.misc], ['Mesin', M.engine], ['Transmisi', M.trans], ['Suspensi', M.susp], ['Rantai', M.tracks], ['Roda', M.wheels], ['Meriam', M.gun], ['Cincin & penggerak turret', M.turret], ['Amunisi (60)', M.ammo], ['BBM', M.fuel], ['Kru', M.crew]].filter(r => r[1] > 0.005);
    full.innerHTML = `<table class="wst">${[
      ['Massa total', f1(st.massT) + ' t'], ['Tenaga', `${Math.round(st.kW * 1.36)} hp (${Math.round(st.kW)} kW) · ${f1(st.hpT)} hp/t`],
      ['Kecepatan maks', `${Math.round(top)} km/j maju · ${Math.round(-Math.min(...T.GEARS) * 3.6)} km/j mundur · ${T.GEARS.length - 1 - T.NI} gigi`],
      ['Tekanan tanah', bp.drive === 'wheel' ? '— (ban)' : `${Math.round(st.groundP)} kPa`],
      ['Meriam', `${esc(st.gunName)} · ${ke} ${Math.round(st.v.APFSDS)} m/s`], ['Penetrasi ' + ke, `${ap} mm (moncong) · ${ap1k} mm (1 km)`],
      ['HEAT / HE', `${Math.round(600 * st.penMul.HEAT)} mm / ledakan ${f1(st.blastMul)}x`],
      ['Isi ulang', `${f1(st.reload)} s${bp.crew.auto ? ' (autoloader)' : ''}`], ['Putar turret', bp.tur.type === 'casemate' ? '±12° (kasemat)' : `${Math.round(st.trav)}°/s`],
      ['Armor depan (garis pandang)', `lambung ${st.losHull} mm · turret ${st.losTur} mm`],
    ].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <div class="wsl">Rincian massa</div><table class="wst">${rows.map(([a, b]) => `<tr><td>${a}</td><td>${f1(b)} t</td></tr>`).join('')}</table>`;
  }
}
function fmt(v, st) { return st >= 1 ? Math.round(v) : st >= 0.1 ? (+v).toFixed(1) : (+v).toFixed(2); }
