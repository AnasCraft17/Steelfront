// Battles for light vehicles only (armed pick-ups, half-tracks, armoured cars, machine-gun carriers): 10 vs 10 and waves of enemies, alone or online.
// They run on the ordinary modes (10 vs 10, survival, co-op) with game.light set: the lists show only light vehicles, the AI drives only light
// vehicles, and a host sends away a heavy one. A player without one is lent one; the vehicle chosen in the garage comes back afterwards.
import { S as CFG, save } from './config.js';
import { GUNS, gunOf } from './design.js';
import { newBlueprint, PRESETS } from './builder.js';
const AI_TYPES = ['tekzpu2', 'tek106', 'tek106b', 'tekzuf', 'tekzur', 'tekdshk', 'tekzpu1', 'tekub32', 'm1025', 'anoa', 'vab', 'sanca',
  'm3ht', 'm3a1', 'm2ht', 'half', 'puma', 'sdkfz222', 'sdkfz221', 'humber', 'staghound', 'ebr90', 'sws', 'sdkfz72', 'sdkfz71', 'pzsptrop', 'sdkfz250', 'sdkfz232', 'saladin', 'brdm2', 'lav25', 'ac100', 'eland90', 'laffly80', 'lvk181'];
const LIGHT = new Set([...AI_TYPES, 'sdkfz9', 'beregcp', 'beregmob', 'aml60', 'wiesel', 'strela10']); // (these the AI cannot fight with)
export const LIGHT_AI = AI_TYPES.filter(k => PRESETS[k]), LOAN = ['tekdshk', 'm2ht'];
export const MM = 50, CAL = 106; // a workshop design on a light vehicle stays light: the thickest plate and the biggest gun
const MODES = { lt10: 'b10', ltw: 'survival', pvplt: 'b10', cooplt: 'coop' };
export const isLt = mode => mode in MODES, baseMode = mode => MODES[mode] || mode;
export function isLight(bp) {
  if (!bp || typeof bp !== 'object' || !LIGHT.has(bp.base) || !bp.hull || !bp.tur || !bp.gun) return false; const own = PRESETS[bp.base].gun.id, big = id => { const g = id && GUNS[id] && gunOf(id); return !!g && id !== own && (g.cal > CAL || !!g.rocket); };
  if (bp.hull.cab !== PRESETS[bp.base].hull.cab) return false; // (another hull put on a light vehicle's name)
  const mm = o => Math.max(0, ...Object.values(o || {}).map(Number).filter(Number.isFinite));
  if (Math.max(mm(bp.hull.t), mm(bp.tur.t), mm(bp.hull.free && bp.hull.free.ft), mm(bp.tur.free && bp.tur.free.ft), +bp.hull.skirt || 0) > MM) return false;
  if (bp.add && (bp.add.sideH === 'com' || bp.add.sideT === 'com') && 360 * (+bp.add.comD || 0.25) > MM) return false; // (thick composite modules)
  return !big(bp.gun.id) && !big(bp.add && bp.add.rk) && !(Array.isArray(bp.guns) && bp.guns.some(g => g && big(g.id)));
}
// the vehicles to choose from in such a battle; L: what the player owns, all: every vehicle
export function lightOf(L, all, loan) { const l = L.filter(v => isLight(v.bp)); return l.length ? l : all.filter(v => v.id === loan); }
const idOf = g => (g.allTanks().find(v => v.on) || {}).id;
export function setLight(g, on) {
  if (on) { if (!g.light) { CFG.lightWas = idOf(g) || null; g.light = true; } fitLight(g); return; }
  if (!g.light) return; g.light = false; g.lightSaid = null; giveBack(g);
}
// the garage's own vehicle again (also at the next start, had the game been closed in the middle of such a battle)
export function giveBack(g) { const was = CFG.lightWas; if (!was) return; CFG.lightWas = null; if (was !== idOf(g)) g.pickVehicle(was); save(); }
// makes sure the chosen vehicle is a light one: the one used last in these modes, else the first the player owns, else one on loan
export function fitLight(g) {
  if (CFG.useBp && isLight(CFG.bp) && g.ownTanks().some(v => v.on)) return null;
  let V = g.ownTanks().filter(v => isLight(v.bp)), lent = false; if (!V.length) { lent = true; V = g.allTanks().filter(v => v.id === LOAN[0]); }
  const v = V.find(q => q.id === CFG.light) || V[0]; g.pickVehicle(v.id); if (!isLight(CFG.bp)) CFG.bp = newBlueprint(v.id); save();
  return g.lightSaid = (lent || !g.hasOwn(v.id) ? 'Dipinjami ' : 'Mode kendaraan ringan: memakai ') + v.name;
}
