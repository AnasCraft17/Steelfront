// The state of a vehicle's parts in six groups, for the row of signs over it (hud.js) and for the other players' machines (net.js: two bits a group).
// 0 sound, 1 damaged, 2 out, 3 it has no such part
import { iconPath } from './icons.js';
export const GROUPS = ['crew', 'engine', 'run', 'tur', 'gun', 'shellUp'];
const RACKS = ['hullAmmo', 'hullAmmo2', 'ammoRack', 'fuelL', 'fuelR'];
// (a part set to a point: the vehicle has none, builder.js)
const real = (t, k) => { const d = t.M.modules.find(m => m.id === k); return !d || d.max[0] - d.min[0] > 0.002; };
export function groupsOf(t) {
  const M = t.modules || {}, st = (ids, soft) => { const L = ids.filter(k => M[k] && real(t, k)).map(k => M[k].hp); return !L.length ? 3 : Math.min(...L) <= 0 ? soft && L.some(h => h > 0) ? 1 : 2 : Math.min(...L) < 70 ? 1 : 0; };
  const men = Object.keys(M).filter(k => t.isCrew(k)), out = men.filter(k => M[k].hp <= 0).length, crew = !men.length ? 3 : out * 2 >= men.length ? 2 : out || men.some(k => M[k].hp < 70) ? 1 : 0;
  let run = st(['trackL', 'trackR']); if (run !== 2 && (t.wheels || []).some(w => w.gone)) run = 1; // (a wheel lost)
  const D = t.M, gun = D.noGun && !D.mgun ? 3 : st(['barrel', 'breech']);
  return [crew, st(['engine', 'trans']), run, st(['turretDrive']), gun, st(RACKS, true)];
}
export const packGroups = t => groupsOf(t).reduce((a, v, i) => a | v << 2 * i, 0);
export const readGroups = n => GROUPS.map((_, i) => n >> 2 * i & 3);
const COL = ['rgba(214,220,205,.62)', '#f5b045', '#ff4f38'];
// the row, centred on x; u: size of one unit in pixels
export function drawGroups(c, t, x, y, u) {
  const L = (t.puppet ? t.netParts || [0, 0, 0, 0, 0, 0] : groupsOf(t)).map((v, i) => [GROUPS[i], v]).filter(q => q[1] !== 3), s = 21 * u, gap = 5 * u, w = L.length * s + (L.length - 1) * gap;
  c.save(); c.fillStyle = 'rgba(10,12,10,.62)'; c.fillRect(x - w / 2 - 5 * u, y, w + 10 * u, s + 5 * u); c.lineJoin = c.lineCap = 'round';
  L.forEach(([k, v], i) => { const x0 = x - w / 2 + i * (s + gap), y0 = y + 2.5 * u; c.save(); c.translate(x0, y0); c.scale(s / 24, s / 24); c.strokeStyle = COL[v]; c.lineWidth = v ? 2.5 : 1.9; c.stroke(iconPath(k)); c.restore(); if (v === 2) { c.fillStyle = COL[2]; c.fillRect(x0, y0 + s + 0.6 * u, s, 1.6 * u); } });
  c.restore(); return s + 5 * u;
}
