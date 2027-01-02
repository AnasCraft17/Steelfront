// Persistent settings, graphics presets and player profile (guest account).
import { probeGpu, startPreset } from './device.js';
const KEY = 'steelfront.v1';

export const PRESETS = {
  'Very Low': { pixel: 0.6, shadows: 0, view: 450, particles: 0.3, debris: 40, texture: 0, reflection: 0, terrainStep: 2, aa: 0, fps: 30, grass: 0, post: 0, bdebris: 0, lux: 0, tracks: 1, cabin: 0, aerial: 0, flames: 0, wheels: 0 },
  'Low':      { pixel: 0.75, shadows: 0, view: 650, particles: 0.5, debris: 80, texture: 1, reflection: 0, terrainStep: 2, aa: 0, fps: 30, grass: 0, post: 0, bdebris: 1, lux: 0, tracks: 1, cabin: 0, aerial: 0, flames: 0, wheels: 0 },
  'Medium':   { pixel: 1.0, shadows: 1, view: 850, particles: 0.75, debris: 150, texture: 1, reflection: 1, terrainStep: 1, aa: 0, fps: 60, grass: 1, post: 1, bdebris: 2, lux: 1, tracks: 2, cabin: 1, aerial: 1, flames: 1, wheels: 0 },
  'High':     { pixel: 1.25, shadows: 2, view: 1100, particles: 1, debris: 250, texture: 2, reflection: 2, terrainStep: 1, aa: 1, fps: 60, grass: 2, post: 2, bdebris: 2, lux: 2, tracks: 2, cabin: 1, aerial: 1, flames: 1, wheels: 0 },
  'Ultra':    { pixel: 1.6, shadows: 3, view: 1400, particles: 1.4, debris: 400, texture: 2, reflection: 2, terrainStep: 1, aa: 1, fps: 0, grass: 2, post: 3, bdebris: 2, lux: 3, tracks: 2, cabin: 1, aerial: 1, flames: 1, wheels: 0 },
};

export const GFX_FIELDS = [
  { k: 'pixel', label: 'Skala resolusi', opts: [[0.5, '50%'], [0.6, '60%'], [0.75, '75%'], [1, '100%'], [1.25, '125%'], [1.6, '160%']] },
  { k: 'texture', label: 'Kualitas tekstur', opts: [[0, 'Rendah'], [1, 'Sedang'], [2, 'Tinggi']] },
  { k: 'shadows', label: 'Bayangan', opts: [[0, 'Mati'], [1, 'Rendah'], [2, 'Tinggi'], [3, 'Ultra']] },
  { k: 'aa', label: 'Anti-aliasing (muat ulang)', opts: [[0, 'Mati'], [1, 'MSAA']] },
  { k: 'reflection', label: 'Refleksi', opts: [[0, 'Mati'], [1, 'Langit'], [2, 'Langit + cermin air']] },
  { k: 'post', label: 'Pasca-proses', opts: [[0, 'Mati'], [1, 'Ringan (warna)'], [2, 'Penuh (bloom + SMAA)'], [3, 'Ultra']] },
  { k: 'lux', label: 'Efek cahaya', opts: [[0, 'Mati'], [1, 'Bahan (relief, daun, kaustik)'], [2, 'Penuh (+ oklusi & sinar kabut)'], [3, 'Ultra']] },
  { k: 'grass', label: 'Rumput 3D', opts: [[0, 'Mati'], [1, 'Sedang'], [2, 'Lebat']] },
  { k: 'view', label: 'Jarak pandang', opts: [[450, '450 m'], [650, '650 m'], [850, '850 m'], [1100, '1,1 km'], [1400, '1,4 km']] },
  { k: 'particles', label: 'Partikel', opts: [[0.3, 'Sangat rendah'], [0.5, 'Rendah'], [0.75, 'Sedang'], [1, 'Tinggi'], [1.4, 'Ultra']] },
  { k: 'flames', label: 'Efek api', opts: [[0, 'Mati (ringan)'], [1, 'Nyala']] },
  { k: 'bdebris', label: 'Partikel bangunan (puing & debu)', opts: [[0, 'Mati'], [1, 'Sedikit'], [2, 'Penuh']] },
  { k: 'tracks', label: 'Jejak roda (bekas track)', opts: [[0, 'Mati'], [1, 'Pendek'], [2, 'Normal']] },
  { k: 'wheels', label: 'Roda kendaraan lain', opts: [[0, 'Sederhana (ringan)'], [1, 'Detail penuh']] },
  { k: 'aerial', label: 'Antena kendaraan', opts: [[0, 'Tembus (ringan)'], [1, 'Lentur']] },
  { k: 'cabin', label: 'Kaca kendaraan', opts: [[0, 'Bolong (ringan)'], [1, 'Transparan']] },
  { k: 'debris', label: 'Kualitas kehancuran (puing)', opts: [[40, '40'], [80, '80'], [150, '150'], [250, '250'], [400, '400']] },
  { k: 'terrainStep', label: 'Detail medan (muat ulang)', opts: [[2, 'Rendah'], [1, 'Tinggi']] },
  { k: 'fps', label: 'Batas FPS', opts: [[30, '30'], [60, '60'], [0, 'Tanpa batas']] },
  { k: 'cull', label: 'Sembunyikan objek di luar layar', opts: [[1, 'Aktif'], [0, 'Mati']], debug: true },
];

const defaults = () => ({
  kamCam: 'back', // an attack drone: seen from behind, or its nose camera ('nose'; kamikaze.js)
  misCam: true, // guided missiles: steered by hand from behind (misview.js)
  preset: guessPreset(),
  gfx: { ...PRESETS[guessPreset()] },
  cam: { d: 13, h: 0, x: 0 }, // the battle camera's place (camset.js)
  sens: 1, btnScale: 1, mute: 0, hudV: 0, invert: false, gearMode: 'auto',
  freeAim: true, // out of the sight the gun stays on the last aim point and the camera turns freely (false: the gun follows the camera again at once)
  autoGun: true, // recovery vehicles: with the crane up or a wreck in tow the gunner aims and fires by himself (autogun.js)
  lang: 'id', // id / en / ru (i18n.js)
  vol: 0.8, music: 0.4, bgm: 1, intro: 1, voice: 1, radio: 1, cmdDir: 1, realistic: 0, // realistic: no enemies on the minimap; the commander talks you onto them
  // radio: the crew sounds over a military radio set (band-limited, clipped, hiss, squelch)
  // cmdDir: the commander talks the gunner onto the target (left / right / up / down / on)
  layout: {}, layoutWT: {}, hud: {}, hudOpacity: 1, hudInfo: 'mini', // the panel beside the tank picture: 'mini' = speed, gear, warnings; 'full' = percentages, parts, engine as well
  techZoom: 1, showFps: 0, // showFps: pictures a second at the top left of the battle
  pad: { fire: 7, zoom: 6, mg: 5, ammo: 4, cam: 0, brake: 1, reload: 2, view: 3, pause: 9, ext: 8, repair: 11, gearUp: 12, gearDown: 13, look: 10 },
  profile: { name: 'Tamu', cr: 1500, xp: 0, kills: 0, deaths: 0, shots: 0, hits: 0, matches: 0, wins: 0, best: 0, gifts: [] },
  camo: 'desert',
  paint: { pattern: 'none', cols: ['#5d6b45', '#6e5d44', '#34332c'], scale: 1 }, // camouflage paint pattern (garage)
  tankModel: 'b', // the game's own tank model 'b' (tools/build_mbt.mjs), the only tank
  bushesB: [], // bush camouflage placed on model 'b'
  tech: null, // the tech tree: { own: [vehicle ids] } (tech.js)
  bp: null, // workshop blueprint (sandbox tank builder, builder.js); null = the default preset
  lightWas: null, // the garage's vehicle while such a battle runs
  light: null, // the vehicle used last in the battles for light vehicles (lightmode.js)
  useBp: false, // drive the workshop vehicle (in every mode) instead of the garage's M1
  bushesC: [], // bush camouflage placed on the workshop vehicle
  bushes: [], // bush camouflage: { p: 'hull'|'turret', x, y, z (model coords), nx, ny, nz (surface normal), s (size), r (turn), v (variant) }
  upg: { engine: 0, armor: 0, reload: 0, optics: 0 },
  load: { APFSDS: 30, HEAT: 14, HE: 10, SMOKE: 6 },
  kinds: {}, // the kinds of rounds chosen for each gun: { gun id: { APFSDS: 'apcr', ... } } (shells.js)
  rack: { APFSDS: 18, HEAT: 9, HE: 6, SMOKE: 3 }, // rounds of each type in the turret bustle (rest in the hull)
  ammoV: 2, // 2: the bigger ammo racks (36 bustle + 24 hull)
  inv: { repair: 0, ext: 0, med: 0, halon: 0, belt: 0 }, // equipment bought in the shop
});

let guess = null;
function guessPreset() {
  if (guess) return guess; const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  return guess = startPreset(mobile, navigator.deviceMemory || 4, mobile ? probeGpu() : 1);
}

export const S = defaults();
let oldAmmo = false; // a saved loadout from before the bigger racks
try {
  const raw = localStorage.getItem(KEY);
  if (!raw) { const l = String(navigator.language || 'id').slice(0, 2).toLowerCase(); S.lang = l === 'ru' ? 'ru' : l === 'id' || l === 'in' || l === 'ms' ? 'id' : 'en'; S.langAsk = 1; } // first start: the phone's language, until the player has chosen (langpick.js)
  if (raw) {
    const o = JSON.parse(raw);
    oldAmmo = o.ammoV !== 2 && !!o.load;
    for (const k of Object.keys(o)) {
      if (typeof S[k] === 'object' && S[k] && !Array.isArray(S[k])) Object.assign(S[k], o[k]);
      else S[k] = o[k];
    }
    delete S.gfx.cullviz; // (the culling's debug view is gone)
    if (o.gfx && o.gfx.flames === undefined) { const P = PRESETS[S.preset]; S.gfx.flames = P ? P.flames : S.gfx.particles > 0.5 ? 1 : 0; }
    if (o.gfx && o.gfx.aerial === undefined) { const P = PRESETS[S.preset]; S.gfx.aerial = P ? P.aerial : S.gfx.shadows ? 1 : 0; }
    if (o.gfx && o.gfx.cabin === undefined) { const P = PRESETS[S.preset]; S.gfx.cabin = P ? P.cabin : S.gfx.shadows ? 1 : 0; }
    // settings saved before the light effects existed: take the preset's values for them
    if (o.gfx && o.gfx.lux === undefined) { const P = PRESETS[S.preset]; S.gfx.lux = P ? P.lux : S.gfx.post >= 3 ? 3 : S.gfx.post >= 2 ? 2 : S.gfx.shadows ? 1 : 0; if (P) S.gfx.reflection = P.reflection; }
  }
} catch (e) { /* storage unavailable */ }
// saved loadouts from the old 30 + 10 racks: scale them up to the new 36 + 24 (same mix of rounds)
if (oldAmmo) {
  const T = ['APFSDS', 'HEAT', 'HE', 'SMOKE'], L = S.load, R = S.rack;
  for (const k of T) { const r = Math.min(R[k] || 0, L[k] || 0), h = (L[k] || 0) - r; R[k] = Math.floor(r * 36 / 30); L[k] = R[k] + Math.floor(h * 24 / 10); }
  const fill = (cap, get, add) => { let n = T.reduce((s, k) => s + get(k), 0); for (let i = 0; n < cap && i < 400; i++) { const k = T[i % 4]; if (get(k) > 0 || i >= 4) { add(k); n++; } } };
  fill(36, k => R[k], k => { R[k]++; L[k]++; });                 // round-off leftovers: top the bustle up ...
  fill(24, k => L[k] - R[k], k => { L[k]++; });                  // ... and the hull
  S.ammoV = 2;
}

// the new battle HUD (every element has another place): a layout made for the old one is put aside, not lost
if (S.hudV !== 2) { if (Object.keys(S.layoutWT || {}).length || Object.keys(S.hud || {}).length) S.hudOld = { layoutWT: S.layoutWT, hud: S.hud }; S.layoutWT = {}; S.hud = {}; S.hudV = 2; }

export const saveHooks = []; // e.g. the cloud account uploads the progress shortly after each save
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
  for (const f of saveHooks) { try { f(); } catch (e) { /* ignore */ } }
}

export function applyPreset(name) {
  S.preset = name;
  S.gfx = { ...PRESETS[name] };
  save();
}
