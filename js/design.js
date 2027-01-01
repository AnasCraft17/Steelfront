// Custom tank designer (sandbox), in the spirit of Sprocket: choose a real tank gun and tune its barrel (length in
// calibres, bore evacuator, thermal sleeve, muzzle brake, muzzle reference sensor), pick or shape the turret
// (the original M1 turret, a welded box, a wedge-armoured turret or a cast dome, with its size and slopes), and set
// the armour thickness of turret and hull. The design changes the model (procedural turret / mantlet / barrel),
// the armour plates the shells are traced against, and the gun's ballistics, the tank's weight (mobility), the
// reload time, recoil and turret traverse.
//
// Gun data (barrel length, calibre, muzzle velocity, mass) from public references: Rheinmetall Rh-120 (L/44
// 5.28 m, L/55 +1.3 m, 1,650-1,750 m/s APFSDS), 2A46M (6.0 m, L/48, 1,715-1,800 m/s), Royal Ordnance L7 (L/52,
// bore evacuator about halfway), Rheinmetall 130 mm (6.6 m, L/51). Values not published are estimates (marked).
import * as THREE from 'three';
import { RHEIN_TILT, rheinRocket } from './rhein.js';
import { SCUD_AT, SCUD_TILT, scudRocket } from './pack-scud.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const S = 0.92; // model units -> metres (as tank.js)
const U = m => m / S; // metres -> model units

// cal mm, L calibres (nominal), v: APFSDS / HEAT / HE muzzle velocity at the nominal length (m/s); keP: APFSDS
// penetration relative to the game's 120 mm M829A2 at the same velocity; heatP / heP: HEAT penetration and HE
// blast relative to 120 mm; mass: gun with breech and mount (t); reload: seconds with a human loader
// the Katyusha family's rockets. geo: motor radius, warhead radius, motor length, whole length, fin tip radius (m); kg: one rocket;
// sig: scatter (speed, bearing; one sigma); ripple: seconds between two; vmax: fastest entry of the map-scaled speed table, in
// proportion to the root of the real range (8.5 / 7.9 / 5 / 5.5 / 4.3 km); boom: its effect (BOOM in tank.js); kick: nudge on the lorry
const RK = {
  m13: { lay: 'rail', geo: [0.056, 0.066, 0.86, 1.43, 0.15], kg: 42.5, sig: { v: 0.012, az: 0.011 }, ripple: 0.42, vmax: 206, boom: 'm13', kick: 1, fx: 1 },
  m13uk: { lay: 'rail', geo: [0.056, 0.066, 0.86, 1.43, 0.15], kg: 42.5, sig: { v: 0.006, az: 0.0045 }, ripple: 0.42, vmax: 186, boom: 'm13', kick: 1, fx: 1, band: [0.5, 0.42, 0.06] },
  m20: { lay: 'rail', geo: [0.058, 0.068, 0.95, 2.09, 0.16], kg: 57.6, sig: { v: 0.013, az: 0.013 }, ripple: 0.5, vmax: 148, boom: 'm20', kick: 1.3, fx: 1.2, band: [0.35, 0.05, 0.03] },
  m8: { lay: 'twin', geo: [0.036, 0.041, 0.42, 0.714, 0.095], kg: 8, sig: { v: 0.017, az: 0.017 }, ripple: 0.17, vmax: 166, boom: 'm8', kick: 0.3, fx: 0.6 },
  m8us: { lay: 'tube', geo: [0.05, 0.057, 0.5, 0.84, 0.075], kg: 17.5, sig: { v: 0.016, az: 0.016 }, ripple: 0.2, vmax: 150, boom: 'm8', kick: 0.3, fx: 0.7 },
  m31: { lay: 'cell', geo: [0.109, 0.15, 0.95, 1.76, 0.165], kg: 92.4, sig: { v: 0.014, az: 0.014 }, ripple: 0.6, vmax: 148, boom: 'm31', kick: 2, fx: 1.9 },
};
export const GUNS = {
  l7: { name: '105 mm L7 (beralur)', short: 'L7 105', cal: 105, L: 52, Lmin: 40, Lmax: 62, v: [1475, 1173, 732], keP: 0.64, heatP: 0.7, heP: 0.7, mass: 2.6, reload: 5.0, evac: 'eccentric', evacPos: 0.5, sleeve: true, mrs: false, note: 'Meriam beralur L/52 (5,5 m) seperti di Leopard 1, M60, Centurion. Bore evacuator eksentrik di tengah laras.' },
  ck3105: { name: '105 mm Cockerill 3105 (L/51)', short: 'CT 105', cal: 105, L: 51, Lmin: 44, Lmax: 58, v: [1500, 1173, 732], keP: 0.68, heatP: 0.72, heP: 0.72, mass: 2.0, reload: 6.0, auto: 7, evac: 'concentric', evacPos: 0.55, sleeve: false, mrs: false, elev: [-10, 42], note: 'Meriam tank Harimau dengan pengisi otomatis di belakang turret. Bisa mendongak sampai 42 derajat.' },
  rh120: { name: '120 mm Rh-120 L/44', short: 'Rh-120', cal: 120, L: 44, Lmin: 38, Lmax: 60, v: [1650, 1140, 900], keP: 1, heatP: 1, heP: 1, mass: 3.3, reload: 6.0, evac: 'concentric', evacPos: 0.4, sleeve: true, mrs: true, note: 'Smoothbore L/44 (5,28 m) seperti M256 di M1A1/M1A2 dan Leopard 2A4.' },
  rh120l55: { base: 'rh120', name: '120 mm Rh-120 L/55', short: 'L/55', L: 55, note: 'Laras L/55 (6,6 m, +1,3 m): peluru lebih cepat (~1.750 m/s), seperti Leopard 2A6. Laras lebih berat & mudah menyentuh tanah.' },
  a46: { name: '125 mm 2A46M (L/48)', short: '2A46M', cal: 125, L: 48, Lmin: 40, Lmax: 58, v: [1715, 905, 760], keP: 0.9, heatP: 1.2, heP: 1.25, mass: 2.4, reload: 7.2, evac: 'concentric', evacPos: 0.66, sleeve: true, mrs: false, note: 'Smoothbore 125 mm (6,0 m) seperti T-72/T-90. Peluru dua bagian: isi ulang manual lebih lama.' },
  // WWII-era and early Cold War guns (full-calibre AP rounds: 'ap' = penetration in mm RHA at the muzzle, flat plate;
  // v = AP / HEAT / HE velocities; heatP / heP relative to the game's 120 mm rounds). From the guns' published data
  // (barrel length, AP muzzle velocity); the penetration figures are typical 100 m values for the standard AP shot.
  m6_37: { name: '37 mm M6 (L/53)', short: 'M6 37', cal: 37, L: 53, Lmin: 40, Lmax: 60, v: [884, 600, 790], ap: 61, heatP: 0.08, heP: 0.12, mass: 0.09, reload: 2.0, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam ringan 37 mm (M3 Stuart, half-track). APC M51: 884 m/s.' },
  m3_75: { name: '75 mm M3 (L/40)', short: 'M3 75', cal: 75, L: 40, Lmin: 31, Lmax: 50, v: [619, 450, 463], ap: 90, heatP: 0.16, heP: 0.42, mass: 0.41, reload: 4.0, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam medium 75 mm (M4 Sherman awal). APC M61: 619 m/s.' },
  kwk39: { name: '50 mm KwK 39/1 (L/60)', short: 'KwK 39', cal: 50, L: 60, Lmin: 50, Lmax: 65, v: [835, 600, 550], ap: 96, heatP: 0.1, heP: 0.2, mass: 0.3, reload: 3, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam cepat 50 mm Puma. Pzgr. 39: 835 m/s.' },
  kwk37: { name: '75 mm KwK 37 (L/24)', short: 'KwK 37', cal: 75, L: 24, Lmin: 20, Lmax: 30, v: [385, 450, 420], ap: 54, heatP: 0.2, heP: 0.42, mass: 0.35, reload: 3.8, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam pendek pendukung infanteri (Panzer III N, Panzer IV awal): peluru HE dan HEAT.' },
  pak39: { name: '75 mm PaK 39 (L/48)', short: 'PaK 39', cal: 75, L: 48, Lmin: 43, Lmax: 55, v: [750, 450, 550], ap: 135, heatP: 0.16, heP: 0.42, mass: 0.68, reload: 5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam Hetzer, tanpa rem moncong. Pzgr. 39: 750 m/s.' },
  qf75: { name: '75 mm QF Mk V (L/36,5)', short: 'QF 75', cal: 75, L: 36.5, Lmin: 31, Lmax: 42, v: [619, 450, 463], ap: 90, heatP: 0.16, heP: 0.42, mass: 0.4, reload: 4.2, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam Cromwell dan Churchill akhir, memakai amunisi Amerika 75 mm.' },
  m7_76: { name: '76 mm M7 (L/50)', short: 'M7 3 in', cal: 76.2, L: 50, Lmin: 45, Lmax: 56, v: [792, 450, 853], ap: 125, heatP: 0.16, heP: 0.4, mass: 0.85, reload: 5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam 3 inci M6 dan M10. APC M62: 792 m/s.' },
  d10s: { name: '100 mm D-10S (L/53,5)', short: 'D-10S', cal: 100, L: 53.5, Lmin: 48, Lmax: 58, v: [895, 900, 900], ap: 200, heatP: 0.55, heP: 0.8, mass: 1.9, reload: 8, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam SU-100. BR-412: 895 m/s.' },
  lefh18: { name: '105 mm leFH 18 (L/28)', short: 'leFH 18', cal: 105, L: 28, Lmin: 24, Lmax: 32, v: [470, 450, 470], ap: 60, heatP: 0.4, heP: 0.85, mass: 0.9, reload: 8, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Howitzer ringan 105 mm: peluru HE 14,8 kg.' },
  kwk105l70: { name: '105 mm KwK L/70', short: 'KwK L/70', cal: 105, L: 70, Lmin: 60, Lmax: 74, v: [1005, 600, 900], ap: 262, heatP: 0.4, heP: 0.85, mass: 3.2, reload: 12, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam 105 mm Löwe (rancangan di atas kertas), laras 7,35 m dengan rem moncong berlubang: sekitar 1.000 m/s.' },
  t5e1: { name: '105 mm T5E1 (L/65)', short: 'T5E1', cal: 105, L: 65, Lmin: 60, Lmax: 68, v: [914, 700, 760], ap: 235, heatP: 0.4, heP: 0.95, mass: 3.1, reload: 12, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam T28/T95, isian terpisah: APCBC 17,7 kg, 914 m/s. Gerak mendatar hanya sekitar 10 derajat ke tiap sisi.' },
  pak44: { name: '128 mm PaK 44 (L/55)', short: 'PaK 44', cal: 128, L: 55, Lmin: 50, Lmax: 60, v: [930, 700, 750], ap: 270, heatP: 0.5, heP: 1.45, mass: 4.2, reload: 16, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam Jagdtiger dan Maus, isian terpisah. Pzgr. 43: 930 m/s.' },
  k40_128: { name: '128 mm K 40 (L/61)', short: 'K 40', cal: 128, L: 61, Lmin: 55, Lmax: 66, v: [880, 700, 880], ap: 255, heatP: 0.5, heP: 1.4, mass: 4.4, reload: 16, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam Sturer Emil, turunan meriam antipesawat 128 mm.' },
  sig33: { name: '150 mm sIG 33 (L/11)', short: 'sIG 33', cal: 150, L: 11.4, Lmin: 10, Lmax: 15, v: [240, 280, 240], ap: 60, heatP: 0.6, heP: 1.9, mass: 1.15, reload: 15, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam infanteri berat 15 cm di Grille: peluru HE 38 kg, laras pendek, lintasan melengkung.' },
  stuh43: { name: '150 mm StuH 43 (L/12)', short: 'StuH 43', cal: 150, L: 12, Lmin: 10, Lmax: 15, v: [240, 280, 240], ap: 60, heatP: 0.6, heP: 1.9, mass: 1.1, reload: 14, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Howitzer serbu Brummbär: peluru HE 38 kg.' },
  rw61: { name: '380 mm RW 61 (L/5,4)', short: 'RW 61', cal: 380, L: 5.4, Lmin: 5.4, Lmax: 5.4, v: [250, 250, 250], ap: 280, heatP: 1.6, heP: 5.2, hePen: 8, mass: 3.6, reload: 28, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Mortir roket Sturmtiger: roket 345 kg. Ledakan sangat besar, isi ulang sangat lama.' },
  kwk40: { name: '75 mm KwK 40 (L/48)', short: 'KwK 40', cal: 75, L: 48, Lmin: 43, Lmax: 70, v: [750, 450, 550], ap: 135, heatP: 0.16, heP: 0.42, mass: 0.7, reload: 4.5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Laras 3,6 m (L/48), APCBC Pzgr. 39: 750 m/s (Panzer IV akhir).' },
  m4_105: { name: '105 mm M4 (howitzer L/24,5)', short: 'M4 105', cal: 105, L: 24.5, Lmin: 20, Lmax: 30, v: [472, 381, 472], ap: 60, heatP: 0.4, heP: 0.85, mass: 0.75, reload: 7, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Howitzer 105 mm di turret Sherman (M4A3 105): HE berat untuk membantu infanteri, HEAT M67 untuk tank.' },
  m1_76: { name: '76 mm M1 (L/52)', short: 'M1 76', cal: 76.2, L: 52, Lmin: 45, Lmax: 60, v: [792, 450, 820], ap: 125, heatP: 0.16, heP: 0.4, mass: 0.55, reload: 4.5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'APC M62: 792 m/s (Sherman 76).' },
  l11: { name: '76,2 mm L-11 (L/30,5)', short: 'L-11', cal: 76.2, L: 30.5, Lmin: 26, Lmax: 41, v: [612, 355, 635], ap: 82, heatP: 0.17, heP: 0.42, mass: 0.36, reload: 4.4, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Laras pendek L/30,5, BR-350A: 612 m/s (T-34 model 1940).' },
  f34: { name: '76,2 mm F-34 (L/41,5)', short: 'F-34', cal: 76.2, L: 41.5, Lmin: 30, Lmax: 50, v: [655, 355, 680], ap: 92, heatP: 0.17, heP: 0.42, mass: 0.46, reload: 4.6, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'BR-350: 655 m/s (T-34/76).' },
  m10t: { name: '152 mm M-10T (L/24)', short: 'M-10T', cal: 152.4, L: 24, Lmin: 20, Lmax: 30, v: [436, 436, 508], ap: 105, heatP: 0.25, heP: 2.1, mass: 1.6, reload: 16, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Howitzer 152 mm (KV-2). Peluru 40-52 kg dengan isian terpisah: ledakan besar, isi ulang sangat lambat.' },
  zis53: { name: '85 mm ZiS-S-53 (L/54,6)', short: 'ZiS-S-53', cal: 85, L: 54.6, Lmin: 48, Lmax: 60, v: [792, 450, 793], ap: 140, heatP: 0.2, heP: 0.55, mass: 1.15, reload: 6.0, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'BR-365: 792 m/s (T-34-85).' },
  kwk36: { name: '88 mm KwK 36 (L/56)', short: 'KwK 36', cal: 88, L: 56, Lmin: 50, Lmax: 71, v: [773, 600, 820], ap: 160, heatP: 0.25, heP: 0.6, mass: 1.31, reload: 6.5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Laras 4,93 m (L/56), Pzgr. 39: 773 m/s (Tiger I).' },
  kwk43: { name: '88 mm KwK 43 (L/71)', short: 'KwK 43', cal: 88, L: 71, Lmin: 60, Lmax: 75, v: [1000, 600, 750], ap: 230, heatP: 0.25, heP: 0.6, mass: 1.6, reload: 7.0, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Laras 6,3 m (L/71), Pzgr. 39/43: 1.000 m/s (Tiger II).' },
  c90_53: { name: '90 mm Ansaldo 90/53 (L/53)', short: '90/53', cal: 90, L: 53, Lmin: 48, Lmax: 60, v: [773, 600, 850], ap: 143, heatP: 0.3, heP: 0.65, mass: 1.1, reload: 7.0, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam antipesawat Italia 90 mm yang dipasang sebagai penghancur tank di Semovente 90/53.' },
  m3_90: { name: '90 mm M3 (L/53)', short: 'M3 90', cal: 90, L: 53, Lmin: 48, Lmax: 60, v: [853, 600, 823], ap: 160, heatP: 0.3, heP: 0.65, mass: 1.0, reload: 6.0, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'APC M82: 853 m/s (M26 Pershing).' },
  d10t: { name: '100 mm D-10T (L/53,5)', short: 'D-10T', cal: 100, L: 53.5, Lmin: 48, Lmax: 60, v: [895, 900, 900], ap: 200, heatP: 0.55, heP: 0.8, mass: 1.95, reload: 7.0, evac: 'eccentric', evacPos: 0.85, sleeve: false, mrs: false, era: 'cold', note: 'BR-412: 895 m/s (T-54/55; ekstraktor asap di ujung laras).' },
  u5ts: { name: '115 mm U-5TS (L/55)', short: 'U-5TS', cal: 115, L: 55, Lmin: 46, Lmax: 60, v: [1615, 950, 905], ap: 290, heatP: 0.65, heP: 0.95, mass: 2.35, reload: 8.0, evac: 'concentric', evacPos: 0.74, sleeve: false, mrs: false, era: 'cold', note: 'Meriam smoothbore 115 mm T-62, yang pertama menembakkan APFSDS secara massal: 1.615 m/s.' },
  m65: { name: '130 mm M-65 (L/60)', short: 'M-65', cal: 130, L: 60, Lmin: 50, Lmax: 64, v: [1000, 900, 1000], ap: 290, heatP: 0.5, heP: 1.45, mass: 3.6, reload: 9.5, evac: 'auto', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', note: 'BR-482: 1.000 m/s, isian terpisah dengan alat pengisi (Object 279).' },
  d25t: { name: '122 mm D-25T (L/43)', short: 'D-25T', cal: 122, L: 43, Lmin: 38, Lmax: 50, v: [800, 600, 800], ap: 200, heatP: 0.4, heP: 1.35, mass: 2.4, reload: 12.0, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'BR-471: 800 m/s, isian terpisah (IS-2): isi ulang lambat.' },
  // the biggest anti-tank gun ever put on a tank (FV4005 / FV215, early 1950s). It really fired only HESH; the other rounds are the game's estimate
  l4_183: { name: '183 mm L4 (FV4005)', short: 'L4 183', cal: 183, L: 30, Lmin: 26, Lmax: 36, v: [716, 716, 716], ap: 260, heatP: 1.1, heP: 3.1, mass: 3.9, reload: 18, auto: 10, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', note: 'Meriam raksasa FV4005: peluru HE 72,5 kg. Di dudukan terbuka dengan autoloader, pelurunya diambil dari drum berputar.' },
  // a howitzer: separate propellant charges for high-angle indirect fire (Ballistics.indirect). 827 m/s is the 155 mm
  // L/52's muzzle velocity with the heaviest charge; mass is the tipping part, blast relative to the 120 mm HE an estimate
  how155: { name: '155 mm L/52 (howitzer)', short: '155 mm', cal: 155, L: 52, Lmin: 39, Lmax: 52, v: [827, 700, 827], ap: 120, heatP: 1, heP: 2.2, mass: 3.5, reload: 9.0, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, note: 'Meriam artileri 155 mm laras 8 m (CAESAR, Archer, PzH 2000). Hanya HE dan asap; bisa menembak tidak langsung dengan lintasan tinggi.' },
  // the big self-propelled guns: each stands on its own open mount (mnt: spgMount in spg.js), with a spade let down for firing. lim = traverse
  // to either side (degrees), elev = elevation limits, boom = its shell's effect (BOOM in tank.js). The Koksan's figures are outside estimates
  koksan170: { name: '170 mm Koksan (L/58)', short: '170 mm', cal: 170, L: 58, Lmin: 48, Lmax: 60, v: [900, 700, 900], ap: 140, heatP: 1, heP: 2.5, mass: 6.0, reload: 17, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'cold', mnt: 'koksan', lim: 30, elev: [0, 60], boom: 'h170', note: 'Meriam jarak jauh M-1978 Korea Utara. Angkanya perkiraan: data resminya tidak pernah diterbitkan. Arah samping terbatas ±30°.' },
  a44_203: { name: '203 mm 2A44 (L/55)', short: '203 mm', cal: 203, L: 55.3, Lmin: 46, Lmax: 56, v: [960, 700, 960], ap: 160, heatP: 1, heP: 3.3, mass: 9.5, reload: 20, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'cold', mnt: 'malka', lim: 30, elev: [0, 60], boom: 'h203', note: 'Meriam 2S7M Malka: peluru HE 110 kg, diangkat dengan derek. Ledakan sangat besar, isi ulang lama. Arah samping terbatas ±30°.' },
  m113_175: { name: '175 mm M113 (L/60)', short: '175 mm', cal: 175, L: 60, Lmin: 48, Lmax: 60, v: [914, 700, 914], ap: 140, heatP: 1, heP: 2.6, mass: 6.2, reload: 16, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'cold', mnt: 'm107', lim: 30, elev: [-2, 65], boom: 'h175', note: 'Meriam M107 Amerika: laras 10,5 m tanpa rem moncong, peluru HE 67 kg. Arah samping terbatas ±30°.' },
  // the Karl-Gerät's 60 cm mortar: a 2.2 t shell at 220 m/s (real: one round in ten minutes, ±4 degrees); and the 88 mm Flak 18 on its pedestal
  karl60: { name: '600 mm Karl-Gerät 040 (L/8,4)', short: '600 mm', cal: 600, L: 8.4, Lmin: 8.4, Lmax: 8.4, v: [260, 260, 260], ap: 250, heatP: 1, heP: 8, mass: 28, reload: 32, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'ww2', mnt: 'karl', lim: 10, elev: [0, 70], boom: 'h600', note: 'Mortir raksasa Karl-Gerät: peluru 2,2 ton. Ledakan terbesar di game, isi ulang sangat lama (aslinya sekitar 10 menit), lintasan sangat tinggi. Arah samping hanya ±10° (aslinya ±4°).' },
  k81_128: { name: '128 mm K 81 (L/55)', short: 'K 81', cal: 128, L: 55, Lmin: 50, Lmax: 60, v: [935, 700, 880], ap: 268, heatP: 0.5, heP: 1.45, mass: 4.4, reload: 14, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', mnt: 'flak', lim: 180, elev: [-5, 28], note: 'Meriam 12,8 cm K 81 di dudukan putar Waffenträger, dengan rem moncong berlubang. Berputar penuh, tetapi krunya hanya terlindung perisai miring.' },
  ob149_40: { name: '149 mm Mod. 35 (L/40)', short: '149/40', cal: 149, L: 40, Lmin: 36, Lmax: 44, v: [800, 700, 800], ap: 120, heatP: 1, heP: 2.1, mass: 6.0, reload: 15, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'ww2', mnt: 'flak', lim: 15, elev: [0, 40], boom: 'h170', note: 'Meriam jarak jauh 149/40 Italia: peluru HE 46 kg. Hanya HE dan asap. Arah samping terbatas ±15°, putar badannya untuk membidik.' },
  flak18: { name: '88 mm Flak 18 (L/56)', short: 'Flak 18', cal: 88, L: 56, Lmin: 50, Lmax: 60, v: [795, 600, 820], ap: 160, heatP: 0.25, heP: 0.6, mass: 1.4, reload: 5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', mnt: 'flak', lim: 150, elev: [-4, 40], note: 'Meriam antipesawat 88 mm yang terkenal menembus tank, di dudukan tiang dengan perisai. Kru meriamnya terbuka: mudah tewas oleh senapan mesin.' },
  // the half-tracks' heavy machine gun: the FIRE button fires it for as long as it is held (Tank: M.mgun)
  m2hb: { name: '12,7 mm M2HB (senapan mesin)', short: 'M2 .50', cal: 12.7, L: 90, Lmin: 90, Lmax: 90, v: [890, 890, 890], ap: 22, heatP: 0.01, heP: 0.01, mass: 0.06, reload: 1, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', mg: true, note: 'Senapan mesin .50 half-track M2/M3. Tahan TEMBAK untuk menembak beruntun. Hanya menembus pelat tipis.' },
  // the recovery vehicles' machine gun against aircraft
  mg34: { name: '7,92 mm MG 34 (senapan mesin)', short: 'MG 34', cal: 7.92, L: 79, Lmin: 79, Lmax: 79, v: [765, 765, 765], ap: 12, heatP: 0.01, heP: 0.01, mass: 0.02, reload: 1, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', mg: true, note: 'Senapan mesin ringan kendaraan derek. Tahan TEMBAK untuk menembak beruntun. Hanya untuk membela diri.' },
  // the armoured cars and carriers of js/pack-whl.js. rap: an automatic cannon that fires as long as FIRE is held (rounds a minute, mm at short range,
  // machine-gun belts' worth per round); mis: guided missiles (missile.js): n carried, rk: the picture of one in flight
  fh77bw: { name: '155 mm FH77 BW (L/52)', short: 'FH77 BW', cal: 155, L: 52, Lmin: 52, Lmax: 52, v: [945, 700, 945], ap: 120, heatP: 1, heP: 2.2, mass: 4.5, reload: 7.5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'modern', mnt: 'flak', lim: 25, elev: [0, 50], note: 'Meriam Archer: diisi otomatis dari magasin 21 peluru, kru tetap di kabin. Hanya HE dan asap. Arah samping ±25 derajat, kendaraan berputar sendiri untuk sisanya.' },
  a64m: { name: '152 mm 2A64M (L/47)', short: '2A64', cal: 152.4, L: 47, Lmin: 47, Lmax: 47, v: [810, 700, 810], ap: 120, heatP: 1, heP: 2.1, mass: 4.2, reload: 9, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'modern', mnt: 'flak', lim: 30, elev: [-2, 50], note: 'Meriam Msta 152 mm di dudukan terbuka truk Malva. Hanya HE dan asap. Arah samping ±30 derajat, kendaraan berputar sendiri untuk sisanya.' },
  kob155: { name: '155 mm 2S22 (L/52)', short: '2S22', cal: 155, L: 52, Lmin: 52, Lmax: 52, v: [880, 700, 880], ap: 120, heatP: 1, heP: 2.2, mass: 4.4, reload: 11, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'modern', mnt: 'flak', lim: 30, elev: [0, 50], note: 'Meriam Bohdana di ekor truk lapis baja. Hanya HE dan asap. Arah samping ±30 derajat, kendaraan berputar sendiri untuk sisanya.' },
  a88: { name: '152 mm 2A88 (L/52)', short: '2A88', cal: 152.4, L: 52, Lmin: 48, Lmax: 52, v: [945, 700, 945], ap: 120, heatP: 1, heP: 2.1, mass: 4.8, reload: 5.5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'modern', elev: [-3, 50], note: 'Meriam Koalitsiya-SV di turret tanpa awak yang berputar penuh, diisi otomatis lebih dari 10 tembakan per menit. Hanya HE dan asap.' },
  a222: { name: '130 mm A-222 (L/54)', short: 'A-222', cal: 130, L: 54, Lmin: 48, Lmax: 58, v: [850, 700, 850], ap: 110, heatP: 1, heP: 1.7, mass: 5.5, reload: 6, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'modern', elev: [-5, 50], note: 'Meriam pertahanan pantai Bereg, diisi otomatis: sekitar 10 tembakan per menit. Hanya HE dan asap; bisa menembak langsung atau melengkung.' },
  g5_155: { name: '155 mm G5 (L/45)', short: 'G5 155', cal: 155, L: 45, Lmin: 39, Lmax: 52, v: [897, 700, 897], ap: 120, heatP: 1, heP: 2.2, mass: 4.2, reload: 9.5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'cold', elev: [-5, 73], note: 'Meriam howitzer Afrika Selatan di G6 Rhino. Hanya HE dan asap; menembak tidak langsung dengan lintasan tinggi, turretnya berputar penuh.' },
  cn90f3: { name: '90 mm CN-90F3 (L/33)', short: 'CN-90 F3', ring: 1.36, /* (its breech rides in the upper half of a rocking turret) */ cal: 90, L: 33, Lmin: 30, Lmax: 48, v: [900, 750, 640], ap: 130, heatP: 0.53, heP: 0.62, mass: 0.75, reload: 6, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', elev: [-10, 15], note: 'Meriam ringan 90 mm Prancis. Andalannya HEAT bersirip penembus 320 mm.' },
  cm60: { name: '60 mm Brandt CM60 (L/20)', short: 'CM 60', cal: 60, L: 20, Lmin: 20, Lmax: 20, v: [250, 200, 200], ap: 25, heatP: 0.23, heP: 0.42, mass: 0.12, reload: 4, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', elev: [-11, 60], note: 'Mortir meriam 60 mm yang diisi dari belakang. Peluru lambat dan melengkung, bagus untuk infanteri dan kendaraan ringan.' },
  k72_170: { name: '170 mm K 72 (L/50)', short: 'K 72', cal: 170, L: 50, Lmin: 44, Lmax: 54, v: [925, 700, 925], ap: 140, heatP: 1, heP: 2.4, mass: 6.2, reload: 18, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'ww2', elev: [0, 65], boom: 'h170', note: 'Meriam jarak jauh Grille 17: peluru HE 62,8 kg, jangkauan asli 28 km. Hanya HE dan asap. Arah samping terbatas, putar badannya untuk membidik.' },
  stuk170: { name: '170 mm StuK (L/53)', short: '17 cm', cal: 170, L: 53, Lmin: 48, Lmax: 55, v: [850, 700, 850], ap: 300, heatP: 0.5, heP: 2.4, mass: 6.5, reload: 26, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', boom: 'h170', note: 'Meriam 17 cm Jagdpanzer E-100 (rancangan di atas kertas). Peluru sekitar 70 kg: menembus hampir semua tank Perang Dunia II dari jauh, tetapi isi ulangnya 26 detik.' },
  mrs18: { name: '211 mm Mörser 18 (L/31)', short: 'Mrs 18', cal: 211, L: 31, Lmin: 28, Lmax: 34, v: [565, 565, 565], ap: 160, heatP: 1, heP: 3.4, mass: 6.0, reload: 24, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'ww2', elev: [0, 70], boom: 'h203', note: 'Mortir berat Grille 21: peluru HE 113 kg. Ledakan lebih besar daripada 17 cm, isi ulang lebih lama.' },
  spzb41: { name: '28 mm sPzB 41 (laras mengecil)', short: 'sPzB 41', cal: 28, L: 61, Lmin: 61, Lmax: 65, v: [1400, 1022, 1022], ap: 94, heatP: 0.04, heP: 0.05, mass: 0.13, reload: 3, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', elev: [-5, 30], note: 'Laras mengecil dari 28 ke 20 mm: peluru tungsten 1.400 m/s, menembus 94 mm dari dekat (Sd.Kfz. 221).' },
  besa15: { name: '15 mm Besa otomatis (L/97)', short: 'Besa 15', cal: 15, L: 97, Lmin: 97, Lmax: 100, v: [818, 818, 818], ap: 26, heatP: 0.03, heP: 0.02, mass: 0.06, reload: 0.25, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', elev: [-10, 30], rap: { rpm: 300, pen: 26, use: 4 }, note: 'Senapan mesin berat 15 mm Humber. Tahan TEMBAK untuk menembak beruntun: untuk kendaraan ringan, tidak menembus tank.' },
  kwk30: { name: '20 mm KwK 30 otomatis (L/55)', short: 'KwK 30', cal: 20, L: 55, Lmin: 55, Lmax: 65, v: [780, 780, 780], ap: 40, heatP: 0.03, heP: 0.03, mass: 0.07, reload: 0.25, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', elev: [-7, 80], rap: { rpm: 260, pen: 40, use: 4 }, note: 'Meriam otomatis 2 cm Sd.Kfz. 222. Tahan TEMBAK untuk menembak beruntun: menembus kendaraan ringan, tidak menembus tank.' },
  kwk38: { name: '20 mm KwK 38 otomatis (L/55)', short: 'KwK 38', cal: 20, L: 55, Lmin: 55, Lmax: 65, v: [780, 780, 780], ap: 40, heatP: 0.03, heP: 0.03, mass: 0.06, reload: 0.2, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', elev: [-7, 70], rap: { rpm: 420, pen: 40, use: 5 }, note: 'Meriam otomatis 2 cm yang lebih cepat dari KwK 30. Tahan TEMBAK untuk menembak beruntun: menembus kendaraan ringan, tidak menembus tank.' },
  kpvt: { name: '14,5 mm KPVT (L/93)', short: 'KPVT', cal: 14.5, L: 93, Lmin: 93, Lmax: 95, v: [1005, 1005, 1005], ap: 34, heatP: 0.03, heP: 0.02, mass: 0.05, reload: 0.15, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', elev: [-5, 30], rap: { rpm: 480, pen: 34, use: 3 }, note: 'Senapan mesin berat 14,5 mm BRDM-2. Tahan TEMBAK untuk menembak beruntun: menembus kendaraan ringan, tidak menembus tank.' },
  l5a1: { name: '76 mm L5A1 (L/23)', short: 'L5A1', cal: 76.2, L: 23, Lmin: 20, Lmax: 28, v: [533, 533, 514], ap: 70, heatP: 0.2, heP: 0.46, mass: 0.24, reload: 4.5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', elev: [-10, 20], note: 'Meriam pendek FV601 Saladin. Peluru 76 mm yang lambat dengan daya ledak besar untuk ukurannya.' },
  ml20s: { name: '152 mm ML-20S (L/28)', short: 'ML-20S', cal: 152.4, L: 28, Lmin: 24, Lmax: 34, v: [600, 560, 655], ap: 135, heatP: 0.27, heP: 2.2, mass: 2.4, reload: 18, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam howitzer 152 mm ISU-152. Peluru 43-49 kg dengan isian terpisah: ledakan sangat besar, isi ulang lambat.' },
  bl8: { name: '152 mm BL-8 (L/50)', short: 'BL-8', cal: 152.4, L: 50, Lmin: 45, Lmax: 52, v: [850, 700, 850], ap: 235, heatP: 0.3, heP: 2.2, mass: 4.2, reload: 21, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam 152 mm laras panjang yang dicoba pada ISU-152. Menembus jauh lebih dalam dari ML-20S, tetapi larasnya menjulur jauh ke depan dan isi ulangnya paling lambat.' },
  m242: { name: '25 mm M242 Bushmaster (L/80)', short: 'M242', cal: 25, L: 80, Lmin: 80, Lmax: 87, v: [1345, 1100, 1100], ap: 85, heatP: 0.04, heP: 0.04, mass: 0.11, reload: 0.3, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, elev: [-10, 60], rap: { rpm: 200, pen: 85, use: 5 }, note: 'Meriam otomatis 25 mm LAV-25. Tahan TEMBAK untuk menembak beruntun: menembus kendaraan ringan dan sisi tank tua.' },
  kad20: { name: '20 mm otomatis (L/85)', short: '20 mm', cal: 20, L: 85, Lmin: 85, Lmax: 90, v: [1100, 1050, 1050], ap: 55, heatP: 0.03, heP: 0.03, mass: 0.08, reload: 0.25, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', elev: [-8, 45], rap: { rpm: 400, pen: 55, use: 5 }, note: 'Meriam otomatis 20 mm AC 100. Tahan TEMBAK untuk menembak beruntun: menembus kendaraan ringan.' },
  sa35_47: { name: '47 mm SA 35 (L/32)', short: 'SA 35', cal: 47, L: 32, Lmin: 28, Lmax: 34, v: [660, 590, 590], ap: 50, heatP: 0.1, heP: 0.14, mass: 0.12, reload: 5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam kubah Char B1 bis. Satu orang mengisi, membidik, dan menembak, jadi isi ulangnya lambat untuk kaliber 47 mm.' },
  sa35_75: { name: '75 mm SA 35 (L/17)', short: 'SA 35 75', cal: 75, L: 17, Lmin: 17, Lmax: 20, v: [470, 450, 500], ap: 40, heatP: 0.2, heP: 0.42, mass: 0.35, reload: 7, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', note: 'Meriam pendek 75 mm di lambung Char B1 bis: ledakannya besar, daya tembusnya kecil.' },
  gt2_90: { name: '90 mm GT-2 (L/36)', short: 'GT-2', cal: 90, L: 36, Lmin: 33, Lmax: 37, v: [760, 750, 640], ap: 110, heatP: 0.53, heP: 0.62, mass: 0.6, reload: 7, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', elev: [-8, 15], note: 'Meriam 90 mm bertekanan rendah Eland-90. Pakai HEAT untuk tank: 320 mm, dengan jarak berapa pun.' },
  h132: { name: '13,2 mm Hotchkiss (L/76)', short: '13,2 mm', cal: 13.2, L: 76, Lmin: 76, Lmax: 76, v: [800, 800, 800], ap: 20, heatP: 0.01, heP: 0.01, mass: 0.05, reload: 0.3, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', elev: [-10, 30], rap: { rpm: 450, pen: 20, use: 8 }, note: 'Senapan mesin berat Laffly 80 AM. Tahan TEMBAK untuk menembak beruntun: hanya untuk kendaraan ringan dan pasukan.' },
  lvk20: { name: '20 mm otomatis Landsverk (L/79)', short: '20 mm', cal: 20, L: 79, Lmin: 79, Lmax: 80, v: [830, 800, 800], ap: 38, heatP: 0.03, heP: 0.03, mass: 0.06, reload: 0.3, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', elev: [-8, 30], rap: { rpm: 280, pen: 38, use: 4 }, note: 'Meriam otomatis 20 mm Landsverk L181. Tahan TEMBAK untuk menembak beruntun: menembus kendaraan ringan.' },
  s785: { name: '20 mm Solothurn PzB 785(i) (L/75)', short: 'PzB 785', cal: 20, L: 75, Lmin: 75, Lmax: 75, v: [735, 735, 735], ap: 42, heatP: 0.03, heP: 0.03, mass: 0.06, reload: 0.5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', elev: [-6, 45], rap: { rpm: 120, pen: 42, use: 3 }, note: 'Senapan antitank 2 cm Solothurn pada Sd.Kfz. 250/3. Menembak lebih lambat dari KwK, menembus kendaraan ringan. Arah sampingnya terbatas ±35°.' },
  dkm28: { name: '280 mm DKM 44 (L/40)', short: '28 cm DKM 44', cal: 280, L: 41, Lmin: 41, Lmax: 41, v: [700, 600, 700], ap: 320, heatP: 1, heP: 4.4, mass: 38, reload: 40, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, era: 'ww2', elev: [-2, 30], boom: 'h280', note: 'Meriam raksasa 28 cm yang digantung di antara dua sasis Panther (rancangan di atas kertas). Satu peluru menghancurkan tank sampai belasan meter dari titik jatuhnya; dimuat dengan derek dan pendorong rantai: isi ulangnya 40 detik dan arah sampingnya hanya 22 derajat. Hanya HE dan asap; bisa menembak langsung atau melengkung.' },
  flak36: { name: '3,7 cm Flak 36 otomatis (L/98)', short: 'Flak 36', cal: 37, L: 86, Lmin: 86, Lmax: 86, v: [820, 820, 820], ap: 60, heatP: 0.05, heP: 0.06, mass: 0.6, reload: 0.4, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', mg: true, elev: [-5, 80], rap: { rpm: 160, pen: 60, use: 7 }, note: 'Meriam antipesawat 3,7 cm Sd.Kfz. 7/2. Tahan TEMBAK untuk menembak beruntun: menembus kendaraan ringan dan sisi tank ringan.' },
  flak43z: { name: '3,7 cm Flak 43 Zwilling (dua laras)', short: 'Flak 43 Z', cal: 37, L: 47, Lmin: 47, Lmax: 47, v: [820, 820, 820], ap: 60, heatP: 0.05, heP: 0.06, mass: 1.0, reload: 0.4, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', mg: true, elev: [-5, 80], rap: { rpm: 300, pen: 60, use: 7, twin: 0.214 }, note: 'Dua meriam antipesawat 3,7 cm bersusun atas-bawah, menembak bergantian. Tahan TEMBAK: sangat cepat, menembus kendaraan ringan dan sisi tank ringan.' },
  mk30: { name: '30 mm otomatis (L/82)', short: '30 mm', cal: 30, L: 82, Lmin: 82, Lmax: 82, v: [1385, 1100, 1080], ap: 110, heatP: 0.05, heP: 0.05, mass: 0.35, reload: 0.3, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, elev: [-10, 50], rap: { rpm: 200, pen: 110, use: 6 }, note: 'Meriam otomatis 30 mm. Tahan TEMBAK untuk menembak beruntun: menembus sisi tank, menghancurkan kendaraan ringan.' },
  tow: { name: '152 mm TOW (rudal berpemandu)', short: 'TOW', cal: 152, L: 10, Lmin: 10, Lmax: 10, v: [194, 193.8, 194], ap: 1, heatP: 1.4, heP: 1, mass: 0.1, reload: 12, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, elev: [-10, 30], mis: { n: 7, rk: { geo: [0.055, 0.074, 0.55, 1.17, 0.17], fx: 0.7 } }, note: 'Rudal antitank berpemandu kabel. Tahan bidikan di sasaran sampai mengenai. Menembus 840 mm, isi ulang lama.' },
  scud: { name: 'R-17 Elbrus (rudal balistik)', short: 'R-17', cal: 880, L: 10, Lmin: 10, Lmax: 10, v: [194, 193.8, 194], ap: 1, heatP: 0.55, heP: 1, mass: 0.6, reload: 45, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, elev: [-10, 40], mis: { n: 2, kg: 5.86, boom: 'scud', turn: 1.5, tilt: SCUD_TILT, at: SCUD_AT, vert: true, one: true, rk: { make: scudRocket, fx: 5 } }, note: 'Rudal balistik 5,9 ton di 9P117. Berhenti dulu: rudal ditegakkan, lalu meluncur tegak dan menukik ke sasaran. Ledakannya paling besar di game. Rudal baru dibawa truk pemuat: tetap diam selama pengisian.' },
  rhein: { name: 'Rheintochter R1 (rudal berpemandu)', short: 'R1', cal: 540, L: 10, Lmin: 10, Lmax: 10, v: [194, 193.8, 194], ap: 1, heatP: 0.55, heP: 1, mass: 0.6, reload: 26, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'ww2', elev: [-12, 30], mis: { n: 4, kg: 1.75, boom: 'h203', turn: 2.6, tilt: RHEIN_TILT, one: true, rk: { make: rheinRocket, fx: 2.4 } }, note: 'Roket besar 1,75 ton di landasan Panther (rancangan fiksi). Dipandu lewat bidikan, hulu ledaknya 136 kg: ledakan sangat besar. Isi ulang lama.' },
  atgm_k: { name: '130 mm Kalajengking (rudal berpemandu)', short: 'ATGM', cal: 130, L: 11, Lmin: 11, Lmax: 11, v: [194, 193.8, 194], ap: 1, heatP: 1.5, heP: 1, mass: 0.35, reload: 7, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, elev: [-20, 40], mis: { n: 8, rk: { geo: [0.055, 0.065, 0.6, 1.3, 0.16], fx: 0.75 } }, note: 'Empat rudal antitank siap tembak di atap, dipandu lewat bidikan. Kendaraannya rancangan fiksi, angkanya perkiraan.' },
  strela: { name: '120 mm Strela-10 (rudal berpemandu)', short: '9M37', cal: 120, L: 10, Lmin: 10, Lmax: 10, v: [194, 193.8, 194], ap: 1, heatP: 0.1334, heP: 1, mass: 0.3, reload: 5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, elev: [-10, 60], mis: { n: 8, rk: { geo: [0.06, 0.06, 0.5, 1.2, 0.15], fx: 0.7 }, tubes: [0.765, -0.445, 0.445, -0.765] }, note: 'Empat rudal siap tembak di wadah, empat lagi di dalam badan. Dipandu lewat bidikan. Rudal aslinya untuk menembak pesawat, jadi daya tembusnya kecil: 80 mm (angka permainan). Cocok untuk kendaraan ringan dan sisi tank.' },
  zu23: { name: '23 mm ZU-23-2 (dua laras)', short: 'ZU-23-2', cal: 23, L: 87, Lmin: 87, Lmax: 87, v: [970, 970, 970], ap: 45, heatP: 0.04, heP: 0.04, mass: 0.3, reload: 0.15, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', mg: true, elev: [-8, 85], rap: { rpm: 800, pen: 45, use: 3, side: 0.165 }, note: 'Dua meriam antipesawat 23 mm berdampingan di bak pikap, menembak bergantian. Tahan TEMBAK: sangat cepat, menembus kendaraan ringan dan sisi tank ringan.' },
  zpu2: { name: '14,5 mm ZPU-2 (dua laras)', short: 'ZPU-2', cal: 14.5, L: 93, Lmin: 93, Lmax: 121, v: [1005, 1005, 1005], ap: 34, heatP: 0.03, heP: 0.02, mass: 0.1, reload: 0.15, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', mg: true, elev: [-8, 80], rap: { rpm: 900, pen: 34, use: 2, side: 0.1 }, note: 'Dua senapan mesin 14,5 mm berdampingan di bak pikap. Tahan TEMBAK: hujan peluru yang menembus kendaraan ringan, tidak mempan pada tank.' },
  zpu1: { name: '14,5 mm ZPU-1 (satu laras)', short: 'ZPU-1', cal: 14.5, L: 93, Lmin: 93, Lmax: 121, v: [1005, 1005, 1005], ap: 34, heatP: 0.03, heP: 0.02, mass: 0.05, reload: 0.15, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', mg: true, elev: [-8, 80], rap: { rpm: 480, pen: 34, use: 2 }, note: 'Satu senapan mesin berat 14,5 mm di bak pikap. Tahan TEMBAK untuk menembak beruntun: menembus kendaraan ringan, tidak mempan pada tank.' },
  pkt: { name: '7,62 mm PKT (senapan mesin)', short: 'PKT', cal: 7.62, L: 86, Lmin: 86, Lmax: 86, v: [825, 825, 825], ap: 9, heatP: 0.01, heP: 0.01, mass: 0.02, reload: 1, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', mg: true, elev: [-8, 50], rap: { rpm: 750, pen: 9, use: 1 }, note: 'Senapan mesin 7,62 mm untuk membela diri, dilayani dari dalam. Tahan TEMBAK untuk menembak beruntun. Hanya melawan kru terbuka dan pelat sangat tipis.' },
  dshk: { name: '12,7 mm DShK', short: 'DShK', cal: 12.7, L: 84, Lmin: 84, Lmax: 84, v: [850, 850, 850], ap: 26, heatP: 0.03, heP: 0.02, mass: 0.03, reload: 0.15, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', mg: true, elev: [-25, 75], rap: { rpm: 560, pen: 26, use: 1 }, note: 'Senapan mesin berat 12,7 mm di tripod, ditembakkan sambil berdiri di bak pikap. Tahan TEMBAK: bagus melawan kendaraan tipis dan kru terbuka.' },
  ub32: { name: '57 mm UB-32 (32 roket)', short: 'UB-32', cal: 57, L: 26, Lmin: 26, Lmax: 26, v: [420, 420, 420], ap: 110, heatP: 0.1, heP: 0.15, mass: 0.1, reload: 0.3, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', mg: true, elev: [-10, 32], rap: { rpm: 200, pen: 110, use: 75, gren: 420, boom: 's5', tail: 0.5, rk: { lay: 'twin', geo: [0.0235, 0.0285, 0.3, 0.88, 0.055], fx: 0.3 } }, note: 'Tabung roket helikopter berisi 32 roket 57 mm di bak pikap. Tahan TEMBAK untuk meluncurkan beruntun. Roketnya melengkung dan menyebar: menembus 110 mm. 32 roket cadangan di bak dipasang dengan tangan saat kendaraan diam.' },
  m40rr: { name: '106 mm M40 (tanpa tolak balik)', short: 'M40', cal: 105, L: 26, Lmin: 26, Lmax: 27, v: [503, 503, 498], ap: 120, heatP: 1.05, heP: 0.9, mass: 0.21, reload: 6.5, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', mnt: 'flak', lim: 150, elev: [-10, 30], note: 'Meriam tanpa tolak balik di bak pikap. Pelurunya lambat dan melengkung, tetapi HEAT-nya menembus tank dari depan. Gasnya menyembur ke belakang: tembakannya mudah terlihat.' },
  mk19: { name: '40 mm Mk 19 (pelontar granat)', short: 'Mk 19', cal: 40, L: 13, Lmin: 13, Lmax: 13, v: [241, 241, 241], ap: 50, heatP: 0.08, heP: 0.08, mass: 0.05, reload: 1, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', mg: true, rap: { rpm: 325, pen: 50, use: 10, gren: 241 }, note: 'Pelontar granat otomatis Humvee M1025. Tahan TEMBAK untuk menembak beruntun. Granatnya lambat dan melengkung: bidik lebih tinggi untuk sasaran jauh. Menembus 50 mm.' },
  hb50: { name: '12,7 mm M2HB di atap', short: 'M2HB', cal: 12.7, L: 90, Lmin: 90, Lmax: 90, v: [890, 890, 890], ap: 22, heatP: 0.01, heP: 0.01, mass: 0.06, reload: 1, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, era: 'cold', mg: true, note: 'Senapan mesin berat di atap kendaraan angkut. Tahan TEMBAK untuk menembak beruntun. Hanya menembus pelat tipis.' },
  // rockets on rails (BM-13). Real: 132 mm, 1.41 m, 42.5 kg with 4.9 kg of explosive, 355 m/s at burn-out, 8.5 km; here the speed
  // is scaled to the map like the howitzer's charges (Ballistics.indirect). reload: seconds per rocket (a crew needs minutes for all 16)
  m13: { name: '132 mm M-13 (roket BM-13)', short: 'M-13', cal: 132, L: 36.7, Lmin: 36.7, Lmax: 36.7, v: [355, 355, 355], ap: 30, heatP: 1, heP: 1.0, mass: 2.1, reload: 2.2, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, rocket: 16, rk: RK.m13, era: 'ww2', note: 'Peluncur Katyusha: 16 roket di 8 rel sepanjang 5 m, ditembakkan beruntun. Sebaran luas, isi ulang lama. Hanya bisa dipasang di dudukan terbuka.' },
  m13uk: { name: '132 mm M-13UK (roket BM-13)', short: 'M-13UK', cal: 132, L: 36.7, Lmin: 36.7, Lmax: 36.7, v: [355, 355, 355], ap: 30, heatP: 1, heP: 1.0, mass: 2.1, reload: 2.4, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, rocket: 16, rk: RK.m13uk, era: 'ww2', note: 'M-13 yang berputar di udara: sebagian gas motor keluar menyamping. Sebaran jauh lebih rapat, jangkauan sedikit lebih pendek.' },
  m20: { name: '132 mm M-20 (roket BM-13)', short: 'M-20', cal: 132, L: 36.7, Lmin: 36.7, Lmax: 36.7, v: [355, 355, 355], ap: 30, heatP: 1, heP: 1.5, mass: 2.0, reload: 3.8, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, rocket: 8, rk: RK.m20, era: 'ww2', note: 'Bahan peledak hampir empat kali M-13, roket lebih panjang dan lambat: hanya 8 di atas rel, jangkauan pendek.' },
  m8: { name: '82 mm M-8 (roket BM-8-48)', short: 'M-8', cal: 82, L: 36.7, Lmin: 36.7, Lmax: 36.7, v: [355, 355, 355], ap: 30, heatP: 1, heP: 0.5, mass: 1.7, reload: 0.9, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, rocket: 48, rk: RK.m8, era: 'ww2', note: '48 roket kecil di dua tingkat rel, ditembakkan sangat rapat. Lemah satu per satu, menutup daerah luas: bagus untuk target ringan.' },
  m8us: { name: '114 mm M8 (roket T34 Calliope)', short: 'M8 4,5"', cal: 114, L: 36.7, Lmin: 36.7, Lmax: 36.7, v: [355, 355, 355], ap: 30, heatP: 1, heP: 0.7, mass: 0.9, reload: 1.1, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, rocket: 60, rk: RK.m8us, era: 'ww2', note: '60 tabung peluncur di atas turret Sherman, naik turun bersama meriamnya. Hujan roket jarak pendek untuk menghancurkan area luas.' },
  m31: { name: '300 mm M-31 (roket BM-31-12)', short: 'M-31', cal: 300, L: 36.7, Lmin: 36.7, Lmax: 36.7, v: [355, 355, 355], ap: 30, heatP: 1, heP: 1.8, mass: 1.9, reload: 4.6, evac: 'none', evacPos: 0.5, sleeve: false, mrs: false, howitzer: true, rocket: 12, rk: RK.m31, era: 'ww2', note: '12 roket besar dalam rangka dua tingkat, 29 kg bahan peledak per roket. Sangat merusak, tetapi lambat, jarak pendek, dan isi ulang lama.' },
  rh130: { name: '130 mm Rh-130 L/51', short: 'Rh-130', cal: 130, L: 51, Lmin: 44, Lmax: 58, v: [1750, 1150, 900], keP: 1.32, heatP: 1.25, heP: 1.45, mass: 4.4, reload: 8.0, evac: 'concentric', evacPos: 0.42, sleeve: true, mrs: true, note: 'Meriam generasi baru (6,6 m). Kecepatan & penetrasi: estimasi (+~50% performa vs 120 mm menurut Rheinmetall).' },
};
export const gunOf = id => {
  const g0 = GUNS[id] || GUNS.rh120, g = g0.base ? { ...GUNS[g0.base], ...g0, Lnom: GUNS[g0.base].L } : { ...g0, Lnom: g0.L };
  // full-calibre AP guns: the game's KE round scaled to the gun's penetration (the KE formula gives 720 mm at 1,650 m/s)
  if (g.ap) g.keP = g.ap / (720 * Math.pow(Math.min(1, g.v[0] / 1650), 1.43));
  return g;
};

// guns that only stand on the open mount: rockets, the machine gun, and the big guns with a mount of their own
export const openOnly = g => !!g && !!(g.rocket || g.mg || g.mnt || g.mis);

export const TURRETS = {
  orig: 'Asli (M1 Abrams)',
  box: 'Kotak dilas',
  wedge: 'Baji (wedge)',
  cast: 'Cor bulat',
};

// the stock M1: every number here reproduces the unmodified tank (no change in weight, ballistics, armour)
export const DEFAULT_DESIGN = () => ({
  on: false, gun: 'rh120', L: 44, evac: 'auto', evacPos: 0.4, sleeve: true, brake: 'none', mrs: true,
  turret: 'orig', tw: 3.15, tf: 1.78, tr: 2.85, th: 0.6, bustle: true, slopeF: 30, slopeS: 12,
  arm: { tf: 600, ts: 250, tb: 60, tu: 50, hf: 330, hs: 65, hb: 32 },
});
// a design's numbers kept within their limits (old saves, sliders)
export function sanitize(d) {
  const D = DEFAULT_DESIGN(), o = { ...D, ...(d || {}), arm: { ...D.arm, ...((d && d.arm) || {}) } };
  const g = gunOf(o.gun); if (!GUNS[o.gun]) o.gun = 'rh120';
  const cl = (v, a, b) => Math.min(b, Math.max(a, +v || 0));
  o.L = cl(o.L, g.Lmin, g.Lmax); o.evacPos = cl(o.evacPos, 0.25, 0.75);
  o.tw = cl(o.tw, 2.5, 3.8); o.tf = cl(o.tf, 1.3, 2.3); o.tr = cl(o.tr, 1.2, 3.2); o.th = cl(o.th, 0.5, 1.0);
  o.slopeF = cl(o.slopeF, 0, 65); o.slopeS = cl(o.slopeS, 0, 35);
  for (const [k, a, b] of [['tf', 40, 900], ['ts', 20, 600], ['tb', 15, 200], ['tu', 15, 150], ['hf', 40, 700], ['hs', 20, 200], ['hb', 15, 120]]) o.arm[k] = cl(o.arm[k], a, b);
  if (!TURRETS[o.turret]) o.turret = 'orig';
  return o;
}

// ---------------------------------------------------------------------------------------------- gun numbers
export function gunStats(d) {
  const g = gunOf(d.gun), lr = d.L / g.Lnom, vk = Math.pow(lr, 0.21); // muzzle velocity grows ~ (barrel length)^0.21 (L/44 -> L/55: +4.8%)
  const v = { APFSDS: g.v[0] * vk, HEAT: g.v[1] * vk, HE: g.v[2] * vk, SMOKE: 420 };
  const base = { APFSDS: 1650, HEAT: 1140, HE: 900, SMOKE: 420 };
  const vMul = {}; for (const k in v) vMul[k] = v[k] / base[k];
  // long-rod penetration ~ v^1.43 at the same calibre; shaped charge and HE do not depend on velocity
  const penMul = { APFSDS: g.keP * Math.pow(v.APFSDS / g.v[0], 1.43) * Math.pow(g.v[0] / 1650, 1.43), HEAT: g.heatP, HE: g.hePen || g.heP, SMOKE: 1 };
  const brake = d.brake === 'baffle' ? 0.7 : d.brake === 'multi' ? 0.62 : 1;
  const recoil = g.rocket ? 0 : Math.pow(g.cal / 120, 3) * Math.pow(v.APFSDS / 1650, 2) * brake;
  const mass = g.mass * (0.55 + 0.45 * lr) + (d.brake !== 'none' ? 0.12 : 0) + (d.sleeve ? 0.05 : 0);
  const lengthM = g.cal * d.L / 1000;
  return { g, v, vMul, penMul, blastMul: g.heP, recoil, mass, reload: g.reload, lengthM, cal: g.cal, name: g.short + ' L/' + Math.round(d.L) };
}

// ---------------------------------------------------------------------------------------------- weights
// armour mass ~ area x thickness (mm RHA-equivalent) x 7.85 kg/m2/mm x 0.35 (composite / spaced armour is much lighter
// than solid steel for its protection); the stock design gives 0 so the stock tank keeps its 62 t
const AK = 7.85 * 0.35 / 1000; // t per m2 per mm
function turretMass(d) {
  const W = d.tw, Lt = d.tf + d.tr, H = d.th, a = d.arm;
  const shape = d.turret === 'cast' ? 0.85 : d.turret === 'wedge' ? 1.12 : 1;
  const front = W * H * (d.turret === 'orig' ? 1 : 1 / Math.cos(THREE.MathUtils.degToRad(d.slopeF)) * Math.cos(THREE.MathUtils.degToRad(d.slopeF)) ), // weight goes with the LOS thickness the player sets
    side = 2 * Lt * H, rear = W * H * 0.8, roof = W * Lt * 0.9;
  return (front * a.tf + side * a.ts + rear * a.tb + roof * a.tu) * AK * shape + W * Lt * H * 0.9; // + structure, crew & equipment
}
function hullArmMass(a) { return (2.3 * a.hf + 2 * 7.2 * 1.0 * a.hs + 2.2 * a.hb) * AK; }
const STOCK = DEFAULT_DESIGN();
export function designStats(d) {
  const gs = gunStats(d), g0 = gunStats(STOCK);
  const tm = turretMass(d), tm0 = turretMass(STOCK);
  const dm = (tm - tm0) + (hullArmMass(d.arm) - hullArmMass(STOCK.arm)) + (gs.mass - g0.mass);
  const mass = 62 + dm;
  return { ...gs, massT: mass, massDelta: dm, turretT: tm + gs.mass, turretT0: tm0 + g0.mass, traverse: Math.max(0.45, Math.min(1.35, Math.sqrt((tm0 + g0.mass) / (tm + gs.mass)))), hpPerT: 1500 / mass };
}

// ---------------------------------------------------------------------------------------------- geometry helpers
export const PAINT = [0.27, 0.2, 0.095], DARK = [0.035, 0.035, 0.03], METAL = [0.2, 0.19, 0.16], GLASS = [0.06, 0.09, 0.1];
function prep(g, col) {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
// closed solid between rings of points (each ring: same count, Vector3, around the shape), outward winding fixed
// per triangle against the solid's centre; caps on the first and last ring (fan, convex rings)
function loft(rings, col, capBottom = true, capTop = true) {
  const pos = [], C = new THREE.Vector3(); let n = 0;
  for (const r of rings) for (const p of r) { C.add(p); n++; } C.divideScalar(n);
  const tri = (a, b, c) => {
    const ab = b.clone().sub(a), ac = c.clone().sub(a), nn = ab.cross(ac), m = a.clone().add(b).add(c).divideScalar(3);
    if (nn.dot(m.sub(C)) < 0) pos.push(a, c, b); else pos.push(a, b, c);
  };
  for (let k = 0; k + 1 < rings.length; k++) { const A = rings[k], B = rings[k + 1], N = A.length; for (let i = 0; i < N; i++) { const j = (i + 1) % N; tri(A[i], A[j], B[j]); tri(A[i], B[j], B[i]); } }
  const cap = R => { const c = R.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(R.length); for (let i = 0; i < R.length; i++) tri(c, R[i], R[(i + 1) % R.length]); };
  if (capBottom) cap(rings[0]); if (capTop) cap(rings[rings.length - 1]);
  const g = new THREE.BufferGeometry(); g.setFromPoints(pos); g.computeVertexNormals(); return prep(g, col);
}
// solid of revolution along +z: prof = [[radius m, z m], ...], centred on (x, y) model units, z offset z0 (units)
function lathe(prof, x, y, z0, col, seg = 18, yOff = 0) {
  const g = new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(Math.max(1e-4, U(r)), U(z))), seg);
  g.rotateX(Math.PI / 2); g.translate(x, y + yOff, z0); return prep(g, col);
}
function box(w, h, l, x, y, z, col, rx = 0, ry = 0) { const g = new THREE.BoxGeometry(U(w), U(h), U(l)); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); return prep(g, col); }
function cyl(r, h, x, y, z, col, seg = 14, rx = 0, rz = 0) { const g = new THREE.CylinderGeometry(U(r), U(r), U(h), seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return prep(g, col); }
const merge = gs => mergeGeometries(gs.filter(Boolean), false);

// ---------------------------------------------------------------------------------------------- barrel
// closed ring profile with crisp edges: every [r, z] step is its own band (smooth round the tube, sharp along it)
const turned = (prof, x, y, z0, col, seg = 24, yOff = 0) => merge(prof.slice(1).map((q, i) => Math.hypot(q[0] - prof[i][0], q[1] - prof[i][1]) < 1e-5 ? null : lathe([prof[i], q], x, y, z0, col, seg, yOff)));
// solid piece of a thick-walled tube: radii r0..r1, angles a0..a1, z0..z1 (metres), all six sides closed
function tubeSector(r0, r1, a0, a1, za, zb, x, y, z0, col, n = 6) {
  const pos = [], P = (r, a, z) => [x + U(Math.cos(a) * r), y + U(Math.sin(a) * r), z0 + U(z)];
  const quad = (A, B, C, D) => pos.push(...A, ...B, ...C, ...A, ...C, ...D);
  for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n;
    quad(P(r1, a, za), P(r1, b, za), P(r1, b, zb), P(r1, a, zb)); quad(P(r0, b, za), P(r0, a, za), P(r0, a, zb), P(r0, b, zb));
    quad(P(r0, a, zb), P(r1, a, zb), P(r1, b, zb), P(r0, b, zb)); quad(P(r1, a, za), P(r0, a, za), P(r0, b, za), P(r1, b, za)); }
  quad(P(r0, a0, za), P(r1, a0, za), P(r1, a0, zb), P(r0, a0, zb)); quad(P(r1, a1, za), P(r0, a1, za), P(r0, a1, zb), P(r1, a1, zb));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return prep(g, col);
}
// one row of round ports drilled right through a tube wall: nH cells round the tube, each a square with a hole
function portRow(r0, r1, za, zb, nH, turn, rh, x, y, z0) {
  const out = [], hole = [], n = 16, da = Math.PI * 2 / nH, h = zb - za, zc = (za + zb) / 2;
  const P = (r, a, z) => [x + U(Math.cos(a) * r), y + U(Math.sin(a) * r), z0 + U(z)], quad = (T, A, B, C, D) => T.push(...A, ...B, ...C, ...A, ...C, ...D);
  for (let c = 0; c < nH; c++) { const ac = turn + c * da, sq = [], ci = [];
    for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, u = Math.cos(t), v = Math.sin(t), m = Math.max(Math.abs(u), Math.abs(v)); sq.push([ac + u / m * da / 2, zc + v / m * h / 2]); ci.push([ac + u * rh / r1, zc + v * rh]); }
    for (let i = 0; i < n; i++) { const a = sq[i], b = sq[i + 1], d = ci[i], e = ci[i + 1];
      quad(out, P(r1, ...a), P(r1, ...b), P(r1, ...e), P(r1, ...d)); quad(hole, P(r0, ...b), P(r0, ...a), P(r0, ...d), P(r0, ...e)); quad(hole, P(r1, ...d), P(r1, ...e), P(r0, ...e), P(r0, ...d)); } }
  const mk = (pos, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return prep(g, col); };
  return merge([mk(out, PAINT), mk(hole, SOOT)]);
}
const SOOT = [0.045, 0.04, 0.034]; // powder-blackened steel inside the bore and the brake

// barrel in the gun frame (model units): from z0 (mantlet face) forward along +z on the gun line (x, y)
// one rocket, metres, tail at z = 0, nose forward: motor tube, thicker warhead with its fuze, four fins, nozzle (rk: RK entry)
export const ROCKET_COL = [0.075, 0.085, 0.045];
export function rocketGeo(rk = RK.m13) {
  if (rk.make) return mergeGeometries(rk.make(prep), false);
  const [r, R, Lm, L, F] = rk.geo, k = R / 0.066, o = [], V2 = a => a.map(q => new THREE.Vector2(...q)), nose = Math.min(3.9 * R, (L - Lm) * 0.6), z1 = L - nose;
  const body = new THREE.LatheGeometry(V2([[0.001, 0.02], [r * 0.62, 0.02], [r * 0.9, 0], [r, 0.02], [r, Lm], [R, Lm + 0.03 * k], [R, z1], [R * 0.88, z1 + nose * 0.32], [R * 0.64, z1 + nose * 0.61], [R * 0.36, L - 0.055 * k]]), 16); body.rotateX(Math.PI / 2); o.push(prep(body, ROCKET_COL));
  const fz = new THREE.LatheGeometry(V2([[R * 0.36, L - 0.055 * k], [R * 0.3, L - 0.03 * k], [R * 0.18, L - 0.005 * k], [0.001, L]]), 12); fz.rotateX(Math.PI / 2); o.push(prep(fz, [0.32, 0.27, 0.12]));
  const band = new THREE.CylinderGeometry(R + 0.002, R + 0.002, 0.025 * (rk.band ? 2.4 : 1), 16, 1, true); band.rotateX(Math.PI / 2); band.translate(0, 0, Lm + 0.07 * k); o.push(prep(band, rk.band || METAL));
  const noz = new THREE.CircleGeometry(r * 0.64, 12); noz.rotateY(Math.PI); noz.translate(0, 0, 0.012); o.push(prep(noz, DARK));
  for (let i = 0; i < 4; i++) { const sh = new THREE.Shape(V2([[r * 0.9, 0], [F, 0], [F, F * 0.8], [r * 0.9, F * 2]])), f = new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: false }); f.translate(0, 0, -0.0025); f.rotateX(Math.PI / 2); f.rotateZ(Math.PI / 4 + i * Math.PI / 2); o.push(prep(f, ROCKET_COL)); }
  return mergeGeometries(o, false);
}

export function buildBarrel(d, P, z0, visL) {
  const gs = gunStats(d), cal = gs.cal / 1000, L = visL || gs.lengthM - (1.0 + cal * 9); // visible length: the chamber, breech and cradle are inside the turret
  const x = P.gunPivot.x, y = P.gunPivot.y;
  const rb = cal * 1.22, rm = cal * 0.84, rad = t => rb + (rm - rb) * Math.min(1, t / 0.9); // outer radius: tapers to the muzzle, straight over the last tenth
  const parts = [], bore = cal * 0.5, T = (prof, col = PAINT, seg = 24, yo = 0) => parts.push(turned(prof, x, y, z0, col, seg, yo));
  const brake = d.brake || 'none', deep = Math.min(1.2, L * 0.4);
  // the tube: a reinforced collar at the mantlet, the taper, a crowned muzzle face and a real bore behind it
  T([[0.001, 0], [rb * 1.16, 0], [rb * 1.16, 0.2], [rb * 1.02, 0.26], [rad(0.45), L * 0.45], [rad(0.9), L * 0.9], [rm, L - 0.012], [rm - 0.01, L], [bore + 0.006, L]]);
  T([[bore + 0.006, L], [bore, L - 0.01], [bore, L - deep], [0.001, L - deep]], SOOT, 24);
  if (brake === 'none') T([[rm, L - 0.13], [rm + 0.007, L - 0.125], [rm + 0.007, L - 0.03], [rm, L - 0.025]]); // muzzle collar
  const evac = d.evac === 'auto' ? gs.g.evac : d.evac, ep = d.evac === 'auto' ? gs.g.evacPos : d.evacPos === undefined ? 0.45 : d.evacPos;
  // thermal sleeve: jacket sections with clamp bands, leaving the evacuator and the muzzle bare
  const eh = evac === 'none' ? 0 : (0.55 + cal * 2.5) / 2 / L + 0.03;
  if (d.sleeve) {
    const segs = (evac === 'none' ? [[0.3 / L, 0.92]] : [[0.3 / L, ep - eh], [ep + eh, 0.92]]).filter(([a, b]) => b - a > 0.05);
    for (const [a, b] of segs) {
      const n = Math.max(1, Math.round((b - a) * L / 1.1));
      for (let i = 0; i < n; i++) {
        const s0 = a + (b - a) * i / n, s1 = a + (b - a) * (i + 1) / n, za = L * s0 + 0.004, zb = L * s1 - 0.004, e = 0.013;
        T([[rad(s0), za], [rad(s0) + e, za + 0.012], [rad(s1) + e, zb - 0.012], [rad(s1), zb]]);
        for (const zz of [za + 0.05, zb - 0.09]) { const rr = rad(zz / L) + e; T([[rr - 0.002, zz], [rr + 0.005, zz + 0.003], [rr + 0.005, zz + 0.035], [rr - 0.002, zz + 0.038]], METAL); parts.push(box(0.03, 0.018, 0.045, x, y - U(rr + 0.008), z0 + U(zz + 0.019), METAL)); } // clamp bands with their bolts underneath
      }
    }
  }
  // bore evacuator (fume extractor): a rounded drum with end rings, concentric or eccentric (bulging upward, as on the L7)
  if (evac !== 'none') {
    const r0 = rad(ep), R = r0 * (evac === 'eccentric' ? 1.4 : 1.5), l = 0.55 + cal * 2.5, zc = L * ep, yo = evac === 'eccentric' ? U(R - r0) * 0.75 : 0, h = R - r0;
    parts.push(lathe([[r0 * 0.9, zc - l / 2 - 0.02], [r0 + h * 0.45, zc - l / 2 + 0.01], [r0 + h * 0.85, zc - l / 2 + 0.06], [R, zc - l / 2 + 0.14], [R, zc], [R, zc + l / 2 - 0.14], [r0 + h * 0.85, zc + l / 2 - 0.06], [r0 + h * 0.45, zc + l / 2 - 0.01], [r0 * 0.9, zc + l / 2 + 0.02]], x, y, z0, PAINT, 28, yo));
    for (const s of [-1, 1]) { const zz = zc + s * (l / 2 + 0.03); T([[r0 * 0.98, zz - 0.03], [r0 + 0.02, zz - 0.025], [r0 + 0.02, zz + 0.025], [r0 * 0.98, zz + 0.03]], METAL); }
  }
  // muzzle brakes: thick-walled solids open to the bore, the ports go right through the wall
  let len = L;
  if (brake === 'baffle') { // double baffle: two big side windows, a baffle plate between them, bridges above and below
    const R = Math.max(rm * 1.42, cal * 1.2), ri = Math.max(bore * 1.5, R * 0.7), k = Math.max(0.5, Math.min(1.15, cal / 0.1)), c = 0.12 * k, w = 0.15 * k, f = 0.055 * k;
    T([[rm * 0.98, L - 0.1 * k], [rm * 1.1, L - 0.09 * k], [rm * 1.1, L - 0.01], [R * 0.94, L + 0.03 * k], [R, L + 0.05 * k], [R, L + c], [bore * 1.08, L + c]]);
    let z = L + c;
    for (let i = 0; i < 2; i++) {
      for (const m of [Math.PI / 2, -Math.PI / 2]) parts.push(tubeSector(ri, R, m - 0.62, m + 0.62, z, z + w, x, y, z0, PAINT, 8));
      const zf = z + w, ff = i ? f * 1.25 : f, Rf = i ? R * 1.05 : R;
      T([[bore * 1.08, zf], [Rf, zf], [Rf, zf + ff * 0.7], [Rf * 0.93, zf + ff], [bore * 1.08, zf + ff]]); T([[bore * 1.08, zf + ff], [bore * 1.08, zf]], SOOT);
      z = zf + ff;
    }
    len = z;
  } else if (brake === 'multi') { // pepper-pot: a sleeve with staggered rows of round ports drilled through it
    const R = Math.max(rm * 1.25, cal * 1.02), ri = Math.max(bore * 1.16, R - 0.035), rows = 4, k = Math.max(0.55, Math.min(1.15, cal / 0.11)), rh = 0.026 * k, h = 0.085 * k, c = 0.07 * k, zs = L + c;
    T([[rm * 0.98, L - 0.14 * k], [R * 0.95, L - 0.05 * k], [R, L - 0.03 * k], [R, zs]]);
    T([[ri, zs], [ri, L + 0.004], [bore, L + 0.004]], SOOT);
    for (let i = 0; i < rows; i++) parts.push(portRow(ri, R, zs + i * h, zs + (i + 1) * h, 8, (i % 2) * Math.PI / 8, rh, x, y, z0));
    const ze = zs + rows * h; len = ze + 0.05 * k;
    T([[R, ze], [R * 1.03, ze + 0.004], [R * 1.03, len - 0.012], [R * 0.98, len], [ri, len]]); T([[ri, len], [ri, ze]], SOOT);
  }
  // muzzle reference sensor: a clamp ring and a small housing seated on the tube near the muzzle
  if (d.mrs) { const zz = L - 0.24, rr = rm; T([[rr, zz - 0.035], [rr + 0.012, zz - 0.03], [rr + 0.012, zz + 0.03], [rr, zz + 0.035]], METAL); parts.push(box(0.06, 0.05, 0.1, x, y + U(rr + 0.026), z0 + U(zz), PAINT)); parts.push(box(0.035, 0.025, 0.004, x, y + U(rr + 0.03), z0 + U(zz - 0.052), GLASS)); }
  return { geo: merge(parts), muzzleZ: z0 + U(len), rOut: U(rb * 1.16), len: U(len) };
}

// ---------------------------------------------------------------------------------------------- turret
function turretFrame(d, P) {
  const cx = P.turretPivot.x, cz = P.turretPivot.z, y0 = 1.66, y1 = 1.71 + U(d.th);
  return { cx, cz, y0, y1, W: U(d.tw), zf: cz + U(d.tf), zr: cz - U(d.tr), zm: cz - U(Math.min(d.tr, 1.05)) };
}
export function buildTurret(d, P) {
  const F = turretFrame(d, P), { cx, cz, y0, y1, W, zf, zr } = F, parts = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const H = y1 - y0, tf = Math.tan(THREE.MathUtils.degToRad(d.slopeF)), ts = Math.tan(THREE.MathUtils.degToRad(d.slopeS));
  const bustle = d.bustle && d.tr > 1.3, zMainR = bustle ? F.zm : zr;
  if (d.turret === 'cast') {
    // cast dome: stacked rounded sections, widest a little above the ring, rounding in toward the roof
    const rings = [], N = 28, fz = zf - cz, rz = cz - zMainR;
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, y = y0 + H * t, sw = (t < 0.2 ? 0.93 + t * 0.35 : 1 - 0.42 * Math.pow((t - 0.2) / 0.8, 2));
      const sf = 1 - 0.5 * Math.pow(t, 1.6), sr = 1 - 0.28 * t * t, ring = [];
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / 2.6;
        ring.push(V(cx + Math.sign(s) * Math.pow(Math.abs(s), e) * W / 2 * sw, y, cz + Math.sign(c) * Math.pow(Math.abs(c), e) * (c > 0 ? fz * sf : rz * sr))); }
      rings.push(ring);
    }
    parts.push(loft(rings, PAINT));
  } else {
    // welded box: chamfered plan, front plate sloped back, sides inward, rear slightly
    const cf = W * 0.16, cr = W * 0.07;
    const plan = (y, inS, inF, inR) => { const xl = cx + W / 2 - inS, xr = cx - W / 2 + inS, f = zf - inF, r = zMainR + inR;
      return [V(xr + cf, y, f), V(xl - cf, y, f), V(xl, y, f - cf * 0.8), V(xl, y, r + cr), V(xl - cr, y, r), V(xr + cr, y, r), V(xr, y, r + cr), V(xr, y, f - cf * 0.8)]; };
    const sf = d.turret === 'wedge' ? Math.min(tf, Math.tan(0.35)) : tf; // behind the wedges the face is near vertical
    parts.push(loft([plan(y0, 0, 0, 0), plan(y1, H * ts, H * sf, H * 0.18)], PAINT));
    if (d.turret === 'wedge') {
      // spaced wedge add-on armour: an arrowhead plate in front of each cheek, its top sloping down to the tip
      for (const s of [-1, 1]) {
        const xi = cx + s * U(0.42), xo = cx + s * (W / 2 - U(0.02)), tip = V(cx + s * W * 0.26, 0, zf + U(0.85)), back = zf - cf * 0.4;
        const lo = [V(xi, y0 + U(0.06), zf + U(0.02)), V(tip.x, y0 + U(0.12), tip.z), V(xo, y0 + U(0.06), back)];
        const hi = [V(xi, y1 + U(0.02), zf - U(0.02)), V(tip.x, y1 - U(0.28), tip.z - U(0.05)), V(xo, y1 - U(0.02), back - U(0.1))];
        parts.push(loft([lo, hi], PAINT));
      }
    }
  }
  if (bustle) { // ammunition bustle: narrower, lower, overhanging the engine deck
    const bw = W * 0.92 / 2, b0 = 1.8, b1 = y1 - U(0.04), zf2 = F.zm + U(0.15);
    const pl = (y, inn) => [V(cx - bw + inn, y, zf2), V(cx + bw - inn, y, zf2), V(cx + bw - inn, y, zr + U(0.12) + inn), V(cx + bw - inn - U(0.1), y, zr + inn), V(cx - bw + inn + U(0.1), y, zr + inn), V(cx - bw + inn, y, zr + U(0.12) + inn)];
    parts.push(loft([pl(b0, U(0.08)), pl(b0 + U(0.08), 0), pl(b1, U(0.03))], PAINT));
    // stowage rails round the bustle
    parts.push(box(d.tw * 0.9, 0.04, 0.04, cx, b1 + U(0.12), zr - U(0.02), METAL));
    for (const s of [-1, 1]) parts.push(box(0.04, 0.04, (F.zm - zr) * S * 0.9, cx + s * (bw + U(0.02)), b1 + U(0.12), (F.zm + zr) / 2, METAL));
  }
  // roof equipment: commander's cupola (right, rear of the ring), loader's hatch (left), gunner's sight (right front)
  const roof = d.turret === 'cast' ? y1 - U(0.02) : y1;
  const rx = (dx) => cx + dx;
  parts.push(cyl(0.42, 0.16, rx(-W * 0.24), roof + U(0.08), cz - U(0.35), PAINT, 18));
  parts.push(cyl(0.36, 0.05, rx(-W * 0.24), roof + U(0.18), cz - U(0.35), PAINT, 18));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; parts.push(box(0.09, 0.06, 0.05, rx(-W * 0.24) + Math.sin(a) * U(0.4), roof + U(0.12), cz - U(0.35) + Math.cos(a) * U(0.4), GLASS, 0, a)); }
  parts.push(cyl(0.34, 0.05, rx(W * 0.24), roof + U(0.025), cz - U(0.4), PAINT, 16));
  const gx = rx(-W * 0.22), gz = Math.min(zf - U(0.35), cz + U(1.0));
  parts.push(box(0.36, 0.26, 0.46, gx, roof + U(0.13), gz, PAINT));
  parts.push(box(0.26, 0.14, 0.02, gx, roof + U(0.15), gz + U(0.235), GLASS));
  // smoke grenade launchers: a bank of 4 tubes on each side of the front, pointing forward and up
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const g = new THREE.CylinderGeometry(U(0.045), U(0.045), U(0.24), 10); g.rotateX(Math.PI / 2 - 0.45); g.rotateY(s * 0.5);
    g.translate(cx + s * (W / 2 - U(0.18)) - s * U(i * 0.1), roof + U(0.06), zf - U(0.55) - U(i * 0.03)); parts.push(prep(g, METAL));
  }
  // antennas
  for (const s of [-1, 1]) parts.push(cyl(0.012, 1.6, cx + s * W * 0.36, roof + U(0.8), (bustle ? F.zm : zr) + U(0.25), DARK, 6));
  return { geo: merge(parts), F };
}
// gun mantlet for the procedural turrets (gun frame, moves with elevation)
export function buildMantlet(d, P, F) {
  const cal = gunStats(d).cal / 1000, w = 0.42 + cal * 2.6, h = 0.42 + cal * 1.0, x = P.gunPivot.x, y = P.gunPivot.y;
  const z1 = Math.max(F.zf, P.gunPivot.z) + U(0.22), z0 = P.gunPivot.z - U(0.25), V = (a, b, c) => new THREE.Vector3(a, b, c);
  const r = (z, s) => [V(x - U(w / 2) * s, y - U(h / 2) * s, z), V(x + U(w / 2) * s, y - U(h / 2) * s, z), V(x + U(w / 2) * s, y + U(h / 2) * s, z), V(x - U(w / 2) * s, y + U(h / 2) * s, z)];
  return { geo: merge([loft([r(z0, 1), r(z1 - U(0.12), 1), r(z1, 0.82)], PAINT)]), z1, w: U(w), h: U(h) };
}

// ---------------------------------------------------------------------------------------------- profile
const TURRET_PLATE_IDS = new Set(['turret', 'cheekL', 'cheekR', 'bustle', 'mantlet', 'barrel', 'gps', 'cits']);
const scaleT = (t, k) => { const o = {}; for (const f in t) o[f] = Math.round(t[f] * (k[f] !== undefined ? k[f] : 1)); return o; };
function designProfile(P0, d, geo) {
  const a = d.arm, st = designStats(d);
  // hull armour: thickness ratios against the stock values
  const kh = { f: a.hf / 330, s: a.hs / 65, b: a.hb / 32 };
  let plates = P0.plates.map(p => {
    if (p.part !== 'hull' || p.type !== 'main' || p.weak || p.skirt) return p;
    if (p.id === 'hull' || p.id === 'roof') return { ...p, t: scaleT(p.t, kh) };
    if (p.id === 'glacis') return { ...p, t: scaleT(p.t, { f: kh.f, b: kh.f, s: kh.f, u: kh.f, d: kh.f }) };
    if (p.id === 'sponL' || p.id === 'sponR') return { ...p, t: scaleT(p.t, { s: kh.s, b: kh.b }) };
    return p;
  });
  const kt = { f: a.tf / 600, s: a.ts / 250, b: a.tb / 60, u: a.tu / 50 };
  let modules = P0.modules;
  const P = { ...P0 };
  if (d.turret === 'orig') {
    plates = plates.map(p => p.part === 'turret' && p.type === 'main' && !p.weak ? { ...p, t: scaleT(p.t, kt) } : p);
  } else {
    const F = geo.F, W = F.W, mz = geo.mantlet;
    plates = plates.filter(p => !TURRET_PLATE_IDS.has(p.id));
    const sf = d.turret === 'cast' ? 45 : d.turret === 'wedge' ? 20 : d.slopeF, ss = d.turret === 'cast' ? 30 : d.slopeS;
    const zMainR = d.bustle && d.tr > 1.3 ? F.zm : F.zr;
    plates.push({ id: 'turret', part: 'turret', min: [F.cx - W / 2, 1.71, zMainR], max: [F.cx + W / 2, F.y1, F.zf], t: { f: a.tf, s: a.ts, b: a.tb, u: a.tu, d: 120 }, slope: { f: sf, s: ss }, type: 'main', zone: 'Turret' });
    if (d.turret === 'wedge') plates.push({ id: 'wedge', part: 'turret', min: [F.cx - W / 2, F.y0, F.zf], max: [F.cx + W / 2, F.y1, F.zf + U(0.85)], t: { f: 160, s: 60, b: 60, u: 40, d: 40 }, slope: { f: 58 }, type: 'main', zone: 'Armor baji' });
    if (d.bustle && d.tr > 1.3) plates.push({ id: 'bustle', part: 'turret', min: [F.cx - W * 0.46, 1.8, F.zr], max: [F.cx + W * 0.46, F.y1 - U(0.04), F.zm], t: { f: 60, b: a.tb * 0.5, s: Math.min(a.ts, 60), u: Math.min(a.tu, 30), d: 40 }, type: 'main', zone: 'Bustle (rak amunisi)' });
    plates.push({ id: 'mantlet', part: 'gun', min: [P0.gunPivot.x - mz.w / 2, P0.gunPivot.y - mz.h / 2, P0.gunPivot.z - U(0.25)], max: [P0.gunPivot.x + mz.w / 2, P0.gunPivot.y + mz.h / 2, mz.z1], t: { f: Math.round(a.tf * 0.85), b: 300, s: 250, u: 250, d: 250 }, type: 'main', module: 'breech', zone: 'Mantlet' });
    plates.push({ id: 'gps', part: 'turret', min: [F.cx - W * 0.22 - U(0.2), F.y1, Math.min(F.zf - U(0.35), F.cz + U(1.0)) - U(0.25)], max: [F.cx - W * 0.22 + U(0.2), F.y1 + U(0.28), Math.min(F.zf - U(0.35), F.cz + U(1.0)) + U(0.25)], t: { f: 20, b: 20, s: 20, u: 20, d: 20 }, type: 'ext', module: 'optics', zone: 'Optik penembak' });
    // turret modules kept inside the new shell: crew and breech clamped to the turret, the ready rack in the bustle
    // (or in the rear of the turret when it has none)
    const x0 = F.cx - W / 2 + U(0.12), x1 = F.cx + W / 2 - U(0.12), zr0 = zMainR + U(0.1), zf0 = F.zf - U(0.1);
    modules = P0.modules.map(m => {
      if (m.part !== 'turret') return m;
      if (m.id === 'ammoRack') return d.bustle && d.tr > 1.3 ? { ...m, min: [F.cx - W * 0.4, 1.85, F.zr + U(0.12)], max: [F.cx + W * 0.4, F.y1 - U(0.08), F.zm - U(0.05)] } : { ...m, min: [F.cx - W * 0.35, 1.85, zr0], max: [F.cx + W * 0.35, F.y1 - U(0.08), zr0 + U(0.6)] };
      const c = v => [Math.min(x1, Math.max(x0, v[0])), v[1], Math.min(zf0, Math.max(zr0, v[2]))];
      return { ...m, min: c(m.min), max: c(m.max).map((v, i) => i === 1 ? Math.min(v, F.y1 - U(0.02)) : v) };
    });
    P.sight = new THREE.Vector3(F.cx - W * 0.22, F.y1 + U(0.25), Math.min(F.zf - U(0.35), F.cz + U(1.0)));
    P.bustle = new THREE.Vector3(F.cx, F.y1 + U(0.05), d.bustle ? (F.zr + F.zm) / 2 : zMainR + U(0.4));
  }
  // barrel plate & muzzle from the generated gun
  const b = geo.barrel;
  plates = plates.filter(p => p.id !== 'barrel');
  plates.push({ id: 'barrel', part: 'barrel', min: [P0.gunPivot.x - b.rOut, P0.gunPivot.y - b.rOut, b.z0], max: [P0.gunPivot.x + b.rOut, P0.gunPivot.y + b.rOut, b.muzzleZ], t: { f: 50, b: 50, s: 50, u: 50, d: 50 }, type: 'ext', module: 'barrel', zone: 'Laras meriam' });
  P.plates = plates; P.modules = modules;
  P.muzzle = new THREE.Vector3(P0.gunPivot.x, P0.gunPivot.y, b.muzzleZ);
  P.design = { stats: st, d };
  P.id = 'b'; // same hull and running gear as the M1 ('b' shaders, grime, cache keys)
  return P;
}

// a complete tank model ({ parts, prof, trackUV }) for a design, from the stock M1 model; cached per design
const cache = new Map();
export function designModel(base, d0) {
  const d = sanitize(d0), key = JSON.stringify({ ...d, on: true });
  if (cache.has(key)) return cache.get(key);
  const P0 = base.prof, mat = base.parts.hull.geos[0].mat, parts = { ...base.parts };
  const geo = {};
  let z0 = 2.55; // barrel root: the stock mantlet face
  if (d.turret !== 'orig') {
    const t = buildTurret(d, P0); geo.F = t.F;
    parts.turret = { geos: [{ geo: t.geo, mat, mi: 0 }] };
    const m = buildMantlet(d, P0, t.F); geo.mantlet = m; z0 = m.z1 - 0.02;
    parts.mantlet = { geos: [{ geo: m.geo, mat, mi: 0 }] };
  }
  const br = buildBarrel(d, P0, z0); geo.barrel = { ...br, z0 };
  parts.barrel = { geos: [{ geo: br.geo, mat, mi: 0 }] };
  for (const k of ['turret', 'mantlet', 'barrel']) for (const g of parts[k].geos) g.geo.computeBoundingBox();
  const M = { parts, trackUV: base.trackUV, prof: designProfile(P0, d, geo) };
  if (cache.size > 12) cache.delete(cache.keys().next().value);
  cache.set(key, M); return M;
}
