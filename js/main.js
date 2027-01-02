// Steel Front — game bootstrap, render loop, cameras, modes, menus and garage.
import { fire2 } from './gun2.js';
import { fillX, triggerX } from './xguns.js';
import { seeLoad } from './xguns-load.js';
import { demoKind, demoLay, demoStep, startDemo } from './reload-demo.js';
import { barOff, camLoad, camPinch, camRows } from './camset.js';
import { LIVERIES, LIVERY_COLS, RUSTS, liveryCab, liveryOf } from './livery.js';
import { buildRoads } from './roads.js';
import { Vehicles } from './vehicles.js';
import { TrackMarks } from './trackmarks.js';
import { Roadside } from './roadside.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { SkyFX } from './skyfx.js';
import { S as CFG, save, saveHooks, PRESETS, GFX_FIELDS, applyPreset } from './config.js';
import { Cloud, SYNC_KEYS, browserGoogleButton } from './cloud.js';
import { CLOUD } from './cloudcfg.js';
import { playGamesFail } from './pgsfail.js';
import { installLite, setLite } from './lite.js';
import { LUX, installLux, setShadow, PlanarReflection, snapSun } from './lux.js';
import { WALK } from './partbatch.js';
import { Terrain, terrainLod, makeWater, WATER_Y, HALF, riverDist, riverSide, riverPoints, RIVER_CLEAR, LAYOUT, OPEN, viewOf, AREAS, SURF } from './terrain.js';
import { Range } from './wild.js';
import { MAPS, MAP_ID, ownMap, wanted, choose, go as goMap, take as takeMap } from './maps.js';
import { nearBld } from './modelbld.js';
import { World, rayAABB } from './world.js';
import { FX } from './fx.js';
import { manned, coveredBy } from './relief.js';
import { Audio, VROLE } from './audio.js';
import { Recovery } from './recovery.js';
import { AutoGunner } from './autogun.js';
import { RecoPanel } from './recopanel.js';
import { Rescue } from './rescue.js';
import { kindsFor, gunIdOf } from './shells.js';
import { Tank, prepareModelB, AMMO, AMMO_ORDER, CAMOS, PAINT_PATTERNS, PAINT_PALETTES, S as MS, wrap, splitRack, RACK_READY, RACK_HULL, HULL_STAGE1, collideTanks } from './tank.js';
// shop: equipment bought with credits; a battle takes up to `take` of each on top of the standard kit
const SHOP = [
  { id: 'repair', name: 'Kit perbaikan', price: 400, take: 3, d: 'Satu kit lagi untuk memperbaiki modul & track (standar 2).' },
  { id: 'ext', name: 'Tabung pemadam', price: 250, take: 3, d: 'Pemadam api tambahan (standar 2).' },
  { id: 'med', name: 'Kotak P3K', price: 350, take: 2, d: 'Memulihkan satu kru yang pingsan/terluka dalam ±6 detik (tombol P3K / V).' },
  { id: 'halon', name: 'Tabung Halon cadangan', price: 300, take: 1, d: 'Pemadam otomatis terisi ulang setelah dipakai.' },
  { id: 'belt', name: 'Sabuk MG 7,62 mm', price: 120, take: 2, d: '+800 peluru coax, otomatis terpasang saat MG habis.' },
];
import { matchTable } from './camomatch.js';
import { Ballistics } from './ballistics.js';
import { HudEditor } from './hudedit.js';
import { Coop, AndroidLan, WsRelay, Online, VER } from './net.js';
import { LooseParts } from './parts.js';
import { Casings } from './breech.js';
// how hard each surface (SURF order) sounds under the tracks: grass, asphalt, sand, mud, rock, concrete, water
// track noise hardness per terrain SURF entry (grass, asphalt, sand, mud, rock, concrete, water, dirt path); a
// surface missing here reads as grass (a missing entry once froze the game: NaN into the audio graph each frame)
const HARD = [0.3, 1, 0.15, 0, 0.75, 1, 0, 0.4, 0.05, 0.1], hardOf = i => HARD[i] ?? 0.3;
import { AI } from './ai.js';
import { TestMode } from './testmode.js';
import { Input, PAD_ACTIONS } from './input.js';
import { Support } from './support.js';
import { HUD } from './hud.js';
import { HitCam } from './hitcam.js';
import { crewInner, setCrewModels, setCrewTex } from './crew.js';
import { LobbyCrew } from './lobbycrew.js';
import { DroneLook, Grass, PostFX, terrainDataTexture, clearGrass } from './gfx.js';
import { ViewCull } from './cull.js';
import { Warm } from './warm.js';
import { TankLod, drawGeo } from './lod.js';
import { dropTrack } from './trackstrip.js';
import { N as TN, CELL } from './terrain.js';
import { Battery } from './battery.js';
import { cmdOut, cmdAlive, NEAR0, CMD_NEAR, FAR0, CMD_FAR } from './hatch.js';
import { CHANGES, unseen } from './changelog.js';
import { TankPics, seen as seenPic } from './tankpics.js';
import { LANGS, setLang } from './i18n.js';
import { pickLang } from './langpick.js';
import { watchUpdate, selfStart, GH, PLAY } from './update.js';
setLang(CFG.lang); // before anything is shown
import { attachBushes, MAX_BUSHES, onBarrel, barrelProfile, netSize } from './bush.js';
import { Hangar } from './lobby.js';
import { Workshop, customModel, blueprint } from './workshop.js';
import { flexAerials, stepAerials } from './aerial.js';
import { setLight, giveBack, fitLight, lightOf, isLt, baseMode, LIGHT_AI, LOAN } from './lightmode.js';
import { Battle10, TIME as TIME10, SIZE as SIZE10, LIVES as LIVES10 } from './battle10.js';
import { Smokes, SMK_SALVOS } from './smokes.js';
import { begin as techBegin, has as hasTank, openNow } from './tech.js';
import { TechTree } from './techtree.js';
import { k17Night } from './k17.js';
import { CLASSES, classOf, classOfBp, classTabs, eraOfBp, foesOf } from './classes.js';
import { PACK } from './pack.js';
import { toggleLift } from './liftwheels.js';
import { KAM_N, droneCamera, droneSound, ridingDrone, showPost, steerDrone, toggleKamCam, useKam, useRadar } from './kamikaze.js';
import { stepFlak } from './flak.js';
import { riding, steerMis, misCamera, toggleMisCam } from './misview.js';
import { keepDrawn, roster, rest, lost, upload, thin } from './diet.js';
import { detect, rosterSize } from './device.js';
import { adviseGfx } from './advise.js';
import { soundOf } from './enginesnd.js';
import { forgetModel, builderModel, sanitizeBP, newBlueprint, addCount, rkTiers, pvpDesign, isLorry, LORRIES, FLEET, OWNED, bpSlot, plainM1, NO_AI, PRESETS as BP_PRESETS } from './builder.js';
import { GUNS } from './design.js';
import { askConfirm } from './confirm.js';
import { redeem } from './redeem.js';
import { Tutor, offer, offerTutor } from './tutor.js';
import { Opening } from './opening.js';
import { ARTM, ArtyMission, artTypes, isGun, loaner, stars } from './artymis.js';
import { installAtmosphere, setAtmosphere } from './atmos.js';
import { ContactShadows } from './contact.js';
const engOf = t => t.onAux() ? t.M.eng.aux.id : t.M.design && t.M.design.bp ? t.M.design.bp.eng : 'agt1500'; // whose sound its engine makes (no design: the M1 and its turbine)

const $ = id => document.getElementById(id);
const bootBar = $('bootBar'), bootMsg = $('bootMsg');
const spin = $('spin'); // the turning ring at the bottom right
const progress = (f, m) => { bootBar.style.width = spin.textContent = Math.round(f * 100) + '%'; if (f >= 1) { spin.classList.add('out'); setTimeout(() => spin.remove(), 350); } if (m) bootMsg.textContent = m; };
// a frame that never moves: what hangs on it is then only looked at where it moves by itself
const frozen = g => { g.updateMatrix(); g.matrixAutoUpdate = false; g.matrixWorldNeedsUpdate = false; };
// what stands at the origin and never moves: its thousands of frames need no look every picture
const still = g => { if (!g) return; g.updateMatrixWorld(true); frozen(g); for (const o of g.children) o.matrixWorldAutoUpdate = false; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

// ---------------------------------------------------------------- missions
const MISSIONS = [
  { id: 'm1', name: 'Desa sunyi', text: 'Intelijen melaporkan tiga tank musuh bersembunyi di desa barat sungai. Dekati dari utara, manfaatkan pepohonan, dan hancurkan semuanya.', time: 8.5, weather: 'clear',
    player: [-470, 60, Math.PI], enemies: [[-450, -200, 0, 0], [-400, -140, 0, 0], [-490, -120, 0, 1]] },
  { id: 'm2', name: 'Pertahankan pangkalan', text: 'Gelombang lapis baja musuh akan menyeberangi sungai lewat jembatan dan jalur dangkal. Tahan pangkalan selama dua gelombang. Hancurkan jembatan bila perlu.', time: 17.4, weather: 'overcast',
    player: [-370, 380, Math.PI / 2], waves: [[[60, 300, -Math.PI / 2], [80, 40, -Math.PI / 2], [40, 200, -Math.PI / 2]], [[120, 260, -Math.PI / 2], [140, -40, -Math.PI / 2], [100, 120, -Math.PI / 2], [160, 380, -Math.PI / 2]]] },
  { id: 'm3', name: 'Serbu kota', text: 'Lima tank musuh bertahan di kota. Beberapa menunggu di antara gedung. Gunakan HE untuk meruntuhkan perlindungan dan APFSDS untuk lapis baja.', time: 13, weather: 'fog',
    player: [470, 120, -Math.PI / 2], enemies: [[60, 60, Math.PI / 2, 1], [-40, 90, Math.PI / 2, 0], [80, -70, Math.PI / 2, 1], [-90, -40, Math.PI / 2, 0], [20, -150, 0, 0]] },
];
const MODES = [
  { id: 'tutor', name: 'Tutorial', desc: 'Belajar dasar, sekitar 3 menit.' },
  { id: 'training', name: 'Latihan', desc: 'Tembak target, peluru tak terbatas.' },
  { id: 'free', name: 'Jelajah bebas', desc: 'Jelajahi peta tanpa musuh.' },
  { id: 'combat', name: 'Misi tempur', desc: 'Lawan empat tank musuh.' },
  { id: 'b10', name: '10 vs 10', desc: 'Pertempuran dua tim, 3 kesempatan.' },
  { id: 'lt10', name: 'PvP kendaraan ringan', desc: '10 vs 10 khusus kendaraan ringan.' },
  { id: 'ltw', name: 'PvE kendaraan ringan', desc: 'Tahan gelombang kendaraan ringan.' },
  { id: 'rescue', name: 'Kawal kendaraan derek', desc: 'Kawal tank rusak sampai markas.' },
  { id: 'artm', name: 'Misi artileri', desc: 'Lima misi meriam, roket, dan rudal.' },
  { id: 'survival', name: 'Bertahan hidup', desc: 'Bertahan dari gelombang musuh.' },
  { id: 'test', name: 'Tes suspensi', desc: 'Uji suspensi di lintasan rintangan.' },
  { id: 'range', name: 'Lapangan tembak', desc: 'Uji tembusan armor semua tank.' },
  { id: 'campaign', name: 'Kampanye', desc: '3 misi berurutan.' },
  { id: 'coop', name: 'Co-op', desc: '', hidden: true },
  { id: 'coopc', name: 'Co-op', desc: '', hidden: true },
  { id: 'pvp', name: 'PvP tim', desc: '', hidden: true },
  { id: 'sbox', name: 'Mabar sandbox', desc: '', hidden: true },
];

const KIND = { coop: 'Co-op', pvp: 'PvP', pvp10: '10 vs 10', pvplt: 'PvP kendaraan ringan', cooplt: 'Co-op kendaraan ringan', sandbox: 'Sandbox' }, roomName = k => k === 'sandbox' ? 'mabar sandbox' : k === 'coop' ? 'co-op' : KIND[k] || k; // rooms

// combat mode team bases: [player, enemy] at the road entries of the map, on dry open ground
const SPAWN_GAP = 45; // metres between tanks of a team at the start
const COMBAT_BASES = LAYOUT ? LAYOUT.START.combat.flatMap(([a, b]) => [[a, b], [b, a]]) : [[[430, 12], [-480, -24]], [[-480, -24], [430, 12]], [[12, -440], [-14, 440]], [[-14, 440], [12, -440]],
  [[480, 12], [1290, -14]], [[1290, -14], [480, 12]], [[-1300, 14], [-560, -12]], [[12, 640], [-14, 1330]], [[-14, -1330], [12, -640]]]; // round the outer towns and villages
// the gunner's sight has three powers: near, middle and far (the garage's optics raise the last one); shot-up optics leave the first
const aimSteps = P => P.modules.optics.hp <= 0 ? [3] : [3, 8, 16 + CFG.upg.optics * 2];
const ROLES = { C: 'commander', G: 'gunner', L: 'loader', D: 'driver', R: 'radio' }; // who speaks a line (VROLE in audio.js)
// a building's ground plan as upright rectangles (a turned one: small squares along it)
const bareRects = o => { if (!o.turned || Math.abs(o.c0 * o.s0) < 0.04) return [o]; const L = [], n = Math.ceil(o.lx / 2.5), m = Math.ceil(o.lz / 2.5); for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const u = (i + 0.5) / n * 2 * o.lx - o.lx, v = (k + 0.5) / m * 2 * o.lz - o.lz; L.push({ x: o.x + u * o.c0 + v * o.s0, z: o.z - u * o.s0 + v * o.c0, hx: 0.6, hz: 0.6 }); } return L; };
const FAR = OPEN ? 4500 : 3000; // how far the sight and the range finder reach (m)
class Game {
  constructor() {
    this.view = 'third'; this.zoom = 1; this.camYaw = 0; this.camPitch = 0.05; this.camDist = 13; this.camH = this.camX = 0; camLoad(this); this.camShake = 0;
    this.tanks = []; this.ais = []; this.spotted = new Set(); this.stats = { shots: 0, hits: 0, pens: 0, kills: 0 };
    this.running = false; this.paused = false; this.lasedRange = 0; this.pxPerMil = 1; this.aimScreenY = 0.45; this.thermal = false;
    this.hour = 13; this.cycle = false; this.weather = 'clear'; this.diff = 1; this.dtLast = 1 / 60;
  }
  async boot() {
    this.readyTypes = new Set(); this.pics = new TankPics(this);
    progress(0.05, 'Menyiapkan renderer…');
    const canvas = $('gl');
    installLux(); installLite(); setLite(!CFG.gfx.post); installAtmosphere(); // soft shadows, height fog, sun in-scatter, colour grade (shader chunks, before any material compiles)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !!CFG.gfx.aa, powerPreference: 'high-performance' }); keepDrawn(this.renderer); this.device = detect(this.renderer);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.55;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); frozen(this.scene); // (it never moves: otherwise three.js works out the place of every single object again for each picture, hidden or not)
    { const up = this.scene.updateMatrixWorld; this.scene.updateMatrixWorld = function (f) { WALK.on = true; try { up.call(this, f); } finally { WALK.on = false; } }; }
    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.15, 3000);
    this.applyGfx();
    addEventListener('resize', () => this.onResize());
    // sky & light
    this.sky = new Sky(); this.sky.scale.setScalar(10000); this.sky.renderOrder = 5; /* after everything solid: only where the sky really shows */ this.scene.add(this.sky); if (LAYOUT && LAYOUT.WILD) this.scene.add(this.range = new Range());
    this.skyfx = new SkyFX(this); // drifting clouds + sun flare
    this.sun = new THREE.DirectionalLight(0xfff1dc, 3); this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xd9dccf, 0x4a4030, 0.9); this.scene.add(this.hemi);
    this.applyGfx();
    this.scene.fog = new THREE.FogExp2(0xb8c4cc, 0.0012);
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    await nextFrame();
    progress(0.12, LAYOUT ? (LAYOUT.WILD ? OPEN ? 'Membangun medan Gurun luas…' : 'Membangun medan Danau pinus…' : 'Membangun medan Kota mati…') : 'Membangun medan 3,2 km…'); await nextFrame();
    this.terrain = new Terrain();
    { const st = CFG.gfx.terrainStep, m = this.terrainMesh = this.terrain.buildMesh(st, CFG.gfx.texture), again = { m: null }; m.children.forEach((o, i) => upload(o.geometry, () => { if (!again.m) { again.m = this.terrain.buildMesh(st, CFG.gfx.texture); setTimeout(() => { again.m = null; }); } return again.m.children[i].geometry; })); } this.scene.add(this.terrainMesh);
    canvas.addEventListener('webglcontextrestored', () => { lost(); this.envDirty = true; if (this.running) this.setPaused(true); }); still(this.terrainMesh);
    this.roads = buildRoads(this.terrain, this.scene, CFG.gfx.terrainStep);
    this.water = makeWater(); if (OPEN) this.water.visible = false; this.scene.add(this.water); still(this.scene.children.find(o => o.name === 'roads'));
    this.terrainData = terrainDataTexture(this.terrain, TN, 0); this.water.material.userData.u.uData.value = this.terrainData; this.mirror = new PlanarReflection(WATER_Y);
    this.post = new PostFX(this.renderer, this.scene, this.camera, this.sun);
    this.applyGfx();
    progress(0.35, 'Membangun kota, desa, jembatan…'); await nextFrame();
    this.fx = new FX(this.scene, CFG.gfx.particles); this.fx.flames = CFG.gfx.flames !== 0;
    this.audio = new Audio(); this.audio.mute = k => this.deadVoice(k); this.audio.alt = k => this.otherVoice(k);
    this.world = new World(this.scene, this.terrain, this.fx, this.audio, CFG.gfx);
    this.vehicles = new Vehicles(this.world, this.scene); // roadside parking bays + military motor pool
    clearGrass(this.terrainData, TN, HALF, CELL, [...this.world.reserved, ...this.world.mb.list.flatMap(bareRects), ...this.roads.userData.bare]); // no tufts through the bays' asphalt or the buildings' floors
    this.roadside = new Roadside(this.world, this.terrain, this.scene); // street lights & traffic signs
    this.trackMarks = new TrackMarks(this); // track imprints on the ground
    this.trackMarks.setLevel(CFG.gfx.tracks);
    this.contact = new ContactShadows(this.scene, this.terrain); this.contact.setStrength(CFG.gfx.shadows > 0);
    progress(0.6, 'Memuat model tank…'); await nextFrame(); // the game's own model (tools/build_mbt.mjs)
    const b64b = (await import('../assets/models/mbt_glb.js')).default;
    progress(0.67, 'Mendekode model…'); await nextFrame();
    const binB = Uint8Array.from(atob(b64b), c => c.charCodeAt(0)).buffer;
    this.models = { b: prepareModelB(await new Promise((res, rej) => new GLTFLoader().parse(binB, '', res, rej))) };
    this.model = this.models.b; CFG.tankModel = 'b'; this.techStart(); this.tech = new TechTree(this);
    progress(0.74, 'Memuat bangunan…'); await nextFrame();
    try { const r = await fetch('assets/models/buildings.glb'); const buf = await r.arrayBuffer(); const gl = await new Promise((res, rej) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf, '', res, rej)); this.world.addModelBuildings(gl); }
    catch (e) { console.warn('model buildings', e); }
    try { const r = await fetch('assets/models/crew.glb'); const buf = await r.arrayBuffer(); const gl = await new Promise((res, rej) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf, '', res, rej)); setCrewModels(gl);
      const T = await Promise.all(['c', 'n', 'r'].map(k => new THREE.TextureLoader().loadAsync(`assets/models/crew_${k}.webp`))), big = CFG.gfx.texture > 1 || CFG.preset !== 'Low' && CFG.preset !== 'Very Low'; T.forEach((t, i) => { t.flipY = false; t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; if (!big && t.image.width > 1024) { const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(t.image, 0, 0, 1024, 1024); t.image = c; } t.anisotropy = 4; t.needsUpdate = true; }); setCrewTex(...T); } catch (e) { console.warn('crew model', e); }
    try { const r = await fetch('assets/models/cars.glb'); const buf = await r.arrayBuffer(); const gl = await new Promise((res, rej) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf, '', res, rej)); this.world.setCarModels(gl); }
    catch (e) { console.warn('car models', e); }
    try { const r = await fetch('assets/models/uaz.glb'); const buf = await r.arrayBuffer(); const gl = await new Promise((res, rej) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf, '', res, rej)); this.vehicles.setJeepModel(gl); }
    catch (e) { console.warn('jeep model', e); }
    try { const r = await fetch('assets/models/trucks.glb'); const buf = await r.arrayBuffer(); const gl = await new Promise((res, rej) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf, '', res, rej)); this.vehicles.setTruckModels(gl); }
    catch (e) { console.warn('truck models', e); }
    this.contact.setVehicles(this.world.cars);
    progress(0.78, 'Memuat efek suara…'); await nextFrame();
    await this.audio.init(f => progress(0.78 + f * 0.15));
    this.ballistics = new Ballistics(this);
    this.smokes = new Smokes(this);
    this.input = new Input(canvas);
    this.hudEdit = new HudEditor(this.input); this.recoPanel = new RecoPanel(this);
    this.coop = new Coop(this);
    this.parts = new LooseParts(this); this.casings = new Casings(this);
    this.support = new Support(this); this.battery = new Battery(this); this.recovery = new Recovery(this); this.autoGun = new AutoGunner(this);
    this.hud = new HUD(this); this.hud.buildMinimap(this.terrain);
    this.hitCam = new HitCam(this);
    this.coarse = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
    this.rain = this.makeRain();
    this.setTime(13); this.setWeather('clear');
    this.initUI();
    // the menu is drawn once behind the loading screen (shaders compile here), so that it is there at once when "ready" is shown
    progress(0.96); await nextFrame();
    this.menuScene(); this.last = performance.now() - 50; try { this.frame(performance.now()); } catch (e) { console.warn('first frame', e); }
    progress(1, 'Siap'); if (window.__intro) { window.__introReady(); await window.__intro; } // the opening video still plays over the loading screen
    $('boot').classList.add('hidden');
    this.showScreen('scrMain'); this.audio.bgm('menu'); pickLang(l => { $('selLang').value = $('mainLang').value = l; this.showNotes && this.showNotes(); });
    adviseGfx();
    setTimeout(() => this.pics.load(this.allTanks().map(v => v.id)), 200);
    for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => this.audio.resume(), { once: true }); // browsers start audio on the first touch
    this.last = performance.now();
    this.renderer.setAnimationLoop(t => this.tick(t)); this.resumeOnMap();
  }
  applyGfx() {
    const g = CFG.gfx, r = this.renderer; setLite(!g.post);
    try { if (window.Android && Android.refresh) Android.refresh(g.fps | 0); } catch (e) { /* an older app */ } // (the screen need not run at 90 or 120 pictures a second for a game at 30 or 60)
    r.setPixelRatio(Math.min(g.pixel, Math.max(1, devicePixelRatio || 1)));
    r.setSize(innerWidth, innerHeight, false);
    r.shadowMap.enabled = g.shadows > 0;
    // with post-processing on, its output pass tone-maps (built-in curves only); without it the grade runs in every material
    r.toneMapping = g.post > 0 ? THREE.ACESFilmicToneMapping : THREE.CustomToneMapping;
    if (this.contact) this.contact.setStrength(g.shadows > 0);
    if (this.trackMarks) this.trackMarks.setLevel(g.tracks);
    if (this.sky && this.scene.fog && this.hemi && this.hour !== undefined && this._gfxRefl !== g.reflection) { this._gfxRefl = g.reflection; this.setTime(this.hour); }
    if (this.sun) {
      this.sun.castShadow = g.shadows > 0;
      const size = [0, 1024, 2048, 4096][g.shadows] || 1024;
      this.sun.shadow.mapSize.set(size, size);
      const ext = g.shadows >= 2 ? 90 : 60; const c = this.sun.shadow.camera; c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 900; c.updateProjectionMatrix();
      this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.6; setShadow(r, this.sun, g);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    this.camera.far = viewOf(g.view) + 500; this.camera.updateProjectionMatrix();
    if (this.world) this.world.gfx = OPEN ? { ...g, view: viewOf(g.view) } : g;
    if (this.scene && this.scene.fog) this.updateFog();
    LUX.uLux.value = g.lux >= 1 ? 1 : 0; if (this.mirror && g.reflection < 2) { this.mirror.dispose(); this.water.material.userData.u.uPlanar.value = 0; }
    if (this.fx) { this.fx.q = g.particles; this.fx.flames = g.flames !== 0; }
    if (this.terrainData && (!this.grass || this.grass.q !== g.grass)) { if (this.grass) this.grass.dispose(); this.grass = g.grass > 0 ? new Grass(this.scene, this.terrainData, this.world, HALF, g.grass) : null; if (this.grass) this.grass.q = g.grass; }
    if (this.post && (this.post.level !== g.post || this.post.lux !== g.lux)) { this.post.lux = g.lux; this.post.setLevel(g.post); }
    else if (this.post) this.post.build && this.post.ready && this.post.build();
    this.scene && this.scene.traverse(o => { const m = o.material; if (!m) return; if (m.bumpMap || m.userData && m.userData.bump) { m.userData.bump = m.userData.bump || m.bumpMap; m.bumpMap = g.post ? m.userData.bump : null; } /* (relief of the asphalt: three more looks at the picture per pixel) */ m.needsUpdate = true; });
    this.envDirty = true;
  }
  onResize() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
    this.input && this.input.layoutButtons();
    this.post && this.post.resize();
  }
  // ---------------------------------------------------------------- environment
  setTime(h) {
    this.hour = ((h % 24) + 24) % 24;
    const elev = Math.sin((this.hour - 6) / 12 * Math.PI) * 68; // degrees
    const az = (this.hour - 6) / 12 * 180 + 90;
    const phi = THREE.MathUtils.degToRad(90 - elev), theta = THREE.MathUtils.degToRad(az);
    this.sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    const u = this.sky.material.uniforms;
    const over = this.weather === 'overcast' || this.weather === 'rain', fog = this.weather === 'fog';
    u.turbidity.value = over ? 12 : fog ? 9 : 2.6; u.rayleigh.value = over ? 3.5 : 1.25; u.mieCoefficient.value = over ? 0.02 : 0.004; u.mieDirectionalG.value = 0.8;
    const night = elev < -4;
    const moon = night ? new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(40), theta + Math.PI) : null;
    u.sunPosition.value.copy(night ? new THREE.Vector3(0, -0.2, -1) : this.sunDir);
    const dayK = THREE.MathUtils.clamp((elev + 4) / 20, 0, 1);
    const lightDir = night ? moon : this.sunDir;
    this.lightDir = lightDir;
    this.sun.color.setHSL(0.09, night ? 0.3 : 0.6 - dayK * 0.4, night ? 0.75 : 0.55 + dayK * 0.4);
    if (night) this.sun.color.setRGB(0.55, 0.65, 0.9);
    this.sun.intensity = night ? 0.35 : (0.4 + dayK * 3.4) * (over ? 0.35 : fog ? 0.5 : 1);
    this.hemi.intensity = night ? 0.12 : (0.22 + dayK * 0.5) * (over ? 1.5 : 1);
    this.hemi.color.setHSL(night ? 0.6 : 0.15, night ? 0.4 : 0.12, night ? 0.25 : 0.72);
    // no sky reflections (low presets): the hemisphere light stands in for the sky's ambient light, so it is
    // stronger and coloured like it (blue from above, warm bounce from the ground). Costs nothing per pixel
    if (CFG.gfx.reflection <= 0 && !night) { this.hemi.intensity *= 1.75; this.hemi.color.setHSL(0.58, 0.32 * dayK, 0.74); this.hemi.groundColor.setHSL(0.08, 0.32, 0.3); }
    else this.hemi.groundColor.setHex(0x4a4030);
    this.renderer.toneMappingExposure = night ? 0.9 : 0.5;
    this.night = night;
    this.sky.visible = !night;
    // haze colour follows the light: bright blue-grey by day, darker and warmer as the sun sets (a near-white haze
    // under a dusk sky made distant hills glow)
    const fc = night ? new THREE.Color(0x070b14) : new THREE.Color().setHSL(0.57, over ? 0.05 : 0.32, (over ? 0.6 : fog ? 0.72 : 0.7) * (0.45 + 0.55 * dayK));
    if (!night && elev < 12) fc.lerp(new THREE.Color(0xb07850).multiplyScalar(0.55 + 0.45 * dayK), 0.45 * (1 - Math.max(0, elev) / 12));
    this.scene.fog.color.copy(fc); this.scene.background = night ? fc : null;
    if (this.roadside) this.roadside.setNight(elev < 3, THREE.MathUtils.clamp((3 - elev) / 7, 0.3, 1)); // street lights on from dusk
    k17Night(elev < 3, THREE.MathUtils.clamp((3 - elev) / 7, 0.3, 1)); // (as the street lights)
    if (this.range) this.range.env(fc, lightDir, elev, night, this.weather);
    if (this.skyfx) this.skyfx.setEnv(this.sunDir, elev, this.weather, night);
    this.updateFog();
    this.envDirty = true;
  }
  updateFog() {
    const base = 0.85 / viewOf(CFG.gfx.view);
    if (this.sunDir) { const elev = Math.asin(THREE.MathUtils.clamp(this.sunDir.y, -1, 1)) * 180 / Math.PI; setAtmosphere({ sunDir: this.sunDir, night: !!this.night, dayK: THREE.MathUtils.clamp((elev + 4) / 20, 0, 1), weather: this.weather, view: viewOf(CFG.gfx.view) }); }
    this.scene.fog.density = this.weather === 'fog' ? Math.max(base, 0.011) : this.weather === 'rain' ? Math.max(base, 0.004) : this.weather === 'overcast' ? base * 1.3 : base;
  }
  setWeather(w) {
    this.weather = w; this.rain.visible = w === 'rain';
    this.setTime(this.hour);
    if (this.audio.ready) { this.audio.loop('amb-wind', 'wind'); this.audio.setLoop('amb-wind', w === 'clear' ? 0.035 : 0.08); if (w === 'rain') { this.audio.loop('amb-rain', 'rain'); this.audio.setLoop('amb-rain', 0.25); } else this.audio.stopLoop('amb-rain'); }
  }
  makeRain() {
    const n = Math.round(1800 * CFG.gfx.particles), pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 80, y = Math.random() * 40, z = (Math.random() - .5) * 80; pos.set([x, y, z, x + 0.05, y - 0.7, z + 0.02], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9fb0c0, transparent: true, opacity: 0.45 }));
    m.frustumCulled = false; m.visible = false; this.scene.add(m); m.userData.n = n; return m;
  }
  updateEnv() {
    if (!this.envDirty || CFG.gfx.reflection <= 0 || this.night) { if (CFG.gfx.reflection <= 0 || this.night) this.scene.environment = null; this.envDirty = false; return; }
    this.envDirty = false;
    const sc = new THREE.Scene(); const sky = new Sky(); sky.scale.setScalar(1000); sky.material.uniforms = THREE.UniformsUtils.clone(this.sky.material.uniforms); sc.add(sky);
    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromScene(sc, 0, 0.1, 2000);
    this.scene.environment = this.envRT.texture;
  }
  // ---------------------------------------------------------------- UI
  initUI() {
    document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { this.audio.resume(); this.audio.click(); const t = b.dataset.go; if (t === 'garage') this.openGarage(); else this.showScreen(t); if (t === 'scrPlay' && offer()) offerTutor(this); }));
    $('modeCards').innerHTML = MODES.filter(m => !m.hidden).map(m => `<button class="mbtn mode" data-mode="${m.id}"><img src="assets/ui/modes/${m.id}.webp" width="560" height="280" alt="" loading="lazy" decoding="async"><b>${m.name}</b><small>${m.desc}</small></button>`).join('');
    $('modeCards').querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { this.audio.resume(); if (b.dataset.mode === 'artm') { this.audio.click(); this.drawArtm(); this.showScreen('scrArtm'); } else this.launch(b.dataset.mode); });
    // settings
    const pc = $('presetChips');
    const drawPresets = () => { pc.innerHTML = Object.keys(PRESETS).map(k => `<button class="chip ${CFG.preset === k ? 'on' : ''}" data-p="${k}">${k}</button>`).join(''); pc.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { applyPreset(b.dataset.p); this.applyGfx(); drawPresets(); drawRows(); }); };
    const drawRows = () => {
      $('gfxRows').innerHTML = GFX_FIELDS.map(f => `<div class="row"><label for="g_${f.k}">${f.label}</label><select id="g_${f.k}">${f.opts.map(([v, l]) => `<option value="${v}" ${+CFG.gfx[f.k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`).join('');
      for (const f of GFX_FIELDS) $('g_' + f.k).onchange = e => { CFG.gfx[f.k] = +e.target.value; if (!f.debug) CFG.preset = 'Custom'; save(); this.applyGfx(); drawPresets(); };
    };
    drawPresets(); drawRows(); $('chkFps').checked = !!CFG.showFps; $('chkFps').onchange = e => { CFG.showFps = e.target.checked ? 1 : 0; save(); };
    const bindRange = (id, key, cb) => { const el = $(id); el.value = CFG[key]; el.oninput = () => { CFG[key] = +el.value; save(); cb && cb(); }; };
    camRows(this); $('btnLobDemo').onclick = () => this.playReload(true); $('gDemo').onclick = $('wsDemo').onclick = () => this.playReload(false);
    bindRange('sSens', 'sens'); bindRange('sBtn', 'btnScale', () => this.input.layoutButtons());
    bindRange('sVol', 'vol', () => this.audio.setVolumes()); bindRange('sMus', 'music', () => this.audio.setVolumes());
    $('chkInvert').checked = CFG.invert; $('chkInvert').onchange = e => { CFG.invert = e.target.checked; save(); };
    $('chkFree').checked = CFG.freeAim !== false; $('chkFree').onchange = e => { CFG.freeAim = e.target.checked; save(); if (!CFG.freeAim) this.endLook(); };
    $('selGear').value = CFG.gearMode; $('selGear').onchange = e => { CFG.gearMode = e.target.value; save(); if (this.player) this.player.manual = CFG.gearMode === 'manual'; this.input.setGearButtons(CFG.gearMode === 'manual'); };
    for (const id of ['selLang', 'mainLang']) { const el = $(id); el.setAttribute('translate', 'no'); el.innerHTML = LANGS.map(([k, n]) => `<option value="${k}">${n}</option>`).join(''); el.value = CFG.lang; el.onchange = () => { setLang(el.value, true); $('selLang').value = $('mainLang').value = CFG.lang; this.showNotes && this.showNotes(); }; }
    $('selVoice').value = String(CFG.voice ?? 1); $('selVoice').onchange = e => { CFG.voice = +e.target.value; save(); this.audio.resume(); this.audio.voice('ack'); };
    $('selInfo').value = CFG.hudInfo === 'full' ? 'full' : 'mini'; $('selInfo').onchange = e => { CFG.hudInfo = e.target.value; save(); };
    $('selReal').value = CFG.realistic === 1 ? '1' : '0'; $('selReal').onchange = e => { CFG.realistic = +e.target.value; if (CFG.realistic) CFG.cmdDir = 1; $('selCmdDir').value = '1'; save(); };
    $('selRadio').value = CFG.radio === 0 ? '0' : '1'; $('selRadio').onchange = e => { CFG.radio = +e.target.value; save(); this.audio.setRadio(CFG.radio !== 0); };
    $('selCmdDir').value = CFG.cmdDir === 0 ? '0' : '1'; $('selCmdDir').onchange = e => { CFG.cmdDir = +e.target.value; save(); };
    $('selIntro').value = CFG.intro === 0 ? '0' : '1'; $('selIntro').onchange = e => { CFG.intro = +e.target.value; save(); };
    $('selBgm').value = CFG.bgm ? '1' : '0'; $('selBgm').onchange = e => { CFG.bgm = +e.target.value; save(); this.audio.resume(); this.audio.bgmApply(); };
    $('musFile').onchange = e => { const f = e.target.files[0]; if (f) { this.audio.resume(); this.audio.setMusicFile(f); $('musName').textContent = 'Diputar: ' + f.name; } };
    // HUD Kustom: from settings returns to settings, from the pause menu returns to the (still paused) game
    $('btnLayout').onclick = () => { this.layoutReturn = 'settings'; this.hideScreens(); this.input.setTouchVisible(true); this.hudEdit.setEditing(true); };
    $('pHud').onclick = () => { this.layoutReturn = 'pause'; $('pause').classList.add('hidden'); this.input.setTouchVisible(true); this.hudEdit.setEditing(true); };
    this.hudEdit.onDone = () => {
      const r = this.layoutReturn; this.layoutReturn = false; this.input.setTouchVisible(this.running && this.coarse);
      if (r === 'settings') this.showScreen('scrSettings'); else if (r === 'pause' && this.paused) $('pause').classList.remove('hidden');
    };
    const drawPad = () => {
      $('padRows').innerHTML = PAD_ACTIONS.map(([a, l]) => `<div class="row"><label>${l}</label><button class="chip" data-a="${a}">${this.input.rebind === a ? 'Tekan tombol…' : (CFG.pad[a] != null ? 'Tombol ' + CFG.pad[a] : 'Belum diatur')}</button></div>`).join('');
      $('padRows').querySelectorAll('[data-a]').forEach(b => b.onclick = () => { this.input.rebind = b.dataset.a; drawPad(); });
    };
    this.input.onRebound = drawPad;
    this.input.onPad = p => { $('padStatus').textContent = p ? 'Tersambung: ' + p.id.slice(0, 40) : 'Tidak ada gamepad terdeteksi. Tekan tombol di controller untuk menyambungkan.'; drawPad(); };
    drawPad();
    // account
    $('inpName').value = CFG.profile.name; $('inpName').oninput = e => { CFG.profile.name = e.target.value || 'Tamu'; save(); this.drawAccount(); };
    const gift = (form, inp, st) => { $(form).onsubmit = e => { // a gift code (redeem.js)
      e.preventDefault(); const r = redeem(CFG, $(inp).value), n = x => x.toLocaleString(CFG.lang === 'en' ? 'en-GB' : CFG.lang === 'ru' ? 'ru-RU' : 'id-ID'), s = $(st); s.style.color = r.ok ? 'var(--acc)' : 'var(--warn)';
      s.textContent = r.ok ? `Berhasil! Anda mendapat ${n(r.xp)} XP dan ${n(r.cr)} Kr.` : { empty: 'Isi kodenya dulu.', unknown: 'Kode tidak dikenal. Periksa lagi ejaannya.', used: 'Kode ini sudah pernah dipakai di profil ini.' }[r.why];
      this.audio.click(); if (r.ok) { save(); $(inp).value = ''; $(inp).blur(); this.drawAccount(); this.menuRefresh(); }
    }; };
    gift('giftForm', 'inpGift', 'giftStatus'); gift('gpForm', 'gpCode', 'gpStatus');
    $('btnGiftPop').onclick = () => { this.audio.click(); $('gpStatus').textContent = ''; $('giftPop').classList.remove('hidden'); $('gpCode').focus(); };
    $('gpClose').onclick = () => { $('gpCode').blur(); $('giftPop').classList.add('hidden'); }; $('giftPop').onclick = e => { if (e.target === $('giftPop')) $('gpClose').onclick(); };
    $('shopGift').onclick = () => { this.audio.click(); this.showScreen('scrAccount'); $('giftCard').scrollIntoView({ block: 'center' }); };
    this.drawAccount();
    this.bindCloud();
    this.checkUpdate();
    this.bindChanges();
    // play options
    $('selTime').value = '13'; $('selWeather').value = 'clear'; this.drawMaps();
    // pause
    $('pauseBtn').onclick = () => this.setPaused(true);
    $('setBtn').onclick = () => { if (this.running) { this.setPaused(true); $('pSettings').click(); } };
    $('sndBtn').onclick = () => { CFG.mute = CFG.mute ? 0 : 1; save(); this.audio.setVolumes(); this.hud.drawSound(); this.msg(CFG.mute ? 'Suara mati' : 'Suara hidup', 1.2); };
    this.bindCoopUI();
    $('pResume').onclick = () => this.setPaused(false);
    $('pWs').onclick = () => this.openWorkshopInGame(); $('pSwap').onclick = () => this.openSwitch();
    $('pRestart').onclick = () => { this.setPaused(false); this.launch(this.modeKey, this.missionIdx); };
    $('pQuit').onclick = () => { this.setPaused(false); this.endGame(); };
    $('pSettings').onclick = () => { $('pause').classList.add('hidden'); this.settingsFromPause = true; this.showScreen('scrSettings'); };
    $('setBack').addEventListener('click', e => { if (this.settingsFromPause) { e.stopImmediatePropagation(); this.settingsFromPause = false; this.hideScreens(); $('pause').classList.remove('hidden'); } }, true);
    $('garageBack').onclick = () => this.closeGarage();
    this.bindBushUI();
    this.input.setGearButtons(CFG.gearMode === 'manual');
    // live FPS in settings
    setInterval(() => { $('fpsNow').textContent = this.fps ? this.fps.toFixed(0) : '–'; }, 500);
  }
  // update notes ("Yang baru"): after an update, show the entries the player has not seen yet; the full history
  // is under "Catatan update" in the main menu
  bindChanges() {
    const KEY = 'sf_changes_seen', esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
    let ver = ''; try { const A = window.Android; if (A && A.versionCode) ver = '0.1.' + (A.versionCode() - 100); } catch (e) {}
    const show = (list, title) => {
      if (!list.length) return;
      $('wnTitle').textContent = title;
      $('wnSub').textContent = ver ? 'Versi terpasang: ' + ver : '';
      $('wnList').innerHTML = list.map(c => `<h4>${esc(c.title)}</h4><ul>${c.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('');
      $('wnList').scrollTop = 0; $('whatsNew').classList.remove('hidden');
    };
    $('wnOk').onclick = () => $('whatsNew').classList.add('hidden');
    $('btnChanges').onclick = () => show(CHANGES, 'Catatan update');
    let seen = 0; try { seen = +localStorage.getItem(KEY) || 0; } catch (e) {}
    show(unseen(seen), 'Yang baru di update ini');
    try { localStorage.setItem(KEY, String(CHANGES[0].id)); } catch (e) {}
  }
  // a newer version is out (update.js): the box in the main menu only, a battle is left alone
  checkUpdate() {
    const A = window.Android, APK = GH + 'apk-latest/SteelFront.apk';
    const box = $('updBox'), say = t => { $('updTxt').textContent = t; }, later = on => $('btnUpdLater').classList.toggle('hidden', !on), label = t => { $('btnUpdate').textContent = t; }, mark = v => { try { if (v) sessionStorage.setItem('steelfront.upd', v); return sessionStorage.getItem('steelfront.upd'); } catch (e) { return v || null; } };
    watchUpdate(window, u => {
      this.upd = u; this.updRan = false; const n = u.v ? ' (' + u.v + ')' : ''; $('btnUpdate').disabled = false; label(u.kind === 'web' ? 'Muat ulang' : 'Update sekarang');
      say(`Versi baru tersedia${n}. Progres Anda tidak hilang saat update.`); later(true);
      // the CI puts the newest changelog entry into the release notes, in each language (relnotes.js)
      this.showNotes = () => { const items = u.items(CFG.lang); $('updList').innerHTML = ''; for (const t of items) { const li = document.createElement('li'); li.textContent = t; $('updList').appendChild(li); } $('updList').classList.toggle('hidden', !items.length); };
      this.showNotes(); $('updHave').textContent = CHANGES[0].title; box.classList.remove('hidden'); $('updChip').classList.remove('hidden'); this.updateSelf();
    });
    let poll = 0;
    window.onUpdateState = r => {
      if (!r) return;
      if (r.state === 'download') { later(false); say('Mengunduh update… 0%'); clearInterval(poll); poll = setInterval(() => { const p = A.updateProgress ? A.updateProgress() : -1; if (p >= 0) say('Mengunduh update… ' + p + '%'); }, 500); }
      else { clearInterval(poll); $('btnUpdate').disabled = false; later(true); }
      if (r.state === 'install') { this.updHere = true; label('Pasang update'); say('Unduhan selesai. Ketuk "Perbarui" / "Instal" di layar Android. (Jika diminta, izinkan "Instal aplikasi tidak dikenal" untuk Steel Front.)'); }
      if (r.state === 'browser') say('Update dibuka di browser. Setelah terunduh, buka file SteelFront.apk untuk memasang.');
      if (r.state === 'fail') say('Update gagal (' + (r.err || '?') + '). Coba lagi, atau unduh dari halaman rilis.');
      if (r.state === 'store') { if (A.openUrl) A.openUrl(PLAY); } // (Play cannot show its screen here: its page)
    };
    const run = () => { const k = this.upd && this.upd.kind;
      if (k === 'web') { location.reload(); return; } if (k === 'win') { window.open(GH + 'windows-latest/SteelFront-Setup.exe'); return; }
      if (k === 'play') { if (A.storeUpdate && this.upd.direct) A.storeUpdate(); else if (A.openUrl) A.openUrl(PLAY); return; }
      if (this.updHere && A.installUpdate && A.installUpdate()) return; if (A && A.downloadUpdate) { $('btnUpdate').disabled = true; A.downloadUpdate(APK); } };
    // the update starts by itself, once for every version, and only in the main menu: a battle is never interrupted
    this.updateSelf = () => { const u = this.upd; if (!u || this.updRan || this.running || this.launching || S_ASK() || $('scrMain').classList.contains('hidden')) return; const w = selfStart(u, A, mark()); this.updRan = true; box.classList.remove('hidden'); if (!w) return; if (w === 'reload') mark(u.key); run(); };
    const S_ASK = () => !!document.getElementById('langPick'); // (a question is open: afterwards)
    $('btnUpdate').onclick = run;
    $('btnUpdLater').onclick = () => box.classList.add('hidden'); $('updChip').onclick = () => { this.audio.click(); box.classList.remove('hidden'); };
  }
  // cloud account (Firebase): Google or email sign-in; progress uploads a few seconds after every save
  bindCloud() {
    const C = this.cloud = new Cloud(), st = t => { $('cloudStatus').textContent = t || ''; };
    const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
    const snap = () => { const o = {}; for (const k of SYNC_KEYS) o[k] = JSON.parse(JSON.stringify(CFG[k])); return o; };
    let quiet = false, timer = 0, choosing = null;
    const apply = d => {
      if (d.hudV !== 2) d = { ...d, hud: undefined, layoutWT: undefined, hudV: undefined }; // (a layout made for the old HUD)
      for (const k of SYNC_KEYS) if (d[k] !== undefined) { if (typeof CFG[k] === 'object' && CFG[k] && !Array.isArray(CFG[k])) Object.assign(CFG[k], d[k]); else CFG[k] = d[k]; }
      CFG.profile.gifts = (d.profile && d.profile.gifts) || []; // (the codes already used belong to that progress)
      quiet = true; this.techStart(d); quiet = false; LS('steelfront.dirty', null);
      $('inpName').value = CFG.profile.name; this.drawAccount();
    };
    const upload = () => { clearTimeout(timer); if (!C.signedIn || choosing) return Promise.resolve();
      return C.push(snap()).then(t => { LS('steelfront.sync', String(t)); LS('steelfront.dirty', null); st('Tersimpan di cloud ' + new Date(t).toLocaleTimeString().slice(0, 5)); })
        .catch(e => st(e.message)); };
    saveHooks.push(() => { if (quiet) return; LS('steelfront.dirty', '1'); if (C.signedIn && !choosing) { clearTimeout(timer); timer = setTimeout(upload, 4000); } });
    const sum = d => `XP ${(d.profile && d.profile.xp) || 0}, ${(d.profile && d.profile.matches) || 0} pertempuran`;
    const ask = remote => {
      choosing = remote; st(''); $('cloudChoice').classList.remove('hidden');
      $('cloudChoiceTxt').textContent = `Akun ini sudah punya progres di cloud (${sum(remote.data)}), berbeda dengan perangkat ini (${sum(snap())}). Pilih yang dipakai:`;
    };
    $('btnUseCloud').onclick = () => { const r = choosing; choosing = null; $('cloudChoice').classList.add('hidden'); if (r) { apply(r.data); this.menuRefresh(); LS('steelfront.sync', String(r.savedAt)); st('Progres cloud dipakai.'); } };
    $('btnUseLocal').onclick = () => { choosing = null; $('cloudChoice').classList.add('hidden'); upload(); };
    // after sign-in or at start-up: bring this device and the cloud in line
    const reconcile = async fresh => {
      const r = await C.load();
      const lp = CFG.profile, blank = !lp.xp && !lp.matches && !lp.kills;
      if (!r) { await upload(); st('Progres perangkat ini disimpan ke akun.'); return; }
      const dirty = LS('steelfront.dirty') === '1', newer = r.savedAt > +(LS('steelfront.sync') || 0);
      if (blank || (!dirty && newer)) { apply(r.data); this.menuRefresh(); LS('steelfront.sync', String(r.savedAt)); st('Progres dimuat dari cloud.'); }
      else if (dirty && (fresh || newer) && JSON.stringify(r.data) !== JSON.stringify(snap())) ask(r);
      else if (dirty) await upload();
      else st('Tersinkron.');
    };
    const draw = () => {
      $('cloudOff').classList.toggle('hidden', C.configured);
      $('cloudOut').classList.toggle('hidden', !C.configured || C.signedIn);
      $('cloudIn').classList.toggle('hidden', !C.configured || !C.signedIn);
      if (C.signedIn) $('cloudWho').textContent = (C.auth.email || C.auth.name || 'akun Google') + ({ google: ' (Google)', playgames: ' (Play Games)' }[C.auth.provider] || '');
      $('acctMode').textContent = C.signedIn ? 'Progres tersimpan di perangkat ini dan di akun cloud Anda.' : 'Akun tamu: progres (XP, upgrade, kamuflase, statistik) tersimpan di perangkat ini.';
      if ($('acctLabel')) $('acctLabel').textContent = CFG.profile.name + (C.signedIn ? ' ☁' : '');
    };
    this.drawCloud = draw;
    const signed = p => p.then(a => {
      if (a.name && (CFG.profile.name === 'Tamu' || !CFG.profile.name)) { CFG.profile.name = a.name.slice(0, 16); $('inpName').value = CFG.profile.name; quiet = true; save(); quiet = false; }
      draw(); st('Berhasil masuk. Menyinkronkan…'); return reconcile(true);
    }).catch(e => { st(e.message); draw(); });
    const cred = () => [$('inpEmail').value.trim(), $('inpPass').value];
    $('btnLogin').onclick = () => { const [e, p] = cred(); st('Masuk…'); signed(C.login(e, p)); };
    $('btnRegister').onclick = () => { const [e, p] = cred(); st('Mendaftar…'); signed(C.register(e, p)); };
    $('btnReset').onclick = () => { const [e] = cred(); if (!e) return st('Isi email dulu.'); C.resetPassword(e).then(() => st('Link reset kata sandi dikirim ke ' + e)).catch(x => st(x.message)); };
    $('btnLogout').onclick = () => { upload().finally(() => { C.logout(); LS('steelfront.sync', null); draw(); st('Keluar. Progres tetap ada di perangkat ini.'); }); };
    // delete the account: the second tap within 6 s does it; progress on this device stays (guest)
    let sure = 0; const del = $('btnDelAcc'), calm = () => { clearTimeout(sure); sure = 0; del.textContent = 'Hapus akun'; };
    del.onclick = () => {
      if (!sure) { del.textContent = 'Yakin? Ketuk lagi untuk menghapus'; sure = setTimeout(calm, 6000); return; }
      calm(); clearTimeout(timer); choosing = null; del.disabled = true; st('Menghapus akun…');
      C.deleteAccount().then(() => { LS('steelfront.sync', null); draw(); st('Akun dan data cloud sudah dihapus. Progres di perangkat ini tetap ada.'); }).catch(e => { draw(); st(e.message); }).finally(() => { del.disabled = false; });
    };
    $('btnSyncNow').onclick = () => { st('Menyimpan…'); upload(); };
    $('btnLoadCloud').onclick = () => { st('Memuat…'); C.load().then(r => { if (!r) return st('Belum ada data di cloud.'); apply(r.data); this.menuRefresh(); LS('steelfront.sync', String(r.savedAt)); st('Progres dimuat dari cloud.'); }).catch(e => st(e.message)); };
    // Google: native account picker in the Android app, Google Identity Services button in a browser
    if (!C.googleReady) $('gBtnWrap').classList.add('hidden');
    else if (window.Android && window.Android.googleIdToken) {
      window.onGoogleIdToken = r => {
        if (r && r.ok) return signed(C.google(r.idToken));
        if (r && r.cancelled) return st('Login Google dibatalkan.');
        // no account picker appeared: almost always the Android app (package + SHA-1) missing in Firebase
        st('Login Google gagal' + (r && r.err ? ' (' + r.err.slice(0, 140) + ')' : '') + '. Pastikan aplikasi Android com.steelfront.tank + SHA-1 sudah ditambahkan di Firebase (README "Akun cloud"), atau masuk dengan email.');
      };
      $('btnGoogleCloud').onclick = () => { st('Membuka akun Google…'); window.Android.googleIdToken(CLOUD.googleClientId); };
    } else if (C.configured) browserGoogleButton($('gBtnWrap'), tok => { st('Masuk…'); signed(C.google(tok)); });
    // Play Games: only the Google Play edition with a Play Games project
    if (C.googleReady && window.Android && window.Android.playGames && window.Android.playGames()) {
      $('btnPlayGames').classList.remove('hidden');
      window.onPlayGames = r => {
        if (r && r.ok) return signed(C.playGames(r.code, r.name));
        const f = playGamesFail(r, CLOUD.playSha1); st(f.text); if (f.detail) { const d = document.createElement('div'); d.style.cssText = 'overflow-wrap:anywhere;opacity:.7;margin-top:6px'; d.translate = false; d.textContent = f.detail; $('cloudStatus').append(d); }
      };
      $('btnPlayGames').onclick = () => { st('Membuka Play Games…'); window.Android.playGamesCode(CLOUD.googleClientId); };
    }
    $('btnPrivacy').onclick = () => { const u = 'https://github.com/AnasCraft17/Steelfront/blob/main/PRIVACY.md'; if (window.Android && window.Android.openUrl) window.Android.openUrl(u); else window.open(u, '_blank', 'noopener'); };
    draw();
    if (C.configured && C.signedIn) reconcile(false).catch(e => st(e.message));
  }
  drawAccount() {
    const p = CFG.profile; if ($('acctLabel')) $('acctLabel').textContent = p.name + (this.cloud && this.cloud.signedIn ? ' ☁' : '');
    const acc = p.shots ? Math.round(p.hits / p.shots * 100) : 0;
    $('statsBox').innerHTML = `XP ${p.xp} · Kredit ${p.cr || 0} · Pertempuran ${p.matches} · Menang ${p.wins}<br>Tank dihancurkan ${p.kills} · Gugur ${p.deaths}<br>Tembakan ${p.shots} · Kena ${p.hits} (${acc}%) · Rekor bertahan: gelombang ${p.best}`;
  }
  showScreen(id) { this.hideScreens(); if (id) $(id).classList.remove('hidden'); if (id === 'scrAccount') this.drawAccount(); if (id === 'scrShop') this.drawShop(); if (id === 'scrTech') this.tech.show(); if (id === 'scrMain') { this.menuRefresh(); if (this.updateSelf) setTimeout(() => this.updateSelf(), 600); } if (id === 'scrMain' && $('shopLabel')) $('shopLabel').textContent = 'Perlengkapan · ' + CFG.profile.cr + ' Kr'; }
  // (another screen: the HUD editor closes with the changes kept, e.g. when the battle ends while the player is still editing)
  hideScreens() { barOff(); if (this.hudEdit && this.hudEdit.on) { this.layoutReturn = false; this.hudEdit.setEditing(false); } document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden')); }
  msg(t, d) { this.hud.msg(t, d); }
  playerName() { return CFG.profile.name || 'Anda'; }
  // ---------------------------------------------------------------- menu backdrop
  // the vehicle the player has chosen in the garage, in its paint and with its bushes
  menuScene() {
    this.clearTanks();
    const o = { team: 0, ...(LAYOUT ? { x: LAYOUT.START.menu[0], z: LAYOUT.START.menu[1] } : { x: 14, z: 30 }), yaw: -2.4, camo: CFG.camo, paint: CFG.paint, bushes: true, upg: CFG.upg, load: CFG.load, rack: CFG.rack, kinds: CFG.kinds }; let t;
    try { t = this.spawnTank({ ...o, model: this.playerModel() }); } catch (e) { console.warn('menu vehicle', e); this.clearTanks(); t = this.spawnTank({ ...o, model: CFG.tankModel }); } // (a broken design must not keep the menu from opening)
    t.restGun(); t.sync(); t.engineOn = true; this.menuTank = t; this.menuKey = this.menuLook(); this.gStale = true;
    this.menuT = 0;
  }
  menuLook() { return JSON.stringify([this.designKey(), CFG.camo, CFG.paint, bushesFor(this.gKey())]); }
  // back in the menu with another vehicle, paint or bushes: show that one (the camera goes on where it was)
  menuRefresh() {
    if (this.running || this.player || this.inGarage || !this.menuTank || !this.tanks.includes(this.menuTank) || this.menuKey === this.menuLook()) return;
    const T = this.menuT; this.menuScene(); this.menuT = T;
  }
  // ---------------------------------------------------------------- tanks
  pvpNow() { return this.mode === 'pvp' || (this.mode === 'coopc' && !!this.coop.pvp); }
  spawnTank(o) {
    const p = this.findLand(o.x, o.z);
    // a workshop design: the player's own, or another player's blueprint received over the network
    // o.preset: an enemy built from one of the workshop's preset designs (model + blueprint built once, then shared)
    const pre = o.preset && BP_PRESETS[o.preset] ? this.presetModel(o.preset) : null;
    const own = !pre && o.model === 'c' ? (b => this.pvpNow() ? pvpDesign(b) : b)(o.bp ? sanitizeBP(o.bp) : blueprint()) : null; // (launchers have fewer tiers against players)
    const mdl = pre ? pre.mdl : own ? builderModel(own, this.models.b.parts.hull.geos[0].mat) : this.models[o.model] || this.models.b;
    const t = new Tank(this, mdl, { ...o, x: p.x, z: p.z });
    t.netBp = pre ? pre.bp : own; // (co-op clients rebuild it from this)
    if (own && o.player && own.add.rkT === 5 && rkTiers2(blueprint()) > 5) setTimeout(() => this.running && this.msg('PvP: peluncur dibatasi 5 tingkat', 3), 1500);
    t.y = this.world.groundAt(p.x, p.z, 200); t.sync();
    if (!o.puppet) this.clearSpawn(t);
    // bushes: the player's own (also the menu backdrop tank), or another player's received over the network
    // (o.bushSet: their lists per model; o.bushList: the list a host's roster sent)
    const bl = o.player || o.bushes ? bushesFor(t.modelId) : o.bushList ? o.bushList : o.bushSet ? o.bushSet[t.modelId] : null;
    if (Array.isArray(bl) && bl.length) { const l = bl.slice(0, MAX_BUSHES).filter(b => b && typeof b === 'object'); attachBushes(t, l); t.bushList = l; }
    this.scene.add(t.root); this.tanks.push(t);
    return t;
  }
  // bought equipment the player's tank carries into this battle (up to SHOP.take of each)
  takeExtra() { const X = {}; for (const it of SHOP) X[it.id] = Math.min(CFG.inv[it.id] || 0, it.take); this.extra = { ...X }; return X; }
  // the tank used up a consumable: bought ones leave the store (the standard kit is used first)
  onConsume(kind, left) {
    const X = this.extra; if (!X || !X[kind]) return;
    if (left != null && left >= X[kind]) return; // still within the bought ones' reserve -> a standard one was used
    X[kind]--; CFG.inv[kind] = Math.max(0, (CFG.inv[kind] || 0) - 1); save();
  }
  drawShop() {
    $('crNow').textContent = CFG.profile.cr;
    $('shopRows').innerHTML = SHOP.map(it => { const n = CFG.inv[it.id] || 0, ok = CFG.profile.cr >= it.price;
      return `<div class="upg"><span><b>${it.name}</b> <small style="color:var(--dim)">gudang ${n} · dibawa maks ${it.take}</small><br><small style="color:var(--dim)">${it.d}</small></span><span style="display:flex;gap:6px"><button data-b="${it.id}" ${ok ? '' : 'disabled style="opacity:.5"'}>${it.price} Kr</button>${n > 0 ? `<button data-s="${it.id}" title="Jual (setengah harga)">Jual</button>` : ''}</span></div>`; }).join('');
    $('shopRows').querySelectorAll('[data-b]').forEach(b => b.onclick = () => { const it = SHOP.find(x => x.id === b.dataset.b); if (CFG.profile.cr < it.price) return; CFG.profile.cr -= it.price; CFG.inv[it.id] = (CFG.inv[it.id] || 0) + 1; save(); this.audio.click(); this.drawShop(); });
    $('shopRows').querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const it = SHOP.find(x => x.id === b.dataset.s); if (!(CFG.inv[it.id] > 0)) return; CFG.inv[it.id]--; CFG.profile.cr += Math.floor(it.price / 2); save(); this.audio.click(); this.drawShop(); });
  }
  findLand(x, z) {
    // prefer a spot clear of trees too (a tank spawned between two trunks could not move); in a dense wood the
    // first otherwise good spot is used and spawnTank fells the trees in the way
    let first = null;
    for (let i = 0; i < 60; i++) {
      const r = i * 6, a = i * 2.4; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (this.terrain.heightAt(px, pz) < WATER_Y + 0.6) continue;
      if (this.world.queryBlocks(px, pz, 7).some(b => !b.deck)) continue;
      if (this.world.queryProps(px, pz, 8).some(o => o.kind === 'bld' && nearBld(o, px, pz, 5))) continue;
      if (!first) first = { x: px, z: pz };
      if (this.world.queryProps(px, pz, 8).some(o => o.kind === 'tree' && Math.hypot(o.x - px, o.z - pz) < 6.5)) continue;
      return { x: px, z: pz };
    }
    return first || { x, z };
  }
  // fell every tree standing on / right against a freshly spawned tank, so it can always drive off
  clearSpawn(t) {
    const W = this.world, f = t.forward, hl = (t.M.hl || 4) * 1.0 + 1.2, hw = (t.M.hw || 1.95) + 1.2;
    for (const o of W.queryProps(t.pos.x, t.pos.z, hl + 2)) {
      if (o.kind !== 'tree') continue;
      const dx = o.x - t.pos.x, dz = o.z - t.pos.z, al = dx * f.x + dz * f.z, sd = dx * f.z - dz * f.x;
      if (Math.abs(al) < hl && Math.abs(sd) < hw) W.fellTree(o, new THREE.Vector3(dx, 0, dz));
    }
  }
  clearTanks() {
    for (const t of this.tanks) t.dispose(); this.parts.clear(); this.casings.clear();
    for (const id of [...this.audio.loops.keys()]) if (!id.startsWith('amb')) this.audio.stopLoop(id);
    if (this.recovery) this.recovery.clear(); this.rescue = null; this.artm = null;
    if (this.smokes) { this.smokes.clear(); this.fx.fires = this.fx.fires.filter(f => f.kind !== 'screen'); } // (no smoke left over from the last round)
    this.kd = null; document.body.classList.remove('kamride'); this.tanks = []; this.ais = []; this.player = null; this.ballistics && (this.ballistics.list.forEach(p => p.tracer && this.fx.removeTracer(p.tracer)), this.ballistics.list = []);
    this.spotted.clear();
  }
  // nearest good place to put a tank near (x, z): dry and well away from the river, nearly flat, not inside a
  // building, prop or block. Searches outwards in rings; deterministic.
  spawnSpot(x, z) {
    const W = this.world, T = this.terrain;
    const ok = (px, pz) => {
      if (riverDist(px, pz) < RIVER_CLEAR || T.heightAt(px, pz) < WATER_Y + 2) return false;
      let lo = 1e9, hi = -1e9; for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5], [0, 0]]) { const h = T.heightAt(px + a, pz + b); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      if (hi - lo > 1.6) return false;
      if (W.mb && W.mb.list.some(o => nearBld(o, px, pz, LAYOUT ? 5 : 7))) return false;
      if (W.queryBlocks(px, pz, 8).length || W.queryProps(px, pz, 6).some(o => o.kind !== 'tree')) return false;
      return true;
    };
    for (let r = 0; r <= 120; r += 6) for (let k = 0, n = r ? Math.ceil(r / 3) : 1; k < n; k++) { const a = k / n * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (ok(px, pz)) return { x: px, z: pz }; }
    return { x, z };
  }
  // The modes whose enemies arrive in waves, or that fill two teams: every type of vehicle is built behind the loading
  // screen, one per frame, instead of stopping the battle when the first of its kind drives in.
  foeTypes() { return Object.keys(BP_PRESETS).filter(k => !NO_AI.includes(k)); }
  hasWaves(mode, idx = 0) { return isLt(mode) || mode === 'artm' || mode === 'survival' || mode === 'rescue' || mode === 'coop' || mode === 'b10' || mode === 'pvp10' || (mode === 'campaign' && !!(MISSIONS[idx] && MISSIONS[idx].waves)); }
  async prepare(mode, idx) { setLight(this, isLt(mode));
    const l = this.hasWaves(mode, idx) ? [...(mode === 'rescue' ? ['bergepz4', 'sdkfz9'] : []), ...(R => mode === 'artm' && artTypes(idx) || R)(this.newRoster())].filter(id => id !== 'b' && !this.readyTypes.has(id)) : (this.newRoster(), []); if (!l.length) return;
    const el = $('boot'); el.classList.remove('hidden');
    for (let i = 0; i < l.length; i++) { progress((i + 0.5) / l.length * 0.99, 'Menyiapkan kendaraan tempur…'); await nextFrame(); this.readyModel(l[i]); }
  }
  async launch(mode, idx = 0) { if (this.launching) return;
    const map = this.mapFor(mode); if (map && goMap(map, { do: 'mode', mode, idx, briefed: this.briefed, ...this.playOpts() })) return; this.launching = true; try { await this.prepare(mode, idx); } catch (e) { console.warn('prepare', e); }
    if (mode !== 'campaign' || this.briefed) { progress(0, 'Menyiapkan medan perang…'); $('boot').classList.remove('hidden'); await nextFrame(); await nextFrame(); } // (the loading screen is really on the screen before the long work)
    this.launching = false; try { this.startMode(mode, idx); } catch (e) { this.failed(e); setTimeout(() => { throw e; }); return; } if (this.running && !(mode === 'campaign' && this.briefed)) this.open(); else $('boot').classList.add('hidden'); }
  // another map than the loaded one is wanted for this mode: its name (the shooting range and the test course lie outside every map)
  mapFor(mode) { const w = ownMap(mode) || (mode === 'test' || mode === 'range' ? MAP_ID : wanted()); return w !== MAP_ID ? w : null; }
  playOpts() { return { opts: { selTime: $('selTime').value, selWeather: $('selWeather').value, selDiff: $('selDiff').value }, cycle: $('chkCycle').checked }; }
  // the game's page was started again for another map: carry on with what was about to begin
  resumeOnMap() {
    const g = takeMap(); if (!g) return; if (g.keep) choose(g.keep); this.drawMaps();
    for (const k in g.opts || {}) $(k).value = g.opts[k]; if (g.opts) $('chkCycle').checked = !!g.cycle;
    if (g.do === 'mode') { this.briefed = !!g.briefed; this.launch(g.mode, g.idx || 0); }
    else if (g.do === 'host') { this.showScreen('scrMP'); const k = $('mpKind'); k.value = g.kind; k.onchange(); $('mpMax').value = g.max; $('mpTarget').value = g.target; $('mpRoom').value = g.room; $(g.btn).onclick(); }
    else if (g.do === 'join') { this.showScreen('scrMP'); if (!g.lan && !g.online) $('mpRoom').value = g.args[1] || ''; this.joinCoop(g.lan ? new AndroidLan() : g.online ? new Online() : new WsRelay(), ...g.args); }
  }
  drawMaps() { for (const id of ['selMap', 'mpMap']) { const el = $(id); if (!el.options.length) el.innerHTML = MAPS.map(m => `<option value="${m.id}">${m.name}</option>`).join(''); el.value = wanted(); el.onchange = () => { choose(el.value); this.drawMaps(); }; } $('mapNote').textContent = MAPS.find(m => m.id === wanted()).desc; }
  // the types the AI drives in this battle: a random part of all of its class (another one every time), so that a phone holds a dozen or two models
  // instead of all of them; the models no battle needs any more are let go
  newRoster() {
    const cls = eraOfBp(CFG.useBp ? CFG.bp : null), of = c => this.light ? LIGHT_AI : foesOf(c, ['m1', ...this.foeTypes()]).map(k => k === 'm1' ? 'b' : k);
    this.roster = roster(of(cls), rosterSize()); for (const c of ['modern', 'old']) if (c !== cls && !this.light) this.roster.push(...roster(of(c), 4)); // (should the player change to a vehicle of another class during the battle)
    this.dropModels(this.roster); return this.roster;
  }
  dropModels(keep) {
    const C = this._presetMdl || {}; for (const id in C) { const M = C[id].mdl; if (keep.includes(id) || [...this.tanks, this.menuTank, this.gTank].some(t => t && t.model === M)) continue;
      if (this.warm) this.warm.keep = []; forgetModel(M); this.readyTypes.delete(id); delete C[id];
      const off = g => { const L = drawGeo(g, 0); if (L) L.g.dispose(); g.dispose(); }; for (const k in M.parts) for (const { geo } of M.parts[k].geos) off(geo); if (M._batch) for (const l of M._batch.values()) for (const { geo } of l) off(geo); dropTrack(M); }
  }
  // builds a type with all that is worked out on first use (how far its gun can dip); each: is given the vehicle before it goes again
  readyModel(id, each) {
    const at = this.player || this.menuTank, p = at ? at.pos : { x: 60, z: 40 }, t = this.spawnTank({ team: 1, x: p.x, z: p.z, yaw: 0, camo: 'enemy', model: 'c', preset: id, puppet: true, load: { APFSDS: 1 } });
    try { t.depressionAt(0); if (!t.batched) t.makeBatch(t.model); (this.tankLod || (this.tankLod = new TankLod(this))).list(t); if (each) each(t); } finally { this.removeTank(t); } this.readyTypes.add(id);
  }
  presetModel(id) {
    const C = this._presetMdl || (this._presetMdl = {});
    if (!C[id]) { const bp = sanitizeBP(newBlueprint(id)); C[id] = { bp, mdl: builderModel(bp, this.models.b.parts.hull.geos[0].mat), name: BP_PRESETS[id].name }; }
    return C[id];
  }
  // test mode targets: the standard tank and every workshop preset
  testTypes() { return [{ id: 'b', name: 'Tank standar' }, ...Object.entries(BP_PRESETS).map(([id, p]) => ({ id, name: p.name }))]; }
  removeTank(t) {
    const i = this.tanks.indexOf(t); if (i < 0) return;
    t.dispose(); this.tanks.splice(i, 1); this.ais = this.ais.filter(a => a.t !== t); this.spotted.delete(t); this.fx.clearWreck(t);
    for (const id of ['eng' + t.id, 'trk' + t.id]) this.audio.stopLoop(id);
  }
  // the class of the vehicle the player (the host, in an online battle) is driving now: the AI, friend and foe, comes in the same one
  battleClass() { const P = this.player, bp = P && this.tanks.includes(P) ? P.netBp : CFG.useBp ? CFG.bp : null; return eraOfBp(bp); }
  // the AI's vehicles: every type of that class the workshop offers (its preset designs), the standard tank being a modern one
  enemyType() {
    const ids = this.light ? LIGHT_AI : foesOf(this.battleClass(), ['m1', ...this.foeTypes()]).map(k => k === 'm1' ? 'b' : k); // (the AI fights in the line of sight: no artillery)
    let l = this.roster ? ids.filter(k => this.roster.includes(k)) : []; if (!l.length) { l = roster(ids, 4); this.roster = [...(this.roster || []), ...l]; } // (the player has changed to a vehicle of the other class)
    return l[Math.floor(Math.random() * l.length)];
  }
  addEnemy(x, z, yaw, opts = {}) {
    const kind = opts.preset || this.enemyType(), pre = kind !== 'b' && BP_PRESETS[kind] ? kind : null;
    const t = this.spawnTank({ team: 1, x, z, yaw, camo: 'enemy', model: pre ? 'c' : 'b', preset: pre || undefined, name: 'Musuh', load: { APFSDS: 24, HEAT: 10, HE: 6, SMOKE: 0 } });
    t.enemyKind = pre ? BP_PRESETS[pre].name : 'Standar';
    t.manual = false; const ai = new AI(this, t, { skill: this.diff * (opts.skill || 1), ...opts }); t.ai = ai; this.ais.push(ai);
    return t;
  }
  palAI(t) { const a = new AI(this, t, { skill: 0.35 }); a.hold = true; return a; } // (stands where he is, aims and fires)
  // the list of artillery missions, with the stars won and the vehicle that will drive out
  drawArtm() {
    const own = CFG.useBp && isGun(CFG.bp), B = CFG.artm || {}; $('artmCar').textContent = own ? `Kendaraan: ${CFG.bp.name || (BP_PRESETS[CFG.bp.base] || {}).name || ''}` : 'Kendaraan Anda bukan artileri, jadi dipinjami truk artileri 155 mm. Pilih artileri sendiri di Garasi.';
    $('artmList').innerHTML = ARTM.map((m, i) => `<button class="card mbtn artm" data-i="${i}"><b>${i + 1}</b><span><em>${m.name}</em><small>${m.text}</small></span><i>${stars(B[m.id] || 0)}</i></button>`).join(''); $('artmList').querySelectorAll('button').forEach(b => b.onclick = () => { this.audio.resume(); this.launch('artm', +b.dataset.i); });
  }
  // ---------------------------------------------------------------- modes
  // what to start again: 10 vs 10 is PvP with every place filled
  get modeKey() { return this.light && !this.coop.active ? this.b10 ? 'lt10' : 'ltw' : this.b10 && !this.b10.client ? 'b10' : this.tutor ? 'tutor' : this.mode; }
  startMode(mode, missionIdx = 0) {
    if (this.hitCam) this.hitCam.hide();
    this.endTutor(); const tut = mode === 'tutor'; if (tut) mode = 'training'; // (the tutorial runs on the training ground)
    setLight(this, isLt(mode) || mode === 'coopc' && !!(this._coopInit && this._coopInit.light)); mode = baseMode(mode);
    const ten = mode === 'b10'; if (ten) mode = 'pvp'; if (this.b10) { this.b10.hide(); this.b10 = null; }
    this.audio.resume(); this.audio.bgm('battle');
    if (this.test) { this.test.dispose(); this.test = null; }
    this.mode = mode; this.missionIdx = missionIdx;
    this.diff = +$('selDiff').value;
    let hour = +$('selTime').value, weather = $('selWeather').value; this.cycle = $('chkCycle').checked; if (tut) { hour = 10; weather = 'clear'; this.cycle = false; }
    if (mode === 'campaign') { missionIdx = Math.min(missionIdx, MISSIONS.length - 1); this.missionIdx = missionIdx; const M = MISSIONS[missionIdx]; hour = M.time; weather = M.weather;
      if (!this.briefed) { this.briefed = true; $('briefTitle').textContent = `Misi ${missionIdx + 1}: ${M.name}`; $('briefText').textContent = M.text; $('briefGo').onclick = () => this.launch('campaign', missionIdx); this.showScreen('scrBrief'); return; }
    }
    const CI = mode === 'coopc' ? this._coopInit : null; // client: time, weather and spawn come from the host
    if (CI) { hour = CI.hour; weather = CI.weather; this.diff = CI.diff; this.cycle = false; }
    this.briefed = false; this.waveDefs = null; this.pvpState = null;
    this.setWeather(weather); this.setTime(hour);
    this.clearTanks(); if (this.gScene) rest(this.gScene); // (the hall is not seen during a battle)
    this.stats = { shots: 0, hits: 0, pens: 0, kills: 0 }; this.wave = 0; this.waveT = 0; this.ended = false; this.respawnT = 0; this.lasedRange = 0;
    let ps = LAYOUT ? [...LAYOUT.START.free, -Math.PI / 2] : [60, 40, 0];
    if (mode === 'training') ps = [330, 520, -Math.PI / 2];
    // combat: fixed team bases at the map's road entries (as in War Thunder), the enemy at the opposite one; one of
    // four match-ups. Never a random spot (that could be on a river bank or in a field of trees).
    let foe = null;
    if (mode === 'combat') { const [a, b] = COMBAT_BASES[Math.floor(Math.random() * COMBAT_BASES.length)]; const p = this.spawnSpot(a[0], a[1]); ps = [p.x, p.z, Math.atan2(b[0] - p.x, b[1] - p.z)]; foe = b; }
    this.rescue = mode === 'rescue' ? new Rescue(this, COMBAT_BASES) : null; if (this.rescue) ps = this.rescue.start;
    if (mode === 'survival' || mode === 'coop') ps = LAYOUT ? [...LAYOUT.START.survival, Math.PI] : [-40, 260, Math.PI];
    if (ten || (CI && CI.b10)) this.b10 = new Battle10(this, !!CI);
    if (mode === 'pvp') { const b = this.teamBase(0, 0, this.artyChosen()); ps = [b.x, b.z, b.yaw]; }
    if (CI) ps = [CI.x, CI.z, CI.yaw];
    if (mode === 'campaign') ps = MISSIONS[missionIdx].player;
    else if (!CI && mode !== 'pvp') { const p = this.spawnSpot(ps[0], ps[1]); ps = [p.x, p.z, ps[2]]; } // clear of water, slopes and buildings
    this.artm = mode === 'artm' ? new ArtyMission(this, COMBAT_BASES, missionIdx) : null; if (this.artm) ps = this.artm.start; const lent = this.artm ? loaner(CFG.useBp ? CFG.bp : null) : null;
    this.home = { x: ps[0], z: ps[1], yaw: ps[2] }; this.parked = {}; // parked: vehicles left at the base (switchTo)
    this.homes = null; this.supOn = false; // the base of the modes without teams: where the player started
    const P = this.spawnTank({ team: 0, x: ps[0], z: ps[1], yaw: ps[2], player: true, camo: CFG.camo, paint: CFG.paint, model: tut ? 'b' : lent ? 'c' : this.playerModel(mode), bp: lent || undefined, upg: CFG.upg, load: CFG.load, rack: CFG.rack, kinds: CFG.kinds, extra: tut ? (this.extra = {}) : this.takeExtra(), name: CFG.profile.name });
    P.manual = CFG.gearMode === 'manual' && !tut; this.player = P; this.stress = 0; this.audio.mood = 'c'; this.crewVoice('ready', 1200);
    this.camYaw = P.yaw; this.camPitch = 0.05; P.aimYaw = P.yaw; this.view = 'third'; this.zoom = 1; this.look = null; this.support.reset(); camLoad(this);
    if (mode === 'training') {
      this.targets = [[180, 512], [30, 528], [-170, 515], [-470, 525]].map(([x, z]) => this.addEnemy(x, z, Math.PI / 2 + (Math.random() - .5), { static: true, passive: true }));
      this.objective = () => `Target tersisa: ${this.tanks.filter(t => t.team === 1 && t.alive).length}/4 · amunisi tak terbatas`; if (tut) { this.tutor = new Tutor(this); this.objective = () => ''; }
    } else if (mode === 'free') this.objective = () => '';
    else if (mode === 'artm') { this.artm.begin(); this.objective = () => this.artm ? this.artm.text() : ''; if (lent) setTimeout(() => this.running && this.artm && this.msg('Dipinjami truk artileri 155 mm untuk misi ini', 3.5), 5500); }
    else if (mode === 'rescue') { this.rescue.begin(); this.objective = () => this.rescue ? this.rescue.text() : ''; }
    else if (mode === 'test' || mode === 'range') { this.test = new TestMode(this, mode === 'test' ? 'susp' : 'range'); this.test.start(); this.objective = () => mode === 'test' ? '' : 'Amunisi tak terbatas'; }
    else if (mode === 'sbox') this.objective = () => `Mabar sandbox · ${1 + this.coop.peers.size} pemain · bebas saling uji tembak`;
    else if (mode === 'combat') {
      // the enemy platoon in a line abreast at its base, facing the centre
      const fx = foe[0], fz = foe[1], ux = ps[0] - fx, uz = ps[1] - fz, L = Math.hypot(ux, uz), sx = -uz / L, sz = ux / L;
      for (let i = 0; i < 4; i++) { const p = this.spawnSpot(fx + sx * (i - 1.5) * 22, fz + sz * (i - 1.5) * 22); this.addEnemy(p.x, p.z, Math.atan2(ps[0] - p.x, ps[1] - p.z)); }
      this.objective = () => `Musuh tersisa: ${this.enemiesAlive()}`;
    } else if (mode === 'coop') { this.waveT = 6; this.objective = () => `Co-op · gelombang ${this.wave} · musuh ${this.enemiesAlive()} · pemain ${1 + this.coop.peers.size}`; }
    else if (mode === 'pvp') { this.pvpState = { score: [0, 0], target: this.coop.target || 20, end: this.clock + (ten ? TIME10 : 600) }; if (ten) this.b10.start(); this.objective = () => ten && this.b10 ? this.b10.text() : this.pvpText(this.pvpState.score[0], this.pvpState.score[1], this.pvpState.target, this.pvpState.end - this.clock, 0); }
    else if (mode === 'coopc') { this.wave = CI.wave || 0; this.objective = () => { const c = this.coop, sc = c.score; if (this.b10) return this.b10.text(); return c.pvp ? (sc ? this.pvpText(sc[c.myTeam], sc[1 - c.myTeam], sc[2], sc[3], c.myTeam) : 'PvP') : (c.objective || 'Co-op'); }; }
    else if (mode === 'survival') { this.waveT = 3; this.objective = () => `Gelombang ${this.wave} · musuh ${this.enemiesAlive()} · kill ${this.stats.kills}`; }
    else if (mode === 'campaign') {
      const M = MISSIONS[missionIdx];
      if (M.enemies) for (const [x, z, y, amb] of M.enemies) this.addEnemy(x, z, y, amb ? { passive: true, home: new THREE.Vector3(x, 0, z) } : {});
      if (M.waves) { this.waveDefs = M.waves; this.wave = 0; this.waveT = 4; }
      this.objective = () => M.waves ? `Gelombang ${this.wave}/${M.waves.length} · musuh ${this.enemiesAlive()}` : `Musuh tersisa: ${this.enemiesAlive()}`;
    }
    if (this.light) { const say = this.lightSaid; this.lightSaid = null; if (say) setTimeout(() => this.running && this.msg(say, 4), 5500); }
    $('tbMode').textContent = tut ? '' : (this.light ? 'Kendaraan ringan · ' : '') + (this.b10 ? '10 vs 10' : MODES.find(m => m.id === mode).name) + (mode === 'campaign' ? ' · ' + MISSIONS[missionIdx].name : this.artm ? ' · ' + ARTM[missionIdx].name : '');
    this.hideScreens(); $('hud').classList.remove('hidden'); $('ctl').classList.remove('hidden'); $('garageUI').classList.add('hidden');
    this.input.setTouchVisible(this.coarse); this.input.enabled = true;
    this.running = true; this.paused = false; this.inGarage = false;
    (this.warm || (this.warm = new Warm(this))).start(); if (this.roster) this.dropModels(this.roster); // everything that turns up during the battle is prepared now (see warm.js)
    if (this.hitCam) this.hitCam.warm(this.renderer); // pre-compile its shaders: no freeze on the first hit
    if (mode === 'training' && !tut) this.msg('Sight · Bidik · Tembak (jarak diukur otomatis)', 3);
    // mode name: shown at the start, then fades out by itself
    (this.modeShown = () => { const tb = $('tbMode'); tb.classList.remove('gone', 'hide'); clearTimeout(this._tbT); clearTimeout(this._tbT2);
      this._tbT = setTimeout(() => tb.classList.add('gone'), 4000); this._tbT2 = setTimeout(() => tb.classList.add('hide'), 5300); })();
    clearInterval(this.audio.tryT); this.audio.stopLoop('own-try');
    this.audio.loop('own-track', 'track'); this.audio.loop('own-motor', 'motor');
  }
  // ---------------------------------------------------------------- co-op menu
  bindCoopUI() {
    const st = t => { $('mpStatus').textContent = t; }; this.coop.status = st;
    const lan = AndroidLan.available();
    $('mpLanHost').disabled = $('mpLanFind').disabled = $('mpLanJoin').disabled = !lan;
    if (!lan) $('mpLanNote').textContent = 'LAN langsung hanya tersedia di aplikasi Android. Di browser gunakan relay.';
    $('mpRelay').value = localStorage.getItem('steelfront.relay') || (location.hostname && location.hostname !== 'appassets.androidplatform.net' ? location.hostname + ':47800' : '');
    const kindSel = $('mpKind'), maxSel = $('mpMax'), saved = JSON.parse(localStorage.getItem('steelfront.room') || '{}');
    const fillMax = () => {
      const lt = isLt(kindSel.value), ten = kindSel.value === 'pvp10' || kindSel.value === 'pvplt', pv = ten || kindSel.value === 'pvp', sb = kindSel.value === 'sandbox', hi = pv ? 20 : 10, want = saved[kindSel.value] || (ten ? 20 : pv ? 8 : 4);
      maxSel.innerHTML = ''; for (let n = 2; n <= hi; n++) maxSel.add(new Option(n + ' pemain', n, false, n === want));
      $('mpTargetRow').style.display = pv && !ten ? '' : 'none';
      $('mpKindNote').textContent = (lt ? 'Khusus kendaraan lapis baja ringan: pickup bersenjata, half-track, mobil lapis baja, dan kendaraan bersenapan mesin. Pemain yang belum punya dipinjami satu. AI juga hanya memakai kendaraan ringan. ' : '') + (sb ? 'Jelajah bebas bersama, tanpa AI. Setiap pemain mengendarai rancangan dari Bengkel tank-nya sendiri (bentuk, armor, ERA, kru ikut terkirim) dan bebas saling uji tembak. Rancangan bisa diubah di tengah sesi: Jeda › Bengkel tank.' : ten ? 'Dua tim berisi 10 tank. Kursi yang tidak diisi pemain dikemudikan AI, dan pemain yang masuk menggantikan satu AI. Setiap peserta punya 3 kesempatan; setelah hancur, pilih tank berikutnya. Artileri mulai paling belakang. Tim yang kehabisan tank kalah; setelah 15 menit, sisa tank terbanyak menang.' : pv ? 'Dua tim (Biru vs Merah), pemain baru masuk ke tim yang lebih sedikit. Tim yang lebih dulu mencapai target kill, atau unggul setelah 10 menit, menang. Tembakan ke kawan satu tim tidak berpengaruh.'
        : 'Semua pemain satu tim melawan gelombang tank AI. Host menjalankan AI dan kehancuran dunia; pemain lain bisa bergabung kapan saja.');
    };
    if (saved.kind) kindSel.value = saved.kind; fillMax();
    kindSel.onchange = fillMax;
    maxSel.onchange = () => { saved[kindSel.value] = +maxSel.value; saved.kind = kindSel.value; localStorage.setItem('steelfront.room', JSON.stringify(saved)); };
    const room = () => ({ kind: kindSel.value, max: +maxSel.value, target: +$('mpTarget').value });
    const hostGame = () => { const R = room(); Object.assign(this.coop, R); if (R.kind === 'pvp10' || R.kind === 'pvplt') this.coop.kind = 'pvp'; if (R.kind === 'cooplt') this.coop.kind = 'coop'; saved.kind = R.kind; saved[R.kind] = R.max; localStorage.setItem('steelfront.room', JSON.stringify(saved)); this.audio.resume(); this.startMode(R.kind === 'sandbox' ? 'sbox' : R.kind === 'pvp10' ? 'b10' : R.kind); this.open(); return R; };
    const elsewhere = btn => { const m = this.mapFor(kindSel.value); return !!m && goMap(m, { do: 'host', btn, ...room(), room: $('mpRoom').value, ...this.playOpts() }); }; // another map: the page starts again and then opens the room
    $('mpLanHost').onclick = async () => { if (elsewhere('mpLanHost')) return;
      await this.prepare(kindSel.value); const T = new AndroidLan(), R = hostGame();
      this.coop.onHostOpen = ip => this.msg(`Room ${roomName(R.kind)} (maks ${R.max}) dibuka · IP ` + (ip || T.ip()), 6);
      this.coop.startHost(T, CFG.profile.name, R.max, R.kind);
    };
    $('mpLanFind').onclick = () => {
      const T = new AndroidLan(); $('mpFound').innerHTML = ''; st('Mencari room…');
      T.on = (k, p, d) => {
        if (k === 'found') { const [ip, name, md, mx] = d.split('|'); const b = document.createElement('button'); b.className = 'mbtn'; b.textContent = `Gabung ${name}${md ? ' · ' + (KIND[md] || 'Co-op') : ''}${mx ? ' · maks ' + mx : ''} (${ip})`; b.onclick = () => this.joinCoop(new AndroidLan(), ip); $('mpFound').appendChild(b); }
        if (k === 'discoverDone') st($('mpFound').children.length ? 'Pilih room' : 'Tidak ada room ditemukan. Pastikan host sudah membuat room, atau masukkan IP.');
        if (k === 'error') st(d);
      };
      T.discover(4000);
    };
    $('mpLanJoin').onclick = () => { const ip = $('mpLanIp').value.trim(); if (ip) this.joinCoop(new AndroidLan(), ip); };
    // internet: rooms on our own server
    const mapName = id => (MAPS.find(m => m.id === id) || { name: '?' }).name;
    $('mpNet').classList.toggle('hidden', !Online.server);
    $('mpNetPriv').checked = !!saved.priv; $('mpNetPriv').onchange = () => { saved.priv = $('mpNetPriv').checked; localStorage.setItem('steelfront.room', JSON.stringify(saved)); };
    const down = 'Server tidak bisa dihubungi. Periksa internet lalu coba lagi.';
    const netRooms = async () => {
      const box = $('mpNetList'); box.innerHTML = ''; st('Mencari room…'); let l; try { l = await Online.rooms(); } catch (e) { return st(down); }
      for (const r of l) {
        const b = document.createElement('button'), full = r.p >= r.x, old = r.v !== VER; b.className = 'mbtn'; b.disabled = full || old;
        for (const [t, no] of [[r.n, 1], [KIND[r.k] || r.k], [mapName(r.m)], [`${r.p}/${r.x}`], [full ? 'Penuh' : old ? 'Versi game berbeda' : '']]) if (t) { const s = document.createElement('span'); s.textContent = t; if (no) s.className = 'rn'; b.appendChild(s); }
        b.onclick = () => this.joinCoop(new Online(), r.c); box.appendChild(b);
      }
      st(l.length ? 'Pilih room' : 'Belum ada room terbuka. Buat room, lalu ajak teman.');
    };
    $('mpNetHost').onclick = async () => { if (elsewhere('mpNetHost')) return; await this.prepare(kindSel.value); const R = hostGame(), pub = !saved.priv;
      this.coop.onHostOpen = c => this.msg(`Room online dibuka · kode ${c}`, 8); this.coop.startHost(new Online(), { ...R, pub }); };
    $('mpNetFind').onclick = netRooms;
    $('mpNetQuick').onclick = async () => { // the fullest open room of the chosen mode, or a new one
      if (this.quickT) return; this.quickT = true; st('Mencari room…'); let l; try { l = await Online.rooms(); } catch (e) { return st(down); } finally { this.quickT = false; }
      const r = l.find(r => r.k === kindSel.value && r.v === VER && r.p < r.x); if (r) return this.joinCoop(new Online(), r.c);
      saved.priv = $('mpNetPriv').checked = false; localStorage.setItem('steelfront.room', JSON.stringify(saved)); $('mpNetHost').onclick();
    };
    $('mpNetJoin').onclick = () => { const c = $('mpNetCode').value.trim().toUpperCase(); if (!/^[A-Z2-9]{5}$/.test(c)) return st('Kode room terdiri dari 5 huruf atau angka'); this.joinCoop(new Online(), c); };
    const relay = () => { const a = $('mpRelay').value.trim(); localStorage.setItem('steelfront.relay', a); return a; };
    $('mpRelayHost').onclick = async () => { const a = relay(); if (!a) return st('Isi alamat relay'); if (elsewhere('mpRelayHost')) return; await this.prepare(kindSel.value); const R = hostGame(); this.coop.onHostOpen = () => this.msg(`Room ${roomName(R.kind)} (maks ${R.max}) dibuka di relay ` + a, 5); this.coop.startHost(new WsRelay(), a, $('mpRoom').value.trim(), R.max); };
    $('mpRelayJoin').onclick = () => { const a = relay(); if (!a) return st('Isi alamat relay'); this.joinCoop(new WsRelay(), a, $('mpRoom').value.trim()); };
  }
  joinCoop(T, ...args) { this.audio.resume(); this.coop.startClient(T, ...args); }
  get clock() { return performance.now() / 1000; }
  // the line at the top: plain text, or in team battles a board with both teams in their colours
  scoreboard() {
    const c = this.coop, S = this.pvpState, sc = c.score; let q = null, me = 0, L = 0;
    if (this.b10) { me = this.b10.client ? c.myTeam : 0; q = this.b10.client ? sc : this.b10.score(); if (q && q.length < 6) q = null; L = Math.max(0, this.b10.lives); }
    else if (this.mode === 'pvp' && S) q = [S.score[0], S.score[1], S.target, Math.max(0, Math.round(S.end - this.clock))];
    else if (this.mode === 'coopc' && c.pvp && sc) { q = sc; me = c.myTeam; }
    const el = $('score'), key = q ? [me, L, ...q].join() : ''; if (key !== this.sbKey) {
      this.sbKey = key; el.classList.toggle('hidden', !q); $('tbObj').classList.toggle('hidden', !!q);
      if (q) {
        const ten = !!this.b10, sec = Math.round(q[3]), put = (id, t) => { const e = $(id); if (this['_' + id] !== t) { e.textContent = this['_' + id] = t; } };
        put('sbA', String(q[0])); put('sbB', String(q[1])); put('sbT', `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`); $('sbT').classList.toggle('last', sec <= 60);
        el.classList.toggle('me0', me === 0); el.classList.toggle('me1', me === 1); el.classList.toggle('ten', ten);
        const max = ten ? SIZE10 * LIVES10 : q[2] || 1, v = ten ? [q[4], q[5]] : [q[0], q[1]]; // 10 vs 10: tanks left; otherwise: the way to the target
        el.querySelectorAll('.pp').forEach((e, i) => { const n = Math.min(10, Math.ceil(10 * v[i] / max)), l = e.children.length; [...e.children].forEach((p, j) => p.classList.toggle('f', (i ? j : l - 1 - j) < n)); }); // (they empty towards the clock's far side)
        put('sbM', ten ? `SISA TANK ${q[4]} – ${q[5]}` : `TARGET ${q[2]}`);
        if (ten) [...$('sbL').children].forEach((e, i) => e.classList.toggle('off', i >= L));
      }
    }
    if (!q) { const t = this.objective ? this.objective() : ''; if (t !== this.objTxt) $('tbObj').textContent = this.objTxt = t; }
  }
  pvpText(mine, theirs, target, left, team) {
    const L = Math.max(0, Math.round(left)); return `Tim ${team === 0 ? 'Biru' : 'Merah'} (Anda) ${mine} – ${theirs} · target ${target} · ${Math.floor(L / 60)}:${String(L % 60).padStart(2, '0')}`;
  }
  // PvP bases at opposite ends of the map; i-th player of a team is placed in rows facing the enemy base
  // (an artillery lorry far behind everyone else; the places that another tank stands on are passed over)
  // co-op: a place for one who joins, 40 m and more from everybody, on the host's bank
  mateSpot(at) { const side = riverSide(at.x, at.z); let best = null, bs = -1; for (let i = 0; i < 16; i++) { const a = i * 2.4 + 0.6, r = 45 + (i >> 2) * 14, p = this.spawnSpot(at.x + Math.cos(a) * r, at.z + Math.sin(a) * r); if (riverSide(p.x, p.z) !== side) continue; let d = 60; for (const t of this.tanks) if (!t.netHidden) d = Math.min(d, Math.hypot(t.pos.x - p.x, t.pos.z - p.z)); if (d > bs) { bs = d; best = p; } if (d >= 40) break; } return best || this.findLand(at.x + 14, at.z + 14); }
  // where a tank of a team starts: a place well away from every other tank, somewhere along the team's whole front (not always its middle)
  teamBase(team, i, arty) {
    const L = this.teamSpots(team, arty), others = this.tanks.filter(t => (t !== this.player || t.alive) && !t.netHidden); let best = null, bs = -1e9;
    for (const p of L) { let d = 1e9, e = 1e9; for (const t of others) { const r = Math.hypot(t.pos.x - p.x, t.pos.z - p.z); if (t.team !== team) e = Math.min(e, r); d = Math.min(d, r); } const s = Math.min(d, SPAWN_GAP * 1.45) + Math.random() * 12 - (d < 12 ? 500 : 0) - Math.max(0, 260 - e); if (s > bs) { bs = s; best = p; } }
    return best ? { ...best } : this.basePlace(team, i, arty);
  }
  // the places themselves: seven side by side, three rows deep, on firm open ground and on the same bank as the base
  teamSpots(team, arty) {
    const k = [team, !!arty, !!this.b10].join(), C = this._spots && this._spots.w === this.world ? this._spots : (this._spots = { w: this.world }); if (C[k]) return C[k];
    const O = this.basePlace(team, 2, arty), fx = Math.sin(O.yaw), fz = Math.cos(O.yaw), rx = fz, rz = -fx, side = riverSide(O.x, O.z), L = [], ok = (p, g) => riverSide(p.x, p.z) === side && Math.max(Math.abs(p.x), Math.abs(p.z)) < HALF - 60 && L.every(q => Math.hypot(q.x - p.x, q.z - p.z) >= g);
    for (let row = 0; row < 4; row++) for (const col of [0, -1, 1, -2, 2, -3, 3]) { const p = this.spawnSpot(O.x + rx * col * SPAWN_GAP * 1.1 - fx * row * SPAWN_GAP * 1.1, O.z + rz * col * SPAWN_GAP * 1.1 - fz * row * SPAWN_GAP * 1.1); if (row < 3 ? ok(p, SPAWN_GAP * 0.8) : L.length < 14 && ok(p, SPAWN_GAP * 0.55)) L.push({ x: p.x, z: p.z, yaw: O.yaw }); }
    return C[k] = L;
  }
  basePlace(team, i, arty) {
    const k = (this.b10 ? 1.7 : 1) + (arty ? 1.1 : 0); let A = [-380 * k, 300 * k], B = [380 * k, -300 * k];
    if (LAYOUT) { const [a, b] = LAYOUT.START.teams, L = Math.hypot(b[0] - a[0], b[1] - a[1]), o = (this.b10 ? 60 : 0) + (arty ? 260 : 0), out = (p, q) => [p[0] + (p[0] - q[0]) / L * o, p[1] + (p[1] - q[1]) / L * o]; A = out(a, b); B = out(b, a); }
    const me = team === 0 ? A : B, en = team === 0 ? B : A;
    const yaw = Math.atan2(en[0] - me[0], en[1] - me[1]), rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
    const col = (i % 5) - 2, row = Math.floor(i / 5);
    const p = this.findLand(me[0] + rx * col * 13 - fx * row * 15, me[1] + rz * col * 13 - fz * row * 15);
    return { x: p.x, z: p.z, yaw };
  }
  pvpKill(t) { // host: score a destroyed tank and tell everyone
    const S = this.pvpState; if (!S || this.ended) return;
    const k = t.lastHitBy && t.lastHitBy !== t ? t.lastHitBy : null;
    if (k && k.team !== t.team) S.score[k.team]++;
    if (this.b10) { this.coop.send(-1, { t: 'feed', k: k ? k.name : '', v: t.name, q: [k ? k.team : 0, t.team] }); this.b10.down(t); return; }
    this.coop.send(-1, { t: 'feed', k: k ? k.name : '', v: t.name }); this.msg(k ? `${k.name} ⟶ ${t.name}` : `${t.name} hancur`, 2.5);
    if (S.score[0] >= S.target || S.score[1] >= S.target) this.pvpEnd(S.score[0] >= S.target ? 0 : 1);
  }
  netFeed(m) { const e = x => String(x).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]), c = i => m.q[i] === this.coop.myTeam ? 'a' : 'k'; this.hud.feed(m.k ? `<span class="${c(0)}">${e(m.k)}</span> <i>menghancurkan</i> <span class="${c(1)}">${e(m.v)}</span>` : `<span class="${c(1)}">${e(m.v)}</span> hancur`); }
  pvpEnd(w) { this.ended = true; this.coop.send(-1, { t: 'end', w }); this.msg(w < 0 ? 'Seri' : `Tim ${w === 0 ? 'Biru' : 'Merah'} menang`, 3); setTimeout(() => this.finish(w === 0, w < 0), 2500); }
  startCoopClient(m) { this._coopInit = m; this.startMode('coopc'); this._coopInit = null; this.open(); }
  // the name of the round chosen in this group (shells.js)
  roundName(P, k) { const id = (P.kinds && P.kinds[k]) || '', q = kindsFor(P.M, k).find(e => e.id === id); return q ? q.n : AMMO[k].full; }
  // another kind of round for a group: kept for this gun; one already in the breech (or on its way) is changed for it
  pickKind(k, id, P = this.player) {
    const gun = gunIdOf(P.M), K = CFG.kinds || (CFG.kinds = {}), old = (P.kinds && P.kinds[k]) || ''; (K[gun] || (K[gun] = {}))[k] = id; save(); (P.kinds || (P.kinds = {}))[k] = id; this.audio.click();
    if (P !== this.player) return; P.selAmmo = k; const now = P.loaded || P.loading; if (now === k && old !== id || now !== k && (P.ammo[k] > 0 || P.hullAmmo[k] > 0)) P.manualReload(); this.msg('Isi ulang: ' + this.roundName(P, k), 1.6);
  }
  selectShell(k) {
    const P = this.player; if (!P || !this.running) return;
    if (P.selAmmo === k) { P.manualReload(); this.msg('Isi ulang: ' + this.roundName(P, k), 1.4); }
    else if (P.ammo[k] > 0 || P.loaded === k) { P.selAmmo = k; this.msg('Peluru berikut: ' + this.roundName(P, k), 1.4); this.crewVoice(k === 'APFSDS' && P.M.design && P.M.design.stats.keName === 'AP' ? 'sel_AP' : 'sel_' + k); }
    this.audio.click();
  }
  reward(xp, cr) { CFG.profile.xp += xp; CFG.profile.cr = (CFG.profile.cr || 0) + cr; save(); }
  inMap(x, z) { return Math.abs(x) < HALF - 160 && Math.abs(z) < HALF - 160; }
  enemiesAlive() { return this.tanks.filter(t => t.team === 1 && t.alive).length; }
  spawnWave(n, defs) {
    const P = this.player;
    if (defs) { for (const [x, z, y] of defs) this.addEnemy(x, z, y); return; }
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 20; k++) {
        const a = Math.random() * Math.PI * 2, r = (OPEN ? 1300 + Math.random() * 900 : 650 + Math.random() * 250) * (this.light ? 0.7 : 1);
        const x = THREE.MathUtils.clamp(P.pos.x + Math.cos(a) * r, -HALF + 160, HALF - 160), z = THREE.MathUtils.clamp(P.pos.z + Math.sin(a) * r, -HALF + 160, HALF - 160);
        if (this.terrain.heightAt(x, z) < WATER_Y + 1 || this.terrain.heightAt(x, z) > 60) continue;
        this.addEnemy(x, z, Math.atan2(P.pos.x - x, P.pos.z - z), { skill: 0.8 + this.wave * 0.08 }); break;
      }
    }
  }
  onTankDestroyed(t, reason) {
    if (!this.running) return;
    const killer = t.lastHitBy;
    { // kill feed
      const nm = o => o ? (o === this.player ? (CFG.profile.name || 'Anda') : o.name || (o.team === 0 ? 'Sekutu' : 'Musuh')) : null, cls = o => o && o.team === (this.player ? this.player.team : 0) ? 'a' : 'k';
      const esc = x => String(x).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]);
      this.hud.feed(killer && killer !== t ? `<span class="${cls(killer)}">${esc(nm(killer))}</span> <i>menghancurkan</i> <span class="${cls(t)}">${esc(nm(t))}</span>` : `<span class="${cls(t)}">${esc(nm(t))}</span> hancur · ${esc(reason)}`);
    }
    if (this.mode === 'pvp' && (t.isPlayer || t.remote || this.b10)) this.pvpKill(t);
    if (t === this.player) {
      if (this.swOpen) this.closeSwitch(); this.msg('Tank Anda hancur — ' + reason, 4);
      CFG.profile.deaths++; save();
      if (this.mode === 'training' || this.mode === 'free' || this.mode === 'sbox' || this.mode === 'test' || this.mode === 'range') this.respawnT = 5;
      else if (this.b10) this.b10.playerDown();
      else if (this.mode === 'coop' || this.mode === 'coopc' || this.mode === 'pvp') { const pv = this.mode === 'pvp' || this.coop.pvp; this.respawnT = pv ? 6 : this.coop.kind === 'sandbox' ? 5 : 10; setTimeout(() => this.running && this.msg(`Tank baru dalam ${this.respawnT | 0} detik`, 3), 2600); }
      else setTimeout(() => this.finish(false), 3500);
    } else {
      if (killer && killer.remote && this.coop.host && (killer.team !== t.team || this.mode === 'sbox')) this.coop.sendKill(killer, reason);
      if (killer === this.player) { this.stats.kills++; this.hud.hit(`MUSUH DIHANCURKAN · ${reason}`, '#c8e64a'); this.crewVoice('kill'); }
      if (this.mode === 'training') setTimeout(() => { const i = this.tanks.indexOf(t); if (i >= 0 && this.running && this.mode === 'training') { const x = t.pos.x, z = t.pos.z; t.dispose(); this.tanks.splice(i, 1); this.ais = this.ais.filter(a => a.t !== t); this.addEnemy(x, z, Math.PI / 2 + (Math.random() - .5), { static: true, passive: true }); } }, 6000);
    }
  }
  endTutor() { if (this.tutor) { this.tutor.dispose(); this.tutor = null; } }
  checkObjectives(dt) {
    if (this.tutor) this.tutor.update(dt);
    if (this.ended || this.mode === 'coopc') return;
    if (this.b10) return;
    if (this.mode === 'pvp') { const S = this.pvpState; if (this.clock >= S.end) this.pvpEnd(S.score[0] > S.score[1] ? 0 : S.score[1] > S.score[0] ? 1 : -1); return; }
    const P = this.player; if (this.rescue) this.rescue.update(dt); if (this.artm) this.artm.update(dt);
    if (this.mode === 'combat' || (this.mode === 'campaign' && !this.waveDefs)) {
      if (this.enemiesAlive() === 0 && P.alive) { this.ended = true; this.msg('Misi berhasil', 3); setTimeout(() => this.finish(true), 2500); }
    }
    if (this.mode === 'survival' || this.mode === 'coop' || (this.mode === 'campaign' && this.waveDefs)) {
      if (this.enemiesAlive() === 0 && P.alive) {
        this.waveT -= dt;
        if (this.waveT <= 0) {
          if (this.mode === 'campaign' && this.wave >= this.waveDefs.length) { this.ended = true; this.waveDefs = null; this.msg('Pangkalan berhasil dipertahankan', 3); setTimeout(() => this.finish(true), 2500); return; }
          this.wave++; this.waveT = 8;
          if (this.mode === 'campaign') this.spawnWave(0, this.waveDefs[this.wave - 1]);
          else { this.spawnWave(1 + this.wave + (this.mode === 'coop' ? this.coop.peers.size : 0), null); for (const k of AMMO_ORDER) P.addAmmo(k, 4); if (this.light && P.M.mgun) { if (P.pod && !P.pod.lent) P.podRes = Math.min(32, P.podRes + 16); else P.mgAmmo = Math.min(2400, P.mgAmmo + 1000); } P.extinguishers = Math.max(P.extinguishers, 1); P.repairKits = Math.min(3, P.repairKits + 1); for (const k of ['trackL', 'trackR', 'engine']) P.modules[k].hp = Math.max(P.modules[k].hp, 60); }
          this.msg(`Gelombang ${this.wave}`, 3); if (this.mode === 'coop') this.coop.send(-1, { t: 'wave', n: this.wave });
        }
      }
    }
    if (this.mode === 'training' || this.mode === 'test' || this.mode === 'range') { if (P.post) P.kamN = KAM_N; if (P.ln) P.ln.res = P.M.addRk.n; if (P.g2) for (const k of ['APFSDS', 'HE']) P.g2.ammo[k] = Math.max(P.g2.ammo[k], 5); fillX(P, 5); if (!P.M.noGun) for (const k of AMMO_ORDER) if (P.M.mis ? k === 'HEAT' : !P.M.howitzer || k === 'HE' || (k === 'SMOKE' && !P.M.rocket)) P.ammo[k] = Math.max(P.ammo[k], P.M.rocket || 5); }
  }
  finish(win, draw = false) {
    if (this.hitCam) this.hitCam.hide();
    if (!this.running) return;
    if (this.swOpen) this.closeSwitch(); this.leaveWorkshop();
    const net = this.coop.active;
    const s = this.stats, p = CFG.profile;
    const xp = s.kills * 100 + s.pens * 25 + (win ? 300 : 0);
    const cr = this.mode === 'training' || this.mode === 'free' || this.sandboxNet ? 0 : 150 + s.kills * 250 + s.pens * 40 + (win ? 500 : 0) + (this.mode === 'survival' ? this.wave * 60 : 0);
    p.cr = (p.cr || 0) + cr;
    p.xp += xp; p.kills += s.kills; p.shots += s.shots; p.hits += s.hits; p.matches++; if (win) p.wins++;
    if (this.mode === 'survival') p.best = Math.max(p.best, this.wave);
    save();
    const acc = s.shots ? Math.round(s.hits / s.shots * 100) : 0;
    $('endTitle').textContent = draw ? 'Seri' : (net || this.b10) && (this.mode === 'pvp' || this.coop.pvp) ? (win ? 'Tim Anda menang' : 'Tim Anda kalah') : win ? 'Misi berhasil' : 'Misi gagal';
    $('endText').textContent = `Tank musuh dihancurkan ${s.kills} · Tembakan ${s.shots} · Kena ${s.hits} (${acc}%) · Tembus ${s.pens}${this.mode === 'survival' ? ' · Gelombang ' + this.wave : ''} · +${xp} XP · +${cr} Kr`;
    const btns = [], A = this.artm; if (A) { const B = CFG.artm || (CFG.artm = {}), n = win ? A.stars || 1 : 0, was = B[A.k] || 0; const line = (at, t, c) => { const e = document.createElement('div'); e.textContent = t; e.style.color = c; $(at).appendChild(e); }; line('endTitle', stars(n), '#f2b84b'); if (n > was) { B[A.k] = n; const q = n - was; this.reward(q * 100, q * 300); line('endText', `Bonus bintang +${q * 100} XP · +${q * 300} Kr`, '#f2b84b'); } save(); if (win && A.idx < ARTM.length - 1) btns.push(['Misi berikutnya', () => this.launch('artm', A.idx + 1), true]); btns.push(['Daftar misi', () => { this.endGame(); this.drawArtm(); this.showScreen('scrArtm'); }]); }
    if (win && this.mode === 'campaign' && this.missionIdx < MISSIONS.length - 1) btns.push(['Misi berikutnya', () => this.launch('campaign', this.missionIdx + 1), true]);
    if (!net) btns.push(['Ulangi', () => this.launch(this.modeKey, this.missionIdx), !btns.length]);
    if (openNow(CFG).length) btns.push(['Kendaraan baru bisa dibuka', () => { this.endGame(); this.showScreen('scrTech'); }]);
    btns.push(['Menu utama', () => this.endGame()]);
    $('endBtns').innerHTML = ''; for (const [l, f, pri] of btns) { const b = document.createElement('button'); b.className = 'mbtn' + (pri ? ' pri' : ''); b.textContent = l; b.onclick = f; $('endBtns').appendChild(b); }
    if (this.b10) this.b10.hide();
    this.running = false; this.input.setTouchVisible(false); $('hud').classList.add('hidden'); $('ctl').classList.add('hidden');
    document.exitPointerLock && document.exitPointerLock();
    this.showScreen('scrEnd');
  }
  endGame() {
    this.endTutor();
    if (this.b10) { this.b10.hide(); this.b10 = null; }
    this.leaveWorkshop();
    if (this.coop.active) { this.coop.stop(); this.clearTanks(); }
    setLight(this, false); this.running = false; this.paused = false; $('hud').classList.add('hidden'); $('ctl').classList.add('hidden'); this.input.setTouchVisible(false); this.input.enabled = false;
    document.exitPointerLock && document.exitPointerLock();
    this.renderer.domElement.style.filter = '';
    this.audio.setInterior(false);
    if (this.test) { this.test.dispose(); this.test = null; }
    this.showScreen('scrMain'); this.menuScene(); this.audio.bgm('menu');
  }
  // leaving the app: silence everything; a running battle pauses so nothing happens (and nothing sounds) meanwhile
  setBackground(bg) {
    if (bg) { if (this.running && !this.paused) this.setPaused(true); this.audio.setBackground(true); }
    else { this.audio.setBackground(false); if (!this.running || !this.paused) this.audio.resume(); }
  }
  setPaused(p) {
    $('pCode').classList.toggle('hidden', !this.coop.code); if (this.coop.code) $('pCode').textContent = `Kode room: ${this.coop.code}`; // to read out to friends
    if (!this.running) return; if (p && this.swOpen) { this.closeSwitch(); return; }
    this.paused = p; $('pause').classList.toggle('hidden', !p);
    if (p) { document.exitPointerLock && document.exitPointerLock(); this.audio.ctx && this.audio.ctx.suspend(); } else this.audio.resume();
  }
  // ---------------------------------------------------------------- reports
  hitReport(r) {
    if (!r || !r.result) return;
    if (this.test && this.mode === 'range') this.test.onShot(r);
    if (r.type === 'GREN' && !(r.men && r.men.length || r.killed)) { if (this.clock - (this._grenT ?? -9) < 1) return; this._grenT = this.clock; } // (five a second: one report of them is enough)
    if (r.target && r.type !== 'MG') { this.stats.hits++; if (r.result === 'Tembus') { this.stats.pens++; }
      // the commander calls every cannon hit ("Target hit!", then what came of it); a kill has its own line
      if (r.type !== 'SMOKE') { const P = this.player, res = r.result === 'Tembus' ? null : r.result.startsWith('Ricochet') ? 'ric' : 'nopen';
        setTimeout(() => { if (this.player !== P || !r.target.alive || !this.crewSays('commander')) return; if (res) { const V = this.audio.vState, now = this.audio.ctx ? this.audio.ctx.currentTime : 0; if (!V || now - (V.last.thit ?? -99) > 2.5) this.audio.voiceSeq(['thit', res]); } else this.audio.voice('thit'); }, 350); } }
    const col = r.result === 'Tembus' ? '#7dff8a' : r.result.startsWith('Ricochet') ? '#ffd24a' : r.target ? '#ff8a6a' : '#cfd6cc';
    // short and small (top of the screen, out of the line of sight): result + at most two damaged modules
    const kill = !!(r.men && r.men.length || r.killed); if (r.target && (r.type !== 'MG' || kill) && r.type !== 'SMOKE' && this.hitCam && CFG.hitCam !== false) this.hitCam.show(r, kill); // x-ray picture of the hit (penetration, non-penetration, ricochet)
    if (!r.target && r.result !== 'Tembus') return; // misses (ground, air, buildings) are not reported
    let t = r.result.startsWith('Ricochet') ? 'Ricochet' : r.result === 'Tembus' ? 'Tembus' : r.result;
    if (r.modules && r.modules.length) t += ' · ' + r.modules.slice(0, 2).join(', ') + (r.modules.length > 2 ? ' +' + (r.modules.length - 2) : '');
    if (r.worn >= 10 && r.result !== 'Tembus') t += ` · Armor melemah ${r.worn}%`; // (the same spot again will go through sooner)
    this.hud.hit(t, col);
  }
  playerHit(r, from) {
    const t = (r.result === 'Tembus' ? 'Terkena · tembus' : r.result.startsWith('Ricochet') ? 'Terkena · memantul' : r.result === 'Tidak tembus' || r.result.startsWith('Tertahan') ? 'Terkena · tertahan' : r.result) + (r.modules.length ? ' · ' + r.modules.slice(0, 2).join(', ') : '');
    if ((r.men && r.men.length || r.killed) && this.hitCam && CFG.hitCam !== false) this.hitCam.show({ ...r, target: this.player }, true, from); // the kill camera, on our own tank
    this.msg(t, 2); if (r.result === 'Tembus') this.audio.alarm(); this.camShake = Math.max(this.camShake, r.result === 'Tembus' ? 1 : 0.5);
    if (from) { this.spotted.add(from); from._cmdOnly = false; }
    if (this.player && this.player.alive) this.crewVoice(r.result === 'Tembus' ? 'hit' : 'bounce', 250);
  }
  isOwnView() { return this.view !== 'free'; }
  // a crew callout from the player's tank, spoken by the crew member whose line it is (only if he is alive and at
  // his post: an autoloader has no loader to shout "Up!", the gunner reports the gun ready instead)
  crewSays(id) { const P = this.player, mod = P && P.modules[id]; return !!(P && P.alive && mod && manned(P, id) && (P.M.modules.find(m => m.id === id) || {}).crew !== false); }
  // how the crew feels, 0..1: jumps when the tank is hit, burns or loses a man; an enemy in sight keeps it up, several
  // of them or fire on board keep it high; in safety it settles within half a minute. It picks the voice lines' mood
  stressUp(kind) {
    const s = this.stress || 0, up = kind === 'hit' ? [0.75, 0.4] : kind === 'bounce' ? [0.45, 0.22] : kind === 'fireon' ? [0.95, 0] : kind.startsWith('d_') ? [0.8, 0.2] : ['engine', 'engineX', 'trackL', 'trackR', 'barrel', 'breech', 'optics', 'tdrive', 'fuel', 'ammo', 'blowoff'].includes(kind) ? [0.45, 0.1] : null;
    if (up) { this.stress = Math.min(1, Math.max(up[0], s + up[1])); this.setMood(); }
  }
  setMood() { const s = this.stress || 0, m = this.audio.mood || 'c'; this.audio.mood = s >= 0.7 || (m === 'p' && s > 0.58) ? 'p' : s >= 0.32 || (m === 't' && s > 0.25) ? 't' : 'c'; }
  updateStress(dt) {
    const P = this.player; if (!P) return; const now = this.cmdClock || 0; let near = 0, floor = 0;
    for (const t of this.tanks) { if (!t.alive || t.team === P.team || !t._seenT || now - t._seenT > 10) continue; const ai = this.ais.find(a => a.t === t); if (ai && ai.passive) continue; // (a practice target is no threat)
      near++; floor = Math.max(floor, t.pos.distanceTo(P.pos) < 150 ? 0.6 : 0.4); }
    const aimed = this.ais.filter(a => a.t.alive && !a.passive && a.target === P && a.los).length;
    if (near >= 4 || aimed >= 3) floor = Math.max(floor, 0.75); else if (aimed >= 2) floor = Math.max(floor, 0.6);
    if (near) floor += 0.12 * P.M.modules.filter(m => m.crew && P.modules[m.id] && P.modules[m.id].hp <= 0).length;
    if (P.fire) floor = Math.max(floor, 0.95);
    floor = Math.min(1, floor); const s = this.stress || 0; this.stress = s < floor ? Math.min(floor, s + dt * 0.25) : floor + (s - floor) * Math.exp(-dt / 14); this.setMood();
  }
  // whose line it is; a man who is dead says nothing, not even what he had begun or what was waiting
  deadVoice(kind) { const P = this.player, id = ROLES[VROLE[kind]]; return !!(P && P.alive && P.modules[id]) && !manned(P, id); }
  otherVoice(kind) { const P = this.player; return !!P && P.alive && !!coveredBy(P, ROLES[VROLE[kind]]); } // his post is covered by another man
  crewKilled(id) { const r = Object.keys(ROLES).find(k => ROLES[k] === id); if (r) this.audio.silence(r); }
  crewVoice(kind, delay = 0) {
    this.stressUp(kind);
    const P = this.player; if (!P || !P.alive) return;
    if (kind === 'up' && P.modules.loader && P.M.modules.find(m => m.id === 'loader' && !m.crew)) kind = 'upA';
    const id = ROLES[VROLE[kind]];
    const mod = P.modules[id]; if (!mod || !manned(P, id) || (P.M.modules.find(m => m.id === id) || {}).crew === false) return;
    if (delay) setTimeout(() => this.player === P && P.alive && !this.deadVoice(kind) && this.audio.voice(kind), delay); else this.audio.voice(kind);
  }
  // ---------------------------------------------------------------- input → player
  handleInput(dt) {
    const I = this.input, P = this.player;
    I.poll(dt);
    for (const e of I.consume()) {
      if (!this.running) continue;
      if (e === 'pause') { if (this.hudEdit.on) this.hudEdit.setEditing(false); else this.setPaused(!this.paused); continue; }
      if (this.paused || !P) continue;
      switch (e) {
        case 'fire': if (P.M.mgun) { if (this.view !== 'free') triggerX(P, () => false); if (P.alive && P.mgAmmo <= 0) this.audio.click(); break; } if (this.view !== 'free' && this.view !== 'loader') { if (triggerX(P, () => P.fireMain())) { this.crewVoice('fire'); } else if (P.alive && !P.loaded) this.audio.click(); } break;
        case 'sight': if (P.M.howitzer) { this.setView(this.view === 'arty' || this.view === 'gunner' ? 'third' : 'arty'); break; } this.setView(this.view === 'gunner' ? 'third' : 'gunner'); break;
        case 'cam': case 'view': if (this.view === 'arty') { CFG.artyCam = CFG.artyCam === 'drone' ? 'ir' : 'drone'; save(); this.audio.click(); this.msg(CFG.artyCam === 'drone' ? 'Kamera drone analog' : 'Kamera inframerah', 1.5); break; } if (P.M.howitzer) { this.setView(this.view === 'gunner' ? 'arty' : 'gunner'); break; } this.setView(this.view === 'gunner' || this.view === 'arty' ? 'third' : 'gunner'); break; // only third person + aim (gunner sight)
        case 'look': if (this.look) this.endLook(); else this.startLook(P); this.audio.click(); break;
        case 'lock': this.support.toggleLock(); break; case 'hullLock': this.support.toggleHull(); break; case 'fire2': break;
        case 'nitro': case 'fuel': case 'art': case 'air': case 'drone': case 'mark': case 'help': this.support.use(e); break; case 'chat': this.support.chatPanel(); break;
        case 'cruise1': this.support.setCruise(1); break; case 'cruise0': this.support.setCruise(0); break; case 'cruise2': this.support.setCruise(2); break;
        case 'zoom': if (this.view === 'arty') { this.artyH = this.artyH > 200 ? 130 : this.artyH > 100 ? 70 : 240; break; } if (this.view === 'gunner') { const n = aimSteps(P).find(z => z > this.zoom + 0.5); if (n) this.zoom = n; else this.setView('third'); } else if (this.view === 'commander') this.zoom = this.zoom > 1 ? 1 : 3; else this.setView('gunner'); break; // third person, then every step of the sight, then back
        case 'unzoom': if (this.view === 'gunner' || this.view === 'commander') this.setView('third'); break; // out of the sight at once
        case 'zoomIn': if (this.view === 'arty') { this.artyH = Math.max(60, this.artyH * 0.88); break; } if (this.view === 'gunner') this.zoom = Math.min(aimSteps(P).at(-1), this.zoom + 1); else this.camDist = Math.max(4, this.camDist - 1.2); break;
        case 'zoomOut': if (this.view === 'arty') { this.artyH = Math.min(260, this.artyH / 0.88); break; } if (this.view === 'gunner') this.zoom = Math.max(3, this.zoom - 1); else this.camDist = Math.min(30, this.camDist + 1.2); break;
        case 'ammo': if (P.M.noGun) break; { const i = AMMO_ORDER.indexOf(P.selAmmo); for (let k = 1; k <= 4; k++) { const n = AMMO_ORDER[(i + k) % 4]; if (P.ammo[n] > 0) { P.selAmmo = n; break; } } this.msg('Amunisi berikut: ' + AMMO[P.selAmmo].full, 1.5); this.audio.click(); break; }
        case 'ammo1': case 'ammo2': case 'ammo3': case 'ammo4': if (P.M.noGun) break; if (P.M.mis) { this.msg('Kendaraan ini hanya membawa rudal', 1.5); break; } if (P.M.rocket) { this.msg('Katyusha hanya membawa roket HE', 1.5); break; } if (P.M.howitzer && +e.slice(-1) < 3) { this.msg('Howitzer hanya membawa HE dan asap', 1.5); break; } P.selAmmo = AMMO_ORDER[+e.slice(-1) - 1]; this.msg('Amunisi berikut: ' + AMMO[P.selAmmo].full, 1.5); break;
        case 'radar': useRadar(this); break; case 'kam': useKam(this); break;
        case 'mcam': if (this.kd) { this.audio.click(); toggleKamCam(this); } else if (P.M.mis) { this.audio.click(); toggleMisCam(this); } break;
        case 'lift': { const up = toggleLift(P); if (up === null) break; this.audio.sfx('metal_fall', null, { vol: 0.12, rate: 0.8, own: true }); this.msg(up ? 'Roda tengah naik · cepat di jalan' : 'Roda tengah turun · cengkeraman kuat di tanah lunak', 2.2); break; }
        case 'swap': this.openSwitch(); return;
        case 'smk': { const r = this.smokes.use(P), m = { ok: 'Granat asap!', wait: 'Pelontar asap belum siap', empty: 'Granat asap habis · isi ulang di markas', none: 'Tank ini tidak punya pelontar asap' }[r]; if (m) this.msg(m, 1.6); if (r === 'empty') this.audio.click(); break; }
        case 'rkt': if (P.g2) { fire2(P); break; } if (P.xg && !P.ln) { triggerX(P, () => false); break; } if (P.ln) P.lnFire(P.ln.aim || this.aimPoint); break;
        case 'reload': if (P.M.noGun) break; P.manualReload(); this.msg('Isi ulang: ' + AMMO[P.selAmmo].name, 1.5); break;
        case 'engine': P.toggleEngine(); break;
        case 'autogun': CFG.autoGun = CFG.autoGun === false; save(); this.msg(CFG.autoGun ? 'Gunner otomatis aktif: membidik dan menembak sendiri' : 'Gunner otomatis mati', 2); break;
        case 'tow': this.recovery.towKey(P); break; case 'grab': this.recovery.hookKey(P); break;
        case 'blade': if (P.rc && P.rc.A.blade && P.alive) { P.rc.bladeWant = !P.rc.bladeWant; this.audio.sfx('metal_fall', null, { vol: 0.16, rate: 0.8, own: true }); } break;
        case 'spade': if (P.rc) { this.recovery.toggleCrane(P); break; } if (!P.spade && !P.sp || !P.alive) break; { const dn = P.toggleSpade(); if (typeof dn === 'string') { this.msg(dn, 2.5); break; } this.audio.sfx('metal_fall', null, { vol: 0.16, rate: 1.2, own: true }); this.msg(P.sp ? dn ? 'Memasang meriam: sasis keluar ke samping' : 'Mengemas meriam: sasis kembali' : dn ? 'Kaki penahan turun · kendaraan tidak bisa jalan' : 'Kaki penahan naik', 2); } break;
        case 'cmd': if (!P.lid || !P.alive) break; if (!cmdAlive(P)) { this.msg('Komandan KO', 1.5); break; } P.cmdIn = !P.cmdIn; this.spotT = 0; this.audio.sfx('metal_fall', null, { vol: 0.16, rate: 1.5, own: true }); this.msg(P.cmdIn ? 'Komandan masuk · pantauan peta normal' : 'Komandan keluar · pantauan peta lebih luas', 2); break;
        case 'gearUp': if (P.manual) P.shift(1); break;
        case 'gearDown': if (P.manual) P.shift(-1); break;
        case 'ext': if (!P.extinguish(false)) this.msg(P.fire ? 'Pemadam habis' : 'Tidak ada api', 1.5); break;
        case 'med': { const r = P.startMed(); if (r === 'ok') this.crewVoice('med'); else this.msg({ habis: P.medkits === 0 ? 'Tidak ada P3K (beli di Toko)' : 'P3K habis', utuh: 'Semua kru sehat', sedang: 'Pertolongan sedang berjalan', mati: 'Tank sudah hancur' }[r], 1.5); break; }
        case 'repair': { const r = P.startRepair(); if (r === 'ok') this.crewVoice('repair'); if (r !== 'ok') this.msg({ habis: 'Repair kit habis', utuh: 'Tidak ada yang rusak', sedang: 'Perbaikan sedang berjalan', mati: 'Tank sudah hancur' }[r], 1.5); break; }
      }
    }
    if (!P || this.paused) return; if (this.recoPanel) this.recoPanel.update();
    const d = I.driveOut;
    const own = P.M.hullTurn && P.alive && Math.abs(d.x) < 0.1 && Math.abs(d.y) < 0.1, face = () => { const e = Math.atan2(Math.sin(P.aimYaw - P.yaw), Math.cos(P.aimYaw - P.yaw)); P.input.steer = Math.abs(e) < 0.012 ? 0 : THREE.MathUtils.clamp(-(e * 2.2 + (P.yawRate || 0) * 0.7), -1, 1); }; // (a gun fixed in the hull: standing still, the vehicle turns itself to the aim)
    if (this.view === 'free' || this.view === 'arty') { P.input.throttle = 0; P.input.steer = 0; }
    else { P.input.throttle = d.y; P.input.steer = d.x;
      if (own && (!this.look || this.look.sight)) face(); }
    if (P.spadeMan && Math.hypot(d.x, d.y) > 0.3 && !((this.spadeT = (this.spadeT || 0) - dt) > 0)) { this.spadeT = 3; this.msg(P.sp ? 'Kemas meriam dulu untuk jalan' : 'Naikkan kaki penahan dulu untuk jalan', 2); }
    P.input.brake = I.isHeld('brake'); this.support.drive(P, d);
    P.faceAim = this.view === 'arty' || !!(this.look && this.look.hold) && Math.hypot(d.x, d.y) < 0.15; // (artillery laid from above: the vehicle turns itself when the mount is at its stop)
    P.input.mg = (I.isHeld('mg') || P.M.mgun && this.view !== 'loader' && I.isHeld('fire')) && this.view !== 'free' && !P.M.howitzer && !P.M.mis && !P.M.bare && !(this.kd && this.kd.ride); // (an artillery lorry has no machine gun)
    // aim
    const pin = I.takePinch(); if (pin) camPinch(this, pin); const a = I.takeAim();
    if (this.view === 'arty') { // move the aim point over the ground: drag, stick, arrow keys
      const mpp = 2 * this.artyH * Math.tan(25 * Math.PI / 180) / innerHeight, inv = CFG.invert ? -1 : 1, sp = this.artyH * 0.75 * dt;
      const rx = a.dx * mpp * (I.mouseLocked ? 0.7 : 1) * CFG.sens + (d.x + I.aimRate.x) * sp, fw = (-a.dy * mpp * CFG.sens - I.aimRate.y * sp) * inv + d.y * sp;
      this.artyMove(rx, fw); return;
    }
    if (this.kd && this.kd.ride) { const q = 0.0032 * CFG.sens * (I.mouseLocked ? 0.7 : 1), n = CFG.invert ? -1 : 1; steerDrone(this, -(a.dx * q + I.aimRate.x * dt * 1.6 * CFG.sens), -(a.dy * q + I.aimRate.y * dt * CFG.sens) * n); return; } // (the player's own attack drone)
    if (this.mr) { const q = 0.0032 * CFG.sens * (I.mouseLocked ? 0.7 : 1), n = CFG.invert ? -1 : 1; steerMis(this, -(a.dx * q + I.aimRate.x * dt * 1.6 * CFG.sens), -(a.dy * q + I.aimRate.y * dt * CFG.sens) * n); return; } // (the player's own missile)
    const zf = this.view === 'gunner' || this.view === 'commander' ? 1 / this.zoom : 1;
    const k = 0.0032 * CFG.sens * zf * (I.mouseLocked ? 0.7 : 1);
    const inv = CFG.invert ? -1 : 1;
    this.camYaw -= (a.dx * k + I.aimRate.x * dt * 1.6 * CFG.sens * zf);
    this.camPitch -= (a.dy * k + I.aimRate.y * dt * 1.0 * CFG.sens * zf) * inv;
    const E = P.M.elev || [0, 0], hi = !P.M.howitzer && !P.M.rocket && !P.M.mis && E[1] > 45 ? E[1] * Math.PI / 180 : 0; // (a machine gun or anti-aircraft gun that goes high: the camera follows it up)
    const minP = this.view === 'third' ? -1.45 : Math.min(-0.6, E[0] * Math.PI / 180 - 0.1); // third person: down until the camera looks almost straight down; sight: past the gun's lowest depression
    this.camPitch = THREE.MathUtils.clamp(this.camPitch, minP, Math.max(this.view === 'third' ? 0.7 : 0.5, hi));
    if (this.support.lock) this.support.follow(dt, Math.hypot(a.dx, a.dy) + Math.hypot(I.aimRate.x, I.aimRate.y) * dt * 120);
  }
  // free camera (third person): the camera turns round the vehicle while the gun keeps the direction it was laid in;
  // a second press brings the camera back behind the gun
  startLook(P) {
    if (this.view === 'arty' || !P.alive || P.M.noGun) return; if (this.view !== 'third') { this.setView('third'); if (this.look) return; } // (out of the sight: laid already)
    this.look = { P, yaw: this.camYaw, pitch: this.camPitch, aimYaw: P.aimYaw, aimPitch: P.aimPitch, T: (this.aimPoint || P.pos).clone() }; this.msg('Kamera bebas: turret diam', 1.6);
  }
  // turns the third-person camera so that its reticle lies on the point T
  aimCam(P, T) {
    const pv = P.turret.getWorldPosition(new THREE.Vector3()), X = this.camX, up = Math.atan((1 - 2 * this.aimScreenY) * Math.tan(Math.PI / 6)); pv.y += 2.2 + this.camH; if (Math.hypot(T.x - pv.x, T.z - pv.z) < 6) return;
    let y = Math.atan2(T.x - pv.x, T.z - pv.z), p = 0; const D = this.camDist;
    for (let i = 0; i < 12; i++) { const sx = pv.x - Math.cos(y) * X, sz = pv.z + Math.sin(y) * X; if (X) y = Math.atan2(T.x - sx, T.z - sz); const c = Math.cos(p), h = -D * c, px = sx + Math.sin(y) * h, pz = sz + Math.cos(y) * h, py = pv.y - Math.sin(p) * D + 1.2, see = Math.atan2(pv.y + Math.sin(p) * 40 - py, 40 * c - h) + up; p += Math.atan2(T.y - py, Math.hypot(T.x - px, T.z - pz)) - see; }
    this.camYaw = y; this.camPitch = THREE.MathUtils.clamp(p, -1.45, 0.7);
  }
  // out of the sight the gun stays laid on the point it was aimed at, also while the vehicle moves (one close by: it keeps its direction)
  holdLay(dt, P, L) {
    const T = L.T, mz = P.muzzleWorld(), tp = P.turret.getWorldPosition(new THREE.Vector3()), hp = Math.hypot(T.x - tp.x, T.z - tp.z), typ = P.loaded || P.selAmmo;
    if (hp > 40) { this.autoRange(dt, P, L.hit ? T : null, mz); const hd = Math.hypot(T.x - mz.x, T.z - mz.z);
      L.aimYaw = Math.atan2(T.x - tp.x, T.z - tp.z) - P.gunSide(hp); L.aimPitch = Math.atan2(T.y - mz.y, hd) + this.ballistics.superelevation(typ, Math.min(FAR, this.lasedRange || (typ === 'APFSDS' ? 1200 : 800)), P.vMul(typ)); }
    P.aimYaw = L.aimYaw; P.aimPitch = L.aimPitch; if (P.M.howitzer) this.closeLay(dt, P, T, P.aimPitch);
  }
  endLook() { const L = this.look; if (!L) return; this.look = null; if (L.sight && L.P === this.player) { this.aimCam(L.P, L.T); this.aimPoint = L.T; return; } if (L.hold) { L.P.deployWant = L.P.indirect = false; L.P.artyAim = null; this.artySolT = 0; } this.camYaw = L.yaw; this.camPitch = L.pitch; this.aimPoint = L.T; }
  // the point under the third-person reticle as the camera stands now
  camPoint(P) {
    const c = this.camera, d = new THREE.Vector3(0, 1 - 2 * this.aimScreenY, 0.5).unproject(c).sub(c.position).normalize(), h = this.raycastAll(c.position, d, FAR, P, false);
    return { d, T: h ? h.point : c.position.clone().addScaledVector(d, 2500) };
  }
  setView(v) {
    const P = this.player; if (!P) return;
    // into the sight with the gun resting: the sight opens where the camera looks now, not where the gun was laid before
    // (camera untouched since the sight was left: back to exactly the same point)
    let turned = null; const K = this.look;
    if (K && v === 'gunner' && this.view === 'third' && P.alive) { const q = this.camPoint(P), e = K.T.clone().sub(this.camera.position).normalize(); if (Math.abs(this.camYaw - K.yaw) + Math.abs(this.camPitch - K.pitch) > 0.002 || q.d.dot(e) < 0.9994) turned = q.T; }
    this.endLook(); if (turned) this.aimPoint = turned;
    if (v === 'arty' && P.M.howitzer && P.alive) { this.enterArty(P); return; }
    P.deployWant = false; P.indirect = false; P.artyAim = null; this.artySolT = 0;
    const lay = this.view === 'gunner' && v !== 'gunner' && P.alive && this.aimPoint ? { P, aimYaw: P.aimYaw, aimPitch: P.aimPitch, T: this.aimPoint.clone(), hit: !!this.sightPt, sight: true } : null;
    const held = this.view === 'arty' && P.M.howitzer && this.artyOf === P && P.alive ? P.aimPitch : null;
    if (this.view === 'arty') { const T = this.artyT; this.camYaw = Math.atan2(T.x - P.pos.x, T.z - P.pos.z); this.camPitch = 0.05; }
    if (v !== 'gunner') v = 'third'; // camera modes: third person and aim only (and the howitzer's view from above)
    // into the sight: look from the sight at the very point the third-person reticle was on (no jump up/down)
    if (this.view === 'third' && (v === 'gunner' || v === 'commander')) {
      const s = P.sightWorld(), tp = this.aimPoint || s.clone().add(new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw)).multiplyScalar(500)), d = tp.clone().sub(s);
      this.camYaw = Math.atan2(d.x, d.z); this.camPitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    }
    if (v === 'third' && (this.view === 'gunner' || this.view === 'commander')) { this.camPitch = 0.05; }
    if (v === 'free') { this.freePos = this.camera.position.clone(); }
    const keep = CFG.freeAim !== false; // (off: the camera looks at the last aim point too, but the gun follows it from there on)
    if (lay && !P.M.noGun && !keep) this.aimCam(P, lay.T);
    else if (lay && !P.M.noGun) { this.aimCam(P, lay.T); this.look = { ...lay, yaw: this.camYaw, pitch: this.camPitch }; this.msg('Meriam tetap di bidikan terakhir · BEBAS untuk melepas', 2.5); }
    this.view = v; this.zoom = v === 'gunner' ? 3 : 1;
    // out of the artillery sight: the launcher or howitzer stays laid on the target (free camera) until FREE is pressed
    if (typeof held === 'number' && v === 'third' && keep) { this.look = { P, yaw: this.camYaw, pitch: this.camPitch, aimYaw: P.aimYaw, aimPitch: held, T: this.artyT.clone(), hold: true, drvT: 0 }; P.indirect = true; P.deployWant = !P.M.rocket; this.msg((P.M.rocket ? 'Roket' : 'Meriam') + ' tetap mengarah ke target · BEBAS untuk melepas', 2.5); }
    this.audio.setInterior(v === 'gunner' || v === 'driver' || v === 'loader' || v === 'commander');
  }
  // ---- artillery: the target area seen from above (an observation drone), the howitzer laid on the point in the middle
  enterArty(P) {
    let T = this.aimPoint ? this.aimPoint.clone() : null; const f = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw)), d = T ? Math.hypot(T.x - P.pos.x, T.z - P.pos.z) : 0;
    if (this.artyT && this.artyOf === P) T = this.artyT; // back to the last target
    else if (this.artm && this.artm.focus().length) { const p = this.artm.focus()[0]; T = new THREE.Vector3(p.x, 0, p.z); }
    else if (!T || d < 300 || d > 1200) T = P.pos.clone().addScaledVector(f, d < 300 ? 320 : 600);
    this.artyOf = P; this.artyT = T; this.artyH = this.artyH || 130; this.artyYaw = Math.atan2(T.x - P.pos.x, T.z - P.pos.z);
    this.camYaw = this.artyYaw; this.view = 'arty'; this.zoom = 1; this.audio.setInterior(false); this.artySolT = 0; P.artyAim = null; P.indirect = true; P.deployWant = true; P.spadeOff = false; this.artyMove(0, 0);
    if (P.deploy < 1) this.msg(Math.abs(P.v) > 0.4 ? 'Hentikan kendaraan untuk menembak' : P.spade ? 'Menurunkan kaki penahan' : 'Menyiapkan tembakan', 2);
  }
  artyMove(rx, fw) {
    const T = this.artyT, y = this.artyYaw, Z = this.terrain.zone, m = 20;
    T.x += Math.sin(y) * fw - Math.cos(y) * rx; T.z += Math.cos(y) * fw + Math.sin(y) * rx;
    if (Z) { T.x = THREE.MathUtils.clamp(T.x, Z.x0 + m, Z.x1 - m); T.z = THREE.MathUtils.clamp(T.z, Z.z0 + m, Z.z1 - m); } else { T.x = THREE.MathUtils.clamp(T.x, -HALF + m, HALF - m); T.z = THREE.MathUtils.clamp(T.z, -HALF + m, HALF - m); }
    T.y = this.world.groundAt(T.x, T.z, 300);
  }
  // the lay for the aim point: charge, elevation and bearing, worked out 8 times a second
  // near = true: aimed over the sights, flat fire first; otherwise the high arc, and flat fire for what is too close for it
  artySolve(dt, P, T = this.artyT, near = false) {
    if ((this.artySolT = (this.artySolT || 0) - dt) > 0) return; this.artySolT = 0.12;
    const o = P.gun.getWorldPosition(new THREE.Vector3()), dx = T.x - o.x, dz = T.z - o.z, R = Math.hypot(dx, dz), Lb = P.M.muzzle.clone().sub(P.M.gunPivot).length() * 0.92;
    const B = this.ballistics, rk = P.M.rocket ? P.M.rk || true : false, high = () => B.indirect(R, T.y - o.y, Lb, rk, P.M.elev ? P.M.elev[1] * Math.PI / 180 : 9), flat = () => B.flat(R, T.y - o.y, Lb, this.minLay(P, Math.atan2(dx, dz)), rk);
    let s = near ? flat() : high(); if (near ? s.why === 'Di luar jangkauan' : s.why === 'Terlalu dekat') s = near ? high() : flat();
    this.artySol = s; this.artyR = R;
    if (s.why) { P.artyAim = null; P.artyWhy = s.why; return; }
    const b = Math.atan2(dx, dz); s.dir = new THREE.Vector3(Math.sin(b) * Math.cos(s.elev), Math.sin(s.elev), Math.cos(b) * Math.cos(s.elev)); s.at = T.clone(); s.yaw = b; P.artyAim = s; P.aimYaw = b; P.aimPitch = s.elev;
  }
  // the lowest elevation (over the horizon) the gun of a lorry can take on a bearing: over its own cab, or what the mount allows
  minLay(P, bearing) {
    const a = bearing - P.yaw; return Math.max(P.depressionAt(a), P.M.elev[0] * Math.PI / 180) + P.pitch * Math.cos(a) + P.roll * Math.sin(a) + 0.008;
  }
  // an artillery lorry aimed over its sights like a tank. The howitzer fires its full charge wherever the barrel can point
  // straight at the target; over the cab it cannot, and a smaller charge drops the shell on it. Rockets always use the solver
  closeLay(dt, P, T, need) {
    const tp = P.turret.getWorldPosition(new THREE.Vector3()), was = P.indirect;
    P.indirect = !!P.M.rocket || need < this.minLay(P, Math.atan2(T.x - tp.x, T.z - tp.z)); if (!P.indirect) { P.artyAim = null; return; }
    if (!was) this.artySolT = 0; this.artySolve(dt, P, T, true);
  }
  superFor(P) { const type = P.loaded || P.loading || P.selAmmo; const r = this.lasedRange || (type === 'APFSDS' ? 1200 : 800); return this.ballistics.superelevation(type, r, P.vMul(type)); }
  // automatic laser rangefinder (replaces the LASE button): the fire-control computer ranges whatever is under
  // the reticle about 6 times a second, from the gun, and the gun is raised for that range at once. Needs working
  // optics; with nothing under the reticle (sky) or past 4 km it falls back to battlesight
  autoRange(dt, P, point, from) {
    if ((this.rangeT = (this.rangeT || 0) - dt) > 0) return; this.rangeT = 0.16;
    if (!P || !P.alive || P.modules.optics.hp <= 0) { this.lasedRange = 0; return; }
    const r = point ? point.distanceTo(from) : 0;
    this.lasedRange = r > 5 && r < FAR + 1000 ? Math.round(r / 5) * 5 : 0;
  }
  // slim = false: past lamp posts, signs, fences and tree trunks (the reticle would jump to them and back)
  raycastAll(from, dir, max, ignore, slim = true) {
    let best = null; const T = this.terrain;
    const ox = from.x, oy = from.y, oz = from.z, dx = dir.x, dy = dir.y, dz = dir.z, top = T.zone || dy < 0 ? Infinity : T.peak || (T.peak = T.h.reduce((a, b) => Math.max(a, b), -Infinity) + 1); // (looking up above the highest hill: sky)
    for (let t = 2; t < max; t += t < 200 ? 2 : 6) { const y = oy + dy * t; if (y > top) break; if (y < T.heightAt(ox + dx * t, oz + dz * t)) { best = { t, point: from.clone().addScaledVector(dir, t) }; break; } }
    const lim = best ? best.t : max;
    const w = this.world.raycast(from, from.clone().addScaledVector(dir, Math.min(lim, OPEN ? FAR : 1500)), !slim, !slim);
    if (w && w.t < (best ? best.t : 1e9)) best = { t: w.t, point: w.point };
    for (const tk of this.tanks) { if (tk === ignore) continue; const L = best ? best.t : max; if (!tk.boundsHit(from, dir, L)) continue; const h = tk.raycastPlates(from, dir, L); if (h.length) best = { t: h[0].t, point: from.clone().addScaledVector(dir, h[0].t) }; }
    return best;
  }
  // ---------------------------------------------------------------- camera
  updateCamera(dt) {
    { const Q = this.player; if (Q && Q.ln && Q.ln.on && Q.ln.aim) Q.ln.T = Q.ln.aim; } // the salvo follows the reticle
    if (this.view === 'arty' && this.player && (this.artyOf !== this.player || !this.player.alive)) this.setView('third'); // new vehicle, or knocked out
    const P = this.player || this.menuTank; const cam = this.camera;
    let fov = 60;
    const shake = this.camShake; this.camShake = Math.max(0, this.camShake - dt * 2.5);
    if (!this.running || !this.player || (this.b10 && this.b10.specT)) this.sightLook('');
    if (!this.running || !this.player) {
      this.menuT += dt * 0.08;
      const c = P.root.position; cam.position.set(c.x + Math.sin(this.menuT) * 12, c.y + 3.2, c.z + Math.cos(this.menuT) * 12);
      cam.lookAt(c.x, c.y + 1.6, c.z); cam.fov = 50; cam.updateProjectionMatrix(); return;
    }
    const v = this.view;
    const dir = new THREE.Vector3(Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch));
    const sp = this.b10 && this.b10.specT; // every tank lost: the camera goes round a team mate
    if (sp) { const q = sp.root.position; cam.position.set(q.x, q.y + 4.4, q.z).addScaledVector(dir, -this.camDist); cam.position.y = Math.max(cam.position.y, this.world.groundAt(cam.position.x, cam.position.z, cam.position.y) + 0.8); cam.lookAt(q.x, q.y + 3, q.z); cam.fov = 60; cam.updateProjectionMatrix(); return; }
    if (this.look && (this.look.P !== P || !P.alive)) this.look = null;
    if (ridingDrone(this, dt)) { const nose = droneCamera(this, dt); P.root.visible = true; this.sightLook(nose ? 'kam' : ''); this.gunPointScreen = this.mgPointScreen = null; return; }
    if (riding(this, dt)) { misCamera(this, dt); P.root.visible = true; this.sightLook(''); this.gunPointScreen = this.mgPointScreen = null; return; }
    if (v === 'third') {
      const pivot = P.turret.getWorldPosition(new THREE.Vector3()); pivot.y += 2.2 + this.camH; pivot.x -= Math.cos(this.camYaw) * this.camX; pivot.z += Math.sin(this.camYaw) * this.camX; // (the player's own place for it: camset.js)
      const hp = Math.min(this.camPitch, 0.7), back = new THREE.Vector3(Math.sin(this.camYaw) * Math.cos(hp), Math.sin(hp), Math.cos(this.camYaw) * Math.cos(hp)).multiplyScalar(-this.camDist); // (looking up at the sky it stays behind the vehicle, not under it)
      const pos = pivot.clone().add(back); pos.y += 1.2;
      // in and beside a building one can drive into, the camera stays on this side of its walls and under its roof
      const MB = this.world.mb; if (MB && MB.halls.length) { const u = pos.clone().sub(pivot), L = u.length(); u.divideScalar(L); const t = Math.max(2.2, MB.clearWay(pivot, u, L, 0.35, rayAABB)); this.camWay = Math.min(t, (this.camWay ?? t) + dt * 14); if (this.camWay < L) pos.copy(pivot).addScaledVector(u, this.camWay); }
      const gy = this.world.groundAt(pos.x, pos.z, pos.y) + 0.8; if (pos.y < gy) pos.y = gy;
      cam.position.copy(pos);
      // look so that the aim point sits at aimScreenY (slightly above centre)
      cam.lookAt(pivot.clone().addScaledVector(dir, 40 + Math.max(0, this.camPitch - 0.7) * 1500));
      if (cam.fov !== 60) { cam.fov = 60; cam.updateProjectionMatrix(); }
      cam.updateMatrixWorld();
      const L = this.look; if (L && L.sight && !P.M.rocket) this.holdLay(dt, P, L); else if (L) { P.aimYaw = L.aimYaw; P.aimPitch = L.aimPitch;
        // the howitzer needs its jacks to fire: they go up when the player drives off and down again once the lorry has stopped
        if (L.hold && !P.M.rocket) { const d = this.input.driveOut; L.drvT = d && Math.hypot(d.x, d.y) > 0.15 ? 1.2 : Math.max(0, L.drvT - dt); P.deployWant = L.drvT <= 0; }
        if (P.M.rocket || L.hold) { P.indirect = true; this.artySolve(dt, P, L.T); if (P.artyAim) { L.aimYaw = P.artyAim.yaw; L.aimPitch = P.artyAim.elev; } P.aimYaw = L.aimYaw; P.aimPitch = L.aimPitch; }
        else if (P.M.howitzer) this.closeLay(dt, P, L.T, L.aimPitch); }
      else {
      // aim: ray from camera through the reticle
      const ndcY = 1 - 2 * this.aimScreenY;
      const rayDir = new THREE.Vector3(0, ndcY, 0.5).unproject(cam).sub(cam.position).normalize();
      const hit = this.raycastAll(cam.position, rayDir, FAR, P, false);
      const target = hit ? hit.point : cam.position.clone().addScaledVector(rayDir, 2500); this.aimPoint = target;
      const mz = P.muzzleWorld(); this.autoRange(dt, P, hit && hit.point, mz); const d = target.clone().sub(mz); const hd = Math.hypot(d.x, d.z);
      // traverse is measured from the turret pivot, which does not move as the turret turns: measured from the
      // muzzle, a target close under the gun shifts with every bit of traverse and the turret hunts back and forth
      const tp = P.turret.getWorldPosition(new THREE.Vector3()), dt0 = target.clone().sub(tp), hp = Math.hypot(dt0.x, dt0.z);
      const yawP = Math.atan2(dt0.x, dt0.z), camY = Math.atan2(rayDir.x, rayDir.z);
      P.aimYaw = hp > 4 ? yawP - P.gunSide(hp) : camY; // right under the turret: follow the camera heading
      // bullet drop: the gun is raised for the range measured by the automatic rangefinder (autoRange)
      P.aimPitch = Math.atan2(d.y, hd) + this.ballistics.superelevation(P.loaded || P.selAmmo, Math.min(FAR, this.lasedRange || 0), P.vMul(P.loaded || P.selAmmo));
      // rockets: laid for the point under the reticle in the same way as in the artillery view, without the jacks
      if (P.M.rocket) { P.indirect = true; this.artySolve(dt, P, target); if (P.artyAim) this.rkElev = P.artyAim.elev; else P.aimPitch = this.rkElev || 0.4; } // (nothing in reach under the reticle: the rails stay up)
      else if (P.M.howitzer) this.closeLay(dt, P, target, P.aimPitch);
      }
    } else if (v === 'arty') {
      const T = this.artyT, H = this.artyH, s = Math.sin(this.artyYaw), c = Math.cos(this.artyYaw), k = this.artyHs = this.artyHs ? this.artyHs + (H - this.artyHs) * Math.min(1, dt * 8) : H;
      this.artySolve(dt, P); this.lasedRange = 0;
      cam.position.set(T.x - s * k * 0.36, T.y + k * 0.94, T.z - c * k * 0.36); cam.lookAt(T.x, T.y, T.z); fov = 50;
    } else if (v === 'gunner') {
      cam.position.copy(P.sightWorld());
      cam.lookAt(cam.position.clone().add(dir));
      fov = 60 / this.zoom;
      // fire control: the sight sits ~0.6 m above and beside the gun; the gun is pointed from its muzzle at the
      // point under the reticle (parallax, distance from what the sight line hits, 10x a second). Bullet drop is
      // only allowed for at the lased range, else at battlesight (APFSDS 1200 m, others 800 m): past that range
      // the round falls below the reticle centre (use the holdover marks or LASER), closer it strikes a bit high
      if ((this.sightRangeT = (this.sightRangeT || 0) - dt) <= 0) { this.sightRangeT = 0.1; const h = this.raycastAll(cam.position, dir, 4000, P); this.sightRange = h ? h.t : 0; this.sightPt = h ? h.point : null; }
      this.autoRange(dt, P, this.sightPt, P.muzzleWorld());
      const R = this.sightRange || this.lasedRange || ((P.loaded || P.selAmmo) === 'APFSDS' ? 1200 : 800);
      const tgt = cam.position.clone().addScaledVector(dir, R); this.aimPoint = tgt;
      const mz = P.muzzleWorld(), tp = P.turret.getWorldPosition(new THREE.Vector3()), dd = tgt.clone().sub(mz), dt0 = tgt.clone().sub(tp), hd = Math.hypot(dd.x, dd.z);
      P.aimYaw = Math.hypot(dt0.x, dt0.z) > 4 ? Math.atan2(dt0.x, dt0.z) - P.gunSide(Math.hypot(dt0.x, dt0.z)) : this.camYaw;
      const typ = P.loaded || P.selAmmo, bs = this.lasedRange || (typ === 'APFSDS' ? 1200 : 800);
      this.aimSuper = this.ballistics.superelevation(typ, Math.min(FAR, bs), this.player ? this.player.vMul(typ) : 1);
      P.aimPitch = Math.atan2(dd.y, hd) + this.aimSuper; this.aimRange = hd;
      if (P.M.howitzer) { this.closeLay(dt, P, tgt, P.aimPitch); if (P.indirect && P.artyAim) this.aimSuper = P.artyAim.elev - Math.atan2(dd.y, hd); }
    } else if (v === 'commander') {
      cam.position.copy(P.turretMesh.localToWorld(new THREE.Vector3(-0.8, 3.55, -0.8)));
      cam.lookAt(cam.position.clone().add(dir));
      fov = 60 / this.zoom;
      P.aimYaw = this.camYaw; P.aimPitch = this.camPitch + this.superFor(P);
    } else if (v === 'driver') {
      cam.position.copy(P.body.localToWorld(new THREE.Vector3(0, 1.85, 3.0)));
      const f = P.body.localToWorld(new THREE.Vector3(0, 1.75, 30)).sub(cam.position).normalize();
      cam.lookAt(cam.position.clone().add(f)); fov = 70;
      // aim pad still traverses the turret
      P.aimYaw = this.camYaw; P.aimPitch = this.camPitch;
    } else if (v === 'loader') {
      cam.position.copy(P.turretMesh.localToWorld(new THREE.Vector3(-0.8, 2.3, 0)));
      cam.lookAt(P.turretMesh.localToWorld(new THREE.Vector3(1, 2.2, 0)));
      P.aimYaw = this.camYaw; P.aimPitch = this.camPitch;
    } else if (v === 'free') {
      const d = this.input.driveOut; const sp = 25 * dt;
      this.freePos.addScaledVector(dir, d.y * sp).addScaledVector(new THREE.Vector3(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw)), d.x * sp);
      const gy = this.world.groundAt(this.freePos.x, this.freePos.z, this.freePos.y) + 1; if (this.freePos.y < gy) this.freePos.y = gy;
      cam.position.copy(this.freePos); cam.lookAt(cam.position.clone().add(dir));
    }
    // a rocket launcher is always laid where the camera looks, before FIRE too; one with its own turntable also while the gun rests in free camera
    if (P.g2) P.g2.aim = this.aimPoint;
    if (P.ln) { let T = this.aimPoint; if (this.look && P.M.addRk.own && v === 'third') { const d = new THREE.Vector3(0, 1 - 2 * this.aimScreenY, 0.5).unproject(cam).sub(cam.position).normalize(), h = this.raycastAll(cam.position, d, FAR, P, false); T = h ? h.point : cam.position.clone().addScaledVector(d, 2500); } if (T) P.ln.aim = T; }
    if (shake > 0) { cam.position.x += (Math.random() - .5) * shake * 0.25; cam.position.y += (Math.random() - .5) * shake * 0.25; cam.rotation.z += (Math.random() - .5) * shake * 0.02; }
    if (v === 'driver' || v === 'gunner' || v === 'commander') { cam.position.y += (Math.random() - .5) * Math.min(1, Math.abs(P.v) / 10) * 0.012; }
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.pxPerMil = innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 0.001;
    // gun aim point on screen
    cam.updateMatrixWorld();
    let gd = P.gunDirWorld(), base = P.muzzleWorld();
    let gR = 1500; const RA = v === 'third' && P.M.howitzer && P.indirect && P.artyAim; if (RA) { const e = Math.asin(THREE.MathUtils.clamp(gd.y, -1, 1)) - RA.elev, a = Math.atan2(gd.x, gd.z), h = this.artyR; base = new THREE.Vector3(P.pos.x, RA.at.y, P.pos.z); gd = new THREE.Vector3(Math.sin(a) * h, e * h, Math.cos(a) * h); gR = 1; } // (where its rockets will fall: bearing of the rails, on the aim point once raised)
    if (v === 'gunner') { // aim mode: where the round lands at the aimed range: gun line from the muzzle, superelevation taken out
      gR = this.aimRange || 1200;
      const yw = Math.atan2(gd.x, gd.z), pt = Math.asin(THREE.MathUtils.clamp(gd.y, -1, 1)) - (this.aimSuper || 0);
      gd = new THREE.Vector3(Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt));
    }
    // screen point of a world point, kept when it lies beyond the far plane (draw distance < 1500 m used to hide the circle)
    const toScreen = w => { const q = w.clone().applyMatrix4(cam.matrixWorldInverse); if (q.z > -0.5) return null; q.applyMatrix4(cam.projectionMatrix); return { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight }; };
    this.gunPointScreen = toScreen(base.clone().addScaledVector(gd, gR));
    // coax machine gun: where its rounds land: along the MG line to the first obstacle (or 800 m), minus bullet drop
    if (this.mgRangeT === undefined || (this.mgRangeT -= dt) <= 0) {
      this.mgRangeT = 0.12; const mz = P.coaxWorld(), md = P.gunDirWorld();
      const hit = this.raycastAll(mz, md, 1200, P); this.mgRange = hit ? Math.max(15, hit.t) : 800;
    }
    { const mz = P.coaxWorld(), md = P.gunDirWorld(), D = this.mgRange || 800, tf = D / (AMMO.MG.v0 * P.vMul('MG') * 0.8); // mean speed with drag ~80% of v0
      const w = mz.addScaledVector(md, D); w.y -= 0.5 * 9.81 * tf * tf;
      this.mgPointScreen = P.mgAmmo > 0 ? toScreen(w) : null; this.mgPointRange = D; }
    // thermal sight at night
    this.sightLook(v);
    const hideTank = v === 'gunner' || v === 'loader';
    P.root.visible = !hideTank;
  }
  // the picture of the thermal sight (night, gunner) and of the artillery's infrared camera
  sightLook(v) {
    const th = this.night && v === 'gunner', ar = v === 'arty', drone = v === 'kam' || ar && CFG.artyCam === 'drone', ir = ar && !drone, mode = ir ? (this.night ? 'irN' : 'ir') : drone ? (this.night ? 'drN' : 'dr') : th ? 'green' : '';
    if (mode !== this.sightMode) { this.sightMode = mode; this.thermal = th;
      this.renderer.domElement.style.filter = th ? 'grayscale(1) brightness(2.4) contrast(1.5) sepia(1) hue-rotate(55deg) saturate(2.2)' /* green phosphor thermal */ : ir ? `grayscale(1) brightness(0.8) contrast(1.4)` : ''; /* the drone's infrared camera, white = hot */
      if (this.irLit) { this.irLit = false; this.setTime(this.hour); } if (!ir) for (const t of this.tanks) t.setHeat(0); }
    if (drone && this.night) { this.irLit = true; this.hemi.intensity = 2.3; this.hemi.color.setHex(0xd0c0dc); } // its gain turned right up: a pale, noisy picture
    if (ir && this.night) { this.irLit = true; this.hemi.intensity = 2.4; this.hemi.color.setHex(0xffffff); } // warmth of the ground: the camera sees it at night too
    if (ir) for (const t of this.tanks) t.setHeat(t.alive ? (t.engineOn ? 1 : 0.6) : t.fire ? 0.9 : 0.3);
  }
  // ---------------------------------------------------------------- audio per frame
  updateAudio(dt = 1 / 60) {
    const A = this.audio; if (!A.ready) return; droneSound(this, dt);
    A.setListener(this.camera);
    const P = this.player;
    if (P && this.running) {
      const inside = A.interior; this.audF = !this.audF;
      { const L = A.loops.get('own-engine'), k = engOf(P); if (P.M.eng && P.M.eng.aux) for (const q of [P.M.eng.aux.id, P.M.design.bp.eng]) A.engBuf(soundOf(q).k); /* (both at hand) */ if (L && L.kind !== k) A.stopLoop('own-engine'); if (!A.loops.has('own-engine')) A.loop('own-engine', 'engine', null, k); } // (its kind of engine, once the recordings are there)
      if (this.audF) A.setEngine('own-engine', P.engineOn || P.startT > 0 ? (0.3 + P.rpm * 0.4) * (inside ? 1.3 : 1) : 0, P.rpm);
      if (!this.audF) A.setTrack('own-track', Math.abs(P.v), Math.abs(P.input.throttle || 0), hardOf(P.surfIdx), Math.min(1, Math.abs(P.yawRate) * 1.5 + P.slip), inside ? 0.75 : 0.6);
      A.setMotor('own-motor', Math.min(1, Math.abs(P.turretRate) * 2.5 + Math.abs(P.elevRate) * 3));
    }
    // the other tanks: only the nearest few are heard (each costs an engine and a track loop), checked 12 times a second.
    // One already heard keeps its place until another is clearly nearer
    const now = performance.now(); if (now - (this.audT || 0) < 80) return; this.audT = now;
    const near = this.tanks.filter(t => t !== P).map(t => ({ t, d: t.root.position.distanceTo(this.camera.position) * (A.loops.has('eng' + t.id) ? 0.8 : 1) })).sort((a, b) => a.d - b.d);
    let left = 4;
    for (const { t, d } of near) {
      const ide = 'eng' + t.id, idt = 'trk' + t.id;
      if (this.running && d < 260 && (t.engineOn || Math.abs(t.v) > 0.3) && left-- > 0) { // battle only: the menu / garage tank stays quiet
        const ek = engOf(t), eL = A.loops.get(ide); if (eL && eL.kind !== ek && A.engBuf(soundOf(ek).k)) { A.stopLoop(ide); A.loop(ide, 'engine', t.root.position, ek); } // (two engines: the other one runs now)
        if (!A.loops.has(ide)) { A.loop(ide, 'engine', t.root.position, ek); if (!A.loops.has(idt)) A.loop(idt, 'track', t.root.position); }
        A.setEngine(ide, 0.6 + t.rpm * 0.5, t.rpm, t.root.position);
        A.setTrack(idt, Math.abs(t.v), Math.abs(t.input.throttle || 0), hardOf(t.surfIdx), Math.min(1, Math.abs(t.yawRate) * 1.5 + t.slip), 0.9, t.root.position);
      } else if (A.loops.has(ide)) { A.stopLoop(ide); A.stopLoop(idt); }
    }
  }
  // ---------------------------------------------------------------- garage
  // the hangar the menu and the garage show the vehicle in (lobby.js), with its lights
  garageScene() {
    if (this.gScene) return; const s = this.gScene = new THREE.Scene(); s.background = new THREE.Color(0x1a1e1f);
    s.add(new THREE.HemisphereLight(0xeef0f4, 0x4a4438, 1.3));
    const k = new THREE.DirectionalLight(0xffffff, 2.2); k.position.set(8, 14, 10); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); const sc = k.shadow.camera; sc.left = sc.bottom = -8; sc.right = sc.top = 8; s.add(k); this.gSun = k;
    const fill = new THREE.DirectionalLight(0xdfe6f2, 0.9); fill.position.set(-10, 6, -6); s.add(fill);
    this.hangar = new Hangar(this.renderer); s.add(this.hangar.group); this.lobCrew = new LobbyCrew(s); this.gShadeT = 1; this.makeGTank();
  }
  openGarage() {
    this.audio.resume();
    this.hideScreens(); $('garageUI').classList.remove('hidden');
    this.inGarage = true;
    this.garageScene();
    if (!this.gCam) {
      this.gCam = { yaw: 0.8, pitch: 0.3, dist: 13, pan: new THREE.Vector3() };
      $('gPanBtn').onclick = () => { this.gPanMode = !this.gPanMode; $('gPanBtn').classList.toggle('on', this.gPanMode); };
      $('gCtrBtn').onclick = () => { this.gCam.pan.set(0, 0, 0); this.gCam.yaw = 0.8; this.gCam.pitch = 0.3; this.gCam.dist = 13; };
      const cv = this.renderer.domElement; let drag = null, pinch = null; const pts = new Map();
      cv.addEventListener('pointerdown', e => {
        if (!this.inGarage) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
        // workshop, tab Posisi: press on a part's dot and drag the part over the vehicle
        if (pts.size === 1 && this.wsOpen && !this.gPanMode && this.workshop.grab(e)) { this.gDragPart = true; return; }
        // bush camouflage: press on a bush to select it and drag it over the tank
        if (pts.size === 1 && (!this.gInspect || this.gInspect === 'normal')) { const m = this.bushPick(e); if (m) { this.bushSel(m.userData.bush); this.gDragBush = m.userData.bush; } }
      });
      cv.addEventListener('pointermove', e => {
        if (!this.inGarage || !pts.has(e.pointerId)) return; const p = pts.get(e.pointerId);
        if (this.gDragPart) { if (pts.size === 1) this.workshop.dragTo(e); return; }
        if (this.gDragBush && pts.size === 1) { const h = this.tankPick(e); if (h) { Object.assign(this.gDragBush, h); this.bushRebuild(); } return; }
        if (pts.size === 2) { // pinch = zoom, both fingers moving together = pan
          const [a, b] = [...pts.values()]; const d0 = Math.hypot(a.x - b.x, a.y - b.y), mx0 = (a.x + b.x) / 2, my0 = (a.y + b.y) / 2; p.x = e.clientX; p.y = e.clientY;
          const d1 = Math.hypot(a.x - b.x, a.y - b.y); this.gCam.dist = THREE.MathUtils.clamp(this.gCam.dist * d0 / d1, 6, 22);
          this.gPan((a.x + b.x) / 2 - mx0, (a.y + b.y) / 2 - my0); return; }
        if (this.gPanMode || e.shiftKey || (e.buttons & 2)) { this.gPan(e.clientX - p.x, e.clientY - p.y); p.x = e.clientX; p.y = e.clientY; return; }
        this.gCam.yaw -= (e.clientX - p.x) * 0.008; this.gCam.pitch = THREE.MathUtils.clamp(this.gCam.pitch + (e.clientY - p.y) * 0.005, 0.02, 1.2); p.x = e.clientX; p.y = e.clientY;
      });
      const up = e => {
        const p = pts.get(e.pointerId); pts.delete(e.pointerId);
        if (this.gDragPart) { if (!pts.size) { this.gDragPart = false; this.workshop.drop(); } return; }
        if (this.gDragBush) { this.gDragBush = null; save(); return; }
        // a tap (not a drag) while "add bush" is armed places a new bush where the tank was tapped
        if (p && this.gBushAdd && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 8) { const h = this.tankPick(e); if (h) this.bushAdd(h); return; }
        // workshop: a tap on the tank picks the armour plate to reshape
        if (p && this.wsOpen && !pts.size && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 8) this.workshop.pick(e);
      };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('contextmenu', e => { if (this.inGarage) e.preventDefault(); });
      cv.addEventListener('wheel', e => { if (this.inGarage) this.gCam.dist = THREE.MathUtils.clamp(this.gCam.dist + e.deltaY * 0.01, 6, 22); }, { passive: true });
    }
    if (!this.workshop) { this.workshop = new Workshop(this); $('wsBtn').onclick = () => this.workshop.show(); }
    if (this.wsOpen) this.workshop.hide();
    this.makeGTank();
    this.gTank.applyCamo(CFG.camo);
    this.bushRebuild();
    this.drawGarage();
  }
  // the player drives the workshop design (when it is chosen) in every mode; the garage's M1 otherwise
  get sandboxNet() { return this.mode === 'sbox' || (this.mode === 'coopc' && this.coop.kind === 'sandbox'); }
  // the vehicles the player owns, and choosing one: the M1, the artillery lorry, or the workshop design (kept when the lorry is chosen)
  artyChosen() { return !!CFG.useBp && isLorry(CFG.bp); } // one of the lorries (they start far behind)
  // Every vehicle in use has to be one the player has: at the start, and after progress came from the cloud.
  // from: that progress (saved before there was a tree: it begins now, with its gift)
  techStart(from) { if (!this.light) giveBack(this);
    const cur = () => !CFG.useBp ? 'm1' : CFG.bp && OWNED.includes(CFG.bp.base) ? CFG.bp.base : null;
    if (!CFG.tech || !Array.isArray(CFG.tech.own) || (from && !from.tech)) { this.techGift = techBegin(CFG, cur()); if (!this.techGift) this.pickVehicle('t34'); }
    if (cur() && !hasTank(CFG, cur())) this.pickVehicle('t34');
    save();
  }
  hasOwn(id) { return id === 'own' || hasTank(CFG, id); }
  ownTanks() { const all = this.allTanks(), L = all.filter(v => this.hasOwn(v.id)); return this.light ? lightOf(L, all, LOAN[0]) : L; } // (a battle for light vehicles: only those)
  allTanks() {
    const isA = this.artyChosen(), own = CFG.bp && !OWNED.includes(CFG.bp.base) ? CFG.bp : CFG.bpOwn, now = k => CFG.bp && CFG.bp.base === k, lorry = (id, name) => ({ id, name, far: LORRIES.includes(id), on: !!CFG.useBp && now(id), bp: now(id) ? CFG.bp : CFG[bpSlot(id)] || newBlueprint(id) });
    const m1 = this.m1Design(), m1On = !CFG.useBp || now('m1');
    return [{ id: 'm1', name: 'M1 Abrams', on: m1On, bp: m1On && !CFG.useBp ? null : m1 }, lorry('kv2', 'KV-2'), lorry('t34', 'T-34/76'), lorry('o279', 'Object 279'), lorry('t62', 'T-62'), lorry('t72', 'T-72B3'), lorry('leo2', 'Leopard 2A4'), lorry('leo2ri', 'Leopard 2RI'), ...Object.keys(PACK).map(id => lorry(id, PACK[id].name)), lorry('arty', 'Truk artileri 155 mm'), lorry('katyusha', 'Katyusha BM-13'), lorry('bm8', 'Katyusha BM-8-48'), lorry('bm31', 'Katyusha BM-31-12'), ...FLEET.slice(4).filter(id => !PACK[id]).map(id => lorry(id, BP_PRESETS[id].name)), ...(own ? [{ id: 'own', bp: own, name: 'Bengkel: ' + own.name, on: !!CFG.useBp && own === CFG.bp }] : [])].map(v => ({ ...v, cls: v.id === 'own' ? classOfBp(own) : classOf(v.id) }));
  }
  // a picture (canvas) of a vehicle in the player's paint, drawn in a corner of the game's own canvas just before the frame
  // that covers it again; kept until the design or the paint changes
  tankPic(v) {
    const C = this._pics || (this._pics = new Map()), key = JSON.stringify([v.bp, CFG.camo, CFG.paint]); if (C.has(v.id) && C.get(v.id).key === key) return C.get(v.id).cv;
    if (!this.picScene) {
      const s = this.picScene = new THREE.Scene(); s.background = new THREE.Color(0x26302a); s.add(new THREE.HemisphereLight(0xdfe8f0, 0x55503f, 1.5));
      for (const [x, y, z, i] of [[6, 9, 7, 2.6], [-7, 4, 3, 0.9]]) { const l = new THREE.DirectionalLight(0xfff2dd, i); l.position.set(x, y, z); s.add(l); }
    }
    const S = this.picScene, R = this.renderer, src = R.domElement, mdl = v.bp ? builderModel(sanitizeBP(v.bp), this.models.b.parts.hull.geos[0].mat) : this.models.b;
    const t = new Tank({ ...this, scene: S, world: { groundAt: () => 0, T: { surfaceAt: () => 1 } }, dtLast: 0 }, mdl, { team: 0, camo: CFG.camo, paint: CFG.paint, upg: CFG.upg, load: CFG.load, rack: CFG.rack, kinds: CFG.kinds });
    t.yaw = 0; t.restGun(); t.sync(); S.add(t.root); t.root.updateMatrixWorld(true);
    // from the front left, as close as the whole vehicle still fits
    const w = Math.min(this.picW || 400, src.width, Math.floor(src.height / 0.52)), h = Math.floor(w * 0.52), bb = new THREE.Box3().setFromObject(t.root), c = bb.getCenter(new THREE.Vector3()), cam = new THREE.PerspectiveCamera(24, w / h, 0.5, 200), q = new THREE.Vector3();
    const pts = []; t.root.traverse(o => { const P = o.isMesh && !o.isInstancedMesh && o.visible && o.geometry.attributes.position; if (P) for (let i = 0, n = Math.max(1, P.count / 400 | 0); i < P.count; i += n) pts.push(new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld)); });
    if (t.rocketMesh) { const I = t.rocketMesh, P = I.geometry.attributes.position, X = new THREE.Matrix4(); for (let k = 0; k < I.instanceMatrix.count; k++) { I.getMatrixAt(k, X); X.premultiply(I.matrixWorld); for (let i = 0, n = Math.max(1, P.count / 100 | 0); i < P.count; i += n) pts.push(new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(X)); } } // (rockets on their rails)
    const ys = new Float32Array(pts.length); let d = 30; const tan = Math.tan(cam.fov * Math.PI / 360);
    for (let k = 0; k < 6; k++) { // centre on what is seen of it and come closer
      cam.position.set(c.x + d * 0.72, c.y + d * 0.24, c.z + d * 0.65); cam.lookAt(c); cam.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9, j = 0;
      for (const v of pts) { q.copy(v).project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); ys[j++] = q.y; }
      y1 = ys.reduce((a, b) => Math.max(a, b), -9); const top = Float32Array.from(ys).sort()[Math.floor(j * 0.993)]; const bins = new Set(); j = 0; for (const v of pts) if (ys[j++] > top) bins.add(Math.floor((q.copy(v).project(cam).x - x0) / (x1 - x0) * 40));
      if (bins.size <= 6) y1 = top; // (the tips of whip aerials, a few columns of forty, may stick out of the picture; a rack of rockets not)
      c.addScaledVector(q.setFromMatrixColumn(cam.matrixWorld, 0), (x0 + x1) / 2 * d * tan * cam.aspect).addScaledVector(q.setFromMatrixColumn(cam.matrixWorld, 1), (y0 + y1) / 2 * d * tan);
      d *= Math.max(x1 - x0, y1 - y0) / 2 / 0.93;
    }
    const vp = R.getViewport(new THREE.Vector4()), sc = R.getScissor(new THREE.Vector4()), st = R.getScissorTest(), rt = R.getRenderTarget(), ex = R.toneMappingExposure, pr = R.getPixelRatio(), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    try {
      R.setRenderTarget(null); R.setViewport(0, 0, w / pr, h / pr); R.setScissor(0, 0, w / pr, h / pr); R.setScissorTest(true); R.toneMappingExposure = 1.2; R.render(S, cam);
      cv.getContext('2d').drawImage(src, 0, src.height - h, w, h, 0, 0, w, h);
    } finally {
      R.toneMappingExposure = ex; R.setViewport(vp); R.setScissor(sc); R.setScissorTest(st); R.setRenderTarget(rt); S.remove(t.root);
      t.root.traverse(o => { if (!o.isMesh) return; if (v.bp) o.geometry.dispose(); for (const m of [].concat(o.material)) m.dispose(); });
    }
    C.set(v.id, { key, cv }); return cv;
  }
  // the pictures on the garage's vehicle buttons: the last ones at once, new ones (one a frame) once the paint has been left alone for a moment
  garagePics() {
    this.gPicL = this.ownTanks().map(v => [v, document.querySelector(`#modelChips [data-m="${v.id}"] .pic`)]).filter(q => q[1] && !this.pics.put(...q)); this.gPicT = 0.6;
    if (!this.gBusy) { this.gBusy = 1; for (const k of ['pointerdown', 'pointermove', 'input', 'scroll']) document.addEventListener(k, () => { this.gBusy = performance.now(); }, { capture: true, passive: true }); }
  }
  m1Design() { const b = CFG.bp && CFG.bp.base === 'm1' ? CFG.bp : CFG.bp_m1; return b && !plainM1(b) ? b : null; } // the player's changed M1; null: the tank as it is
  pickVehicle(k) { if (this.light) CFG.light = k;
    const was = CFG.bp && OWNED.includes(CFG.bp.base) ? CFG.bp.base : null, slot = bpSlot;
    if (k === 'm1' && !this.m1Design()) CFG.useBp = false;
    else { const id = OWNED.includes(k) ? k : null; if (id !== was) { if (CFG.bp) CFG[slot(was)] = CFG.bp; CFG.bp = CFG[slot(id)] || newBlueprint(id || 'sov'); } CFG.useBp = true; }
  }
  playerModel(mode) {
    return CFG.useBp && CFG.bp ? 'c' : CFG.tankModel;
  }
  get sandboxMode() { return ['free', 'training', 'test', 'range'].includes(this.mode) || this.sandboxNet; } // nothing at stake: a changed tank comes back new
  designKey() { return CFG.useBp && CFG.bp ? JSON.stringify(CFG.bp) : CFG.tankModel; }
  gKey() { return this.wsOpen || CFG.useBp ? 'c' : CFG.tankModel; } // what the garage shows
  drawGarageTitle() { $('garageTitle').textContent = this.gKey() === 'c' ? 'GARASI · ' + ((CFG.bp && CFG.bp.name) || 'RANCANGAN').toUpperCase() : 'GARASI · M1 ABRAMS'; }
  // the garage's display tank (rebuilt when another tank model is chosen)
  makeGTank() {
    if (this.gTank) { this.gScene.remove(this.gTank.root); this.gTank.dispose && this.gTank.dispose(); (this.gOld || (this.gOld = [])).push(this.gTank.root); }
    this.gTank = new Tank({ ...this, world: { groundAt: () => 0, T: { surfaceAt: () => 1 } }, dtLast: 0 }, this.gKey() === 'c' ? customModel(this) : this.models[CFG.tankModel] || this.models.b, { team: 0, camo: CFG.camo, paint: CFG.paint, upg: CFG.upg, load: CFG.load, rack: CFG.rack, kinds: CFG.kinds, late: true });
    this.gTank.root.position.set(0, 0, 0); this.gTank.yaw = 0; this.gTank.sync = this.gTank.sync.bind(this.gTank);
    this.gScene.add(this.gTank.root);
    this.gOverlay = new THREE.Group(); this.gTank.body.add(this.gOverlay); this.gShade = 3;
  }
  // the vehicles shown before, off the graphics card (after the first picture of the new one: until then they hold its shaders). What a
  // battle or an undone step still needs of them is sent again by itself
  freeOld() {
    const live = new Set(); if (this.gTank) this.gTank.root.traverse(o => o.geometry && live.add(o.geometry)); // (the same vehicle built anew shows the same corners)
    for (const root of this.gOld.splice(0)) root.traverse(o => { if (!o.isMesh) return; if (!thin(o.geometry) && !live.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [].concat(o.material)) m.dispose(); });
  }
  // workshop in the middle of a game (Sprocket-like): the battle waits (an online one keeps running
  // behind it); back on the field the player gets a new tank built from the edited design where he stood
  openWorkshopInGame() {
    if (!this.running) return;
    const P = this.player;
    if (this.ended || (!this.sandboxMode && (!P || !P.alive))) { this.msg('Bengkel tidak bisa dibuka: tank sudah hancur atau misi selesai', 2.5); return; }
    this.wsInGame = true; $('pause').classList.add('hidden'); this.paused = false; this.wsKey = this.designKey();
    // the battle waits while the player builds, so that the device has all its strength for the workshop (an online battle cannot wait); its engine and track sounds stop with it
    this.wsFreeze = !this.coop.active;
    if (this.wsFreeze) for (const id of [...this.audio.loops.keys()]) { if (/^(eng|trk)\d/.test(id)) this.audio.stopLoop(id); else if (id.startsWith('own-')) this.audio.setLoop(id, 0); }
    if (P) { P.input.throttle = 0; P.input.steer = 0; P.input.fire = false; P.input.mg = false; }
    // the joystick and touch buttons (#touch) and the HUD go away while the workshop is open
    this.wsTouchWas = !$('touch').classList.contains('hidden');
    for (const id of ['hud', 'ctl', 'touch', 'hitCam']) $(id).classList.add('hidden'); this.input.enabled = false;
    this.input.resetStick && this.input.resetStick();
    this.openGarage(); this.workshop.show();
    // only "back to the battlefield" leads out, not to the menu
    $('wsBack').textContent = '← Kembali ke medan';
  }
  closeWorkshopInGame(ended) {
    this.wsInGame = this.wsFreeze = false; this.inGarage = false; this.setInspect('normal'); this.last = performance.now();
    $('wsBack').textContent = '← Garasi'; $('garageBack').classList.remove('hidden'); $('garageUI').classList.add('hidden'); this.hideScreens();
    if (ended) return;
    $('hud').classList.remove('hidden'); $('ctl').classList.remove('hidden'); if (this.wsTouchWas) $('touch').classList.remove('hidden'); this.input.enabled = true;
    this.audio.bgm('battle');
    const P = this.player, sb = this.sandboxMode, chg = this.designKey() !== this.wsKey;
    if (!P || !P.alive) return; // (online: the new design is used at the next respawn)
    if (!sb && !chg) { this.msg('Kembali ke medan', 1.5); return; }
    const sx = this.sandboxNet || !this.coop.active; this.respawnPlayer(sb, sb ? null : P, !sb); // (in a battle the changed vehicle starts from the base)
    this.msg(sb ? 'Rancangan baru dipakai' : sx ? 'Rancangan baru dipakai · kerusakan dan amunisi terpakai ikut terbawa' : 'Rancangan baru dipakai · kerusakan ikut terbawa', 3);
  }
  // ---- another vehicle without losing this one: it is driven back to the base and the chosen one starts there. What is left behind
  // keeps its damage, ammunition and refills, so changing back and forth repairs and fills up nothing
  openSwitch() {
    const P = this.player; if (!this.running || this.wsInGame) return;
    if (this.ended || !P || !P.alive || this.respawnT > 0) { this.msg('Kendaraan hanya bisa diganti selama masih hidup', 2); return; }
    document.exitPointerLock && document.exitPointerLock(); $('pause').classList.add('hidden'); this.paused = !this.coop.active; if (this.b10) this.b10.hide(); // (an online battle goes on)
    const p = $('pick10'), el = (tag, txt) => { const e = document.createElement(tag); e.textContent = txt; return e; }, btn = (fn, on) => { const b = el('button', ''); b.className = 'mbtn' + (on ? ' pri' : ''); b.onclick = fn; return b; }, pics = [];
    $('pick10T').textContent = 'Ganti kendaraan · mulai dari base'; $('pick10N').textContent = '';
    const L = this.ownTanks().map(v => { const b = btn(() => v.on ? this.closeSwitch() : this.switchTo(v.id), v.on), pic = el('span', ''), k = this.parked[v.id], n = v.on ? P.refills || 0 : k ? k.refills || 0 : 0; pic.className = 'pic';
      b.append(pic, el('b', v.name), el('small', v.on ? 'sedang dipakai' : k ? 'pernah dipakai: kondisi terakhir' : 'baru')); if (!this.sandboxMode) b.append(el('small', `isi ulang ${n}/${REFILLS}`)); pics.push([v, pic]); b.dataset.cls = v.cls; return b; }), cur = this.ownTanks().find(v => v.on);
    $('pick10X').onclick = () => this.closeSwitch(); $('pick10X').classList.remove('hidden'); $('pick10B').previousElementSibling._sel = null; classTabs($('pick10B'), L, cur ? cur.id : 'm1', cur ? cur.cls : 'modern'); p.classList.remove('spec', 'hidden'); this.swOpen = true; { const c = $('pick10B').querySelector('.pri'); c && c.scrollIntoView({ inline: 'center', block: 'nearest' }); }
    this.pics.fill(pics, () => this.swOpen);
  }
  closeSwitch() { if (!this.swOpen) return; this.swOpen = false; $('pick10X').classList.add('hidden'); $('pick10').classList.add('hidden'); this.setPaused(false); this.last = performance.now(); }
  switchTo(id) {
    const P = this.player, was = this.ownTanks().find(v => v.on); this.closeSwitch(); if (!this.running || this.ended || !P || !P.alive) return;
    const keep = { modules: Object.fromEntries(Object.entries(P.modules).map(([k, m]) => [k, { hp: m.hp, max: m.max }])), ammo: { ...P.ammo }, hullAmmo: { ...P.hullAmmo }, ln: P.ln ? { n: P.ln.n, res: P.ln.res } : null, g2: P.g2 ? { ammo: { ...P.g2.ammo } } : null, xg: P.xg ? P.xg.map(s => ({ ammo: { ...s.ammo } })) : null, M: { rocket: P.M.rocket }, rails: P.rails, engineOn: true, turretYaw: 0, hits: P.hits, lastHitBy: null, parked: true };
    for (const k of [...KEEP, 'refills', 'loaded']) keep[k] = P[k]; if (was) this.parked[was.id] = keep;
    this.pickVehicle(id); save(); const from = this.parked[id] || null; delete this.parked[id];
    this.respawnPlayer(false, this.sandboxMode ? null : from, true); this.msg('Kendaraan diganti · mulai dari base', 2.5);
  }
  // the battle ended (online) while the player was still building
  leaveWorkshop() { if (!this.wsInGame) return; this.workshop.open = false; this.wsOpen = false; $('wsPanel').classList.add('hidden'); $('garagePanel').classList.remove('hidden'); $('wsBtn').classList.remove('hidden'); this.closeWorkshopInGame(true); }
  closeGarage() { if (this.wsOpen) { this.wsOpen = false; this.workshop.open = false; this.workshop.frame(false); this.workshop.histUI(); $('wsPanel').classList.add('hidden'); $('garagePanel').classList.remove('hidden'); $('wsBtn').classList.remove('hidden'); } this.gBushMode = this.gBushAdd = false; this.gBushSel = null; this.audio.bgm('menu'); this.inGarage = false; this.setInspect('normal'); $('garageUI').classList.add('hidden'); this.showScreen('scrMain'); }
  // the kinds of rocket the chosen Katyusha's launcher takes (one kind: just what it fires)
  drawRockets() {
    let e = $('rkChips'); if (!e) { e = document.createElement('div'); e.id = 'rkChips'; $('modelChips').after(e); }
    const bp = CFG.useBp && CFG.bp, g = bp && GUNS[bp.gun.id], on = !!(g && g.rocket); e.classList.toggle('hidden', !on); if (!on) { e.replaceChildren(); return; }
    const el = (t, c, x) => { const q = document.createElement(t); if (c) q.className = c; q.textContent = x; return q; }, row = el('div', 'chips', ''), same = Object.keys(GUNS).filter(k => GUNS[k].rocket && GUNS[k].rk.lay === g.rk.lay);
    for (const k of same) { const b = el('button', 'chip' + (k === bp.gun.id ? ' on' : ''), `${GUNS[k].short} · ${addCount(GUNS[k], bp)} roket`); b.dataset.k = k; b.onclick = () => { if (k === CFG.bp.gun.id) return; CFG.bp.gun.id = k; save(); this.setInspect('normal'); this.gBushSel = null; this.makeGTank(); this.bushRebuild(); this.drawGarage(); }; row.append(b); }
    e.replaceChildren(el('small', '', 'Jenis roket'), row, el('p', 'note', g.note));
  }
  drawGarage() {
    this.drawGarageTitle();
    const insp = [['normal', 'Eksterior'], ['armor', 'Armor'], ['modules', 'Modul & kru'], ['interior', 'Interior (x-ray)']];
    $('inspChips').innerHTML = insp.map(([k, l]) => `<button class="chip ${this.gInspect === k || (!this.gInspect && k === 'normal') ? 'on' : ''}" data-i="${k}">${l}</button>`).join('');
    $('inspChips').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { this.setInspect(b.dataset.i); this.drawGarage(); });
    // the vehicle to drive: the M1, the artillery lorry, or the player's own workshop design (kept when the lorry is chosen)
    const VC = this.ownTanks(), cur = VC.find(v => v.on) || VC[0];
    $('modelChips').classList.remove('hidden'); classTabs($('modelChips'), VC.map(({ id: k, name: n, on, cls }) => { const b = document.createElement('button'); b.className = 'chip' + (on ? ' on' : ''); b.dataset.m = k; b.dataset.cls = cls; const pic = document.createElement('span'), nm = document.createElement('b'); pic.className = 'pic'; nm.textContent = n; b.append(pic, nm);
      // (the button lights up at once; the vehicle is built a moment later, and only the last one of several quick taps)
      b.onclick = () => { if (on && !this.gPick) return; $('modelChips').querySelectorAll('.chip.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); clearTimeout(this.gPick); $('garageTitle').textContent = 'GARASI · ' + n.toUpperCase();
        this.gPick = setTimeout(() => { this.gPick = 0; if (!this.inGarage || this.wsOpen) return; this.pickVehicle(k); save(); const insp = this.gInspect; this.setInspect('normal'); this.gBushSel = null; this.makeGTank(); this.bushRebuild(); if (insp && insp !== 'normal') this.setInspect(insp); this.drawGarage(); }, 90); };
      return b; }).concat(Object.keys(CLASSES).map(k => { const b = document.createElement('button'); b.className = 'chip'; b.dataset.cls = k; b.id = 'gTech_' + k; const t = document.createElement('b'); t.textContent = 'Tech tree: buka kendaraan lain'; b.append(t); b.onclick = () => { this.closeGarage(); this.showScreen('scrTech'); }; return b; })), cur.id, cur.cls, () => this.garagePics());
    this.garagePics(); this.drawRockets();
    $('camoChips').innerHTML = Object.entries(CAMOS).filter(([k]) => k !== 'enemy').map(([k, c]) => `<button class="chip ${CFG.camo === k ? 'on' : ''}" data-c="${k}">${c.name}</button>`).join('');
    $('camoChips').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { CFG.camo = b.dataset.c; save(); this.gTank.applyCamo(CFG.camo); this.drawGarage(); });
    this.drawBushUI();
    this.drawPaintUI();
    $('xpNow').textContent = CFG.profile.xp;
    const U = [['engine', 'Mesin', '+7% tenaga per level'], ['armor', 'Armor', '+4% ketebalan armor utama'], ['reload', 'Pengisian', '−0,45 s waktu isi ulang'], ['optics', 'Optik', '+2x zoom maksimum']];
    $('upgRows').innerHTML = U.map(([k, n, d]) => { const lv = CFG.upg[k], cost = 300 * (lv + 1); return `<div class="upg"><span><b>${n}</b> Lv ${lv}/3<br><small style="color:var(--dim)">${d}</small></span>${lv < 3 ? `<button data-u="${k}" ${CFG.profile.xp < cost ? 'disabled style="opacity:.5"' : ''}>${cost} XP</button>` : '<small>Maks</small>'}</div>`; }).join('');
    $('upgRows').querySelectorAll('[data-u]').forEach(b => b.onclick = () => { const k = b.dataset.u, cost = 300 * (CFG.upg[k] + 1); if (CFG.profile.xp >= cost) { CFG.profile.xp -= cost; CFG.upg[k]++; save(); this.drawGarage(); } });
    // ammo rack: per type, rounds in the turret bustle (ready, fast) and in the hull (slow, dangerous if hit)
    const rk = splitRack(CFG.load, CFG.rack), R = rk.ready, H = rk.hull;
    const rt = AMMO_ORDER.reduce((s, k) => s + R[k], 0), ht = AMMO_ORDER.reduce((s, k) => s + H[k], 0);
    $('rackInfo').innerHTML = `Bustle (siap pakai) <b>${rt}/${RACK_READY}</b> · Lambung <b>${ht}/${RACK_HULL}</b><br>Bustle: isi cepat, bila terkena meledak ke atas lewat panel blow-off (kru selamat, peluru bustle hilang). Lambung: isi ±2x lebih lama; peluru di lambung bisa meledakkan seluruh tank bila terkena. Saat diam, pengisi memindah peluru dari lambung ke bustle (1 per 5 s).<br><span style="color:${ht > HULL_STAGE1 ? '#ff8a6a' : 'var(--dim)'}">Makin banyak peluru, makin besar rak yang bisa terkena dan makin mudah meledak. Lambung lebih dari ${HULL_STAGE1} peluru mengisi rak tambahan di sisi lambung${ht > HULL_STAGE1 ? ' — sekarang terisi ' + (ht - HULL_STAGE1) + ' peluru, rawan!' : ''}. Rak kosong tidak bisa terkena.</span>`;
    const ctl = (k, rack, n, full) => `<span style="display:flex;gap:4px;align-items:center"><small style="color:var(--dim);min-width:46px;text-align:right">${rack === 'r' ? 'Bustle' : 'Lambung'}</small><button data-k="${k}" data-r="${rack}" data-d="-1" ${n <= 0 ? 'disabled style="opacity:.5"' : ''}>−</button><b style="min-width:20px;text-align:center">${n}</b><button data-k="${k}" data-r="${rack}" data-d="1" ${full ? 'disabled style="opacity:.5"' : ''}>+</button></span>`;
    const GT = this.gTank, kinds = k => { const L = GT ? kindsFor(GT.M, k) : [], now = (GT && GT.kinds && GT.kinds[k]) || '', q = L.find(e => e.id === now); return L.length < 2 ? '' : `<span class="kinds" style="flex:1 1 100%">${L.map(e => `<button class="chip ${e.id === now ? 'on' : ''}" data-kind="${k}" data-id="${e.id}">${e.s}</button>`).join('')}<small>${q ? q.d : ''}</small></span>`; };
    $('loadRows').innerHTML = AMMO_ORDER.map(k => `<div class="upg" style="flex-wrap:wrap"><span style="flex:1 1 100%">${GT ? this.roundName(GT, k) : AMMO[k].full} <small style="color:var(--dim)">· ${R[k] + H[k]}</small></span>${kinds(k)}${ctl(k, 'r', R[k], rt >= RACK_READY)}${ctl(k, 'h', H[k], ht >= RACK_HULL)}</div>`).join('');
    $('loadRows').querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { this.pickKind(b.dataset.kind, b.dataset.id, GT); this.drawGarage(); });
    $('loadRows').querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k, d = +b.dataset.d, r = b.dataset.r === 'r';
      if (r) { if (d > 0 && rt >= RACK_READY || d < 0 && R[k] <= 0) return; R[k] += d; } else { if (d > 0 && ht >= RACK_HULL || d < 0 && H[k] <= 0) return; H[k] += d; }
      for (const q of AMMO_ORDER) { CFG.load[q] = R[q] + H[q]; CFG.rack[q] = R[q]; }
      save();
      if (this.gTank) { const sp = splitRack(CFG.load, CFG.rack); this.gTank.ammo = sp.ready; this.gTank.hullAmmo = sp.hull; if (this.gInspect === 'modules' || this.gInspect === 'interior') this.setInspect(this.gInspect); }
      this.drawGarage();
    });
  }
  // ---------------------------------------------------------------- camouflage paint (garage)
  drawPaintUI() {
    const P = CFG.paint;
    // saved palettes from before the colour update: move to the new (lighter, real-paint) version of the same palette
    const OLD = [['#4a5a33', '#2a2a1f', '#6e5b3b'], ['#c4aa7a', '#8c7049', '#e3d3a6'], ['#8b8e91', '#4c5054', '#c6c9cc'], ['#e6eaed', '#9aa0a4', '#5e6367'], ['#3b5a2a', '#1e2918', '#7b8a3c'], ['#b59b66', '#5c6a39', '#3b3427']];
    const oi = OLD.findIndex(c => c.join() === P.cols.join()); if (oi >= 0) { P.cols = [...PAINT_PALETTES[oi][1]]; save(); }
    const apply = () => { save(); this.gTank && this.gTank.applyPaint(CFG.paint); this.drawPaintUI(); this.garagePics(); };
    // the pick-ups: the makers' stripes, their colours and the rust (livery.js)
    const LC = this.gTank && liveryCab(this.gTank.M); $('livBox').classList.toggle('hidden', !LC);
    if (LC) { const now = liveryOf(LC, P), set = (i, v) => { const n = [...now]; n[i] = v; P.liv = { ...P.liv, [LC]: n }; apply(); }; [['livRust', RUSTS, 2], ['livPat', LIVERIES, 0], ['livCol', LIVERY_COLS, 1]].forEach(([id, L, i]) => { $(id).replaceChildren(...L.map(([k, n]) => { const b = document.createElement('button'); b.className = 'chip' + (now[i] === k ? ' on' : ''); b.dataset.v = k; b.textContent = n; b.onclick = () => set(i, k); return b; })); }); $('livCol').classList.toggle('hidden', now[0] === 'none'); }
    $('paintPat').innerHTML = PAINT_PATTERNS.map(([k, n]) => `<button class="chip ${P.pattern === k ? 'on' : ''}" data-p="${k}">${n}</button>`).join('');
    $('paintPat').querySelectorAll('[data-p]').forEach(b => b.onclick = () => { P.pattern = b.dataset.p; apply(); });
    $('paintMore').classList.toggle('hidden', P.pattern === 'none');
    $('paintNum').classList.toggle('on', P.num !== 0); $('paintNum').onclick = () => { P.num = P.num === 0 ? 1 : 0; apply(); }; // the number on the vehicle's sides
    $('paintPal').innerHTML = PAINT_PALETTES.map(([n, c], i) => `<button class="chip ${c.join() === P.cols.join() ? 'on' : ''}" data-i="${i}"><span class="sw">${c.map(x => `<i style="background:${x}"></i>`).join('')}</span>${n}</button>`).join('');
    $('paintPal').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { P.cols = [...PAINT_PALETTES[+b.dataset.i][1]]; apply(); });
    [0, 1, 2].forEach(i => { const el = $('paintC' + i); el.value = P.cols[i]; el.oninput = () => { P.cols[i] = el.value; this.gTank && this.gTank.applyPaint(P); }; el.onchange = () => apply(); });
    // how well this paint blends into each kind of ground (the AI spots a well matched, still tank later)
    const mt = matchTable(P, this.gTank && this.gTank.camo).sort((a, b) => b[1] - a[1]);
    $('paintMatch').innerHTML = 'Kecocokan dengan medan (AI lebih sulit melihat): ' + mt.map(([n, v]) => `<span style="white-space:nowrap;color:${v > 0.6 ? 'var(--acc)' : v > 0.3 ? '#e8e2c8' : 'var(--dim)'}">${n} ${Math.round(v * 100)}%</span>`).join(' · ');
    const lum = () => { $('paintLumV').textContent = Math.round((P.lum || 1) * 100) + '%'; }; $('paintLum').value = P.lum || 1; lum(); // lighter or darker, with or without a pattern
    $('paintLum').oninput = () => { P.lum = +$('paintLum').value; lum(); this.gTank && this.gTank.applyPaint(P); }; $('paintLum').onchange = () => apply(); $('paintLumR').onclick = () => { P.lum = 1; apply(); };
    $('paintScale').value = P.scale; $('paintScale').oninput = () => { P.scale = +$('paintScale').value; this.gTank && this.gTank.applyPaint(P); }; $('paintScale').onchange = () => { save(); this.garagePics(); };
  }
  // ---------------------------------------------------------------- bush camouflage editor (garage)
  rayFrom(e) {
    const r = this.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const rc = this.gRay || (this.gRay = new THREE.Raycaster()); rc.setFromCamera(v, this.camera); return rc;
  }
  bushPick(e) { const L = this.gTank && this.gTank.bushMeshes; if (!L || !L.length) return null; const h = this.rayFrom(e).intersectObjects(L, false)[0]; return h ? h.object : null; }
  // where a tap lands on the tank: frame ('hull' / 'turret'), position and surface normal in model coordinates
  tankPick(e) {
    const T = this.gTank, list = [];
    T.root.traverse(o => { if (o.isMesh && o.visible && !o.userData.bush && !o.userData.extra && !o.userData.decal) list.push(o); });
    const h = this.rayFrom(e).intersectObjects(list, false)[0]; if (!h) return null;
    let onTurret = false; for (let o = h.object; o; o = o.parent) if (o === T.turret) { onTurret = true; break; }
    let onGun = false; if (barrelProfile(T)) for (let o = h.object; o; o = o.parent) if (o === T.barrelRecoil) { onGun = true; break; }
    const p = onGun ? 'gun' : onTurret ? 'turret' : 'hull', fr = onGun ? T.barrelRecoil : T.frames[p]; fr.updateWorldMatrix(true, false);
    const lp = fr.worldToLocal(h.point.clone());
    const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    const inv = new THREE.Matrix4().copy(fr.matrixWorld).invert(); n.transformDirection(inv);
    return { p, x: +lp.x.toFixed(3), y: +lp.y.toFixed(3), z: +lp.z.toFixed(3), nx: +n.x.toFixed(3), ny: +n.y.toFixed(3), nz: +n.z.toFixed(3) };
  }
  bushRebuild() { this.gShade = 3;
    if (!this.gTank) return; attachBushes(this.gTank, bushesFor(this.gKey()));
    for (const m of this.gTank.bushMeshes) if (m.userData.net) { if (m.userData.bush === this.gBushSel) { m.material = m.material.clone(); m.material.onBeforeCompile = () => {}; m.material.emissive = new THREE.Color(0x2a3408); } } else m.material = m.userData.bush === this.gBushSel ? (this.gBushHi || (this.gBushHi = (() => { const k = m.material.clone(); k.onBeforeCompile = m.material.onBeforeCompile; k.emissive = new THREE.Color(0x3a4a10); return k; })())) : m.material;
  }
  bushAdd(h) {
    if (bushesFor(this.gKey()).length >= MAX_BUSHES) { this.gBushAdd = false; this.drawBushUI(); return; }
    const b = { ...h, s: 1, r: +(Math.random() * 6.28).toFixed(2), v: (Math.random() * 4) | 0 };
    bushesFor(this.gKey()).push(b); this.gBushSel = b; save(); this.bushRebuild(); this.drawBushUI();
  }
  bushSel(b) { this.gBushSel = b; this.gBushMode = true; this.bushRebuild(); this.drawBushUI(); }
  drawBushUI() {
    const n = bushesFor(this.gKey()).length, sel = this.gBushSel && bushesFor(this.gKey()).includes(this.gBushSel) ? this.gBushSel : (this.gBushSel = null);
    $('bushCount').textContent = `${n}/${MAX_BUSHES}`;
    $('bushAdd').classList.toggle('on', !!this.gBushAdd); $('bushAdd').textContent = this.gBushAdd ? 'Ketuk tank untuk memasang…' : '+ Tambah semak';
    $('bushEdit').classList.toggle('hidden', !sel); $('bushClear').disabled = !n; $('bushNet').classList.toggle('hidden', !this.gTank || !barrelProfile(this.gTank)); const net = !!sel && !!this.gTank && onBarrel(this.gTank, sel);
    $('bushSizeL').textContent = net ? 'Panjang' : 'Ukuran';
    $('bushHint').textContent = this.gBushAdd ? 'Ketuk bagian badan atau turret tank untuk memasang semak di titik itu. Ketuk tombol lagi untuk selesai.' : net ? 'Jaring laras: seret di sepanjang laras untuk memindahkannya. Panjang paling besar menutup seluruh laras.' : sel ? 'Seret semak untuk memindahkannya ke mana saja di badan atau turret. Atur ukuran dan putaran di bawah.' : n ? 'Ketuk sebuah semak untuk memilih dan memindahkannya.' : 'Semak mengurangi jarak AI melihat tank Anda. Sisi yang tertutup semak tidak terlihat sama sekali oleh AI selama tank diam dan tidak menembak.';
    if (sel) { $('bushSize').value = sel.s; $('bushRot').value = sel.r; }
  }
  bindBushUI() {
    $('bushAdd').onclick = () => { this.gBushAdd = !this.gBushAdd; this.gBushMode = this.gBushAdd || !!this.gBushSel; if (this.gBushAdd && this.gInspect && this.gInspect !== 'normal') { this.setInspect('normal'); this.drawGarage(); } this.drawBushUI(); };
    $('bushNet').onclick = () => { // a net over the whole barrel, or the one that is there already
      const L = bushesFor(this.gKey()), T = this.gTank, P = T && barrelProfile(T); if (!P) return; const old = L.find(b => onBarrel(T, b)); if (this.gInspect && this.gInspect !== 'normal') { this.setInspect('normal'); this.drawGarage(); } this.gBushAdd = false;
      if (old) this.bushSel(old); else { this.bushAdd({ p: 'gun', x: +P.ax.toFixed(3), y: +P.ay.toFixed(3), z: +((P.z0 + P.z1) / 2).toFixed(3), nx: 0, ny: 1, nz: 0 }); this.gBushSel.s = netSize; this.gBushMode = true; save(); this.bushRebuild(); this.drawBushUI(); } };
    $('bushSize').oninput = () => { if (this.gBushSel) { this.gBushSel.s = +$('bushSize').value; this.bushRebuild(); } };
    $('bushRot').oninput = () => { if (this.gBushSel) { this.gBushSel.r = +$('bushRot').value; this.bushRebuild(); } };
    $('bushSize').onchange = $('bushRot').onchange = () => save();
    $('bushVar').onclick = () => { if (this.gBushSel) { this.gBushSel.v = ((this.gBushSel.v || 0) + 1) % 4; save(); this.bushRebuild(); } };
    $('bushDel').onclick = () => { const i = bushesFor(this.gKey()).indexOf(this.gBushSel); if (i >= 0) bushesFor(this.gKey()).splice(i, 1); this.gBushSel = null; this.gBushMode = !!this.gBushAdd; save(); this.bushRebuild(); this.drawBushUI(); };
    $('bushDone').onclick = () => { this.gBushSel = null; this.gBushMode = !!this.gBushAdd; this.bushRebuild(); this.drawBushUI(); };
    $('bushClear').onclick = async () => { if (!await askConfirm('Hapus semua semak dari tank?', 'Hapus')) return; bushesFor(this.gKey()).length = 0; this.gBushSel = null; save(); this.bushRebuild(); this.drawBushUI(); };
  }
  setInspect(mode) {
    this.gInspect = mode; this.gShade = 3; if (!this.gTank) return;
    this.gOverlay.clear();
    const xray = mode !== 'normal';
    for (const e of this.gTank.mats) { e.m.transparent = xray; e.m.opacity = xray ? (mode === 'interior' ? 0.12 : 0.35) : 1; e.m.depthWrite = !xray; e.m.needsUpdate = true; }
    const leg = $('modLegend'); leg.classList.toggle('hidden', mode === 'normal');
    const box = (min, max, color, part, op = 0.5) => {
      const g = new THREE.BoxGeometry(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false }));
      m.position.set((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color })); m.add(edges);
      const parent = part === 'hull' ? this.gOverlay : this.gTank.frames[part] || this.gOverlay; if (parent !== this.gOverlay) { m.userData.extra = true; this.gExtra = this.gExtra || []; this.gExtra.push(m); } parent.add(m);
    };
    if (this.gExtra) { for (const m of this.gExtra) m.parent && m.parent.remove(m); this.gExtra = []; }
    this.armorSkin(mode === 'armor'); seeLoad(this.gTank, xray && mode !== 'armor');
    if (mode === 'armor') {
      leg.innerHTML = '<b>Armor (mm RHA ekuivalen, per sisi)</b><div style="height:9px;margin:5px 0 2px;border-radius:2px;background:linear-gradient(90deg,' + ARMOR_STOPS.map(([t, c]) => `rgb(${c.map(v => Math.round(v * 255)).join(',')}) ${Math.round(t / 8)}%`).join(',') + ')"></div><div style="display:flex;justify-content:space-between;font-size:11px"><span>0</span><span>200</span><span>400</span><span>600</span><span>800</span></div><span style="color:#9aa69c">■</span> modul eksternal (track, laras, optik) · <span style="color:#5a5f5a">■</span> roda & detail<br>' + (this.gTank.M.design ? `Garis pandang depan: lambung ${this.gTank.M.design.stats.losHull} mm · turret ${this.gTank.M.design.stats.losTur} mm` : 'Depan turret 800 · glacis 600 · sisi lambung 65 + skirt 75');
    }
    if (mode === 'modules' || mode === 'interior') {
      for (const M0 of this.gTank.M.modules) {
        const M = this.gTank.moduleBox(M0); if (!M) continue; // ammo racks as full as the loadout (empty ones not shown)
        if (!M.crew) { box(M.min, M.max, M.id.includes('mmo') || M.xr !== undefined ? 0xff3b2f : M.id.startsWith('fuel') ? 0xffa53a : 0x7dff8a, M.part, mode === 'interior' ? 0.6 : 0.45); continue; }
        // crew: a seated figure in his station (the station box only as a faint outline)
        box(M.min, M.max, 0x4aa3ff, M.part, 0.06);
        const f = crewInner(this.gTank.M, M.id, 'crew', true); if (!f || (this.gTank.crewV && this.gTank.crewV.list.some(c => c.q.id === M.id))) continue; // (who stands outside is drawn already)
        f.traverse(o => { o.renderOrder = 5; o.userData.extra = true; });
        const parent = this.gTank.frames[f.userData.spot.part] || this.gOverlay;
        if (parent !== this.gOverlay) { f.userData.extra = true; (this.gExtra = this.gExtra || []).push(f); } parent.add(f);
      }
      leg.innerHTML = '<b>Modul internal</b><br><span style="color:#4aa3ff">■</span> kru (pengemudi, penembak, komandan, pengisi) · <span style="color:#ff3b2f">■</span> amunisi · <span style="color:#ffa53a">■</span> bahan bakar · <span style="color:#7dff8a">■</span> mesin, transmisi, sungsang, penggerak turret';
    }
  }
  // Armor view: the tank's own model, each triangle coloured by the armour of the plate it belongs to,
  // for the side that triangle faces (front / side / rear / top), instead of plain boxes.
  armorSkin(on) {
    const T = this.gTank; if (!T) return;
    if (this.gSkin) { for (const { o, src } of this.gSkin) { o.parent && o.parent.remove(o); src.visible = true; } this.gSkin = null; }
    if (!on) return;
    this.gSkin = [];
    const meshes = []; T.root.traverse(o => { if (o.isMesh && !o.userData.extra && !o.userData.decal && o.geometry.attributes.position.count > 6) meshes.push(o); });
    const mat = this.gSkinMat || (this.gSkinMat = new THREE.MeshLambertMaterial({ vertexColors: true }));
    for (const src of meshes) {
      if (!src.parent) continue;
      const geo = armorColored(src.geometry, T.M.plates);
      const o = new THREE.Mesh(geo, mat); o.position.copy(src.position); o.quaternion.copy(src.quaternion); o.scale.copy(src.scale);
      src.parent.add(o); src.visible = false; this.gSkin.push({ o, src });
    }
  }
  // move the garage camera's target across the screen (dx, dy in pixels)
  gPan(dx, dy) {
    const c = this.gCam, k = c.dist * 0.0016, rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw);
    c.pan.x -= rx * dx * k; c.pan.z -= rz * dx * k; c.pan.y += dy * k;
    c.pan.x = THREE.MathUtils.clamp(c.pan.x, -6, 6); c.pan.z = THREE.MathUtils.clamp(c.pan.z, -6, 6); c.pan.y = THREE.MathUtils.clamp(c.pan.y, -1.2, 3);
  }
  // the vehicle on show loads its weapons once (reload-demo.js): in the lobby the camera goes to the breech, in the garage it is turned there once
  playReload(lobby) {
    this.audio.resume(); this.audio.click(); if (lobby) this.garageScene(); const t = this.gTank; if (!demoKind(t)) { const e = $('demoNo'); e.classList.remove('hidden'); clearTimeout(this.demoNoT); this.demoNoT = setTimeout(() => e.classList.add('hidden'), 2600); return false; }
    if (!lobby && this.gCam && !this.wsOpen) { const v = this.demoView(t); this.gCam.yaw = v.yaw; this.gCam.pitch = v.pitch; this.gCam.dist = v.dist; Object.assign(this.gCam.pan, v.pan); } return startDemo(t);
  }
  demoView(t) { const g = t.M.gunPivot, z = (t.M.turretPivot.z + (t.M.turretPivot.z - g.z) * 0.3) * 0.92, k = demoKind(t), big = t.bl || t.st; return { yaw: k === 'pod' ? 0.95 : k === 'rails' ? 2.5 : big ? 1.9 : 2.55, pitch: big ? 0.25 : 0.36, dist: big ? 14 : k === 'rails' ? 10 : 6.6, pan: { x: 0, y: Math.min(1.6, g.y * 0.92 - 1.7), z: Math.max(-3.5, Math.min(3.5, z)) } }; }
  lobbyCam(dt) { const a = { yaw: this.menuT + 0.7, pitch: 0.17, dist: 12.4, pan: { x: 0, y: 0.2, z: 0 } }, t = this.gTank, on = t && t.demo && t.demo.f < 1; this.lobK = Math.min(1, Math.max(0, (this.lobK || 0) + (on ? dt : -dt) * 0.8)); if (on) this.lobV = this.demoView(t); const v = this.lobV, w = this.lobK ** 2 * (3 - 2 * this.lobK); if (!v || !w) return a; const m = (p, q) => p + (q - p) * w; return { yaw: a.yaw + Math.atan2(Math.sin(v.yaw - a.yaw), Math.cos(v.yaw - a.yaw)) * w, pitch: m(a.pitch, v.pitch), dist: m(a.dist, v.dist), pan: { x: 0, y: m(a.pan.y, v.pan.y), z: m(0, v.pan.z) } }; }
  // lobby: the main menu, the camera going slowly round the vehicle
  renderGarage(dt, lobby = false) {
    if (this.gTank) { stepAerials(this.gTank, Math.min(dt, 0.1)); if (!this.wsOpen) showPost(this.gTank, Math.min(dt, 0.1)); } const demo = this.gTank && demoStep(this.gTank, Math.min(dt, 0.1)); if (demo) this.gShade = 3;
    if (lobby) { this.garageScene(); if (this.gStale) { this.gStale = false; this.makeGTank(); this.gTank.applyCamo(CFG.camo); this.bushRebuild(); } this.menuT += dt * 0.08; }
    if (!lobby && this.gPicL && this.gPicL.length && !this.wsOpen && (this.gPicT -= dt) <= 0) { // (building a vehicle takes a phone long: only for a button that is on the screen, while no finger is, and not one right after another)
      const i = performance.now() - this.gBusy < 800 ? -1 : this.gPicL.findIndex(q => seenPic(q[1])); this.gPicT = 0.35; if (i >= 0) { const [v, e] = this.gPicL.splice(i, 1)[0]; try { this.pics.draw(v, e); } catch (x) { console.warn('picture of ' + v.id, x); } } }
    const q = this.lobCam = lobby ? this.lobbyCam(dt) : null, c = lobby ? q : this.gCam, cam = this.camera; this.gTank.turretYaw = (this.gTank.M.yaw0 || 0) + (this.gBushMode || this.wsOpen ? 0 : 1) * Math.sin(performance.now() / 3000) * Math.min(0.4, this.gTank.M.travLim || 9); this.gTank.steerAng = this.wsOpen && this.workshop.steerShow > performance.now() ? Math.sin((this.workshop.steerShow - performance.now()) / 7000 * Math.PI * 4) * 0.6 : 0; /* the steering just set is shown moving */ this.gTank.restGun(); demoLay(this.gTank); this.gTank.sync();
    const tx = c.pan.x, ty = 1.4 + c.pan.y, tz = c.pan.z;
    cam.position.set(tx + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, ty + 0.2 + Math.sin(c.pitch) * c.dist, tz + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
    this.lobCrew.update(this.gTank, dt, lobby);
    this.hangar.hold(cam.position, tx, ty, tz); cam.lookAt(tx, ty, tz); cam.fov = lobby ? 50 : 45;
    // the side panel covers the right of the screen: centre the picture in the part left free
    const cv = this.renderer.domElement, W = cv.clientWidth, H = cv.clientHeight, pn = lobby ? null : !$('wsPanel').classList.contains('hidden') ? $('wsPanel') : !$('garagePanel').classList.contains('hidden') ? $('garagePanel') : null;
    const pw = pn ? Math.min(W * 0.6, pn.getBoundingClientRect().width) : 0;
    if (pw > 0 && W > 0) cam.setViewOffset(W, H, pw / 2, 0, W, H); else if (cam.view && cam.view.enabled) cam.clearViewOffset();
    cam.updateProjectionMatrix();
    // the battle exposure (0.5) is set for the strong sun and sky; the garage studio lights need a normal one,
    // or every paint looks near black
    const ex = this.renderer.toneMappingExposure; this.renderer.toneMappingExposure = 1.45;
    // in the workshop the vehicle stands still: its shadow is drawn again only after a change (and now and then, should anything have come late)
    const sh = this.gSun.shadow, still = this.wsOpen && !lobby && !(this.workshop.steerShow > performance.now()); sh.autoUpdate = false; if (!still) { if ((this.gShadeT = (this.gShadeT || 0) + dt) > 0.06) { sh.needsUpdate = true; this.gShadeT = 0; } } /* (the turret sways slowly: its shadow need not be drawn for every picture) */ else if ( (this.gShade > 0 || (this.gShadeT = (this.gShadeT || 0) + dt) > 0.7)) { sh.needsUpdate = true; this.gShadeT = 0; if (this.gShade > 0) this.gShade--; }
    if (this.gTank.lateNumber && performance.now() > this.gTank.lateNumber) this.gTank.number();
    this.renderer.render(this.gScene, cam); this.renderer.toneMappingExposure = ex; if (this.gOld && this.gOld.length) this.freeOld();
  }
  // ---------------------------------------------------------------- main loop
  // one picture that fails must not stop the game for good (three.js asks for no further picture then): the next one is tried, and a
  // battle that keeps failing is given up instead of standing still
  tick(now) {
    if (this.opening && !this.running) this.opened();
    try { this.frame(now); this.bad = 0; } catch (e) {
      this.bad = (this.bad || 0) + 1; if (this.bad === 1) setTimeout(() => { throw e; }); // (still reported)
      if (this.bad > 40 && this.running) { this.bad = 0; this.failed(e); } }
  }
  failed(e) { console.warn('battle given up', e); this.opened(); try { this.endGame(); } catch (q) { console.warn(q); this.running = false; this.showScreen('scrMain'); } askConfirm('Pertempuran gagal dimuat. Silakan coba lagi.', 'OK', 'Tutup'); }
  // a battle begins behind the loading screen (opening.js); opened: it is complete, off goes the screen
  open() { if (!this.running) return; this.opening = new Opening(); this.drawOpening(); $('boot').classList.remove('hidden'); }
  drawOpening() { progress(Math.min(0.99, this.opening.f), 'Menyiapkan medan perang…'); }
  opened() {
    this.opening = null; $('boot').classList.add('hidden'); this.input.consume(); this.last = performance.now(); if (this.running && this.modeShown) this.modeShown();
  }
  frame(now) {
    const lim = CFG.gfx.fps; const el = (now - this.last) / 1000;
    if (lim && el < 1 / lim - 0.002) return;
    if (this.paused && this.running && !this.inGarage && !this.coop.active && el < 0.08) return; // nothing moves behind the pause menu: a dozen pictures a second save the battery
    this.last = now;
    const dt = Math.min(0.05, el); this.dtLast = dt;
    if (!this.running && !this.inGarage && this.tech && this.tech.open) return; // the tech tree covers the whole screen: nothing is drawn behind it
    if (this.tankLod) this.tankLod.gov.tick(el, this.running && !this.paused && !this.inGarage);
    this.fps = this.fps ? this.fps * 0.95 + (1 / Math.max(el, 1e-3)) * 0.05 : 60;
    this.audio.setHush(this.inGarage); // no crew talk while building, though the battle goes on behind the workshop
    const garageOnly = this.inGarage && !(this.wsInGame && this.running && !this.wsFreeze); // in-game workshop: the world keeps simulating
    if (garageOnly) { if (this.skyfx) { this.skyfx.vis = 0; this.skyfx.box.style.opacity = '0'; } this.renderGarage(dt); return; }
    if (!this.inGarage && !this.opening) this.handleInput(dt);
    const simDt = (this.paused || this.opening) && !this.coop.active ? 0 : dt; // a co-op session keeps running behind the pause menu
    if (simDt > 0) {
      if (this.cycle && this.running) { this.hour += simDt / 60 * 0.5; this.setTimeThrottled(); }
      this.frameN = (this.frameN || 0) + 1; const slow = simDt > 1 / 45; for (let i = 0; i < this.ais.length; i++) { const ai = this.ais[i]; if (slow && !((i + this.frameN) & 1) && ai.t && this.farOff(ai.t)) { ai.owed = (ai.owed || 0) + simDt; continue; } ai.update(simDt + (ai.owed || 0)); ai.owed = 0; }
      if (this.running) this.autoGun.update(simDt);
      // physics sub-steps
      const steps = Math.max(1, Math.ceil(simDt / (1 / 60))); const h = simDt / steps;
      if (steps > 1) for (const t of this.tanks) t.oneStep = this.farOff(t); // (a phone that draws 20 pictures a second would otherwise work everything out three times over for each)
      for (let s = 0; s < steps; s++) { for (const t of this.tanks) if (!t.puppet) { if (steps > 1 && t.oneStep) { if (!s) { this.midStep = false; t.update(simDt); } continue; } this.midStep = s < steps - 1; t.update(h); } this.midStep = s < steps - 1; this.tankCollisions(); }
      this.recovery.update(simDt);
      this.ballistics.update(simDt); if (this.ballistics.drones) stepFlak(this, simDt); this.smokes.update(simDt); if (this.running) this.support.update(simDt);
      this.world.update(simDt);
      if (this.trackMarks) this.trackMarks.update(this.tanks, simDt);
      this.coop.update(simDt);
      this.fx.update(simDt, this.camera.position); this.fx.updateTrails(simDt); this.parts.update(simDt); this.casings.update(simDt);
      if (this.running) { if (this.b10) this.b10.update(simDt); this.checkObjectives(simDt); this.battery.update(simDt); this.updateSpotting(simDt); this.updateLaying(simDt); if (this.respawnT > 0) { this.respawnT -= simDt; if (this.respawnT <= 0) this.respawnPlayer(); } }
      flexAerials(this.tanks, simDt, this.camera); if (!this.running && this.menuTank) { this.menuTank.input.throttle = 0; }
    }
    if (this.inGarage) { if (this.skyfx) { this.skyfx.vis = 0; this.skyfx.box.style.opacity = '0'; } this.renderGarage(dt); return; }
    if (!this.running && !this.player) { if (this.skyfx) { this.skyfx.vis = 0; this.skyfx.box.style.opacity = '0'; } this.renderGarage(dt, true); return; } // the main menu
    if (this.camera.view && this.camera.view.enabled) this.camera.clearViewOffset(); // the garage's off-centre view
    this.updateCamera(dt);
    if (this.skyfx) this.skyfx.update(dt, this.camera, !this.paused);
    this.cullView(); if (this.warm && this.running) this.warm.frame();
    // shadow camera follows the view
    const focus = this.b10 && this.b10.specT ? this.b10.specT.root.position : this.player && this.view === 'arty' ? this.artyT : this.player ? this.player.root.position : this.menuTank.root.position;
    snapSun(this.sun, focus, this.lightDir);
    if (this.weather === 'rain') { const c = this.camera.position; this.rain.visible = !this.world.mb || this.world.mb.roofAt(c.x, c.y, c.z) === Infinity; } // (no rain under a roof)
    if (this.rain.visible) this.updateRain(dt);
    this.water.position.x = 0;
    this.fx.setScale(this.renderer.domElement.height, this.camera.fov);
    this.updateEnv();
    try { this.updateAudio(dt); } catch (e) { if (!this.audioErr) { this.audioErr = true; console.warn('audio update', e); } } // sound must never stop the game
    if (this.test) this.test.update(this.paused ? 0 : dt);
    if (this.running) { this.hud.update(this.opening ? 0 : dt); this.updateSupply(this.paused || this.opening ? 0 : dt); this.scoreboard(); }
    if (this.grass) { const off = !!this.terrain.zone || this.view === 'arty'; /* (nor in the infrared picture from above) */ if (this.grass.group || this.grass.mesh) (this.grass.group || this.grass.mesh).visible = !off; if (!off) this.grass.update(dt, this.camera, this.vcull); } // no tufts on the test maps
    (this.tankLod || (this.tankLod = new TankLod(this))).begin(focus);
    const op = this.opening; if (op) op.hide(this.scene); try {
    this.updateLight(this.paused ? 0 : dt);
    if (this.contact) { this.contact.update(this.tanks); if ((this.contactT = (this.contactT || 0) - dt) < 0) { this.contactT = 2; this.contact.refreshVehicles && this.contact.cars && this.contact.refreshVehicles(); } }
    const drone = this.running && this.sightMode && this.sightMode.startsWith('dr'); if (this.post) this.post.drone = drone;
    if (!(this.post && this.post.render(dt, this.night))) this.renderer.render(this.scene, this.camera);
    if (drone) (this.droneLook || (this.droneLook = new DroneLook())).render(this.renderer, dt, this.night);
    if (this.running && this.hitCam) this.hitCam.render(this.renderer, this.paused ? 0 : dt);
    } finally { if (op) { op.show(); if (op.done) this.opened(); else this.drawOpening(); } }
    this.tankLod.end();
  }
  // the light effects' clock and weather, and the river's mirror image when the river is in view
  updateLight(dt) {
    LUX.uLTime.value = (LUX.uLTime.value + dt) % 3600; const wet = this.weather === 'rain' ? 1 : 0; LUX.uWet.value += (wet - LUX.uWet.value) * Math.min(1, dt * 0.25);
    LUX.uSunK.value = this.night ? 0 : Math.min(1, this.sun.intensity / 3); const L = this.post && this.post.light;
    if (L) { const el = Math.max(0, this.lightDir.y), w = this.weather; L.density = this.night ? 0.0006 : (w === 'fog' ? 0.011 : w === 'rain' ? 0.004 : w === 'overcast' ? 0.0018 : 0.0009) * (1 + 1.4 * Math.max(0, 1 - el / 0.5)); }
    const U = this.water.material.userData.u, c = this.camera, M = this.mirror; if (CFG.gfx.reflection < 2 || !this.terrain || this.terrain.zone || !this.vcull) { U.uPlanar.value = 0; return; }
    const v = this._mv || (this._mv = new THREE.Vector3()); let see = false; for (const [x, z] of riverPoints(c.position.x, c.position.z, 380)) if (this.vcull.sphere(v.set(x, WATER_Y, z), 24, 0)) { see = true; break; }
    if (see) { M.render(this.renderer, this.scene, c, CFG.gfx.lux >= 3 ? 540 : 360, [this.water, this.grass && this.grass.mesh, this.fx.smoke.pts, this.contact && this.contact.group, this.warm && this.warm.group]); U.tRefl.value = M.rt && M.rt.texture; U.uReflM.value.copy(M.matrix); }
    U.uPlanar.value = see && M.on ? 1 : 0;
  }
  // hide everything that is neither on screen nor throwing a shadow onto it (see cull.js); hidden objects
  // keep simulating and reappear the frame they come into view
  cullView() {
    const vc = this.vcull || (this.vcull = new ViewCull());
    vc.on = CFG.gfx.cull !== 0;
    vc.update(this.camera, this.night ? null : this.lightDir, this.sun.castShadow);
    if (this.view !== 'arty' && this.world.mb) vc.screen(this.world.mb.screens); // (the artillery's camera shows everything it looks at)
    this.world.px = this.renderer.domElement.height; this.world.cull(this.camera.position, vc, this.camera.fov);
    if (this.roadside) this.roadside.cull(this.camera.position, vc, CFG.gfx.view + 60);
    terrainLod(this.terrainMesh, this.camera.position, CFG.gfx.post > 1 ? 450 : 260);
    const c = this._cv || (this._cv = new THREE.Vector3());
    for (const t of this.tanks) {
      if (t.netHidden) continue; if (t === this.player) { t.root.matrixWorldAutoUpdate = true; if (t.unseen) { t.unseen = false; t.reseen = true; t.sync(); } if (!t.batched) t.makeBatch(t.model); continue; }
      c.copy(t.root.position); c.y += 1.5; const v = t.root.visible = vc.sphere(c, t.sp ? 11 : 6.5, 3.5);
      t.root.matrixWorldAutoUpdate = v; // (its frames are kept up to date by Tank.sync)
      if (v) { if (t.unseen) { t.unseen = false; t.reseen = true; t.sync(); } if (!t.batched) t.makeBatch(t.model); } else t.unseen = true; // back on screen: wheels and tracks take their places at once
      if (t.flyingTurret) vc.object(t.flyingTurret.obj, 3);
    }
    if (this.parts) for (const p of this.parts.list) vc.object(p.obj);
  }
  setTimeThrottled() { if (!this._tt || Math.abs(this._tt - this.hour) > 0.05) { this._tt = this.hour; this.setTime(this.hour); } }
  updateRain(dt) {
    const pos = this.rain.geometry.attributes.position, a = pos.array, c = this.camera.position;
    this.rain.position.set(Math.round(c.x / 10) * 10, Math.round(c.y / 10) * 10 - 20, Math.round(c.z / 10) * 10);
    for (let i = 0; i < this.rain.userData.n; i++) {
      a[i * 6 + 1] -= 28 * dt; a[i * 6 + 4] -= 28 * dt;
      if (a[i * 6 + 1] < 0) { a[i * 6 + 1] += 40; a[i * 6 + 4] += 40; }
    }
    pos.needsUpdate = true;
  }
  // a vehicle nobody looks at closely: off the screen, or more than 70 m away as seen through the sight in use
  farOff(t) { if (t.isPlayer || t.puppet || t === this.player || !this.running) return false; if (t.unseen && !t.root.visible) return true; const c = this.camera; return c.position.distanceTo(t.pos) * (c.fov ? c.fov / 60 : 1) > 70; }
  tankCollisions() { collideTanks(this.tanks, this.audio); }
  // two tanks met at speed (collideTanks): a took da, b took db; sh = a's share of the closing speed. Team mates only
  // get a bump. In co-op each machine works out the damage of the tanks it runs and tells the other one
  onRam(a, b, at, da, db, sh) {
    if (a.team === b.team && !this.sandboxNet) return;
    for (const [t, by, d, mine] of [[a, b, da, sh >= 0.5], [b, a, db, sh < 0.5]]) {
      if (!t.puppet) this.ramTake(t, by, at, d, mine);
      else if (sh === 0.5 || !mine) { if (this.coop.active && !this.ramSoon(t, by)) this.coop.sendRam(t, by, at, d); if (by === this.player && d > 8) this.hud.hit('Tabrakan', '#ffb347'); }
    }
  }
  ramSoon(t, by) { // the same pair again at once (contact lasts several steps; both machines may see it)
    const M = t._ram || (t._ram = new Map()), k = by ? by.id : -1, now = performance.now(); if (now - (M.get(k) || -9e9) < 900) return true; M.set(k, now); return false;
  }
  ramTake(t, by, at, dmg, attacker) {
    if (t.puppet) { if (this.coop.host && t.remote && !(this.sandboxNet ? false : by && by.team === t.team) && !this.ramSoon(t, by)) this.coop.sendRam(t, by, at, dmg); return; }
    if (by && by.team === t.team && !this.sandboxNet) return;
    if (!t.alive || this.ramSoon(t, by)) return;
    const rep = { target: t, type: 'RAM', zone: 'Tabrakan', result: 'Tabrakan', modules: [] }, was = t.lastHitBy;
    if (by) t.lastHitBy = by; t.ramHit(at, dmg, rep); if (t.alive && !rep.modules.length) t.lastHitBy = was;
    if (by === this.player && !attacker) this.hud.hit('Tabrakan' + (rep.modules.length ? ' · ' + rep.modules.slice(0, 2).join(', ') + (rep.modules.length > 2 ? ' +' + (rep.modules.length - 2) : '') : ''), '#ffb347');
    if (t === this.player && rep.modules.length) this.playerHit(rep, attacker ? null : by);
  }
  // ---- the base: ammunition is filled up by itself while the player's tank stands (or crawls) there
  basePoint() {
    if (['training', 'test', 'range'].includes(this.mode) || !this.running) return null; // (ammunition never runs out there)
    const pv = this.mode === 'pvp' || (this.mode === 'coopc' && this.coop.pvp); if (!pv) return this.home || null;
    const ar = !!(this.player && this.player.M.howitzer), k = 'b' + ar; // an artillery lorry's base is its own, far behind
    return (this.homes = this.homes || {})[k] || (this.homes[k] = this.basePlace(this.mode === 'pvp' ? 0 : this.coop.myTeam, 2, ar));
  }
  updateSupply(dt) {
    const P = this.player, B = this.base = this.basePoint(), dep = P && P.alive ? this.battery.depotOf(P) : null; let s = null; // (dep: a support vehicle beside it is as good as the base)
    if (P && P.alive && P.M.smokeL && P.smkN < SMK_SALVOS && (['training', 'test', 'range'].includes(this.mode) || B && Math.abs(P.v) < 2.5 && (dep || Math.hypot(P.pos.x - B.x, P.pos.z - B.z) < BASE_R))) { if ((this.smkT = (this.smkT || 0) + dt) > 10) { this.smkT = 0; P.smkN++; } } else this.smkT = 0; // smoke grenades: a salvo every 10 s at the base
    if (B && P && P.alive && !this.ended) {
      const d = this.baseDist = dep ? 0 : Math.hypot(P.pos.x - B.x, P.pos.z - B.z), short = P.ammoShort(), full = AMMO_ORDER.reduce((a, k) => a + P.fullLoad[k], 0) + (P.ln ? P.M.addRk.n : 0) + (P.post ? KAM_N : 0) + (P.g2 ? P.g2.full.APFSDS + P.g2.full.HE : 0) + (P.xg || []).reduce((a, s) => a + s.G.ap + s.G.he + 1, 0);
      // three refills in a round: one starts by itself once a good part is missing, and lasts until full or until the tank leaves
      const U = P.M.rap && !full ? P.M.rap.use : 0, part = n => U ? P.mgAmmo / 2400 : 1 - n / full; const lim = !this.sandboxMode, used = P.refills || 0, need = short >= full * 0.15 || P.mgAmmo < 1200; if (d >= BASE_R) P.refilling = false;
      if (lim && d < BASE_R && !P.refilling && (short > 0 || P.mgAmmo < 2400) && (used >= REFILLS || !need)) { this.supOn = false; s = used >= REFILLS ? { t: `Jatah isi ulang habis (${used}/${REFILLS})`, f: part(short), low: true } : null; }
      else if (d < BASE_R && (short > 0 || P.mgAmmo < 2400)) {
        if (Math.abs(P.v) > 2.5) s = { t: 'BASE · pelankan untuk isi amunisi', f: part(short) };
        else {
          if (lim && !P.refilling) { P.refilling = true; P.refills = used + 1; if (P.refills === REFILLS) this.msg('Isi ulang terakhir untuk kendaraan ini', 3); }
          if (!this.supOn) { this.supOn = true; if (short > 0) this.msg(dep ? 'Di samping kendaraan pendukung: amunisi diisi ulang' : 'Di base: amunisi diisi ulang', 2.5); }
          this.supT = (this.supT || 0) - dt; if (this.supT <= 0) { this.supT = P.M.rocket ? 19 / P.M.rocket : P.M.howitzer ? 1.2 : Math.min(0.5, 25 / full); if (P.resupply()) this.audio.sfx('thump', null, { vol: 0.25, rate: 1.3, own: true }); }
          const n = P.ammoShort(); if (!n && P.mgAmmo >= 2400) P.refilling = false; s = { t: `ISI ULANG AMUNISI ${U ? P.mgAmmo / U | 0 : full - n}/${U ? 2400 / U : full}` + (lim ? ` · ke-${P.refills} dari ${REFILLS}` : ''), f: part(n), on: true };
          if (!n && this.supOn && short > 0) { this.msg('Amunisi penuh', 2.5); this.crewVoice('restock', 300); }
        }
      } else { this.supOn = false; if (d >= BASE_R && full > 0 && short >= full * 0.85) s = { t: lim && used >= REFILLS ? `Jatah isi ulang habis (${used}/${REFILLS})` : short >= full ? `Amunisi habis · kembali ke base ${Math.round(d / 10) * 10} m` : `Amunisi menipis · base ${Math.round(d / 10) * 10} m`, f: 1 - short / full, low: true }; }
    }
    const el = $('supply'); el.classList.toggle('hidden', !s); if (!s) return;
    el.classList.toggle('on', !!s.on); el.classList.toggle('low', !!s.low); if (el.firstElementChild.textContent !== s.t && this.supTxt !== s.t) el.firstElementChild.textContent = this.supTxt = s.t; el.lastElementChild.firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, s.f)).toFixed(3)})`;
  }
  updateSpotting(dt) {
    this.cmdClock = (this.cmdClock || 0) + dt; // game time for the commander's calls (pauses with the game)
    this.spotT = (this.spotT || 0) - dt; if (this.spotT > 0) return; this.spotT = 0.5; this.updateStress(0.5);
    const P = this.player; if (!P) return;
    const eye = P.sightWorld();
    // the commander in his open hatch looks all round, from higher up: more of the enemy on the map. What only he saw goes with him
    const out = cmdOut(P), high = out ? eye.clone().setY(Math.max(eye.y, (P.lid ? P.lid.getWorldPosition(new THREE.Vector3()).y : P.pos.y + P.M.crewAt.commander.y0) + 0.7)) : null;
    const los = { g: this }, now = this.cmdClock; // (line of sight test without needing an AI: a co-op client has none)
    for (const t of this.tanks) {
      if (t.team === P.team) continue;
      const d = t.pos.distanceTo(P.pos);
      const usual = d < NEAR0 || this.support.sees(t) || this.battery.sees(t) || (this.artm && this.artm.sees(t)) || (this.view === 'arty' && Math.hypot(t.pos.x - this.artyT.x, t.pos.z - this.artyT.z) < this.artyH * 0.6) || (d < FAR0 && AI.prototype.hasLOS.call(los, eye, t.root.position.clone().setY(t.y + 1.6)));
      const more = !usual && out && d < CMD_FAR && AI.prototype.hasLOS.call(los, high, t.root.position.clone().setY(t.y + 2.2));
      if (usual) t._cmdOnly = false; else if (more && !this.spotted.has(t)) t._cmdOnly = true;
      if (usual || more) {
        if (t._seenT && now - t._seenT > 25 && this.spotted.has(t)) t._back = true; // in sight again after a while: report it again
        t._seenT = now;
        if (!this.spotted.has(t) && t.alive && P.alive) { t._repT = now; // "Tank, two o'clock!": bearing from the hull's nose
        const a = Math.atan2(t.pos.x - P.pos.x, t.pos.z - P.pos.z) - P.yaw, rel = ((-a / (Math.PI / 6)) % 12 + 12) % 12;
        // US crew fire command, once per sighting: "Tank! Two o'clock!" -> "Gunner! Sabot! Tank!" (the round in the
        // breech) -> gunner "Identified!", each line after the previous one
        const call = d < 120 ? 'enemy' : 'clk' + (Math.round(rel) % 12);
        const am = P.loaded || P.selAmmo, ap = am === 'APFSDS' && P.M.design && P.M.design.stats.keName === 'AP';
        const fc = am === 'SMOKE' || !am ? null : 'fc_' + (ap ? 'AP' : am);
        if (!fc || d < 120) this.crewVoice(call);
        else if (this.crewSays('commander') && d >= 120) { const R = [200, 400, 600, 800, 1000, 1500, 2000], rr = R.reduce((p, q) => Math.abs(q - d) < Math.abs(p - d) ? q : p); this.audio.voiceSeq([call, 'rng_' + rr]); } // "Tank! Two o'clock!" - "Eight hundred!": the fire command comes once the aim is on it
        else this.crewVoice(call);
        if (P.modules.radio && Math.random() < 0.12) this.crewVoice('radio', 4200);
      } this.spotted.add(t); }
      else if (out && d < CMD_NEAR) { if (!this.spotted.has(t)) { t._cmdOnly = true; this.spotted.add(t); } }
      if (!usual && !more && d > (out ? CMD_FAR : FAR0) || t._cmdOnly && !out) this.spotted.delete(t);
    }
  }
  // the commander's other calls: (1) an enemy has had us in its sights for 3 s while we sit still -> "Driver, back
  // up! They've spotted us!" + the driver's "Roger, backing up!" (every 20 s at most); (2) position reports: an
  // enemy back in sight after > 8 s out of it, or the nearest visible enemy the gun is not on, every ~12 s:
  // "Tank! Eight o'clock!" + "Eight hundred!" (bearing from the hull's nose, range rounded)
  commanderCalls(P, L) {
    const now = this.cmdClock || 0;
    const seen = this.ais.some(a => a.t.alive && !a.passive && a.target === P && a.los && a.t.pos.distanceTo(P.pos) < 2300); // (a target that never fires does not count)
    L.seenT = seen ? (L.seenT || 0) + 0.3 : 0; L.relT = (L.relT || 0) - 0.3;
    if (L.seenT > 5 && Math.abs(P.v) < 1.5 && L.relT <= 0 && P.engineOn) {
      L.relT = 60; L.seenT = 0; this.audio.voiceSeq(this.crewSays('driver') ? ['relocate', 'drv_move'] : ['relocate']); return;
    }
    if ((L.repT = (L.repT || 0) - 0.3) > 0) return;
    const ty = P.yaw + P.turretYaw; let pick = null, pd = 1e9;
    for (const t of this.spotted) {
      if (!t.alive || t.team === P.team || !t._seenT || now - t._seenT > 1.2) continue; // in sight right now
      const d = t.pos.distanceTo(P.pos), b = Math.atan2(t.pos.x - P.pos.x, t.pos.z - P.pos.z);
      const onGun = Math.abs(wrap(b - ty)) < 0.61;
      const due = t._back; // only an enemy back in sight after a long while (no periodic reports: too chatty)
      if (due && d < pd) { pd = d; pick = t; }
    }
    if (!pick) return;
    pick._back = false; pick._repT = now; L.repT = 20;
    const a = Math.atan2(pick.pos.x - P.pos.x, pick.pos.z - P.pos.z) - P.yaw, rel = ((-a / (Math.PI / 6)) % 12 + 12) % 12;
    const R = [200, 400, 600, 800, 1000, 1500, 2000], r = R.reduce((p, q) => Math.abs(q - pd) < Math.abs(p - pd) ? q : p);
    this.audio.voiceSeq([pd < 120 ? 'enemy' : 'clk' + (Math.round(rel) % 12), 'rng_' + r]);
  }
  // the commander lays the gunner onto the visible enemy nearest the gun's line: "Left!", "Right!", "Higher!",
  // "Lower!" while the bore is off it (by the target's bearing and the elevation the range needs), "On target!" once
  // it is laid. Only while the player is actually aiming at something (the gun within 35° of a visible enemy)
  updateLaying(dt) {
    const L = this.lay || (this.lay = { t: 0, tgt: null, on: false, los: false, losT: 0 });
    L.t -= dt; if (L.t > 0) return; L.t = this.player && coveredBy(this.player, 'commander') ? 0.75 : 0.3; // (a man standing in for the commander is slower to call)
    const P = this.player; if (CFG.cmdDir === 0 || !P || !P.alive || !this.crewSays('commander')) return;
    this.commanderCalls(P, L);
    if (!this.crewSays('gunner')) return;
    if (this.fireNow(P, L)) return;
    // "voice auto-aim": the commander talks the player onto the enemy that is on the screen nearest the crosshair
    // (where the player is aiming: the camera's heading in both views), left / right / higher / lower, short calls
    // while the aim closes in, then the fire command once it is on. An enemy behind the gun gets a warning instead.
    const cam = this.camera, ty = P.yaw + P.turretYaw; cam.updateMatrixWorld();
    const eye = cam.getWorldPosition(new THREE.Vector3()), cd = cam.getWorldDirection(new THREE.Vector3()), cy = Math.atan2(cd.x, cd.z), cp = Math.asin(THREE.MathUtils.clamp(cd.y, -1, 1)), v3 = new THREE.Vector3();
    // the commander keeps track of every enemy the crew has seen (where it is now, while it was in sight in the
    // last 12 s). Target: the one on the screen nearest the crosshair; if none is on the screen (or in realistic
    // mode, where the map shows no enemies) the known one nearest the gun's line, a threat aiming at us first
    let best = null, bs = 1e9, rear = null, rd = 1e9, onScr = false; const now = this.cmdClock || 0;
    for (const t of this.spotted) {
      if (!t.alive || t.team === P.team || now - (t._seenT || -99) > 12) continue;
      const d = t.pos.distanceTo(P.pos); if (d > FAR - 500 || d < 25) continue;
      const eg = wrap(Math.atan2(t.pos.x - P.pos.x, t.pos.z - P.pos.z) - ty);
      if (Math.abs(eg) > 1.92) { if (d < rd) { rd = d; rear = { t, ey: eg }; } continue; } // > 110 deg off the gun: behind us
      v3.copy(t.root.position); v3.y += 1.2; v3.project(cam);
      const scr = v3.z <= 1 && Math.abs(v3.x) <= 1 && Math.abs(v3.y) <= 1;
      const threat = this.ais.some(a => a.t === t && a.target === P && a.los) ? 0.6 : 1;
      const ec = Math.abs(wrap(Math.atan2(t.pos.x - eye.x, t.pos.z - eye.z) - cy)) * (scr ? 0.2 : 1) * threat;
      if (ec < bs) { bs = ec; best = t; onScr = scr; }
    }
    if (this.look || this.view === 'arty') return; // (the gun stays laid, the camera only looks round: nothing to talk him onto)
    if (!best && rear && d1500(rear.t, P)) {
      if ((L.rearT = (L.rearT || 0) - 0.3) <= 0) { L.rearT = 1.2; L.rearLos = AI.prototype.hasLOS.call({ g: this }, P.sightWorld(), rear.t.root.position.clone().setY(rear.t.y + 1.6)) || rd < 120; }
      L.backT = (L.backT || 0) - 0.3;
      if (L.rearLos && L.backT <= 0) { L.backT = 20; this.audio.voiceSeq(['dir_back', rear.ey > 0 ? 'dir_l' : 'dir_r']); }
    }
    if (!best) { L.tgt = null; return; }
    if (best !== L.tgt) { L.tgt = best; L.on = false; L.onSaid = L.fcSaid = false; L.losT = 0; L.offT = 0; L.callT = 0; L.lastDir = null; L.coarseT = 0; }
    if ((L.losT -= 0.3) <= 0) { L.losT = 1; L.los = AI.prototype.hasLOS.call({ g: this }, P.sightWorld(), best.root.position.clone().setY(best.y + 1.6)); }
    // where the crosshair has to go: the target's bearing and elevation from the camera (the sight adds the
    // superelevation itself), against the target's own size at that range
    const to = best.root.position.clone(); to.y += 1.25;
    const hd = Math.hypot(to.x - eye.x, to.z - eye.z), ey = wrap(Math.atan2(to.x - eye.x, to.z - eye.z) - cy);
    const ep = Math.atan2(to.y - eye.y, hd) - cp;
    L.callT = (L.callT || 0) - 0.3; L.coarseT = (L.coarseT || 0) - 0.3;
    // far off (> 20 degrees, or not on the screen): bearing and range first - "Tank! Two o'clock!" "Eight hundred!"
    if (Math.abs(ey) > 0.35 || !onScr) {
      L.on = L.onSaid = false;
      if (L.coarseT <= 0) { L.coarseT = 7; L.callT = 2.5;
        const d = best.pos.distanceTo(P.pos), a = Math.atan2(best.pos.x - P.pos.x, best.pos.z - P.pos.z) - P.yaw, rel = ((-a / (Math.PI / 6)) % 12 + 12) % 12;
        const R = [200, 400, 600, 800, 1000, 1500, 2000], rr = R.reduce((p, q) => Math.abs(q - d) < Math.abs(p - d) ? q : p);
        this.audio.voiceSeq(['clk' + (Math.round(rel) % 12), 'rng_' + rr]); L.lastDir = ey > 0 ? 'l' : 'r'; }
      else if (L.callT <= 0) { L.callT = 2.5; this.crewVoice(ey > 0 ? 'dir_l' : 'dir_r'); L.lastDir = ey > 0 ? 'l' : 'r'; }
      return;
    }
    if (!L.los) return;
    const tolY = Math.max(0.002, 1.5 / hd), tolP = Math.max(0.0015, 0.8 / hd); // the target's half size
    const offY = Math.abs(ey) > tolY * 1.8, offP = Math.abs(ep) > tolP * 1.8;
    L.offT = offY || offP ? (L.offT || 0) + 0.3 : 0;
    const swing = L.prevE !== undefined ? (L.prevE - Math.hypot(ey, ep)) / 0.3 : 0; L.prevE = Math.hypot(ey, ep);
    if ((offY || offP) && L.offT > 0.6 && L.callT <= 0 && swing < 0.15) {
      // the call scales with the error: "Left!" when far, "A little left!" when close, "Stop! You're past him!"
      // when the aim has just swung through the target
      L.on = false; L.callT = 2.2;
      const yawErr = offY && Math.abs(ey) / tolY >= Math.abs(ep) / tolP, dir = yawErr ? (ey > 0 ? 'l' : 'r') : (ep > 0 ? 'u' : 'd'), k = yawErr ? Math.abs(ey) / tolY : Math.abs(ep) / tolP;
      const past = L.lastDir && L.lastDir !== dir && ((L.lastDir === 'l' && dir === 'r') || (L.lastDir === 'r' && dir === 'l') || (L.lastDir === 'u' && dir === 'd') || (L.lastDir === 'd' && dir === 'u'));
      this.crewVoice(past && k < 8 ? 'dir_st' : 'dir_' + dir + (k < 6 ? '2' : ''));
      L.lastDir = dir;
    } else if (!L.fcSaid && !P.loaded && P.loading && Math.abs(ey) < tolY && Math.abs(ep) < tolP) {
      // on target with the gun still being loaded: the fire command for the round that is coming ("Gunner, sabot, tank!" - "Identified!"), or "On!"; loaded: fireNow
      L.on = L.fcSaid = true; L.lastDir = null;
      const am = P.loaded || P.selAmmo, ap = am === 'APFSDS' && P.M.design && P.M.design.stats.keName === 'AP';
      const fc = am && am !== 'SMOKE' ? 'fc_' + (ap ? 'AP' : am) : null;
      if (fc && this.crewSays('gunner') && !(this.drillT && performance.now() - this.drillT < 25000)) { this.drillT = performance.now(); this.audio.voiceSeq([fc, 'ident']); }
      else this.crewVoice('dir_on');
    }
  }
  // "Fire now!": the bore itself lies on an enemy the crew sees and the round is in. Once for every round; again after a while if he
  // still has him and has not fired. Holds for the sight, the outside camera, a gun left laid on its point, and artillery on its target
  fireNow(P, L) {
    L.nowT = (L.nowT || 0) - 0.3; const now = this.cmdClock || 0, ready = !P.M.noGun && P.loaded && P.loaded !== 'SMOKE' && P.canFire(); if (!ready) { L.nowT = 0; L.on2 = 0; return false; }
    const T = this.view === 'arty' ? this.artyT : this.look ? this.look.T : null, far = P.M.howitzer && P.indirect && T; if (far && P.artyWait() !== null) { L.on2 = 0; return false; }
    const b = P.muzzleWorld(), g = P.gunDirWorld(), gy = Math.atan2(g.x, g.z), gp = Math.asin(THREE.MathUtils.clamp(g.y, -1, 1)); let hit = null;
    for (const t of this.spotted) {
      if (!t.alive || t.team === P.team || now - (t._seenT || -99) > 12) continue; const x = t.pos.x, z = t.pos.z, y = t.root.position.y + 1.25;
      if (far) { if (Math.hypot(T.x - x, T.z - z) < 9) { hit = t; break; } continue; }
      const d = Math.hypot(x - b.x, z - b.z); if (d > FAR - 500 || d < 6) continue; const el = Math.atan2(y - b.y, d) + this.ballistics.superelevation(P.loaded, Math.min(FAR, d), P.vMul(P.loaded));
      if (Math.abs(wrap(Math.atan2(x - b.x, z - b.z) - gy)) < 1.6 / d && Math.abs(el - gp) < Math.max(0.0012, 1.05 / d)) { hit = t; break; }
    }
    if (hit && !far) { if (hit !== L.nowTgt || (L.nowLosT = (L.nowLosT || 0) - 0.3) <= 0) { L.nowLosT = 1; L.nowLos = AI.prototype.hasLOS.call({ g: this }, P.sightWorld(), hit.root.position.clone().setY(hit.y + 1.6)); } if (!L.nowLos) { L.nowTgt = hit; hit = null; } }
    if (!hit) { L.on2 = 0; return false; } if (hit !== L.nowTgt) { L.nowTgt = hit; L.nowT = 0; } L.on = true; L.lastDir = null;
    if ((L.on2 = (L.on2 || 0) + 1) < 2 || L.nowT > 0) return true; // (held on him for a moment, not just swept over)
    if (this.audio.voice('now') === false) return true; L.nowT = 10; return true;
  }
  // here: at the same place; from: the tank it replaces in a mission, whose damage and spent supplies carry over
  // (rebuilding is no free repair)
  // base: at the base also in the modes without teams
  respawnPlayer(here, from = null, base = false) {
    if (this.light) { const say = fitLight(this); if (say) setTimeout(() => this.running && this.msg(say, 3.5), 400); }
    const P = this.player; let x = P.pos.x + (here ? 0 : 20), z = P.pos.z + (here ? 0 : 20), yaw = P.yaw;
    if (this.mode === 'pvp' || (this.mode === 'coopc' && this.coop.pvp)) { const b = this.teamBase(this.mode === 'pvp' ? 0 : this.coop.myTeam, this.b10 ? 0 : Math.floor(Math.random() * 6), this.artyChosen()); x = b.x; z = b.z; yaw = b.yaw; }
    else if (base && this.home) { const H = this.home; yaw = H.yaw; for (let k = 0; k < 24; k++) { const a = k * 2.4, r = 3.2 * Math.sqrt(k); x = H.x + Math.cos(a) * r * 2; z = H.z + Math.sin(a) * r * 2; if (!this.tanks.some(t => t !== P && !t.netHidden && Math.hypot(t.pos.x - x, t.pos.z - z) < 9)) break; } }
    P.dispose(); this.tanks.splice(this.tanks.indexOf(P), 1); const bought = this.extra;
    const np = this.spawnTank({ team: 0, x, z, yaw, player: true, camo: CFG.camo, paint: CFG.paint, model: this.playerModel(this.mode), upg: CFG.upg, load: CFG.load, rack: CFG.rack, kinds: CFG.kinds, extra: this.takeExtra(), name: CFG.profile.name });
    if (from) { this.extra = bought;
      for (const [id, m] of Object.entries(np.modules)) { const o = from.modules[id]; if (o) m.hp = m.max * Math.max(0, o.hp / (o.max || 100)); }
      for (const k of AMMO_ORDER) { np.ammo[k] = Math.min(np.ammo[k], from.ammo[k]); np.hullAmmo[k] = Math.min(np.hullAmmo[k], from.hullAmmo[k]); }
      if (np.g2 && from.g2) for (const k of ['APFSDS', 'HE']) np.g2.ammo[k] = Math.min(np.g2.ammo[k], from.g2.ammo[k]);
      if (np.xg && from.xg) np.xg.forEach((s, i) => { const o = from.xg[i]; for (const k of ['APFSDS', 'HE']) s.ammo[k] = Math.min(s.ammo[k], o ? o.ammo[k] : 0); }); else if (np.xg) for (const s of np.xg) s.ammo = { APFSDS: 0, HE: 0 }; // (rebuilding is no free supply)
      if (np.ln && from.ln) { np.ln.n = Math.min(np.ln.n, from.ln.n); np.ln.res = Math.min(np.ln.res, from.ln.res); }
      if (np.M.rocket && from.M.rocket) { np.rails = from.rails; np.loaded = np.loading = null; np.reloadT = 0; np.startReload(); }
      if (from.parked && !from.loaded && !np.M.rocket && np.loaded) { np.loaded = null; np.startReload(); }
      np.refills = from.refills || 0; for (const k of KEEP) if (k !== 'selAmmo' || !np.M.mgun && !np.M.mis && !from.M.mis && from[k] !== 'MG') np[k] = from[k]; np.hits = from.hits; np.lastHitBy = from.lastHitBy; np.engineOn = from.engineOn; if (np.lid && from.lid) { np.cmdIn = from.cmdIn; np.cmdF = from.cmdF; }
      if (from.fire && np.ignite) np.ignite(from.fire.src);
      if (!from.parked && !base) { np.turretYaw = from.turretYaw; np.aimYaw = from.aimYaw; }
    }
    for (const a of this.ais) if (a.target === P) a.target = np;
    for (const id of ['eng' + P.id, 'trk' + P.id]) this.audio.stopLoop(id);
    np.manual = CFG.gearMode === 'manual'; this.player = np; if (this.b10 && !this.b10.client) this.b10.bind('me', np); this.view = 'third'; this.stress = 0; this.crewVoice('ready', 800); this.audio.setInterior(false); this.msg('Tank baru siap', 2);
    if (this.coop.client) this.coop.send(0, { t: 'respawn', x: np.pos.x, z: np.pos.z, yaw: np.yaw, model: np.modelId || CFG.tankModel, bp: np.netBp || null });
  }
}

const KEEP = ['mgAmmo', 'extinguishers', 'repairKits', 'medkits', 'halonSpare', 'mgBelts', 'smkN', 'selAmmo', 'podRes', 'kamN']; // supplies a vehicle keeps when it is rebuilt or parked
// bush camouflage is placed per tank model (the surfaces differ)
const rkTiers2 = bp => { const g = GUNS[bp.tur.type === 'open' ? bp.gun.id : bp.add.rk]; return g && g.rocket ? rkTiers(g, bp) : 0; };
export const REFILLS = 3; // times a vehicle can fill up its ammunition in a round (not limited where nothing is at stake)
const BASE_R = 50; // metres round the base where ammunition is filled up
const d1500 = (t, P) => t.pos.distanceTo(P.pos) < 1500; // a threat behind us close enough to matter
function bushesFor(m) { return m === 'b' ? CFG.bushesB : m === 'c' ? (CFG.bushesC || (CFG.bushesC = [])) : CFG.bushes; }
// ---- armour colouring for the garage x-ray (geometry is in model coordinates, same frame as PLATES)
const ARMOR_STOPS = [[0, [0.16, 0.4, 1]], [60, [0.1, 0.8, 0.95]], [150, [0.25, 0.85, 0.3]], [300, [1, 0.88, 0.2]], [500, [1, 0.5, 0.12]], [800, [0.95, 0.12, 0.1]]];
function armorRamp(t) {
  for (let i = 1; i < ARMOR_STOPS.length; i++) { const [t1, c1] = ARMOR_STOPS[i], [t0, c0] = ARMOR_STOPS[i - 1]; if (t <= t1) { const u = (t - t0) / (t1 - t0); return c0.map((v, k) => v + (c1[k] - v) * u); } }
  return ARMOR_STOPS[ARMOR_STOPS.length - 1][1];
}
const armorCache = new WeakMap();
function armorColored(src, PLATES) {
  if (armorCache.has(src)) return armorCache.get(src);
  const g = src.index ? src.toNonIndexed() : src.clone(), p = g.attributes.position, n = p.count / 3, col = new Float32Array(p.count * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3(), ctr = new THREE.Vector3();
  const vol = pl => (pl.max[0] - pl.min[0]) * (pl.max[1] - pl.min[1]) * (pl.max[2] - pl.min[2]);
  const TRI = new THREE.Triangle(), cp = new THREE.Vector3(), triOf = (pl, k) => { const P = pl.tris.P, o = k * 9; TRI.a.set(P[o], P[o + 1], P[o + 2]); TRI.b.set(P[o + 3], P[o + 4], P[o + 5]); TRI.c.set(P[o + 6], P[o + 7], P[o + 8]); return TRI; };
  const nearTri = (pl, v) => { let bd = Infinity, bk = 0; for (let k = 0, m = pl.tris.N.length / 3; k < m; k++) { triOf(pl, k).closestPointToPoint(v, cp); const d = cp.distanceTo(v); if (d < bd) { bd = d; bk = k; } } return [bd, bk]; };
  const dist = (pl, v) => pl.tris ? nearTri(pl, v)[0] : pl.planes ? Math.max(0, ...pl.planes.map(q => q.n[0] * v.x + q.n[1] * v.y + q.n[2] * v.z - q.d)) : Math.hypot(Math.max(pl.min[0] - v.x, 0, v.x - pl.max[0]), Math.max(pl.min[1] - v.y, 0, v.y - pl.max[1]), Math.max(pl.min[2] - v.z, 0, v.z - pl.max[2]));
  for (let t = 0; t < n; t++) {
    a.fromBufferAttribute(p, t * 3); b.fromBufferAttribute(p, t * 3 + 1); c.fromBufferAttribute(p, t * 3 + 2);
    ctr.copy(a).add(b).add(c).divideScalar(3); nn.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    // the most specific plate containing the triangle (cheek before turret, glacis before hull), else the nearest close one
    let best = null, bv = Infinity, bd = 0.45;
    for (const pl of PLATES) { const d = dist(pl, ctr); if (d < 0.1) { const v = vol(pl); if (v < bv) { bv = v; best = pl; } } }
    if (!best) for (const pl of PLATES) { const d = dist(pl, ctr); if (d < bd) { bd = d; best = pl; } }
    let rgb;
    if (!best) rgb = [0.35, 0.37, 0.35];
    else if (best.type === 'ext') rgb = [0.6, 0.65, 0.61];
    else if (best.tris) rgb = armorRamp(best.t['p' + nearTri(best, ctr)[1]] * (best.ceMul && best.era ? 1 : 1));
    else if (best.planes) { let q0 = best.planes[0], m = -Infinity; for (const q of best.planes) { const e = q.n[0] * ctr.x + q.n[1] * ctr.y + q.n[2] * ctr.z - q.d; if (e > m) { m = e; q0 = q; } } rgb = armorRamp(q0.t); } // workshop plate: the nearest plate's thickness
    else {
      const ax = Math.abs(nn.x), ay = Math.abs(nn.y), az = Math.abs(nn.z);
      const face = ax >= ay && ax >= az ? 's' : ay >= az ? (nn.y > 0 ? 'u' : 'd') : (nn.z > 0 ? 'f' : 'b');
      rgb = armorRamp(best.t[face]);
    }
    for (let k = 0; k < 3; k++) col.set(rgb, (t * 3 + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  armorCache.set(src, g); return g;
}

const game = new Game();
window.__game = game;
// sound must not keep playing when the app is in the background (Android home button / app switch / screen off)
document.addEventListener('visibilitychange', () => game.setBackground(document.hidden));
addEventListener('pagehide', () => game.setBackground(true));
window.__bg = bg => game.setBackground(!!bg); // called by the Android wrapper on onPause / onResume
game.boot().catch(e => { console.error(e); window.__introStop && window.__introStop(); spin.remove(); bootMsg.textContent = 'Gagal memuat: ' + (e && e.message ? e.message : e); bootMsg.style.color = '#ff6a3d'; });
