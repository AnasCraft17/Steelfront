// Unified input: touch (joystick, aim pad, customisable buttons), keyboard + mouse, Bluetooth/USB gamepads.
import { S, save } from './config.js';
import { setIcon } from './icons.js';

export const BUTTONS = [ // mobile tank-game placement (fractions of the screen); sizes kept small so the view stays clear
  { id: 'fire', label: 'TEMBAK', icon: 'fire', big: true, sz: 80, x: 0.885, y: 0.72 },
  { id: 'mg', label: 'MG', icon: 'mg', hold: true, sz: 48, x: 0.76, y: 0.78 },
  { id: 'sight', label: 'SIGHT', icon: 'sight', sz: 48, x: 0.955, y: 0.5 },
  { id: 'zoom', label: 'ZOOM', icon: 'zoom', sz: 42, x: 0.8, y: 0.52 },
  { id: 'look', label: 'BEBAS', icon: 'look', sz: 42, x: 0.878, y: 0.44 }, // free camera: look round while the gun stays where it was laid
  { id: 'rkt', label: 'ROKET', icon: 'rocket', sz: 46, x: 0.79, y: 0.65 }, // the launcher added to a tank (only shown with one)
  { id: 'smk', label: 'ASAP', icon: 'smoke', sz: 44, x: 0.715, y: 0.64 }, // smoke grenades (only shown with launchers)
  { id: 'gearDown', label: 'GIGI −', icon: 'gearDown', sq: true, sz: 40, x: 0.28, y: 0.6 },
  { id: 'gearUp', label: 'GIGI +', icon: 'gearUp', sq: true, sz: 40, x: 0.34, y: 0.6 },
  { id: 'cam', label: 'KAMERA', icon: 'cam', sq: true, sz: 40, x: 0.03, y: 0.24 }, // left column under the pause button (the hit camera has the top right)
  { id: 'engine', label: 'MESIN', icon: 'engine', sq: true, sz: 40, x: 0.03, y: 0.36 },
  { id: 'spade', label: 'KAKI PENAHAN', icon: 'spadeDn', sq: true, sz: 40, x: 0.03, y: 0.6 }, // artillery: its rear support down / up (only shown with one)
  { id: 'cmd', label: 'KOMANDAN', icon: 'cmdIn', sq: true, sz: 40, x: 0.03, y: 0.48 }, // the commander goes down into the turret / comes up (hatch.js)
];
export const PAD_ACTIONS = [
  ['fire', 'Tembak'], ['zoom', 'Zoom / sight'], ['mg', 'Senapan mesin'], ['ammo', 'Ganti amunisi'], ['cam', 'Kamera / aim'], ['look', 'Kamera bebas'], ['brake', 'Rem'], ['rkt', 'Roket tambahan'], ['smk', 'Granat asap'],
  ['reload', 'Isi ulang'], ['pause', 'Jeda'], ['ext', 'Pemadam'], ['repair', 'Repair kit'], ['med', 'P3K'], ['gearUp', 'Gigi naik'], ['gearDown', 'Gigi turun'], ['cmd', 'Komandan masuk / keluar'], ['spade', 'Kaki penahan'],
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
      const el = document.createElement('button'); el.className = 'tb' + (b.big ? ' big' : '') + (b.sq ? ' sq' : ''); el.style.setProperty('--sz', (b.sz || 58) + 'px'); el.dataset.id = b.id; if (b.icon) setIcon(el, b.icon, b.label); else el.textContent = b.label;
      root.appendChild(el); this.btnEls[b.id] = el;
      el.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation(); this.touchUsed = true;
        if (this.editing) return; // the HUD editor handles touches while editing
        el.setPointerCapture(e.pointerId);
        if (b.hold) { this.held[b.id] = true; el.classList.add('on'); } else { this.press(b.id); if (b.id === 'fire') this.held.fire = true; } // (held: a machine gun as the main weapon)
      });
      const up = e => { if (b.id === 'fire') this.held.fire = false; if (this.editing) return; if (b.hold) { this.held[b.id] = false; el.classList.remove('on'); } };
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
      return { x: Math.min(r.width * 0.42, 40 + 66 + 30), y: r.height - 66 - 18 }; };
    const place = (x, y) => { ox = x; oy = y; const k = jc().s || 1; base.style.left = (x - 66) + 'px'; base.style.top = (y - 66) + 'px'; base.style.scale = k !== 1 ? String(k) : ''; };
    this.resetStick = () => { const h = home(); place(h.x, h.y); knob.style.transform = ''; };
    this.resetStick(); addEventListener('resize', () => jid === null && this.resetStick());
    joy.addEventListener('pointerdown', e => {
      if (jid !== null) return; jid = e.pointerId; joy.setPointerCapture(jid); this.touchUsed = true;
      const r = joy.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (Math.hypot(x - ox, y - oy) > 80) place(x, y);
      move(e);
    });
    const move = e => {
      if (e.pointerId !== jid) return; const r = joy.getBoundingClientRect();
      let dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy; const k = jc().s || 1, L = Math.hypot(dx, dy), M = 56 * k;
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
    aim.addEventListener('pointerdown', e => { aim.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.touchUsed = true; });
    aim.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      this.aim.dx += (e.clientX - p.x); this.aim.dy += (e.clientY - p.y); p.x = e.clientX; p.y = e.clientY;
    });
    const aend = e => ptrs.delete(e.pointerId);
    aim.addEventListener('pointerup', aend); aim.addEventListener('pointercancel', aend); aim.addEventListener('lostpointercapture', aend);
  }
  layoutButtons() {
    const W = innerWidth, H = innerHeight;
    document.getElementById('touch').style.setProperty('--bs', S.btnScale);
    for (const b of BUTTONS) {
      // a camera / engine key the player had left in the top right (the old default) would sit on the hit camera
      if ((b.id === 'cam' || b.id === 'engine') && S.layoutWT[b.id] && S.layoutWT[b.id].x > 0.7 && S.layoutWT[b.id].y < 0.32) delete S.layoutWT[b.id];
      const el = this.btnEls[b.id], p = S.layoutWT[b.id] || b;
      const k = (S.hud && S.hud[b.id] && S.hud[b.id].s) || 1, size = (b.sz || 58) * S.btnScale * k;
      el.style.setProperty('--sz', (b.sz || 58) * k + 'px');
      el.style.left = Math.max(4, Math.min(W - size - 4, p.x * W - size / 2)) + 'px';
      el.style.top = Math.max(4, Math.min(H - size - 4, p.y * H - size / 2)) + 'px';
    }
  }
  setTouchVisible(on) { document.getElementById('touch').classList.toggle('hidden', !on); if (on) requestAnimationFrame(() => { this.layoutButtons(); this.resetStick(); }); }
  setGearButtons(manual) { for (const id of ['gearUp', 'gearDown']) this.btnEls[id].style.display = manual ? '' : 'none'; }
  // ---------------- keyboard & mouse ----------------
  bindKeys() {
    const map = { Space: 'brake', KeyM: 'mg', Enter: 'fire' };
    const press = { KeyR: 'reload', KeyC: 'cam', KeyB: 'look', KeyN: 'rkt', KeyJ: 'smk', KeyE: 'swap', KeyF: 'engine', KeyK: 'cmd', KeyL: 'spade', KeyG: 'gearUp', KeyT: 'gearDown', KeyX: 'ext', KeyH: 'repair', KeyV: 'med', KeyZ: 'zoom', Digit1: 'ammo1', Digit2: 'ammo2', Digit3: 'ammo3', Digit4: 'ammo4', KeyQ: 'ammo', Escape: 'pause', KeyP: 'pause', ShiftLeft: 'sight', ShiftRight: 'sight', Tab: 'sight' };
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
  takeAim() { const a = { dx: this.aim.dx, dy: this.aim.dy }; this.aim.dx = this.aim.dy = 0; return a; }
}
