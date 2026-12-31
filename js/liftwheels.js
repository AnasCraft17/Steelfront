// The Panhard EBR's middle axles: steel wheels with grousers that stand on the ground only when the crew lets them down. Up, the vehicle runs
// on its four tyres like a car (fast, turns easily); down, all eight carry it: more grip and less sinking in on soft ground, slow on a road.
// The rest of the game knows them by station.lift (builder.js) and Tank.lw. Real time: k = 1 up, 0 down
const S = 0.92; // metres per model unit (tank.js)
export const RISE = 0.24, TIME = 1.6; // how far they are drawn up (m), how long it takes (s)
export function setupLift(t) { const n = t.M.stations.filter(q => q.lift).length; t.lw = n ? { n, k: 1, up: true } : null; }
export const low = t => t.lw ? 1 - t.lw.k : 0; // how much of the weight share they carry
export const isUp = t => !!t.lw && t.lw.up;
export function toggleLift(t) { if (!t.lw || !t.alive) return null; t.lw.up = !t.lw.up; return t.lw.up; }
// surf: the ground under the vehicle; the AI lets them down by itself where it is soft
export function stepLift(t, dt, surf) {
  const L = t.lw; if (!L || !t.alive) return;
  if (!t.isPlayer && !t.puppet && !t.remote && surf) { L.soft = (L.soft || 0) + (surf.mu < 0.75 ? dt : -dt); if (L.soft > 1) { L.up = false; L.soft = 1; } if (L.soft < -2) { L.up = true; L.soft = -2; } }
  L.k = Math.min(1, Math.max(0, L.k + (L.up ? dt : -dt) / TIME));
}
export const riseOf = t => { const k = t.lw.k; return RISE * k * k * (3 - 2 * k) / S; }; // model units
// grip and rolling resistance on this ground, times what a wheeled vehicle has
export const muMul = (t, soft) => soft ? 1 + 0.28 * low(t) : 1;
export const rrMul = (t, soft) => soft ? 1 - 0.25 * low(t) : 1 + 3 * low(t);
export const turnMul = t => 1 - 0.28 * low(t); // four fixed axles drag in a bend
