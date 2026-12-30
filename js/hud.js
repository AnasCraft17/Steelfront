// HUD: gunner primary sight, driver / commander / loader interior instrument panels,
// module damage diagram, minimap, status readouts and hit reports.
import { setIcon } from './icons.js';
import { reliefIn, loadFactor } from './relief.js';
import { cmdOut, CMD_NEAR } from './hatch.js';
import { pick } from './i18n.js';
import { TankIcon, drawSprite } from './tankicon.js';
import * as THREE from 'three';
import { ARTY_SIG, rocketSig, GEAR_NAMES, AMMO, AMMO_ORDER, REPAIR_TIME, MED_TIME } from './tank.js';
import { SURF, N, HALF, CELL, WORLD, AREAS, DECKS } from './terrain.js';
import { S as CFG_S } from './config.js';
const DIRS = { id: { 0: 'U', 45: 'TL', 90: 'T', 135: 'TG', 180: 'S', 225: 'BD', 270: 'B', 315: 'BL' }, en: { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }, ru: { 0: 'С', 45: 'СВ', 90: 'В', 135: 'ЮВ', 180: 'Ю', 225: 'ЮЗ', 270: 'З', 315: 'СЗ' } };
const CFG_REAL = () => CFG_S.realistic === 1;

export class HUD {
  constructor(game) {
    this.g = game;
    this.cv = document.getElementById('sight'); this.cx = this.cv.getContext('2d');
    this.dmg = document.getElementById('dmg').getContext('2d');
    this.mm = document.getElementById('minimap').getContext('2d');
    // tapping the minimap opens the whole map (3.2 km, with place names), tapping again closes it
    { const c = this.mm.canvas; c.style.pointerEvents = 'auto'; for (const e of ['pointerdown', 'touchstart', 'mousedown']) c.addEventListener(e, ev => ev.stopPropagation(), { passive: true });
      c.addEventListener('click', ev => { ev.stopPropagation(); this.wideMap(!this.mmWide); }); }
    this.cmp = document.getElementById('compass').getContext('2d');
    this.tele = document.getElementById('tele'); this.msgEl = document.getElementById('msg'); this.log = document.getElementById('hitlog');
    this.crack = document.getElementById('crack');
    this.msgT = 0; this.resize(); addEventListener('resize', () => this.resize());
    this.statT = 0;
    // shell selector (War Thunder style): tap = choose next shell, tap the chosen one again = reload with it
    const col = { APFSDS: '#e9e3cf', HEAT: '#7c9a52', HE: '#c9b23a', SMOKE: '#b9bcc0' };
    const box = document.getElementById('shells'); this.shellEls = {};
    for (const k of AMMO_ORDER) {
      const b = document.createElement('button'); b.className = 'shell';
      b.innerHTML = `<svg viewBox="0 0 14 34"><path d="M7 1 C10 6 11 9 11 12 V33 H3 V12 C3 9 4 6 7 1Z" fill="${col[k]}" stroke="#111" stroke-width="1"/><rect x="2" y="27" width="10" height="6" fill="#b08a3c"/></svg><b></b><small></small><i></i>`;
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.g.selectShell(k); });
      box.appendChild(b); this.shellEls[k] = b;
      b.querySelector('b').textContent = { APFSDS: 'AP', HEAT: 'HEAT', HE: 'HE', SMOKE: 'ASAP' }[k];
    }
    const ext = document.getElementById('btnExt');
    ext.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.g.input.press('ext'); });
    document.getElementById('btnRep').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.g.input.press('repair'); });
    document.getElementById('btnMed').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.g.input.press('med'); });
  }
  drawShells() {
    const P = this.g.player;
    const hw = !!P.M.howitzer, mb = this.g.input.btnEls && this.g.input.btnEls.mg; if (mb) mb.style.visibility = hw || P.M.mgun ? 'hidden' : '';
    const fb = this.g.input.btnEls && this.g.input.btnEls.fire; if (fb) { setIcon(fb, 'fire', 'TEMBAK', P.M.mgun ? P.mgAmmo : ''); fb.classList.toggle('hot', !!P.M.mgun && P.mgHeat > 0.7); }
    const V = this.g.view, sb = this.g.input.btnEls && this.g.input.btnEls.sight; if (sb) { if (!hw) setIcon(sb, 'sight', 'SIGHT'); else if (V === 'arty' || V === 'gunner') setIcon(sb, 'back', 'KEMBALI'); else setIcon(sb, 'arty', 'ARTILERI'); }
    const lb = this.g.input.btnEls && this.g.input.btnEls.look; if (lb) { lb.style.visibility = this.g.view === 'arty' ? 'hidden' : ''; lb.classList.toggle('on', !!this.g.look); }
    const cb = this.g.input.btnEls && this.g.input.btnEls.cam; if (cb) { // (shows the picture it changes to)
      if (V === 'arty') { if (CFG_S.artyCam === 'drone') setIcon(cb, 'ir', 'KAMERA\nINFRARED'); else setIcon(cb, 'drone', 'KAMERA\nDRONE'); } else if (!hw) setIcon(cb, 'cam', 'KAMERA'); else if (V === 'gunner') setIcon(cb, 'arty', 'ARTILERI'); else setIcon(cb, 'sight', 'BIDIK DEKAT'); }
    const eb = this.g.input.btnEls && this.g.input.btnEls.engine; if (eb) eb.classList.toggle('off', !P.engineOn);
    const pb = this.g.input.btnEls && this.g.input.btnEls.spade; if (pb) { pb.style.visibility = P.spade && P.alive ? '' : 'hidden'; if (P.spade) { if (P.down) setIcon(pb, 'spadeUp', 'NAIKKAN KAKI PENAHAN'); else setIcon(pb, 'spadeDn', 'TURUNKAN KAKI PENAHAN'); pb.classList.toggle('on', !!P.down); } } // (shows what a press does)
    const kb = this.g.input.btnEls && this.g.input.btnEls.cmd; if (kb) { kb.style.visibility = P.lid && P.alive ? '' : 'hidden'; if (P.cmdIn) setIcon(kb, 'cmdOut', 'KOMANDAN KELUAR'); else setIcon(kb, 'cmdIn', 'KOMANDAN MASUK'); kb.classList.toggle('on', !P.cmdIn); }
    const freeB = this.g.input.btnEls && this.g.input.btnEls.look; if (freeB) freeB.style.visibility = P.M.noGun ? 'hidden' : ''; // (a vehicle that only has rockets: they always go with the camera)
    const rb = this.g.input.btnEls && this.g.input.btnEls.rkt, L = P.ln; if (rb) { rb.style.visibility = L && this.g.view !== 'arty' ? '' : 'hidden'; if (L) { if (L.on) setIcon(rb, 'stop', 'STOP', L.n); else setIcon(rb, 'rocket', 'ROKET', L.n + '+' + L.res); rb.classList.toggle('on', L.on); } }
    const gb = this.g.input.btnEls && this.g.input.btnEls.smk; if (gb) { gb.style.visibility = P.M.smokeL && this.g.view !== 'arty' ? '' : 'hidden'; const w = P.smkN > 0 && P.smkCd > 0; setIcon(gb, 'smoke', 'ASAP', w ? Math.ceil(P.smkCd) + ' s' : P.smkN); const o = w || !P.smkN ? 0.5 : ''; if (gb._o !== o) gb.style.opacity = gb._o = o; }
    for (const k of AMMO_ORDER) {
      const b = this.shellEls[k]; if (P.M.noGun) { b.style.display = 'none'; continue; } b.style.display = hw && k !== 'HE' && (k !== 'SMOKE' || P.M.rocket) ? 'none' : '';
      b.classList.toggle('sel', P.selAmmo === k);
      b.classList.toggle('loaded', P.loaded === k);
      const hk = P.hullAmmo ? P.hullAmmo[k] || 0 : 0;
      b.classList.toggle('empty', P.ammo[k] <= 0 && hk <= 0 && P.loaded !== k && P.loading !== k && !P.rails);
      b.querySelector('small').textContent = P.M.rocket ? P.rails + '+' + P.ammo[k] : P.ammo[k] + (P.loaded === k || P.loading === k ? '+1' : '');
      const nm = { APFSDS: 'AP', HEAT: 'HEAT', HE: P.M.rocket ? 'ROKET' : 'HE', SMOKE: 'ASAP' }[k] + (hk ? ' ·' + hk : ''), be = b.querySelector('b'); if (be._t !== nm) be.textContent = be._t = nm; // ·n = rounds in the hull rack
      b.querySelector('i').style.width = P.loading === k && P.reloadT > 0 ? Math.round((1 - P.reloadT / P.reloadDuration()) * 100) + '%' : '0';
    }
    document.getElementById('extN').textContent = P.extinguishers;
    document.getElementById('btnExt').classList.toggle('alert', !!P.fire);
    document.getElementById('repN').textContent = P.repairKits;
    { const mb = document.getElementById('btnMed'); mb.classList.toggle('hidden', !(P.medkits > 0 || P.healing > 0)); document.getElementById('medN').textContent = P.medkits; document.getElementById('medBar').style.width = P.healing > 0 ? Math.round((1 - P.healing / MED_TIME) * 100) + '%' : '0'; mb.classList.toggle('alert', P.medkits > 0 && P.alive && !(P.healing > 0) && P.needsMed()); }
    document.getElementById('repBar').style.width = P.repairing > 0 ? Math.round((1 - P.repairing / REPAIR_TIME) * 100) + '%' : '0';
    document.getElementById('btnRep').classList.toggle('alert', P.repairKits > 0 && !(P.repairing > 0) && P.alive && (P.modules.trackL.hp <= 0 || P.modules.trackR.hp <= 0 || P.modules.engine.hp <= 0 || P.modules.barrel.hp <= 0 || P.modules.breech.hp <= 0));
    const mg = this.g.input.btnEls && this.g.input.btnEls.mg; if (mg) { setIcon(mg, 'mg', 'MG', P.mgAmmo); mg.classList.toggle('hot', P.mgHeat > 0.7); }
  }
  resize() {
    const r = Math.min(2, devicePixelRatio || 1);
    this.cv.width = innerWidth * r; this.cv.height = innerHeight * r; this.r = r;
    this.crack.width = innerWidth; this.crack.height = innerHeight; this.drawCrack();
  }
  buildMinimap(T) {
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const im = g.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const s = SURF[T.s[j * N + i]].col, h = T.h[j * N + i]; const sh = 0.75 + Math.min(0.5, Math.max(-0.3, h / 120));
      const o = (j * N + i) * 4; im.data[o] = s[0] * 255 * sh; im.data[o + 1] = s[1] * 255 * sh; im.data[o + 2] = s[2] * 255 * sh; im.data[o + 3] = 255;
      if (T.s[j * N + i] === 6) { im.data[o] = 40; im.data[o + 1] = 80; im.data[o + 2] = 110; }
    }
    g.putImageData(im, 0, 0);
    g.fillStyle = 'rgba(30,30,30,.9)';
    for (const b of this.g.world.blocks) if (b.gj === 0 || b.deck) g.fillRect((b.x + HALF) / CELL - 0.5, (b.z + HALF) / CELL - 0.5, 1, 1);
    if (this.g.world.mb) for (const o of this.g.world.mb.list) {
      if (o.enter) { g.save(); if (o.turned) { g.translate((o.x + HALF) / CELL, (o.z + HALF) / CELL); g.rotate(-o.a); } else g.translate(HALF / CELL, HALF / CELL); for (const b of o.boxes) if (!b.y0) g.fillRect((b.x - b.hx) / CELL - 0.2, (b.z - b.hz) / CELL - 0.2, b.hx * 2 / CELL + 0.4, b.hz * 2 / CELL + 0.4); g.restore(); continue; } // only its walls: the way in shows
      if (!o.turned) { g.fillRect((o.x - o.hx + HALF) / CELL, (o.z - o.hz + HALF) / CELL, o.hx * 2 / CELL, o.hz * 2 / CELL); continue; }
      g.save(); g.translate((o.x + HALF) / CELL, (o.z + HALF) / CELL); g.rotate(-o.a); g.fillRect(-o.lx / CELL, -o.lz / CELL, o.lx * 2 / CELL, o.lz * 2 / CELL); g.restore(); }
    g.fillStyle = '#8f8d86'; for (const q of DECKS) { const u = q.len / 2, w = q.w / 2, hx = q.ux ? u : w, hz = q.ux ? w : u; g.fillRect((q.x - hx + HALF) / CELL, (q.z - hz + HALF) / CELL, hx * 2 / CELL, hz * 2 / CELL); }
    this.mapImg = c;
  }
  msg(text, t = 2.5) { this.msgEl.textContent = text; this.msgT = t; }
  hit(text, color) {
    const d = document.createElement('div'); d.textContent = text; d.style.color = color || '#fff';
    this.log.prepend(d); while (this.log.children.length > 2) this.log.lastChild.remove();
    setTimeout(() => d.remove(), 2700);
  }
  drawCrack() {
    const g = this.crack.getContext('2d'), W = this.crack.width, H = this.crack.height;
    g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(230,240,255,.55)'; g.lineWidth = 1.2;
    const cx = W * 0.58, cy = H * 0.42;
    for (let i = 0; i < 14; i++) {
      let x = cx, y = cy, a = i / 14 * Math.PI * 2 + Math.random() * 0.3; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 9; k++) { a += (Math.random() - .5) * 0.6; x += Math.cos(a) * (20 + Math.random() * 40); y += Math.sin(a) * (20 + Math.random() * 40); g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = 'rgba(200,210,220,.12)'; g.beginPath(); g.arc(cx, cy, 30, 0, 7); g.fill();
  }
  update(dt) {
    const g = this.g, P = g.player; if (!P) return;
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) this.msgEl.textContent = ''; }
    this.drawSight();
    this.statT -= dt;
    if (this.statT <= 0) { this.statT = 0.1; this.drawStatus(); }
    this.drawDamage(); // every frame: the turret turns smoothly
    this.drawMinimap(dt); // every frame: smooth movement and rotation
    this.drawCompass();
    this.crack.style.opacity = g.view === 'gunner' && P.modules.optics.hp <= 0 ? 1 : 0;
  }
  drawStatus() {
    const P = this.g.player;
    const sp = Math.abs(P.speedKmh());
    const rpm = P.engineOn ? Math.round(P.rpm * 3000) : 0;
    const eng = P.engineOn ? `${rpm}<small>rpm</small>` : P.startT > 0 ? 'menyalakan…' : '<span class="warn">MESIN MATI</span>';
    const trq = P.engineOn ? `${Math.round(P.engTorque).toLocaleString(pick('id-ID', 'en-GB', 'ru-RU'))}<small>N·m</small>` : '—';
    // speed block beside the stick (War Thunder mobile layout): speed, gear · rpm, torque, then damaged modules
    const rel = reliefIn(P), M = P.modules, tag = (id, lbl) => { const m = M[id]; if (!m || m.hp >= 99) return ''; return `<i class="${m.hp <= 0 ? 'x' : 'd'}">${lbl}</i>`; };
    const mods = tag('engine', 'MESIN') + tag('trans', 'TRANSMISI') + tag('trackL', 'TRACK K') + tag('trackR', 'TRACK N') + tag('turretDrive', 'TURRET') + tag('breech', 'MERIAM') + tag('barrel', 'LARAS') + tag('optics', 'OPTIK') +
      (P.fire ? '<i class="x">API</i>' : '') + (rel ? `<i class="d">KRU ${rel} dtk</i>` : '') + (P.drowned ? '<i class="x">AIR</i>' : '');
    const html = `<div class="row"><span><b>${sp.toFixed(0)}</b><small>km/j</small></span>` +
      (this.g.lasedRange ? `<span class="acc">${this.g.lasedRange}<small>m</small></span>` : '') +
      (P.waterT !== undefined && P.waterT < 20 && P.inWater > 1.2 && !P.drowned ? `<span class="warn" title="Tank tenggelam: keluar dari air sebelum habis">TENGGELAM ${Math.ceil(P.waterT)}<small>s</small></span>` : '') + `</div>` +
      `<div class="row"><span>${(P.gearNames || GEAR_NAMES)[P.gear]}${P.manual ? '<small>M</small>' : ''}</span><span>${eng}</span></div><div class="row"><span title="Torsi mesin">${trq}</span></div>` +
      (mods ? `<div class="mods">${mods}</div>` : '');
    if (html !== this._tele) { this._tele = html; this.tele.innerHTML = html; }
    this.drawShells();
  }
  // kill feed (left, middle): '<killer> ▸ <victim>' lines that fade after a few seconds
  feed(html) {
    const el = this.feedEl || (this.feedEl = document.getElementById('feed')); if (!el) return;
    const d = document.createElement('div'); d.innerHTML = html; el.appendChild(d);
    while (el.children.length > 5) el.removeChild(el.firstChild);
    setTimeout(() => d.parentNode && d.remove(), 9000);
  }
  // War Thunder style status ring: top-down tank (hull up), the turret turned as it really is, the camera's
  // view direction, every module and crew member coloured by damage (green ok, yellow damaged, red destroyed,
  // crossed = crew member out), tracks, gun barrel, STAB (stabiliser) and fire / knocked-out warnings
  drawDamage() {
    const P = this.g.player, c = this.dmg; if (!c || !P) return;
    // drawn again only when something on it has changed (redrawing it costs the phone a new picture upload)
    const cam = this.g.camYaw - P.yaw - P.turretYaw; let sg = P.root.id + (P.alive ? 'a' : '') + (P.fire ? 'f' : '') + (P.engineOn ? 'e' : '') + Math.round(cam * 500) + ',' + Math.round(P.turretYaw * 500);
    for (const k in P.modules) { const h = P.modules[k].hp; sg += h <= 0 ? 'x' : h < 50 ? 'd' : 'o'; } sg += P.modules.turretDrive.hp > 30 ? 's' : '';
    if (this.icon && this.icon.t === P && sg === this._dmgS && (this._dmgN = (this._dmgN || 0) + 1) < 30) return; this._dmgS = sg; this._dmgN = 0; // (every half second in any case)
    const W = 240, R = 116; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, W);
    c.save(); c.translate(W / 2, W / 2);
    c.fillStyle = 'rgba(16,26,44,.5)'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R - 1, 0, 7); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(0, 0, R * 0.72, 0, 7); c.stroke();
    // turret-up view: the turret always points up, the hull turns under it (camera cone relative to the turret)
    c.save(); c.rotate(-cam); const gr = c.createRadialGradient(0, 0, 10, 0, 0, R); gr.addColorStop(0, 'rgba(255,255,255,.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R - 3, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42); c.closePath(); c.fill(); c.restore();
    if (!this.icon || this.icon.t !== P) this.icon = new TankIcon(P, R); const I = this.icon; // the tank's own shape, from its 3D model
    const k = I.k, X = x => -x * k, Z = z => -z * k; // model x (left side +) -> canvas left, z forward -> up
    const col = (m, a = 1) => m.hp <= 0 ? `rgba(224,64,42,${a})` : m.hp < 50 ? `rgba(232,180,58,${a})` : `rgba(95,207,125,${a})`;
    const tzp = Z(P.M.turretPivot.z);
    c.save(); c.beginPath(); c.arc(0, 0, R - 2, 0, 7); c.clip(); c.rotate(P.turretYaw); c.translate(0, -tzp); // hull rotated about the turret ring
    // hull body and tracks
    drawSprite(c, I.hull(), 0.9); for (const side of ['L', 'R']) drawSprite(c, I.running(side, col(P.modules['track' + side])), 0.75);
    const box = (M, mod, a) => { const ins = 0.12 * k, x0 = X(M.max[0]) + ins, z0 = Z(M.max[2]) + ins, w = (M.max[0] - M.min[0]) * k - 2 * ins, h = (M.max[2] - M.min[2]) * k - 2 * ins; c.fillStyle = col(mod, a); c.fillRect(x0, z0, w, h); c.strokeStyle = col(mod, 0.9); c.lineWidth = 1; c.strokeRect(x0, z0, w, h); };
    const crew = (x, z, mod, out) => { c.fillStyle = col(mod); c.beginPath(); c.arc(X(x), Z(z), 6.5, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1.5; c.stroke();
      if (out) { c.strokeStyle = '#111'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X(x) - 4.5, Z(z) - 4.5); c.lineTo(X(x) + 4.5, Z(z) + 4.5); c.moveTo(X(x) + 4.5, Z(z) - 4.5); c.lineTo(X(x) - 4.5, Z(z) + 4.5); c.stroke(); } };
    for (const M of P.M.modules) if (M.part === 'hull' && !M.crew) { const B = P.moduleBox ? P.moduleBox(M) : M; if (B) box(B, P.modules[M.id], 0.32); }
    for (const M of P.M.modules) if (M.part === 'hull' && M.crew) crew((M.min[0] + M.max[0]) / 2, (M.min[2] + M.max[2]) / 2, P.modules[M.id], P.modules[M.id].hp <= 0);
    // turret with its gun, turned about its ring
    const tz = P.M.turretPivot.z;
    c.save(); c.translate(0, Z(tz)); c.rotate(-P.turretYaw); c.translate(0, -Z(tz));
    drawSprite(c, I.barrel(col(P.modules.barrel)), 0.95); drawSprite(c, I.turret); drawSprite(c, I.mantlet);
    for (const M of P.M.modules) if (M.part === 'turret' && !M.crew) { const B = P.moduleBox ? P.moduleBox(M) : M; if (B) box(B, P.modules[M.id], 0.32); }
    c.fillStyle = col(P.modules.optics); c.fillRect(X(P.M.sight.x) - 4, Z(P.M.sight.z) - 4, 8, 8);
    for (const M of P.M.modules) if (M.part === 'turret' && M.crew) crew((M.min[0] + M.max[0]) / 2, (M.min[2] + M.max[2]) / 2, P.modules[M.id], P.modules[M.id].hp <= 0);
    c.restore();
    c.restore(); // hull rotation
    // labels
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 20px "Barlow Condensed"';
    const stab = P.modules.turretDrive.hp > 30 && P.engineOn;
    c.fillStyle = stab ? 'rgba(255,255,255,.85)' : '#e0402a'; c.fillText('STAB', 0, -R + 16);
    if (P.fire) { c.fillStyle = '#ff6a1d'; c.fillText('API!', -R + 26, -R + 30); }
    if (!P.alive) { c.fillStyle = '#e0402a'; c.font = '700 34px "Barlow Condensed"'; c.fillText('HANCUR', 0, 0); }
    c.restore();
  }
  wideMap(on) { this.mmWide = on; const c = this.mm.canvas, px = 'min(62vh, 300px)'; c.width = c.height = on ? 472 : 236; c.style.width = c.style.height = on ? px : ''; c.style.zIndex = on ? 30 : ''; }
  // the whole map, north up: place names, tanks (as on the minimap) and the artillery's aim point
  drawWideMap(c, P) {
    const S = 472, k = S / WORLD, at = (x, z) => [(x + HALF) * k, (z + HALF) * k]; if (this.mmYaw !== undefined) this.mmYaw = this.g.camYaw; else this.mmYaw = 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.globalAlpha = 0.95; c.imageSmoothingEnabled = true; c.drawImage(this.mapImg, 0, 0, S, S); c.globalAlpha = 1;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 19px "Barlow Condensed"'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.7)'; c.fillStyle = '#fff';
    for (const a of AREAS) { const [x, y] = at(a.x, a.z), w = c.measureText(a.name).width / 2 + 5, X = Math.max(w, Math.min(S - w, x)), Y = y - a.r * k - 6; c.strokeText(a.name, X, Y); c.fillText(a.name, X, Y); }
    for (const t of this.g.tanks) { if (t === P || (t.team !== P.team && (!this.g.spotted.has(t) || CFG_REAL()))) continue; const [x, y] = at(t.root.position.x, t.root.position.z); c.fillStyle = !t.alive ? '#555' : t.team === P.team ? '#5fb7ff' : '#ff4a3a'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
    if (this.g.base) { const [x, y] = at(this.g.base.x, this.g.base.z); c.save(); c.translate(x, y); this.baseMark(c, 12); c.restore(); }
    const [px, py] = at(P.root.position.x, P.root.position.z);
    if (this.g.view === 'arty' && this.g.artyT) { const [x, y] = at(this.g.artyT.x, this.g.artyT.z); c.strokeStyle = '#ffb040'; c.lineWidth = 2.5; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(x, y, 8, 0, 7); c.moveTo(x - 13, y); c.lineTo(x + 13, y); c.moveTo(x, y - 13); c.lineTo(x, y + 13); c.stroke(); }
    c.save(); c.translate(px, py); c.rotate(Math.PI - P.yaw); c.fillStyle = '#d9f26a'; c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  baseMark(c, s) { // a green tag with an ammunition box on it
    c.fillStyle = '#1f7a45'; c.strokeStyle = '#d8ffe6'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, s, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#fff'; for (const q of [-1, 0, 1]) { const x = q * s * 0.42, w = s * 0.13; c.beginPath(); c.moveTo(x - w, s * 0.45); c.lineTo(x - w, -s * 0.15); c.lineTo(x, -s * 0.55); c.lineTo(x + w, -s * 0.15); c.lineTo(x + w, s * 0.45); c.fill(); }
  }
  drawMinimap(dt = 0) {
    const c = this.mm, P = this.g.player; if (!this.mapImg) return;
    const onTest = !!(this.g.terrain && this.g.terrain.zone); if (this._mmTest !== onTest) { this._mmTest = onTest; c.canvas.style.visibility = onTest ? 'hidden' : ''; }
    if (onTest) return; // the test maps are not on the main map
    if (this.mmWide) { this.drawWideMap(c, P); return; }
    const S = 236, H = S / 2, scale = S / 700; // 700 m across
    // smooth heading: follow the camera yaw with a short critically-damped lag so rotation never jumps
    const yawT = this.g.camYaw; if (this.mmYaw === undefined) this.mmYaw = yawT;
    let dy = yawT - this.mmYaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    this.mmYaw += dy * Math.min(1, dt * 14);
    const yaw = this.mmYaw;
    c.save(); c.clearRect(0, 0, S, S); c.beginPath(); c.rect(0, 0, S, S); c.clip();
    c.translate(H, H); c.rotate(yaw + Math.PI);
    const px = (P.root.position.x + HALF) / CELL, pz = (P.root.position.z + HALF) / CELL, k = scale * CELL; // render position (sub-metre, interpolated)
    c.globalAlpha = 0.85; c.imageSmoothingEnabled = true; c.drawImage(this.mapImg, -px * k, -pz * k, N * k, N * k); c.globalAlpha = 1;
    if (this.g.base) { // the base (ammunition): its circle, or a mark on the edge when it is off the map
      let x = (this.g.base.x - P.root.position.x) * scale, z = (this.g.base.z - P.root.position.z) * scale; const d = Math.hypot(x, z), m = H - 18;
      if (d > m) { x *= m / d; z *= m / d; } else { c.strokeStyle = 'rgba(95,220,140,.9)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.arc(x, z, 50 * scale, 0, 7); c.stroke(); c.setLineDash([]); }
      c.save(); c.translate(x, z); c.rotate(-yaw - Math.PI); this.baseMark(c, 11); c.restore();
    }
    if (cmdOut(P) && !CFG_REAL()) { c.strokeStyle = 'rgba(217,242,106,.75)'; c.lineWidth = 2; c.setLineDash([7, 6]); c.beginPath(); c.arc(0, 0, Math.min(H - 3, CMD_NEAR * scale), 0, 7); c.stroke(); c.setLineDash([]); } // what the commander takes in all round
    for (const t of this.g.tanks) {
      if (t === P) continue; if (t.team !== P.team && (!this.g.spotted.has(t) || CFG_REAL())) continue; // realistic: enemies never on the map, only the commander's calls
      const x = (t.root.position.x - P.root.position.x) * scale, z = (t.root.position.z - P.root.position.z) * scale;
      c.fillStyle = !t.alive ? '#555' : t.team === P.team ? '#5fb7ff' : '#ff4a3a'; c.beginPath(); c.arc(x, z, 6, 0, 7); c.fill();
      if (t.team === P.team && t.alive) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
    }
    c.restore();
    // view cone, hull arrow, gun line
    c.save(); c.translate(H, H);
    c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, H, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.fill();
    c.rotate(yaw - P.yaw); c.fillStyle = '#d9f26a'; c.beginPath(); c.moveTo(0, -12); c.lineTo(8, 10); c.lineTo(-8, 10); c.closePath(); c.fill(); c.restore();
    c.save(); c.translate(H, H); c.rotate(yaw - P.yaw - P.turretYaw); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -30); c.stroke(); c.restore();
    c.fillStyle = '#fff'; c.font = '700 20px Barlow Condensed'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const n = yaw + Math.PI; c.fillText(pick('U', 'N', 'С'), H + Math.sin(n) * (H - 14), H - Math.cos(n) * (H - 14));
  }
  // FPS-style compass tape at the top: the camera heading in the middle, cardinal / intercardinal points
  // (U, TL, T, TG, S, BD, B, BL) and degree marks scroll as the camera turns; a small mark shows where the gun points
  drawCompass() {
    const c = this.cmp, W = 600, H = 64, P = this.g.player; if (this.mmYaw === undefined) return;
    const toDeg = y => ((180 - y * 180 / Math.PI) % 360 + 360) % 360;
    const deg = toDeg(this.mmYaw), px = 5.2; // pixels per degree on the canvas (±57° visible)
    const sg = Math.round(deg * 40) + (P ? ',' + Math.round(toDeg(P.yaw + P.turretYaw) * 20) : ''); if (sg === this._cmpS && (this._cmpN = (this._cmpN || 0) + 1) < 30) return; this._cmpS = sg; this._cmpN = 0;
    c.clearRect(0, 0, W, H);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 4;
    const NAMES = pick(DIRS.id, DIRS.en, DIRS.ru);
    for (let a = Math.floor((deg - 60) / 5) * 5; a <= deg + 60; a += 5) {
      const x = W / 2 + (a - deg) * px, v = ((a % 360) + 360) % 360, edge = Math.abs(x - W / 2) / (W / 2);
      c.globalAlpha = Math.max(0, 1 - edge * edge) * 0.95;
      c.fillStyle = '#fff';
      if (NAMES[v] !== undefined) { c.font = v % 90 === 0 ? '700 30px "Barlow Condensed"' : '600 24px "Barlow Condensed"'; c.fillStyle = v === 0 ? '#ffd24a' : '#fff'; c.fillText(NAMES[v], x, 22); }
      else if (v % 15 === 0) { c.font = '600 18px "Barlow Condensed"'; c.fillStyle = 'rgba(255,255,255,.8)'; c.fillText(String(v), x, 22); }
      else c.fillRect(x - 1, 16, 2, 12);
    }
    // gun direction mark (only when it is on the tape)
    if (P) { const gun = toDeg(P.yaw + P.turretYaw); let dd = gun - deg; while (dd > 180) dd -= 360; while (dd < -180) dd += 360;
      if (Math.abs(dd) < 58) { c.globalAlpha = 0.9; c.fillStyle = '#d9f26a'; const x = W / 2 + dd * px; c.fillRect(x - 3, 44, 6, 6); } }
    // centre pointer + heading readout
    c.globalAlpha = 1; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(W / 2, 40); c.lineTo(W / 2 - 7, 52); c.lineTo(W / 2 + 7, 52); c.closePath(); c.fill();
    c.font = '700 16px "Barlow Condensed"'; c.fillText(Math.round(deg) % 360 + '°', W / 2 + 26, 49);
    c.shadowBlur = 0;
  }
  gunCircle(c, gp, r, ready, relF, label) {
    const g = this.g;
    const x = gp.x * r, y = gp.y * r, R = 11 * r;
    c.lineCap = 'round';
    // gun circle: thin ring + reload sweep; four short ticks
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 3 * r; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke();
    c.strokeStyle = ready ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.35)'; c.lineWidth = 1.3 * r; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke();
    if (!ready) { c.strokeStyle = '#ffb347'; c.lineWidth = 2 * r; c.beginPath(); c.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + relF * Math.PI * 2); c.stroke(); }
    c.strokeStyle = ready ? '#fff' : 'rgba(255,255,255,.6)'; c.lineWidth = 1.3 * r; c.beginPath();
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1]]) { c.moveTo(x + ax * (R + 3 * r), y + ay * (R + 3 * r)); c.lineTo(x + ax * (R + 9 * r), y + ay * (R + 9 * r)); }
    c.stroke(); c.lineCap = 'butt';
    if (label && g.lasedRange) { c.font = `600 ${12 * r}px "Barlow Condensed"`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.shadowColor = '#000'; c.shadowBlur = 3 * r; c.fillText(g.lasedRange + ' m', x + R + 12 * r, y); c.shadowBlur = 0; }
  }
  // coax machine gun aim point: small ring with a centre dot, amber; red while the MG is overheated
  // coax machine gun aim point: small amber cross in a ring (red while overheated); labelled only when it sits apart
  // from the main gun circle (at long range it falls inside it, at short range / with elevation it drifts out)
  mgMark(c, mp, r, gp) {
    const P = this.g.player, x = mp.x * r, y = mp.y * r, R = 4.5 * r, col = P.mgHeat >= 1 ? '#ff5a3a' : '#ffc23a';
    for (const [st, w] of [['rgba(0,0,0,.55)', 2.8], [col, 1.3]]) {
      c.strokeStyle = st; c.lineWidth = w * r; c.beginPath(); c.arc(x, y, R, 0, 7);
      c.moveTo(x - R - 4 * r, y); c.lineTo(x - R + 1.5 * r, y); c.moveTo(x + R - 1.5 * r, y); c.lineTo(x + R + 4 * r, y);
      c.moveTo(x, y + R - 1.5 * r); c.lineTo(x, y + R + 4 * r); c.stroke();
    }
    if (!gp || Math.hypot(mp.x - gp.x, mp.y - gp.y) > 22) {
      c.fillStyle = col; c.font = `600 ${10 * r}px "Barlow Condensed"`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.shadowColor = '#000'; c.shadowBlur = 3 * r;
      c.fillText('MG', x - R - 6 * r, y); c.shadowBlur = 0;
    }
  }
  drawSight() {
    const g = this.g, P = g.player, c = this.cx, W = this.cv.width, H = this.cv.height, r = this.r;
    c.clearRect(0, 0, W, H);
    const view = g.view;
    const accent = '#c8e64a';
    // where the gun is currently pointing (for 3rd person / commander)
    const gp = g.gunPointScreen;
    const ready = P.loaded && P.canFire();
    const relF = P.loaded ? 1 : P.reloadT > 0 ? 1 - P.reloadT / P.reloadDuration() : 0;
    if (view === 'third' || view === 'free' || view === 'commander') {
      const cx = W / 2, cy = H * g.aimScreenY;
      // camera aim point: tiny dot
      if (!g.look) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(cx, cy, 1.6 * r, 0, 7); c.fill(); }
      if (gp) this.gunCircle(c, gp, r, ready, relF, true);
    }
    if ((view === 'third' || view === 'commander' || view === 'gunner') && g.mgPointScreen && P.alive) this.mgMark(c, g.mgPointScreen, r, gp);
    if (view === 'arty') this.artySight(c, W, H, r, relF);
    if (view === 'gunner') this.gunnerSight(c, W, H, r, ready, relF);
    // aim mode too: where the barrel really points (the turret lags the sight while traversing) + reload sweep
    if (view === 'gunner' && gp) this.gunCircle(c, gp, r, ready, relF, false);
    if (view === 'driver') this.driverPanel(c, W, H, r);
    if (view === 'commander') this.commanderFrame(c, W, H, r);
    if (view === 'loader') this.loaderPanel(c, W, H, r, relF);
    // the hit camera is rendered into the 3D canvas underneath this one: keep a window open in the sight housing /
    // view frames over it, or in the aim views it was drawn but stayed hidden behind the black
    const hc = g.hitCam && g.hitCam.el;
    if (hc && g.hitCam.t > 0 && !hc.classList.contains('hidden')) {
      const a = hc.getBoundingClientRect(), b = this.cv.getBoundingClientRect(), kx = W / (b.width || 1), ky = H / (b.height || 1);
      if (a.width > 10) c.clearRect((a.left - b.left) * kx - 1, (a.top - b.top) * ky - 1, a.width * kx + 2, a.height * ky + 2);
    }
  }
  // artillery: cross on the aim point, the ring half of the rounds fall into, firing data, and the rounds on their way
  artySight(c, W, H, r, relF) {
    const g = this.g, P = g.player, T = g.artyT, S = g.artySol; if (!T || !S) return; const cam = g.camera, ok = !S.why;
    const scr = (x, y, z) => { const q = new THREE.Vector3(x, y, z).project(cam); return q.z > 1 ? null : [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; };
    const wait = P.alive ? P.artyWait() : null, col = !ok ? '#ff6a4a' : !wait && P.loaded ? '#c8e64a' : '#ffc23a', cx = W / 2, cy = H / 2;
    const path = (pts, close) => { c.beginPath(); let n = 0; for (const q of pts) if (q) { n++ ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } if (close) c.closePath(); };
    const both = (w, f, cl = col) => { for (const [s, x] of [['rgba(0,0,0,.55)', w + 1.8], [cl, w]]) { c.strokeStyle = s; c.lineWidth = x * r; f(); c.stroke(); } };
    if (ok) { // range / bearing spread at this distance -> ellipse on the ground (1.18 sigma: half of the rounds)
      const b = Math.atan2(T.x - P.pos.x, T.z - P.pos.z), G2 = P.M.rocket ? rocketSig(P.M) : ARTY_SIG, sR = Math.max(1.5, 2 * G2.v * g.artyR * 1.18), sA = Math.max(1.5, G2.az * g.artyR * 1.18), s = Math.sin(b), k = Math.cos(b);
      const ring = m => Array.from({ length: 41 }, (_, i) => { const a = i / 40 * 2 * Math.PI, u = Math.cos(a) * sR * m, v = Math.sin(a) * sA * m; return scr(T.x + s * u + k * v, T.y + 0.3, T.z + k * u - s * v); });
      both(1.6, () => path(ring(1), true)); c.globalAlpha = 0.6; both(1, () => path(ring(2.1), true)); c.globalAlpha = 1;
    }
    if (CFG_S.artyCam === 'drone') this.droneOSD(c, W, H, r); else { // frame of the infrared camera
      const m = 0.36 * H, w = 0.62 * H, q = 26 * r; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5 * r;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { c.beginPath(); c.moveTo(cx + sx * (w - q), cy + sy * m); c.lineTo(cx + sx * w, cy + sy * m); c.lineTo(cx + sx * w, cy + sy * (m - q)); c.stroke(); }
      c.font = `600 ${11 * r}px "Barlow Condensed"`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillText('IR · WHT HOT', cx - w + 6 * r, cy - m + 10 * r);
    }
    both(1.5, () => { c.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(cx + x * 9 * r, cy + y * 9 * r); c.lineTo(cx + x * 26 * r, cy + y * 26 * r); } });
    c.fillStyle = col; c.beginPath(); c.arc(cx, cy, 1.8 * r, 0, 7); c.fill();
    if (relF < 1) both(2, () => { c.beginPath(); c.arc(cx, cy, 32 * r, -Math.PI / 2, -Math.PI / 2 + relF * 2 * Math.PI); }, '#ffffff');
    const txt = (s, x, y, z = 13, cl = '#fff', al = 'left') => { c.font = `600 ${z * r}px "Barlow Condensed"`; c.textAlign = al; c.textBaseline = 'middle'; c.shadowColor = '#000'; c.shadowBlur = 4 * r; c.fillStyle = cl; c.fillText(s, x, y); c.shadowBlur = 0; };
    const x0 = cx + 46 * r; let y = cy - 34 * r;
    txt(`${Math.round(g.artyR)} m`, x0, y, 18, col);
    if (ok) { txt(`Terbang ${S.tof.toFixed(0)} s`, x0, y += 18 * r); txt((P.M.rocket ? `Roket ${P.rails}/${P.M.rocket}` : `Muatan ${S.charge}`) + ` · elevasi ${(S.elev * 180 / Math.PI).toFixed(0)}°`, x0, y += 15 * r, 12, 'rgba(255,255,255,.8)'); }
    const st = !P.alive ? '' : !ok ? S.why : P.ripple ? `SALVO · sisa ${P.rails}` : wait || (P.loaded ? P.M.rocket ? 'SIAP SALVO' : 'SIAP TEMBAK' : P.loading ? 'Mengisi ' + P.reloadT.toFixed(0) + ' s' : 'Amunisi habis');
    txt(st, cx, cy + 50 * r, 15, col, 'center');
    if (P.deploy < 1 && P.deploy > 0) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(cx - 40 * r, cy + 62 * r, 80 * r, 4 * r); c.fillStyle = col; c.fillRect(cx - 40 * r, cy + 62 * r, 80 * r * P.deploy, 4 * r); }
    // own rounds in the air: where they will land and when
    let n = 0; for (const p of g.ballistics.list) { if (!p.alive || !p.arty || p.owner !== P || p.tof === undefined) continue; if (!p.aim || (p.rocket && n)) continue; // (a salvo: the first rocket's time)
      const q = scr(p.aim.x, p.aim.y, p.aim.z), left = Math.max(0, p.tof - p.life); if (!q) continue; both(1.5, () => { c.beginPath(); c.arc(q[0], q[1], (6 + left * 0.8) * r, 0, 7); }, '#ff9a4a'); txt(left.toFixed(0) + ' s', q[0], q[1] - (16 + left * 0.8) * r, 12, '#ffb070', 'center'); n++; }
  }
  // overlay of a small drone's analogue video link (the picture itself, snow and lines: DroneLook in gfx.js)
  droneOSD(c, W, H, r) {
    const t = performance.now() / 1000, g = this.g, weak = 0.5 + 0.5 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
    // overlay: white block letters with a black edge, as such cameras draw them
    const cx = W / 2, m = 0.36 * H, w = 0.62 * H, put = (s, x, y, al) => { c.font = `700 ${12 * r}px "Share Tech Mono",Consolas,monospace`; c.textAlign = al; c.textBaseline = 'middle'; c.lineWidth = 3 * r; c.strokeStyle = '#000'; c.strokeText(s, x, y); c.fillStyle = '#fff'; c.fillText(s, x, y); };
    if (!this.drT || g.artyOf !== this.drP) { this.drT = t; this.drP = g.artyOf; } const s = Math.floor(t - this.drT), mm = String(Math.floor(s / 60)).padStart(2, '0'), ss = String(s % 60).padStart(2, '0'), bat = Math.max(10.6, 12.6 - (t - this.drT) / 600), H2 = cx - w, H3 = cx + w;
    put(`${bat.toFixed(1)}V`, H2, H / 2 - m + 16 * r, 'left'); put(`RSSI ${Math.round(92 - 12 * weak)}`, H2, H / 2 - m, 'left'); if (s % 2 === 0) { c.fillStyle = '#ff3b30'; c.beginPath(); c.arc(H3 - 74 * r, H / 2 - m, 4 * r, 0, 7); c.fill(); } put(`REC ${mm}:${ss}`, H3, H / 2 - m, 'right');
    put(`ALT ${Math.round(g.artyHs || g.artyH)}m`, H3, H / 2 + m, 'right');
  }
  gunnerSight(c, W, H, r, ready, relF) {
    const g = this.g, P = g.player, cx = W / 2, cy = H / 2;
    // gunner's primary sight in the style of an M1 GPS: a round eyepiece in a black housing (hard edge with a
    // narrow soft rim), an illuminated red reticle and the 4-digit laser range under it
    const R = Math.min(W * 0.5, H * 0.5) * 0.97;
    c.save();
    c.fillStyle = '#000'; c.beginPath(); c.rect(0, 0, W, H); c.arc(cx, cy, R, 0, Math.PI * 2, true); c.fill();
    const rim = c.createRadialGradient(cx, cy, R * 0.8, cx, cy, R);
    rim.addColorStop(0, 'rgba(0,0,0,0)'); rim.addColorStop(0.6, 'rgba(0,0,0,0.25)'); rim.addColorStop(1, 'rgba(0,0,0,0.95)');
    c.fillStyle = rim; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill();
    c.restore();
    const th = g.thermal, red = th ? '#ff5a3c' : '#ff2a1a', halo = 'rgba(0,0,0,.55)';
    const mil = g.pxPerMil * r, gap = Math.max(5 * r, mil * 1.5), inner = R * 0.42, outer = R * 0.9;
    const strokeAll = (draw) => { for (const [col, w] of [[halo, 1.6 * r], [red, 0]]) { c.strokeStyle = col; c.fillStyle = col; draw(w); } };
    const step = mil * 2 >= 6 * r ? 2 : 5;
    c.lineCap = 'butt';
    strokeAll(w => {
      // heavy posts left / right / bottom
      c.lineWidth = 3.5 * r + w; c.beginPath();
      c.moveTo(cx - outer, cy); c.lineTo(cx - inner, cy); c.moveTo(cx + inner, cy); c.lineTo(cx + outer, cy);
      c.moveTo(cx, cy + inner); c.lineTo(cx, cy + R * 0.56); c.stroke();
      // fine cross, broken around the aiming point, and a short stadia above
      c.lineWidth = 1.2 * r + w; c.beginPath();
      c.moveTo(cx - inner, cy); c.lineTo(cx - gap, cy); c.moveTo(cx + gap, cy); c.lineTo(cx + inner, cy);
      c.moveTo(cx, cy + gap); c.lineTo(cx, cy + inner); c.moveTo(cx, cy - gap); c.lineTo(cx, cy - gap - Math.max(10 * r, mil * 4));
      // lead ticks on the horizontal line (2 mil, long every 10)
      for (let m = step; m * mil < inner - 2 * r; m += step) for (const sg of [1, -1]) {
        const x = cx + sg * m * mil, h = (m % 10 ? 3 : 7) * r; if (Math.abs(x - cx) < gap) continue;
        c.moveTo(x, cy - h); c.lineTo(x, cy);
      }
      c.stroke();
      c.beginPath(); c.arc(cx, cy, 1.5 * r + w * 0.5, 0, 7); c.fill();
    });
    // bullet drop: range stadia under the aiming point for the round in the breech, measured from the range the
    // fire-control computer is set to. Aim mark "15" on a target 1500 m away when the gun is set for less
    const typ = P.loaded || P.loading || P.selAmmo, set = g.lasedRange || (typ === 'APFSDS' ? 1200 : 800);
    const B = g.ballistics, vmS = P && P.vMul ? P.vMul(typ) : 1, s0 = B.superelevation(typ, Math.min(3000, set), vmS);
    c.font = `600 ${10 * r}px "Barlow Condensed",monospace`; c.textBaseline = 'middle'; c.textAlign = 'left';
    let lastY = cy + gap + 4 * r;
    for (let k = 1; k <= (P.indirect ? 0 : 8); k++) { // (a lobbed round: the solver has the drop)
      const rr = Math.floor(set / 500) * 500 + k * 500; if (rr > 4000) break;
      const y = cy + (B.superelevation(typ, rr, vmS) - s0) * 1000 * mil; if (y < lastY + 11 * r) continue; if (y > cy + R * 0.54) break; lastY = y;
      const hw = (rr % 1000 ? 4 : 7) * r;
      strokeAll(w => { c.lineWidth = 1.4 * r + w; c.beginPath(); c.moveTo(cx - hw - 6 * r, y); c.lineTo(cx - 6 * r, y); c.stroke(); });
      c.fillStyle = halo; c.fillText(String(rr / 100), cx - hw - 6 * r - c.measureText(String(rr / 100)).width - 3 * r + 1, y + 1);
      c.fillStyle = red; c.fillText(String(rr / 100), cx - hw - 6 * r - c.measureText(String(rr / 100)).width - 3 * r, y);
    }
    // range readout: four digits under the reticle; no return = battlesight (dashes), set range shown small
    const yR = cy + R * 0.7;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${22 * r}px "Share Tech Mono","Barlow Condensed",monospace`;
    const rv = g.lasedRange, txt = rv ? String(rv).padStart(4, '0') : '----';
    c.fillStyle = halo; c.fillText(txt, cx + 1, yR + 1); c.fillStyle = red; c.fillText(txt, cx, yR);
    c.font = `600 ${11 * r}px "Barlow Condensed",monospace`;
    if (!rv) c.fillText('BS ' + set, cx, yR + 16 * r);
    // round + ready / reload on the left, magnification + channel on the right (inside the eyepiece)
    const lbl = P.M.mgun ? P.M.design.stats.g.short : P.M.noGun ? P.M.addRk.short : P.M.rocket && P.M.design ? P.M.design.stats.g.short : P.loaded ? AMMO[P.loaded].name : P.loading ? AMMO[P.loading].name : '---';
    const yD = cy + R * 0.3, xl = cx - R * 0.58, xr = cx + R * 0.58;
    c.font = `600 ${13 * r}px "Barlow Condensed",monospace`; c.textAlign = 'center';
    c.fillText(lbl, xl, yD);
    if (ready) { c.fillText('SIAP', xl, yD + 15 * r); }
    else {
      const left = Math.max(0, P.reloadT || 0), bw = 56 * r;
      c.fillText(P.loaded || P.loading ? left.toFixed(1) + ' s' : '', xl, yD + 15 * r);
      c.globalAlpha = 0.3; c.fillRect(xl - bw / 2, yD + 25 * r, bw, 2 * r); c.globalAlpha = 1; c.fillRect(xl - bw / 2, yD + 25 * r, bw * relF, 2 * r);
    }
    c.fillText(`${g.zoom.toFixed(0)}x ${th ? 'TIS' : 'DAY'}`, xr, yD);
    c.fillText(P.modules.turretDrive.hp > 30 && P.engineOn ? 'STAB' : 'STAB OFF', xr, yD + 15 * r);
    if (P.indirect && P.alive) { const w = P.artyWait(); if (w || P.ripple) { c.font = `700 ${15 * r}px "Barlow Condensed"`; c.fillText(P.ripple ? `SALVO · sisa ${P.rails}` : w, cx, cy - R * 0.45); } }
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    if (P.modules.barrel.hp <= 0 || P.modules.breech.hp <= 0) { c.textAlign = 'center'; c.font = `700 ${20 * r}px "Barlow Condensed"`; c.fillText('MERIAM TIDAK BERFUNGSI', cx, cy - R * 0.4); }
  }
  driverPanel(c, W, H, r) {
    const P = this.g.player;
    // periscope frame: three vision blocks
    c.fillStyle = '#121511';
    const top = H * 0.62;
    c.fillRect(0, 0, W, H * 0.12); c.fillRect(0, 0, W * 0.06, H); c.fillRect(W * 0.94, 0, W * 0.06, H);
    c.fillRect(W * 0.355, 0, W * 0.012, top); c.fillRect(W * 0.633, 0, W * 0.012, top);
    // dashboard
    const grd = c.createLinearGradient(0, top, 0, H); grd.addColorStop(0, '#2b3126'); grd.addColorStop(1, '#151913');
    c.fillStyle = grd; c.beginPath(); c.moveTo(0, top + 20 * r); c.quadraticCurveTo(W / 2, top - 30 * r, W, top + 20 * r); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.strokeStyle = '#3c4536'; c.lineWidth = 3 * r; c.stroke();
    const gauge = (x, y, rad, v, max, label, unit, red) => {
      c.fillStyle = '#0b0d0a'; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); c.strokeStyle = '#596452'; c.lineWidth = 2 * r; c.stroke();
      c.strokeStyle = '#c9d1c3'; c.lineWidth = 1.2 * r;
      for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5; c.beginPath(); c.moveTo(x + Math.cos(a) * rad * 0.82, y + Math.sin(a) * rad * 0.82); c.lineTo(x + Math.cos(a) * rad * 0.95, y + Math.sin(a) * rad * 0.95); c.stroke(); }
      if (red) { c.strokeStyle = '#d2412c'; c.lineWidth = 3 * r; c.beginPath(); c.arc(x, y, rad * 0.88, Math.PI * 0.75 + red * Math.PI * 1.5, Math.PI * 2.25); c.stroke(); }
      const a = Math.PI * 0.75 + Math.min(1, Math.max(0, v / max)) * Math.PI * 1.5;
      c.strokeStyle = '#ffb347'; c.lineWidth = 2.5 * r; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * rad * 0.78, y + Math.sin(a) * rad * 0.78); c.stroke();
      c.fillStyle = '#c9d1c3'; c.font = `600 ${11 * r}px Barlow Condensed`; c.textAlign = 'center'; c.fillText(label, x, y + rad * 0.45); c.font = `700 ${14 * r}px Barlow Condensed`; c.fillText(unit, x, y + rad * 0.75);
    };
    const gr = Math.min(W * 0.08, H * 0.13);
    gauge(W * 0.3, H * 0.84, gr, Math.abs(P.speedKmh()), 80, 'KM/J', Math.abs(P.speedKmh()).toFixed(0));
    gauge(W * 0.7, H * 0.84, gr, P.rpm * 3000, 3200, 'RPM', Math.round(P.rpm * 3000), 0.9);
    gauge(W * 0.14, H * 0.88, gr * 0.6, 100 - (P.fire ? 60 : 0) - (100 - P.modules.fuelL.hp) * 0.3, 100, 'BBM', '');
    gauge(W * 0.86, H * 0.88, gr * 0.6, P.engTorque, 8200, 'N·m', Math.round(P.engTorque / 100) / 10 + 'k');
    // gear indicator
    c.fillStyle = '#0b0d0a'; c.fillRect(W * 0.47, H * 0.74, W * 0.06, H * 0.08);
    c.fillStyle = '#7dff8a'; c.font = `700 ${26 * r}px "Barlow Condensed"`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText((P.gearNames || GEAR_NAMES)[P.gear], W / 2, H * 0.78);
    c.textBaseline = 'alphabetic';
    // warning lamps
    const lamps = [['MESIN', P.modules.engine.hp < 50], ['TRANS', P.modules.trans.hp < 50], ['TRACK', P.modules.trackL.hp <= 0 || P.modules.trackR.hp <= 0], ['API', !!P.fire], ['AIR', P.inWater > 0.8]];
    lamps.forEach(([t, on], i) => { const x = W * 0.42 + i * W * 0.04, y = H * 0.9; c.fillStyle = on ? '#ff4a2a' : '#2a1a16'; c.beginPath(); c.arc(x, y, 7 * r, 0, 7); c.fill(); c.fillStyle = '#9aa69c'; c.font = `600 ${9 * r}px Barlow Condensed`; c.fillText(t, x, y + 18 * r); });
    // T-bar steering yoke (rotates with steering input)
    c.save(); c.translate(W / 2, H * 1.02); c.rotate((P.input.steer || 0) * 0.5);
    c.fillStyle = '#20241d'; c.strokeStyle = '#4a5444'; c.lineWidth = 2 * r;
    c.beginPath(); c.roundRect(-W * 0.16, -H * 0.1, W * 0.32, H * 0.045, 10 * r); c.fill(); c.stroke();
    c.fillRect(-W * 0.012, -H * 0.06, W * 0.024, H * 0.1);
    c.fillStyle = '#383f33'; c.beginPath(); c.roundRect(-W * 0.17, -H * 0.115, W * 0.05, H * 0.075, 8 * r); c.roundRect(W * 0.12, -H * 0.115, W * 0.05, H * 0.075, 8 * r); c.fill();
    c.restore();
  }
  commanderFrame(c, W, H, r) {
    const P = this.g.player;
    c.strokeStyle = 'rgba(200,230,74,.8)'; c.lineWidth = 1.5 * r; c.font = `600 ${14 * r}px "Barlow Condensed"`; c.fillStyle = 'rgba(200,230,74,.9)'; c.textAlign = 'center';
    // compass tape
    const y = 40 * r, deg = ((180 - this.g.camYaw * 180 / Math.PI) % 360 + 360) % 360;
    for (let d = -60; d <= 60; d += 5) {
      const a = Math.round(deg / 5) * 5 + d, x = W / 2 + (a - deg) * 6 * r; const h = a % 30 === 0 ? 12 : 6;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h * r); c.stroke();
      if (a % 30 === 0) { const v = ((a % 360) + 360) % 360; c.fillText(v % 90 === 0 ? pick(DIRS.id, DIRS.en, DIRS.ru)[v] : String(v), x, y + 28 * r); }
    }
    c.beginPath(); c.moveTo(W / 2, y - 6 * r); c.lineTo(W / 2 - 5 * r, y - 14 * r); c.lineTo(W / 2 + 5 * r, y - 14 * r); c.fill();
    // corner brackets of the CITV
    const m = 0.08; c.lineWidth = 3 * r;
    for (const [x, yy, sx, sy] of [[W * m, H * m, 1, 1], [W * (1 - m), H * m, -1, 1], [W * m, H * (1 - m), 1, -1], [W * (1 - m), H * (1 - m), -1, -1]]) { c.beginPath(); c.moveTo(x, yy + sy * 40 * r); c.lineTo(x, yy); c.lineTo(x + sx * 40 * r, yy); c.stroke(); }
    c.textAlign = 'left'; c.fillText('CITV · KOMANDAN', W * m + 8 * r, H * (1 - m) - 10 * r);
    if (P.modules.commander.hp <= 0) { c.textAlign = 'center'; c.fillStyle = '#ff4a2a'; c.font = `700 ${22 * r}px Barlow Condensed`; c.fillText('KOMANDAN KO — pandangan terbatas', W / 2, H / 2 + 80 * r); }
  }
  loaderPanel(c, W, H, r, relF) {
    const P = this.g.player;
    const grd = c.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#1a1f18'); grd.addColorStop(1, '#0e110d');
    c.fillStyle = grd; c.fillRect(0, 0, W, H);
    // breech block on the left
    c.fillStyle = '#3a3f38'; c.fillRect(W * 0.08, H * 0.35, W * 0.28, H * 0.3); c.fillStyle = '#23271f'; c.beginPath(); c.arc(W * 0.22, H * 0.5, H * 0.09, 0, 7); c.fill();
    c.fillStyle = P.loaded ? '#c8a64a' : '#111'; c.beginPath(); c.arc(W * 0.22, H * 0.5, H * 0.06, 0, 7); c.fill();
    c.fillStyle = '#c9d1c3'; c.font = `700 ${18 * r}px Barlow Condensed`; c.textAlign = 'center';
    c.fillText(P.loaded ? 'SUNGSANG TERTUTUP · ' + AMMO[P.loaded].name : 'MEMUAT ' + (P.loading ? AMMO[P.loading].name : '—'), W * 0.22, H * 0.3);
    c.fillStyle = 'rgba(200,230,74,.25)'; c.fillRect(W * 0.08, H * 0.68, W * 0.28, 8 * r); c.fillStyle = '#c8e64a'; c.fillRect(W * 0.08, H * 0.68, W * 0.28 * relF, 8 * r);
    // ammo rack doors with rounds
    const cols = { APFSDS: '#c7c1b0', HEAT: '#4d5a3a', HE: '#7b8a3a', SMOKE: '#b8b8b8' };
    const x0 = W * 0.44, y0 = H * 0.18, cw = W * 0.5, ch = H * 0.62;
    c.fillStyle = '#2b3028'; c.fillRect(x0, y0, cw, ch); c.strokeStyle = '#4b5446'; c.lineWidth = 3 * r; c.strokeRect(x0, y0, cw, ch);
    let i = 0; const per = 10, cell = cw / per;
    for (const k of AMMO_ORDER) for (let n = 0; n < P.ammo[k]; n++, i++) {
      const cx = x0 + (i % per + 0.5) * cell, cy = y0 + (Math.floor(i / per) + 0.5) * cell;
      if (cy > y0 + ch) break;
      c.fillStyle = cols[k]; c.beginPath(); c.arc(cx, cy, cell * 0.36, 0, 7); c.fill();
      c.fillStyle = '#111'; c.beginPath(); c.arc(cx, cy, cell * 0.12, 0, 7); c.fill();
    }
    c.fillStyle = '#c9d1c3'; c.font = `600 ${14 * r}px Barlow Condensed`; c.textAlign = 'left';
    AMMO_ORDER.forEach((k, j) => { c.fillStyle = cols[k]; c.fillRect(x0 + j * cw / 4, y0 + ch + 14 * r, 12 * r, 12 * r); c.fillStyle = '#c9d1c3'; c.fillText(`${AMMO[k].name} ${P.ammo[k]}`, x0 + j * cw / 4 + 18 * r, y0 + ch + 25 * r); });
    if (P.modules.ammoRack.hp <= 0) { c.fillStyle = '#ff4a2a'; c.font = `700 ${20 * r}px Barlow Condensed`; c.fillText('RAK BUSTLE HANCUR — memakai rak lambung', x0, y0 - 12 * r); }
    if (loadFactor(P) > 1.5) { c.fillStyle = '#ff4a2a'; c.font = `700 ${20 * r}px Barlow Condensed`; c.fillText('PENGISI TIDAK ADA — isi ulang lambat', W * 0.08, H * 0.82); }
  }
}
