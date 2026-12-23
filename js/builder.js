// Tank workshop (sandbox): build a vehicle from nothing, in the spirit of Sprocket. A blueprint (plain JSON, saved
// in the config and later sent over the network) describes
//   - the hull as armour plates: length / width / height, the angle of every plate (upper & lower front, upper &
//     lower rear, sides) and its thickness, optional sponsons over the running gear and side skirts;
//   - the running gear: tracks, wheels (4x4 .. 10x10) or a half-track, wheel count & size, track / tyre width and
//     the suspension (leaf spring, VVSS, Christie, torsion bar, HVSS, hydropneumatic, coil);
//   - the power train: a real engine and transmission, the governed top speed;
//   - the turret (welded box, cast, or a fixed casemate): ring diameter, size, plate angles and thickness, bustle;
//   - the gun: a real tank gun (design.js) with barrel length, muzzle brake, bore evacuator, thermal sleeve.
// buildVehicle() turns it into the same { parts, prof } a stock tank model has, so the vehicle drives, fights,
// breaks and is x-rayed with the game's normal systems. The armour is traced against the real plate planes: a
// shell meets each plate at its true angle, so a sloped plate gives more line-of-sight armour and more ricochets.
//
// Component data (power, mass, gears) from public references (manufacturer pages, Wikipedia, Army Guide);
// values that are not published are estimates.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GUNS, gunOf, gunStats, buildBarrel } from './design.js';

const S = 0.92, K = 1 / S; // model units <-> metres (tank.js)
const D2R = Math.PI / 180;

// ------------------------------------------------------------------------------------------------- catalogues
// kW, rated rpm, dry mass t, type (turbine | diesel | petrol)
export const ENGINES = {
  white160: { name: 'White 160AX (bensin, 147 hp)', kW: 110, rpm: 3000, t: 0.5, type: 'petrol', note: 'Mesin 6 silinder half-track M3.' },
  c7: { name: 'Caterpillar C7 (diesel, 350 hp)', kW: 261, rpm: 2400, t: 0.6, type: 'diesel', note: 'Diesel 6 silinder kendaraan roda 8x8 ringan (Stryker).' },
  gaa: { name: 'Ford GAA V8 (bensin, 500 hp)', kW: 373, rpm: 2600, t: 0.67, type: 'petrol', note: 'V8 18 L, M4A3 Sherman.' },
  v2: { name: 'V-2-34 V12 (diesel, 500 hp)', kW: 368, rpm: 1800, t: 0.75, type: 'diesel', note: 'Diesel aluminium 38,9 L (T-34).' },
  meteor: { name: 'Rolls-Royce Meteor V12 (bensin, 650 hp)', kW: 485, rpm: 2550, t: 0.74, type: 'petrol', note: 'Turunan Merlin (Cromwell, Centurion).' },
  hl230: { name: 'Maybach HL230 P30 V12 (bensin, 700 PS)', kW: 515, rpm: 3000, t: 1.2, type: 'petrol', note: 'V12 23 L, 1.200 kg (Panther, Tiger II).' },
  mtu8v: { name: 'MTU 8V199 TE20 (diesel, 720 hp)', kW: 530, rpm: 2600, t: 1.0, type: 'diesel', note: 'Diesel V8 kendaraan roda 8x8 berat (Boxer).' },
  avds2: { name: 'Continental AVDS-1790-2 (diesel, 750 hp)', kW: 560, rpm: 2400, t: 2.22, type: 'diesel', note: 'V12 berpendingin udara (M60), 2.223 kg.' },
  v92: { name: 'V-92S2F (diesel, 1.130 hp)', kW: 831, rpm: 2000, t: 1.02, type: 'diesel', note: 'V12 turbo (T-90).' },
  avds9: { name: 'AVDS-1790-9A (diesel, 1.200 hp)', kW: 890, rpm: 2400, t: 2.3, type: 'diesel', note: '1.200 hp @2.400 rpm, 2.300 kg.' },
  mb873: { name: 'MTU MB 873 Ka-501 (diesel, 1.500 PS)', kW: 1100, rpm: 2600, t: 2.5, type: 'diesel', note: 'V12 twin-turbo, 1.100 kW @2.600 rpm (Leopard 2). Massa perkiraan.' },
  agt1500: { name: 'Honeywell AGT1500 (turbin gas, 1.500 shp)', kW: 1120, rpm: 3000, t: 1.13, type: 'turbine', note: 'Turbin gas M1 Abrams: ringan, torsi besar dari diam.' },
};
// gears forward / reverse, span = top / first gear speed, tc = torque converter stall ratio (1 = clutch), eff, mass t
export const TRANS = {
  sync5: { name: 'Manual 5M/1R (gaya T-34 akhir)', f: 5, r: 1, span: 7, tc: 1, eff: 0.86, t: 0.6, pivot: 0.6, note: 'Kopling + rem kemudi: belok tajam lambat.' },
  ak7: { name: 'ZF AK 7-200 7M/1R sinkromesh', f: 7, r: 1, span: 9, tc: 1, eff: 0.85, t: 0.9, pivot: 0.8, note: 'Gearbox Panther: kemudi roda gigi.' },
  olvar: { name: 'Maybach OLVAR 8M/4R preselektor', f: 8, r: 4, span: 11, tc: 1, eff: 0.84, t: 1.0, pivot: 0.9, note: 'Semi-otomatis (Tiger I): perpindahan cepat.' },
  cd850: { name: 'Allison CD-850 2M/1R (konverter torsi)', f: 2, r: 1, span: 3.6, tc: 2.2, eff: 0.72, t: 1.9, pivot: 1, note: 'Cross-drive M48/M60.' },
  x1100: { name: 'Allison X1100-3B 4M/2R', f: 4, r: 2, span: 6.1, tc: 1.9, eff: 0.74, t: 1.9, pivot: 1, note: 'Cross-drive M1: kemudi, rem dan gigi dalam satu unit.' },
  hswl354: { name: 'Renk HSWL 354 4M/2R', f: 4, r: 2, span: 6, tc: 2.0, eff: 0.76, t: 2.3, pivot: 1, note: 'Powershift hidrostatik (Leopard 2).' },
  auto6: { name: 'Otomatis 6M/1R (kendaraan roda)', f: 6, r: 1, span: 8, tc: 1.8, eff: 0.84, t: 0.45, pivot: 0, note: 'Transmisi otomatis untuk kendaraan roda / half-track.' },
};
// f = natural frequency Hz, z = damping ratio, bump / droop = wheel travel m, kg = mass per wheel station, dmg
// = how much a road-wheel hit hurts it
export const SUSP = {
  leaf: { name: 'Pegas daun (bogie)', f: 2.1, z: 0.25, bump: 0.1, droop: 0.08, kg: 120, note: 'Sederhana & murah, travel kecil: guncangan keras.' },
  vvss: { name: 'VVSS / Horstmann (bogie pegas volut)', f: 1.8, z: 0.28, bump: 0.15, droop: 0.12, kg: 160, note: 'Bogie luar lambung, mudah diganti (Sherman awal).' },
  christie: { name: 'Christie (pegas koil)', f: 1.15, z: 0.32, bump: 0.4, droop: 0.3, kg: 230, note: 'Travel panjang, cepat di medan berat (T-34, Cromwell). Makan ruang lambung.' },
  torsion: { name: 'Batang torsi', f: 1.25, z: 0.35, bump: 0.38, droop: 0.34, kg: 260, note: 'Standar tank modern (Panther, M1, Leopard 2).' },
  hvss: { name: 'HVSS (pegas volut horizontal)', f: 1.5, z: 0.33, bump: 0.25, droop: 0.2, kg: 220, note: 'Bogie generasi berikut (Sherman E8).' },
  hydro: { name: 'Hidropneumatik', f: 1.0, z: 0.45, bump: 0.45, droop: 0.35, kg: 380, note: 'Paling halus, berat & rumit (Merkava 4, Type 10).' },
  coil: { name: 'Koil independen (roda)', f: 1.4, z: 0.38, bump: 0.3, droop: 0.25, kg: 200, note: 'Suspensi kendaraan roda.' },
};
export const DRIVES = { track: 'Rantai', wheel: 'Roda', half: 'Half-track' };
export const TURRET_TYPES = { box: 'Dilas (kotak)', cast: 'Cor (bulat)', casemate: 'Kasemat (tanpa turret)' };
export const ARMOR_MATS = { rha: 'Baja RHA', comp: 'Komposit' };

// ------------------------------------------------------------------------------------------------- presets
const T = (o) => o;
export const PRESETS = {
  ww2med: T({ name: 'Medium PD II (lereng tajam)', drive: 'track',
    hull: { L: 5.95, W: 1.85, H: 1.2, clr: 0.4, nose: 0.45, rnose: 0.5, ufA: 60, lfA: 53, urA: 47, lrA: 45, sideA: 40, spon: true, mat: 'rha', t: { uf: 45, lf: 45, side: 45, roof: 20, floor: 15, rear: 45 }, skirt: 0, engFront: false },
    run: { n: 5, D: 0.83, tw: 0.5, susp: 'christie', steerAx: 1, halfLen: 0.6 },
    eng: 'v2', trans: 'sync5', vmax: 53,
    tur: { type: 'cast', ring: 1.6, W: 2.2, Lf: 1.2, Lr: 1.35, H: 0.75, fA: 25, sA: 20, rA: 15, z: 0.35, bustle: 0.3, mat: 'rha', t: { f: 90, s: 75, r: 52, u: 20 } },
    gun: { id: 'zis53', L: 54.6, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false } }),
  ww2heavy: T({ name: 'Heavy PD II (kotak tebal)', drive: 'track',
    hull: { L: 6.3, W: 1.85, H: 1.3, clr: 0.47, nose: 0.42, rnose: 0.6, ufA: 10, lfA: 25, urA: 9, lrA: 30, sideA: 0, spon: true, mat: 'rha', t: { uf: 100, lf: 100, side: 80, roof: 25, floor: 25, rear: 80 }, skirt: 0, engFront: false },
    run: { n: 8, D: 0.8, tw: 0.72, susp: 'torsion', steerAx: 1, halfLen: 0.6 },
    eng: 'hl230', trans: 'olvar', vmax: 45,
    tur: { type: 'box', ring: 1.85, W: 2.9, Lf: 1.1, Lr: 1.6, H: 0.85, fA: 0, sA: 0, rA: 0, z: 0.2, bustle: 0, mat: 'rha', t: { f: 120, s: 80, r: 80, u: 25 } },
    gun: { id: 'kwk36', L: 56, brake: 'baffle', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false } }),
  mbt: T({ name: 'MBT modern', drive: 'track',
    hull: { L: 7.9, W: 2.2, H: 1.25, clr: 0.48, nose: 0.4, rnose: 0.55, ufA: 78, lfA: 50, urA: 8, lrA: 30, sideA: 0, spon: true, mat: 'comp', t: { uf: 120, lf: 160, side: 70, roof: 45, floor: 30, rear: 40 }, skirt: 80, engFront: false },
    run: { n: 7, D: 0.7, tw: 0.63, susp: 'torsion', steerAx: 1, halfLen: 0.6 },
    eng: 'agt1500', trans: 'x1100', vmax: 68,
    tur: { type: 'box', ring: 2.16, W: 3.5, Lf: 1.9, Lr: 1.6, H: 0.78, fA: 10, sA: 6, rA: 4, z: 0.25, bustle: 1.25, mat: 'comp', t: { f: 650, s: 250, r: 60, u: 50 } },
    gun: { id: 'rh120', L: 44, brake: 'none', evac: 'auto', sleeve: true, mrs: true }, crew: { auto: false } }),
  sov: T({ name: 'MBT rendah + autoloader', drive: 'track',
    hull: { L: 6.9, W: 2.0, H: 1.15, clr: 0.45, nose: 0.4, rnose: 0.55, ufA: 68, lfA: 55, urA: 15, lrA: 35, sideA: 0, spon: true, mat: 'comp', t: { uf: 210, lf: 200, side: 70, roof: 30, floor: 20, rear: 40 }, skirt: 20, engFront: false },
    run: { n: 6, D: 0.75, tw: 0.58, susp: 'torsion', steerAx: 1, halfLen: 0.6 },
    eng: 'v92', trans: 'sync5', vmax: 60,
    tur: { type: 'cast', ring: 2.0, W: 3.3, Lf: 1.6, Lr: 1.3, H: 0.7, fA: 30, sA: 28, rA: 20, z: 0.15, bustle: 0, mat: 'comp', t: { f: 520, s: 230, r: 80, u: 40 } },
    gun: { id: 'a46', L: 48, brake: 'none', evac: 'auto', sleeve: true, mrs: false }, crew: { auto: true } }),
  td: T({ name: 'Penghancur tank (kasemat)', drive: 'track',
    hull: { L: 6.9, W: 1.9, H: 1.25, clr: 0.45, nose: 0.5, rnose: 0.55, ufA: 55, lfA: 55, urA: 30, lrA: 30, sideA: 30, spon: true, mat: 'rha', t: { uf: 80, lf: 60, side: 40, roof: 25, floor: 20, rear: 40 }, skirt: 5, engFront: false },
    run: { n: 8, D: 0.86, tw: 0.66, susp: 'torsion', steerAx: 1, halfLen: 0.6 },
    eng: 'hl230', trans: 'ak7', vmax: 46,
    tur: { type: 'casemate', ring: 1.8, W: 2.6, Lf: 0.9, Lr: 1.3, H: 0.75, fA: 55, sA: 30, rA: 35, z: 0.9, bustle: 0, mat: 'rha', t: { f: 80, s: 50, r: 40, u: 25 } },
    gun: { id: 'kwk43', L: 71, brake: 'baffle', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false } }),
  wheel8: T({ name: 'Panser roda 8x8', drive: 'wheel',
    hull: { L: 7.6, W: 2.4, H: 1.55, clr: 0.5, nose: 0.4, rnose: 0.7, ufA: 62, lfA: 45, urA: 5, lrA: 30, sideA: 15, spon: true, mat: 'rha', t: { uf: 40, lf: 30, side: 25, roof: 15, floor: 20, rear: 20 }, skirt: 0, engFront: true },
    run: { n: 4, D: 1.25, tw: 0.42, susp: 'coil', steerAx: 2, halfLen: 0.6 },
    eng: 'mtu8v', trans: 'auto6', vmax: 100,
    tur: { type: 'box', ring: 1.8, W: 2.4, Lf: 1.2, Lr: 1.3, H: 0.7, fA: 40, sA: 20, rA: 10, z: -0.2, bustle: 0.6, mat: 'rha', t: { f: 50, s: 30, r: 20, u: 15 } },
    gun: { id: 'l7', L: 52, brake: 'multi', evac: 'auto', sleeve: true, mrs: false }, crew: { auto: true } }),
  half: T({ name: 'Half-track', drive: 'half',
    hull: { L: 6.2, W: 1.85, H: 1.05, clr: 0.4, nose: 0.55, rnose: 0.85, ufA: 40, lfA: 20, urA: 5, lrA: 5, sideA: 10, spon: true, mat: 'rha', t: { uf: 13, lf: 13, side: 8, roof: 6, floor: 6, rear: 8 }, skirt: 0, engFront: true },
    run: { n: 4, D: 0.5, tw: 0.3, susp: 'vvss', steerAx: 1, halfLen: 0.52 },
    eng: 'white160', trans: 'auto6', vmax: 72,
    tur: { type: 'box', ring: 1.3, W: 1.7, Lf: 0.7, Lr: 0.8, H: 0.6, fA: 20, sA: 10, rA: 10, z: -0.6, bustle: 0, mat: 'rha', t: { f: 16, s: 8, r: 8, u: 6 } },
    gun: { id: 'm6_37', L: 53, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false } }),
};
export const newBlueprint = (id = 'mbt') => JSON.parse(JSON.stringify(PRESETS[id] || PRESETS.mbt));

// limits for the editor's sliders and for blueprints from old saves / other players
export const LIMITS = {
  'hull.L': [3.5, 10, 0.05], 'hull.W': [1.2, 2.8, 0.05], 'hull.H': [0.7, 2.0, 0.05], 'hull.clr': [0.25, 0.7, 0.01],
  'hull.nose': [0.1, 0.9, 0.01], 'hull.rnose': [0.1, 0.95, 0.01],
  'hull.ufA': [0, 84, 1], 'hull.lfA': [0, 70, 1], 'hull.urA': [0, 70, 1], 'hull.lrA': [0, 70, 1], 'hull.sideA': [0, 45, 1],
  'hull.t.uf': [5, 700, 1], 'hull.t.lf': [5, 600, 1], 'hull.t.side': [5, 300, 1], 'hull.t.roof': [5, 120, 1], 'hull.t.floor': [5, 120, 1], 'hull.t.rear': [5, 200, 1], 'hull.skirt': [0, 120, 1],
  'run.n': [2, 10, 1], 'run.D': [0.4, 1.5, 0.01], 'run.tw': [0.25, 0.85, 0.01], 'run.steerAx': [1, 2, 1], 'run.halfLen': [0.4, 0.75, 0.01],
  vmax: [15, 120, 1],
  'tur.ring': [1.0, 2.6, 0.01], 'tur.W': [1.3, 4.0, 0.05], 'tur.Lf': [0.5, 2.4, 0.05], 'tur.Lr': [0.5, 2.4, 0.05], 'tur.H': [0.45, 1.3, 0.01],
  'tur.fA': [0, 70, 1], 'tur.sA': [0, 45, 1], 'tur.rA': [0, 45, 1], 'tur.z': [-2.5, 2.5, 0.05], 'tur.bustle': [0, 1.6, 0.05],
  'tur.t.f': [5, 900, 1], 'tur.t.s': [5, 600, 1], 'tur.t.r': [5, 200, 1], 'tur.t.u': [5, 150, 1],
};
const getK = (o, k) => k.split('.').reduce((a, b) => a && a[b], o);
const setK = (o, k, v) => { const p = k.split('.'), l = p.pop(); p.reduce((a, b) => a[b] || (a[b] = {}), o)[l] = v; };
export { getK, setK };
export function sanitizeBP(bp0) {
  const bp = JSON.parse(JSON.stringify(bp0 || {})), D = newBlueprint(PRESETS[bp.base] ? bp.base : 'mbt');
  const fill = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object') { if (!a[k] || typeof a[k] !== 'object') a[k] = {}; fill(a[k], b[k]); } else if (a[k] === undefined || typeof a[k] !== typeof b[k]) a[k] = b[k]; } };
  fill(bp, D);
  for (const [k, [a, b, st]] of Object.entries(LIMITS)) { let v = +getK(bp, k); if (!isFinite(v)) v = getK(D, k); v = Math.min(b, Math.max(a, v)); if (st >= 1) v = Math.round(v); setK(bp, k, v); }
  if (!DRIVES[bp.drive]) bp.drive = 'track'; if (!ENGINES[bp.eng]) bp.eng = D.eng; if (!TRANS[bp.trans]) bp.trans = D.trans; if (!SUSP[bp.run.susp]) bp.run.susp = 'torsion';
  if (!TURRET_TYPES[bp.tur.type]) bp.tur.type = 'box'; if (!GUNS[bp.gun.id]) bp.gun.id = 'rh120';
  const g = gunOf(bp.gun.id); bp.gun.L = Math.min(g.Lmax, Math.max(g.Lmin, +bp.gun.L || g.L));
  if (!['none', 'baffle', 'multi'].includes(bp.gun.brake)) bp.gun.brake = 'none';
  if (!['auto', 'none', 'concentric', 'eccentric'].includes(bp.gun.evac)) bp.gun.evac = 'auto';
  if (bp.drive === 'wheel') bp.run.n = Math.min(bp.run.n, 6);
  bp.name = String(bp.name || 'Rancangan').slice(0, 32);
  if (!ARMOR_MATS[bp.hull.mat]) bp.hull.mat = 'rha'; if (!ARMOR_MATS[bp.tur.mat]) bp.tur.mat = 'rha';
  return bp;
}

// ------------------------------------------------------------------------------------------------- 2D helpers
// convex polygon in the side view (z, y), each vertex carries the label of the edge that starts at it
function clipHalf(poly, inside, cross, clipLab) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ai = inside(a), bi = inside(b);
    if (ai) out.push(a);
    if (ai !== bi) { const I = cross(a, b); out.push({ ...I, e: ai ? clipLab : a.e }); }
  }
  return out;
}
const clipY = (poly, y0, y1, labBot, labTop) => {
  const at = y => (a, b) => { const t = (y - a.y) / (b.y - a.y); return { z: a.z + (b.z - a.z) * t, y }; };
  let p = clipHalf(poly, v => v.y >= y0 - 1e-9, at(y0), labBot);
  p = clipHalf(p, v => v.y <= y1 + 1e-9, at(y1), labTop);
  return p.filter((v, i) => { const w = p[(i + 1) % p.length]; return Math.hypot(v.z - w.z, v.y - w.y) > 1e-4; });
};
function hull2D(pts) { // monotone chain, counter-clockwise
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  up.pop(); lo.pop(); return lo.concat(up);
}

// ------------------------------------------------------------------------------------------------- solids
// A convex solid = faces { pts: [Vector3], lab }. Geometry and armour planes are both made from it.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// side-view polygon extruded across the vehicle: half width hw(y) (a sloped side keeps every face planar)
function prism(poly, hw) {
  const L = poly.map(p => V(hw(p.y), p.y, p.z)), R = poly.map(p => V(-hw(p.y), p.y, p.z)), faces = [];
  faces.push({ pts: L, lab: 'side' }, { pts: R.slice().reverse(), lab: 'side' });
  for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length; faces.push({ pts: [L[i], L[j], R[j], R[i]], lab: poly[i].e }); }
  return faces;
}
// frustum: a convex plan (x, z) at y0, every edge leaning inward by its own slope up to y1 (turrets, casemates)
function frustum(plan, y0, y1, slope, botLab = 'd', topLab = 'u') {
  const n = plan.length, c = plan.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]), H = y1 - y0;
  const lines = plan.map((a, i) => {
    const b = plan[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); let nx = -dz / l, nz = dx / l;
    if ((c[0] - a[0]) * nx + (c[1] - a[1]) * nz < 0) { nx = -nx; nz = -nz; } // inward
    const o = H * Math.tan(slope[i] * D2R); return { p: [a[0] + nx * o, a[1] + nz * o], d: [dx / l, dz / l] };
  });
  const top = plan.map((_, i) => { // vertex i = edge i-1 line x edge i line
    const A = lines[(i - 1 + n) % n], B = lines[i], den = A.d[0] * B.d[1] - A.d[1] * B.d[0];
    if (Math.abs(den) < 1e-6) return B.p;
    const t = ((B.p[0] - A.p[0]) * B.d[1] - (B.p[1] - A.p[1]) * B.d[0]) / den; return [A.p[0] + A.d[0] * t, A.p[1] + A.d[1] * t];
  });
  const bot = plan.map(p => V(p[0], y0, p[1])), tp = top.map(p => V(p[0], y1, p[1])), faces = [];
  faces.push({ pts: bot, lab: botLab }, { pts: tp, lab: topLab });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push({ pts: [bot[i], bot[j], tp[j], tp[i]], lab: i }); }
  return { faces, top };
}
// triangles of a convex solid, wound outward, flat shaded, one colour
function solidGeo(faces, col) {
  const C = new THREE.Vector3(); let n = 0; for (const f of faces) for (const p of f.pts) { C.add(p); n++; } C.divideScalar(n);
  const pos = [];
  for (const f of faces) {
    const P = f.pts; if (P.length < 3) continue;
    const fc = P.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(P.length);
    const nn = new THREE.Vector3().subVectors(P[1], P[0]).cross(new THREE.Vector3().subVectors(P[2], P[0]));
    const flip = nn.dot(fc.clone().sub(C)) < 0;
    for (let i = 1; i + 1 < P.length; i++) { const a = P[0], b = P[i], c = P[i + 1]; if (flip) pos.push(a, c, b); else pos.push(a, b, c); }
  }
  const g = new THREE.BufferGeometry().setFromPoints(pos); g.computeVertexNormals(); return paint(g, col);
}
// armour planes of a convex solid (model units): outward normal n, offset d (n.p = d on the plate)
function solidPlanes(faces, thick, names) {
  const C = new THREE.Vector3(); let n = 0; for (const f of faces) for (const p of f.pts) { C.add(p); n++; } C.divideScalar(n);
  const out = [];
  for (const f of faces) {
    const P = f.pts; if (P.length < 3) continue;
    const nn = new THREE.Vector3(); for (let i = 1; i + 1 < P.length; i++) nn.add(new THREE.Vector3().subVectors(P[i], P[0]).cross(new THREE.Vector3().subVectors(P[i + 1], P[0])));
    if (nn.lengthSq() < 1e-10) continue; nn.normalize();
    if (nn.dot(P[0].clone().sub(C)) < 0) nn.negate();
    const pk = P.map(p => p.clone().multiplyScalar(K)), d = nn.dot(pk[0]);
    out.push({ n: [nn.x, nn.y, nn.z], d, t: Math.round(thick(f.lab)), lab: String(f.lab), name: names(f.lab), area: faceArea(P) });
  }
  return out;
}
function faceArea(P) { const s = new THREE.Vector3(); for (let i = 1; i + 1 < P.length; i++) s.add(new THREE.Vector3().subVectors(P[i], P[0]).cross(new THREE.Vector3().subVectors(P[i + 1], P[0]))); return s.length() / 2; }
const bboxOf = faces => { const b = new THREE.Box3(); for (const f of faces) for (const p of f.pts) b.expandByPoint(p); return b; };
function convexPlate(id, part, faces, thick, names, zone, extra = {}) {
  const planes = solidPlanes(faces, thick, names), b = bboxOf(faces), t = {};
  planes.forEach((p, i) => { t['p' + i] = p.t; });
  return { id, part, planes, t, min: b.min.toArray().map(v => v * K - 0.02), max: b.max.toArray().map(v => v * K + 0.02), type: 'main', zone, ...extra };
}

// ------------------------------------------------------------------------------------------------- small parts
const PAINT = [0.27, 0.2, 0.095], DARK = [0.03, 0.03, 0.028], METAL = [0.16, 0.155, 0.14], RUBBER = [0.022, 0.022, 0.022], GLASS = [0.05, 0.08, 0.09], LAMP = [0.7, 0.7, 0.62];
function paint(g, col) {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (g.attributes.uv) g.deleteAttribute('uv');
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const boxM = (w, h, l, x, y, z, col, ry = 0, rx = 0) => { const g = new THREE.BoxGeometry(w, h, l); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); return paint(g, col); };
const cylX = (r, w, x, y, z, col, seg = 18, r2 = r) => { const g = new THREE.CylinderGeometry(r, r2, w, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return paint(g, col); };
const cylY = (r, h, x, y, z, col, seg = 16) => { const g = new THREE.CylinderGeometry(r, r, h, seg); g.translate(x, y, z); return paint(g, col); };
const cylZ = (r, l, x, y, z, col, seg = 12) => { const g = new THREE.CylinderGeometry(r, r, l, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z); return paint(g, col); };
const merge = gs => { const a = gs.filter(Boolean); return a.length ? mergeGeometries(a, false) : null; };
const toModel = g => { if (g) g.scale(K, K, K); return g; };

// road wheel (dual disc with rubber tyres) / tyre / sprocket / idler, centred at (x, y, z), axis along x
function roadWheel(r, w, x, y, z, dual) {
  const out = [], side = Math.sign(x) || 1;
  const disc = (xc, ww) => { out.push(cylX(r, ww, xc, y, z, RUBBER, 22)); out.push(cylX(r * 0.86, ww + 0.012, xc, y, z, PAINT, 22)); out.push(cylX(r * 0.3, ww + 0.04, xc, y, z, METAL, 12)); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; out.push(cylX(0.022, ww + 0.05, xc, y + Math.cos(a) * r * 0.2, z + Math.sin(a) * r * 0.2, DARK, 6)); } };
  if (dual) { const ww = w * 0.36; disc(x + side * (w * 0.5 - ww / 2), ww); disc(x - side * (w * 0.5 - ww / 2), ww); }
  else disc(x, w * 0.6);
  return merge(out);
}
function tyreWheel(r, w, x, y, z) {
  const out = [], seg = 26, side = Math.sign(x) || 1;
  const prof = [[r * 0.62, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.38], [r, w * 0.38], [r * 0.93, w / 2], [r * 0.62, w / 2]].map(([a, b]) => new THREE.Vector2(a, b));
  const g = new THREE.LatheGeometry(prof, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, z); out.push(paint(g, RUBBER));
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; out.push(boxM(w * 0.9, 0.025, 0.07, x, y + Math.cos(a) * r, z + Math.sin(a) * r, RUBBER, 0, -a)); } // tread blocks
  out.push(cylX(r * 0.63, w * 0.82, x - side * 0.01, y, z, PAINT, 18)); out.push(cylX(r * 0.25, w * 0.95, x + side * 0.02, y, z, METAL, 10));
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; out.push(cylX(0.018, w * 0.98, x + side * 0.03, y + Math.cos(a) * r * 0.18, z + Math.sin(a) * r * 0.18, DARK, 6)); }
  return merge(out);
}
function sprocket(r, w, x, y, z) {
  const out = [cylX(r * 0.92, w * 0.5, x, y, z, METAL, 20), cylX(r * 0.35, w * 0.7, x, y, z, PAINT, 12)];
  const nT = Math.max(10, Math.round(r * 40));
  for (let i = 0; i < nT; i++) { const a = i / nT * Math.PI * 2; out.push(boxM(w * 0.5, 0.06, 0.05, x, y + Math.cos(a) * r, z + Math.sin(a) * r, METAL, 0, -a)); }
  return merge(out);
}
const idler = (r, w, x, y, z) => merge([cylX(r, w * 0.36, x + w * 0.18, y, z, METAL, 20), cylX(r, w * 0.36, x - w * 0.18, y, z, METAL, 20), cylX(r * 0.3, w * 0.8, x, y, z, PAINT, 10)]);

// track belt around a set of circles (side view), at lateral position x, width w, thickness th; u runs along the
// belt (model units / link pitch) so the texture scrolls with the track speed
function beltGeo(circles, x, w, th, pitch) {
  const pts = []; for (const c of circles) for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; pts.push([c.z + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r]); }
  const h = hull2D(pts), path = [];
  // resample at ~5 cm, outward normals
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(l / 0.05));
    for (let j = 0; j < k; j++) path.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
  }
  const N = path.length, nrm = [], sArr = [0];
  for (let i = 0; i < N; i++) {
    const p = path[(i - 1 + N) % N], q = path[(i + 1) % N], dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1;
    nrm.push([dy / l, -dz / l]); // CCW path: right-hand normal points outward
    if (i) sArr.push(sArr[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  }
  const total = sArr[N - 1] + Math.hypot(path[0][0] - path[N - 1][0], path[0][1] - path[N - 1][1]);
  const pos = [], uv = [], nor = [];
  const P = (i, o, xx) => [xx, path[i][1] + nrm[i][1] * o, path[i][0] + nrm[i][0] * o];
  const quad = (A, B, Cc, D, ua, ub, va, vb, n0, n1) => { pos.push(...A, ...B, ...Cc, ...A, ...Cc, ...D); uv.push(ua, va, ub, va, ub, vb, ua, va, ub, vb, ua, vb); for (const n of [n0, n1, n1, n0, n1, n0]) nor.push(...n); };
  const xl = x + w / 2, xr = x - w / 2;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, u0 = sArr[i] / pitch, u1 = (j ? sArr[j] : total) / pitch;
    const no = [0, nrm[i][1], nrm[i][0]], no1 = [0, nrm[j][1], nrm[j][0]], ni = no.map(v => -v), ni1 = no1.map(v => -v);
    quad(P(i, th, xr), P(j, th, xr), P(j, th, xl), P(i, th, xl), u0, u1, 0, 1, no, no1);                 // outer (pads)
    quad(P(i, 0, xl), P(j, 0, xl), P(j, 0, xr), P(i, 0, xr), u0, u1, 0.98, 1, ni, ni1);                  // inner face
    quad(P(i, 0, xl), P(j, 0, xl), P(j, th, xl), P(i, th, xl), u0, u1, 0, 0.04, [1, 0, 0], [1, 0, 0]);   // edges
    quad(P(i, th, xr), P(j, th, xr), P(j, 0, xr), P(i, 0, xr), u0, u1, 0, 0.04, [-1, 0, 0], [-1, 0, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return { geo: g, top: Math.max(...path.map(p => p[1])) + th, len: total };
}
let trackTex = null;
function trackTexture() {
  if (trackTex || typeof document === 'undefined') return trackTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#1b1a18'; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#2d2b27'; x.fillRect(4, 4, 56, 56);                 // link plate
  x.fillStyle = '#3a3731'; x.fillRect(22, 2, 20, 60);                // centre guide / grouser
  x.fillStyle = '#0d0d0c'; x.fillRect(0, 0, 64, 4); x.fillRect(0, 60, 64, 4); // gaps between links (pins)
  x.fillStyle = '#4a4640'; for (const yy of [8, 52]) for (const xx of [8, 52]) x.fillRect(xx - 3, yy - 3, 6, 6); // end connectors
  trackTex = new THREE.CanvasTexture(c); trackTex.wrapS = trackTex.wrapT = THREE.RepeatWrapping; trackTex.colorSpace = THREE.SRGBColorSpace; trackTex.anisotropy = 4;
  return trackTex;
}

// ------------------------------------------------------------------------------------------------- the build
const HULL_NAMES = { floor: 'Lantai lambung', lf: 'Pelat depan bawah', uf: 'Glacis (depan atas)', roof: 'Atap lambung', deck: 'Atap lambung', ur: 'Pelat belakang atas', lr: 'Pelat belakang bawah', side: 'Samping lambung', sfloor: 'Lantai sponson' };
const TUR_NAMES = { f: 'Depan', fc: 'Pipi', s: 'Samping', rc: 'Belakang', r: 'Belakang', u: 'Atap', d: 'Lantai' };
const AREAL = 7.85 / 1000; // t per m2 per mm of steel
const matK = m => m === 'comp' ? 0.5 : 1; // composite: about half the weight for the same protection against KE

export function buildVehicle(bp0, opts = {}) {
  const bp = sanitizeBP(bp0), h = bp.hull, r = bp.run, tu = bp.tur, drive = bp.drive;
  const E = ENGINES[bp.eng], TR = TRANS[bp.trans], SU = drive === 'wheel' && r.susp !== 'hydro' ? SUSP.coil : SUSP[r.susp];
  const hullG = [], turG = [], parts = {}, plates = [], modules = [], stations = [], warn = [];
  const mass = { armour: 0, structure: 0, engine: E.t, trans: TR.t, susp: 0, tracks: 0, wheels: 0, gun: 0, turret: 0, crew: 0.4, ammo: 0, fuel: 0.9, misc: 1.2 };
  const mat = opts.mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.12 });
  // ---------------- running gear layout
  const trackT = drive === 'wheel' ? 0 : 0.075, tw = r.tw, gap = 0.04;
  const L = h.L, yb = h.clr, yt = h.clr + h.H, W = h.W;
  const trackX = W / 2 + gap + tw / 2;
  let runTop = 0, belt = null, beltLen = 0, roadZ = [];
  const wheelR = r.D / 2;
  if (drive === 'track' || drive === 'half') {
    const rs = Math.max(0.26, Math.min(0.42, wheelR * 0.8)), ri = Math.max(0.24, Math.min(0.4, wheelR * 0.75));
    const zF = drive === 'half' ? -L / 2 + L * r.halfLen : L / 2 - 0.12 - rs * 0.4; // half-track: drive sprocket at the front of the rear track unit
    const zR = -(L / 2 - 0.12 - ri * 0.4);
    const sprFront = drive === 'half' || !h.engFront ? true : false; // a rear engine still drives front sprockets on most tanks
    const yS = trackT + Math.max(wheelR, rs) + 0.18, yI = trackT + Math.max(wheelR, ri) + 0.14;
    const zA = zR + ri + wheelR * 0.7, zB = zF - rs - wheelR * 0.7, n = r.n;
    for (let i = 0; i < n; i++) roadZ.push(n === 1 ? (zA + zB) / 2 : zA + (zB - zA) * i / (n - 1));
    const circ = [{ z: zF, y: sprFront ? yS : yI, r: (sprFront ? rs : ri) }, { z: zR, y: sprFront ? yI : yS, r: sprFront ? ri : rs }];
    for (const z of roadZ) circ.push({ z, y: trackT + wheelR, r: wheelR });
    // return rollers under the top run when the road wheels are small
    const topY = Math.max(circ[0].y + circ[0].r, circ[1].y + circ[1].r), rollers = [];
    if (topY - (trackT + 2 * wheelR) > 0.12) { const nR = Math.max(2, Math.min(4, Math.round((zF - zR) / 1.6))); for (let i = 1; i <= nR; i++) { const z = zR + (zF - zR) * i / (nR + 1); rollers.push({ z, y: topY - 0.11, r: 0.11 }); } }
    belt = { circ: circ.concat(rollers), x: trackX };
    // stations (rear -> front): idler/sprocket, road wheels, front
    const st = [{ z: zR, y: circ[1].y, r: 0, rr: circ[1].r, road: false, kind: sprFront ? 'idler' : 'sprocket' }];
    for (const z of roadZ) st.push({ z, y: trackT + wheelR, r: wheelR, road: true, kind: 'road' });
    st.push({ z: zF, y: circ[0].y, r: 0, rr: circ[0].r, road: false, kind: sprFront ? 'sprocket' : 'idler' });
    if (drive === 'half') st.push({ z: L / 2 - Math.max(0.5, h.L * 0.13), y: 0.46, r: 0.46, road: true, kind: 'tyre', steer: 1 });
    stations.push(...st);
    for (const ro of rollers) for (const s of [1, -1]) hullG.push(cylX(ro.r, tw * 0.5, s * trackX, ro.y, ro.z, METAL, 12));
    const bL = beltGeo(belt.circ, trackX, tw, trackT, 0.17); runTop = bL.top; beltLen = bL.len;
    mass.tracks = 2 * beltLen * tw * 0.3; mass.wheels = 2 * (r.n * (0.06 + 0.25 * r.D * r.D) + 0.2 + 0.6 * r.D * r.D);
    mass.susp = 2 * r.n * SU.kg / 1000;
    if (drive === 'half') { mass.wheels += 0.4; }
  } else {
    const n = r.n, zA = -L / 2 + wheelR + 0.45, zB = L / 2 - wheelR - Math.max(0.6, L * 0.12);
    // axles: evenly in two groups when there are 4 or more (8x8 style), else evenly
    for (let i = 0; i < n; i++) roadZ.push(n === 1 ? 0 : zA + (zB - zA) * i / (n - 1));
    if (n >= 4) { const mid = (zA + zB) / 2; roadZ = roadZ.map(z => z + Math.sign(z - mid) * 0.15); }
    roadZ.forEach((z, i) => stations.push({ z, y: wheelR, r: wheelR, road: true, kind: 'tyre', steer: i >= n - r.steerAx ? (i === n - 1 ? 1 : 0.55) : 0 }));
    runTop = r.D + 0.06;
    mass.wheels = 2 * n * (0.08 + 0.22 * r.D * r.D); mass.susp = 2 * n * SU.kg / 1000 * 1.2;
  }
  // ---------------- hull: side profile, two bodies (lower between the tracks, upper over them)
  const yn = yb + h.nose * h.H, yr = yb + h.rnose * h.H, zN = L / 2, zR0 = -L / 2;
  let zfT = zN - (yt - yn) * Math.tan(h.ufA * D2R), zfB = zN - (yn - yb) * Math.tan(h.lfA * D2R);
  let zrT = zR0 + (yt - yr) * Math.tan(h.urA * D2R), zrB = zR0 + (yr - yb) * Math.tan(h.lrA * D2R);
  if (zfT - zrT < 1.2) { warn.push('Pelat depan/belakang terlalu landai untuk panjang lambung: atap lambung dipendekkan.'); const m = (zfT + zrT) / 2; zfT = Math.max(zfT, m + 0.6); zrT = Math.min(zrT, m - 0.6); }
  if (zfB - zrB < 1.0) { const m = (zfB + zrB) / 2; zfB = Math.max(zfB, m + 0.5); zrB = Math.min(zrB, m - 0.5); }
  const side = [{ z: zrB, y: yb, e: 'floor' }, { z: zfB, y: yb, e: 'lf' }, { z: zN, y: yn, e: 'uf' }, { z: zfT, y: yt, e: 'roof' }, { z: zrT, y: yt, e: 'ur' }, { z: zR0, y: yr, e: 'lr' }];
  let ys = h.spon ? Math.max(yb + 0.15, runTop + 0.05) : yb + 0.6 * h.H;
  if (ys > yt - 0.2) { if (h.spon) warn.push('Lambung lebih rendah dari rantai/roda: sponson menabrak roda. Tinggikan lambung atau kecilkan roda.'); ys = yt - 0.2; }
  const Wu = h.spon ? W + 2 * (gap + tw) + 0.02 : W, sa = Math.tan(h.sideA * D2R);
  const lowerP = clipY(side, yb, ys, 'floor', 'deck'), upperP = clipY(side, ys, yt, 'sfloor', 'roof');
  const lowFaces = prism(lowerP, () => W / 2), upFaces = prism(upperP, y => Math.max(0.3, Wu / 2 - (y - ys) * sa));
  const ht = { floor: h.t.floor, lf: h.t.lf, uf: h.t.uf, roof: h.t.roof, deck: h.t.roof, ur: h.t.rear, lr: h.t.rear, side: h.t.side, sfloor: Math.min(h.t.floor, 20) };
  const hullCe = h.mat === 'comp' ? 1.6 : 1;
  hullG.push(solidGeo(lowFaces, PAINT), solidGeo(upFaces, PAINT));
  plates.push(convexPlate('hull', 'hull', lowFaces, l => ht[l], l => HULL_NAMES[l] || 'Lambung', 'Lambung', { ceMul: hullCe }));
  plates.push(convexPlate('hullU', 'hull', upFaces, l => ht[l], l => HULL_NAMES[l] || 'Lambung', 'Lambung atas', { ceMul: hullCe }));
  for (const f of [...lowFaces, ...upFaces]) if (f.lab !== 'deck') mass.armour += faceArea(f.pts) * (ht[f.lab] || 20) * AREAL * matK(h.mat);
  const vol = (zfT - zrT + zN - zR0) / 2 * W * h.H;
  mass.structure = vol * 0.12;
  // the roof at the turret: x-limit and the deck height
  const roofZ = [zrT, zfT];
  // ---------------- hull details
  const hw = y => Math.max(0.3, Wu / 2 - (y - ys) * sa);
  // lights, tow hooks, driver's hatch & periscopes, engine deck grille, exhausts, tool boxes
  const dz = h.engFront ? zrT + 0.35 : zfT - 0.55, dx = 0.42 * (W / 2);
  for (const s of [1, -1]) {
    hullG.push(cylZ(0.09, 0.12, s * (W / 2 - 0.15), yn + (yt - yn) * 0.35 + 0.05, zN - (yt - yn) * 0.35 * Math.tan(h.ufA * D2R) + 0.06, METAL, 12));
    hullG.push(cylZ(0.07, 0.02, s * (W / 2 - 0.15), yn + (yt - yn) * 0.35 + 0.05, zN - (yt - yn) * 0.35 * Math.tan(h.ufA * D2R) + 0.125, LAMP, 12));
    hullG.push(boxM(0.08, 0.12, 0.2, s * (W / 2 - 0.3), yb + 0.08, zfB + 0.02, METAL));
    hullG.push(boxM(0.08, 0.12, 0.2, s * (W / 2 - 0.3), yb + 0.08, zrB - 0.02, METAL));
  }
  hullG.push(cylY(0.3, 0.06, dx, yt + 0.03, dz, PAINT, 18));
  for (let i = 0; i < 3; i++) hullG.push(boxM(0.16, 0.08, 0.06, dx + (i - 1) * 0.18, yt + 0.06, dz + 0.32, GLASS));
  const gz0 = h.engFront ? zfT - 1.7 : zrT + 0.15, gz1 = h.engFront ? zfT - 0.2 : zrT + 1.6;
  hullG.push(boxM(Math.min(1.6, W * 0.8), 0.03, Math.max(0.3, gz1 - gz0), 0, yt + 0.015, (gz0 + gz1) / 2, DARK));
  for (let i = 0; i < 8; i++) hullG.push(boxM(Math.min(1.6, W * 0.8), 0.035, 0.03, 0, yt + 0.025, gz0 + (gz1 - gz0) * (i + 0.5) / 8, METAL));
  for (const s of [1, -1]) {
    const ex = h.engFront ? [hw(yt) - 0.1, yt - 0.25, zfT - 0.9] : [s * 0.45, (yr + yt) / 2, zR0 + (yt - (yr + yt) / 2) * Math.tan(h.urA * D2R) - 0.08];
    if (h.engFront) hullG.push(cylY(0.07, 0.5, s * ex[0], ex[1] + 0.3, ex[2], DARK, 10)); else hullG.push(cylZ(0.09, 0.25, ex[0], ex[1], ex[2], DARK, 12));
    hullG.push(boxM(0.25, 0.22, 0.9, s * (hw(yt) - 0.15), yt + 0.11, (zrT + zfT) / 2 - 0.4, PAINT));
  }
  // fenders over the tracks when there are no sponsons; mud flaps; wheel arches for wheels
  if (drive !== 'wheel' && !h.spon) for (const s of [1, -1]) hullG.push(boxM(tw + 0.06, 0.025, L * 0.97, s * trackX, runTop + 0.04, 0, PAINT));
  if (drive !== 'track') for (const st of stations.filter(q => q.kind === 'tyre')) for (const s of [1, -1]) {
    const R = st.r + 0.06, x = s * trackX, ya = Math.max(st.y + R * 0.35, ys + 0.02);
    hullG.push(boxM(tw + 0.08, 0.03, R * 1.4, x, ya + 0.02, st.z, PAINT));
    if (!h.spon) hullG.push(boxM(0.05, ya - (st.y) , 0.08, s * (W / 2 + 0.02), (ya + st.y) / 2, st.z, METAL));
  }
  // side skirts (spaced armour over the upper run)
  if (h.skirt > 0 && drive !== 'wheel') for (const s of [1, -1]) {
    const x = s * (trackX + tw / 2 + 0.05), y0 = runTop * 0.42, y1 = Math.min(ys + 0.02, runTop + 0.05), z0 = -L * 0.46;
    const zz1 = drive === 'half' ? roadZ[roadZ.length - 1] + wheelR + 0.4 : L * 0.46;
    hullG.push(boxM(Math.max(0.012, h.skirt / 1000), y1 - y0, zz1 - z0, x, (y0 + y1) / 2, (z0 + zz1) / 2, PAINT));
    plates.push({ id: 'skirt' + (s > 0 ? 'L' : 'R'), part: 'hull', min: [(x - 0.03) * K, y0 * K, z0 * K], max: [(x + 0.03) * K, y1 * K, zz1 * K], t: { f: h.skirt, b: h.skirt, s: h.skirt, u: h.skirt, d: h.skirt }, type: 'spaced', zone: 'Rok samping' });
    mass.armour += (y1 - y0) * (zz1 - z0) * h.skirt * AREAL * 0.8;
  }
  // ---------------- turret / casemate
  const g = gunOf(bp.gun.id), d = { ...bp.gun, gun: bp.gun.id }, gs = gunStats(d), cal = gs.cal / 1000;
  const casemate = tu.type === 'casemate';
  const ty0 = yt, tz = casemate ? Math.min(zfT - tu.Lf, Math.max(zrT + tu.Lr, tu.z)) : Math.min(zfT + 0.6, Math.max(zrT - 0.4, tu.z));
  const H = tu.H, Wt = tu.W, tf = tu.t, tcMul = tu.mat === 'comp' ? 1.6 : 1;
  let plan, slope, labs;
  if (tu.type === 'cast') {
    plan = []; slope = []; labs = []; const N = 16;
    for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), e = 0.75;
      plan.push([Math.sign(sn) * Math.pow(Math.abs(sn), e) * Wt / 2, tz + Math.sign(c) * Math.pow(Math.abs(c), e) * (c > 0 ? tu.Lf : tu.Lr)]); }
    for (let i = 0; i < N; i++) { const a = (i + 1) / N * Math.PI * 2, c = Math.cos(a); const lab = c > 0.8 ? 'f' : c > 0.35 ? 'fc' : c > -0.5 ? 's' : 'r'; labs.push(lab); slope.push(lab === 'f' ? tu.fA : lab === 'fc' ? (tu.fA + tu.sA) / 2 : lab === 's' ? tu.sA : tu.rA); }
  } else {
    const c = Math.min(Wt, tu.Lf) * 0.22, cr = Math.min(Wt, tu.Lr) * 0.1;
    plan = [[Wt / 2 - c, tz + tu.Lf], [-Wt / 2 + c, tz + tu.Lf], [-Wt / 2, tz + tu.Lf - c], [-Wt / 2, tz - tu.Lr + cr], [-Wt / 2 + cr, tz - tu.Lr], [Wt / 2 - cr, tz - tu.Lr], [Wt / 2, tz - tu.Lr + cr], [Wt / 2, tz + tu.Lf - c]];
    labs = ['f', 'fc', 's', 'rc', 'r', 'rc', 's', 'fc'];
    slope = labs.map(l => l === 'f' ? tu.fA : l === 'fc' ? (tu.fA + tu.sA) / 2 : l === 's' ? tu.sA : tu.rA);
  }
  // keep the roof from closing up: limit the slopes to what the height allows
  const maxIn = Math.min(Wt, tu.Lf + tu.Lr) * 0.4;
  slope = slope.map(a => Math.min(a, Math.atan(maxIn / H) / D2R));
  const tth = l => ({ f: tf.f, fc: Math.round(tf.f * 0.85), s: tf.s, rc: tf.r, r: tf.r, u: tf.u, d: casemate ? h.t.floor : 40 })[l];
  const tierTop = tu.type === 'cast' ? ty0 + H * 0.6 : ty0 + H;
  const t1 = frustum(plan, ty0, tierTop, slope, 'd', 'u');
  let turFaces = t1.faces.map(f => ({ ...f, lab: typeof f.lab === 'number' ? labs[f.lab] : f.lab }));
  let turFaces2 = null;
  if (tu.type === 'cast') { // rounded upper tier
    const t2 = frustum(t1.top, tierTop, ty0 + H, t1.top.map(() => Math.min(55, Math.atan(maxIn * 0.6 / (H * 0.4)) / D2R)), 'd', 'u');
    turFaces = turFaces.filter(f => f.lab !== 'u');
    turFaces2 = t2.faces.filter(f => f.lab !== 'd').map(f => ({ ...f, lab: typeof f.lab === 'number' ? labs[f.lab] : f.lab }));
  }
  const tPart = casemate ? 'hull' : 'turret';
  const tGeo = [solidGeo(turFaces, PAINT)]; if (turFaces2) tGeo.push(solidGeo(turFaces2, PAINT));
  (casemate ? hullG : turG).push(...tGeo);
  plates.push(convexPlate(casemate ? 'casemate' : 'turret', tPart, turFaces, tth, l => (casemate ? 'Kasemat ' : 'Turret ') + (TUR_NAMES[l] || '').toLowerCase(), casemate ? 'Kasemat' : 'Turret', { ceMul: tcMul }));
  if (turFaces2) plates.push(convexPlate('turretTop', 'turret', turFaces2, tth, l => 'Turret ' + (TUR_NAMES[l] || '').toLowerCase() + ' (atas)', 'Turret', { ceMul: tcMul }));
  for (const f of [...turFaces, ...(turFaces2 || [])]) if (f.lab !== 'd' || casemate) mass.armour += faceArea(f.pts) * tth(f.lab) * AREAL * matK(tu.mat);
  // bustle
  const bl = casemate ? 0 : tu.bustle;
  if (bl > 0.15) {
    const bw = Wt * 0.86 / 2, by0 = ty0 + H * 0.18, by1 = ty0 + H * (tu.type === 'cast' ? 0.85 : 0.96), zb1 = tz - tu.Lr + 0.15, zb0 = zb1 - bl - 0.15;
    const bplan = [[bw, zb1], [-bw, zb1], [-bw, zb0 + 0.12], [-bw + 0.12, zb0], [bw - 0.12, zb0], [bw, zb0 + 0.12]];
    const bf = frustum(bplan, by0, by1, [0, 5, 10, 8, 10, 5]).faces.map(f => ({ ...f, lab: typeof f.lab === 'number' ? ['f', 's', 'rc', 'r', 'rc', 's'][f.lab] : f.lab }));
    turG.push(solidGeo(bf, PAINT));
    const bth = l => ({ f: tf.r, s: Math.min(tf.s, 60), rc: Math.min(tf.r, 40), r: Math.min(tf.r, 40), u: Math.min(tf.u, 30), d: 20 })[l];
    plates.push(convexPlate('bustle', 'turret', bf, bth, l => 'Bustle ' + (TUR_NAMES[l] || '').toLowerCase(), 'Bustle (rak amunisi)'));
    for (const f of bf) mass.armour += faceArea(f.pts) * bth(f.lab) * AREAL;
    turG.push(boxM(Wt * 0.8, 0.04, 0.04, 0, by1 + 0.12, zb0 - 0.03, METAL));
    for (const s of [1, -1]) turG.push(boxM(0.04, 0.04, bl, s * (bw + 0.03), by1 + 0.12, zb0 + bl / 2, METAL));
  }
  // turret ring
  if (!casemate) { turG.push(cylY(tu.ring / 2 + 0.05, 0.06, 0, ty0 + 0.01, tz, METAL, 28)); hullG.push(cylY(tu.ring / 2 + 0.12, 0.04, 0, yt + 0.02, tz, PAINT, 28)); }
  if (tu.ring > hw(yt) * 2 + 0.05 && !casemate) warn.push('Cincin turret lebih lebar dari atap lambung.');
  if (tu.ring + 0.2 > Wt && !casemate) warn.push('Turret lebih sempit dari cincinnya.');
  // roof equipment: cupola, hatches, sights, smoke launchers (modern guns), antennas
  const roofY = ty0 + H, rz = tz - tu.Lr * 0.25, eqG = casemate ? hullG : turG;
  const cx = -Math.min(Wt * 0.25, 0.65), lx = Math.min(Wt * 0.25, 0.6);
  eqG.push(cylY(0.36, 0.22, cx, roofY + 0.08, rz, PAINT, 18)); eqG.push(cylY(0.3, 0.05, cx, roofY + 0.21, rz, PAINT, 18));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; eqG.push(boxM(0.1, 0.06, 0.04, cx + Math.sin(a) * 0.34, roofY + 0.14, rz + Math.cos(a) * 0.34, GLASS, a)); }
  eqG.push(cylY(0.3, 0.05, lx, roofY + 0.0, rz - 0.1, PAINT, 16));
  const sightZ = tz + tu.Lf - Math.max(0.4, H * Math.tan(slope[0] * D2R) + 0.35);
  eqG.push(boxM(0.3, 0.24, 0.38, cx * 0.9, roofY + 0.1, sightZ, PAINT)); eqG.push(boxM(0.22, 0.12, 0.02, cx * 0.9, roofY + 0.13, sightZ + 0.2, GLASS));
  if (g.era !== 'ww2') for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const gg = new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10); gg.rotateX(Math.PI / 2 - 0.45); gg.rotateY(s * 0.5); gg.translate(s * (Wt / 2 - 0.25) - s * i * 0.1, ty0 + H * 0.7, tz + tu.Lf * 0.55 - i * 0.04); eqG.push(paint(gg, METAL)); }
  for (const s of [1, -1]) eqG.push(cylY(0.012, 1.6, s * Wt * 0.36, roofY + 0.8, tz - tu.Lr + 0.3, DARK, 6));
  if (g.era === 'ww2' && !casemate) eqG.push(cylY(0.06, 0.08, 0, roofY + 0.03, tz - tu.Lr * 0.55, METAL, 10)); // ventilator
  // ---------------- gun mount
  const gy = ty0 + H * (casemate ? 0.5 : 0.46);
  // the turret's front face at the gun's height (the frustum leans in)
  const fz = tz + tu.Lf - (gy - ty0) * Math.tan(slope[0] * D2R);
  const pivZ = fz - Math.max(0.25, cal * 3.2);
  const mw = 0.36 + cal * 2.6, mh = 0.32 + cal * 1.6, mz0 = pivZ - 0.2, mz1 = fz + 0.12 + cal * 1.2;
  const mant = [];
  { const rr = (z, s) => [V(-mw / 2 * s, gy - mh / 2 * s, z), V(mw / 2 * s, gy - mh / 2 * s, z), V(mw / 2 * s, gy + mh / 2 * s, z), V(-mw / 2 * s, gy + mh / 2 * s, z)];
    const A = rr(mz0, 1), B = rr(mz1 - 0.06, 1), C = rr(mz1, 0.85), faces = [{ pts: A, lab: 'b' }, { pts: C, lab: 'f' }];
    for (const [P1, P2] of [[A, B], [B, C]]) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; faces.push({ pts: [P1[i], P1[j], P2[j], P2[i]], lab: 's' }); }
    mant.push(solidGeo(faces, PAINT)); }
  mant.push(cylZ(0.05, 0.16, -mw / 2 + 0.08, gy - 0.05, mz1 + 0.02, DARK, 8)); // coax port
  const tubeL = gs.lengthM, muzzleAhead = 0.68 * tubeL, visL = Math.max(0.6, pivZ + muzzleAhead - mz1);
  const gunPivot = V(0, gy * K, pivZ * K), Pm = { gunPivot };
  const br = buildBarrel(d, Pm, mz1 * K - 0.02, visL);
  // ---------------- crew & modules (hull frame, metres)
  const zin0 = Math.max(zrB, zrT) - 0.0, zin1 = Math.min(zfB, zfT);
  const xin = W / 2 - 0.1, y0i = yb + 0.08, y1i = yt - 0.08;
  const box3 = (id, name, part, x0, x1, y0, y1, z0, z1, ex = {}) => modules.push({ id, name, part, min: [Math.min(x0, x1) * K, y0 * K, Math.min(z0, z1) * K], max: [Math.max(x0, x1) * K, y1 * K, Math.max(z0, z1) * K], hp: 100, ...ex });
  const eL = 1.0 + E.kW / 1100 * 0.8 + (E.type === 'turbine' ? -0.2 : 0);
  const front = zin1 - 0.15, rear = zin0 + 0.15;
  if (h.engFront) {
    box3('engine', 'Mesin', 'hull', xin * 0.95, 0.05, y0i, Math.min(y1i, y0i + 1.0), front - eL, front, {});
    box3('trans', 'Transmisi', 'hull', xin * 0.9, -xin * 0.9, y0i, y0i + 0.55, front + 0.02, front + 0.4);
    box3('driver', 'Pengemudi', 'hull', -0.05, -Math.min(xin, 0.85), y0i, Math.min(y1i, y0i + 0.95), front - 1.0, front, { crew: true });
  } else {
    box3('engine', 'Mesin', 'hull', xin * 0.95, -xin * 0.95, y0i, Math.min(y1i, y0i + 1.0), rear + 0.35, rear + 0.35 + eL);
    box3('trans', 'Transmisi', 'hull', xin * 0.95, -xin * 0.95, y0i, y0i + 0.7, rear, rear + 0.35);
    box3('driver', 'Pengemudi', 'hull', Math.min(xin, 0.85), 0.05, y0i, Math.min(y1i, y0i + 0.95), front - 1.0, front, { crew: true });
  }
  const mid0 = h.engFront ? rear + 1.1 : rear + 0.45 + eL, mid1 = h.engFront ? front - eL - 0.1 : front - 1.05;
  const fuelZ = h.engFront ? [rear + 0.1, rear + 1.0] : [front - 1.0, front - 0.2];
  box3('fuelL', 'Tangki BBM kiri', 'hull', xin, xin - 0.55, y0i + 0.1, Math.min(y1i, y0i + 0.85), fuelZ[0], fuelZ[1]);
  box3('fuelR', 'Tangki BBM kanan', 'hull', -xin, -xin + 0.55, y0i + 0.1, Math.min(y1i, y0i + 0.85), fuelZ[0], fuelZ[1]);
  const am0 = Math.min(mid0, mid1 - 0.6), am1 = Math.max(mid1, am0 + 0.6);
  box3('hullAmmo', 'Amunisi lambung', 'hull', xin, xin - 0.6, y0i, y0i + 0.65, am0, (am0 + am1) / 2, { rack: 'hull1' });
  box3('hullAmmo2', 'Amunisi lambung (rak tambahan)', 'hull', -xin, -xin + 0.6, y0i, y0i + 0.7, am0, am1, { rack: 'hull2' });
  const ringR = casemate ? 0.8 : tu.ring / 2;
  box3('turretDrive', casemate ? 'Dudukan meriam' : 'Penggerak turret', 'hull', ringR * 0.7, -ringR * 0.7, yt - 0.35, yt - 0.04, tz - ringR * 0.5, tz + ringR * 0.5);
  // turret crew: gunner right-front, commander right-rear, loader left (or an autoloader carousel in the hull floor)
  const cp = casemate ? 'hull' : 'turret', cy0 = casemate ? y0i + 0.2 : yt - 0.35, cy1 = Math.min(ty0 + H - 0.05, cy0 + 1.0);
  const tx = Math.max(0.35, Math.min(Wt / 2, ringR + 0.2) - 0.1);
  box3('gunner', 'Penembak', cp, -0.25, -tx, cy0, cy1, pivZ - 1.0, pivZ - 0.1, { crew: true });
  box3('commander', 'Komandan', cp, -0.3, -tx, cy0 + 0.1, Math.min(ty0 + H + 0.05, cy1 + 0.1), pivZ - 2.0, pivZ - 1.05, { crew: true });
  if (bp.crew.auto) box3('loader', 'Pengisi otomatis (autoloader)', 'hull', ringR * 0.8, -ringR * 0.8, y0i, y0i + 0.35, tz - ringR * 0.8, tz + ringR * 0.8, { crew: false });
  else box3('loader', 'Pengisi', cp, 0.25, tx, cy0, cy1, pivZ - 1.5, pivZ - 0.3, { crew: true });
  const brL = Math.max(0.8, 1.0 + cal * 7);
  box3('breech', 'Sungsang meriam', 'turret', -Math.max(0.2, cal * 2.4), Math.max(0.2, cal * 2.4), gy - 0.22, gy + 0.22, pivZ - brL, pivZ + 0.3);
  if (bl > 0.15) box3('ammoRack', 'Rak amunisi bustle', 'turret', -Wt * 0.38, Wt * 0.38, ty0 + H * 0.25, ty0 + H * 0.85, tz - tu.Lr + 0.05 - bl, tz - tu.Lr + 0.05, { rack: 'ready' });
  else if (casemate) box3('ammoRack', 'Rak amunisi siap pakai', 'hull', 0.25, xin, cy0, cy1, pivZ - 2.3, pivZ - 1.6, { rack: 'ready' });
  else box3('ammoRack', 'Rak amunisi siap pakai', 'turret', 0.2, tx, ty0 + 0.05, ty0 + H * 0.8, tz - tu.Lr + 0.15, tz - tu.Lr + 0.15 + 0.55, { rack: 'ready' });
  // ---------------- other plates
  plates.push({ id: 'mantlet', part: 'gun', min: [-mw / 2 * K, (gy - mh / 2) * K, mz0 * K], max: [mw / 2 * K, (gy + mh / 2) * K, mz1 * K], t: { f: Math.round(tf.f * 0.8), b: 150, s: Math.round(tf.f * 0.4), u: Math.round(tf.f * 0.4), d: Math.round(tf.f * 0.4) }, type: 'main', module: 'breech', zone: 'Mantlet', ceMul: tcMul });
  plates.push({ id: 'barrel', part: 'barrel', min: [-br.rOut, gy * K - br.rOut, mz1 * K], max: [br.rOut, gy * K + br.rOut, br.muzzleZ], t: { f: 50, b: 50, s: 50, u: 50, d: 50 }, type: 'ext', module: 'barrel', zone: 'Laras meriam' });
  if (!casemate) plates.push({ id: 'ring', part: 'turret', min: [-ringR * K, (ty0 - 0.02) * K, (tz - ringR) * K], max: [ringR * K, (ty0 + 0.12) * K, (tz + ringR) * K], t: { f: Math.round(tf.f * 0.25), b: 40, s: Math.round(tf.s * 0.4), u: 60, d: 60 }, type: 'main', weak: true, zone: 'Celah turret ring' });
  plates.push({ id: 'gps', part: casemate ? 'hull' : 'turret', min: [(cx * 0.9 - 0.18) * K, roofY * K, (sightZ - 0.2) * K], max: [(cx * 0.9 + 0.18) * K, (roofY + 0.24) * K, (sightZ + 0.2) * K], t: { f: 20, b: 20, s: 20, u: 20, d: 20 }, type: 'ext', module: 'optics', zone: 'Optik penembak' });
  const rgName = drive === 'wheel' ? 'Roda' : 'Track';
  for (const s of [1, -1]) {
    const x0 = (trackX - tw / 2 - 0.02) * s, x1 = (trackX + tw / 2 + 0.02) * s;
    const zs = stations.filter(q => q.kind !== 'tyre' || drive === 'wheel').map(q => q.z), za = Math.min(...zs) - 0.45, zb = Math.max(...zs) + 0.45;
    plates.push({ id: 'track' + (s > 0 ? 'L' : 'R'), part: 'hull', min: [Math.min(x0, x1) * K, -0.05 * K, za * K], max: [Math.max(x0, x1) * K, (drive === 'wheel' ? r.D : runTop) * K, zb * K], t: { f: 30, b: 30, s: 30, u: 30, d: 30 }, type: 'ext', module: 'track' + (s > 0 ? 'L' : 'R'), zone: rgName + (s > 0 ? ' kiri' : ' kanan') });
  }
  // ---------------- parts (model units)
  parts.hull = { geos: [{ geo: toModel(merge(hullG)), mat, mi: 0 }] };
  parts.turret = { geos: [{ geo: toModel(merge(turG.length ? turG : [boxM(0.2, 0.2, 0.2, 0, ty0 + 0.2, tz, DARK)])), mat, mi: 0 }] };
  parts.mantlet = { geos: [{ geo: toModel(merge(mant)), mat, mi: 0 }] };
  parts.barrel = { geos: [{ geo: br.geo, mat, mi: 0 }] };
  if (belt) {
    const tm = new THREE.MeshStandardMaterial({ map: trackTexture(), roughness: 0.92, metalness: 0.35, color: 0xffffff, side: THREE.DoubleSide });
    for (const s of [1, -1]) {
      const bg = beltGeo(belt.circ, s * trackX, tw, trackT, 0.17).geo; bg.scale(K, K, K);
      // u per model unit of belt: the texture repeats every 17 cm
      parts['track' + (s > 0 ? 'L' : 'R')] = { geos: [{ geo: bg, mat: tm, mi: 5 }] };
    }
  }
  stations.sort((a, b) => a.z - b.z);
  stations.forEach((st, i) => {
    for (const s of [1, -1]) {
      const x = s * trackX, gg = st.kind === 'tyre' ? tyreWheel(st.r, drive === 'half' ? 0.28 : tw, x, st.y, st.z)
        : st.kind === 'road' ? roadWheel(st.r, tw, x, st.y, st.z, tw > 0.45) : st.kind === 'sprocket' ? sprocket(st.rr, tw, x, st.y, st.z) : idler(st.rr, tw, x, st.y, st.z);
      gg.computeBoundingBox(); toModel(gg); gg.computeBoundingBox();
      const c = V(x * K, st.y * K, st.z * K), rad = (st.r || st.rr) * K;
      parts['wheel' + (s > 0 ? 'L' : 'R') + i] = { geos: [{ geo: gg, mat, mi: 8 }], pivot: c, rad, minY: c.y - rad };
    }
  });
  for (const k in parts) for (const gq of parts[k].geos) gq.geo.computeBoundingBox();
  // ---------------- masses & mobility
  mass.gun = gs.mass; mass.turret = casemate ? 0.3 : 0.2 + tu.ring * tu.ring * 0.35;
  mass.ammo = 60 * (0.004 + Math.pow(cal * 10, 3) * 0.012); // a 120 mm round ~ 21 kg, 75 mm ~ 6 kg
  const total = Object.values(mass).reduce((a, b) => a + b, 0);
  const kW = E.kW, hpT = kW * 1.36 / total;
  const vmaxGear = bp.vmax / 3.6;
  const nF = TR.f, nR = TR.r, gears = [];
  for (let i = nR; i >= 1; i--) gears.push(-vmaxGear * 0.35 / Math.pow(TR.span, (nR - i) / Math.max(1, nR))); // index 0 = fastest reverse
  gears.push(0);
  for (let i = 0; i < nF; i++) gears.push(vmaxGear / Math.pow(TR.span, (nF - 1 - i) / Math.max(1, nF - 1)));
  const gearNames = []; for (let i = nR; i >= 1; i--) gearNames.push('R' + (nR > 1 ? i : '')); gearNames.push('N'); for (let i = 1; i <= nF; i++) gearNames.push(String(i));
  // turret drive: traverse slows down with the turret's mass (an M1 turret, ~ 20 t, does 40 deg/s); WWII hand / hydraulic drives are slow
  const turT = mass.turret + mass.gun + (casemate ? 0 : Object.values(plates).filter(p => p.part === 'turret' && p.planes).reduce((s, p) => s + p.planes.reduce((a, q) => a + q.area * q.t * AREAL * matK(tu.mat), 0), 0));
  const trav = casemate ? 4 : Math.max(5, Math.min(45, (g.era === 'ww2' ? 22 : 40) * Math.sqrt(16 / Math.max(2, turT + 4))));
  let reload = g.reload; if (bp.crew.auto) reload = Math.max(4.5, Math.min(9, 5 + cal * 15));
  const minRing = 0.6 + gs.cal * 0.011;
  if (!casemate && tu.ring < minRing) { if (!bp.crew.auto) reload *= 1.3; warn.push(`Cincin turret sempit untuk meriam ${g.short} (butuh ≥ ${minRing.toFixed(2)} m): ruang kru sesak${bp.crew.auto ? '' : ', isi ulang +30%'}.`); }
  if (hpT < 8) warn.push('Tenaga per ton sangat rendah (< 8 hp/t): kendaraan akan sangat lambat dan sulit menanjak.');
  const contactL = drive === 'wheel' ? 0 : (roadZ[roadZ.length - 1] - roadZ[0]) + r.D * 0.6;
  const gp = drive === 'wheel' ? 0 : total * 9.81 / (2 * tw * contactL); // kPa
  // line-of-sight armour straight from the front (for the readout)
  const los = (pl) => { if (!pl) return 0; const q = pl.planes.find(q => q.lab === 'uf' || q.lab === 'f'); return q ? Math.round(q.t / Math.max(0.05, q.n[2])) : 0; };
  const stats = { ...gs, massT: total, mass, hpT, kW, groundP: gp, trav, reload, gunName: g.short + ' L/' + Math.round(bp.gun.L), losHull: los(plates.find(p => p.id === 'hullU')) || los(plates.find(p => p.id === 'hull')), losTur: los(plates.find(p => p.id === (casemate ? 'casemate' : 'turret'))), warn };
  const sightP = V(cx * 0.9 * K, (roofY + 0.25) * K, sightZ * K);
  const prof = {
    id: 'c', name: bp.name, custom: true, drive, stations, trackX: trackX * K, trackTop: trackT * K, turretPivot: V(0, ty0 * K, tz * K), gunPivot,
    muzzle: V(0, gy * K, br.muzzleZ), sight: sightP, coax: V((-mw / 2 + 0.08) * K, (gy - 0.05) * K, (mz1 + 0.1) * K), bustle: V(0, roofY * K, (tz - tu.Lr - bl / 2) * K),
    plates, modules, links: null, fenders: false, grime: true,
    gears, gearN: nR, gearNames, eng: { kW, type: E.type }, tcStall: TR.tc, eff: TR.eff, pivot: TR.pivot,
    massKg: total * 1000, susp: { f: SU.f, z: SU.z, bump: SU.bump, droop: SU.droop }, groundY: 0,
    hl: L / 2 * K, hw: (drive === 'wheel' ? trackX + tw / 2 : trackX + tw / 2) * K, hh: (yt + H + 0.3) * K,
    trav, travLim: casemate ? 12 * D2R : null, elev: [g.era === 'ww2' ? -8 : -10, casemate ? 15 : 20], reload, recoil: gs.recoil,
    wb: (() => { const st = stations.filter(q => q.road); const steer = st.filter(q => q.steer), fixed = st.filter(q => !q.steer); if (!steer.length || !fixed.length) return 0; const zf = steer.reduce((a, q) => a + q.z, 0) / steer.length, zr = fixed.reduce((a, q) => a + q.z, 0) / fixed.length; return Math.max(1, zf - zr); })(),
    extNames: drive === 'wheel' ? { trackL: 'Roda kiri', trackR: 'Roda kanan' } : null,
    beltFade: [trackT * K + 0.1, Math.min(0.53, (trackT + wheelR * 1.6) * K)],
    design: { stats, d, bp },
  };
  return { parts, trackUV: belt ? { axis: 'x', k: 1 / (0.17 * K) } : null, prof };
}

// cached per blueprint (the garage rebuilds on every slider move; the battle reuses it)
const cache = new Map();
export function builderModel(bp, mat) {
  const key = JSON.stringify(sanitizeBP(bp));
  if (cache.has(key)) return cache.get(key);
  const M = buildVehicle(bp, { mat });
  if (cache.size > 6) cache.delete(cache.keys().next().value);
  cache.set(key, M); return M;
}
