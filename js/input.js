// Unified input: touch (joystick, aim pad, customisable buttons), keyboard + mouse, Bluetooth/USB gamepads.
import { S, save } from './config.js';
import { setIcon } from './icons.js';

// the battle HUD is drawn for a screen of 1280 x 592 and scaled to fit; every button keeps its distance to the corner it belongs to
export const uiScale = () => Math.max(0.46, Math.min(1.3, innerWidth / 1280, innerHeight / 592));
let probe = null; // the phone's cut-out and rounded corners: [left, top, right, bottom] in px
export const insets = () => { if (!probe) { probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; (document.body || document.documentElement).appendChild(probe); } const c = window.getComputedStyle ? getComputedStyle(probe) : {}, n = v => parseFloat(v) || 0; return [n(c.paddingLeft), n(c.paddingTop), n(c.paddingRight), n(c.paddingBottom)]; };
// p: the middle in that drawing; r: belongs to the right edge, t: to the top (otherwise left / bottom); hud: only there when hud.js says so
export const BUTTONS = [
  { id: 'fire', label: 'TEMBAK', big: true, sz: 138, p: [1189, 505], r: 1 },
  { id: 'zoom', label: 'ZOOM', icon: 'zoom', text: 'Zoom', sz: 72, p: [1187, 380], r: 1 },
  { id: 'unzoom', label: 'TUTUP BIDIKAN', icon: 'unzoom', text: 'Tutup', sz: 62, p: [1240, 306], r: 1 }, // out of the sight at once, whatever the zoom (only shown in the sight)
  { id: 'lock', label: 'KUNCI TARGET', icon: 'lock', text: 'Kunci', sz: 72, p: [1098, 411], r: 1 },
  { id: 'mg', label: 'MG', icon: 'mg2', text: 'Senapan', hold: true, sz: 72, p: [1064, 501], r: 1 },
  { id: 'smk', label: 'ASAP', icon: 'cloud', text: 'Asap', sz: 72, p: [974, 526], r: 1 }, // smoke grenades (only shown with launchers)
  { id: 'art', label: 'ARTILERI', icon: 'strike', text: 'Artileri', sz: 72, p: [982, 438], r: 1 },
  { id: 'air', label: 'SERANGAN UDARA', icon: 'plane', text: 'Udara', sz: 72, p: [1036, 358], r: 1 },
  { id: 'drone', label: 'DRONE PENGINTAI', icon: 'quad', text: 'Drone', sz: 72, p: [1136, 298], r: 1 },
  { id: 'rkt', label: 'ROKET', icon: 'rocket', text: 'Roket', sz: 72, p: [894, 455], r: 1 }, // the launcher added to a tank (only shown with one)
  { id: 'sight', label: 'SIGHT', icon: 'arty', text: 'Bidik peta', sz: 72, p: [894, 455], r: 1 }, // howitzers and rocket lorries: the view from above
  { id: 'chat', label: 'PESAN', icon: 'chat', text: 'Pesan', sq: true, sz: 54, h: 50, p: [1121, 221], r: 1, t: 1 },
  { id: 'mark', label: 'TANDAI', icon: 'pin', text: 'Tandai', sq: true, sz: 54, h: 50, p: [1180, 221], r: 1, t: 1 },
  { id: 'help', label: 'MINTA BANTUAN', icon: 'flag', text: 'Bantuan', sq: true, sz: 54, h: 50, p: [1239, 221], r: 1, t: 1 },
  { id: 'radar', label: 'RADAR', icon: 'radar', text: 'Radar', sz: 72, p: [1064, 501], r: 1 }, // the command post's (kamikaze.js): only shown on it
  { id: 'kam', label: 'DRONE KAMIKAZE', icon: 'kam', text: 'Kamikaze', sz: 72, p: [974, 526], r: 1 },
  { id: 'look', label: 'KAMERA BEBAS', icon: 'eye', sq: true, sz: 46, p: [195, 35], t: 1 }, // free camera: look round while the gun stays where it was laid
  { id: 'engine', label: 'MESIN', icon: 'engine', sq: true, sz: 46, p: [247, 35], t: 1 },
  { id: 'cmd', label: 'KOMANDAN', icon: 'cmdIn', sq: true, sz: 46, p: [299, 35], t: 1 }, // the commander goes down into the turret / comes up (hatch.js)
  { id: 'cam', label: 'KAMERA', icon: 'cam', sq: true, sz: 46, p: [351, 35], t: 1 }, // howitzers: from above / over the sights
  { id: 'mcam', label: 'KAMERA RUDAL', icon: 'cam', sq: true, sz: 46, p: [351, 35], t: 1 }, // guided missiles: steered by hand, seen from behind / following the sight
  { id: 'lift', label: 'RODA TENGAH', icon: 'liftUp', sq: true, sz: 46, p: [403, 35], t: 1 }, // Panhard EBR: its steel middle wheels up / down (only shown with them)
  { id: 'spade', label: 'KAKI PENAHAN', icon: 'spadeDn', sq: true, sz: 46, p: [403, 35], t: 1 }, // artillery: its rear support down / up (only shown with one)
  { id: 'nitro', label: 'NITRO', icon: 'nitro', text: 'Nitro', sq: true, sz: 64, h: 58, p: [68, 329] },
  { id: 'hullLock', label: 'KUNCI BODI', icon: 'padlock', text: 'Kunci bodi', sq: true, sz: 64, h: 58, p: [140, 329] },
  { id: 'fire2', act: 'fire', label: 'TEMBAK (KIRI)', big: true, sz: 78, p: [275, 333] },
  { id: 'cruise1', label: 'MAJU TERUS', icon: 'up', text: 'Maju', sq: true, sz: 52, h: 46, p: [268, 443], pad: 1 },
  { id: 'cruise0', label: 'REM', icon: 'stop', text: 'Rem', sq: true, sz: 52, h: 46, p: [268, 492], pad: 1 },
  { id: 'cruise2', label: 'MUNDUR TERUS', icon: 'down', text: 'Mundur', sq: true, sz: 52, h: 46, p: [268, 541], pad: 1 },
  { id: 'gearUp', label: 'GIGI +', icon: 'gearUp', text: 'Gigi +', sq: true, sz: 52, h: 46, p: [338, 443], pad: 1 },
  { id: 'gearDown', label: 'GIGI −', icon: 'gearDown', text: 'Gigi −', sq: true, sz: 52, h: 46, p: [338, 492], pad: 1 },
];
export const PAD_ACTIONS = [
  ['fire', 'Tembak'], ['zoom', 'Zoom / sight'], ['mg', 'Senapan mesin'], ['ammo', 'Ganti amunisi'], ['cam', 'Kamera / aim'], ['look', 'Kamera bebas'], ['unzoom', 'Tutup bidikan'], ['brake', 'Rem'], ['rkt', 'Roket / meriam kedua'], ['smk', 'Granat asap'],
  ['reload', 'Isi ulang'], ['pause', 'Jeda'], ['ext', 'Pemadam'], ['repair', 'Repair kit'], ['med', 'P3K'], ['gearUp', 'Gigi naik'], ['gearDown', 'Gigi turun'], ['cmd', 'Komandan masuk / keluar'], ['spade', 'Kaki penahan'], ['lift', 'Roda tengah naik / turun'], ['mcam', 'Kamera rudal'], ['radar', 'Radar'], ['kam', 'Drone kamikaze'], ['lock', 'Kunci target'], ['nitro', 'Nitro'], ['art', 'Serangan artileri'], ['air', 'Serangan udara'], ['drone', 'Drone pengintai'],
];

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.drive = { x: 0, y: 0 }; this.aim = { dx: 0, dy: 0 }; this.aimRate = { x: 0, y: 0 };
    this.held = {}; this.events = [];
    this.keys = new Set();
    this.mouseLocked = false; this.enabled = false;
    this.touchUsed = false;
    this.padIdx = null; this.padPrev = []; this.rebind = null;
    this.buildTouch(); this.multiTouch();
    this.bindKeys();
    window.addEventListener('gamepadconnected', e => { this.padIdx = e.gamepad.index; this.onPad && this.onPad(e.gamepad); });
    window.addEventListener('gamepaddisconnected', () => { this.padIdx = null; this.onPad && this.onPad(null); });
  }
  // any number of fingers at once. A browser only makes a "click" of a finger that touches alone: a tap on a button or the map
  // while another finger holds the stick would be lost, so such a tap is clicked here
  multiTouch() {
    const F = new Map(); let last = null; // fingers down: id -> { el, x, y, multi }
    const near = e => e && e.closest && e.closest('button,a[href],[data-tap]');
    addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; F.set(e.pointerId, { el: near(e.target), x: e.clientX, y: e.clientY, multi: F.size > 0 }); if (F.size > 1) for (const f of F.values()) f.multi = true; }, true);
    addEventListener('pointerup', e => { const f = F.get(e.pointerId); F.delete(e.pointerId); if (!f || !f.multi || !f.el || this.editing || !f.el.isConnected || f.el.disabled) return;
      if (Math.hypot(e.clientX - f.x, e.clientY - f.y) > 24) return; last = { el: f.el, t: e.timeStamp }; f.el.click(); }, true);
    addEventListener('pointercancel', e => F.delete(e.pointerId), true); addEventListener('blur', () => F.clear());
    addEventListener('click', e => { if (e.isTrusted && last && e.timeStamp - last.t < 500 && last.el.contains(e.target)) { e.stopPropagation(); e.preventDefault(); last = null; } }, true); // (the browser's own click after all: not twice)
  }
  press(a) { this.events.push(a); }
  consume() { const e = this.events; this.events = []; return e; }
  // ---------------- touch ----------------
  buildTouch() {
    const root = document.getElementById('touch');
    this.btnEls = {};
    for (const b of BUTTONS) {
      const el = document.createElement('button'); el.className = 'tb' + (b.big ? ' big' : '') + (b.sq ? ' sq' : '') + (b.pad ? ' pad' : ''); el.style.setProperty('--sz', (b.sz || 58) + 'px'); el.dataset.id = b.id; if (b.icon) setIcon(el, b.icon, b.label, b.text || ''); else { el.setAttribute('aria-label', b.label); el.classList.add('fb'); el.innerHTML = '<span class="fbIn"><svg viewBox="0 0 114 114" aria-hidden="true"><circle cx="57" cy="57" r="52"/><circle class="rl" cx="57" cy="57" r="52" pathLength="100" stroke-dasharray="100 200" transform="rotate(-90 57 57)"/></svg><img alt=""><b></b></span>'; }
      root.appendChild(el); this.btnEls[b.id] = el;
      el.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation(); this.touchUsed = true;
        if (this.editing) return; // the HUD editor handles touches while editing
        el.setPointerCapture(e.pointerId);
        if (b.hold) { this.held[b.id] = true; el.classList.add('on'); } else { this.press(b.act || b.id); if (b.big) this.held.fire = true; } // (held: a machine gun as the main weapon)
      });
      const up = e => { if (b.big) this.held.fire = false; if (this.editing) return; if (b.hold) { this.held[b.id] = false; el.classList.remove('on'); } };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    }
    this.layoutButtons();
    window.addEventListener('resize', () => this.layoutButtons());
    // joystick: fixed base (War Thunder style); a touch far from it re-centres the stick there
    const joy = document.getElementById('joy'), base = document.getElementById('joyBase'), knob = document.getElementById('joyKnob');
    let jid = null, ox = 0, oy = 0;
    const jc = () => (S.hud && S.hud.joy) || {};
    const home = () => { const r = joy.getBoundingClientRect(), c = jc();
      if (c.x !== undefined) return { x: c.x * innerWidth - r.left, y: c.y * innerHeight - r.top };
      const u = uiScale(), I = insets(); return { x: I[0] + 132 * u, y: r.height - I[3] - 118 * u }; };
    const big = () => 98 * uiScale(), reach = () => 56 * uiScale(); // half the stick's plate; how far the knob goes
    const place = (x, y) => { ox = x; oy = y; const k = jc().s || 1; base.style.left = (x - big()) + 'px'; base.style.top = (y - big()) + 'px'; base.style.scale = k !== 1 ? String(k) : ''; };
    this.resetStick = () => { const h = home(); place(h.x, h.y); knob.style.transform = ''; };
    this.resetStick(); addEventListener('resize', () => jid === null && this.resetStick());
    joy.addEventListener('pointerdown', e => {
      if (jid !== null) return; jid = e.pointerId; joy.setPointerCapture(jid); this.touchUsed = true;
      const r = joy.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (Math.hypot(x - ox, y - oy) > big() * 1.25) place(x, y);
      move(e);
    });
    const move = e => {
      if (e.pointerId !== jid) return; const r = joy.getBoundingClientRect();
      let dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy; const k = jc().s || 1, L = Math.hypot(dx, dy), M = reach() * k;
      if (L > M) { dx *= M / L; dy *= M / L; }
      knob.style.transform = `translate(${dx / k}px,${dy / k}px)`;
      this.drive.x = dx / M; this.drive.y = -dy / M;
      if (Math.abs(this.drive.x) < 0.12) this.drive.x = 0; if (Math.abs(this.drive.y) < 0.12) this.drive.y = 0;
    };
    joy.addEventListener('pointermove', move);
    const jend = e => { if (e.pointerId !== jid) return; jid = null; this.drive.x = this.drive.y = 0; this.resetStick(); };
    joy.addEventListener('pointerup', jend); joy.addEventListener('pointercancel', jend); joy.addEventListener('lostpointercapture', jend);
    // aim pad
    const aim = document.getElementById('aim'); const ptrs = new Map();
    const two = () => { const [a, b] = [...ptrs.values()]; return { d: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }; // (two fingers: the camera's place, camset.js)
    aim.addEventListener('pointerdown', e => { aim.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.touchUsed = true; });
    aim.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      if (ptrs.size > 1) { const a = two(); p.x = e.clientX; p.y = e.clientY; const b = two(), q = this.pinch || (this.pinch = { k: 1, dx: 0, dy: 0 }); q.k *= b.d / a.d; q.dx += b.x - a.x; q.dy += b.y - a.y; return; }
      this.aim.dx += (e.clientX - p.x); this.aim.dy += (e.clientY - p.y); p.x = e.clientX; p.y = e.clientY;
    });
    const aend = e => ptrs.delete(e.pointerId);
    aim.addEventListener('pointerup', aend); aim.addEventListener('pointercancel', aend); aim.addEventListener('lostpointercapture', aend);
  }
  layoutButtons() {
    const W = innerWidth, H = innerHeight, u = uiScale(), I = insets(), root = document.documentElement; if (root.style.setProperty) root.style.setProperty('--u', u.toFixed(4) + 'px');
    for (const b of BUTTONS) {
      const el = this.btnEls[b.id], q = S.layoutWT[b.id], k = u * S.btnScale * ((S.hud && S.hud[b.id] && S.hud[b.id].s) || 1), w = b.sz * k, h = (b.h || b.sz) * k;
      const x = q ? q.x * W : b.r ? W - I[2] - (1280 - b.p[0]) * u : I[0] + b.p[0] * u, y = q ? q.y * H : b.t ? I[1] + b.p[1] * u : H - I[3] - (592 - b.p[1]) * u;
      el.style.setProperty('--k', k.toFixed(4) + 'px'); el.style.width = w + 'px'; el.style.height = h + 'px';
      el.style.left = Math.max(2, Math.min(W - w - 2, x - w / 2)) + 'px'; el.style.top = Math.max(2, Math.min(H - h - 2, y - h / 2)) + 'px';
    }
  }
  setTouchVisible(on) { document.getElementById('touch').classList.toggle('hidden', !on); if (on) requestAnimationFrame(() => { this.layoutButtons(); this.resetStick(); }); }
  setGearButtons(manual) { for (const id of ['gearUp', 'gearDown']) this.btnEls[id].style.display = manual ? '' : 'none'; }
  // ---------------- keyboard & mouse ----------------
  bindKeys() {
    const map = { Space: 'brake', KeyM: 'mg', Enter: 'fire' };
    const press = { KeyR: 'reload', KeyC: 'cam', KeyB: 'look', KeyN: 'rkt', KeyJ: 'smk', KeyE: 'swap', KeyF: 'engine', KeyK: 'cmd', KeyL: 'spade', Semicolon: 'lift', Quote: 'mcam', BracketLeft: 'radar', BracketRight: 'kam', KeyI: 'tow', Digit9: 'blade', Digit0: 'grab', KeyG: 'gearUp', KeyT: 'gearDown', KeyX: 'ext', KeyH: 'repair', KeyV: 'med', KeyZ: 'zoom', Digit1: 'ammo1', Digit2: 'ammo2', Digit3: 'ammo3', Digit4: 'ammo4', KeyQ: 'ammo', KeyU: 'lock', KeyO: 'nitro', KeyY: 'hullLock', Digit5: 'art', Digit6: 'air', Digit7: 'drone', Digit8: 'fuel', Comma: 'mark', Period: 'help', Slash: 'chat', Escape: 'pause', KeyP: 'pause', ShiftLeft: 'sight', ShiftRight: 'sight', Tab: 'sight' };
    addEventListener('keydown', e => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.code === 'Tab') e.preventDefault();
      if (this.keys.has(e.code)) return; this.keys.add(e.code);
      if (map[e.code]) this.held[map[e.code]] = true;
      if (press[e.code]) this.press(press[e.code]);
      if (e.code === 'Enter') this.press('fire');
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (map[e.code]) this.held[map[e.code]] = false; });
    addEventListener('blur', () => { this.keys.clear(); this.held = {}; });
    const c = this.canvas;
    let down = null;
    c.addEventListener('mousedown', e => {
      if (!this.enabled || this.touchUsed) return;
      const wasLocked = this.mouseLocked;
      if (!this.mouseLocked && c.requestPointerLock) { try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (err) { /* refused */ } }
      down = { x: e.clientX, y: e.clientY, b: e.button, lx: e.clientX, ly: e.clientY };
      if (e.button === 0) { if (wasLocked) this.press('fire'); this.held.fire = wasLocked; }
      if (e.button === 2) this.press('sight');
      if (e.button === 1) this.held.mg = true;
    });
    c.addEventListener('mouseup', e => {
      if (e.button === 1) this.held.mg = false; if (e.button === 0) this.held.fire = false;
      // without pointer lock (refused by the frame): a click fires, a drag aims
      if (down && !this.mouseLocked && e.button === 0 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) this.press('fire');
      down = null;
    });
    c.addEventListener('mousemove', e => { if (down && !this.mouseLocked) { this.aim.dx += e.clientX - down.lx; this.aim.dy += e.clientY - down.ly; down.lx = e.clientX; down.ly = e.clientY; } });
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('wheel', e => { if (this.enabled) this.press(e.deltaY < 0 ? 'zoomIn' : 'zoomOut'); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.mouseLocked = document.pointerLockElement === c; });
    addEventListener('mousemove', e => { if (this.mouseLocked) { this.aim.dx += e.movementX; this.aim.dy += e.movementY; } });
  }
  // ---------------- per-frame poll ----------------
  poll(dt) {
    const k = this.keys;
    let x = this.drive.x, y = this.drive.y;
    if (k.has('KeyW')) y = 1; if (k.has('KeyS')) y = -1; if (k.has('KeyA')) x = -1; if (k.has('KeyD')) x = 1;
    this.aimRate.x = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0);
    this.aimRate.y = (k.has('ArrowDown') ? 1 : 0) - (k.has('ArrowUp') ? 1 : 0);
    // gamepad
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = this.padIdx != null ? pads[this.padIdx] : [...pads].find(p => p);
    if (pad) {
      if (this.padIdx == null) { this.padIdx = pad.index; this.onPad && this.onPad(pad); }
      const dz = v => Math.abs(v) < 0.15 ? 0 : v;
      if (dz(pad.axes[0]) || dz(pad.axes[1])) { x = dz(pad.axes[0]); y = -dz(pad.axes[1]); }
      this.aimRate.x += dz(pad.axes[2] || 0); this.aimRate.y += dz(pad.axes[3] || 0);
      const now = pad.buttons.map(b => b.pressed || b.value > 0.5);
      if (this.rebind) { const i = now.findIndex((v, j) => v && !this.padPrev[j]); if (i >= 0) { S.pad[this.rebind] = i; save(); const cb = this.onRebound; this.rebind = null; cb && cb(); } }
      else for (const [act] of PAD_ACTIONS) {
        const i = S.pad[act]; if (i == null) continue;
        if (act === 'fire') this.held.firePad = !!now[i];
        if (act === 'mg' || act === 'brake') this.held[act + 'Pad'] = !!now[i];
        else if (now[i] && !this.padPrev[i]) this.press(act);
      }
      this.padPrev = now;
    }
    this.driveOut = { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
  }
  isHeld(a) { return !!(this.held[a] || this.held[a + 'Pad']); }
  takePinch() { const q = this.pinch; this.pinch = null; return q; }
  takeAim() { const a = { dx: this.aim.dx, dy: this.aim.dy }; this.aim.dx = this.aim.dy = 0; return a; }
}
