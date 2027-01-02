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
import { LOADERS } from './loadkit.js';
import { share } from './diet.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { casingOf, findPort, portGeo, howitzerGeo, drumGeo, drumDims, rackDims, pickDims } from './breech.js';
import { RHEIN_AT } from './rhein.js';
const F88_RACK = [-0.3, 0.65]; // the ready rounds beside the gun: they turn with it
import { splitGeo, splitProf } from './emplace.js';
import { foldProf } from './foldbed.js';
import { GUNS, gunOf, gunStats, buildBarrel, rocketGeo, openOnly } from './design.js';
import { KARL_X, karlMount, karlCradle, karlTube, karlHull, karlArms, strvArms, flakShield, flakMount, flakCradle, buflaBody, strvKit, strvTube, layingGear, ammoDeck, flakSlots, FLAK_BZ, KARL_RAIL, KARL_CRANE, karlCrane, karlGate } from './spg2.js';
import { skirtKit } from './skirts.js';
import { lidGeo, cutPrism, cutWell as cutHatch, wellGeo } from './hatch.js';
import { stKit } from './stkit.js';
import { OWN_T, ownSecs, ownPlace, ownFront, turretKit, mantKit, hullKit, isMbt, mbtExhaust, mbtCage, hullBars, wedges } from './ww2.js';
import { PACK, PACK_T, PACK_PRESETS, PACK_WHEELS, isPack, packBarrel, packDisc, packEmplace, packFold, packSpade, packJacks, packPost, packLegs, packEnd, packGun2, packHull, packMap, packPlace, packSecs } from './pack.js';
import { kitOf, mountH } from './kits.js';
import { truckKit, truckSpade, truckUnder } from './artytruck.js';
import { HATCH } from './pack-rec.js';
import { tagAer, whipGeo } from './aerial.js';
import { buildGuns, cleanGuns } from './xguns-build.js';
import { RECO, recoMass, recoOpt, bergKit, famoBody, famoKit, mg34Geo } from './recokit.js';
import { quadOf, quadMaxTw, beamGeo, boatSecs, soften } from './o279.js';
import { turretCage, tailCage, brickRows, brickRings, hitTris } from './cage.js';
import { hasStock, hullMap, hullSecs, hullSkin, turretMap, turretSecs, turretSkin, shieldSkin, wheelSkin, bustleOf, EXHAUST } from './m1.js';
import { HALF_CABS, halfBody, mgPlace, mgGeo, spgMount, spgRams, spgCradle, spgSpade, wideCab } from './spg.js';
import { ramSet } from './rams.js';
import { buildCab, pane } from './cabin.js';
import { glaze } from './glaze.js';
import { ADD_KINDS, ADD_LIM, hullAdd, turretAdd, turEnd, bulge } from './addarmor.js';

const S = 0.92, K = 1 / S; // model units <-> metres (tank.js)
const D2R = Math.PI / 180;

// ------------------------------------------------------------------------------------------------- catalogues
// kW, rated rpm, dry mass t, type (turbine | diesel | petrol)
export const ENGINES = {
  p4hd: { name: 'Panhard 4 HD (bensin, 90 hp)', kW: 67, rpm: 4700, t: 0.16, type: 'petrol', note: 'Mesin boxer 4 silinder berpendingin udara Panhard AML.' },
  rootes: { name: 'Rootes 4,1 L 6 silinder (bensin, 90 hp)', kW: 67, rpm: 3200, t: 0.4, type: 'petrol', note: 'Mesin Humber Super Snipe di panser Humber.' },
  b80: { name: 'Rolls-Royce B80 Mk 6A 8 silinder (bensin, 170 hp)', kW: 127, rpm: 3750, t: 0.45, type: 'petrol', note: 'Mesin 8 silinder segaris FV601 Saladin.' },
  d6pick: { name: 'Diesel 4,2 L 6 silinder (129 hp)', kW: 96, rpm: 3800, t: 0.36, type: 'diesel', note: 'Mesin diesel 6 silinder segaris pikap technical.' },
  d4pick: { name: 'Diesel 2,5 L 4 silinder (102 hp)', kW: 75, rpm: 3600, t: 0.24, type: 'diesel', note: 'Mesin diesel 4 silinder pikap technical yang lebih baru.' },
  gm62: { name: 'GM V8 6,2 L (diesel, 150 hp)', kW: 112, rpm: 3600, t: 0.33, type: 'diesel', note: 'Mesin V8 diesel Humvee M1025.' },
  dd6v53: { name: 'Detroit Diesel 6V53T (diesel, 275 hp)', kW: 205, rpm: 2800, t: 0.78, type: 'diesel', note: 'V6 dua tak turbo LAV-25.' },
  zf10: { name: 'Mitsubishi 10ZF V10 (diesel, 720 hp)', kW: 530, rpm: 2200, t: 2.0, type: 'diesel', note: 'V10 dua tak berpendingin udara Type 74.' },
  ren307: { name: 'Renault 6 silinder (bensin, 307 hp)', kW: 226, rpm: 1900, t: 0.75, type: 'petrol', note: 'Mesin 6 silinder 16,5 L Char B1 bis.' },
  gm87: { name: 'GM 153 (bensin, 87 hp)', kW: 65, rpm: 4600, t: 0.2, type: 'petrol', note: 'Mesin 4 silinder 2,5 L Eland-90.' },
  laf80: { name: 'Laffly 4 silinder (bensin, 80 hp)', kW: 60, rpm: 2400, t: 0.4, type: 'petrol', note: 'Mesin truk Laffly 80 AM. Massa perkiraan.' },
  bus80: { name: 'Daimler-Benz M09 6 silinder (bensin, 80 hp)', kW: 60, rpm: 2800, t: 0.38, type: 'petrol', note: 'Mesin truk Daimler-Benz di panser Landsverk L181. Massa perkiraan.' },
  gaz41: { name: 'GAZ-41 V8 (bensin, 140 hp)', kW: 103, rpm: 3400, t: 0.27, type: 'petrol', note: 'V8 5,5 L di ekor BRDM-2.' },
  gmc270: { name: '2x GMC 270 (bensin, 194 hp)', kW: 145, rpm: 3000, t: 0.62, type: 'petrol', note: 'Dua mesin truk GMC 6 silinder di ekor Staghound.' },
  vw5t: { name: 'VW/Audi 5 silinder turbo (diesel, 87 PS)', kW: 64, rpm: 4500, t: 0.2, type: 'diesel', note: 'Mesin mobil 2 liter di Wiesel 1. Kecil, tetapi kendaraannya hanya 2,8 ton.' },
  horch35: { name: 'Horch 3,5 L V8 (bensin, 75 PS)', kW: 55, rpm: 3600, t: 0.3, type: 'petrol', note: 'V8 mobil Horch di belakang Sd.Kfz. 222.' },
  p12h: { name: 'Panhard 12H 6000 (bensin, 200 hp)', kW: 149, rpm: 3700, t: 0.36, type: 'petrol', note: 'Boxer 12 silinder setinggi 23 cm yang terbaring di bawah turret EBR.' },
  man220: { name: 'MAN D2356 (diesel, 220 hp)', kW: 164, rpm: 2200, t: 0.7, type: 'diesel', note: 'Diesel 6 silinder panser VAB.' },
  midr: { name: 'Renault MIDR 06.20.45 (diesel, 320 hp)', kW: 239, rpm: 2500, t: 0.75, type: 'diesel', note: 'Diesel turbo 6 silinder Pindad Anoa.' },
  bf12: { name: 'Deutz BF12L513FC (diesel, 525 hp)', kW: 391, rpm: 2300, t: 1.15, type: 'diesel', note: 'Diesel V12 berpendingin udara G6 Rhino.' },
  white160: { name: 'White 160AX (bensin, 147 hp)', kW: 110, rpm: 3000, t: 0.5, type: 'petrol', note: 'Mesin 6 silinder half-track M3.' },
  c13: { name: 'Caterpillar C13 (diesel, 711 hp)', kW: 530, rpm: 2100, t: 1.3, type: 'diesel', note: 'Diesel turbo 6 silinder 12,5 L di tank Harimau.' },
  yamz238: { name: 'YaMZ-238V V8 (diesel, 240 hp)', kW: 176, rpm: 2100, t: 1.08, type: 'diesel', note: 'Diesel V8 pengangkut lapis baja MT-LB.' },
  c7: { name: 'Caterpillar C7 (diesel, 350 hp)', kW: 261, rpm: 2400, t: 0.6, type: 'diesel', note: 'Diesel 6 silinder kendaraan roda 8x8 ringan (Stryker).' },
  r975: { name: 'Continental R-975 radial (bensin, 400 hp)', kW: 298, rpm: 2400, t: 0.52, type: 'petrol', note: 'Mesin radial 9 silinder pesawat, di M4 dan M4A1 Sherman.' },
  gm6046: { name: 'GM 6046 (2x diesel 6-71, 410 hp)', kW: 306, rpm: 2100, t: 1.6, type: 'diesel', note: 'Dua mesin diesel truk digabung, di M4A2 Sherman.' },
  spa15tb: { name: 'SPA 15TB M41 V8 (bensin, 145 hp)', kW: 108, rpm: 2400, t: 0.55, type: 'petrol', note: 'V8 11,9 L Semovente 90/53, mesinnya di depan meriam.' },
  gaf: { name: 'Ford GAF V8 (bensin, 500 hp)', kW: 373, rpm: 2600, t: 0.72, type: 'petrol', note: 'V8 18 L Pershing, dipakai juga di T28: 86 ton ditarik 500 hp, jadi sangat lambat.' },
  gaa: { name: 'Ford GAA V8 (bensin, 500 hp)', kW: 373, rpm: 2600, t: 0.67, type: 'petrol', note: 'V8 18 L, M4A3 Sherman.' },
  d9b: { name: 'Volvo D9B (diesel, 340 hp)', kW: 250, rpm: 2200, t: 1.0, type: 'diesel', note: 'Diesel 6 silinder segaris 9,4 L sasis Volvo A30D, dipakai Archer.' },
  yamz8492: { name: 'YaMZ-8492.10 V8 (diesel, 500 hp)', kW: 368, rpm: 1900, t: 1.25, type: 'diesel', note: 'Diesel V8 17,2 L sasis BAZ 8x8, dipakai Malva dan Koalitsiya-KSh.' },
  kamaz740: { name: 'KamAZ-740.632 V8 (diesel, 400 hp)', kW: 294, rpm: 1900, t: 1.0, type: 'diesel', note: 'Diesel V8 11,8 L sasis KamAZ-6560 8x8.' },
  tatra12: { name: 'Tatra T3C V8 (diesel, 402 hp)', kW: 300, rpm: 1800, t: 1.1, type: 'diesel', note: 'Diesel V8 berpendingin udara 12,7 L sasis Tatra, dipakai Bohdana.' },
  d12a: { name: 'D-12A-525A V12 (diesel, 525 hp)', kW: 386, rpm: 2000, t: 1.0, type: 'diesel', note: 'Diesel V12 38,9 L truk MAZ-543, turunan V-2.' },
  v2: { name: 'V-2-34 V12 (diesel, 500 hp)', kW: 368, rpm: 1800, t: 0.75, type: 'diesel', note: 'Diesel aluminium 38,9 L (T-34).' },
  jxd: { name: 'Hercules JXD 6 silinder (bensin, 86 hp)', kW: 64, rpm: 2800, t: 0.4, type: 'petrol', note: 'Mesin 5,2 L truk Studebaker US6, pembawa roket Katyusha. Massa perkiraan.' },
  l8v: { name: 'Büssing-NAG L8V-G V8 (bensin, 155 PS)', kW: 114, rpm: 3000, t: 0.55, type: 'petrol', note: 'V8 7,9 L Sd.Kfz. 232 (8 Rad). Massa perkiraan.' },
  spa228: { name: 'SPA 228 (bensin, 250 hp)', kW: 186, rpm: 2400, t: 0.75, type: 'petrol', note: 'Mesin Semovente 149/40. Massa perkiraan.' },
  mb503: { name: 'Daimler-Benz MB 503 A V12 (bensin, 590 PS)', kW: 434, rpm: 1850, t: 1.1, type: 'petrol', note: 'V12 Karl-Gerät: 124 ton ditarik 590 PS, jadi sangat lambat. Massa perkiraan.' },
  k60gt: { name: 'Rolls-Royce K60 + turbin Caterpillar 553 (730 hp)', kW: 545, rpm: 3000, t: 1.3, type: 'turbine', aux: 'k60', note: 'Strv 103B: diesel 240 hp untuk membidik dan bergerak pelan, turbin gas 490 hp untuk melaju. Massa perkiraan.' },
  k60: { name: 'Rolls-Royce K60 (diesel, 240 hp)', kW: 179, rpm: 2400, t: 0.76, type: 'diesel', note: 'Diesel 6 silinder dua tak dengan piston berhadapan, mesin kecil Strv 103. Massa perkiraan.' },
  l12150: { name: '12150L V12 (diesel, 520 hp)', kW: 382, rpm: 2000, t: 0.9, type: 'diesel', note: 'Salinan V-54 di sasis Type 59, dipakai Koksan.' },
  v2is: { name: 'V-2-IS V12 (diesel, 520 hp)', kW: 382, rpm: 2000, t: 0.85, type: 'diesel', note: 'V-2 untuk ISU-152. Massa perkiraan.' },
  v44: { name: 'V-44 V12 (diesel, 520 hp)', kW: 382, rpm: 1800, t: 0.78, type: 'diesel', note: 'Turunan V-2 yang dipasang melintang di T-44.' },
  v54: { name: 'V-54 V12 (diesel, 520 hp)', kW: 382, rpm: 2000, t: 0.9, type: 'diesel', note: 'Diesel melintang T-54, dikembangkan menjadi V-55.' },
  v55: { name: 'V-55V V12 (diesel, 580 hp)', kW: 427, rpm: 2000, t: 0.92, type: 'diesel', note: 'Diesel V12 T-62, turunan V-2.' },
  v2k: { name: 'V-2K V12 (diesel, 600 hp)', kW: 441, rpm: 2000, t: 0.75, type: 'diesel', note: 'V-2 dengan putaran lebih tinggi (KV-1, KV-2).' },
  meteor: { name: 'Rolls-Royce Meteor V12 (bensin, 650 hp)', kW: 485, rpm: 2550, t: 0.74, type: 'petrol', note: 'Turunan Merlin (Cromwell, Centurion).' },
  hl42: { name: 'Maybach HL42 TUKRM 6 silinder (bensin, 100 PS)', kW: 74, rpm: 2800, t: 0.42, type: 'petrol', note: 'Mesin 4,2 L half-track ringan dan sWS.' },
  hl62: { name: 'Maybach HL62 TUK 6 silinder (bensin, 140 PS)', kW: 103, rpm: 2600, t: 0.52, type: 'petrol', note: 'Mesin 6,2 L Sd.Kfz. 7.' },
  hl85: { name: 'Maybach HL85 V12 (bensin, 185 PS)', kW: 136, rpm: 2600, t: 0.9, type: 'petrol', note: 'V12 8,5 L half-track berat Sd.Kfz. 8.' },
  hl108: { name: 'Maybach HL108 TR V12 (bensin, 270 PS)', kW: 199, rpm: 3000, t: 0.92, type: 'petrol', note: 'V12 10,8 L half-track 18 ton Sd.Kfz. 9.' },
  hl120: { name: 'Maybach HL120 TRM V12 (bensin, 300 PS)', kW: 221, rpm: 3000, t: 0.92, type: 'petrol', note: 'V12 11,9 L Panzer III, Panzer IV, StuG dan turunannya.' },
  hl116: { name: 'Maybach HL116 6 silinder (bensin, 300 PS)', kW: 221, rpm: 3000, t: 0.8, type: 'petrol', note: 'Mesin Sturer Emil. Massa perkiraan.' },
  mb517: { name: 'Mercedes-Benz MB 517 V12 (diesel, 1.200 PS)', kW: 883, rpm: 2500, t: 1.9, type: 'diesel', note: 'Diesel purwarupa Maus, menggerakkan generator listrik. Massa perkiraan.' },
  tatra103: { name: 'Tatra 103 V12 (diesel, 210 PS)', kW: 155, rpm: 2250, t: 0.75, type: 'diesel', note: 'Diesel V12 berpendingin udara Puma. Massa perkiraan.' },
  praga150: { name: 'Praga AC 6 silinder (bensin, 150 PS)', kW: 110, rpm: 2600, t: 0.6, type: 'petrol', note: 'Mesin Panzer 38(t) 7,8 L di Grille. Massa perkiraan.' },
  praga: { name: 'Praga AC/2 6 silinder (bensin, 160 PS)', kW: 118, rpm: 2800, t: 0.6, type: 'petrol', note: 'Mesin Hetzer 7,8 L. Massa perkiraan.' },
  hotch: { name: 'Hotchkiss 6 silinder (bensin, 120 PS)', kW: 88, rpm: 2800, t: 0.5, type: 'petrol', note: 'Mesin tank Hotchkiss H39 6 L. Massa perkiraan.' },
  bedford: { name: 'Bedford Twin-Six (bensin, 350 hp)', kW: 261, rpm: 2200, t: 1.1, type: 'petrol', note: '12 silinder mendatar 21,3 L Churchill. Massa perkiraan.' },
  g200: { name: 'Wright G-200 radial (bensin, 800 hp)', kW: 597, rpm: 2300, t: 0.95, type: 'petrol', note: 'Mesin radial 9 silinder M6. Massa perkiraan.' },
  v11: { name: 'V-11-IS-3 V12 (diesel, 520 hp)', kW: 382, rpm: 2200, t: 0.85, type: 'diesel', note: 'Turunan V-2 untuk IS-3. Massa perkiraan.' },
  hl230z: { name: '2x Maybach HL230 P30 (bensin, 1.400 PS)', kW: 1030, rpm: 3000, t: 2.4, type: 'petrol', note: 'Dua mesin Panther, satu di tiap sasis.' },
  hl230: { name: 'Maybach HL230 P30 V12 (bensin, 700 PS)', kW: 515, rpm: 3000, t: 1.2, type: 'petrol', note: 'V12 23 L, 1.200 kg (Panther, Tiger II).' },
  mtu8v: { name: 'MTU 8V199 TE20 (diesel, 720 hp)', kW: 530, rpm: 2600, t: 1.0, type: 'diesel', note: 'Diesel V8 kendaraan roda 8x8 berat (Boxer).' },
  avds2: { name: 'Continental AVDS-1790-2 (diesel, 750 hp)', kW: 560, rpm: 2400, t: 2.22, type: 'diesel', note: 'V12 berpendingin udara (M60), 2.223 kg.' },
  dd8v71: { name: 'Detroit Diesel 8V71T (diesel, 405 hp)', kW: 302, rpm: 2300, t: 1.1, type: 'diesel', note: 'V8 dua langkah meriam gerak sendiri M107, M109, M110.' },
  sy31: { name: 'Mitsubishi 6SY31WA (diesel, 600 hp)', kW: 441, rpm: 2300, t: 1.2, type: 'diesel', note: 'Diesel 6 silinder Type 99. Massa perkiraan.' },
  dg8m: { name: '2DG-8M (diesel, 1.000 hp)', kW: 735, rpm: 2400, t: 1.5, type: 'diesel', note: 'Diesel 16 silinder mendatar Object 279. Massa perkiraan.' },
  v84b: { name: 'V-84B (diesel, 840 hp)', kW: 618, rpm: 2000, t: 1.02, type: 'diesel', note: 'V12 2S7M Malka, turunan mesin T-72.' },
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
  bkp7: { name: 'BKP planet 7M/1R (T-72)', f: 7, r: 1, span: 8.2, tc: 1, eff: 0.86, t: 1.7, pivot: 0.7, note: 'Dua gearbox planet di sisi mesin: kemudi dengan beda gigi.' },
  hswl354: { name: 'Renk HSWL 354 4M/2R', f: 4, r: 2, span: 6, tc: 2.0, eff: 0.76, t: 2.3, pivot: 1, note: 'Powershift hidrostatik (Leopard 2).' },
  gm3: { name: 'Hidromekanik 3M/1R (Object 279)', f: 3, r: 1, span: 4.4, tc: 2.1, eff: 0.76, t: 2.0, pivot: 1, note: 'Tiga gigi dengan konverter torsi. Massa perkiraan.' },
  x300: { name: 'Otomatis X300 (4M/2R)', f: 4, r: 2, span: 5, tc: 2.3, eff: 0.85, t: 1.4, pivot: 1, note: 'Transmisi otomatis lintas-kemudi untuk tank sedang, bisa berputar di tempat.' },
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
export const isCas = type => type === 'casemate' || !!(OWN_T[type] && OWN_T[type].cas); // a gun in the hull's own superstructure
export const DRIVES = { track: 'Rantai', wheel: 'Roda', half: 'Half-track' };
export const TURRET_TYPES = { box: 'Dilas (kotak)', cast: 'Cor (bulat)', casemate: 'Kasemat (tanpa turret)', open: 'Dudukan terbuka (artileri)', m1: 'M1 Abrams (bentuk asli)', kv2: 'KV-2 (bentuk asli)', t34: 'T-34/76 segi enam (bentuk asli)', o279: 'Object 279 cor pipih (bentuk asli)', t62: 'T-62 cor bulat (bentuk asli)', t72: 'T-72B3 (bentuk asli)', leo2: 'Leopard 2A4 (bentuk asli)', ...Object.fromEntries(Object.values(PACK).map(p => [p.id, p.name + ' (bentuk asli)'])) };
export const FENDERS = { round: 'Bulat (mengikuti roda)', box: 'Kotak', none: 'Tanpa fender' };
// road wheels of a tracked vehicle: one row, or neighbouring axles' discs lying in different planes so big wheels overlap
export const QUADS = { two: 'Dua rantai', four: 'Empat rantai (Object 279)' };
export const LAYS = { single: { name: 'Biasa (sebaris)' }, inter: { name: 'Selang-seling (Tiger I)', note: 'Piringan tiap gandar menyelip di antara piringan gandar sebelahnya.' }, over: { name: 'Tumpang tindih (Tiger II)', note: 'Bergantian: satu gandar di sisi luar dan dalam, gandar berikutnya di tengah.' }, bogie: { name: 'Bogie berpasangan (Sherman)', note: 'Roda kecil berpasangan pada bogie luar lambung dengan pegas volut di tengahnya; tiap bogie punya satu rol penahan rantai. Jumlah roda selalu genap.' } };
// what the road wheels of a tracked vehicle look like
export const WHEELS = { dish: { name: 'Pelat datar' }, spoke: { name: 'Jari-jari (Sherman awal)' }, stamp: { name: 'Cekung pres (Sherman akhir)' }, holes: { name: 'Berlubang (T-34)' }, kv: { name: 'Baja berpegas dalam (KV)' }, m1: { name: 'M1 Abrams' }, star: { name: 'Bintang lima (T-62)' }, t72: { name: 'Pelek berusuk (T-72)' }, leo: { name: 'Pelek cekung berbaut (Leopard 2)' }, ...Object.fromEntries(Object.entries(PACK_WHEELS).map(([k, name]) => [k, { name }])) };
export const SIDEKITS = { full: 'Lengkap', plain: 'Panel polos', none: 'Tanpa' }; // between the wheels
// the long plate beside a hull without sponsons, over the tracks; a bonneted lorry's bumper and its front wings
export const PLATES = { edge: 'Pelat pres bertepi bulat', step: 'Pelat pres dengan pijakan', flat: 'Pelat datar', none: 'Tanpa fender rantai' };
export const PLATE_ENDS = { flat: 'Rata', slope: 'Miring turun', round: 'Melengkung' };
export const BUMPERS = { std: 'Profil U', slab: 'Pelat baja tebal', tube: 'Pipa', none: 'Tanpa bumper' };
export const WINGS = { full: 'Lengkap', wing: 'Tanpa pijakan pintu', none: 'Tanpa sepatbor' };
export const CABS = { hatch: 'Palka rata', cabin: 'Kabin menonjol', truck: 'Kabin truk', bonnet: 'Truk bermoncong (PD II)', wide: 'Kabin lebar (2S7)', strv: 'Baji tanpa turret (Strv 103)', m1: 'Bodi M1 Abrams (bentuk asli)', kv: 'Pelat depan tegak (KV)', t34: 'Palka di pelat depan (T-34)', o279: 'Bodi perahu Object 279 (bentuk asli)', t62: 'Bodi T-62 (bentuk asli)', t72: 'Bodi T-72B3 (bentuk asli)', leo2: 'Bodi Leopard 2A4 (bentuk asli)', ...Object.fromEntries(Object.entries(HALF_CABS).map(([k, n]) => [k, 'Bodi half-track ' + n])), ...Object.fromEntries(Object.values(PACK).map(p => [p.id, 'Bodi ' + p.name + ' (bentuk asli)'])) };
export const isHalfCab = bp => !!HALF_CABS[bp.hull.cab];
// the vehicle has mudguards of its own over its wheels
export const ownWings = bp => bp.drive !== 'track' && (isHalfCab(bp) || isPack(bp.hull.cab) || bp.drive === 'half' && bp.hull.cab === 'bonnet' && (!bp.run.bm || bp.run.bm.wg !== 'none'));
export const ARMOR_MATS = { rha: 'Baja RHA', comp: 'Komposit' };

// ------------------------------------------------------------------------------------------------- presets
const T = (o) => o;
// the 6x6 lorry of the Studebaker US6 / ZIS-151 kind under the Katyusha launchers
const KATY = () => ({ drive: 'wheel',
    hull: { L: 6.6, W: 1.3, H: 0.7, clr: 0.55, nose: 0.15, rnose: 0.6, ufA: 60, lfA: 20, urA: 0, lrA: 20, sideA: 0, spon: false, mat: 'rha', t: { uf: 5, lf: 5, side: 5, roof: 5, floor: 5, rear: 5 }, skirt: 0, engFront: true, cab: 'bonnet' },
    run: { n: 3, D: 0.94, tw: 0.34, susp: 'coil', steerAx: 1, halfLen: 0.6, kit: 'none', fender: 'none' },
    eng: 'jxd', trans: 'sync5', vmax: 72,
    tur: { type: 'open', ring: 1.0, W: 1.3, Lf: 0.6, Lr: 0.7, H: 0.95, fA: 0, sA: 0, rA: 0, z: -1.5, bustle: 0, mat: 'rha', t: { f: 5, s: 5, r: 5, u: 5 } },
    crew: { auto: false },
    add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: false, smoke: false } });
export const PRESETS = {
  m1: T({ name: 'M1 Abrams', drive: 'track',
    hull: { L: 7.4, W: 2.0, H: 1.08, clr: 0.44, nose: 0.66, rnose: 0.35, ufA: 77, lfA: 45, urA: 2, lrA: 40, sideA: 0, spon: true, mat: 'comp', t: { uf: 125, lf: 330, side: 65, roof: 45, floor: 30, rear: 32 }, skirt: 65, engFront: false, cab: 'm1' },
    run: { n: 7, D: 0.57, tw: 0.56, susp: 'torsion', steerAx: 1, halfLen: 0.6, wm: 'm1', tl: 6.07, tz: 0.11, rn: 2, se: { rs: 0.262, ri: 0.253, ys: 0.69, yi: 0.71, sf: 0, f: 0.88, r: 0.75 } },
    eng: 'agt1500', trans: 'x1100', vmax: 68,
    tur: { type: 'm1', ring: 1.95, W: 3.2, Lf: 1.75, Lr: 1.25, H: 0.61, fA: 30, sA: 14, rA: 8, z: 0.39, bustle: 1.25, mat: 'comp', t: { f: 500, s: 250, r: 60, u: 50 } },
    gun: { id: 'rh120', L: 44, brake: 'none', evac: 'auto', sleeve: true, mrs: true }, crew: { auto: false }, add: { det: false } }),
  ww2med: T({ name: 'Medium PD II (lereng tajam)', drive: 'track',
    hull: { L: 5.95, W: 1.85, H: 1.2, clr: 0.4, nose: 0.45, rnose: 0.5, ufA: 60, lfA: 53, urA: 47, lrA: 45, sideA: 40, spon: true, mat: 'rha', t: { uf: 45, lf: 45, side: 45, roof: 20, floor: 15, rear: 45 }, skirt: 0, engFront: false },
    run: { n: 5, D: 0.83, tw: 0.5, susp: 'christie', steerAx: 1, halfLen: 0.6 },
    eng: 'v2', trans: 'sync5', vmax: 53,
    tur: { type: 'cast', ring: 1.6, W: 2.2, Lf: 1.2, Lr: 1.35, H: 0.75, fA: 25, sA: 20, rA: 15, z: 0.35, bustle: 0.3, mat: 'rha', t: { f: 90, s: 75, r: 52, u: 20 } },
    gun: { id: 'zis53', L: 54.6, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false } }),
  ww2heavy: T({ name: 'Heavy PD II (kotak tebal)', drive: 'track',
    hull: { L: 6.3, W: 1.85, H: 1.3, clr: 0.47, nose: 0.42, rnose: 0.6, ufA: 10, lfA: 25, urA: 9, lrA: 30, sideA: 0, spon: true, mat: 'rha', t: { uf: 100, lf: 100, side: 80, roof: 25, floor: 25, rear: 80 }, skirt: 0, engFront: false },
    run: { n: 8, D: 0.8, tw: 0.72, susp: 'torsion', steerAx: 1, halfLen: 0.6, lay: 'inter' },
    eng: 'hl230', trans: 'olvar', vmax: 45,
    tur: { type: 'box', ring: 1.85, W: 2.9, Lf: 1.1, Lr: 1.6, H: 0.85, fA: 0, sA: 0, rA: 0, z: 0.2, bustle: 0, mat: 'rha', t: { f: 120, s: 80, r: 80, u: 25 } },
    gun: { id: 'kwk36', L: 56, brake: 'baffle', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false } }),
  kv2: T({ name: 'KV-2', drive: 'track',
    hull: { L: 6.7, W: 1.84, H: 1.3, clr: 0.43, nose: 0.7, rnose: 0.62, ufA: 66, lfA: 28, urA: 35, lrA: 30, sideA: 0, spon: false, mat: 'rha', t: { uf: 75, lf: 75, side: 75, roof: 35, floor: 35, rear: 70 }, skirt: 0, engFront: false, cab: 'kv' },
    run: { n: 6, D: 0.64, tw: 0.7, susp: 'torsion', steerAx: 1, halfLen: 0.6, wm: 'kv', rn: 3, kit: 'none', pl: { k: 'edge', y: 0.05 }, se: { rs: 0.36, ri: 0.34, ys: 0.86, yi: 0.86, sf: 0, f: 0.8, r: 0.8 } },
    eng: 'v2k', trans: 'sync5', vmax: 34,
    tur: { type: 'kv2', ring: 1.54, W: 1.96, Lf: 1.55, Lr: 1.6, H: 1.5, fA: 17, sA: 2, rA: 0, z: 0.1, bustle: 0, mat: 'rha', t: { f: 75, s: 75, r: 75, u: 35 } },
    gun: { id: 'm10t', L: 24, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false, radio: true }, add: { mg: false, spare: false, det: false } }),
  t34: T({ name: 'T-34/76', drive: 'track',
    hull: { L: 5.95, W: 1.85, H: 1.2, clr: 0.4, nose: 0.45, rnose: 0.5, ufA: 60, lfA: 53, urA: 47, lrA: 45, sideA: 40, spon: true, mat: 'rha', t: { uf: 45, lf: 45, side: 45, roof: 20, floor: 15, rear: 45 }, skirt: 0, engFront: false, cab: 't34' },
    run: { n: 5, D: 0.83, tw: 0.5, susp: 'christie', steerAx: 1, halfLen: 0.6, wm: 'holes' },
    eng: 'v2', trans: 'sync5', vmax: 55,
    tur: { type: 't34', ring: 1.44, W: 1.94, Lf: 1.02, Lr: 1.2, H: 0.64, fA: 26, sA: 20, rA: 20, z: 0.42, bustle: 0, mat: 'rha', t: { f: 65, s: 52, r: 52, u: 16 } },
    gun: { id: 'f34', L: 41.5, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false, radio: true }, add: { mg: false, spare: false, det: false } }),
  o279: T({ name: 'Object 279', drive: 'track',
    hull: { L: 6.77, W: 1.84, H: 1.22, clr: 0.45, nose: 0.4, rnose: 0.5, ufA: 60, lfA: 40, urA: 20, lrA: 30, sideA: 20, spon: true, mat: 'rha', t: { uf: 140, lf: 90, side: 100, roof: 40, floor: 20, rear: 50 }, skirt: 0, engFront: false, cab: 'o279' },
    run: { n: 6, D: 0.58, tw: 0.58, susp: 'hydro', steerAx: 1, halfLen: 0.6, wm: 'stamp', quad: true, rn: 3, ro: [-0.31, 0, 0.32], kit: 'none', tl: 5.2, tz: 0.1, se: { rs: 0.25, ri: 0.24, ys: 0.52, yi: 0.52, sf: 0, f: 0.58, r: 0.58 } },
    eng: 'dg8m', trans: 'gm3', vmax: 55,
    tur: { type: 'o279', ring: 2.08, W: 2.5, Lf: 1.5, Lr: 1.55, H: 0.8, fA: 40, sA: 35, rA: 30, z: 0.6, bustle: 0, mat: 'rha', t: { f: 240, s: 190, r: 100, u: 40 } },
    gun: { id: 'm65', L: 60, brake: 'multi', evac: 'auto', sleeve: false, mrs: false }, crew: { auto: false }, add: { mg: false, spare: false, det: false, smoke: false } }),
  t62: T({ name: 'T-62', drive: 'track',
    hull: { L: 6.63, W: 2.04, H: 0.97, clr: 0.43, nose: 0.42, rnose: 0.5, ufA: 60, lfA: 55, urA: 17, lrA: 35, sideA: 0, spon: false, mat: 'rha', t: { uf: 102, lf: 90, side: 56, roof: 20, floor: 15, rear: 40 }, skirt: 0, engFront: false, cab: 't62' },
    run: { n: 5, D: 0.81, tw: 0.58, susp: 'torsion', steerAx: 1, halfLen: 0.6, rn: 0, wm: 'star', kit: 'none', tl: 5.72, tz: 0.04, pl: { bx: 0 }, se: { rs: 0.31, ri: 0.31, ys: 0.66, yi: 0.7, sf: 0, f: 0.8, r: 0.7 } },
    eng: 'v55', trans: 'sync5', vmax: 50,
    tur: { type: 't62', ring: 2.08, W: 2.56, Lf: 1.32, Lr: 1.3, H: 0.8, fA: 40, sA: 35, rA: 30, z: 0.18, bustle: 0, mat: 'rha', t: { f: 214, s: 90, r: 60, u: 25 } },
    gun: { id: 'u5ts', L: 55, brake: 'none', evac: 'auto', sleeve: false, mrs: false }, crew: { auto: false }, add: { mg: true, spare: false, det: false, smoke: false } }),
  t72: T({ name: 'T-72B3', drive: 'track',
    hull: { L: 6.95, W: 2.1, H: 0.95, clr: 0.46, nose: 0.42, rnose: 0.5, ufA: 68, lfA: 58, urA: 12, lrA: 35, sideA: 0, spon: false, mat: 'comp', t: { uf: 225, lf: 210, side: 85, roof: 35, floor: 22, rear: 45 }, skirt: 14, engFront: false, cab: 't72' },
    run: { n: 6, D: 0.75, tw: 0.58, susp: 'torsion', steerAx: 1, halfLen: 0.6, rn: 3, wm: 't72', kit: 'none', tl: 5.55, tz: 0.17, pl: { bx: 0, f: 0.1 }, se: { rs: 0.31, ri: 0.26, ys: 0.62, yi: 0.6, sf: 0, f: 0.6, r: 0.74 } },
    eng: 'v92', trans: 'bkp7', vmax: 60,
    tur: { type: 't72', ring: 2.12, W: 2.7, Lf: 1.3, Lr: 1.35, H: 0.6, fA: 40, sA: 30, rA: 25, z: -0.02, bustle: 0, mat: 'comp', t: { f: 560, s: 330, r: 100, u: 55 } },
    gun: { id: 'a46', L: 48, brake: 'none', evac: 'auto', sleeve: true, mrs: false }, crew: { auto: true }, add: { era: 'k5', slat: true, mg: true, spare: false, det: false, smoke: true } }),
  leo2: T({ name: 'Leopard 2A4', drive: 'track',
    hull: { L: 7.4, W: 2.12, H: 1.16, clr: 0.5, nose: 0.62, rnose: 0.5, ufA: 81, lfA: 50, urA: 4, lrA: 38, sideA: 0, spon: true, mat: 'comp', t: { uf: 60, lf: 320, side: 52, roof: 30, floor: 22, rear: 28 }, skirt: 14, engFront: false, cab: 'leo2' },
    run: { n: 7, D: 0.7, tw: 0.635, susp: 'torsion', steerAx: 1, halfLen: 0.6, rn: 4, wm: 'leo', kit: 'none', tl: 6.35, tz: 0.02, se: { rs: 0.33, ri: 0.29, ys: 0.8, yi: 0.78, sf: 0, f: 0.86, r: 0.74 } },
    eng: 'mb873', trans: 'hswl354', vmax: 72,
    tur: { type: 'leo2', ring: 1.98, W: 2.66, Lf: 1.62, Lr: 2.95, H: 0.83, fA: 10, sA: 10, rA: 5, z: 0.6, bustle: 0, mat: 'comp', t: { f: 560, s: 210, r: 60, u: 40 } },
    gun: { id: 'rh120', L: 44, brake: 'none', evac: 'concentric', evacPos: 0.58, sleeve: true, mrs: true }, crew: { auto: false }, add: { mg: true, spare: false, det: false, smoke: true } }),
  sov: T({ name: 'MBT rendah + autoloader', drive: 'track',
    hull: { L: 6.9, W: 2.0, H: 1.15, clr: 0.45, nose: 0.4, rnose: 0.55, ufA: 68, lfA: 55, urA: 15, lrA: 35, sideA: 0, spon: true, mat: 'comp', t: { uf: 210, lf: 200, side: 70, roof: 30, floor: 20, rear: 40 }, skirt: 20, engFront: false },
    run: { n: 6, D: 0.75, tw: 0.58, susp: 'torsion', steerAx: 1, halfLen: 0.6 },
    eng: 'v92', trans: 'sync5', vmax: 60,
    tur: { type: 'cast', ring: 2.0, W: 3.3, Lf: 1.6, Lr: 1.3, H: 0.7, fA: 30, sA: 28, rA: 20, z: 0.15, bustle: 0, mat: 'comp', t: { f: 520, s: 230, r: 80, u: 40 } },
    gun: { id: 'a46', L: 48, brake: 'none', evac: 'auto', sleeve: true, mrs: false }, crew: { auto: true } }),
  td: T({ name: 'Penghancur tank (kasemat)', drive: 'track',
    hull: { L: 6.9, W: 1.9, H: 1.25, clr: 0.45, nose: 0.5, rnose: 0.55, ufA: 55, lfA: 55, urA: 30, lrA: 30, sideA: 30, spon: true, mat: 'rha', t: { uf: 80, lf: 60, side: 40, roof: 25, floor: 20, rear: 40 }, skirt: 5, engFront: false },
    run: { n: 8, D: 0.86, tw: 0.66, susp: 'torsion', steerAx: 1, halfLen: 0.6, lay: 'inter' },
    eng: 'hl230', trans: 'ak7', vmax: 46,
    tur: { type: 'casemate', ring: 1.8, W: 2.6, Lf: 0.9, Lr: 1.3, H: 0.75, fA: 55, sA: 30, rA: 35, z: 0.9, bustle: 0, mat: 'rha', t: { f: 80, s: 50, r: 40, u: 25 } },
    gun: { id: 'kwk43', L: 71, brake: 'baffle', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false } }),
  wheel8: T({ name: 'Panser roda 8x8', drive: 'wheel',
    hull: { L: 7.6, W: 2.4, H: 1.55, clr: 0.5, nose: 0.4, rnose: 0.7, ufA: 62, lfA: 45, urA: 5, lrA: 30, sideA: 15, spon: true, mat: 'rha', t: { uf: 40, lf: 30, side: 25, roof: 15, floor: 20, rear: 20 }, skirt: 0, engFront: true },
    run: { n: 4, D: 1.25, tw: 0.42, susp: 'coil', steerAx: 2, halfLen: 0.6, tt: 'block', tr: 'deep' },
    eng: 'mtu8v', trans: 'auto6', vmax: 100,
    tur: { type: 'box', ring: 1.8, W: 2.4, Lf: 1.2, Lr: 1.3, H: 0.7, fA: 40, sA: 20, rA: 10, z: -0.2, bustle: 0.6, mat: 'rha', t: { f: 50, s: 30, r: 20, u: 15 } },
    gun: { id: 'l7', L: 52, brake: 'multi', evac: 'auto', sleeve: true, mrs: false }, crew: { auto: true } }),
  half: T({ name: 'Half-track', drive: 'half',
    hull: { L: 6.2, W: 1.85, H: 1.05, clr: 0.4, nose: 0.55, rnose: 0.85, ufA: 40, lfA: 20, urA: 5, lrA: 5, sideA: 10, spon: true, mat: 'rha', t: { uf: 13, lf: 13, side: 8, roof: 6, floor: 6, rear: 8 }, skirt: 0, engFront: true },
    run: { n: 4, D: 0.5, tw: 0.3, susp: 'vvss', steerAx: 1, halfLen: 0.52 },
    eng: 'white160', trans: 'auto6', vmax: 72,
    tur: { type: 'box', ring: 1.3, W: 1.7, Lf: 0.7, Lr: 0.8, H: 0.6, fA: 20, sA: 10, rA: 10, z: -0.6, bustle: 0, mat: 'rha', t: { f: 16, s: 8, r: 8, u: 6 } },
    gun: { id: 'm6_37', L: 53, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false } }),
  arty: T({ name: 'Truk artileri 155 mm', drive: 'wheel',
    hull: { L: 9.6, W: 1.55, H: 0.9, clr: 0.7, nose: 0.3, rnose: 0.6, ufA: 0, lfA: 20, urA: 0, lrA: 20, sideA: 0, spon: true, mat: 'rha', t: { uf: 10, lf: 8, side: 8, roof: 8, floor: 8, rear: 8 }, skirt: 0, engFront: true, cab: 'truck' },
    run: { n: 3, D: 1.2, tw: 0.42, susp: 'coil', steerAx: 1, halfLen: 0.6, kit: 'none', tt: 'knob', tr: 'star', dual: 'rear' },
    eng: 'c7', trans: 'auto6', vmax: 90,
    tur: { type: 'open', ring: 1.5, W: 1.1, Lf: 0.6, Lr: 0.7, H: 1.05, fA: 0, sA: 0, rA: 0, z: -2.3, bustle: 0, mat: 'rha', t: { f: 10, s: 8, r: 8, u: 5 } },
    gun: { id: 'how155', L: 52, brake: 'multi', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false },
    add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: false, smoke: false } }),
  // after the British FV4005 Stage I: a 183 mm gun on an open turntable, fed from a revolving drum beside its breech
  drum183: T({ name: 'Penghancur tank 183 mm (drum)', drive: 'track',
    hull: { L: 7.6, W: 1.95, H: 1.2, clr: 0.5, nose: 0.42, rnose: 0.5, ufA: 57, lfA: 45, urA: 20, lrA: 30, sideA: 0, spon: true, mat: 'rha', t: { uf: 76, lf: 76, side: 51, roof: 30, floor: 17, rear: 38 }, skirt: 6, engFront: false },
    run: { n: 6, D: 0.8, tw: 0.61, susp: 'coil', steerAx: 1, halfLen: 0.6 },
    eng: 'meteor', trans: 'sync5', vmax: 35,
    tur: { type: 'open', ring: 2.1, W: 1.3, Lf: 0.8, Lr: 0.9, H: 1.2, fA: 0, sA: 0, rA: 0, z: 0.5, bustle: 0, mat: 'rha', t: { f: 14, s: 14, r: 14, u: 10 } },
    gun: { id: 'l4_183', L: 30, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: true },
    add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: true, smoke: false } }),
  // the Soviet BM-13: sixteen 132 mm M-13 rockets on eight rails, here on a 6x6 lorry of the Studebaker US6 / ZIS-151 kind
  katyusha: T({ name: 'Katyusha BM-13 (roket 132 mm)', ...KATY(), gun: { id: 'm13', L: 36.7, brake: 'none', evac: 'none', sleeve: false, mrs: false } }),
  // its sisters on the same lorry: the BM-8-48 with small 82 mm rockets and the BM-31-12 with big 300 mm ones
  bm8: T({ name: 'Katyusha BM-8-48 (roket 82 mm)', ...KATY(), gun: { id: 'm8', L: 36.7, brake: 'none', evac: 'none', sleeve: false, mrs: false } }),
  bm31: T({ name: 'Katyusha BM-31-12 (roket 300 mm)', ...KATY(), gun: { id: 'm31', L: 36.7, brake: 'none', evac: 'none', sleeve: false, mrs: false } }),
  // the big self-propelled guns: North Korean M-1978 (on a T-54 kind of hull), Soviet 2S7M, American M107, Japanese Type 99
  koksan: T({ name: 'M-1978 Koksan 170 mm', drive: 'track',
    hull: { L: 6.3, W: 1.9, H: 0.85, clr: 0.43, nose: 0.5, rnose: 0.5, ufA: 55, lfA: 50, urA: 15, lrA: 35, sideA: 0, spon: false, mat: 'rha', t: { uf: 60, lf: 50, side: 40, roof: 20, floor: 15, rear: 25 }, skirt: 0, engFront: false },
    run: { n: 5, D: 0.81, tw: 0.58, susp: 'torsion', steerAx: 1, halfLen: 0.6, rn: 0, wm: 'spoke', fender: 'none', pl: { ef: 'slope', er: 'slope' } },
    eng: 'l12150', trans: 'sync5', vmax: 40,
    tur: { type: 'open', ring: 1.75, W: 1.3, Lf: 0.8, Lr: 0.9, H: 1.2, fA: 0, sA: 0, rA: 0, z: -1.0, bustle: 0, mat: 'rha', t: { f: 12, s: 10, r: 10, u: 8 } },
    gun: { id: 'koksan170', L: 58, brake: 'multi', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false }, add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: false, smoke: false } }),
  malka: T({ name: '2S7M Malka 203 mm', drive: 'track',
    hull: { L: 10.3, W: 2.1, H: 1.0, clr: 0.45, nose: 0.42, rnose: 0.5, ufA: 50, lfA: 48, urA: 5, lrA: 30, sideA: 0, spon: false, mat: 'rha', t: { uf: 13, lf: 13, side: 13, roof: 10, floor: 10, rear: 10 }, skirt: 0, engFront: true, engZ: -2.0, cab: 'wide' },
    run: { n: 7, D: 0.82, tw: 0.55, susp: 'torsion', steerAx: 1, halfLen: 0.6, rn: 5, tl: 7.7, tz: -0.95, wm: 'dish', fender: 'none' },
    eng: 'v84b', trans: 'ak7', vmax: 47,
    tur: { type: 'open', ring: 1.9, W: 1.45, Lf: 0.8, Lr: 0.9, H: 1.15, fA: 0, sA: 0, rA: 0, z: -3.0, bustle: 0, mat: 'rha', t: { f: 10, s: 10, r: 10, u: 8 } },
    gun: { id: 'a44_203', L: 55.3, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false }, add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: false, smoke: false } }),
  m107: T({ name: 'M107 175 mm', drive: 'track',
    hull: { L: 6.45, W: 2.1, H: 0.95, clr: 0.44, nose: 0.4, rnose: 0.5, ufA: 72, lfA: 45, urA: 5, lrA: 35, sideA: 0, spon: false, mat: 'rha', t: { uf: 13, lf: 13, side: 13, roof: 10, floor: 10, rear: 10 }, skirt: 0, engFront: true, engZ: -0.3 },
    run: { n: 5, D: 0.84, tw: 0.46, susp: 'torsion', steerAx: 1, halfLen: 0.6, rn: 0, wm: 'stamp', fender: 'none', pl: { ef: 'slope', er: 'flat' } },
    eng: 'dd8v71', trans: 'x1100', vmax: 55,
    tur: { type: 'open', ring: 1.8, W: 1.3, Lf: 0.8, Lr: 0.9, H: 1.1, fA: 0, sA: 0, rA: 0, z: -1.3, bustle: 0, mat: 'rha', t: { f: 10, s: 10, r: 10, u: 8 } },
    gun: { id: 'm113_175', L: 60, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false }, add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: false, smoke: false } }),
  type99: T({ name: 'Type 99 155 mm', drive: 'track',
    hull: { L: 6.9, W: 2.1, H: 1.25, clr: 0.44, nose: 0.38, rnose: 0.5, ufA: 74, lfA: 45, urA: 3, lrA: 30, sideA: 0, spon: true, mat: 'rha', t: { uf: 25, lf: 20, side: 18, roof: 15, floor: 12, rear: 15 }, skirt: 0, engFront: true },
    run: { n: 7, D: 0.62, tw: 0.45, susp: 'torsion', steerAx: 1, halfLen: 0.6, rn: 3, wm: 'stamp' },
    eng: 'sy31', trans: 'x1100', vmax: 50,
    tur: { type: 'box', ring: 2.3, W: 3.05, Lf: 1.55, Lr: 1.75, H: 1.3, fA: 22, sA: 7, rA: 3, z: -1.35, bustle: 0.7, mat: 'rha', t: { f: 25, s: 20, r: 18, u: 15 } },
    gun: { id: 'how155', L: 39, brake: 'multi', evac: 'concentric', evacPos: 0.42, sleeve: false, mrs: false }, crew: { auto: true },
    add: { era: 'none', slat: false, app: 0, spare: false, mg: true, det: true, smoke: true } }),
  // the American half-tracks (bodies in spg.js)
  m3ht: T({ name: 'M3 half-track (.50)', drive: 'half',
    hull: { L: 5.85, W: 1.24, H: 0.64, clr: 0.42, nose: 0.4, rnose: 0.5, ufA: 0, lfA: 20, urA: 0, lrA: 20, sideA: 0, spon: false, mat: 'rha', t: { uf: 13, lf: 6, side: 6, roof: 5, floor: 5, rear: 6 }, skirt: 0, engFront: true, cab: 'm3' },
    run: { n: 4, D: 0.4, tw: 0.3, susp: 'vvss', steerAx: 1, halfLen: 0.47, lay: 'bogie', bpair: 0.44, bgap: 0.88, bsz: 1, rn: 1, rh: 0, fender: 'none', tt: 'ndt', tr: 'split' },
    eng: 'white160', trans: 'sync5', vmax: 72,
    tur: { type: 'open', ring: 1.0, W: 1.3, Lf: 0.6, Lr: 0.7, H: 0.95, fA: 0, sA: 0, rA: 0, z: -0.25, bustle: 0, mat: 'rha', t: { f: 6, s: 6, r: 6, u: 5 } },
    gun: { id: 'm2hb', L: 90, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false }, add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: false, smoke: false } }),
  m3a1: T({ name: 'M3A1 half-track (.50)', drive: 'half',
    hull: { L: 5.75, W: 1.24, H: 0.64, clr: 0.42, nose: 0.4, rnose: 0.5, ufA: 0, lfA: 20, urA: 0, lrA: 20, sideA: 0, spon: false, mat: 'rha', t: { uf: 13, lf: 6, side: 6, roof: 5, floor: 5, rear: 6 }, skirt: 0, engFront: true, cab: 'm3a1' },
    run: { n: 4, D: 0.4, tw: 0.3, susp: 'vvss', steerAx: 1, halfLen: 0.47, lay: 'bogie', bpair: 0.44, bgap: 0.88, bsz: 1, rn: 1, rh: 0, fender: 'none', tt: 'ndt', tr: 'split' },
    eng: 'white160', trans: 'sync5', vmax: 72,
    tur: { type: 'open', ring: 1.0, W: 1.3, Lf: 0.6, Lr: 0.7, H: 0.95, fA: 0, sA: 0, rA: 0, z: -0.9, bustle: 0, mat: 'rha', t: { f: 6, s: 6, r: 6, u: 5 } },
    gun: { id: 'm2hb', L: 90, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false }, add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: false, smoke: false } }),
  m2ht: T({ name: 'M2 half-track (.50)', drive: 'half',
    hull: { L: 5.6, W: 1.24, H: 0.64, clr: 0.42, nose: 0.4, rnose: 0.5, ufA: 0, lfA: 20, urA: 0, lrA: 20, sideA: 0, spon: false, mat: 'rha', t: { uf: 13, lf: 6, side: 6, roof: 5, floor: 5, rear: 6 }, skirt: 0, engFront: true, cab: 'm2' },
    run: { n: 4, D: 0.4, tw: 0.3, susp: 'vvss', steerAx: 1, halfLen: 0.47, lay: 'bogie', bpair: 0.44, bgap: 0.88, bsz: 1, rn: 1, rh: 0, fender: 'none', tt: 'ndt', tr: 'split' },
    eng: 'white160', trans: 'sync5', vmax: 72,
    tur: { type: 'open', ring: 1.0, W: 1.3, Lf: 0.6, Lr: 0.7, H: 0.95, fA: 0, sA: 0, rA: 0, z: -0.9, bustle: 0, mat: 'rha', t: { f: 6, s: 6, r: 6, u: 5 } },
    gun: { id: 'm2hb', L: 90, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false }, add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: false, smoke: false } }),
  // the Karl-Gerät 040 siege mortar, the 88 mm on an armoured Sd.Kfz. 8, the Swedish turretless Strv 103 (shapes in spg2.js)
  karl: T({ name: 'Karl-Gerät 040 "K17" 600 mm', drive: 'track',
    hull: { L: 11.1, W: 1.95, H: 1.95, clr: 0.4, nose: 0.16, rnose: 0.16, ufA: 0, lfA: 45, urA: 0, lrA: 45, sideA: 0, spon: false, mat: 'rha', t: { uf: 30, lf: 30, side: 30, roof: 20, floor: 20, rear: 30 }, skirt: 0, engFront: true },
    run: { n: 8, D: 0.55, tw: 0.5, susp: 'torsion', steerAx: 1, halfLen: 0.6, rn: 8, rgap: 1, tl: 9.95, tz: -0.26, wm: 'stamp', fender: 'none', pl: { k: 'none' }, se: { rs: 0.4, ri: 0.36, ys: 0.95, yi: 1.03, sf: 1, f: 1.55, r: 1.28 } },
    eng: 'mb503', trans: 'sync5', vmax: 15,
    tur: { type: 'open', ring: 1.9, W: 1.9, Lf: 1.6, Lr: 1.6, H: 1.25, fA: 0, sA: 0, rA: 0, z: 0.47, bustle: 0, mat: 'rha', t: { f: 40, s: 40, r: 30, u: 20 } },
    gun: { id: 'karl60', L: 8.4, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false }, add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: false, smoke: false } }),
  bufla: T({ name: 'Bufla 88 mm (Sd.Kfz. 8)', drive: 'half',
    hull: { L: 7.35, W: 1.5, H: 0.72, clr: 0.5, nose: 0.4, rnose: 0.5, ufA: 0, lfA: 20, urA: 0, lrA: 20, sideA: 0, spon: false, mat: 'rha', t: { uf: 15, lf: 8, side: 10, roof: 8, floor: 6, rear: 8 }, skirt: 0, engFront: true, cab: 'sdkfz8' },
    run: { n: 6, D: 0.92, tw: 0.4, susp: 'torsion', steerAx: 1, halfLen: 0.66, lay: 'inter', rn: 0, wm: 'spoke', fender: 'none', tt: 'block', tr: 'holes', fw: { D: 1.2, w: 0.3 }, tl: 4.2, tz: 0.1, se: { rs: 0.47, ri: 0.43, ys: 0.68, yi: 0.64, sf: 1, f: 0.86, r: 0.8 } },
    eng: 'hl85', trans: 'sync5', vmax: 51,
    tur: { type: 'open', ring: 1.2, W: 1.3, Lf: 0.6, Lr: 0.6, H: 1.5, fA: 0, sA: 0, rA: 0, z: -1.95, bustle: 0, mat: 'rha', t: { f: 10, s: 8, r: 8, u: 5 } },
    gun: { id: 'flak18', L: 56, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: false }, add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: false, smoke: false } }),
  // the recovery vehicles: the crane half-track (body and crane in recokit.js); the Bergepanzer IV is in pack-rec.js
  sdkfz9: T({ name: 'Sd.Kfz. 9/1 (derek 6 ton)', drive: 'half',
    hull: { L: 8, W: 1.4, H: 0.82, clr: 0.56, nose: 0.4, rnose: 0.5, ufA: 0, lfA: 20, urA: 0, lrA: 20, sideA: 0, spon: false, mat: 'rha', t: { uf: 8, lf: 6, side: 6, roof: 5, floor: 5, rear: 6 }, skirt: 0, engFront: true, cab: 'sdkfz9' },
    run: { n: 6, D: 0.88, tw: 0.44, susp: 'torsion', steerAx: 1, halfLen: 0.66, lay: 'inter', rn: 0, wm: 'spoke', fender: 'none', tt: 'block', tr: 'holes', fw: { D: 1.14, w: 0.3, x: 0.08 }, tl: 4.5, tz: -0.28, se: { rs: 0.49, ri: 0.45, ys: 0.72, yi: 0.6, sf: 1, f: 1.0, r: 0.66 } },
    eng: 'hl108', trans: 'sync5', vmax: 50,
    tur: { type: 'open', ring: 1.0, W: 1.3, Lf: 0.6, Lr: 0.7, H: 0.95, fA: 0, sA: 0, rA: 0, z: 0.28, bustle: 0, mat: 'rha', t: { f: 6, s: 6, r: 6, u: 5 } },
    gun: { id: 'mg34', L: 79, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: { auto: true }, add: { era: 'none', slat: false, app: 0, spare: false, mg: false, det: false, smoke: false } }),
  strv103: T({ name: 'Strv 103 (S-Tank)', drive: 'track',
    hull: { L: 7.04, W: 2.2, H: 1.34, clr: 0.44, nose: 0.58, rnose: 0.6, ufA: 78, lfA: 66, urA: 0, lrA: 45, sideA: 0, spon: true, mat: 'rha', t: { uf: 70, lf: 50, side: 30, roof: 25, floor: 15, rear: 25 }, skirt: 0, engFront: true, cab: 'strv' },
    run: { n: 4, D: 0.8, tw: 0.6, susp: 'hydro', steerAx: 1, halfLen: 0.6, rn: 2, tl: 4.72, tz: -0.16, wm: 'stamp', se: { rs: 0.38, ri: 0.32, ys: 0.95, yi: 0.88, sf: 0, f: 0.94, r: 0.86 } },
    eng: 'k60gt', trans: 'x1100', vmax: 50,
    tur: { type: 'casemate', ring: 1.8, W: 2.5, Lf: 1.2, Lr: 1.1, H: 0.25, fA: 78, sA: 45, rA: 45, z: -0.31, bustle: 0, mat: 'rha', t: { f: 90, s: 40, r: 30, u: 30 } },
    gun: { id: 'l7', L: 62, brake: 'none', evac: 'eccentric', evacPos: 0.62, sleeve: false, mrs: false }, crew: { auto: true }, add: { era: 'none', slat: false, app: 0, spare: false, mg: true, det: false, smoke: false } }),
};
Object.assign(PRESETS, PACK_PRESETS); // the vehicles traced from blueprints (pack.js)
// an M1 design nobody has changed: the tank itself is driven then
// no longer offered (the KV-2 stands in its place), but designs saved with it as their template still open
Object.defineProperty(PRESETS, 'mbt', { enumerable: false, value: T({ name: 'MBT modern', drive: 'track',
    hull: { L: 7.9, W: 2.2, H: 1.25, clr: 0.48, nose: 0.4, rnose: 0.55, ufA: 78, lfA: 50, urA: 8, lrA: 30, sideA: 0, spon: true, mat: 'comp', t: { uf: 120, lf: 160, side: 70, roof: 45, floor: 30, rear: 40 }, skirt: 80, engFront: false },
    run: { n: 7, D: 0.7, tw: 0.63, susp: 'torsion', steerAx: 1, halfLen: 0.6 },
    eng: 'agt1500', trans: 'x1100', vmax: 68,
    tur: { type: 'box', ring: 2.16, W: 3.5, Lf: 1.9, Lr: 1.6, H: 0.78, fA: 10, sA: 6, rA: 4, z: 0.25, bustle: 1.25, mat: 'comp', t: { f: 650, s: 250, r: 60, u: 50 } },
    gun: { id: 'rh120', L: 44, brake: 'none', evac: 'auto', sleeve: true, mrs: true }, crew: { auto: false } }) });
// the Indonesian Army's Leopard 2A4 with composite armour all along its sides and round the turret
PRESETS.leo2ri = JSON.parse(JSON.stringify(PRESETS.leo2)); Object.assign(PRESETS.leo2ri, { name: 'Leopard 2RI' }); Object.assign(PRESETS.leo2ri.add, { sideH: 'com', sideT: 'com' });
export const plainM1 = bp => { const q = b => JSON.stringify({ ...sanitizeBP(b), name: '' }); return !!bp && bp.base === 'm1' && q(bp) === q(newBlueprint('m1')); };
export const newBlueprint = (id = 'mbt') => Object.assign(JSON.parse(JSON.stringify(PRESETS[id] || PRESETS.mbt)), { base: PRESETS[id] ? id : 'mbt' }); // base: the template it started from (Reset)

// rocket and gun lorries fight from far behind the line: they start there, and the AI does not use them
export const LORRIES = ['arty', 'katyusha', 'bm8', 'bm31', 'koksan', 'malka', 'm107', 'type99', 'karl', 'g6', 'bereg', 'grille17', 'archer', 'bohdana', 'malva', 'koalksh', 'koalkamaz'], HALVES = ['m3ht', 'm3a1', 'm2ht'], FLEET = [...LORRIES, ...HALVES, 'bufla', 'sdkfz9', 'strv103'], NO_AI = [...FLEET, 'm1', 'sturmtiger', 'rheintochter', 'dkm44', 'sws', 'sdkfz250', 'wt128', 'sm149', 'sdkfz9flak', 'sdkfz72', 'sdkfz71', 'lefh39h', 'bergepz4', 'aml60', 'wiesel', 'sanca', 'kalajengking', 'anoa', 'vab', 'scud', 'beregcp', 'beregmob', 'tekzpu2', 'tek106', 'tek106b', 'tekzuf', 'tekzur', 'tekdshk', 'tekzpu1', 'tekub32'], OWNED = [...FLEET, 'm1', 'kv2', 't34', 'o279', 't62', 't72', 'leo2', 'leo2ri', ...Object.keys(PACK).filter(k => k !== 'g6' && k !== 'grille17')], /* (vehicles of the garage: each design is kept in a place of its own) */ bpSlot = id => ({ arty: 'bpArty', katyusha: 'bpKat', bm8: 'bpBm8', bm31: 'bpBm31' })[id] || (OWNED.includes(id) ? 'bp_' + id : 'bpOwn'), /* (half-tracks: the AI has no use for a vehicle with a machine gun only) */ isLorry = bp => !!bp && LORRIES.includes(bp.base);

// limits for the editor's sliders and for blueprints from old saves / other players
export const LORRY_L = 12.2, TYRE_D = 1.85, liftable = bp => bp.drive === 'wheel' && !!bp.run.mid && bp.run.n >= 3; // the biggest tyre; steel wheels between the end axles that can be drawn up (liftwheels.js)
export const LIMITS = {
  'hull.L': [3.2, 11.2, 0.05], 'hull.W': [1.2, 2.8, 0.05], 'hull.H': [0.7, 2.0, 0.05], 'hull.clr': [0.25, 0.7, 0.01],
  'hull.nose': [0.1, 0.9, 0.01], 'hull.rnose': [0.1, 0.95, 0.01],
  'hull.ufA': [0, 84, 1], 'hull.lfA': [0, 70, 1], 'hull.urA': [0, 70, 1], 'hull.lrA': [0, 70, 1], 'hull.sideA': [0, 45, 1],
  'hull.t.uf': [5, 700, 1], 'hull.t.lf': [5, 600, 1], 'hull.t.side': [5, 300, 1], 'hull.t.roof': [5, 120, 1], 'hull.t.floor': [5, 120, 1], 'hull.t.rear': [5, 200, 1], 'hull.skirt': [0, 120, 1], 'hull.engZ': [-7, 7, 0.01],
  'run.n': [2, 12, 1], 'run.D': [0.25, 1.5, 0.01], 'run.tw': [0.2, 1.15, 0.01], 'run.steerAx': [1, 2, 1], 'run.gap': [0, 4, 0.01], 'run.side': [0, 0.6, 0.01], 'run.halfLen': [0.4, 0.75, 0.01],
  vmax: [15, 120, 1],
  'tur.ring': [1.0, 2.6, 0.01], 'tur.W': [1.3, 4.0, 0.05], 'tur.Lf': [0.5, 2.65, 0.05], 'tur.Lr': [0.5, 4.4, 0.05], 'tur.H': [0.2, 1.9, 0.01],
  'tur.fA': [0, 80, 1], 'tur.sA': [0, 45, 1], 'tur.rA': [0, 45, 1], 'tur.z': [-7, 6, 0.01], 'tur.bustle': [0, 1.6, 0.05],
  'tur.t.f': [5, 900, 1], 'tur.t.s': [5, 600, 1], 'tur.t.r': [5, 200, 1], 'tur.t.u': [5, 150, 1],
};
const getK = (o, k) => k.split('.').reduce((a, b) => a && a[b], o);
const setK = (o, k, v) => { const p = k.split('.'), l = p.pop(); p.reduce((a, b) => a[b] || (a[b] = {}), o)[l] = v; };
export { getK, setK };
// tracked vehicles: the sprocket and idler circles, and the return rollers that carry the top run.
// run.rn = number of rollers per side (-1 = automatic: only where the road wheels are small), run.rgap = their spacing
// (0 = evenly spread), run.rz = the whole set moved forward (+) or back, run.rh = lifted above the line between the ends,
// run.ro = each roller's own shift from its place in the row (rear to front); they keep their order and never touch
// the track itself: run.tl = distance between sprocket and idler (0 = automatic, from the hull), run.tz = both moved forward (+) or back;
// never so short that the road wheels touch. run.bgap = spacing of the bogies (0 = spread evenly), run.bz = all bogies moved.
// run.bpair = distance between a bogie's two wheels (0 = automatic), run.bsz = size of its frame, arms and springs (1 = standard).
// the transmission (bp.off.trans = [0, z]) drives the nearer end: the sprocket is there, the idler at the other
export const TRACK_T = 0.075, ROLLER_R = 0.105;
// a half-track's front wheel. run.fw: D = diameter, w = width, z = moved forward (+) or back, x = moved outwards (metres).
// It stays ahead of the tracks as the automatic layout places them, and its inner side clear of the hull
const FW0 = { D: 0.92, w: 0.28, z: 0, x: 0 }, bigFoot = bp => bp.drive === 'half' && bp.hull.cab === 'bonnet';
export const fwDef = bp => bigFoot(bp) ? { D: 1.2, w: 0.4, z: 0, x: 0 } : FW0; // a bonneted lorry stands on big front wheels that fill its wings
export function frontWheel(bp) {
  const F0 = fwDef(bp), f = { ...F0, ...(bp.run.fw || {}) }, h = bp.hull, L = h.L, r = f.D / 2, rs = Math.max(0.26, Math.min(0.42, bp.run.D / 2 * 0.8)), z0 = L / 2 - Math.max(0.5, L * 0.13), tx = h.W / 2 + 0.04 + bp.run.tw / 2;
  const lo = Math.min(0, -L / 2 + L * bp.run.halfLen + rs + TRACK_T + 0.08 + r - z0), hi = L / 2 + 0.3 - z0, dz = Math.min(hi, Math.max(lo, f.z)), xLo = Math.min(0, f.w / 2 - bp.run.tw / 2);
  const x = Math.max(h.W / 2 + 0.04 + f.w / 2, tx + Math.max(xLo, f.x)); return { D: f.D, r, w: f.w, z0, z: z0 + dz, dz, lo, hi, x, dx: x - tx, xLo, moved: ['D', 'w', 'z', 'x'].some(k => Math.abs(f[k] - F0[k]) > 1e-6) };
}
// height of the tracks' top run
export const beltTop = bp => { const w = rollerLayout(bp); return beltGeo([...w.circ, ...w.road.map(z => ({ z, y: TRACK_T + bp.run.D / 2, r: bp.run.D / 2 })), ...w.rollers], 1, bp.run.tw, TRACK_T, 0.17).top; };
// the front wing of a bonneted half-track as one line with the running board (height b): level, a fillet, straight up, round the tyre,
// over it and down in front. Points [z, y, k], k = how far the sheet has widened from the board to the wing (0..1)
export function wingLine(bp, b) {
  const W = frontWheel(bp), D = bp.hull.clr + bp.hull.H, cy = W.r + 0.06, R = Math.max(W.r + 0.2, Math.min(W.r + 0.3, D + 0.045 - cy)), Rf = 0.17, pts = [], k = z => { const u = Math.min(1, Math.max(0, (z - (W.z - R)) / (R * 0.8))); return u * u * (3 - 2 * u); };
  let a = 1.15; const dy = () => cy + R * Math.cos(a) - b - Rf * (1 - Math.cos(a)); while (a > 0.5 && dy() < 0.01) a -= 0.03; const h = Math.max(0, dy()), z1 = W.z - R * Math.sin(a), z0 = z1 - h / Math.tan(a) - Rf * Math.sin(a);
  for (let i = 0; i <= 7; i++) { const q = a * i / 7; pts.push([z0 + Rf * Math.sin(q), b + Rf * (1 - Math.cos(q))]); }
  const n = Math.ceil(a / 0.11); for (let i = 0; i <= n; i++) { const q = a * (1 - i / n); pts.push([W.z - R * Math.sin(q), cy + R * Math.cos(q)]); }
  const A = Math.max(0.8, W.r + 0.24); for (let i = 1; i <= 13; i++) { const q = i / 13 * 1.38, e = 2 / 2.5; pts.push([W.z + A * Math.pow(Math.sin(q), e), cy + R * Math.pow(Math.cos(q), e)]); }
  return { z0, pts: pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.004).map(([z, y]) => [z, y, k(z)]) };
}
// the tracks' fender (run.pl): pressed sheet over the top run. k = kind, f / r = its front / rear end moved forward (+) or back,
// w = wider, y = higher, t = thickness (mm), ed = depth of the turned-down edge, ef / er = shape of the front / rear end, d = how far a
// shaped end comes down, bx = stowage boxes on it (null = as usual for the vehicle). A shaped end follows the sprocket or idler round;
// on a bonneted half-track the front one runs on level behind the wing, as the running board under the doors
export const PL0 = { k: 'edge', f: 0, r: 0, w: 0, y: 0, t: 4, ed: 0.09, ef: 'round', er: 'round', d: 0.25, bx: null };
export const plDef = bp => bigFoot(bp) ? { ...PL0, w: 0.15 } : PL0;
export function sidePlate(bp, runTop) {
  const p = { ...plDef(bp), ...(bp.run.pl || {}) }, L = bp.hull.L, at = runTop + 0.04 + p.y, half = bp.drive === 'half', W = half ? frontWheel(bp) : null, g0 = W ? W.z - W.r - 0.09 : L / 2 + 0.9, gap = W && at < 2 * W.r + 0.15 ? [g0, W.z + W.r + 0.09] : null;
  const z1a = gap ? Math.min(L * 0.485, g0) : L * 0.485, z0a = -L * 0.485; let z0 = Math.max(-L / 2 - 0.3, Math.min(z1a - 0.4, z0a + p.r)), z1 = Math.min(L / 2 + 0.3, Math.max(z0 + 0.3, z1a + p.f)), board = null, wing = null;
  const C = bp.drive === 'wheel' ? null : rollerLayout(bp).circ, ends = [], R2 = 0.16, rng = { fr: [Math.max(-L, 0.3 - z1a - L * 0.485), L / 2 + 0.3 - z1a], rr: [-L / 2 - 0.3 - z0a, z1a - 0.4 - z0a] }, join = !!W && bp.hull.cab === 'bonnet' && (bp.run.bm || {}).wg !== 'wing' && (bp.run.bm || {}).wg !== 'none';
  // an end: points [z, y] from the level part outwards. dir 1 = front; lim = how far out it may reach
  const end = (kind, c, dir, shift, lim) => {
    const R = Math.max(0.2, at - c.y), rd = kind === 'round', req = c.z + dir * (rd ? 0 : R * 0.4142), run = (d, r) => rd ? (R + r) * Math.sin(Math.acos(1 - d / (R + r))) : d, room = dir * lim - dir * req;
    let r2 = join && dir > 0 ? R2 : 0, d = Math.min(p.d, (R + r2) * 0.98), tail = r2 ? lim - wingLine(bp, at - d).z0 + 0.1 : 0; if (r2 && run(d, r2) + tail > room) { r2 = 0; tail = 0; d = Math.min(p.d, R * 0.98); } while (d > 0.03 && run(d, r2) > room) d -= 0.01;
    const max = Math.max(0, room - run(d, r2) - tail), st = req + dir * Math.min(max, Math.max(0, dir * shift)), pts = [[st, at]]; rng[dir > 0 ? 'fr' : 'rr'] = dir > 0 ? [0, max] : [-max, 0];
    if (rd) { const a = Math.acos(1 - d / (R + r2)), n = Math.max(4, Math.ceil(a / 0.13)); for (let i = 1; i <= n; i++) pts.push([st + dir * R * Math.sin(a * i / n), at - R * (1 - Math.cos(a * i / n))]);
      if (r2) { const [zq, yq] = pts[pts.length - 1], m = Math.max(3, Math.ceil(a / 0.2)); for (let i = 1; i <= m; i++) { const b = a * (1 - i / m); pts.push([zq + r2 * (Math.sin(a) - Math.sin(b)), yq - r2 * (Math.cos(b) - Math.cos(a))]); } } }
    else pts.push([st + dir * d, at - d]);
    if (r2) { board = at - d; wing = wingLine(bp, board); pts.push([wing.z0, board]); wing = wing.pts; }
    ends.push({ dir, pts }); return st; };
  if (C && p.k !== 'none') { if (p.ef !== 'flat') z1 = end(p.ef, C[0], 1, p.f, W ? g0 : L / 2 + 0.9); if (p.er !== 'flat') z0 = end(p.er, C[1], -1, p.r, -L / 2 - 0.9); if (z1 - z0 < 0.2) { if (p.ef === 'flat') z1 = z0 + 0.2; else z0 = z1 - 0.2; } }
  const parts = (gap && z1 > g0 + 1e-6 ? [[z0, g0], [gap[1], z1]] : [[z0, z1]]).filter(([a, b]) => b - a > 0.1), paths = parts.map(([a, b], i) => { const e0 = !i && ends.find(e => e.dir < 0), e1 = i === parts.length - 1 && ends.find(e => e.dir > 0); return [...(e0 ? e0.pts.slice(1).reverse() : []), [a, at], [b, at], ...(e1 ? e1.pts.slice(1) : []), ...(e1 && wing ? wing.slice(1) : [])]; });
  return { ...p, bx: p.bx === null ? bp.hull.cab === 'bonnet' ? 2 : 0 : p.bx, at, z0, z1, ends, board, wing, ...rng, parts, paths };
}
// sheet metal bent to a section [x, up] (outer line and inner line, point for point) and led along a path [z, y, inner side moved by, outer
// side moved by, deepest edge]
function sheetSweep(path, O, I, s) {
  const xm = (O[0][0] + O[O.length - 1][0]) / 2, ring = path.map(([z, y, di = 0, dx = 0, deep = 9], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], t0 = i ? Math.atan2(y - a[1], z - a[0]) : null, t1 = i < path.length - 1 ? Math.atan2(b[1] - y, b[0] - z) : null, t = t0 === null ? t1 : t1 === null ? t0 : (t0 + t1) / 2, k = t0 === null || t1 === null ? 1 : 1 / Math.max(0.5, Math.cos((t1 - t0) / 2));
    return [...O, ...I.slice().reverse()].map(([x, u0]) => { const u = Math.max(u0, -deep), xs = x + (x < xm ? di : dx); return [s * xs, y + Math.cos(t) * u * k, z - Math.sin(t) * u * k]; }); });
  const pos = [], tri = (a, b, c) => pos.push(...(s > 0 ? [a, b, c] : [a, c, b]).flat()), n = O.length * 2;
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < n; k++) { const m = (k + 1) % n, A = ring[i], B = ring[i + 1]; tri(A[k], B[k], B[m]); tri(A[k], B[m], A[m]); }
  for (const [r, f] of [[ring[0], 1], [ring[ring.length - 1], 0]]) for (let k = 0; k + 1 < O.length; k++) { const q = [r[k], r[k + 1], r[n - 2 - k], r[n - 1 - k]]; if (f) { tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); } else { tri(q[0], q[2], q[1]); tri(q[0], q[3], q[2]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return paint(g, PAINT);
}
const END_GAP = 0.07; // m
// two chassis one behind the other, each on its own pair of tracks, carrying one gun (pack-dkm.js): metres from the front one to the rear one
export const tandemOf = bp => bp.drive === 'track' && isPack(bp.hull.cab) && PACK[bp.hull.cab].tandem || 0;
const packQuad = bp => ((isPack(bp.hull.cab) && PACK[bp.hull.cab].gear) || {}).quad || 0; // the T28: its outer tracks stand beside the inner ones, not under the hull
export const quadFits = bp => bp.drive === 'track' && (!isPack(bp.hull.cab) || packQuad(bp) > 0) && bp.hull.cab !== 'm1' && bp.hull.cab !== 'strv' && !(bp.tur.type === 'open' && gunOf(bp.gun.id).mnt === 'karl');
export function rollerLayout(bp) {
  const r = bp.run, h = bp.hull, L = h.L, half = bp.drive === 'half', wR = r.D / 2, se = r.se, rs = se ? se.rs : Math.max(0.26, Math.min(0.42, wR * 0.8)), ri = se ? se.ri : Math.max(0.24, Math.min(0.4, wR * 0.75));
  const stag = r.lay === 'inter' || r.lay === 'over', kA = stag ? 1 : 0.7; // overlapping discs reach under the sprocket's plane: keep them clear of it
  const zF0 = half ? -L / 2 + L * r.halfLen : L / 2 - 0.12 - rs * 0.4, zR0 = -(L / 2 - 0.12 - ri * 0.4), len0 = zF0 - zR0, tLo = -(L / 2 + 0.45), tHi = Math.max(zF0, half ? frontWheel(bp).z - frontWheel(bp).r - 0.2 - rs : L / 2 + 0.45);
  const wn = Math.max(1, r.lay === 'bogie' ? r.n + r.n % 2 : r.n), lenMax = Math.max(len0, tHi - tLo), lenMin = Math.min(lenMax, len0, Math.max(1.4, rs + ri + 2 * wR * kA + (wn - 1) * (stag ? (r.D + 0.05) / 2 : r.D + 0.04) + 0.001));
  const len = r.tl > 0 ? Math.min(lenMax, Math.max(lenMin, r.tl)) : len0, tc0 = (zF0 + zR0) / 2, tzLo = Math.min(0, tLo + len / 2 - tc0), tzHi = Math.max(0, tHi - len / 2 - tc0), tShift = Math.min(tzHi, Math.max(tzLo, r.tz || 0));
  const own0 = r.tl > 0 || !!r.tz, zF = own0 ? tc0 + tShift + len / 2 : zF0, zR = own0 ? tc0 + tShift - len / 2 : zR0, tq = bp.off && Array.isArray(bp.off.trans) ? bp.off.trans[1] : null;
  const sprFront = se ? !!se.sf : tq !== null ? tq > (zF + zR) / 2 : half || !h.engFront; // a rear engine still drives front sprockets on most tanks
  const yS = se ? se.ys : TRACK_T + Math.max(wR, rs) + 0.18, yI = se ? se.yi : TRACK_T + Math.max(wR, ri) + 0.14, road = [];
  // the outer road wheels stand clear of the sprocket and the idler (END_GAP between the rims) as far as the wheels between them leave room
  const clearOf = (r1, y1) => { const s = r1 + wR + END_GAP, d = y1 - TRACK_T - wR; return Math.max(r1 + wR * kA, Math.sqrt(Math.max(0, s * s - d * d))); }, dF = Math.max(se ? se.f : 0, clearOf(sprFront ? rs : ri, sprFront ? yS : yI)), dR = se && se.ov ? se.r : Math.max(se ? se.r : 0, clearOf(sprFront ? ri : rs, sprFront ? yI : yS)); // (se: the end wheels' own radii, heights and distances to the road wheels)
  const nF = stag && se ? dF : (sprFront ? rs : ri) + wR * kA, nR = stag && se ? dR : (sprFront ? ri : rs) + wR * kA, spare = stag ? 0 : zF - zR - (wn - 1) * (r.D + 0.04) - nF - nR, kE = Math.min(1, Math.max(0, spare / Math.max(1e-6, dF - nF + dR - nR))), zA = zR + nR + (dR - nR) * kE, zB = zF - nF - (dF - nF) * kE;
  // bogies: the wheels stand in pairs, close together, with a wider space between the pairs
  const m = r.lay === 'bogie' && r.n >= 2 ? r.n >> 1 : 0, sp = r.D + 0.04, pairMax = m ? Math.max(sp, Math.min(r.D * 2.4, (zB - zA - (m - 1) * sp) / m)) : 0, pair = m ? Math.max(sp, Math.min(r.bpair > 0 ? r.bpair : r.D * 1.16, pairMax)) : 0, bogies = [];
  const bSpan = zB - zA - pair, bMax = m > 1 ? bSpan / (m - 1) : 0, bMin = Math.min(bMax, pair + sp), bGap = r.bgap > 0 ? Math.min(bMax, Math.max(bMin, r.bgap)) : bMax, bRoom = m ? Math.max(0, (bSpan - bGap * (m - 1)) / 2) : 0, bOff = Math.min(bRoom, Math.max(-bRoom, r.bz || 0));
  for (let i = 0; i < m; i++) { const c = (zA + zB) / 2 + bOff + bGap * (i - (m - 1) / 2); bogies.push(c); road.push(c - pair / 2, c + pair / 2); }
  const fits = !m || zB - zA >= (2 * m - 1) * sp - 1e-6;
  if (!m) for (let i = 0; i < r.n; i++) { const g1 = r.n > 2 && r.g1 > 0 ? Math.min(r.g1, Math.max(0, zB - zA - (r.n - 1) * (r.D + 0.01))) : 0, gm = r.n > 3 && r.gm > 0 ? Math.min(r.gm, Math.max(0, zB - zA - (r.n - 1) * (r.D + 0.03))) : 0; road.push(r.n === 1 ? (zA + zB) / 2 : i === r.n - 1 ? zB : zA + (zB - zA - g1 - gm) * i / (r.n - 1) + (i >= r.n / 2 ? gm : 0)); } // gm: a wider space in the middle (Harimau); (g1: a wider space behind the first wheel, T-54)
  const circ = [{ z: zF, y: sprFront ? yS : yI, r: sprFront ? rs : ri }, { z: zR, y: sprFront ? yI : yS, r: sprFront ? ri : rs }], [f, b] = circ, top = z => b.y + b.r + (f.y + f.r - b.y - b.r) * (z - zR) / (zF - zR);
  const auto = !(r.rn >= 0), n = auto ? Math.max(top(zF), top(zR)) - (TRACK_T + 2 * wR) > 0.12 ? m || Math.max(2, Math.min(4, Math.round((zF - zR) / 1.6))) : 0 : r.rn;
  const z0 = zR + b.r + ROLLER_R, z1 = zF - f.r - ROLLER_R, min = 2 * ROLLER_R + 0.03, max = n > 1 ? Math.max(min, (z1 - z0) / (n - 1)) : 0, even = (zF - zR) / (n + 1);
  const gap = n > 1 ? Math.min(max, Math.max(min, !auto && r.rgap > 0 ? r.rgap : even)) : 0, room = Math.max(0, (z1 - z0 - gap * (n - 1)) / 2), mid = (z0 + z1) / 2, dflt = Math.min(room, Math.max(-room, (zF + zR) / 2 - mid));
  const lo = -room - dflt, hi = room - dflt, off = auto ? 0 : Math.min(hi, Math.max(lo, r.rz || 0)), zs = []; for (let i = 0; i < n; i++) zs.push(mid + dflt + off + gap * (i - (n - 1) / 2));
  if (auto && m && n === m) for (let i = 0; i < n; i++) zs[i] = Math.min(z1 - min * (n - 1 - i), Math.max(z0 + min * i, bogies[i])); // one over each bogie
  const base = zs.slice(), ro = auto || !Array.isArray(r.ro) ? [] : r.ro, own = ro.some(v => v); if (own) {
    for (let i = 0; i < n; i++) zs[i] = Math.max(i ? zs[i - 1] + min : z0, zs[i] + (ro[i] || 0));
    for (let i = n - 1; i >= 0; i--) zs[i] = Math.min(i < n - 1 ? zs[i + 1] - min : z1, zs[i]); }
  const each = zs.map((z, i) => ({ v: z - base[i], lo: Math.min(z, i ? zs[i - 1] + min : z0) - base[i], hi: Math.max(z, i < n - 1 ? zs[i + 1] - min : z1) - base[i] })); // shift now, and how far it may go
  // rollers must clear the road wheels below them; the set keeps one line, so all are lifted alike
  let need = 0; for (const z of zs) for (const w of road) { const q = Math.abs(z - w), d = wR + ROLLER_R + 0.02; if (q < d) need = Math.max(need, TRACK_T + wR + Math.sqrt(d * d - q * q) + ROLLER_R - top(z)); }
  const roof = Math.max(0, h.clr + h.H - 0.4 - Math.max(top(zF), top(zR))), lift = n ? Math.min(roof, need + (auto ? m ? Math.max(0, (r.bsz || 1) - 1) * 0.2 : 0 : r.rh || 0)) : 0;
  return { len, lenMin, lenMax, tShift, tzLo, tzHi, own0, bMin, bMax, bGap, bRoom, bOff, stag, bogies, pair, pairMin: sp, pairMax, fits, zA, zB, pitch: r.n > 1 ? (zB - zA) / (r.n - 1) : 9, zF, zR, rs, ri, sprFront, circ, road, auto, n, gap, min, max, off, lo, hi, need, roof, lift, own, each, rollers: zs.map(z => ({ z, y: top(z) + lift - ROLLER_R, r: ROLLER_R })) };
}
// overlapping road wheels: how many axles give the Tiger's overlap (axles 0.65 wheel diameters apart)
export function stagCount(bp) { const w = rollerLayout(bp); return Math.min(LIMITS['run.n'][1], Math.max(3, Math.round((w.zB - w.zA) / (bp.run.D * 0.65)) + 1)); }
// wheeled vehicles: the spacing between neighbouring axles. run.gap 0 = automatic; a set value is kept between
// tyres touching (diameter + 6 cm) and the axles reaching the hull ends
// the steering in use, front to rear, and the automatic one: the front axle(s), the second one turning less
export const UNIT = K; // model units per metre
export const autoSteer = bp => bp.drive === 'half' ? [1] : Array.from({ length: bp.run.n }, (_, i) => i < bp.run.steerAx ? (i ? 0.55 : 1) : 0);
export const steerOf = bp => bp.run.st || autoSteer(bp);
export function wheelGap(bp) {
  const r = bp.run, L = bp.hull.L, R = r.D / 2, n = Math.max(1, r.n);
  const zA = -L / 2 + R + 0.45, zB = L / 2 - R - Math.max(0.6, L * 0.12), mid = (zA + zB) / 2;
  const lim = L / 2 - R - 0.1, min = r.D + 0.06, max = Math.max(min, 2 * lim / Math.max(1, n - 1));
  const auto = n > 1 ? (zB - zA) / (n - 1) : 0, custom = +r.gap > 0, gap = custom ? Math.min(max, Math.max(min, +r.gap)) : auto;
  // a wide set slides towards the hull's middle so the end axles stay under the hull
  const half = gap * (n - 1) / 2, c = custom ? Math.min(lim - half, Math.max(-lim + half, mid)) : mid;
  return { zA, zB, mid: c, min, max, auto, custom, gap };
}
// can it go without its main weapon? Not the recovery vehicles (a crane, no weapon to take off), nor a gun whose own chassis carry it
export const canBare = bp => !RECO[bp.hull.cab] && !(isPack(bp.hull.cab) && PACK[bp.hull.cab].emplace);
// where the thick modules and the spaced plates can go: not along lorries, pick-ups, half-tracks, guns on carriages; a turret needs a roof and walls
const NO_SIDES = new Set(['truck', 'bonnet', 'o279', 'scud', 'bereg', 'beregcp', 'beregmob', 'archer', 'malva', 'bohdana', 'koalksh', 'koalkamaz', 'm1025', 'dkm44', 'ebr90']);
export const addFits = bp => ({ hull: bp.drive !== 'half' && !NO_SIDES.has(bp.hull.cab) && !/^tek/.test(bp.hull.cab || ''), tur: bp.tur.type !== 'open' && !(PACK_T[bp.tur.type] || {}).open });
export function sanitizeBP(bp0) {
  const bp = JSON.parse(JSON.stringify(bp0 || {})), D = newBlueprint(PRESETS[bp.base] ? bp.base : 'mbt');
  const fill = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object') { if (!a[k] || typeof a[k] !== 'object') a[k] = {}; fill(a[k], b[k]); } else if (a[k] === undefined || typeof a[k] !== typeof b[k]) a[k] = b[k]; } };
  { const n = PRESETS[bp.base], h = bp.hull || {}, r = bp.run || {}; // saved in 0.1.178 (no end wheels of their own yet): these take their later, truer shape
    if (n && !r.se && (bp.base === 'strv103' ? h.H === 1.2 : bp.base === 'karl' ? h.H === 1.62 : bp.base === 'bufla' && r.fw && r.fw.D === 1.08)) for (const k of ['hull', 'run', 'tur']) bp[k] = JSON.parse(JSON.stringify(n[k])); }
  if (bp.base === 'bufla' && bp.tur && bp.tur.z === -0.86) bp.tur.z = D.tur.z; // (up to 0.1.197 its mount stood so close behind the cab that shield and crew turned through it)
  fill(bp, D);
  for (const [k, [a, b, st]] of Object.entries(LIMITS)) { let v = +getK(bp, k); if (!isFinite(v)) v = +getK(D, k) || 0; v = Math.min(k === 'run.D' && bp.drive === 'wheel' ? TYRE_D : k === 'hull.L' && tandemOf(bp) ? 18 : k === 'hull.L' && bp.drive === 'wheel' ? LORRY_L : b, Math.max(a, v)); if (st >= 1) v = Math.round(v); setK(bp, k, v); }
  if (typeof bp.base !== 'string' || !PRESETS[bp.base]) bp.base = 'mbt';
  if (!DRIVES[bp.drive]) bp.drive = 'track'; if (!ENGINES[bp.eng]) bp.eng = D.eng; if (!TRANS[bp.trans]) bp.trans = D.trans; if (!SUSP[bp.run.susp]) bp.run.susp = 'torsion';
  if (!TURRET_TYPES[bp.tur.type]) bp.tur.type = 'box'; if (!GUNS[bp.gun.id]) bp.gun.id = 'rh120'; if (openOnly(GUNS[bp.gun.id]) && bp.tur.type !== 'open') { bp.gun.id = 'how155'; bp.gun.L = 52; } // (the rails need the open mount)
  const g = gunOf(bp.gun.id); bp.gun.L = Math.min(g.Lmax, Math.max(g.Lmin, +bp.gun.L || g.L));
  if (!['none', 'baffle', 'multi'].includes(bp.gun.brake)) bp.gun.brake = 'none';
  if (!['auto', 'none', 'concentric', 'eccentric'].includes(bp.gun.evac)) bp.gun.evac = 'auto';
  if (bp.drive === 'wheel') bp.run.n = Math.min(bp.run.n, 6);
  bp.name = String(bp.name || 'Rancangan').slice(0, 32);
  const era = gunOf(bp.gun.id).era;
  const A = bp.add && typeof bp.add === 'object' ? bp.add : {};
  bp.add = { era: ['none', 'k1', 'k5'].includes(A.era) ? A.era : 'none', sideH: addFits(bp).hull && ADD_KINDS.includes(A.sideH) ? A.sideH : 'none', sideT: addFits(bp).tur && !['k1', 'k5'].includes(A.era) && ADD_KINDS.includes(A.sideT) ? A.sideT : 'none', ...Object.fromEntries([['comD', 0.25], ['spT', 10], ['spD', 0.25]].map(([k, d]) => [k, Number.isFinite(+A[k]) && +A[k] > 0 ? Math.min(ADD_LIM[k][1], Math.max(ADD_LIM[k][0], +A[k])) : d])), slat: !!A.slat, app: Math.min(80, Math.max(0, Math.round(+A.app || 0))), spare: A.spare === undefined ? era === 'ww2' : !!A.spare, mg: A.mg === undefined ? true : !!A.mg, det: A.det === undefined ? true : !!A.det, smoke: A.smoke === undefined ? era !== 'ww2' : !!A.smoke,
    // rocket launcher besides the gun: kind, place (on the turret / on the hull behind it), size 0..2, moved forward and up; noGun: the turret has no cannon
    rk: GUNS[A.rk] && GUNS[A.rk].rocket && bp.tur.type !== 'open' ? A.rk : 'none', rkPos: A.rkPos === 'hull' ? 'hull' : 'tur', rkM: A.rkM === 'side' ? 'side' : 'mid', rkS: [0, 1, 2].includes(+A.rkS) && A.rkS !== undefined ? +A.rkS : 1, rkN: +A.rkN > 0 ? Math.min(99, Math.round(+A.rkN)) : null, rkT: +A.rkT > 0 ? Math.min(10, Math.max(1, Math.round(+A.rkT))) : null, rkZ: Math.min(2.5, Math.max(-2.5, +A.rkZ || 0)), rkH: Math.min(0.8, Math.max(0, +A.rkH || 0)) };
  cleanGuns(bp); bp.add.noGun = !!A.noGun && canBare(bp);
  if (A.prev && typeof A.prev === 'object' && A.prev.tur && A.prev.gun && bp.tur.type === 'open') bp.add.prev = { tur: A.prev.tur, gun: A.prev.gun }; // (the turret and gun a bare hull launcher replaced: Workshop.setArms)
  bp.crew.radio = !!bp.crew.radio; bp.crew.out = bp.crew.out !== false; // (the commander stands in his open hatch)
  bp.run.rn = Number.isFinite(+bp.run.rn) && bp.run.rn !== null && +bp.run.rn >= 0 ? Math.min(8, Math.round(+bp.run.rn)) : -1; // return rollers, see rollerLayout
  for (const [k, a, b] of [['tl', 0, 14], ['tz', -5, tandemOf(bp) ? 7 : 5], ['bgap', 0, 8], ['bz', -5, 5], ['bpair', 0, 4], ['rgap', 0, 6], ['rz', -5, 5], ['rh', 0, 0.35]]) bp.run[k] = Math.min(b, Math.max(a, +bp.run[k] || 0));
  // run.st: steering of every tyred axle, front to rear: 0 fixed, 1 turns with the stick, below 0 the other way (size = how far); null = automatic (run.steerAx)
  if (bp.run.mid !== undefined) bp.run.mid = !!bp.run.mid;
  if (bp.run.az !== undefined) { const q = Object.values(bp.run.az || {}).map(Number); if (bp.drive === 'wheel' && q.length === bp.run.n && q.every(v => Number.isFinite(v) && Math.abs(v) < 0.6) && !(bp.run.gap > 0)) bp.run.az = q; else delete bp.run.az; } // the axles' own places, front to rear, in parts of the hull's length
  { const m = bp.drive === 'half' ? 1 : bp.run.n; bp.run.st = Array.isArray(bp.run.st) && bp.drive !== 'track' ? Array.from({ length: m }, (_, i) => Math.round(Math.min(1, Math.max(-1, +bp.run.st[i] || 0)) * 100) / 100) : null; }
  { const num = (o, D, lim) => { const s = o && typeof o === 'object' ? o : {}, q = {}; for (const k in D) q[k] = typeof D[k] === 'string' ? (lim[k][s[k]] ? s[k] : D[k]) : Math.min(lim[k][1], Math.max(lim[k][0], Number.isFinite(+s[k]) && s[k] !== null && s[k] !== undefined ? +s[k] : D[k])); return q; };
    // only what differs from the vehicle's usual shape is kept, so that shape can follow the kind of vehicle. (0.1.174 wrote every value:
    // an untouched full set of its defaults counts as nothing set)
    const own = (o, old, def, lim) => { const s = o && typeof o === 'object' ? o : {}; if (Object.keys(old).every(k => k in s && s[k] === old[k])) return {}; const q = num(s, def, lim); for (const k in q) if (q[k] === def[k]) delete q[k]; return q; };
    bp.run.fw = own(bp.run.fw, FW0, fwDef(bp), { D: [0.6, 1.4], w: [0.18, 0.6], z: [-4, 4], x: [-0.4, 0.5] });
    const bxIn = bp.run.pl && bp.run.pl.bx; bp.run.pl = own(bp.run.pl, PL0, plDef(bp), { k: PLATES, ed: [0.03, 0.4], ef: PLATE_ENDS, er: PLATE_ENDS, d: [0.08, 0.6], bx: [0, 4],  f: [-10, 10], r: [-10, 10], w: [-0.2, 0.4], y: [0, 0.5], t: [3, 50] });
    { const b = bp.run.pl.bx; if (bxIn === null || bxIn === undefined || !Number.isFinite(+bxIn)) delete bp.run.pl.bx; else if (b !== undefined) bp.run.pl.bx = Math.round(b); }
    bp.run.bm = num(bp.run.bm, { k: 'std', w: 0, h: 0.19, y: 0, z: 0, wg: 'full' }, { k: BUMPERS, w: [-1.2, 0.6], h: [0.1, 0.5], y: [-0.25, 0.5], z: [0, 0.6], wg: WINGS }); }
  bp.run.bsz = Math.min(1.6, Math.max(0.6, +bp.run.bsz || 1));
  { const q = bp.run.se, D0 = { rs: [0.2, 0.55], ri: [0.2, 0.55], ys: [0.4, 1.3], yi: [0.4, 1.3], sf: [0, 1], f: [0, 2.5], r: [0, 2.5] }; if (q !== undefined) { if (q && typeof q === 'object' && bp.drive !== 'wheel') { const o = {}; for (const [k, [a, b]] of Object.entries(D0)) o[k] = Math.min(b, Math.max(a, +q[k] || 0)); o.ys = Math.max(o.ys, o.rs + 0.1); o.yi = Math.max(o.yi, o.ri + 0.1); if (q.ov) o.ov = 1; /* (the idler is a road wheel's twin and stands among them) */ bp.run.se = o; } else delete bp.run.se; } }
  bp.run.ro = Array.isArray(bp.run.ro) ? bp.run.ro.slice(0, 8).map(v => Math.min(8, Math.max(-8, +v || 0))) : [];
  if (!LAYS[bp.run.lay]) bp.run.lay = 'single';
  if (!WHEELS[bp.run.wm]) bp.run.wm = 'dish'; for (const [k, L] of [['tt', TREADS], ['ts', SIDEWALLS], ['tr', RIMS]]) if (bp.run[k] !== undefined && !Object.hasOwn(L, bp.run[k])) delete bp.run[k];
  if (bp.run.lay === 'bogie' && bp.drive !== 'wheel') { // an even number of wheels that do not touch
    bp.run.n = Math.min(12, bp.run.n + bp.run.n % 2);
    while (bp.run.D > 0.25 && !rollerLayout(bp).fits) bp.run.D = Math.round((bp.run.D - 0.01) * 100) / 100;
    while (bp.run.n > 2 && !rollerLayout(bp).fits) bp.run.n -= 2;
  }
  // every second axle shares a plane, so its wheels must not touch
  if ((bp.run.lay === 'inter' || bp.run.lay === 'over') && bp.drive !== 'wheel') while (bp.run.D > 0.25 && bp.run.D > 2 * rollerLayout(bp).pitch - 0.05) bp.run.D = Math.round((bp.run.D - 0.01) * 100) / 100;
  if (!FENDERS[bp.run.fender]) bp.run.fender = 'round';
  if (!SIDEKITS[bp.run.kit]) bp.run.kit = 'full';
  if (RECO[bp.hull.cab] && bp.drive === (bp.hull.cab === 'sdkfz9' ? 'half' : 'track')) { // a recovery vehicle keeps its crane, its machine gun and its body; what its gear can do is the player's choice
    const D = PRESETS[bp.hull.cab]; if (bp.tur.type !== 'open') bp.tur = { ...bp.tur, ...D.tur }; bp.gun = { ...bp.gun, ...D.gun }; bp.hull.free = null; bp.tur.free = null; bp.hull.engFront = D.hull.engFront; bp.reco = recoOpt(bp.reco); } else delete bp.reco;
  { const P = isPack(bp.hull.cab) && !RECO[bp.hull.cab] && PACK[bp.hull.cab]; if (P && P.nt && P.emplace && bp.drive === (P.drive || 'track')) { const D = PRESETS[bp.hull.cab]; if (bp.tur.type !== 'open') bp.tur = { ...bp.tur, ...D.tur }; bp.gun = { ...bp.gun, ...D.gun }; bp.hull.free = null; bp.tur.free = null; bp.hull.engFront = false; } } // (a gun that is set down on the ground is the vehicle itself: it keeps it)
  if (!CABS[bp.hull.cab]) bp.hull.cab = 'hatch'; if (HALF_CABS[bp.hull.cab] && bp.drive !== 'half') bp.hull.cab = 'bonnet'; if (bp.hull.cab === 'sdkfz9' && (bp.tur.type !== 'open' || !gunOf(bp.gun.id).mg)) bp.hull.cab = 'sdkfz8'; if (bp.hull.cab === 'strv' && (bp.drive !== 'track' || bp.tur.type !== 'casemate' || bp.hull.free || bp.tur.free)) bp.hull.cab = 'hatch'; if (bp.hull.cab === 'm1' && (bp.drive !== 'track' || bp.hull.free)) bp.hull.cab = 'hatch'; if (['kv', 't34', 'o279', 't62', 't72', 'leo2'].includes(bp.hull.cab) && (bp.drive !== 'track' || bp.hull.free || bp.hull.engFront || bp.tur.type === 'casemate')) bp.hull.cab = 'hatch'; if (isPack(bp.hull.cab)) { const P = PACK[bp.hull.cab]; if (bp.drive !== (P.drive || 'track') || bp.hull.free || bp.hull.engFront || bp.tur.type === 'casemate') bp.hull.cab = 'hatch'; else bp.run.kit = 'none'; } if ((bp.tur.type === 'm1' || OWN_T[bp.tur.type]) && bp.tur.free) bp.tur.type = 'box'; // (that body stands over the half-track's short tracks)
  if (packQuad(bp) && bp.drive === 'track') bp.run.quad = true; else if (bp.run.quad) { // four tracks: under a hull of its own, not under the M1's body, the Strv's, nor the mortar's frame; no bogies
    if (!quadFits(bp)) delete bp.run.quad; else { bp.run.quad = true; if (bp.run.lay === 'bogie') bp.run.lay = 'single'; bp.run.tw = Math.min(bp.run.tw, Math.max(0.25, Math.floor(quadMaxTw(bp.hull.W) * 100) / 100)); } } else delete bp.run.quad;
  if (bp.drive !== 'wheel' || !['rear', 'all'].includes(bp.run.dual)) delete bp.run.dual;
  if (ownWings(bp)) bp.run.fender = 'none'; // (its body has its own: a second one would stand in it)
  const O = bp.off && typeof bp.off === 'object' ? bp.off : {}; bp.off = {}; // moved fittings: [left, forward] in metres from their usual place
  for (const k of ['cup', 'hat', 'sgt', 'box', 'exh', 'trans', 'rkR', 'rkH', 'rkE']) { const q = O[k]; if (Array.isArray(q) && q.length === 2) bp.off[k] = q.map(v => Math.min(6, Math.max(-6, +v || 0))); }
  if (Array.isArray(O.gun) && O.gun.length === 3) bp.off.gun = O.gun.map(v => Math.min(3, Math.max(-3, +v || 0))); // gun and mantlet: [left, forward, up]
  if (Array.isArray(O.cam) && O.cam.length === 3) bp.off.cam = O.cam.map((v, i) => Math.min(i === 2 ? 2 : 6, Math.max(i === 2 ? -2 : -6, +v || 0))); // aim camera: [left, forward, up] from the sight
  if (bp.hull.cab === 'm1') for (const k of ['box', 'exh']) delete bp.off[k]; if (bp.tur.type === 'm1') for (const k of ['cup', 'hat', 'sgt', 'gun']) delete bp.off[k]; // (those are where they are on the real one)
  const pos = {}; for (const id of ['driver', 'radio', 'gunner', 'commander', 'loader']) { const q = bp.crew.pos && bp.crew.pos[id]; if (Array.isArray(q) && q.length === 2) pos[id] = [Math.min(1, Math.max(-1, +q[0] || 0)), Math.min(id === 'driver' ? 7 : 1.5, Math.max(id === 'driver' ? -7 : -1.5, +q[1] || 0))]; if (id === 'driver' && pos[id]) pos[id][0] = Math.min(2.5, Math.max(-2.5, +q[0] || 0)); if (id === 'gunner' && pos[id]) pos[id] = q.map(v => Math.min(4, Math.max(-4, +v || 0))); } bp.crew.pos = pos;
  for (const [o, N, lim] of [[bp.hull, 4, [6, 3, 2.5]], [bp.tur, 3, [3, 1.6, 2.2]]]) { // free shapes: 2..16 sections of N points
    const f = o.free; if (!f || !Array.isArray(f.sec) || f.sec.length < 2) { o.free = null; continue; }
    const sec = f.sec.slice(0, 16).filter(q => q && Array.isArray(q.p) && q.p.length === N).map(q => ({ z: Math.min(lim[0], Math.max(-lim[0], +q.z || 0)), p: q.p.map(v => [Math.min(lim[2], Math.max(0, +v[0] || 0)), Math.min(lim[1], Math.max(o === bp.hull ? 0.1 : 0, +v[1] || 0))]) }));
    const ft = {}; for (const [k, v] of Object.entries(f.ft || {})) if (/^(\d+_\d+|cf|cr)$/.test(k)) ft[k] = Math.min(900, Math.max(5, Math.round(+v || 20)));
    o.free = sec.length >= 2 ? { sec: sec.sort((a, b) => b.z - a.z), ft } : null;
  }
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
  const meet = (A, B) => { const den = A.d[0] * B.d[1] - A.d[1] * B.d[0]; if (Math.abs(den) < 1e-6) return B.p.slice();
    const t = ((B.p[0] - A.p[0]) * B.d[1] - (B.p[1] - A.p[1]) * B.d[0]) / den; return [A.p[0] + A.d[0] * t, A.p[1] + A.d[1] * t]; };
  // vertex i = edge i-1 line x edge i line. A short edge between two more steeply sloped ones (a chamfered
  // corner) can be overtaken by its neighbours: its top edge then points backwards and the roof polygon folds
  // over itself (the roof showed as a pit). Such an edge is dropped (its two top vertices merge where the
  // neighbouring lines meet) and the test repeats until every remaining top edge runs the same way as below
  const on = plan.map(() => true); let top = [];
  for (let pass = 0; pass < n; pass++) {
    const prevOn = i => { for (let k = 0; k < n; k++) { const e = (i - k + n) % n; if (on[e]) return e; } return i; };
    const nextOn = i => { for (let k = 0; k < n; k++) { const e = (i + k) % n; if (on[e]) return e; } return i; };
    top = plan.map((_, i) => meet(lines[prevOn((i - 1 + n) % n)], lines[nextOn(i)]));
    let worst = -1, wv = 0;
    for (let i = 0; i < n; i++) { if (!on[i]) continue; const j = (i + 1) % n, v = (top[j][0] - top[i][0]) * lines[i].d[0] + (top[j][1] - top[i][1]) * lines[i].d[1];
      if (v < wv - 1e-6) { wv = v; worst = i; } }
    if (worst < 0 || on.filter(Boolean).length <= 3) break;
    on[worst] = false;
  }
  const bot = plan.map(p => V(p[0], y0, p[1])), tp = top.map(p => V(p[0], y1, p[1])), faces = [];
  const same = (a, b) => a.distanceToSquared(b) < 1e-8;
  const tpU = tp.filter((q, i) => !same(q, tp[(i + 1) % n]));
  faces.push({ pts: bot, lab: botLab }, { pts: tpU.length >= 3 ? tpU : tp, lab: topLab });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push({ pts: same(tp[i], tp[j]) ? [bot[i], bot[j], tp[i]] : [bot[i], bot[j], tp[j], tp[i]], lab: i }); }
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
// what has the army's base colour gets another one
const repaint = (g, c) => { const C = g.attributes.color; if (C) for (let i = 0; i < C.count; i++) if (Math.abs(C.getX(i) - 0.27) < 0.002 && Math.abs(C.getY(i) - 0.2) < 0.002 && Math.abs(C.getZ(i) - 0.095) < 0.002) C.setXYZ(i, ...c); return g; };
const PAINT = [0.27, 0.2, 0.095], DARK = [0.03, 0.03, 0.028], METAL = [0.16, 0.155, 0.14], RUBBER = [0.022, 0.022, 0.022], GLASS = [0.05, 0.08, 0.09], LAMP = [0.7, 0.7, 0.62];
function paint(g, col) {
  if (g.index) { // (corners written out one by one, straight from the arrays: thousands of small parts make a vehicle)
    const I = g.index.array, n = I.length, q = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const a = g.attributes[k]; if (!a) continue; const A = a.array, o = new Float32Array(n * 3); for (let i = 0, j = 0; i < n; i++, j += 3) { const s = I[i] * 3; o[j] = A[s]; o[j + 1] = A[s + 1]; o[j + 2] = A[s + 2]; } q.setAttribute(k, new THREE.BufferAttribute(o, 3)); } q.userData = g.userData; g = q; }
  else for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, c = new Float32Array(n * 3), [c0, c1, c2] = col;
  for (let j = 0; j < c.length; j += 3) { c[j] = c0; c[j + 1] = c1; c[j + 2] = c2; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const boxM = (w, h, l, x, y, z, col, ry = 0, rx = 0) => { const g = new THREE.BoxGeometry(w, h, l); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); return paint(g, col); };
const cylX = (r, w, x, y, z, col, seg = 18, r2 = r) => { const g = new THREE.CylinderGeometry(r, r2, w, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return paint(g, col); };
const cylY = (r, h, x, y, z, col, seg = 16) => { const g = new THREE.CylinderGeometry(r, r, h, seg); g.translate(x, y, z); return paint(g, col); };
const cylZ = (r, l, x, y, z, col, seg = 12) => { const g = new THREE.CylinderGeometry(r, r, l, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z); return paint(g, col); };
const merge = gs => { const a = gs.filter(Boolean); return a.length ? mergeGeometries(a, false) : null; };
const toModel = g => {
  const p = g && g.attributes.position; if (!p) return g; if (!(p.array instanceof Float32Array) || p.itemSize !== 3 || p.isInterleavedBufferAttribute || p.normalized || g.attributes.tangent) return g.scale(K, K, K);
  const a = p.array; for (let i = 0; i < a.length; i++) a[i] *= K; p.needsUpdate = true; if (g.boundingBox) g.computeBoundingBox(); if (g.boundingSphere) g.computeBoundingSphere(); return g; // (the same size every way: the normals stay as they are)
};

// ---- exhausts. A bent pipe is a real tube: open at the end, dark inside, with a rolled lip and heat-stained steel
const RUST = [0.13, 0.066, 0.036], HEAT = [0.085, 0.07, 0.062], SOOT = [0.006, 0.006, 0.006];
export function pipeGeo(pts, r, out, col = RUST) {
  const cv = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35), n = 5 * (pts.length - 1), end = pts[pts.length - 1], dir = cv.getTangent(1).normalize();
  const t = paint(new THREE.TubeGeometry(cv, n, r, 14, false), col), C = t.attributes.color, P = t.attributes.position;
  for (let i = 0; i < C.count; i++) { const d = Math.hypot(P.getX(i) - end.x, P.getY(i) - end.y, P.getZ(i) - end.z), k = 0.25 + 0.75 * Math.min(1, d / (r * 4)); C.setXYZ(i, C.getX(i) * k, C.getY(i) * k, C.getZ(i) * k); } // sooty towards the mouth
  const inner = new THREE.CylinderGeometry(r * 0.84, r * 0.84, r * 3, 14, 1, true); inner.scale(-1, 1, 1); inner.computeVertexNormals(); // seen from inside
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), at = (g, d) => { g.applyQuaternion(q); g.translate(end.x + dir.x * d, end.y + dir.y * d, end.z + dir.z * d); return g; };
  const floor = new THREE.CircleGeometry(r * 0.9, 14); floor.rotateX(-Math.PI / 2);
  const lip = new THREE.TorusGeometry(r * 0.94, r * 0.13, 6, 16); lip.rotateX(Math.PI / 2);
  // the tube's own end is open, so the bore is a dark well a little deeper than its walls
  out.push(t, paint(at(inner, -r * 1.45), SOOT), paint(at(floor, -r * 2.6), SOOT), paint(at(lip, 0), HEAT));
  return { p: end.clone().addScaledVector(dir, r * 0.3), d: dir, r };
}
// a silencer drum lying along z, with end caps, straps and a slotted heat shield; x side s, centre (x, y, z)
function silencer(r, len, x, y, z, s, out) {
  out.push(cylZ(r, len, x, y, z, RUST, 20), cylZ(r * 1.05, 0.03, x, y, z + len / 2, HEAT, 20), cylZ(r * 1.05, 0.03, x, y, z - len / 2, HEAT, 20));
  for (const q of [-0.3, 0.3]) out.push(cylZ(r * 1.07, 0.035, x, y, z + q * len, METAL, 20), boxM(r * 1.1, r, 0.04, x, y - r * 0.7, z + q * len, METAL));
  const n = 7, R = r + 0.035; for (let i = 0; i < n; i++) { const a = (-0.15 + i / (n - 1) * 1.45) * (Math.PI / 2), c = Math.cos(a), sn = Math.sin(a), g = new THREE.BoxGeometry(0.008, r * 0.3, len * 0.84); g.rotateZ(a); g.translate(x + s * c * R, y + sn * R, z); out.push(paint(g, PAINT)); }
  for (const q of [-0.4, 0, 0.4]) for (let i = 0; i < n - 1; i++) { const a = (-0.15 + (i + 0.5) / (n - 1) * 1.45) * (Math.PI / 2), g = new THREE.BoxGeometry(0.006, r * 0.34, 0.03); g.rotateZ(a); g.translate(x + s * Math.cos(a) * (R - 0.004), y + Math.sin(a) * (R - 0.004), z + q * len); out.push(paint(g, PAINT)); }
}

// road wheel (dual disc with rubber tyres) / tyre / sprocket / idler, centred at (x, y, z), axis along x
// planes: [i, j] = the two of four planes across the track its discs lie in (0 = outside), gap = room for the axle
// one wheel disc of the chosen model: rubber tyre on a rim, then spokes, a pressed dish, a holed plate or a flat plate
function wheelDisc(out, wm, r, ww, xc, y, z) {
  const ring = (pts, col, seg = 28) => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a * r, b * ww)), seg); g.rotateZ(Math.PI / 2); g.translate(xc, y, z); out.push(paint(g, col)); };
  const at = (n, rr, f) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; f(y + Math.cos(a) * r * rr, z + Math.sin(a) * r * rr, a); } };
  if (wm === 'spoke' || wm === 'stamp') {
    ring([[0.83, -0.46], [0.97, -0.5], [1, -0.44], [1, 0.44], [0.97, 0.5], [0.83, 0.46]], RUBBER); // tyre
    if (wm === 'spoke') {
      ring([[0.84, -0.5], [0.84, 0.5], [0.79, 0.52], [0.72, 0.4], [0.72, -0.4], [0.79, -0.52], [0.84, -0.5]].reverse(), PAINT); // rim, open in the middle
      at(5, 0.51, (yy, zz, a) => { out.push(boxM(ww * 0.42, r * 0.5, r * 0.17, xc, yy, zz, PAINT, 0, a), boxM(ww * 0.74, r * 0.48, r * 0.055, xc, yy, zz, PAINT, 0, a)); }); // spokes with a rib
      out.push(cylX(r * 0.33, ww * 0.8, xc, y, z, PAINT, 20));
    } else {
      ring([[0, -0.36], [0.26, -0.36], [0.34, -0.12], [0.62, -0.16], [0.74, -0.42], [0.8, -0.53], [0.85, -0.5], [0.85, 0.5], [0.8, 0.53], [0.74, 0.42], [0.62, 0.16], [0.34, 0.12], [0.26, 0.36], [0, 0.36]], PAINT);
    }
    out.push(cylX(r * 0.2, ww + 0.03, xc, y, z, METAL, 14)); at(6, 0.26, (yy, zz) => out.push(cylX(0.014, ww * 0.8 + 0.02, xc, yy, zz, DARK, 6))); return;
  }
  if (wm === 'star') { // five hollow arms between a dished rim and a large hub, open between them
    ring([[0.86, -0.46], [0.97, -0.5], [1, -0.44], [1, 0.44], [0.97, 0.5], [0.86, 0.46]], RUBBER); ring([[0.88, -0.5], [0.88, 0.5], [0.86, 0.6], [0.78, 0.6], [0.74, 0.3], [0.74, -0.3], [0.78, -0.6], [0.86, -0.6], [0.88, -0.5]].reverse(), PAINT); out.push(cylX(r * 0.76, ww * 0.2, xc, y, z, DARK, 24));
    at(5, 0.57, (yy, zz, a) => { out.push(boxM(ww * 0.96, r * 0.46, r * 0.32, xc, yy, zz, PAINT, 0, a), boxM(ww * 1.12, r * 0.44, r * 0.08, xc, yy, zz, PAINT, 0, a)); }); out.push(cylX(r * 0.36, ww * 1.12, xc, y, z, PAINT, 24), cylX(r * 0.2, ww * 1.16 + 0.05, xc, y, z, PAINT, 18)); at(10, 0.29, (yy, zz) => out.push(cylX(0.013, ww * 1.12 + 0.024, xc, yy, zz, METAL, 6))); return; }
  if (PACK_WHEELS[wm]) return packDisc(wm, { ring, at, out, cylX, boxM, r, ww, xc, y, z, PAINT, DARK, METAL, RUBBER, paint });
  out.push(cylX(r, ww, xc, y, z, RUBBER, 22), cylX(r * 0.86, ww + 0.012, xc, y, z, PAINT, 22), cylX(r * 0.3, ww + 0.04, xc, y, z, METAL, 12));
  if (wm === 'kv') { ring([[0.3, 0.56], [0.36, 0.5], [0.66, 0.5], [0.72, 0.58], [0.88, 0.58], [0.9, 0.5]], PAINT); ring([[0.9, -0.5], [0.88, -0.58], [0.72, -0.58], [0.66, -0.5], [0.36, -0.5], [0.3, -0.56]], PAINT); out.push(cylX(r * 0.34, ww + 0.07, xc, y, z, PAINT, 20)); at(8, 0.52, (yy, zz) => out.push(cylX(r * 0.075, ww + 0.02, xc, yy, zz, DARK, 10))); at(8, 0.8, (yy, zz) => out.push(cylX(0.014, ww * 1.16 + 0.03, xc, yy, zz, METAL, 6))); }
  if (wm === 't72' || wm === 'leo') { // a deep dish: ribs (T-72) or a ring of bolts and round the hub a broad cone (Leopard 2)
    const t = wm === 't72', p = t ? [[0.3, 0.62], [0.4, 0.52], [0.7, 0.44], [0.76, 0.58], [0.87, 0.58], [0.88, 0.5]] : [[0.34, 0.66], [0.42, 0.46], [0.6, 0.42], [0.7, 0.54], [0.8, 0.6], [0.87, 0.58], [0.88, 0.5]]; ring(p, PAINT); ring(p.map(([a, b]) => [a, -b]).reverse(), PAINT);
    if (t) at(8, 0.55, (yy, zz, a) => out.push(boxM(ww * 1.1, r * 0.38, r * 0.05, xc, yy, zz, PAINT, 0, a))); else at(10, 0.52, (yy, zz) => out.push(cylX(0.016, ww * 0.88 + 0.03, xc, yy, zz, METAL, 6)));
    out.push(cylX(r * (t ? 0.3 : 0.34), ww * 1.3, xc, y, z, PAINT, 22), cylX(r * 0.2, ww * 1.3 + 0.04, xc, y, z, t ? PAINT : METAL, 18)); at(8, 0.25, (yy, zz) => out.push(cylX(0.012, ww * 1.3 + 0.022, xc, yy, zz, DARK, 6))); return; }
  if (wm === 'holes') { at(10, 0.62, (yy, zz) => out.push(cylX(r * 0.1, ww + 0.016, xc, yy, zz, DARK, 12))); out.push(cylX(r * 0.42, ww + 0.026, xc, y, z, PAINT, 20)); }
  at(6, 0.2, (yy, zz) => out.push(cylX(0.022, ww + 0.05, xc, yy, zz, DARK, 6)));
}
// Sherman-type bogie: a bracket on the hull side, two volute springs in it and an arm to each wheel, on both sides of the wheels.
// arms + springs go to their own part, whose vertices follow the wheels' travel (armShader in tank.js): aArm = [wheel, how much of
// its travel], wheel = 2 * (road wheel from the rear) + (0 left, 1 right). j = the bogie's number from the rear
// torsion bars, drawn (run.arms): housing of the bar on the hull, trailing arm from it down to the wheel's axle, bump stop above; the first two wheels and
// the last also have a damper from the arm up to the hull. z0, y0: the wheel's axle; i: its number for armShader; xw: inner face of the wheel, xh: a place inside the hull
function torsionArm(out, arms, i, s, xw, xh, y0, z0, damp) {
  const dz = 0.4, dy = 0.17, a = 0.055, x = s * (xw - 0.085 - a / 2), l = Math.hypot(dz, dy), tilt = Math.atan2(dy, dz), N = 20;
  const moving = (g, f) => { const P = g.attributes.position, w = new Float32Array(P.count * 2); for (let k = 0; k < P.count; k++) { w[k * 2] = i; w[k * 2 + 1] = typeof f === 'number' ? f : Math.max(0, Math.min(1, f(P.getY(k), P.getZ(k)))); } g.setAttribute('aArm', new THREE.BufferAttribute(w, 2)); arms.push(g); }, near = (y, z) => (z0 + dz - z) / dz;
  // the arm: a forged bar, thick at the pivot and slender at the wheel
  const q = n => Array.from({ length: n }, (_, j) => j / (n - 1) * Math.PI), sh = new THREE.Shape([...q(9).map(t => new THREE.Vector2(Math.sin(t) * 0.095, Math.cos(t) * 0.095)), ...q(9).map(t => new THREE.Vector2(-l - Math.sin(t) * 0.072, -Math.cos(t) * 0.072))]), g = new THREE.ExtrudeGeometry(sh, { depth: a, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -a / 2); g.rotateZ(tilt); g.rotateY(-Math.PI / 2); g.translate(x, y0 + dy, z0 + dz); moving(paint(g, PAINT), near);
  moving(cylX(0.05, 0.2, x + s * 0.08, y0, z0, METAL, 16), 1); moving(cylX(0.06, 0.02, x - s * (a / 2 + 0.014), y0, z0, METAL, 16), 1);
  const X = x - s * (a / 2 + 0.01); out.push(cylX(0.118, 0.1, X - s * 0.05, y0 + dy, z0 + dz, PAINT, N), cylX(0.1, Math.abs(X) - xh, s * (Math.abs(X) + xh) / 2, y0 + dy, z0 + dz, PAINT, N), cylX(0.06, 0.02, x + s * (a / 2 + 0.014), y0 + dy, z0 + dz, METAL, N));
  for (let k = 0; k < 8; k++) { const t = k / 8 * 2 * Math.PI; out.push(cylX(0.012, 0.014, X - s * 0.002, y0 + dy + Math.cos(t) * 0.104, z0 + dz + Math.sin(t) * 0.104, METAL, 6)); }
  out.push(boxM(Math.abs(x) + a / 2 - xh, 0.07, 0.11, s * (Math.abs(x) + a / 2 + xh) / 2, y0 + dy + 0.13, z0 + 0.02, PAINT), boxM(0.07, 0.05, 0.09, x, y0 + dy + 0.075, z0 + 0.02, DARK)); // (bump stop: a bracket with its rubber)
  if (!damp) return;
  const A = [y0 + dy * 0.42, z0 + dz * 0.42], B = [y0 + 0.5, z0 - 0.06], L = Math.hypot(B[0] - A[0], B[1] - A[1]), t = Math.atan2(B[1] - A[1], B[0] - A[0]), xd = x - s * 0.085, rod = (r, u, v, c) => { const k = (u + v) / 2; const h = cylY(r, L * (v - u), 0, 0, 0, c, 14); h.rotateX(t); h.translate(xd, A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k); return h; }, f = y => 0.58 * (1 - (y - A[0]) / (B[0] - A[0]));
  moving(rod(0.024, 0, 0.6, METAL), f); moving(rod(0.045, 0.45, 1, PAINT), f); moving(cylX(0.036, 0.15, x - s * 0.05, A[0], A[1], METAL, 12), 0.58); out.push(cylX(0.045, Math.abs(xd) + 0.06 - xh, s * (Math.abs(xd) + 0.06 + xh) / 2, B[0], B[1], PAINT, 12));
}
// overlapping wheels: a flat crank close along the hull side, its stub axle reaching out to the nearest disc of its wheel (inner = false: the second row)
function flatArm(out, arms, i, s, xh, reach, y0, z0, r) {
  const dz = Math.min(0.34, r * 0.85), dy = 0.13, a = 0.024, x = s * (xh + 0.006 + a / 2), l = Math.hypot(dz, dy), N = 20;
  const moving = (g, f) => { const P = g.attributes.position, w = new Float32Array(P.count * 2); for (let k = 0; k < P.count; k++) { w[k * 2] = i; w[k * 2 + 1] = f ? Math.max(0, Math.min(1, (z0 + dz - P.getZ(k)) / dz)) : 1; } g.setAttribute('aArm', new THREE.BufferAttribute(w, 2)); arms.push(g); };
  const q = n => Array.from({ length: n }, (_, j) => j / (n - 1) * Math.PI), sh = new THREE.Shape([...q(9).map(t => new THREE.Vector2(Math.sin(t) * 0.11, Math.cos(t) * 0.11)), ...q(9).map(t => new THREE.Vector2(-l - Math.sin(t) * 0.08, -Math.cos(t) * 0.08))]), g = new THREE.ExtrudeGeometry(sh, { depth: a, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -a / 2); g.rotateZ(Math.atan2(dy, dz)); g.rotateY(-Math.PI / 2); g.translate(x, y0 + dy, z0 + dz); moving(paint(g, PAINT), true);
  moving(cylX(0.055, reach - xh - 0.01, s * (xh + 0.01 + reach) / 2, y0, z0, METAL, 16), false);
  out.push(cylX(0.135, 0.014, s * (xh + 0.003), y0 + dy, z0 + dz, PAINT, N), cylX(0.06, 0.05, s * (xh + 0.016), y0 + dy, z0 + dz, METAL, N));
  for (let k = 0; k < 6; k++) { const t = k / 6 * 2 * Math.PI; out.push(cylX(0.01, 0.012, s * (xh + 0.036), y0 + dy + Math.cos(t) * 0.085, z0 + dz + Math.sin(t) * 0.085, METAL, 6)); }
}
function bogieGeo(out, arms, j, s, trackX, tw, hullX, y, z, pair, D, top, sz = 1, kind = '') {
  const R = D / 2, hw = tw * 0.3, a0 = Math.max(0.02, Math.min(0.045, tw * 0.09)), a = sz === 1 ? a0 : Math.min(a0 * sz, Math.max(a0, (tw * 0.2 + 0.018) / 1.8)), y0 = y + R * 0.2, y1 = Math.max(y0 + 0.12, sz < 1 ? y0 + (top - y0) * (0.4 + 0.6 * sz) : top), h = y1 - y0;
  // pb = width of the frame (a wide pair gets longer arms, not a stretched frame); what lies between the wheels keeps clear of them
  const p0 = Math.min(pair, D * 1.3), pb = p0 * sz, clear = dy => dy >= R ? 9 : pair / 2 - Math.sqrt(R * R - dy * dy) - 0.01, capW = Math.min(p0 * 0.28 * sz, Math.max(p0 * 0.28, clear(y1 - h * 0.12 - y))), ps = p0 * Math.min(sz, Math.max(1, clear(y0 + h * 0.32 - y) / (p0 * 0.16)));
  const LF = kind === 'leaf';
  const moving = (g, e, f) => { const P = g.attributes.position, w = new Float32Array(P.count * 2), i = 2 * (2 * j + (e > 0 ? 1 : 0)) + (s > 0 ? 0 : 1);
    for (let k = 0; k < P.count; k++) { w[k * 2] = i; w[k * 2 + 1] = typeof f === 'number' ? f : f(P.getZ(k)); } g.setAttribute('aArm', new THREE.BufferAttribute(w, 2)); arms.push(g); };
  if (LF) { for (const q of [-1, 1]) { const xa = s * trackX + q * (hw + 0.03); for (const e of [-1, 1]) { const dz = pair / 2, dy = R * 0.5, l = Math.hypot(dz, dy); moving(boxM(0.028, R * 0.36, l, xa, y + dy / 2, z + e * dz / 2, PAINT, 0, e * Math.atan2(dy, dz)), e, zz => Math.max(0, Math.min(1, (zz - z) * e / dz))); moving(cylX(R * 0.24, 0.05, xa, y, z + e * dz, METAL, 14), e, 1); } out.push(cylX(R * 0.24, 0.06, xa, y + R * 0.5, z, METAL, 12), boxM(0.03, R * 1.2, R * 0.55, xa, y + R * 1.0, z, PAINT)); } out.push(cylX(R * 0.17, hw * 2 + 0.12, s * trackX, y + R * 1.42, z, METAL, 12)); return; } // (two wheels on a rocker that hangs from the end of a long leaf spring: Italian tanks)
  for (const q of [-1, 1]) { const x = s * trackX + q * (hw + a / 2 + 0.012), xa = x + q * a * 0.75; // the arms run outside the bracket's plates
    const sh = new THREE.Shape(); sh.moveTo(-pb * 0.2, 0); sh.lineTo(pb * 0.2, 0); sh.lineTo(pb * 0.36, h * 0.5); sh.lineTo(pb * 0.3, h); sh.lineTo(-pb * 0.3, h); sh.lineTo(-pb * 0.36, h * 0.5); sh.closePath();
    const hole = new THREE.Path(); hole.moveTo(-pb * 0.17, h * 0.3); hole.lineTo(-pb * 0.17, h * 0.84); hole.lineTo(pb * 0.17, h * 0.84); hole.lineTo(pb * 0.17, h * 0.3); hole.closePath(); sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: a, bevelEnabled: false }); g.translate(0, 0, -a / 2); g.rotateY(Math.PI / 2); g.translate(x, y0, z); out.push(paint(g, PAINT));
    for (const e of [-1, 1]) { const dz = pair / 2, dy = R * 0.34, l = Math.hypot(dz, dy); // arm from the bracket's foot down to the axle
      moving(boxM(a * 0.7, Math.max(0.05, R * 0.24) * sz, l, xa, y + dy / 2, z + e * dz / 2, PAINT, 0, e * Math.atan2(dy, dz)), e, zz => Math.max(0, Math.min(1, (zz - z) * e / dz)));
      moving(cylX(R * 0.22 * sz, a * 1.6, x + q * a * 0.45, y, z + e * dz, METAL, 14), e, 1); }
    out.push(cylX(R * 0.2 * sz, a * 2.2, x + q * a * 0.45, y + R * 0.34, z, METAL, 12)); }
  if (kind === 'hv') { // horizontal volute springs over the wheels, squeezed between the arms' upper ends (M4A3E8)
    const ys = y + R * 1.12, l = pair * 0.62; for (const q of [-1, 1]) for (let i = 0; i < 5; i++) out.push(cylZ(R * (0.3 - i * 0.022), l * 0.2, s * trackX, ys, z + q * (l * 0.04 + i * l * 0.095), i % 2 ? DARK : METAL, 16)); out.push(boxM(hw * 1.5, R * 0.75, 0.05, s * trackX, ys, z, PAINT)); for (const e of [-1, 1]) { moving(boxM(hw * 1.1, R * 0.95, 0.06, s * trackX, ys - R * 0.25, z + e * l * 0.56, PAINT, 0, e * 0.16), e, 0.3); for (const q of [-1, 1]) out.push(cylZ(R * 0.1, l * 1.05, s * trackX + q * hw * 0.75, ys + R * 0.42, z, METAL, 10)); }
    const xo = trackX - hw; out.push(boxM(xo - hullX + 0.06, R * 0.7, pb * 0.36, s * (xo + hullX - 0.06) / 2, ys - R * 0.1, z, PAINT)); return; }
  if (kind === 'top') { // the early bogie of the M3: its return roller sits on the head of the bracket
    out.push(cylX(R * 0.42, hw * 1.5, s * trackX, y1 + R * 0.12, z, RUBBER, 22), cylX(R * 0.16, hw * 2.1, s * trackX, y1 + R * 0.12, z, METAL, 12)); }
  const cylY = (r, hh, yy, zz, col) => { const g = new THREE.CylinderGeometry(r, r * 0.8, hh, 14); g.translate(s * trackX, yy, zz); return paint(g, col); };
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) moving(cylY(ps * 0.075 * (1 - i * 0.06), h * 0.12, y0 + h * (0.38 + i * 0.13), z + e * ps * 0.085, i % 2 ? DARK : METAL), e, 0.4 * (3 - i) / 3); // volute springs, squeezed from below
  out.push(boxM(hw * 2 + 0.03, h * 0.12, capW * 2, s * trackX, y1 - h * 0.06, z, PAINT)); // cap
  const xo = trackX - hw; out.push(boxM(xo - hullX + 0.06, h * 0.7, pb * 0.4, s * (xo + hullX - 0.06) / 2, y0 + h * 0.6, z, PAINT)); // to the hull
}
// (kept for the workshop: most changes there leave the wheels as they are)
const wheelsMade = new Map();
function roadWheel(...a) { const k = JSON.stringify(a); let g = wheelsMade.get(k); if (g) wheelsMade.delete(k); else g = makeRoadWheel(...a); wheelsMade.set(k, g); if (wheelsMade.size > 72) wheelsMade.delete(wheelsMade.keys().next().value); return g.clone(); }
function makeRoadWheel(r, w, x, y, z, dual, planes, gap = 1, wm = 'dish') {
  const out = [], side = Math.sign(x) || 1;
  const disc = (xc, ww) => wheelDisc(out, wm, r, ww, xc, y, z);
  if (planes) { const pw = w / 4, ww = pw - Math.min(0.035, pw * 0.25), X = i => x + side * (w / 2 - pw * (i + 0.5)); for (const i of planes) disc(X(i), ww); out.push(cylX(Math.max(0.015, Math.min(0.06, gap - 0.01)), Math.abs(X(planes[1]) - X(planes[0])), (X(planes[0]) + X(planes[1])) / 2, y, z, METAL, 10)); }
  else if (dual) { const ww = w * 0.36; disc(x + side * (w * 0.5 - ww / 2), ww); disc(x - side * (w * 0.5 - ww / 2), ww); }
  else disc(x, w * 0.6);
  return merge(out);
}
// rubber tyres: the tread's pattern, the shape of the side wall, and the rim. Only the looks: grip and weight stay the same
export const TREADS = { std: { name: 'Palang (bawaan)' }, ndt: { name: 'Militer selang-seling (NDT)' }, chev: { name: 'Traktor V' }, block: { name: 'Blok off-road' }, road: { name: 'Jalan raya beralur' }, sand: { name: 'Gurun halus' }, knob: { name: 'Lumpur gigi besar' }, gel: { name: 'Militer lama berusuk bahu' }, herr: { name: 'Gurun tulang ikan (Inggris)' }, lug: { name: 'Blok membulat (Amerika)' }, chain: { name: 'Rantai salju' } };
export const SIDEWALLS = { std: { name: 'Biasa' }, balloon: { name: 'Gembung (balon)' }, flat: { name: 'Tegak kaku (run-flat)' }, rib: { name: 'Bergerigi samping' }, solid: { name: 'Karet padat berlubang' }, white: { name: 'Garis putih' }, mil: { name: 'Militer bergurat' } };
export const RIMS = { disc: { name: 'Pelat datar' }, holes: { name: 'Berlubang' }, spoke: { name: 'Jari-jari' }, split: { name: 'Belah dua berbaut (combat)' }, deep: { name: 'Cekung dalam' }, dome: { name: 'Cembung tiga lubang' }, oval: { name: 'Enam lubang lonjong' }, ringb: { name: 'Cincin baut besar' }, star: { name: 'Bintang lima' }, lock: { name: 'Beadlock militer' }, small: { name: 'Kecil, dinding ban tinggi' } };
export const DUALS = { none: 'Ban tunggal', rear: 'Ganda di belakang', all: 'Ganda di semua gandar' };
const twinAxle = (bp, fr, steer, z, Z) => !fr && !steer || Z.length > 1 && z === Math.min(...Z); // (the axles that do not steer; at least the last one)
// two tyres on one hub: the outer wheel dished, so that its disc meets the inner one's
function twinTyre(st, s, k) { const { t, g } = st.dual, d = (t + g) / 2, o = s * (st.x + d), i = s * (st.x - d), L = [tyreWheel(st.r, t, o, st.y, st.z, k), tyreWheel(st.r, t, i, st.y, st.z, k)].flat(); return merge([...L, cylX(st.r * 0.42, g + t * 0.5, s * st.x, st.y, st.z, METAL, 24)]); }
function tyreWheel(r, w, x, y, z, k = {}) {
  const out = [], seg = 44, side = Math.sign(x) || 1, tr = TREADS[k.tt] ? k.tt : 'std', sw = SIDEWALLS[k.ts] ? k.ts : 'std', rm = RIMS[k.tr] ? k.tr : 'disc'; // seg: fine enough for the flattened tread (Tank.flexTyre)
  const lathe = (pts, col, n = seg, dx = 0) => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n); g.rotateZ(Math.PI / 2); g.translate(x + dx, y, z); out.push(paint(g, col)); };
  // depth of the tread; the carcass lies that much below the rolling radius
  const dep = { std: 0.0125, ndt: 0.028, chev: 0.045, block: 0.026, road: 0, sand: 0, knob: 0.05, gel: 0.016, herr: 0.03, lug: 0.034, chain: 0.0125 }[tr], R = r - (tr === 'std' || tr === 'chain' ? 0 : dep);
  // cross-section from the inner bead over the tread to the outer one (the beads turn in behind the rim: no gap between tyre and disc)
  const half = { std: [[0.595, 0.34], [0.62, 0.5], [0.72, 0.52], [0.83, 0.52], [0.93, 0.5], [1, 0.38]], balloon: [[0.595, 0.34], [0.63, 0.46], [0.7, 0.55], [0.79, 0.58], [0.88, 0.56], [0.95, 0.48], [0.985, 0.38], [1, 0.26]],
    flat: [[0.595, 0.34], [0.62, 0.5], [0.655, 0.5], [0.665, 0.485], [0.9, 0.5], [0.97, 0.49], [1, 0.45]], gel: [[0.595, 0.34], [0.625, 0.45], [0.7, 0.52], [0.8, 0.53], [0.89, 0.5], [0.95, 0.43], [0.985, 0.34], [1, 0.24]], tall: [[0.44, 0.34], [0.475, 0.46], [0.6, 0.525], [0.75, 0.54], [0.87, 0.525], [0.95, 0.48], [1, 0.38]] }[rm === 'small' ? 'tall' : tr === 'gel' && sw === 'std' ? 'gel' : sw === 'balloon' ? sw : sw === 'flat' || sw === 'solid' ? 'flat' : 'std'];
  const h = half.map(([a, b]) => [Math.min(a * r, R * (a > 0.96 ? a : 1)), b * w]), e = h[h.length - 1][1], mid = [];
  if (tr === 'road') for (const q of [-0.62, -0.2, 0.2, 0.62]) { const g = 0.02 * w + 0.004, d = 0.022; mid.push([R, q * e - g], [R - d, q * e - g * 0.6], [R - d, q * e + g * 0.6], [R, q * e + g]); }
  else if (tr === 'sand') for (let i = -3; i <= 3; i++) mid.push([R - 0.012, i * e / 4 - e / 16], [R + 0.0, i * e / 4 + e / 16]);
  lathe([...h.map(([a, b]) => [a, -b]), ...mid, ...h.slice().reverse()], RUBBER);
  // a rubber lug on the tread: at angle a, dx beside the middle, ln wide, th long, turned by yaw
  const lug = (a, dx, ln, th, d = dep, yaw = 0, col = RUBBER, up = 0) => { const g = new THREE.BoxGeometry(ln, d + 0.012, th); if (yaw) g.rotateY(yaw); g.translate(dx, r + up - (d + 0.012) / 2, 0); g.rotateX(a); g.translate(x, y, z); out.push(paint(g, col)); };
  const T = Math.PI * 2, round = (n, f) => { for (let i = 0; i < n; i++) f(i / n * T, i); }, cnt = p => Math.max(8, Math.round(T * r / p));
  if (tr === 'std' || tr === 'chain') round(20, a => out.push(boxM(w * 0.9, 0.025, 0.07, x, y + Math.cos(a) * r, z + Math.sin(a) * r, RUBBER, 0, a)));
  if (tr === 'ndt') { const n = cnt(0.125); round(n, a => { lug(a, w * 0.25, w * 0.46, 0.058); lug(a + Math.PI / n, -w * 0.25, w * 0.46, 0.058); }); }
  if (tr === 'chev') { const n = cnt(0.21); round(n, a => { lug(a, w * 0.22, w * 0.58, 0.05, dep, 0.62); lug(a + Math.PI / n, -w * 0.22, w * 0.58, 0.05, dep, -0.62); }); }
  if (tr === 'block') { const n = cnt(0.12); round(n, a => { for (const q of [-0.36, 0, 0.36]) lug(a + (q ? 0 : Math.PI / n), q * w, w * 0.25, 0.082, dep, q ? 0 : 0.35); }); }
  if (tr === 'knob') { const n = cnt(0.19) & ~1; round(n, (a, i) => { const s = i % 2 ? 1 : -1; lug(a, s * w * 0.3, w * 0.4, 0.1, dep, s * 0.25); lug(a, -s * w * 0.12, w * 0.24, 0.07, dep, -s * 0.4); }); }
  if (tr === 'gel') { // fine ribs running over the shoulder down the side wall, two rows of offset blocks between them (as on the German cars of the 1940s)
    const n = cnt(0.074), P = [[0.8, 0.52], [0.815, 0.555], [0.9, 0.53], [0.955, 0.465], [0.99, 0.37], [1, 0.25], [1, 0.17], [0.96, 0.17], [0.93, 0.4]].map(([a, b]) => [a * r, b * w]);
    for (const s of [1, -1]) { const sh = new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(s * b, a))), g0 = new THREE.ExtrudeGeometry(sh, { depth: 0.042, bevelEnabled: false, steps: 1 }); g0.translate(0, 0, -0.021); g0.deleteAttribute('uv'); round(n, a => { const g = g0.clone(); g.rotateX(a + (s > 0 ? 0 : Math.PI / n)); g.translate(x, y, z); out.push(paint(g, RUBBER)); }); }
    round(n, a => { for (const s of [1, -1]) lug(a + (s > 0 ? Math.PI / n : 0), s * w * 0.075, w * 0.125, 0.052, dep, s * 0.3); }); }
  // lugs running over the shoulder down the side wall: a = angle, s = side, P = profile [radius, half width], th = thick, sk = how far it turns towards the middle of the tread
  const over = (n, P, th, sk = 0) => { for (const s of [1, -1]) { const base = []; for (let j = 0; j + 1 < P.length; j++) { const f = b => sk * (P[0][1] - b), [r0, b0] = P[j], [r1, b1] = P[j + 1], q = (rr, b, d) => { const a = f(b) + d * th / 2 / r, R1 = rr * r; return [s * b * w, Math.cos(a) * R1, Math.sin(a) * R1]; }, inn = (rr, b) => [Math.max(0.6, rr - 0.075), b * 0.96], A = q(r0, b0, -1), B = q(r0, b0, 1), C = q(r1, b1, 1), D = q(r1, b1, -1), [e0, h0] = inn(r0, b0), [e1, h1] = inn(r1, b1), a2 = q(e0, h0, -1), b2 = q(e0, h0, 1), c2 = q(e1, h1, 1), d2 = q(e1, h1, -1), F = [[A, B, C, D], [b2, c2, C, B], [a2, A, D, d2]]; if (j === P.length - 2) F.push([D, C, c2, d2]); if (!j) F.push([A, a2, b2, B]); for (const [p, u, v, m] of F) base.push(...(s > 0 ? [p, v, u, p, m, v] : [p, u, v, p, v, m]).flat()); }
      const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(base, 3)); g0.computeVertexNormals(); round(n, a => { const g = g0.clone(); g.rotateX(a + (s > 0 ? 0 : Math.PI / n)); g.translate(x, y, z); out.push(paint(g, RUBBER)); }); } };
  if (tr === 'herr') over(cnt(0.079), [[0.79, 0.53], [0.87, 0.545], [0.94, 0.52], [0.985, 0.46], [1, 0.36], [1, 0.03]], 0.05, 0.42);
  if (tr === 'lug') over(cnt(0.132), [[0.83, 0.52], [0.86, 0.555], [0.93, 0.54], [0.985, 0.48], [1, 0.38], [1, -0.05]], 0.066);
  if (tr === 'road') round(cnt(0.1), (a, i) => { for (const s of [1, -1]) lug(a, s * w * 0.4, w * 0.05, 0.05, 0.004); });
  if (tr === 'chain') { round(12, a => { lug(a, 0, w * 1.02, 0.028, 0.014, 0.28, METAL, 0.018); }); for (const s of [1, -1]) { const g = new THREE.TorusGeometry(r * 0.86, 0.011, 6, 40); g.rotateY(Math.PI / 2); g.translate(x + s * w * 0.55, y, z); out.push(paint(g, METAL)); round(12, a => { const q = new THREE.BoxGeometry(0.018, r * 0.17, 0.024); q.translate(s * w * 0.535, r * 0.935, 0); q.rotateX(a); q.translate(x, y, z); out.push(paint(q, METAL)); }); } }
  // side walls
  const wall = (f) => { for (const s of [1, -1]) f(s); };
  if (sw === 'rib') wall(s => round(cnt(0.13), a => { const g = new THREE.BoxGeometry(0.03, r * 0.13, 0.05); g.translate(s * w * 0.5, r * 0.9 - dep, 0); g.rotateX(a); g.translate(x, y, z); out.push(paint(g, RUBBER)); }));
  if (sw === 'mil') wall(s => { if (s !== side) return; // a combat tyre: the bead's guard, two raised rings, fine serrations between them, scuff blocks under the shoulder
    for (const [q, t] of [[0.68, 0.011], [0.735, 0.006], [0.855, 0.006]]) { const g = new THREE.TorusGeometry(r * q, t, 5, 40); g.rotateY(Math.PI / 2); g.translate(x + s * w * 0.518, y, z); out.push(paint(g, RUBBER)); }
    round(54, a => { const g = new THREE.BoxGeometry(0.008, r * 0.1, 0.007); g.translate(s * w * 0.522, r * 0.795, 0); g.rotateX(a); g.translate(x, y, z); out.push(paint(g, RUBBER)); });
    round(cnt(0.12), a => { const g = new THREE.BoxGeometry(0.026, r * 0.085, 0.066); g.translate(s * w * 0.5, r * 0.915 - dep * 0.6, 0); g.rotateX(a); g.translate(x, y, z); out.push(paint(g, RUBBER)); }); });
  if (sw === 'solid') wall(s => { round(14, a => out.push(cylX(r * 0.052, 0.012, x + s * (w * 0.498), y + Math.cos(a) * r * 0.79, z + Math.sin(a) * r * 0.79, DARK, 10))); });
  if (sw === 'white') wall(s => lathe([[0.7, -0.012], [0.79, -0.012], [0.79, 0.012], [0.7, 0.012]].map(([a, b]) => [a * r, b]), [0.55, 0.54, 0.5], seg, s * w * 0.518));
  if (sw === 'std' || sw === 'rib' || sw === 'balloon') wall(s => { const g = new THREE.TorusGeometry(r * 0.66, 0.008, 5, 36); g.rotateY(Math.PI / 2); g.translate(x + s * w * (sw === 'balloon' ? 0.51 : 0.505), y, z); out.push(paint(g, RUBBER)); }); // the rim guard bead
  // the rim: f = the outer face
  const F = v => x + side * w * v, hub = (rr, v) => out.push(cylX(rr * r, w * 0.95, x + side * w * v, y, z, METAL, 14)), bolts = (n, rr, sz, v, col = DARK) => round(n, a => out.push(cylX(sz, 0.03, F(v), y + Math.cos(a) * r * rr, z + Math.sin(a) * r * rr, col, 6)));
  if (rm === 'disc') { out.push(cylX(r * 0.63, w * 0.82, x - side * 0.01, y, z, PAINT, 18)); out.push(cylX(r * 0.25, w * 0.95, x + side * 0.02, y, z, METAL, 10));
    round(8, a => out.push(cylX(0.018, w * 0.98, x + side * 0.03, y + Math.cos(a) * r * 0.18, z + Math.sin(a) * r * 0.18, DARK, 6))); return merge(out); }
  if (rm === 'dome') { // a pressed disc bulging outwards, its raised middle with three holes
    const L = (p, c = PAINT, n = 36) => { const q = p.map(([a, b]) => [a * r, -side * b * w]); lathe(side > 0 ? q : q.reverse(), c, n); };
    L([[0, 0.3], [0.285, 0.3], [0.295, 0.33], [0.325, 0.33], [0.335, 0.27], [0.42, 0.25], [0.5, 0.19], [0.535, 0.17], [0.55, 0.2], [0.56, 0.42], [0.6, 0.47], [0.645, 0.47], [0.645, 0.4], [0.6, 0.36], [0.6, -0.42], [0, -0.42]]);
    round(3, a => { const c = [y + Math.cos(a) * r * 0.185, z + Math.sin(a) * r * 0.185]; out.push(cylX(r * 0.047, 0.008, F(0.3), ...c, PAINT, 16), cylX(r * 0.036, 0.012, F(0.3), ...c, DARK, 14)); });
    round(12, a => out.push(cylX(0.007, 0.012, F(0.24), y + Math.cos(a) * r * 0.45, z + Math.sin(a) * r * 0.45, PAINT, 6))); out.push(cylX(0.006, 0.05, F(0.4), y - r * 0.52, z, METAL, 6)); return merge(out); }
  if (rm === 'small') { // a light lorry's two-piece wheel under a tall tyre: the bolted flange, the dished disc, the hub of a geared axle end
    const q = [[0, 0.3], [0.13, 0.3], [0.145, 0.24], [0.235, 0.2], [0.25, 0.13], [0.36, 0.13], [0.4, 0.22], [0.42, 0.42], [0.44, 0.47], [0.49, 0.47], [0.49, 0.4], [0.45, 0.36], [0.45, -0.42], [0, -0.42]].map(([a, b]) => [a * r, -side * b * w]); lathe(side > 0 ? q : q.reverse(), PAINT, 36);
    bolts(12, 0.3, 0.013, 0.135, METAL); bolts(8, 0.185, 0.011, 0.21, METAL); bolts(12, 0.465, 0.007, 0.465, PAINT); round(4, a => out.push(cylX(r * 0.04, 0.012, F(0.125), y + Math.cos(a + 0.4) * r * 0.33, z + Math.sin(a + 0.4) * r * 0.33, DARK, 12))); out.push(cylX(r * 0.085, w * 0.14, F(0.32), y, z, METAL, 18)); bolts(4, 0.05, 0.008, 0.4, DARK);
    for (const s of [1, -1]) for (const [a, t] of [[0.54, 0.006], [0.72, 0.005]]) { const g = new THREE.TorusGeometry(r * a, t, 5, 40); g.rotateY(Math.PI / 2); g.translate(x + s * w * (a < 0.6 ? 0.5 : 0.537), y, z); out.push(paint(g, RUBBER)); } return merge(out); }
  if (rm === 'lock') { // a combat wheel: the clamping ring with its bolts, a deep well, the disc with eight openings, hub cap, wheel studs and the hose of the tyre inflation
    const q = [[0, 0.2], [0.15, 0.2], [0.19, 0.14], [0.31, 0.11], [0.35, 0.16], [0.46, 0.15], [0.5, 0.02], [0.54, 0], [0.555, 0.34], [0.572, 0.43], [0.572, 0.5], [0.585, 0.515], [0.645, 0.515], [0.658, 0.495], [0.658, 0.42], [0.6, 0.36], [0.6, -0.42], [0, -0.42]].map(([a, b]) => [a * r, -side * b * w]); lathe(side > 0 ? q : q.reverse(), PAINT, 40);
    bolts(24, 0.615, 0.01, 0.515, METAL); bolts(10, 0.25, 0.017, 0.135, METAL); round(8, a => out.push(cylX(r * 0.045, 0.012, F(0.158), y + Math.cos(a) * r * 0.405, z + Math.sin(a) * r * 0.405, DARK, 14)));
    out.push(cylX(r * 0.145, w * 0.2, F(0.24), y, z, PAINT, 22), cylX(r * 0.1, 0.02, F(0.35), y, z, METAL, 18)); bolts(8, 0.122, 0.007, 0.345, DARK); { const g = new THREE.CylinderGeometry(0.009, 0.009, r * 0.44, 7); g.translate(side * w * 0.33, r * 0.33, 0); g.rotateX(0.7); g.translate(x, y, z); out.push(paint(g, DARK)); } out.push(cylX(0.012, 0.05, F(0.44), y + Math.cos(0.7) * r * 0.555, z + Math.sin(0.7) * r * 0.555, METAL, 8)); return merge(out); }
  if (rm === 'oval' || rm === 'ringb') { const L = (p, c = PAINT, n = 40) => { const q = p.map(([a, b]) => [a * r, -side * b * w]); lathe(side > 0 ? q : q.reverse(), c, n); };
    if (rm === 'oval') { // a dished disc with six oval openings near the well, a big ring of nuts round the hub's cap
      L([[0, 0.34], [0.1, 0.34], [0.12, 0.3], [0.13, 0.24], [0.27, 0.22], [0.33, 0.3], [0.42, 0.27], [0.5, 0.17], [0.55, 0.16], [0.56, 0.42], [0.6, 0.47], [0.645, 0.47], [0.645, 0.4], [0.6, 0.36], [0.6, -0.42], [0, -0.42]]);
      round(6, a => { const g = new THREE.CylinderGeometry(r * 0.075, r * 0.075, 0.02, 18); g.rotateZ(Math.PI / 2); g.scale(1, 0.72, 1.25); g.translate(0, r * 0.45, 0); g.rotateZ(0); const t = g.clone(); t.scale(1, 1, 1); for (const [q, c, u] of [[g, DARK, 0.235]]) { q.rotateX(a + 0.5); q.translate(F(u), y, z); out.push(paint(q, c)); } }); bolts(8, 0.2, 0.014, 0.245, METAL); bolts(16, 0.6, 0.008, 0.475, PAINT); out.push(cylX(0.022, 0.03, F(0.35), y, z, METAL, 8)); return merge(out); }
    L([[0, 0.36], [0.09, 0.36], [0.1, 0.31], [0.19, 0.29], [0.21, 0.2], [0.3, 0.18], [0.34, 0.25], [0.44, 0.25], [0.46, 0.16], [0.53, 0.14], [0.55, 0.4], [0.6, 0.47], [0.645, 0.47], [0.645, 0.4], [0.6, 0.36], [0.6, -0.42], [0, -0.42]]); // the big lorry wheel: an inner ring with its twenty nuts, ten studs round the hub
    bolts(20, 0.39, 0.013, 0.26, METAL); bolts(10, 0.255, 0.018, 0.2, METAL); out.push(cylX(r * 0.075, 0.03, F(0.37), y, z, METAL, 16)); return merge(out); }
  // an open bowl: the flange at the bead, the well inside it, the disc somewhere in the well
  const vd = { holes: 0.18, spoke: 0.2, split: 0.3, deep: -0.12, star: 0.24 }[rm], well = [[0, vd - 0.05], [0.56, vd - 0.05], [0.56, 0.42], [0.6, 0.47], [0.645, 0.47], [0.645, 0.4], [0.6, 0.36], [0.6, -0.42], [0, -0.42]].map(([a, b]) => [a * r, -side * b * w]);
  lathe(side > 0 ? well : well.reverse(), rm === 'spoke' || rm === 'star' ? DARK : PAINT, 30);
  if (rm === 'spoke' || rm === 'star') lathe((l => side > 0 ? l : l.reverse())([[0.5, vd], [0.5, 0.42], [0.565, 0.485], [0.65, 0.485], [0.65, 0.44]].map(([a, b]) => [a * r, -side * b * w])), PAINT, 30);
  if (rm === 'holes') { round(8, a => out.push(cylX(r * 0.075, 0.012, F(vd - 0.045), y + Math.cos(a) * r * 0.42, z + Math.sin(a) * r * 0.42, DARK, 14))); out.push(cylX(r * 0.28, 0.05, F(vd - 0.03), y, z, PAINT, 22), cylX(r * 0.13, 0.12, F(vd + 0.05), y, z, METAL, 16)); bolts(6, 0.21, 0.017, vd + 0.02); }
  if (rm === 'spoke') { round(10, a => { const g = new THREE.BoxGeometry(w * 0.12, r * 0.4, r * 0.05); g.translate(side * w * vd, r * 0.36, 0); g.rotateX(a); g.translate(x, y, z); out.push(paint(g, PAINT)); }); out.push(cylX(r * 0.2, w * 0.2, F(vd + 0.02), y, z, PAINT, 18), cylX(r * 0.1, w * 0.16, F(vd + 0.12), y, z, METAL, 14)); bolts(5, 0.15, 0.014, vd + 0.12); }
  if (rm === 'star') { round(5, a => { const g = new THREE.CylinderGeometry(r * 0.07, r * 0.15, r * 0.42, 4); g.scale(1, 1, 0.8); g.rotateY(Math.PI / 4); g.translate(side * w * (vd - 0.02), r * 0.34, 0); g.rotateX(a); g.translate(x, y, z); out.push(paint(g, PAINT)); }); out.push(cylX(r * 0.22, w * 0.18, F(vd + 0.03), y, z, PAINT, 18), cylX(r * 0.11, w * 0.18, F(vd + 0.1), y, z, METAL, 14)); bolts(10, 0.165, 0.013, vd + 0.13); }
  if (rm === 'split') { out.push(cylX(r * 0.5, 0.02, F(vd), y, z, PAINT, 28)); bolts(16, 0.6, 0.013, 0.475, METAL); bolts(12, 0.44, 0.015, vd + 0.02, METAL); out.push(cylX(r * 0.25, w * 0.1, F(vd + 0.05), y, z, PAINT, 20), cylX(r * 0.14, w * 0.18, F(vd + 0.1), y, z, METAL, 16)); bolts(8, 0.2, 0.015, vd + 0.12); }
  if (rm === 'deep') { out.push(cylX(r * 0.3, w * 0.1, F(vd), y, z, PAINT, 22), cylX(r * 0.17, w * 0.34, F(vd + 0.14), y, z, METAL, 16), cylX(r * 0.12, w * 0.06, F(vd + 0.33), y, z, PAINT, 14)); bolts(10, 0.25, 0.017, vd + 0.07); round(5, a => out.push(cylX(r * 0.06, 0.012, F(vd - 0.045), y + Math.cos(a) * r * 0.44, z + Math.sin(a) * r * 0.44, DARK, 12))); }
  return merge(out);
}
// the Panhard EBR's middle wheel: a light alloy drum with deep slanted steel grousers, a dished disc and its ring of bolts
function spadeWheel(r, w, x, y, z) {
  const out = [], side = Math.sign(x) || 1, R = r - 0.05, lathe = (pts, col, n = 40) => { const g = new THREE.LatheGeometry((side > 0 ? pts.map(([a, b]) => new THREE.Vector2(a * r, -b * w)) : pts.map(([a, b]) => new THREE.Vector2(a * r, b * w)).reverse()), n); g.rotateZ(Math.PI / 2); g.translate(x, y, z); out.push(paint(g, col)); }, round = (n, f) => { for (let i = 0; i < n; i++) f(i / n * Math.PI * 2, i); }, F = v => x + side * w * v;
  lathe([[0, 0.12], [0.2, 0.12], [0.3, 0.05], [0.52, -0.06], [0.66, 0.1], [0.74, 0.34], [0.8, 0.42], [0.9, 0.43], [0.91, 0.4], [0.91, -0.4], [0.9, -0.43], [0.8, -0.42], [0.72, -0.2], [0, -0.2]], PAINT); // drum and dish
  lathe([[0.84, 0.43], [0.84, 0.47], [0.905, 0.47], [0.905, 0.43]], PAINT); lathe([[0.905, -0.43], [0.905, -0.47], [0.84, -0.47], [0.84, -0.43]], PAINT); lathe([[0, 0.2], [0.15, 0.2], [0.19, 0.16], [0.2, 0.1]], PAINT, 26);
  const n = 22; round(n, a => { for (const s of [1, -1]) { const g = new THREE.BoxGeometry(w * 0.52, 0.075, 0.022); g.rotateY(s * 0.42); g.translate(s * w * 0.24, R + 0.0125, s * w * 0.015); g.rotateX(a); g.translate(x, y, z); out.push(paint(g, METAL)); const f = new THREE.BoxGeometry(w * 0.5, 0.05, 0.05); f.rotateY(s * 0.42); f.translate(s * w * 0.24, R - 0.025, s * w * 0.015); f.rotateX(a); f.translate(x, y, z); out.push(paint(f, METAL)); } });
  round(12, a => out.push(cylX(0.016, 0.03, F(-0.02), y + Math.cos(a) * r * 0.42, z + Math.sin(a) * r * 0.42, METAL, 6))); round(8, a => out.push(cylX(0.012, 0.03, F(0.2), y + Math.cos(a) * r * 0.14, z + Math.sin(a) * r * 0.14, METAL, 6))); round(24, a => out.push(cylX(0.01, 0.02, F(0.46), y + Math.cos(a) * r * 0.87, z + Math.sin(a) * r * 0.87, DARK, 6)));
  return merge(out);
}
function sprocket(r, w, x, y, z, fine = false) {
  const out = [cylX(r * 0.92, w * 0.5, x, y, z, METAL, 20), cylX(r * 0.35, w * 0.7, x, y, z, PAINT, 12)];
  if (fine) { out.push(cylX(r * 0.8, w * 0.62, x, y, z, PAINT, 30), cylX(r * 0.62, w * 0.66, x, y, z, METAL, 28), cylX(r * 0.2, w * 0.86, x, y, z, METAL, 14)); for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI; out.push(cylX(r * 0.05, w * 0.68, x, y + Math.cos(a) * r * 0.71, z + Math.sin(a) * r * 0.71, DARK, 6), cylX(r * 0.085, w * 0.675, x, y + Math.cos(a) * r * 0.46, z + Math.sin(a) * r * 0.46, DARK, 10)); } } // hub, bolts and holes
  const nT = Math.max(10, Math.round(r * 40));
  for (let i = 0; i < nT; i++) { const a = i / nT * Math.PI * 2; out.push(boxM(w * 0.5, 0.06, 0.05, x, y + Math.cos(a) * r, z + Math.sin(a) * r, METAL, 0, -a)); }
  return merge(out);
}
// wheel-arch fender: a curved sheet round the tyre (angle +-am from the top), a turned-down lip on its outer edge,
// a mud flap at the rear; closed on every side so it never looks hollow
function archFender(R, w, am, x, y, z, s) {
  const pos = [], n = 18, t = 0.022, lip = 0.055, x0 = -w / 2, x1 = w / 2;
  const P = (r, a, xx) => [s * xx, Math.cos(a) * r, Math.sin(a) * r], quad = (A, B, C, D) => { if (s > 0) pos.push(...A, ...B, ...C, ...A, ...C, ...D); else pos.push(...A, ...C, ...B, ...A, ...D, ...C); };
  // cross-section (radius, x), a closed loop: sheet with the lip hanging down at the outside
  const sec = [[R + t, x0], [R + t, x1], [R - lip, x1], [R - lip, x1 - t], [R, x1 - t], [R, x0]];
  for (let i = 0; i < n; i++) { const a = -am + 2 * am * i / n, b = -am + 2 * am * (i + 1) / n; for (let k = 0; k < sec.length; k++) { const [r0, xa] = sec[k], [r1, xb] = sec[(k + 1) % sec.length]; quad(P(r0, a, xa), P(r0, b, xa), P(r1, b, xb), P(r1, a, xb)); } }
  for (const [a, f] of [[-am, 1], [am, -1]]) for (const [r0, r1, xa, xb] of [[R, R + t, x0, x1], [R - lip, R, x1 - t, x1]]) { const q = [P(r0, a, xa), P(r0, a, xb), P(r1, a, xb), P(r1, a, xa)]; if (f > 0) quad(...q.reverse()); else quad(...q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.translate(x, y, z);
  return merge([paint(g, PAINT), boxM(w * 0.9, 0.16, 0.015, x, y + Math.cos(am) * R - 0.06, z - Math.sin(am) * R, RUBBER)]);
}
// the side of a wheeled hull between two wheels: a solid panel cut to the fenders' outline, with real fittings on it.
// off(y) = how far the fender reaches from the axle at height y; the fittings differ from gap to gap (kind)
function sideBay(zA, zB, off, y0, y1, xi, xo, s, kind, full) {
  const out = [], N = 14, wd = y => zB - zA - 2 * off(y); let yb = y0; while (yb < y1 && wd(yb) < 0.05) yb += 0.01;
  if (y1 - yb < 0.12 || xo - xi < 0.05) return out;
  const L = [], Rr = []; for (let i = 0; i <= N; i++) { const y = yb + (y1 - yb) * i / N; L.push([zA + off(y), y]); Rr.push([zB - off(y), y]); }
  const sh = new THREE.Shape([...Rr, ...L.reverse()].map(q => new THREE.Vector2(q[0], q[1]))), g = new THREE.ExtrudeGeometry(sh, { depth: xo - xi, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(s > 0 ? xo : -xi, 0, 0); out.push(paint(g, PAINT));
  if (!full) return out;
  const zc = (zA + zB) / 2, X = d => s * (xo + d), box = (d, h, l, dx, y, z, col, rx = 0) => out.push(boxM(d, h, l, X(dx), y, z, col, 0, rx));
  // the largest upright rectangle under the top edge takes the main fitting
  let yr = yb, best = 0; for (let y = yb; y < y1 - 0.14; y += 0.01) { const A = Math.min(1.1, wd(y) - 0.1) * (y1 - 0.05 - y); if (A > best) { best = A; yr = y; } }
  const w = Math.min(1.1, wd(yr) - 0.1), h = y1 - 0.05 - yr, yc = yr + h / 2;
  for (let z = zA + off(y1) + 0.07, e = zB - off(y1) - 0.05; z < e; z += 0.13) out.push(cylX(0.011, 0.016, X(0.006), y1 - 0.024, z, METAL, 6)); // bolted top edge
  if (w > 0.16 && h > 0.1) {
    const door = (l, z) => { // compartment door: dark seam, raised leaf with a pressed centre, hinges above, two latches
      box(0.008, h, l, 0.002, yc, z, DARK); box(0.022, h - 0.024, l - 0.024, 0.01, yc, z, PAINT); if (h > 0.2 && l > 0.24) box(0.012, h - 0.12, l - 0.12, 0.024, yc, z, PAINT);
      for (const q of [-1, 1]) { out.push(cylZ(0.013, 0.07, X(0.024), yc + h / 2 - 0.012, z + q * l * 0.3, METAL, 8)); box(0.02, 0.05, 0.022, 0.034, yc - h / 2 + 0.045, z + q * l * 0.27, METAL); } };
    if (kind === 1) { // cooling-air louvres in a frame
      box(0.008, h, w, 0.002, yc, zc, DARK); for (const q of [-1, 1]) { box(0.035, h, 0.03, 0.014, yc, zc + q * (w / 2 - 0.015), PAINT); box(0.035, 0.03, w, 0.014, yc + q * (h / 2 - 0.015), zc, PAINT); }
      const n = Math.max(2, Math.floor((h - 0.06) / 0.045)); for (let i = 0; i < n; i++) { const b = new THREE.BoxGeometry(0.04, 0.008, w - 0.05); b.rotateZ(-s * 0.7); b.translate(X(0.014), yc - h / 2 + 0.03 + (h - 0.06) * (i + 0.5) / n, zc); out.push(paint(b, PAINT)); }
    } else if (kind === 2 && h > 0.26 && w > 0.24) { // jerry cans in a rack, strapped
      const n = Math.min(3, Math.max(1, Math.floor(w / 0.2))), ch = Math.min(0.44, h - 0.05), y0c = yr + 0.03, cw = Math.min(0.17, w / n - 0.02), W0 = n * (cw + 0.02);
      box(0.13, 0.02, W0 + 0.03, 0.065, y0c - 0.01, zc, METAL); box(0.012, 0.03, W0 + 0.03, 0.128, y0c + 0.03, zc, METAL);
      for (let i = 0; i < n; i++) { const z = zc + (i - (n - 1) / 2) * (cw + 0.02); box(0.1, ch * 0.86, cw, 0.055, y0c + ch * 0.43, z, CAN); box(0.08, ch * 0.08, cw * 0.72, 0.055, y0c + ch * 0.89, z, CAN); box(0.02, ch * 0.05, cw * 0.6, 0.055, y0c + ch * 0.965, z, CAN);
        for (const q of [1, -1]) box(0.012, 0.018, Math.hypot(cw * 0.7, ch * 0.5), 0.104, y0c + ch * 0.43, z, CAN, q * Math.atan2(ch * 0.5, cw * 0.7)); }
      box(0.008, 0.03, W0 + 0.02, 0.116, y0c + ch * 0.68, zc, DARK); for (const q of [-1, 1]) box(0.11, 0.03, 0.008, 0.06, y0c + ch * 0.68, zc + q * (W0 / 2 + 0.006), DARK);
    } else if (w > 0.75) { door(w / 2 - 0.02, zc - w / 4); door(w / 2 - 0.02, zc + w / 4); } else door(w, zc);
  }
  // shovel or crowbar in clips along the top edge when the bay is wide there
  const wt = wd(y1 - 0.02); if (kind === 0 && wt - w > 0.5 || kind === 2 && wt > 1.1) { const l = Math.min(0.95, wt - 0.2), y = y1 + 0.03 > yc + h / 2 ? y1 - 0.02 : y1; out.push(cylZ(0.014, l, X(0.05), y, zc, kind ? METAL : WOOD, 8)); if (!kind) box(0.02, 0.13, 0.2, 0.05, y, zc + l / 2, DARK); for (const q of [-1, 1]) box(0.05, 0.035, 0.03, 0.03, y, zc + q * l * 0.3, METAL); }
  // foot step hanging from the panel
  const ws = Math.min(0.42, wd(yb + 0.05) + 0.12); if (wd(yb) > 0.2) { box(0.1, 0.018, ws, 0.0, yb - 0.14, zc, METAL); for (const q of [-1, 1]) box(0.02, 0.16, 0.02, -0.02, yb - 0.06, zc + q * (ws / 2 - 0.015), METAL); }
  else out.push(cylX(0.03, 0.02, X(0.008), Math.min(yr - 0.02, yb + 0.12), zc, DARK, 12)); // lifting eye / drain plug low in the point
  return out;
}
// the corner of a wheeled hull ahead of the first wheel / behind the last one: a solid cheek from the fender to the
// nose or tail plate, following its slope. zw = axle, dir = 1 front / -1 rear, ext(y) = the hull's end at height y
function sideEnd(zw, dir, off, ext, y0, y1, xi, xo, s, full) {
  const out = [], N = 16, A = y => off(y), E = y => { const e = ext(y); return e === null ? -9 : (e - zw) * dir - 0.004; }, wd = y => E(y) - A(y);
  let ya = y0; while (ya < y1 && wd(ya) < 0.04) ya += 0.01; let yz = ya; while (yz + 0.01 <= y1 && wd(yz + 0.01) >= 0.04) yz += 0.01; if (y1 - yz < 0.011) yz = y1;
  if (yz - ya < 0.1 || xo - xi < 0.05) return out;
  const I = [], O = []; for (let i = 0; i <= N; i++) { const y = ya + (yz - ya) * i / N; I.push(new THREE.Vector2(zw + dir * A(y), y)); O.push(new THREE.Vector2(zw + dir * Math.max(E(y), A(y) + 0.02), y)); }
  const g = new THREE.ExtrudeGeometry(new THREE.Shape([...O, ...I.reverse()]), { depth: xo - xi, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(s > 0 ? xo : -xi, 0, 0); out.push(paint(g, PAINT));
  if (!full) return out;
  const X = d => s * (xo + d), box = (d, h, l, dx, y, z, col, rx = 0) => out.push(boxM(d, h, l, X(dx), y, z, col, 0, rx));
  // bolts along the top edge and down the sloped end
  for (let q = A(yz - 0.03) + 0.06; q < E(yz - 0.03) - 0.05; q += 0.13) out.push(cylX(0.011, 0.016, X(0.006), yz - 0.028, zw + dir * q, METAL, 6));
  for (let y = yz - 0.15; y > ya + 0.06; y -= 0.13) if (wd(y) > 0.14) out.push(cylX(0.011, 0.016, X(0.006), y, zw + dir * (E(y) - 0.04), METAL, 6));
  // the largest upright rectangle in the cheek
  let B = null; for (let a = ya + 0.03; a < yz - 0.15; a += 0.02) for (let b = a + 0.12; b <= yz - 0.055; b += 0.02) { let l = -9, r = 9; for (let i = 0; i <= 4; i++) { const y = a + (b - a) * i / 4; l = Math.max(l, A(y)); r = Math.min(r, E(y)); } l += 0.05; r -= 0.07; const S = Math.min(0.7, r - l) * Math.min(0.5, b - a); if (r - l > 0.13 && (!B || S > B.S)) B = { S, a, b, l, r }; }
  if (B) { const w = Math.min(0.7, B.r - B.l), h = Math.min(0.5, B.b - B.a), yc = (B.a + B.b) / 2, zc = zw + dir * (B.l + B.r) / 2;
    box(0.008, h, w, 0.002, yc, zc, DARK);
    if (dir > 0) { // front: a stowage door with hinges and a latch
      box(0.022, h - 0.024, w - 0.024, 0.01, yc, zc, PAINT); if (w > 0.24 && h > 0.2) box(0.012, h - 0.11, w - 0.11, 0.024, yc, zc, PAINT);
      for (const q of [-1, 1]) out.push(cylZ(0.013, Math.min(0.07, w * 0.25), X(0.024), yc + h / 2 - 0.012, zc + q * w * 0.28, METAL, 8)); box(0.02, 0.05, 0.022, 0.034, yc - h / 2 + 0.045, zc, METAL);
    } else { // rear: a framed air outlet
      for (const q of [-1, 1]) { box(0.035, h, 0.025, 0.014, yc, zc + q * (w / 2 - 0.0125), PAINT); box(0.035, 0.025, w, 0.014, yc + q * (h / 2 - 0.0125), zc, PAINT); }
      const n = Math.max(2, Math.floor((h - 0.05) / 0.045)); for (let i = 0; i < n; i++) { const b = new THREE.BoxGeometry(0.04, 0.008, w - 0.04); b.rotateZ(-s * 0.7); b.translate(X(0.014), yc - h / 2 + 0.025 + (h - 0.05) * (i + 0.5) / n, zc); out.push(paint(b, PAINT)); } } }
  // on the sloped end plate: lamps, a towing eye and a grab rail, lying in the plate
  const at = (y, x, w, h, d, col, lift = 0) => { const e = 0.03, dz = (E(y + e) - E(y - e)) / (2 * e), n = V(0, -dz, dir).normalize(); out.push(orientedBox(w, h, d, V(s * x, y, zw + dir * E(y)).addScaledVector(n, lift), n, col)); };
  const xm = (xi + xo) / 2, wx = xo - xi, yh = yz - 0.13, yl = ya + Math.min(0.13, (yz - ya) * 0.3), lw = Math.min(0.24, wx * 0.7);
  if (yz - ya > 0.22) { at(yh, xm, lw, 0.12, 0.05, DARK, 0.02);
    if (dir > 0) { at(yh, xm - lw * 0.2, lw * 0.42, 0.085, 0.03, LAMP, 0.04); at(yh, xm + lw * 0.27, lw * 0.3, 0.085, 0.03, AMBER, 0.04); at(yh + 0.075, xm, lw + 0.05, 0.014, 0.1, METAL, 0.05); }
    else { at(yh, xm + lw * 0.27, lw * 0.36, 0.085, 0.03, RED, 0.04); at(yh, xm - lw * 0.2, lw * 0.36, 0.085, 0.03, AMBER, 0.04); } }
  if (yz - ya > 0.34) { at(yl, xm, 0.15, 0.13, 0.02, METAL, 0.01); for (const q of [-1, 1]) at(yl, xm + q * 0.035, 0.022, 0.09, 0.1, METAL, 0.05); at(yl, xm, 0.12, 0.028, 0.028, DARK, 0.075); }
  return out;
}
const AMBER = [0.6, 0.22, 0.02], RED = [0.42, 0.02, 0.015];
const CHASSIS = [0.05, 0.047, 0.038], CAN = [0.075, 0.085, 0.045], WOOD = [0.2, 0.11, 0.045];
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
  // wound to agree with the normals: the belt is drawn from both sides, and a face wound the other way is lit from behind
  const quad = (A, B, Cc, D, ua, ub, va, vb, n0, n1) => {
    const e = B.map((v, k) => v - A[k]), f = Cc.map((v, k) => v - A[k]), out = (e[1] * f[2] - e[2] * f[1]) * n0[0] + (e[2] * f[0] - e[0] * f[2]) * n0[1] + (e[0] * f[1] - e[1] * f[0]) * n0[2] >= 0;
    const V4 = [[A, ua, va, n0], [B, ub, va, n1], [Cc, ub, vb, n1], [D, ua, vb, n0]];
    for (const k of out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { const v = V4[k]; pos.push(...v[0]); uv.push(v[1], v[2]); nor.push(...v[3]); } };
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
  // one cast steel link: rusty hollows, a worn grouser bar across, the guide in the middle, end connectors and pins
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  x.setTransform(0, 1, 1, 0, 0, 0); // (the texture's x runs along the belt)
  const box = (X, Y, W, H, col, hi, lo) => { x.fillStyle = col; x.fillRect(X, Y, W, H); x.fillStyle = hi; x.fillRect(X, Y, W, 2); x.fillRect(X, Y, 2, H); x.fillStyle = lo; x.fillRect(X, Y + H - 2, W, 2); x.fillRect(X + W - 2, Y, 2, H); };
  x.fillStyle = '#1d1916'; x.fillRect(0, 0, S, S);
  box(6, 9, S - 12, S - 18, '#4a4038', '#6a5f55', '#241e19');                      // link body
  for (const X of [14, 74]) { box(X, 18, 40, 30, '#2d251f', '#1a1512', '#594d42'); box(X, 80, 40, 30, '#2d251f', '#1a1512', '#594d42'); } // hollows
  box(8, 52, S - 16, 24, '#6c6761', '#99938a', '#38332d');                         // grouser, polished by the ground
  box(56, 12, 16, S - 24, '#5d5852', '#87817a', '#332d28');                        // guide
  for (const X of [2, S - 14]) for (const Y of [6, S - 30]) box(X, Y, 12, 24, '#57514b', '#7f7971', '#2e2823'); // end connectors
  x.fillStyle = '#0c0b0a'; x.fillRect(0, 0, S, 5); x.fillRect(0, S - 5, S, 5); // gap between links
  x.fillStyle = '#5d5750'; x.fillRect(0, 2, S, 2); // the hinge pin in it
  for (let i = 0; i < 900; i++) { const q = rnd(); x.fillStyle = q < 0.45 ? 'rgba(96,54,28,0.22)' : q < 0.75 ? 'rgba(12,10,8,0.25)' : 'rgba(205,200,190,0.16)'; x.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 4, 1 + rnd() * 3); } // rust, dirt, scratches
  trackTex = new THREE.CanvasTexture(c); trackTex.wrapS = trackTex.wrapT = THREE.RepeatWrapping; trackTex.colorSpace = THREE.SRGBColorSpace; trackTex.anisotropy = 4;
  return trackTex;
}


// ------------------------------------------------------------------------------------------------- free shapes
// Stage 2 ("bentuk bebas"): a hull or turret is a loft of cross-sections along z. Each section is the right half
// of a symmetric outline: N points from the bottom up (hull: floor corner, lower-side top, sponson outer bottom,
// roof corner; turret: base, middle, roof), mirrored to the left. Neighbouring sections are joined by triangles;
// the shape may be concave (sponsons). Every plate between two sections ('i_m') and the front / rear caps ('cf',
// 'cr') has its own thickness. Armour is traced against the triangles themselves.
const keyM = (N, j) => j < N - 1 ? j : j === N - 1 ? N - 1 : j < 2 * N - 1 ? 2 * N - 2 - j : N; // mirror pairs share a key
function outline(sec) { const R = sec.p.map(([x, y]) => [Math.max(0, x), y]); return R.concat(R.slice().reverse().map(([x, y]) => [-x, y])); }
export function freeTris(secs0) {
  const secs = secs0.slice().sort((a, b) => b.z - a.z), N = secs[0].p.length, out = [];
  const add = (a, b, c, key, want) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)), ar = n.length() / 2;
    if (ar < 1e-6) return; n.normalize();
    if (want && n.dot(want) < 0) { out.push({ a, b: c, c: b, key, n: n.negate(), area: ar }); return; }
    out.push({ a, b, c, key, n, area: ar });
  };
  for (let i = 0; i + 1 < secs.length; i++) {
    const A = outline(secs[i]), B = outline(secs[i + 1]), za = secs[i].z, zb = secs[i + 1].z, M = A.length;
    for (let j = 0; j < M; j++) {
      const k = (j + 1) % M, key = i + '_' + keyM(N, j);
      let ex = A[k][0] - A[j][0], ey = A[k][1] - A[j][1]; if (Math.hypot(ex, ey) < 1e-5) { ex = B[k][0] - B[j][0]; ey = B[k][1] - B[j][1]; }
      const want = Math.hypot(ex, ey) > 1e-5 ? new THREE.Vector3(ey, -ex, 0).normalize() : null; // outward (counter-clockwise outline)
      const a0 = V(A[j][0], A[j][1], za), a1 = V(A[k][0], A[k][1], za), b0 = V(B[j][0], B[j][1], zb), b1 = V(B[k][0], B[k][1], zb);
      add(a0, a1, b1, key, want); add(a0, b1, b0, key, want);
    }
  }
  for (const [sec, key, dz] of [[secs[0], 'cf', 1], [secs[secs.length - 1], 'cr', -1]]) {
    const O = outline(sec), c2 = O.map(([x, y]) => new THREE.Vector2(x, y));
    let tri = []; try { tri = THREE.ShapeUtils.triangulateShape(c2, []); } catch (e) { tri = []; }
    for (const [a, b, c] of tri) add(V(O[a][0], O[a][1], sec.z), V(O[b][0], O[b][1], sec.z), V(O[c][0], O[c][1], sec.z), key, V(0, 0, dz));
  }
  return out;
}
function trisGeo(tris, col) { const pos = []; for (const t of tris) pos.push(t.a, t.b, t.c); const g = new THREE.BufferGeometry().setFromPoints(pos); g.computeVertexNormals(); return paint(g, col); }
function triPlate(id, part, tris, thickOf, nameOf, zone, extra = {}) {
  const n = tris.length, P = new Float32Array(n * 9), Nn = new Float32Array(n * 3), t = {}, names = [], back = [], keys = [];
  const b = new THREE.Box3();
  tris.forEach((q, i) => {
    [q.a, q.b, q.c].forEach((v, k) => { P[i * 9 + k * 3] = v.x * K; P[i * 9 + k * 3 + 1] = v.y * K; P[i * 9 + k * 3 + 2] = v.z * K; b.expandByPoint(v); });
    Nn[i * 3] = q.n.x; Nn[i * 3 + 1] = q.n.y; Nn[i * 3 + 2] = q.n.z;
    t['p' + i] = Math.round(thickOf(q)); names.push(nameOf(q)); back.push(q.n.z < -0.4); keys.push(q.key);
  });
  return { id, part, tris: { P, N: Nn, names, back, keys }, t, min: b.min.toArray().map(v => v * K - 0.02), max: b.max.toArray().map(v => v * K + 0.02), type: 'main', zone, ...extra };
}
// what a plate of a free shape is, from its direction (for default thickness and the hit report)
function hullCat(n, c, midY, frontZ) {
  if (n.y < -0.6) return 'floor';
  if (Math.abs(n.x) > 0.6) return 'side';
  if (n.z > 0.12 && (n.z > 0.5 || c.z > frontZ)) return c.y > midY ? 'uf' : 'lf';
  if (n.z < -0.12 && (n.z < -0.5 || c.z < -frontZ)) return c.y > midY ? 'ur' : 'lr';
  return n.y > 0 ? 'roof' : 'floor';
}
function turCat(n) { if (n.y < -0.6) return 'd'; if (n.z > 0.45) return 'f'; if (n.z < -0.45) return 'r'; if (Math.abs(n.x) > 0.5) return n.z > 0.2 ? 'fc' : 's'; return n.y > 0 ? 'u' : 's'; }
function planesOf(faces) { // convex solid planes in metres, outward
  const C = new THREE.Vector3(); let n = 0; for (const f of faces) for (const p of f.pts) { C.add(p); n++; } C.divideScalar(n);
  const out = [];
  for (const f of faces) { const P = f.pts; if (P.length < 3) continue; const nn = new THREE.Vector3(); for (let i = 1; i + 1 < P.length; i++) nn.add(new THREE.Vector3().subVectors(P[i], P[0]).cross(new THREE.Vector3().subVectors(P[i + 1], P[0]))); if (nn.lengthSq() < 1e-10) continue; nn.normalize(); if (nn.dot(P[0].clone().sub(C)) < 0) nn.negate(); out.push({ n: nn, d: nn.dot(P[0]), lab: f.lab }); }
  return out;
}
function extentAt(pl, z) {
  let lo = -Infinity, hi = Infinity;
  for (const q of pl) { const a = q.n.y, b = q.d - q.n.z * z; if (Math.abs(a) < 1e-6) { if (b < -1e-5) return null; continue; } if (a > 0) hi = Math.min(hi, b / a); else lo = Math.max(lo, b / a); }
  return lo <= hi + 1e-6 ? [lo, Math.max(lo, hi)] : null;
}
function widthAt(pl, y, z) { let w = Infinity; for (const q of pl) if (q.n.x > 1e-6) w = Math.min(w, (q.d - q.n.y * y - q.n.z * z) / q.n.x); return Math.max(0, isFinite(w) ? w : 0); }
function sampleZ(bodies, max = 14) {
  let zs = []; for (const f of bodies.flat()) for (const p of f.pts) zs.push(p.z);
  zs.sort((a, b) => b - a); const u = []; for (const z of zs) if (!u.length || u[u.length - 1] - z > 0.03) u.push(z);
  if (u.length > max) { const a = u[0], b = u[u.length - 1]; return Array.from({ length: max }, (_, i) => a + (b - a) * i / (max - 1)); }
  return u;
}
// the current parametric hull / turret as editable sections, each plate keeping the thickness it had
export function toFree(bp0, part) {
  const bp = sanitizeBP(bp0); if (part === 'hull') bp.hull.free = null; else bp.tur.free = null;
  const SH = buildVehicle(bp).prof.design.shape, isH = part === 'hull'; if (isH ? SH.m1H : SH.m1T) return JSON.parse(JSON.stringify(isH ? SH.m1H : SH.m1T));
  const bodies = isH ? SH.hull : SH.tur, pls = bodies.map(b => planesOf(b.faces)), N = isH ? 4 : 3;
  const zr = bodies.map(b => { const zs = b.faces.flatMap(f => f.pts.map(p => p.z)); return [Math.min(...zs), Math.max(...zs)]; });
  const sec = [];
  for (const z0 of sampleZ(bodies.map(b => b.faces))) {
    const ext = pls.map((pl, i) => { const [zmin, zmax] = zr[i]; if (z0 < zmin - 1e-3 || z0 > zmax + 1e-3) return null; return extentAt(pl, Math.min(zmax - 1e-4, Math.max(zmin + 1e-4, z0))); });
    const zc = i => Math.min(zr[i][1] - 1e-4, Math.max(zr[i][0] + 1e-4, z0)), W = (i, y) => widthAt(pls[i], y, zc(i));
    let p;
    if (isH) {
      const [eL, eU] = ext;
      if (eL && eU) p = [[W(0, eL[0]), eL[0]], [W(0, eL[1]), eL[1]], [W(1, eU[0]), eU[0]], [W(1, eU[1]), eU[1]]];
      else if (eU) { const a = [W(1, eU[0]), eU[0]]; p = [a, a.slice(), a.slice(), [W(1, eU[1]), eU[1]]]; }
      else if (eL) { const b = [W(0, eL[1]), eL[1]]; p = [[W(0, eL[0]), eL[0]], b, b.slice(), b.slice()]; }
      else continue;
    } else {
      const es = ext.map((e, i) => e ? [e, i] : null).filter(Boolean); if (!es.length) continue;
      const lo = Math.min(...es.map(([e]) => e[0])), hi = Math.max(...es.map(([e]) => e[1])), wy = y => Math.max(...es.filter(([e]) => y >= e[0] - 1e-4 && y <= e[1] + 1e-4).map(([, i]) => W(i, y)), 0);
      const mid = lo + (hi - lo) * 0.5; p = [[wy(lo), lo], [wy(mid), mid], [wy(hi), hi]];
      if (!isH) p = p.map(([x, y]) => [x, y - SH.ty0]);
    }
    sec.push({ z: isH ? z0 : z0 - SH.tz, p: p.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]) });
  }
  // thickness of every plate from the parametric plate it lies on
  const ft = {}, all = bodies.map((b, i) => pls[i].map(q => ({ ...q, t: b.th(q.lab) }))).flat();
  const tris = freeTris(isH ? sec : sec.map(q => ({ z: q.z + SH.tz, p: q.p.map(([x, y]) => [x, y + SH.ty0]) })));
  for (const t of tris) {
    if (ft[t.key] !== undefined) continue;
    const c = t.a.clone().add(t.b).add(t.c).divideScalar(3); let best = null, bd = Infinity;
    for (const q of all) { if (q.n.dot(t.n) < 0.8) continue; const dd = Math.abs(q.n.dot(c) - q.d); if (dd < bd) { bd = dd; best = q; } }
    ft[t.key] = best ? Math.round(best.t) : 20;
  }
  return { sec, ft };
}
// edit helpers (sections sorted front -> rear; thickness keys follow the plates they belong to)
export function sortedSecs(free) { free.sec.sort((a, b) => b.z - a.z); return free.sec; }
// move every section together; recentre the turret's shape on its ring (the ring goes under the body, nothing jumps)
export function shiftSections(free, dz, lim) { const S = sortedSecs(free), a = S[S.length - 1].z, b = S[0].z, d = Math.min(lim - b, Math.max(-lim - a, dz)); for (const q of S) q.z = +(q.z + d).toFixed(3); return d; }
export function centreTurret(bp) { const F = bp.tur.free; if (!F) return 0; const S = sortedSecs(F), m = (S[0].z + S[S.length - 1].z) / 2, tz = buildVehicle(bp).prof.design.mv.tur.v[1]; shiftSections(F, -m, 3); bp.tur.z = tz + m; return m; }
export function insertSection(free, i) {
  const S2 = sortedSecs(free); if (i < 0 || i + 1 >= S2.length) return;
  const a = S2[i], b = S2[i + 1], n = { z: +((a.z + b.z) / 2).toFixed(3), p: a.p.map((q, k) => [+((q[0] + b.p[k][0]) / 2).toFixed(3), +((q[1] + b.p[k][1]) / 2).toFixed(3)]) };
  const ft = {}; for (const [k, v] of Object.entries(free.ft || {})) { const m = /^(\d+)_(\d+)$/.exec(k); if (!m) { ft[k] = v; continue; } const s0 = +m[1]; if (s0 < i) ft[k] = v; else if (s0 === i) { ft[k] = v; ft[(i + 1) + '_' + m[2]] = v; } else ft[(s0 + 1) + '_' + m[2]] = v; }
  S2.splice(i + 1, 0, n); free.ft = ft;
}
export function removeSection(free, i) {
  const S2 = sortedSecs(free); if (S2.length <= 2 || i < 0 || i >= S2.length) return;
  const ft = {}; for (const [k, v] of Object.entries(free.ft || {})) { const m = /^(\d+)_(\d+)$/.exec(k); if (!m) { ft[k] = v; continue; } const s0 = +m[1]; if (s0 < i - (i === S2.length - 1 ? 1 : 0)) ft[k] = v; else if (s0 > i) ft[(s0 - 1) + '_' + m[2]] = v; else if (s0 === i && i === 0) ft[k] = v; }
  S2.splice(i, 1); free.ft = ft;
}
// add-on armour on chosen plates of a free or parametric solid: tiles (ERA blocks, applique, slat bars, track links)
// sitting off the surface along its normal
function tileSurface(tris, pick, off, step, mk) {
  const out = [];
  for (const t of tris) {
    if (!pick(t)) continue;
    const e1 = t.b.clone().sub(t.a), e2 = t.c.clone().sub(t.a), l1 = e1.length(), l2 = e2.length(), n1 = Math.max(1, Math.round(l1 / step)), n2 = Math.max(1, Math.round(l2 / step));
    for (let i = 0; i < n1; i++) for (let j = 0; j < n2; j++) {
      const u = (i + 0.5) / n1, v = (j + 0.5) / n2; if (u + v > 1) continue;
      const p = t.a.clone().addScaledVector(e1, u).addScaledVector(e2, v).addScaledVector(t.n, off);
      out.push(mk(p, t.n));
    }
  }
  return out;
}
function orientedBox(w, h, d, p, n, col, up = V(0, 1, 0)) {
  const g = new THREE.BoxGeometry(w, h, d); const m = new THREE.Matrix4(), z = n.clone().normalize(); let x = up.clone().cross(z); if (x.lengthSq() < 1e-4) x = V(1, 0, 0).cross(z); x.normalize(); const y = z.clone().cross(x);
  m.makeBasis(x, y, z).setPosition(p); g.applyMatrix4(m); return paint(g, col);
}
// a shell of triangles offset from the surface: the add-on's armour for the shell tracer
function offsetTris(tris, pick, off) { return tris.filter(pick).map(t => ({ a: t.a.clone().addScaledVector(t.n, off), b: t.b.clone().addScaledVector(t.n, off), c: t.c.clone().addScaledVector(t.n, off), n: t.n.clone(), key: t.key, area: t.area })); }
// ---- fittings on the sides of the hull and the turret. They are laid on the real plates (any slope, any free shape):
// each one looks for a flat, unoccupied spot near its usual place and is left out when there is none
function dressSides(tris, yMin, items, keep = []) {
  const out = [], T = tris.filter(t => Math.abs(t.n.x) > 0.5 && t.n.y > -0.6 && Math.max(t.a.y, t.b.y, t.c.y) > yMin + 0.05); if (!T.length) return out;
  const Zs = T.flatMap(t => [t.a.z, t.b.z, t.c.z]), Ys = T.flatMap(t => [t.a.y, t.b.y, t.c.y]), z0 = Math.min(...Zs), z1 = Math.max(...Zs), y0 = Math.max(yMin, Math.min(...Ys)), y1 = Math.max(...Ys);
  const used = [...keep], surf = (s, y, z) => { let best = null; // the outermost plate at (y, z)
    for (const t of T) { if (t.n.x * s < 0.5) continue; const { a, b, c } = t, d = (b.y - c.y) * (a.z - c.z) + (c.z - b.z) * (a.y - c.y); if (Math.abs(d) < 1e-9) continue;
      const u = ((b.y - c.y) * (z - c.z) + (c.z - b.z) * (y - c.y)) / d, v = ((c.y - a.y) * (z - c.z) + (a.z - c.z) * (y - c.y)) / d, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      const x = u * a.x + v * b.x + w * c.x; if (!best || (x - best.p.x) * s > 0) best = { p: V(x, y, z), n: t.n }; } return best; };
  const fits = (s, y, z, w, h) => { if (y - h / 2 < y0 + 0.02 || used.some(q => (!q.s || q.s === s) && Math.abs(q.z - z) < (q.w + w) / 2 + 0.04 && Math.abs(q.y - y) < (q.h + h) / 2 + 0.03)) return null; const c = surf(s, y, z); if (!c) return null;
    for (const [i, j] of [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const q = surf(s, y + i * (h / 2 + 0.015), z + j * (w / 2 + 0.015)); if (!q || q.n.dot(c.n) < 0.997 || Math.abs(q.p.clone().sub(c.p).dot(c.n)) > 0.008) return null; } return c; };
  const at = (s, c) => { // drawing in the plate: x forward, y up, z out of the plate
    const X = V(0, 1, 0).cross(c.n).normalize(), Y = c.n.clone().cross(X), M = new THREE.Matrix4().makeBasis(X, Y, c.n).setPosition(c.p), put = (g, x, y, z, col) => { g.translate(-s * x, y, z); g.applyMatrix4(M); out.push(paint(g, col)); };
    return { box: (x, y, z, w, h, d, col, tilt = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (tilt) g.rotateX(tilt); put(g, x, y, z, col); },
      rod: (x, y, z, r, l, col, n = 8) => { const g = new THREE.CylinderGeometry(r, r, l, n); g.rotateZ(Math.PI / 2); put(g, x, y, z, col); }, disc: (x, y, z, r, d, col, n = 14) => { const g = new THREE.CylinderGeometry(r, r, d, n); g.rotateX(Math.PI / 2); put(g, x, y, z, col); },
      ring: (x, y, z, r, q, col) => put(new THREE.TorusGeometry(r, q, 6, 14), x, y, z, col) }; };
  for (const it of items) { const [kind, s, zf, yf, w0, h0, zAbs] = it; if (kind === 'seam') { // welded joint between two plates with bolts beside it, as tall as the plate allows there
      const z = z0 + (z1 - z0) * zf; for (let h = y1 - y0 - 0.06; h > 0.2; h -= 0.05) { const c = surf(s, (y0 + y1) / 2, z) && fits(s, (y0 + y1) / 2, z, 0.12, h); if (!c) continue; const F = at(s, c), hh = h / Math.max(0.3, Math.hypot(c.n.x, c.n.z)); F.box(0, 0, 0.003, 0.022, hh, 0.012, PAINT); F.box(-0.016, 0, 0.001, 0.008, hh, 0.006, DARK); for (let y = -hh / 2 + 0.06; y < hh / 2 - 0.03; y += 0.14) F.disc(0.045, y, 0.005, 0.012, 0.014, METAL, 6); break; } continue; }
    const zw = zAbs !== undefined ? zAbs : z0 + (z1 - z0) * zf, yw = y0 + (y1 - y0) * yf, cand = []; for (let i = -10; i <= 10; i++) for (let j = -7; j <= 7; j++) cand.push([yw + j * 0.05, zw + i * 0.08, Math.abs(i) * 0.08 + Math.abs(j) * 0.07]); cand.sort((a, b) => a[2] - b[2]);
    let c = null, w, h, pos; for (const k of [1, 0.75, 0.55]) { w = w0 * k; h = h0 * (k < 1 ? 0.85 : 1) * (k < 0.7 ? 0.8 : 1); for (const q of cand) if ((c = fits(s, q[0], q[1], w, h))) { pos = q; break; } if (c) break; }
    if (!c) continue; used.push({ s, y: pos[0], z: pos[1], w, h }); FIT[kind](at(s, c), w, h); }
  return out;
}
// a wheel well: takes everything between |x| = xw and xo, z0 and z1, below yt out of the given parts, both sides
function cutWell(geos, { xw, xo, z0, z1, yt }) {
  const A = ['position', 'normal', 'color'];
  return geos.map(g => { if (!g || !g.attributes.color || g.userData.keep) return g; g.computeBoundingBox(); const b = g.boundingBox; if (b.max.z <= z0 || b.min.z >= z1 || b.min.y >= yt || Math.max(b.max.x, -b.min.x) <= xw) return g;
    const src = A.map(k => g.attributes[k].array), out = []; let cut = false;
    const emit = P => { for (let i = 1; i + 1 < P.length; i++) out.push(P[0], P[i], P[i + 1]); };
    for (let t = 0; t < src[0].length; t += 9) { let polys = [[0, 1, 2].map(k => src.flatMap(a => [a[t + k * 3], a[t + k * 3 + 1], a[t + k * 3 + 2]]))];
      for (const s of [1, -1]) { const next = []; for (const P0 of polys) { let P = P0; const outs = [];
        for (const f of [v => s * v[0] - xw, v => xo - s * v[0], v => yt - v[1], v => v[2] - z0, v => z1 - v[2]]) { const D = P.map(f); if (D.every(d => d <= 1e-6)) { outs.push(P); P = null; break; } if (D.every(d => d >= -1e-6)) continue;
          const I = [], O = []; P.forEach((v, i) => { const j = (i + 1) % P.length, w = P[j]; (D[i] >= 0 ? I : O).push(v); if (D[i] * D[j] < 0) { const u = D[i] / (D[i] - D[j]), m = v.map((q, k) => q + (w[k] - q) * u); I.push(m); O.push(m); } });
          if (O.length > 2) outs.push(O); P = I; if (P.length < 3) { P = null; break; } }
        if (P) { cut = true; next.push(...outs); } else next.push(P0); }
        polys = next; }
      polys.forEach(emit); }
    if (!cut) return g; const h = new THREE.BufferGeometry(); A.forEach((k, j) => { const a = new Float32Array(out.length * 3); out.forEach((v, i) => a.set(v.slice(j * 3, j * 3 + 3), i * 3)); h.setAttribute(k, new THREE.BufferAttribute(a, 3)); }); return h; }).filter(g => g.attributes.position.count);
}
const CANVAS = [0.1, 0.105, 0.055];
const FIT = {
  bin(F, w, h) { const d = 0.17; F.box(0, -0.01, d / 2, w, h - 0.03, d, PAINT); F.box(0, h / 2 - 0.02, d / 2 + 0.005, w + 0.02, 0.035, d + 0.025, PAINT); F.box(0, h / 2 - 0.043, d / 2 + 0.003, w + 0.006, 0.01, d + 0.008, DARK);
    for (const q of [-1, 1]) { F.box(q * w * 0.27, h / 2 - 0.075, d + 0.008, 0.03, 0.07, 0.018, METAL); F.box(q * w * 0.27, h / 2 - 0.12, d + 0.013, 0.045, 0.02, 0.02, DARK); } F.box(0, -h * 0.12, d + 0.004, w * 0.82, h * 0.42, 0.012, PAINT); },
  cans(F, w, h) { const n = Math.max(1, Math.round(w / 0.21)), cw = w / n - 0.025, ch = h - 0.06; F.box(0, -h / 2 + 0.012, 0.085, w, 0.02, 0.17, METAL); F.box(0, -h / 2 + 0.05, 0.168, w, 0.03, 0.01, METAL);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (cw + 0.025), y = -h / 2 + 0.025; F.box(x, y + ch * 0.44, 0.085, cw, ch * 0.88, 0.145, CAN); F.box(x, y + ch * 0.91, 0.085, cw * 0.72, ch * 0.07, 0.1, CAN); F.box(x, y + ch * 0.97, 0.085, cw * 0.6, ch * 0.05, 0.022, CAN); F.box(x, y + ch * 0.44, 0.16, cw * 0.62, ch * 0.5, 0.012, CAN); }
    F.box(0, -h / 2 + 0.025 + ch * 0.62, 0.166, w, 0.03, 0.008, DARK); },
  tools(F, w, h) { const y = h * 0.28; F.rod(0, y, 0.045, 0.015, w * 0.92, WOOD); F.box(w * 0.42, y, 0.045, w * 0.17, h * 0.62, 0.014, DARK); // shovel
    F.rod(-w * 0.05, -y, 0.04, 0.016, w * 0.72, WOOD); F.box(-w * 0.4, -y - 0.01, 0.04, 0.09, h * 0.5, 0.03, DARK); for (const q of [-0.28, 0.2]) { F.box(q * w, y, 0.032, 0.035, 0.05, 0.064, METAL); F.box(q * w, -y, 0.03, 0.035, 0.05, 0.06, METAL); } },
  cable(F, w) { for (const y of [0.018, -0.018]) F.rod(0, y, 0.03, 0.0135, w - 0.16, METAL, 7); for (const q of [-1, 1]) { F.rod(q * (w / 2 - 0.09), 0, 0.03, 0.024, 0.1, DARK, 8); F.ring(q * (w / 2 - 0.035), 0, 0.03, 0.034, 0.012, METAL); } // steel tow cable with eyes and clamps
    const n = Math.max(2, Math.round(w / 0.6)); for (let i = 0; i < n; i++) F.box((i - (n - 1) / 2) * (w - 0.4) / Math.max(1, n - 1), 0, 0.026, 0.04, 0.1, 0.052, DARK); },
  port(F, w) { const r = w / 2; F.disc(0, 0, 0.01, r, 0.03, PAINT, 18); F.disc(0, 0, 0.03, r * 0.72, 0.03, PAINT, 18); F.disc(0, 0, 0.044, r * 0.3, 0.014, DARK, 12); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; F.disc(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, 0.027, 0.01, 0.014, METAL, 6); } },
  vision(F, w, h) { F.box(0, 0, 0.03, w, h, 0.06, PAINT); F.box(0, -h * 0.05, 0.062, w * 0.78, h * 0.48, 0.008, GLASS); F.box(0, h / 2 + 0.004, 0.055, w + 0.03, 0.018, 0.11, PAINT); },
  step(F, w) { F.box(0, -0.02, 0.09, w, 0.028, 0.022, METAL); for (const q of [-1, 1]) F.box(q * (w / 2 - 0.012), -0.02, 0.045, 0.022, 0.028, 0.09, METAL); },
  rail(F, w) { F.rod(0, 0, 0.075, 0.013, w, METAL, 8); const n = Math.max(2, Math.round(w / 0.4) + 1); for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * (w - 0.05); F.disc(x, 0, 0.037, 0.011, 0.075, METAL, 6); F.disc(x, 0, 0.005, 0.024, 0.01, METAL, 8); } },
  roll(F, w) { F.rod(0, 0, 0.105, 0.09, w * 0.92, CANVAS, 14); F.rod(0, 0, 0.105, 0.035, w * 0.94, DARK, 8); F.box(0, -0.09, 0.08, w, 0.02, 0.16, METAL); for (const q of [-0.3, 0.3]) { F.rod(q * w, 0, 0.105, 0.094, 0.035, DARK, 14); F.box(q * w, 0, 0.02, 0.035, 0.18, 0.02, METAL); } }, // rolled tarpaulin on a rack
  vent(F, w, h) { F.box(0, 0, 0.004, w, h, 0.012, DARK); for (const q of [-1, 1]) { F.box(q * (w / 2 - 0.015), 0, 0.018, 0.03, h, 0.036, PAINT); F.box(0, q * (h / 2 - 0.015), 0.018, w, 0.03, 0.036, PAINT); } const n = Math.max(3, Math.floor((h - 0.06) / 0.042)); for (let i = 0; i < n; i++) F.box(0, -h / 2 + 0.03 + (h - 0.06) * (i + 0.5) / n, 0.018, w - 0.05, 0.008, 0.038, PAINT, 0.7); },
  lamp(F, w, h) { F.box(0, 0, 0.02, w, h, 0.04, DARK); F.box(0, 0, 0.042, w * 0.76, h * 0.62, 0.014, AMBER); },
  eye(F, w) { F.box(0, -w * 0.3, 0.008, w, w * 0.35, 0.016, METAL); F.ring(0, 0.0, 0.03, w * 0.36, 0.014, METAL); },
};
function solidTris(faces) { // a convex solid's faces as outward triangles
  const C = new THREE.Vector3(); let n = 0; for (const f of faces) for (const p of f.pts) { C.add(p); n++; } C.divideScalar(n);
  const out = [];
  for (const f of faces) { const P = f.pts; if (P.length < 3) continue; const fc = P.reduce((s2, p) => s2.add(p), new THREE.Vector3()).divideScalar(P.length);
    for (let i = 1; i + 1 < P.length; i++) { let a = P[0], b = P[i], c = P[i + 1]; const nn = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)); const ar = nn.length() / 2; if (ar < 1e-6) continue; nn.normalize(); if (nn.dot(fc.clone().sub(C)) < 0) { [b, c] = [c, b]; nn.negate(); } out.push({ a, b, c, n: nn, key: f.lab, area: ar }); } }
  return out;
}

// ------------------------------------------------------------------------------------------------- the build
// the BM-13's launcher: eight I-section rails side by side, a rocket on top of and one hung under each. Metres; the
// rails lie RAIL_Y over the trunnions, from RAIL_Z0 behind them, joined by cross spars. pos: where each rocket sits
// (the tail end of its rail), in the order they are launched: the lower row last
const RAIL_Y = 0.42, RAIL_Z0 = -1.55, RAIL_L = 4.85, RAIL_DX = 0.262, RAIL_SPARS = [-0.8, 0.86, 1.7];
// nr: rails (or cells) side by side (rkCols), RL: length of the rails
function railGeo(gy, pz, g, nr0 = 0, RL = RAIL_L, nt = TIERS[g.rk.lay]) {
  if (g.rk.lay === 'tube') return tubeGeo(gy, pz, g, nr0 || 18, nt); if (g.rk.lay === 'twin') return twinGeo(gy, pz, g, nr0 || 12, nt); if (g.rk.lay === 'cell') return cellGeo(gy, pz, g, nr0 || 6, nt);
  const two = g.rocket > 8, PT = two ? 0.5 : 0.4, o = [], yo = gy + RAIL_Y, z = pz + RAIL_Z0 + RL / 2, nr = nr0 || 8, pos = [], x = i => (i - (nr - 1) / 2) * RAIL_DX;
  for (let j = 0; j < nt; j++) { const y = yo + j * PT;
  for (let i = 0; i < nr; i++) {
    o.push(boxM(0.075, 0.014, RL, x(i), y + 0.063, z, PAINT), boxM(0.075, 0.014, RL, x(i), y - 0.063, z, PAINT), boxM(0.014, 0.12, RL, x(i), y, z, PAINT));
    for (const s of [1, -1]) o.push(boxM(0.05, 0.05, 0.05, x(i), y + s * 0.09, pz + RAIL_Z0 + 0.03, METAL)); // rear stop with its contact
    if (nt < 4) for (let k = 0; 2.3 + k * 0.38 < RL - 0.15; k++) o.push(cylX(0.028, 0.018, x(i), y, pz + RAIL_Z0 + 2.3 + k * 0.38, DARK, 10)); // lightening holes
  }
  for (const zs of [...RAIL_SPARS, 3.1]) if (zs - RAIL_Z0 < RL) o.push(boxM(RAIL_DX * (nr - 1) + 0.12, 0.05, 0.07, 0, y, pz + zs, PAINT)); o.push(cylX(0.02, RAIL_DX * (nr - 1) + 0.1, 0, y, pz + RAIL_Z0 + 0.02, METAL, 8)); }
  if (nt > 1) for (const s of [1, -1]) for (const dz of [0.35, 1.7, 3.1]) o.push(boxM(0.05, (nt - 1) * PT, 0.06, s * (RAIL_DX * (nr - 1) / 2 + 0.17), yo + (nt - 1) * PT / 2, pz + RAIL_Z0 + dz, PAINT), ...Array.from({ length: nt }, (_, j) => boxM(0.16, 0.05, 0.06, s * (RAIL_DX * (nr - 1) / 2 + 0.11), yo + j * PT, pz + RAIL_Z0 + dz, PAINT))); // posts that carry the upper tiers
  for (let j = nt - 1; j >= 0; j--) for (const s of two ? [1, -1] : [1]) for (let i = 0; i < nr; i++) pos.push(V(x(s > 0 ? i : nr - 1 - i) * K, (yo + j * PT + s * 0.142) * K, (pz + RAIL_Z0 + 0.06) * K)); // (heavy rockets: the upper row only)
  return { geo: toModel(merge(o)), rOut: 0.1 * K, muzzleZ: (pz + RAIL_Z0 + RL) * K, pos, x: x(nr - 1) + (nt > 1 ? 0.2 : 0.1), z0: pz + RAIL_Z0, y: yo + (nt - 1) * PT / 2, lo: yo - 0.24, hi: yo + (nt - 1) * PT + 0.24, post: RAIL_Y, zl: 1.5 };
}
// the BM-8-48's launcher: two tiers of twelve short light rails, a small rocket on top of and one under each
function twinGeo(gy, pz, g, nr, nt) {
  const o = [], Lr = 2.6, z0 = pz - 1.0, z = z0 + Lr / 2, x = i => (i - (nr - 1) / 2) * 0.196, tiers = Array.from({ length: nt }, (_, j) => gy + 0.32 + (nt - 1 - j) * 0.42), top = tiers[0], low = gy + 0.32, w = x(nr - 1), pos = [];
  for (const y of tiers) {
    for (let i = 0; i < nr; i++) { o.push(boxM(0.045, 0.012, Lr, x(i), y + 0.036, z, PAINT), boxM(0.045, 0.012, Lr, x(i), y - 0.036, z, PAINT), boxM(0.012, 0.07, Lr, x(i), y, z, PAINT)); for (const s of [1, -1]) o.push(boxM(0.03, 0.035, 0.035, x(i), y + s * 0.055, z0 + 0.02, METAL)); }
    for (const dz of [0.2, 1.05, 1.9, Lr - 0.08]) o.push(boxM(2 * w + 0.1, 0.04, 0.05, 0, y, z0 + dz, PAINT)); o.push(cylX(0.014, 2 * w + 0.08, 0, y - 0.06, z0 + 0.03, METAL, 8));
    for (const s of [1, -1]) for (let i = 0; i < nr; i++) pos.push(V(x(s > 0 ? i : nr - 1 - i) * K, (y + s * 0.086) * K, (z0 + 0.05) * K));
  }
  for (const s of [1, -1]) for (const dz of [0.2, 1.05, 1.9]) o.push(boxM(0.05, top - low + 0.04, 0.05, s * (w + 0.07), (top + low) / 2, z0 + dz, PAINT)); // side posts between the tiers
  for (let j = 0; j + 1 < nt; j++) for (const s of [1, -1]) { const q = boxM(0.03, 0.03, 0.95, 0, 0, 0, PAINT); q.rotateX(-0.46 * s); q.translate(s * (w + 0.07), low + (j + 0.5) * 0.42, z0 + 0.62); o.push(q); }
  return { geo: toModel(merge(o)), rOut: 0.1 * K, muzzleZ: (z0 + Lr) * K, pos, x: w + 0.1, z0, y: (top + low) / 2, lo: low - 0.14, hi: top + 0.14, post: 0.32, zl: 0.9 };
}
// the T34 Calliope's launcher: tubes side by side, two tiers over the whole width, below them two blocks with room between for the hatches
const tubeN = (nr, nt) => Math.ceil(nt / 2) * nr + Math.floor(nt / 2) * 2 * Math.round(nr / 3); // how many tubes
function tubeGeo(gy, pz, g, nr, nt) {
  const o = [], R = 0.062, P = 0.134, Lr = 2.29, z0 = pz - 0.95, z = z0 + Lr / 2, x = i => (i - (nr - 1) / 2) * P, up = Math.ceil(nt / 2), blk = Math.round(nr / 3), pos = [], y0 = gy + 0.16, yy = j => y0 + (nt - 1 - j) * P + (j < up ? 0.06 : 0), w = x(nr - 1) + R;
  for (let j = 0; j < nt; j++) for (let i = 0; i < nr; i++) { if (j >= up && i >= blk && i < nr - blk) continue; const q = new THREE.CylinderGeometry(R, R, Lr, 12, 1, true); q.rotateX(Math.PI / 2); q.translate(x(i), yy(j), z); o.push(paint(q, PAINT)); const b = new THREE.CylinderGeometry(R - 0.006, R - 0.006, Lr, 10, 1, true); b.scale(-1, 1, 1); b.rotateX(Math.PI / 2); b.translate(x(i), yy(j), z); o.push(paint(b, DARK)); }
  for (let j = 0; j < nt; j++) for (let i = 0; i < nr; i++) if (!(j >= up && i >= blk && i < nr - blk)) pos.push(V(x(i) * K, yy(j) * K, (z0 + 0.12) * K));
  const hi = yy(0) + R, mid = yy(up - 1) - R, lo = y0 - R;
  for (const dz of [0.3, 1.15, 2.0]) { o.push(boxM(2 * w + 0.06, 0.03, 0.06, 0, hi + 0.012, z0 + dz, PAINT), boxM(2 * w + 0.06, 0.03, 0.06, 0, mid - 0.012, z0 + dz, PAINT)); for (const s of [1, -1]) { o.push(boxM(0.03, hi - mid + 0.05, 0.06, s * (w + 0.016), (hi + mid) / 2, z0 + dz, PAINT)); if (nt > 1) { const bw = blk * P; o.push(boxM(bw + 0.05, 0.03, 0.06, s * (w - bw / 2 + 0.004), lo - 0.012, z0 + dz, PAINT)); for (const q of [w + 0.016, w - bw - 0.012]) o.push(boxM(0.03, mid - lo + 0.03, 0.06, s * q, (mid + lo) / 2, z0 + dz, PAINT)); } } } // bands and frames
  for (const s of [1, -1]) o.push(boxM(0.05, 0.07, Lr * 0.9, s * (w * 0.42), hi + 0.045, z, PAINT)); o.push(boxM(0.3, 0.12, 0.2, w * 0.55, hi + 0.08, z0 + 0.3, PAINT)); for (let i = 0; i < nr; i += 2) o.push(cylZ(0.009, 0.12, x(i), hi - 0.02, z0 - 0.05, DARK, 6));
  return { geo: toModel(merge(o)), rOut: 0.1 * K, muzzleZ: (z0 + Lr) * K, pos, x: w + 0.04, z0, y: (hi + lo) / 2, lo: lo - 0.03, hi: hi + 0.08, post: 0.12, zl: 1.0 };
}
// the BM-31-12's launcher: a welded frame of two tiers of six cells, a big rocket lying in each
function cellGeo(gy, pz, g, nc, nt) {
  const o = [], C = 0.365, Lr = 2.7, z0 = pz - 1.15, z = z0 + Lr / 2, y0 = gy + 0.16, gx = i => (i - nc / 2) * C, pos = [], w = nc * C;
  for (let i = 0; i <= nc; i++) for (let j = 0; j <= nt; j++) o.push(boxM(0.032, 0.032, Lr, gx(i), y0 + j * C, z, PAINT)); // the long members the rockets slide between
  for (const dz of [0.02, 0.68, 1.35, 2.02, Lr - 0.02]) { for (let j = 0; j <= nt; j++) o.push(boxM(w + 0.032, 0.036, 0.036, 0, y0 + j * C, z0 + dz, PAINT)); for (let i = 0; i <= nc; i++) o.push(boxM(0.03, nt * C, 0.036, gx(i), y0 + nt * C / 2, z0 + dz, PAINT)); }
  for (let j = 0; j < nt; j += 2) for (const s of [1, -1]) for (let k = 0; k < 4; k++) { const tw = j + 1 < nt; const q = boxM(0.022, 0.022, tw ? 0.98 : 0.76, 0, 0, 0, PAINT); q.rotateX((k % 2 ? 1 : -1) * (tw ? 0.83 : 0.5)); q.translate(s * (w / 2 + 0.01), y0 + (j + (tw ? 1 : 0.5)) * C, z0 + 0.35 + k * 0.67); o.push(q); } // side bracing
  for (let i = 0; i < nc; i++) for (let j = 0; j < nt; j++) for (const s of [1, -1]) o.push(boxM(0.024, 0.024, Lr, gx(i) + C / 2 + s * 0.09, y0 + j * C + 0.05, z, METAL)); // guide bars under each rocket
  for (let j = nt - 1; j >= 0; j--) for (let i = 0; i < nc; i++) pos.push(V((gx(i) + C / 2) * K, (y0 + (j + 0.5) * C + 0.012) * K, (z0 + 0.1) * K));
  return { geo: toModel(merge(o)), rOut: 0.1 * K, muzzleZ: (z0 + Lr) * K, pos, x: w / 2 + 0.03, z0, y: y0 + nt * C / 2, lo: y0, hi: y0 + nt * C, post: 0.16, zl: 1.9 };
}
// how many rockets a launcher holds, chosen in the workshop: rockets on each tier (bp.add.rkN: the launcher's width) times tiers (bp.add.rkT, 1..10).
// Not chosen: a lorry's (or bare hull's) own launcher, or a middle-sized one on a tank
const ADD_N = { rail: [4, 6, 8], twin: [6, 8, 12], cell: [3, 4, 6], tube: [12, 18, 24] }, COLS = { rail: [2, 16], twin: [2, 20], cell: [2, 11], tube: [6, 28] }, TIERS = { rail: 1, twin: 2, cell: 2, tube: 4 }, perCol = g => g.rk.lay === 'twin' ? 2 : g.rk.lay === 'cell' || g.rk.lay === 'tube' ? 1 : g.rocket > 8 ? 2 : 1;
export const rkTiers = (g, bp) => { const n = +(bp.add || {}).rkT; return n > 0 ? Math.min(10, Math.max(1, Math.round(n))) : TIERS[g.rk.lay]; };
export const PVP_TIERS = 5; // the most tiers in a battle between players
export const pvpDesign = bp => { const g = bp && (bp.tur.type === 'open' ? gunOf(bp.gun.id) : bp.add && GUNS[bp.add.rk]); return g && g.rocket && rkTiers(g, bp) > PVP_TIERS ? { ...bp, add: { ...bp.add, rkT: PVP_TIERS } } : bp; };
const rkCols = (g, bp) => { const A = bp.add || {}, [a, b] = COLS[g.rk.lay], n = +A.rkN; return n > 0 ? Math.min(b, Math.max(a, Math.round(n / perCol(g)))) : bp.tur.type === 'open' ? g.rk.lay === 'tube' ? 18 : g.rocket / perCol(g) / TIERS[g.rk.lay] : ADD_N[g.rk.lay][A.rkS === undefined ? 1 : +A.rkS]; };
export const rkWidth = (g, bp) => rkCols(g, bp) * { rail: RAIL_DX, twin: 0.196, cell: 0.365, tube: 0.134 }[g.rk.lay] + 0.1; // metres
export const rkPerTier = (g, bp) => rkCols(g, bp) * perCol(g), addCount = (g, bp) => g.rk.lay === 'tube' ? tubeN(rkCols(g, bp), rkTiers(g, bp)) : rkPerTier(g, bp) * rkTiers(g, bp), addRange = g => [...COLS[g.rk.lay].map(n => n * perCol(g)), perCol(g)];
// a big launcher is fired and loaded quicker per rocket, so that a salvo and a refill still end
const rkPace = (g, n) => ({ reload: Math.min(1, Math.max(24, g.rocket * 1.5) / n), ripple: g.rk.ripple * Math.max(0.35, Math.min(1, Math.max(24, g.rocket) / n)) });
const HULL_NAMES = { floor: 'Lantai lambung', lf: 'Pelat depan bawah', uf: 'Glacis (depan atas)', roof: 'Atap lambung', deck: 'Atap lambung', ur: 'Pelat belakang atas', lr: 'Pelat belakang bawah', side: 'Samping lambung', sfloor: 'Lantai sponson' };
const TUR_NAMES = { f: 'Depan', fc: 'Pipi', s: 'Samping', rc: 'Belakang', r: 'Belakang', u: 'Atap', d: 'Lantai' };
const AREAL = 7.85 / 1000; // t per m2 per mm of steel
const matK = m => m === 'comp' ? 0.5 : 1; // composite: about half the weight for the same protection against KE

export function buildVehicle(bp0, opts = {}) {
  const bp = sanitizeBP(bp0), r = bp.run, qo = r.quad ? packQuad(bp) : 0, quad = qo ? { beam: qo, dx: r.tw + qo } : r.quad ? quadOf(bp.hull.W, r.tw) : null, h = quad ? { ...bp.hull } : bp.hull, tu = bp.tur, drive = bp.drive;
  const E = ENGINES[bp.eng], TR = TRANS[bp.trans], SU = drive === 'wheel' && r.susp !== 'hydro' ? SUSP.coil : SUSP[r.susp];
  let wideC = null, lockers = null, spade = null, tlock = null, rackAt = null; // (a lorry's)
  const hullG = [], turG = [], parts = {}, plates = [], modules = [], stations = [], warn = [];
  const mass = { armour: 0, structure: 0, engine: E.t, trans: TR.t, susp: 0, tracks: 0, wheels: 0, gun: 0, turret: 0, crew: 0.4, ammo: 0, fuel: 0.9, misc: 1.2 };
  const mat = opts.mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.12 });
  // ---------------- running gear layout
  if (quad && !qo) { // the inner belts run under the hull: its floor lies above them, the roof stays where it is (or goes up, if that leaves no room)
    const f = beltTop(bp) + 0.04, r0 = h.clr + h.H, r1 = Math.max(r0, f + 0.6); if (r1 > r0 + 0.01) warn.push(`Atap lambung naik ${Math.round((r1 - r0) * 100)} cm agar muat di atas empat rantai.`); h.clr = f; h.H = r1 - f;
    if (h.free && h.free.sec) h.free = { ...h.free, sec: h.free.sec.map(q => ({ z: q.z, p: q.p.map(([x, y], i) => [x, Math.max(y, f + i * 0.02)]) })) }; }
  const trackT = drive === 'wheel' ? 0 : 0.075, tw = r.tw, gap = 0.04;
  const bonnet = h.cab === 'bonnet', halfB = !!HALF_CABS[h.cab], wide = h.cab === 'wide', truck = h.cab === 'truck' || bonnet || halfB, open = tu.type === 'open', mis = open && gunOf(bp.gun.id).mis || null, mgun = open && !!(gunOf(bp.gun.id).mg || mis), /* (missiles stand on a mount like a machine gun's) */ mnt = open ? gunOf(bp.gun.id).mnt : null, rkt = open && !!gunOf(bp.gun.id).rocket, karl = mnt === 'karl', flak = mnt === 'flak', strv = h.cab === 'strv' && bp.tur.type === 'casemate', drum = open && !rkt && !mnt && !mgun && !!bp.crew.auto && !gunOf(bp.gun.id).howitzer; // a lorry cab; an open gun mount; one with rocket rails
  const L = h.L, yb = h.clr, W = h.W; let yt = h.clr + h.H;
  // wheeled: run.side pushes the wheels out from the hull (a wider track: steadier against rolling over)
  const trackX = W / 2 + gap + tw / 2 + (drive === 'wheel' ? r.side || 0 : 0) + (qo ? quad.dx : 0);
  const FW = drive === 'half' ? frontWheel(bp) : null; // a half-track's front wheel
  let FC = 0.1; // clear height between a tyre and its fender (m)
  let planesOf = null; const mvRol = {}, armG = []; let runTop = 0, rollerZ = [], belt = null, beltLen = 0, roadZ = [];
  const wheelR = r.D / 2, belts = quad ? [trackX, trackX - quad.dx] : [trackX], beamX = quad ? trackX - quad.dx / 2 : 0; // belts: the middle of each belt of a side; beamX: the beam's
  if (drive === 'track' || drive === 'half') {
    const { zF, zR, circ: ends, sprFront, road, rollers, stag, pitch, each, bogies, pair } = rollerLayout(bp);
    rollers.forEach((q, i) => { mvRol['rol' + i] = { p: [trackX + tw / 2 + 0.05, q.y, q.z], v: [0, each[i].v], x: null, z: [each[i].lo, each[i].hi] }; }); roadZ.push(...road);
    if (stag && road.length > 1) planesOf = i => ({ p: r.lay === 'inter' ? [i % 2, i % 2 + 2] : (i + (r.flip ? 1 : 0)) % 2 ? [1, 2] : [0, 3], gap: pitch - wheelR });
    const circ = [...ends]; for (const z of roadZ) circ.push({ z, y: trackT + wheelR, r: wheelR });
    rollerZ = rollers.map(q => [q.z, q.y + q.r]); belt = { circ: circ.concat(rollers), x: trackX };
    // stations (rear -> front): idler/sprocket, road wheels, front
    const st = [{ z: zR, y: circ[1].y, r: 0, rr: circ[1].r, road: false, kind: sprFront ? 'idler' : 'sprocket' }];
    for (const z of roadZ) st.push({ z, y: trackT + wheelR, r: wheelR, road: true, kind: 'road' });
    st.push({ z: zF, y: circ[0].y, r: 0, rr: circ[0].r, road: false, kind: sprFront ? 'sprocket' : 'idler' });
    if (drive === 'half') st.push({ z: FW.z, y: FW.r, r: FW.r, x: FW.x, w: FW.w, road: true, kind: 'tyre', steer: steerOf(bp)[0], fr: true });
    stations.push(...st); const tdm = tandemOf(bp) * L / ((PACK[h.cab] || {}).L || L); if (tdm) { stations.push(...st.map(q => ({ ...q, z: q.z - tdm }))); belt.back = tdm; roadZ.unshift(...roadZ.map(z => z - tdm)); }
    for (const ro of rollers) for (const tx of belts) for (const s of [1, -1]) { // rubber-tyred double roller on a stub axle from the hull side
      for (const q of [-1, 1]) hullG.push(cylX(ro.r, tw * 0.17, s * tx + q * tw * 0.17, ro.y, ro.z, RUBBER, 20), cylX(ro.r * 0.74, tw * 0.17 + 0.02, s * tx + q * tw * 0.17, ro.y, ro.z, METAL, 18), cylX(ro.r * 0.34, tw * 0.17 + 0.06, s * tx + q * tw * 0.17, ro.y, ro.z, PAINT, 12));
      if (quad) { if (tx === trackX) hullG.push(cylX(ro.r * 0.3, quad.dx, s * beamX, ro.y, ro.z, METAL, 10)); continue; } const xi = W / 2 - 0.06, xo = trackX + tw * 0.27; hullG.push(cylX(ro.r * 0.3, xo - xi, s * (xi + xo) / 2, ro.y, ro.z, METAL, 10), cylX(ro.r * 0.62, 0.05, s * (W / 2 + 0.01), ro.y, ro.z, METAL, 12)); }
    for (const [j, zc] of bogies.entries()) for (const s of [1, -1]) { // its head stays under the belt's top run and its own roller
      const under = Math.min(...ends.map(q => q.y + q.r)) - 0.1, top = rollers.reduce((v, q) => Math.abs(q.z - zc) < q.r + pair * 0.3 ? Math.min(v, q.y - q.r - 0.015) : v, under);
      for (const tx of belts) bogieGeo(hullG, armG, j, s, tx, tw, tx === trackX && quad ? tx - tw / 2 - 0.06 : W / 2, trackT + wheelR, zc, pair, r.D, Math.min(top, trackT + r.D + (r.bk === 'hv' ? 0.1 : 0.3) * r.bsz), r.bsz, r.bk); }
    if (r.arms && !quad && r.lay === 'single') for (const s of [1, -1]) for (const [j, z] of roadZ.entries()) torsionArm(hullG, armG, 2 * j + (s > 0 ? 0 : 1), s, trackX - tw * 0.3, W * 0.27, trackT + wheelR, z, j === 0 || j >= roadZ.length - 2);
    if (r.arms && !quad && planesOf) for (const s of [1, -1]) for (const [j, z] of roadZ.entries()) flatArm(hullG, armG, 2 * j + (s > 0 ? 0 : 1), s, W / 2, trackX + tw / 2 - tw / 4 * (Math.max(...planesOf(j).p) + 0.5), trackT + wheelR, z, wheelR);
    const bL = beltGeo(belt.circ, trackX, tw, trackT, 0.17); runTop = bL.top; beltLen = bL.len;
    if (quad && !qo) hullG.push(...beamGeo({ cylX, paint, PAINT, METAL }, { x: beamX, beam: quad.beam, y0: trackT + wheelR * 0.55, y1: h.clr, yb: h.clr, zR, zF, road: roadZ, wy: trackT + wheelR, rs: ends[0].r, rr: ends[1].r }));
    mass.tracks = 2 * beltLen * tw * 0.3; mass.wheels = 2 * (r.n * (0.06 + 0.25 * r.D * r.D) + 0.2 + 0.6 * r.D * r.D);
    mass.susp = 2 * r.n * SU.kg / 1000 * (bogies.length ? r.bsz * r.bsz : 1); // a bigger bogie weighs more
    if (tdm) for (const q of ['tracks', 'wheels', 'susp']) mass[q] *= 2;
    if (quad) { mass.tracks *= 2; mass.wheels *= 2; mass.susp *= 1.15; mass.misc += 0.9; } // (twice the belts and wheels, and the two beams)
    if (drive === 'half') { mass.wheels += 0.4 * (FW.D / 0.92) ** 2 * FW.w / 0.28; }
  } else {
    const n = r.n, wg = wheelGap(bp);
    if (r.az) for (let i = n - 1; i >= 0; i--) roadZ.push(r.az[i] * L); // (read off a drawing)
    else if (!wg.custom) {
      // auto: axles evenly, in two groups when there are 4 or more (8x8 style)
      for (let i = 0; i < n; i++) roadZ.push(n === 1 ? 0 : wg.zA + (wg.zB - wg.zA) * i / (n - 1));
      if (bonnet && n >= 3) roadZ = roadZ.map((z, i) => i === n - 1 ? L / 2 - 0.98 : -L / 2 + 0.92 + i * (r.D + 0.14)); // front axle under the bonnet
      else if (truck && n >= 3) { const g2 = r.D + 0.18, nf = n >= 4 ? 2 : 1; roadZ = roadZ.map((z, i) => i >= n - nf ? L / 2 - 1.32 - (n - 1 - i) * g2 : -L / 2 + 1.5 + i * g2); } // lorry: front axle(s) under the cab, the others together at the back
      else if (n >= 4) { const mid = (wg.zA + wg.zB) / 2; roadZ = roadZ.map(z => z + Math.sign(z - mid) * 0.15); }
    } else for (let i = 0; i < n; i++) roadZ.push(wg.mid + (i - (n - 1) / 2) * wg.gap); // the garage's axle spacing, centred where the auto layout is
    const midR = wheelR * 0.915; roadZ.forEach((z, i) => { const lift = liftable(bp) && i > 0 && i < n - 1, R = lift ? midR : wheelR; stations.push({ z, y: R, r: R, road: true, kind: 'tyre', steer: steerOf(bp)[n - 1 - i], fr: i >= n - r.steerAx, ...(lift ? { lift } : {}) }); });
    // twin tyres: a second one beside the first; inside it under a lorry's bed (both a little narrower), outside it where the hull is in the way
    if (r.dual) for (const st of stations) { if (st.kind !== 'tyre' || st.lift || r.dual === 'rear' && !twinAxle(bp, st.fr, st.steer, st.z, roadZ)) continue; const g = 0.055, out = trackX + tw / 2, fit = (out - 0.57 - g) / 2, inn = (truck || bonnet) && fit >= 0.19, t = inn ? Math.min(tw, fit) : tw; st.dual = { t, g, inn }; st.w = 2 * t + g; st.x = inn ? out - st.w / 2 : trackX - tw / 2 + st.w / 2; mass.wheelsX = (mass.wheelsX || 0) + 2 * (0.05 + 0.18 * r.D * r.D); }
    // room over the tyres for the suspension: the arch goes up into the side of the hull where that is tall enough
    // (a hull shaped by hand keeps its own underside)
    if (!(h.free && h.free.sec && h.free.sec.length >= 2)) FC += h.spon ? Math.max(0, Math.min(0.09, yt - 0.2 - (r.D + 0.11))) : 0.09;
    runTop = r.D + FC - 0.04;
    mass.wheels = 2 * n * (0.08 + 0.22 * r.D * r.D) + (mass.wheelsX || 0); delete mass.wheelsX; mass.susp = 2 * n * SU.kg / 1000 * 1.2;
  }
  // ---------------- hull: side profile, two bodies (lower between the tracks, upper over them)
  let yn = yb + h.nose * h.H, yr = yb + h.rnose * h.H, zN = L / 2, zR0 = -L / 2;
  let zfT = zN - (yt - yn) * Math.tan(h.ufA * D2R), zfB = zN - (yn - yb) * Math.tan(h.lfA * D2R);
  let zrT = zR0 + (yt - yr) * Math.tan(h.urA * D2R), zrB = zR0 + (yr - yb) * Math.tan(h.lrA * D2R);
  if (zfT - zrT < 1.2) { warn.push('Pelat depan/belakang terlalu landai untuk panjang lambung: atap lambung dipendekkan.'); const m = (zfT + zrT) / 2; zfT = Math.max(zfT, m + 0.6); zrT = Math.min(zrT, m - 0.6); }
  if (zfB - zrB < 1.0) { const m = (zfB + zrB) / 2; zfB = Math.max(zfB, m + 0.5); zrB = Math.min(zrB, m - 0.5); }
  const side = [{ z: zrB, y: yb, e: 'floor' }, { z: zfB, y: yb, e: 'lf' }, { z: zN, y: yn, e: 'uf' }, { z: zfT, y: yt, e: 'roof' }, { z: zrT, y: yt, e: 'ur' }, { z: zR0, y: yr, e: 'lr' }];
  let ys = h.spon ? Math.max(yb + 0.15, runTop + 0.05) : yb + 0.6 * h.H;
  if (ys > yt - 0.2) { if (h.spon && !isPack(h.cab)) warn.push('Lambung lebih rendah dari rantai/roda: sponson menabrak roda. Tinggikan lambung atau kecilkan roda.'); ys = yt - 0.2; }
  const Wu = h.spon ? W + 2 * (gap + tw) + 0.02 : W, sa = Math.tan(h.sideA * D2R);
  const lowerP = clipY(side, yb, ys, 'floor', 'deck'), upperP = clipY(side, ys, yt, 'sfloor', 'roof');
  const lowFaces = prism(lowerP, () => W / 2), upFaces = prism(upperP, y => Math.max(0.3, Wu / 2 - (y - ys) * sa));
  const ht = { floor: h.t.floor, lf: h.t.lf, uf: h.t.uf, roof: h.t.roof, deck: h.t.roof, ur: h.t.rear, lr: h.t.rear, side: h.t.side, sfloor: Math.min(h.t.floor, 20) };
  const hullCe = h.mat === 'comp' ? 1.6 : 1;
  const shape = { hull: [{ faces: lowFaces, th: l => ht[l] }, { faces: upFaces, th: l => ht[l] }] };
  const m1H = h.cab === 'm1' ? hullMap(h, trackX, tw, runTop) : null, m1T = tu.type === 'm1' ? turretMap(tu) : null, oT = OWN_T[tu.type] || null, kit = h.cab === 'kv' || h.cab === 't34' || h.cab === 'o279' || isMbt(h.cab) || isPack(h.cab) ? h.cab : null, pk = isPack(h.cab) ? PACK[h.cab] : null, boat = kit === 'o279' ? boatSecs({ L: h.L, E: trackX + tw / 2 + 0.16, yb, yt }) : pk ? packSecs(h.cab, h, trackX + tw / 2) : null, TU0 = { ...tu }, hull0 = hullG.length, own1 = sec => ({ sec: sec.map(q => ({ z: +q.z.toFixed(3), p: q.p.map(v => v.map(w => +w.toFixed(3))) })), ft: {} }); // the M1's own shapes (m1.js)
  // the mount of an open weapon: the vehicle's own, or for a weapon taken from elsewhere the one it has on its own vehicle (kits.js)
  const ntPk = pk && pk.nt && pk.nt.seats ? pk.nt : null, ntOwn = pk && pk.nt && open && pk.nt.gun === bp.gun.id ? pk.nt : null, ntLent = !ntOwn && open ? kitOf(bp.gun.id) : null, NT = ntOwn || ntLent, pkOwn = !!pk && (!pk.nt || !!ntOwn), bare = open && !!bp.add.noGun;
  if (ntPk && !ntOwn && open && !mgun) { const D = NT && NT.f88 ? { H: NT.H } : { ring: 1.5, W: 1.5, H: Math.max(1.1, PRESETS.arty.tur.H) }; Object.assign(tu, D); } else if (ntLent && ntLent.f88) tu.H = ntLent.H;
  const f88 = NT && NT.f88 && flak ? NT.f88 : null; // (a gun of its own drawing on the bed)
  if (m1H && m1H.tight) warn.push('Lambung lebih rendah dari rantai/roda: sponson menabrak roda. Tinggikan lambung atau kecilkan roda.');
  const freeH = m1H ? hullSecs(m1H) : boat ? boat : h.free && h.free.sec && h.free.sec.length >= 2 ? h.free : null;
  let hullTris; // the hull's outer plates as triangles (add-on armour is laid on them)
  let topAt = () => yt;
  if (!freeH) {
    const hs = [lowFaces, upFaces].map(f => solidGeo(f, bonnet || halfB ? CHASSIS : PAINT)); if (h.cab !== 'truck' || drive !== 'wheel') hullG.push(...hs); /* (that lorry: a frame and a bed of its own, artytruck.js) */
    if (halfB) for (const q of hs) { const P = q.attributes.position, zm = L / 2 - 0.43; for (let i = 0; i < P.count; i++) if (P.getZ(i) > zm) { P.setZ(i, zm); P.setX(i, Math.max(-0.4, Math.min(0.4, P.getX(i)))); } q.computeVertexNormals(); } // (ends behind the radiator, under the bonnet)
    plates.push(convexPlate('hull', 'hull', lowFaces, l => ht[l], l => HULL_NAMES[l] || 'Lambung', 'Lambung', { ceMul: hullCe }));
    plates.push(convexPlate('hullU', 'hull', upFaces, l => ht[l], l => HULL_NAMES[l] || 'Lambung', 'Lambung atas', { ceMul: hullCe }));
    for (const f of [...lowFaces, ...upFaces]) if (f.lab !== 'deck' && (!halfB || f.lab === 'floor')) mass.armour += faceArea(f.pts) * (ht[f.lab] || 20) * AREAL * matK(h.mat);
    hullTris = [...solidTris(lowFaces).filter(t => t.key !== 'deck'), ...solidTris(upFaces)].map(t => ({ ...t, cat: t.key, th: ht[t.key] }));
  } else {
    // free hull: the edited sections; the chassis numbers (length, width, clearance) still place the running gear
    const secs = sortedSecs(freeH), tris = freeTris(secs);
    const ys0 = Math.min(...secs.map(q => q.p[0][1])), ys1 = Math.max(...secs.map(q => q.p[3][1])), midY = (ys0 + ys1) / 2, zf = Math.max(...secs.map(q => q.z)), zr = Math.min(...secs.map(q => q.z));
    const front = (zf - zr) * 0.2 + (zf + zr) / 2;
    for (const t of tris) { const c = t.a.clone().add(t.b).add(t.c).divideScalar(3); t.cat = hullCat(t.n, c, midY, front - (zf + zr) / 2 + 0); t.th = freeH.ft[t.key] !== undefined ? freeH.ft[t.key] : ht[t.cat]; }
    { const gh = pk && pk.ghost ? (e => tris.filter(t => { const z = (t.a.z + t.b.z + t.c.z) / 3; return z > e(pk.ghost[0]) || z < e(pk.ghost[1]); }))(z => packPlace(h.cab, h, trackX + tw / 2)(0, 0, z)[2]) : tris, col = pk && pk.body || PAINT; /* (ghost: a part whose walls its own drawing makes, with open windows) */ hullG.push(boat ? soften(trisGeo(gh, col), pk ? pk.soft || 12 : 30) : trisGeo(gh, col)); }
    plates.push(triPlate('hull', 'hull', tris, t => t.th, t => HULL_NAMES[t.cat] || 'Lambung', 'Lambung', { ceMul: hullCe }));
    for (const t of tris) mass.armour += t.area * t.th * AREAL * matK(h.mat);
    if (pk && pk.pods) { const L = pk.pods(); plates.push(triPlate('pods', 'hull', L, () => h.t.side, () => 'Lambung', 'Lambung', { ceMul: hullCe })); for (const t of L) mass.armour += t.area * (t.m || 1) * h.t.side * AREAL * matK(h.mat); } // (cabs and boxes standing on the body)
    hullTris = tris; if (m1H || boat) { shape.m1H = own1(secs); for (const t of tris) shape.m1H.ft[t.key] = Math.round(t.th); }
    // what the rest of the build needs from the hull: roof, nose and tail, the roof height along the hull
    yt = ys1; zN = zf; zR0 = zr; yn = (secs[0].p[0][1] + secs[0].p[3][1]) / 2; yr = (secs[secs.length - 1].p[0][1] + secs[secs.length - 1].p[3][1]) / 2;
    const top = secs.filter(q => q.p[3][1] > ys1 - (pk && pk.step || 0.08)), bot = secs.filter(q => q.p[0][1] < ys0 + 0.06);
    zfT = Math.max(...top.map(q => q.z)); zrT = Math.min(...top.map(q => q.z)); zfB = Math.max(...bot.map(q => q.z)); zrB = Math.min(...bot.map(q => q.z));
    topAt = z => { for (let i = 0; i + 1 < secs.length; i++) { const a = secs[i], b = secs[i + 1]; if (z <= a.z && z >= b.z) { const u = (a.z - z) / Math.max(1e-6, a.z - b.z); return a.p[3][1] + (b.p[3][1] - a.p[3][1]) * u; } } return yt; };
  }
  const frontAtHull = y => { const tl = hullTris.filter(t => t.n.z > 0.2); let best = zN; let bd = Infinity; for (const t of tl) for (const q of [t.a, t.b, t.c]) { const d = Math.abs(q.y - y) + Math.abs(q.x) * 0.2; if (d < bd) { bd = d; best = q.z; } } return best; };
  const vol = (zfT - zrT + zN - zR0) / 2 * W * h.H;
  mass.structure = vol * 0.12;
  // the roof at the turret: x-limit and the deck height
  const roofZ = [zrT, zfT];
  // ---------------- hull details
  const hw = freeH ? (() => { const m = Math.max(...freeH.sec.map(q => q.p[3][0])); return () => m; })() : y => Math.max(0.3, Wu / 2 - (y - ys) * sa);
  // lights, tow hooks, driver's hatch & periscopes, engine deck grille, exhausts, tool boxes
  // the driver's place: seat, hatch or cabin move together (bp.crew.pos.driver), kept on the hull roof
  const outlets = []; // exhaust mouths: { p, d, r } in metres, where the smoke comes out
  const mv = { ...mvRol }, clampR = (v, a, b) => b < a ? (a + b) / 2 : Math.min(b, Math.max(a, v)); // mv: the movable parts for the garage
  const zin0 = Math.max(zrB, zrT), zin1 = Math.min(zfB, zfT), front = zin1 - 0.15, rear = zin0 + 0.15;
  const cabin = h.cab === 'cabin', cW = 0.98, cL = 1.15, cH = 0.4, dq = bp.crew.pos.driver || [0, 0];
  // (beside the drum gun's travel lock and clear of its turntable: further out, over the track if the deck is that wide)
  const dxm = Math.max(0, Math.min(hw(yt), drum ? 9 : Math.max(W / 2, 0.6)) - (cabin ? cW / 2 : 0.34));
  const dx0 = m1H || boat && !pk ? 0 : (h.engFront ? -1 : 1) * (drum ? Math.min(dxm, 0.52 + (cabin ? cW / 2 : 0.36)) : 0.42 * (W / 2)), dz0 = zfT - (cabin ? cL / 2 + 0.05 : 0.55);
  const dzm = cabin ? cL / 2 : 0.4;
  const dx = clampR(dx0 + dq[0], -dxm, dxm), dz = clampR(dz0 + dq[1], zrT + dzm, zfT - dzm + 0.02);
  bp.crew.pos.driver = [dx - dx0, dz - dz0];
  // A long glacis (modern tanks) leaves no roof ahead of the turret: hatch and periscopes would lie under it. They go into the
  // glacis then, low enough for the turret to turn over them, as on an M1
  const ad0 = bp.add.app || 0, glacisAt = (x, z) => { let best = null; for (const t of hullTris) { if (t.n.y < 0.05) continue; const { a, b, c } = t, d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(d) < 1e-9) continue;
    const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue; const y = a.y * u + b.y * v + c.y * (1 - u - v); if (!best || y > best.y) best = { y, n: t.n }; } return best; };
  let dgl = null; if (!truck && !cabin && !open) { const ft = tu.free && tu.free.sec && tu.free.sec.length >= 2 ? tu.free.sec : null, cas = isCas(tu.type), tf = ft ? Math.max(...ft.map(q => q.z)) : tu.Lf, tr = ft ? -Math.min(...ft.map(q => q.z)) : tu.Lr, tw2 = ft ? Math.max(...ft.map(q => Math.max(...q.p.map(v => v[0])))) : tu.W / 2;
    const tzz = cas && !OWN_T[tu.type] ? Math.min(zfT - tf, Math.max(zrT + tr, tu.z)) : Math.min(zfT + 0.6, Math.max(zrT - 0.4, tu.z)), fr = tzz + tf;
    if (Math.abs(dx) < tw2 + 0.2 && dz + 0.3 < fr && dz + 0.3 > tzz - tr) { // the periscopes are under the body
      const y0 = topAt(zfT); for (let z = Math.max(fr + 0.3, zfT + 0.1); z < zN - 0.05; z += 0.05) { const p = glacisAt(dx, z); if (!p) break; const steep = p.n.y < 0.42, dp = 0.46 * p.n.y; if (steep) break; const e = glacisAt(dx, z + dp); if (!e || e.y > y0 - 0.2) continue; if (z + dp + 0.2 > zN) break; dgl = { x: dx, z, p, dp, steep: false }; break; }
      if (!dgl) for (let z = zN - 0.01; z > zfT; z -= 0.01) { const p = glacisAt(dx, z); if (p && p.n.y < 0.75 && p.y > y0 - 0.28) { dgl = { x: dx, z, p, dp: 0, steep: true }; break; } } } }
  mv.driver = { p: [dx, dgl ? dgl.p.y + 0.08 : topAt(dz) + (cabin ? cH : 0.08), dgl ? dgl.z : dz], v: [dx - dx0, dz - dz0], x: [-dxm - dx0, dxm - dx0], z: [zrT + dzm - dz0, Math.max(zrT + dzm, zfT - dzm + 0.02) - dz0] };
  // the engine bay: moves along the hull with its deck grille and exhausts
  const eL = 1.0 + E.kW / 1100 * 0.8 + (E.type === 'turbine' ? -0.2 : 0);
  const e00 = h.engFront ? front - eL : rear + 0.35, trq = bp.off.trans, trLo = rear + 0.175, trHi = Math.max(trLo, front + 0.21), trC = trq ? clampR(trq[1], trLo, trHi) : h.engFront ? trHi : trLo; // transmission: its middle
  const eA = rear + 0.05 + (h.engFront || trC > rear + 0.55 ? 0 : 0.3), eB = Math.max(eA, front - eL), e0 = clampR(e00 + h.engZ, eA, eB), engOff = e0 - e00;
  const lampF = dgl && !dgl.steep ? 0.13 : 0.35; // headlamps: below the driver's periscopes where those stand in the glacis
  if (!freeH && !truck && !kit) for (const s of [1, -1]) {
    hullG.push(cylZ(0.09, 0.12, s * (W / 2 - 0.15), yn + (yt - yn) * lampF + 0.05, zN - (yt - yn) * lampF * Math.tan(h.ufA * D2R) + 0.06, METAL, 12));
    hullG.push(cylZ(0.07, 0.02, s * (W / 2 - 0.15), yn + (yt - yn) * lampF + 0.05, zN - (yt - yn) * lampF * Math.tan(h.ufA * D2R) + 0.125, LAMP, 12));
    hullG.push(boxM(0.08, 0.12, 0.2, s * (W / 2 - 0.3), yb + 0.08, zfB + 0.02, METAL));
    hullG.push(boxM(0.08, 0.12, 0.2, s * (W / 2 - 0.3), yb + 0.08, zrB - 0.02, METAL));
  }
  // a lorry of the forties: bonnet with radiator grille, flowing wings, a narrow cab with a split windscreen and steel
  // blast shutters over it, planked bed, mudguards, two screw jacks at the tail
  function bonnetLorry() {
    const D = yt, w = trackX + tw / 2, zR = L / 2 - 0.24, zc1 = zR - 1.45, zc0 = zc1 - 1.12, cw = 0.86, y0 = D - 0.1, y1 = D + 0.56, y2 = D + 1.06;
    // bonnet: rounded sections from the radiator to the cowl
    const sec = (z, hw, yb1, yt1, rr) => { const o = []; o.push(V(hw, yb1, z)); for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; o.push(V(hw - rr + Math.cos(a) * rr, yt1 - rr * 0.8 + Math.sin(a) * rr * 0.8, z)); } return [...o, ...o.slice().reverse().map(p => V(-p.x, p.y, p.z))]; };
    const skin = (rings, col) => { const pos = [], q = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); // rings from front to back, counter-clockwise seen from the front
      for (let i = 0; i + 1 < rings.length; i++) { const A = rings[i], B = rings[i + 1]; for (let k = 0; k < A.length; k++) { const n = (k + 1) % A.length; q(A[k], B[k], B[n]); q(A[k], B[n], A[n]); } }
      const a = rings[0], b = rings[rings.length - 1]; for (let k = 1; k + 1 < a.length; k++) { q(a[0], a[k], a[k + 1]); q(b[0], b[k + 1], b[k]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return paint(g, col); };
    const B0 = sec(zR, 0.38, D - 0.42, D + 0.4, 0.13), B1 = sec(zR - 0.75, 0.45, D - 0.3, D + 0.49, 0.17), B2 = sec(zc1 - 0.02, 0.6, D - 0.2, D + 0.58, 0.2);
    hullG.push(skin([B0, B1, B2], PAINT), boxM(0.03, 0.015, zR - zc1 - 0.04, 0, D + 0.5, (zR + zc1) / 2, METAL, 0, Math.atan(0.18 / 1.45)));
    const bf = frustum([[0.44, zR], [-0.44, zR], [-0.6, zc1], [0.6, zc1]], D - 0.4, D + 0.52, [0, 0, 0, 0]).faces.map(f => ({ ...f, lab: typeof f.lab === 'number' ? ['f', 's', 'r', 's'][f.lab] : f.lab }));
    plates.push(convexPlate('bonnet', 'hull', bf, () => 3, () => 'Kap mesin', 'Kap mesin', {}));
    for (const s of [1, -1]) { // louvres, catches
      for (let i = 0; i < 11; i++) { const z = zR - 0.3 - i * 0.085, x = 0.38 + 0.22 * (zR - z) / 1.45 + 0.006; hullG.push(boxM(0.022, 0.26, 0.022, s * x, D + 0.12, z, DARK, s * 0.5)); }
      for (const z of [zR - 0.16, zc1 + 0.12]) hullG.push(boxM(0.03, 0.1, 0.04, s * (0.39 + 0.22 * (zR - z) / 1.45), D + 0.28, z, METAL)); }
    // radiator grille with its guard, badge, filler cap, bumper with tow hooks
    hullG.push(boxM(0.66, 0.68, 0.03, 0, D - 0.04, zR + 0.005, DARK)); for (let i = 0; i < 11; i++) hullG.push(boxM(0.022, 0.7, 0.035, (i - 5) * 0.063, D - 0.04, zR + 0.035, PAINT));
    for (const y of [-0.4, 0.32]) hullG.push(boxM(0.74, 0.045, 0.05, 0, D + y, zR + 0.03, PAINT)); hullG.push(cylY(0.05, 0.05, 0, D + 0.42, zR - 0.08, METAL, 14));
    const bm = r.bm, bW = 2 * w - 0.12 + bm.w, bY = yb + 0.14 + bm.y, bZ = zN + bm.z;
    if (bm.k === 'std') hullG.push(boxM(bW, bm.h, 0.05, 0, bY, bZ + 0.07, PAINT), boxM(bW, 0.025, 0.1, 0, bY + bm.h / 2, bZ + 0.045, PAINT), boxM(bW, 0.025, 0.1, 0, bY - bm.h / 2, bZ + 0.045, PAINT));
    else if (bm.k === 'slab') { hullG.push(boxM(bW, bm.h, 0.09, 0, bY, bZ + 0.05, PAINT)); for (const s of [1, -1]) for (const q of [0.12, 0.38, 0.8]) hullG.push(cylZ(0.022, 0.03, s * bW * 0.48 * (1 - q), bY + bm.h * 0.3, bZ + 0.1, METAL, 8), cylZ(0.022, 0.03, s * bW * 0.48 * (1 - q), bY - bm.h * 0.3, bZ + 0.1, METAL, 8)); }
    else if (bm.k === 'tube') { for (const q of [-1, 1]) hullG.push(cylX(0.04, bW, 0, bY + q * (bm.h / 2 - 0.02), bZ + 0.06, PAINT, 14)); for (const s of [1, -1]) for (const x of [bW / 2 - 0.04, 0.46]) hullG.push(boxM(0.05, bm.h, 0.05, s * x, bY, bZ + 0.06, PAINT)); }
    if (bm.k !== 'none' && (bm.z > 0.02 || Math.abs(bm.y) > 0.1)) for (const s of [1, -1]) hullG.push(boxM(0.08, 0.1, bm.z + 0.1, s * 0.46, yb + 0.14, zN + bm.z / 2, CHASSIS), boxM(0.08, Math.abs(bm.y) + 0.1, 0.06, s * 0.46, yb + 0.14 + bm.y / 2, bZ + 0.02, CHASSIS)); // it stands on arms from the frame
    if (bm.k !== 'none') mass.misc += 2 * Math.max(0, bW * bm.h * (bm.k === 'slab' ? 0.09 : 0.012) * 3.9 - 0.03);
    // the wing goes with a half-track's front wheel: moved, lifted over a big one, as wide as it stands
    const fz = FW ? FW.dz : 0, fup = FW ? Math.max(0, 2 * FW.r + 0.13 - (D - 0.04)) : 0, fxo = FW ? Math.max(w, FW.x + FW.w / 2) + 0.05 : w + 0.05;
    const wing = [[zR + 0.16, D - 0.42], [zR + 0.12, D - 0.22], [zR - 0.02, D - 0.05], [zR - 0.3, D + 0.045], [zR - 0.68, D + 0.06], [zR - 0.98, D - 0.0], [zR - 1.22, D - 0.18], [zR - 1.42, D - 0.42], [zR - 1.6, D - 0.56]].map(([z, y], i) => [z + (i < 7 || fz < 0 ? fz : 0), y + (i > 1 && i < 7 ? fup : 0)]);
    const fp = FW && !h.spon && (r.pl.k || 'edge') !== 'none' ? sidePlate(bp, runTop) : null, joined = !!fp && fp.board !== null; // the tracks' fender runs on as the running board: the wing comes down to it
    const lampStem = (x, y, z) => { let y0 = y - 0.23; if (joined) for (let i = 0; i + 1 < fp.wing.length; i++) { const a = fp.wing[i], b = fp.wing[i + 1]; if (a[0] <= z && b[0] > z) y0 = Math.min(y0, a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]) - 0.01); } return cylY(0.02, y - 0.07 - y0, x, (y - 0.07 + y0) / 2, z - 0.01, METAL, 8); };
    const rbF = FW ? Math.min(zc1 - 0.02, FW.z - FW.r - 0.1) : zc1 - 0.02, rbL = rbF - (zc0 + 0.06) - 0.08; // running board: ends behind the tyre
    for (const s of [1, -1]) {
      { const tz1 = bm.k === 'none' ? zN - 0.05 : bZ, ty = bm.k === 'none' ? yb + 0.14 : bY; hullG.push(boxM(0.07, 0.09, 0.2, s * 0.46, ty, tz1 + 0.16, METAL), cylX(0.05, 0.03, s * 0.46, ty, tz1 + 0.26, METAL, 12)); }
      if (bm.wg !== 'none' && !joined) { // (joined: drawn with the tracks' fender, in one piece)
      // wing: a curved sheet over the wheel running down to the running board, with a turned-down edge
      const cv = new THREE.CatmullRomCurve3(wing.map(([z, y]) => V(0, y, z)), false, 'centripetal'), N = 26, P = cv.getPoints(N), xi = 0.42, xo = fxo, pos = [], quad = (a, b, c, d) => { const t = s > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]; for (const q of t) pos.push(s * q[0], q[1], q[2]); };
      const ring = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], dz = b.z - a.z, dy = b.y - a.y, l = Math.hypot(dz, dy), ny = -dz / l, nz = dy / l, p = P[i], at = (x, d) => [x, p.y + ny * d, p.z + nz * d], x0 = p.z > zc1 ? xi : cw - 0.06; return [at(x0, 0), at(xo - 0.05, 0), at(xo, -0.035), at(xo, -0.1), at(xo - 0.025, -0.1), at(xo - 0.03, -0.045), at(xo - 0.06, -0.025), at(x0, -0.025)]; };
      let R0 = ring(0); { const c = R0; quad(c[0], c[7], c[6], c[1]); quad(c[1], c[6], c[5], c[2]); quad(c[2], c[5], c[4], c[3]); }
      for (let i = 1; i <= N; i++) { const R1 = ring(i); for (let k = 0; k < 8; k++) { const n = (k + 1) % 8; quad(R0[k], R0[n], R1[n], R1[k]); } R0 = R1; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); hullG.push(paint(g, PAINT)); }
      // headlamp on its bracket with a guard, side lamp
      const hx = s * (w - 0.24), hy = D + 0.2, hz = zR + 0.0;
      hullG.push(cylZ(0.105, 0.13, hx, hy, hz, PAINT, 20), cylZ(0.112, 0.025, hx, hy, hz + 0.07, METAL, 20), cylZ(0.095, 0.02, hx, hy, hz + 0.082, LAMP, 20), lampStem(hx, hy, hz));
      for (const q of [-0.07, 0, 0.07]) hullG.push(boxM(0.012, 0.25, 0.012, hx + q, hy, hz + 0.125, METAL)); for (const q of [-0.12, 0.12]) hullG.push(boxM(0.18, 0.012, 0.012, hx, hy + q, hz + 0.125, METAL), boxM(0.012, 0.012, 0.12, hx, hy + q, hz + 0.07, METAL));
      // running board, step, tool box or battery under the door
      const xo = w + 0.05, rbz = FW ? rbF - 0.08 - rbL / 2 : (zc1 + zc0) / 2 - 0.1, rl = FW ? rbL : zc1 - zc0 - 0.16; if (bm.wg === 'full' && rl > 0.15 && !joined) { hullG.push(boxM(xo - cw + 0.08, 0.03, rl, s * (xo + cw - 0.06) / 2, D - 0.565, rbz, PAINT)); for (let i = 0; i < 4; i++) hullG.push(boxM(0.02, 0.012, rl - 0.04, s * (cw + 0.02 + i * 0.05), D - 0.545, rbz, METAL)); }
    }
    // cab: lower body, upper body with the windows, a domed roof
    const lab4 = f => ({ ...f, lab: typeof f.lab === 'number' ? ['f', 's', 'r', 's'][f.lab] : f.lab }), pl4 = (a, z1, z0) => [[a, z1], [-a, z1], [-a, z0], [a, z0]];
    const low = frustum(pl4(cw, zc1, zc0), y0 - 0.42, y1, [0, 0, 0, 0]).faces.map(lab4), up = frustum(pl4(cw, zc1, zc0), y1, y2, [9, 4, 2, 4]).faces.map(lab4), tp = Math.tan(4 * D2R) * (y2 - y1), zt1 = zc1 - Math.tan(9 * D2R) * (y2 - y1);
    const roof = frustum(pl4(cw - tp + 0.03, zt1 + 0.05, zc0), y2, y2 + 0.075, [60, 62, 50, 62]).faces.map(lab4), th = l => ({ f: h.t.uf, s: h.t.side, r: h.t.rear, u: h.t.roof, d: 5 })[l];
    for (const [id, f] of [['cabin', low], ['cabinU', up]]) { plates.push(convexPlate(id, 'hull', f, th, l => 'Kabin truk ' + (TUR_NAMES[l] || '').toLowerCase(), 'Kabin truk', {})); for (const q of f) if (q.lab !== 'd') mass.armour += faceArea(q.pts) * 1.5 * AREAL; }
    hullG.push(solidGeo(roof, PAINT)); const wins = [];
    const ym = (y1 + y2) / 2 + 0.01, tilt = 9 * D2R, nf = V(0, Math.sin(tilt), Math.cos(tilt)), zw = zc1 - (ym - y1) * Math.tan(tilt);
    for (const s of [1, -1]) {
      wins.push({ p: V(s * 0.4, ym, zw), n: nf, w: 0.68, h: 0.34, f: 0.03 }); hullG.push(orientedBox(0.012, 0.3, 0.02, V(s * 0.36, ym + 0.02, zw + 0.035), V(s * 0.25, nf.y, nf.z).normalize(), DARK));
      // blast shutters: steel plates hinged over the windscreen, propped open
      const nv = V(0, 0.86, 0.5).normalize(); hullG.push(orientedBox(0.76, 0.34, 0.014, V(s * 0.4, y2 + 0.045, zt1 + 0.2), nv, PAINT), orientedBox(0.3, 0.025, 0.022, V(s * 0.4, y2 + 0.05, zt1 + 0.205), nv, DARK), boxM(0.03, 0.05, 0.05, s * 0.12, y2 + 0.07, zt1 + 0.05, METAL), boxM(0.03, 0.05, 0.05, s * 0.68, y2 + 0.07, zt1 + 0.05, METAL));
      hullG.push(orientedBox(0.012, 0.3, 0.012, V(s * 0.77, y2 - 0.07, zt1 + 0.17), V(0, 0.45, 0.9).normalize(), METAL));
      const xs = s * (cw - (ym - y1) * Math.tan(4 * D2R)), ns = V(s * Math.cos(4 * D2R), Math.sin(4 * D2R), 0), zd = (zc1 + zc0) / 2 + 0.06, dw = 0.78; Q.door = { x: cw, y: (y0 + y1) / 2 - 0.19, z: zd, h: 0.32 }; // (the middle of the door under its window: the number goes there)
      wins.push({ p: V(xs, ym, zd), n: ns, w: dw - 0.17, h: 0.32, f: 0.03 });
      for (const q of [-1, 1]) hullG.push(boxM(0.012, y1 - y0 + 0.36, 0.014, s * (cw + 0.002), (y0 + y1) / 2 - 0.18, zd + q * dw / 2, DARK)); hullG.push(boxM(0.012, 0.014, dw, s * (cw + 0.002), y0 - 0.36, zd, DARK), boxM(0.012, 0.025, dw + 0.16, s * (cw + 0.004), y1 - 0.02, zd, PAINT));
      hullG.push(boxM(0.035, 0.025, 0.13, s * (cw + 0.025), y1 - 0.12, zd - 0.26, METAL)); for (const y of [y1 - 0.12, y0 - 0.22]) hullG.push(boxM(0.03, 0.07, 0.05, s * (cw + 0.012), y, zd + dw / 2 + 0.03, METAL));
      hullG.push(cylY(0.012, 0.36, s * (cw + 0.13), ym, zc1 + 0.04, METAL, 6), boxM(0.14, 0.02, 0.02, s * (cw + 0.06), ym - 0.17, zc1 + 0.04, METAL), boxM(0.15, 0.2, 0.025, s * (cw + 0.14), ym + 0.08, zc1 + 0.04, PAINT), boxM(0.13, 0.18, 0.006, s * (cw + 0.14), ym + 0.08, zc1 + 0.024, GLASS));
    }
    wins.push({ p: V(0, ym, zc0), n: V(0, 0, -1), w: 0.54, h: 0.18, f: 0.03 }); // rear window
    Q.cab = buildCab(Q, { bodies: [low, up], wins, men: { driver: [0.44, D + 0.05, zc0 + 0.24], commander: [-0.44, D + 0.05, zc0 + 0.24] }, floor: D - 0.36, front: [zc1, y1], back: zc0, half: cw }); hullG.push(...Q.cab.out);
    // spare wheel and a jerrycan rack behind the cab
    hullG.push(cylZ(wheelR, 0.24, -0.34, D + wheelR + 0.06, zc0 - 0.2, RUBBER, 30), cylZ(wheelR * 0.63, 0.25, -0.34, D + wheelR + 0.06, zc0 - 0.2, PAINT, 22), cylZ(0.08, 0.28, -0.34, D + wheelR + 0.06, zc0 - 0.2, METAL, 12));
    for (const q of [0, 1]) hullG.push(boxM(0.17, 0.44, 0.33, 0.34 + q * 0.22, D + 0.28, zc0 - 0.23, CAN), boxM(0.12, 0.03, 0.2, 0.34 + q * 0.22, D + 0.52, zc0 - 0.23, METAL));
    // the bed: cross members, planks, a steel edge; mudguards over the bogie, flaps
    const b1 = zc0 - 0.04, b0 = -L / 2, bw = w + 0.02, np = 9; for (let i = 0; i < np; i++) hullG.push(boxM(2 * bw / np - 0.012, 0.035, b1 - b0, -bw + (i + 0.5) * 2 * bw / np, D + 0.045, (b0 + b1) / 2, i % 2 ? WOOD : WOOD.map(v => v * 0.86)));
    for (let z = b1 - 0.15; z > b0; z -= 0.56) hullG.push(boxM(2 * bw, 0.08, 0.07, 0, D - 0.01, z, CHASSIS));
    for (const s of [1, -1]) { hullG.push(boxM(0.035, 0.13, b1 - b0, s * (bw + 0.01), D + 0.01, (b0 + b1) / 2, PAINT)); for (let z = b1 - 0.4; z > b0; z -= 0.8) hullG.push(boxM(0.03, 0.09, 0.05, s * (bw + 0.03), D + 0.01, z, METAL)); }
    hullG.push(boxM(2 * bw + 0.05, 0.13, 0.035, 0, D + 0.01, b0 - 0.01, PAINT));
    const rz = stations.filter(q => !q.fr).map(q => q.z), r0 = Math.min(...rz), r1 = Math.max(...rz), hy = 0.52, hz = b0 - 0.1;
    for (const s of [1, -1]) { if (!fp) hullG.push(boxM(tw + 0.04, 0.4, 0.018, s * trackX, D - 0.32, r0 - wheelR - 0.08, RUBBER), boxM(tw + 0.04, 0.3, 0.018, s * trackX, D - 0.22, r1 + wheelR + 0.1, PAINT), boxM(0.05, 0.05, 0.34, s * trackX, D - 0.07, r0 - wheelR + 0.06, METAL));
      hullG.push(boxM(0.11, 0.09, 0.04, s * (bw - 0.12), D - 0.12, b0 - 0.02, RED), boxM(0.09, 0.09, 0.045, s * (bw - 0.24), D - 0.12, b0 - 0.02, AMBER)); }
    // between the axles: fuel tank with straps on the left, ammunition tools' chest and exhaust on the right
    const g1 = zc0 - 0.05, g0 = r1 + wheelR + 0.16, gm = (g0 + g1) / 2, gl = Math.max(0.3, g1 - g0);
    if (!fp) { // (a track fender has its own stowage boxes there)
    hullG.push(cylZ(0.25, gl, w - 0.24, D - 0.36, gm, PAINT, 24)); for (const q of [-0.32, 0.32]) hullG.push(cylZ(0.258, 0.045, w - 0.24, D - 0.36, gm + q * gl, METAL, 24)); hullG.push(cylX(0.045, 0.06, w + 0.0, D - 0.2, gm + gl * 0.2, DARK, 12));
    hullG.push(boxM(0.42, 0.42, gl, -(w - 0.22), D - 0.34, gm, PAINT), boxM(0.02, 0.4, 0.014, -(w - 0.005), D - 0.34, gm, DARK), boxM(0.03, 0.05, 0.09, -(w + 0.0), D - 0.24, gm + 0.12, METAL), boxM(0.03, 0.05, 0.09, -(w + 0.0), D - 0.24, gm - 0.12, METAL));
    }
    hullG.push(cylZ(0.085, 0.75, -0.5, yb - 0.02, zc1 - 0.4, RUST, 16)); outlets.push(pipeGeo([V(-0.5, yb - 0.02, zc1 - 0.78), V(-0.52, yb - 0.03, g0 + 0.3), V(-0.6, yb - 0.02, g0 + 0.1), V(-w + 0.06, yb - 0.02, g0 + 0.02)], 0.04, hullG));
    mv.exh = { p: [-0.5, yb, zc1 - 0.4], v: [0, 0], x: null, z: null };
    // tail: tow hook, the two screw jacks (folded up on the move, swung down on the ground for firing)
    hullG.push(boxM(0.26, 0.2, 0.05, 0, yb + 0.3, b0 - 0.02, METAL), cylX(0.055, 0.03, 0, yb + 0.28, b0 - 0.1, METAL, 14));
    const sp = [cylX(0.045, 1.5, 0, hy + 0.12, hz, METAL, 12)], py = hy + 0.12, len = 0.66;
    for (const s of [1, -1]) { sp.push(cylY(0.06, 0.4, s * 0.62, py + 0.2, hz, PAINT, 16), cylY(0.036, 0.3, s * 0.62, py + 0.5, hz, METAL, 12), cylY(0.13, 0.03, s * 0.62, py + len - 0.015, hz, METAL, 20), cylZ(0.02, 0.2, s * 0.62, py + 0.3, hz - 0.1, METAL, 8)); hullG.push(boxM(0.09, 0.26, 0.14, s * 0.62, py + 0.06, b0 - 0.0, METAL)); }
    spade = { g: sp, pivot: V(0, py * K, hz * K), len, y: py };
    mass.misc += 1.0;
  }
  // a lorry cab over the front axle (full width, armoured glass), bumper, steps, what stands behind the cab, and the
  // rear spade that is let down on the ground for firing
  function truckCab() {
    const w = Wu / 2, tk = truckKit({ ...Q, frustum }, { zfT, L, yb, yt, w, W, trackX, tw, R: wheelR, axles: stations.filter(q => q.kind === 'tyre').map(q => q.z), edge: z => { const q = stations.find(q => q.kind === 'tyre' && q.z === z); return q && q.dual ? q.x - q.w / 2 : trackX - tw / 2; }, AMBER }), { z1, z0, y0, y1, y2, low, up, cap, wins } = tk, D = topAt(z0); hullG.push(...tk.o);
    const th = l => ({ f: h.t.uf, s: h.t.side, r: h.t.rear, u: h.t.roof, d: 5 })[l];
    for (const [id, f] of [['cabin', low], ['cabinU', [...up.filter(q => q.lab !== 'u'), ...up.filter(q => q.lab === 'u')]]]) { plates.push(convexPlate(id, 'hull', f, th, l => 'Kabin truk ' + (TUR_NAMES[l] || '').toLowerCase(), 'Kabin truk', {})); for (const q of f) if (q.lab !== 'd') mass.armour += faceArea(q.pts) * th(q.lab) * AREAL; }
    Q.door = { x: w, y: (y0 + y1) / 2, z: z1 - 0.72, h: 0.32 };
    { const y = yt + 0.2, za = z1 - 0.84, zb = z1 - 1.72; Q.cab = buildCab(Q, { bodies: [low, up, cap], wins, men: { driver: [0.55, y, za], commander: [-0.55, y, za], gunner: [0.55, y, zb], loader: [-0.55, y, zb] }, floor: y0 + 0.02, front: [z1 - 0.13, y1], back: z0, half: w }); hullG.push(...Q.cab.out); }
    // behind the cab: spare wheel, exhaust stack with a guard, the ammunition lockers with their doors
    hullG.push(...[tyreWheel(r.D * 0.47, 0.34, 0, 0, 0, r)].flat().map(g => { g.rotateY(Math.PI / 2); g.translate(-0.42, D + r.D * 0.47 + 0.02, z0 - 0.26); return g; }), boxM(0.06, r.D * 0.7, 0.05, -0.42, D + r.D * 0.35, z0 - 0.06, METAL));
    hullG.push(tk.round('y', 0.3, 0.24, 0.5, 0.05, w - 0.62, D + 0.27, z0 - 0.22, PAINT), cylY(0.075, 0.95, w - 0.62, D + 0.95, z0 - 0.22, PAINT, 18), cylY(0.14, 0.17, w - 0.62, D + 1.48, z0 - 0.22, [0.05, 0.05, 0.05], 22), cylY(0.15, 0.03, w - 0.62, D + 1.58, z0 - 0.22, PAINT, 22)); // spare wheel; air filter with its cyclone
    const D0 = D; { const q = bp.off.exh || [0, 0], xm = w - 0.2, ez0 = z0 - 0.16, up = ez0 + q[1] < z0 - 0.4, ez = up ? clampR(ez0 + q[1], z0 - 1.3, z0 - 0.64) : ez0, qx = clampR(xm + q[0], -xm, xm), ex = up ? qx : qx < 0 ? -xm : xm, D = D0 + (up ? 0.78 : 0); // moved back it stands on the lockers
      mv.exh = { p: [ex, D + 1.3, ez], v: [ex - xm, ez - ez0], x: [-2 * xm, 0], z: [z0 - 1.3 - ez0, 0] }; // the stack: silencer, perforated guard, tail pipe turned outwards and back
      hullG.push(cylY(0.09, 0.86, ex, D + 0.5, ez, RUST, 18), cylY(0.097, 0.03, ex, D + 0.1, ez, HEAT, 18), cylY(0.097, 0.03, ex, D + 0.92, ez, HEAT, 18), boxM(0.05, 0.05, 0.16, ex, D + 0.75, ez + 0.1, METAL), boxM(0.05, 0.05, 0.16, ex, D + 0.25, ez + 0.1, METAL));
      for (let i = 0; i < 9; i++) { const a = -0.6 + i / 8 * 4.0, g = new THREE.BoxGeometry(0.03, 0.66, 0.006); g.rotateY(-a + Math.PI / 2); g.translate(ex + Math.cos(a) * 0.122, D + 0.5, ez - Math.sin(a) * 0.122); hullG.push(paint(g, METAL)); }
      for (const yy of [0.2, 0.5, 0.8]) { const g = new THREE.TorusGeometry(0.122, 0.007, 5, 20); g.rotateX(Math.PI / 2); g.translate(ex, D + yy, ez); hullG.push(paint(g, METAL)); }
      outlets.push(pipeGeo([V(ex, D + 0.9, ez), V(ex, D + 1.25, ez), V(ex, D + 1.5, ez - 0.02), V(ex + 0.05, D + 1.63, ez - 0.14)], 0.055, hullG)); }
    const lz1 = z0 - 0.5, lz0 = lz1 - 0.95, lh = 0.78; lockers = [lz0, lz1, D, lh];
    hullG.push(tk.round('x', lz1 - lz0, lh, 2 * w - 0.06, 0.035, 0, D + lh / 2, (lz0 + lz1) / 2, PAINT)); for (let i = -2; i <= 2; i++) hullG.push(boxM(0.04, 0.016, lz1 - lz0 - 0.12, i * 0.42, D + lh + 0.006, (lz0 + lz1) / 2, PAINT)); // (beads in its roof)
    for (const s of [1, -1]) for (const q of [-1, 1]) { const z = (lz0 + lz1) / 2 + q * (lz1 - lz0) / 4, X = s * (w - 0.03); hullG.push(tk.round('x', (lz1 - lz0) / 2 - 0.05, lh - 0.1, 0.02, 0.03, X, D + lh / 2, z, PAINT), boxM(0.014, 0.16, 0.04, X + s * 0.016, D + lh * 0.52, z - q * 0.14, METAL)); for (const y of [0.16, lh - 0.16]) hullG.push(cylY(0.014, 0.08, X + s * 0.014, D + y, z + q * 0.19, METAL, 8)); }
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * (2 * w - 0.2) / 4; hullG.push(tk.round('z', (2 * w - 0.2) / 4 - 0.05, lh - 0.1, 0.02, 0.03, x, D + lh / 2, lz0, PAINT), boxM(0.04, 0.16, 0.014, x + 0.18, D + lh * 0.52, lz0 - 0.016, METAL)); }
    const lf = frustum([[w - 0.03, lz1], [-w + 0.03, lz1], [-w + 0.03, lz0], [w - 0.03, lz0]], D, D + lh, [0, 0, 0, 0]).faces.map(f => ({ ...f, lab: typeof f.lab === 'number' ? ['f', 's', 'r', 's'][f.lab] : f.lab }));
    plates.push(convexPlate('locker', 'hull', lf, () => 6, () => 'Peti amunisi', 'Peti amunisi', {}));
    // under the bed, between the axles: fuel tank with straps, air bottles, tool lockers
    const fz = stations.filter(q => q.z > 0).map(q => q.z), bz2 = stations.filter(q => q.z <= 0).map(q => q.z), za = Math.max(...bz2, -L / 2) + wheelR + 0.25, zb = Math.min(...fz, L / 2) - wheelR - 0.5, lt = zb - za;
    hullG.push(...truckUnder(Q, tk, { w, yb, yt, L, za, zb, ...(q => q && q.dual ? { trackX: q.x, tw: q.w } : { trackX, tw })(stations.filter(q => q.kind === 'tyre').sort((a, b) => a.z - b.z)[0]), AMBER })); const zt0 = -L / 2;
    { const S = truckSpade(Q, tk, ramSet, K, yb + 0.3, zt0 - 0.16); hullG.push(...S.fix); spade = S.spade; }
    mass.misc += 1.6;
  }
  const Q = { boxM, cylX, cylY, cylZ, orientedBox, frustum, solidGeo, convexPlate, paint, PAINT, DARK, METAL, GLASS, LAMP, RED, CHASSIS, RUBBER, WOOD, CAN }; // for the shapes in spg.js
  let rec = null; // the crane and what else a recovery vehicle works with (recokit.js, moved by recovery.js)
  if (halfB) {
    const swp = (path, x0, x1, s) => { const e = 0.09, t = 0.012, rc = 0.05, O = [[x0, 0]], I = [[x0, -t]]; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; O.push([x1 - rc + Math.sin(a) * rc, -rc + Math.cos(a) * rc]); I.push([x1 - rc + Math.sin(a) * (rc - t), -rc + Math.cos(a) * (rc - t)]); } O.push([x1, -e]); I.push([x1 - t, -e]); const g = sheetSweep(path, O, I, s); g.userData.keep = true; return g; }; // (keep: the well for the steered wheel is not cut out of its mudguard)
    const wing = wingLine(bp, yb + 0.16).pts, H = (h.cab === 'sdkfz8' ? buflaBody : h.cab === 'sdkfz9' ? famoBody : halfBody)(Q, { tx: trackX + tw / 2 + 0.05, kind: h.cab, D: yt, yb, L, FW, wing, swp, t: h.t, plates }); hullG.push(...H.o); if (h.cab === 'sdkfz9') rec = famoKit(Q, { D: yt, yb, H }, recoOpt(bp.reco)); mass.armour += H.area * (h.t.side + h.t.uf) / 2 * 1.25 * AREAL;
    if (roadZ.length === 4) { const zc = (roadZ[1] + roadZ[2]) / 2, y = trackT + wheelR, y1 = Math.min(yt - 0.2, y + 0.52); for (const s of [1, -1]) hullG.push(boxM(trackX - W / 2 + tw * 0.2, 0.14, 0.26, s * (W / 2 + (trackX - W / 2 + tw * 0.2) / 2), y1 - 0.16, zc, PAINT), boxM(tw * 0.5, 0.12, Math.abs(roadZ[2] - roadZ[1]) + 0.3, s * trackX, y + 0.2, zc, PAINT)); } // the beam that joins the two pairs of wheels
    outlets.push(pipeGeo([V(-0.5, yb - 0.02, H.zw - 0.4), V(-0.5, yb - 0.03, H.zc + 0.6), V(-0.56, yb - 0.02, H.zc + 0.45), V(-0.78, yb - 0.02, H.zc + 0.4)], 0.036, hullG)); hullG.push(cylZ(0.085, 0.6, -0.5, yb - 0.03, H.zw - 0.3, RUST, 16)); mv.exh = { p: [-0.5, yb, H.zw - 0.3], v: [0, 0], x: null, z: null };
    mv.driver.x = mv.driver.z = null; mass.misc -= 0.3; mass.fuel = 0.2;
  } else if (wide) { const C = wideCab(Q, { yt, zF: zfT, hw: hw(yt) + tw * 0.75, W, nose: { hw: Math.min(W / 2, hw(yt)), y: yn, z: zN, yb, zb: zfB } }), th = l => ({ f: h.t.uf, fc: h.t.uf, s: h.t.side, r: h.t.rear, u: h.t.roof, d: 5 })[l]; hullG.push(...C.o); wideC = C; Q.cab = C.cab;
    plates.push(convexPlate('cabin', 'hull', C.faces, th, l => 'Kabin pengemudi ' + (TUR_NAMES[l] || '').toLowerCase(), 'Kabin pengemudi', {})); for (const f of C.faces) if (f.lab !== 'd') mass.armour += faceArea(f.pts) * th(f.lab) * AREAL; mv.driver.x = mv.driver.z = null; }
  else if (bonnet) bonnetLorry();
  else if (truck) {
    truckCab();
  } else if (strv) { mv.driver.x = mv.driver.z = null; // (he sits under the superstructure, beside the gun)
  } else if (kit) { // (its own front: hullKit)
  } else if (!cabin && dgl) { // hatch flush in the glacis, three periscopes ahead of it standing out of the plate
    const { x, z, p } = dgl, up = ad0 / 1000 + (ad0 ? 0.025 : 0), n = p.n, q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n);
    if (dgl.steep) hullG.push(orientedBox(0.52, 0.2, 0.07 + 2 * up, V(x, p.y, z), n, PAINT), orientedBox(0.42, 0.1, 0.085 + 2 * up, V(x, p.y, z), n, GLASS), orientedBox(0.54, 0.03, 0.13 + 2 * up, V(x, p.y + 0.12, z), n, METAL)); // a steep plate: a visor
    else {
      const lay = (g, d) => { g.applyQuaternion(q); g.translate(x + n.x * d, p.y + n.y * d, z + n.z * d); hullG.push(g); };
      lay(cylY(0.32, 0.05, 0, 0, 0, METAL, 22), up + 0.012); lay(cylY(0.29, 0.05, 0, 0, 0, PAINT, 22), up + 0.03); lay(boxM(0.2, 0.05, 0.08, 0, 0, -0.31, METAL), up + 0.03);
      for (let i = -1; i <= 1; i++) { const px = x + i * 0.27, pz = z + dgl.dp - Math.abs(i) * 0.09, o = glacisAt(px, pz + 0.07) || p, y = o.y + up / Math.max(0.3, o.n.y), ry = i * 0.4, fx = Math.sin(ry) * 0.075, fz = Math.cos(ry) * 0.075;
        hullG.push(boxM(0.25, 0.26, 0.14, px, y + 0.02, pz, PAINT, ry), boxM(0.27, 0.02, 0.18, px, y + 0.155, pz, METAL, ry), boxM(0.205, 0.095, 0.02, px + fx, y + 0.085, pz + fz, GLASS, ry)); } }
  } else if (!cabin) {
    hullG.push(cylY(0.32, 0.05, dx, topAt(dz) + 0.02, dz, METAL, 22), cylY(0.29, 0.05, dx, topAt(dz) + 0.05, dz, PAINT, 22), boxM(0.2, 0.05, 0.08, dx, topAt(dz) + 0.05, dz - 0.31, METAL));
    for (let i = 0; i < 3; i++) hullG.push(boxM(0.17, 0.09, 0.09, dx + (i - 1) * 0.2, topAt(dz) + 0.045, dz + 0.36 - Math.abs(i - 1) * 0.06, PAINT, (i - 1) * 0.35), boxM(0.13, 0.05, 0.02, dx + (i - 1) * 0.215, topAt(dz) + 0.055, dz + 0.405 - Math.abs(i - 1) * 0.06, GLASS, (i - 1) * 0.35));
  } else { // a raised armoured cab: sloped windscreen, side vision blocks, a roof hatch; a real plate for the shells
    const yb0 = Math.min(topAt(dz - cL / 2), topAt(dz), topAt(dz + cL / 2)) - 0.03, yc1 = Math.max(topAt(dz - cL / 2), topAt(dz), topAt(dz + cL / 2)) + cH, a = cW / 2, b = cL / 2, sf = 42, ss = 10, HH = yc1 - yb0;
    const cf = frustum([[a - 0.12, dz + b], [-a + 0.12, dz + b], [-a, dz + b - 0.14], [-a, dz - b], [a, dz - b], [a, dz + b - 0.14]].map(([q, z]) => [q + dx, z]), yb0, yc1, [Math.min(sf, Math.atan(cL * 0.45 / HH) / D2R), 26, ss, 14, ss, 26]).faces.map(f => ({ ...f, lab: typeof f.lab === 'number' ? ['f', 'fc', 's', 'r', 's', 'fc'][f.lab] : f.lab }));
    hullG.push(solidGeo(cf, PAINT));
    const cth = l => ({ f: Math.round(h.t.uf * 0.7), fc: Math.round(h.t.uf * 0.6), s: h.t.side, r: h.t.side, u: h.t.roof, d: 5 })[l];
    plates.push(convexPlate('cabin', 'hull', cf, cth, l => 'Kabin pengemudi ' + (TUR_NAMES[l] || '').toLowerCase(), 'Kabin pengemudi', { ceMul: h.mat === 'comp' ? 1.6 : 1 }));
    for (const f of cf) if (f.lab !== 'd') mass.armour += faceArea(f.pts) * cth(f.lab) * AREAL * matK(h.mat);
    for (const t of cf.filter(f => f.lab === 'f' || f.lab === 's')) { // framed bullet-proof windows lying in the plates
      const c = t.pts.reduce((q, p) => q.add(p), V(0, 0, 0)).divideScalar(t.pts.length), n = V(0, 0, 0).subVectors(t.pts[1], t.pts[0]).cross(V(0, 0, 0).subVectors(t.pts[2], t.pts[0])).normalize(); if (n.dot(c.clone().sub(V(dx, (yb0 + yc1) / 2, dz))) < 0) n.negate();
      c.y = Math.max(c.y, yc1 - 0.2); c.addScaledVector(n, -n.dot(c.clone().sub(t.pts[0])));
      const w = t.lab === 'f' ? 0.52 : 0.34; hullG.push(orientedBox(w + 0.08, 0.24, 0.04, c, n, PAINT), orientedBox(w, 0.16, 0.05, c, n, GLASS));
      if (t.lab === 'f') hullG.push(orientedBox(0.025, 0.2, 0.06, c, n, METAL)); }
    hullG.push(cylY(0.25, 0.04, dx, yc1 + 0.01, dz - 0.16, METAL, 20), cylY(0.225, 0.04, dx, yc1 + 0.03, dz - 0.16, PAINT, 20));
  }
  // deck grille over the engine (beside the driver when the engine is in front), exhausts, tool boxes
  const gw = h.engFront ? Math.min(0.95, W * 0.42) : Math.min(1.6, W * 0.8), gx = h.engFront ? W * 0.23 : 0;
  const gl = Math.min(1.5, Math.max(0.5, eL - 0.1)), gc = clampR((h.engFront ? zfT - 0.95 : zrT + 0.875) + engOff, zrT + gl / 2 + 0.05, zfT - gl / 2 - 0.05), gz0 = gc - gl / 2;
  if (!truck && !strv && !boat && !isMbt(kit)) {
  hullG.push(boxM(gw, 0.03, gl, gx, topAt(gc) + 0.015, gc, DARK));
  for (const q of [-1, 1]) hullG.push(boxM(0.05, 0.05, gl + 0.05, gx + q * gw / 2, topAt(gc) + 0.02, gc, PAINT), boxM(gw, 0.05, 0.05, gx, topAt(gc + q * gl / 2) + 0.02, gc + q * gl / 2, PAINT));
  for (let i = 0; i < 9; i++) { const zg = gz0 + gl * (i + 0.5) / 9; hullG.push(boxM(gw, 0.035, 0.05, gx, topAt(zg) + 0.03, zg, METAL, 0, 0.5)); }
  }
  mv.trans = { p: [0, topAt(trC) + 0.08, trC], v: [0, trC], x: null, z: [trLo, trHi], abs: true };
  mv.engine = { p: [gx, topAt(gc) + 0.08, gc], v: [0, engOff], x: null, z: [eA - e00, eB - e00] };
  const stack = h.engFront || engOff > 0.6; // away from the tail the exhausts come up through the deck
  const bq = bp.off.box || [0, 0], bxm = hw(yt) - 0.15, bx = clampR(bxm + bq[0], 0.3, bxm + 0.12), bz0 = (zrT + zfT) / 2 - 0.4, bz = clampR(bz0 + bq[1], zrT + 0.45, zfT - 0.45);
  mv.box = { p: [bx, topAt(bz) + 0.24, bz], v: [bx - bxm, bz - bz0], x: [0.3 - bxm, 0.12], z: [zrT + 0.45 - bz0, zfT - 0.45 - bz0] };
  // Exhausts: out through the tail plate, or along both hull sides when the engine is not in the tail. Both places are
  // points of one range (bp.off.exh = [outward, forward]). Everything stays below the roof, so turret and gun turn freely.
  let exhTop = null; // highest point of the exhausts and the roof over them, for the tests
  const wallAt = (y, z) => { let x = 0; for (const t of hullTris) { const [a, b, c] = [t.a, t.b, t.c], d = (b.y - c.y) * (a.z - c.z) + (c.z - b.z) * (a.y - c.y); if (Math.abs(d) < 1e-9) continue; // the hull's outer face at this height
    const u = ((b.y - c.y) * (z - c.z) + (c.z - b.z) * (y - c.y)) / d, v = ((c.y - a.y) * (z - c.z) + (a.z - c.z) * (y - c.y)) / d; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) x = Math.max(x, a.x * u + b.x * v + c.x * (1 - u - v)); } return x; };
  const tailAt = d => y => { let best = null; for (const t of hullTris) { const h1 = hitTris(V(0.02, y, d * 20), V(0, 0, -d), [t]); if (h1 !== null && (best === null || h1 < best)) best = h1; } return best === null ? d * L / 2 : d * (20 - best); }; // the hull's front (1) or tail (-1) plate at this height
  const pr = 0.045 + 0.02 * Math.min(1.5, E.kW / 700), eq = bp.off.exh || [0, 0];
  if (h.cab === 'bergepz4') { rec = bergKit(Q, packPlace(h.cab, h, trackX + tw / 2), recoOpt(bp.reco)); hullG.push(...rec.fix); }
  let PH = null, gun2 = null; if (pk) { PH = packHull(Q, h.cab, h, trackX + tw / 2, h.skirt > 0);
    for (const q of pk.bays || []) { const at = packPlace(h.cab, h, trackX + tw / 2), a = at(q[0], q[4], q[2]), b = at(q[1], q[5], q[3]); // a bay open to the sky in the hull's top: [x0, x1, z0, z1, y0, y1]
      for (let i = 0; i < hullG.length; i++) if (hullG[i].attributes.color) hullG[i] = Object.assign(cutPrism(hullG[i], [[1, 0, b[0]], [-1, 0, -a[0]], [0, 1, b[2]], [0, -1, -a[2]]], a[1], b[1]), { userData: hullG[i].userData }); }
    if (pk.gun2) { const q = packGun2(Q, h.cab, h, trackX + tw / 2), G = pk.gun2, one = L => ({ geos: [{ geo: toModel(merge(L)), mat, mi: 0 }] }); parts.g2T = one(q.T); parts.g2E = one(q.E); parts.g2B = one(q.B);
      gun2 = { gun: G.gun, L: G.L, name: G.name, lim: G.lim, elev: G.elev, ap: G.ap, he: G.he, reload: G.reload, yawAt: q.yawAt.multiplyScalar(K), elAt: q.elAt.multiplyScalar(K), muzzle: q.muzzle.multiplyScalar(K) };
      const e = gun2.elAt, z = gun2.muzzle.z; plates.push({ id: 'gun2', part: 'gun2', min: [e.x - 0.13 * K, e.y - 0.36 * K, e.z], max: [e.x + 0.13 * K, e.y + 0.36 * K, e.z + 0.36 * K], t: { f: 51, b: 51, s: 51, u: 51, d: 51 }, type: 'ext', module: 'gun2', zone: G.name }, { id: 'gun2b', part: 'gun2', min: [e.x - 0.06 * K, e.y - 0.06 * K, e.z + 0.36 * K], max: [e.x + 0.06 * K, e.y + 0.06 * K, z], t: { f: 20, b: 20, s: 20, u: 20, d: 20 }, type: 'ext', module: 'gun2', zone: G.name }); }
    hullG.push(...PH.geo); outlets.push(...PH.outlets); mv.exh = null; delete mv.exh; } // (everything it carries, traced: pack-*.js)
  else if (strv) { // one big bent pipe over the tail's right corner
    const x = -(hw(yt) - 0.13), z = zrT, y = yt + 0.14; outlets.push(pipeGeo([V(x, y, z + 1.0), V(x, y, z + 0.1), V(x, y - 0.02, z - 0.3), V(x, y - 0.14, z - 0.52), V(x, y - 0.4, z - 0.6)], 0.085, hullG)); hullG.push(cylZ(0.13, 0.7, x, y - 0.02, z + 0.75, PAINT, 18)); mv.exh = { p: [x, y, z], v: [0, 0], x: null, z: null };
  } else if (boat) { // through the deck behind the louvres, under the stern drums' line
    for (const s of [1, -1]) outlets.push(pipeGeo([V(s * 0.95, topAt(zR0 + 0.42) - 0.05, zR0 + 0.42), V(s * 0.95, topAt(zR0 + 0.42) + 0.05, zR0 + 0.36), V(s * 0.98, topAt(zR0 + 0.3) + 0.09, zR0 + 0.22)], 0.05, hullG)); mv.exh = { p: [0.95, topAt(zR0 + 0.4), zR0 + 0.3], v: [0, 0], x: null, z: null };
  } else if (isMbt(kit)) { // the T-62's and T-72's box over the left track, the Leopard's round grilles in the tail
    const F = !h.spon ? sidePlate(bp, runTop) : null, X = mbtExhaust(Q, kit, { fend: F && F.k !== 'none' ? { y: F.at + 0.01 } : null, zrT, zR0, yt, yb, W, E: Math.max(trackX + tw / 2, W / 2), tail: tailAt(-1), V3: V }); hullG.push(...X.geo); outlets.push(...X.outlets); mv.exh = { p: X.p, v: [0, 0], x: null, z: null };
  } else if (karl) { // two pipes through the rear face of the front deck's engine room
    for (const s of [1, -1]) outlets.push(pipeGeo([V(s * 0.8, yt - 0.1, zfT - 1.75), V(s * 0.8, yt + 0.22, zfT - 1.78), V(s * 0.84, yt + 0.32, zfT - 1.95)], 0.06, hullG)); mv.exh = { p: [0.8, yt, zfT - 1.8], v: [0, 0], x: null, z: null };
  } else if (!truck) {
    const len = Math.min(0.8, gl * 0.8), tailZ = zrT - 0.1, dk = stack || freeH, turb = E.type === 'turbine' && !dk, py = (yr + yt) / 2, tw0 = turb ? Math.min(1.5, W * 0.72) : 0;
    const tz9 = y => zR0 + (yt - y) * Math.tan(h.urA * D2R), zd0 = zrT + len / 2 + 0.28, zd1 = zfT - len / 2 - 0.1;
    const x0 = 0.45, z0 = dk ? clampR(gc, zd0, zd1) : tailZ, zw = z0 + eq[1], deck = freeH ? true : zw > tailZ + (dk ? 0.1 : 0.2);
    const zc = deck ? clampR(zw, zd0, zd1) : tailZ, xa = clampR(x0 + eq[0], 0.14, hw(py) - 0.17);
    // on the side: the drum hangs under the roof's edge, clear of tracks, tyres and fenders below it
    const zs = [-0.7, -0.35, 0, 0.35, 0.5].map(q => zc + q * len), roof = Math.min(...zs.map(topAt)), gear = runTop + 0.09, wl = y => Math.max(...zs.map(z => wallAt(y, z))) || hw(yt);
    let rs = 0.095 + pr * 0.4, ye = roof - rs - 0.09; const over = trackX + tw / 2 + 0.06 > wl(ye); if (over) { rs = clampR((roof - 0.07 - gear) / 2.2, 0.06, rs); ye = Math.max(roof - rs - 0.09, Math.min(gear + rs, roof - rs - 0.045)); }
    const xw = wl(ye), xs0 = Math.max(xw, wl(ye + rs), wl(ye - rs)) + rs + 0.03;
    exhTop = { deck, top: deck ? ye + rs + 0.045 : py + pr + clampR(yt - pr - 0.05 - py, 0.02, 0.19), roof: deck ? roof : yt, r: rs, y: ye, x: xs0, xw, box: { y: ye, z: zc - 0.12, w: len + 0.4, h: 2 * rs + 0.12 } };
    mv.exh = { p: [deck ? xs0 : xa, deck ? ye : py, deck ? zc : tz9(py) - 0.15], v: [xa - x0, zc - z0], x: turb || deck ? null : [0.14 - x0, hw(py) - 0.17 - x0], z: [(freeH ? zd0 : tailZ) - z0, zd1 - z0] };
    if (turb && !deck) { // a gas turbine blows through a wide louvred duct in the tail
      const w = tw0, hh = Math.min(0.42, (yt - yr) * 1.1 + 0.16), y = yt - hh / 2 - 0.1, z = tz9(y) - 0.03;
      hullG.push(boxM(w + 0.1, hh + 0.1, 0.1, 0, y, z + 0.02, PAINT), boxM(w, hh, 0.03, 0, y, z - 0.03, SOOT));
      for (let i = 0; i < 7; i++) hullG.push(boxM(w - 0.02, 0.012, 0.075, 0, y - hh / 2 + hh * (i + 0.5) / 7, z - 0.055, HEAT, 0, -0.6));
      for (const q of [-0.5, -0.17, 0.17, 0.5]) hullG.push(boxM(0.022, hh, 0.08, q * (w - 0.02), y, z - 0.06, METAL));
      for (const q of [-0.3, 0, 0.3]) outlets.push({ p: V(q * w, y, z - 0.14), d: V(0, 0.12, -1).normalize(), r: 0.16 });
      mv.exh.p = [0, y, z - 0.14]; }
    else for (const s of [1, -1]) {
      if (deck) { // a silencer under its heat shield on two brackets, the pipe turned back and outwards
        const xs = s * xs0, y = ye, zb = zc - len / 2;
        silencer(rs, len, xs, y, zc, s, hullG); for (const q of [-0.3, 0.3]) { const x1 = wallAt(y, zc + q * len) || xw, bl = xs0 - x1 + 0.04; hullG.push(boxM(bl, 0.05, 0.05, s * (x1 - 0.02 + bl / 2), y, zc + q * len, METAL)); }
        hullG.push(cylX(pr * 1.15, 0.05 + xs0 - xw, s * ((xs0 + xw) / 2 - 0.02), y, zc + len * 0.42, HEAT, 14), cylX(pr * 1.7, 0.025, s * (xw + 0.008), y, zc + len * 0.42, METAL, 14)); // where it leaves the engine bay
        outlets.push(pipeGeo([V(xs, y, zb + 0.02), V(xs, y, zb - 0.08), V(xs + s * 0.015, y + 0.005, zb - 0.17), V(xs + s * 0.06, y + 0.015, zb - 0.27)], pr, hullG)); }
      else { // flange with bolts, armoured cowl, pipe bent outwards and up
        const px = s * xa, z = tz9(py) - 0.06, rise = clampR(yt - pr - 0.05 - py, 0.02, 0.19); hullG.push(boxM(0.3, 0.3, 0.035, px, py, z, PAINT), cylZ(pr * 1.7, 0.06, px, py, z - 0.03, HEAT, 18));
        for (const a of [-1, 1]) for (const b of [-1, 1]) hullG.push(cylZ(0.014, 0.03, px + a * 0.12, py + b * 0.12, z - 0.02, METAL, 6));
        outlets.push(pipeGeo([V(px, py, z), V(px, py, z - 0.12), V(px + s * 0.02, py + rise * 0.2, z - 0.22), V(px + s * 0.03, py + rise, z - 0.27 - (0.19 - rise) * 0.5)], pr, hullG));
        const cw = new THREE.CylinderGeometry(pr + 0.05, pr + 0.05, 0.2, 14, 1, false, Math.PI * 0.5, Math.PI); cw.translate(px + s * 0.02, py, z - 0.2); hullG.push(paint(cw, PAINT)); }
    }
  }
  if (halfB) delete mv.box; else if (truck) for (const s of [1, -1]) {
    hullG.push(boxM(0.25, 0.22, 0.9, s * bx, topAt(bz) + 0.11, bz, PAINT), boxM(0.26, 0.02, 0.91, s * bx, topAt(bz) + 0.2, bz, METAL));
  }
  // fenders over the tracks when there are no sponsons; mud flaps; wheel arches for wheels
  if (drive !== 'wheel' && !halfB && !h.spon && (r.pl.k || 'edge') !== 'none') {
    const pl = sidePlate(bp, runTop), pw = Math.max(0.12, tw + 0.06 + pl.w), xi = trackX - tw / 2 - 0.03, xo = xi + pw, dy = Math.min(0, Math.max(runTop + 0.04, yt - 0.06) - pl.at), y = pl.at + dy, th = Math.max(0.007, pl.t / 1000), plain = pl.k === 'flat';
    const ed = pl.w < -0.02 ? 0.03 : plain ? 0.035 : pl.ed, rc = plain ? 0.012 : Math.min(0.055, ed, pw * 0.3), ri = Math.max(0.002, rc - th), O = [[xi + th, 0.045], [xi + th, 0]], I = [[xi, 0.045], [xi, -th]], na = plain ? 2 : 5; let area = 0;
    for (let i = 0; i <= na; i++) { const a = i / na * Math.PI / 2; O.push([xo - rc + Math.sin(a) * rc, -rc + Math.cos(a) * rc]); I.push([xo - rc + Math.sin(a) * ri, -rc + Math.cos(a) * ri]); }
    O.push([xo, -Math.max(ed, rc + 0.002)]); I.push([xo - th, -Math.max(ed, rc + 0.002)]); if (!plain) { O.push([xo - 0.014, -ed - 0.012]); I.push([xo - 0.018, -ed - 0.004]); } // the edge's hem is folded in
    const bolt = (x, yy, z) => cylY(0.011, 0.01, x, yy, z, METAL, 6), bedB = bonnet ? yt - 0.09 : 99, bxH = Math.min(0.27, bedB - y - 0.02);
    for (const path of pl.paths) { const wx = FW ? Math.max(trackX + tw / 2, FW.x + FW.w / 2) + 0.05 - xo : 0, P = path.map(([z, v, k = 0]) => { const c = Math.min(1, Math.max(0, (z - (L / 2 - 1.7)) / 0.14)); return [z, v + dy, k ? (0.42 - xi) * c : 0, wx * k, k ? 0.1 + (1 - k) * 0.3 : 9]; }); /* (ahead of the cab the wing reaches in to the bonnet) */
      for (let i = 0; i + 1 < P.length; i++) area += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) * (pw + ed);
      for (const s of [1, -1]) hullG.push(sheetSweep(P, O, I, s)); }
    const strips = (za, zb, yy) => { const n = Math.max(2, Math.min(4, Math.round(pw / 0.1))), l = zb - za; if (l < 0.12) return; for (const s of [1, -1]) for (let i = 0; i < n; i++) hullG.push(boxM(0.022, 0.012, l, s * (xi + 0.05 + (pw - 0.12) * (i + 0.5) / n), yy + 0.006, (za + zb) / 2, METAL)); }; // anti-slip strips
    for (const [z0, z1] of pl.parts) { const l = z1 - z0, m = Math.max(1, Math.round(l / 1.25)), xm = (xi + xo - rc) / 2 + 0.01, wd = xo - rc - xi - 0.05;
      for (const s of [1, -1]) {
        for (let i = 0; i <= m; i++) { const z = z0 + 0.03 + (l - 0.06) * i / m; // lap joints with bolts, and a gusset to the hull side at each
          hullG.push(boxM(wd + 0.02, 0.006, 0.06, s * xm, y + 0.003, z, PAINT)); for (const q of [0.15, 0.5, 0.85]) hullG.push(bolt(s * (xi + 0.03 + wd * q), y + 0.009, z));
          const gw = Math.min(0.2, pw * 0.55), gh = Math.min(0.15, Math.max(0.06, bedB - y - 0.04)), sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(gw, 0), new THREE.Vector2(gw, 0.012), new THREE.Vector2(0.03, gh), new THREE.Vector2(0, gh)]), gg = new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: false });
          if (s < 0) { gg.rotateY(Math.PI); gg.translate(0, 0, 0.01); } gg.translate(s * (xi + 0.004), y + 0.004, z - 0.005); gg.deleteAttribute('uv'); hullG.push(paint(gg, PAINT)); }
        if (pl.k === 'edge') { const nb = Math.round(l / 0.3); for (let i = 0; i < nb; i++) { const g = new THREE.CylinderGeometry(0.016, 0.016, wd * 0.82, 8, 1); g.rotateZ(Math.PI / 2); g.scale(1, 0.55, 1); g.translate(s * xm, y, z0 + l * (i + 0.5) / nb); hullG.push(paint(g, PAINT)); } } } // pressed stiffening beads
      if (pl.k === 'step') strips(z0 + 0.08, z1 - 0.08, y); }
    if (pl.board !== null) { const P = pl.ends.find(e => e.dir > 0).pts, a = P[P.length - 2][0]; strips(a + 0.04, P[P.length - 1][0] - 0.05, pl.board + dy); }
    for (const e of pl.ends) if (e.dir < 0) { const [ze, ye] = e.pts[e.pts.length - 1], fh = Math.min(0.24, ye + dy - 0.28); if (fh > 0.06) for (const s of [1, -1]) hullG.push(boxM(pw - 0.05, fh, 0.014, s * ((xi + xo) / 2 - 0.005), ye + dy - fh / 2 + 0.01, ze + 0.012, RUBBER), boxM(pw - 0.05, 0.035, 0.022, s * ((xi + xo) / 2 - 0.005), ye + dy - 0.01, ze + 0.012, METAL)); } // mud flaps
    if (pl.bx && bxH > 0.1) { const [z0, z1] = pl.parts[0], a = z0 + 0.1, b = Math.min(z1 - 0.1, bonnet ? L / 2 - 2.95 : 99), n = Math.min(pl.bx, Math.floor((b - a) / 0.5)), step = (b - a) / Math.max(1, n), bl = Math.min(0.95, step - 0.12), bw = Math.min(pw - 0.05, 0.42), x = xo - rc - 0.01 - bw / 2; // stowage boxes with lid, hinges, hasps
      for (let i = 0; i < n; i++) { const z = a + step * (i + 0.5); mass.misc += 0.03; for (const s of [1, -1]) {
        hullG.push(boxM(bw, bxH - 0.02, bl, s * x, y + bxH / 2, z, PAINT), boxM(bw + 0.02, 0.05, bl + 0.02, s * x, y + bxH - 0.02, z, PAINT), boxM(0.006, 0.006, bl, s * (x + bw / 2 + 0.002), y + bxH - 0.05, z, DARK));
        for (const q of [-0.3, 0.3]) hullG.push(boxM(0.014, 0.085, 0.035, s * (x + bw / 2 + 0.01), y + bxH - 0.065, z + q * bl, METAL), boxM(0.022, 0.02, 0.05, s * (x + bw / 2 + 0.012), y + bxH - 0.1, z + q * bl, METAL));
        hullG.push(boxM(0.02, 0.014, 0.12, s * (x + bw / 2 + 0.022), y + bxH * 0.42, z, METAL)); for (const q of [-0.06, 0.06]) hullG.push(boxM(0.02, 0.014, 0.012, s * (x + bw / 2 + 0.012), y + bxH * 0.42, z + q, METAL)); } } }
    mass.misc += Math.max(0, 2 * area * (pl.t - 4) / 1000 * 7.85);
  }
  const tyres = stations.filter(q => q.kind === 'tyre');
  // a tyre stops short of its fender, or without one of the hull over it (3 cm: tread blocks and a gap)
  const wingUp = halfB ? Math.max(...wingLine(bp, yb + 0.16).pts.map(p => p[1])) - 0.045 : 99; // (under the mudguard of a half-track)
  for (const st of tyres) st.bump = Math.max(0.05, Math.min(SU.bump, wingUp - st.y - st.r, r.fender !== 'none' ? FC - 0.03 : bonnet ? 0.13 : pk && pk.bump ? pk.bump : h.spon && !freeH ? ys - st.y - st.r - 0.03 : SU.bump));
  // steered wheels turn into the hull side: a well is cut there, as deep as the tyre reaches at full lock, and lined with plate
  const wells = []; for (const st of tyres) { const a = Math.abs(st.steer || 0) * 0.6; if (!a) continue; const xw = (st.x || trackX) - st.r * Math.sin(a) - (st.w || tw) / 2 * Math.cos(a) - 0.045;
    wells.push({ xw: Math.max(0.2, xw), xo: W / 2 + 0.03, z0: st.z - st.r - 0.04, z1: st.z + st.r + 0.04, yt: Math.min(h.spon && !freeH ? ys : 99, st.y + st.r + 0.02 > yt - 0.1 ? st.y + st.r + 0.05 : Math.min(yt - 0.1, st.y + st.r + st.bump + 0.025)), st: [st] });
    if (pk && r.az) { const P = pk.surf.at(st.z), w = wells[wells.length - 1]; if (P && P[2][0] - P[1][0] > 0.1) w.yt = Math.min(w.yt, Math.max(P[1][1] - 0.01, st.y + st.r + 0.02)); if (pk.wellY) w.yt = Math.min(w.yt, pk.wellY); } } // (a sponson over the wheels stays whole)
  wells.sort((a, b) => a.z0 - b.z0); for (let i = 0; i + 1 < wells.length;) { const a = wells[i], b = wells[i + 1]; if (b.z0 - a.z1 < 0.08) { a.z1 = Math.max(a.z1, b.z1); a.xw = Math.min(a.xw, b.xw); a.yt = Math.max(a.yt, b.yt); a.st.push(...b.st); wells.splice(i + 1, 1); } else i++; }
  for (const w of wells) { const zs = [w.z0, (w.z0 + w.z1) / 2, w.z1]; w.xo = Math.max(w.xo, freeH ? Math.max(...zs.map(z => wallAt(w.yt - 0.05, z))) + 0.03 : 0); if (w.xw > w.xo - 0.05) continue; w.cut = true;
    hullG.splice(0, hullG.length, ...cutWell(hullG, w));
    const span = (x, z) => { let lo = 1e9, hi = -1e9; for (const t of hullTris) { const [a, b, c] = [t.a, t.b, t.c], d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(d) < 1e-9) continue;
      const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue; const y = a.y * u + b.y * v + c.y * (1 - u - v); lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi > lo ? [lo, Math.min(hi, w.yt)] : null; };
    const pos = [], quad = (a, b, c, d, n) => { const f = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).dot(n) || new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, a)).dot(n); pos.push(...(f > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c])); };
    const nz = 20, ny = 10, Z = Array.from({ length: nz + 1 }, (_, i) => w.z0 + (w.z1 - w.z0) * i / nz), wx = (y, z) => Math.min(w.xo, wallAt(y, z)); w.depth = 0;
    for (const s of [1, -1]) {
      for (let i = 0; i < nz; i++) { const za = Z[i], zb = Z[i + 1], p = span(w.xw, za), q = span(w.xw, zb); if (!p || !q) continue;
        if (p[1] > p[0] || q[1] > q[0]) quad(V(s * w.xw, p[0], za), V(s * w.xw, Math.max(p[0], p[1]), za), V(s * w.xw, Math.max(q[0], q[1]), zb), V(s * w.xw, q[0], zb), V(s, 0, 0));
        const xa = wx(w.yt - 0.002, za), xb = wx(w.yt - 0.002, zb); if (p[1] > w.yt - 0.01 && q[1] > w.yt - 0.01 && xa > w.xw && xb > w.xw) quad(V(s * w.xw, w.yt, za), V(s * xa, w.yt, za), V(s * xb, w.yt, zb), V(s * w.xw, w.yt, zb), V(0, -1, 0)); }
      for (const [z, n] of [[w.z0, 1], [w.z1, -1]]) { const zi = z - n * 0.001, ps = [w.xw, w.xo - 0.031].map(x => span(x, zi)).filter(Boolean); if (!ps.length) continue; const y0 = Math.min(...ps.map(q => q[0])), y1 = Math.max(...ps.map(q => q[1])); if (y1 - y0 < 0.01) continue;
        for (let j = 0; j < ny; j++) { const ya = y0 + (y1 - y0) * j / ny, yb1 = y0 + (y1 - y0) * (j + 1) / ny, xa = wx(ya + 0.001, zi), xb = wx(yb1 - 0.001, zi); if (xa <= w.xw && xb <= w.xw) continue;
          quad(V(s * w.xw, ya, z), V(s * Math.max(w.xw, xa), ya, z), V(s * Math.max(w.xw, xb), yb1, z), V(s * w.xw, yb1, z), V(0, 0, n)); } }
      for (const st of w.st) { const X = st.x || trackX; hullG.push(cylX(0.055, X - w.xw + 0.03, s * (X + w.xw - 0.03) / 2, st.y, st.z, METAL, 12), cylY(0.05, st.r * 0.75, s * (X - 0.02), st.y, st.z, METAL, 10)); } // drive shaft and steering knuckle
    }
    if (pos.length) hullG.push(paint(new THREE.BufferGeometry().setFromPoints(pos), PAINT.map(v => v * 0.7))); }
  if (drive === 'wheel' && r.kit !== 'none') { // the hull side between the wheels
    const Z = tyres.slice().sort((a, b) => b.z - a.z), Rr = wheelR + FC + 0.012, top = r.D + FC, y1 = h.spon && !freeH ? ys + 0.01 : top + 0.022;
    for (let i = 0; i + 1 < Z.length; i++) { const near = Z[i].z - Z[i + 1].z, Rb = wheelR + 0.06, hl = Math.min(Rb * 0.95, near / 2 - 0.01), e0f = hl * 0.65, dyf = Math.min(wheelR * 0.5, (hl - e0f) * 1.3);
      const round = y => y > wheelR + Rr * 0.985 ? Rr * 0.17 : y < wheelR ? Rr : Math.sqrt(Rr * Rr - (y - wheelR) * (y - wheelR));
      const off = r.fender === 'box' ? y => Math.max(y > top - dyf ? e0f + (hl - e0f) * Math.min(1, (top - y) / dyf) : hl, y > top - dyf ? 0 : 0) + 0.015 : round;
      const y0 = r.fender === 'box' ? Math.max(wheelR, top - dyf - 0.25) : wheelR * 0.9;
      for (const s of [1, -1]) hullG.push(...sideBay(Z[i + 1].z, Z[i].z, off, y0, y1, Math.max(0.1, W / 2 - 0.06), trackX + tw / 2 + 0.03, s, (i + (s > 0 ? 0 : 1)) % 3, r.kit === 'full')); }
    // the corners: nose and tail. The hull's end is read from its real plates, so it also follows a free shape
    const slice = (dir, x) => y => { let e = null; for (const t of hullTris) { const P = []; for (const [a, b] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) if ((a.y - y) * (b.y - y) < 0) { const u = (y - a.y) / (b.y - a.y); P.push([a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u]); }
      if (P.length < 2 || (P[0][0] - x) * (P[1][0] - x) > 0 || Math.abs(P[1][0] - P[0][0]) < 1e-6) continue; const z = P[0][1] + (P[1][1] - P[0][1]) * (x - P[0][0]) / (P[1][0] - P[0][0]); if (e === null || (z - e) * dir > 0) e = z; } return e; };
    if (Z.length) for (const dir of [1, -1]) { const st = dir > 0 ? Z[0] : Z[Z.length - 1], near = Z.length > 1 ? Math.abs(st.z - (dir > 0 ? Z[1] : Z[Z.length - 2]).z) : 9, hl = Math.min((wheelR + 0.06) * 0.95, near / 2 - 0.01), e0f = hl * 0.65, dyf = Math.min(wheelR * 0.5, (hl - e0f) * 1.3);
      const off = r.fender === 'box' ? y => y > top - dyf ? e0f + (hl - e0f) * Math.min(1, (top - y) / dyf) + 0.015 : Rr : y => y > wheelR + Rr * 0.985 ? Rr * 0.17 : y < wheelR ? Rr : Math.sqrt(Rr * Rr - (y - wheelR) * (y - wheelR));
      const xi = Math.max(0.1, W / 2 - 0.06), ey = slice(dir, xi * 0.999);
      for (const s of [1, -1]) hullG.push(...sideEnd(st.z, dir, off, ey, Math.max(yb + 0.013, wheelR * 0.6), y1 - 0.0123, xi, trackX + tw / 2 + 0.03, s, r.kit === 'full')); }
  }
  if (drive !== 'track') for (const st of tyres) for (const s of [1, -1]) {
    const X = st.x || trackX, tw = st.w ? Math.max(st.w, r.tw) : r.tw, x = s * X, out = drive === 'wheel' ? r.side || 0 : Math.max(0, FW.dx); // wheels pushed out: an axle / suspension arm from the hull to the hub, a fender arm
    if (out > 0.03) hullG.push(cylX(0.07, out + 0.06, s * (W / 2 + 0.02 + (out + 0.06) / 2), st.y, st.z, METAL, 10));
    if (st.dual && !st.dual.inn && r.fender === 'none' && !bonnet) hullG.push(archFender(st.r + FC * 0.6 + 0.03, st.dual.t + 0.12, 1.15, s * (X + st.w / 2 - st.dual.t / 2), st.y, st.z, s)); // (the flared wing of a pick-up on twin tyres)
    if (r.fender === 'round') {
      // an arch concentric with the wheel; between close axles it stops where it meets the next one
      const Rf = st.r + FC, near = Math.min(9, ...tyres.filter(q => q !== st).map(q => Math.abs(q.z - st.z))), am = Math.min(1.5, Math.asin(Math.min(1, Math.max(0.3, (near / 2 - 0.015) / Rf))));
      hullG.push(archFender(Rf, tw + 0.1, am, x, st.y, st.z, s));
      const inner = X - tw / 2 - 0.05, wall = Math.min(W / 2, inner), bl = inner - wall + 0.06; // two brackets to the hull side
      for (const q of [-0.55, 0.55]) hullG.push(boxM(bl, 0.05, 0.05, s * (wall + bl / 2 - 0.03), st.y + Math.cos(q * am) * (Rf + 0.02), st.z + Math.sin(q * am) * (Rf + 0.02), METAL, 0, q * am));
    } else if (r.fender === 'box') {
      const R = st.r + 0.06, near = Math.min(9, ...tyres.filter(q => q !== st).map(q => Math.abs(q.z - st.z))), hl = Math.min(R * 0.95, near / 2 - 0.01), top = st.y + st.r + FC; // flat top clear of the tyre, sloped ends
      hullG.push(boxM(tw + 0.1, 0.03, hl * 1.3, x, top + 0.015, st.z, PAINT), boxM(0.025, 0.07, hl * 1.3, x + s * (tw / 2 + 0.05), top - 0.005, st.z, PAINT));
      const e0f = hl * 0.65, dzf = hl - e0f, dyf = Math.min(st.r * 0.5, dzf * 1.3), sl = Math.hypot(dzf, dyf);
      for (const q of [1, -1]) hullG.push(boxM(tw + 0.1, 0.03, sl + 0.02, x, top + 0.01 - dyf / 2, st.z + q * (e0f + dzf / 2), PAINT, 0, q * Math.atan2(dyf, dzf)));
      const inner = X - tw / 2 - 0.05, wall = Math.min(W / 2, inner), bl = inner - wall + 0.06;
      for (const q of [-1, 1]) hullG.push(boxM(bl, 0.05, 0.05, s * (wall + bl / 2 - 0.03), top, st.z + q * hl * 0.4, METAL));
    }
  }
  // side skirts (spaced armour over the upper run)
  if (pk && h.skirt > 0) { for (const s of [1, -1]) PH.boxes.forEach((b, i) => { plates.push({ id: 'skirt' + (s > 0 ? 'L' : 'R') + (i || ''), part: 'hull', min: [(s * b.x - 0.03) * K, b.y0 * K, b.z0 * K], max: [(s * b.x + 0.03) * K, b.y1 * K, b.z1 * K], t: { f: h.skirt, b: h.skirt, s: h.skirt, u: h.skirt, d: h.skirt }, type: 'spaced', zone: 'Rok samping' }); mass.armour += (b.y1 - b.y0) * (b.z1 - b.z0) * h.skirt * AREAL; }); }
  else if (h.skirt > 0 && drive !== 'wheel') for (const s of [1, -1]) {
    const x = s * (trackX + tw / 2 + 0.05), y0 = runTop * (h.cab === 'leo2' ? 0.68 : 0.42), y1 = Math.min(ys + 0.02, runTop + 0.05), z0 = r.tl > 0 || r.tz ? stations[0].z - stations[0].rr * 0.3 : -L * 0.46;
    const zz1 = (r.tl > 0 || r.tz) && drive === 'track' ? stations[stations.length - 1].z + stations[stations.length - 1].rr * 0.3 : drive === 'half' ? roadZ[roadZ.length - 1] + wheelR + 0.4 : L * 0.46;
    const kit = skirtKit(Q, { s, x, y0, y1, z0, z1: zz1, th: h.skirt, wall: wallAt(y1 + 0.03, (z0 + zz1) / 2) || Math.abs(x) - 0.05 }); if (h.cab !== 't72' && h.cab !== 'leo2') hullG.push(...kit.geo); // (those two: mbt.js draws their own)
    kit.boxes.forEach(([a, b, c, e], i) => plates.push({ id: 'skirt' + (s > 0 ? 'L' : 'R') + ['', 'r', 'f'][i], part: 'hull', min: [(x - 0.03) * K, a * K, c * K], max: [(x + 0.03) * K, b * K, e * K], t: { f: h.skirt, b: h.skirt, s: h.skirt, u: h.skirt, d: h.skirt }, type: 'spaced', zone: 'Rok samping' }));
    mass.armour += (y1 - y0) * (zz1 - z0) * h.skirt * AREAL * 0.8;
  }
  if (m1H) { // everything drawn for the hull so far gives way to the real one (the return rollers stay)
    if (hasStock()) { hullG.length = hull0; hullG.push(...hullSkin(m1H, { road: roadZ, y: trackT + wheelR, D: r.D, W }, h.skirt > 0)); }
    outlets.length = 0; for (const [x, y, z] of EXHAUST) outlets.push({ p: V(m1H.x(x)[0], m1H.y(y)[0], m1H.z(z)[0]), d: V(0, 0.15, -1).normalize(), r: 0.16 });
    mass.misc += 0.45 * h.L * W * h.H; exhTop = null; delete mv.exh; delete mv.box; } // (bulkheads, engine bay, side boxes)
  // ---------------- turret / casemate
  const g = gunOf(bp.gun.id), d = { ...bp.gun, gun: bp.gun.id }, gs = gunStats(d), cal = gs.cal / 1000;
  const casemate = isCas(tu.type);
  const tur0 = turG.length, freeT = m1T ? turretSecs(m1T) : oT ? ownSecs(tu) : tu.free && tu.free.sec && tu.free.sec.length >= 2 ? tu.free : null;
  if (freeT) { // the free turret's size, for the parts of the build that work from it (gun, crew, equipment)
    const sc = freeT.sec; tu.W = Math.max(0.6, 2 * Math.max(...sc.map(q => Math.max(...q.p.map(v => v[0]))))); tu.Lf = Math.max(0.3, Math.max(...sc.map(q => q.z))); tu.Lr = Math.max(0.3, -Math.min(...sc.map(q => q.z))); tu.H = Math.max(0.3, Math.max(...sc.map(q => q.p[2][1])));
  }
  const ty0f = z => freeH ? topAt(z) : yt;
  const tuF = freeT ? Math.max(...freeT.sec.map(q => q.z)) : tu.Lf; // how far the body really reaches ahead of the pivot
  const ntDeck = ntPk ? packPlace(h.cab, h, trackX + tw / 2)(ntPk.x || 0, ntPk.f88 ? ntPk.y : ntPk.y - mountH(Q, ntPk), ntPk.z) : null; // where its own weapon stands on it
  const zOpen = Math.min(zfT + 0.6, Math.max(zrT - 0.4, tu.z)), lentZ = ntDeck ? ntDeck[2] : zOpen, lentY = ntDeck ? ntDeck[1] : ty0f(lentZ);
  const mgP = mgun ? mgPlace(h.cab, ntPk && !ntOwn ? lentY : yt, ntPk && !ntOwn ? lentZ : zOpen, L / 2) : null;
  if (mgun && ntOwn && ntOwn.geo) { const e = packPlace(h.cab, h, trackX + tw / 2)(ntOwn.x || 0, ntOwn.y, ntOwn.z); Object.assign(mgP, { kind: 'hatch', x: e[0], y: e[1], z: e[2], r: ntOwn.r || 0 }); }
  else if (mgun && ntLent) Object.assign(mgP, { kind: 'hatch', x: ntDeck ? ntDeck[0] : 0, y: lentY + mountH(Q, ntLent), z: lentZ, r: ntLent.r || 0 });
  if (mgun && h.cab === 'bergepz4') { const e = packPlace(h.cab, h, trackX + tw / 2)(HATCH.x, 0, HATCH.z); mgP.x = e[0]; mgP.z = e[2]; }
  const tz = mgun ? mgP.z : oT && oT.cas ? clampR(tu.z, zR0 + 0.3, zN - 0.3) : casemate ? Math.min(zfT - tuF, Math.max(zrT + tu.Lr, tu.z)) : f88 && ntOwn ? packPlace(h.cab, h, trackX + tw / 2)(0, 0, ntOwn.z)[2] : lentZ, ty0 = f88 && ntOwn ? packPlace(h.cab, h, trackX + tw / 2)(0, ntOwn.y, 0)[1] : ntDeck && !mgun && !casemate ? ntDeck[1] : ty0f(tz);
  const tzL = oT && oT.cas ? [zR0 + 0.3, zN - 0.3] : casemate ? [zrT + tu.Lr, zfT - tuF] : [zrT - 0.4, zfT + 0.6]; mv.tur = { p: [0, ty0 + tu.H + 0.35, tz], v: [0, tz], x: null, z: [Math.max(-6, Math.min(...tzL)), Math.min(6, Math.max(...tzL))], abs: true };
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
  let turFaces2 = null, turFull = turFaces;
  if (tu.type === 'cast') { // rounded upper tier
    const t2 = frustum(t1.top, tierTop, ty0 + H, t1.top.map(() => Math.min(55, Math.atan(maxIn * 0.6 / (H * 0.4)) / D2R)), 'd', 'u');
    turFaces = turFaces.filter(f => f.lab !== 'u');
    turFaces2 = t2.faces.filter(f => f.lab !== 'd').map(f => ({ ...f, lab: typeof f.lab === 'number' ? labs[f.lab] : f.lab }));
    turFull = [turFull, t2.faces.map(f => ({ ...f, lab: typeof f.lab === 'number' ? labs[f.lab] : f.lab }))];
  }
  const tPart = casemate ? 'hull' : 'turret';
  shape.tur = turFaces2 ? turFull.map(f => ({ faces: f, th: tth })) : [{ faces: turFaces, th: tth }]; shape.tz = tz; shape.ty0 = ty0;
  let turTris, frontAt = y => tz + tu.Lf - (y - ty0) * Math.tan(slope[0] * D2R);
  const tName = c => (casemate ? 'Kasemat ' : 'Turret ') + (TUR_NAMES[c] || '').toLowerCase();
  const MG = mgun ? (NT && NT.geo || (bp.gun.id === 'mg34' ? mg34Geo : mgGeo))(Q, mgP, ty0) : null; if (mgun && mgP.kind !== 'post') mv.tur = { p: [mgP.x, mgP.y + 0.3, tz], v: [0, tz], x: null, z: [tz, tz], abs: true };
  // an open mount: turntable, two cheeks carrying the trunnions, elevating rams, the gunner's console and seat
  function mountGeo() {
    if (bare && !karl) return [];
    if (MG) { hullG.push(...MG.fixed); return MG.turn; }
    if (karl) { hullG.push(...karlHull(Q, { W, L, yt, yb, tw, wy: yt - 0.12, trackX, road: roadZ, wheelY: trackT + wheelR, ends: [stations[stations.length - 1], stations[0]] })); return karlMount(Q, { y0: ty0, H, tz }); }
    if (f88) return f88.mount(Q, { y0: ty0, gy: ty0 + H * 0.95, tz });
    if (flak) { const f = flakShield(ty0, tz); plates.push(convexPlate('shield', 'turret', f, () => tu.t.f, () => 'Perisai meriam', 'Perisai meriam', {})); mass.armour += faceArea(f[0].pts) * tu.t.f * AREAL; return flakMount(Q, { y0: ty0, H, tz }); }
    if (mnt) return spgMount(Q, mnt, { y0: ty0, H, xc: Math.max(0.5, 0.36 + cal * 1.15), tz, ring: tu.ring, cal });
    if (rkt) { // BM-13: turntable, a welded tube frame with the trunnions, the traversing and elevating gear with its handwheels
      const o = [], g0 = ty0 + H * 0.95, y = ty0 + 0.2, tube = (a, b, rr, col = PAINT) => { const d = V(0, 0, 0).subVectors(b, a), g = new THREE.CylinderGeometry(rr, rr, d.length(), 12); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); o.push(paint(g, col)); };
      o.push(cylY(tu.ring / 2, 0.1, 0, ty0 + 0.12, tz, PAINT, 32), cylY(tu.ring / 2 - 0.08, 0.05, 0, ty0 + 0.19, tz, METAL, 32), boxM(1.3, 0.09, 0.12, 0, y, tz + 0.42, PAINT), boxM(1.3, 0.09, 0.12, 0, y, tz - 0.42, PAINT));
      for (const s of [1, -1]) { const x = s * 0.6; o.push(boxM(0.1, 0.09, 1.3, x, y, tz + 0.05, PAINT)); tube(V(x, y, tz - 0.42), V(x, g0 - 0.03, tz), 0.04); tube(V(x, y, tz + 0.42), V(x, g0 - 0.03, tz), 0.04); tube(V(x, y + 0.02, tz - 0.3), V(x, y + 0.36, tz + 0.18), 0.022); o.push(cylX(0.085, 0.12, x, g0, tz, METAL, 18), cylX(0.045, 0.15, x, g0, tz, DARK, 12)); }
      tube(V(-0.6, y + 0.02, tz + 0.42), V(0.6, y + 0.02, tz - 0.42), 0.022); tube(V(-0.6, g0 - 0.32, tz - 0.15), V(0.6, g0 - 0.32, tz - 0.15), 0.028);
      // (the elevating rams: below)
      const x = 0.98; o.push(boxM(0.5, 0.07, 0.1, 0.78, y + 0.1, tz - 0.1, PAINT), boxM(0.18, 0.24, 0.24, x - 0.04, y + 0.28, tz - 0.1, PAINT)); // the layer's station on the left
      for (const [yy, zz, n] of [[y + 0.42, tz - 0.3, 0], [y + 0.24, tz - 0.34, 1]]) { const t = new THREE.TorusGeometry(0.12, 0.013, 8, 24); if (n) t.rotateY(Math.PI / 2); t.translate(x + (n ? 0.1 : 0), yy, zz); o.push(paint(t, METAL), n ? cylX(0.018, 0.14, x + 0.04, yy, zz, METAL, 8) : cylZ(0.018, 0.2, x, yy, zz + 0.08, METAL, 8), n ? boxM(0.012, 0.23, 0.02, x + 0.1, yy, zz, METAL) : boxM(0.23, 0.02, 0.012, x, yy, zz, METAL)); }
      return o; }
    const o = [], gyM = ty0 + H * 0.95, xc = 0.52 + Math.max(0, Wt / 2 - 0.55);
    o.push(cylY(tu.ring / 2, 0.16, 0, ty0 + 0.1, tz, PAINT, 30), boxM(2 * xc + 0.1, 0.14, 1.3, 0, ty0 + 0.24, tz - 0.05, PAINT));
    for (const s of [1, -1]) {
      const sh = new THREE.Shape([[-0.62, 0.28], [0.6, 0.28], [0.24, H * 0.95 + 0.16], [-0.24, H * 0.95 + 0.16]].map(([z, y]) => new THREE.Vector2(-z, y))), q = new THREE.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: false });
      q.rotateY(Math.PI / 2); q.translate(s * xc - 0.045, ty0, tz); o.push(paint(q.index ? q.toNonIndexed() : q, PAINT));
      o.push(cylX(0.15, 0.13, s * xc, gyM, tz, METAL, 20), cylX(0.07, 0.16, s * xc, gyM, tz, DARK, 14)); for (const [dy, dz] of [[-0.35, 0.28], [-0.35, -0.28], [-0.55, 0]]) o.push(cylX(0.03, 0.11, s * xc, gyM + dy, tz + dz, METAL, 8));
    }
    if (drum) { o.push(...drumGeo('table', cal, PAINT, METAL, { xc, ring: tu.ring, gy: gyM - ty0 }).map(q => (q.translate(0, ty0, tz), q))); rackAt = rackDims(cal, xc); rackAt.pick = pickDims(cal, gyM - ty0); rackAt.pick.y = rackAt.pick.up + ty0; rackAt.y += ty0; rackAt.z += tz; rackAt.e += tz; return o; }
    o.push(boxM(0.36, 0.46, 0.3, xc + 0.26, ty0 + 0.62, tz + 0.38, PAINT), boxM(0.28, 0.2, 0.02, xc + 0.26, ty0 + 0.7, tz + 0.22, GLASS), boxM(0.5, 0.04, 0.9, xc + 0.24, ty0 + 0.24, tz - 0.05, METAL), boxM(0.34, 0.07, 0.34, xc + 0.26, ty0 + 0.52, tz - 0.32, DARK), boxM(0.34, 0.34, 0.06, xc + 0.26, ty0 + 0.7, tz - 0.5, DARK), cylY(0.03, 0.26, xc + 0.26, ty0 + 0.37, tz - 0.32, METAL, 8));
    o.push(boxM(0.5, 0.04, 0.9, -xc - 0.24, ty0 + 0.24, tz - 0.05, METAL), boxM(0.3, 0.5, 0.5, -xc - 0.22, ty0 + 0.52, tz + 0.1, PAINT)); // rammer's hydraulic pack
    return o;
  }
  if (!freeT) {
    const tGeo = open ? mountGeo() : [solidGeo(turFaces, PAINT)]; if (turFaces2) tGeo.push(solidGeo(turFaces2, PAINT));
    (casemate ? hullG : turG).push(...tGeo);
    if (!mgun) plates.push(convexPlate(casemate ? 'casemate' : 'turret', tPart, turFaces, tth, l => tName(l), casemate ? 'Kasemat' : 'Turret', { ceMul: tcMul }));
    if (turFaces2) plates.push(convexPlate('turretTop', 'turret', turFaces2, tth, l => tName(l) + ' (atas)', 'Turret', { ceMul: tcMul }));
    for (const f of mgun ? [] : [...turFaces, ...(turFaces2 || [])]) if (f.lab !== 'd' || casemate) mass.armour += faceArea(f.pts) * tth(f.lab) * AREAL * matK(tu.mat);
    turTris = [...solidTris(turFaces), ...(turFaces2 ? solidTris(turFaces2) : [])].map(t => ({ ...t, cat: t.key, th: tth(t.key) }));
  } else {
    const secs = sortedSecs(freeT).map(q => ({ z: q.z + tz, p: q.p.map(([x, y]) => [x, y + ty0]) })), tris = freeTris(secs);
    for (const t of tris) { t.cat = turCat(t.n); if (oT && oT.pack && casemate && t.cat === 'u' && t.n.y < 0.9) t.cat = t.n.z > 0.25 ? 'f' : t.n.z < -0.25 ? 'r' : t.cat; if (oT && oT.walk && oT.cast && t.cat === 'u' && t.n.y < 0.94) t.cat = t.n.z > 0.12 ? 'f' : t.n.z < -0.2 ? 'r' : 's'; /* (a low dome: its shoulders are wall, not roof) */ t.th = freeT.ft[t.key] !== undefined ? freeT.ft[t.key] : m1T && /^3_/.test(t.key) && t.cat === 's' ? tf.r : tth(t.cat); } // (the M1's bustle has thin walls)
    const shut = oT && oT.open ? tris.filter(t => t.cat !== 'u' && !(oT.back && t.cat === 'r') && !(oT.front && t.cat === 'f') && !(pk && pk.pit && t.cat === 'd')) : tris; // (open above, some also behind: walls with an inner face)
    if (oT && oT.open) { const P = [], N = new Map(), key = v => `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`; for (const t of shut) if (t.cat !== 'd') for (const v of [t.a, t.b, t.c]) { const k = key(v); if (!N.has(k)) N.set(k, V(0, 0, 0)); N.get(k).add(t.n); } // (corners go in together: no cracks between the plates)
      for (const t of shut) if (t.cat !== 'd') { const q = v => { const n = N.get(key(v)).clone().normalize(); return V(v.x, v.y, v.z).addScaledVector(n, -0.016 / Math.max(0.45, n.dot(t.n))); }; P.push(q(t.a), q(t.c), q(t.b)); } const g = new THREE.BufferGeometry().setFromPoints(P); g.computeVertexNormals(); paint(g, PAINT); if (pk && pk.emplace) g.userData.grp = 'up'; (casemate ? hullG : turG).push(g); }
    { const g = oT && (oT.cast || oT.pack) ? soften(trisGeo(shut, PAINT), oT.cast ? 44 : 24) : trisGeo(shut, PAINT); if (pk && pk.emplace) g.userData.grp = 'up'; (casemate ? hullG : turG).push(g); }
    plates.push(triPlate(casemate ? 'casemate' : 'turret', tPart, shut, t => t.th, t => tName(t.cat), casemate ? 'Kasemat' : 'Turret', { ceMul: tcMul }));
    for (const t of shut) if (t.cat !== 'd' || casemate) mass.armour += t.area * t.th * AREAL * matK(tu.mat);
    turTris = tris; if (m1T || oT) { shape.m1T = own1(freeT.sec); for (const t of tris) shape.m1T.ft[t.key] = Math.round(t.th); }
    frontAt = y => { for (const q of secs) if (y >= q.p[0][1] - 1e-3 && y <= q.p[2][1] + 1e-3) return q.z; return secs[0].z; }; if (oT) frontAt = y => tz + ownFront(TU0, y - ty0);
  }
  // bustle
  const bl = casemate || m1T || oT ? 0 : tu.bustle;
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
  if (!casemate && !mgun && !f88) { if (!(pk && pk.pit && oT && oT.open)) turG.push(cylY(tu.ring / 2 + 0.05, 0.06, 0, ty0 + 0.01, tz, METAL, 28)); hullG.push(cylY(tu.ring / 2 + 0.12, 0.04, 0, yt + 0.02, tz, PAINT, 28)); }
  if (tu.ring > hw(yt) * 2 + 0.05 && !casemate && !mgun && !(oT && oT.pack)) warn.push('Cincin turret lebih lebar dari atap lambung.');
  if (tu.ring + 0.2 > Wt && !casemate && !open) warn.push('Turret lebih sempit dari cincinnya.');
  Q.indo = bp.base === 'leo2ri'; Q.amap = bp.add.sideH === 'com' && h.cab === 'leo2' ? bp.add.comD : 0;
  if (kit && !pk) { const F = !h.spon ? sidePlate(bp, runTop) : null; hullG.push(...hullKit(Q, kit, { W: kit === 'kv' ? W : 2 * hw(yt), yt, yb, yn, zN, zfT, zrT, zR0, tz, swept: Math.max(tu.Lr, tu.ring / 2), on: glacisAt, top: topAt, wall: wallAt, trackX, tw, ends: [stations.reduce((a, q) => q.z > a.z ? q : a), stations.reduce((a, q) => q.z < a.z ? q : a)], tail: tailAt(-1), front: tailAt(1), secs: boat && boat.sec, skirt: h.skirt > 0, runTop,
    fend: F && F.k !== 'none' ? { y: F.at + 0.01, x0: W / 2 + 0.02, x1: trackX + tw / 2, z0: F.z0, z1: F.z1 } : null })); }
  // roof equipment: cupola, hatches, sights, smoke launchers (modern guns), antennas
  // they sit on the turret's real roof (its height under each one, from the roof triangles), so they follow
  // the roof up and down as the turret is made taller / lower or reshaped freely, and are pulled in towards the
  // middle when their usual spot is off the roof (a narrow or steeply sloped top)
  const upT = turTris.filter(t => t.n.y > 0.3);
  const roofAt = (x, z) => { let best = null;
    for (const t of upT) { const { a, b, c } = t, d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(d) < 1e-9) continue;
      const l1 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, l2 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d, l3 = 1 - l1 - l2;
      if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue; const y = l1 * a.y + l2 * b.y + l3 * c.y; if (best === null || y > best) best = y; }
    return best; };
  let roofY = upT.length ? Math.max(...upT.flatMap(t => [t.a.y, t.b.y, t.c.y])) : ty0 + H;
  const zMid = casemate && !freeT ? tz : (Math.max(...turTris.flatMap(t => [t.a.z, t.b.z, t.c.z])) + Math.min(...turTris.flatMap(t => [t.a.z, t.b.z, t.c.z]))) / 2;
  const seat = (x0, z0, r) => { let x = x0, z = z0;
    for (let k = 0; k <= 12; k++) { const hs = [roofAt(x, z), roofAt(x + r, z), roofAt(x - r, z), roofAt(x, z + r), roofAt(x, z - r)];
      if (hs.every(h => h !== null)) return { x, z, y: Math.max(...hs) };
      x = x0 * (1 - (k + 1) / 12); z = z0 + (zMid - z0) * (k + 1) / 12; }
    const h = roofAt(0, zMid); return { x: 0, z: zMid, y: h !== null ? h : roofY }; };
  mv.tur.p[1] = roofY + 0.4; mv.tur.p[2] = zMid;
  const rz = tz - tu.Lr * 0.25, eqG = casemate ? hullG : turG;
  const at1 = (x, z) => [m1T.x(x * S)[0], tz + m1T.z(z * S)[0]], pO = id => { const [x, z, r] = ownPlace(TU0, id); return [x, tz + z, r]; }, cx0 = m1T ? at1(-0.68, 0)[0] : -Math.min(Wt * 0.25, 0.65), lx0 = m1T ? at1(0.6, 0)[0] : Math.min(Wt * 0.25, 0.6);
  // each can be moved over the roof (bp.off); its default place is where it seats without an offset
  const rX = upT.flatMap(t => [t.a.x, t.b.x, t.c.x]), rZ = upT.flatMap(t => [t.a.z, t.b.z, t.c.z]), rb = rX.length ? [Math.min(...rX), Math.max(...rX), Math.min(...rZ), Math.max(...rZ)] : [-1, 1, tz - 1, tz + 1];
  const place = (id, x0, z0, r, h) => { const d0 = seat(x0, z0, r), q = bp.off[id], s1 = q ? seat(clampR(d0.x + q[0], rb[0], rb[1]), clampR(d0.z + q[1], rb[2], rb[3]), r) : d0;
    mv[id] = { p: [s1.x, s1.y + h, s1.z], v: [s1.x - d0.x, s1.z - d0.z], x: [rb[0] + r - d0.x, rb[1] - r - d0.x], z: [rb[2] + r - d0.z, rb[3] - r - d0.z] }; for (const k of ['x', 'z']) if (mv[id][k][1] < mv[id][k][0]) mv[id][k] = [0, 0]; return s1; };
  const cup = oT ? place('cup', ...pO('cup'), 0.3) : place('cup', cx0, m1T ? at1(0, -0.42)[1] : rz, m1T ? 0.05 : 0.4, 0.3), hat = oT ? place('hat', ...pO('hat'), 0.1) : place('hat', lx0, m1T ? at1(0, -0.38)[1] : rz - 0.1, m1T ? 0.05 : 0.32, 0.1), cx = cup.x, [rmO, rmI, rmH] = oT ? oT.rim : [0.36, 0.27, 0.21];
  let laying = null, loadAt = null, helpers = null; const casing0 = !rkt && !mgun && !bp.add.noGun && !bare; // (the gun crew's handwheels and ready ammunition)
  let lid = null, well = null; const crewAt = {}, cOut = !open && !(oT && oT.seal) && !(bp.add.rk !== 'none' && bp.add.rkPos !== 'hull'); // the men who are seen from outside (crew.js), metres
  // the turret's wall at a bearing a (0 = ahead, + = left) and a height over the ring, or at the side s and length z
  const out = bp.add.sideT !== 'none' && !(bp.add.sideT === 'com' && TU0.type === 'leo2') && turTris.length ? { k: bp.add.sideT, D: bp.add.sideT === 'sp' ? bp.add.spD + 0.02 : bp.add.comD, z: turEnd(turTris) } : null; // (what hangs on the turret's side moves out onto the modules)
  const wallT = (a, y, s, z) => { const d = a === null ? V(-s, 0, 0) : V(-Math.sin(a), 0, -Math.cos(a)), p = a === null ? V(s * 8, ty0 + y, z) : V(-d.x * 8, ty0 + y, tz - d.z * 8); let l = 1e9, n = null; for (const t of turTris) { const e = hitTris(p, d, [t]); if (e !== null && e < l) { l = e; n = t.n; } } if (n && out && Math.abs(n.x) > 0.5 && p.z + d.z * l > out.z) { const v = (y) / Math.max(0.3, H); if (v > 0.05 && v < 0.92) l -= out.D * bulge(out.k, v); } return n && { c: p.addScaledVector(d, l), n: n.clone() }; };
  if (!open) {
  if (oT && oT.open) { if (cOut) crewAt.commander = { pose: 'commander', open: true, part: casemate ? 'hull' : 'turret', p: [cup.x, Math.max(ty0 - (pk && pk.pit ? 1.05 : 0.35), cup.y - 1.17), cup.z - 0.03], y0: cup.y - 0.01 }; }
  else if (cOut) { // open hatch: a hollow ring with a dark bottom, the lid thrown back
    const g = new THREE.LatheGeometry([[rmO, -0.03], [rmO, rmH - 0.02], [rmO - 0.015, rmH], [rmI + 0.015, rmH], [rmI, rmH - 0.02], [rmI, -0.02]].map(([a, b]) => new THREE.Vector2(a, b)), 22); g.translate(cup.x, cup.y, cup.z); eqG.push(paint(g, PAINT)); well = { y: cup.y + Math.min(0.02, rmH - 0.03), d: clampR(cup.y - ty0 - 0.03, 0.15, 0.95) };
    eqG.push(boxM(0.16, 0.05, 0.08, cup.x, cup.y + rmH - 0.01, cup.z - 0.335, METAL)); // (its lid moves: hatch.js)
    lid = { p: V(cup.x, cup.y + (m1T && hasStock() ? 0.13 : rmH + 0.005), cup.z - 0.335).multiplyScalar(K), r: 0.29, shut: !bp.crew.out }; parts.lid = { geos: [{ geo: lidGeo(0.29, K, PAINT, [0.05, 0.048, 0.042]), mat, mi: 0 }] };
    crewAt.commander = { pose: 'commander', part: casemate ? 'hull' : 'turret', p: [cup.x, cup.y + (m1T ? 0.13 : rmH) - 1.17, cup.z - 0.03], y0: cup.y + (m1T ? 0.12 : rmH - 0.01) };
  } else { eqG.push(cylY(0.36, 0.22, cup.x, cup.y + 0.08, cup.z, PAINT, 18)); eqG.push(cylY(0.3, 0.05, cup.x, cup.y + 0.21, cup.z, PAINT, 18)); }
  if (!oT) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; eqG.push(boxM(0.1, 0.06, 0.04, cup.x + Math.sin(a) * 0.34, cup.y + 0.14, cup.z + Math.cos(a) * 0.34, GLASS, a)); }
  if (!oT) eqG.push(cylY(0.3, 0.05, hat.x, hat.y + 0.0, hat.z, PAINT, 16));
  }
  const sgt0 = m1T ? place('sgt', at1(-0.72, 0)[0], at1(0, 0.93)[1], 0.05, 0.28) : oT ? place('sgt', ...pO('sgt'), 0.28) : place('sgt', cx0 * 0.9, Math.min(frontAt(roofY - 0.02) - 0.3, tz + tu.Lf - 0.4), 0.22, 0.28), sgt = mgun ? { x: mgP.x, y: mgP.y + 0.04, z: MG.gz - 0.32 } : rkt ? { x: 0.98, y: ty0 + 0.66, z: tz - 0.02 } : f88 && f88.sgt ? { x: f88.sgt[0], y: ty0 + f88.sgt[1], z: tz + f88.sgt[2] } : open ? { x: 0.78 + Math.max(0, Wt / 2 - 0.55), y: ty0 + H + 0.12, z: tz + 0.3 } : sgt0, sightZ = sgt.z; // (open mount: over the gunner's console)
  if (open && !rkt && !mgun && !(f88 && f88.sgt)) eqG.push(cylY(0.03, H - 0.7, sgt.x, ty0 + (H + 0.85) / 2, sightZ, METAL, 8));
  if (rkt) eqG.push(cylY(0.035, 0.34, sgt.x, sgt.y + 0.05, sightZ, DARK, 12), boxM(0.1, 0.1, 0.14, sgt.x, sgt.y + 0.23, sightZ + 0.02, DARK), boxM(0.07, 0.06, 0.02, sgt.x, sgt.y + 0.23, sightZ + 0.095, GLASS)); // panoramic sight
  else if (oT) for (const q of (Q.amap = bp.add.sideT === 'com' && TU0.type === 'leo2' ? bp.add.comD : 0, turretKit)(Q, TU0, { ty0, tz, hat, sgt, cup, roof: roofAt, wall: wallT, era: bp.add.era, rk: bp.add.rk !== 'none', smoke: bp.add.smoke, mg: oT.petals && bp.add.mg && { y: cup.y + 0.35, z: cup.z + (bp.crew.out ? 0.5 : 0) }, plain: bp.add.era !== 'none' || bp.add.slat || bp.add.app > 0 })) (casemate && !q.userData.turn ? hullG : turG).push(q); // (on a casemate only the mounting turns with the gun)
  else if (!mgun && !(f88 && f88.sgt)) eqG.push(boxM(0.3, 0.24, 0.38, sgt.x, sgt.y + 0.1, sightZ, PAINT), boxM(0.22, 0.12, 0.02, sgt.x, sgt.y + 0.13, sightZ + 0.2, GLASS));
  // the aim camera: in the sight head, or anywhere over the turret roof (and down to the gun) when moved with bp.off.cam;
  // away from the sight it gets its own small head on a mast
  const camLo = ty0 + H * (casemate ? 0.5 : 0.46) + 0.12 - (sgt.y + 0.25), cq = bp.off.cam || [0, 0, 0];
  const camL = { x: [Math.min(0, rb[0] + 0.1 - sgt.x), Math.max(0, rb[1] - 0.1 - sgt.x)], z: [Math.min(0, rb[2] + 0.1 - sightZ), Math.max(0, rb[3] - 0.1 - sightZ)], y: [Math.min(0, camLo), 0.8] };
  const cv = [clampR(cq[0], ...camL.x), clampR(cq[1], ...camL.z), clampR(cq[2], ...camL.y)], camP = [sgt.x + cv[0], sgt.y + 0.25 + cv[2], sightZ + cv[1]];
  mv.cam = { p: [camP[0], camP[1] + 0.2, camP[2]], v: cv, ...camL };
  if (Math.hypot(...cv) > 0.05 && !mgun) { const rh = roofAt(camP[0], camP[2]), y = camP[1];
    if (rh !== null && y - 0.09 > rh - 0.03) { eqG.push(boxM(0.2, 0.17, 0.24, camP[0], y, camP[2], PAINT)); eqG.push(boxM(0.14, 0.1, 0.02, camP[0], y + 0.01, camP[2] + 0.121, GLASS)); eqG.push(boxM(0.22, 0.02, 0.28, camP[0], y + 0.09, camP[2] + 0.02, DARK));
      if (y - 0.085 > rh) eqG.push(cylY(0.05, y - 0.085 - rh + 0.04, camP[0], (y - 0.085 + rh - 0.04) / 2, camP[2], METAL, 10)); } }
  if (m1T) for (const k of ['cup', 'hat', 'sgt']) delete mv[k];
  // (smoke launchers: an add-on, below)
  if (!open && !oT && bp.add.rk === 'none') for (const s of [1, -1]) eqG.push(...tagAer([paint(whipGeo(0.012, 1.6, s * Wt * 0.36, roofY, tz - tu.Lr + 0.3), DARK)]));
  if (g.era === 'ww2' && !casemate && !mgun && !oT) eqG.push(cylY(0.06, 0.08, 0, roofY + 0.03, tz - tu.Lr * 0.55, METAL, 10)); // ventilator
  // ---------------- gun mount
  const gy0 = ty0 + H * (m1T ? 0.331 : oT ? oT.gun : casemate ? 0.5 : open ? 0.95 : 0.46);
  const mk = Math.min(1.15, Math.max(0.75, 0.55 + cal / 0.12 * 0.45)), mO = oT ? Math.min(1.25, Math.max(0.7, TU0.W / oT.W)) : 1, mw = m1T ? 0.745 * mk : oT ? Math.max(oT.mw * mO, cal * 3.2) : 0.36 + cal * 2.6, mh = m1T ? 0.46 * mk : oT ? Math.max(oT.mh * mO, cal * 3.2) : 0.32 + cal * 1.6; // (mk: the M1's gun shield grows with the gun)
  // the gun can be moved over the turret's front (bp.off.gun), as far as its mantlet still has armour behind it
  let gy = gy0, gX = 0, gZ = 0, fzG = null;
  if (!open) {
    const frontRay = (x, y) => { let best = null; for (const { a, b, c } of turTris) { const d = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y); if (Math.abs(d) < 1e-9) continue;
      const l1 = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / d, l2 = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / d, l3 = 1 - l1 - l2; if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
      const z = l1 * a.z + l2 * b.z + l3 * c.z; if (best === null || z > best) best = z; } return best; };
    const f0 = frontRay(0.003, gy0), z00 = f0 === null ? frontAt(gy0) : f0, room = Math.max(0.5, cal * 5), hx = mw * 0.42, hy = mh * 0.42;
    const ok = (x, y) => [[-hx, -hy], [hx, -hy], [-hx, hy], [hx, hy]].every(([a, b]) => { const z = frontRay(x + a + 0.003, y + b); return z !== null && z > z00 - room; });
    const scan = f => { let v = 0; while (v < 2.5 && f(v + 0.02)) v += 0.02; return v; }, q = bp.off.gun || [0, 0, 0];
    const ly = [-scan(v => ok(0, gy0 - v)), scan(v => ok(0, gy0 + v))], oy = clampR(q[2], ...ly), lx = [-scan(v => ok(-v, gy0 + oy)), scan(v => ok(v, gy0 + oy))], lz = [-(0.09 + cal * 1.2), 0.4];
    gX = clampR(q[0], ...lx); gy = gy0 + oy; gZ = clampR(q[1], ...lz);
    if (gX || oy) { const z = frontRay(gX + 0.003, gy); if (z !== null) fzG = z + frontAt(gy0) - z00; }
    if (bp.off.gun) bp.off.gun = [gX, gZ, oy];
    mv.gun = { v: [gX, gZ, oy], x: lx, z: lz, y: ly };
  }
  if (mgun) { gX = mgP.x; gy = mgP.y; }
  // the turret's front face at the gun's height (the frustum leans in)
  if (strv) { gX = 0; gy = yt - 0.06; } // the gun lies in the hull and comes out through the front plate
  const fz = strv ? zfT + 0.06 * Math.tan(h.ufA * D2R) : open ? tz + 0.35 : fzG !== null ? fzG : frontAt(gy);
  const pivZ = strv ? zN + 1.56 - 0.8 * gs.lengthM : mgun ? MG.gz : open ? tz + (f88 && f88.dz || 0) : m1T ? fz - 0.23 : fz - Math.max(0.25, cal * 3.2) + gZ;
  const mz0 = m1T ? pivZ - 0.28 * mk : pivZ - 0.2 - Math.max(0, gZ), mz1 = m1T ? pivZ + 0.45 * mk : oT ? fz + oT.out + gZ : fz + 0.12 + cal * 1.2 + gZ;
  if (mv.gun) mv.gun.p = [gX, gy, mz1 + 0.25];
  const mant = [], noGun = bp.add.noGun && !open; // (no cannon: only the machine gun's ball mount is left in the turret's front)
  if (noGun) { const q = new THREE.SphereGeometry(0.17, 20, 14); q.translate(gX - mw / 2 + 0.08, gy - 0.05, fz - 0.03); mant.push(paint(q, PAINT), cylZ(0.03, 0.5, gX - mw / 2 + 0.08, gy - 0.05, fz + 0.3, DARK, 10)); }
  if (noGun && TU0.type === 'sturmtiger') { const n = V(0, Math.sin(47 * D2R), Math.cos(47 * D2R)), c = V(gX, gy, fz), put = (r, r1, d, o, col) => { const g = new THREE.CylinderGeometry(r1, r, d, 36); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); g.translate(c.x, c.y + n.y * o, c.z + n.z * o); mant.push(paint(g, col)); }; put(0.47, 0.47, 0.3, 0, PAINT); put(0.47, 0.38, 0.05, 0.17, PAINT); } // the big round port is closed with a plate
  { const rr = (z, s) => [V(gX - mw / 2 * s, gy - mh / 2 * s, z), V(gX + mw / 2 * s, gy - mh / 2 * s, z), V(gX + mw / 2 * s, gy + mh / 2 * s, z), V(gX - mw / 2 * s, gy + mh / 2 * s, z)];
    const A = rr(mz0, 1), B = rr(mz1 - 0.06, 1), C = rr(mz1, 0.85), faces = [{ pts: A, lab: 'b' }, { pts: C, lab: 'f' }];
    for (const [P1, P2] of [[A, B], [B, C]]) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; faces.push({ pts: [P1[i], P1[j], P2[j], P2[i]], lab: 's' }); }
    if (!rkt && !noGun && !drum && !mgun && !mnt && !strv) mant.push(...oT ? mantKit(Q, TU0.type, { gx: gX, gy, z: fz + gZ, z1: mz1, mw, mh, k: mO }) : m1T && hasStock() ? [shieldSkin(mk, gX, gy, pivZ)] : [ solidGeo(faces, PAINT)]); }
  if (m1T) delete mv.gun;
  const elevR = pk && pk.elev && TU0.type === h.cab ? pk.elev : NT && NT.elev ? NT.elev : strv ? [-9, 11] : rkt ? [-6, 45] : mgun && !g.elev ? mis ? [NT && NT.dep || -15, 60] : [-60, 85] /* (a light gun on its pivot, held by hand: as far down as the vehicle under it allows, and nearly straight up) */ : g.elev ? g.elev : [drum ? -6 : g.era === 'ww2' ? -8 : -10, casemate || drum ? 15 : g.howitzer ? 70 : 20];
  // the rams that raise an open gun, pinned to its mount and its cradle: they follow the gun (rams.js)
  let rams = null; if (f88 && f88.rams) { const R = ramSet(Q, f88.rams({ y0: ty0, gy, tz, pz: pivZ }), f88.trun ? [gy + f88.trun[1], pivZ + f88.trun[0]] : [gy, pivZ], elevR, K); rams = R.rams; eqG.push(...R.fix); mant.push(...R.tip); for (const k in R.parts) parts['ram' + k] = { geos: [{ geo: toModel(merge(R.parts[k])), mat, mi: 0 }] }; }
  else if (open && !mgun && !karl && !flak) {
    const L = rkt ? [{ b: [0.3, ty0 + 0.3, tz + 0.42], e: [0.3, gy - 0.1, pivZ + 0.86], r: 0.05 }] : mnt ? spgRams(mnt, { y0: ty0, H, xc: Math.max(0.5, 0.36 + cal * 1.15), tz, rb: cal * 1.22 })
      : [drum ? { b: [0.4, ty0 + 0.36, tz + 0.5], e: [0.3, gy - cal * 2 * 0.92 - 0.06, pivZ + 0.4], r: 0.07, web: [0.16, gy - cal * 1.6] } : { b: [0.36, ty0 + 0.32, tz + 0.3], e: [0.3, gy - 0.44, pivZ + 1.05], r: 0.07, web: [0.16, gy - 0.3] }];
    const R = ramSet(Q, L, [gy, pivZ], elevR, K); rams = R.rams; eqG.push(...R.fix); mant.push(...R.tip); for (const k in R.parts) parts['ram' + k] = { geos: [{ geo: toModel(merge(R.parts[k])), mat, mi: 0 }] }; }
  if (!open && !noGun && !(m1T && hasStock()) && !(oT && (oT.pack || isMbt(TU0.type)))) mant.push(cylZ(0.05, 0.16, gX - mw / 2 + 0.08, gy - 0.05, oT ? fz + gZ + 0.24 : mz1 + 0.02, DARK, 8)); // coax port
  const LN = rkt ? railGeo(gy, pivZ, g, rkCols(g, bp), RAIL_L, rkTiers(g, bp)) : null, fw = rkt ? Math.min(0.54, LN.x - 0.1) : 0; // the launcher
  if (rkt) { // the tilting frame under the rails
    for (const s of [1, -1]) { mant.push(boxM(0.07, 0.11, 2.7, s * fw, gy, pivZ + 0.45, PAINT)); for (const z of g.rk.lay === 'rail' ? RAIL_SPARS : [-0.8, 0.05, 0.9]) mant.push(boxM(0.05, LN.post, 0.06, s * fw, gy + LN.post / 2, pivZ + z, PAINT)); }
    for (const z of [-0.8, 0, 0.86, 1.7]) mant.push(boxM(1.1, 0.07, 0.07, 0, gy, pivZ + z, PAINT)); mant.push(cylX(0.05, 1.3, 0, gy, pivZ, METAL, 14));
    mant.push(boxM(0.26, 0.2, 0.12, -0.7, gy + 0.08, pivZ - 0.72, DARK)); // the firing distributor box
  } else if (mgun) { mant.push(...MG.cradle);
  } else if (karl) { mant.push(...karlCradle(Q, { gy, pz: pivZ }));
  } else if (flak) { mant.push(...(f88 ? f88.cradle : flakCradle)(Q, { gy, pz: pivZ }));
  } else if (mnt) { mant.push(...spgCradle(Q, mnt, { gy, pz: pivZ, rb: cal * 1.22 }));
  } else if (drum) { mant.push(...drumGeo('cradle', cal, PAINT, METAL).map(q => (q.translate(0, gy, pivZ), q)));
  } else if (open) { // cradle, recoil and counter-recoil cylinders (the breech, its block and the loading tray move: howitzerGeo)
    mant.push(boxM(0.44, 0.16, 2.0, 0, gy - 0.3, pivZ + 0.95, PAINT));
    for (const s of [1, -1]) mant.push(cylZ(0.085, 1.9, s * 0.17, gy + 0.27, pivZ + 0.72, PAINT, 16), cylZ(0.055, 0.3, s * 0.17, gy + 0.27, pivZ + 1.8, METAL, 14));
    for (const z of [0.55, 1.15, 1.75]) mant.push(boxM(0.54, 0.66, 0.07, 0, gy - 0.02, pivZ + z, PAINT));
  }
  const tubeL = gs.lengthM, muzzleAhead = (karl ? 0.615 : flak ? 0.716 : open ? 0.86 : strv || oT ? 0.8 : 0.68) * tubeL, visL = Math.max(0.6, pivZ + muzzleAhead - mz1);
  const gunPivot = V(gX * K, gy * K, (oT && oT.ballZ ? fz - oT.ballZ : pivZ) * K), Pm = { gunPivot };
  const br0 = rkt ? LN : mgun ? { geo: toModel(merge(MG.barrel)), rOut: (MG.rOut || 0.035) * K, muzzleZ: (pivZ + MG.muzzle) * K } : noGun ? { geo: toModel(merge([boxM(0.05, 0.05, 0.05, gX, gy, pivZ, DARK)])), rOut: 0.05 * K, muzzleZ: (mz1 + 0.3) * K } : buildBarrel(d, Pm, mz1 * K - 0.02, visL);
  let br = br0; if (karl) br = { ...br0, rOut: 0.62 * K, geo: toModel(merge(karlTube(Q, gX, gy, pivZ + 0.2, br0.muzzleZ / K, cal))) };
  if (f88) { const B = f88.tube(Q, { gy, pz: pivZ, cal }); br = { ...br0, rOut: B.rOut * K, muzzleZ: B.muzzleZ * K, geo: toModel(merge(B.geo)) }; }
  if (oT && oT.pack && !noGun) { const B = packBarrel(Q, TU0.type, bp.gun.id, { gx: gX, gy, z: fz + gZ, from: mz1 - 0.06, cal: gs.cal, len: bp.gun.L }); if (B) br = { ...br0, rOut: B.rOut * K, muzzleZ: B.muzzleZ * K, geo: toModel(merge(B.geo)) }; }
  if (strv) { br = { ...br0, rOut: 0.09 * K, geo: toModel(merge(strvTube(Q, gX, gy, pivZ + 0.1, br0.muzzleZ / K, zN, cal))) }; hullG.push(...strvKit(Q, { zN, yn, zfT, yt, hw: hw(yt), trackX, tw, ys, zR0, zrT, tz, Lf: tu.Lf, Lr: tu.Lr, ty0, H, gy, gx: gX, fz, yb, W })); }
  if (mnt === 'malka') { const c = cal, l = 0.85, g0 = new THREE.LatheGeometry([[c * 0.52, 0], [c * 0.98, 0], [c * 1.06, 0.06], [c * 1.06, l - 0.12], [c * 0.8, l]].map(([x, y]) => new THREE.Vector2(x, y)), 26); g0.rotateX(-Math.PI / 2); g0.translate(gX, gy, br0.muzzleZ / K + 0.004); br = { ...br0, geo: merge([br0.geo, toModel(paint(g0, PAINT))]) }; } // the thick collar at the muzzle
  // ---------------- crew & modules (hull frame, metres)
  const xin = W / 2 - 0.1, y0i = yb + 0.08, y1i = yt - 0.08;
  // crew seats can be moved (stage 2): bp.crew.pos[id] = [left, forward] offset in metres
  const off = id => ex => ex && ex.crew && bp.crew.pos && bp.crew.pos[id] ? bp.crew.pos[id] : [0, 0];
  const box3 = (id, name, part, x0, x1, y0, y1, z0, z1, ex = {}) => { const [ox, oz] = off(id)(ex); x0 += ox; x1 += ox; z0 += oz; z1 += oz; box3r(id, name, part, x0, x1, y0, y1, z0, z1, ex); };
  const box3r = (id, name, part, x0, x1, y0, y1, z0, z1, ex = {}) => modules.push({ id, name, part, min: [Math.min(x0, x1) * K, y0 * K, Math.min(z0, z1) * K], max: [Math.max(x0, x1) * K, y1 * K, Math.max(z0, z1) * K], hp: 100, ...ex });
  if (h.engFront) {
    box3('engine', 'Mesin', 'hull', xin * 0.95, 0.05, y0i, Math.min(y1i, y0i + 1.0), e0, e0 + eL, {});
    if (!trq) box3('trans', 'Transmisi', 'hull', xin * 0.9, -xin * 0.9, y0i, y0i + 0.55, front + 0.02, front + 0.4);
    box3('driver', 'Pengemudi', 'hull', -0.05, -Math.min(xin, 0.85), y0i, Math.min(y1i, y0i + 0.95), front - 1.0, front, { crew: true });
  } else {
    box3('engine', 'Mesin', 'hull', xin * 0.95, -xin * 0.95, y0i, Math.min(y1i, y0i + 1.0), e0, e0 + eL);
    if (!trq) box3('trans', 'Transmisi', 'hull', xin * 0.95, -xin * 0.95, y0i, y0i + 0.7, rear, rear + 0.35);
    box3('driver', 'Pengemudi', 'hull', Math.min(xin, 0.85), 0.05, y0i, Math.min(y1i, y0i + 0.95), front - 1.0, front, { crew: true });
  }
  if (trq) { // moved: low in the hull across its width
    box3('trans', 'Transmisi', 'hull', xin * 0.92, -xin * 0.92, y0i, y0i + 0.6, trC - 0.18, trC + 0.18);
    const T = modules.find(m => m.id === 'trans'); for (const [id, l] of [['engine', 'mesin'], ['driver', 'kursi pengemudi']]) { const m = modules.find(q => q.id === id); if (m && Math.min(T.max[2], m.max[2]) - Math.max(T.min[2], m.min[2]) > 0.08) warn.push(`Transmisi menabrak ${l}: geser salah satunya.`); }
  }
  if (bp.crew.radio) { // a fifth man: radio operator / hull machine gunner beside the driver
    const sx = h.engFront ? -1 : 1, dzr = h.engFront ? 0 : 0;
    box3('radio', 'Operator radio', 'hull', sx > 0 ? -0.05 : 0.05, -sx * Math.min(xin, 0.85), y0i, Math.min(y1i, y0i + 0.95), front - 1.0 + dzr, front + dzr, { crew: true });
    hullG.push(cylZ(0.035, 0.25, -sx * 0.45 * (W / 2), (yn + topAt(front)) / 2, frontAtHull((yn + topAt(front)) / 2) + 0.06, DARK, 8)); // bow machine gun
    mass.crew += 0.1;
  }
  // ammunition goes into the longer free stretch before or behind the engine; the fuel tanks keep clear of it too
  const free = [[h.engFront ? rear + 1.1 : rear + 0.45, e0 - 0.1], [e0 + eL + 0.1, front - 1.05]].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
  const mid0 = free[0], mid1 = free[1], hitE = (a, b) => b > e0 + 0.02 && a < e0 + eL - 0.02;
  let fuelZ = h.engFront ? [rear + 0.1, rear + 1.0] : [front - 1.0, front - 0.2];
  if (hitE(...fuelZ)) { const alt = h.engFront ? [front - 1.0, front - 0.2] : [rear + 0.4, rear + 1.2]; if (!hitE(...alt)) fuelZ = alt; }
  if (!truck && !pk && !h.engFront && e0 + eL > dz - 0.5 && e0 < dz + 0.5) warn.push('Mesin menabrak kursi pengemudi: geser mesin atau kabin pengemudi.');
  box3('fuelL', 'Tangki BBM kiri', 'hull', xin, xin - 0.55, y0i + 0.1, Math.min(y1i, y0i + 0.85), fuelZ[0], fuelZ[1]);
  box3('fuelR', 'Tangki BBM kanan', 'hull', -xin, -xin + 0.55, y0i + 0.1, Math.min(y1i, y0i + 0.85), fuelZ[0], fuelZ[1]);
  const am0 = Math.min(mid0, mid1 - 0.6), am1 = Math.max(mid1, am0 + 0.6);
  box3('hullAmmo', 'Amunisi lambung', 'hull', xin, xin - 0.6, y0i, y0i + 0.65, am0, (am0 + am1) / 2, { rack: 'hull1' });
  box3('hullAmmo2', 'Amunisi lambung (rak tambahan)', 'hull', -xin, -xin + 0.6, y0i, y0i + 0.7, am0, am1, { rack: 'hull2' });
  const ringR = casemate ? 0.8 : tu.ring / 2;
  box3('turretDrive', casemate ? 'Dudukan meriam' : 'Penggerak turret', 'hull', ringR * 0.7, -ringR * 0.7, (f88 ? ty0 + 0.4 : yt) - 0.35, (f88 ? ty0 + 0.4 : yt) - 0.04, tz - ringR * 0.5, tz + ringR * 0.5);
  // turret crew: gunner right-front, commander right-rear, loader left (or an autoloader carousel in the hull floor)
  const cp = casemate ? 'hull' : 'turret', cy0 = casemate ? y0i + 0.2 : f88 ? ty0 + 0.05 : Math.min(yt - 0.35, ty0 + H - 0.55), cy1 = Math.min(ty0 + H - 0.05, cy0 + 1.0);
  if (!casemate && !open && !pk && Math.min(e0 + eL, tz + ringR) - Math.max(e0, tz - ringR) > 0.75) warn.push('Mesin berada di bawah cincin turret: ruang kru turret sempit. Geser mesin atau turret.');
  const dh = cabin ? cL / 2 : 0.3; if (!dgl && !pk && (cabin || Math.abs(dx - dx0) + Math.abs(dz - dz0) > 0.05) && Math.min(dz + dh, tz + ringR) - Math.max(dz - dh, tz - ringR) > 0.1) warn.push('Kabin / palka pengemudi berada di bawah turret: geser salah satunya.');
  const tx = Math.max(0.35, Math.min(Wt / 2, ringR + 0.2) - 0.1);
  // the gunner's seat moves inside the turret (bp.crew.pos.gunner), to either side of the gun
  { const Z = turTris.flatMap(t => [t.a.z, t.b.z, t.c.z]), z0 = Math.min(...Z) + 0.05, z1 = Math.max(...Z) - 0.05, xm = Math.max(tx, Wt / 2 - 0.1), q = bp.crew.pos.gunner || [0, 0];
    const lx = [tx - xm, xm + 0.25], lz = [Math.min(0, z0 - (pivZ - 1.0)), Math.max(0, z1 - (pivZ - 0.1))], v = [clampR(q[0], ...lx), clampR(q[1], ...lz)]; if (bp.crew.pos.gunner) bp.crew.pos.gunner = v;
    mv.gunner = { p: [(Math.max(-0.25 + gX, 0.35 - tx) - tx) / 2 + v[0], cy1, pivZ - 0.55 + v[1]], v, x: lx, z: lz }; }
  box3('gunner', 'Penembak', cp, Math.max(-0.25 + gX, 0.35 - tx), -tx, cy0, cy1, pivZ - 1.0, pivZ - 0.1, { crew: true });
  box3('commander', 'Komandan', cp, Math.max(-0.3 + gX, 0.35 - tx), -tx, cy0 + 0.1, Math.min(ty0 + H + 0.05, cy1 + 0.1), pivZ - 2.0, pivZ - 1.05, { crew: true });
  if (bp.crew.auto) box3('loader', 'Pengisi otomatis (autoloader)', 'hull', ringR * 0.8, -ringR * 0.8, y0i, y0i + 0.35, tz - ringR * 0.8, tz + ringR * 0.8, { crew: false });
  else box3('loader', 'Pengisi', cp, Math.min(0.25 + gX, tx - 0.35), tx, cy0, cy1, pivZ - 1.5, pivZ - 0.3, { crew: true });
  const brL = Math.max(0.8, 1.0 + cal * (open ? 0 : 7));
  if (noGun) box3('breech', bp.add.rk !== 'none' ? 'Panel tembak roket' : 'Dudukan senapan mesin', 'turret', gX - 0.2, gX + 0.2, gy - 0.2, gy + 0.15, pivZ - 0.3, pivZ + 0.1); else box3('breech', 'Sungsang meriam', 'turret', gX - Math.max(0.2, cal * 2.4), gX + Math.max(0.2, cal * 2.4), gy - 0.22, gy + 0.22, pivZ - brL, pivZ + 0.3);
  if (mgun) { const m = modules.pop(); if (m.id !== 'breech') modules.push(m); box3('breech', mis ? 'Peluncur rudal' : 'Senapan mesin', 'gun', gX - 0.08, gX + 0.08, gy - 0.1, gy + 0.1, pivZ - 0.35, pivZ + 0.15); }
  if (rkt) box3('ammoRack', 'Roket di rel', 'gun', br.x, -br.x, br.lo, br.hi, br.z0, br.z0 + br.zl, { rack: 'ready' });
  else if (m1T) box3('ammoRack', 'Rak amunisi bustle', 'turret', -Wt * 0.4, Wt * 0.4, ty0 + H * 0.3, ty0 + H * 0.9, tz - tu.Lr + 0.05, tz - tu.Lr + 0.05 + bustleOf(TU0) * 0.8, { rack: 'ready' });
  else if (bl > 0.15) box3('ammoRack', 'Rak amunisi bustle', 'turret', -Wt * 0.38, Wt * 0.38, ty0 + H * 0.25, ty0 + H * 0.85, tz - tu.Lr + 0.05 - bl, tz - tu.Lr + 0.05, { rack: 'ready' });
  else if (open && lockers) box3('ammoRack', 'Peti amunisi', 'hull', Wu / 2 - 0.15, -Wu / 2 + 0.15, lockers[2] + 0.05, lockers[2] + lockers[3] - 0.05, lockers[0] + 0.05, lockers[1] - 0.05, { rack: 'ready' });
  else if (casemate) box3('ammoRack', 'Rak amunisi siap pakai', 'hull', 0.25, xin, cy0, cy1, pivZ - 2.3, pivZ - 1.6, { rack: 'ready' });
  else box3('ammoRack', 'Rak amunisi siap pakai', 'turret', 0.2, tx, ty0 + 0.05, ty0 + H * 0.8, tz - tu.Lr + 0.15, tz - tu.Lr + 0.15 + 0.55, { rack: 'ready' });
  const seatAt = (id, x0, x1, ya, yb1, za, zb) => { const m = modules.find(q => q.id === id); if (!m) return; m.part = 'hull'; m.min = [Math.min(x0, x1) * K, ya * K, za * K]; m.max = [Math.max(x0, x1) * K, yb1 * K, zb * K]; };
  // the men at the mount: standing behind the weapon, on its seats, beside it
  const ntCrew = () => { if (!NT || bare) return;
    if (NT.man) { const [dx, dz, drop, reach, gy = 0, wide = 0.075] = NT.man, y = mgP.y - drop; crewAt.gunner = { pose: 'mg', part: 'turret', p: [mgP.x + dx, y, mgP.z + mgP.r + dz], s: 0.94, grip: [wide, (drop + gy) / 0.94, reach || 0.3] }; seatAt('gunner', mgP.x + dx - 0.2, mgP.x + dx + 0.2, y + 0.2, y + 1.62, mgP.z + mgP.r + dz - 0.2, mgP.z + mgP.r + dz + 0.2); modules.find(m => m.id === 'gunner').part = 'turret';
      // the hatch he stands in: open, down to his feet. at: a hatch beside the gun, where he stays while it turns
      if (!NT.stand) { const e = NT.at ? ntOwn ? packPlace(h.cab, h, trackX + tw / 2)(NT.at[0], 0, NT.at[1]) : [mgP.x + NT.at[0] - (NT.x || 0), 0, mgP.z + NT.at[1] - NT.z] : [mgP.x, 0, mgP.z], y0 = topAt(e[2]), R = NT.hole, dp = y0 - y + 0.015; for (let i = 0; i < hullG.length; i++) { const g = hullG[i]; if (g.attributes.color) hullG[i] = Object.assign(cutHatch(g, e[0], e[2], R, y0 - dp, y0 + 0.12), { userData: g.userData }); } hullG.push(wellGeo(e[0], y0 + 0.005, e[2], R, dp, true)); } // (stand: on an open bed)
      if (NT.at) { crewAt.gunner.part = 'hull'; crewAt.gunner.fix = true; modules.find(m => m.id === 'gunner').part = 'hull'; } }
    if (NT.lay) { const [dx, dy, dz, ft, free] = NT.lay, p = [mgP.x + dx, mgP.y + dy, mgP.z + mgP.r + dz], G = layingGear(Q, p, mgP.y + ft, null, free); crewAt.gunner = { pose: 'gunner', part: 'turret', p, yaw: 0, kn: NT.kn, s: free ? 0.94 : 1 }; seatAt('gunner', p[0] - 0.24, p[0] + 0.24, p[1], p[1] + 0.95, p[2] - 0.2, p[2] + 0.3); modules.find(m => m.id === 'gunner').part = 'turret'; turG.push(...G.still); laying = G.wheels.map(({ geo, ...w }, i) => { parts['lw' + i] = { geos: [{ geo: toModel(merge(geo)), mat, mi: 0 }] }; return w; }); } // (the layer of an anti-aircraft gun on his seat, with his two handwheels)
    for (const [id, pose, x, y, z, yaw = 0] of NT.team || []) { const kn = NT.kn; const p = mgP ? [mgP.x + x, mgP.y + y, mgP.z + mgP.r + z] : [gX + x, gy + y, pivZ + z], m = modules.find(q => q.id === id); crewAt[id] = { pose, part: 'turret', p, yaw, s: 0.94, kn }; seatAt(id, p[0] - 0.22, p[0] + 0.22, p[1], p[1] + 0.95, p[2] - 0.22, p[2] + 0.22); if (m) m.part = 'turret'; } // (they go round with the gun)
  };
  if (h.cab === 'sdkfz8') { // driver and commander in the armoured cab, the gun crew behind the shield
    const F = L / 2, z = F - 3.0, D = yt, box = (id, x, y0, y1, za, zb, w = 0.22) => seatAt(id, x - w, x + w, y0, y1, za, zb); box('driver', 0.42, D - 0.1, D + 0.9, z - 0.3, z + 0.2); if (open) box('commander', -0.42, D - 0.1, D + 0.9, z - 0.3, z + 0.2); if (bp.crew.radio) box('radio', 0, D - 0.1, D + 0.9, z - 0.3, z + 0.2);
    box('engine', 0, yb + 0.15, D + 0.45, F - 1.9, F - 0.7, 0.36); if (!trq) box('trans', 0, yb + 0.05, yb + 0.5, F - 2.6, F - 2.0, 0.28); for (const [id, x] of [['fuelL', 0.45], ['fuelR', -0.45]]) box(id, x, yb + 0.12, D - 0.06, z - 1.1, z - 0.5); for (const [id, x] of [['hullAmmo', trackX - 0.05], ['hullAmmo2', -trackX + 0.05]]) box(id, x, D + 0.04, D + 0.36, -F + 0.6, -F + 1.5); if (open) box('ammoRack', 0, D + 0.12, D + 0.6, -F + 0.15, -F + 0.9, 0.5);
  } else if (rec) { // the recovery vehicles: the crew in front, the machine gunner in his ring, the fitter beside the engine
    const F = L / 2, D = yt, box = (id, x, y0, y1, za, zb, w = 0.22) => seatAt(id, x - w, x + w, y0, y1, za, zb), ride = (id, pose, x, y, z) => { crewAt[id] = { pose, part: 'hull', p: [x, y, z], yaw: 0, s: 0.94 }; }, mgY = mgP.y - 1.2;
    if (halfB) { const z = F - 2.84; box('driver', 0.5, D + 0.1, D + 1.05, z - 0.2, z + 0.2); box('commander', -0.5, D + 0.1, D + 1.05, z - 0.2, z + 0.2); ride('driver', 'driver', 0.5, D + 0.28, z); if (open) ride('commander', 'sit', -0.5, D + 0.28, z - 0.02); if (bp.crew.radio) box('radio', 0, D + 0.1, D + 1.05, z - 0.2, z + 0.2); if (!bp.crew.auto) box('loader', -0.55, D + 0.1, D + 1.05, mgP.z - 0.3, mgP.z + 0.1);
      box('engine', 0, yb + 0.1, D + 0.4, F - 1.9, F - 0.6, 0.34); if (!trq) box('trans', 0, yb + 0.05, yb + 0.45, F - 2.7, F - 2.1, 0.26); box('fuelL', 0.5, D - 0.4, D - 0.06, F - 4.4, F - 3.6); box('fuelR', -0.5, D - 0.4, D - 0.06, F - 4.4, F - 3.6); box('hullAmmo', 0.6, D + 0.02, D + 0.28, -F + 0.12, -F + 0.86, 0.3); box('hullAmmo2', -0.6, D + 0.02, D + 0.28, -F + 0.12, -F + 0.86, 0.3); if (open) box('ammoRack', 0.8, D + 0.02, D + 0.24, mgP.z - 0.25, mgP.z + 0.25, 0.16);
    } else if (open) { box('commander', 0.4, yb + 0.35, yt - 0.1, mgP.z - 0.25, mgP.z + 0.25); box('ammoRack', -0.7, yb + 0.6, yt - 0.35, mgP.z - 0.9, mgP.z - 0.5, 0.18); }
    if (open && mgun && h.cab === 'bergepz4') { // the hatch he stands in goes through the steel deck too: cut it out, and show the compartment below
      const at = packPlace(h.cab, h, trackX + tw / 2), a = at(HATCH.x - HATCH.hw + 0.015, 0, HATCH.z - HATCH.hl + 0.015), b = at(HATCH.x + HATCH.hw - 0.015, 0, HATCH.z + HATCH.hl - 0.015), E = [[1, 0, b[0]], [-1, 0, -a[0]], [0, 1, b[2]], [0, -1, -a[2]]], y0 = mgY - 0.02, y1 = D + 0.012, xm = (a[0] + b[0]) / 2, zm = (a[2] + b[2]) / 2, X = b[0] - a[0], Z = b[2] - a[2];
      for (let i = 0; i < hullG.length; i++) { const g = hullG[i]; if (g.attributes.color) hullG[i] = Object.assign(cutPrism(g, E, y0 - 0.02, y1), { userData: g.userData }); }
      const W = [0.26, 0.26, 0.23], K0 = [0.12, 0.12, 0.11], n = 4; for (let i = 0; i < n; i++) { const t = y1 - (y1 - y0) * i / n, u = y1 - (y1 - y0) * (i + 1) / n, c = W.map(v => v * (1 - 0.22 * i)), ym = (t + u) / 2, H = t - u; for (const s of [1, -1]) hullG.push(boxM(0.02, H, Z + 0.04, xm + s * (X / 2 + 0.011), ym, zm, c), boxM(X, H, 0.02, xm, ym, zm + s * (Z / 2 + 0.011), c)); } // (darker further down)
      hullG.push(boxM(X + 0.04, 0.02, Z + 0.04, xm, y0, zm, K0), boxM(0.2, 0.16, 0.08, a[0] + 0.11, y0 + 0.36, b[2] - 0.05, DARK), boxM(0.03, 0.4, 0.03, b[0] - 0.03, y0 + 0.3, a[2] + 0.06, METAL)); }
    if (open && mgun) { if (halfB) hullG.push(boxM(0.72, 0.03, 0.62, mgP.x, mgY - 0.02, mgP.z, METAL), boxM(0.7, mgY - D - 0.04, 0.6, mgP.x, (mgY + D) / 2 - 0.02, mgP.z, PAINT)); box('gunner', mgP.x, mgY + 0.2, mgY + 1.7, mgP.z - 0.2, mgP.z + 0.2); crewAt.gunner = { pose: 'mg', part: 'turret', p: [mgP.x, mgY, mgP.z + mgP.r - 0.58], s: 0.94, grip: [0.08, 1.2 / 0.94, 0.255] }; seatAt('turretDrive', gX - 0.1, gX + 0.1, gy - 0.3, gy - 0.15, pivZ - 0.1, pivZ + 0.1); }
  } else if (ntPk) { // the carriers: everybody inside, only the man at a gun on an open hatch is seen
    const C = packPlace(h.cab, h, trackX + tw / 2), Y0 = yb + 0.25, seat = (id, [x, z], y1 = topAt(C(0, 0, z)[2]) - 0.05) => { const e = C(x, 0, z); seatAt(id, e[0] - 0.22, e[0] + 0.22, Y0, Math.max(Y0 + 0.5, y1), e[2] - 0.22, e[2] + 0.22); }, N = pk.nt.seats;
    for (const id in N) if (!(f88 && id === 'ammoRack') && (open || ['driver', 'radio', 'engine'].includes(id))) seat(id, N[id]); if (f88) { seatAt('ammoRack', -0.92, -0.48, ty0 + 0.1, ty0 + 0.7, tz + (f88.rack || F88_RACK)[0], tz + (f88.rack || F88_RACK)[1]); const m = modules.find(q => q.id === 'ammoRack'); if (m) m.part = 'turret'; } if (N.engine) { const e = C(N.engine[0], 0, N.engine[1]); seatAt('engine', e[0] - 0.36, e[0] + 0.36, yb + 0.12, yb + 0.85, e[2] - 0.5, e[2] + 0.5); }
    if (open) { seatAt('turretDrive', gX - 0.1, gX + 0.1, gy - 0.35, gy - 0.18, pivZ - 0.12, pivZ + 0.12); ntCrew(); }
    for (const [id, pose, x, y, z, yaw = 0] of pk.nt.ride || []) { const e = C(x, y, z); crewAt[id] = { pose, part: 'hull', p: e, yaw, s: 0.94 }; seatAt(id, e[0] - 0.22, e[0] + 0.22, e[1], e[1] + 0.95, e[2] - 0.22, e[2] + 0.22); } // (seen in an open cab)
  } else if (halfB) { // driver and commander in front (the M3A1's gunner stands in the ring over the right seat), the others in the troop compartment
    const F = L / 2, zc = F - 2.74, D = yt, R = -F + 0.05, a1 = h.cab === 'm3a1', sit = (id, x, z, top = 1.12) => seatAt(id, x - 0.2, x + 0.2, D + 0.25, D + top, z - 0.2, z + 0.2);
    sit('driver', 0.5, zc + 0.36); if (open) { const gz = mgun ? mgP.z - (mgP.kind === 'ring' ? 0 : 0.45) : pivZ - 0.6; sit('commander', a1 ? 0.8 : -0.5, a1 ? zc - 0.7 : zc + 0.36); if (mgun) sit('gunner', mgun ? mgP.x : 0.6, gz, 1.62); else sit('gunner', 0.75, gz); if (!bp.crew.auto) sit('loader', -0.78, zc - 1.0); } if (bp.crew.radio) sit('radio', 0, zc + 0.36);
    const ride = (id, pose, x, y, z, yaw = 0) => { crewAt[id] = { pose, part: 'hull', p: [x, y, z], yaw, s: 0.94 }; }; // open to the sky: everybody is seen
    ride('driver', 'driver', 0.5, D + 0.38, zc + 0.2); if (bp.crew.radio) ride('radio', 'sit', 0, D + 0.38, zc + 0.2);
    if (open) { if (a1) ride('commander', 'sit', 0.8, D + 0.42, zc - 0.75, -Math.PI / 2); else ride('commander', 'sit', -0.5, D + 0.38, zc + 0.2); if (!bp.crew.auto) ride('loader', 'sit', -0.8, D + 0.42, zc - 1.05, Math.PI / 2);
      if (mgun) { const ring = mgP.kind === 'ring', y = Math.max(D + 0.03, mgP.y - (ring ? 1.2 : 1.34)), gz = mgP.z + mgP.r - 0.64; if (!ring && y > D + 0.08) { hullG.push(boxM(0.62, 0.025, 1.0, mgP.x, y - 0.0125, gz + 0.1, WOOD)); for (const a of [-1, 1]) for (const b of [-0.42, 0.42]) hullG.push(boxM(0.05, y - D - 0.02, 0.05, mgP.x + a * 0.26, (y + D - 0.02) / 2, gz + 0.1 + b, METAL)); } // (on a duckboard, so that the gun swings over the heads of those who sit)
        crewAt.gunner = { pose: 'mg', part: 'turret', p: [mgP.x, y, mgP.z + mgP.r - 0.64], s: 0.94, grip: [0.075, (mgP.y - y) / 0.94, 0.30] }; } } // (he goes round with his gun)
    seatAt('engine', -0.32, 0.32, yb + 0.1, D + 0.2, F - 1.6, F - 0.55); if (!trq) seatAt('trans', -0.25, 0.25, yb + 0.05, yb + 0.45, F - 2.3, F - 1.75); seatAt('fuelL', 0.62, 1.05, D + 0.02, D + 0.4, zc - 0.75, zc - 0.1); seatAt('fuelR', -1.05, -0.62, D + 0.02, D + 0.4, zc - 0.75, zc - 0.1);
    seatAt('hullAmmo', 0.62, 1.05, D + 0.02, D + 0.28, R + 0.3, R + 0.9); seatAt('hullAmmo2', -1.05, -0.62, D + 0.02, D + 0.28, R + 0.3, R + 0.9); if (open) seatAt('ammoRack', -1.05, -0.62, D + 0.02, D + 0.28, zc - 1.6, zc - 0.9); if (mgun) seatAt('turretDrive', gX - 0.1, gX + 0.1, gy - 0.5, gy - 0.15, pivZ - 0.1, pivZ + 0.1);
  } else if (wide) { const z = wideC.z0; seatAt('driver', 0.2, 0.75, yt - 0.35, wideC.top - 0.05, z + 0.9, z + 1.5); if (open) { seatAt('commander', -0.75, -0.2, yt - 0.35, wideC.top - 0.05, z + 0.9, z + 1.5); } }
  else if (bonnet) { // the crew sits side by side in the narrow cab, the engine stands under the bonnet
    const z1 = L / 2 - 1.82, put = (id, x0, x1, ya, yb1, za, zb) => { const m = modules.find(q => q.id === id); if (!m) return; m.part = 'hull'; m.min = [x0 * K, ya * K, za * K]; m.max = [x1 * K, yb1 * K, zb * K]; };
    ['commander', 'loader', 'gunner', 'driver'].forEach((id, i) => { if ((open || id === 'driver') && !(id === 'loader' && bp.crew.auto)) put(id, -0.82 + i * 0.41, -0.41 + i * 0.41, yt - 0.05, yt + 0.92, z1 - 0.82, z1); });
    put('engine', -0.36, 0.36, yb + 0.12, yt + 0.4, L / 2 - 1.6, L / 2 - 0.45); put('trans', -0.25, 0.25, yb + 0.1, yb + 0.5, L / 2 - 2.2, L / 2 - 1.65); put('fuelL', trackX - 0.28, trackX + 0.16, yt - 0.6, yt - 0.12, L / 2 - 3.35, L / 2 - 2.9); put('fuelR', -0.4, 0.4, yb + 0.12, yb + 0.42, L / 2 - 3.35, L / 2 - 2.9);
  } else if (truck) { // the crew rides in the cab: driver and commander in front, and with an open mount the gun crew behind them (the gun is laid from there)
    const z1 = zfT - 0.35, seat4 = (id, sx, zb) => { const m = modules.find(q => q.id === id); if (!m || !m.crew) return; m.part = 'hull'; m.min = [Math.min(sx * 0.2, sx * 0.85) * K, (yt - 0.1) * K, (zb - 0.75) * K]; m.max = [Math.max(sx * 0.2, sx * 0.85) * K, (yt + 1.1) * K, zb * K]; };
    seat4('driver', 1, z1); if (open) { seat4('commander', -1, z1); seat4('gunner', 1, z1 - 0.9); seat4('loader', -1, z1 - 0.9); } if (bp.crew.radio) { const m = modules.find(q => q.id === 'radio'); if (m && !open) seat4('radio', -1, z1); }
  }
  if (ntLent && !ntPk && !bare) ntCrew();
  if (Q.cab) for (const id in Q.cab.men) { const m = modules.find(q => q.id === id); if (m && m.crew && m.part === 'hull' && !crewAt[id]) crewAt[id] = { pose: id === 'driver' ? 'driver' : 'sit', part: 'hull', p: Q.cab.men[id], s: 0.94, out: false, cab: true }; } // seen through the windows
  if (!open && Math.hypot(...mv.gunner.v) > 0.05) { const G = modules.find(m => m.id === 'gunner'), hit = m => m && m.part !== undefined && [0, 1, 2].every(i => Math.min(G.max[i], m.max[i]) - Math.max(G.min[i], m.min[i]) > 0.1);
    for (const [id, l] of [['breech', 'sungsang meriam'], ['commander', 'komandan'], ['loader', 'pengisi']]) if (!(id === 'loader' && bp.crew.auto) && hit(modules.find(m => m.id === id))) warn.push(`Kursi penembak bertabrakan dengan ${l}: geser salah satunya.`); }
  if (Math.abs(gX) > 0.02 && !rec) { const B = modules.find(m => m.id === 'breech'); // a gun set to one side narrows that side's seat
    for (const [id, l] of [['gunner', 'penembak'], ['loader', 'pengisi']]) { const m = modules.find(q => q.id === id); if (m && m.crew && !(id === 'gunner' && Math.hypot(...mv.gunner.v) > 0.05) && [0, 1, 2].every(i => Math.min(B.max[i], m.max[i]) - Math.max(B.min[i], m.min[i]) > 0.12)) warn.push(`Meriam terlalu ke samping: ruang ${l} terjepit.`); } }
  if (open && (!truck || flak || karl) && !mgun && !rkt && !(f88 && f88.auto)) { // the gun crew of an open mount: the layer on his seat, the loader on the platform behind the gun
    const xc = mnt ? Math.max(0.5, 0.36 + cal * 1.15) : 0.52 + Math.max(0, Wt / 2 - 0.55), S = karl ? [KARL_X + 0.36, 0.42, -0.49] : f88 ? f88.seat : flak ? [0.72, 0.45, -0.42] : mnt === 'koksan' ? [xc + 0.42, 0.77, -0.5] : mnt === 'malka' ? [xc + 0.42, 0.79, -0.3] : mnt === 'm107' ? [xc + 0.56, 0.59, -0.35] : [xc + 0.26, 0.555, -0.32], P = karl ? [-0.72, 0.17, -3.98] : f88 ? f88.man : flak ? [-0.95, 0.05, -0.98] : [-1.175, (mnt === 'koksan' ? 0.36 : mnt === 'malka' ? 0.34 : mnt === 'm107' ? 0.3 : 0.28) + 0.035, -1.14];
    const put = (id, pose, q, yaw = 0) => { const m = modules.find(v => v.id === id); if (!m || !m.crew) return; const st = pose === 'loader'; m.part = 'turret'; m.min = [q[0] - 0.24, ty0 + q[1], tz + q[2] - 0.2].map(v => v * K); m.max = [q[0] + 0.24, ty0 + q[1] + (st ? 1.65 : 0.95), tz + q[2] + 0.3].map(v => v * K); crewAt[id] = { pose, part: 'turret', p: [q[0], ty0 + q[1], tz + q[2]], yaw }; };
    if (!(bp.crew.pos.gunner && Math.hypot(...bp.crew.pos.gunner) > 0.05)) put('gunner', 'gunner', S); put('loader', 'loader', P, flak ? 0 : Math.PI / 2);
    const karlGear = () => { // the crane, the breech's door and two more men: one at the crane's winch, one on the other side of the rail
      const U = u => L / 2 - u * L / 1420, mx = KARL_CRANE.mast[0], mz = U(KARL_CRANE.mast[1]), C = karlCrane(Q, { x: mx, z: mz, deck: yt }); turG.push(...C.still); for (const [k, g] of Object.entries({ ...C.parts, crG: karlGate(Q) })) parts[k] = { geos: [{ geo: toModel(merge(g)), mat, mi: 0 }] };
      helpers = [{ id: 'load2', name: 'Pengisi 2', role: 'rail', q: { pose: 'loader', part: 'turret', p: [0.74, ty0 + 0.17, tz - 3.75], yaw: -Math.PI / 2 } }, { id: 'crane', name: 'Operator crane', role: 'crane', q: { pose: 'loader', part: 'turret', p: [C.crank[0] - 0.5, yt - 0.105, mz], yaw: Math.PI / 2 } }];
      return { mast: [mx, mz], mastH: KARL_CRANE.H, jib: KARL_CRANE.jib, cht: [KARL_CRANE.cht[0], U(KARL_CRANE.cht[1])], crank: C.crank, crankR: KARL_CRANE.r, gate: [0.41, gy, pivZ - 1.985] }; };
    // what they work with: the layer's handwheels, the ready ammunition (its rounds are drawn one by one: breech.js)
    const G = layingGear(Q, [S[0], ty0 + S[1], tz + S[2]], ty0 + (karl ? 0.02 : flak ? 0.03 : S[1] - 0.42), karl ? [1.8, ty0 + 0.76, tz + 0.26] : null); turG.push(...G.still); laying = G.wheels.map(({ geo, ...w }, i) => { parts['lw' + i] = { geos: [{ geo: toModel(merge(geo)), mat, mi: 0 }] }; return w; });
    if (casing0 && !drum) loadAt = karl ? { kind: 'karl', y: ty0 + 0.17, tub: [-(W / 2 - 0.46), yt + 0.1, L / 2 - 1298 * L / 1420], rail: yt + KARL_RAIL + 0.095, tz, pz: pivZ, ...karlGear() } : f88 ? { kind: 'hand', S: f88.slots(ty0, tz), C: [], y: ty0 + 0.05, tz, side: f88.rear } : flak ? { kind: 'hand', S: flakSlots(ty0, tz), C: [], y: ty0 + 0.05, tz } : { ...ammoDeck(Q, turG, { x0: xc + 0.1, y: ty0 + P[1] - 0.035, tz, cal }), tz };
  }
  // ---------------- other plates
  if (rkt) { const x = br.x * K; plates.push({ id: 'mantlet', part: 'gun', min: [-0.6 * K, (gy - 0.06) * K, (pivZ - 0.9) * K], max: [0.6 * K, (gy + 0.06) * K, (pivZ + 1.8) * K], t: { f: 8, b: 8, s: 8, u: 8, d: 8 }, type: 'ext', module: 'breech', zone: 'Rangka peluncur' }, { id: 'barrel', part: 'barrel', min: [-x, br.lo * K, br.z0 * K], max: [x, br.hi * K, br.muzzleZ], t: { f: 6, b: 6, s: 6, u: 6, d: 6 }, type: 'ext', module: 'barrel', zone: 'Rel peluncur' }); }
  else if (mgun) plates.push({ id: 'mantlet', part: 'gun', min: [(gX - 0.06) * K, (gy - 0.08) * K, (pivZ - 0.33) * K], max: [(gX + 0.06) * K, (gy + 0.09) * K, (pivZ + 0.1) * K], t: { f: 8, b: 8, s: 8, u: 8, d: 8 }, type: 'ext', module: 'breech', zone: mis ? 'Peluncur rudal' : 'Senapan mesin' });
  else if (!noGun) plates.push({ id: 'mantlet', part: 'gun', min: [(gX - mw / 2) * K, (gy - mh / 2) * K, mz0 * K], max: [(gX + mw / 2) * K, (gy + mh / 2) * K, mz1 * K], t: { f: Math.round(tf.f * 0.8), b: 150, s: Math.round(tf.f * 0.4), u: Math.round(tf.f * 0.4), d: Math.round(tf.f * 0.4) }, type: 'main', module: 'breech', zone: 'Mantlet', ceMul: tcMul });
  if (!rkt && !noGun) plates.push({ id: 'barrel', part: 'barrel', min: [gX * K - br.rOut, gy * K - br.rOut, mz1 * K], max: [gX * K + br.rOut, gy * K + br.rOut, br.muzzleZ], t: mgun ? { f: 10, b: 10, s: 10, u: 10, d: 10 } : { f: 50, b: 50, s: 50, u: 50, d: 50 }, type: 'ext', module: 'barrel', zone: mis ? 'Tabung rudal' : 'Laras meriam' });
  if (!casemate && !mgun) plates.push({ id: 'ring', part: 'turret', min: [-ringR * K, (ty0 - 0.02) * K, (tz - ringR) * K], max: [ringR * K, (ty0 + 0.12) * K, (tz + ringR) * K], t: { f: Math.round(tf.f * 0.25), b: 40, s: Math.round(tf.s * 0.4), u: 60, d: 60 }, type: 'main', weak: true, zone: 'Celah turret ring' });
  if (!mgun) plates.push({ id: 'gps', part: casemate ? 'hull' : 'turret', min: [(sgt.x - 0.18) * K, sgt.y * K, (sightZ - 0.2) * K], max: [(sgt.x + 0.18) * K, (sgt.y + 0.24) * K, (sightZ + 0.2) * K], t: { f: 20, b: 20, s: 20, u: 20, d: 20 }, type: 'ext', module: 'optics', zone: 'Optik penembak' });
  const rgName = drive === 'wheel' ? 'Roda' : 'Track';
  for (const s of [1, -1]) {
    const x0 = (trackX - (quad ? quad.dx : 0) - tw / 2 - 0.02) * s, x1 = (trackX + tw / 2 + 0.02) * s;
    const zs = stations.filter(q => q.kind !== 'tyre' || drive === 'wheel').map(q => q.z), za = Math.min(...zs) - 0.45, zb = Math.max(...zs) + 0.45;
    plates.push({ id: 'track' + (s > 0 ? 'L' : 'R'), part: 'hull', min: [Math.min(x0, x1) * K, -0.05 * K, za * K], max: [Math.max(x0, x1) * K, (drive === 'wheel' ? r.D : runTop) * K, zb * K], t: { f: 30, b: 30, s: 30, u: 30, d: 30 }, type: 'ext', module: 'track' + (s > 0 ? 'L' : 'R'), zone: rgName + (s > 0 ? ' kiri' : ' kanan') });
  }
  // ---------------- add-on armour & equipment (stage 2)
  const skT = !!m1T && hasStock(); if (skT) { turG.length = tur0; turG.push(turretSkin(m1T, [tz, ty0], bp.add.rk !== 'none')); }
  const ad = bp.add, tPartA = casemate ? 'hull' : 'turret', tGA = casemate ? hullG : turG;
  const frontH = t => t.n.y > -0.3 && (t.a.y + t.b.y + t.c.y) / 3 > yb + 0.12 && ((t.cat === 'uf' || t.cat === 'lf') ? t.n.z > 0.1 : t.n.z > 0.3 && (t.cat === 'side' || t.cat === 'roof'));
  const frontT = t => t.n.z > 0.35 && t.n.y > -0.4 && t.cat !== 'd';
  const sideT = t => Math.abs(t.n.x) > 0.55 && t.n.y > -0.3 && t.cat !== 'd';
  const rearH = t => t.n.z < -0.55 && t.n.y > -0.3 && (t.a.y + t.b.y + t.c.y) / 3 > yb + 0.3;
  const addPlate = (id, part, tris, th, zone, ex) => { if (!tris.length) return; plates.push(triPlate(id, part, tris, () => th, () => zone, zone, { type: 'spaced', ...ex })); };
  const offHatch = p => !dgl || Math.abs(p.x - dgl.x) > 0.52 || p.z < dgl.z - 0.45 || p.z > dgl.z + dgl.dp + 0.3; // (bricks and links leave the driver's hatch and periscopes free)
  const areaOf = tris => tris.reduce((a, t) => a + t.area, 0);
  if (ad.app > 0) { // applique: bolted steel plates over the front
    const off = ad.app / 2000 + 0.012;
    for (const [tris, part, G, nm] of [[hullTris.filter(frontH), 'hull', hullG, 'Pelat tambahan lambung'], [turTris.filter(frontT), tPartA, tGA, 'Pelat tambahan turret']]) {
      const sh = offsetTris(tris, () => true, off); if (!sh.length) continue;
      G.push(trisGeo(sh, PAINT)); addPlate(nm === 'Pelat tambahan lambung' ? 'appH' : 'appT', part, sh, ad.app, nm, { bolt: true });
      mass.armour += areaOf(tris) * ad.app * AREAL;
      for (const t of tris) { const c = t.a.clone().add(t.b).add(t.c).divideScalar(3).addScaledVector(t.n, off * 2 + 0.01); if (t.area > 0.08) G.push(orientedBox(0.05, 0.05, 0.03, c, t.n, METAL)); } // bolt heads
    }
  }
  // the M1's cheeks are a little twisted: the bricks lie on one flat face over each
  const cheeks1 = () => [1, -1].flatMap(s => { const [q0, q1] = sortedSecs(freeT), p = (q, i) => V(s * q.p[i][0], q.p[i][1] + ty0, q.z + tz), P = [p(q0, 0), p(q1, 1), p(q1, 2), p(q0, 2)], n = P[2].clone().sub(P[0]).cross(P[3].clone().sub(P[1])).normalize(); if (n.z < 0) n.negate();
    const o = P.reduce((v, q) => v.add(q), V(0, 0, 0)).divideScalar(4), F = P.map(q => q.clone().addScaledVector(n, -q.clone().sub(o).dot(n) + 0.03)); return [[0, 1, 2], [0, 2, 3]].map(([a, b, c]) => ({ a: F[a], b: F[b], c: F[c], n: n.clone(), key: 'f', area: 0.4 })); });
  if (ad.era !== 'none') { // explosive reactive armour bricks: Kontakt-1 (vs HEAT only) or Kontakt-5 (also erodes long rods)
    const k5 = ad.era === 'k5', blk = k5 ? [0.3, 0.42, 0.12] : [0.24, 0.3, 0.08], col = k5 ? PAINT : PAINT.map(v => v * 0.82);
    for (const [tris, part, G, id] of [[hullTris.filter(frontH), 'hull', hullG, 'eraH'], [turTris.filter(t => m1T ? /^(0_|cf)/.test(t.key) && frontT(t) : frontT(t) || (sideT(t) && t.n.z > -0.2)), tPartA, tGA, 'eraT']]) {
      if (!tris.length) continue;
      let under = tris; if (id === 'eraT' && k5 && oT && oT.petals) G.push(...wedges(Q, { wall: wallT, ty0, H, free: mw / 2, tz, R: Wt / 2 })); else if (id === 'eraT' && (tu.type === 'cast' && !freeT || oT && oT.cast)) { const R = brickRings(Q, turTris, tz, blk, col, mw / 2 + 0.04); G.push(...R.geo); under = tris.filter(t => (t.a.y + t.b.y + t.c.y) / 3 < R.top); } else G.push(...brickRows(Q, m1T && id === 'eraT' ? cheeks1() : tris, id === 'eraH' && h.cab === 't72' ? [blk[0], blk[1], 0.05] : blk /* (flat on this nose: the gun dips over it) */, col, id === 'eraH' ? offHatch : null, m1T && id === 'eraT')); // (the M1: only on its cheeks, its sides carry the stowage boxes)
      addPlate(id, part, offsetTris(under, () => true, blk[2]), k5 ? 60 : 8, k5 ? 'ERA Kontakt-5' : 'ERA Kontakt-1', { era: true, ceMul: k5 ? 7.5 : 45 });
      mass.armour += areaOf(under) * (k5 ? 0.28 : 0.16);
    }
  }
  { // the Leopard 2RI's composite modules (mbt.js): thick boxes along the hull, blocks round the turret's front and sides
    const leoH = h.cab === 'leo2' && ad.sideH === 'com', leoT = TU0.type === 'leo2' && ad.sideT === 'com'; if (leoH) for (const s of [1, -1]) { const x0 = Math.max(trackX + tw / 2, hw(yt)) + 0.02, y0 = Math.min(yt - 0.3, runTop + 0.15) - 0.48, zb = zN + 0.06, za = zb - 4 * Math.min(0.88, (zN - zR0) * 0.13); [[zfT, zb, ad.comD, 360 * ad.comD, 'F', (yt + yn) / 2], [za, zfT, ad.comD, 360 * ad.comD, 'M', yt], [zR0 + 0.05, za, 0.13, 45, 'R', yt - 0.06]].filter(q => q[1] - q[0] > 0.05).forEach(([a, b, d, t, k, y1]) => { const X = [s * x0, s * (x0 + d)].sort((p, q) => p - q); plates.push({ id: 'amap' + (s > 0 ? 'L' : 'R') + k, part: 'hull', min: [X[0] * K, y0 * K, a * K], max: [X[1] * K, y1 * K, b * K], t: { f: t, b: t, s: t, u: 25, d: 20 }, type: 'spaced', ceMul: 3, zone: 'Armor komposit samping' }); mass.armour += (y1 - y0) * (b - a) * d * 1.95; }); }
    if (leoT && Q.amapTris) { addPlate('amapT', tPartA, Q.amapTris, 400 * ad.comD, 'Armor komposit turret', { ceMul: 3 }); mass.armour += areaOf(Q.amapTris) * ad.comD * 1.68; }
      // on any other vehicle, and the thin spaced plates: addarmor.js
    const put = (id, part, G, kind, R, zone) => { if (!R) return; G.push(...R.geo); addPlate(id, part, R.hit, kind === 'sp' ? ad.spT : 360 * ad.comD, zone, kind === 'sp' ? {} : { ceMul: 3 }); mass.armour += R.mass; };
    if (ad.sideH !== 'none' && !leoH) { const E = trackX + tw / 2, wheel = bp.drive === 'wheel', y0 = wheel ? runTop + 0.1 : Math.min(runTop + 0.15, yt - 0.3) - 0.48, y1 = ad.sideH === 'sp' ? Math.min(yt, runTop + 0.6) : yt; let X = E; for (const g of hullG) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)), y = p.getY(i); if (x > X && x < E + 0.22 && y > y0 && y < y1 + 0.02) X = x; } }
      put('addH', 'hull', hullG, ad.sideH, hullAdd(Q, ad.sideH, { tris: hullTris, E, X: X + 0.015, y0, yt: y1, D: ad.sideH === 'sp' ? ad.spD : ad.comD, mm: ad.spT, shelf: runTop + (wheel ? 0.42 : 0.16), mud: runTop + 0.1 }), ad.sideH === 'sp' ? 'Pelat spaced samping' : 'Armor komposit samping'); }
    if (ad.sideT !== 'none' && !leoT) put('addT', tPartA, tGA, ad.sideT, turretAdd(Q, ad.sideT, { tris: turTris, y0: ty0, y1: roofY, free: mw / 2 + 0.07, D: ad.sideT === 'sp' ? ad.spD : ad.comD, mm: ad.spT }), ad.sideT === 'sp' ? 'Pelat spaced turret' : 'Armor komposit turret');
  }
  if (ad.slat) { // bar armour: steel slats ~ 0.35 m off the turret sides & rear and the hull rear; HEAT warheads are crushed or set off early
    const cages = [], joinC = L => ({ geo: L.flatMap(q => q.geo), tris: L.flatMap(q => q.tris) }); if (kit === 't72') cages.push(['slatS', 'hull', hullG, joinC(hullBars(Q, { E: trackX + tw / 2 + 0.2, y0: runTop * 0.72, y1: yt - 0.02, z0: zrT + 0.05, z1: Math.min(zrT + 2.2, zN - 4.68), walls: hullTris }))]);
    if (turTris.some(sideT)) cages.push(['slatT', tPartA, tGA, oT && oT.petals ? joinC(mbtCage(Q, { tz, ty0, H, W: Wt, z: tz - tu.Lr * 1.12, tris: turTris })) : turretCage(Q, turTris, casemate ? [] : turG, ty0 + 0.1, Math.max(ty0 + 0.45, roofY - 0.02))]);
    const tail = hullTris.filter(rearH); if (tail.length) { const hwT = Math.max(...tail.flatMap(t => [t.a, t.b, t.c].map(p => Math.abs(p.x)))), top = Math.max(...tail.flatMap(t => [t.a.y, t.b.y, t.c.y])), low = Math.min(top - 0.35, Math.max(yb + 0.3, top - (kit === 't72' ? 0.56 : 0.75))), wideT = hwT > trackX - tw / 2;
      cages.push(['slatH', 'hull', hullG, tailCage(Q, tail, hullG, hwT - 0.02, low, top - 0.02, wideT ? Math.min(...stations.map(q => q.z - (q.r || q.rr || 0))) - 0.14 : 1e9)]); }
    for (const [id, part, G, c] of cages) { if (!c.tris.length) continue; G.push(...c.geo); addPlate(id, part, c.tris, 6, 'Armor slat', { ceMul: 40 }); mass.armour += areaOf(c.tris) * 0.045; }
  }
  if (ad.spare) { // spare track links on the glacis (and the turret sides): improvised armour
    const tl = hullTris.filter(t => t.cat === 'uf' && t.n.z > 0.3);
    if (tl.length) {
      hullG.push(...tileSurface(tl, () => true, 0.03, 0.2, (p, n) => offHatch(p) ? orientedBox(Math.min(0.5, tw * 0.9), 0.17, 0.05, p, n, DARK) : null).filter(Boolean));
      addPlate('spare', 'hull', offsetTris(tl, () => true, 0.05), 15, 'Rantai cadangan', { bolt: true });
      mass.armour += areaOf(tl) * 0.1;
    }
  }
  // tool boxes on the deck, at the free place nearest to the wanted one: a turning turret, its bustle and what hangs on it
  // sweep a circle there, a fixed superstructure only its own outline. No room left: they hang on the hull sides instead
  let boxInfo = null;
  if (kit) delete mv.box; else if (!truck && !m1H) {
    const yb1 = topAt(bz) + 0.27, lowR = f => { let m = 0; for (const t of turTris) for (const [p, q] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) { if (p.y <= yb1) m = Math.max(m, f(p.x, p.z)); if ((p.y - yb1) * (q.y - yb1) < 0) { const u = (yb1 - p.y) / (q.y - p.y); m = Math.max(m, f(p.x + (q.x - p.x) * u, p.z + (q.z - p.z) * u)); } } return m; };
    let ban = null, R = 0; const xi = bx - 0.13;
    if (casemate) { const X = lowR(x => Math.abs(x)); if (X > xi) { const f = lowR((x, z) => z + 50) - 50, b = 50 - lowR((x, z) => 50 - z); ban = [b, f]; } }
    else { R = Math.max(ringR, lowR((x, z) => Math.hypot(x, z - tz)) + (ad.det ? 0.2 : 0.03));
      for (const g of turG) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) <= yb1) R = Math.max(R, Math.hypot(P.getX(i), P.getZ(i) - tz)); }
      R += 0.04; if (R > xi) { const c = Math.sqrt(R * R - xi * xi); ban = [tz - c, tz + c]; } }
    const lo = zrT + 0.45, hi = zfT - 0.45, cz = !ban || bz + 0.45 < ban[0] || bz - 0.45 > ban[1] ? [bz] : [ban[0] - 0.46, ban[1] + 0.46].filter(z => z >= lo && z <= hi).sort((p, q) => Math.abs(p - bz) - Math.abs(q - bz));
    if (cz.length) { const z = cz[0], y = topAt(z); boxInfo = { side: false, x: bx, z, R, tz, y };
      for (const s of [1, -1]) hullG.push(boxM(0.25, 0.22, 0.9, s * bx, y + 0.11, z, PAINT), boxM(0.26, 0.02, 0.91, s * bx, y + 0.2, z, METAL)); }
    else { // on the side: under the roof's edge, over the running gear, clear of the exhaust
      const E = exhTop && exhTop.deck ? exhTop.box : null, zc = [bz]; for (let d = 0.1; d < 6; d += 0.1) zc.push(bz + d, bz - d);
      for (const z of zc) { if (z < lo || z > hi || E && Math.abs(z - E.z) < E.w / 2 + 0.5) continue;
        const zz = [-0.45, 0, 0.45].map(q => z + q), yr1 = Math.min(...zz.map(topAt)) - 0.05, y = yr1 - 0.11, ws = zz.flatMap(q => [y - 0.11, y, y + 0.11].map(v => wallAt(v, q))), x0 = Math.max(...ws); if (Math.min(...ws) < 0.3 || x0 - Math.min(...zz.map(q => wallAt(y, q))) > 0.15) continue;
        if (trackX + tw / 2 + 0.04 > x0 && y - 0.11 < runTop + 0.06) continue;
        const x = x0 + 0.105, xw = wallAt(y - 0.1, z); boxInfo = { side: true, x, z, R, tz, y: y + 0.11, roof: yr1 + 0.05, box: { y, z, w: 0.96, h: 0.26 } };
        for (const s of [1, -1]) { hullG.push(boxM(0.2, 0.22, 0.9, s * x, y, z, PAINT), boxM(0.215, 0.02, 0.91, s * x, y + 0.09, z, METAL)); for (const q of [-0.3, 0.3]) { const w0 = Math.min(xw, wallAt(y - 0.1, z + q) || xw), bl = x + 0.08 - w0 + 0.03; hullG.push(boxM(bl, 0.025, 0.05, s * (w0 - 0.03 + bl / 2), y - 0.12, z + q, METAL)); } }
        break; } }
    if (boxInfo) { mv.box.p = [boxInfo.x, boxInfo.y + (boxInfo.side ? 0.03 : 0.24), boxInfo.z]; mv.box.v[1] = boxInfo.z - bz0; if (boxInfo.side) mv.box.x = null; } else delete mv.box;
  }
  if (ad.det) { // stowage and fittings on the sides of the hull and the turret (not over reactive armour bricks)
    const seams = f => f.flatMap(q => [['seam', 1, q], ['seam', -1, q]]);
    if (!m1H) hullG.push(...dressSides(hullTris, Math.max(runTop + 0.05, yb + 0.1), [
      ['vent', 1, 0, 0.5, 0.75, 0.36, gc], ['vent', -1, 0, 0.5, 0.75, 0.36, gc], ['lamp', 1, 0.88, 0.25, 0.13, 0.07], ['lamp', -1, 0.88, 0.25, 0.13, 0.07], ['lamp', 1, 0.02, 0.75, 0.13, 0.07], ['lamp', -1, 0.02, 0.75, 0.13, 0.07],
      ['cable', 1, 0.45, 0.86, 2.2, 0.1], ['bin', 1, 0.14, 0.42, 0.85, 0.36], ['tools', 1, 0.42, 0.4, 1.15, 0.24], ['port', 1, 0.28, 0.45, 0.2, 0.2], ['step', 1, 0.62, 0.25, 0.32, 0.05], ['step', 1, 0.62, 0.65, 0.32, 0.05], ['vision', 1, 0.72, 0.6, 0.24, 0.13],
      ['cans', -1, 0.13, 0.45, 0.64, 0.44], ['bin', -1, 0.42, 0.42, 0.95, 0.36], ['cable', -1, 0.4, 0.88, 1.7, 0.1], ['port', -1, 0.27, 0.45, 0.2, 0.2], ['step', -1, 0.62, 0.25, 0.32, 0.05], ['step', -1, 0.62, 0.65, 0.32, 0.05], ['vision', -1, 0.72, 0.6, 0.24, 0.13],
      ...seams([0.08, 0.33, 0.55, 0.78])], [exhTop && exhTop.deck && exhTop.box, boxInfo && boxInfo.box].filter(Boolean))); // (nothing where the exhaust or a tool box hangs)
    if (ad.era === 'none' && !m1T && !oT) { const sy = roofY - 0.08 + 0.05, sz = frontAt(roofY - 0.1) - 0.41, keep = ad.smoke ? [{ y: sy, z: sz, w: 0.42, h: 0.3 }] : [];
      tGA.push(...dressSides(turTris, casemate ? ty0 + 0.04 : ty0 + 0.1, [
        ['rail', 1, 0.45, 0.86, 0.9, 0.06], ['rail', -1, 0.45, 0.86, 0.9, 0.06], ['bin', 1, 0.2, 0.42, 0.75, 0.32], ['roll', -1, 0.22, 0.45, 0.85, 0.22], ['port', 1, 0.55, 0.45, 0.2, 0.2], ['cans', -1, 0.55, 0.4, 0.42, 0.42], ['port', -1, 0.5, 0.45, 0.18, 0.18],
        ['eye', 1, 0.8, 0.8, 0.11, 0.11], ['eye', -1, 0.8, 0.8, 0.11, 0.11], ['eye', 1, 0.06, 0.8, 0.11, 0.11], ['eye', -1, 0.06, 0.8, 0.11, 0.11], ...seams([0.38, 0.68])], keep)); }
    mass.misc += 0.25;
  }
  if (ad.mg && !open) { // commander's heavy machine gun on the cupola
    const at = oT && oT.mg === 'hat' ? hat : cup, mx = at.x, my = at.y + (oT && oT.mg ? 0.42 : 0.35), mz = at.z + (cOut ? 0.5 : 0); // (ahead of the man in the hatch)
    if (!skT) eqG.push(boxM(0.12, 0.14, 0.45, mx, my, mz + 0.05, DARK), cylZ(0.025, 1.15, mx, my + 0.02, mz + 0.78, DARK, 8), cylZ(0.04, 0.3, mx, my + 0.02, mz + 0.35, DARK, 8), cylY(0.025, 0.2, mx, my - 0.15, mz, METAL, 8), boxM(0.18, 0.12, 0.25, mx + 0.16, my - 0.02, mz - 0.05, PAINT));
    mass.misc += 0.06;
  }
  if (ad.smoke && !open && !skT && TU0.type !== 'leo2' && !(oT && oT.petals)) for (const s of [1, -1]) for (let i = 0; i < 4; i++) { // smoke grenade launchers on the turret cheeks
    const gg = new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10); gg.rotateX(Math.PI / 2 - 0.45); gg.rotateY(s * 0.5);
    const zs = frontAt(roofY - 0.1) - 0.35 - Math.floor(i / 2) * 0.17, ys = roofY - 0.08 + (i % 2) * 0.11, /* (tubes 9 cm thick, turned out: closer than this they run into each other) */ far = V(s * 6, roofY - 0.14, zs), l = hitTris(far, V(-s, 0, 0), turTris), sx = l === null ? Wt / 2 - 0.05 : Math.max(0.3, 6 - l) + 0.03; // (against the wall, also of a round turret)
    gg.translate(s * sx, ys, zs); tGA.push(paint(gg, DARK)); if (!i) tGA.push(boxM(0.1, 0.05, 0.36, s * (sx - 0.02), roofY - 0.12, zs - 0.085, METAL));
  }
  // an open mount taken off: nothing of the weapon is left, and its men sit in the vehicle
  function strip() {
    turG.length = 0; mant.length = 0; rams = null; laying = loadAt = helpers = null; for (const k in parts) if (/^(ram|lw|cr)/.test(k)) delete parts[k];
    mant.push(boxM(0.02, 0.02, 0.02, 0, yt - 0.25, tz, DARK)); br = { geo: toModel(boxM(0.02, 0.02, 0.02, 0, yt - 0.25, tz, DARK)), rOut: 0.02 * K, muzzleZ: pivZ * K, pos: [] };
    for (let i = plates.length; i--;) if (plates[i].part !== 'hull') plates.splice(i, 1);
    const D = modules.find(m => m.id === 'driver'), put = (m, x) => { m.part = 'hull'; m.min = D.min.slice(); m.max = D.max.slice(); const a = -D.min[0], b = -D.max[0]; if (x) { m.min[0] = Math.min(a, b); m.max[0] = Math.max(a, b); } };
    for (const id of ['gunner', 'commander', 'loader']) { const m = modules.find(q => q.id === id); if (!m || m.part === 'hull' && !(crewAt[id] && crewAt[id].part === 'turret') && id !== 'gunner') continue; if (m.crew) put(m, true); if (crewAt[id] && (id === 'gunner' || crewAt[id].part === 'turret')) delete crewAt[id]; }
    for (const m of modules) if (!m.crew && (m.part !== 'hull' || ['breech', 'turretDrive', 'ammoRack'].includes(m.id))) { m.part = 'hull'; m.min = [0, yt * K, tz * K]; m.max = [0.001, yt * K + 0.001, tz * K + 0.001]; } // (nothing there to hit)
  }
  // ---------------- more guns, set by the player (xguns-build.js)
  if (bare) strip();
  // the ammunition racks: each can be moved inside the hull, or the turret it is in (bp.off.rkR ready, rkH hull, rkE the extra one: [left, forward] from its usual place)
  for (const [key, id] of [['rkR', 'ammoRack'], ['rkH', 'hullAmmo'], ['rkE', 'hullAmmo2']]) { const m = modules.find(q => q.id === id); if (!m || m.part === 'gun' || m.max[0] - m.min[0] < 0.01) continue;
    const a = m.min.map(v => v / K), b = m.max.map(v => v / K), T = m.part === 'turret', xm = Math.max(T ? Wt / 2 - 0.12 : xin, Math.abs(a[0]), Math.abs(b[0])), z0 = Math.min(a[2], T ? tz - tu.Lr - Math.max(0, bl) + 0.08 : rear), z1 = Math.max(b[2], T ? tz + tuF - 0.25 : front), x = [-xm - a[0], xm - b[0]], z = [z0 - a[2], z1 - b[2]], q = bp.off[key], v = q ? [clampR(q[0], ...x), clampR(q[1], ...z)] : [0, 0];
    if (q) { bp.off[key] = v; m.min[0] += v[0] * K; m.max[0] += v[0] * K; m.min[2] += v[1] * K; m.max[2] += v[1] * K; m.moved = true; if (id === 'ammoRack' && T && (a[2] + b[2]) / 2 + v[1] > tz - tu.Lr + 0.1) m.inside = true; // (out of the bustle: no panels over it)
      if (!T) for (const [o, l] of [['engine', 'mesin'], ['driver', 'kursi pengemudi']]) { const e = modules.find(u => u.id === o); if (e && [0, 1, 2].every(i => Math.min(e.max[i], m.max[i]) - Math.max(e.min[i], m.min[i]) > 0.08)) warn.push(`Rak amunisi menabrak ${l}: geser salah satunya.`); } }
    mv[key] = { v, x, z, p: [(a[0] + b[0]) / 2 + v[0], (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + v[1]] }; }
  const xguns = bp.guns ? buildGuns(bp, Q, { K, boxM, cylX, cylY, cylZ, paint, merge, toModel, PAINT, DARK, METAL, mat, parts, hullG, turG, plates, modules, warn, mv, hullTris, turTris, casemate: !!casemate, openTop: !!open || bp.tur.type === 'open', tz, ty0, yt }) : null;
  // ---------------- a rocket launcher besides (or instead of) the gun: over the turret's roof, or on the hull behind the turret on
  // its own turntable. It stands clear of everything the turret carries, is hinged near its tail and is raised to fire. Over a turret
  // with a gun it is linked to the gun as on the T34 Calliope: a rod from the gun's mantlet, both always at the same elevation
  let addRk = null;
  if (ad.rk !== 'none') {
    const ag = GUNS[ad.rk], own = casemate || ad.rkPos === 'hull', link = !own && !noGun, deck = hullTris.filter(t => t.n.y > 0.3), topOf = (tr, x, z) => { let best = null;
      for (const { a, b, c } of tr) { const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(d) < 1e-9) continue; const l1 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, l2 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d, l3 = 1 - l1 - l2;
        if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue; const y = l1 * a.y + l2 * b.y + l3 * c.y; if (best === null || y > best) best = y; } return best; };
    const onHull = ad.rkPos === 'hull', TZ = turTris.flatMap(t => [t.a.z, t.b.z, t.c.z]), DZ = deck.flatMap(t => [t.a.z, t.b.z, t.c.z]), tr0 = Math.min(...TZ) - (bl > 0.15 ? bl : 0), tr1 = Math.max(...TZ), dz0 = Math.min(...DZ), dz1 = Math.max(...DZ), sf = onHull ? deck : upT, base = (x, z) => topOf(sf, x, z);
    const lo = (onHull ? dz0 : Math.min(...TZ)) + 0.42, hi = (onHull ? dz1 : tr1) - 0.42, zp = clampR((onHull ? dz0 + 0.46 : link ? Math.min(tz, pivZ - 0.45) : tr0 + (bl > 0.15 ? bl : 0) + 0.55) + ad.rkZ, Math.min(lo, hi), Math.max(lo, hi)), TAIL = link ? 1.25 : 0.45;
    // how high: over whatever it could touch, all round when it turns by itself
    const nr = rkCols(ag, bp), nt = rkTiers(ag, bp), RL = 3.5, Q = railGeo(0, 0, ag, nr, RL, nt), len = Q.muzzleZ / K - Q.z0, w = Q.x + 0.05, rMax = Math.hypot(len - TAIL, w); let top = -1;
    for (const q of [...turG, ...(casemate ? hullG : [])]) { const P = q.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y <= top) continue; if (own ? Math.max(0, Math.abs(tz - zp) * (casemate ? 0 : 1) - (casemate ? -Math.hypot(x, z - zp) : Math.hypot(x, z - tz))) < rMax : Math.abs(x) < w && z > zp - TAIL - 0.1 && z < zp + len) top = y; } }
    if (link) { const dn = Math.tan((g.era === 'ww2' ? 8 : 10) * D2R), upA = Math.tan(20 * D2R); top = -1; // it tips with the gun: down over the roof ahead of it, up at the gun's highest with its tail behind
      for (const q of turG) { const P = q.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i) - zp; if (Math.abs(x) < w && z > -TAIL - 0.15 && z < len - TAIL + 0.1) top = Math.max(top, P.getY(i) + (z > 0 ? z * dn : -z * upA)); } } }
    const bs = base(0, zp), y0 = bs === null ? (onHull ? yt : roofY) : bs, py = Math.max(y0 + 0.3, top + 0.16) + ad.rkH, LA = railGeo(py, zp - TAIL - (Q.z0), ag, nr, RL, nt), bx = Math.min(0.54, LA.x - 0.14);
    // the static part: base plate (a turntable when it turns by itself), four braced legs carrying the trunnions
    const tw0 = [], tube = (a, b, rr, col = PAINT) => { const d = V(0, 0, 0).subVectors(b, a), q = new THREE.CylinderGeometry(rr, rr, d.length(), 10); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(0.5); q.translate(m.x, m.y, m.z); tw0.push(paint(q, col)); };
    if (own) { hullG.push(cylY(0.45, 0.08, 0, y0 + 0.03, zp, PAINT, 30)); tw0.push(cylY(0.41, 0.05, 0, y0 + 0.09, zp, METAL, 30)); }
    const foot = (x, z) => { if (own) return y0 + 0.1; const y = base(x, z); return y === null ? y0 : y; }, fx = own ? 0.27 : bx, fz1 = own ? 0.27 : 0.36; // (slim on the hull: the turret has to get past it)
    // or two posts up the turret's sides (T34 Calliope), bolted to its walls, with the trunnion shaft across the roof
    const side = !own && ad.rkM === 'side'; let xt = bx + 0.05;
    if (side) {
      const wall = (y, z) => { let m = 0; for (const { a, b, c } of turTris) { const d = (b.z - c.z) * (a.y - c.y) + (c.y - b.y) * (a.z - c.z); if (Math.abs(d) < 1e-9) continue; const l1 = ((b.z - c.z) * (y - c.y) + (c.y - b.y) * (z - c.z)) / d, l2 = ((c.z - a.z) * (y - c.y) + (a.y - c.y) * (z - c.z)) / d, l3 = 1 - l1 - l2; if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue; m = Math.max(m, Math.abs(l1 * a.x + l2 * b.x + l3 * c.x)); } return m; };
      const yA = ty0 + H * 0.3, yB = ty0 + H * 0.72, zs = [zp - 0.2, zp + 0.2]; xt = Math.max(bx + 0.05, ...zs.flatMap(z => [wall(yA, z), wall((yA + yB) / 2, z), wall(yB, z)])) + 0.07;
      for (const s of [1, -1]) { for (const z of zs) { tw0.push(boxM(0.07, py - 0.12 - yA + 0.1, 0.09, s * xt, (py - 0.12 + yA - 0.1) / 2, z, PAINT)); for (const y of [yA, yB]) { const x = Math.max(0.1, wall(y, z)) - 0.04; tw0.push(boxM(xt - x + 0.03, 0.1, 0.12, s * (x + xt) / 2, y, z, PAINT), cylX(0.03, 0.03, s * (xt + 0.045), y, z, METAL, 8)); } }
        tw0.push(boxM(0.06, 0.1, 0.46, s * xt, yA + 0.02, zp, PAINT), boxM(0.06, 0.08, 0.46, s * xt, (py + yB) / 2, zp, PAINT), boxM(0.08, 0.22, 0.3, s * xt, py - 0.05, zp, PAINT), cylX(0.09, 0.12, s * xt, py, zp, METAL, 18)); tube(V(s * xt, yB, zp - 0.2), V(s * xt, (py + yB) / 2, zp + 0.2), 0.02); }
      tw0.push(boxM(0.14, 0.24, 0.2, xt + 0.08, yB + 0.2, zp - 0.05, DARK)); // junction box
    } else {
    for (const s of [1, -1]) {
      const h = V(s * bx, py, zp), a = V(s * fx, foot(s * fx, zp - fz1), zp - fz1), b = V(s * fx, foot(s * fx, zp + fz1), zp + fz1);
      tube(a, h, 0.036); tube(b, h, 0.036); tube(V(s * fx, Math.max(a.y, b.y) + 0.05, zp - fz1), V(s * fx, Math.max(a.y, b.y) + 0.05, zp + fz1), 0.03);
      if (py - y0 > 0.5) { const k = 0.5, la = a.clone().lerp(h, k), lb = b.clone().lerp(h, k); tube(la, lb, 0.022); }
      tw0.push(cylX(0.075, 0.09, s * bx, py, zp, METAL, 16)); if (!own) for (const q of [a, b]) tw0.push(boxM(0.16, 0.05, 0.16, q.x, q.y + 0.01, q.z, METAL)); }
    { const ym = (y0 + py) / 2; tube(V(-fx, y0 + 0.12, zp - fz1), V(bx, py - 0.05, zp), 0.02); tube(V(fx, y0 + 0.12, zp - fz1), V(-bx, py - 0.05, zp), 0.02); if (py - y0 > 0.5) tw0.push(boxM(0.2, 0.24, 0.16, fx + 0.02, ym - 0.1, zp - 0.3, DARK)); } // cross braces, junction box
    }
    // the part that is raised: two beams under the rails, posts, the elevating arcs
    const fr = [LA.geo], bm = [], bl1 = Math.min(2.5, len * 0.8);
    for (const s of [1, -1]) { bm.push(boxM(0.06, 0.09, bl1, s * bx, py, zp - TAIL + 0.1 + bl1 / 2, PAINT)); for (const f of [0.12, 0.5, 0.92]) bm.push(boxM(0.05, LA.post, 0.05, s * bx, py + LA.post / 2, zp - TAIL + 0.1 + bl1 * f, PAINT)); }
    for (const f of [0.02, 0.5, 0.98]) bm.push(boxM(2 * bx, 0.06, 0.06, 0, py, zp - TAIL + 0.1 + bl1 * f, PAINT)); bm.push(cylX(side ? 0.05 : 0.04, side ? 2 * xt : 2 * bx + 0.16, 0, py, zp, METAL, 14));
    // the linkage: a clamp round the gun's root, a lug under the rails at the same place seen from the trunnions, a rod between them.
    // The four pivots make a parallelogram, so the rod only shifts and the launcher's angle is exactly the gun's
    let rod = null;
    if (link) {
      const S = br.geo.attributes.position, radAt = z => { let r = 0.05; for (let i = 0; i < S.count; i++) if (Math.abs(S.getZ(i) / K - z) < 0.16) r = Math.max(r, Math.hypot(S.getX(i) / K - gX, S.getY(i) / K - gy)); return Math.min(r, cal * 1.6 + 0.05); };
      const P = turTris.flatMap(t => [[t.a, t.b], [t.b, t.c], [t.c, t.a]]).flatMap(([a, b]) => Array.from({ length: 9 }, (_, i) => a.clone().lerp(b, i / 9))).concat(turG.flatMap(q => { const p = q.attributes.position; return Array.from({ length: Math.ceil(p.count / 3) }, (_, i) => V(p.getX(i * 3), p.getY(i * 3), p.getZ(i * 3))); })).filter(v => Math.abs(v.x - gX) < 0.35 && v.y > gy);
      const E = [-(g.era === 'ww2' ? 8 : 10), 0, 10, 20].map(a => a * D2R), dY = py - gy, dZ = zp - pivZ, end = Math.max(0.5, Math.min(len - TAIL - 0.3, br.muzzleZ / K - pivZ - 0.3)); let o = null;
      for (let oz = Math.min(end, mz1 - pivZ + 0.12); ; oz += 0.05) { const oy = radAt(pivZ + oz) + 0.09; o = [oy, oz]; if (oz >= end) break;
        if (E.every(e => { const ay = gy + oy * Math.cos(e) + oz * Math.sin(e), az = pivZ + oz * Math.cos(e) - oy * Math.sin(e); return P.every(v => { const t = (v.z - az) / (Math.abs(dZ) < 0.05 ? -0.05 : dZ); return t <= 0 || t >= 1 || v.y < ay + dY * t - 0.07; }); })) break; }
      const [oy, oz] = o, A = V(gX, gy + oy, pivZ + oz), B = V(gX, py + oy, zp + oz), gs1 = [], keep = tw0.length, bh = LA.lo - py;
      gs1.push(cylZ(oy - 0.03, 0.2, gX, gy, A.z, PAINT, 22)); for (const s of [1, -1]) gs1.push(boxM(0.03, 0.17, 0.12, gX + s * 0.06, A.y - 0.03, A.z, PAINT), boxM(0.05, 0.06, 0.16, gX + s * (oy + 0.0), gy, A.z, METAL)); gs1.push(cylX(0.022, 0.2, gX, A.y, A.z, METAL, 10));
      mant.push(...gs1);
      // on the launcher: a cross tube between the beams with the lug, the beams reach that far
      const zb = zp - TAIL + 0.1 + bl1; if (B.z > zb - 0.05) for (const s of [1, -1]) bm.push(boxM(0.06, 0.09, B.z - zb + 0.1, s * bx, py, (zb + B.z) / 2 + 0.02, PAINT));
      bm.push(boxM(2 * bx, 0.07, 0.07, 0, py, B.z, PAINT)); for (const s of [1, -1]) bm.push(boxM(0.03, oy + 0.06, 0.1, gX + s * 0.06, py + oy / 2, B.z, PAINT)); bm.push(cylX(0.022, 0.2, gX, B.y, B.z, METAL, 10));
      const u = B.clone().sub(A), at = f => A.clone().addScaledVector(u, f); tube(A, B, 0.032, METAL); tube(at(0.1), at(0.62), 0.05); tube(at(0.6), at(0.65), 0.062, METAL); // rod with the length adjuster's sleeve
      parts.lnL = { geos: [{ geo: toModel(merge(tw0.splice(keep))), mat, mi: 0 }] }; rod = V(0, oy * K, oz * K); }
    fr.push(toModel(merge(bm)));
    parts.lnT = { geos: [{ geo: toModel(merge(tw0)), mat, mi: 0 }] }; parts.lnF = { geos: fr.map(geo => ({ geo, mat, mi: 0 })) };
    { const q = rocketGeo(ag.rk); q.scale(K, K, K); parts.lnR = { geos: [{ geo: q, mat, mi: 0 }] }; }
    const n = LA.pos.length, x = LA.x * K, m = 0.22 + nr * nt * (ag.rk.lay === 'cell' ? 0.06 : ag.rk.lay === 'twin' ? 0.015 : ag.rk.lay === 'tube' ? 0.004 : 0.05) + n * ag.rk.kg / 1000; mass.launcher = m;
    plates.push({ id: 'launcher', part: 'launcher', min: [-x, LA.lo * K, LA.z0 * K], max: [x, LA.hi * K, LA.muzzleZ], t: { f: 6, b: 6, s: 6, u: 6, d: 6 }, type: 'ext', module: 'launcher', zone: 'Peluncur roket' });
    addRk = { id: ad.rk, short: ag.short, n, rk: ag.rk, blastMul: ag.heP, reload: ag.reload * 1.5 * rkPace(ag, n).reload, ripple: rkPace(ag, n).ripple, pos: LA.pos, y: LA.y * K, z0: LA.z0 * K, muzzleZ: LA.muzzleZ, pivot: V(0, py * K, zp * K), own, onHull, link, rod, top: LA.hi, m, z: zp, py };
    // standing on the hull it is in the turret's way: how far round the turret gets before its body or the gun touches it (null: all the way)
    if (onHull && !casemate) {
      const D = zp - tz, rb = 0.47, rg = Math.max(rb, Math.hypot(TAIL, LA.x)) + br.rOut / K, gl = noGun ? 0 : br.muzzleZ / K - tz, pts = [], put = (x, y, z) => { if (y > y0 + 0.02 && Math.hypot(x, z - zp) > rb) pts.push([x, z - tz]); };
      for (const { a, b, c } of turTris) for (const [p, q] of [[a, b], [b, c], [c, a]]) for (let i = 0; i < 8; i++) { const f = i / 8; put(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f, p.z + (q.z - p.z) * f); }
      for (const g of turG) { const P = g.attributes.position; for (let i = 0; i < P.count; i += 3) put(P.getX(i), P.getY(i), P.getZ(i)); }
      const hits = th => { for (const s of [1, -1]) { const S = Math.sin(s * th), C = Math.cos(th); for (const [x, z] of pts) if (Math.hypot(x * C + z * S, z * C - x * S - D) < rb) return true;
        if (gl > 0) { const ox = gX * C, oz = -gX * S, t = clampR(-ox * S + (D - oz) * C, 0, gl); if (t > 0.6 && Math.hypot(ox + S * t, oz + C * t - D) < rg) return true; } } return false; };
      addRk.lim = null; for (let d = 1; d <= 180; d++) if (hits(d * D2R)) { addRk.lim = Math.max(10, d - 2) * D2R; break; }
      if (addRk.lim && addRk.lim < 100 * D2R) warn.push(`Turret hanya bisa berputar ±${Math.round(addRk.lim / D2R)}°, terhalang peluncur roket: kecilkan bustle atau majukan turret.`);
    }
  }
  if (mnt === 'malka' && !truck) { // the raised body along both edges of the deck: engine louvres behind the cab, then stowage lockers
    const za = (wideC ? wideC.z0 : zfT) - 0.02, zb = Math.min(za - 1, tz + tu.ring / 2 + 0.1), xo = hw(yt) + 0.02, bw = Math.min(0.44, xo - 0.5), hb = 0.4, zm = za - (za - zb) * 0.42;
    if (bw > 0.15) for (const s of [1, -1]) { const x = s * (xo - bw / 2), xf = s * (xo + 0.006); hullG.push(boxM(bw, hb, za - zb, x, yt + hb / 2 - 0.02, (za + zb) / 2, PAINT), boxM(0.02, hb * 0.55, za - zm - 0.3, xf, yt + hb * 0.5, (za + zm) / 2, DARK));
      for (let i = 0; i < 5; i++) hullG.push(boxM(0.035, 0.012, za - zm - 0.3, xf, yt + hb * (0.28 + i * 0.11), (za + zm) / 2, PAINT, 0, 0));
      const n = 3, st = (zm - zb) / n; for (let i = 0; i < n; i++) { const z = zb + st * (i + 0.5); hullG.push(boxM(0.016, hb * 0.72, st - 0.08, xf, yt + hb * 0.48, z, PAINT), boxM(bw - 0.06, 0.02, st - 0.06, x, yt + hb - 0.012, z, PAINT), boxM(0.03, 0.05, 0.1, xf, yt + hb * 0.72, z, METAL)); for (const k of [-0.3, 0.3]) hullG.push(cylZ(0.014, 0.09, xf, yt + hb * 0.86, z + k * st, METAL, 8)); } }
    mass.misc += 0.5; }
  if (mnt && !karl && !flak && !truck) { const s = spgSpade(Q, mnt, { W, yb, zT: Math.min(zR0, zrT), yt }); hullG.push(...s.fixed); spade = { g: s.g, pivot: V(0, s.y * K, s.z * K), len: s.len, y: s.y }; mass.misc += 0.9; }
  if (f88 && ntOwn && pk.spade) { const S = packSpade(Q, pk.id, h, trackX + tw / 2); spade = { g: S.g, pivot: V(S.at[0] * K, S.at[1] * K, S.at[2] * K), down: S.down, foot: S.foot }; if (S.rams.length) { const R = ramSet(Q, S.rams, [S.at[1], S.at[2]], [0, -S.down / D2R], K); spade.rams = R; hullG.push(...R.fix); S.g.push(...R.tip); } const F = S.foot; if (F && F.rams.length) { const R = ramSet(Q, F.rams, [F.at[1], F.at[2]], [0, -F.flat / D2R], K); F.set = R; S.g.push(...R.fix); F.g.push(...R.tip); } }
  const lk = f88 && ntOwn && f88.lock ? packPlace(h.cab, h, trackX + tw / 2)(0, 0, (pk.px.c - f88.lock) / pk.px.s)[2] : null; // (where its own drawing has the barrel's rest)
  if (drum || lk !== null || mnt && !karl && !flak && !truck || g.howitzer && !open && !casemate && !truck && !(oT && oT.pack)) { // as on the FV4005: the barrel's travel lock, and (the drum gun) a blade at the tail
    // it stands on the edge of the front plate and holds the barrel at elevation 0; Tank.lockUpdate folds it forward on the plate
    const shut = !open, back = !!wideC, zF = lk !== null ? lk : back ? wideC.z0 - 0.35 : shut ? zfT + (L / 2 - zfT) * 0.62 : zfT - 0.07, yF = lk !== null ? topAt(lk) + 0.01 : shut ? yt - (zF - zfT) / Math.tan(Math.max(0.3, h.ufA * D2R)) + 0.05 : yt + 0.05, H = gy - yF, /* (a turret's gun: half-way down the sloping plate, folded back up it) */ lean = mnt === 'koksan' ? 0.38 : back || lk !== null ? 0 : 0.2, /* (behind a wide cab it stands upright and folds to the rear) */ R = H / Math.cos(lean), zc = zF + H * Math.tan(lean), zs = new Map(), bp0 = br.geo.attributes.position;
    for (let i = 0; i < bp0.count; i++) { const z = Math.round(bp0.getZ(i) / K * 100) / 100, r = Math.hypot(bp0.getX(i) / K - gX, bp0.getY(i) / K - gy); zs.set(z, Math.max(zs.get(z) || 0, r)); }
    const Z = [...zs.keys()].sort((p, q) => p - q), z0 = Z.filter(z => z <= zc).pop(), z1 = Z.find(z => z > zc);
    if (H > (lk !== null ? 0.12 : 0.3) && H < 2.4 && zc > pivZ + 1.42 && z0 !== undefined && z1 !== undefined && br.muzzleZ / K > zc + 0.3) {
      const r = Math.max(zs.get(z0), zs.get(z1)) + 0.012, ro = r + 0.05, hw = lk !== null ? 0.14 : Math.min(0.38, h.W * 0.2), g = [], up = q => { q.rotateX(lean); q.translate(gX, yF, zF); g.push(q); }, ringAt = q => { q.translate(gX, gy, zc); return q; };
      const top = R - r * 0.82, half = (a0, wd) => { const s = new THREE.Shape(); s.absarc(0, 0, ro, a0, a0 + Math.PI, false); s.absarc(0, 0, r, a0 + Math.PI, a0, true); const e = new THREE.ExtrudeGeometry(s, { depth: wd, bevelEnabled: false, curveSegments: 14 }); e.translate(0, 0, -wd / 2); const o = e.index ? e.toNonIndexed() : e; return paint(o, PAINT); };
      for (const s of [1, -1]) { const x1 = r * 0.72, l = Math.hypot(hw - x1, top), an = Math.atan2(hw - x1, top), leg = (rr, a, b, c) => { const q = new THREE.CylinderGeometry(rr, rr, (b - a) * l, 12); q.translate(0, (a + b) / 2 * l, 0); q.rotateZ(s * an); q.translate(s * hw, 0, 0); up(paint(q, c)); };
        leg(0.036, 0, 0.56, PAINT); leg(0.026, 0.5, 1, METAL); leg(0.05, 0.5, 0.58, PAINT); // two tubes sliding in each other, with a collar
        const pin = new THREE.CylinderGeometry(0.045, 0.045, 0.16, 12); pin.rotateZ(Math.PI / 2); pin.translate(s * hw, 0, 0); up(paint(pin, METAL));
        hullG.push(boxM(0.03, 0.13, 0.13, gX + s * hw + 0.075, yF - 0.01, zF, PAINT), boxM(0.03, 0.13, 0.13, gX + s * hw - 0.075, yF - 0.01, zF, PAINT)); }
      up(boxM(2 * (hw + (r * 0.72 - hw) * 0.42), 0.035, 0.035, 0, top * 0.42, 0, METAL));
      const low = ringAt(half(Math.PI, 0.1)), cap = ringAt(half(0, 0.09)); g.push(low, boxM(0.07, 0.09, 0.11, gX - ro - 0.025, gy - 0.03, zc, PAINT), boxM(0.07, 0.09, 0.11, gX + ro + 0.025, gy - 0.03, zc, PAINT));
      const bolt = new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8); bolt.translate(gX + ro + 0.03, gy + 0.03, zc);
      tlock = { g, cap: [cap, boxM(0.07, 0.05, 0.1, gX + ro + 0.025, gy + 0.045, zc, PAINT), boxM(0.07, 0.05, 0.1, gX - ro - 0.025, gy + 0.045, zc, PAINT), paint(bolt, METAL)], pivot: V(gX * K, yF * K, zF * K), hinge: V((gX - ro - 0.025) * K, (gy + 0.02) * K, zc * K), down: lk !== null ? 2.7 : shut ? -(h.ufA * D2R + lean - 0.05) : back ? -(Math.PI / 2 - 0.05) : Math.PI - h.ufA * D2R - lean - 0.03 };
    }
    if (drum) { const w = h.W * 1.35, zb = -L / 2 - 0.1, yB = yb + 0.36;
    hullG.push(boxM(w, 0.34, 0.035, 0, yB + 0.22, zb - 0.12, PAINT, 0, 0.35), boxM(w, 0.3, 0.035, 0, yB - 0.06, zb - 0.28, PAINT, 0, 0.8), boxM(w, 0.05, 0.06, 0, yB + 0.4, zb - 0.06, PAINT));
    for (let i = 0; i < 9; i++) hullG.push(boxM(0.025, 0.1, 0.3, (i - 4) * w / 8.6, yB - 0.08, zb - 0.32, PAINT, 0, -0.77));
    for (const s of [1, -1]) hullG.push(boxM(0.1, 0.1, 0.42, s * h.W * 0.36, yB + 0.22, zb + 0.06, METAL)); }
  }
  if (g.howitzer && !open && !casemate && tu.H > 1.1 && !(oT && oT.pack)) for (const s of [1, -1]) { // the big door in a howitzer turret's side, with its hinges, handle and pistol port
    const o = V(s * 4, ty0 + tu.H * 0.5, tz + tu.Lf * 0.36), ray = new THREE.Ray(o, V(-s, 0, 0)), hit = V(0, 0, 0); let best = null;
    for (const t of turTris) if (ray.intersectTriangle(t.a, t.b, t.c, false, hit) && (!best || hit.distanceTo(o) < best.d)) best = { d: hit.distanceTo(o), p: hit.clone(), n: t.n.clone() }; if (!best || Math.abs(best.n.x) < 0.7) continue;
    const n = best.n.clone(); if (n.x * s < 0) n.negate(); const u = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), w = u.clone().cross(n), at = (a, b, c) => best.p.clone().addScaledVector(w, a).addScaledVector(u, b).addScaledVector(n, c), hd = tu.H * 0.72, B = (ww, hh, d, a, b, c, col) => turG.push(orientedBox(ww, hh, d, at(a, b, c), n, col));
    B(0.74, hd, 0.02, 0, 0, 0.008, DARK); B(0.7, hd - 0.04, 0.05, 0, 0, 0.02, PAINT); for (const b of [-0.3, 0.3]) B(0.16, 0.07, 0.07, -0.34, b * hd, 0.03, METAL); B(0.16, 0.03, 0.05, 0.22, 0, 0.07, METAL); B(0.13, 0.13, 0.04, 0, hd * 0.28, 0.05, PAINT); B(0.05, 0.05, 0.05, 0, hd * 0.28, 0.06, METAL); }
  // ---------------- parts (model units)
  const ST = oT && oT.pack === 'sturmtiger' && casemate ? stKit(Q, tu, { ty0, tz }) : null; if (ST) { hullG.push(...ST.G.fix); for (const k of ['door', 'door2', 'rear', 'mast', 'jib', 'crank', 'hook', 'tray', 'trayleg', 'room']) parts['st' + k] = { geos: [{ geo: toModel(merge(ST.G[k])), mat, mi: 0, ...(/room|tray/.test(k) ? { plain: true, noShadow: true } : {}) }] }; } // its loading gear (stload.js)
  const holed = (g, own) => { if (ST && own) g = ST.cut(g); if (!well || !own) return g; const c = cutHatch(g, cup.x, cup.z, rmI, well.y - well.d - 0.01, well.y + 0.004); return merge([c, wellGeo(cup.x, well.y, cup.z, rmI, well.d)]); }; // (the way down through the commander's hatch)
  const pit = pk && pk.pit && oT && oT.open && TU0.type === h.cab ? pk.pit : null, pitted = g => pit && pit[1] ? merge([cutHatch(g, 0, tz, pit[0], ty0 - 0.03, yt + 0.06), wellGeo(0, yt + 0.04, tz, pit[0], pit[1])]) : g; // under an open turret one looks down into the hull
  const bay = pk && pk.bay ? g => { const C = packPlace(h.cab, h, trackX + tw / 2), [x, y, a] = C(pk.bay.x, pk.yt, (pk.px.c - pk.bay.z[0]) / pk.px.s), b = C(0, 0, (pk.px.c - pk.bay.z[1]) / pk.px.s)[2]; return cutPrism(g, [[1, 0, x], [-1, 0, x], [0, 1, a], [0, -1, -b]], y - 0.05, y + 0.05); } : g => g; // (a half-track's open compartment)
  // a gun set down between its two chassis: these become parts of their own, and what turns with the gun joins the turret (emplace.js)
  const emp = pk && pk.emplace && belt && belt.back ? pk.emplace : null; if (emp) { const q = splitGeo(hullG, emp.cut), one = g => ({ geos: [{ geo: toModel(merge(g)), mat, mi: 0 }] }), e = packEmplace(Q, pk.id); hullG.length = 0; hullG.push(...q.base); turG.push(...q.up); parts.chA = one(q.A); parts.cr = one(q.cr); parts.chB = one(q.B); for (const k in e) parts[k] = one(e[k]); }
  const fold = pk && pk.fold && belt ? packFold(Q, pk.id, h, trackX + tw / 2) : null; if (fold) for (const k in fold) parts['fd_' + k] = { geos: [{ geo: toModel(merge(fold[k].geo)), mat, mi: 0 }] };
  if (pk && pk.body) for (const g of hullG) repaint(g, pk.body); // (a civil colour: every fitting on the body as well)
  const gm = crewAt.gunner, legs = !gm || gm.pose !== 'mg' ? [] : gm.part === 'hull' || !mgP ? [[gm.p[0], gm.p[2]]] : [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4, x = gm.p[0] - gX, z = gm.p[2] - pivZ; return [gX + x * Math.cos(a) + z * Math.sin(a), pivZ - x * Math.sin(a) + z * Math.cos(a)]; }); // (he goes round with his gun)
  if (pk && !Q.cab) { const L = glaze(hullG, Q, !!Q.ctl, legs); if (L) parts.winGlass = { geos: [{ geo: toModel(merge(L)), mat: pane(), mi: 0, noShadow: true }] }; } // (the windows: clear glass)
  parts.hull = { geos: [{ geo: toModel(bay(pitted(holed(merge(hullG), casemate && !emp)))), mat, mi: 0 }] };
  if (Q.cab) { const one = (g, m, x) => ({ geos: [{ geo: toModel(merge(g)), mat: m, mi: 0, ...x }] }); parts.cabIn = one(Q.cab.in, mat, { plain: true, noShadow: true }); parts.cabGlass = one(Q.cab.glass, pane(), { noShadow: true }); parts.cabShut = one(Q.cab.shut, mat); }
  if (rec) for (const k in rec.parts) parts['rc_' + k] = { geos: [{ geo: toModel(merge(rec.parts[k])), mat, mi: 0 }] };
  const ctl = Q.ctl || Q.cab && Q.cab.ctl; if (ctl) for (const k in ctl.geos) parts[k] = { geos: [{ geo: toModel(merge(ctl.geos[k])), mat, mi: 0, plain: true, noShadow: true }] }; // (what the driver moves)
  if ((karl || strv) && drive !== 'wheel') for (const [g0, j, s, f] of (karl ? karlArms : strvArms)(Q, { trackX, tw, road: roadZ, wheelY: trackT + wheelR, top: Math.min(ys, trackT + wheelR + 0.72), W })) { const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position, w = new Float32Array(P.count * 2); for (let k = 0; k < P.count; k++) { w[k * 2] = 2 * j + (s > 0 ? 0 : 1); w[k * 2 + 1] = f(P.getY(k), P.getZ(k)); } g.setAttribute('aArm', new THREE.BufferAttribute(w, 2)); armG.push(g); }
  if (armG.length) parts.arms = { geos: [{ geo: toModel(merge(armG)), mat, mi: 0 }] };
  // a gun open to the rear with its rounds in racks along the walls: the layer on his seat beside it, the loader behind it on the platform
  const shelf = casemate && pk && pk.tur && pk.tur.shelf && casing0 && TU0.type === pk.id ? pk.tur.shelf : null;
  if (shelf) { const f = packMap(TU0, { ty0, tz }), at = q => f(...q), Sg = at(shelf.gunner), Sl = at(shelf.loader), W2 = layingGear(Q, Sg, Sg[1] - 0.42).wheels;
    const put = (id, pose, part, q, hi) => { const m = modules.find(v => v.id === id); if (!m || !m.crew) return; m.part = part; m.min = [q[0] - 0.22, q[1], q[2] - 0.2].map(v => v * K); m.max = [q[0] + 0.22, q[1] + hi, q[2] + 0.25].map(v => v * K); if (pose) crewAt[id] = { pose, part, p: q, yaw: 0 }; };
    put('gunner', 'gunner', 'turret', Sg, 0.95); put('loader', 'loader', 'hull', Sl, 1.65); delete crewAt.commander; put('commander', null, 'hull', [shelf.commander[0], yb + 0.3, shelf.commander[1]], 0.9);
    laying = W2.map(({ geo, ...w }, i) => { parts['lw' + i] = { geos: [{ geo: toModel(merge(geo)), mat, mi: 0 }] }; return { ...w, p: at(shelf.wheels[i]) }; });
    loadAt = { kind: 'shelf', hull: true, S: shelf.S.map(at), C: [], step: [...at(shelf.step), shelf.stepW], rear: at([0, 0, shelf.rear])[2] - pivZ }; }
  // the spent cases' way out: a port in the turret's wall as wide as the gun needs, or the howitzer's open breech
  let port = null; const casing = rkt || noGun || bare || mgun || bp.gun.id === 'rw61' || f88 && f88.auto ? null : casingOf(g);
  if (casing && open) { const q = howitzerGeo(cal, PAINT, METAL, cal * 1.22), mv3 = l => { const o = merge(l); o.translate(0, gy, pivZ + (f88 ? f88.bz : flak ? FLAK_BZ : 0)); return toModel(o); }; parts.hring = mv3(q.ring); if (drum) { q.tray = drumGeo('tray', cal, PAINT, METAL); q.drum = drumGeo('drum', cal, PAINT, METAL); parts.hslide = { geos: [{ geo: toModel(merge(drumGeo('slide', cal, PAINT, METAL))), mat, mi: 0 }] }; } for (const k of drum ? ['block', 'tray', 'drum'] : karl ? [] : flak ? ['block'] : ['block', 'tray']) parts['h' + k] = { geos: [{ geo: mv3(q[k]), mat, mi: 0 }] }; }
  else if (casing) {
    const pos = l => l.filter(Boolean).map(q => (q.index ? q.toNonIndexed() : q).attributes.position.array), wall = [Float32Array.from(turTris.flatMap(t => [t.a, t.b, t.c].flatMap(p => [p.x, p.y, p.z])))];
    const P = oT && oT.open ? null : findPort([...pos(casemate ? [...hullG, ...turG] : turG), ...(oT && oT.pack ? pos([cylY(rmO + 0.06, 0.2, cup.x, cup.y + 0.12, cup.z, PAINT, 16)]) : []), ...wall], wall, casing.cal, { y: ty0 + H * 0.56, z: pk && pk.portZ ? tz + (pk.px.c - pk.portZ) / pk.px.s - pk.tz : Math.max(pivZ - 0.75 - cal * 4, zMid - 0.45) });
    if (P) { const q = portGeo(P, PAINT, METAL); (casemate ? hullG : turG).push(...q.fix); parts.port = { geos: [{ geo: toModel(merge(q.flap)), mat, mi: 0 }] }; port = { p: P.p.multiplyScalar(K), n: P.n, r: P.r, roof: P.roof, hinge: q.hinge.multiplyScalar(K), axis: q.axis, sign: q.sign }; }
    if (casemate && P) parts.hull = { geos: [{ geo: toModel(pitted(holed(merge(hullG), true))), mat, mi: 0 }] };
  }
  parts.turret = { geos: [{ geo: toModel(holed(merge(turG.length ? turG : [oT && oT.open ? boxM(0.02, 0.02, 0.02, 0, ty0 - 0.1, tz, PAINT) : bare ? boxM(0.02, 0.02, 0.02, 0, yt - 0.25, tz, DARK) : boxM(0.2, 0.2, 0.2, 0, ty0 + 0.2, tz, DARK)]), !casemate && !skT)), mat, mi: 0 }] };
  parts.mantlet = { geos: [{ geo: toModel(merge(mant)), mat, mi: 0 }] };
  parts.barrel = { geos: [{ geo: br.geo, mat, mi: 0 }] }; if (parts.hring) { parts.barrel.geos.push({ geo: parts.hring, mat, mi: 0 }); delete parts.hring; }
  if (mis && mis.one && !bare) { const q = rocketGeo(mis.rk); q.translate(0, ...(mis.at || RHEIN_AT)); q.rotateX(-mis.tilt); q.scale(K, K, K); parts.rocket = { geos: [{ geo: q, mat, mi: 0 }], pos: [V(gX, gy, pivZ).multiplyScalar(K)] }; } // the one rocket on its ramp
  if (pk && pk.post) { const J = packPost(Q, pk.id, h, trackX + tw / 2); parts.radar = { geos: [{ geo: toModel(merge(J.radar)), mat, mi: 0 }], pivot: V(...J.at).multiplyScalar(K) }; J.noses.forEach((g, i) => { parts['kam' + i] = { geos: [{ geo: toModel(merge(g)), mat, mi: 0 }] }; }); }
  if (pk && pk.jacks) { const J = packJacks(Q, pk.id, h, trackX + tw / 2); parts.jacks = { geos: [{ geo: toModel(merge(J.g)), mat, mi: 0 }], drop: J.drop * K }; }
  if (pk && pk.legs) packLegs(Q, pk.id, h, trackX + tw / 2).forEach((L, i) => { const at = V(...L.at).multiplyScalar(K), end = V(...L.end).multiplyScalar(K); parts['leg' + i] = { geos: [{ geo: toModel(merge(L.leg)), mat, mi: 0 }], pivot: at, q: L.q }; parts['foot' + i] = { geos: [{ geo: toModel(merge(L.foot)), mat, mi: 0 }], pivot: end, q: L.f }; });
  if (MG && MG.jacks && !bare) { parts.jacks = { geos: [{ geo: toModel(merge(MG.jacks)), mat, mi: 0 }], drop: MG.drop * K }; MG.clamps.forEach((c, i) => { parts['clamp' + i] = { geos: [{ geo: toModel(merge(c.geo)), mat, mi: 0 }], pivot: c.p.clone().multiplyScalar(K), open: c.a, ax: c.ax }; }); } // (Scud-B: jacks and clamps move by themselves)
  if (pkOwn && !bare && LOADERS[h.cab]) { const L = LOADERS[h.cab](Q); for (const n in L) parts['ld_' + n] = { geos: [{ geo: toModel(merge(L[n])), mat, mi: 0 }] }; } // (what loads it: bigload.js)
  if (rkt && !bare) { const q = rocketGeo(g.rk); q.scale(K, K, K); parts.rocket = { geos: [{ geo: q, mat, mi: 0 }], pos: br.pos }; }
  if (tlock) { const T = { pivot: tlock.pivot, hinge: tlock.hinge, down: tlock.down }; parts.tlock = { geos: [{ geo: toModel(merge(tlock.g)), mat, mi: 0 }], ...T }; parts.tlcap = { geos: [{ geo: toModel(merge(tlock.cap)), mat, mi: 0 }] }; }
  if (spade && spade.rams) for (const k in spade.rams.parts) parts['sram' + k] = { geos: [{ geo: toModel(merge(spade.rams.parts[k])), mat, mi: 0 }] };
  if (spade && spade.foot) { const F = spade.foot; parts.spadeFoot = { geos: [{ geo: toModel(merge(F.g)), mat, mi: 0 }], pivot: V(...F.at).multiplyScalar(K), flat: F.flat, rams: F.set ? F.set.rams : null }; if (F.set) for (const k in F.set.parts) parts['fram' + k] = { geos: [{ geo: toModel(merge(F.set.parts[k])), mat, mi: 0 }] }; }
  if (spade) parts.spade = { geos: [{ geo: toModel(merge(spade.g)), mat, mi: 0 }], pivot: spade.pivot, rams: spade.rams ? spade.rams.rams : null, down: spade.down !== undefined ? spade.down : -(Math.PI - Math.acos(Math.min(1, (spade.y + 0.06) / spade.len))) }; // angle that puts its edge 6 cm into the ground
  if (belt) {
    const tm = new THREE.MeshStandardMaterial({ map: trackTexture(), roughness: 0.92, metalness: 0.35, color: 0xffffff, side: THREE.DoubleSide });
    for (const s of [1, -1]) {
      const cars = [0, belt.back || 0], bg = quad ? merge(belts.map(x => beltGeo(belt.circ, s * x, tw, trackT, 0.17).geo)) : belt.back ? merge(cars.map(d => beltGeo(belt.circ.map(c => ({ ...c, z: c.z - d })), s * trackX, tw, trackT, 0.17).geo)) : beltGeo(belt.circ, s * trackX, tw, trackT, 0.17).geo; bg.scale(K, K, K);
      // u per model unit of belt: the texture repeats every 17 cm
      parts['track' + (s > 0 ? 'L' : 'R')] = { geos: emp ? cars.map(d => { const g = beltGeo(belt.circ.map(c => ({ ...c, z: c.z - d })), s * trackX, tw, trackT, 0.17).geo; g.scale(K, K, K); return { geo: g, mat: tm, mi: 5 }; }) : [{ geo: bg, mat: tm, mi: 5 }] };
    }
  }
  stations.sort((a, b) => a.z - b.z);
  stations.forEach((st, i) => {
    for (const s of [1, -1]) {
      const x = s * (st.x || trackX), one = x => r.wm === 'm1' && hasStock() && st.kind !== 'tyre' && (st.kind !== 'road' || !planesOf) ? wheelSkin(st.kind, st.r || st.rr, tw, s, x, st.y, st.z) : st.lift ? spadeWheel(st.r, tw, x, st.y, st.z) : st.kind === 'tyre' ? st.dual ? twinTyre(st, s, r) : tyreWheel(st.r, st.w || tw, x, st.y, st.z, r)
        : st.kind === 'road' ? roadWheel(st.r, tw, x, st.y, st.z, tw > 0.45 && r.lay !== 'bogie', planesOf && planesOf(roadZ.indexOf(st.z)).p, planesOf ? planesOf(0).gap : 1, r.wm)   : st.kind === 'idler' && r.se && r.se.ov && planesOf ? roadWheel(st.rr, tw, x, st.y, st.z, tw > 0.45, planesOf(1).p, planesOf(0).gap, r.wm) : pk && st.kind !== 'tyre' && (st.kind === 'sprocket' ? pk.spr : pk.idl) ? packEnd(st.kind, st.kind === 'sprocket' ? pk.spr : pk.idl, { boxM, cylX, paint, merge, r: st.rr, w: tw, x, y: st.y, z: st.z, PAINT, DARK, METAL, RUBBER }) : st.kind === 'sprocket' ? sprocket(st.rr, tw, x, st.y, st.z, !!r.se) : isMbt(h.cab) ? roadWheel(st.rr, tw, x, st.y, st.z, tw > 0.45, null, 1, r.wm) : /^sdkfz[89]$/.test(h.cab) ? roadWheel(st.rr, tw, x, st.y, st.z, false, null, 1, 'spoke') : idler(st.rr, tw, x, st.y, st.z), gg = quad ? merge([...belts.map(q => one(s * q)), cylX(st.road ? 0.06 : 0.09, quad.dx, s * beamX, st.y, st.z, METAL, 14)]) : one(x);
      if (pk && pk.rim) repaint(gg, pk.rim);
      gg.computeBoundingBox(); toModel(gg); gg.computeBoundingBox();
      const c = V(x * K, st.y * K, st.z * K), rad = (st.r || st.rr) * K;
      parts['wheel' + (s > 0 ? 'L' : 'R') + i] = { geos: [{ geo: gg, mat, mi: 8 }], pivot: c, rad, minY: c.y - rad, tyre: st.kind === 'tyre' && !st.lift };
    }
  });
  for (const k in parts) for (const gq of parts[k].geos) gq.geo.computeBoundingBox();
  // ---------------- masses & mobility
  if (rec) mass.misc += recoMass(rec.A.kind, recoOpt(bp.reco)); // crane, winch, beams
  if (pk && pk.mk) for (const q of ['trans', 'susp', 'tracks', 'wheels', 'fuel', 'misc']) mass[q] *= pk.mk; // running gear and fittings against a tank's: a 3 t carrier has car parts, a 46 t gun lorry's
  mass.gun = noGun ? 0.05 : bare ? 0 : gs.mass; if (m1T) mass.misc += 0.62 * TU0.W * (TU0.Lf + TU0.Lr + bustleOf(TU0)) * TU0.H; mass.turret = bare ? 0 : NT && NT.mass ? NT.mass : mgun ? 0.1 : casemate ? 0.3 : 0.2 + tu.ring * tu.ring * 0.35;
  if (karl) mass.misc += 38; // (the real one weighs 124 t: frame, recoil gear and suspension far beyond a tank's)
  mass.ammo = bare || noGun && !addRk ? 0 : mis ? mis.n * (mis.kg || 0.025) : g.rap ? 0.4 : mgun ? 0.2 : karl ? 8.8 : flak ? 60 * 0.012 : mnt ? 18 * (0.004 + Math.pow(cal * 10, 3) * 0.012) : noGun ? addRk.n * addRk.rk.kg / 1000 : (oT && oT.rounds || 60) * (0.004 + Math.pow(cal * 10, 3) * 0.012); // a 120 mm round ~ 21 kg, 75 mm ~ 6 kg
  if (rkt) { mass.ammo = LN.pos.length * g.rk.kg / 1000; mass.fuel = 0.2; mass.misc -= 0.7; mass.turret += Math.max(0, LN.pos.length / g.rocket - 1) * 0.4; }
  if (xguns) { mass.xg = xguns.reduce((a, g) => a + g.mass, 0); mass.ammo += xguns.reduce((a, g) => a + g.ammoT, 0); }
  const total = Object.values(mass).reduce((a, b) => a + b, 0);
  const kW = E.kW, hpT = kW * 1.36 / total;
  // a heavy load of rockets makes it slower at the top too, not only in picking up speed (a lorry's usual salvo is what it is built for)
  const rkM = addRk ? addRk.m : rkt ? Math.max(0, LN.pos.length / g.rocket - 1) * (g.rocket * g.rk.kg / 1000 + 0.4) : 0, rkSlow = Math.max(0.4, Math.pow((total - rkM) / total, 1.4));
  const vmaxGear = bp.vmax * rkSlow / 3.6;
  const nF = TR.f, nR = TR.r, gears = [];
  const low = drive === 'wheel' ? Math.min(1, Math.max(0.4, kW / total / 9)) : 1; // a heavy lorry with a small engine backs in its low range, or it could not move off
  for (let i = nR; i >= 1; i--) gears.push(-vmaxGear * 0.35 * low / Math.pow(TR.span, (nR - i) / Math.max(1, nR))); // index 0 = fastest reverse
  gears.push(0);
  for (let i = 0; i < nF; i++) gears.push(vmaxGear / Math.pow(TR.span, (nF - 1 - i) / Math.max(1, nF - 1)));
  const gearNames = []; for (let i = nR; i >= 1; i--) gearNames.push('R' + (nR > 1 ? i : '')); gearNames.push('N'); for (let i = 1; i <= nF; i++) gearNames.push(String(i));
  // turret drive: traverse slows down with the turret's mass (an M1 turret, ~ 20 t, does 40 deg/s); WWII hand / hydraulic drives are slow
  const turT = mass.turret + mass.gun + (addRk && !addRk.own ? addRk.m : 0) + (casemate || mgun ? 0 : turTris.reduce((a, t) => a + t.area * (t.th !== undefined ? t.th : tth(t.cat)) * AREAL * matK(tu.mat), 0));
  const trav = NT && NT.trav ? NT.trav : casemate ? 4 : mis ? 45 : mgun ? 70 : karl ? 3 : flak ? 22 : mnt ? 10 : rkt ? 16 : open ? 16 : Math.max(5, Math.min(45, (g.era === 'ww2' ? 22 : 40) * Math.sqrt(16 / Math.max(2, turT + 4))));
  let reload = rkt ? g.reload * rkPace(g, LN.pos.length).reload : g.reload; if (LN && LN.hi > 5.2 || addRk && addRk.top > 5.2) warn.push('Peluncur sangat tinggi: titik berat naik, kendaraan lebih mudah oleng dan mudah terlihat.'); if (bp.crew.auto) reload = Math.max(4.5, g.auto || 0, Math.min(9, 5 + cal * 15)); if (mis || g.rap) reload = g.reload;
  const minRing = g.ring || 0.6 + gs.cal * 0.011; 
  if (!casemate && !open && tu.ring < minRing) { if (!bp.crew.auto) reload *= 1.3; warn.push(`Cincin turret sempit untuk meriam ${g.short} (butuh ≥ ${minRing.toFixed(2)} m): ruang kru sesak${bp.crew.auto ? '' : ', isi ulang +30%'}.`); }
  if (hpT < 8) warn.push('Tenaga per ton sangat rendah (< 8 hp/t): kendaraan akan sangat lambat dan sulit menanjak.');
  const cars = belt && belt.back ? 2 : 1, contactL = drive === 'wheel' ? 0 : (roadZ[roadZ.length - 1] - roadZ[cars === 2 ? roadZ.length / 2 : 0]) + r.D * 0.6; // (of one chassis: a pair of them steers with both)
  const gp = drive === 'wheel' ? 0 : total * 9.81 / (2 * cars * belts.length * tw * contactL); // kPa
  // line-of-sight armour straight from the front (for the readout)
  const los = (pl) => { if (!pl || !pl.planes) return 0; const q = pl.planes.find(q => q.lab === 'uf' || q.lab === 'f'); return q ? Math.round(q.t / Math.max(0.05, q.n[2])) : 0; };
  // free shapes: a ray from straight ahead at the given height meets the first plate facing it
  const losRay = (tris, y) => { let best = null, bz = -Infinity; for (const t of tris) { if (t.n.z <= 0.05) continue; const r = new THREE.Ray(V(0, y, 50), V(0, 0, -1)), hit = r.intersectTriangle(t.a, t.b, t.c, false, V(0, 0, 0)); if (hit && hit.z > bz) { bz = hit.z; best = t; } } return best ? Math.round((best.th !== undefined ? best.th : 0) / Math.max(0.05, best.n.z)) : 0; };
  // ---------------- centre of gravity & inertia (metres, design frame: z forward, y up from the ground)
  // Each mass sits where it really is: armour by its plates, engine & gearbox in their bays, the gun's breech at
  // the trunnion and its tube out along the barrel. A long heavy gun on a short hull drags the CG forward.
  const triCG = tris => { let m = 0, z = 0, y = 0; for (const t of tris || []) { const w = t.area * (t.th !== undefined ? t.th : 20); m += w; z += w * (t.a.z + t.b.z + t.c.z) / 3; y += w * (t.a.y + t.b.y + t.c.y) / 3; } return m ? [m, z / m, y / m] : [0, 0, 0]; };
  const [hmA, hzA, hyA] = triCG(hullTris), [tmA, tzA, tyA] = casemate ? [0, tz, ty0] : triCG(turTris);
  const armH = mass.armour * hmA / Math.max(1e-6, hmA + tmA), armT = mass.armour - armH;
  const modC = id => { const q = modules.find(q => q.id === id); return q ? [(q.min[2] + q.max[2]) / 2 / K, (q.min[1] + q.max[1]) / 2 / K] : [0, yb + 0.5]; };
  const muzM = br.muzzleZ / K, tube = mass.gun * 0.45, [ez, ey] = modC('engine'), [xz, xy] = modC('trans');
  const rest = total - mass.armour - mass.engine - mass.trans - mass.gun - mass.turret - (addRk ? addRk.m : 0) - (rkt ? mass.ammo : 0) - (mass.xg || 0);
  const W8 = [[armH, hzA, hyA], [armT, tzA, tyA], [mass.engine, ez, ey], [mass.trans, xz, xy], [mass.gun - tube, pivZ, gy], [tube, (pivZ + muzM) / 2, gy], [mass.turret, tz, ty0 + 0.3], ...(rkt ? [[mass.ammo, pivZ, (LN.lo + LN.hi) / 2]] : []), ...(addRk ? [[addRk.m, addRk.z + 0.8, (addRk.py + addRk.top) / 2]] : []), ...(xguns || []).map(g => [g.mass, g.p0.z + Math.cos(g.yaw) * g.len * 0.3, g.p0.y]), [rest, (zN + zR0) / 2, yb + 0.35]];
  const cgZ = W8.reduce((a, [m, z]) => a + m * z, 0) / total, cgY = W8.reduce((a, [m, , y]) => a + m * y, 0) / total;
  // pitch / roll inertia per kg (m^2) of a box of the vehicle's size, plus the gun's overhang
  const Lv = Math.max(zN, muzM * 0.6) - zR0, Hv = yt + (casemate ? 0 : tu.H) - 0.2, Wv = 2 * (trackX + tw / 2);
  const Ip = (Lv * Lv + Hv * Hv) / 12 + mass.gun * 0.45 / total * Math.pow((pivZ + muzM) / 2 - cgZ, 2);
  const Ir = (Wv * Wv + Hv * Hv) / 12;
  // recoil: the momentum of shot + gases (M1 120 mm ~ 25 kN·s) acts at the gun's height above the CG
  const J = (noGun || bare || mis ? 0 : 25000 * (gs.recoil || 0)) + (bp.gunsSeq ? 0 : (xguns || []).reduce((a, g) => a + Math.abs(Math.cos(g.yaw)) * 25000 * g.stats.recoil, 0)), armR = Math.max(0.2, gy - cgY), kick = J * armR / (total * 1000 * Ip) * (spade && !truck ? 0.4 : 1); // rad/s of hull pitch
  const roadZs = stations.filter(q => q.road).map(q => q.z), zfW = Math.max(...roadZs), zrW = Math.min(...roadZs);
  // an M1 Abrams gets ~0.066 rad/s; from ~0.14 the front road wheels leave the ground
  if (kick > 0.12) warn.push(`Rekoil terlalu besar untuk lambung ini (${(kick / 0.066).toFixed(1)}× M1 Abrams): bagian depan akan terangkat setiap kali menembak lurus ke depan, dan kendaraan bergoyang keras bila menembak ke samping. Perpanjang lambung, tambah bobot, atau pilih meriam lebih kecil / dengan rem moncong.`);
  if (cgZ > zfW - 0.15 || cgZ < zrW + 0.15) warn.push(`Titik berat (${cgZ.toFixed(2)} m) hampir di luar roda ${cgZ > 0 ? 'terdepan' : 'terbelakang'}: kendaraan akan menungging.`);
  // own steering: every axle wants to go its own way, the vehicle follows the straight line that fits them best. turn = yaw per metre
  // driven and side = sideways per metre driven, both per tan(lock); the automatic layout keeps the turn its wheelbase gives
  let steerGeo = null;
  if (r.st && drive !== 'track') {
    const T = stations.filter(q => q.road && (q.kind === 'tyre' || drive === 'half')), mz = T.reduce((a, q) => a + q.z, 0) / T.length, vz = T.reduce((a, q) => a + (q.z - mz) ** 2, 0) || 1, fit = f => T.reduce((a, q) => a + (q.z - mz) * f(q), 0) / vz;
    const A = autoSteer(bp), au = q => q.kind !== 'tyre' ? 0 : drive === 'half' ? 1 : A[T.length - 1 - T.indexOf(q)], F = T.filter(q => q.fr), N = T.filter(q => !q.fr), av = l => l.reduce((a, q) => a + q.z, 0) / l.length;
    const own = N.length ? 1 / Math.max(1, av(F) - av(N)) / fit(au) : 1, turn = fit(q => q.steer || 0) * own, side = T.reduce((a, q) => a + (q.steer || 0), 0) / T.length - turn * mz;
    steerGeo = { turn, side, aid: drive === 'half' ? steerOf(bp)[0] : 1 }; // aid: a half-track's tracks help the front wheels, whichever way those turn
    if (!T.some(q => q.steer)) warn.push('Tidak ada gandar yang bisa belok: kendaraan hanya bisa berjalan lurus.');
    else if (turn < -0.02) warn.push('Kemudi terbalik: kendaraan berbelok berlawanan dengan arah stik.');
    else if (turn < 0.03 && drive === 'wheel') warn.push('Semua roda belok searah: kendaraan bergerak menyamping (kepiting), hampir tidak bisa berputar arah.');
  }
  const rap = !casemate && !bp.add.noGun && g.rap || null, held = mgun && !mis && !bare || !!rap; // held: it fires for as long as FIRE is held
  const stats = { ...gs, massT: total, mass, hpT, cgZ, cgY, kick, kW, groundP: gp, trav, reload, mgun: held, gunName: bare || noGun && !addRk ? 'Tanpa meriam' : mgun ? g.short : noGun ? addRk.short + ' × ' + addRk.n : rkt ? g.short + ' × ' + LN.pos.length : g.short + ' L/' + Math.round(bp.gun.L), addRk, noGun, losHull: losRay(hullTris, (yn + yt) / 2 + 0.1), losTur: losRay(turTris, gy + 0.15), warn };
  const sightP = V(camP[0] * K, camP[1] * K, camP[2] * K);
  const prof = {
    id: 'c', name: bp.name, custom: true, emplace: emp, drive, door: f88 && f88.num ? f88.num({ gy, pz: pivZ }) : Q.turNum || Q.door || null, smokeL: !open && !!(ad.smoke || m1T),
    // in model units like the drawn wheels (they were left in metres: the ground was read up to 20 cm away from the end wheels)
    stations: stations.map(q => { const o = { ...q }; for (const c of ['z', 'y', 'r', 'rr', 'x', 'w']) if (o[c] !== undefined) o[c] *= K; return o; }), trackX: trackX * K, tandem: belt && belt.back ? belt.back * K : 0, trackX2: quad ? belts[1] * K : 0, trackTop: trackT * K, turretPivot: oT && oT.ballZ ? V(gX * K, ty0 * K, gunPivot.z) : V(mgun ? gX * K : 0, ty0 * K, tz * K), gunPivot,
    muzzle: V(gX * K, (rkt ? br.y : gy) * K, br.muzzleZ), sight: sightP, coax: mgun || rap ? V(gX * K, gy * K, br.muzzleZ) : V((gX - mw / 2 + 0.08) * K, (gy - 0.05) * K, (mz1 + 0.1) * K), bustle: V(0, roofY * K, (m1T ? tz - TU0.Lr - bustleOf(TU0) / 2 : tz - tu.Lr - bl / 2) * K),
    plates, modules, crewAt, ctl: ctl ? ctl.ctl : null, lid, stload: ST ? ST.A : null, reco: rec ? rec.A : null, links: null, fenders: false, grime: true,
    gears, gearN: nR, gearNames, eng: { kW, type: E.type, aux: ENGINES[E.aux] ? { id: E.aux, kW: kW * ENGINES[E.aux].kW / E.kW, type: ENGINES[E.aux].type } : null }, tcStall: TR.tc, eff: TR.eff, pivot: TR.pivot,
    massKg: total * 1000, cgZ: cgZ * K, cgY, Ip, Ir, gunH: gy, susp: { name: SU.name, f: SU.f, z: SU.z, bump: strv ? 0.46 : SU.bump, droop: strv ? 0.52 : SU.droop }, groundY: 0,
    hl: Math.max(L / 2, zN, -zR0, FW ? FW.z + FW.r - 0.1 : 0) * K, hw: Math.max(trackX + tw / 2, FW ? FW.x + FW.w / 2 : 0) * K, hh: (yt + H + 0.3) * K,
    trav, hullAim: strv, inWall: !!casemate, slot: !!(pk && pk.slot), bload: pkOwn && !bare && LOADERS[h.cab] ? h.cab : null, cpost: pk && pk.cpost || 0, depot: pk && pk.depot || 0, cut: f88 && f88.cut || null, vent: f88 && f88.vent ? f88.vent * K : 0, trun: f88 && f88.trun ? f88.trun.map(v => v * K) : null, travMid: pkOwn && pk.arc ? pk.arc[0] * D2R : 0, arcSay: !!(pkOwn && pk.arc), travLim: pkOwn && pk.arc ? pk.arc[1] * D2R : pk && pk.tlim && TU0.type === h.cab ? pk.tlim * D2R : strv ? 1 * D2R : casemate ? (pk && pk.trav || 12) * D2R : karl ? 1 * D2R : mnt ? f88 ? f88.lim ? f88.lim * D2R : null : g.lim * D2R : rkt ? 110 * D2R : addRk && addRk.lim || null, elev: elevR, yaw0: pkOwn && pk.yaw0 || 0, fold: fold ? foldProf(fold) : null, rams, bare, howitzer: !!g.howitzer && !bp.add.noGun, rocket: rkt && !bare ? LN.pos.length : 0, rk: rkt && !bare ? g.rk : null, ripple: rkt && !bare ? rkPace(g, LN.pos.length).ripple : 0, rails: rkt && !bare ? br.pos : null, addRk, gun2, xguns, xgSeq: !!bp.gunsSeq, noGun: noGun || held || bare, mgun: held, rap, mis: bare ? null : mis, boom: g.boom || null, exhausts: outlets.map(o => ({ p: o.p.clone().multiplyScalar(K), d: o.d, r: o.r })), reload, recoil: gs.recoil,
    steering: steerGeo, casing, port, portHull: casemate, hbr: casing && open && !bare ? { cal, drum: drum ? drumDims(cal) : null, rack: rackAt, bz: f88 ? f88.bz : flak ? FLAK_BZ : 0, karl } : casing && shelf ? { cal, shelf: true, bz: loadAt.rear + 0.3 } : null, laying, loadAt, helpers, hullTurn: strv || karl,
    wb: (() => { const st = stations.filter(q => q.road); const steer = st.filter(q => q.fr), fixed = st.filter(q => !q.fr); if (!steer.length || !fixed.length) return 0; const zf = steer.reduce((a, q) => a + q.z, 0) / steer.length, zr = fixed.reduce((a, q) => a + q.z, 0) / fixed.length; return Math.max(1, zf - zr) * K; })(),
    extNames: drive === 'wheel' ? { trackL: 'Roda kiri', trackR: 'Roda kanan', ...(rkt ? { barrel: 'Rel roket', optics: 'Panorama bidik' } : {}) } : null,
    numbered: !!(pk && pk.numbered), numCol: pk && pk.numCol || null, footing: pkOwn && pk.footing || null, skin0: pkOwn && pk.look ? (() => { const C = packPlace(h.cab, h, trackX + tw / 2), a = C(0, 0, 0), b = C(1, 1, 1); return { id: h.cab, kx: b[0] - a[0], ky: b[1] - a[1], dy: a[1], kz: b[2] - a[2] }; })() : null, rollers: rollerZ.map(q => q.map(v => v * K)), slack: drive === 'half' ? 0.005 : g.era === 'ww2' ? 0.01 : 0.007, // spare length of the tracks
    beltFade: strv ? [0.72 * K, 1.12 * K] : [trackT * K + 0.1, Math.min(0.53, (trackT + wheelR * 1.6) * K)],
    design: { stats, d, bp, shape, mv, exh: exhTop, box: boxInfo, wells },
  };
  if (m1T || oT) for (const k of ['W', 'Lf', 'Lr', 'H']) tu[k] = TU0[k]; // (the sliders' own values)
  if (emp) splitProf(prof, emp.cut.map(z => z * K));
  return { parts, trackUV: belt ? { axis: 'x', k: 1 / (0.17 * K) } : null, prof };
}

// cached per blueprint (the garage rebuilds on every slider move; the battle reuses it)
const cache = new Map();
export function builderModel(bp, mat) {
  const key = JSON.stringify(sanitizeBP(bp));
  if (cache.has(key)) return cache.get(key);
  const M = buildVehicle(bp, { mat }); share(M.parts);
  if (cache.size > 6) cache.delete(cache.keys().next().value);
  cache.set(key, M); return M;
}
export function forgetModel(M) { for (const [k, m] of cache) if (m === M) cache.delete(k); }
