// Tank: model splitting (hull / turret / mantlet / barrel / wheels / tracks), vehicle physics,
// turret & gun control with stabilisation, armour plates, internal modules and crew.
import { KAM_N, dronesLeft, setupPost } from './kamikaze.js';
import { ventsOf, burn, openLid } from './vents.js';
import { WRECK, tubeOf, wreckOf, wreckGun, mendGun } from './gunwreck.js';
import { gun2Update, refill2, setupGun2, short2 } from './gun2.js';
import { refillX, setupX, shortX, triggerX, updateX } from './xguns.js';
import { rackHit } from './xguns-load.js';
import { setupReco } from './recovery.js';
import { rheinRamp } from './rhein.js';
import { scudPose } from './pack-scud.js';
import { holdBig, SCL, scudLaid, setupBig } from './bigload.js';
import { foldStep, poseFold, setupFold } from './foldbed.js';
import { bendStep, setupCrewGear, setupEmplace, emplaceHeight, emplacePose, emplaceStep, parkLay, chassisOf, MEN, manBoxes, menOut, roomFor, rowOf } from './emplace.js';
import { S as CFG } from './config.js';
import { setupLift, stepLift, riseOf, muMul, rrMul, turnMul } from './liftwheels.js';
import { shotOf } from './rounds.js';
import { ammoOf, chosen, gunIdOf, kindOf, roundA } from './shells.js';
import { gunOf } from './design.js';
import { holdST, IN_RACK, setupST, soundST, stowST } from './stload.js';
import { crewStep, freshCrew, backAtPost, manned, loadFactor, turretFactor, driveFactor } from './relief.js';
import { setStock } from './m1.js';
import { podBusy, podLay, podMuzzle, podStep, setupPod } from './podload.js';
import { addPort, setupReload, startCycle, updateReload, loadElev, layWheels } from './breech.js';
import * as THREE from 'three';
import { snapTrack, isSprocket } from './trackstrip.js';
import { TrackSag, SAG_PARS, SAG_N } from './tracksag.js';
import { LUX, LUX_PARS, CAUSTICS, WATER_LEVEL, RIM } from './lux.js';
import { SURF, WATER_Y, HALF } from './terrain.js';
import { rayAABB } from './world.js';
import { PartBatch } from './partbatch.js';
import { CrewView, crewBoxes } from './crew.js';
import { setupHatch, cutLid } from './hatch.js';
import { setupRams, setupSpadeRams, stepRams, stepSpadeRams } from './rams.js';
import { putNumber } from './number.js';
import { putLivery, rustU } from './livery.js';
import { setupCab } from './cabin.js';
import { AER_PARS, aerKind, aerMain, aerU, setupAerials } from './aerial.js';

export const WATER_LIMIT = 20;         // seconds a tank can stay in deep water (> 1.2 m) before it floods and sinks (crew lost)
export const S = 0.92;                 // model units -> metres
const TURRET_PIVOT = new THREE.Vector3(0, 1.6, -0.3);
const GUN_PIVOT = new THREE.Vector3(0, 2.02, 2.15);
const MUZZLE = new THREE.Vector3(0, 2.02, 7.55);
const STATIONS = [
  { z: -3.5, y: 0.84, r: 0, rr: 0.42, road: false }, { z: -2.6, y: 0.42, r: 0.45, road: true }, { z: -1.75, y: 0.42, r: 0.45, road: true },
  { z: -0.88, y: 0.42, r: 0.45, road: true }, { z: 0.0, y: 0.42, r: 0.45, road: true }, { z: 0.87, y: 0.42, r: 0.45, road: true },
  { z: 1.75, y: 0.42, r: 0.45, road: true }, { z: 2.62, y: 0.42, r: 0.45, road: true }, { z: 3.62, y: 0.85, r: 0, rr: 0.4, road: false },
];
const TRACK_X = 1.5;                   // model units
const TRACK_TOP = 0.025;               // inner (wheel-side) face of the lower track run in the model
const GEARS = [-8.0, -3.6, 0, 3.2, 7.0, 12.0, 19.5]; // top speed per gear (m/s): R2 R1 N F1 F2 F3 F4
export const GEAR_NAMES = ['R2', 'R1', 'N', '1', '2', '3', '4'];
const G = 9.81;
// drivetrain constants (model values tuned to published M1A2 figures: 1.12 MW, ~68 km/h, 60 % gradient)
const RPM_MAX = 3000;            // turbine output shaft at full power
const RPM_IDLE = 0.3, RPM_STALL = 0.62;
const T_STALL = 11500;           // N·m at zero output speed; falls linearly with speed (free-turbine behaviour)
export function turbineTorque(n) { return T_STALL * (1 - 0.58 * Math.min(1.05, Math.max(0, n))); }
// a workshop engine, scaled to the same power at full speed: a turbine has its most torque at stall; a diesel or a
// petrol engine has a flat curve that falls a little toward its rated speed (the converter / clutch covers stall)
export function engineTorque(E, n) {
  if (!E) return turbineTorque(n);
  const k = E.kW / 1120, x = Math.min(1.05, Math.max(0, n));
  if (E.type === 'turbine') return turbineTorque(x) * k;
  return T_STALL * k * 0.42 / 0.88 * (1.18 - 0.3 * x) * (E.type === 'petrol' ? 0.97 : 1);
}
const TC_STALL = 1.9, TC_COUPLE = 0.85; // torque converter: multiplication at stall, coupling point
const SPROCKET_R = 0.32;         // m, drive sprocket pitch radius
const DRIVE_EFF = 0.74;          // converter + gearbox + final drive losses
const GP_IDLE = 0.12, SPOOL_UP = 0.6, SPOOL_DOWN = 0.3;
const AGILITY = 1.3; // game handling: more drive force than the strict drivetrain model (players found it sluggish)
// climbing: low-speed torque reserve (crawler gear, everywhere), a further reserve uphill, and the grip of cleats and
// lugs digging into a soft slope (mud, sand, river bed). Without it a tank could not leave the river: on mud the
// tracks spun at a 21 % grade and wheels at 8 %, while the banks reach 47 %.
const LOW_TORQUE = 0.25, CLIMB_TORQUE = 0.6, CLIMB_MU = 0.72, CLIMB_RR = 0.06;
export { RPM_MAX };

const Q0 = new THREE.Quaternion();
export const ROCKET_SIG = { v: 0.012, az: 0.011 }; // rockets scatter far more (with the jacks down; a third more without)
export const ARTY_SIG = { v: 0.0025, az: 0.0012 }; // howitzer: spread of the muzzle velocity (fraction) and of the lay (rad), one sigma
export const AMMO = {
  // pen(range, striking speed): kinetic rounds lose penetration with the speed they lose to drag (de Marre,
  // ~v^1.43), shaped charges do not. ricT: angle from the plate normal where ricochet starts / is certain.
  APFSDS: { name: 'APFSDS', full: 'APFSDS M829A2 (energi kinetik)', v0: 1650, drag: 3.7e-5, pen: (d, v = 1650 * Math.exp(-3.7e-5 * d)) => 720 * Math.pow(Math.min(1, v / 1650), 1.43), ric: 78, ricT: [75, 82], kind: 'KE', spall: 22, cone: 0.32, blast: 0, bpow: 0, col: 0xffd38a },
  HEAT:   { name: 'HEAT', full: 'HEAT-MP M830A1 (muatan berbentuk)', v0: 1140, drag: 1.2e-4, pen: () => 600, ric: 72, ricT: [66, 80], kind: 'CE', spall: 14, cone: 0.3, blast: 3, bpow: 220, col: 0xffb070 },
  HE:     { name: 'HE', full: 'HE-FRAG (ledak tinggi)', v0: 900, drag: 1.5e-4, pen: () => 75, ric: 89, ricT: [89, 90], kind: 'HE', spall: 20, cone: 0.9, blast: 7, bpow: 480, col: 0xff9a60 },
  RKT:    { name: 'ROKET', full: 'Roket', v0: 100, drag: 1.5e-4, pen: () => 75, ric: 89, ricT: [89, 90], kind: 'HE', spall: 20, cone: 0.9, blast: 7, bpow: 480, col: 0xff9a60 }, // from a launcher added to a tank (Tank.ln)
  GREN:   { name: 'GRANAT', full: 'Granat 40 mm HEDP', v0: 241, drag: 4e-4, pen: () => 50, ric: 80, ricT: [76, 86], kind: 'CE', spall: 5, cone: 0.35, blast: 1.6, bpow: 40, soft: 0.2, col: 0xffc070 }, // of an automatic grenade launcher (gun.rap.gren): it flies as an 'MG' round and becomes this where it strikes. soft: harm to what stands outside, against a tank gun's shaped charge
  SMOKE:  { name: 'SMOKE', full: 'Asap (penghalang pandang)', v0: 420, drag: 2e-4, pen: () => 0, ric: 89, kind: 'SM', spall: 0, cone: 0, blast: 0, bpow: 0, col: 0xdddddd },
  MG:     { name: 'MG', full: 'Coax 7,62 mm', v0: 850, drag: 4e-4, pen: (d, v = 850 * Math.exp(-4e-4 * d)) => 14 * Math.pow(Math.min(1, v / 850), 1.43), // AP-ball: ~14 mm RHA at short range
            ric: 55, ricT: [45, 65], kind: 'MG', spall: 0, cone: 0, blast: 0, bpow: 6, col: 0xffe066 },
};
// the 155 mm shell: fx = size of the explosion, area / pow = times the 120 mm's radius and force against buildings,
// near = how close (m) to a tank's centre it matters, reach / shock = how far (m) it breaks tracks / hurts the crew
// crew = harm to the crew right beside it, ex / exP = its crater's reach and force, snd = loudness
// (measured beside a tank's flank or end: destroyed by about 3 in 4 shells 2 m away and 1 in 3 at 4 m; tracks cut out to 13 m)
export const HW = { fx: 3.4, area: 1.9, pow: 2.2, near: 31, reach: 23, shock: 16, crew: 190, ex: 14, exP: 1250, snd: 1.9 };
// an M-13 rocket (4.9 kg of explosive): a little less than a 155 mm shell each, but sixteen of them come down together
// (measured: a salvo on five tanks standing within 17 m destroys about three)
export const HR = { fx: 2.3, area: 1.5, pow: 1.6, near: 22, reach: 14, shock: 10, crew: 125, ex: 10, exP: 820, snd: 1.4 };
// the other rockets of the family: the 82 mm M-8 (0.6 kg of explosive), the heavy M-20 (18 kg) and the 300 mm M-31 (29 kg)
export const BOOM = { m13: HR,
  m8: { fx: 1.3, area: 1.0, pow: 0.9, near: 13, reach: 7, shock: 5, crew: 62, ex: 5.5, exP: 400, snd: 0.95 },
  m20: { fx: 2.9, area: 1.6, pow: 1.8, near: 26, reach: 17, shock: 12, crew: 140, ex: 12, exP: 980, snd: 1.7 },
  m31: { fx: 3.7, area: 1.9, pow: 2.1, near: 32, reach: 21, shock: 15, crew: 170, ex: 14, exP: 1200, snd: 2.1 } };
// the big guns: 170 mm Koksan, 175 mm M107 (67 kg) and 203 mm (110 kg) shells against the 155 mm's 44 kg
Object.assign(BOOM, { h170: { ...HW, fx: 3.7, area: 2.05, pow: 2.5, near: 34, reach: 26, shock: 18, crew: 205, ex: 15.5, exP: 1420, snd: 2.0 },
  h175: { ...HW, fx: 3.8, area: 2.1, pow: 2.6, near: 35, reach: 27, shock: 18.5, crew: 210, ex: 16, exP: 1480, snd: 2.05 },
  h203: { ...HW, fx: 4.4, area: 2.35, pow: 3.1, near: 40, reach: 31, shock: 21, crew: 240, ex: 18.5, exP: 1800, snd: 2.2 } });
BOOM.h600 = { ...HW, fx: 6.5, area: 3.4, pow: 5, near: 62, reach: 48, shock: 32, crew: 420, ex: 28, exP: 3600, snd: 2.8 }; // Karl-Gerät: 2.2 t
// the 28 cm DKM 44 and the R-17's warhead of almost a tonne: wider than their size alone would give (asked for by the players); the Scud's is the biggest of all
BOOM.h280 = { ...HW, fx: 5.6, area: 2.9, pow: 4.2, near: 56, reach: 43, shock: 29, crew: 360, ex: 25, exP: 3000, snd: 2.5 };
BOOM.scud = { ...HW, fx: 7.5, area: 4.6, pow: 8, near: 96, reach: 73, shock: 50, crew: 620, ex: 42, exP: 6000, snd: 3 };
BOOM.g40 = { fx: 0.3, area: 1, pow: 1, near: 5, reach: 1.6, shock: 0, crew: 0, ex: 1.2, exP: 40, snd: 0.35 }; // a 40 mm grenade
BOOM.kam = { fx: 2.5, area: 1.5, pow: 1.8, near: 22, reach: 13, shock: 11, crew: 130, ex: 11, exP: 900, snd: 1.5 }; // an attack drone's warhead (kamikaze.js)
BOOM.s5 = { fx: 0.55, area: 1, pow: 1, near: 7, reach: 3.2, shock: 1, crew: 12, ex: 2.2, exP: 110, snd: 0.55 }; // a 57 mm rocket
// what a vehicle's machine gun goes through at the muzzle [mm of plate, square on]: armour-piercing ball of 7.62 / 7.92 mm, of the .50 cal; an automatic cannon has its own figure
const TURN = 1.35; // wheels and half-tracks turn this much tighter than the angle of their front wheels alone would (easier to handle on a phone)
export const MGPEN = { rifle: 18, heavy: 27 }, mgPen = M => !M || !M.mgun ? MGPEN.rifle : M.rap ? M.rap.pen : M.reco ? MGPEN.rifle : MGPEN.heavy;
export const BOOMS = [HW, HR, BOOM.m8, BOOM.m20, BOOM.m31, BOOM.h170, BOOM.h175, BOOM.h203, BOOM.h600, BOOM.g40, BOOM.s5, BOOM.h280, BOOM.scud, BOOM.kam]; // as sent over the network (number + 1)
export const rocketSig = M => M.rk ? M.rk.sig : ROCKET_SIG;
const MX = new THREE.Matrix4(); export const ERECT = [7, 4.5]; // seconds to raise the Scud, and to lay it down
export const bigShell = t => t && t.M.rocket ? (t.M.rk && BOOM[t.M.rk.boom]) || HR : t && t.M.howitzer ? BOOM[t.M.boom] || HW : null; // which of the two a vehicle fires
export const warhead = (t, type) => type === 'GREN' ? BOOM.g40 : type === 'RKT' ? (t && t.M.addRk && BOOM[t.M.addRk.rk.boom]) || HR : type === 'MG' ? null : t && t.M.mis ? BOOM[t.M.mis.boom] || null : bigShell(t);
export const RIPPLE = 0.42; // seconds between two rockets of a salvo
// War Thunder-like ricochet: none below ricT[0], certain above ricT[1], linear chance in between; a plate much
// thinner than the round (overmatch) cannot deflect a long-rod penetrator
export function ricochets(A, angle, thick) {
  const [a0, a1] = A.ricT || [A.ric, A.ric + 1];
  if (A.kind === 'KE' && thick < 12) return false;
  if (angle <= a0) return false; if (angle >= a1) return true;
  return Math.random() < (angle - a0) / (a1 - a0);
}
// Tank-to-tank contact (used by the game loop and the test harness)
// a hull = a row of circles as wide as the vehicle, along its real length (a lorry is longer than a tank)
function hullRow(t) {
  const hl = (t.M.hl || 4.0) * S, r = Math.min((t.M.hw || 1.95) * S, hl), n = Math.max(2, Math.ceil((hl - r) / r) + 1), o = [];
  for (let i = 0; i < n; i++) o.push(-(hl - r) + 2 * (hl - r) * i / (n - 1));
  return { hl, r, o };
}
export const RAM_MIN = 4.5; // closing speed (m/s, 16 km/h) from which a collision does damage
// damage to a tank of mass m hit by one of mass mo at closing speed rel; share: how much of that speed was the other's
export function ramDamage(rel, m, mo, share) {
  if (rel <= RAM_MIN) return 0;
  return Math.min(170, 10 * (rel - RAM_MIN) * Math.min(1.7, Math.max(0.3, 2 * mo / (m + mo))) * (0.3 + 0.7 * share));
}
const _hullLen = t => (t._row || (t._row = hullRow(t))).hl;
export function collideTanks(T, audio) {
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
    // momentum exchange by mass (a fast heavy tank shoves a stopped one aside, two equal tanks meeting head-on both
    // stop), positions separated by inverse mass
    const a = T[i], b = T[j]; if (a.puppet && b.puppet) continue;
    if (Math.abs(b.pos.x - a.pos.x) > 16 || Math.abs(b.pos.z - a.pos.z) > 16) continue;
    const fa = a.forward, fb = b.forward, A = a._row || (a._row = hullRow(a)), B = b._row || (b._row = hullRow(b)), rr = A.r + B.r;
    if (Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) > A.hl + B.hl) continue;
    let best = null; const ra0 = rowOf(a), rb0 = rowOf(b); // (a gun set down: it and its two chassis beside it)
    for (const oa of ra0 || A.o) for (const ob of rb0 || B.o) {
      const dx = (rb0 ? ob[0] : b.pos.x + fb.x * ob) - (ra0 ? oa[0] : a.pos.x + fa.x * oa), dz = (rb0 ? ob[1] : b.pos.z + fb.z * ob) - (ra0 ? oa[1] : a.pos.z + fa.z * oa), d = Math.hypot(dx, dz);
      if (d < rr && (!best || d < best.d)) best = { d, dx, dz, oa };
    }
    if (!best) continue;
    const d = Math.max(0.01, best.d), nx = best.dx / d, nz = best.dz / d, pen = rr - d;
    const ia = a.puppet ? 0 : 1 / a.mass, ib = b.puppet ? 0 : 1 / b.mass, is = ia + ib; if (!is) continue;
    a.pos.x -= nx * pen * ia / is; a.pos.z -= nz * pen * ia / is; b.pos.x += nx * pen * ib / is; b.pos.z += nz * pen * ib / is;
    const ra = a.right, rb = b.right;
    const vax = fa.x * a.v + ra.x * a.vs, vaz = fa.z * a.v + ra.z * a.vs, vbx = fb.x * b.v + rb.x * b.vs, vbz = fb.z * b.v + rb.z * b.vs;
    const vn = (vbx - vax) * nx + (vbz - vaz) * nz; if (vn >= 0) continue; // separating already
    const J = -(1 + 0.15) * vn / is;
    for (const [t, f, rt, k] of [[a, fa, ra, -J * ia], [b, fb, rb, J * ib]]) {
      if (!k) continue; const dvf = (f.x * nx + f.z * nz) * k, dvs = (rt.x * nx + rt.z * nz) * k;
      t.vL += dvf; t.vR += dvf; t.v += dvf; t.vs += dvs;
    }
    const rel = -vn; if (rel > 2.5) { a.shake(Math.min(0.8, rel / 10)); b.shake(Math.min(0.8, rel / 10)); audio.impact(a.pos.clone().add(b.pos).multiplyScalar(0.5).setY(a.y + 1), false, Math.min(1, rel / 12)); }
    if (rel > RAM_MIN && a.alive && b.alive && a.game.onRam) { // hard enough to hurt: the one that drove into the other takes less
      const sa = Math.max(0, vax * nx + vaz * nz), sb = Math.max(0, -vbx * nx - vbz * nz), sh = sa + sb > 0 ? sa / (sa + sb) : 0.5;
      const at = new THREE.Vector3(a.pos.x + fa.x * best.oa + nx * A.r, a.y + 0.9, a.pos.z + fa.z * best.oa + nz * A.r);
      a.game.onRam(a, b, at, ramDamage(rel, a.mass, b.mass, 1 - sh), ramDamage(rel, b.mass, a.mass, sh), sh);
    }
  }
}

export const mgWarm = rpm => Math.min(0.0006 * rpm, 0.245); // heat a second while an automatic gun fires
export const MG_WAIT = 8, MG_COOL = 0.12; // an overheated machine gun: seconds of waiting; heat lost a second (1: too hot)
export const AMMO_ORDER = ['APFSDS', 'HEAT', 'HE', 'SMOKE'];

// side skirts: one detachable box per panel of the model, split at its black panel seams (model z units)
const SKIRT_B = [-4.05, -3.40, -2.55, -1.70, -0.85, 0, 0.85, 1.70, 2.55, 4.0];
const SKIRT_SEG = SKIRT_B.length - 1;
function skirtSeg(z) { let i = 0; while (i < SKIRT_SEG - 1 && z >= SKIRT_B[i + 1]) i++; return i; }
const skirtZ = i => [SKIRT_B[i], SKIRT_B[i + 1]];
// a triangle joins a skirt panel only if all its corners are on the skirt and inside one panel's length
// (long triangles spanning panels or reaching into the hull stay on the hull, else they would stretch when a panel flies off)
function skirtTri(pos, t) {
  let seg = -1;
  for (let k = 0; k < 3; k++) {
    const x = pos.getX(t * 3 + k), y = pos.getY(t * 3 + k), z = pos.getZ(t * 3 + k);
    if (Math.abs(x) < 1.68 || y < 0.25 || y > 1.62) return false;
    const sgm = skirtSeg(z), [za, zb] = skirtZ(sgm); // tolerate corners right on a panel border (seam strips)
    const sg = z - za < 0.05 && sgm > 0 && seg === sgm - 1 ? sgm - 1 : zb - z < 0.05 && seg === sgm + 1 ? sgm + 1 : sgm;
    if (seg >= 0 && sg !== seg) return false; seg = sg;
  }
  return true;
}
// cut triangles on the side skirts at the panel seams (planes z = SKIRT_B[i]) so each panel owns whole faces;
// a long face spanning several panels would otherwise stay stuck to the hull when its panel flies off
// seam planes (axis 2 = z)
const SKIRT_CUTS = [...SKIRT_B.slice(1, -1).map(z => [2, z])];
function splitSkirtSeams(src) {
  const pos = src.attributes.position, n = pos.count / 3, names = Object.keys(src.attributes);
  const A = names.map(k => src.attributes[k]), out = names.map(() => []);
  const vert = i => A.map(a => { const v = []; for (let c = 0; c < a.itemSize; c++) v.push(a.array[i * a.itemSize + c]); return v; });
  const lerpV = (p, q, t) => p.map((a, j) => a.map((x, c) => x + (q[j][c] - x) * t));
  const zi = names.indexOf('position');
  const emit = tri => { for (const v of tri) v.forEach((a, j) => out[j].push(...a)); };
  let changed = false;
  for (let t = 0; t < n; t++) {
    let x0 = Infinity, y0 = Infinity, y1 = -Infinity;
    for (let k = 0; k < 3; k++) { x0 = Math.min(x0, Math.abs(pos.getX(t * 3 + k))); y0 = Math.min(y0, pos.getY(t * 3 + k)); y1 = Math.max(y1, pos.getY(t * 3 + k)); }
    let tris = [[vert(t * 3), vert(t * 3 + 1), vert(t * 3 + 2)]];
    if (x0 > 1.68 && y0 > 0.25 && y1 < 1.62) for (const [ax, zc] of SKIRT_CUTS) {
      const next = [];
      for (const tr of tris) {
        const d = tr.map(v => v[zi][ax] - zc);
        if ((d[0] > 1e-4 || d[1] > 1e-4 || d[2] > 1e-4) && (d[0] < -1e-4 || d[1] < -1e-4 || d[2] < -1e-4)) {
          changed = true;
          // Sutherland-Hodgman against both half-spaces, then fan-triangulate each polygon
          for (const sgn of [1, -1]) {
            const poly = [];
            for (let k = 0; k < 3; k++) { const a = tr[k], b = tr[(k + 1) % 3], da = d[k] * sgn, db = d[(k + 1) % 3] * sgn;
              if (da >= 0) poly.push(a); if ((da >= 0) !== (db >= 0)) poly.push(lerpV(a, b, da / (da - db))); }
            for (let k = 1; k + 1 < poly.length; k++) next.push([poly[0], poly[k], poly[k + 1]]);
          }
        } else next.push(tr);
      }
      tris = next;
    }
    for (const tr of tris) emit(tr);
  }
  if (!changed) return src;
  const g = new THREE.BufferGeometry();
  names.forEach((k, j) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[j]), A[j].itemSize)));
  return g;
}
// top fenders over the tracks (the model leaves the upper track run open from above): 3 plates per side,
// each can be knocked off or torn apart like a skirt panel. Behind them a fixed side wall closes the hull
// between the track and the turret floor, so the hull stays shut when a fender or skirt is gone.
const FENDER_B = [-3.95, -1.70, 0.42, 2.6], FENDER_X = [1.18, 1.98], FENDER_Y = [1.39, 1.43];
const WALL_X = [1.16, 1.2], WALL_Y = [1.22, 1.59], WALL_Z = [-3.92, 2.62];
// panel geometry facts by id: 'skirtL3' / 'fendrR1'
function panelInfo(id) {
  const side = id[5] === 'L' ? 1 : -1, seg = +id.slice(6);
  return id.startsWith('fendr') ? { side, fender: true, z: [FENDER_B[seg], FENDER_B[seg + 1]], x: 1.58, y: 1.41 } : { side, fender: false, z: skirtZ(seg), x: 1.85, y: 1.0 };
}
function skirtPlates() {
  const out = [];
  for (const side of ['L', 'R']) for (let i = 0; i < SKIRT_SEG; i++) {
    const [z0, z1] = skirtZ(i), x = side === 'L' ? [1.72, 1.96] : [-1.96, -1.72];
    out.push({ id: 'skirt' + side + i, part: 'hull', min: [x[0], 0.55, z0], max: [x[1], 1.5, z1], t: { f: 70, b: 70, s: 75, u: 70, d: 70 }, type: 'spaced', skirt: true, zone: 'Pelindung samping ' + (side === 'L' ? 'kiri' : 'kanan') });
  }
  for (const side of ['L', 'R']) for (let i = 0; i < FENDER_B.length - 1; i++) {
    const x = side === 'L' ? FENDER_X : [-FENDER_X[1], -FENDER_X[0]];
    out.push({ id: 'fendr' + side + i, part: 'hull', min: [x[0], FENDER_Y[0] - 0.03, FENDER_B[i]], max: [x[1], FENDER_Y[1] + 0.03, FENDER_B[i + 1]], t: { f: 12, b: 12, s: 12, u: 12, d: 12 }, type: 'spaced', skirt: true, zone: 'Fender ' + (side === 'L' ? 'kiri' : 'kanan') });
  }
  return out;
}
// closed box as a non-indexed geometry with the attributes of the model's own panels: planar UVs in model units
// (the camo texture repeats like on the rest of the hull) and the panel's vertex colour
function boxGeo(min, max, tmpl) {
  const [x0, y0, z0] = min, [x1, y1, z1] = max, P = [], N = [], U = [];
  const quad = (a, b, c, d, n, uvOf) => { for (const v of [a, b, c, a, c, d]) { P.push(...v); N.push(...n); U.push(...uvOf(v)); } };
  const X = v => [v[2], v[1]], Y = v => [v[0], v[2]], Z = v => [v[0], v[1]];
  quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], X);
  quad([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0], X);
  quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], Y);
  quad([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0], Y);
  quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], Z);
  quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], Z);
  const g = new THREE.BufferGeometry(), n = P.length / 3;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  if (tmpl.geo.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2));
  const ca = tmpl.geo.attributes.color;
  if (ca) { const arr = new Float32Array(n * ca.itemSize); for (let i = 0; i < n; i++) for (let c = 0; c < ca.itemSize; c++) arr[i * ca.itemSize + c] = tmpl.col[c]; g.setAttribute('color', new THREE.BufferAttribute(arr, ca.itemSize)); }
  g.computeBoundingBox(); return g;
}
// concatenate non-indexed geometries with the same attributes
function mergeGeos(list) {
  const g = new THREE.BufferGeometry();
  for (const name of Object.keys(list[0].attributes)) {
    const isz = list[0].attributes[name].itemSize, arr = new Float32Array(list.reduce((n, q) => n + q.attributes[name].array.length, 0));
    let o = 0; for (const q of list) { arr.set(q.attributes[name].array, o); o += q.attributes[name].array.length; }
    g.setAttribute(name, new THREE.BufferAttribute(arr, isz));
  }
  g.computeBoundingBox(); return g;
}
// any three.js geometry -> non-indexed with the model's attributes (planar UVs, panel colour)
function asPanel(src, tmpl) {
  const g = src.index ? src.toNonIndexed() : src, p = g.attributes.position, n = p.count;
  if (tmpl.geo.attributes.uv) { const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i) + p.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  const ca = tmpl.geo.attributes.color;
  if (ca) { const arr = new Float32Array(n * ca.itemSize); for (let i = 0; i < n; i++) for (let c = 0; c < ca.itemSize; c++) arr[i * ca.itemSize + c] = tmpl.col[c]; g.setAttribute('color', new THREE.BufferAttribute(arr, ca.itemSize)); }
  for (const k of Object.keys(g.attributes)) if (!tmpl.geo.attributes[k]) g.deleteAttribute(k);
  g.computeBoundingBox(); return g;
}
// turret ring in the hull roof under the turret: a dark opening with a raised collar and the bearing race,
// visible once the turret is blown off
const RING_R0 = 0.86, RING_Y0 = 1.665; // on top of the hull roof slab
function addTurretRing(parts, tm, M) {
  const c = M ? M.turretPivot : TURRET_PIVOT, RING_R = M ? M.ring.r : RING_R0, RING_Y = M ? M.ring.y : RING_Y0, hole = new THREE.CircleGeometry(RING_R, 56); hole.rotateX(-Math.PI / 2); hole.translate(c.x, RING_Y + 0.002, c.z);
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0a, roughness: 0.95, metalness: 0 });
  parts.hull.geos.push({ geo: hole.toNonIndexed(), mat: dark, mi: 3, noShadow: true });
  const race = new THREE.TorusGeometry(RING_R - 0.06, 0.025, 6, 56); race.rotateX(Math.PI / 2); race.translate(c.x, RING_Y + 0.01, c.z);
  const steel = new THREE.MeshStandardMaterial({ color: 0x55544e, roughness: 0.45, metalness: 0.7 });
  parts.hull.geos.push({ geo: race.toNonIndexed(), mat: steel, mi: 3, noShadow: true });
  // collar: outer wall, top face and inner wall of a 4.5 cm high ring
  const pts = [[RING_R + 0.1, RING_Y], [RING_R + 0.1, RING_Y + 0.045], [RING_R, RING_Y + 0.045], [RING_R, RING_Y - 0.002]].map(([x, y]) => new THREE.Vector2(x, y));
  const collar = new THREE.LatheGeometry(pts, 56); collar.translate(c.x, 0, c.z);
  parts.hull.geos.push({ geo: asPanel(collar, tm), mat: tm.mat, mi: tm.mi, noShadow: true });
}
// the hull colour: vertex colour of the largest face of a skirt panel
function panelTemplate(parts) {
  const cand = (parts.skirtL5 || parts.hull).geos.filter(gi => !gi.mat.transparent && gi.geo.attributes.color);
  let best = null, bestA = -1;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const gi of cand) { const p = gi.geo.attributes.position;
    for (let t = 0; t < p.count / 3; t++) { a.fromBufferAttribute(p, t * 3); b.fromBufferAttribute(p, t * 3 + 1).sub(a); c.fromBufferAttribute(p, t * 3 + 2).sub(a);
      const ar = b.cross(c).length(); if (ar > bestA) { bestA = ar; best = { gi, i: t * 3 }; } } }
  if (!best) return null;
  const ca = best.gi.geo.attributes.color, col = []; for (let k = 0; k < ca.itemSize; k++) col.push(ca.array[best.i * ca.itemSize + k]);
  return { geo: best.gi.geo, mat: best.gi.mat, mi: best.gi.mi, col };
}
// Road wheels rebuilt as smooth twin wheels of the real M1 size (635 mm, i.e. ~0.345 model units) instead of
// the source meshes (coarse, and on model 'a' far too big: 0.83 m, so neighbours almost overlapped). Each wheel:
// two dished aluminium discs (painted with the hull) with rubber tyres, a gap between them for the track's guide
// horns, a hub cap and bolt circle; 48 segments round. It sits on the inner face of the track (centre at
// trackTop + R), keeps its station along the hull and spins about its own centre.
const ROAD_R = 0.3175 / 0.92;
function paintGeo(g, col) { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.index ? g.toNonIndexed() : g; }
function smoothRoadWheel(R, x0, x1, side) {
  const seg = 48, W = x1 - x0, out = side === 'L' ? 1 : -1, xc = (x0 + x1) / 2, gap = W * 0.18, wd = (W - gap) / 2;
  const paint = [], rubber = [], P = [0.4, 0.4, 0.38], Rb = [0.04, 0.04, 0.04], D = [0.28, 0.28, 0.27];
  for (const k of [-1, 1]) { // the two halves of the twin wheel
    const cx = xc + k * (gap + wd) / 2, outer = k === out;
    rubber.push(paintGeo(new THREE.CylinderGeometry(R, R, wd, seg, 1, true).rotateZ(Math.PI / 2).translate(cx, 0, 0), Rb));           // tyre tread
    for (const f of [-1, 1]) { // tyre side walls + dished disc on each face
      const fx = cx + f * wd / 2;
      const ring = new THREE.RingGeometry(R * 0.8, R, seg, 1); ring.rotateY(f * Math.PI / 2); ring.translate(fx, 0, 0); rubber.push(paintGeo(ring, Rb));
      const dish = new THREE.CylinderGeometry(R * 0.8, R * 0.62, wd * 0.25, seg, 1, true); dish.rotateZ(-f * Math.PI / 2); dish.translate(fx - f * wd * 0.125, 0, 0); paint.push(paintGeo(dish, P));
      const web = new THREE.RingGeometry(R * 0.3, R * 0.62, seg, 1); web.rotateY(f * Math.PI / 2); web.translate(fx - f * wd * 0.25, 0, 0); paint.push(paintGeo(web, P));
    }
    if (outer) { // hub cap and 8 bolts on the outside face
      const hx = cx + out * wd / 2;
      const hub = new THREE.CylinderGeometry(R * 0.3, R * 0.34, wd * 0.5, 32); hub.rotateZ(Math.PI / 2); hub.translate(hx - out * wd * 0.1, 0, 0); paint.push(paintGeo(hub, D));
      const cap = new THREE.CylinderGeometry(R * 0.16, R * 0.2, wd * 0.35, 24); cap.rotateZ(Math.PI / 2); cap.translate(hx + out * wd * 0.1, 0, 0); paint.push(paintGeo(cap, D));
      for (let b = 0; b < 8; b++) { const a = b / 8 * Math.PI * 2; const bolt = new THREE.CylinderGeometry(R * 0.035, R * 0.035, wd * 0.2, 6); bolt.rotateZ(Math.PI / 2); bolt.translate(hx + out * wd * 0.06, Math.sin(a) * R * 0.24, Math.cos(a) * R * 0.24); paint.push(paintGeo(bolt, D)); }
    }
  }
  const merge = list => { let n = 0; for (const g of list) n += g.attributes.position.count; const Pp = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    for (const g of list) { Pp.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeBoundingBox(); return g; };
  return { paint: merge(paint), rubber: merge(rubber) };
}
const WHEEL_PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.25, side: THREE.DoubleSide });
const WHEEL_RUBBER = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
function smoothRoadWheels(parts, stations, trackTop) {
  for (const [k, part] of Object.entries(parts)) {
    if (!k.startsWith('wheel')) continue; const st = stations[+k.slice(6)]; if (!st || !st.road) continue;
    const bb = new THREE.Box3(); for (const g of part.geos) bb.union(g.geo.boundingBox || (g.geo.computeBoundingBox(), g.geo.boundingBox));
    const side = k[5], prev = stations[+k.slice(6) - 1], next = stations[+k.slice(6) + 1];
    const pitch = Math.min(prev && prev.road ? Math.abs(st.z - prev.z) : 9, next && next.road ? Math.abs(next.z - st.z) : 9);
    const R = Math.min(ROAD_R, pitch * 0.47), c = new THREE.Vector3(0, trackTop + R, part.pivot ? part.pivot.z : bb.getCenter(new THREE.Vector3()).z);
    const x0 = Math.min(Math.abs(bb.min.x), Math.abs(bb.max.x)), x1 = Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x)), sg = side === 'L' ? 1 : -1;
    const w = smoothRoadWheel(R, sg > 0 ? x0 : -x1, sg > 0 ? x1 : -x0, side);
    for (const g of [w.paint, w.rubber]) g.translate(0, c.y, c.z);
    part.geos = [{ geo: w.paint, mat: WHEEL_PAINT, mi: 8 }, { geo: w.rubber, mat: WHEEL_RUBBER, mi: 8, plain: true }];
    part.pivot = c; part.rad = R; part.minY = trackTop;
  }
}
function addFenders(parts) {
  const tm = panelTemplate(parts); if (!tm) return;
  for (const sg of [1, -1]) {
    const xs = v => sg > 0 ? v : [-v[1], -v[0]];
    const wx = xs(WALL_X);
    parts.hull.geos.push({ geo: boxGeo([wx[0], WALL_Y[0], WALL_Z[0]], [wx[1], WALL_Y[1], WALL_Z[1]], tm), mat: tm.mat, mi: tm.mi });
    // and the hull's rear corner behind the sprocket, open once the track pads there have gone
    parts.hull.geos.push({ geo: boxGeo([wx[0], 0.6, WALL_Z[0]], [wx[1], WALL_Y[0] + 0.01, -2.95], tm), mat: tm.mat, mi: tm.mi });
    // front skirt extension: the model's side skirt stops short of the idler, leaving the idler and the
    // front of the track bare; the real tank's front skirt runs on to the mud flap with a sloped lower edge
    { const sh = new THREE.Shape(); sh.moveTo(3.22, 0.6); sh.lineTo(3.59, 0.98); sh.lineTo(3.59, 1.5); sh.lineTo(3.22, 1.5); sh.closePath();
      const eg = new THREE.ExtrudeGeometry(sh, { depth: 0.21, bevelEnabled: false }); eg.rotateY(-Math.PI / 2); eg.translate(sg > 0 ? 1.97 : -1.76, 0, 0);
      const key = 'skirt' + (sg > 0 ? 'L' : 'R') + (SKIRT_SEG - 1); if (parts[key]) parts[key].geos.push({ geo: asPanel(eg, tm), mat: tm.mat, mi: tm.mi }); }
    const fx = xs(FENDER_X);
    for (let i = 0; i < FENDER_B.length - 1; i++) { // built from 3 short boxes so it tears into real pieces
      const z0 = FENDER_B[i] + 0.006, z1 = FENDER_B[i + 1] - 0.006, pcs = [];
      for (let k = 0; k < 3; k++) pcs.push(boxGeo([fx[0], FENDER_Y[0], z0 + (z1 - z0) * k / 3], [fx[1], FENDER_Y[1], z0 + (z1 - z0) * (k + 1) / 3], tm));
      parts['fendr' + (sg > 0 ? 'L' : 'R') + i] = { geos: [{ geo: mergeGeos(pcs), mat: tm.mat, mi: tm.mi }] };
    }
  }
  addTurretRing(parts, tm);
}
// ---- armour (model coordinates). t = RHA-equivalent mm per face: f(+z) b(-z) s(±x) u(+y) d(-y)
// Weak spots ("celah"): small boxes that stand a few cm proud of the big armour boxes, so a shot that lands on
// them meets them first: lower front plate, the gap of the turret ring, the gaps beside the gun mantlet, the
// driver's hatch and the engine deck grille. Each is much thinner than the armour around it.
function weakPlates(o) {
  const W = (id, part, min, max, t, zone, slope) => ({ id, part, min, max, t, slope, type: 'main', weak: true, zone });
  const T = (f, b, s, u, d) => ({ f, b, s, u, d });
  return [
    W('lfp', 'hull', [-1.2, 0.45, 3.92], [1.2, 0.92, 4.02], T(170, 170, 170, 170, 170), 'Pelat depan bawah', { f: 30 }),
    { ...W('ring', 'turret', o.ring[0], o.ring[1], T(150, 60, 95, 150, 150), 'Celah turret ring'), ...(o.ringCut ? { cut: o.ringCut } : {}) },
    W('mgapL', 'turret', o.mg[0], o.mg[1], T(230, 230, 230, 230, 230), 'Celah mantlet kiri'),
    W('mgapR', 'turret', [-o.mg[1][0], o.mg[0][1], o.mg[0][2]], [-o.mg[0][0], o.mg[1][1], o.mg[1][2]], T(230, 230, 230, 230, 230), 'Celah mantlet kanan'),
    W('hatch', 'hull', o.hatch[0], o.hatch[1], T(90, 90, 90, 70, 90), 'Palka pengemudi'),
    W('grille', 'hull', [-1.0, o.grilleY, -3.92], [1.0, o.grilleY + 0.07, -2.4], T(25, 25, 25, 25, 25), 'Kisi mesin (belakang)'),
  ];
}
const PLATES = [
  ...weakPlates({ ring: [[-1.8, 1.57, -2.6], [1.8, 1.72, 2.27]], mg: [[0.5, 1.65, 2.12], [0.8, 2.45, 2.3]], hatch: [[-0.42, 1.6, 3.0], [0.42, 1.67, 3.55]], grilleY: 1.38 }),
  { id: 'hull', part: 'hull', min: [-1.25, 0.45, -3.9], max: [1.25, 1.42, 3.95], t: { f: 330, b: 32, s: 65, u: 45, d: 30 }, slope: { f: 55 }, type: 'main', zone: 'Lambung' },
  { id: 'glacis', part: 'hull', min: [-1.3, 1.42, 2.6], max: [1.3, 1.62, 4.05], t: { f: 165, b: 165, s: 165, u: 165, d: 165 }, slope: { f: 74, u: 0 }, type: 'main', zone: 'Glacis atas' },
  ...skirtPlates(),
  { id: 'trackL', part: 'hull', min: [1.2, 0.0, -4.05], max: [1.72, 1.3, 4.05], t: { f: 30, b: 30, s: 30, u: 30, d: 30 }, type: 'ext', module: 'trackL', zone: 'Track kiri' },
  { id: 'trackR', part: 'hull', min: [-1.72, 0.0, -4.05], max: [-1.2, 1.3, 4.05], t: { f: 30, b: 30, s: 30, u: 30, d: 30 }, type: 'ext', module: 'trackR', zone: 'Track kanan' },
  { id: 'turret', part: 'turret', min: [-1.75, 1.62, -2.55], max: [1.75, 3.05, 2.2], t: { f: 600, b: 60, s: 250, u: 50, d: 120 }, type: 'main', zone: 'Turret' },
  { id: 'cheekL', part: 'turret', min: [1.0, 1.62, 1.0], max: [1.78, 3.0, 2.25], t: { f: 640, b: 300, s: 420, u: 60, d: 300 }, type: 'main', zone: 'Pipi turret kiri' },
  { id: 'cheekR', part: 'turret', min: [-1.78, 1.62, 1.0], max: [-1.0, 3.0, 2.25], t: { f: 640, b: 300, s: 420, u: 60, d: 300 }, type: 'main', zone: 'Pipi turret kanan' },
  { id: 'bustle', part: 'turret', min: [-1.65, 1.75, -4.0], max: [1.65, 2.95, -2.55], t: { f: 60, b: 30, s: 60, u: 30, d: 40 }, type: 'main', zone: 'Bustle (rak amunisi)' },
  { id: 'mantlet', part: 'gun', min: [-0.5, 1.6, 2.05], max: [0.5, 2.45, 2.75], t: { f: 620, b: 450, s: 300, u: 300, d: 300 }, type: 'main', module: 'breech', zone: 'Mantlet' },
  { id: 'barrel', part: 'barrel', min: [-0.16, 1.86, 2.75], max: [0.16, 2.18, 7.6], t: { f: 50, b: 50, s: 50, u: 50, d: 50 }, type: 'ext', module: 'barrel', zone: 'Laras meriam' },
  { id: 'gps', part: 'turret', min: [-1.15, 3.0, 0.1], max: [-0.55, 3.32, 0.75], t: { f: 20, b: 20, s: 20, u: 20, d: 20 }, type: 'ext', module: 'optics', zone: 'Optik penembak (GPS)' },
  { id: 'cits', part: 'turret', min: [0.5, 3.0, 0.2], max: [1.1, 3.4, 0.8], t: { f: 20, b: 20, s: 20, u: 20, d: 20 }, type: 'ext', module: 'optics', zone: 'Sight komandan' },
];
// internal modules (model coordinates)
const MODULES = [
  { id: 'driver', name: 'Pengemudi', part: 'hull', min: [-0.4, 0.6, 2.4], max: [0.4, 1.5, 3.4], hp: 100, crew: true },
  { id: 'engine', name: 'Mesin', part: 'hull', min: [-1.1, 0.5, -3.7], max: [1.1, 1.5, -1.9], hp: 100 },
  { id: 'trans', name: 'Transmisi', part: 'hull', min: [-1.1, 0.5, -3.95], max: [1.1, 1.3, -3.6], hp: 100 },
  { id: 'fuelL', name: 'Tangki BBM kiri', part: 'hull', min: [0.55, 0.6, 1.7], max: [1.2, 1.45, 3.3], hp: 100 },
  { id: 'fuelR', name: 'Tangki BBM kanan', part: 'hull', min: [-1.2, 0.6, 1.7], max: [-0.55, 1.45, 3.3], hp: 100 },
  { id: 'hullAmmo', name: 'Amunisi lambung', part: 'hull', min: [0.4, 0.6, -1.6], max: [1.15, 1.3, -0.7], hp: 100, rack: 'hull1' },
  // second hull stage (War Thunder-like): rounds 11-24 of the hull load are stowed in racks along the right of the
  // turret basket; they only exist (and can be hit) when that many rounds are carried
  { id: 'hullAmmo2', name: 'Amunisi lambung (rak tambahan)', part: 'hull', min: [-1.15, 0.55, -1.75], max: [-0.42, 1.3, 0.55], hp: 100, rack: 'hull2' },
  { id: 'turretDrive', name: 'Penggerak turret', part: 'hull', min: [-0.9, 1.3, -1.2], max: [0.9, 1.62, 0.6], hp: 100 },
  { id: 'gunner', name: 'Penembak', part: 'turret', min: [-0.95, 1.7, 0.0], max: [-0.3, 2.6, 1.0], hp: 100, crew: true },
  { id: 'commander', name: 'Komandan', part: 'turret', min: [-1.0, 1.8, -1.2], max: [-0.35, 2.9, -0.1], hp: 100, crew: true },
  { id: 'loader', name: 'Pengisi', part: 'turret', min: [0.35, 1.7, -0.9], max: [1.1, 2.75, 0.3], hp: 100, crew: true },
  { id: 'breech', name: 'Sungsang meriam', part: 'turret', min: [-0.35, 1.75, -0.4], max: [0.35, 2.3, 1.9], hp: 100 },
  { id: 'ammoRack', name: 'Rak amunisi bustle', part: 'turret', min: [-1.4, 1.9, -3.8], max: [1.4, 2.8, -2.65], hp: 100, rack: 'ready' },
];
export const SKIRT_IDS = skirtPlates().map(p => p.id);
// ---- model profiles: everything about the running gear, pivots, armour and modules that depends on the model.
// 'a' = the original GLB, 'b' = the game's own tank (tools/build_mbt.mjs), both in the same model frame
// (x left, y up, z forward, hull centred, same length) so the skirt panel layout and the hull boxes are shared.
const V3 = a => new THREE.Vector3(...a);
const PROF_A = { id: 'a', smokeL: true, name: 'M1 Abrams (klasik)', stations: STATIONS, trackX: TRACK_X, trackTop: TRACK_TOP, turretPivot: TURRET_PIVOT, gunPivot: GUN_PIVOT, muzzle: MUZZLE,
  sight: V3([-0.85, 3.2, 0.5]), coax: V3([-0.5, 2.1, 2.4]), bustle: V3([0, 3.0, -3.3]), plates: PLATES, modules: MODULES, links: null, fenders: true };
// model 'b': a lower turret (roof y 2.3) whose ring sits further forward (z 0.42), a shorter gun; the side skirt
// is the model's 9-panel set, the hull's sponson covers the tracks (no separate fenders)
const TB = 0.72; // model 'b' turret ring is 0.72 further forward than model 'a''s
// the glacis as it is seen: a plane from the nose (y 1.2, z 4.02) up to the deck (y 1.655, z 1.95). It cuts the boxes behind it
const GLACIS_CUT = (() => { const dy = 0.455, dz = 2.07, l = Math.hypot(dy, dz), n = [0, dz / l, dy / l]; return [{ n, d: n[1] * 1.2 + n[2] * 4.02 }]; })();
// the turret cheeks run back at an angle (x 0.42, z 2.3 to x 1.74, z 1.4); o = how far the plane stands in front of them
const CHEEK_CUT = (s, o = 0) => { const l = Math.hypot(0.9, 1.32), n = [s * 0.9 / l, 0, 1.32 / l]; return { n, d: (0.9 * 0.42 + 1.32 * 2.3) / l + o }; };
const PLATES_B = [
  ...weakPlates({ ring: [[-1.74, 1.62, -2.76], [1.74, 1.78, 2.38]], ringCut: [CHEEK_CUT(1, 0.05), CHEEK_CUT(-1, 0.05)], mg: [[0.42, 1.7, 2.2], [0.64, 2.17, 2.38]], hatch: [[-0.42, 1.6, 1.92], [0.42, 1.73, 2.6]], grilleY: 1.66 }),
  { id: 'hull', part: 'hull', min: [-1.25, 0.45, -3.9], max: [1.25, 1.2, 3.95], t: { f: 330, b: 32, s: 65, u: 45, d: 30 }, slope: { f: 55 }, type: 'main', zone: 'Lambung' },
  { id: 'sponL', part: 'hull', min: [1.08, 1.26, -3.9], max: [1.86, 1.68, 3.9], cut: GLACIS_CUT, t: { f: 60, b: 30, s: 60, u: 40, d: 30 }, type: 'main', zone: 'Sponson kiri' },
  { id: 'sponR', part: 'hull', min: [-1.86, 1.26, -3.9], max: [-1.08, 1.68, 3.9], cut: GLACIS_CUT, t: { f: 60, b: 30, s: 60, u: 40, d: 30 }, type: 'main', zone: 'Sponson kanan' },
  { id: 'roof', part: 'hull', min: [-1.08, 1.2, -3.9], max: [1.08, 1.7, 1.95], t: { f: 165, b: 32, s: 65, u: 45, d: 45 }, type: 'main', zone: 'Atap lambung' },
  { id: 'glacis', part: 'hull', min: [-1.08, 1.2, 1.95], max: [1.08, 1.66, 4.03], cut: GLACIS_CUT, t: { f: 127, b: 165, s: 165, u: 165, d: 165 }, slope: { f: 74, u: 0 }, type: 'main', zone: 'Glacis atas' },
  ...skirtPlates().filter(p => !p.id.startsWith('fendr')).map(p => ({ ...p, min: [p.min[0], 0.69, p.min[2]], max: [p.max[0], 1.27, p.max[2]] })),
  { id: 'trackL', part: 'hull', min: [1.12, -0.05, -3.6], max: [1.78, 1.2, 3.85], t: { f: 30, b: 30, s: 30, u: 30, d: 30 }, type: 'ext', module: 'trackL', zone: 'Track kiri' },
  { id: 'trackR', part: 'hull', min: [-1.78, -0.05, -3.6], max: [-1.12, 1.2, 3.85], t: { f: 30, b: 30, s: 30, u: 30, d: 30 }, type: 'ext', module: 'trackR', zone: 'Track kanan' },
  { id: 'turret', part: 'turret', min: [-1.68, 1.71, -0.7], max: [1.68, 2.33, 1.4], t: { f: 600, b: 60, s: 250, u: 50, d: 120 }, type: 'main', zone: 'Turret' },
  { id: 'cheekL', part: 'turret', min: [0, 1.71, 1.0], max: [1.74, 2.3, 2.3], cut: [CHEEK_CUT(1)], t: { f: 500, b: 300, s: 420, u: 60, d: 300 }, type: 'main', zone: 'Pipi turret kiri' },
  { id: 'cheekR', part: 'turret', min: [-1.74, 1.71, 1.0], max: [0, 2.3, 2.3], cut: [CHEEK_CUT(-1)], t: { f: 500, b: 300, s: 420, u: 60, d: 300 }, type: 'main', zone: 'Pipi turret kanan' },
  { id: 'bustle', part: 'turret', min: [-1.55, 1.75, -2.72], max: [1.55, 2.33, -0.7], t: { f: 60, b: 30, s: 60, u: 30, d: 40 }, type: 'main', zone: 'Bustle (rak amunisi)' },
  { id: 'mantlet', part: 'gun', min: [-0.41, 1.68, 1.76], max: [0.41, 2.17, 2.58], t: { f: 620, b: 450, s: 300, u: 300, d: 300 }, type: 'main', module: 'breech', zone: 'Mantlet' },
  { id: 'barrel', part: 'barrel', min: [-0.145, 1.73, 2.55], max: [0.145, 2.02, 5.6], t: { f: 50, b: 50, s: 50, u: 50, d: 50 }, type: 'ext', module: 'barrel', zone: 'Laras meriam' },
  { id: 'gps', part: 'turret', min: [-0.98, 2.28, 0.65], max: [-0.46, 2.5, 1.42], t: { f: 20, b: 20, s: 20, u: 20, d: 20 }, type: 'ext', module: 'optics', zone: 'Optik penembak (GPS)' },
  { id: 'cits', part: 'turret', min: [0.47, 2.28, 0.43], max: [0.85, 2.78, 0.81], t: { f: 20, b: 20, s: 20, u: 20, d: 20 }, type: 'ext', module: 'optics', zone: 'Sight komandan' },
];
// crew and turret modules follow the turret ring forward; the crew sit in the basket below the lower roof
const MODULES_B = MODULES.map(m => m.part !== 'turret' && m.id !== 'turretDrive' ? m : m.id === 'ammoRack' ? { ...m, min: [-1.35, 1.85, -2.62], max: [1.25, 2.28, -1.55] } // the ready rack fills only the rear of the bustle, behind the blast door
  : m.id === 'turretDrive' ? { ...m, min: [-0.9, 1.25, -0.5], max: [0.9, 1.6, 1.3] } : { ...m, min: [m.min[0], Math.min(m.min[1], 1.5), m.min[2] + TB], max: [m.max[0], Math.min(m.max[1], 2.3), m.max[2] + TB] });
function profileB(x) {
  return { id: 'b', smokeL: true, name: x.name, stations: x.stations, trackX: 1.445, trackTop: x.trackTop, turretPivot: V3(x.turretPivot), gunPivot: V3(x.gunPivot), muzzle: V3(x.muzzle),
    crewAt: { commander: { pose: 'commander', part: 'turret', p: [-0.68 * S, 2.46 * S - 1.17, -0.45 * S], y0: 2.45 * S } }, // in his open hatch (metres)
    sight: V3([-0.72, 2.42, 1.46]), coax: V3([-0.27, 1.86, 2.54]), bustle: V3([0, 2.35, -2.0]), plates: PLATES_B, modules: MODULES_B, links: x.links, rollers: [-1.2, 1.2], slack: 0.004, fenders: false, ring: x.ring };
}
// the game's own tank, built part by part by tools/build_mbt.mjs: one mesh per part, named by part key
export function prepareModelB(gltf) {
  const parts = {}, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.12 });
  let prof = null;
  gltf.scene.traverse(o => { if (o.userData && o.userData.stations) prof = o.userData; });
  if (!prof) prof = gltf.scene.userData;
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const key = o.name.replace(/_\d+$/, ''), g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    if (g.attributes.color && g.attributes.color.itemSize === 4) { // RGBA -> RGB (the game's panel helpers copy colours by item size)
      const a = g.attributes.color, c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { c[i * 3] = a.getX(i); c[i * 3 + 1] = a.getY(i); c[i * 3 + 2] = a.getZ(i); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    fixNormals(g);
    g.computeBoundingBox();
    (parts[key] || (parts[key] = { geos: [] })).geos.push({ geo: g, mat, mi: key.startsWith('track') ? 5 : key.startsWith('wheel') ? 8 : 0 });
  });
  const P = profileB(prof);
  for (const [k, part] of Object.entries(parts)) if (k.startsWith('wheel')) {
    const st = P.stations[+k.slice(6)], bb = new THREE.Box3(); for (const g of part.geos) bb.union(g.geo.boundingBox);
    const c = bb.getCenter(new THREE.Vector3()); part.pivot = c; part.rad = st.r || st.rr; part.minY = c.y - part.rad;
  }
  for (const k of ['trackL', 'trackR']) if (parts[k]) for (const g of parts[k].geos) g.geo = pinJoints(g.geo);
  if (!prof.ownWheels) smoothRoadWheels(parts, P.stations, P.trackTop);
  cutLid(parts, P, [-0.68, 2.32, -0.42]);
  setStock({ parts: Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, { ...p, geos: p.geos.slice() }])) }); // (the workshop's M1 is made from these: m1.js)
  const tm = panelTemplate(parts);
  if (tm) addTurretRing(parts, tm, P);
  addPort(parts, P, { cal: 120 }, { y: 1.88, z: -0.55 }, [0.27, 0.2, 0.095], [0.16, 0.155, 0.14]);
  return { parts, trackUV: null, prof: P };
}
// Where the belt bends sharply round the idler and the sprocket, two neighbouring links open a slit between them
// through which the pale wheel behind showed as a bright line across the track. A steel hinge pin fills every such
// joint and runs round with the belt.
function pinJoints(g) {
  const A = g.attributes, P = A.position, L0 = A._lc0, L1 = A._lc1, C = A.color; if (!L0 || !L1 || !C) return g;
  const links = new Map(), key = (a, i) => a.getX(i).toFixed(3) + ',' + a.getY(i).toFixed(3);
  for (let i = 0; i < P.count; i++) { const k = key(L0, i); let l = links.get(k); if (!l) links.set(k, l = { i, next: key(L1, i), v: [] }); l.v.push(i); }
  // the joint after each link: the middle between the facing ends of the two links (the mean of each one's vertices
  // nearest to the other's centre)
  for (const l of links.values()) {
    const n = links.get(l.next); if (!n) continue;
    const end = (a, b) => { const z = L0.getX(b.i), y = L0.getY(b.i), d = i => Math.hypot(P.getZ(i) - z, P.getY(i) - y), m = Math.min(...a.v.map(d)); let sz = 0, sy = 0, c = 0; for (const i of a.v) if (d(i) < m + 0.03) { sz += P.getZ(i); sy += P.getY(i); c++; } return [sz / c, sy / c]; };
    const a = end(l, n), b = end(n, l); l.z = (a[0] + b[0]) / 2; l.y = (a[1] + b[1]) / 2; l.gap = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2; l.bend = Math.abs(wrap(L1.getZ(l.i) - L0.getZ(l.i)));
  }
  const add = [];
  for (const l of links.values()) { // a pin travels from its joint to the next one, as the links do
    const n = links.get(l.next); if (!n || !n.gap || !l.gap || Math.max(l.bend, n.bend) < 0.3) continue;
    let x0 = 9, x1 = -9; for (const i of l.v) { x0 = Math.min(x0, P.getX(i)); x1 = Math.max(x1, P.getX(i)); }
    const r = l.bend < 0.3 ? 0.03 : 0.037 + l.gap, c = new THREE.CylinderGeometry(r, r, (x1 - x0) * 0.97, 8).toNonIndexed(); c.rotateZ(Math.PI / 2); c.translate((x0 + x1) / 2, l.y, l.z);
    add.push({ c, i: l.i, _lc0: [l.z, l.y, 0], _lc1: [n.z, n.y, 0] });
  }
  if (!add.length) return g;
  const out = new THREE.BufferGeometry(), extra = add.reduce((s, a) => s + a.c.attributes.position.count, 0);
  for (const [name, a] of Object.entries(A)) {
    const s = a.itemSize, arr = new Float32Array((a.count + extra) * s), get = [a.getX, a.getY, a.getZ, a.getW]; let o = 0;
    for (let i = 0; i < a.count; i++) for (let k = 0; k < s; k++) arr[o++] = get[k].call(a, i);
    for (const { c, i, ...lc } of add) for (let v = 0, n = c.attributes.position.count; v < n; v++) for (let k = 0; k < s; k++) {
      const own = name === 'position' || name === 'normal' ? c.attributes[name] : null; arr[o++] = own ? own.array[v * 3 + k] : lc[name] ? lc[name][k] : get[k].call(a, i) * (a === C ? 0.5 : 1);
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, s));
  }
  out.computeBoundingBox(); return out;
}
const REPAIR_TIME = 8;
// M1A1-style stowage: ready rack in the turret bustle behind blast doors (fast loading, vents upward through
// blow-off panels if hit) and a hull rack (slow: the loader has to reach down into the hull; a hit there can
// destroy the tank). Rounds can be moved from the hull to the bustle while the tank stands still.
export const RACK_READY = 36, RACK_HULL = 24; // 60 rounds in all (was 30 + 10)
export const HULL_STAGE1 = 10; // hull rounds 1-10 in the rack by the driver, 11-24 in the extra racks (module hullAmmo2)
export const MED_TIME = 6;
// split a loadout into bustle / hull: given ready counts where possible, else fill the bustle first
export function splitRack(L, R) {
  const ready = {}, hull = {}; let rt = 0;
  for (const k of AMMO_ORDER) { const n = L[k] || 0; let r = R && R[k] != null ? Math.min(n, R[k]) : n; r = Math.min(r, RACK_READY - rt); ready[k] = r; rt += r; hull[k] = n - r; }
  return { ready, hull };
}
// track belt: the lower run (and the bottom of the wraps) is pushed up/down with the road wheel under it,
// interpolated along the hull between wheel stations and fading out towards the top run
// With link tracks (the new model: one mesh per link) every link is also moved round the belt: it slides from its
// own rest place (centre and angle in the side view, attribute _lc0) towards the next link's (_lc1) by uF = the
// belt travel modulo one link pitch, which looks exactly like the belt running.
// the lower run is drawn from a dense profile (3 points per gap between stations), not only from the wheels: between
// two wheels it also rides over the top of a bump or a step edge instead of cutting through it
// Cast steel tracks: the raised faces that run on the ground are ground bright, the hollows keep rust and dried mud.
// Link tracks (lk) take the wear from the height within the link (vSt: across, outward, along; the same for every
// link, so nothing jumps as the belt runs), the workshop's belt from its texture (bright = worn).
export function steelFrag(src, lk) {
  return src.replace('#include <common>', `#include <common>
float stW = 0.0; ${lk ? 'varying vec3 vSt;' : ''}
float sH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float sN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sH(i), sH(i + vec3(1,0,0)), f.x), mix(sH(i + vec3(0,1,0)), sH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(sH(i + vec3(0,0,1)), sH(i + vec3(1,0,1)), f.x), mix(sH(i + vec3(0,1,1)), sH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
${lk ? `{ float n = sN(vSt * 16.0), m = sN(vSt * 70.0 + 5.0), k = clamp(vColor.g / 0.05, 0.55, 1.0);
  stW = smoothstep(${LINK_Y[0]}, ${LINK_Y[1]}, vSt.y + (n - 0.5) * 0.03) * (0.72 + 0.28 * m);
  vec3 low = mix(vec3(0.075, 0.066, 0.058), vec3(0.105, 0.066, 0.042), smoothstep(0.45, 0.8, n) * 0.8) * (0.75 + 0.5 * m);
  diffuseColor.rgb = diffuse * k * mix(low, vec3(0.2, 0.19, 0.178), stW); }` : `stW = smoothstep(0.05, 0.3, diffuseColor.g);`}`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.88, 0.42, stW);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.25, 0.6, stW);');
}
const LINK_Y = ['0.015', '0.085'];
// height of a belt's underside at z where it runs from under wheel a (centre z, y, radius) up to wheel b ahead of it
export function lowPath(z, za, ya, ra, zb, yb, rb) {
  const dz = zb - za, dy = yb - ya, L = Math.hypot(dz, dy), c = Math.max(-1, Math.min(1, (ra - rb) / L)), s = Math.sqrt(1 - c * c), nz = (c * dz + s * dy) / L, ny = (c * dy - s * dz) / L; // the common tangent's normal, downwards
  const pz = za + ra * nz, py = ya + ra * ny, qz = zb + rb * nz, qy = yb + rb * ny;
  if (z <= pz) return ya - Math.sqrt(Math.max(0, ra * ra - Math.max(0, z - za) ** 2));
  if (z >= qz) return yb - Math.sqrt(Math.max(0, rb * rb - Math.min(rb, Math.abs(z - zb)) ** 2));
  return py + (qy - py) * (z - pz) / (qz - pz);
}
const beltK = M => (M.stations.length - 1) * 3 + 1;
function beltShader(mat, U, M) {
  // (the tank's own measures are uniforms, not numbers in the source: one program serves every tank, or the game would stand
  // still for a new one each time a model it has not drawn yet drives into view)
  const ST = M.stations, n = ST.length, lk = !!M.links;
  const KD = beltK(M), z0 = ST[0].z, dz = (ST[n - 1].z - z0) / (KD - 1), KM = KD <= 48 ? 48 : KD;
  const uB = { value: new THREE.Vector4(z0, dz, KD - 1, 0) }, uE = { value: new THREE.Vector2(M.beltFade ? M.beltFade[0] : M.trackTop + 0.1, M.beltFade ? M.beltFade[1] : M.trackTop + 0.53) };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTrD = U.uTrD; sh.uniforms.uBelt = uB; sh.uniforms.uBeltE = uE; sh.uniforms.uSag = U.uSag; sh.uniforms.uSagP = U.uSagP; if (lk) sh.uniforms.uF = U.uF;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform float uTrD[${KM}]; uniform vec4 uBelt; uniform vec2 uBeltE;
${SAG_PARS}${lk ? `
uniform float uF; varying vec3 vSt; attribute vec3 _lc0; attribute vec3 _lc1;` : ''}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${lk ? `
{ float da = (_lc1.z - _lc0.z) * uF, c = cos(da), s = sin(da); objectNormal.zy = vec2(objectNormal.z * c - objectNormal.y * s, objectNormal.z * s + objectNormal.y * c); }` : ''}
{ float sl = sagAt(position.z, position.y).y; objectNormal.zy = vec2(objectNormal.z - sl * objectNormal.y, objectNormal.y + sl * objectNormal.z); }`).replace('#include <begin_vertex>', `#include <begin_vertex>
${lk ? `{
  vec2 q = position.zy - _lc0.xy; float a0 = -_lc0.z, a1 = mix(_lc0.z, _lc1.z, uF);
  vec2 l = vec2(q.x * cos(a0) - q.y * sin(a0), q.x * sin(a0) + q.y * cos(a0));
  vec2 c = mix(_lc0.xy, _lc1.xy, uF);
  transformed.zy = c + vec2(l.x * cos(a1) - l.y * sin(a1), l.x * sin(a1) + l.y * cos(a1)); vSt = vec3(position.x, l.y, l.x);
}` : ''}
{
  float sag = sagAt(transformed.z, transformed.y).x; // the slack top run
  float tr = 0.0; float u = (transformed.z - uBelt.x) / uBelt.y;
  if (u >= 0.0 && u <= uBelt.z) { int i = int(min(floor(u), uBelt.z - 1.0)); tr = mix(uTrD[i], uTrD[i + 1], u - float(i)); }
  transformed.y += tr * (1.0 - smoothstep(uBeltE.x, uBeltE.y, transformed.y)) + sag;
}`);
    sh.fragmentShader = steelFrag(sh.fragmentShader, lk);
  };
  mat.customProgramCacheKey = () => 'belt3' + (lk ? 'L' : '') + KM;
}
// fragments of a skirt panel's geometry: triangles grouped into a 3 (along) x 2 (high) grid by their centre
const fragCache = new WeakMap();
function fragmentGeos(src, z0, len) {
  const cols = len > 1.2 ? 3 : 2;
  if (fragCache.has(src)) return fragCache.get(src);
  const p = src.attributes.position, n = p.count / 3, buckets = new Map();
  for (let t = 0; t < n; t++) {
    let y = 0, z = 0; for (let k = 0; k < 3; k++) { y += p.getY(t * 3 + k) / 3; z += p.getZ(t * 3 + k) / 3; }
    const cz = Math.max(0, Math.min(cols - 1, Math.floor((z - z0) / (len / cols)))), cy = y > 0.95 ? 1 : 0, cell = cz * 2 + cy;
    (buckets.get(cell) || buckets.set(cell, []).get(cell)).push(t);
  }
  const out = [];
  for (const [cell, tris] of buckets) {
    const g = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(src.attributes)) {
      const isz = attr.itemSize, arr = new Float32Array(tris.length * 3 * isz); let o = 0;
      for (const t of tris) for (let k = 0; k < 3; k++) for (let c = 0; c < isz; c++) arr[o++] = attr.array[(t * 3 + k) * isz + c];
      g.setAttribute(name, new THREE.BufferAttribute(arr, isz));
    }
    out.push([cell, g]);
  }
  fragCache.set(src, out); return out;
}
const EXT_MODULES = { trackL: 'Track kiri', trackR: 'Track kanan', barrel: 'Laras', optics: 'Optik' };

// ---------------- model preparation (done once per GLB) ----------------
function triDark(col, t) { let l = 0; for (let k = 0; k < 3; k++) l += col.getX(t * 3 + k) + col.getY(t * 3 + k) + col.getZ(t * 3 + k); return l / 9 < 0.22; }
// within reach of the track wrap round the sprocket (rear) or idler (front)
function nearEnd(p) { for (const st of [STATIONS[0], STATIONS[STATIONS.length - 1]]) if (Math.hypot(p.y - st.y, p.z - st.z) < (st.rr || st.r || 0.4) + 0.3) return true; return false; }
function triMaxY(pos, t) { return Math.max(pos.getY(t * 3), pos.getY(t * 3 + 1), pos.getY(t * 3 + 2)); }
// The model file stores some normals (all the side skirts) pointing into the plate, so those faces were lit from the
// wrong side: bright against the sun, dark towards it. The winding is right; turn such normals round to agree with it.
export function fixNormals(g) {
  const P = g.attributes.position, N = g.attributes.normal; if (!N) return 0; let n = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i + 2 < P.count; i += 3) {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); b.cross(c); if (b.lengthSq() < 1e-14) continue;
    let s = 0; for (let k = 0; k < 3; k++) s += m.fromBufferAttribute(N, i + k).dot(b); if (s >= 0) continue;
    for (let k = 0; k < 3; k++) if (m.fromBufferAttribute(N, i + k).dot(b) < 0) N.setXYZ(i + k, -m.x, -m.y, -m.z); n++;
  }
  return n;
}
export function prepareModel(gltf) {
  const meshes = []; gltf.scene.traverse(o => { if (o.isMesh) meshes.push(o); });
  const parts = {}; // key -> {geos: [{geo, mat}], pivot}
  const wheelBounds = {};
  let trackUV = null;
  meshes.forEach((mesh, mi) => {
    let src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    fixNormals(src);
    if (mi !== 5 && mi !== 8) src = splitSkirtSeams(src);
    const pos = src.attributes.position, n = pos.count / 3;
    const buckets = {};
    const isRunGear = mi === 5 || mi === 8, col = src.attributes.color;
    const tri = new THREE.Vector3();
    for (let t = 0; t < n; t++) {
      tri.set(0, 0, 0);
      for (let k = 0; k < 3; k++) { tri.x += pos.getX(t * 3 + k); tri.y += pos.getY(t * 3 + k); tri.z += pos.getZ(t * 3 + k); }
      tri.divideScalar(3);
      let key = 'hull';
      if (isRunGear) {
        const side = tri.x > 0 ? 'L' : 'R';
        key = 'track' + side;
        if (Math.abs(tri.x) > 1.0 && tri.y > 0.06 && tri.y < 1.2) {
          for (let s = 0; s < STATIONS.length; s++) {
            const st = STATIONS[s];
            if (Math.hypot(tri.y - st.y, tri.z - st.z) < st.r) { key = 'wheel' + side + s; break; }
          }
        }
        // the rest of the wheel mesh is the drive sprocket (rear) and idler (front): they turn and stay on the hull
        // (only within reach of the axle: stray bits of rims / rollers elsewhere stay fixed to the hull instead
        // of swinging around the sprocket axle)
        if (key === 'track' + side && mi === 8) {
          const s = tri.z < 0 ? 0 : STATIONS.length - 1, st = STATIONS[s];
          key = Math.hypot(tri.y - st.y, tri.z - st.z) < st.rr + 0.18 ? 'wheel' + side + s : tri.y < 0.3 ? 'track' + side : 'hull';
        }
      } else if (Math.abs(tri.x) > 1.74 && Math.abs(tri.x) < 1.88 && col && triDark(col, t) && nearEnd(tri) && triMaxY(pos, t) - tri.y < 0.12) {
        key = 'track' + (tri.x > 0 ? 'L' : 'R'); // track pads wrapped round the idler / sprocket, which the side-skirt test would take (small pieces only: the big front mud flap stays with the skirt)
      } else if (Math.abs(tri.x) > 1.74 && tri.y > 0.3 && tri.y < 1.58 && skirtTri(pos, t)) {
        key = 'skirt' + (tri.x > 0 ? 'L' : 'R') + skirtSeg(tri.z); // side-skirt panel that can be blown off
      } else if ((Math.abs(tri.x) > 1.18 && Math.abs(tri.x) < 1.9 && (tri.y < 0.3 || (col && tri.y < 1.34 && Math.abs(tri.x) < 1.86 && triDark(col, t)))) || (Math.abs(tri.x) > 1.08 && Math.abs(tri.x) <= 1.18 && tri.y < 1.34 && col && triDark(col, t) && (tri.y < 0.3 || nearEnd(tri)))) {
        key = 'track' + (tri.x > 0 ? 'L' : 'R'); // dark track pads & guide teeth that the model keeps in the body mesh
      } else if (tri.y > 1.45 && tri.y <= 1.6 && Math.abs(tri.x) < 1.3 && Math.hypot(tri.x - TURRET_PIVOT.x, tri.z - TURRET_PIVOT.z) < 1.35) {
        key = 'turret'; // the turret's bearing ring hangs 0.3 m above the hull roof: it belongs to the turret
      } else if (tri.y > 1.6 && (tri.z < 1.5 ? triMaxY(pos, t) <= 1.705 : tri.z < 2.25 && triMaxY(pos, t) <= 1.76)) {
        // the hull roof slab and engine deck grilles (y 1.58..1.70), and in front of the turret the driver's hatch,
        // periscopes and the front deck plates (below the turret's floor at y 1.78) are hull, not turret: they must not turn with it
        key = 'hull';
      } else if (tri.y > 1.6) {
        if (tri.z > 2.25 && Math.abs(tri.x) < 0.55 && tri.y < 2.5) key = tri.z > 2.85 ? 'barrel' : 'mantlet';
        else key = 'turret';
      }
      (buckets[key] || (buckets[key] = [])).push(t);
    }
    for (const [key, tris] of Object.entries(buckets)) {
      const g = new THREE.BufferGeometry();
      for (const [name, attr] of Object.entries(src.attributes)) {
        const isz = attr.itemSize, arr = new Float32Array(tris.length * 3 * isz);
        let o = 0;
        const get = [attr.getX, attr.getY, attr.getZ, attr.getW];
        for (const t of tris) for (let k = 0; k < 3; k++) for (let c = 0; c < isz; c++) arr[o++] = get[c].call(attr, t * 3 + k);
        g.setAttribute(name, new THREE.BufferAttribute(arr, isz, false));
      }
      g.computeBoundingBox();
      (parts[key] || (parts[key] = { geos: [] })).geos.push({ geo: g, mat: mesh.material, mi });
      if (key.startsWith('wheel')) { const bb = wheelBounds[key] || (wheelBounds[key] = new THREE.Box3()); bb.union(g.boundingBox); }
      if (key === 'trackL' && !trackUV && g.attributes.uv) trackUV = estimateTrackUV(g);
    }
  });
  for (const [k, bb] of Object.entries(wheelBounds)) {
    // spin axis = centre of the circle that best fits the wheel's side outline (bounds are skewed by stray bits:
    // a road wheel's bounds are 0.90 long but 0.78 high, and the idler's sits 0.12 off its station)
    const f = fitWheel(parts[k].geos, bb), c = bb.getCenter(new THREE.Vector3());
    if (f) c.set(c.x, f.y, f.z);
    const st = STATIONS[+k.slice(6)], hh = (bb.max.y - bb.min.y) / 2;
    parts[k].pivot = c; parts[k].rad = st && st.r ? hh : f ? f.r : hh; parts[k].minY = c.y - parts[k].rad; // road wheels: tyre spans the full height
    // triangles outside the wheel's own circle (track links wrapped round it, guide horns) must not spin with it
    if (f) {
      const lim = parts[k].rad + (st && st.r ? 0.004 : 0.012), side = k[5], keep = [];
      for (const gi of parts[k].geos) {
        // road wheels are twin discs (|x| 1.24..1.43 and 1.57..1.76); the track's guide horns stand in the gap between them
        // sprocket / idler: the dark track pads wrapped round them belong to the track
        const col = gi.geo.attributes.color;
        const [inG, outG] = splitTris(gi.geo, (y, z, x, t) => { const d = Math.hypot(y - c.y, z - c.z); return d <= lim && !(st && st.r && Math.abs(Math.abs(x) - 1.5) < 0.058 && d > parts[k].rad * 0.45) && !(!(st && st.r) && d > parts[k].rad * 0.6 && ((col && triDark(col, t)) || Math.abs(Math.abs(x) - 1.5) < 0.13)); });
        if (inG) keep.push({ ...gi, geo: inG });
        if (outG) (parts['track' + side] || (parts['track' + side] = { geos: [] })).geos.push({ ...gi, geo: outG });
      }
      parts[k].geos = keep;
    }
  }
  smoothRoadWheels(parts, STATIONS, TRACK_TOP);
  addFenders(parts);
  return { parts, trackUV, prof: PROF_A };
}
// split a non-indexed geometry by triangle centroid (y, z): [inside, outside], null where empty
function splitTris(geo, inside) {
  const P = geo.attributes.position, n = P.count / 3, A = [], B = [];
  for (let t = 0; t < n; t++) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += P.getX(t * 3 + k) / 3; y += P.getY(t * 3 + k) / 3; z += P.getZ(t * 3 + k) / 3; } (inside(y, z, x, t) ? A : B).push(t); }
  if (!B.length) return [geo, null];
  const make = tris => { if (!tris.length) return null; const g = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geo.attributes)) { const isz = attr.itemSize, arr = new Float32Array(tris.length * 3 * isz); let o = 0;
      for (const t of tris) for (let k = 0; k < 3; k++) for (let c = 0; c < isz; c++) arr[o++] = attr.array[(t * 3 + k) * isz + c];
      g.setAttribute(name, new THREE.BufferAttribute(arr, isz)); }
    g.computeBoundingBox(); return g; };
  return [make(A), make(B)];
}
// spin circle of a wheel part: the (centre, radius) in the side view that the most vertices lie on (a small Hough
// search). Robust to stray bits of hub, arm or rim that skew the bounds.
function fitWheel(geos, bb) {
  const seen = new Set(), pts = [];
  for (const { geo } of geos) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) {
    const z = P.getZ(i), y = P.getY(i), key = Math.round(z * 500) + ',' + Math.round(y * 500); if (!seen.has(key)) { seen.add(key); pts.push(z, y); } } }
  if (pts.length < 24) return null;
  const hh = (bb.max.y - bb.min.y) / 2, cy0 = (bb.max.y + bb.min.y) / 2, cz0 = (bb.max.z + bb.min.z) / 2;
  const score = (cz, cy, r, tol) => { let n = 0; for (let k = 0; k < pts.length; k += 2) { const d = Math.hypot(pts[k] - cz, pts[k + 1] - cy) - r; if (d < tol && d > -tol) n++; } return n; };
  let best = { z: cz0, y: cy0, r: hh, n: -1 };
  const search = (zs, ys, rs, tol) => { for (const r of rs) for (const y of ys) for (const z of zs) { const n = score(z, y, r, tol); if (n > best.n) best = { z, y, r, n }; } };
  const rng = (c, h, st) => { const a = []; for (let v = c - h; v <= c + h + 1e-9; v += st) a.push(v); return a; };
  search(rng(cz0, 0.16, 0.02), rng(cy0, 0.08, 0.02), rng(hh * 0.92, hh * 0.08, 0.01), 0.012);
  const b0 = best; search(rng(b0.z, 0.02, 0.004), rng(b0.y, 0.02, 0.004), rng(b0.r, 0.01, 0.004), 0.006);
  return best.n > 8 ? best : null;
}
function estimateTrackUV(g) {
  // regress uv against z on the ground run of the track to find a scroll axis & rate (uv per model unit)
  const p = g.attributes.position, uv = g.attributes.uv; let n = 0, sz = 0, su = 0, sv = 0, szz = 0, szu = 0, szv = 0;
  for (let i = 0; i < p.count; i++) { if (p.getY(i) > 0.06) continue; const z = p.getZ(i), u = uv.getX(i), v = uv.getY(i); n++; sz += z; su += u; sv += v; szz += z * z; szu += z * u; szv += z * v; }
  if (n < 20) return null;
  const den = n * szz - sz * sz; if (Math.abs(den) < 1e-6) return null;
  const ku = (n * szu - sz * su) / den, kv = (n * szv - sz * sv) / den;
  return Math.abs(ku) > Math.abs(kv) ? { axis: 'x', k: ku } : { axis: 'y', k: kv };
}

// ---- camouflage paint: a pattern (blotches, digital, stripes, splinter) in up to three colours painted over the
// hull and turret in model space, keeping the texture's light/dark detail; dark parts (rubber, glass, black
// fittings) and the running gear stay unpainted
export const PAINT_PATTERNS = [['none', 'Polos'], ['blotch', 'Bercak (NATO)'], ['digital', 'Digital'], ['stripe', 'Belang (tiger)'], ['splinter', 'Splinter']];
export const PAINT_PALETTES = [
  // colours after real paints (NATO three-tone green/brown/black, CARC tan, Bundeswehr-style urban, winter whitewash),
  // kept a little lighter than the paint chips: tanks read darker at a distance than a colour swatch
  ['Woodland NATO', ['#5d6b45', '#6e5d44', '#34332c']], ['Gurun', ['#c9b388', '#9c8360', '#ddd1b0']], ['Urban', ['#9da1a4', '#63686c', '#cdd0d2']],
  ['Musim dingin', ['#e9edef', '#b3b8bb', '#727779']], ['Hutan tropis', ['#56703c', '#3a4a2d', '#8e9655']], ['Pasir & hijau', ['#bfa978', '#6c7949', '#4d4534']],
];
const PATTERN_ID = { none: 0, blotch: 1, digital: 2, stripe: 3, splinter: 4 };
const NO_ROOM = new Float32Array(17).fill(9);
// bogie arms and springs (builder.js bogieGeo): each vertex takes its share of its own wheel's movement. uArm = [up, forward] per wheel
function armShader(mat, uArm) {
  const f = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { f.call(mat, sh, r); sh.uniforms.uArm = uArm;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aArm; uniform vec2 uArm[20];').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.yz += uArm[int(aArm.x + 0.5)] * aArm.y;'); };
  mat.customProgramCacheKey = () => 'tankcamoArm';
}
function camoShader(mat, U, wheel, tyre, part = 0) { // wheel: its axle (y, z) in model space, radius and centre x, or none; tyre: see flexTyre
  const uWheel = { value: wheel || new THREE.Vector4() }, uTyre = { value: tyre ? tyre.v : new THREE.Vector4() }, uRoom = { value: tyre ? tyre.room : NO_ROOM };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, LUX, { uWheel, uTyre, uRoom, uPart: { value: part } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCamoP; uniform vec4 uWheel, uTyre; uniform float uPart, uRoom[17]; ' + AER_PARS + '\nfloat tyreRoom(float a) { if (a < 0.0 || a > 16.0) return 9.0; int i = int(min(a, 15.0)); return mix(uRoom[i], uRoom[i + 1], a - float(i)); }').replace('#include <begin_vertex>', `#include <begin_vertex>
vCamoP = position;
// a loaded tyre: the rubber outside the rim gives way to whatever it stands on (uRoom = distance from the axle to the
// ground in 17 directions, 12.5 deg apart, from behind over straight down to ahead; uTyre.xy = straight down in the
// turning wheel's own y, z), its side walls bulge out where it is squashed and lean over in a turn (w)
if (uTyre.z > 0.0) { vec2 q = position.yz - uWheel.xy; float rho = length(q), rim = uWheel.z * 0.63, wall = uWheel.z - rim;
  if (rho > rim) { float an = atan(dot(q, vec2(uTyre.y, -uTyre.x)), dot(q, uTyre.xy)) * 4.58366 + 8.0; // 1 / 12.5 deg
    float sq = clamp((uWheel.z - tyreRoom(an)) / wall, 0.0, 1.0), h = min(1.0, (rho - rim) / wall);
    float soft = 0.4 * sq + 0.3 * clamp((uWheel.z - tyreRoom(an - 1.6)) / wall, 0.0, 1.0) + 0.3 * clamp((uWheel.z - tyreRoom(an + 1.6)) / wall, 0.0, 1.0);
    transformed.yz = uWheel.xy + q / rho * (rim + (rho - rim) * (1.0 - sq));
    transformed.x += (position.x - uWheel.w) * 0.75 * soft * sin(3.14159 * h) + uTyre.w * smoothstep(0.0, 0.12, soft) * h; } }
` + aerMain(1 / S, 'uPart'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCamoP; ${LUX_PARS}${CAUSTICS}float gRough = 0.0, gH = 0.0; uniform float uCamoMode, uCamoScale, uGrime, uPart; uniform vec4 uWheel, uBush[24]; uniform int uBushN; uniform vec3 uCamoA, uCamoB, uCamoC, uRustC[6]; uniform float uRust; uniform vec4 uRustZ, uRustW; float gRust = 0.0;
float cH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float cN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cH(i), cH(i + vec3(1,0,0)), f.x), mix(cH(i + vec3(0,1,0)), cH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(cH(i + vec3(0,0,1)), cH(i + vec3(1,0,1)), f.x), mix(cH(i + vec3(0,1,1)), cH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float cF(vec3 p){ return cN(p) * 0.55 + cN(p * 2.03 + 7.1) * 0.3 + cN(p * 4.1 + 3.3) * 0.15; }
vec3 camoCol(vec3 p){
  p /= uCamoScale; float a, b;
  if (uCamoMode < 1.5) { a = cF(p * 0.75); b = cF(p * 0.75 + 31.7); }
  else if (uCamoMode < 2.5) { vec3 q = floor(p * 5.0) / 5.0; a = cF(q * 0.8) + (cH(floor(p * 5.0)) - 0.5) * 0.12; b = cF(q * 0.8 + 31.7) + (cH(floor(p * 5.0) + 9.0) - 0.5) * 0.12; }
  else if (uCamoMode < 3.5) { float w = cF(p * vec3(0.4, 0.9, 0.4)) * 2.2; a = 0.5 + 0.5 * sin(p.z * 2.6 + p.x * 0.6 + w * 3.2); a = a * 0.75 + cN(p * 3.0) * 0.25; b = cF(p * 0.6 + 31.7); }
  else { vec3 r = vec3(dot(p, vec3(0.8, 0.3, 0.5)), dot(p, vec3(-0.4, 0.9, 0.2)), dot(p, vec3(0.3, -0.2, 0.9))); a = cH(floor(r * 0.9)); b = cH(floor(r * 0.7 + 3.0) + 5.0); }
  vec3 c = uCamoA; if (a > 0.56) c = uCamoB; if (b > 0.6 && a <= 0.56) c = uCamoC; return c; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
// paint: the chosen colour as it is (the texture only adds mild light/dark detail, it no longer darkens the
// paint), a faint sun-faded top, slightly softened pattern edges and fine mottling so it does not look flat
if (uCamoMode > 0.5) { float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)); float detail = clamp(0.85 + (lum - 0.2) * 0.6, 0.85, 1.12);
  vec3 pc = camoCol(vCamoP), pe = camoCol(vCamoP + vec3(0.035, 0.02, 0.03)); pc = mix(pc, pe, 0.35);
  float mott = 0.94 + 0.1 * cN(vCamoP * 9.0); float fade = 1.0 + 0.06 * smoothstep(1.6, 2.6, vCamoP.y);
  float cover = smoothstep(0.03, 0.07, lum);
#ifdef USE_COLOR
  // glass, lamps, number plates and white figures, red and orange lights, wood, leather, rust, canvas and cans are no painted steel: told by their hue
  if (uGrime > 0.5) { float mx = max(max(vColor.r, vColor.g), vColor.b) + 1e-4; vec3 h = vColor.rgb / mx; cover *= 1.0 - max(max(smoothstep(0.03, 0.12, h.b - h.r), smoothstep(0.02, 0.06, h.g - h.r)), max(smoothstep(0.69, 0.62, h.g), max(smoothstep(0.35, 0.45, mx) * smoothstep(0.7, 0.8, h.b), smoothstep(0.88, 0.92, h.g) * smoothstep(0.7, 0.62, h.b)))); }
#endif
  vec3 painted = pc * detail * mott * fade; diffuseColor.rgb = mix(diffuseColor.rgb, painted, cover); }
// an old body rusts through its paint (livery.js): from the sills and the wheel arches upwards, under the edge of the bed, in blisters on the flat tops, with brown
// water marks running down. Only the paint itself (uRustC: the body's colour and its stripes'), not glass, lamps and rubber
#ifdef USE_COLOR
if (uRust > 0.0 && uWheel.z <= 0.0) { float own = 0.0, vl = length(vColor.rgb) + 1e-4; for (int i = 0; i < 6; i++) { float l = length(uRustC[i]) + 1e-4; own = max(own, step(0.985, dot(vColor.rgb, uRustC[i]) / (vl * l)) * step(0.55, vl / l) * step(vl / l, 1.7)); }
  if (own > 0.0) { vec3 p = vCamoP * 0.92, q = p + uRustZ.w; float n = cF(q * vec3(2.6, 3.4, 2.6)), f = cN(q * 17.0), ff = cN(q * 52.0), low = 1.0 - smoothstep(0.0, 0.34, p.y - uRustZ.x), h = min(length(p.zy - uRustW.xz), length(p.zy - uRustW.yz)) - uRustW.w, arch = (1.0 - smoothstep(0.0, 0.17, abs(h))) * step(p.y, uRustZ.y), top = smoothstep(uRustZ.y - 0.03, uRustZ.y + 0.05, p.y), rim = 1.0 - smoothstep(0.0, 0.11, abs(p.y - uRustZ.z));
    float k = n + (f - 0.5) * 0.3 + (ff - 0.5) * 0.14 + 0.3 * low + 0.24 * arch + 0.1 * rim + 0.02 * top, lim = 1.03 - 0.33 * uRust, r = smoothstep(lim, lim + 0.05, k), bub = smoothstep(lim - 0.09, lim + 0.01, k);
    float run = smoothstep(0.56, 0.86, cN(vec3(q.x * 3.0, q.y * 0.9, q.z * 21.0) + 5.0)) * smoothstep(0.34, 0.62, cF(vec3(q.x, q.y * 0.5 + 3.0, q.z) * 2.2)) * (1.0 - top) * uRust;
    vec3 rc = mix(vec3(0.085, 0.03, 0.014), vec3(0.3, 0.092, 0.022), smoothstep(0.25, 0.75, f * 0.6 + ff * 0.4)); rc = mix(rc, vec3(0.42, 0.155, 0.04), smoothstep(0.62, 0.85, ff) * 0.5); rc *= 0.55 + 0.45 * n;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.5, 0.3), run * 0.62); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.44, 0.26) + vec3(0.02, 0.006, 0.0), bub * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, rc, r * 0.96); gRust = max(r, bub * 0.4); } }
#endif
// untextured model ('b'): weathering in model space: blotchy wear, fine speckle, dust rising from the ground
// a wheel turns, so its dirt depends only on the distance from the axle: the same all the way round
if (uGrime > 0.5) { bool whl = uWheel.z > 0.0; float wr = whl ? length(vCamoP.yz - uWheel.xy) : 0.0; vec3 gp = whl ? vec3(vCamoP.x, wr, 0.0) : vCamoP; float gn = cF(gp * 2.6), gm = cN(gp * 13.0);
  diffuseColor.rgb *= 0.86 + 0.22 * gn + 0.08 * gm;
  float dust = (whl ? 0.35 + 0.3 * smoothstep(0.55, 1.0, wr / uWheel.z) : 1.0 - smoothstep(0.1, 1.3, vCamoP.y)) * (0.5 + 0.5 * gn);
  if (whl) dust *= mix(0.4, 1.0, smoothstep(0.02, 0.09, dot(diffuseColor.rgb, vec3(0.333)))); // (rubber stays dark)
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.30, 0.22), dust * 0.4); gRough = dust * 0.25 + (gm - 0.5) * 0.08 + (0.5 - gn) * 0.12;
  if (uLux > 0.0 && length(vViewPosition) < 22.0) gH = (cN(gp * 46.0) * 0.6 + cN(gp * 110.0) * 0.4) * 0.0008 * (1.0 - smoothstep(10.0, 22.0, length(vViewPosition))); } // cast / anti-slip texture of the armour
gRough += gRust * 0.35;
// camouflage bushes (uBush: place, size; negative = on the turret): the plate under them lies in their shade and carries fallen
// leaves and dirt, so the branches look laid on the tank and not hung in front of it
if (uBushN > 0 && uWheel.z <= 0.0) { vec3 fn = normalize(cross(dFdx(vCamoP), dFdy(vCamoP))); float sd = 0.0, near = 0.0, bn = cN(vCamoP * 5.0) - 0.5;
  for (int i = 0; i < 24; i++) { if (i >= uBushN) break; vec4 b = uBush[i]; if ((b.w < 0.0) != (uPart > 0.5)) continue; vec3 e = vCamoP - b.xyz; float q = dot(e, e) / (b.w * b.w) * (1.0 + bn * 0.9); sd += 1.25 * exp(-q * 1.7); near = max(near, 1.0 - smoothstep(0.3, 2.0, q)); }
  if (near > 0.0) { float litter = 0.0, tone = 0.0;
    if (abs(fn.y) > 0.75) for (int k = 0; k < 2; k++) { vec2 g = vCamoP.xz * (k == 0 ? 11.0 : 17.0) + float(k) * 5.3, id = floor(g), f = fract(g) - 0.5; float h = cH(vec3(id, float(k))), a = h * 40.0; if (h > near * near * 0.22) continue;
      f += (vec2(cH(vec3(id, 3.0)), cH(vec3(id, 7.0))) - 0.5) * 0.4; f = vec2(f.x * cos(a) - f.y * sin(a), f.x * sin(a) + f.y * cos(a)); if (abs(f.x) < 0.3 && abs(f.y) < 0.13 * (1.0 - f.x * f.x * 11.0)) { litter = 1.0; tone = cH(vec3(id, 11.0)); } }
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.115, 0.075), near * (0.16 + 0.3 * smoothstep(0.3, 0.75, cN(vCamoP * 7.0))));
    diffuseColor.rgb = mix(diffuseColor.rgb, tone < 0.6 ? vec3(0.06, 0.07, 0.022) : vec3(0.12, 0.075, 0.03), litter * 0.85);
    diffuseColor.rgb *= 1.0 - min(1.0, sd) * (0.6 + 0.32 * smoothstep(0.3, 0.65, cN(vCamoP * 15.0) * 0.6 + cN(vCamoP * 31.0) * 0.4)); gRough += 0.15 * near; } }
#ifdef USE_FOG
if (uLux > 0.0 && vFogWorld.y < ${WATER_LEVEL.toFixed(2)}) diffuseColor.rgb *= 0.75 + 0.9 * uSunK * caustic(vFogWorld.xz * 0.6);
#endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + uLux * (gRough - 0.06) - uWet * 0.3, 0.12, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (uLux > 0.0) { vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1) * faceDirection; vec3 gr = sign(det) * (dFdx(gH) * R1 + dFdy(gH) * R2); normal = normalize(abs(det) * normal + gr); }`)
      .replace('#include <lights_fragment_end>', RIM);
  };
  mat.customProgramCacheKey = () => 'tankcamo4';
}
const CAMOS = {
  desert: { base: [1, 1, 1], name: 'Gurun (asli)' },
  nato: { base: [0.74, 0.95, 0.62], name: 'Hijau NATO' },
  urban: { base: [0.78, 0.8, 0.84], name: 'Urban' },
  winter: { base: [1.3, 1.34, 1.4], name: 'Musim dingin' },
  enemy: { base: [0.6, 0.66, 0.52], name: 'Musuh' },
};
export { CAMOS };
// how light the player wants the paint (slider in the garage): 0.5 dark .. 1.6 light, 1 as it is
export const paintLum = p => Math.min(1.6, Math.max(0.5, +(p && p.lum) || 1));

// world matrices of a tank's moving frames only (groups), not of its meshes, wheels and side panels
function frameChain(o) {
  const w = o.matrixWorld; for (const c of o.children) { if (c.isMesh || c.userData.still) continue; if (c.matrixAutoUpdate) c.updateMatrix(); c.matrixWorld.multiplyMatrices(w, c.matrix); if (c.children.length) frameChain(c); }
}
const OX = new THREE.Vector3();
const _xp = new THREE.Vector3(), _xd = new THREE.Vector3();
// the M1's turbine blows out through the grille across its tail
const EXH_M1 = [-0.55, 0, 0.55].map(x => ({ p: new THREE.Vector3(x, 1.18, -4.02), d: new THREE.Vector3(0, 0.15, -1).normalize(), r: 0.16 }));
let TANK_ID = 0;
const SIDES2 = [1, -1], RIMK = [-0.65, 0.65], RUNK = [0.3, 0.55, 0.8, 1], _sf = new THREE.Vector3(), _sr = new THREE.Vector3(), _si = new THREE.Matrix4(), _sp = new THREE.Vector3(); // (sampleGround, suspension: 60 times a second for every tank)
// a mount with limited traverse: how far it stands from the middle of its arc, and the nearest angle inside the arc
const offMid = (M, y) => wrap(y - (M.travMid || 0)), inArc = (M, y) => wrap((M.travMid || 0) + THREE.MathUtils.clamp(offMid(M, y), -M.travLim, M.travLim));
export class Tank {
  constructor(game, model, opts) {
    this.game = game; this.id = ++TANK_ID; this.team = opts.team; this.isPlayer = !!opts.player;
    this.name = opts.name || 'Tank';
    this.upg = opts.upg || { engine: 0, armor: 0, reload: 0, optics: 0 };
    this.root = new THREE.Group(); this.root.name = 'tank' + this.id;
    this.hull = new THREE.Group(); this.root.add(this.hull);
    this.body = new THREE.Group(); this.body.scale.setScalar(S); this.hull.add(this.body);
    this.mats = [];
    this.model = model; this.M = model.prof || PROF_A; this.modelId = this.M.id;
    this.camo = opts.camo || 'desert';
    this.camoU = { ...rustU(), ...aerU(), uBush: { value: Array.from({ length: 24 }, () => new THREE.Vector4(0, 0, 0, 1)) }, uBushN: { value: 0 }, uGrime: { value: this.M.id === 'b' || this.M.grime ? 1 : 0 }, uCamoMode: { value: 0 }, uCamoScale: { value: 1 }, uCamoA: { value: new THREE.Color() }, uCamoB: { value: new THREE.Color() }, uCamoC: { value: new THREE.Color() } };
    this.paint = opts.paint || null;
    const mk = this._mk = (key, parent) => {
      const P = model.parts[key]; if (!P) return null;
      const grp = new THREE.Group();
      for (const { geo, mat, mi, noShadow, plain } of P.geos) {
        let m = mat;
        if (plain) m = mat.clone(); // rubber tyres: not painted
        else if (!m.transparent) { m = mat.clone(); const track = key.startsWith('track'); this.mats.push({ m, mi, base: mat.color.clone(), track, key: mat.uuid }); if (!track) camoShader(m, this.camoU, key.startsWith('wheel') && P.pivot ? new THREE.Vector4(P.pivot.y, P.pivot.z, P.rad || 0.4, P.pivot.x) : null, P.tyre ? (grp.userData.tyre || (grp.userData.tyre = { v: new THREE.Vector4(), room: new Float32Array(17).fill(9) })) : null, /^(turret|mantlet|barrel|gun)/.test(key) ? 1 : 0); } // paint everything but the track belts (wheels included)
        const mesh = new THREE.Mesh(geo, m); mesh.castShadow = !m.transparent && !noShadow; mesh.receiveShadow = true;
        grp.add(mesh);
      }
      parent.add(grp); return grp;
    };
    setupAerials(this, model, 1 / S); this.hullMesh = mk('hull', this.body); setupFold(this, model, mk); setupEmplace(this, model, mk); // (a gun between two chassis: they are groups of their own)
    this.armU = null; const arms = mk('arms', this.body);
    if (arms) { this.armU = { value: Array.from({ length: 20 }, () => new THREE.Vector2()) }; arms.traverse(o => { if (o.isMesh) { armShader(o.material, this.armU); o.frustumCulled = false; } }); }
    // tracks with independently scrolling textures
    this.trackUV = model.trackUV;
    this.tracks = {};
    this.makeTrack = side => {
      const g = mk('track' + side, this.body);
      const U = { uTr: { value: new Float32Array(this.M.stations.length) }, uTrD: { value: new Float32Array(beltK(this.M)) }, uF: { value: 0 }, uSag: { value: new Float32Array(SAG_N) }, uSagP: { value: new THREE.Vector4() } };
      if (g) g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (o.material.map) { o.material.map = o.material.map.clone(); o.material.map.needsUpdate = true; } beltShader(o.material, U, this.M); this.mats.push({ m: o.material, mi: 5, base: o.material.color.clone(), track: true }); } });
      if (this.tracks[side]) this.tracks[side].U = U; else this._U = U;
      if (g && this.camo && this.tracks[side]) this.applyCamo(this.camo);
      return g;
    };
    for (const side of ['L', 'R']) { const g = this.makeTrack(side); this.tracks[side] = { g, off: 0, U: this._U }; }
    // underside of the track's lower run (body units): the suspension puts THIS on the ground, not the wheel rim
    this.trackBot = Infinity;
    for (const k of ['trackL', 'trackR']) { const P = model.parts[k]; if (P) for (const g of P.geos) { if (!g.geo.boundingBox) g.geo.computeBoundingBox(); this.trackBot = Math.min(this.trackBot, g.geo.boundingBox.min.y); } }
    if (!isFinite(this.trackBot)) this.trackBot = 0;
    this.skirts = {};
    for (const id of SKIRT_IDS) { const g = mk(id, this.body); if (g) g.userData.still = true; this.skirts[id] = { g, hp: 100, gone: false }; }
    // road wheels, sprocket & idler: individual pivots for rotation and per-wheel suspension travel
    this.wheels = []; const roadS = this.M.stations.map((q, i) => q.kind === 'road' ? i : -1).filter(i => i >= 0);
    for (const side of ['L', 'R']) for (let s = 0; s < this.M.stations.length; s++) {
      const key = 'wheel' + side + s; const P = model.parts[key]; if (!P) continue;
      const pivot = new THREE.Group(); pivot.position.copy(P.pivot); pivot.userData.still = true; (this.sp ? chassisOf(this, P.pivot.z).g : this.body).add(pivot);
      if (this.M.stations[s].steer) pivot.rotation.order = 'YXZ'; // steered wheel: turn, then spin
      const inner = mk(key, pivot); inner.position.copy(P.pivot).negate();
      // road wheels are lowered onto the inner face of the track pads (the model leaves a ~4 cm gap) and spin
      // with their real radius; sprocket / idler spin at their pitch radius
      const road = this.M.stations[s].road;
      this.wheels.push({ key, inner, hp: 100, gone: false, side, s, pivot, rest: P.pivot.clone(), r: this.M.stations[s].r || this.M.stations[s].rr, spinR: road ? Math.max(0.3, P.rad) : this.M.stations[s].rr, seat: road ? Math.min(0, this.M.trackTop - P.minY) : 0, road, travel: 0, ang: 0, arm: this.armU && roadS.includes(s) ? this.armU.value[2 * roadS.indexOf(s) + (side === 'L' ? 0 : 1)] : null });
    }
    // an artillery lorry's rear spade: folded up on the move, let down on the ground to fire (deploy 0..1)
    setupLift(this); // the EBR's steel wheels
    this.deploy = 0; this.deployWant = this.spadeMan = this.spadeOff = this.down = false; this.artyAim = null;
    if (model.parts.spade) { const P = model.parts.spade; this.spade = new THREE.Group(); this.spade.position.copy(P.pivot); this.body.add(this.spade); mk('spade', this.spade).position.copy(P.pivot).negate(); this.spadeDown = P.down; const F = model.parts.spadeFoot; setupSpadeRams(this, mk, P.rams, F && F.rams); if (F) { const g = this.spadeFoot = new THREE.Group(); g.position.copy(F.pivot).sub(P.pivot); g.flat = F.flat; this.spade.add(g); mk('spadeFoot', g).position.copy(F.pivot).negate(); } }
    if (model.parts.leg0) { this.legs = [0, 1, 2, 3].map(i => { const P = model.parts['leg' + i], F = model.parts['foot' + i], g = new THREE.Group(), f = new THREE.Group(); g.position.copy(P.pivot); this.body.add(g); mk('leg' + i, g).position.copy(P.pivot).negate(); f.position.copy(F.pivot).sub(P.pivot); g.add(f); mk('foot' + i, f).position.copy(F.pivot).negate(); return { g, f, q: P.q, r: F.q }; }); this.spade = this.legs[0].g; this.spadeDown = 0; } // (four legs that swing out from the sides)
    if (model.parts.radar) setupPost(this, model.parts, mk); // (the command post's radar and attack drones)
    if (model.parts.jacks) { this.jacks = mk('jacks', this.body); this.jackDrop = model.parts.jacks.drop; if (!(this.M.mis && this.M.mis.vert) && !this.spade) { this.spade = this.jacks; this.spadeDown = 0; } } // (Bereg: its four jacks take the place of a spade)
    // the barrel's travel lock on the front plate: up 1 = it holds the barrel, 0 = folded down
    if (model.parts.tlock) { const P = model.parts.tlock, g = new THREE.Group(), c = new THREE.Group(); g.position.copy(P.pivot); this.body.add(g); mk('tlock', g).position.copy(P.pivot).negate(); c.position.copy(P.hinge).sub(P.pivot); g.add(c); mk('tlcap', c).position.copy(P.hinge).negate(); this.tl = { g, c, down: P.down, on: true, up: 1, still: 0, fire: 0, ref: null }; }
    // turret & gun
    this.turret = new THREE.Group(); this.turret.position.copy(this.M.turretPivot); this.body.add(this.turret);
    this.turretMesh = mk('turret', this.turret); this.turretMesh.position.copy(this.M.turretPivot).negate();
    this.gun = new THREE.Group(); this.gun.position.copy(this.M.gunPivot).sub(this.M.turretPivot); this.turret.add(this.gun);
    this.gunFrame = new THREE.Group(); this.gunFrame.position.copy(this.M.gunPivot).negate(); this.gun.add(this.gunFrame);
    this.mantletMesh = mk('mantlet', this.gunFrame);
    this.barrelRecoil = new THREE.Group(); this.gunFrame.add(this.barrelRecoil);
    this.barrelMesh = mk('barrel', this.barrelRecoil);
    // rockets on their rails: one mesh drawn as many times as there are rockets left (Tank.rails)
    if (model.parts.rocket) { const P = model.parts.rocket, q = P.geos[0], m = q.mat.clone(); this.mats.push({ m, mi: 8, base: q.mat.color.clone(), track: true });
      const I = this.rocketMesh = new THREE.InstancedMesh(q.geo, m, P.pos.length), X = new THREE.Matrix4(); P.pos.forEach((v, i) => I.setMatrixAt(P.pos.length - 1 - i, X.makeTranslation(v.x, v.y, v.z)));
      I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.userData.extra = true; this.barrelRecoil.add(I); }
    if (model.parts.clamp0) this.clamps = [0, 1, 2].map(i => { const P = model.parts['clamp' + i], g = new THREE.Group(); g.position.copy(P.pivot); g.userData.open = P.open; g.userData.ax = P.ax; this.mantletMesh.add(g); mk('clamp' + i, g).position.copy(P.pivot).negate(); return g; });
    this.gunElev = 0; setupRams(this, mk); setupReload(this, model, mk); setupBig(this, model, mk); setupPod(this); setupST(this, model, mk); setupReco(this, model, mk); // ejection port, the howitzer's breech
    this.frames = { hull: this.body, turret: this.turretMesh, gun: this.gunFrame, barrel: this.barrelRecoil, ...this.frames0 }; setupHatch(this, mk); setupCab(this, mk); if (this.sp) setupCrewGear(this, mk); this.crewV = new CrewView(this); this.lateNumber = opts.late ? performance.now() + 250 : 0; this.number = () => { this.lateNumber = 0; putNumber(this, model); for (const m of this.numbers) m.visible = !(this.paint && this.paint.num === 0); }; if (!opts.late) this.number(); // (late: its place is looked for when the vehicle is already to be seen)
    // a rocket launcher added to the tank: on the turret (turns with it) or on the hull (turns by itself), raised about its trunnions
    this.smkN = this.M.smokeL ? 2 : 0; this.smkCd = 0; this.hurt = false; // smoke grenades: salvoes left, wait (smokes.js); hurt: just hit (read by the AI)
    this.ln = null; if (this.M.addRk) { const A = this.M.addRk, on = A.own ? this.body : this.turret, o = A.own ? new THREE.Vector3() : this.M.turretPivot, L = this.ln = { n: A.n, res: A.n, yaw: 0, el: 0, on: false, T: null, t: 0, rT: 0, idle: 99, solT: 0 };
      L.G = new THREE.Group(); L.G.position.copy(A.pivot).sub(o); on.add(L.G); const tw = mk('lnT', L.G); tw.position.copy(A.pivot).negate(); L.E = new THREE.Group(); L.G.add(L.E); L.F = new THREE.Group(); L.F.position.copy(A.pivot).negate(); L.E.add(L.F); mk('lnF', L.F); if (A.link) { L.rod = new THREE.Group(); on.add(L.rod); L.rod0 = this.M.turretPivot.clone().negate(); mk('lnL', L.rod); }
      const q = model.parts.lnR.geos[0], m = q.mat.clone(), X = new THREE.Matrix4(); this.mats.push({ m, mi: 8, base: q.mat.color.clone(), track: true }); const I = L.mesh = new THREE.InstancedMesh(q.geo, m, A.n); A.pos.forEach((v, i) => I.setMatrixAt(A.n - 1 - i, X.makeTranslation(v.x, v.y, v.z)));
      I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.userData.extra = true; L.F.add(I); this.frames.launcher = L.F; }
    setupGun2(this, mk); setupX(this, mk);
    this.applyCamo(this.camo);
    // ---- state ----
    this.pos = new THREE.Vector3(opts.x || 0, 0, opts.z || 0);
    this.yaw = opts.yaw || 0; this.vL = 0; this.vR = 0; this.vs = 0; this.v = 0; this.yawRate = 0; this.accel = 0;
    this.y = 0; this.yv = 0; this.pitch = 0; this.pv = 0; this.roll = 0; this.rv = 0; this.airborne = false;
    this.turretYaw = this.M.yaw0 || 0; this.gunElev = 0; this.turretRate = 0; this.elevRate = 0;
    this.aimYaw = this.yaw; this.aimPitch = 0;
    // gearbox: the stock tank's X1100 (4 forward, 2 reverse), or a workshop vehicle's own transmission
    this.GEARS = this.M.gears || GEARS; this.NI = this.M.gearN !== undefined ? this.M.gearN : 2; this.gearNames = this.M.gearNames || GEAR_NAMES;
    this.gear = this.NI; this.shiftT = 0; this.rpm = 0.3; this.gp = GP_IDLE; this.engTorque = 0; this.sprocketTorque = 0; this.tractive = 0; this.tcRatio = 1; this.engineOn = true; this.startT = 0; this.manual = false;
    this.mass = (this.M.massKg || 62000) * (1 + this.upg.armor * 0.025);
    this.input = { throttle: 0, steer: 0, brake: false, fire: false, mg: false };
    this.alive = true; this.knocked = false; this.catastrophic = false;
    this.modules = {}; for (const m of this.M.modules) this.modules[m.id] = { ...m, hp: m.hp, max: m.hp };
    for (const m of this.M.helpers || []) this.modules[m.id] = { id: m.id, name: m.name, crew: true, helper: true, hp: 100, max: 100 }; // (more men at the gun: each one lost makes loading slower)
    for (const k of Object.keys(EXT_MODULES)) this.modules[k] = { id: k, name: (this.M.extNames && this.M.extNames[k]) || EXT_MODULES[k], hp: 100, max: 100, ext: true };
    if (this.M.gun2) this.modules.gun2 = { id: 'gun2', name: this.M.gun2.name, hp: 100, max: 100, ext: true };
    for (const G of this.M.xguns || []) this.modules[G.id] = { id: G.id, name: G.name, hp: 100, max: 100, ext: true }; for (const G of this.M.xguns || []) if (!G.inside) this.modules[G.rack] = { id: G.rack, name: G.rackName, hp: 60, max: 60, ext: true };
    if (this.M.addRk) this.modules.launcher = { id: 'launcher', name: 'Peluncur roket', hp: 100, max: 100, ext: true };
    this.fire = null; this.extinguishers = 2; this.autoHalon = true; this.repairKits = 2; this.repairing = 0;
    const L = this.M.noGun ? { APFSDS: 0, HEAT: 0, HE: 0, SMOKE: 0 } : { ...(opts.load || { APFSDS: 30, HEAT: 14, HE: 10, SMOKE: 6 }) };
    if (this.M.mis) { L.HEAT = this.M.mis.n; L.APFSDS = L.HE = L.SMOKE = 0; } // (a missile carrier: nothing else)
    if (this.M.howitzer) { this.howitzerLoad(L); }
    const rk = this.M.howitzer ? { ready: { APFSDS: 0, HEAT: 0, HE: this.hLoad.HE, SMOKE: this.hLoad.SMOKE }, hull: { APFSDS: 0, HEAT: 0, HE: 0, SMOKE: 0 } } : splitRack(L, opts.rack); if (this.st && this.st.play) stowST(rk); this.ammo = rk.ready; this.hullAmmo = rk.hull; this.mgAmmo = this.M.mis && this.M.mis.vert ? 0 : 2400; this.xferT = 0;
    this.fullLoad = {}; for (const k of AMMO_ORDER) this.fullLoad[k] = (rk.ready[k] || 0) + (rk.hull[k] || 0); // what the base fills it up to
    // bought equipment brought into this battle (player only)
    const X = opts.extra || {};
    this.extinguishers += X.ext || 0; this.repairKits += X.repair || 0; this.medkits = X.med || 0; this.halonSpare = X.halon || 0; this.mgBelts = X.belt || 0; this.healing = 0;
    if (this.M.rocket) { this.rails = this.M.rocket; this.ammo.HE = Math.max(0, this.ammo.HE - this.rails); } this.ripple = false; // starts with full rails
    this.swap = freshCrew(); this.sub = {}; this.reliefT = 0; this._loadK = 0;
    this.selAmmo = this.M.mgun ? 'MG' : this.M.mis ? 'HEAT' : this.M.howitzer ? 'HE' : 'APFSDS'; this.loaded = null; this.reloadT = 0; this.reloadTime = (this.M.reload || 6.0) * (1 - this.upg.reload * 0.075); this.reloadStage = 0;
    this.kinds = chosen(this.M, opts.kinds); this.startReload(); if ((this.M.mis && this.M.mis.one || this.M.bload) && this.loading) { this.loaded = this.loading; this.loading = null; this.reloadT = 0; } // (its one big rocket lies ready on the ramp; the 28 cm was loaded before it was hung in its cradle: on the road it cannot be)
    this.recoil = 0; this.mgCd = 0; this.mgHeat = 0;
     this.repairT = 0;
    this.decals = [];
    this.wheelGround = new Float32Array(this.M.stations.length * 2);
    this.slip = 0; this.inWater = 0; this.drowned = false;
    this.hits = 0; this.lastHitBy = null;
    this.tmpContacts = [];
    this.sync();
  }
  applyCamo(id) {
    this.camo = id; const c = CAMOS[id] || CAMOS.desert;
    this.camoTint = c.base;
    this.applyPaint(this.paint);
  }
  // camouflage paint pattern (overrides the plain colour tint while a pattern is chosen)
  applyPaint(p) {
    this.paint = p; for (const m of this.numbers || []) m.visible = !(p && p.num === 0); putLivery(this); const U = this.camoU, on = p && PATTERN_ID[p.pattern], lum = paintLum(p), q = this.camoTint;
    U.uCamoMode.value = on || 0; U.uCamoScale.value = (p && p.scale) || 1;
    // (Color.set already gives linear colours: converted once more they came out almost black)
    if (on) [U.uCamoA, U.uCamoB, U.uCamoC].forEach((u, i) => u.value.set(p.cols[i]).multiplyScalar(0.84 * lum));
    for (const e of this.mats) if (!(e.track || e.mi === 3)) { if (on || !q) e.m.color.copy(e.base); else e.m.color.setRGB(e.base.r * q[0] * lum, e.base.g * q[1] * lum, e.base.b * q[2] * lum); } // (track belts and the turret-ring opening keep their own look; road wheels are painted)
  }
  // ---------------- convenience ----------------
  get forward() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  get right() { return new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw)); }
  crewAlive() { return this.M.modules.filter(m => m.crew && this.modules[m.id] && this.modules[m.id].hp > 0).length; }
  mod(id) { return this.modules[id]; }
  // a gun set to one side of the turret shoots parallel to the turret's axis: how far the turret turns so that the line meets a point d away
  gunSide(d) { const x = (this.M.muzzle.x - this.M.turretPivot.x) * S; return Math.abs(x) < 0.02 ? 0 : Math.asin(Math.max(-0.3, Math.min(0.3, x / Math.max(4, d)))); }
  muzzleWorld(out = new THREE.Vector3()) { return this.gunFrame.localToWorld(out.copy(this.M.muzzle)); }
  gunDirWorld(out = new THREE.Vector3()) { const a = this.gunFrame.localToWorld(new THREE.Vector3().copy(this.M.muzzle)); const b = this.gunFrame.localToWorld(new THREE.Vector3(this.M.muzzle.x, this.M.muzzle.y, this.M.muzzle.z - 1)); return out.subVectors(a, b).normalize(); }
  coaxWorld(out = new THREE.Vector3()) { return this.turretMesh.localToWorld(out.copy(this.M.coax)); }
  sightWorld(out = new THREE.Vector3()) { return this.turretMesh.localToWorld(out.copy(this.M.sight)); }
  speedKmh() { return this.v * 3.6; }
  powerFactor() {
    const e = this.modules.engine.hp; if (!this.engineOn || e <= 0 || this.drowned) return 0;
    return (e < 50 ? 0.55 : 1) * (1 + this.upg.engine * 0.07);
  }
  canDrive() {
    if (this.modules.trans.hp <= 0) return false;
    if (this.modules.driver.hp <= 0 && this.swap.driver <= 0) return false;
    return true;
  }
  // ---------------- engine & gears ----------------
  toggleEngine() {
    if (!this.alive) return;
    if (this.engineOn) { this.engineOn = false; this.startT = 0; }
    else if (this.modules.engine.hp > 0 && !this.drowned) { this.startT = 2.4; if (this.isPlayer) this.game.audio.noise(null, { dur: 2.2, f0: 300, f1: 900, vol: 0.4, own: true, attack: 0.3 }); }
  }
  shift(d) {
    const max = this.modules.trans.hp < 50 ? Math.min(this.GEARS.length - 1, this.NI + 2) : this.GEARS.length - 1;
    const ng = Math.max(0, Math.min(max, this.gear + d));
    if (ng !== this.gear) { this.gear = ng; this.shiftT = 0.35; if (this.isPlayer) this.game.audio.gearShift(); }
  }
  // ---------------- physics ----------------
  // a howitzer carries HE and smoke only: the anti-tank rounds of the garage's loadout become HE (18 rounds in all, as on a CAESAR)
  howitzerLoad(L) { const n = AMMO_ORDER.reduce((a, k) => a + (L[k] || 0), 0); if (this.M.rocket) { this.hLoad = { HE: n ? this.M.rocket * 3 : 0, SMOKE: 0 }; return; } // (a rocket lorry: three salvoes, one of them on the rails)
    const sm = n ? Math.min(4, L.SMOKE || 0) : 0; this.hLoad = { HE: n ? 18 - sm : 0, SMOKE: sm }; }
  // the spade: down when wanted and the lorry stands still; it cannot drive until it is up again
  // (a gun whose mount has reached its stop: the jacks come up, the vehicle turns itself towards the target, and they go down again)
  artyTurn(dt) {
    const A = this.artyAim, L = this.M.travLim, dv = this.M.drive || 'track', SG = this.M.steering, tn = SG ? SG.turn : 1; let T = this.aTurn;
    if (!L || !this.faceAim || !A || !this.indirect || !this.alive || !this.engineOn || this.puppet || !this.canDrive() || dv === 'wheel' && Math.abs(tn) < 0.03) { this.aTurn = null; return null; }
    const l = A.dir.clone().applyQuaternion(this.body.getWorldQuaternion(new THREE.Quaternion()).invert()), off = Math.atan2(l.x, l.z);
    if (!T) { if (Math.abs(off) <= L + 0.003) return null; T = this.aTurn = { w: dv === 'track' ? 0 : 1, d: 0, t: 0 }; } // w: which way a wheeled one is rolling
    if (Math.abs(off) < Math.max(0.3 * L, L - 0.2)) { this.aTurn = null; return null; }
    T.off = off; return T;
  }
  artyDrive(dt, T) {
    const I = this.input, s = THREE.MathUtils.clamp(-(T.off * 2.2 + this.yawRate * 0.7), -1, 1); I.brake = false; I.throttle = 0; I.steer = Math.abs(s) < 0.25 ? 0.25 * Math.sign(s) : s; if (!T.w) return;
    // wheels do not turn on the spot: forwards and backwards in short arcs, the other way after 6 m, at an obstacle or before deep water
    T.t += dt; T.d += Math.abs(this.v) * dt; const f = this.forward, x = this.pos.x + f.x * T.w * 9, z = this.pos.z + f.z * T.w * 9;
    if (T.d > 6 || T.t > 2.5 && Math.abs(this.v) < 0.2 || this.game.world.groundAt(x, z, this.y + 3) < WATER_Y - 0.6 && T.t > 0.5) { T.w = -T.w; T.d = T.t = 0; }
    const tn = this.M.steering ? this.M.steering.turn : 1; I.throttle = 0.5 * T.w; I.steer = -Math.sign(T.off) * T.w * (tn < 0 ? -1 : 1);
  }
  // the player lets the rear support down himself, or takes it up again (then it stays up until he wants it, or lays the gun from above)
  // -> true: down, false: up, or a text: why it cannot be done here
  toggleSpade() { if (this.sp) { if (!this.spadeMan) { const w = Math.abs(this.v) > 0.3 ? 'Berhenti dulu' : !this.canDrive() || !this.engineOn ? 'Mesin mati: sasis tidak bisa bergerak' : this.deploy > 0 ? null : roomFor(this); if (w) return w; } return this.spadeMan = !this.spadeMan; } const dn = this.deployWant && !this.spadeOff || this.spadeMan; this.spadeMan = !dn; this.spadeOff = !!dn; return !dn; }
  deployUpdate(dt) {
    if (this.rc && this.rc.up > 0 && !this.rc.net) { this.input.throttle = this.input.steer = 0; this.input.brake = true; } // (the crane is up: it stands)
    if (this.sp) return emplaceStep(this, dt);
    if (this.M.mis && this.M.mis.vert) { // Scud-B: standing a moment, the crew raises the missile; to drive on it must come down first
      const I = this.input, go = Math.abs(I.throttle || 0) + Math.abs(I.steer || 0) > 0.05; this.stillT = go || Math.abs(this.v) > 0.3 || this.airborne ? 0 : (this.stillT || 0) + dt; const want = this.down = this.alive && !go && (this.stillT > 1.2 || this.deploy > 0) && !(this.loading && this.rlF < SCL.up); // (to load it, the cradle is laid down)
      if (this.alive) this.deploy = Math.min(1, Math.max(0, this.deploy + (want ? dt / ERECT[0] : -dt / ERECT[1]))); if (this.deploy > 0) { I.throttle = I.steer = 0; I.brake = true; } else if (!go && Math.abs(this.v) < 4) I.brake = true; return; } // (the parking brake: on a slope it would roll away and never stand up)
    if (this.jacks && !this.M.howitzer && !this.M.mis) { // (a support vehicle: down and up on the button)
      const I = this.input; if (this.spadeMan && Math.abs(this.v) > 2) this.spadeMan = false;
      const want = this.down = !!this.spadeMan && this.alive; if (want && (Math.abs(this.v) < 0.4 && !this.airborne || this.deploy > 0)) this.deploy = Math.min(1, this.deploy + dt / 2.4); else if (!want && this.alive) this.deploy = Math.max(0, this.deploy - dt / 1.8);
      if (want || this.deploy > 0) { I.throttle = I.steer = 0; I.brake = true; } return; }
    if (!this.M.howitzer) return;
    const turn = this.artyTurn(dt); if (turn && !this.spade) this.deploy = 0;
    const want = this.down = (this.deployWant && !this.spadeOff || this.spadeMan) && this.alive && !turn, still = Math.abs(this.v) < 0.4 && !this.airborne;
    if (want && (still || this.deploy > 0)) this.deploy = Math.min(1, this.deploy + dt / 2.4); else if (!want && this.alive) this.deploy = Math.max(0, this.deploy - dt / 1.8);
    if (want || this.deploy > 0) { this.input.throttle = 0; this.input.steer = 0; this.input.brake = true; } else if (turn) this.artyDrive(dt, turn);
  }
  update(dt) {
    this.deployUpdate(dt);
    const world = this.game.world, T = world.T, inp = this.input;
    if (this.startT > 0) { this.startT -= dt; this.rpm = Math.min(0.35, this.rpm + dt * 0.2); if (this.startT <= 0) this.engineOn = true; }
    const surfIdx = T.surfaceAt(this.pos.x, this.pos.z), surf = SURF[surfIdx]; this.surfIdx = surfIdx; if (this.lw) stepLift(this, dt, surf);
    const m = this.mass, W = m * G;
    const fwd = this.forward;
    const groundC = world.groundAt(this.pos.x, this.pos.z, this.y);
    const depth = Math.max(0, WATER_Y - groundC);
    this.inWater = depth;
    // deep fording: the sealed hull and the snorkel let the tank drive through deep water (river bed) for a
    // limited time; then water reaches the engine and it stalls for good. The time comes back slowly on dry land.
    if (this.waterT === undefined) this.waterT = WATER_LIMIT;
    if (depth > 1.2 && !this.drowned && this.alive && !this.puppet) { // (a co-op puppet: its own machine decides)
      const was = this.waterT; this.waterT -= dt;
      if (this.isPlayer) {
        if (was >= WATER_LIMIT - 1e-6) { this.game.msg('⚠ TANK TENGGELAM! Keluar dari air dalam ' + WATER_LIMIT + ' detik', 3); }
        for (const w of [10, 5, 3, 2, 1]) if (was > w && this.waterT <= w) this.game.msg('⚠ TENGGELAM dalam ' + w + ' detik — keluar dari air!', 1.2);
      }
      if (this.waterT <= 0) { this.waterT = 0; this.drowned = true; this.engineOn = false; this.knockOut('Tenggelam'); }
    } else if (depth < 0.5) this.waterT = Math.min(WATER_LIMIT, this.waterT + dt * 0.5);
    let thr = this.alive && this.canDrive() ? inp.throttle : 0, steer = this.alive && this.canDrive() ? inp.steer : 0;
    const driverPenalty = driveFactor(this);
    thr *= driverPenalty; steer *= driverPenalty;
    // automatic gear selection
    const man = this.manual && !this.aTurn;
    if (!man && this.alive) {
      const v = this.v;
      const NI = this.NI, GR = this.GEARS, top0 = GR.length - 1;
      if (thr > 0.05 && this.gear <= NI && v > -0.6) this.shift(NI + 1 - this.gear);
      else if (thr < -0.05 && this.gear >= NI && v < 0.6) this.shift(NI - 1 - this.gear);
      else if (Math.abs(thr) < 0.05 && Math.abs(v) < 0.3 && this.gear !== NI && !steer) this.shift(NI - this.gear);
      const top = GR[this.gear];
      const r = top ? Math.abs(v / top) : 0;
      if (this.shiftT <= 0) {
        if (this.gear > NI && r > 0.93 && this.gear < top0 && thr > 0.3) this.shift(1);
        else if (this.gear > NI + 1 && r < Math.abs(GR[this.gear - 1] / top) * 0.78) this.shift(-1);
        else if (this.gear < NI && this.gear > 0 && r > 0.93 && thr < -0.3) this.shift(-1);
        else if (this.gear < NI - 1 && r < Math.abs(GR[this.gear + 1] / top) * 0.78) this.shift(1);
      }
    }
    if (this.shiftT > 0) this.shiftT -= dt;
    const NI = this.NI, gTop = this.GEARS[this.gear] || this.GEARS[NI + 1];
    if (this.nitroT > 0) this.nitroT -= dt; if (this.fuelT > 0) this.fuelT -= dt; // (support.js)
    const P = this.powerFactor();
    const dir = Math.sign(this.GEARS[this.gear] || 1);
    // ---- drivetrain: AGT1500-like turbine -> torque converter -> X1100 gearbox -> final drive -> sprocket
    const thrMag = this.gear === NI ? Math.abs(thr) : dir > 0 ? Math.max(0, thr) : Math.max(0, -thr); // stick against the gear = brake (also in manual)
    // gas-producer spool: a turbine answers the throttle with a lag (faster when backing off)
    const gpWant = this.engineOn && P > 0 ? Math.max(GP_IDLE, thrMag) : 0;
    this.gp += (gpWant - this.gp) * Math.min(1, dt / (gpWant > this.gp ? SPOOL_UP : SPOOL_DOWN));
    const nDrive = this.gear === NI ? 0 : Math.abs(this.v / gTop);          // gearbox input speed / max output speed
    const stallN = RPM_IDLE + this.gp * (RPM_STALL - RPM_IDLE);           // speed the converter lets the engine reach
    const inGear = this.gear !== NI;
    const nEng = this.engineOn ? (inGear ? Math.max(nDrive, stallN) : stallN) : 0;
    const sr = nEng > 0 ? Math.min(1, nDrive / nEng) : 0;                   // converter speed ratio
    const tcs = this.M.tcStall || TC_STALL, tr = 1 + (tcs - 1) * Math.max(0, 1 - sr / TC_COUPLE); // converter torque multiplication (1 = clutch)
    const slow = Math.max(0, 1 - Math.abs(this.v) / 7);
    const climb = inGear ? Math.min(1, Math.max(0, Math.sin(this.pitch) * dir / 0.15)) * slow : 0; // 0 flat or downhill .. 1 on a slope of 15 % and more
    this.engTorque = this.engineOn ? engineTorque(this.onAux() ? this.M.eng.aux : this.M.eng, nEng) * this.gp * P * (this.nitroT > 0 ? 1.5 : this.fuelT > 0 ? 1.18 : 1) * (1 + LOW_TORQUE * slow + CLIMB_TORQUE * climb) : 0; // N·m at the gearbox input
    let F = 0;
    if (inGear && P > 0) {
      const ratio = (RPM_MAX * Math.PI / 30) * SPROCKET_R / Math.abs(gTop); // overall reduction for this gear
      F = this.engTorque * tr * ratio * (this.M.eff || DRIVE_EFF) / SPROCKET_R * (this.shiftT > 0 ? 0.45 : 1) * AGILITY; // powershift: torque dip, no full interruption
      if (nDrive > 1.02) F = 0;                                             // governor
    }
    this.sprocketTorque = F * SPROCKET_R; this.tractive = F; this.tcRatio = tr;
    const drive = this.gear === NI ? 0 : thrMag > 0.02 ? 1 : 0; // force already scales with throttle via the gas producer
    // drive force (both tracks) + regenerative steering that commands a track speed difference
    const brokenL = this.modules.trackL.hp <= 0, brokenR = this.modules.trackR.hp <= 0;
    let FL = brokenL ? 0 : F * 0.5 * dir * drive, FR = brokenR ? 0 : F * 0.5 * dir * drive;
    const cL = brokenL ? 0 : dir * drive + steer, cR = brokenR ? 0 : dir * drive - steer;
    const B = this.M.trackX * 2 * S, Lc = 4.6 * S, dv0 = this.M.drive || 'track';
    const skid = dv0 === 'track' ? 1 : dv0 === 'half' ? 0.35 : 0; // wheels steer by turning, not by skidding
    const vMean0 = (this.vL + this.vR) * 0.5;
    const maxDiff = B * 1.45 / (1 + Math.abs(vMean0) / 17) * (this.M.pivot !== undefined && dv0 === 'track' ? 0.5 + 0.5 * this.M.pivot : 1);
    const mut = 0.42 * surf.mu / (1 + Math.abs(this.v) / 14);
    const Fs = mut * W * Lc / 4 / B * skid; // Bekker turning resistance, as an equivalent track force
    const diff = this.vL - this.vR;
    if (P > 0 && this.engineOn && !brokenL && !brokenR && skid > 0) {
      const want = skid * steer * (this.M.steering ? this.M.steering.aid : 1) * maxDiff * (dv0 === 'half' && vMean0 < -0.05 ? -1 : 1);
      const cap = Fs + 0.3 * W;
      const Fst = THREE.MathUtils.clamp((want - diff) * m * 12, -cap, cap);
      FL += Fst * 0.5; FR -= Fst * 0.5;
    }
    // traction limit: tyres grip a road as well as tracks but sink and slip on soft ground
    const soft = surf.mu < 0.75, dig = surf.mu < 0.65 ? climb : 0, mu0 = surf.mu * (dv0 === 'wheel' ? (soft ? 0.8 : 1) * muMul(this, soft) : dv0 === 'half' ? (soft ? 0.9 : 1) : 1);
    const trac = (mu0 + (CLIMB_MU - mu0) * dig) * W * 0.5;
    this.slip = 0;
    if (Math.abs(FL) > trac) { this.slip = Math.max(this.slip, Math.abs(FL) / trac - 1); FL = Math.sign(FL) * trac * 0.92; }
    if (Math.abs(FR) > trac) { this.slip = Math.max(this.slip, Math.abs(FR) / trac - 1); FR = Math.sign(FR) * trac * 0.92; }
    // slope
    const Fg = -W * Math.sin(this.pitch) * 0.5;
    FL += Fg; FR += Fg;
    // turning resistance opposes the speed difference
    if (Math.abs(diff) > 0.03) { FL -= Fs * 0.5 * Math.sign(diff); FR += Fs * 0.5 * Math.sign(diff); }
    // brakes, rolling resistance, water drag (per track)
    // analog braking: stick against the direction of travel brakes in proportion to how far it is pulled
    // (full service brake at ~65 % travel); once stopped the gearbox drops into reverse / first and it drives off
    const opposing = !man ? ((dir > 0 && thr < -0.05 && this.v > 0.6) || (dir < 0 && thr > 0.05 && this.v < -0.6))
      : this.gear !== NI && ((dir > 0 && thr < -0.05) || (dir < 0 && thr > 0.05));
    const brakeK = inp.brake || !this.alive ? 1 : opposing ? Math.min(1, (Math.abs(thr) - 0.05) / 0.6) : 0.1;
    const brakeOn = inp.brake || !this.alive || opposing;
    this.braking = brakeOn ? brakeK : 0;
    const both = [[FL, 'vL', cL], [FR, 'vR', cR]]; if (!this.beltF) this.beltF = {};
    const hm = m * 0.5;
    for (const [f0, key, c] of both) {
      let f = f0; const v = this[key];
      // (wheels sink in: more rolling resistance on soft ground, but always less than the grip, or a wheeled
      // vehicle could never move off mud: it did, stuck with its wheels spinning on a river bank)
      const rr0 = surf.rr * (dv0 === 'wheel' ? (soft ? 1.25 : 0.4) * rrMul(this, soft) : dv0 === 'half' ? (soft ? 1.1 : 0.7) : 1);
      let res = (rr0 + (CLIMB_RR - rr0) * dig) * W * 0.5 + (depth > 0 ? v * v * 900 * Math.min(depth, 1.5) : 0); const r1 = res;
      if (this.modules['track' + (key === 'vL' ? 'L' : 'R')].hp <= 0) res += W * 0.25; // dragging a broken track
      if (this.towF) res += this.towF * 0.5; // the wreck on the cable
      if (brakeOn || (Math.abs(c) < 0.02 && Math.abs(thr) < 0.05 && !steer)) res += 0.85 * surf.mu * W * 0.5 * brakeK;
      this.beltF[key] = (f - Fg - Math.sign(v) * (res - r1)) / hm; // what the sprocket hauls on the belt with (engine, steering, brakes), per mass
      // resistance opposes motion; static when nearly stopped
      if (Math.abs(v) < 0.08 && Math.abs(f) <= res) { this[key] = 0; continue; }
      const a = (f - Math.sign(v || f) * res) / hm;
      let nv = v + a * dt;
      if (v !== 0 && Math.sign(nv) !== Math.sign(v) && Math.abs(f) <= res) nv = 0;
      this[key] = nv;
    }
    // steering differential is limited by the transmission: pivot ~45 deg/s, wide radius at speed
    if (!brokenL && !brokenR) {
      const vMean = (this.vL + this.vR) * 0.5, dv = this.vL - this.vR;
      if (Math.abs(dv) > maxDiff * 1.05) { const h = Math.sign(dv) * maxDiff * 1.05 / 2; this.vL = vMean + h; this.vR = vMean - h; }
    }
    // wheels / half-track: the front wheels set the turn (Ackermann): yaw rate = v tan(steer angle) / wheelbase,
    // the steering lock closing up with speed; the half-track's tracks help a little by braking one side
    if (skid < 1 && !brokenL && !brokenR) {
      // as in a car: the stick is the steering wheel. Reversing with it held right, the front wheels still point
      // right and the tail goes right, so the nose swings left (a tank's nose follows the stick instead)
      let vm = (this.vL + this.vR) * 0.5; const av = Math.abs(vm), SG = this.M.steering, wb = (this.M.wb || 3) * S;
      // what the tyres hold sideways: less on soft ground, and less while they brake or pull hard (one grip for both)
      const hold = (dv0 === 'wheel' ? 0.7 * mu0 : 0.6 * surf.mu) * G, used = Math.min(0.8, Math.abs(this.accel || 0) / (surf.mu * G * 0.85)), gl = this.airborne ? 0 : hold * Math.sqrt(1 - used * used);
      // the steering wheel is turned, it does not jump: slower on a heavy vehicle, and it comes back by itself as it rolls.
      // At speed the driver turns no further than a little past what the tyres can hold
      const lock = Math.min(0.6, Math.atan(1.25 * hold * wb / TURN * (1 + (av / 34) ** 2) / (vm * vm + 0.01))), want = steer * lock, a0 = this.steerAng || 0, rate = THREE.MathUtils.clamp(1.3 - m / 60000, 0.6, 1.2) * (Math.abs(want) < Math.abs(a0) || want * a0 < 0 ? 1.3 + Math.min(0.7, av * 0.06) : 1);
      const ang = this.steerAng = a0 + THREE.MathUtils.clamp(want - a0, -rate * dt, rate * dt);
      let yr = av > 0.05 ? vm * Math.tan(ang) * (SG ? SG.turn : 1 / wb) * TURN * turnMul(this) / (1 + (av / 34) ** 2) : 0; // (steering: axles set in the workshop; the tyres' slip angles widen a fast bend)
      const over = Math.abs(yr * vm) / Math.max(0.3, gl) - 1; this.over = Math.max(0, Math.min(1.5, over));
      if (over > 0) { yr /= 1 + over; this.slip = Math.max(this.slip, Math.min(1, over)); this.vs -= Math.sign(yr * vm) * Math.min(1, over) * hold * 0.55 * dt; } // past the grip: it runs wide and slides outward
      { const ay = Math.abs(yr * vm), drag = (0.13 * ay * ay / Math.max(0.5, hold) + this.over * 1.2) * dt; vm -= Math.sign(vm) * Math.min(av, drag); } // the front tyres scrub speed off in a bend
      this.crab = SG && !this.airborne ? vm * Math.tan(ang) * SG.side : 0;
      const dvW = yr * B, cur = this.vL - this.vR, k = Math.min(1, dt / (0.1 + Math.min(0.22, av * 0.011))); // (the hull follows the wheels a moment later, the faster the later)
      const nd = cur + (dvW + (skid ? Math.sign(vm) * steer * (SG ? SG.aid : 1) * 0.15 * Math.min(1, Math.abs(vm) / 2) : 0) - cur) * k; this.vL = vm + nd / 2; this.vR = vm - nd / 2;
    } else if (skid < 1) { this.steerAng = steer * 0.5; this.crab = 0; }
    if (this.sp && !brokenL && !brokenR) bendStep(this, steer, B, dt); // (steered by its two chassis turning under the gun)
    const prevV = this.v;
    this.v = (this.vL + this.vR) * 0.5;
    this.accel = (this.v - prevV) / dt;
    this.yawRate = (this.vL - this.vR) / B;
    const ac = this.v * this.yawRate, grip = skid < 1 ? 1e9 : surf.mu * G * 0.6; this.drift = skid < 1 && !this.airborne ? Math.min(1, this.over || 0) : 0; // (tyres: above)
    if (!this.airborne && Math.abs(ac) > grip) { // understeer + sideways slide, more on mud / grass
      const ex = Math.abs(ac) - grip; this.drift = ex / grip;
      this.vs -= Math.sign(ac) * ex * 0.9 * dt; this.yawRate *= 1 - Math.min(0.5, this.drift * 0.35);
      this.slip = Math.max(this.slip, Math.min(1, this.drift));
    }
    this.yaw -= this.yawRate * dt;
    // lateral slide on side slopes
    const lat = G * Math.sin(this.roll), lfr = surf.mu * G * 0.85;
    if (!this.airborne && Math.abs(lat) > lfr) this.vs += (lat - Math.sign(lat) * lfr) * dt;
    this.vs -= this.vs * Math.min(1, (this.drift ? 2.2 : 4.5) * dt);
    const r = this.right;
    this.pos.addScaledVector(fwd, this.v * dt).addScaledVector(r, (this.vs + (this.crab || 0)) * dt); // crab: axles steered the same way carry it sideways
    { // the map ends at ±HALF (no ground beyond it): stop at the edge instead of driving off into the air
      const Z = this.game.world.T.zone;
      if (Z && this.pos.x > Z.x0 - 50 && this.pos.x < Z.x1 + 50 && this.pos.z > Z.z0 - 50 && this.pos.z < Z.z1 + 50) { // on a test map: its own edges
        const cx = Math.max(Z.x0 + 8, Math.min(Z.x1 - 8, this.pos.x)), cz = Math.max(Z.z0 + 8, Math.min(Z.z1 - 8, this.pos.z));
        if (cx !== this.pos.x || cz !== this.pos.z) { this.pos.x = cx; this.pos.z = cz; this.v *= 0.5; }
      } else {
      const L = HALF - 8, ox = Math.abs(this.pos.x) > L, oz = Math.abs(this.pos.z) > L;
      if (ox || oz) { this.pos.x = Math.max(-L, Math.min(L, this.pos.x)); this.pos.z = Math.max(-L, Math.min(L, this.pos.z)); this.v *= 0.5; }
      }
    }
    // engine rpm follows the turbine output speed with a little inertia
    this.rpm += (nEng - this.rpm) * Math.min(1, dt * (this.engineOn ? 5 : 1.5));
    this.collide(dt);
    this.suspension(dt);
    this.turretUpdate(dt);
    this.weaponUpdate(dt);
    this.damageUpdate(dt);
    this.effects(dt, surf, depth);
    this.sync();
  }
  collide(dt) {
    const w = this.game.world;
    const hl = this.sp && this.deploy > 0.17 ? 3 : (this.M.hl || 4.0) * S, hw = (this.M.hw || 1.95) * S;
    const c = w.tankContacts(this.pos, this.forward, hl, hw, this.y, this.y + (this.M.hh || 3.0) * S, this.v, this.mass, this.tmpContacts);
    const sp = Math.abs(this.v);
    // pushing against a tree at a crawl (stuck between trunks, no run-up): a tank leans on it and pushes it over
    // after about a second of throttle or steering
    const push = this.alive && this.engineOn && (Math.abs(this.input.throttle || 0) > 0.3 || Math.abs(this.input.steer || 0) > 0.3);
    let touching = false;
    for (const ct of c) {
      const o = ct.obj;
      if (ct.kind === 'tree') {
        const pl = this.ploughing && this.v > 0; if (sp > (pl ? 0.2 : 0.8)) { w.fellTree(o, this.forward.multiplyScalar(Math.sign(this.v) || 1)); this.vL *= pl ? 0.985 : 0.93; this.vR *= pl ? 0.985 : 0.93; continue; }
        touching = true;
        if (push && (this.treePush = (this.treePush || 0) + dt) > 1.0) { this.treePush = 0; w.fellTree(o, new THREE.Vector3(o.x - this.pos.x, 0, o.z - this.pos.z)); this.shake && this.shake(0.15); continue; }
      }
      else if (ct.kind === 'fence') { w.breakFence(o, this.forward); continue; }
      else if (ct.kind === 'pole') { o.knock(this.forward.multiplyScalar(Math.sign(this.v) || 1)); this.vL *= 0.97; this.vR *= 0.97; continue; } // street light / traffic sign
      else if (ct.kind === 'car') { w.blowCar(o, true); this.vL *= 0.85; this.vR *= 0.85; this.shake(0.3); continue; }
      else if (ct.kind === 'block') {
        const pl = this.ploughing && this.v > 0, dmg = sp * 38 * (this.mass / 62000) * (pl ? 5 : 1);
        if (sp > (pl ? 0.8 : 1.8) && w.damageBlock(o, dmg, this.forward)) { this.vL *= 0.86; this.vR *= 0.86; this.shake(0.25); if (this.isPlayer) this.game.audio.crumble(new THREE.Vector3(o.x, o.y, o.z), 'concrete'); continue; }
      }
      // solid: push out and kill velocity into the obstacle
      this.pos.x += ct.nx * ct.pen; this.pos.z += ct.nz * ct.pen;
      const into = this.forward.x * ct.nx + this.forward.z * ct.nz; // <0 means moving forward into it
      if (this.v * into < 0) { this.vL *= 0.2; this.vR *= 0.2; if (sp > 3) this.shake(0.4); }
    }
    if (!touching) this.treePush = 0;
    w.flush();
  }
  // a tyre: [how far ahead of the hull's origin its axle is, height of its lowest point at zero travel], with the hull pitched
  tyreAt(i, side, out) {
    const st = this.M.stations[i], R = st.r * S, c = Math.cos(this.pitch), s = Math.sin(this.pitch), lz = st.z * S;
    out[0] = lz * c - (R + (this.tyreTr ? this.tyreTr[i * 2 + (side > 0 ? 0 : 1)] : 0)) * s; out[1] = this.y + lz * s - R * (1 - c) + side * (st.x || this.M.trackX) * S * Math.tan(this.roll); return out;
  }
  // the ground's profile along a tyre (17 points over 1.15 radii each way, the highest across its width) and the height
  // at which a round wheel would rest on it: over the edge of a step or a stone, not just what is under the axle
  tyreGround(i, side) {
    const w = this.game.world, f = this.forward, r = this.right, R = this.M.stations[i].r * S, j = i * 2 + (side > 0 ? 0 : 1), ry = this.y + 1.0, hw = 0.18;
    const P = this.tyreP || (this.tyreP = []), q = P[j] || (P[j] = { h: new Float32Array(17), x: 0 }), h = q.h, dd = R * 1.15 / 8;
    q.x = this.tyreAt(i, side, this._ta || (this._ta = [0, 0]))[0]; const lx = side * (this.M.stations[i].x || this.M.trackX) * S, x0 = this.pos.x + f.x * q.x - r.x * lx, z0 = this.pos.z + f.z * q.x - r.z * lx;
    let gy = -Infinity;
    for (let k = 0; k < 17; k++) { const d = (k - 8) * dd, x = x0 + f.x * d, z = z0 + f.z * d; let y = w.groundAt(x, z, ry);
      if (!(k & 1)) y = Math.max(y, w.groundAt(x + r.x * hw, z + r.z * hw, ry), w.groundAt(x - r.x * hw, z - r.z * hw, ry));
      h[k] = y; if (Math.abs(d) < R * 0.93) gy = Math.max(gy, y - R + Math.sqrt(R * R - d * d)); }
    return gy;
  }
  tyreLite(i, side) { const f = this.forward, r = this.right, j = i * 2 + (side > 0 ? 0 : 1), d = this.tyreAt(i, side, this._ta || (this._ta = [0, 0]))[0], lx = side * (this.M.stations[i].x || this.M.trackX) * S; if (this.tyreP) this.tyreP[j] = null; return this.game.world.groundAt(this.pos.x + f.x * d - r.x * lx, this.pos.z + f.z * d - r.z * lx, this.y + 1.0); }
  // ground height under every road wheel, into wheelGround; returns the mean
  sampleGround(dt = 0) {
    // standing still the ground under the wheels stays what it was: looked at again only every 8th step (rubble may land there)
    const q = this._gs || (this._gs = { x: NaN, z: 0, y: 0, yaw: 0, p: 0, r: 0, n: 0, v: 0 }), E = 2e-4;
    if (Math.abs(q.x - this.pos.x) < E && Math.abs(q.z - this.pos.z) < E && Math.abs(q.yaw - this.yaw) < E && Math.abs(q.y - this.y) < 0.01 && Math.abs(q.p - this.pitch) < E && Math.abs(q.r - this.roll) < E && ++q.n < 8) return q.v;
    if (this.unseen && !this.isPlayer && dt < 1 / 45 && q.x === q.x && (q.skip = !q.skip)) return q.v; // off the screen: every other step (1/60 s) is plenty
    q.x = this.pos.x; q.z = this.pos.z; q.yaw = this.yaw; q.y = this.y; q.p = this.pitch; q.r = this.roll; q.n = 0;
    const w = this.game.world, f = _sf.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), r = _sr.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    // sample ground under each road wheel (both tracks)
    const lite = this.oneStep && dt > 1 / 45; // (far off or off the screen, on a slow phone: straight under the wheel is enough)
    let n = 0, sx = 0, sz = 0, sy = 0, sxx = 0, szz = 0, sxy = 0, szy = 0, sxz = 0;
    for (let i = 0; i < this.M.stations.length; i++) {
      if (!this.M.stations[i].road) continue;
      for (const side of SIDES2) {
        const lx = side * this.M.trackX * S, lz = this.M.stations[i].z * S;
        if (this.M.stations[i].kind === 'tyre') { const gy = lite ? this.tyreLite(i, side) : this.tyreGround(i, side); this.wheelGround[i * 2 + (side > 0 ? 0 : 1)] = gy; n++; sy += gy; continue; }
        const wx = this.pos.x + f.x * lz - r.x * lx, wz = this.pos.z + f.z * lz - r.z * lx; // left is +x in model = -right
        // the track is ~0.6 m wide: it rests on the highest ground across its width (a road edge or kerb under
        // one half of the track carries it), not just on the ground under its centre line
        const hw = 0.3, ry = this.y + 1.0; if (lite) { const gy = w.groundAt(wx, wz, ry); this.wheelGround[i * 2 + (side > 0 ? 0 : 1)] = gy; n++; sy += gy; continue; }
        let gy = Math.max(w.groundAt(wx, wz, ry), w.groundAt(wx + r.x * hw, wz + r.z * hw, ry), w.groundAt(wx - r.x * hw, wz - r.z * hw, ry));
        // the wheel is round: an edge just ahead of / behind the contact point lifts it already, less the curve of the
        // rim (a step is climbed over the wheel's radius instead of the ground jumping up under it in one frame)
        const Rw = Math.min(0.5, (this.M.stations[i].r || 0.35) * S);
        for (const k of RIMK) { const d = k * Rw, e = w.groundAt(wx + f.x * d, wz + f.z * d, ry) - Rw * (1 - Math.sqrt(1 - k * k)); if (e > gy) gy = e; }
        // the end road wheels: the sloped track run from them up to the idler / sprocket climbs an obstacle first
        // (a step face meets it before the wheel), so ground under that run, less its height there, lifts the wheel
        for (let a = i - 1; a <= i + 1; a += 2) {
          const A = this.M.stations[a]; if (!A || A.road) continue;
          const st = this.M.stations[i], L = (A.z - st.z) * S, rise = ((A.y - (A.rr || A.r || 0)) - (st.y - (st.r || 0))) * S;
          if (rise < 0.05) continue;
          for (const fr of RUNK) { const d = L * fr, e = w.groundAt(wx + f.x * d, wz + f.z * d, ry) - rise * fr; if (e > gy) gy = e; }
        }
        this.wheelGround[i * 2 + (side > 0 ? 0 : 1)] = gy;
        n++; sx += lx; sz += lz; sy += gy; sxx += lx * lx; szz += lz * lz; sxy += lx * gy; szy += lz * gy; sxz += lx * lz;
      }
    }
    return q.v = sy / n;
  }
  suspension(dt) {
    const a = this.sampleGround(dt); let n = 0; for (const q of this.M.stations) if (q.road) n += 2;
    // torsion-bar suspension: every road wheel is its own spring + damper carrying part of the hull. The hull
    // (heave, pitch, roll) moves under the sum of the wheel forces, so it rocks over bumps, squats when it
    // accelerates, dives when it brakes, leans out in turns and sags where a wheel has been shot off.
    // Per unit mass: 1.25 Hz heave, ~35 % damping, ~15 cm static sag; 38 cm bump travel, 34 cm droop.
    const LW = this.lw, SP = this.M.susp, W = 2 * Math.PI * (SP ? SP.f : 1.25), nW = LW ? n - LW.n * 2 * LW.k : n, /* (wheels drawn up carry nothing: the others share the weight) */ ks = W * W / nW, cs = 2 * (SP ? SP.z : 0.35) * W / nW, pre = G / (W * W);
    const BUMP = SP ? SP.bump : 0.38, DROOP = SP ? SP.droop : 0.34;
    // pitch / roll inertia per kg and the centre of gravity: the M1's values, or the workshop design's own
    const Ip = this.M.Ip || 5.5, Ir = this.M.Ir || 1.6, hcg = this.M.cgY || 1.1, zcg = (this.M.cgZ || 0) * S;
    if (!this.suspD) { this.suspD = new Float32Array(this.wheelGround.length).fill(0); this.suspOn = new Uint8Array(this.wheelGround.length); }
    const gone = this._wGone || (this._wGone = new Uint8Array(this.wheelGround.length)); gone.fill(0);
    for (const wh of this.wheels) if (wh.road && wh.gone) gone[wh.s * 2 + (wh.side === 'L' ? 0 : 1)] = 1;
    const steps = dt > 1 / 45 ? Math.ceil(dt * 50) : 1, h = dt / steps;
    const load = this.wheelLoad || (this.wheelLoad = new Float32Array(this.wheelGround.length));
    let contact = 0;
    for (let st = 0; st < steps; st++) {
      let Fy = 0, Mp = 0, Mr = 0; contact = 0;
      const tp = Math.tan(this.pitch), tr = Math.tan(this.roll);
      for (let i = 0; i < this.M.stations.length; i++) {
        if (!this.M.stations[i].road) continue;
        for (const side of SIDES2) {
          const j = i * 2 + (side > 0 ? 0 : 1), lx = side * (this.M.stations[i].x || this.M.trackX) * S, lz = this.M.stations[i].z * S - zcg; // lever arm about the CG
          const d = this.wheelGround[j] - (this.M.stations[i].kind === 'tyre' ? this.tyreAt(i, side, this._ta || (this._ta = [0, 0]))[1] : this.y + (lz + zcg) * tp + lx * tr); // >0: wheel pushed up (compressed)
          const rate = THREE.MathUtils.clamp((d - this.suspD[j]) / h, -4, 4); this.suspD[j] = d;
          const off = LW && this.M.stations[i].lift ? LW.k : 0; if (gone[j] || d < -DROOP || off > 0.97) { this.suspOn[j] = 0; load[j] = 0; continue; } // wheel hangs free (or is missing)
          this.suspOn[j] = 1; contact++;
          let F = ks * (d + pre) + cs * rate;
          // bump stop: a stiff, heavily damped rubber stop that soaks a big hit up instead of throwing the hull (it
          // was 25x the spring with damping on compression only: an 80 cm step at walking pace pitched the hull to
          // its 43 degree limit and it bounced); one wheel never carries more than 8x its share of the weight
          const bump = this.M.stations[i].bump || BUMP; // a tyre under a fender stops short of it
          if (d > bump) F += ks * 6 * (d - bump) + cs * 5 * rate;
          F = THREE.MathUtils.clamp(F, 0, 8 * G / nW) * (1 - off);
          load[j] = F * nW / G; // 1 = its share of the weight at rest
          Fy += F; Mp += F * lz; Mr += F * lx;
        }
      }
      const acc = THREE.MathUtils.clamp(this.accel, -8, 8), lat = THREE.MathUtils.clamp(this.yawRate * this.v, -8, 8);
      if (contact) {
        this.airborne = false;
        this.yv += (Fy - G) * h;
        this.pv += (Mp / Ip - (this.pitch * 0.5) + acc * hcg / Ip * 0.55 - this.pv * 0.6) * h; // squat / dive
        this.rv += (Mr / Ir - lat * hcg / Ir * (this.M.drive === 'wheel' ? 0.8 : 0.45) - this.rv * 0.6) * h;                  // lean out of the turn
        this.pv += (this.recoilKick || 0) * 70 * h;
      } else { this.airborne = true; this.yv -= G * h; }
      this.y += this.yv * h; this.pitch += this.pv * h; this.roll += this.rv * h;
      if (this.twv) { // recoil twist: the hull swings on its suspension and gripping tracks, and comes back (1.4 Hz, damped)
        const d = this.twv * h; this.tw = (this.tw || 0) + d; this.yaw += d; this.twv -= (this.tw * 77 + this.twv * 6) * h;
        if (Math.abs(this.twv) < 1e-4 && Math.abs(this.tw) < 1e-4) { this.yaw -= this.tw; this.tw = this.twv = 0; } }
    }
    this.recoilKick = (this.recoilKick || 0) * Math.max(0, 1 - dt * 8);
    // landing thump; never sink through the ground
    if (contact && this.wasAir && this.yv < -3) { this.shake(Math.min(1, -this.yv / 8)); if (this.isPlayer && !this.game.audio.sfx('thump', null, { vol: 0.9, rate: 0.6, own: true })) this.game.audio.noise(null, { dur: 0.5, f0: 200, f1: 40, vol: 0.8, own: true }); }
    this.wasAir = !contact;
    if (this.y < a - 0.45) { this.y = a - 0.45; this.yv = Math.max(this.yv, 0); }
    // at the limits the hull stops turning (no rebound off the clamp)
    if (Math.abs(this.pitch) > 0.75) { this.pitch = Math.sign(this.pitch) * 0.75; if (this.pv * this.pitch > 0) this.pv = 0; }
    if (Math.abs(this.roll) > 0.6) { this.roll = Math.sign(this.roll) * 0.6; if (this.rv * this.roll > 0) this.rv = 0; }
    // terrain vibration
    const sp = Math.abs(this.v);
    // hull vibration from the tracks: filtered noise (a rumble, not a per-frame flicker)
    this.vibT = sp > 0.5 ? (Math.random() - 0.5) * 0.0025 * Math.min(1, sp / 8) * (this.game.world.T.surfaceAt(this.pos.x, this.pos.z) === 1 ? 0.4 : 1.3) : 0;
    this.vib = (this.vib || 0) + (this.vibT - (this.vib || 0)) * 0.35;
  }
  // another player's tank: its hull comes from the network, but its wheels stand on the ground here, and the load on each
  // (for its tyres) follows from how far and how fast its spring is pressed, by the same law as in suspension()
  puppetWheels(dt) {
    const cam = this.game.camera, near = !cam || cam.position.distanceToSquared(this.pos) < 150 * 150, G9 = this.wheelGround, SP = this.M.susp;
    const load = this.wheelLoad || (this.wheelLoad = new Float32Array(G9.length).fill(1)), D = this.suspD || (this.suspD = new Float32Array(G9.length).fill(NaN));
    const W = 2 * Math.PI * (SP ? SP.f : 1.25), Z = SP ? SP.z : 0.35, DROOP = SP ? SP.droop : 0.34, tp = Math.tan(this.pitch), tr = Math.tan(this.roll);
    if (near) this.sampleGround();
    for (let i = 0; i < this.M.stations.length; i++) { const st = this.M.stations[i]; if (!st.road) continue;
      for (const side of [1, -1]) {
        const j = i * 2 + (side > 0 ? 0 : 1), h = st.kind === 'tyre' ? this.tyreAt(i, side, this._ta || (this._ta = [0, 0]))[1] : this.y + st.z * S * tp + side * this.M.trackX * S * tr;
        if (!near) { if (this.tyreP) this.tyreP[j] = null; G9[j] = h; load[j] = 1; D[j] = NaN; continue; } // too far to see: wheels in line with the hull
        const d = G9[j] - h, bump = st.bump || (SP ? SP.bump : 0.38), rate = Number.isNaN(D[j]) ? 0 : THREE.MathUtils.clamp((d - D[j]) / Math.max(dt, 1e-3), -3, 3); D[j] = d;
        let F = d < -DROOP ? 0 : 1 + (W * W * d + 2 * Z * W * rate) / G; if (d > bump) F += (W * W * 6 * (d - bump) + 10 * Z * W * rate) / G;
        load[j] += (THREE.MathUtils.clamp(F, 0, 8) - load[j]) * Math.min(1, dt * 25); // (the network pose comes in steps: smoothed)
      } }
  }
  // rubber tyres give under the load on their wheel: at rest a little, more on a hard landing or over an edge, and
  // they spring back with a short wobble. The axle comes down by what the tyre gives, so it stays on the ground; at
  // the bump stop the tyre takes up what the suspension cannot
  flexTyre(wh, want) {
    const T = wh.inner.userData.tyre, U = T.v, R = wh.r, dt = Math.min(0.05, this.game.dtLast || 1 / 60), j = wh.s * 2 + (wh.side === 'L' ? 0 : 1);
    const ld = this.wheelLoad ? this.wheelLoad[j] : 1, goal = R * Math.min(0.17, 0.062 * Math.pow(Math.max(0, ld), 0.75));
    if (wh.flex === undefined) { wh.flex = goal; wh.flexV = 0; wh.lean = 0; }
    for (let i = 0; i < 3; i++) { const h = dt / 3; wh.flexV += ((goal - wh.flex) * 1300 - wh.flexV * 20) * h; wh.flex += wh.flexV * h; } // 5.7 Hz, 28 % damping
    wh.flex = Math.max(0, Math.min(R * 0.2, wh.flex));
    const pen = Math.max(0, want - wh.travel), all = Math.min(R * 0.27, wh.flex + pen); // squash cannot reach the rim
    wh.pivot.position.y -= Math.min(wh.flex, Math.max(0, all - pen));
    const lat = Math.max(-1, Math.min(1, -(this.yawRate || 0) * (this.v || 0) / 7)); // the tread stays toward the inside of the turn
    wh.lean += (lat * R * 0.05 * Math.min(1.5, ld) - wh.lean) * Math.min(1, dt * 9);
    // straight down, seen from the turning (and steered) wheel
    const d = this._dn || (this._dn = new THREE.Vector3()), q = this._dq || (this._dq = new THREE.Quaternion());
    d.set(0, -1, 0).applyQuaternion(this.body.getWorldQuaternion(q).invert()).applyQuaternion(q.copy(wh.pivot.quaternion).invert());
    const l = Math.hypot(d.y, d.z) || 1; U.set(d.y / l, d.z / l, 1, wh.lean); this.tyreTr = this.tyreTr || new Float32Array(this.wheelGround.length); this.tyreTr[j] = wh.travel * S;
    // how much room the rubber has in each direction: walk out from the rim until the ground is met
    const cam = this.game.camera, P = this.tyreP && this.tyreP[j], c = this._tc || (this._tc = new THREE.Vector3()), RM = R * S, rim = RM * 0.63, dd = RM * 1.15 / 8;
    if (cam && cam.position.distanceToSquared(this.pos) > 150 * 150) { U.z = 0; return; }
    c.copy(wh.pivot.position).applyMatrix4(this.body.matrixWorld);
    const off = P ? (c.x - this.pos.x) * Math.sin(this.yaw) + (c.z - this.pos.z) * Math.cos(this.yaw) - P.x : 0, flat = c.y - RM + all * S;
    const gh = x => { if (!P) return flat; const u = Math.max(0, Math.min(15.999, (x + off) / dd + 8)), k = u | 0; return P.h[k] + (P.h[k + 1] - P.h[k]) * (u - k); };
    for (let k = 0; k < 17; k++) { const a = (k - 8) * 12.5 * Math.PI / 180, sn = Math.sin(a), cs = Math.cos(a); let r0 = rim, g0 = c.y - rim * cs - gh(rim * sn), out = 1.3 * RM;
      if (g0 <= 0) out = rim; else for (let n = 1; n <= 8; n++) { const r1 = rim + (1.3 * RM - rim) * n / 8, g1 = c.y - r1 * cs - gh(r1 * sn); if (g1 < 0) { out = r0 + (r1 - r0) * g0 / (g0 - g1); break; } r0 = r1; g0 = g1; }
      T.room[k] = Math.max(rim * 1.08, out) / S; }
  }
  sync() {
    if (!this.gunSet) { this.gunSet = true; if (this.depressionAt(this.turretYaw) > this.gunElev) this.restGun(); } // clear of the cab from the very first picture on
    if (this.legs) { const u = this.deploy, a = Math.min(1, u * 1.5), b = Math.max(0, u * 1.8 - 0.8), e = a * a * (3 - 2 * a), c = b * b * (3 - 2 * b); for (const L of this.legs) { L.g.quaternion.copy(L.q).slerp(Q0, e); L.f.quaternion.copy(L.r).slerp(Q0, c); } }
    else if (this.spade) { const u = this.deploy, e = u * u * (3 - 2 * u); if (this.spade === this.jacks) this.jacks.position.y = -this.jackDrop * e; else { this.spade.rotation.x = this.spadeDown * e; if (this.spadeFoot) this.spadeFoot.rotation.x = this.spadeFoot.flat * e + (this.fRams ? 0 : Math.sin(u * 15.7) * u * (1 - u) * 0.55); if (this.sRams) stepSpadeRams(this); /* (the plate hangs on its hinge, swings as the arms move and lies flat on the ground) */ if (this.jacks && this.jackDrop) this.jacks.position.y = -this.jackDrop * e; } }
    this.root.position.set(this.pos.x, this.y, this.pos.z);
    this.root.rotation.set(0, this.yaw, 0);
    const HA = this.M.hullAim ? this.gunElev : 0; // (Strv 103: the gun is fixed, the suspension tips the whole hull)
    this.hull.rotation.set(-this.pitch - HA + (this.vib || 0), 0, this.roll, 'YXZ');
    if (this.M.hullAim) this.hull.position.y = Math.abs(HA) * 0.75; // its cylinders also raise it as it tips: room for the wheels under the track, the low end stays off the ground
    this.turret.rotation.y = this.turretYaw;
    // the stabiliser also holds the gun against the hull vibration (the part along the gun's line), so the
    // barrel stays steady in the world while the hull rumbles; without stabiliser it shakes with the hull
    this.gun.rotation.x = HA - this.gunElev - (this.stab ? (this.vib || 0) * Math.cos(this.turretYaw) : 0); if (this.M.trun) { /* trunnions off the bore's line: the whole piece swings round them */ const [z, y] = this.M.trun, c = Math.cos(this.gun.rotation.x), s = Math.sin(this.gun.rotation.x), g = this.M.gunPivot, P = this.M.turretPivot; this.gun.position.set(g.x - P.x, g.y - P.y + y - (y * c - z * s), g.z - P.z + z - (y * s + z * c)); } if (this.ln && this.ln.rod) this.lnLink(); stepRams(this);
    layWheels(this); if (this.crewV && !this.game.midStep) this.crewV.update(); // (after the gun: his hands go to its wheels and its breech)
    this.barrelRecoil.position.z = -this.recoil; if (this.M.mis && this.M.mis.tilt) { if (this.M.mis.vert) scudPose(this); else rheinRamp(this); }
    if (this.rocketMesh) this.rocketMesh.count = this.M.mis ? this.puppet ? this.lastShotT && performance.now() / 1000 - this.lastShotT < (this.M.reload || 6) ? this.bl && scudLaid(this) ? 1 : 0 : 1 : this.loaded || this.bl && this.loading && scudLaid(this) ? 1 : 0 : this.rails;
    if (this.sp) emplaceHeight(this);
    this.root.updateMatrix(); this.root.matrixWorld.copy(this.root.matrix); frameChain(this.root); if (this.sp) emplacePose(this); // the frames hits, guns and cameras work in; the meshes follow when they are drawn
    if (this.game.midStep || (!this.root.visible && this.unseen)) return; // wheels and tracks are only for the eye: once per picture, and not for a tank that is off the screen (Game.cullView)
    let dtL = this.game.dtLast || 1 / 60; if (!this.isPlayer && !this.reseen && this.game.running) { const c = this.game.camera, d = c ? c.position.distanceTo(this.pos) * (c.fov ? c.fov / 60 : 1) : 0; dtL = this._dtW = (this._dtW || 0) + dtL; if (d > 60 && dtL < (d > 160 ? 0.12 : 0.07)) return; this._dtW = 0; } // (further off than one can see them turn: about 10 times a second)
    this.dtW = dtL;
    // per-wheel suspension travel & rotation
    const inv = _si.copy(this.body.matrixWorld).invert(), p = _sp;
    for (const wh of this.wheels) {
      if (wh.gone) { if (wh.road) { const t = this.tracks[wh.side]; if (t.U) t.U.uTr.value[wh.s] = 0; } if (wh.arm) wh.arm.set(-(this.M.susp ? this.M.susp.droop : 0.1) / S, 0); continue; } // (a bogie arm without its wheel hangs down)
      const tk = this.tracks[wh.side], sp = !tk.g && tk.spin && isSprocket(this.M, wh.s) ? tk.spin : 0; // (a sprocket without its track runs free: trackstrip.js)
      const sc = this.sp ? chassisOf(this, wh.rest.z) : null; if (sc) wh.ang += (wh.side === 'L' ? sc.vL : sc.vR) * dtL / (wh.spinR * S);
      if (!(this.lw && this.lw.k > 0.6 && this.M.stations[wh.s].lift)) wh.ang += ((wh.side === 'L' ? this.vL : this.vR) + sp) * dtL / (wh.spinR * S);
      let travel = 0, want = 0;
      if (wh.road) {
        const gy = this.wheelGround[wh.s * 2 + (wh.side === 'L' ? 0 : 1)];
        // the ground under this wheel's track (at the track's own side: the wheel pivots sit on the centre line in
        // the model), in the hull frame; the wheel and the lower track run move so the track's underside is on it
        p.set(wh.side === 'L' ? this.M.trackX : -this.M.trackX, 0, wh.rest.z); if (sc && !this.deploy && this.sp.bend) p.applyMatrix4(sc.g.matrix); p.applyMatrix4(this.body.matrixWorld); p.y = gy; p.applyMatrix4(inv);
        want = p.y - this.trackBot; if (sc) want = (want + this.sp.off / S) * (1 - sc.b); // (out on its own it stands level on the ground)
        if (this.M.stations[wh.s].kind === 'tyre') want = (gy - this.tyreAt(wh.s, wh.side === 'L' ? 1 : -1, this._ta || (this._ta = [0, 0]))[1]) / Math.cos(this.pitch) / S;
        travel = Math.max(-(this.M.susp ? this.M.susp.droop : 0.34) / S, Math.min((this.M.stations[wh.s].bump || (this.M.susp ? this.M.susp.bump : 0.38)) / S, want)); // the lower track run follows (see beltShader)
      }
      const lft = this.lw && this.M.stations[wh.s].lift; if (lft) travel = Math.max(travel, riseOf(this)); // (drawn up)
      // the wheel is pushed up fast, comes back down a little slower (rebound damping)
      wh.travel += (travel - wh.travel) * (travel > wh.travel || this.reseen ? 1 : 0.3); // up at once: a lagging wheel sinks into a step edge
      wh.pivot.position.y = wh.rest.y + wh.travel + wh.seat;
      // trailing arm (~0.5 m, pivot ahead of the wheel): the wheel swings on an arc, moving forward as it travels
      if (wh.road) { const arm = 0.5 / S, t = Math.min(Math.abs(wh.travel), arm * 0.95); wh.pivot.position.z = wh.rest.z + (arm - Math.sqrt(arm * arm - t * t)); }
      if (wh.arm) wh.arm.set(wh.pivot.position.y - wh.rest.y, wh.pivot.position.z - wh.rest.z);
      wh.pivot.rotation.x = wh.ang;
      const stw = this.M.stations[wh.s]; if (stw.steer) wh.pivot.rotation.y = -(this.steerAng || 0) * stw.steer; // +steer turns right: the wheel toward the hull's right (-x)
      if (wh.road) { const t = this.tracks[wh.side]; if (t.U) t.U.uTr.value[wh.s] = wh.travel; }
      if (wh.inner.userData.tyre) this.flexTyre(wh, want);
    }
    this.reseen = false; if (this.batch) this.batch.update();
    // dense lower-run profile: the wheels' travel joined up, and between the road wheels lifted onto any ground that
    // stands higher (a bump's crest, a step edge between two wheels), so the belt never cuts into it. Only near the
    // camera: further off nobody sees the difference and the ground samples are saved.
    const ST = this.M.stations, nS = ST.length, cam = this.game.camera, near = !cam || cam.position.distanceToSquared(this.pos) < 160 * 160;
    let iR0 = -1, iR1 = -1; for (let i = 0; i < nS; i++) if (ST[i].road) { if (iR0 < 0) iR0 = i; iR1 = i; }
    const out = this.sp && this.deploy > 0, wld = this.game.world, rt = this.right, ry = this.y + 1.0, BELTm = ((this.M.susp ? this.M.susp.bump : 0.38) + 0.25) / S; // between the wheels the belt bends up into the gap, past the wheels' bump stop
    for (const side of ['L', 'R']) {
      const t = this.tracks[side]; if (!t.g || !t.U || !t.U.uTrD) continue;
      const A = t.U.uTr.value, D = t.U.uTrD.value, K = D.length, z0 = ST[0].z, dz = (ST[nS - 1].z - z0) / (K - 1);
      let i = 0;
      for (let k = 0; k < K; k++) {
        const z = z0 + dz * k; while (i < nS - 2 && z > ST[i + 1].z) i++;
        const u = Math.max(0, Math.min(1, (z - ST[i].z) / ((ST[i + 1].z - ST[i].z) || 1)));
        let tr = A[i] + (A[i + 1] - A[i]) * u;
        const e0 = !ST[i].road, e1 = !ST[i + 1].road; // from the outer road wheel up to the sprocket or idler the belt lies on the wheel's rim, then runs straight
        if (e0 !== e1 && ST[e0 ? i + 1 : i].kind !== 'tyre') { const w = ST[e0 ? i + 1 : i], q = ST[e0 ? i : i + 1], wh = this.roadW(side, e0 ? i + 1 : i), t0 = A[e0 ? i + 1 : i], sg = e0 ? -1 : 1;
          if (Math.abs(t0) > 0.01) tr = lowPath(sg * z, sg * (wh ? wh.pivot.position.z : w.z), w.y + t0, w.r, sg * q.z, q.y, q.r) - lowPath(sg * z, sg * w.z, w.y, w.r, sg * q.z, q.y, q.r); }
        if (near && !out && iR0 >= 0 && z >= ST[iR0].z - 1e-4 && z <= ST[iR1].z + 1e-4) {
          p.set(side === 'L' ? this.M.trackX : -this.M.trackX, this.trackBot + tr, z).applyMatrix4(this.body.matrixWorld); // where the belt's underside really is (pitched hull)
          const wx = p.x, wz = p.z;
          p.y = Math.max(wld.groundAt(wx, wz, ry), wld.groundAt(wx + rt.x * 0.3, wz + rt.z * 0.3, ry), wld.groundAt(wx - rt.x * 0.3, wz - rt.z * 0.3, ry));
          p.applyMatrix4(inv); const lift = Math.min(BELTm, p.y - this.trackBot); if (lift > tr) tr = lift;
        }
        D[k] = tr;
      }
    }
    this.sagTracks(near);
    // scroll the track textures
    if (this.trackUV) for (const side of ['L', 'R']) {
      const t = this.tracks[side]; if (!t.g) continue;
      t.off += (side === 'L' ? this.vL : this.vR) / S * this.trackUV.k * dtL;
      if (this.sp) { t.g.children.forEach((o, i) => { const c = this.sp.ch[i], k = 'o' + side; o.matrixAutoUpdate = false; o.matrix.copy(c.g.matrix); o.matrixWorldNeedsUpdate = true; c[k] = (c[k] || 0) + (side === 'L' ? c.vL : c.vR) / S * this.trackUV.k * dtL; if (o.material.map) o.material.map.offset[this.trackUV.axis] = t.off + c[k]; }); continue; } // (each chassis its own belts)
      t.g.traverse(o => { if (o.isMesh && o.material.map) o.material.map.offset[this.trackUV.axis] = t.off; });
    }
    // link tracks: every link slides on towards the next one's place (see beltShader)
    if (this.M.links) for (const side of ['L', 'R']) {
      const t = this.tracks[side]; if (!t.g) continue;
      t.off += (side === 'L' ? this.vL : this.vR) / S * dtL;
      const f = t.off / this.M.links.pitch; t.U.uF.value = f - Math.floor(f);
    }
  }
  roadW(side, s) { const m = this._rw || (this._rw = {}), k = side + s; return m[k] !== undefined ? m[k] : m[k] = this.wheels.find(w => w.side === side && w.s === s) || null; }
  // the top run of both tracks hangs slack (see tracksag.js)
  sagTracks(near) {
    const M = this.M, dt = Math.min(0.12, this.game.dtLast ? this.dtW || this.game.dtLast : 0), ST = M.stations; if (!this.sag) this.sag = {};
    // the hull's own shaking throws the belt up and down: acceleration of its height and pitch
    const vy = dt ? (this.y - (this._sy ?? this.y)) / dt : 0, vp = dt ? (this.pitch - (this._sp ?? this.pitch)) / dt : 0; this._sy = this.y; this._sp = this.pitch;
    const q = Math.min(1, dt * 25), cl = v => Math.max(-40, Math.min(40, v)); if (dt) { this._ay = (this._ay || 0) + (cl((vy - (this._vy || 0)) / dt) - (this._ay || 0)) * q; this._ap = (this._ap || 0) + (cl((vp - (this._vp || 0)) / dt) - (this._ap || 0)) * q; } this._vy = vy; this._vp = vp;
    for (const side of ['L', 'R']) {
      const t = this.tracks[side]; if (!t.g || !t.U || !t.U.uSag) continue;
      let R = this.sag[side]; if (!R) R = this.sag[side] = new TrackSag(ST, M.rollers || [], M.slack, S);
      const v = side === 'L' ? this.vL : this.vR;
      if (!R.ready || (near && dt)) {
        const W = [], pts = []; for (const wh of this.wheels) if (wh.side === side && wh.road && !wh.inner.userData.tyre) { pts.push([wh.rest.z, this.trackBot + wh.travel]); if (!wh.gone) W.push([wh.pivot.position.z, wh.pivot.position.y, wh.spinR]); }
        const len = R.low(pts); if (!R.ready) { R.lowRest = R.low(pts.map(q => [q[0], this.trackBot])); R.settle(W, R.lowRest); R.pv = v; }
        else { // this side's pull: the sprocket's own force; for a tank driven over the network, from its speeding up, climb and rolling resistance
          const acc = (v - (R.pv || 0)) / dt; R.pv = v; const f = this.beltF ? this.beltF[side === 'L' ? 'vL' : 'vR'] || 0 : acc + 9.8 * Math.sin(this.pitch) + 0.5 * Math.sign(v) * Math.min(1, Math.abs(v)); R.step(dt, W, len, f / 1.6, v / S, (this._ay + this._ap * R.z0 * S) / S, (this._ay + this._ap * R.z1 * S) / S); }
      }
      t.U.uSag.value.set(M.tandem ? R.d.map(() => 0) : R.d); /* (two belts one behind the other lie taut) */ t.U.uSagP.value.set(R.z0, 1 / R.dz, R.yc, 1);
    }
  }
  // ---------------- turret & gun ----------------
  // Gun depression limited by the hull: lowest elevation (rad) at which the whole barrel still clears the hull top
  // (deck, fenders, tracks, engine deck) for this turret bearing. Over the sides the barrel reaches past the hull
  // edge and can dip further, down to the mount's mechanical stop. Computed once per model from its geometry.
  depressionAt(yaw) {
    if (this.sp) return this.deploy > 0 ? -0.03 : 0; // (it lies in its cradle; set down, nothing is left under the barrel)
    if (this.M.mis && this.M.mis.vert) return -0.17; // (the sight turns alone, the missile stands upright)
    if (this.M.hullAim) return -0.26; // (the gun does not move in the hull: nothing on it can be in the way)
    const tab = this.M._depr || (this.M._depr = this.buildDepression());
    const f = ((yaw / (Math.PI * 2)) % 1 + 1) % 1 * tab.length, i = Math.floor(f) % tab.length, u = f - Math.floor(f);
    const v = tab[i] + (tab[(i + 1) % tab.length] - tab[i]) * u; return this.bed && this.fold < 0.4 ? Math.max(0, v) : v; // (over the bed's walls and the barrel's rest, foldbed.js)
  }
  // the same for every bearing the gun passes on its way from yaw by dy (looks at most half a radian ahead)
  // how high the gun goes at a bearing: less where the breech would come down on the vehicle's own roof (cut: from here on [deg], until here, no higher than)
  maxElevAt(yaw) { const D = Math.PI / 180, E = this.M.elev ? this.M.elev[1] : 20, c = this.M.cut; if (!c) return E * D; const a = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))) / D, u = Math.min(1, Math.max(0, (a - c[0]) / (c[1] - c[0]))); return (E + (c[2] - E) * u) * D; }
  depressionOver(yaw, dy) { dy = THREE.MathUtils.clamp(dy, -0.5, 0.5); let m = this.depressionAt(yaw); const n = Math.ceil(Math.abs(dy) / 0.05); for (let i = 1; i <= n; i++) m = Math.max(m, this.depressionAt(yaw + dy * i / n)); return m; }
  // level gun, or just as high as it must be to stay clear of the vehicle (spawn, garage, pictures)
  restGun() { this.gunElev = Math.max(0, this.depressionAt(this.turretYaw)); }
  buildDepression() {
    const MECH = THREE.MathUtils.degToRad(Math.min(-15, this.M.elev ? this.M.elev[0] : 0)), CLEAR = 0.05, G = 0.12, NA = 144;
    // hull height map in hull-local metres: highest triangle point per 15 cm cell, turret and gun excluded
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.hull.matrixWorld).invert(), hm = new Map(), A = new THREE.Vector3(), B = new THREE.Vector3(), Cv = new THREE.Vector3(), P = new THREE.Vector3();
    const skip = new Set(); this.turret.traverse(o => skip.add(o)); if (this.tl) this.tl.g.traverse(o => skip.add(o)); if (this.bed) this.bed.root.traverse(o => skip.add(o)); // (the travel lock gives way)
    const key = (x, z) => (Math.round(x / G) + 4096) * 8192 + Math.round(z / G), far = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
    const placed = (p, M) => { const e = M.elements, W = new Float64Array(p.count * 3), R = p.array instanceof Float32Array && p.itemSize === 3 && !p.isInterleavedBufferAttribute && !p.normalized ? p.array : null; for (let i = 0, j = 0; i < p.count; i++, j += 3) { const x = R ? R[j] : p.getX(i), y = R ? R[j + 1] : p.getY(i), z = R ? R[j + 2] : p.getZ(i); W[j] = e[0] * x + e[4] * y + e[8] * z + e[12]; W[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; W[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } return W; }; // (plain numbers: this runs over every corner of the vehicle whenever its design changes)
    this.body.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || skip.has(o) || !o.visible || o.material.transparent || o.userData.batch || o.userData.spot && o.userData.spot.cab) return;
      const M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), W = placed(o.geometry.attributes.position, M), idx = o.geometry.index, n = idx ? idx.count : W.length / 3, I = idx && idx.array, co = o.geometry.attributes.color;
      for (let t = 0; t < n; t += 3) {
        if (co) { const q = I ? I[t] : t; if (aerKind(co.getX(q), co.getY(q), co.getZ(q))) continue; } // (an aerial gives way, aerial.js)
        const ia = (I ? I[t] : t) * 3, ib = (I ? I[t + 1] : t + 1) * 3, ic = (I ? I[t + 2] : t + 2) * 3, ax = W[ia], ay = W[ia + 1], az = W[ia + 2], bx = W[ib], by = W[ib + 1], bz = W[ib + 2], cx = W[ic], cy = W[ic + 1], cz = W[ic + 2];
        const ea = far(ax - bx, ay - by, az - bz), eb = far(bx - cx, by - cy, bz - cz), ec = far(cx - ax, cy - ay, cz - az), e = Math.max(ea, eb, ec); if (Math.min(ea, eb, ec) < 0.035 && Math.max(ay, by, cy) - Math.min(ay, by, cy) > 0.5) continue; // whip antennas bend away
        const k = Math.min(60, Math.max(1, Math.ceil(e / G)));
        for (let a = 0; a <= k; a++) for (let b = 0; a + b <= k; b++) {
          const u = a / k, v = b / k, w = 1 - u - v, y = ay * w + by * u + cy * v, kk = key(ax * w + bx * u + cx * v, az * w + bz * u + cz * v), h = hm.get(kk); if (h === undefined || y > h) hm.set(kk, y);
        }
      }
    });
    for (const k in this.M.crewAt || {}) { const c = this.M.crewAt[k], Z = c.p; if (c.part !== 'hull' || !['driver', 'sit'].includes(c.pose)) continue; for (let x = -0.12; x <= 0.13; x += 0.12) for (let z = -0.12; z <= 0.13; z += 0.12) { const kk = key(Z[0] + x, Z[2] + z); hm.set(kk, Math.max(hm.get(kk) ?? -9, Z[1] + 1.0 * (c.s || 1))); } } // (the heads of the men who sit in the open; their own geometry is not in its pose here)
    const tp = this.M.turretPivot.clone().multiplyScalar(S), off = this.M.gunPivot.clone().sub(this.M.turretPivot).multiplyScalar(S);
    let len = this.M.muzzle.clone().sub(this.M.gunPivot).length() * S;
    // the gun's own thickness along its length (muzzle brake, sleeve): how far it reaches down and to the sides of its axis
    const low = [], wide = [], gi = new THREE.Matrix4().makeScale(S, S, S).multiply(new THREE.Matrix4().copy(this.gun.matrixWorld).invert());
    this.gun.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.visible || o.material.transparent) return;
      const pos = o.geometry.attributes.position, idx = o.geometry.index, M = new THREE.Matrix4().multiplyMatrices(gi, o.matrixWorld), n = idx ? idx.count : pos.count;
      for (let t = 0; t < n; t += 3) {
        const [ia, ib, ic] = idx ? [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)] : [t, t + 1, t + 2];
        A.fromBufferAttribute(pos, ia).applyMatrix4(M); B.fromBufferAttribute(pos, ib).applyMatrix4(M); Cv.fromBufferAttribute(pos, ic).applyMatrix4(M);
        for (const [p, q] of [[A, B], [B, Cv], [Cv, A]]) for (let i = 0, k = Math.max(1, Math.ceil(p.distanceTo(q) / G)); i <= k; i++) { P.lerpVectors(p, q, i / k); if (P.z < 0) continue; const j = Math.floor(P.z / G); low[j] = Math.max(low[j] || 0, -P.y); wide[j] = Math.max(wide[j] || 0, Math.abs(P.x)); }
      }
    });
    len = Math.min(len + 0.6, Math.max(len, low.length * G));
    const maxE = THREE.MathUtils.degToRad(this.M.elev ? this.M.elev[1] : 20), raw = [];
    for (let a = 0; a < NA; a++) {
      const yaw = a / NA * Math.PI * 2, sy = Math.sin(yaw), cy = Math.cos(yaw);
      const px = tp.x + off.x * cy + off.z * sy, pz = tp.z - off.x * sy + off.z * cy, py = tp.y + off.y; // trunnion
      let lim = MECH, t0 = 0.6;
      if (this.M.inWall && cy > 0.9) for (let t = 0.6; t <= len; t += G) { const h = hm.get(key(px + sy * t, pz + cy * t)); if (h !== undefined && h > py - Math.min(0.3, low[Math.floor(t / G)] || 0.08) - 0.03) t0 = t + G; else if (t0 > 0.6) break; } // (a gun set deep in a casemate: the walls round it do not stop it, only what lies before the port)
      for (let t = t0; t <= len; t += G) {
        const j = Math.floor(t / G), cap = t < 1.5 ? 0.1 : 0.3, r = this.M.inWall && t < t0 + 0.5 ? 0.04 : Math.min(cap, low[j] || 0.08), w = Math.min(cap, wide[j] || 0.08); // (close in it is the mantlet, which belongs to the turret)
        for (const s of [-w, 0, w]) {
          const h = hm.get(key(px + sy * t + cy * s, pz + cy * t - sy * s)); if (h === undefined) continue;
          const need = Math.asin(Math.max(-1, Math.min(1, (h + CLEAR + r - py) / t))); if (need > lim) lim = need;
        }
      }
      raw.push(Math.min(lim, maxE));
    }
    return raw.map((v, i) => !i && this.M.slot ? v : Math.max(v, raw[(i + 1) % NA], raw[(i + NA - 1) % NA])); // (the edges of the cab between two bearings. slot: straight ahead the barrel lies down in its channel)
  }
  // a workshop gun's muzzle velocity multiplier for a round (the fire control / sight / AI lead must use it)
  vMul(type) { if (type === 'MG' && this.M.rap && this.M.rap.gren) return this.M.rap.gren / AMMO.MG.v0; const DS = this.M.design && this.M.design.stats; const K = type && kindOf(type, this.kindNow(type)); return ((DS && type && DS.vMul[type]) || 1) * (K && K.v || 1); }
  // the kind of round (shells.js) of this group: what is in the gun or on its way there, else what is chosen
  kindNow(type) { return type === (this.loaded || this.loading) ? this.shIn || '' : (this.kinds && this.kinds[type]) || ''; }
  ammoNow(type) { return roundA(AMMO, type, this.kindNow(type), gunOf(gunIdOf(this.M)).cal, type === 'HE' && this.M.design && this.M.design.stats ? this.M.design.stats.penMul.HE || 1 : 1); }
  // The travel lock: holds the barrel straight ahead until the gun is to move or fire, folds down, and comes up again on the
  // road once the gun has looked ahead for 5 s. Returns 1: the barrel is held, 2: the lock is just letting go, 0: free.
  lockUpdate(dt, yaw) {
    const L = this.tl, g = this.game; if (L.no === undefined) L.no = this.depressionAt(0) > 0.01; if (L.no || !this.alive) { L.on = false; return 0; }
    const me = this.isPlayer, look = me && g.look, ref = me && !look ? [g.camYaw, g.camPitch] : null, a = Math.abs(wrap(yaw)), sight = me && g.view === 'gunner';
    const moved = !!(ref && L.ref && Math.hypot(wrap(ref[0] - L.ref[0]), ref[1] - L.ref[1]) > 0.012) || sight || !!this.artyAim || a > (me ? 0.045 : 0.0005);
    if (L.on) { if (ref && !L.ref) L.ref = ref; if (moved) this.lockOpen(); }
    else { L.ref = L.ref && !moved ? L.ref : ref; L.still = moved || Math.abs(this.v) < 1.5 ? 0 : L.still + dt; if (L.still > 5) { L.on = true; L.ref = ref; } }
    return L.on ? 1 : L.up > 0.4 ? 2 : 0;
  }
  lockOpen() { const L = this.tl; L.on = false; L.still = 0; L.ref = null; }
  lockFx(dt) { // the cap opens first, then the frame folds forward
    const L = this.tl; if (this.puppet) { L.t = Math.abs(wrap(this.turretYaw)) < 0.002 && Math.abs(this.gunElev) < 0.003 ? (L.t || 0) + dt : 0; L.on = L.on ? L.t > 0 : L.t > 0.6; } // (another player's: seen from the barrel)
    const ready = Math.abs(wrap(this.turretYaw)) < 0.004 && Math.abs(this.gunElev) < 0.006; if (L.on ? ready || L.up > 0.95 : true) L.up = Math.max(0, Math.min(1, L.up + (L.on ? dt / 1.3 : -dt / 0.9)));
    const s = (a, b) => { const x = Math.max(0, Math.min(1, (L.up - a) / (b - a))); return x * x * (3 - 2 * x); }; L.g.rotation.x = L.down * (1 - s(0, 0.75)); L.c.rotation.z = 2.5 * (1 - s(0.7, 1));
    if (L.fire > 0 && L.up <= 0.4) { L.fire -= dt; if (!this.alive || !this.loaded) L.fire = 0; else if (L.fire < 2.4 && Math.abs(this.turretRate || 0) + Math.abs(this.elevRate || 0) < 0.02 || L.fire <= 0) { L.fire = 0; if (this.fireMain() && this.isPlayer) this.game.crewVoice('fire'); } }
  }
  // ---- the barrel against walls and buildings
  gunLine(yaw, elev) { // from the trunnions to the muzzle, for a lay of the gun
    const G = this._gl || (this._gl = { a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler() }), M = this.M, P = M.turretPivot, g = M.gunPivot, z = M.muzzle, sy = Math.sin(yaw), cy = Math.cos(yaw), HA = M.hullAim ? elev : 0, el = elev - HA;
    const ox = g.x - P.x, oz = g.z - P.z, mx = ox + z.x - g.x, l = z.z - g.z, h = z.y - g.y, my = g.y + l * Math.sin(el) + h * Math.cos(el), mz = oz + l * Math.cos(el) - h * Math.sin(el);
    G.q.setFromEuler(G.e.set(-this.pitch - HA, this.yaw, this.roll, 'YXZ')); G.a.set(P.x + ox * cy + oz * sy, g.y, P.z - ox * sy + oz * cy); G.b.set(P.x + mx * cy + mz * sy, my, P.z - mx * sy + mz * cy);
    for (const v of [G.a, G.b]) { v.multiplyScalar(S).applyQuaternion(G.q); v.x += this.pos.x; v.y += this.y; v.z += this.pos.z; } return G;
  }
  gunAt(yaw, elev) { const G = this.gunLine(yaw, elev); return this.game.world.gunHit(this._gs2.l, G.a, G.b, 0.13); }
  // Driven or turned into a wall: along the wall the turret is swung aside, square on the barrel stops the vehicle. Returns whether
  // there is anything within the barrel's reach at all
  gunWall(dt, held) {
    const q = this._gs2 || (this._gs2 = { x: NaN, z: 0, l: [] }), M = this.M, w = this.game.world; if (!this.alive || !w.gunHit || w.queryBlocks === undefined) { q.l = []; return false; }
    if (!(Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < 1)) { q.x = this.pos.x; q.z = this.pos.z; q.l = w.gunSolids(q.x, q.z, (Math.hypot(M.muzzle.x, M.muzzle.z - M.turretPivot.z) + Math.abs(M.turretPivot.z)) * S + 1.5); }
    if (!q.l.length) return false;
    const h = this.gunAt(this.turretYaw, this.gunElev); if (!h || h.pen < 0.005) return true;
    const A = this.yaw + this.turretYaw, side = h.nx * Math.cos(A) - h.nz * Math.sin(A); // how much of the push is across the barrel
    if (Math.abs(side) > 0.5 && !held && !M.hullAim) {
      const m = dt * (2 + Math.abs(this.yawRate) * 1.5 + Math.abs(this.v) / Math.max(1, h.s) * 1.5), d = THREE.MathUtils.clamp(h.pen / (Math.max(1, h.s) * side), -m, m); let y = this.turretYaw + d; if (M.travLim) y = inArc(M, y);
      const n = this.gunAt(y, this.gunElev); if (!n || n.pen < h.pen - 1e-4) { this.turretYaw = wrap(y); this.gunElev = Math.max(this.gunElev, this.depressionAt(this.turretYaw)); return true; } }
    const sp = Math.abs(this.v); if (h.obj.kind !== 'bld' && sp > 1.8 && w.damageBlock(h.obj, sp * 38 * (this.mass / 62000), this.forward)) { this.vL *= 0.9; this.vR *= 0.9; w.flush(); return true; }
    const k = Math.min(h.pen, dt * (3 + sp * 1.5)); this.pos.x += h.nx * k; this.pos.z += h.nz * k;
    if (this.v * (this.forward.x * h.nx + this.forward.z * h.nz) < 0) { if (sp > 3) this.shake(0.4); this.vL *= 0.2; this.vR *= 0.2; }
    return true;
  }
  // is it still worth going round: a wall on the short way, none where the gun is to point?
  gunBetween(dy) {
    this.gunTry = 0.4; if (this.gunAt(this.turretYaw + dy, this.gunElev)) return false;
    for (let a = 0.06; a < Math.abs(dy); a += 0.06) if (this.gunAt(this.turretYaw + Math.sign(dy) * a, this.gunElev)) return true; return false;
  }
  // the turret's next step, held back by a wall; with the way round the other side free it goes there instead
  gunStep(st, dy, dt, TL) {
    const cur = this.gunAt(this.turretYaw, this.gunElev), p = (cur ? cur.pen : 0) + 0.002, bad = a => { const h = this.gunAt(a, this.gunElev); return h && h.pen > p; };
    if (!st || !bad(this.turretYaw + st)) { this.gunStuck = Math.max(0, (this.gunStuck || 0) - dt * 2); if (!this.gunStuck) this.gunSaid = false; return st; }
    this.gunStuck = Math.min(4, (this.gunStuck || 0) + dt); this.gunRound = 0;
    if (!TL && (this.gunTry = (this.gunTry || 0) - dt) <= 0) { this.gunTry = 0.4; const s = -Math.sign(dy), far = Math.PI * 2 - Math.abs(dy); let free = true; for (let a = 0.06; free && a < far; a += 0.06) free = !bad(this.turretYaw + s * a); if (free && !bad(this.turretYaw + dy)) this.gunRound = s; }
    if (this.isPlayer && !this.gunRound && this.gunStuck > 0.4 && !this.gunSaid) { this.gunSaid = true; this.game.msg('Meriam tertahan bangunan', 1.8); }
    return 0;
  }
  turretUpdate(dt) {
    const drive = this.modules.turretDrive.hp;
    let rate = THREE.MathUtils.degToRad(this.M.trav || 40) * (drive <= 0 ? 0.12 : drive < 50 ? 0.5 : 1) * turretFactor(this);
    let erate = THREE.MathUtils.degToRad(this.M.howitzer ? 14 : 25) * (drive <= 0 ? 0.3 : 1) * turretFactor(this);
    if (!this.alive) rate = erate = 0;
    const stab = drive > 30 && this.engineOn; this.stab = stab;
    if (!stab) { // without stabiliser, aim is carried by the hull
      this.aimYaw += -this.yawRate * dt;
    }
    // indirect fire: the wanted direction is turned into the hull's own frame (at 60 degrees of elevation a slope of 2 degrees
    // under the lorry would throw the round 50 m to the side)
    let AL = null; if (this.artyAim) { AL = this.artyAim.dir.clone().applyQuaternion(this.body.getWorldQuaternion(new THREE.Quaternion()).invert()); }
    // desired local angles from world aim
    const PK = podLay(this) ?? parkLay(this), desiredYaw = PK !== null ? 0 : AL ? Math.atan2(AL.x, AL.z) : wrap(this.aimYaw - this.yaw); // (PK: held straight while its chassis come and go)
    const LO = this.tl ? this.lockUpdate(dt, desiredYaw) : 0, wall = this.gunWall(dt, LO > 0); if (LO === 2) rate = erate = 0;
    if (this.isPlayer && this.M.addRk && this.M.addRk.lim) { const off = Math.abs(wrap(desiredYaw)) > this.M.addRk.lim + 0.03; if (off && !this.limSaid && Math.abs(this.turretYaw) > this.M.addRk.lim - 0.02) { this.limSaid = true; this.game.msg('Turret terhalang peluncur roket', 1.8); } else if (!off) this.limSaid = false; }
    const TL = this.M.travLim;
    if (this.isPlayer && this.M.arcSay) { const off = Math.abs(offMid(this.M, desiredYaw)) > TL + 0.05; if (off && !this.limSaid && Math.abs(offMid(this.M, this.turretYaw)) > TL - 0.02) { this.limSaid = true; this.game.msg('Putar kendaraan ke arah sasaran', 1.8); } else if (!off) this.limSaid = false; }
    let dy = LO === 1 ? wrap(-this.turretYaw) : TL ? offMid(this.M, inArc(this.M, desiredYaw)) - offMid(this.M, this.turretYaw) : wrap(desiredYaw - this.turretYaw); // (a limited mount never takes the way round the back)
    if (!this.gunSet) { this.gunSet = true; if (this.depressionAt(this.turretYaw) > this.gunElev) this.restGun(); }
    if (this.gunRound) { if (!wall || LO || Math.abs(dy) < 0.03 || (this.gunTry -= dt) <= 0 && !this.gunBetween(dy)) this.gunRound = 0; else if (Math.sign(dy) !== this.gunRound) dy = this.gunRound * (Math.PI * 2 - Math.abs(dy)); } // (round the other way, a wall being in between)
    let st = THREE.MathUtils.clamp(dy, -rate * dt, rate * dt);
    // the gun is lifted over whatever stands in its way (a cab, a hatch, the engine deck) before the turret swings it there
    const way = this.depressionOver(this.turretYaw, dy), nextE = this.depressionAt(this.turretYaw + st);
    if (nextE > this.gunElev + 0.003 && nextE > this.depressionAt(this.turretYaw) + 1e-4) st = 0;
    if (wall) st = this.gunStep(st, dy, dt, TL); else { this.gunStuck = 0; this.gunSaid = false; }
    this.turretYaw = wrap(this.turretYaw + st); this.turretRate = st / dt;
    if (this.M.travLim) { const o = offMid(this.M, this.turretYaw), c = inArc(this.M, this.turretYaw); if (Math.abs(o) > this.M.travLim) { this.turretYaw = c; this.turretRate = 0; } } // casemate: limited traverse
    // pitch of hull along the turret direction
    const hullPitchAlong = this.pitch * Math.cos(this.turretYaw) + this.roll * Math.sin(this.turretYaw);
    const LK = this.ln && this.ln.on && this.M.addRk.link && this.ln.we !== undefined; // the salvo lays the gun: the rockets are linked to it
    const low = loadElev(this); if (this.hbr && this.loading) erate *= 1.7; // (a howitzer is let down to load it)
    const desiredElev = THREE.MathUtils.clamp(PK !== null ? PK : this.bl && low !== null ? low : Math.min(low === null ? 9 : low, LO === 1 ? 0 : LK ? this.ln.we : AL ? Math.asin(THREE.MathUtils.clamp(AL.y, -1, 1)) : this.aimPitch - hullPitchAlong), Math.max(way, THREE.MathUtils.degToRad(this.M.elev ? this.M.elev[0] : -90)), this.M.cut ? Math.min(this.maxElevAt(this.turretYaw), this.maxElevAt(this.turretYaw + THREE.MathUtils.clamp(dy, -0.4, 0.4))) : THREE.MathUtils.degToRad(this.M.elev ? this.M.elev[1] : 20));
    let de = THREE.MathUtils.clamp(desiredElev - this.gunElev, -erate * dt, erate * dt);
    if (wall && Math.abs(de) > 1e-5) { const a = this.gunAt(this.turretYaw, this.gunElev), b = this.gunAt(this.turretYaw, this.gunElev + de); if (b && b.pen > (a ? a.pen : 0) + 0.002) de = 0; }
    const MB = this.game.world.mb; // under a roof the muzzle stays below it
    if (MB && MB.halls.length && this.gunElev + de > 0.02) { const G = this.gunLine(this.turretYaw, this.gunElev + de), top = MB.roofAt(G.b.x, G.b.y, G.b.z) - 0.25; if (G.b.y > top) de = de > 0 && G.b.y < top + 0.03 ? 0 : -Math.min(erate * dt, 0.02); }
    this.gunElev += de; this.elevRate = de / dt;
    if (!stab) this.aimPitch = this.gunElev + hullPitchAlong + (this.aimPitch - this.gunElev - hullPitchAlong) * 0.98;
  }
  // ---------------- weapons ----------------
  startReload() {
    if (this.M.rocket) { // the crew lifts rocket after rocket onto the empty rails (weaponUpdate counts them)
      const n = Math.min(this.M.rocket - this.rails, this.ammo.HE); this.fromHull = false; this.reloadStage = 0;
      if (n <= 0) { this.loaded = this.rails > 0 ? 'HE' : null; this.loading = null; this.reloadT = 0; return; }
      this.loading = 'HE'; this.loaded = null; this.railN = n; this.railF = 0; this.reloadT = this.reloadDuration(); this._loadK = loadFactor(this); return;
    }
    // selected type from the bustle; else the same type from the hull rack (slow); else any type
    const H = this.hullAmmo || {}; let a = this.selAmmo, hull = false;
    if (!this.ammo[a]) { if (H[a] > 0) hull = true; else { a = AMMO_ORDER.find(k => this.ammo[k] > 0); if (!a) { a = AMMO_ORDER.find(k => H[k] > 0); hull = !!a; } } }
    if (hull && this.craned() && this.readyCount() > 0) { a = AMMO_ORDER.find(k => this.ammo[k] > 0); hull = false; } // (the crane only once the racks inside are quite empty)
    if (!a) { this.loaded = null; this.reloadT = 0; return; }
    this.loading = a; this.shIn = (this.kinds && this.kinds[a]) || ''; this.fromHull = hull; if (hull) H[a]--; else this.ammo[a]--;
    this.reloadT = this.reloadDuration(); this._loadK = loadFactor(this); this.reloadStage = 0; this.loaded = null;
    if (hull && this.isPlayer) this.game.msg(this.craned() ? 'Rak di dalam habis: roket dimuat dengan derek dari luar' : 'Isi dari rak lambung (lambat)', this.craned() ? 3 : 1.8);
  }
  reloadDuration() {
    let t = this.reloadTime;
    t *= loadFactor(this); for (const m of this.M.helpers || []) if (this.modules[m.id].hp <= 0) t *= 1.35;
    if (this.modules.breech.hp < 50) t *= 1.5; const K = this.loading && kindOf(this.loading, this.shIn); if (K && K.rl) t *= K.rl;
    if (this.M.rocket) t *= this.railN || 1; // reloadTime is one rocket's
    if (this.craned()) { if (!this.fromHull) t *= 0.7; } else if (this.fromHull) t *= 2.2; // loader reaches down into the hull rack
    return t;
  }
  manualReload() { // unload current round and load the selected type
    if (!this.alive) return;
    if (this.M.rocket) { if (!this.ripple && !this.loading) this.startReload(); return; }
    const back = this.loaded || this.loading; if (back) this.stowRound(back);
    this.loaded = null; this.startReload();
  }
  craned() { return !!(this.st && this.st.play); } // the Sturmtiger: its hull rounds are the rockets brought up outside, lifted in with the crane
  rackMax() { return this.craned() ? IN_RACK : RACK_READY; }
  // put a round back: into the bustle if it has room (and is intact), else the hull rack
  stowRound(k) {
    if (this.modules.ammoRack.hp > 0 && this.readyCount() < this.rackMax()) this.ammo[k]++; else this.hullAmmo[k] = (this.hullAmmo[k] || 0) + 1;
  }
  readyCount() { return AMMO_ORDER.reduce((s, k) => s + (this.ammo[k] || 0), 0); }
  hullCount() { return AMMO_ORDER.reduce((s, k) => s + (this.hullAmmo[k] || 0), 0); }
  // rounds in one ammo rack module and how full it is (War Thunder-like staged stowage): the extra hull racks are
  // filled last and emptied first, so carrying fewer rounds leaves them empty
  rackFill(rack) {
    if (rack === 'ready' && this.M.rocket) return { n: this.rails, f: this.rails / this.M.rocket };
    if (rack === 'ready') { const n = this.readyCount(); return { n, f: n / this.rackMax() }; }
    if (this.craned()) return { n: 0, f: 0 }; // (they lie outside)
    const h = this.hullCount(), n = rack === 'hull1' ? Math.min(h, HULL_STAGE1) : Math.max(0, h - HULL_STAGE1);
    return { n, f: n / (rack === 'hull1' ? HULL_STAGE1 : RACK_HULL - HULL_STAGE1) };
  }
  // the box an internal module occupies now: an ammo rack shrinks with the rounds in it (rounds are stowed along
  // its length) and an empty rack is not there at all (null)
  moduleBox(M) {
    if (M.xr !== undefined && this.xg) { const s = this.xg[M.xr]; if (!s || s.mag <= 0) return null; const max = M.max.slice(); max[1] = M.min[1] + (max[1] - M.min[1]) * s.mag / s.G.D.n; return { ...M, max }; } // (only as high as its rounds stand)
    if (this.sp && M.crew && MEN.some((q, i) => q.id === M.id && menOut(this, i))) return null; // (out at the gun)
    if (!M.rack || !this.ammo) return M;
    const { n, f } = this.rackFill(M.rack); if (n <= 0) return null;
    const ax = M.rack === 'ready' ? 0 : 2, min = M.min.slice(), max = M.max.slice();
    min[ax] = max[ax] - (M.max[ax] - M.min[ax]) * Math.max(0.15, Math.min(1, f));
    return { ...M, min, max };
  }
  // drop n hull rounds (a wrecked rack), most numerous type first
  dropHull(n) { for (let i = 0; i < n; i++) { const k = AMMO_ORDER.reduce((a, b) => (this.hullAmmo[b] || 0) > (this.hullAmmo[a] || 0) ? b : a); if (!(this.hullAmmo[k] > 0)) break; this.hullAmmo[k]--; } }
  // add rounds (resupply): bustle first, then the hull
  addAmmo(k, n) { if (this.M.mis && k !== 'HEAT') return; if (this.ln && k === 'HE') this.ln.res = Math.min(this.M.addRk.n, this.ln.res + n); if (this.M.noGun) return; if (this.M.howitzer) { if (k === 'HE') this.ammo.HE = Math.min(this.M.rocket ? this.M.rocket * 2 : 24, this.ammo.HE + n); return; } for (let i = 0; i < n; i++) this.stowRound(k); }
  canFire() { return this.alive && this.loaded && this.modules.barrel.hp > 0 && this.modules.breech.hp > 0 && manned(this, 'gunner'); }
  // ready for an indirect shot: null, or why not
  artyWait() {
    const S = this.artyAim; if (!S) return this.artyWhy || 'Di luar jangkauan';
    if (this.aTurn) return 'Kendaraan berputar ke arah sasaran';
    if (this.sp && this.deploy < 1) return this.spadeMan ? 'Meriam sedang dipasang' : 'Turunkan meriam ke tanah dulu (tombol kaki penahan)';
    if (S.direct || (this.M.rocket && !this.down && !(this.deployWant && !this.spadeOff))) { if (Math.abs(this.v) > 1.5) return 'Berhenti dulu'; } // (rockets can be let off without the jacks, less evenly; so can a howitzer at a target near by)
    else if (this.deploy < 1 && this.spadeOff) return 'Kaki penahan masih terangkat';
    else if (this.deploy < 1) return Math.abs(this.v) > 0.4 ? 'Berhenti dulu' : this.spade ? 'Menurunkan kaki penahan' : 'Menyiapkan tembakan';
    const l = S.dir.clone().applyQuaternion(this.body.getWorldQuaternion(new THREE.Quaternion()).invert()), e = Math.asin(THREE.MathUtils.clamp(l.y, -1, 1)) * 180 / Math.PI;
    if (this.M.travLim && Math.abs(offMid(this.M, Math.atan2(l.x, l.z))) > this.M.travLim + 0.004) return 'Putar kendaraan ke arah sasaran';
    if (e > this.M.elev[1] - 0.1) return 'Kendaraan terlalu miring untuk jarak ini';
    if (loadElev(this) !== null) return null; // (let down for loading)
    return this.gunDirWorld().angleTo(S.dir) > (this.M.rocket ? 0.012 : 0.004) ? (this.M.rocket ? 'Peluncur sedang diarahkan' : 'Meriam sedang diarahkan') : null;
  }
  // ---- rocket lorry: FIRE lets the rails off one after the other until they are empty; pressed again it stops
  fireRockets() {
    if (this.ripple) { this.ripple = false; if (this.isPlayer) this.game.msg(`Salvo dihentikan · ${this.rails} roket di rel`, 1.6); return false; }
    if (this.loading && this.rails > 0) { this.loading = null; this.loaded = 'HE'; this.reloadT = 0; } // break off loading and fire what is on the rails
    if (!this.canFire() || !this.rails) return false;
    const w = this.artyWait(); if (w) { if (this.isPlayer) this.game.msg(w, 1.4); return false; }
    this.ripple = true; this.ripT = 0; this.ripAim = this.artyAim; return true;
  }
  ripUpdate(dt) {
    if (!this.ripple) return; if (!this.canFire() || this.rails <= 0) { this.ripple = false; return; }
    if (this.artyAim) this.ripAim = this.artyAim; if ((this.ripT -= dt) > 0) return; this.ripT += this.M.ripple || RIPPLE; if (this.ripT < 0) this.ripT = 0;
    const S0 = this.ripAim, SG = rocketSig(this.M), v = this.M.rails[this.M.rocket - this.rails], pos = this.barrelRecoil.localToWorld(new THREE.Vector3(v.x, v.y, this.M.muzzle.z)), dir = this.gunDirWorld();
    const gs = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2, k = this.deploy >= 1 ? 1 : 1.35, right = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
    const vel = dir.clone().addScaledVector(right, gs() * SG.az * k * Math.hypot(dir.x, dir.z)).normalize().multiplyScalar(S0.v * (1 + gs() * SG.v * k));
    const pr = this.game.ballistics.spawn(this, 'HE', pos, vel); if (pr) { pr.tof = S0.tof; pr.aim = S0.at; }
    this.rocketAway(pos, dir); this.lastShotT = performance.now() / 1000;
    if (this.isPlayer) this.game.stats.shots++; this.game.onShot && this.game.onShot(this);
    if (this.rails <= 0) { this.ripple = false; this.loaded = null; this.startReload(); }
  }
  // what is seen and heard of one rocket leaving (also for the other players' lorries)
  rocketAway(pos, dir) {
    const own = this.isPlayer && this.game.isOwnView();
    this.rails = Math.max(0, this.rails - 1); this.railIdle = 0;
    this.game.fx.launch(pos, dir, pos.clone().addScaledVector(dir, this.M.rails[0].z - this.M.muzzle.z), this.M.rk ? this.M.rk.fx : 1);
    this.game.audio.rocket(pos, own, this.M.rk ? this.M.rk.fx : 1); if (!this.puppet) { const k = (this.deploy > 0.9 ? 0.5 : 1) * (this.M.rk ? this.M.rk.kick : 1); this.pv += 0.05 * k * Math.cos(this.turretYaw); this.rv += 0.1 * k * Math.sin(this.turretYaw); } /* a light nudge away from the rails: nose up firing ahead, a lean firing abeam */ if (this.isPlayer) this.shake(0.22 * (this.M.rk ? Math.sqrt(this.M.rk.fx) : 1));
  }
  // ---- the launcher added to a tank. T: the point to hit (it follows the reticle while the salvo runs); pressed again it stops
  lnFire(T) {
    const L = this.ln, A = this.M.addRk, say = m => { if (this.isPlayer) this.game.msg(m, 1.6); }; if (!L || !this.alive) return false;
    if (L.on) { L.on = false; L.idle = 0; say(`Salvo dihentikan · ${L.n} roket tersisa`); return false; }
    if (this.modules.launcher.hp <= 0 || this.modules.breech.hp <= 0 && this.M.noGun) { say('Peluncur roket rusak'); return false; }
    if (!L.n) { say(L.res > 0 ? 'Peluncur sedang diisi' : 'Roket habis · isi ulang di markas'); return false; }
    if (!T) return false; L.T = T.clone(); const s = this.lnSolve(); if (s.why) { say(s.why); return false; }
    L.on = true; L.we = undefined; L.t = 0; L.wait = 0; L.first = true; if (this.isPlayer) say(`${A.short}: mengarahkan peluncur`); return true;
  }
  lnSolve() {
    const L = this.ln, A = this.M.addRk, o = L.G.getWorldPosition(new THREE.Vector3()), T = L.T, dx = T.x - o.x, dz = T.z - o.z, R = Math.hypot(dx, dz), b = Math.atan2(dx, dz), a = b - this.yaw, B = this.game.ballistics, up = (A.y - A.pivot.y) * 0.9, Lb = (A.muzzleZ - A.pivot.z) * 0.95, tilt = this.pitch * Math.cos(a) + this.roll * Math.sin(a), low = tilt + (A.link ? Math.max(this.depressionAt(this.turretYaw), THREE.MathUtils.degToRad(this.M.elev[0])) + 0.002 : 0.01);
    let s = B.flat(R, T.y - o.y - up, Lb, Math.max(-0.35, low), A.rk); if (s.why === 'Di luar jangkauan') s = B.indirect(R, T.y - o.y - up, Lb, A.rk);
    if (s.why) return { why: s.why.startsWith('Terlalu dekat') ? 'Terlalu dekat' : s.why };
    if (A.link && s.elev - tilt > THREE.MathUtils.degToRad(this.M.elev[1])) return { why: 'Di luar jangkauan' }; // (no higher than the gun goes)
    s.dir = new THREE.Vector3(Math.sin(b) * Math.cos(s.elev), Math.sin(s.elev), Math.cos(b) * Math.cos(s.elev)); s.at = T.clone(); return L.sol = s;
  }
  lnUpdate(dt) {
    const L = this.ln; if (!L) return; const A = this.M.addRk; let wy = 0, we = 0; L.idle += dt;
    if (this.puppet) { if (L.idle < 4) { wy = L.py; we = L.pe; } if (L.idle > 25) L.n = A.n; } // another player's: raised as its rockets left, then lowered
    else {
      if (this.modules.launcher.hp <= 0) { L.on = false; if (L.n > 0) { L.n = 0; const at = L.E.getWorldPosition(new THREE.Vector3()); this.game.fx.explosion(at, 1.6); this.game.audio.explosion(at, 1); if (this.isPlayer) this.game.msg('Roket di peluncur meledak!', 3); } }
      if (L.on && !this.alive) L.on = false;
      if (L.on) {
        if ((L.solT -= dt) <= 0) { L.solT = 0.12; const s = this.lnSolve(); if (s.why) { L.bad = (L.bad || 0) + 1; if (L.bad > 8) { L.on = false; L.idle = 0; if (this.isPlayer) this.game.msg(s.why, 1.6); } } else L.bad = 0; }
        const S = L.sol, l = S.dir.clone().applyQuaternion((A.own ? this.body : this.turret).getWorldQuaternion(new THREE.Quaternion()).invert()), y = Math.atan2(l.x, l.z); we = Math.asin(THREE.MathUtils.clamp(l.y, -1, 1)); wy = A.own ? y : 0; L.we = we;
        const ready = Math.abs(wrap(y - (A.own ? L.yaw : 0))) < (A.own ? 0.03 : 0.1) && Math.abs(we - L.el) < 0.03; L.idle = 0;
        if (ready) { L.wait = 0; if ((L.t -= dt) <= 0) { L.t = Math.max(0, L.t + A.ripple); this.lnShoot(S); } }
        else if ((L.wait += dt) > 7) { L.on = false; if (this.isPlayer) this.game.msg('Arahkan turret ke sasaran', 1.8); }
      } else if (this.isPlayer && this.alive && L.aim && !A.link && this.modules.launcher.hp > 0) { // always laid on the point under the reticle, before FIRE too (joined to a gun it goes with that)
        if ((L.solT -= dt) <= 0) { L.solT = 0.12; L.T = L.aim; const s = this.lnSolve(); if (!s.why) { L.up = s.elev; L.lay = s.dir; } else { const o = L.G.getWorldPosition(new THREE.Vector3()); L.lay = new THREE.Vector3(L.aim.x - o.x, 0, L.aim.z - o.z).normalize(); const u = Math.min(0.5, Math.max(0.02, L.up ?? 0.1)); L.lay.multiplyScalar(Math.cos(u)).setY(Math.sin(u)); } } // (out of reach: the bearing at least, raised as before)
        if (L.lay) { const l = L.lay.clone().applyQuaternion((A.own ? this.body : this.turret).getWorldQuaternion(new THREE.Quaternion()).invert()); wy = A.own ? Math.atan2(l.x, l.z) : 0; we = Math.asin(THREE.MathUtils.clamp(l.y, -1, 1)); }
      } else if (L.idle < 2) { wy = L.yaw; we = L.el; }
      // the crew climbs out and hangs new rockets up once the salvo is over
      if (!L.on && L.idle > 2 && L.n < A.n && L.res > 0 && this.alive && this.modules.launcher.hp > 0) { L.rT += dt; if (L.rT >= A.reload) { L.rT -= A.reload; L.n++; L.res--; if (this.isPlayer) this.game.audio.sfx('metal_fall', null, { vol: 0.14, rate: 1.5, own: true }); } } else L.rT = 0;
    }
    // it is raised before it swings, and lowered once it is back ahead
    const m = (v, w, r) => v + THREE.MathUtils.clamp(w - v, -r * dt, r * dt), dy = wrap(wy - L.yaw); L.yaw = wrap(L.yaw + THREE.MathUtils.clamp(dy, -0.8 * dt, 0.8 * dt)); L.el = Math.max(0, m(L.el, we, 0.55));
    if (A.link) this.lnLink(); L.G.rotation.y = L.yaw; if (!A.link) L.E.rotation.x = -L.el; L.mesh.count = L.n;
  }
  // linked to the gun: it goes up and down with it, and the rod between them is carried along by both
  lnLink() {
    const L = this.ln, r = this.M.addRk.rod, a = -this.gun.rotation.x, c = Math.cos(a), s = Math.sin(a); L.el = this.gunElev; L.E.rotation.x = -a;
    L.rod.position.set(L.rod0.x, L.rod0.y + r.y * (c - 1) + r.z * s, L.rod0.z + r.z * (c - 1) - r.y * s);
  }
  lnShoot(S) {
    const L = this.ln, A = this.M.addRk, v = A.pos[A.n - L.n], pos = L.F.localToWorld(new THREE.Vector3(v.x, v.y, A.muzzleZ)), gs = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2, k = 1.15 + Math.min(2, Math.abs(this.v) / 4), d = S.dir, right = new THREE.Vector3(d.z, 0, -d.x).normalize(); // (less even than from a lorry's long rails, and worse on the move)
    const vel = d.clone().addScaledVector(right, gs() * A.rk.sig.az * k * Math.hypot(d.x, d.z)).normalize().multiplyScalar(S.v * (1 + gs() * A.rk.sig.v * k)), pr = this.game.ballistics.spawn(this, 'RKT', pos, vel); if (pr) { pr.tof = S.tof; pr.aim = S.at; }
    this.lnAway(pos, d); this.lastShotT = performance.now() / 1000; if (this.isPlayer) this.game.stats.shots++; if (L.first) { L.first = false; this.game.onShot && this.game.onShot(this); }
    if (L.n <= 0) { L.on = false; L.idle = 0; }
  }
  // what is seen and heard of one rocket leaving it (also for the other players' tanks)
  lnAway(pos, dir) {
    const L = this.ln, A = this.M.addRk; if (!L) return; L.n = Math.max(0, L.n - 1); L.idle = 0;
    if (this.puppet) { const l = dir.clone().applyQuaternion((A.own ? this.body : this.turret).getWorldQuaternion(new THREE.Quaternion()).invert()); L.py = A.own ? Math.atan2(l.x, l.z) : 0; L.pe = Math.asin(THREE.MathUtils.clamp(l.y, -1, 1)); }
    this.game.fx.launch(pos, dir, pos.clone().addScaledVector(dir, A.z0 - A.muzzleZ), A.rk.fx); this.game.audio.rocket(pos, this.isPlayer && this.game.isOwnView(), A.rk.fx);
    if (!this.puppet) { const k = 0.35 * A.rk.kick * Math.min(1.5, 20000 / this.mass), a = L.yaw + (A.own ? 0 : this.turretYaw); this.pv += 0.05 * k * Math.cos(a); this.rv += 0.1 * k * Math.sin(a); } if (this.isPlayer) this.shake(0.16 * Math.sqrt(A.rk.fx));
  }
  fireMain() {
    if (this.M.mgun) return false; // (a machine gun fires for as long as FIRE is held: update)
    if (this.M.noGun) return this.ln ? this.lnFire(this.game.aimPoint) : false;
    if (this.M.rocket) return this.fireRockets();
    if (this.sp && this.deploy < 1) { if (this.isPlayer && this.alive) this.game.msg(this.spadeMan ? 'Meriam sedang dipasang' : 'Turunkan meriam ke tanah dulu (tombol kaki penahan)', 2); return false; }
    if (!this.canFire()) return false; if (this.M.mis && this.M.mis.vert && this.deploy < 1) { if (this.isPlayer) this.game.msg(this.deploy > 0 && this.down ? 'Rudal sedang ditegakkan' : 'Berhenti dulu: rudal harus ditegakkan', 1.6); return false; }
    if (this.tl && this.tl.up > 0.4 && this.alive) { this.lockOpen(); this.tl.fire = 2.5; if (this.isPlayer) this.game.msg('Penyangga laras dibuka', 1.2); return false; } // (the shot follows as soon as the gun is laid)
    const IS = this.indirect ? this.artyAim : null; if (this.indirect) { const w = this.artyWait(); if (w) { if (this.isPlayer) this.game.msg(w, 1.4); return false; } }
    const type = this.loaded, sh = this.shIn || '', vm = this.vMul(type), KD = kindOf(type, sh); this.loaded = null;
    const A = AMMO[type];
    const mz = this.muzzleWorld(), dir = this.gunDirWorld();
    let disp = 0.00025 + 0.0003 * Math.min(1, Math.abs(this.v) / 12) + 0.00025 * Math.min(1, Math.abs(this.turretRate || 0) / 0.7) + (this.stab ? 0 : 0.0012 * Math.min(1, Math.abs(this.v) / 4)) + (this.modules.barrel.hp < 50 ? 0.002 : 0) + (this.modules.turretDrive.hp <= 30 ? 0.0006 * Math.min(1, Math.abs(this.v) / 5) : 0);
    dir.x += (Math.random() - .5) * 2 * disp; dir.y += (Math.random() - .5) * 2 * disp; dir.z += (Math.random() - .5) * 2 * disp; dir.normalize();
    if (this.M.mis && this.M.mis.vert) { this.rocketMesh.updateWorldMatrix(true, false); this.rocketMesh.getMatrixAt(0, MX); mz.setFromMatrixPosition(MX.premultiply(this.rocketMesh.matrixWorld)); dir.set(0, 1, 0).transformDirection(this.body.matrixWorld); } // (stands on its table: straight up)
    else if (this.M.mis && this.M.mis.tilt) { const f = Math.hypot(dir.x, dir.z), e = Math.atan2(dir.y, f) + this.M.mis.tilt + rheinRamp(this), c = Math.cos(e) / f; dir.set(dir.x * c, Math.sin(e), dir.z * c); } // (a ramp steeper than the sight: the rocket leaves along it and then turns down onto the line)
    const vel = dir.clone().multiplyScalar(A.v0 * vm).addScaledVector(this.forward, this.v);
    if (IS) { // chosen charge: small differences in muzzle velocity and in the lay scatter the rounds (artyScatter)
      const gs = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2, right = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
      vel.copy(this.gunDirWorld()).addScaledVector(right, gs() * ARTY_SIG.az * Math.hypot(dir.x, dir.z)).normalize().multiplyScalar(IS.v * (1 + gs() * ARTY_SIG.v));
    }
    if (this.M.mis && this.M.mis.tubes) { const L = this.M.mis.tubes, x = L[this.tubeI = ((this.tubeI === undefined ? -1 : this.tubeI) + 1) % L.length]; mz.addScaledVector(OX.set(1, 0, 0).transformDirection(this.gunFrame.matrixWorld), x); } // (several containers side by side: each missile leaves from the next one)
    const pr = KD && KD.balls ? this.canister(mz, vel) : this.game.ballistics.spawn(this, type, mz, vel, true, KD && KD.prox && !IS && this.isPlayer && this.game.lasedRange > 40 ? sh + ':' + Math.round(this.game.lasedRange - 2) : sh);
    if (IS && pr) { pr.tof = IS.tof; pr.aim = IS.at; } // (the gun's own velocity, penetration and blast factors: Ballistics.spawn)
    this.lastShotT = performance.now() / 1000; // muzzle flash gives the position away
    if (this.M.mis) { const R = this.M.mis.rk.fx; this.game.fx.launch(mz, dir, mz.clone().addScaledVector(dir, -1.6), R); this.game.audio.rocket(mz, this.isPlayer && this.game.isOwnView(), R); if (this.isPlayer) { this.shake(0.2); this.game.stats.shots++; if (!this.misTold) { this.misTold = true; this.game.msg(CFG.misCam === false ? 'Tahan bidikan di sasaran sampai rudal mengenai' : 'Kamera rudal: geser layar untuk membelokkan', 3); } } this.startReload(); this.game.onShot && this.game.onShot(this); return true; }
    this.recoilImpulse();
    const aim = this.isPlayer && this.game.view === 'gunner'; // looking through the sight: keep the view clear
    this.game.fx.muzzle(mz, dir, true, aim);
    if (this.M.vent) { const b = this.gunFrame.localToWorld(new THREE.Vector3().copy(this.M.gunPivot).setZ(this.M.gunPivot.z - this.M.vent)); this.game.fx.muzzle(b, dir.clone().negate(), true, aim); const d = new THREE.Vector3(b.x - dir.x * 3, 0, b.z - dir.z * 3); d.y = this.game.world.groundAt(d.x, d.z, b.y); this.game.fx.dust(d, SURF[this.game.world.T.surfaceAt(d.x, d.z)].dust, this.game.fx.n(12), 5, 2.5, 7); } // (a recoilless gun: as much of its gas goes out behind)
    // ground blast
    const g = new THREE.Vector3(mz.x, this.game.world.groundAt(mz.x, mz.z, mz.y), mz.z);
    if (!aim) this.game.fx.dust(g, SURF[this.game.world.T.surfaceAt(g.x, g.z)].dust, this.game.fx.n(10), 4, 2, 6);
    this.game.audio.cannon(mz, this.isPlayer && this.game.isOwnView(), !!this.M.howitzer);
    if (this.isPlayer) { this.shake(0.6); this.game.stats.shots++; }
    this.startReload();
    this.game.onShot && this.game.onShot(this);
    return true;
  }
  // a canister round: steel balls in a cone, each of them flying and striking like a heavy bullet
  canister(mz, vel) {
    const n = Math.round(THREE.MathUtils.clamp(gunOf(gunIdOf(this.M)).cal / 4, 10, 26)), v = vel.clone().normalize(), b = new THREE.Vector3(); let p = null;
    for (let i = 0; i < n; i++) { const r = 0.02 * Math.sqrt(Math.random()), a = Math.random() * 6.283; b.set(v.z, 0, -v.x).normalize().multiplyScalar(Math.cos(a) * r); b.y += Math.sin(a) * r; p = this.game.ballistics.spawn(this, 'MG', mz, v.clone().add(b).normalize().multiplyScalar(AMMO.MG.v0 * this.vMul('MG') * (0.9 + Math.random() * 0.2)), i % 4 === 0, i ? '' : 'can'); }
    return null;
  }
  // burning phosphorus on it: sights blind, a man in the open hurt, perhaps a fire
  scorch(by) {
    if (!this.alive) return; if (by) this.lastHitBy = by; const rep = { target: this, type: 'SMOKE', zone: 'Fosfor', result: 'Terbakar fosfor', modules: [] };
    if (this.modules.optics) this.damageModule('optics', 45, rep); for (const q of this.M.plates) if (q.type === 'crew' && this.modules[q.module].hp > 0) this.damageModule(q.module, 60, rep); if (Math.random() < 0.35) this.ignite('engine'); if (by && by.isPlayer) this.game.hitReport(rep); if (this.isPlayer) this.game.playerHit(rep, by);
  }
  // 120 mm recoil: ~25 kN·s into the cradle. The recoil system spreads it over the 0.3 m stroke, but the hull still
  // rocks on its torsion bars away from the gun (nose up when firing forward, side roll when firing abeam) and is
  // shoved back a little. The suspension spring/damper below turns that into a damped rocking.
  recoilImpulse() {
    if (this.crewV) this.crewV.fired();
    if (this.M.vent) { this.wispT = 3.5; return; } // (a recoilless gun)
    this.recoilT = 0; this.wispT = 3.5; startCycle(this);
    const c = Math.cos(this.turretYaw), s = Math.sin(this.turretYaw), ce = Math.cos(this.gunElev);
    // Physics: the shot's momentum J (M1 120 mm ~ 25 kN·s) acts at the gun's height above the centre of gravity, so
    // the hull's pitch rate jumps by J·h / (m·Ip). A short, light hull (small Ip, little mass) with a big gun rears
    // up and lifts its front wheels off the ground; an M1 only rocks. FEEL keeps the M1's familiar rocking.
    if (this.puppet) return; // puppets get their attitude from the network
    const J = 25000 * (this.M.recoil !== undefined ? this.M.recoil : 1), Ip = this.M.Ip || 5.5, Ir = this.M.Ir || 1.6;
    const arm = Math.max(0.2, this.M.gunH !== undefined ? this.M.gunH - (this.M.cgY || 1.1) : 0.9), FEEL = 7.5;
    const HZ = this.M.howitzer ? 2 : 1, w = J * arm / this.mass * FEEL * HZ * ce, /* (a 155 on a lorry heaves it far more than the numbers of a tank suggest) */ wp = Math.min(6, w / Ip), wr = Math.min(6, w / Ir * 0.3);
    // where the gun sits: a line of fire that passes beside the centre of gravity (gun off-centre in the turret, or a turret far
    // forward / back firing sideways) also twists the hull round, and an elevated gun presses its own corner of the hull down
    const cz = (this.M.cgZ || 0) * S, gx = (this.M.gunPivot.x - this.M.turretPivot.x) * S, gz = (this.M.gunPivot.z - this.M.turretPivot.z) * S, tz = this.M.turretPivot.z * S - cz;
    const px = gx * c + gz * s, pz = tz + gz * c - gx * s, se = Math.sin(this.gunElev), side = gx - tz * s, vj = J / this.mass, lim = (v, m) => Math.max(-m, Math.min(m, v));
    if (this.deploy > 0.9) { this.pv += wp * c * 0.5; this.rv += wr * s * 0.4; this.recoilKick = 0; if (this.isPlayer) this.game.camShake = Math.max(this.game.camShake || 0, 1.3); return; } // the spade takes the recoil into the ground
    if (this.fold > 0.9) { this.pv += wp * c * 0.4; this.rv += wr * s * 0.25; this.recoilKick = 0; return; } // (the arms on both sides hold it)
    this.pv += wp * c; this.rv += wr * s;
    this.pv -= lim(vj * pz * se * FEEL * 0.35 / Ip, 1.5); this.rv -= lim(vj * px * se * FEEL * 0.35 / Ir * 0.3, 1.5);
    this.twv = lim((this.twv || 0) + vj * side * ce * FEEL / Ip, 0.6); // a twist that springs back (physics step)
    this.yv += 0.35 * Math.abs(c) * Math.min(3, J / this.mass / 0.4); // the front/back pair of road wheels compresses
    const back = -J / this.mass * c; this.vL += back; this.vR += back; // shoved back (momentum)
    if (HZ > 1) { const q = J / this.mass * 0.35 * s; this.pos.x -= Math.cos(this.yaw) * q; this.pos.z += Math.sin(this.yaw) * q; } // abeam: the tyres skid a hand's breadth
    this.recoilKick = 0;
    if (this.isPlayer) this.game.camShake = Math.max(this.game.camShake || 0, HZ > 1 ? 1.4 : 0.9);
  }
  // barrel run-out & counter-recoil and the lingering bore smoke; also used for network puppets
  gunFx(dt) {
    this.lnUpdate(dt); gun2Update(this, dt); updateX(this, dt); updateReload(this, dt); podStep(this, dt); if (this.bed) foldStep(this, dt); if (this.tl) this.lockFx(dt);
    if (this.puppet && this.rails < this.M.rocket) { this.railIdle = (this.railIdle || 0) + dt; if (this.railIdle > 6) { this.railIdle -= this.M.reload || 2.2; this.rails++; } } // another player's lorry: about when its rails fill again
    if (this.recoilT !== undefined && this.recoilT < 1.2) {
      this.recoilT += dt; const t = this.recoilT, L = this.hbr ? Math.min(0.8, Math.max(0.2, 0.85 / Math.max(0.1, Math.sin(this.gunElev)) - 0.7)) : this.M.howitzer ? 0.8 : 0.36; // model units (~0.33 m stroke; a raised howitzer's is shorter, clear of the bed)
      if (t < 0.03) this.recoil = L * t / 0.03; // run back in ~30 ms
      else if (t < 0.09) this.recoil = L; // buffer holds briefly
      else { const u = Math.min(1, (t - 0.09) / 0.75); this.recoil = L * (1 - u * u * (3 - 2 * u)); } // smooth counter-recoil
    } else this.recoil = 0;
    if (this.wispT > 0 && this.isPlayer && this.game.view === 'gunner') this.wispT = 0; // no lingering bore smoke in front of the sight
    if (this.wispT > 0) {
      this.wispT -= dt; this.wispAcc = (this.wispAcc || 0) + dt;
      if (this.wispAcc > 0.09) {
        this.wispAcc = 0; const k = Math.min(1, this.wispT / 2.5);
        this.game.fx.wisp(this.muzzleWorld(), k);
        if (Math.random() < 0.5) { const d = this.gunDirWorld(); this.game.fx.wisp(this.muzzleWorld().addScaledVector(d, -2.4), k * 0.6); } // bore evacuator
      }
    }
  }
  weaponUpdate(dt) {
    this.gunFx(dt); this.ripUpdate(dt);
    if (this.reloadT > 0 && this.alive) {
      const big = holdBig(this), wait = holdST(this) || !!big; if (wait !== !!this._stW) { this._stW = wait; if (wait && this.isPlayer) this.game.msg(big || 'Berhenti dulu: roket dimuat dengan derek dari luar', 2.5); }
      if (!wait) this.reloadT -= dt;
      const total = this.reloadDuration(), f = 1 - this.reloadT / total;
      if (this.M.rocket) { while (this.railF < this.railN && f * this.railN >= this.railF + 1 - 1e-6) { this.railF++; if (this.ammo.HE > 0) { this.ammo.HE--; this.rails++; } if (this.isPlayer) this.game.audio.sfx('metal_fall', null, { vol: 0.16, rate: 1.5, own: true }); } }
      else if (this.craned() && this.fromHull) soundST(this, f, wait);
      else if (this.isPlayer) {
        const Q = this.bl ? this.bl.kind === 'scud' ? [0.1, 0.5, 0.57] : [0.1, 0.5, 0.92] : this.hbr ? this.hbr.D ? [0.03, 0.46, 0.78] : this.M.hbr.karl ? [0.03, 0.3, 0.8] : this.M.hbr.bz ? [0.05, 0.46, 0.58] : [0.04, 0.4, 0.78] : [0.15, 0.55, 0.92];
        if (this.reloadStage === 0 && f > Q[0]) { this.reloadStage = 1; this.game.audio.reload(0); }
        if (this.reloadStage === 1 && f > Q[1]) { this.reloadStage = 2; this.game.audio.reload(1); }
        if (this.reloadStage === 2 && f > Q[2]) { this.reloadStage = 3; this.game.audio.reload(2); }
      }
      if (this.reloadT <= 0) {
        this.loaded = this.loading; this.loading = null;
        if (this.isPlayer && this.game.crewVoice) { // "Up!"; the loader also calls the ready rack running low / empty
          const left = AMMO_ORDER.reduce((a, k) => a + (this.ammo[k] || 0) + (this.hullAmmo ? this.hullAmmo[k] || 0 : 0), 0);
          this.game.crewVoice(left === 0 ? 'out' : left <= 5 && !this._lowSaid ? 'low' : 'up'); if (left <= 5) this._lowSaid = true;
        }
      }
    }
    // coaxial machine gun
    this.mgCd -= dt; this.mgGap = (this.mgGap || 0) + dt; this.mgHeat = Math.max(0, this.mgHeat - dt * MG_COOL); if (this.mgOver && this.mgHeat <= 1 - MG_WAIT * MG_COOL) this.mgOver = false;
    const hv = this.M.mgun, mgOk = this.M.bare ? false : !hv || this.modules.breech.hp > 0 && manned(this, 'gunner');
    const rap = this.M.rap; // an automatic cannon: fewer, far heavier rounds
    if (this.input.mg && this.alive && this.mgAmmo >= (rap ? rap.use : 1) && this.mgCd <= 0 && this.mgHeat < 1 && !this.mgOver && mgOk && !this.M.mis && !podBusy(this)) {
      this.mgCd = rap ? 60 / rap.rpm : hv ? 0.115 : 0.1; this.mgAmmo -= rap ? rap.use : 1; const gap = Math.min(this.mgCd * 2.5, Math.max(this.mgCd, this.mgGap || 0)); this.mgGap = 0; this.mgHeat += rap ? rap.rk ? 0.036 : gap * mgWarm(rap.rpm) : gap * (hv ? 0.209 : 0.203); // (by the time it fires, not by rounds: slow phones fire fewer. About 8 s of steady fire at the least, 12 s for a tank's own)
      if (this.mgHeat >= 1 && !(rap && rap.rk)) { this.mgHeat = 1; this.mgOver = true; if (this.isPlayer && this.game.msg) this.game.msg(`Laras kepanasan · tunggu ${MG_WAIT} detik`, 2); }
      const mz = hv ? this.muzzleWorld() : this.coaxWorld(); // (a gun on a mount: its muzzle goes up and down with it)
      if (rap && rap.side) { this.barrelN = this.barrelN ? 0 : 1; mz.copy(this.gunFrame.localToWorld((this._up2 || (this._up2 = new THREE.Vector3())).copy(this.M.muzzle).setX(this.M.muzzle.x + (this.barrelN ? 1 : -1) * rap.side / S))); } // (two barrels side by side)
      if (rap && rap.twin) { this.barrelN = this.barrelN ? 0 : 1; const up = this.gunFrame.localToWorld(this._up2 = (this._up2 || new THREE.Vector3()).copy(this.M.muzzle).setY(this.M.muzzle.y + (this.barrelN ? 0.5 : -0.5) * rap.twin / S)); mz.copy(up); } // (two barrels, one above the other, fire in turn)
      if (this.pod) podMuzzle(this, mz); // (out of its own tube)
      const dir = this.gunDirWorld();
      dir.x += (Math.random() - .5) * 0.006; dir.y += (Math.random() - .5) * 0.006; dir.z += (Math.random() - .5) * 0.006; dir.normalize();
      this.game.ballistics.spawn(this, 'MG', mz, dir.multiplyScalar(AMMO.MG.v0 * this.vMul('MG')), !!rap || this.mgAmmo % 3 === 0);
      if (rap && rap.rk) { this.game.fx.launch(mz, dir, this.gunFrame.localToWorld((this._up2 || (this._up2 = new THREE.Vector3())).copy(this.M.gunPivot).setZ(this.M.gunPivot.z - rap.tail / S)), 0.3); this.game.audio.rocket(mz, this.isPlayer && this.game.isOwnView(), 0.3); if (this.isPlayer) this.shake(0.08); } /* (a rocket out of its tube: the jet leaves behind) */ else if (rap) { this.game.audio.autoCannon(mz, this.isPlayer && this.game.isOwnView()); if (this.isPlayer) this.shake(0.07); } else this.game.audio.mg(mz, this.isPlayer && this.game.isOwnView()); this.lastShotT = performance.now() / 1000;
      if (rap && rap.rk) ; else if (rap && rap.gren) { this.game.fx.flash(mz, 12, 0.05, 0xffd9a0); this.game.fx.wisp(mz, 0.8); } // (a low-pressure round: a thump and a wisp, hardly a flash)
      else if (rap || Math.random() < 0.5) this.game.fx.muzzle(mz, this.gunDirWorld(), false);
    }
    if (this.input.fire) { this.input.fire = false; triggerX(this, () => this.fireMain()); }
  }
  // resupply at the base: one round of what is missing from the load it set out with, null when full
  mgWait() { return this.mgOver ? Math.max(0.05, (this.mgHeat - 1) / MG_COOL + MG_WAIT) : 0; } // seconds until an overheated barrel fires again
  ammoShort() { let n = this.post ? KAM_N - dronesLeft(this) : 0; for (const k of AMMO_ORDER) n += Math.max(0, this.short(k)); return n + (this.ln ? this.M.addRk.n - this.ln.res : 0) + short2(this) + shortX(this); }
  short(k) { return (this.fullLoad[k] || 0) - (this.ammo[k] || 0) - (this.hullAmmo[k] || 0) - (this.M.rocket ? k === 'HE' ? this.rails : 0 : this.loaded === k || this.loading === k ? 1 : 0); }
  resupply() {
    if (this.post && dronesLeft(this) < KAM_N && (this.mgAmmo >= 2400 || Math.random() < 0.3)) { this.kamN = dronesLeft(this) + 1; return 'KAM'; }
    const k = this.short(this.selAmmo) > 0 ? this.selAmmo : AMMO_ORDER.reduce((a, b) => this.short(b) > (a ? this.short(a) : 0) ? b : a, null);
    if (this.pod) { this.pod.sup = 1.3; if (!this.pod.lent) this.podRes = Math.min(32, this.podRes + 1); } else if (this.mgAmmo < 2400 && !(this.M.mis && this.M.mis.vert)) this.mgAmmo = Math.min(2400, this.mgAmmo + 120);
    if (this.g2 && short2(this) > 0 && (!k || Math.random() < 0.3)) { refill2(this); return 'G2'; }
    if (this.xg && shortX(this) > 0 && (!k || Math.random() < 0.4)) { refillX(this); return 'G2'; }
    if (!k || this.ln && this.ln.res < this.M.addRk.n && Math.random() < 0.5) { if (this.ln && this.ln.res < this.M.addRk.n) { this.ln.res++; return 'RKT'; } return null; }
    if (this.M.howitzer) this.ammo[k]++; else this.stowRound(k);
    this._lowSaid = false; if (!this.loaded && !this.loading) this.startReload();
    return k;
  }
  // ---------------- damage model ----------------
  // world-space raycast against armour plates: returns sorted list of plate hits
  raycastPlates(p0, dir, maxT) {
    const hits = [];
    const lo = new THREE.Vector3(), ld = new THREE.Vector3(), tmp = new THREE.Vector3();
    for (const pl of this.M.plates) {
      if (pl.skirt && this.skirts[pl.id].gone) continue;
      const fr = this.frames[pl.part]; const inv = fr.matrixWorld.clone().invert();
      lo.copy(p0).applyMatrix4(inv); tmp.copy(p0).add(dir).applyMatrix4(inv); ld.subVectors(tmp, lo);
      const scale = ld.length(); ld.divideScalar(scale); // model units per metre
      const r = rayAABB(lo, ld, pl.min[0], pl.min[1], pl.min[2], pl.max[0], pl.max[1], pl.max[2], maxT * scale);
      if (!r) continue;
      if (pl.tris) { // workshop free shapes / add-on armour: triangles; the shell enters through the nearest plate facing it
        const T = pl.tris, P = T.P, N = T.N; let best = Infinity, bi = -1;
        for (let k = 0, n = N.length / 3; k < n; k++) {
          const dn = N[k * 3] * ld.x + N[k * 3 + 1] * ld.y + N[k * 3 + 2] * ld.z; if (dn >= 0) continue;
          const o = k * 9, ax = P[o], ay = P[o + 1], az = P[o + 2], e1x = P[o + 3] - ax, e1y = P[o + 4] - ay, e1z = P[o + 5] - az, e2x = P[o + 6] - ax, e2y = P[o + 7] - ay, e2z = P[o + 8] - az;
          const px = ld.y * e2z - ld.z * e2y, py = ld.z * e2x - ld.x * e2z, pz = ld.x * e2y - ld.y * e2x, det = e1x * px + e1y * py + e1z * pz;
          if (Math.abs(det) < 1e-12) continue; const id = 1 / det, tx = lo.x - ax, ty = lo.y - ay, tz = lo.z - az;
          const u = (tx * px + ty * py + tz * pz) * id; if (u < -1e-6 || u > 1 + 1e-6) continue;
          const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (ld.x * qx + ld.y * qy + ld.z * qz) * id; if (v < -1e-6 || u + v > 1 + 1e-6) continue;
          const t = (e2x * qx + e2y * qy + e2z * qz) * id; if (t > 0 && t < best && t < maxT * scale) { best = t; bi = k; }
        }
        if (bi < 0) continue;
        const nW = new THREE.Vector3(N[bi * 3], N[bi * 3 + 1], N[bi * 3 + 2]).transformDirection(fr.matrixWorld);
        hits.push({ t: best / scale, plate: pl, nW, face: 'p' + bi, lp: lo.clone().addScaledVector(ld, best), sx: Math.sign(N[bi * 3]), name: T.names[bi], back: T.back[bi] });
        continue;
      }
      if (pl.planes) { // workshop armour: a convex solid of real plates; the shell meets the plate it enters through
        let tin = -Infinity, tout = maxT * scale, fi = -1;
        for (let k = 0; k < pl.planes.length; k++) {
          const q = pl.planes[k], dn = q.n[0] * ld.x + q.n[1] * ld.y + q.n[2] * ld.z, dist = q.n[0] * lo.x + q.n[1] * lo.y + q.n[2] * lo.z - q.d;
          if (Math.abs(dn) < 1e-9) { if (dist > 0) { fi = -1; tin = Infinity; break; } continue; }
          const t = -dist / dn;
          if (dn < 0) { if (t > tin) { tin = t; fi = k; } } else if (t < tout) tout = t;
        }
        if (fi < 0 || tin > tout || tin < 0) continue;
        const q = pl.planes[fi], nW = new THREE.Vector3(q.n[0], q.n[1], q.n[2]).transformDirection(fr.matrixWorld);
        hits.push({ t: tin / scale, plate: pl, nW, face: 'p' + fi, lp: lo.clone().addScaledVector(ld, tin), sx: Math.sign(q.n[0]), name: q.name, back: q.lab === 'ur' || q.lab === 'lr' || q.lab === 'r' || q.lab === 'rc' });
        continue;
      }
      let cut = false;
      if (pl.cut) { // a box with sloping faces: outside those planes is air, the shell goes on to the plate itself
        let te = r.t, qn = null, out = false; const at = (q, t) => q.n[0] * (lo.x + ld.x * t) + q.n[1] * (lo.y + ld.y * t) + q.n[2] * (lo.z + ld.z * t) - q.d;
        for (const q of pl.cut) { const over = at(q, r.t); if (over <= 1e-6) continue; const dn = q.n[0] * ld.x + q.n[1] * ld.y + q.n[2] * ld.z; if (dn >= -1e-9) { out = true; break; } const t = r.t - over / dn; if (t > te) { te = t; qn = q.n; } }
        if (out) continue;
        if (qn) { if (te > maxT * scale) continue; const c = tmp.copy(lo).addScaledVector(ld, te), e = 1e-6;
          if (c.x < pl.min[0] - e || c.x > pl.max[0] + e || c.y < pl.min[1] - e || c.y > pl.max[1] + e || c.z < pl.min[2] - e || c.z > pl.max[2] + e || pl.cut.some(q => at(q, te) > 1e-5)) continue; r.t = te; r.n.set(...qn); cut = true; }
      }
      const ax = cut ? 'f' : Math.abs(r.n.x) > 0.5 ? 's' : Math.abs(r.n.y) > 0.5 ? (r.n.y > 0 ? 'u' : 'd') : (r.n.z > 0 ? 'f' : 'b');
      const lp = lo.clone().addScaledVector(ld, r.t), sx = Math.sign(r.n.x);
      // sloped plates: tilt the face normal upward by the plate's slope angle (from vertical)
      if (!cut && pl.slope && pl.slope[ax] !== undefined && (ax === 'f' || ax === 'b')) { const a = THREE.MathUtils.degToRad(pl.slope[ax]); r.n.set(0, Math.sin(a), Math.cos(a) * Math.sign(r.n.z)); }
      const nW = r.n.clone().transformDirection(fr.matrixWorld);
      hits.push({ t: r.t / scale, plate: pl, nW, face: ax, lp, sx });
    }
    if (this.alive) for (const B of this.sp && this.deploy > 0.5 ? crewBoxes(this.M).concat(manBoxes(this)) : crewBoxes(this.M)) { // men who stand clear of the armour
      const mod = this.modules[B.id]; if (!mod || mod.hp <= 0 || B.id === 'commander' && this.lid && this.cmdF > 0.5) continue; const fr = this.frames[B.part]; if (!fr) continue; const inv = fr.matrixWorld.clone().invert();
      lo.copy(p0).applyMatrix4(inv); ld.copy(p0).add(dir).applyMatrix4(inv).sub(lo); const sc = ld.length(); ld.divideScalar(sc); const r = rayAABB(lo, ld, ...B.min, ...B.max, maxT * sc); if (!r) continue;
      hits.push({ t: r.t / sc, plate: crewPlate(B.id, mod.name), nW: dir.clone().negate(), face: 'f', lp: lo.clone().addScaledVector(ld, r.t), sx: 1, name: mod.name });
    }
    hits.sort((a, b) => a.t - b.t);
    return hits;
  }
  boundsHit(p0, dir, maxT) {
    const c = new THREE.Vector3(this.pos.x, this.y + 1.5, this.pos.z), R = this.sp ? 11 : 7.2;
    const oc = new THREE.Vector3().subVectors(p0, c); const b = oc.dot(dir), cc = oc.lengthSq() - R * R;
    const disc = b * b - cc; if (disc < 0) return false;
    const t = -b - Math.sqrt(disc); return t < maxT && -b + Math.sqrt(disc) > 0;
  }
  // How well a round of this kind would do along this line, for the sight: 2 = goes through, 1 = about even or may glance off,
  // 0 = no chance, null = nothing of armour there. The same order of plates as shellHit, without its effects
  penChance(type, pen, p0, dir, A = AMMO[type]) { let best = null; if (A.kind === 'SM') return null;
    for (const h of this.raycastPlates(p0, dir, 80).slice(0, 7)) {
      const pl = h.plate; if (pl.type === 'crew') continue; const cos = Math.max(0.05, -dir.dot(h.nW)), a = Math.acos(Math.min(1, cos)) * 57.3;
      const th = pl.t[h.face] * (pl.type === 'main' ? 1 + this.upg.armor * 0.04 : 1) * (A.kind === 'CE' && pl.ceMul ? pl.ceMul : 1), eff = pl.era ? th * Math.min(1.5, 1 / cos) * (A.era ?? 1) : A.flat ? th : th / cos;
      const slick = A.kind !== 'HE' && !(A.kind === 'KE' && th < 12); if (slick && a > A.ricT[1] - 1) return 0; const risky = slick && a > A.ricT[0] + 2;
      if (pl.type === 'main') { const k = pen / Math.max(1, eff * this.wornAt(h)); return k > 1.12 ? risky ? 1 : 2 : k > 0.96 ? 1 : 0; }
      best = 0; if (A.kind === 'HE') return 0; if (pl.type === 'ext') pen = A.kind === 'KE' ? pen - eff - 20 : pen * 0.6; else pen = A.kind === 'CE' && !pl.bolt ? pen * (pl.era ? 1 : 0.55) - eff : pen - eff; if (pen <= 0) return 0;
    }
    return best;
  }
  // how whole the vehicle is, in per cent: machinery and crew alike
  condition() { let s = 0, n = 0; for (const k in this.modules) { s += Math.max(0, Math.min(100, this.modules[k].hp)); n++; } return !this.alive ? 0 : Math.round(s / Math.max(1, n)); }
  // Called by ballistics when a projectile reaches this tank. Returns {stop, ricochet, report}
  shellHit(proj, p0, dir, firstHit) {
    if (proj.type !== 'MG' && proj.owner && proj.owner.team !== this.team) this.hurt = true;
    const A = ammoOf(AMMO, proj), sf = A.soft || 1;
    const report = { target: this, type: proj.type, zone: firstHit.plate.zone, result: '', eff: 0, pen: proj.pen, angle: 0, modules: [], shot: proj.type === 'MG' ? undefined : shotOf(proj) };
    let hits = this.raycastPlates(p0, dir, 80);
    let t0 = 0, manHit = null;
    for (let i = 0; i < hits.length && i < (manHit ? 9 : 6); i++) {
      const h = hits[i]; if (h.t < t0 - 1e-3) continue;
      const pl = h.plate; const point = p0.clone().addScaledVector(dir, h.t);
      if (i === 0) this._hitZ = this.root.worldToLocal(point.clone()).z; // where a snapped track breaks
      if (pl.type === 'crew') { // a man in the open: any direct hit kills him; a shell flies on through
        if (proj.type === 'SMOKE' || this.modules[pl.module].hp <= 0) continue;
        this.damageModule(pl.module, 999, report); report.zone = h.name; report.result = 'Kru tertembak'; report.pen = 0;
        if (A.kind === 'HE') { this.detonateOutside(proj, point, A, report); return { stop: true, point, report }; }
        if (A.kind === 'MG') { report.mgTrack = true; return { stop: true, point, report }; }
        if (!this.alive) return { stop: true, point, report }; t0 = h.t + 0.02; manHit = point; continue;
      }
      const cos = Math.max(0.05, -dir.dot(h.nW));
      const angle = THREE.MathUtils.radToDeg(Math.acos(Math.min(1, cos)));
      let thick = pl.t[h.face] * (pl.type === 'main' ? 1 + this.upg.armor * 0.04 : 1) * (A.kind === 'CE' && pl.ceMul ? pl.ceMul : 1); // composite: stronger against shaped charges
      const eff = pl.era ? thick * Math.min(1.5, 1 / cos) * (A.era ?? 1) : A.flat ? thick : thick / cos; // ERA: the flyer plates' effect grows only a little with obliquity
      report.zone = h.name ? h.name : pl.zone + (pl.id === 'hull' || pl.id === 'turret' ? ' ' + ({ f: 'depan', b: 'belakang', s: 'samping', u: 'atas', d: 'bawah' })[h.face] : ''); report.angle = angle; report.eff = eff; report.pen = proj.pen; report.th = thick; report.nrm = h.nW.clone(); report.main = pl.type === 'main'; // (th, nrm: the plate itself, for the hit camera)
      // decal on the struck part
      // mark on the first visible surface along the shot (armour boxes are only the damage model)
      if (proj.type !== 'MG' && i === 0) this.addDecal(point, dir, proj.type === 'HE' ? 1.1 : A.kind === 'CE' ? 0.42 : 0.34, A.kind === 'HE' ? 'he' : 'hit', false, 3);
      if (proj.type === 'SMOKE') { if (A.wp && i === 0) this.scorch(null); report.result = 'Asap'; return { stop: true, point, report }; }
      // ricochet check (HE never ricochets: it detonates)
      if (A.kind !== 'HE' && ricochets(A, angle, thick)) {
        report.result = 'Ricochet'; if (pl.type === 'main') this.wear(h, proj, A, 0.45, report, point, dir);
        const rdir = dir.clone().reflect(h.nW).add(new THREE.Vector3((Math.random() - .5) * 0.1, Math.random() * 0.08, (Math.random() - .5) * 0.1)).normalize();
        this.game.fx.sparks(point, 22, h.nW); this.game.audio.ricochet(point);
        if (A.kind === 'CE') { this.detonateOutside(proj, point, A); report.result = 'Ricochet (sumbu gagal)'; return { stop: true, point, report }; }
        return { stop: false, ricochet: { pos: point.clone().addScaledVector(h.nW, 0.05), dir: rdir }, report };
      }
      // machine gun on the running gear: each round chews the exposed track links / pins a little (~70 rounds
      // break a track, i.e. about one heat cycle of the coax); skirts and armour still stop it
      const hmg = A.kind === 'MG' && (!!proj.xr || !!(proj.owner && proj.owner.M.mgun && !proj.owner.M.reco)), rapK = proj.xr ? proj.pen > 20 ? 6 : 1 : hmg && proj.owner.M.rap ? 6 : 1; // a .50 cal: goes through thin plates
      if (A.kind === 'MG' && pl.type === 'ext' && (pl.module === 'trackL' || pl.module === 'trackR')) {
        const m = this.modules[pl.module], was = m.hp; this.game.fx.sparks(point, 6, h.nW);
        if (was > 0) { this._mgHit = true; this.damageModule(pl.module, (1.4 + Math.random() * 0.4) * rapK, report); this._mgHit = false; }
        report.result = 'MG'; report.mgTrack = was > 0 && (Math.floor(was / 25) !== Math.floor(m.hp / 25) || m.hp <= 0); // report every 25%
        return { stop: true, point, report, silent: !report.mgTrack };
      }
      // on the gun's barrel: each round scars and dents it (~90 of the coax or a roof gun wreck it, a heavy machine gun needs fewer); the mantlet still covers the breech
      if (A.kind === 'MG' && pl.type === 'ext' && pl.module === 'barrel') {
        const m = this.modules.barrel, was = m.hp; this.gunHit('MG', h.lp, dir); this.game.fx.sparks(point, 5, h.nW); this.damageModule('barrel', hmg ? 1.7 * rapK : 0.9 + Math.random() * 0.4, report);
        report.result = 'MG'; report.mgTrack = was > 0 && (Math.floor(was / 25) !== Math.floor(m.hp / 25) || m.hp <= 0); return { stop: true, point, report, silent: !report.mgTrack };
      }
      if (A.kind === 'MG' && pl.type !== 'ext') { // (a skirt or a plate that it pierces: on to what is behind)
        if (proj.pen > eff) { if (pl.type === 'main') { this.game.fx.sparks(point, 5, h.nW); this.pierceMG(point, dir, proj.pen - eff, report, hmg ? rapK : 0.6); report.result = 'Tembus'; const T = this.game.clock || performance.now() / 1000; report.mgTrack = T - (this._mgPen || -9) > 0.8; if (report.mgTrack) this._mgPen = T; return { stop: true, point, report, silent: !report.mgTrack }; }
          proj.pen -= eff; t0 = h.t + 0.05; continue; } }
      if (A.kind === 'MG') { this.game.fx.sparks(point, 4, h.nW); if (hmg && pl.type === 'ext' && pl.module && pl.module !== 'optics') this.damageModule(pl.module, 1.5 * rapK, report); if (pl.type === 'ext' && pl.module === 'optics') this.damageModule('optics', 1.5 * rapK, report); report.result = 'Peluru MG memantul'; return { stop: true, point, report, silent: true }; }
      if (A.kind === 'HE' && pl.type !== 'main') { // detonation on external parts / skirts
        this.detonateOutside(proj, point, A, report); report.result = 'Ledakan di luar armor'; return { stop: true, point, report };
      }
      if (pl.type === 'ext') {
        const trk = pl.module === 'trackL' || pl.module === 'trackR';
        const dmg = trk ? (A.kind === 'KE' ? 55 + Math.random() * 30 : A.kind === 'CE' ? 100 * sf : 80) : A.kind === 'KE' ? 45 : A.kind === 'CE' ? 80 * sf : 60;
        if (pl.module === 'barrel') this.gunHit(A.kind, h.lp, dir, !!proj.hw); this.damageModule(pl.module, dmg, report);
        if (A.kind === 'KE') { proj.pen -= eff + 20; t0 = h.t + 0.05; this.game.fx.sparks(point, 10, h.nW); if (proj.pen <= 0) { report.result = 'Tertahan ' + pl.zone; return { stop: true, point, report }; } continue; }
        if (A.kind === 'CE') { proj.pen *= 0.6; t0 = h.t + 0.05; this.game.fx.explosion(point, 0.5 * (sf < 1 ? 0.6 : 1)); this.game.audio.impact(point, false); continue; }
        this.detonateOutside(proj, point, A, report); report.result = 'Kena ' + pl.zone; return { stop: true, point, report };
      }
      if (pl.type === 'spaced') {
        if (pl.skirt) this.damageSkirt(pl.id, A.kind === 'CE' ? 100 * sf : A.kind === 'KE' ? 30 + Math.random() * 40 : 50, report, dir);
        if (A.kind === 'CE' && pl.bolt) proj.pen -= eff; // bolted on: no stand-off for the jet
        else if (A.kind === 'CE') { proj.pen = proj.pen * (pl.era ? 1 : 0.55) - eff; this.game.fx.explosion(point, (pl.era ? 1.0 : 0.6) * (sf < 1 ? 0.5 : 1)); this.game.audio.explosion(point, pl.era ? 0.8 : 0.5); proj.type === 'HEAT' && (proj.jet = true); }
        else proj.pen -= eff;
        if (proj.pen <= 0) { report.result = 'Tertahan ' + pl.zone; this.game.audio.impact(point, false); return { stop: true, point, report }; }
        t0 = h.t + 0.05; continue;
      }
      // main armour: the outer armour package is made of panels; a panel that has been knocked off leaves only the
      // structural backing plate behind it, which most rounds go straight through
      const tile = this.armorTile(h);
      const worn = this.wornAt(h); let effM = eff * worn; report.eff = effM; // (struck before at this place: cracked)
      if (tile && tile.gone) { effM = Math.max(15, thick * 0.2) / cos; report.eff = effM; report.zone += ' (armor lepas)'; }
      if (tile && !tile.gone) {
        tile.hp -= A.kind === 'KE' ? 40 + Math.random() * 35 : A.kind === 'CE' ? (60 + Math.random() * 40) * sf : A.kind === 'HE' ? 30 + Math.random() * 20 : 0;
        if (tile.hp <= 0) this.loseTile(tile, point, dir, h.nW, report);
      }
      if (proj.pen >= effM) {
        report.result = 'Tembus';
        this.game.audio.impact(point, true);
        if (A.kind !== 'HE') this.addDecal(point, dir, A.kind === 'CE' ? 0.55 : 0.45, 'pen', true, 0.8);
        this.penetrate(proj, A, point, dir, proj.pen - effM, report, h.face === 'b' || h.back || pl.id === 'grille' || pl.weak);
        if (A.kind === 'HE') this.detonateOutside(proj, point, A, null);
        if (A.kind === 'CE') this.game.fx.explosion(point, sf < 1 ? 0.3 : 0.6);
        if (A.fire && Math.random() < A.fire) this.ignite('engine');
        return { stop: true, point, report };
      }
      report.result = 'Tidak tembus'; this.wear(h, proj, A, proj.pen / Math.max(1, effM), report, point, dir);
      this.game.audio.impact(point, false);
      if (A.kind === 'HE' || A.kind === 'CE') this.detonateOutside(proj, point, A, report);
      else this.game.fx.sparks(point, 16, h.nW);
      this.shake(0.15);
      return { stop: true, point, report };
    }
    if (manHit && report.result === 'Kru tertembak') return { stop: false, point: manHit, report };
    report.result = report.modules.length ? 'Kena ' + report.zone : 'Meleset'; return { stop: false, report };
  }
  // Armour struck again and again at the same place gives way: every blow that does not go through leaves cracks there, the more the closer it came to going through.
  // wornAt: how much of the thickness still counts at a hit (1 whole .. 0.35)
  wornAt(h) {
    if (!this.worn || !h.lp) return 1; let s = 0; for (const w of this.worn) { if (w.part !== h.plate.part) continue; const d = w.p.distanceTo(h.lp) * S / 0.55; if (d < 1) s += w.a * Math.min(1, 1.5 * (1 - d)); } return Math.max(0.35, 1 - s);
  }
  wear(h, proj, A, k, report, point, dir) {
    // (a round far too weak for the plate only scratches it; small ones and bursts do little each)
    const q = Math.min(1, Math.max(0, (k - 0.3) / 0.7)) ** 1.2, rapid = proj.type === 'MG' || proj.xr || proj.owner && proj.owner.M.rap || A.soft < 0.5 ? 0.15 : 1, a = (A.kind === 'KE' ? 0.24 * q : A.kind === 'CE' ? 0.2 * q : A.kind === 'HE' ? proj.hw ? 0.2 : 0.07 * Math.min(1, k * 2) : 0) * rapid; if (!a || !h.lp) return;
    const L = this.worn || (this.worn = []), near = L.find(w => w.part === h.plate.part && w.p.distanceTo(h.lp) * S < 0.12); if (near) near.a += a; else { L.push({ part: h.plate.part, p: h.lp.clone(), a }); if (L.length > 80) L.shift(); }
    const left = this.wornAt(h); report.worn = Math.round((1 - left) * 100); if (left < 0.8 && rapid === 1) this.addDecal(point, dir, 0.4 + 0.7 * (1 - left), 'bare', false, 3);
  }
  // armour panel (±0.9 m square of one face of a main armour box) under a hit; null for thin faces and weak spots
  armorTile(h) {
    const pl = h.plate, f = h.face;
    if (pl.planes || pl.tris) return null; // workshop plates: one piece of steel (no knock-off panels)
    if (pl.type !== 'main' || pl.weak || f === 'd' || !(pl.t[f] > 60)) return null;
    const TS = 0.9 / S, lp = h.lp, [a, b] = f === 's' ? ['z', 'y'] : f === 'u' ? ['x', 'z'] : ['x', 'y'];
    const ai = { x: 0, y: 1, z: 2 }, i = Math.floor((lp[a] - pl.min[ai[a]]) / TS), j = Math.floor((lp[b] - pl.min[ai[b]]) / TS);
    const key = pl.id + f + (f === 's' ? (h.sx > 0 ? 'L' : 'R') : '') + i + '_' + j;
    const T = this.tiles || (this.tiles = new Map());
    let t = T.get(key); if (!t) { t = { key, hp: 100, gone: false }; T.set(key, t); }
    return t;
  }
  // a panel comes off: it is thrown from the hull in the paint colour of the surface it covered, leaving bare,
  // torn backing plate (decal) where it sat
  loseTile(tile, point, dir, nW, report) {
    tile.gone = true; tile.hp = 0;
    this.root.updateMatrixWorld(true); // where it came off, in the tank's own frame (sent to the other players)
    tile.lp = this.root.worldToLocal(point.clone()); tile.ld = dir.clone().transformDirection(this.root.matrixWorld.clone().invert());
    const meshes = []; this.root.traverse(o => { if (o.isMesh && o.visible && !o.userData.decal && !o.material.transparent) meshes.push(o); });
    const rc = this._rc || (this._rc = new THREE.Raycaster()); rc.set(point.clone().addScaledVector(dir, -3), dir); rc.layers.enable(PartBatch.LAYER); rc.near = 0; rc.far = 4.5;
    this.root.updateMatrixWorld(true);
    const hit = rc.intersectObjects(meshes, false)[0];
    let col = new THREE.Color(0.62, 0.56, 0.42), at = point.clone();
    if (hit) {
      at.copy(hit.point); const m = hit.object.material, ca = m.vertexColors && hit.object.geometry.attributes.color;
      col = ca && hit.face ? new THREE.Color(ca.getX(hit.face.a), ca.getY(hit.face.a), ca.getZ(hit.face.a)).multiply(m.color) : m.color.clone();
    }
    const n = nW.clone(); if (n.dot(dir) > 0) n.negate();
    const pm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.09), new THREE.MeshStandardMaterial({ color: col, roughness: 0.8, metalness: 0.1 }));
    pm.castShadow = true; pm.position.copy(at).addScaledVector(n, 0.06); pm.lookAt(at.clone().add(n)); this.game.scene.add(pm);
    const v = n.clone().multiplyScalar(3 + Math.random() * 3); v.y += 2.5 + Math.random() * 2.5; v.addScaledVector(dir, 1.5);
    this.game.parts && this.game.parts.detach(pm, { v, w: new THREE.Vector3((Math.random() - .5) * 8, (Math.random() - .5) * 6, (Math.random() - .5) * 8), small: true });
    this.addDecal(at, dir, 1.0, 'bare', false, 3);
    for (let i = 0; i < 6; i++) this.game.world.spawnDebris(at.x, at.y, at.z, n.x * (2 + Math.random() * 4) + (Math.random() - .5) * 3, 1.5 + Math.random() * 3, n.z * (2 + Math.random() * 4) + (Math.random() - .5) * 3, 0.2, 0.05, 0.16, col.getHex(), 12);
    this.game.fx.sparks(at, 18, n); this.game.audio.clank && this.game.audio.clank(at, 0.8);
    if (report) report.modules.push('Panel armor terlepas');
  }
  detonateOutside(proj, point, A, report) {
    this.game.fx.explosion(point, proj.hw ? proj.hw.fx : A.kind === 'HE' ? 1.2 : 0.6); this.game.audio.explosion(point, proj.hw ? proj.hw.snd : A.kind === 'HE' ? 1 : 0.6);
    // blast damages external modules near the impact. A 155 mm shell (about 7 kg of explosive, twice the 120 mm's) breaks
    // tracks from 13 m away, and its shock reaches the crew: game values, set by feel. (A ballistic missile's warhead too, though it is filed under HEAT)
    const hw = (A.kind === 'HE' || proj.mis) && proj.hw, he = A.kind === 'HE' || !!hw, sf = A.soft || 1; let near = 99;
    for (const pl of this.M.plates) {
      if (pl.type !== 'ext' && !pl.skirt) continue;
      if (pl.skirt && this.skirts[pl.id].gone) continue;
      // distance from the blast to the nearest point of the part (not its centre: tracks are 8 m long)
      const fr = this.frames[pl.part]; const lp = fr.worldToLocal(point.clone());
      const c = new THREE.Vector3(THREE.MathUtils.clamp(lp.x, pl.min[0], pl.max[0]), THREE.MathUtils.clamp(lp.y, pl.min[1], pl.max[1]), THREE.MathUtils.clamp(lp.z, pl.min[2], pl.max[2]));
      fr.localToWorld(c);
      const d = c.distanceTo(point), r = (hw ? hw.reach : he ? 3.5 : 2) * (A.reach || 1); near = Math.min(near, d); if (d >= r) continue;
      if (pl.module === 'barrel') this.gunHit(A.kind === 'CE' && !hw ? 'CE' : 'HE', fr.worldToLocal(c.clone()), c.clone().sub(point), !!hw);
      const k = hw ? Math.min(1.7, 2.3 * (1 - d / r)) : 1 - d / r, trk = pl.module === 'trackL' || pl.module === 'trackR';
      if (pl.skirt) this.damageSkirt(pl.id, (he ? 130 : 60 * sf) * k, report, null, point);
      else this.damageModule(pl.module, (pl.guard ? 1 / (1 + pl.guard / 12) : 1) * (A.prox ? 0.5 : 1) * (he ? (trk ? 110 : 70) : (trk ? 60 : 35) * sf) * k, report);
    }
    if (hw) { const q = Math.max(0, 1 - near / hw.shock), thin = this.mass < 32000 ? 1.6 : 1; for (const id of this.crewIds()) this.damageModule(id, hw.crew * q * q * thin * (0.4 + Math.random()), report);
      if (near < 4) for (const id of ['engine', 'trans']) this.damageModule(id, 70 * (1 - near / 4) * thin * (0.5 + Math.random()), report); }
    else if (A.kind === 'HE') { // concussion of crew through thin roof/rear armour
      for (const id of this.crewIds()) if (Math.random() < 0.25) this.damageModule(id, 8, report);
    }
    this.game.world.explode(point, hw ? hw.ex : A.kind === 'HE' ? 5 : sf < 1 ? 1.2 : 2, hw ? hw.exP : A.kind === 'HE' ? 300 : sf < 1 ? 40 : 120);
  }
  // a heavy machine gun's bullet inside: it goes through the first two things in its way
  pierceMG(point, dir, left, report, rapK = 1) {
    const lo = new THREE.Vector3(), ld = new THREE.Vector3(), hits = [];
    for (const M of this.M.modules) { const mod = this.modules[M.id]; if (mod.hp <= 0) continue; const B = this.moduleBox(M); if (!B) continue;
      const inv = this.frames[M.part].matrixWorld.clone().invert(); lo.copy(point).applyMatrix4(inv); ld.copy(point).add(dir).applyMatrix4(inv).sub(lo); const sc = ld.length(); ld.divideScalar(sc);
      const r = rayAABB(lo, ld, B.min[0], B.min[1], B.min[2], B.max[0], B.max[1], B.max[2], 4 * sc); if (r) hits.push({ t: r.t, id: M.id }); }
    hits.sort((a, b) => a.t - b.t); for (let i = 0; i < Math.min(2, hits.length); i++) this.damageModule(hits[i].id, this.isCrew(hits[i].id) ? 999 : (14 + Math.min(8, left * 0.6)) * (rapK > 1 ? 1.8 : rapK < 1 ? 0.6 : 1) * (i ? 0.5 : 1), report); // (a man it strikes is dead)
  }
  penetrate(proj, A, point, dir, residual, report, weak = false) {
    // the penetrator / jet continues and fragments (spall) spray into the interior
    const frags = []; const n = A.kind === 'HE' ? (A.flat ? 20 : 18) : A.spall;
    // through thin rear armour or a gap the penetrator loses little: it goes deeper and the spall spreads wider
    const wk = weak ? 1 : 0;
    // War Thunder-like: the penetrator / jet itself kills every crew member and wrecks every module along its path
    frags.push({ d: dir.clone(), range: 3.2 + residual / 60 + wk * 2, dmg: (A.kind === 'KE' ? 170 : A.soft ? 45 : A.kind === 'CE' ? 130 : 60) * (1 + wk * 0.25), pierce: A.soft ? 2 : 6 });
    // ...and throws a cone of spall: a hit or two from it puts a crewman out
    for (let i = 0; i < n; i++) {
      const d = dir.clone(); const u = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
      d.addScaledVector(u, Math.tan(A.cone) * Math.sqrt(Math.random())).normalize();
      frags.push({ d, range: 2.2 + Math.random() * 2.5 + residual / 150 + wk, dmg: (30 + residual / 14 + Math.random() * 20) * (1 + wk * 0.2), pierce: 2 + wk });
    }
    const lo = new THREE.Vector3(), ld = new THREE.Vector3(), tmp = new THREE.Vector3();
    for (const f of frags) {
      const hits = [];
      for (const M of this.M.modules) {
        const mod = this.modules[M.id]; if (mod.hp <= 0 && !M.crew) continue;
        const B = this.moduleBox(M); if (!B) continue; // an empty ammo rack cannot be hit
        const fr = this.frames[M.part]; const inv = fr.matrixWorld.clone().invert();
        lo.copy(point).applyMatrix4(inv); tmp.copy(point).add(f.d).applyMatrix4(inv); ld.subVectors(tmp, lo); const sc = ld.length(); ld.divideScalar(sc);
        const r = rayAABB(lo, ld, B.min[0], B.min[1], B.min[2], B.max[0], B.max[1], B.max[2], f.range * sc);
        if (r) hits.push({ t: r.t, id: M.id });
      }
      hits.sort((a, b) => a.t - b.t);
      for (let i = 0; i < Math.min(f.pierce, hits.length); i++) this.damageModule(hits[i].id, this.isCrew(hits[i].id) ? 999 : f.dmg * (i ? 0.6 : 1), report); // whoever is struck by it is dead
    }
    if (A.kind === 'HE') for (const id of this.crewIds()) this.damageModule(id, proj.hw ? (90 + 90 * Math.random()) * (proj.hw.crew / 130) : 30 * Math.random(), report);
    // internal flash
    const inside = point.clone().addScaledVector(dir, 0.8);
    this.game.fx.flash(inside, 40, 0.15, 0xff8030);
    this.shake(0.8);
  }
  // struck by another tank at `at`: the tracks, skirts and outside gear there, whatever is behind that wall, and the crew
  ramHit(at, dmg, report) {
    if (!this.alive || !(dmg > 0)) return;
    const l = at.clone().sub(this.pos), f = this.forward, R = _hullLen(this), lz = l.x * f.x + l.z * f.z; at = at.clone().setY(this.y + 0.9);
    for (const pl of this.M.plates) {
      if ((pl.type !== 'ext' && !pl.skirt) || (pl.skirt && this.skirts[pl.id].gone)) continue;
      const fr = this.frames[pl.part], c = fr.worldToLocal(at.clone()); c.set(THREE.MathUtils.clamp(c.x, pl.min[0], pl.max[0]), THREE.MathUtils.clamp(c.y, pl.min[1], pl.max[1]), THREE.MathUtils.clamp(c.z, pl.min[2], pl.max[2])); fr.localToWorld(c);
      const k = 1 - c.distanceTo(at) / 1.7; if (k <= 0) continue;
      if (pl.skirt) this.damageSkirt(pl.id, dmg * 1.3 * k, report, null, at);
      else this.damageModule(pl.module, dmg * (pl.module === 'trackL' || pl.module === 'trackR' ? 1.15 : 0.8) * k * (pl.guard ? 1 / (1 + pl.guard / 12) : 1), report);
    }
    if (lz < -0.55 * R) for (const id of ['engine', 'trans']) this.damageModule(id, dmg * 0.55, report); // rammed in the engine bay
    if (dmg > 25) for (const id of this.crewIds()) this.damageModule(id, (dmg - 25) * (0.2 + 0.5 * Math.random()) * (this.mass < 32000 ? 1.5 : 1), report); // thrown about inside
    this.game.fx.sparks(at, 14, new THREE.Vector3(0, 1, 0));
  }
  // what struck the tube last, where (in its own frame) and from which side: how it will look when it breaks (gunwreck.js)
  gunHit(k, lp, dir, big) { const d = dir.clone().transformDirection(this.barrelRecoil.matrixWorld.clone().invert()); this._gunHit = { k, z: lp.z, dx: d.x, big, at: this.game.clock || 0 }; }
  // the deck over a part of the vehicle: where its fire and smoke come out. { obj, p }
  hotSpot(id) {
    const m = this.M.modules.find(q => q.id === id); if (!m) return { obj: this.body, p: new THREE.Vector3(0, 2.2, -1) }; const obj = m.part === 'turret' && !this.flyingTurret ? this.turretMesh : this.body, c = new THREE.Vector3((m.min[0] + m.max[0]) / 2, m.max[1], (m.min[2] + m.max[2]) / 2);
    this.root.updateMatrixWorld(true); const a = obj.localToWorld(c.clone().setY(c.y + 6)), d = obj.localToWorld(c.clone()).sub(a).normalize(), h = this.raycastPlates(a, d, 9).find(q => q.plate.part === m.part && q.plate.type === 'main' && q.lp); if (h && h.lp.y > c.y - 0.6) c.y = h.lp.y; return { obj, p: c };
  }
  damageModule(id, dmg, report) {
    const m = this.modules[id]; if (!m || dmg <= 0) return;
    const before = m.hp; if (before <= 0) return; if (m.guard && (dmg = Math.max(dmg * 0.1, dmg - m.guard * 1.2)) < 3) return; // (a rack behind plates of its own)
    m.hp = Math.max(0, m.hp - dmg);
    if (report) { report.modules = report.modules.filter(x => !x.startsWith(m.name + ' (')); report.modules.push(m.name + (m.hp <= 0 ? (m.crew ? ' (tewas)' : ' (hancur)') : ' (rusak)')); }
    const destroyed = m.hp <= 0; if (!m.crew && /^(engine|fuel|hullAmmo|ammoRack|trans)/.test(id)) this.burnSrc = id; if (destroyed && report) { (report.dead || (report.dead = [])).push(id); if (m.crew) (report.men || (report.men = [])).push(m.name); } // for the kill camera
    if (/^xr\d/.test(id)) rackHit(this, id, m, dmg, destroyed, report);
    switch (id) {
      case 'engine': if (Math.random() < 0.3 || destroyed) this.ignite('engine'); if (destroyed) this.engineOn = false; break;
      case 'fuelL': case 'fuelR': if (Math.random() < 0.45) this.ignite(id); break;
      case 'hullAmmo': case 'hullAmmo2': { // War Thunder-like: the fuller the rack, the likelier it goes up; an empty one cannot
        const { n, f } = this.rackFill(id === 'hullAmmo' ? 'hull1' : 'hull2');
        // a cook-off needs a fragment to strike a propellant case hard: the penetrator itself nearly always sets a
        // full rack off, a stray fragment rarely sets off a near-empty one
        const p = (dmg >= 100 ? 0.95 : Math.min(0.65, dmg / 80)) * (0.25 + 0.75 * Math.min(1, f));
        if (n > 0 && dmg > 25 && Math.random() < p) this.cookOff(true, id);
        else if (n > 0 && destroyed) { this.dropHull(n); if (report) report.modules.push('Peluru lambung rusak'); }
        break;
      }
      case 'ammoRack':
        // only a heavy blow sets the ready rack off (a few fragments mostly just damage it): chance grows with damage
        if (destroyed || (dmg > 25 && Math.random() < Math.min(0.6, dmg / 160) * (0.3 + 0.7 * this.rackFill('ready').f))) { // blow-off panels vent the explosion upwards; a full rack goes up more easily
          const own = this.M.modules.find(q => q.id === 'ammoRack'); if (own && own.inside && this.rackFill('ready').n > 0) { this.cookOff(true, id); break; } // (moved into the turret: nothing vents it)
          m.hp = 0; if (this.M.rocket) { this.rails = 0; this.ripple = false; this.loaded = null; } else for (const k of AMMO_ORDER) this.ammo[k] = 0; // the whole ready rack burns; the hull rack is left
          this.game.fx.jet(this.turretMesh, this.M.bustle.clone(), 5, 1); this.game.fx.fire(this.turretMesh, this.M.bustle.clone(), 9, 1.2);
          this.game.fx.explosion(this.turretMesh.localToWorld(this.M.bustle.clone().setY(this.M.bustle.y + 0.1)), 1);
          this.game.audio.explosion(this.root.position, 1.2);
          if (report) report.modules.push(this.M.rocket ? 'Roket di rel meledak' : 'Panel blow-off terbuka');
          if (this.M.rocket) { if (this.isPlayer) this.game.msg('Roket di rel meledak!', 3); } else if (this.isPlayer) this.game.msg('Rak bustle meledak — panel blow-off menyelamatkan kru. Sisa: rak lambung', 4);
        }
        break;
      case 'trackL': case 'trackR': {
        const side = id === 'trackL' ? 'L' : 'R';
        // the road wheel next to the hit takes the blow too: a wrecked wheel is torn off its arm
        const wh = this._mgHit ? null : this.wheelNear(side, this._hitZ); // rifle rounds do not wreck road wheels
        if (wh) { wh.hp -= dmg * (0.8 + Math.random() * 0.8); if (wh.hp <= 0) { this.detachWheel(wh, null, false); if (report) report.modules.push('Roda ' + (wh.road ? 'jalan' : wh.s === 0 ? 'sprocket' : 'idler') + ' terlepas'); } }
        if (destroyed) this.breakTrack(side);
        break; }
      case 'barrel': if (destroyed || before >= 50 && m.hp < 50) { const T = tubeOf(this), H = this._gunHit || { k: 'RAM', z: T.z0 + (T.z1 - T.z0) * 0.7, dx: Math.random() - 0.5 }; wreckGun(this, destroyed ? wreckOf(this, H) : wreckOf(this, { ...H, k: 'MG' }), destroyed); } break;
      case 'breech': if (destroyed && !(this.modules.barrel && this.modules.barrel.hp <= 0)) wreckGun(this, WRECK.hang); break; // (nothing holds it up)
      case 'optics': if (this.isPlayer && destroyed) this.game.msg('Optik penembak hancur', 3); break;
    }
    if (this.isPlayer && m.crew && destroyed && this.game.crewKilled) this.game.crewKilled(id);
    if (this.isPlayer && this.game.crewVoice) { // damage report over the intercom
      const half = before >= 50 && m.hp < 50;
      const say = m.crew ? (destroyed ? 'd_' + (m.helper ? 'loader' : id) : null) : ({
        engine: destroyed ? 'engineX' : half ? 'engine' : null, trans: half || destroyed ? 'trans' : null,
        trackL: destroyed ? (this.M.drive === 'wheel' ? 'wheel' : 'trackL') : null, trackR: destroyed ? (this.M.drive === 'wheel' ? 'wheel' : 'trackR') : null,
        barrel: destroyed ? 'barrel' : null, breech: half || destroyed ? 'breech' : null, optics: destroyed ? 'optics' : null, turretDrive: destroyed ? 'tdrive' : null,
        fuelL: half || destroyed ? 'fuel' : null, fuelR: half || destroyed ? 'fuel' : null, hullAmmo: 'ammo', hullAmmo2: 'ammo', ammoRack: destroyed ? 'blowoff' : 'ammo',
      })[id];
      if (say && this.alive) this.game.crewVoice(say, 400);
    }
    if (m.crew && destroyed && this.crewAlive() <= 1) this.knockOut('Kru tidak berdaya');
    if (id === 'engine' && destroyed && this.modules.trans.hp <= 0) this.knockOut('Mesin & transmisi hancur');
    if (this.isPlayer && destroyed) this.game.audio.alarm();
  }
  ignite(src) {
    if (this.fire || !this.alive && this.catastrophic) return;
    this.burnSrc = src; this.fire = { t: 0, src, fx: burn(this, src, 999, 1.4) || {} }; // (it comes out of the openings near that part, vents.js)
    if (this.isPlayer) { this.game.msg('KEBAKARAN! Tekan pemadam (X)', 3); this.game.crewVoice && this.game.crewVoice('fireon'); }
  }
  // seen by the infrared camera (artillery view): the whole vehicle glows by its heat, 0 = ordinary look
  setHeat(h) { if (h === (this.heat || 0)) return; this.heat = h; for (const e of this.mats) { const m = e.m; if (!m.emissive) continue; if (!e.em) e.em = m.emissive.clone(); if (h) m.emissive.setScalar(h * (e.track ? 0.6 : this.game.night ? 0.8 : 1.15)); else m.emissive.copy(e.em); } }
  // ---- repair kit: the crew fixes every damaged (non-crew) module and re-fits broken tracks. Needs ~8 s standing still.
  isCrew(id) { const d = this.M.modules.find(m => m.id === id) || MODULE_DEF[id] || this.modules[id]; return !!(d && d.crew); }
  crewIds() { return [...this.M.modules.filter(m => m.crew), ...(this.M.helpers || [])].map(m => m.id); }
  needsRepair() { return Object.entries(this.modules).some(([id, m]) => !this.isCrew(id) && m.hp < 100) || !this.tracks.L.g || !this.tracks.R.g || this.wheels.some(w => w.gone); }
  startRepair() {
    if (!this.alive) return 'mati';
    if (this.repairing > 0) return 'sedang';
    if (this.repairKits <= 0) return 'habis';
    if (!this.needsRepair()) return 'utuh';
    this.repairKits--; this.repairing = REPAIR_TIME; this.repairNag = 0; if (this.isPlayer && this.game.onConsume) this.game.onConsume('repair', this.repairKits);
    if (this.isPlayer) this.game.msg('Kru memperbaiki tank — tetap diam', 2.5);
    return 'ok';
  }
  finishRepair() {
    this.repairing = 0;
    for (const [id, m] of Object.entries(this.modules)) {
      if (this.isCrew(id)) continue; // crew casualties can't be fixed with a toolbox
      m.hp = Math.max(m.hp, m.hp <= 0 ? 60 : 85);
    }
    for (const side of ['L', 'R']) this.restoreTrack(side);
    mendGun(this); this._gunHit = null;
    if (this.modules.engine.hp > 0 && !this.engineOn && this.isPlayer) this.engineOn = true;
    if (this.isPlayer) { this.game.msg('Perbaikan selesai', 2.5); this.game.audio.reload && this.game.audio.reload(2); this.game.crewVoice && this.game.crewVoice('repaired'); }
  }
  // first-aid kit: a knocked-out (or badly wounded) crew member is patched up and back at his post after ~6 s
  needsMed() { return this.crewIds().some(k => this.modules[k].hp < 50); }
  startMed() {
    if (!this.alive) return 'mati';
    if (this.healing > 0) return 'sedang';
    if (this.medkits <= 0) return 'habis';
    if (!this.needsMed()) return 'utuh';
    this.medkits--; this.healing = MED_TIME;
    if (this.isPlayer) { this.game.onConsume && this.game.onConsume('med'); this.game.msg('Pertolongan pertama untuk kru', 2); }
    return 'ok';
  }
  finishMed() {
    this.healing = 0;
    const ids = ['gunner', 'driver', 'loader', 'commander', 'radio', 'load2', 'crane'].filter(i => this.modules[i] && this.isCrew(i)), k = ids.find(i => this.modules[i].hp <= 0) || ids.reduce((a, b) => this.modules[a].hp <= this.modules[b].hp ? a : b);
    const m = this.modules[k]; m.hp = Math.max(m.hp, m.hp <= 0 ? 55 : 85);
    backAtPost(this, k); if (this.crewIds().every(i => this.modules[i].hp > 0)) this.reliefT = 0;
    if (this.isPlayer) { this.game.msg(m.name + ' kembali bertugas', 2.5); this.game.crewVoice && this.game.crewVoice('back'); }
  }
  extinguish(auto) {
    if (!this.fire) return false;
    if (!auto) { if (this.extinguishers <= 0) return false; this.extinguishers--; if (this.isPlayer && this.game.onConsume) this.game.onConsume('ext', this.extinguishers); }
    this.fire.fx.ttl = 0; this.fire = null;
    this.game.fx.dust(this.root.position.clone().add(new THREE.Vector3(0, 2, 0)), [0.9, 0.9, 0.9], 20, 3, 3, 4);
    if (this.isPlayer) { this.game.msg(auto ? 'Pemadam otomatis (Halon) aktif' : 'Api dipadamkan', 2); this.game.crewVoice && this.game.crewVoice('fireout', 600); }
    return true;
  }
  // the vehicle to be escorted holds out against a few hits that would have destroyed it (rescue.js): its crew patches it up
  spare() {
    if (!(this.tough > 0)) return false; const now = this.game.clock || 0; if (now < (this.toughT || 0)) return true; this.toughT = now + 2; if (--this.tough <= 0) return false;
    if (this.fire) { this.fire.fx.ttl = 0; this.fire = null; } for (const m of Object.values(this.modules)) m.hp = Math.max(m.hp, 70); this.finishRepair(); this.engineOn = true; return true;
  }
  cookOff(catastrophic, src) {
    if (this.catastrophic || this.spare()) return;
    this.catastrophic = catastrophic; this.burnSrc = src || this.burnSrc || 'hullAmmo';
    const p = this.root.position.clone().add(new THREE.Vector3(0, 2, 0));
    this.game.fx.explosion(p, 3.5); this.game.audio.tankDeath(p, true); this.deathSnd = true;
    this.game.world.explode(p, 8, 380);
    if (catastrophic) { this.detachTurret(); this.ammoJet(this.burnSrc); }
    for (const id of this.crewIds()) this.modules[id].hp = 0;
    this.knockOut('Amunisi meledak');
  }
  // the propellant burns off in one tall, fast flame over the rack
  ammoJet(id) { const L = ventsOf(this, id, true).filter(v => v.d.y > 0.9), hot = this.hotSpot(id), at = this.flyingTurret && L.length ? L.reduce((a, b) => b.w > a.w ? b : a) : hot; this.game.fx.jet(at.obj, at.p, 6, 1.5); if (!this.flyingTurret) for (const v of L.slice(0, 2)) if (v.p.distanceTo(at.p) > 0.5) this.game.fx.jet(v.obj, v.p, 3.5, 0.7); }
  detachTurret() {
    if (this.sp) { this.game.fx.fire(this.turret, new THREE.Vector3(0, 1.5, 0), 25, 2.5); return; } // (38 t of gun and carriage stay where they are)
    // turret becomes a free rigid body thrown by the blast
    const t = this.turret; const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
    t.updateMatrixWorld(true); t.matrixWorld.decompose(wp, wq, ws);
    this.body.remove(t); this.game.scene.add(t);
    t.position.copy(wp); t.quaternion.copy(wq); t.scale.copy(ws);
    this.flyingTurret = { obj: t, v: new THREE.Vector3((Math.random() - .5) * 6, 14 + Math.random() * 6, (Math.random() - .5) * 6), w: new THREE.Vector3((Math.random() - .5) * 4, (Math.random() - .5) * 3, (Math.random() - .5) * 4), rest: false };
    this.game.fx.fire(null, wp.clone(), 25, 1.4);
  }
  breakTrack(side, quiet) {
    const t = this.tracks[side];
    if (t.g) { // the snapped track runs off the wheels as a loose chain (trackstrip.js)
      const g = t.g; t.g = null;
      const bz = this._hitZ != null ? this._hitZ : (Math.random() - 0.5) * 4;
      let strip = null;
      try { strip = snapTrack(this, side, g, bz, steelFrag); } catch (e) { console.warn('track', e); strip = null; }
      g.parent && g.parent.remove(g);
      if (strip && this.game.parts) t.dropped = this.game.parts.addCustom(strip);
      else if (this.game.parts) { this.body.add(g); t.dropped = this.game.parts.detach(g, { v: new THREE.Vector3(0, 0, 0), flatten: 0.12, side: (side === 'L' ? 1 : -1) * 0.35, owner: this }); }
    }
    this.root.updateMatrixWorld(true);
    const p = this.body.localToWorld(new THREE.Vector3(side === 'L' ? this.M.trackX : -this.M.trackX, 0.4, 3.2));
    for (let i = 0; i < 6; i++) this.game.world.spawnDebris(p.x, p.y, p.z, (Math.random() - .5) * 5, 1.5 + Math.random() * 2.5, (Math.random() - .5) * 5, 0.22, 0.06, 0.14, 0x2a2a28, 12); // a few loose links and pins
    if (!quiet) { this.game.audio.impact(p, false); this.game.audio.clank(p, 0.9); if (this.isPlayer) this.game.msg('Track ' + (side === 'L' ? 'kiri' : 'kanan') + ' putus', 3); }
    this.repairT = 0;
  }
  restoreTrack(side) {
    const t = this.tracks[side]; if (!t.g) { t.g = this.makeTrack(side); t.off = 0; t.U.uTr.value.fill(0); t.U.uTrD.value.fill(0); }
    t.spin = 0; if (t.dropped && this.game.parts) { this.game.parts.remove(t.dropped); t.dropped = null; } // the old snapped track was used for the repair: it is no longer lying on the ground
    for (const wh of this.wheels) if (wh.side === side && wh.gone) this.restoreWheel(wh); // spare wheels are fitted with the track
  }
  // wheel (road wheel, sprocket or idler) nearest to a hit at root-local z (metres); null if none within reach
  wheelNear(side, z) {
    if (z == null) return null;
    let best = null, bd = 0.75 / S;
    for (const wh of this.wheels) { if (wh.side !== side || wh.gone) continue; const d = Math.abs(wh.rest.z - z / S); if (d < bd) { bd = d; best = wh; } }
    return best;
  }
  // tear a wheel off: its own mesh flies off as a loose body, spinning, and the track on that side comes off with it
  detachWheel(wh, dir, quiet) {
    if (!wh || wh.gone) return; wh.gone = true; wh.hp = 0;
    if (this.batch) this.batch.free(this.batch.parts.find(p => p.wh === wh));
    const g = wh.inner; wh.inner = null;
    if (g && this.game.parts) {
      this.root.updateMatrixWorld(true);
      const sg = wh.side === 'L' ? 1 : -1;
      const out = new THREE.Vector3(sg, 0, 0).transformDirection(this.body.matrixWorld);
      const v = out.multiplyScalar(quiet ? 1.5 : 3 + Math.random() * 3); v.y = (quiet ? 1 : 2.5) + Math.random() * 2.5;
      if (dir) v.addScaledVector(dir, 2);
      const fwd = new THREE.Vector3(0, 0, 1).transformDirection(this.body.matrixWorld);
      v.addScaledVector(fwd, (this.vL + this.vR) / 2); // keeps the tank's speed and rolls on
      const ax = new THREE.Vector3(1, 0, 0).transformDirection(this.body.matrixWorld).multiplyScalar((wh.side === 'L' ? this.vL : this.vR) / Math.max(0.3, wh.spinR * S) + (Math.random() - .5) * 6);
      ax.y += (Math.random() - .5) * 4; ax.z += (Math.random() - .5) * 4;
      this.game.parts.detach(g, { v, w: ax, out: sg, owner: this });
    } else if (g) g.parent && g.parent.remove(g);
    if (!quiet) {
      this.root.updateMatrixWorld(true);
      const p = this.body.localToWorld(wh.rest.clone());
      this.game.fx.sparks && this.game.fx.sparks(p, 16, new THREE.Vector3(wh.side === 'L' ? 1 : -1, 0.4, 0).transformDirection(this.body.matrixWorld));
      this.game.audio.clank && this.game.audio.clank(p, 1);
      if (this.isPlayer) this.game.msg('Roda ' + (wh.side === 'L' ? 'kiri' : 'kanan') + ' terlepas', 2.5);
    }
    if (this.tracks[wh.side].g) { const hz = this._hitZ; this._hitZ = wh.rest.z * S; this.breakTrack(wh.side, quiet); this._hitZ = hz; }
  }
  restoreWheel(wh) {
    if (!wh.gone) return;
    const inner = this._mk(wh.key, wh.pivot); if (!inner) return;
    inner.position.copy(wh.rest).negate(); wh.inner = inner; wh.gone = false; wh.hp = 100;
    if (this.camo) this.applyCamo(this.camo);
  }
  damageSkirt(id, dmg, report, dir, from) {
    const s = this.skirts[id]; if (!s || s.gone || dmg <= 0) return;
    s.hp -= dmg; if (s.hp > 0) return;
    const heavy = s.hp <= -40; // a hard hit tears the panel apart instead of knocking it off whole
    if (report) report.modules.push((id.startsWith('fendr') ? 'Fender ' : 'Pelindung samping ') + (heavy ? 'hancur' : 'terlepas'));
    if (heavy) this.shatterSkirt(id, dir, from); else this.detachSkirt(id, dir, from);
  }
  // break a skirt panel into pieces of its own geometry (2 rows x 3 columns), thrown outward, plus small debris
  shatterSkirt(id, dir, from) {
    const s = this.skirts[id]; if (!s || s.gone) return; s.gone = true; s.hp = 0;
    const grp = s.g; s.g = null; if (!grp) return; if (this.batch) this.batch.free(this.batch.parts.find(p => p.key === id));
    this.root.updateMatrixWorld(true);
    const info = panelInfo(id), sideSign = info.side;
    const out = new THREE.Vector3(sideSign, info.fender ? 0.6 : 0, 0).normalize().transformDirection(this.body.matrixWorld);
    const [z0, z1] = info.z, len = z1 - z0;
    const frags = new Map(); // cell -> group of fragment meshes
    for (const mesh of grp.children) {
      if (!mesh.isMesh) continue;
      for (const [cell, geo] of fragmentGeos(mesh.geometry, z0, len)) {
        let fg = frags.get(cell); if (!fg) { fg = new THREE.Group(); frags.set(cell, fg); this.body.add(fg); }
        fg.add(new THREE.Mesh(geo, mesh.material));
      }
    }
    this.body.remove(grp);
    for (const fg of frags.values()) {
      const v = out.clone().multiplyScalar(4 + Math.random() * 6); v.y = 2 + Math.random() * 5;
      if (dir) v.addScaledVector(dir, 2 + Math.random() * 3);
      v.x += (Math.random() - .5) * 3; v.z += (Math.random() - .5) * 3;
      this.game.parts && this.game.parts.detach(fg, { v, w: new THREE.Vector3((Math.random() - .5) * 12, (Math.random() - .5) * 8, (Math.random() - .5) * 12), out: sideSign, small: true });
    }
    // small torn bits in the panel's colour
    const c = this.body.localToWorld(new THREE.Vector3(sideSign * info.x, info.y, z0 + len / 2));
    const m0 = grp.children.find(o => o.isMesh), ca = m0 && m0.material.vertexColors && m0.geometry.attributes.color, pc = ca ? new THREE.Color(ca.getX(0), ca.getY(0), ca.getZ(0)).multiply(m0.material.color) : m0 ? m0.material.color : new THREE.Color(0.7, 0.62, 0.45);
    const tint = new THREE.Color(pc.r * 0.85, pc.g * 0.85, pc.b * 0.85).getHex();
    for (let i = 0; i < 10; i++) this.game.world.spawnDebris(c.x, c.y, c.z, out.x * (3 + Math.random() * 6) + (Math.random() - .5) * 4, 2 + Math.random() * 4, out.z * (3 + Math.random() * 6) + (Math.random() - .5) * 4, 0.35, 0.06, 0.25, tint, 14);
    this.game.fx.sparks(c, 14, out);
  }
  detachSkirt(id, dir, from) {
    const s = this.skirts[id]; if (!s || s.gone) return; s.gone = true; s.hp = 0;
    if (!s.g) return;
    // thrown away from the hit, mostly outward from the hull side
    this.root.updateMatrixWorld(true);
    const out = new THREE.Vector3(id[5] === 'L' ? 1 : -1, 0, 0).transformDirection(this.body.matrixWorld);
    const v = out.multiplyScalar(2.5 + Math.random() * 3); v.y = (id.startsWith('fendr') ? 3.5 : 2) + Math.random() * 3;
    if (dir) v.addScaledVector(dir, 3);
    const g = s.g; s.g = null; if (this.batch) this.batch.free(this.batch.parts.find(p => p.key === id));
    this.game.parts && this.game.parts.detach(g, { v, w: new THREE.Vector3((Math.random() - .5) * 5, (Math.random() - .5) * 3, (Math.random() - .5) * 5), out: id[5] === 'L' ? 1 : -1, owner: this });
  }
  // lost armour panels for the other players: 'key,x,y,z,dx,dy,dz' per panel (tank frame), ';'-separated; '' if none
  tileMask() {
    if (!this.tiles) return '';
    const f = v => Math.round(v * 100) / 100, out = [];
    for (const t of this.tiles.values()) if (t.gone && t.lp) out.push([t.key, f(t.lp.x), f(t.lp.y), f(t.lp.z), f(t.ld.x), f(t.ld.y), f(t.ld.z)].join(','));
    return out.join(';');
  }
  applyTileMask(str) {
    if (!str) return;
    const T = this.tiles || (this.tiles = new Map());
    this.root.updateMatrixWorld(true);
    for (const e of str.split(';')) {
      const [key, ...n] = e.split(','); if (!key || n.length < 6) continue;
      let t = T.get(key); if (t && t.gone) continue;
      if (!t) { t = { key, hp: 0, gone: false }; T.set(key, t); }
      const point = this.root.localToWorld(new THREE.Vector3(+n[0], +n[1], +n[2])), dir = new THREE.Vector3(+n[3], +n[4], +n[5]).transformDirection(this.root.matrixWorld);
      this.loseTile(t, point, dir, dir.clone().negate(), null);
    }
  }
  // damage visible to other players: bit0/1 = track L/R off, bits 2.. = skirt panels gone
  damageMask() {
    let m = (this.tracks.L.g ? 0 : 1) | (this.tracks.R.g ? 0 : 2);
    SKIRT_IDS.forEach((id, i) => { if (this.skirts[id].gone) m |= 4 << i; });
    return m;
  }
  // bits = wheels gone, in this.wheels order (sent separately: the damage mask is full)
  wheelMask() { let m = 0; this.wheels.forEach((w, i) => { if (w.gone) m |= 1 << i; }); return m; }
  applyWheelMask(m) {
    m = m | 0;
    this.wheels.forEach((w, i) => { if (m & (1 << i)) this.detachWheel(w, null, true); else if (w.gone && this.alive) this.restoreWheel(w); });
  }
  applyDamageMask(m) {
    m = m | 0;
    for (const [side, bit] of [['L', 1], ['R', 2]]) { if (m & bit && this.tracks[side].g) this.breakTrack(side, true); else if (!(m & bit) && !this.tracks[side].g && this.alive) this.restoreTrack(side); }
    SKIRT_IDS.forEach((id, i) => { if (m & (4 << i)) this.detachSkirt(id); });
  }
  knockOut(reason) {
    if (!this.alive || this.spare()) return;
    this.alive = false; this.knocked = true; this.knockReason = reason; this.engineOn = false;
    for (const e of this.mats) e.m.color.multiplyScalar(0.28);
    { const src = this.fire ? this.fire.src : this.burnSrc || 'engine'; if (this.fire && this.fire.fx) this.fire.fx.ttl = 0; const f = burn(this, src, 60, 1.6, true); if (this.fire) this.fire.fx = f || {}; } // (the glass bursts, the hatches stand open)
    openLid(this);
    if (!this.deathSnd) { this.deathSnd = true; this.game.audio.tankDeath && this.game.audio.tankDeath(this.root.position.clone().setY(this.y + 1.8), false); }
    this.game.onTankDestroyed && this.game.onTankDestroyed(this, reason);
  }
  // find the tank mesh the shot actually strikes (ray along the shot, starting `back` metres before the armour
  // hit) and project the decal onto it; nothing is drawn where the shot only passes through a gap
  addDecal(point, dir, size, kind, burn, back = 2) {
    const meshes = []; this.root.traverse(o => { if (o.isMesh && o.visible && !o.userData.decal && !o.material.transparent) meshes.push(o); });
    const rc = this._rc || (this._rc = new THREE.Raycaster()); rc.set(point.clone().addScaledVector(dir, -back), dir); rc.layers.enable(PartBatch.LAYER); rc.near = 0; rc.far = back + 1.5;
    this.root.updateMatrixWorld(true);
    const hit = rc.intersectObjects(meshes, false)[0]; if (!hit || !hit.face) return;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); if (n.dot(dir) > 0) n.negate();
    const m = this.game.fx.decal(hit.object, hit.point, n.lerp(dir.clone().negate(), 0.35).normalize(), size, kind, burn); if (!m) return;
    this.decals.push(m); if (this.decals.length > 60) { const o = this.decals.shift(); o.parent && o.parent.remove(o); o.geometry.dispose(); }
  }
  shake(a) { if (this.isPlayer) this.game.camShake = Math.max(this.game.camShake || 0, a); }
  damageUpdate(dt) {
    // fire
    if (this.fire) {
      this.fire.t += dt;
      if (this.autoHalon && this.fire.t > 2.2 && this.fire.src !== 'engine') { this.autoHalon = false; this.extinguish(true); }
      else if (this.fire) {
        if (!this.isPlayer && this.fire.t > 3 + (this.id % 5) && this.extinguishers > 0) this.extinguish(false);
        else if (this.fire) {
          this.modules.engine.hp = Math.max(0, this.modules.engine.hp - dt * 4);
          if (this.fire.t > 6) for (const id of ['driver', 'loader']) this.modules[id].hp = Math.max(0, this.modules[id].hp - dt * 3);
          if (this.fire.t > 22 && this.alive) this.cookOff(false);
          if (this.crewAlive() <= 1 && this.alive) this.knockOut('Terbakar');
        }
      }
    }
    // spare Halon bottle re-arms the automatic fire suppression
    if (!this.autoHalon && this.halonSpare > 0 && this.alive) { this.halonT = (this.halonT || 0) + dt; if (this.halonT > 6) { this.halonT = 0; this.halonSpare--; this.autoHalon = true; if (this.isPlayer) { this.game.onConsume && this.game.onConsume('halon'); this.game.msg('Tabung Halon cadangan terpasang', 2); } } }
    // spare MG belt
    if (this.pod && !this.pod.lent && this.mgAmmo <= 0 && this.podRes <= 0 && this.mgBelts > 0 && this.alive) { this.mgBelts--; this.podRes = 10; if (this.isPlayer && this.game.onConsume) this.game.onConsume('belt'); }
    if (!this.pod && this.mgAmmo <= 0 && this.mgBelts > 0 && this.alive) { this.mgBelts--; this.mgAmmo += 800; this.mgCd = 3; if (this.isPlayer) { this.game.onConsume && this.game.onConsume('belt'); this.game.msg('Sabuk MG baru dipasang (+800)', 2); } }
    // first-aid kit in progress
    if (this.healing > 0 && this.alive) { this.healing -= dt; if (this.healing <= 0) this.finishMed(); }
    // stationary and not shooting: the loader moves rounds from the hull rack up into the bustle (one per 5 s)
    if (this.alive && this.hullAmmo && !this.craned() && Math.abs(this.v) < 0.6 && this.modules.loader.hp > 0 && loadFactor(this) === 1 && this.modules.ammoRack.hp > 0 && this.reloadT <= 0 && this.readyCount() < RACK_READY && this.hullCount() > 0) {
      this.xferT += dt;
      if (this.xferT > 5) {
        this.xferT = 0; const H = this.hullAmmo, k = H[this.selAmmo] > 0 ? this.selAmmo : AMMO_ORDER.find(q => H[q] > 0);
        H[k]--; this.ammo[k]++;
        if (this.isPlayer && !this.xferMsg) { this.xferMsg = true; this.game.msg('Pengisi memindah peluru dari lambung ke rak bustle', 2.5); }
      }
    } else this.xferT = 0;
    crewStep(this, dt); // a fallen man's post is taken over, later a replacement comes (relief.js)
    // repair kit in progress: only while (nearly) standing still
    if (this.repairing > 0 && this.alive) {
      if (Math.abs(this.v) < 1) { this.repairing -= dt; if (this.repairing <= 0) this.finishRepair(); }
      else if (this.isPlayer && (this.repairNag = (this.repairNag || 0) - dt) <= 0) { this.repairNag = 3; this.game.msg('Perbaikan tertunda — hentikan tank', 1.5); }
    }
    // field repair of tracks when stationary
    if (this.alive) for (const k of ['trackL', 'trackR']) {
      if (this.modules[k].hp > 0) continue;
      if (Math.abs(this.v) < 0.3) { this.repairT += dt; if (this.repairT > 20) { this.modules[k].hp = 35; this.repairT = 0; this.restoreTrack(k === 'trackL' ? 'L' : 'R'); if (this.isPlayer) this.game.msg('Track diperbaiki darurat', 2.5); } }
      else this.repairT = 0;
    }
    // flying turret
    const ft = this.flyingTurret;
    if (ft && !ft.rest) {
      ft.v.y -= G * dt; ft.obj.position.addScaledVector(ft.v, dt);
      const wl = ft.w.length(); if (wl > 0) ft.obj.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(ft.w.clone().divideScalar(wl), wl * dt));
      const gy = this.game.world.groundAt(ft.obj.position.x, ft.obj.position.z, ft.obj.position.y) - 1.0;
      if (ft.obj.position.y < gy) { ft.obj.position.y = gy; if (ft.v.y < -3) { ft.v.multiplyScalar(0.3); ft.v.y = -ft.v.y * 0.3; ft.w.multiplyScalar(0.4); this.game.audio.clank(ft.obj.position, 1); } else ft.rest = true; }
    }
  }
  effects(dt, surf, depth) {
    const fx = this.game.fx; const sp = Math.abs(this.v);
    const f = this.forward;
    // dust / mud / water from both tracks
    let chance = Math.min(1, sp / 6 + this.slip) * fx.q; if (dt > 1 / 45) chance = (1 - Math.pow(1 - chance * 0.7, dt * 60)) / 0.7; // (one longer step: as much dust)
    if (sp > 1 || this.slip > 0.1) for (const side of [1, -1]) {
      if (Math.random() > chance * 0.7) continue;
      const p = this.body.localToWorld(new THREE.Vector3(side * this.M.trackX, 0.2, (this.v >= 0 ? -3.7 : 3.7)));
      if (depth > 0.1) { fx.splash(p, 2, Math.min(1.5, sp / 5)); }
      else if (surf === SURF[3]) { fx.smoke.emit(p.x, p.y, p.z, -f.x * sp * 0.4 + (Math.random() - .5) * 2, 2 + Math.random() * 3, -f.z * sp * 0.4 + (Math.random() - .5) * 2, 0.35, 0.25, 0.2, 0.14, 1, 0.8, 0, 0.3, 9.8); fx.dust(p, surf.dust, 1, 1.5, 0.6, 1); }
      else if (surf !== SURF[1] || this.slip > 0.2) fx.dust(p, surf.dust, 1, surf === SURF[2] ? 3.5 : 2.4, 1.5, 1.6);
    }
    if (depth > 0.3 && sp > 2 && Math.random() < 0.4) fx.splash(this.body.localToWorld(new THREE.Vector3(0, 0.5, 4.1)), 3, 1.2);
    this.exhaustSmoke(dt, fx);
  }
  // smoke out of the mouth of every exhaust pipe, along the pipe. How much and what colour follows the engine: a diesel
  // two engines (Strv 103): the small diesel while the player aims through the sight, or a crew of the computer or another player stands or creeps; else the turbine
  onAux() {
    if (!this.M.eng || !this.M.eng.aux) return false; if (this.isPlayer) return this.aux = this.game.view === 'gunner';
    const v = Math.abs(this.v), hard = !this.puppet && Math.abs(this.input.throttle || 0) > 0.6; return this.aux = !hard && v < (this.aux === false ? 2.5 : 4);
  }
  // coughs dark smoke when the throttle opens, a petrol engine leaves a thin blue-grey haze, a turbine hot, almost clear gas
  exhaustSmoke(dt, fx) {
    const load = this.engineOn ? Math.min(1, this.gp || 0) : 0, was = this._exL ?? load; this._exL = was + (load - was) * Math.min(1, dt * 1.6);
    this._puff = Math.max(0, (this._puff || 0) - dt * 0.9); if (load - was > 0.12) this._puff = Math.min(1, Math.max(this._puff, (load - was) * 1.5)); // throttle opened
    if (!this.engineOn) return;
    const c = this.game.camera && this.game.camera.position, far = c ? Math.hypot(c.x - this.pos.x, c.z - this.pos.z) : 0; if (far > 260) return;
    const type = this.M.eng ? (this.onAux() ? this.M.eng.aux : this.M.eng).type : 'turbine', X = this.M.exhausts && this.M.exhausts.length ? this.M.exhausts : EXH_M1, rpm = Math.min(1, this.rpm);
    this.exT = (this.exT || 0) + dt * (type === 'turbine' ? 10 + 14 * load : 7 + 15 * rpm + 12 * this._puff) * fx.q * (far > 90 ? 0.4 : far > 35 ? 1 : 2);
    if (this.exT < 1) return; const n = Math.min(4, Math.floor(this.exT)); this.exT -= n; this.body.updateWorldMatrix(true, false);
    for (let i = 0; i < n; i++) { const o = X[this._exI = ((this._exI || 0) + 1) % X.length], p = this.body.localToWorld(_xp.copy(o.p)), d = _xd.copy(o.d).transformDirection(this.body.matrixWorld);
      fx.exhaust(p, d, { type, load, rpm, puff: this._puff, r: o.r, vx: this.forward.x * this.v, vz: this.forward.z * this.v }); }
  }
  serialize() { // compact state snapshot for networking / replays
    return { id: this.id, x: +this.pos.x.toFixed(2), z: +this.pos.z.toFixed(2), y: +this.y.toFixed(2), yaw: +this.yaw.toFixed(3), ty: +this.turretYaw.toFixed(3), ge: +this.gunElev.toFixed(3), v: +this.v.toFixed(2), alive: this.alive, m: Object.fromEntries(Object.values(this.modules).map(m => [m.id, Math.round(m.hp)])) };
  }
  // the road wheels and side panels drawn together (partbatch.js): for tanks in the field, the first time one is on screen
  makeBatch(model) {
    this.batched = true; const P = model.parts, ok = k => P[k] && !P[k].tyre && P[k].geos.every(q => !q.plain && !q.mat.transparent && !Array.isArray(q.mat)), L = [];
    for (const wh of this.wheels) if (!wh.gone && ok(wh.key)) L.push({ key: wh.key, holder: wh.pivot, wh });
    for (const id of SKIRT_IDS) { const s = this.skirts[id]; if (s.g && !s.gone && ok(id)) L.push({ key: id, holder: s.g, wh: null }); }
    if (L.length < 3 || L.length > PartBatch.MAX || this.decals.length) return;
    const pt = m => camoShader(m, this.camoU, null, null, 0), plain = !this.isPlayer && !CFG.gfx.wheels; // (only the player's own wheels are drawn in full)
    if (this.sp) { const B = this.sp.ch.map(c => new PartBatch(this, model, L.filter(p => p.wh && chassisOf(this, p.wh.rest.z) === c), pt, c.g, plain)); this.batch = { parts: B.flatMap(b => b.parts), update() { for (const b of B) b.update(); }, free(p) { for (const b of B) if (b.parts.includes(p)) b.free(p); }, dispose() { for (const b of B) b.dispose(); } }; }
    else this.batch = new PartBatch(this, model, L, pt, undefined, plain); this.batch.update();
  }
  dispose() { for (const s in this.tracks) { const g = this.tracks[s].g; if (g) g.traverse(o => { if (o.isMesh && o.material.map) o.material.map.dispose(); }); } // (each belt scrolls its own copy of the picture)
    this.game.scene.remove(this.root); if (this.crewV) this.crewV.dispose(); if (this.batch) this.batch.dispose(); if (this.flyingTurret) this.game.scene.remove(this.flyingTurret.obj); }
}
export function wrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
export { MODULES, PLATES, SKIRT_SEG, REPAIR_TIME };
const MODULE_DEF = Object.fromEntries(MODULES.map(m => [m.id, m]));
const CREW_PL = {}, crewPlate = (id, name) => CREW_PL[id] || (CREW_PL[id] = { id: 'man_' + id, part: 'hull', type: 'crew', module: id, zone: name, t: { f: 0, b: 0, s: 0, u: 0, d: 0 } });
