// The battle camera's place behind the vehicle: two fingers on the right half of the screen. Pinching takes it nearer or further off, moving both fingers together
// raises, lowers or shifts it. It is kept with a button that then shows for a while, or in the settings (CFG.cam: { d: distance, h: height, x: to the side }, metres)
import { S as CFG, save } from './config.js';
export const CAM0 = { d: 13, h: 0, x: 0 }, CAM_LIM = { d: [4, 30], h: [-1.5, 6], x: [-4, 4] };
const $ = id => document.getElementById(id), lim = (k, v) => Math.min(CAM_LIM[k][1], Math.max(CAM_LIM[k][0], v));
export function camSaved() { const c = CFG.cam || {}, o = {}; for (const k in CAM0) o[k] = typeof c[k] === 'number' && isFinite(c[k]) ? lim(k, c[k]) : CAM0[k]; return o; }
export function camLoad(g) { const c = camSaved(); g.camDist = c.d; g.camH = c.h; g.camX = c.x; }
const now = g => ({ d: +g.camDist.toFixed(2), h: +g.camH.toFixed(2), x: +g.camX.toFixed(2) });
// two fingers in battle: q { k: how much further apart than before, dx, dy: how far both went, pixels }
export function camPinch(g, q) {
  if (g.view === 'arty') { g.artyH = Math.min(260, Math.max(60, g.artyH / q.k)); return; }
  if (g.view !== 'third') { g.pinK = (g.pinK || 1) * q.k; if (g.pinK > 1.25) { g.pinK = 1; g.input.press('zoomIn'); } else if (g.pinK < 0.8) { g.pinK = 1; g.input.press('zoomOut'); } return; }
  const m = g.camDist * 1.15 / Math.max(300, innerHeight); g.camDist = lim('d', g.camDist / q.k); g.camH = lim('h', g.camH + q.dy * m); g.camX = lim('x', g.camX - q.dx * m); bar(g);
}
let timer = 0;
export function bar(g) {
  let b = $('camBar'); if (!b) { b = document.createElement('div'); b.id = 'camBar'; b.innerHTML = '<b></b><button class="chip" id="camKeep">Simpan posisi kamera</button><button class="chip" id="camBack">Posisi awal</button>'; document.body.append(b);
    $('camKeep').onclick = () => { CFG.cam = now(g); save(); camRows(g); g.msg('Posisi kamera disimpan', 1.8); b.classList.remove('on'); }; $('camBack').onclick = () => { g.camDist = CAM0.d; g.camH = CAM0.h; g.camX = CAM0.x; bar(g); }; }
  b.firstChild.textContent = `${g.camDist.toFixed(1)} m`; b.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => b.classList.remove('on'), 5000);
}
export const barOff = () => { const b = $('camBar'); if (b) b.classList.remove('on'); };
// the sliders in the settings
export function camRows(g) {
  const L = [['d', 'setCamD'], ['h', 'setCamH'], ['x', 'setCamX']], c = camSaved(), put = () => { for (const [k, id] of L) $(id + 'V').textContent = `${camSaved()[k].toFixed(1)} m`; };
  for (const [k, id] of L) { const e = $(id); [e.min, e.max] = CAM_LIM[k]; e.step = 0.1; e.value = c[k]; e.oninput = () => { CFG.cam = { ...camSaved(), [k]: lim(k, +e.value) }; save(); camLoad(g); put(); }; } put();
  $('camReset').onclick = () => { CFG.cam = { ...CAM0 }; save(); camLoad(g); camRows(g); };
}
