// Parts taken from another vehicle for the one in the workshop: its turret with the gun, its weapon alone, its hull, its running gear, its engine.
// Only vehicles the player has unlocked give parts (tech.js: has); what is not in the tech tree is free.
import { PRESETS, isCas, newBlueprint, sanitizeBP } from './builder.js';
import { gunOf, openOnly } from './design.js';
import { isPack } from './pack.js';
import { LIMITS } from './builder.js';
export const PARTS = { gun: 'Senjata utama', tur: 'Turret + senjata', hull: 'Lambung + roda', run: 'Roda / rantai', eng: 'Mesin + transmisi', arm: 'Tebal armor' };
const copy = o => JSON.parse(JSON.stringify(o)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// a weapon that stands in the open on a vehicle with a closed turret, and back: the turret it replaced is kept (add.prev)
export function setGun(bp, id, L) {
  const A = bp.add || (bp.add = {}), g = gunOf(id), open = bp.tur.type === 'open'; A.noGun = false;
  if (openOnly(g) && !open) { A.prev = { tur: copy(bp.tur), gun: copy(bp.gun) }; A.rk = 'none'; bp.tur = { ...bp.tur, type: 'open', ring: 1.5, W: g.rocket ? 1.6 : 1.3, Lf: 0.6, Lr: 0.7, H: g.rocket ? 1.15 : 1.1, bustle: 0, free: null }; }
  else if (!openOnly(g) && open && A.prev) { const z = bp.tur.z; bp.tur = copy(A.prev.tur); bp.tur.z = z; delete A.prev; }
  bp.gun = { ...bp.gun, id, L: L || g.L }; return bp;
}
// the design with one part of vehicle id in it (a new object); what does not fit together is put right by sanitizeBP
export function take(bp0, id, part) {
  let bp = copy(bp0); const D = newBlueprint(id); if (!PRESETS[id]) return bp; const A = bp.add || (bp.add = {}), f = D.hull.L ? bp.hull.L / D.hull.L : 1, lim = (k, v) => LIMITS[k] ? clamp(v, LIMITS[k][0], LIMITS[k][1]) : v;
  if (part === 'gun') { setGun(bp, D.gun.id, D.gun.L); bp.gun = copy(D.gun); }
  else if (part === 'tur') { const z = D.tur.z * f; bp.tur = copy(D.tur); bp.tur.z = lim('tur.z', bp0.tur.type !== 'open' && !isCas(D.tur.type) && !isCas(bp0.tur.type) ? bp0.tur.z : z); bp.gun = copy(D.gun); A.noGun = false; A.rk = 'none'; delete A.prev; bp.off = { ...(bp.off || {}) }; for (const k of ['cup', 'hat', 'sgt', 'gun', 'cam', 'rkR']) delete bp.off[k]; if (D.off) Object.assign(bp.off, copy(D.off)); if (bp.crew) { bp.crew.auto = !!(D.crew && D.crew.auto); bp.crew.pos = {}; } }
  else if (part === 'hull') { bp.hull = copy(D.hull); bp.run = copy(D.run); bp.drive = D.drive; bp.eng = D.eng; bp.trans = D.trans; if (D.vmax) bp.vmax = D.vmax; else delete bp.vmax; bp.tur.z = lim('tur.z', D.tur.z); if (D.crew) { bp.crew = { ...bp.crew, radio: !!D.crew.radio, pos: {} }; } bp.off = { ...(bp.off || {}) }; for (const k of ['box', 'exh', 'trans', 'rkH', 'rkE']) delete bp.off[k]; }
  else if (part === 'run') { const hadPack = isPack(bp.hull.cab) && bp.drive !== D.drive; bp.run = copy(D.run); bp.drive = D.drive; if (hadPack) bp.hull.cab = 'hatch'; for (const k of ['tl', 'tz', 'bgap', 'bz']) if (bp.run[k]) bp.run[k] *= f; }
  else if (part === 'eng') { bp.eng = D.eng; bp.trans = D.trans; }
  else if (part === 'arm') { bp.hull.t = copy(D.hull.t); bp.hull.mat = D.hull.mat; bp.hull.skirt = D.hull.skirt; bp.tur.t = copy(D.tur.t); bp.tur.mat = D.tur.mat; }
  bp = sanitizeBP(bp); return bp;
}
