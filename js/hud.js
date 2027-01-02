// HUD: gunner primary sight, driver / commander / loader interior instrument panels,
// module damage diagram, minimap, status readouts and hit reports.
import { drawGroups } from './dmgtag.js';
import { readyX } from './xguns.js';
import { drawMis } from './misview.js';
import { setIcon } from './icons.js';
import { reliefIn, loadFactor } from './relief.js';
import { cmdOut, CMD_NEAR } from './hatch.js';
import { pick, t as tr } from './i18n.js';
import { TankIcon, drawSprite } from './tankicon.js';
import * as THREE from 'three';
import { MG_WAIT, ARTY_SIG, rocketSig, GEAR_NAMES, AMMO, AMMO_ORDER, REPAIR_TIME, MED_TIME } from './tank.js';
import { SURF, N, HALF, CELL, WORLD, OPEN, AREAS, DECKS } from './terrain.js';
import { S as CFG_S } from './config.js';
import { kindOf, kindsFor } from './shells.js';
import { insets, uiScale } from './input.js';
import { device } from './device.js';
import { freeSquare, takenNow } from './mapspot.js';
import { COOL } from './support.js';
import { KAM_CD, KAM_N, RADAR_CD, RADAR_T, dronesLeft, drawContacts, drawDrone } from './kamikaze.js';
import { drawFlak } from './flak.js';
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
    if (document.fonts && document.fonts.load) for (const w of [600, 700]) document.fonts.load(`${w} 20px "Saira Condensed"`).catch(() => {}); // (canvases do not wait for a font)
    this.msgT = 0; this.resize(); addEventListener('resize', () => this.resize());
    this.statT = 0;
    // shell selector: tap = choose next shell, tap the chosen one again = reload with it
    const box = document.getElementById('shells'); this.shellEls = {};
    for (const k of AMMO_ORDER) {
      const b = document.createElement('button'); b.className = 'shell';
      b.innerHTML = '<img alt=""><span><b></b><small></small></span><i></i>'; if (k === 'SMOKE') b.classList.add('smk');
      // a tap chooses the group, holding it shows the kinds of rounds for it
      let T = 0, held = false; const off = () => { clearTimeout(T); T = 0; };
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); held = false; off(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } T = setTimeout(() => { T = 0; held = this.kindMenu(k); if (!held) { this.g.selectShell(k); held = true; } }, 380); });
      b.addEventListener('pointerup', e => { e.preventDefault(); const on = T; off(); if (on && !held) { this.kindMenu(null); this.g.selectShell(k); } }); b.addEventListener('pointercancel', off);
      box.appendChild(b); this.shellEls[k] = b;
      b.querySelector('b').textContent = { APFSDS: 'AP', HEAT: 'HEAT', HE: 'HE', SMOKE: 'ASAP' }[k];
    }
    const ext = document.getElementById('btnExt');
    ext.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.g.input.press('ext'); });
    document.getElementById('btnRep').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.g.input.press('repair'); });
    document.getElementById('btnMed').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.g.input.press('med'); });
    document.getElementById('btnFuel').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.g.input.press('fuel'); });
    this.drawSound();
  }
  drawSound() { const b = document.getElementById('sndBtn'); if (!b) return; setIcon(b, CFG_S.mute ? 'muted' : 'sound', 'Suara'); b.classList.toggle('on', !!CFG_S.mute); }
  // the picture of a round: long and slim for the modern sub-calibre ones
  // the kinds of rounds of a group, over its button; false = this gun has only one
  kindMenu(k) {
    const old = this.kindEl; if (old) { old.remove(); this.kindEl = null; clearTimeout(this.kindT); } const P = this.g.player; if (!k || !P || !P.alive) return false; const L = kindsFor(P.M, k); if (L.length < 2) return false;
    const now = (P.kinds && P.kinds[k]) || '', el = this.kindEl = document.createElement('div'); el.id = 'kindMenu';
    for (const q of L) { const b = document.createElement('button'); b.className = q.id === now ? 'on' : ''; b.innerHTML = `<b>${q.s}</b><small>${q.d}</small>`; const go = e => { e.preventDefault(); e.stopPropagation(); this.kindMenu(null); this.g.pickKind(k, q.id); }; b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('click', go); el.appendChild(b); }
    (document.getElementById('bottomBar').closest('#hud') ? document.body : document.getElementById('bottomBar').parentElement).appendChild(el); this.kindT = setTimeout(() => this.kindMenu(null), 9000); return true;
  }
  shellPic(k) { const P = this.g.player; return 'assets/ui/hud/' + (k === 'APFSDS' ? 1650 * P.vMul(k) > 1300 ? 'apcr' : 'ap' : k === 'HEAT' ? 'heat' : 'he') + '.webp'; }
  drawShells() {
    const g = this.g, P = g.player, B = g.input.btnEls || {}, V = g.view, sup = g.support, hw = !!P.M.howitzer, arty = V === 'arty';
    const show = (k, on) => { const e = B[k], v = on ? '' : 'hidden'; if (e && e._v !== v) e.style.visibility = e._v = v; }, on = (k, f, c = 'on') => { if (B[k]) B[k].classList.toggle(c, !!f); };
    const n = (k, v) => { const e = B[k], q = String(v); if (e && e._n !== q) e.dataset.n = e._n = q; }, bar = (e, f) => { const q = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; if (e && e._cd !== q) e.style.setProperty('--cd', e._cd = q); };
    const cool = (e, k, icon, name, text, left = sup.cd[k] || 0, all = COOL[k]) => { if (!e) return; if (icon) setIcon(e, icon, name, left > 0 ? Math.ceil(left) + ' dtk' : text); bar(e, left / all); };
    // round buttons
    show('mg', !hw && !P.M.mgun && !P.M.mis && !P.M.bare); n('mg', P.mgAmmo); on('mg', P.mgHeat > 0.7 || P.mgOver, 'hot'); cool(B.mg, 'mg', 'mg2', 'MG', 'Senapan', P.mgWait(), MG_WAIT);
    show('smk', P.M.smokeL && !arty); if (P.M.smokeL) { cool(B.smk, 'smk', 'cloud', 'ASAP', 'Asap', P.smkN > 0 ? P.smkCd : 0, 20); n('smk', P.smkN); }
    show('rkt', (P.ln || P.g2 || P.xg) && !arty);
    if (P.xg && !P.g2 && !P.ln) { const q = readyX(P), w = P.xg.filter(s => !s.loaded).map(s => s.reloadT), l = q || !w.length ? 0 : Math.max(0, Math.min(...w)); cool(B.rkt, 'rkt', 'gun2', 'MERIAM TAMBAHAN', q + '/' + P.xg.length, l, l ? P.xg.find(s => !s.loaded && s.reloadT === l)?.dur || 1 : 1); n('rkt', P.xg.reduce((a, s) => a + s.ammo.APFSDS + s.ammo.HE + (s.loaded ? 1 : 0), 0)); on('rkt', q > 0); }
    if (P.g2) { const q = P.g2, k = q.loaded || q.loading; cool(B.rkt, 'rkt', 'gun2', P.M.gun2.name.toUpperCase(), (k === 'HE' ? 'HE ' : 'AP ') + '75', q.loaded ? 0 : Math.max(0, q.reloadT), q.dur || 1); n('rkt', q.ammo.APFSDS + q.ammo.HE + (q.loaded ? 1 : 0)); on('rkt', q.loaded && q.laid && P.modules.gun2.hp > 0); } else if (P.ln) { setIcon(B.rkt, P.ln.on ? 'stop' : 'rocket', P.ln.on ? 'STOP' : 'ROKET', P.ln.on ? 'Stop' : 'Roket'); n('rkt', P.ln.n + '+' + P.ln.res); on('rkt', P.ln.on); }
    show('sight', hw); if (hw) setIcon(B.sight, arty ? 'back' : 'arty', arty ? 'KEMBALI' : 'BIDIK DARI ATAS', arty ? 'Kembali' : 'Bidik peta');
    setIcon(B.zoom, 'zoom', 'ZOOM', V === 'gunner' ? `Zoom ${g.zoom.toFixed(0)}×` : 'Zoom'); on('zoom', V === 'gunner'); show('unzoom', V === 'gunner' || V === 'commander'); show('lock', !arty && !P.M.noGun); on('lock', sup.lock);
    for (const [k, ic, nm, tx] of [['art', 'strike', 'ARTILERI', 'Artileri'], ['air', 'plane', 'SERANGAN UDARA', 'Udara']]) { const l = sup.left(k); cool(B[k], k, ic, nm, l === 0 ? 'Habis' : tx, l === 0 ? 0 : sup.cd[k] || 0); n(k, l === null ? '' : l); on(k, l === 0, 'off'); } cool(B.drone, 'drone', 'quad', 'DRONE PENGINTAI', 'Drone'); on('drone', sup.scoutT > 0);
    const team = !(g.terrain && g.terrain.zone); for (const k of ['chat', 'mark', 'help', 'art', 'air', 'drone']) show(k, team); cool(B.help, 'help', 'flag', 'MINTA BANTUAN', 'Bantuan');
    // driving and the row at the top
    cool(B.nitro, 'nitro', 'nitro', 'NITRO', 'Nitro'); on('nitro', P.nitroT > 0); on('hullLock', sup.hullLock); on('cruise1', sup.cruise === 1); on('cruise2', sup.cruise === 2);
    show('look', !arty && !P.M.noGun); on('look', g.look); on('engine', !P.engineOn, 'off'); // (a vehicle that only has rockets: they always go with the camera)
    show('cam', hw); if (hw) { if (arty) { if (CFG_S.artyCam === 'drone') setIcon(B.cam, 'ir', 'KAMERA INFRARED'); else setIcon(B.cam, 'drone', 'KAMERA DRONE'); } else if (V === 'gunner') setIcon(B.cam, 'arty', 'ARTILERI'); else setIcon(B.cam, 'sight', 'BIDIK DEKAT'); } // (shows the picture it changes to)
    show('spade', (P.spade || P.sp) && P.alive); if (P.spade || P.sp) { if (P.down) setIcon(B.spade, 'spadeUp', P.sp ? 'KEMAS MERIAM' : 'NAIKKAN KAKI PENAHAN'); else setIcon(B.spade, 'spadeDn', P.sp ? 'PASANG MERIAM' : 'TURUNKAN KAKI PENAHAN'); on('spade', P.down); }
    if (P.M.mis) { show('cam', false); setIcon(B.mcam, 'cam', 'KAMERA RUDAL'); on('mcam', CFG_S.misCam !== false); } show('mcam', P.M.mis && P.alive);
    document.body.classList.toggle('kamride', !!(g.kd && g.kd.ride)); // (flying a drone: only its own buttons are left on the screen)
    const K = P.post, fly = !!(g.kd && g.kd.p.alive); show('radar', K && P.alive); show('kam', K && P.alive);
    if (K) { const on1 = K.radT > 0; cool(B.radar, 'radar', 'radar', 'RADAR', on1 ? Math.ceil(K.radT) + ' dtk' : 'Radar', on1 ? 0 : K.radCd, RADAR_CD); on('radar', on1); const n1 = dronesLeft(P); cool(B.kam, 'kam', fly && g.kd.ride ? 'back' : 'kam', 'DRONE KAMIKAZE', fly ? g.kd.ride ? 'Kembali' : 'Lihat' : 'Kamikaze', fly || !n1 ? 0 : K.kamCd, KAM_CD); n('kam', n1); on('kam', fly); if (fly) { show('mcam', true); setIcon(B.mcam, 'cam', 'KAMERA DRONE'); on('mcam', CFG_S.kamCam === 'nose'); } }
    show('lift', P.lw && P.alive); if (P.lw) { if (P.lw.up) setIcon(B.lift, 'liftDn', 'TURUNKAN RODA TENGAH'); else setIcon(B.lift, 'liftUp', 'NAIKKAN RODA TENGAH'); on('lift', !P.lw.up); }
    show('cmd', P.lid && P.alive); if (P.cmdIn) setIcon(B.cmd, 'cmdOut', 'KOMANDAN KELUAR'); else setIcon(B.cmd, 'cmdIn', 'KOMANDAN MASUK'); on('cmd', !P.cmdIn);
    // the two triggers: the round in the breech, the time until the next one
    const mgun = !!P.M.mgun, mgW = mgun ? P.mgWait() : 0, ready = mgun ? P.mgAmmo > 0 && P.alive && !mgW : !!P.loaded && P.canFire(), left = mgun || P.loaded ? 0 : Math.max(0, P.reloadT || 0), pic = this.shellPic(P.loaded || P.loading || P.selAmmo), f = mgun ? 1 - Math.min(1, P.mgHeat) : P.loaded ? 1 : left > 0 ? 1 - left / P.reloadDuration() : 0;
    for (const k of ['fire', 'fire2']) { const e = B[k]; if (!e) continue; const q = e._q || (e._q = { img: e.querySelector('img'), b: e.querySelector('b'), rl: e.querySelector('.rl') });
      show(k, !(P.M.noGun && !mgun && !P.ln && !P.xg)); e.classList.toggle('rdy', ready); e.classList.toggle('hot', mgun && (P.mgHeat > 0.7 || mgW > 0)); e.classList.toggle('mgm', mgun); if (q.src !== pic) q.img.src = q.src = pic; const t = mgW > 0 ? mgW.toFixed(1) : mgun ? String(P.M.rap ? Math.floor(P.mgAmmo / P.M.rap.use) : P.mgAmmo) : left > 0 ? left.toFixed(1) : ''; if (q.t !== t) q.b.textContent = q.t = t; const d = Math.round(f * 100) + ' 200'; if (q.d !== d) q.rl.setAttribute('stroke-dasharray', q.d = d); }
    // the rounds
    for (const k of AMMO_ORDER) {
      const b = this.shellEls[k]; if (P.M.noGun) { b.style.display = 'none'; continue; } b.style.display = P.M.mis && k !== 'HEAT' || hw && k !== 'HE' && (k !== 'SMOKE' || P.M.rocket) ? 'none' : '';
      const q = b._q || (b._q = { img: b.querySelector('img'), b: b.querySelector('b'), s: b.querySelector('small'), i: b.querySelector('i') }), src = this.shellPic(k); if (q.src !== src) q.img.src = q.src = src;
      b.classList.toggle('sel', P.selAmmo === k);
      b.classList.toggle('loaded', P.loaded === k);
      const hk = P.hullAmmo ? P.hullAmmo[k] || 0 : 0;
      b.classList.toggle('empty', P.ammo[k] <= 0 && hk <= 0 && P.loaded !== k && P.loading !== k && !P.rails);
      const c = P.M.rocket ? P.rails + '+' + P.ammo[k] : P.ammo[k] + (P.loaded === k || P.loading === k ? '+1' : ''); if (q.c !== c) { q.s.textContent = q.c = c; q.s.classList.toggle('lg', c.length > 3); }
      const kq = P.kinds && kindOf(k, P.kinds[k]), nm = (kq ? kq.s : { APFSDS: 'AP', HEAT: 'HEAT', HE: P.M.rocket ? 'Roket' : 'HE', SMOKE: 'Asap' }[P.M.mis ? 0 : k] || 'Rudal') + (hk ? ' ·' + hk : ''); if (q.n !== nm) { q.b.textContent = q.n = nm; q.b.classList.toggle('lg', nm.length > 7); } // ·n = rounds in the hull rack
      const w = P.loading === k && P.reloadT > 0 ? Math.round((1 - P.reloadT / P.reloadDuration()) * 100) + '%' : '0'; if (q.w !== w) q.i.style.width = q.w = w;
    }
    // tools: the dark curtain is what is still to be done
    const D = this._d || (this._d = Object.fromEntries(['extN', 'btnExt', 'repN', 'btnRep', 'medN', 'btnMed', 'btnFuel'].map(k => [k, document.getElementById(k)]))), M = P.modules;
    const put = (k, v) => { if (D[k]._t !== v) D[k].textContent = D[k]._t = v; }; put('extN', P.extinguishers); put('repN', P.repairKits); put('medN', P.medkits);
    D.btnExt.classList.toggle('alert', !!P.fire); D.btnExt.classList.toggle('none', !P.extinguishers);
    D.btnRep.classList.toggle('none', !P.repairKits && !(P.repairing > 0)); bar(D.btnRep, P.repairing > 0 ? P.repairing / REPAIR_TIME : 0);
    D.btnRep.classList.toggle('alert', P.repairKits > 0 && !(P.repairing > 0) && P.alive && (M.trackL.hp <= 0 || M.trackR.hp <= 0 || M.engine.hp <= 0 || M.barrel.hp <= 0 || M.breech.hp <= 0));
    D.btnMed.classList.toggle('none', !P.medkits && !(P.healing > 0)); bar(D.btnMed, P.healing > 0 ? P.healing / MED_TIME : 0); D.btnMed.classList.toggle('alert', P.medkits > 0 && P.alive && !(P.healing > 0) && P.needsMed());
    const fc = sup.cd.fuel || 0, fs = D.btnFuel._s || (D.btnFuel._s = D.btnFuel.querySelector('span')), ft = fc > 0 ? Math.ceil(fc) + ' dtk' : 'Bensin'; bar(D.btnFuel, fc / COOL.fuel); if (fs._t !== ft) fs.textContent = fs._t = ft; D.btnFuel.classList.toggle('on', P.fuelT > 0);
  }
  // pictures really drawn a second, twice a second
  drawFps() {
    const e = this.fpsEl || (this.fpsEl = document.getElementById('fpsHud')), on = !!CFG_S.showFps; if (!e) return; if (this._fpsOn !== on) { this._fpsOn = on; e.classList.toggle('hidden', !on); this.fpsN = 0; this.fpsT = 0; } if (!on) return;
    const now = performance.now(); if (!this.fpsT) { this.fpsT = now; this.fpsN = 0; return; } this.fpsN++; const d = now - this.fpsT; if (d < 500) return; const f = Math.round(this.fpsN * 1000 / d); this.fpsT = now; this.fpsN = 0;
    const t = f + ' FPS'; if (this._fpsS !== t) { this._fpsS = e.textContent = t; e.className = f >= 45 ? '' : f >= 26 ? 'mid' : 'low'; }
  }
  // a weak GPU without post-processing: the sight's canvas covers the whole screen and is sent to the GPU anew for every picture
  light() { return !CFG_S.gfx.post && device().cls === 0; }
  resize() {
    const r = Math.min(this.light() ? 1.5 : 2, devicePixelRatio || 1);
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
    this.drawSight(); this.drawFps();
    this.statT -= dt;
    if (this.statT <= 0) { this.statT = 0.1; this.drawStatus(); }
    // the map and the compass: every frame for smooth movement; when the phone draws fewer than 28 pictures a second, by turns
    const light = this.light(), slow = light || (g.dtLast || 0) > 1 / 28; if (light !== this._light) { this._light = light; this.resize(); } this.turnN = slow ? !this.turnN : undefined; this.mapDt = (this.mapDt || 0) + dt;
    if (!slow || this.turnN) { this.drawMinimap(this.mapDt); this.mapDt = 0; } if (!slow || !this.turnN) this.drawCompass(); if (!light || !this.turnN) this.drawDamage(); // (the tank's picture: its turret turns smoothly)
    this.crack.style.opacity = g.view === 'gunner' && P.modules.optics.hp <= 0 ? 1 : 0;
  }
  drawStatus() {
    const P = this.g.player, M = P.modules, hud = this.hudEl || (this.hudEl = document.getElementById('hud')); if (hud.dataset.v !== this.g.view) hud.dataset.v = this.g.view;
    const sp = Math.abs(P.speedKmh()), num = v => v.toLocaleString(pick('id-ID', 'en-GB', 'ru-RU')), cond = P.condition();
    const eng = P.engineOn ? `${Math.round(P.rpm * 3000)} rpm` : P.startT > 0 ? 'menyalakan…' : '<span class="bad">MESIN MATI</span>';
    // condition, the four groups of parts, speed, gear and engine speed, torque; what else is wrong comes last
    const low = (...k) => Math.min(100, ...k.filter(q => M[q]).map(q => M[q].hp)), mod = (l, h) => `<i class="${h <= 0 ? 'x' : h < 70 ? 'd' : ''}">${l}</i>`, crew = P.crewIds ? P.crewIds() : [];
    const rel = reliefIn(P), warn = [], add = (id, lbl) => { const m = M[id]; if (m && m.hp < 50) warn.push(`<span class="${m.hp <= 0 ? 'bad' : 'warn'}">${lbl}</span>`); };
    if (P.fire) warn.push('<span class="bad">API</span>'); if (P.drowned) warn.push('<span class="bad">AIR</span>'); if (P.waterT !== undefined && P.waterT < 20 && P.inWater > 1.2 && !P.drowned) warn.push(`<span class="bad">TENGGELAM ${Math.ceil(P.waterT)} s</span>`);
    if (rel) warn.push(`<span class="warn">KRU ${rel} dtk</span>`); add('trans', 'TRANSMISI'); add('turretDrive', 'TURRET'); add('optics', 'OPTIK');
    // short: speed and gear, and a warning only when something is wrong (the tank picture beside it shows the damage by colour)
    const full = CFG_S.hudInfo === 'full'; if (this._teleF !== full) { this._teleF = full; this.tele.classList.toggle('mini', !full); }
    const html = !full ? `<div class="ln sp"><b>${sp.toFixed(0)}</b><small>km/jam</small></div><div class="dim"><span>Gigi ${(P.gearNames || GEAR_NAMES)[P.gear]}${P.manual ? ' M' : ''}</span></div>` +
      (P.engineOn ? '' : `<div class="ln">${P.startT > 0 ? '<span class="dim">menyalakan…</span>' : '<span class="bad">MESIN MATI</span>'}</div>`) + (warn.length ? `<div class="ln">${warn.slice(0, 2).join(' ')}</div>` : '') : `<div class="ln"><b>${cond}</b><small>% kondisi</small></div><div class="cb${cond < 40 ? ' x' : cond < 75 ? ' d' : ''}"><i style="width:${cond}%"></i></div>` +
      `<div class="mods">${mod('Meriam', low('barrel', 'breech'))}${mod('Mesin', low('engine'))}${mod('Rantai', low('trackL', 'trackR'))}${mod('Awak', low(...crew))}</div>` +
      `<div class="ln sp"><b>${sp.toFixed(0)}</b><small>km/jam</small></div><div class="dim"><span>Gigi ${(P.gearNames || GEAR_NAMES)[P.gear]}${P.manual ? ' M' : ''}</span> · <span>${eng}</span></div>` +
      `<div class="ln">${warn.slice(0, 2).join(' ') || `<span class="dim" title="Torsi mesin">${P.engineOn ? num(Math.round(P.engTorque)) + ' N·m' : '—'}</span>`}</div>`;
    if (html !== this._tele) { this._tele = html; this.tele.innerHTML = html; }
    this.drawShells();
  }
  // kill feed (beside the map): '<killer> menghancurkan <victim>' lines and messages that fade after a few seconds
  feed(html) {
    const el = this.feedEl || (this.feedEl = document.getElementById('feed')); if (!el) return;
    const d = document.createElement('div'); d.innerHTML = html; el.appendChild(d);
    while (el.children.length > 4) el.removeChild(el.firstChild);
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
    const W = 232, H = 336, R = 114, cy = H - R - 2; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); // (a tall picture: the gun points up)
    c.save(); c.translate(W / 2, cy);
    // turret-up view: the turret always points up, the hull turns under it (camera cone relative to the turret)
    c.save(); c.rotate(-cam); const gr = c.createRadialGradient(0, 0, 10, 0, 0, R); gr.addColorStop(0, 'rgba(255,255,255,.26)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R - 3, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42); c.closePath(); c.fill(); c.restore();
    if (!this.icon || this.icon.t !== P) this.icon = new TankIcon(P, R, cy); const I = this.icon; // the tank's own shape, from its 3D model
    const k = I.k, X = x => -x * k, Z = z => -z * k; // model x (left side +) -> canvas left, z forward -> up
    const col = (m, a = 1) => m.hp <= 0 ? `rgba(224,64,42,${a})` : m.hp < 50 ? `rgba(240,160,48,${a})` : `rgba(196,203,184,${a})`;
    const tzp = Z(P.M.turretPivot.z);
    c.save(); c.rotate(P.turretYaw); c.translate(0, -tzp); // hull rotated about the turret ring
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
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 22px "Saira Condensed","Barlow Condensed",sans-serif';
    if (!(P.modules.turretDrive.hp > 30 && P.engineOn)) { c.fillStyle = '#ff6a4a'; c.fillText('STAB', W / 2 - 30, -cy + 16); } if (P.fire) { c.fillStyle = '#ff6a1d'; c.fillText('API!', -W / 2 + 26, -cy + 16); }
    if (!P.alive) { c.fillStyle = '#e0402a'; c.font = '700 34px "Saira Condensed","Barlow Condensed",sans-serif'; c.fillText('HANCUR', 0, 0); }
    c.restore();
  }
  wideMap(on) {
    const c = this.mm.canvas, st = c.style, KEYS = ['left', 'top', 'right', 'bottom', 'transform', 'scale', 'width', 'height', 'zIndex']; if (!!on === !!this.mmWide) return;
    this.mmWide = on; c.width = c.height = on ? 472 : 344; this.wideT = 0; this.wideAt = null; document.body.classList.toggle('mapwide', !!on);
    if (on) { this.wideWas = KEYS.map(k => st[k]); this.placeWide(0); } else KEYS.forEach((k, i) => { st[k] = this.wideWas[i]; });
  }
  // the opened map covers no button: it takes the largest free place, and looks again twice a second (buttons come and go)
  placeWide(dt) {
    if ((this.wideT -= dt) > 0) return; this.wideT = 0.5; if (document.body.classList.contains('hudedit')) { this.wideMap(false); return; }
    const W = innerWidth, H = innerHeight, u = uiScale(), [l, t, r, b] = insets().map(v => v + 10 * u), small = 172 * u, max = Math.min(H * 0.62, 300 * Math.max(1, u));
    const q = this.wideAt = freeSquare(W, H, takenNow(this.g.input.btnEls, W, H, u), max, small, [l, t, r, b], this.wideAt) || { x: W - r - small, y: t, s: small }, o = this.mm.canvas.offsetParent, p = o ? o.getBoundingClientRect() : { left: 0, top: 0 };
    Object.assign(this.mm.canvas.style, { left: q.x - p.left + 'px', top: q.y - p.top + 'px', right: 'auto', bottom: 'auto', transform: 'none', scale: '1', width: q.s + 'px', height: q.s + 'px', zIndex: 30 });
  }
  // the whole map, north up: place names, tanks (as on the minimap) and the artillery's aim point
  drawWideMap(c, P) {
    const S = 472, k = S / WORLD, at = (x, z) => [(x + HALF) * k, (z + HALF) * k]; if (this.mmYaw !== undefined) this.mmYaw = this.g.camYaw; else this.mmYaw = 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.globalAlpha = 0.95; c.imageSmoothingEnabled = true; c.drawImage(this.mapImg, 0, 0, S, S); c.globalAlpha = 1;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 19px "Saira Condensed","Barlow Condensed",sans-serif'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.7)'; c.fillStyle = '#fff';
    { const u = S / 8; c.save(); c.strokeStyle = 'rgba(233,236,226,.2)'; c.lineWidth = 1; c.beginPath(); for (let i = 1; i < 8; i++) { c.moveTo(i * u, 0); c.lineTo(i * u, S); c.moveTo(0, i * u); c.lineTo(S, i * u); } c.stroke(); c.fillStyle = 'rgba(233,236,226,.85)'; c.font = '600 15px "Saira Condensed","Barlow Condensed",sans-serif'; c.textAlign = 'left'; for (let i = 0; i < 8; i++) { c.fillText(i ? String(i + 1) : 'A1', i * u + 4, 11); if (i) c.fillText('ABCDEFGH'[i], 4, i * u + 11); } c.restore(); }
    for (const a of AREAS) { const [x, y] = at(a.x, a.z), w = c.measureText(a.name).width / 2 + 5, X = Math.max(w, Math.min(S - w, x)), Y = y - a.r * k - 6; c.strokeText(a.name, X, Y); c.fillText(a.name, X, Y); }
    for (const t of this.g.tanks) { if (t === P || (t.team !== P.team && this.unseen(t))) continue; const [x, y] = at(t.root.position.x, t.root.position.z); this.mapTank(c, t, P, x, y, 0, 1); }
    for (const m of this.mapMarks()) { const [x, y] = at(m.x, m.z); this.mapMark(c, m, x, y, k, 0); }
    if (this.g.base) { const [x, y] = at(this.g.base.x, this.g.base.z); c.save(); c.translate(x, y); this.baseMark(c, 12); c.restore(); }
    const [px, py] = at(P.root.position.x, P.root.position.z);
    if (this.g.view === 'arty' && this.g.artyT) { const [x, y] = at(this.g.artyT.x, this.g.artyT.z); c.strokeStyle = '#ffb040'; c.lineWidth = 2.5; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(x, y, 8, 0, 7); c.moveTo(x - 13, y); c.lineTo(x + 13, y); c.moveTo(x, y - 13); c.lineTo(x, y + 13); c.stroke(); }
    c.save(); c.translate(px, py); c.rotate(Math.PI - P.yaw); c.fillStyle = '#d9f26a'; c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  unseen(t) { return !this.g.support.sees(t) && (!this.g.spotted.has(t) || CFG_REAL()); } // realistic: enemies never on the map, only the commander's calls (and what the drone sees)
  mapTank(c, t, P, x, y, rot, k) { // allies: blue bars, enemies: red diamonds
    const own = t.team === P.team; c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = !t.alive ? '#55584f' : own ? '#7fb4db' : '#e0583a'; c.strokeStyle = '#0b0d0a'; c.lineWidth = 2; c.beginPath();
    if (own) c.rect(-7 * k, -5 * k, 14 * k, 10 * k); else { c.moveTo(0, -8 * k); c.lineTo(8 * k, 0); c.lineTo(0, 8 * k); c.lineTo(-8 * k, 0); c.closePath(); } c.fill(); c.stroke(); c.restore();
  }
  mapMarks() { const q = this.g.support; return [...q.marks.filter(m => m.k !== 'help' || m.by !== this.g.player), ...q.jobs.filter(j => j.zone)]; }
  mapMark(c, m, x, y, k, rot) { c.save(); c.translate(x, y); c.rotate(rot); c.lineWidth = 3; c.strokeStyle = m.zone ? '#ff7a3a' : m.k === 'help' ? '#7fb4db' : '#f2b84b'; c.beginPath(); c.arc(0, 0, m.zone ? Math.max(7, m.r * k) : 11, 0, 7); c.stroke(); if (!m.zone) { c.fillStyle = c.strokeStyle; c.font = '700 20px "Saira Condensed","Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.k === 'help' ? '!' : '•', 0, 1); } c.restore(); }
  baseMark(c, s) { // a green tag with an ammunition box on it
    c.fillStyle = '#1f7a45'; c.strokeStyle = '#d8ffe6'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, s, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#fff'; for (const q of [-1, 0, 1]) { const x = q * s * 0.42, w = s * 0.13; c.beginPath(); c.moveTo(x - w, s * 0.45); c.lineTo(x - w, -s * 0.15); c.lineTo(x, -s * 0.55); c.lineTo(x + w, -s * 0.15); c.lineTo(x + w, s * 0.45); c.fill(); }
  }
  drawMinimap(dt = 0) {
    const c = this.mm, P = this.g.player; if (!this.mapImg) return;
    const onTest = !!(this.g.terrain && this.g.terrain.zone); if (this._mmTest !== onTest) { this._mmTest = onTest; c.canvas.style.visibility = onTest ? 'hidden' : ''; }
    if (onTest) return; // the test maps are not on the main map
    if (this.mmWide) { this.placeWide(dt); if (this.mmWide) { this.drawWideMap(c, P); return; } }
    const S = 344, H = S / 2, scale = S / 700; // 700 m across
    // smooth heading: follow the camera yaw with a short critically-damped lag so rotation never jumps
    const yawT = this.g.camYaw; if (this.mmYaw === undefined) this.mmYaw = yawT;
    let dy = yawT - this.mmYaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    this.mmYaw += dy * Math.min(1, dt * 14);
    const yaw = this.mmYaw;
    c.save(); c.clearRect(0, 0, S, S); c.beginPath(); c.rect(0, 0, S, S); c.clip();
    c.translate(H, H); c.rotate(yaw + Math.PI);
    const px = (P.root.position.x + HALF) / CELL, pz = (P.root.position.z + HALF) / CELL, k = scale * CELL; // render position (sub-metre, interpolated)
    c.globalAlpha = 0.85; c.imageSmoothingEnabled = true; c.drawImage(this.mapImg, -px * k, -pz * k, N * k, N * k); c.globalAlpha = 1;
    { const L = 100 * scale, ox = -(((P.root.position.x + HALF) % 100) + 100) % 100 * scale, oz = -(((P.root.position.z + HALF) % 100) + 100) % 100 * scale; c.strokeStyle = 'rgba(233,236,226,.2)'; c.lineWidth = 1.5; c.beginPath(); for (let i = -5; i <= 6; i++) { c.moveTo(ox + i * L, -S); c.lineTo(ox + i * L, S); c.moveTo(-S, oz + i * L); c.lineTo(S, oz + i * L); } c.stroke(); } // squares of 100 m
    if (this.g.base) { // the base (ammunition): its circle, or a mark on the edge when it is off the map
      let x = (this.g.base.x - P.root.position.x) * scale, z = (this.g.base.z - P.root.position.z) * scale; const d = Math.hypot(x, z), m = H - 18;
      if (d > m) { x *= m / d; z *= m / d; } else { c.strokeStyle = 'rgba(95,220,140,.9)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.arc(x, z, 50 * scale, 0, 7); c.stroke(); c.setLineDash([]); }
      c.save(); c.translate(x, z); c.rotate(-yaw - Math.PI); this.baseMark(c, 11); c.restore();
    }
    if (cmdOut(P) && !CFG_REAL()) { c.strokeStyle = 'rgba(217,242,106,.75)'; c.lineWidth = 2; c.setLineDash([7, 6]); c.beginPath(); c.arc(0, 0, Math.min(H - 3, CMD_NEAR * scale), 0, 7); c.stroke(); c.setLineDash([]); } // what the commander takes in all round
    for (const t of this.g.tanks) {
      if (t === P) continue; if (t.team !== P.team && this.unseen(t)) continue; // realistic: enemies never on the map, only the commander's calls
      const x = (t.root.position.x - P.root.position.x) * scale, z = (t.root.position.z - P.root.position.z) * scale;
      const far = Math.hypot(x, z), m = H - 14; if (far > m && t.team !== P.team && this.g.battery.radar(t)) { this.mapTank(c, t, P, x * m / far, z * m / far, -yaw - Math.PI, 1); continue; } // (the radar's contacts off the map: on its edge)
      this.mapTank(c, t, P, x, z, -yaw - Math.PI, 1.35);
    }
    for (const m of this.mapMarks()) this.mapMark(c, m, (m.x - P.root.position.x) * scale, (m.z - P.root.position.z) * scale, scale, -yaw - Math.PI);
    if (P.post && P.post.radT > 0 && P.post.up > 0.5) { const a = P.yaw + P.post.rad.rotation.y; c.globalAlpha = 0.5; for (let i = 0; i < 10; i++) { c.fillStyle = `rgba(120,230,140,${(0.34 - i * 0.033).toFixed(3)})`; const b = Math.PI / 2 - a + i * 0.07; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, S, b, b + 0.072); c.fill(); } c.globalAlpha = 1; } // (the radar's beam)
    c.restore();
    // view cone, hull arrow, gun line
    c.save(); c.translate(H, H);
    c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, H, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.fill();
    c.rotate(yaw - P.yaw); c.fillStyle = '#fff'; c.strokeStyle = '#0b0d0a'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -17); c.lineTo(11, 13); c.lineTo(0, 7); c.lineTo(-11, 13); c.closePath(); c.fill(); c.stroke(); c.restore();
    c.save(); c.translate(H, H); c.rotate(yaw - P.yaw - P.turretYaw); c.strokeStyle = '#f2b84b'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -46); c.stroke(); c.restore();
    c.fillStyle = '#e9ece2'; c.font = '700 26px "Saira Condensed","Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const n = yaw + Math.PI; c.fillText(pick('U', 'N', 'С'), H + Math.sin(n) * (H - 14), H - Math.cos(n) * (H - 14));
  }
  // FPS-style compass tape at the top: the camera heading in the middle, cardinal / intercardinal points
  // (U, TL, T, TG, S, BD, B, BL) and degree marks scroll as the camera turns; a small mark shows where the gun points
  drawCompass() {
    const c = this.cmp, W = 640, H = 72, P = this.g.player; if (this.mmYaw === undefined || this.g.view === 'gunner') return;
    const toDeg = y => ((180 - y * 180 / Math.PI) % 360 + 360) % 360, deg = toDeg(this.mmYaw), px = 5.2; // canvas pixels per degree
    const sg = Math.round(deg * 40) + (P ? ',' + Math.round(toDeg(P.yaw + P.turretYaw) * 20) : ''); if (sg === this._cmpS && (this._cmpN = (this._cmpN || 0) + 1) < 30) return; this._cmpS = sg; this._cmpN = 0;
    c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle'; const NAMES = pick(DIRS.id, DIRS.en, DIRS.ru);
    for (let a = Math.floor((deg - 62) / 15) * 15; a <= deg + 62; a += 15) { const x = W / 2 + (a - deg) * px, v = ((a % 360) + 360) % 360, big = v % 45 === 0; c.fillStyle = '#e9ece2'; c.fillRect(x - 1.5, 0, 3, big ? 18 : 10); c.font = v % 90 ? '600 26px "Saira Condensed","Barlow Condensed",sans-serif' : '600 32px "Saira Condensed","Barlow Condensed",sans-serif'; if (big) c.fillText(NAMES[v], x, 40); else { c.globalAlpha = 0.6; c.font = '600 20px "Saira Condensed","Barlow Condensed",sans-serif'; c.fillText(String(v), x, 34); c.globalAlpha = 1; } }
    if (P) { let dd = toDeg(P.yaw + P.turretYaw) - deg; while (dd > 180) dd -= 360; while (dd < -180) dd += 360; if (Math.abs(dd) < 60) { c.fillStyle = '#7fb4db'; c.fillRect(W / 2 + dd * px - 5, H - 9, 10, 6); } } // where the gun points
    c.fillStyle = '#f2b84b'; c.beginPath(); c.moveTo(W / 2 - 12, 0); c.lineTo(W / 2 + 12, 0); c.lineTo(W / 2, 16); c.fill();
  }
  // writing over the picture: a dark edge, no box
  say(c, t, x, y, px, col = '#e9ece2', al = 'left', w = 600) { c.font = `${w} ${px}px "Saira Condensed","Barlow Condensed",sans-serif`; c.textAlign = al; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = px * 0.2; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }
  // what the sight is on: a tank (its name and state) and what the round in the gun would do there; looked up a few times a second
  aimInfo() {
    const g = this.g, P = g.player, now = performance.now(); if (this.ai && now - this.ai.at < 160) return this.ai; const I = this.ai = { at: now, tk: null, pen: null }; if (!P.alive || CFG_REAL() || !g.aimPoint) return I;
    const p0 = P.sightWorld(), d = g.aimPoint.clone().sub(p0), L = d.length(); if (L < 2 || L > (OPEN ? 4500 : 3000)) return I; d.multiplyScalar(1 / L);
    let bt = L + 4; for (const t of g.tanks) { if (t === P || t.netHidden || !t.boundsHit(p0, d, L + 6)) continue; const h = t.raycastPlates(p0, d, L + 6); if (h.length && h[0].t < bt && h[0].t > L - 4) { bt = h[0].t; I.tk = t; } }
    if (!I.tk) return I; const k = P.loaded || P.loading || P.selAmmo, A = AMMO[k] && P.ammoNow(k); if (P.M.noGun || P.M.mgun || !A || !I.tk.alive || I.tk.team === P.team) return I;
    const D = P.M.design && P.M.design.stats, pen = A.pen(bt) * (D && D.penMul && D.penMul[k] || 1); I.pen = I.tk.penChance(k, pen, p0.addScaledVector(d, Math.max(0, bt - 1.5)), d, A); return I;
  }
  penWord(n) { return n === 2 ? ['tinggi', '#a8d46a'] : n === 1 ? ['sedang', '#f5b045'] : ['rendah', '#ff8460']; }
  ammoWord() { const P = this.g.player; return P.M.mgun || P.M.mis || P.M.rocket && P.M.design ? P.M.design.stats.g.short : P.M.noGun ? P.M.addRk ? P.M.addRk.short : P.xg ? 'Meriam tambahan' : 'Tanpa meriam' : (k => P.kindNow(k) ? P.ammoNow(k).name : { APFSDS: 'AP', HEAT: 'HEAT', HE: 'HE', SMOKE: 'Asap' }[k])(P.loaded || P.loading || P.selAmmo); }
  // state of the gun and the chance of going through, two lines
  gunState(c, x, y, r, ready) {
    const P = this.g.player, u = uiScale() * r, I = this.aimInfo(), left = Math.max(0, P.reloadT || 0), dead = P.modules.barrel.hp <= 0 || P.modules.breech.hp <= 0, lie = P.M.mis && P.M.mis.vert && P.loaded && P.deploy < 1; if (!P.alive) return; if (lie) ready = false;
    if (P.M.noGun && !P.M.mgun && !P.ln && !P.xg) return; const t = dead ? 'Meriam rusak' : lie ? P.deploy > 0 ? P.down ? 'Ditegakkan' : 'Direbahkan' : 'Rudal rebah' : ready ? 'Siap' : P.loaded || !P.loading ? P.loaded ? 'Tunggu' : 'Amunisi habis' : left.toFixed(1) + ' dtk'; if (!P.M.mgun && !P.M.noGun) this.say(c, t, x, y, Math.max(12 * r, 17 * u), dead ? '#ff6a4a' : ready ? '#c9e08a' : '#f2b84b', 'left', 700);
    if (I.pen !== null) { const [w, col] = this.penWord(I.pen), z = Math.max(10.5 * r, 14 * u), y2 = y + Math.max(14 * r, 19 * u); this.say(c, 'Tembus: ', x, y2, z); this.say(c, w, x + c.measureText(tr('Tembus: ')).width, y2, z, col); }
  }
  // name and state over the tank in the sight, or the one the gun is locked on
  enemyTag(c, r) {
    const g = this.g, P = g.player, L = g.support.lock, t = L ? L.t : this.aimInfo().tk; if (!t || !t.alive || CFG_REAL() && !L) return; const q = t.root.position.clone(); q.y += 3.4; q.project(g.camera); if (q.z > 1) return;
    const W = this.cv.width, H = this.cv.height, u = uiScale() * r, x = (q.x + 1) / 2 * W, own = t.team === P.team; let y = (1 - q.y) / 2 * H - 20 * u; if (g.view === 'gunner') y = Math.max(H / 2 - H * 0.33, y); else if (g.gunPointScreen && Math.abs(g.gunPointScreen.x * r - x) < 90 * u) y = Math.min(y, g.gunPointScreen.y * r - ((this.sp || 30) + 20) * u); // (clear of the aiming mark)
    const px = Math.max(10 * r, 13 * u), s = `${tr(own ? 'Sekutu' : 'Musuh')} · ${t.M.name || 'M1 Abrams'}`; c.font = `600 ${px}px "Saira Condensed","Barlow Condensed",sans-serif`; const w = c.measureText(s).width / 2 + 7 * u; c.fillStyle = 'rgba(10,12,10,.62)'; c.fillRect(x - w, y - px * 0.72, w * 2, px * 1.44); c.fillStyle = own ? '#9ccbec' : '#ffb49a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y);
    drawGroups(c, t, x, y + px * 0.72 + 2 * u, u); // which of its parts are damaged or out
    if (L) { const o = g.support.centre(t).project(g.camera), k = 26 * u, y0 = (1 - o.y) / 2 * H; c.strokeStyle = '#f2b84b'; c.lineWidth = 2 * r; c.beginPath(); for (const s of [1, -1]) for (const v of [1, -1]) { c.moveTo(x + s * k, y0 + v * (k * 0.8 - 9 * u)); c.lineTo(x + s * k, y0 + v * k * 0.8); c.lineTo(x + s * (k - 9 * u), y0 + v * k * 0.8); } c.stroke(); }
  }
  // marks and calls of the team, and where a strike comes down
  worldMarks(c, r) {
    const g = this.g, P = g.player, u = uiScale() * r, W = this.cv.width, H = this.cv.height, v = new THREE.Vector3();
    for (const m of this.mapMarks()) {
      v.set(m.x, m.y + (m.zone ? 1 : m.t ? 4 : 2.5), m.z).project(g.camera); let x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; if (m.artm && g.view === 'arty') { /* (a target beside the picture: its mark waits at the edge, on the side it lies) */ const dx = m.x - g.artyT.x, dz = m.z - g.artyT.z, s0 = Math.sin(g.artyYaw), c0 = Math.cos(g.artyYaw), rt = dz * s0 - dx * c0, fw = dx * s0 + dz * c0; if (v.z > 1 || x < W * 0.24 || x > W * 0.76 || y < H * 0.24 || y > H * 0.8) { const k = Math.min(W * 0.26 / Math.max(1e-3, Math.abs(rt)), H * 0.28 / Math.max(1e-3, Math.abs(fw))); x = W / 2 + rt * k; y = H / 2 - fw * k; } } else if (v.z > 1) continue; const col = m.zone ? '#ff8a4a' : m.k === 'help' ? '#9ccbec' : '#f2b84b', s = 8 * u; if (x < 0 || x > W) continue; if (g.view === 'gunner' && Math.hypot(x - W / 2, y - H / 2) > H * 0.36) continue;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - s, y - s * 1.5); c.lineTo(x + s, y - s * 1.5); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1.2 * r; c.stroke();
      if (m.zone && Math.hypot(x - W / 2, y - H * (g.view === 'third' ? g.aimScreenY : 0.5)) < 90 * u) continue;
      this.say(c, (m.zone ? tr('Serangan') : m.k === 'help' ? tr('Bantuan') : m.t ? tr('Musuh') : tr('Tanda')) + ' ' + Math.round(Math.hypot(m.x - P.pos.x, m.z - P.pos.z)) + ' m', x, y - s * 2.4, Math.max(10 * r, 13 * u), col, 'center');
    }
  }
  // third person: four arcs that open with speed, turret and recoil round the point the gun is laid on, reload sweep under it
  aimMark(c, gp, r, ready, relF) {
    const g = this.g, P = g.player, u = uiScale() * r, x = gp.x * r, y = gp.y * r, now = performance.now(), dt = Math.min(0.1, (now - (this.spAt || now)) / 1000); this.spAt = now;
    const ty = P.yaw + P.turretYaw, tw = this.spY === undefined ? 0 : Math.abs(Math.atan2(Math.sin(ty - this.spY), Math.cos(ty - this.spY))) / Math.max(0.008, dt); this.spY = ty;
    const want = 30 + Math.min(22, Math.abs(P.speedKmh()) * 0.45) + Math.min(16, tw * 30) + Math.min(26, (P.recoil || 0) * 70); this.sp = this.sp === undefined ? want : this.sp + (want - this.sp) * Math.min(1, dt * (want > this.sp ? 14 : 3.2));
    const R = this.sp * u, I = this.aimInfo(), dot = I.pen === null ? '#f3f5ec' : this.penWord(I.pen)[1];
    for (const [col, w] of [['rgba(11,13,10,.55)', 3.6 * u], ['#f3f5ec', Math.max(1.1 * r, 1.5 * u)]]) {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + a * 14 * u, y + b * 14 * u); c.lineTo(x + a * 23 * u, y + b * 23 * u); }
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.moveTo(x + Math.cos(a - 0.349) * R, y + Math.sin(a - 0.349) * R); c.arc(x, y, R, a - 0.349, a + 0.349); } c.stroke();
    }
    c.fillStyle = dot; c.strokeStyle = '#0b0d0a'; c.lineWidth = r; c.beginPath(); c.arc(x, y, Math.max(2 * r, 2.6 * u), 0, 7); c.fill(); c.stroke();
    const yc = y + 1 * u, a0 = Math.PI * 0.806, a1 = Math.PI * 0.194; // the sweep, left to right
    for (const [col, w, f] of [['rgba(11,13,10,.5)', 5, 1], [ready ? '#c9e08a' : '#f2b84b', 2.5, relF]]) { if (f <= 0) continue; c.strokeStyle = col; c.lineWidth = w * u; c.beginPath(); c.arc(x, yc, 73 * u, a0, a0 + (a1 - a0) * f, true); c.stroke(); }
    this.gunState(c, x + 88 * u, y + 20 * u, r, ready); if (g.lasedRange) this.say(c, g.lasedRange + ' m', x - 88 * u, y + 20 * u, Math.max(12 * r, 17 * u), '#e9ece2', 'right', 700); this.say(c, this.ammoWord(), x - 88 * u, y + 20 * u + Math.max(14 * r, 19 * u), Math.max(10.5 * r, 14 * u), '#e9ece2', 'right');
  }
  // the aim view: where the barrel really is while the turret still follows
  barrelMark(c, gp, r) { const x = gp.x * r, y = gp.y * r, u = uiScale() * r; if (Math.hypot(x - this.cv.width / 2, y - this.cv.height / 2) < 7 * u) return; for (const [col, w] of [['rgba(0,0,0,.6)', 3], ['#ffb347', 1.4]]) { c.strokeStyle = col; c.lineWidth = w * r; c.beginPath(); c.arc(x, y, 9 * u, 0, 7); c.stroke(); } }
  // coax machine gun aim point: small ring with a centre dot, amber; red while the MG is overheated
  // coax machine gun aim point: small amber cross in a ring (red while overheated); labelled only when it sits apart
  // from the main gun circle (at long range it falls inside it, at short range / with elevation it drifts out)
  mgMark(c, mp, r, gp) {
    const P = this.g.player, x = mp.x * r, y = mp.y * r, R = 4.5 * r, col = P.mgOver ? '#ff5a3a' : '#ffc23a';
    for (const [st, w] of [['rgba(0,0,0,.55)', 2.8], [col, 1.3]]) {
      c.strokeStyle = st; c.lineWidth = w * r; c.beginPath(); c.arc(x, y, R, 0, 7);
      c.moveTo(x - R - 4 * r, y); c.lineTo(x - R + 1.5 * r, y); c.moveTo(x + R - 1.5 * r, y); c.lineTo(x + R + 4 * r, y);
      c.moveTo(x, y + R - 1.5 * r); c.lineTo(x, y + R + 4 * r); c.stroke();
    }
    if (!gp || Math.hypot(mp.x - gp.x, mp.y - gp.y) > 22) {
      c.fillStyle = col; c.font = `600 ${10 * r}px "Saira Condensed","Barlow Condensed",sans-serif`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.shadowColor = '#000'; c.shadowBlur = 3 * r;
      c.fillText('MG', x - R - 6 * r, y); c.shadowBlur = 0;
    }
  }
  drawSight() {
    const g = this.g, P = g.player, c = this.cx, W = this.cv.width, H = this.cv.height, r = this.r;
    c.clearRect(0, 0, W, H); drawContacts(g, c, W, H, r); if (g.ballistics.drones) drawFlak(g, c, W, H, r); if (g.kd && (g.kd.ride || g.kd.end < 2)) { drawDrone(g, c, W, H, r); return; } if (g.mr) { drawMis(g, c, W, H, r); return; }
    const view = g.view;
    const accent = '#c8e64a';
    // where the gun is currently pointing (for 3rd person / commander)
    const gp = g.gunPointScreen;
    const ready = P.loaded && P.canFire();
    const relF = P.loaded ? 1 : P.reloadT > 0 ? 1 - P.reloadT / P.reloadDuration() : 0;
    if (view === 'third' || view === 'free' || view === 'commander') {
      const cx = W / 2, cy = H * g.aimScreenY;
      // camera aim point: tiny dot
      if (!g.look && (!gp || Math.hypot(gp.x * r - cx, gp.y * r - cy) > 5 * r)) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(cx, cy, 1.6 * r, 0, 7); c.fill(); }
      if (gp && P.alive) this.aimMark(c, gp, r, ready, relF);
    }
    if ((view === 'third' || view === 'commander' || view === 'gunner') && g.mgPointScreen && P.alive && (!gp || P.M.mgun || Math.hypot(g.mgPointScreen.x - gp.x, g.mgPointScreen.y - gp.y) > 26)) this.mgMark(c, g.mgPointScreen, r, gp);
    if (view === 'arty') this.artySight(c, W, H, r, relF);
    if (view === 'gunner') this.gunnerSight(c, W, H, r, ready, relF);
    // aim mode too: where the barrel really points (the turret lags the sight while traversing)
    if (view === 'gunner' && gp) this.barrelMark(c, gp, r); if (view !== 'arty') { this.worldMarks(c, r); this.enemyTag(c, r); }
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
      c.font = `600 ${11 * r}px "Saira Condensed","Barlow Condensed",sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillText('IR · WHT HOT', cx - w + 6 * r, cy - m + 10 * r);
    }
    both(1.5, () => { c.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(cx + x * 9 * r, cy + y * 9 * r); c.lineTo(cx + x * 26 * r, cy + y * 26 * r); } });
    c.fillStyle = col; c.beginPath(); c.arc(cx, cy, 1.8 * r, 0, 7); c.fill();
    if (relF < 1) both(2, () => { c.beginPath(); c.arc(cx, cy, 32 * r, -Math.PI / 2, -Math.PI / 2 + relF * 2 * Math.PI); }, '#ffffff');
    const txt = (s, x, y, z = 13, cl = '#fff', al = 'left') => { c.font = `600 ${z * r}px "Saira Condensed","Barlow Condensed",sans-serif`; c.textAlign = al; c.textBaseline = 'middle'; c.shadowColor = '#000'; c.shadowBlur = 4 * r; c.fillStyle = cl; c.fillText(s, x, y); c.shadowBlur = 0; };
    const lf = this.mmWide && this.wideAt && this.wideAt.x < innerWidth / 2 + 190 * uiScale() && this.wideAt.x > innerWidth / 2, x0 = cx + (lf ? -46 : 46) * r, al = lf ? 'right' : 'left'; let y = cy - 34 * r; // (left of the cross while the opened map is beside it)
    txt(`${Math.round(g.artyR)} m`, x0, y, 18, col, al);
    if (ok) { txt(`Terbang ${S.tof.toFixed(0)} s`, x0, y += 18 * r, 13, '#fff', al); txt((P.M.rocket ? `Roket ${P.rails}/${P.M.rocket}` : `Muatan ${S.charge}`) + ` · elevasi ${(S.elev * 180 / Math.PI).toFixed(0)}°`, x0, y += 15 * r, 12, 'rgba(255,255,255,.8)', al); }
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
  gunnerSight(c, W, H, r, ready) {
    const g = this.g, P = g.player, cx = W / 2, cy = H / 2, u = uiScale() * r, R = Math.min(W * 0.4, H * 0.405), Q = 249 / R; // Q: units of the drawing in a pixel of the eyepiece
    // round eyepiece in a black housing with a metal rim
    c.fillStyle = '#050605'; c.beginPath(); c.rect(0, 0, W, H); c.arc(cx, cy, R, 0, Math.PI * 2, true); c.fill();
    const m = c.createRadialGradient(cx, cy, R * 0.68, cx, cy, R * 1.055), at = v => Math.min(1, (v / 249 - 0.68) / 0.375); m.addColorStop(0, 'rgba(0,0,0,.02)'); m.addColorStop(at(226), 'rgba(0,0,0,.4)'); m.addColorStop(at(246), 'rgba(3,4,3,.94)'); m.addColorStop(at(249), '#4a4e47'); m.addColorStop(at(254), '#1b1d1a'); m.addColorStop(1, '#050605');
    c.fillStyle = m; c.beginPath(); c.arc(cx, cy, R * 1.055, 0, 7); c.fill();
    const s = 1 / Q, mil = g.pxPerMil * r, ink = g.thermal ? '#ff6a3c' : '#0b0d0a', halo = g.thermal ? 'rgba(0,0,0,.6)' : 'rgba(235,238,225,.3)', lw = Math.max(1.1 * r, 1.6 * s), fs = Math.max(9 * r, 13 * s);
    const both = f => { for (const [col, w] of [[halo, lw + 1.6 * r], [ink, lw]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); f(); c.stroke(); } }, num = (t, x, y, al = 'left') => { c.font = `700 ${fs}px "Saira Condensed","Barlow Condensed",sans-serif`; c.textAlign = al; c.textBaseline = 'middle'; c.lineWidth = 2.4 * r; c.strokeStyle = halo; c.strokeText(t, x, y); c.fillStyle = ink; c.fillText(t, x, y); };
    // side line with lead marks: triangles on the full steps, ticks between them (thousandths)
    const st = [1, 2, 4, 5, 10, 20, 50].find(v => v * mil > 32 * s) || 50, half = 238 * s, in0 = 62 * s * 0.4; both(() => { c.moveTo(cx - half, cy); c.lineTo(cx - in0, cy); c.moveTo(cx + in0, cy); c.lineTo(cx + half, cy); });
    both(() => { for (let k = 0.5; k * st * mil < half - 6 * s; k++) for (const q of [1, -1]) { const x = cx + q * k * st * mil; if (Math.abs(x - cx) > in0) { c.moveTo(x, cy); c.lineTo(x, cy - 6 * s); } } });
    c.fillStyle = ink; for (let k = 1; k * st * mil < half - 14 * s; k++) for (const q of [1, -1]) { const x = cx + q * k * st * mil; c.beginPath(); c.moveTo(x, cy); c.lineTo(x - 5 * s, cy + 9 * s); c.lineTo(x + 5 * s, cy + 9 * s); c.fill(); if (!(k % 4)) num(String(k * st), x, cy + 18 * s, 'center'); }
    // the aiming point: the tip of the triangle
    for (const [col, w] of [['rgba(0,0,0,.45)', 3.6 * s], [g.thermal ? '#ffd9a0' : '#ff5b32', Math.max(1.3 * r, 2 * s)]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx - 9 * s, cy + 16 * s); c.lineTo(cx + 9 * s, cy + 16 * s); c.closePath(); c.stroke(); }
    // drop of the round in the gun: aim with the mark "15" at a target 1500 m away while the gun is set for less
    const typ = P.loaded || P.loading || P.selAmmo, set = g.lasedRange || (typ === 'APFSDS' ? 1200 : 800), B = g.ballistics, vm = P.vMul ? P.vMul(typ) : 1, s0 = B.superelevation(typ, Math.min(OPEN ? 4500 : 3000, set), vm), end = cy + 192 * s; let last = cy + 26 * s; const L = [];
    const drop = rr => (B.superelevation(typ, rr, vm) - s0) * 1000 * mil, f0 = Math.ceil((set + 100) / 1000) * 1000, sp = [100, 200, 500, 1000].find(v => drop(f0 + v) - drop(f0) > 11 * s);
    if (sp && !P.indirect && !P.M.noGun && !P.M.mgun) for (let rr = Math.floor(set / sp) * sp + sp; rr <= 5000; rr += sp) { const y = cy + drop(rr); if (y > end) break; if (y - last < 9 * s) continue; last = y; L.push([rr, y, rr % (sp * 2) === 0]); } // (a lobbed round: the solver has the drop)
    const wd = (rr, big) => (big ? 11 + Math.min(9, rr / 500) : 8) * s; both(() => { c.moveTo(cx, cy + 42 * s); c.lineTo(cx, end); for (const [rr, y, big] of L) { const w = wd(rr, big); c.moveTo(cx - w, y); c.lineTo(cx + w, y); } }); for (const [rr, y, big] of L) if (big) num(String(rr / 100), cx + wd(rr, big) + 6 * s, y);
    // range by eye: a tank 2,7 m high that just fits between the line and the curve is that many hundred metres away
    { const h = d => 2.7 / d * 1000 * mil, x0 = cx - 170 * s, x1 = cx - 58 * s, yb = cy + 130 * s, D = [800, 600, 400, 200].filter(d => h(d) < 92 * s), dn = D.at(-1); if (D.length > 1) { const X = d => x0 + (x1 - x0) * (1000 - d) / (1000 - dn);
      both(() => { c.moveTo(x0, yb - 5 * s); c.lineTo(x0, yb); c.lineTo(x1, yb); c.lineTo(x1, yb - 5 * s); for (let i = 0; i <= 12; i++) { const y = yb - h(1000 + (dn - 1000) * i / 12); i ? c.lineTo(x0 + (x1 - x0) * i / 12, y) : c.moveTo(x0, y); } for (const d of D) { c.moveTo(X(d), yb - h(d)); c.lineTo(X(d), yb - h(d) - 5 * s); } });
      D.forEach(d => num(String(d / 100), X(d), yb - h(d) - 12 * s, 'center')); num(pick('2,7 m', '2.7 m', '2,7 м'), (x0 + x1) / 2, yb + 12 * s, 'center'); } }
    // magnification, range, round
    const px = Math.max(12 * r, 18 * s), yR = cy + 217 * s, rv = g.lasedRange; c.font = `700 ${px}px "Saira Condensed","Barlow Condensed",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(255,90,20,.7)'; c.shadowBlur = 6 * r; c.fillStyle = '#ff8a4a';
    c.fillText(`${g.zoom.toFixed(0)}×${g.thermal ? ' IR' : ''}    ${rv ? String(rv).padStart(4, '0') + ' m' : '---- (' + set + ')'}    ${tr(this.ammoWord())}`, cx, yR); c.shadowBlur = 0;
    if (P.alive) this.gunState(c, cx + 66 * s, cy + 137 * s, r, ready);
    const no = P.modules.turretDrive.hp > 30 && P.engineOn ? '' : 'STAB OFF', w = P.indirect && P.alive ? P.ripple ? `SALVO · sisa ${P.rails}` : P.artyWait() : '', top = P.modules.barrel.hp <= 0 || P.modules.breech.hp <= 0 ? 'MERIAM TIDAK BERFUNGSI' : w || no; if (top) this.say(c, top, cx, cy - R * 0.62, Math.max(12 * r, 17 * s), '#ff8460', 'center', 700);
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
    c.fillStyle = '#7dff8a'; c.font = `700 ${26 * r}px "Saira Condensed","Barlow Condensed",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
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
    c.strokeStyle = 'rgba(200,230,74,.8)'; c.lineWidth = 1.5 * r; c.font = `600 ${14 * r}px "Saira Condensed","Barlow Condensed",sans-serif`; c.fillStyle = 'rgba(200,230,74,.9)'; c.textAlign = 'center';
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
