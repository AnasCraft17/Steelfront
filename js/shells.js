// Kinds of rounds. A gun keeps its four groups (kinetic, shaped charge, high explosive, smoke; AMMO in tank.js); for every group the
// player picks one of the kinds its gun can fire. A kind is the group's standard round with other numbers: the merged entry looks
// just like one of AMMO, so flight, armour and hit camera work with it unchanged.
import { gunOf } from './design.js';
// v: muzzle velocity, pen: penetration, fall: lost per metre on top of the drag, flat: does not care about the slope, ric: degrees
// added to the ricochet angles, spall / cone: fragments inside, blast / bpow: near miss and harm to buildings, era: what reactive
// bricks still do to it, fire: chance of setting a pierced tank alight, rl: loading time, reach: how far it harms tracks and skirts
const rifled = g => !(g.v[0] > 1300 && g.cal >= 90), auto = g => g.cal <= 40, field = g => !!g.howitzer, mid = (g, a, b) => g.cal >= a && g.cal <= b;
export const KINDS = {
  APFSDS: {
    ap: { s: 'AP', n: 'AP (baja padat)', d: 'Tembus sedikit lebih rendah, tetapi lebih jarang memantul dan pecahannya banyak.', ok: g => rifled(g) && !auto(g) && !field(g), pen: 0.93, ric: 4, spall: 1.3 },
    aphe: { s: 'APHE', n: 'APHE (isi peledak)', d: 'Meledak di dalam tank: sangat merusak bila tembus, tetapi daya tembusnya lebih rendah.', ok: g => rifled(g) && mid(g, 45, 160) && !field(g), pen: 0.86, ric: -2, spall: 2, cone: 1.9 },
    apcr: { s: 'APCR', n: 'APCR / HVAP (inti tungsten)', d: 'Sangat cepat dan tembus dari dekat. Melemah di jarak jauh, mudah memantul, pecahannya sedikit.', ok: g => rifled(g) && mid(g, 25, 100), v: 1.2, pen: 1.4, fall: 2.4e-4, ric: -7, spall: 0.55 },
    apds: { s: 'APDS', n: 'APDS (sabot lepas)', d: 'Inti kecil dan cepat, tembusnya tinggi sampai jauh, pecahannya sedikit.', ok: g => rifled(g) && mid(g, 57, 130) && !field(g) && g.v[0] >= 750, v: 1.28, pen: 1.5, fall: 8e-5, ric: -5, spall: 0.45 },
    api: { s: 'API', n: 'API (pembakar)', d: 'Tembus sedikit lebih rendah, tetapi bisa membakar mesin dan bahan bakar.', ok: g => auto(g) && g.cal >= 15, pen: 0.9, fire: 0.06 },
    du: { s: 'DU', n: 'APFSDS uranium', d: 'Tembus lebih tinggi dan bisa menyulut api di dalam. Diisi sedikit lebih lama.', ok: g => !rifled(g), v: 0.98, pen: 1.07, spall: 1.25, fire: 0.3, rl: 1.1 },
    rod: { s: 'APFSDS+', n: 'APFSDS batang panjang', d: 'Menembus bata reaktif dengan baik. Lebih lambat dan diisi lebih lama.', ok: g => !rifled(g), v: 0.94, pen: 1.1, era: 0.45, spall: 0.85, rl: 1.15 },
  },
  HEAT: {
    tandem: { s: 'HEAT-T', n: 'HEAT tandem (dua muatan)', d: 'Muatan depan membuka bata reaktif, muatan kedua menembus. Lebih lambat dan diisi lebih lama.', ok: g => !field(g) && g.cal >= 90 && g.era !== 'ww2', v: 0.93, pen: 0.95, era: 0.15, rl: 1.15 },
    mp: { s: 'HEAT-MP', n: 'HEAT serbaguna (pecahan)', d: 'Tembus lebih rendah, ledakan luarnya jauh lebih besar.', ok: g => !field(g) && g.cal >= 75, pen: 0.75, spall: 1.3, blast: 1.6, bpow: 1.7, reach: 1.6 },
  },
  HE: {
    hesh: { s: 'HESH', n: 'HESH (peledak lumat)', d: 'Menempel lalu merontokkan pecahan dari sisi dalam baja, tidak peduli kemiringan. Skirt dan pelat renggang menahannya.', ok: g => !field(g) && mid(g, 75, 183) && rifled(g) && g.v[2] < 1000, v: 0.95, mm: 1.25, flat: 1, spall: 1.2, bpow: 1.2 },
    delay: { s: 'HE-D', n: 'HE sumbu tunda', d: 'Masuk dulu baru meledak: bagus untuk bangunan dan baja tipis, lemah terhadap yang di sekitarnya.', ok: g => g.cal >= 57, pen: 1.5, blast: 0.75, bpow: 1.9, reach: 0.6 },
    air: { s: 'HE-VT', n: 'HE ledak udara', d: 'Meledak di udara dekat sasaran: merusak track, skirt, dan alat luar di area luas. Tidak menembus baja.', ok: g => g.cal >= 75, pen: 0.15, blast: 1.35, bpow: 0.6, reach: 1.45, prox: 1 },
    can: { s: 'CAN', n: 'Kanister (bola baja)', d: 'Seperti senapan gentel raksasa: puluhan bola baja untuk kru terbuka dan kendaraan ringan sampai 300 m.', ok: g => !field(g) && mid(g, 37, 125), v: 1, balls: 1 },
  },
  SMOKE: {
    wp: { s: 'WP', n: 'Fosfor putih', d: 'Asapnya langsung pekat tetapi cepat hilang, dan membakar kendaraan yang sangat dekat.', ok: g => g.cal >= 57, wp: 1 },
  },
};
const STD = { HEAT: ['HEAT', 'HEAT (muatan berbentuk)'], HE: ['HE', 'HE (ledak tinggi)'], SMOKE: ['Asap', 'Asap (penghalang pandang)'] };
// the ordinary round of a group in this gun: [short name, full name]
export function stdName(type, g) { if (type !== 'APFSDS') return type === 'HEAT' && !rifled(g) ? ['HEAT-FS', 'HEAT-FS (bersirip)'] : STD[type]; return !rifled(g) ? ['APFSDS', 'APFSDS (panah tungsten)'] : auto(g) ? ['AP', 'AP (penembus)'] : ['APCBC', 'APCBC (bertudung)']; }
export const gunIdOf = M => { const D = M && M.design; return (D && ((D.bp && D.bp.gun && D.bp.gun.id) || (D.d && D.d.gun && (D.d.gun.id || D.d.gun)))) || 'rh120'; };
// the kinds a vehicle may choose from, the standard one first (id ''); one alone = no choice
export function kindsFor(M, type) {
  const g = M && gunOf(gunIdOf(M)), L = [{ id: '', s: '', n: '', d: '' }]; if (!g || !KINDS[type]) return L; const q = stdName(type, g); L[0].s = q[0]; L[0].n = q[1]; L[0].d = 'Peluru standar meriam ini.';
  if (M.noGun || M.mgun || M.mis || M.rocket || g.rocket || g.rk || g.mg || g.cal >= 280 || g.mis) return L;
  for (const [id, k] of Object.entries(KINDS[type])) if (k.ok(g)) L.push({ id, ...k }); return L;
}
// a stored choice, only if this gun really has it
export const validKind = (M, type, id) => id && kindsFor(M, type).some(k => k.id === id) ? id : '';
export const chosen = (M, saved) => { const s = (saved && saved[gunIdOf(M)]) || {}, o = {}; for (const k of Object.keys(KINDS)) o[k] = validKind(M, k, s[k]); return o; };
export const kindOf = (type, id) => (id && KINDS[type] && KINDS[type][String(id).split(':')[0]]) || null;
const MADE = new Map();
// AMMO's entry for this kind. cal: the calibre (mm), for a squash head's effect
export function roundA(base, type, id, cal = 105, hePen = 1) {
  const k = kindOf(type, id), A = base[type]; if (!k) return A; const key = type + '.' + String(id).split(':')[0] + '.' + cal + '.' + hePen.toFixed(3); if (MADE.has(key)) return MADE.get(key);
  const m = (a, b) => a * (b === undefined ? 1 : b), R = { ...A, name: k.s, full: k.n, kindId: key, pen: k.mm ? () => k.mm * cal / hePen : (d, v) => (v === undefined ? A.pen(d) : A.pen(d, v)) * (k.pen || 1) * Math.exp(-(k.fall || 0) * d), spall: Math.round(m(A.spall, k.spall)), cone: Math.min(1.2, m(A.cone, k.cone)), blast: m(A.blast, k.blast), bpow: m(A.bpow, k.bpow), era: k.era === undefined ? 1 : k.era, flat: !!k.flat, fire: k.fire || 0, reach: k.reach || 1, prox: !!k.prox, wp: !!k.wp };
  if (k.ric) { R.ricT = A.ricT.map(a => Math.min(88, a + k.ric)); R.ric = A.ric + k.ric; } MADE.set(key, R); return R;
}
// of a shell in flight (or one reported over the network: type, sh, cal)
export const ammoOf = (base, p) => p.sh ? roundA(base, p.type, p.sh, p.cal, p.type === 'HE' ? p.penMul || 1 : 1) : base[p.type];
