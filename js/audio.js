// 3D audio: user-supplied SFX (engine, turret, cannon, machine gun), recorded CC0 one-shots
// (armour hits, ricochets, explosions, debris, reload) and a synthesised track/ambience layer. Sound travels at 343 m/s.
import { SLOW } from './relief.js';
import * as THREE from 'three';
import { S } from './config.js';
import { soundOf, filesOf, mixOf, gainOf } from './enginesnd.js';

// engine & tracks: real recordings of a Leopard 2A4 (Freesound, JoniHeinonen, CC-BY 3.0, see README):
// idle and running engine crossfaded by RPM, crawler rattle for the tracks
const FILES = { engine: 'assets/audio/engine_idle.ogg', engineHi: 'assets/audio/engine_run.ogg', trackRec: 'assets/audio/track_rattle.ogg', motor: 'assets/audio/turret_hyd.ogg', motorStop: 'assets/audio/turret_stop.ogg', cannon: 'assets/audio/cannon_shot.ogg', mg: 'assets/audio/mg_shot.ogg', drone: 'assets/audio/drone_fly.ogg' };
// recorded CC0 one-shots (assets/audio/sfx, see README credits): group -> variation count
const SFX = { hit_heavy: 5, hit_clang: 5, thump: 3, boom_low: 2, ric: 5, expl: 5, rock: 5, pebble: 6, wood: 4, splash: 3, metal_fall: 4, gear: 2, dmg: 4, kill: 2, kill_low: 0, cook: 3,
  breech_open: 0, breech_lever: 0, shell_slide: 0, shell_seat: 0, breech_close: 0,
  rocket: 2 };
// crew voice lines (assets/audio/crew): Chatterbox (MIT) with each crew member's Kokoro-82M voice as the reference,
// short barked orders, then a tank-cabin intercom chain (see tools/build_crew_voice_firm.py).
// kind -> variation count; VROLE: who says it (C commander, G gunner, L loader, D driver, R radio operator):
// a dead crew member says nothing
const fin = (x, d = 0) => Number.isFinite(x) ? x : d; // never hand a NaN to an AudioParam (it throws)
export const VOICE = {'now': 2, 'relocate': 3, 'drv_move': 2, 'rng_200': 1, 'rng_400': 1, 'rng_600': 1, 'rng_800': 1, 'rng_1000': 1, 'rng_1500': 1, 'rng_2000': 1, 'dir_back': 3, 'dir_l2': 2, 'dir_r2': 2, 'dir_u2': 2, 'dir_d2': 2, 'dir_st': 2, 'dir_l': 3, 'dir_r': 3, 'dir_u': 2, 'dir_d': 2, 'dir_on': 3, 'ack': 4, 'ammo': 1, 'back': 1, 'barrel': 1, 'blowoff': 1, 'bounce': 3, 'breech': 1, 'clk0': 2, 'clk1': 2, 'clk10': 2, 'clk11': 2, 'clk2': 2, 'clk3': 2, 'clk4': 2, 'clk5': 2, 'clk6': 2, 'clk7': 2, 'clk8': 2, 'clk9': 2, 'd_commander': 1, 'd_driver': 1, 'd_gunner': 1, 'd_loader': 1, 'd_radio': 1, 'enemy': 3, 'engine': 2, 'engineX': 1, 'fc_AP': 1, 'fc_APFSDS': 2, 'fc_HE': 2, 'fc_HEAT': 2, 'fire': 3, 'fireon': 2, 'fireout': 1, 'fuel': 1, 'hit': 2, 'ident': 3, 'kill': 3, 'loading': 2, 'low': 1, 'med': 1, 'nopen': 3, 'optics': 1, 'out': 1, 'radio': 2, 'ready': 2, 'repair': 1, 'repaired': 1, 'restock': 1, 'ric': 2, 'sel_AP': 1, 'sel_APFSDS': 2, 'sel_HE': 1, 'sel_HEAT': 2, 'sel_SMOKE': 1, 'target': 3, 'thit': 3, 'tdrive': 1, 'trackL': 1, 'trackR': 1, 'trans': 1, 'up': 3, 'upA': 2, 'wheel': 1};
export const VROLE = {'now': 'C', 'relocate': 'C', 'drv_move': 'D', 'rng_200': 'C', 'rng_400': 'C', 'rng_600': 'C', 'rng_800': 'C', 'rng_1000': 'C', 'rng_1500': 'C', 'rng_2000': 'C', 'dir_back': 'C', 'dir_l2': 'C', 'dir_r2': 'C', 'dir_u2': 'C', 'dir_d2': 'C', 'dir_st': 'C', 'dir_l': 'C', 'dir_r': 'C', 'dir_u': 'C', 'dir_d': 'C', 'dir_on': 'C', 'ack': 'C', 'ammo': 'L', 'back': 'C', 'barrel': 'G', 'blowoff': 'L', 'bounce': 'D', 'breech': 'L', 'clk0': 'C', 'clk1': 'C', 'clk10': 'C', 'clk11': 'C', 'clk2': 'C', 'clk3': 'C', 'clk4': 'C', 'clk5': 'C', 'clk6': 'C', 'clk7': 'C', 'clk8': 'C', 'clk9': 'C', 'd_commander': 'G', 'd_driver': 'C', 'd_gunner': 'C', 'd_loader': 'C', 'd_radio': 'C', 'enemy': 'C', 'engine': 'D', 'engineX': 'D', 'fc_AP': 'C', 'fc_APFSDS': 'C', 'fc_HE': 'C', 'fc_HEAT': 'C', 'fire': 'G', 'fireon': 'C', 'fireout': 'D', 'fuel': 'D', 'hit': 'D', 'ident': 'G', 'kill': 'C', 'loading': 'L', 'low': 'L', 'med': 'C', 'nopen': 'C', 'optics': 'G', 'out': 'L', 'radio': 'R', 'ready': 'C', 'repair': 'D', 'repaired': 'D', 'restock': 'L', 'ric': 'C', 'sel_AP': 'L', 'sel_APFSDS': 'L', 'sel_HE': 'L', 'sel_HEAT': 'L', 'sel_SMOKE': 'L', 'target': 'C', 'thit': 'C', 'tdrive': 'G', 'trackL': 'D', 'trackR': 'D', 'trans': 'D', 'up': 'L', 'upA': 'G', 'wheel': 'D'};
// the same lines in three moods: c calm, t tense, p panic (assets <mood>_<kind>_<n>.ogg, tools/build_crew_voice_firm.py).
// audio.mood is set by the game from what is going on (Game.updateStress); a kind without the mood uses its shouted line
export const MOODS = {
  c: { now: 2, bounce: 1, clk0: 1, clk10: 1, clk11: 1, clk1: 1, clk2: 1, clk3: 1, clk4: 1, clk5: 1, clk6: 1, clk7: 1, clk8: 1, clk9: 1, dir_d2: 1, dir_d: 1, dir_l2: 1, dir_l: 1, dir_on: 1, dir_r2: 1, dir_r: 1, dir_st: 1, dir_u2: 1, dir_u: 1, drv_move: 1, enemy: 1, fire: 2, hit: 1, ident: 1, kill: 1, loading: 1, nopen: 1, ready: 1, relocate: 1, ric: 1, rng_1000: 1, rng_1500: 1, rng_2000: 1, rng_200: 1, rng_400: 1, rng_600: 1, rng_800: 1, thit: 2, up: 2 },
  t: { now: 2, bounce: 1, clk0: 1, clk10: 1, clk11: 1, clk1: 1, clk2: 1, clk3: 1, clk4: 1, clk5: 1, clk6: 1, clk7: 1, clk8: 1, clk9: 1, dir_on: 1, drv_move: 1, enemy: 1, fire: 2, hit: 1, kill: 1, nopen: 1, relocate: 1, ric: 1, thit: 2, up: 2 },
  p: { now: 2, bounce: 2, clk0: 1, clk10: 1, clk11: 1, clk1: 1, clk2: 1, clk3: 1, clk4: 1, clk5: 1, clk6: 1, clk7: 1, clk8: 1, clk9: 1, dir_on: 1, drv_move: 1, enemy: 2, fire: 2, hit: 3, kill: 2, nopen: 1, relocate: 1, ric: 1, thit: 2, up: 2 },
};
const VPRI = {'now': 3, 'relocate': 4, 'drv_move': 4, 'rng_200': 3, 'rng_400': 3, 'rng_600': 3, 'rng_800': 3, 'rng_1000': 3, 'rng_1500': 3, 'rng_2000': 3, 'dir_back': 4, 'dir_l2': 1, 'dir_r2': 1, 'dir_u2': 1, 'dir_d2': 1, 'dir_st': 2, 'dir_l': 1, 'dir_r': 1, 'dir_u': 1, 'dir_d': 1, 'dir_on': 1, 'ack': 1, 'ammo': 5, 'back': 2, 'barrel': 4, 'blowoff': 5, 'bounce': 4, 'breech': 4, 'clk0': 3, 'clk1': 3, 'clk10': 3, 'clk11': 3, 'clk2': 3, 'clk3': 3, 'clk4': 3, 'clk5': 3, 'clk6': 3, 'clk7': 3, 'clk8': 3, 'clk9': 3, 'd_commander': 5, 'd_driver': 5, 'd_gunner': 5, 'd_loader': 5, 'd_radio': 5, 'enemy': 3, 'engine': 4, 'engineX': 5, 'fc_AP': 3, 'fc_APFSDS': 3, 'fc_HE': 3, 'fc_HEAT': 3, 'fire': 2, 'fireon': 5, 'fireout': 3, 'fuel': 4, 'hit': 5, 'ident': 2, 'kill': 6, 'loading': 1, 'low': 3, 'med': 2, 'nopen': 3, 'optics': 4, 'out': 4, 'radio': 1, 'ready': 2, 'repair': 2, 'repaired': 3, 'restock': 1, 'ric': 3, 'sel_AP': 2, 'sel_APFSDS': 2, 'sel_HE': 2, 'sel_HEAT': 2, 'sel_SMOKE': 2, 'target': 3, 'thit': 5, 'tdrive': 4, 'trackL': 4, 'trackR': 4, 'trans': 4, 'up': 2, 'upA': 2, 'wheel': 4};
const VGAP = {'now': 4, 'relocate': 60, 'drv_move': 60, 'dir_back': 20, 'dir_l2': 2, 'dir_r2': 2, 'dir_u2': 2, 'dir_d2': 2, 'dir_st': 4, 'dir_l': 2.2, 'dir_r': 2.2, 'dir_u': 2.2, 'dir_d': 2.2, 'dir_on': 8, 'enemy': 12,
  'fc_APFSDS': 20, 'fc_HEAT': 20, 'fc_HE': 20, 'fc_AP': 20, 'ident': 20, 'bounce': 6, 'hit': 5, 'ric': 6, 'nopen': 6, 'target': 5, 'thit': 2.5, 'loading': 20,
  'fire': 2, 'up': 10, 'upA': 10, 'ack': 3, 'low': 60, 'radio': 60, 'restock': 30, 'fireout': 8, 'repaired': 8}; // seconds before the same kind again (default 2)
// chatter: lines nobody asked for and nothing urgent (sightings, fire drill, laying, reports, results). They are
// dropped, not queued, while the intercom is busy or was used in the last few seconds, so the crew talks when
// something happens instead of all the time. Warnings (hit, fire, KO...) and answers to the player always speak.
const CHATTER = k => /^(clk|rng_|dir_|fc_)/.test(k) || ['enemy', 'ident', 'radio', 'loading', 'restock', 'target', 'nopen', 'ric', 'up', 'upA', 'low', 'fireout', 'repaired', 'relocate', 'drv_move'].includes(k);
const QUIET = 3.5; // seconds before the same kind again (default 2)
for (const [k, n] of Object.entries(VOICE)) if (!(MOODS.c[k] && MOODS.t[k] && MOODS.p[k])) for (let i = 1; i <= n; i++) FILES['v_' + k + '_' + i] = `assets/audio/crew/${k}_${i}.ogg`; // (never heard when all moods exist: not loaded, saves memory)
for (const m of 'ctp') for (const [k, n] of Object.entries(MOODS[m])) for (let i = 1; i <= n; i++) FILES['v_' + m + '_' + k + '_' + i] = `assets/audio/crew/${m}_${k}_${i}.ogg`;
for (const [k, n] of Object.entries(SFX)) { if (!n) FILES[k] = `assets/audio/sfx/${k}.ogg`; else for (let i = 1; i <= n; i++) FILES[k + '_' + i] = `assets/audio/sfx/${k}_${i}.ogg`; }
const rnd = (a, b) => a + Math.random() * (b - a);
// background music (OpenGameArt, credits in README): a playlist per screen, shuffled, the next track starting
// when one ends. Cinematic war music, all loudness-normalised to -16 LUFS and streamed, not decoded up front.
// Menu: "Tropic Strike" and "You Were My Brother" (live orchestra, Matthew Pablo, CC-BY 3.0).
// Battle: "Dream Raid" (Matthew Pablo, CC-BY 3.0), "Howitzer" (joeBaxterWebb, CC-BY 4.0), "Conflict" (CC-BY 4.0),
// "Enemy spotted" and "It's Our Battle" (CC-BY 3.0), these three by Alexandr Zhelanov.
const BGM = {
  menu: ['strike', 'brother'].map(n => ({ url: `assets/audio/bgm_${n}.ogg`, level: 0.62 })),
  battle: [['raid', 0.42], ['howitzer', 0.34], ['conflict', 0.41], ['spotted', 0.4], ['ourbattle', 0.41]].map(([n, level]) => ({ url: `assets/audio/bgm_${n}.ogg`, level })),
};

export class Audio {
  constructor() { this.ctx = null; this.buf = {}; this.ready = false; this.interior = false; this.loops = new Map(); }
  async init(onProgress) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // a larger output buffer than the default "interactive" one: on a phone a busy battle left holes in the sound
    // (crew voices stuttered); 90 ms is not noticed in a game with sound travelling at 343 m/s
    try { this.ctx = new AC({ latencyHint: 0.09 }); } catch (e) { this.ctx = new AC(); }
    this.live = 0; // one-shot sounds playing now (see room)
    const c = this.ctx;
    // output limiter: effects and music sum here, so many sounds at once (or loud music + a cannon) never clip,
    // which on phones is heard as crackle / distortion
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -4; this.out.knee.value = 2; this.out.ratio.value = 20; this.out.attack.value = 0.002; this.out.release.value = 0.2; this.out.connect(c.destination);
    this.master = c.createGain(); this.master.gain.value = S.mute ? 0 : S.vol; this.master.connect(this.out);
    this.musicGain = c.createGain(); this.musicGain.gain.value = S.music; this.musicDuck = c.createGain(); this.musicGain.connect(this.musicDuck); this.musicDuck.connect(this.out);
    // external world bus goes through a low-pass that closes when the camera is inside the tank
    this.world = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000;
    // battle sounds (world + own tank) share a duck stage: it dips while a crew member speaks so the line is heard
    this.duck = c.createGain(); this.duck.connect(this.master);
    this.world.connect(this.lp); this.lp.connect(this.duck);
    this.own = c.createGain(); this.ownLp = c.createBiquadFilter(); this.ownLp.type = 'lowpass'; this.ownLp.frequency.value = 20000; this.own.connect(this.ownLp); this.ownLp.connect(this.duck);
    // the player's own gun goes past the duck stage: a crew member speaking never turns the shot down. The soft clipper gives
    // it body (a longer, denser bang at the same peak), which is what a phone's small speaker can still make loud
    this.gun = c.createGain(); this.gunLp = c.createBiquadFilter(); this.gunLp.type = 'lowpass'; this.gunLp.frequency.value = 20000;
    { const sh = c.createWaveShaper(), k = new Float32Array(1024); for (let i = 0; i < 1024; i++) k[i] = Math.tanh((i / 511.5 - 1) * 2.4) * 0.86; sh.curve = k; const pre = c.createGain(); pre.gain.value = 0.5; // (the shaper's input range is +-1)
      this.gun.connect(pre); pre.connect(sh); sh.connect(this.gunLp); this.gunLp.connect(this.master); }
    // crew intercom chain: cut the rumble below the voice, lift speech presence (2.5-3.5 kHz) and compress so
    // quiet syllables stay audible over the engine
    const vhp = c.createBiquadFilter(); vhp.type = 'highpass'; vhp.frequency.value = 220;
    const vpk = c.createBiquadFilter(); vpk.type = 'peaking'; vpk.frequency.value = 2900; vpk.Q.value = 0.9; vpk.gain.value = 6;
    const vcp = c.createDynamicsCompressor(); vcp.threshold.value = -26; vcp.ratio.value = 5; vcp.attack.value = 0.003; vcp.release.value = 0.15; vcp.knee.value = 8;
    this.voiceBus = c.createGain(); this.voiceBus.gain.value = 1.9;
    vhp.connect(vpk); vpk.connect(vcp); vcp.connect(this.voiceBus); this.voiceBus.connect(this.master);
    // military radio set (made here, the recordings stay clean): 400-2800 Hz band, hard compression and clipping,
    // a nasal lift at 1.7 kHz; carrier hiss under each line and a squelch burst when the key is released
    const bq = (type, f, q, gn) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; if (gn) b.gain.value = gn; return b; };
    const r1 = bq('highpass', 420, 0.8), r2 = bq('lowpass', 2700, 0.8), rc = c.createDynamicsCompressor(); rc.threshold.value = -28; rc.ratio.value = 10; rc.attack.value = 0.002; rc.release.value = 0.06; rc.knee.value = 2;
    const rpre = c.createGain(); rpre.gain.value = 2.4; const ws = c.createWaveShaper(), cv = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.max(-0.55, Math.min(0.55, x * 1.1)) / 0.55 * 0.8; } ws.curve = cv; ws.oversample = '2x';
    const r3 = bq('peaking', 1700, 1.2, 5), r4 = bq('highpass', 380, 0.7), r5 = bq('lowpass', 2900, 0.7), rout = c.createGain(); rout.gain.value = 0.31; // as loud as the clean intercom
    r1.connect(r2); r2.connect(rc); rc.connect(rpre); rpre.connect(ws); ws.connect(r3); r3.connect(r4); r4.connect(r5); r5.connect(rout); rout.connect(this.voiceBus);
    this.radioIn = r1; this.cleanIn = vhp; this.radioFx = bq('bandpass', 1800, 0.5); this.radioFx.connect(this.voiceBus);
    this.setRadio(S.radio !== 0);
    // simple reverb for interior rumble
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 6, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // wind: 8 s of brown noise (soft rumble, not static) with slow gusts, made to loop without a seam: the extra
    // tail is crossfaded (equal power) into the head, and the gust curve's periods divide the loop length
    { const sr = c.sampleRate, N = sr * 8, F = Math.round(sr * 0.5), a = new Float32Array(N + F); let b = 0;
      for (let i = 0; i < N + F; i++) { b = b * 0.996 + (Math.random() * 2 - 1) * 0.09; a[i] = b; }
      this.windBuf = c.createBuffer(1, N, sr); const w = this.windBuf.getChannelData(0); let pk = 0;
      for (let i = 0; i < N; i++) { let v = a[i]; if (i < F) { const u = i / F; v = a[i] * Math.sqrt(u) + a[N + i] * Math.sqrt(1 - u); }
        const t = i / N * Math.PI * 2, gust = 0.62 + 0.25 * Math.sin(t + 0.7) + 0.13 * Math.sin(3 * t + 2.1);
        w[i] = v * gust; pk = Math.max(pk, Math.abs(w[i])); }
      for (let i = 0; i < N; i++) w[i] *= 0.9 / pk; }
    let n = 0; const keys = Object.keys(FILES);
    await Promise.all(keys.map(async k => {
      try {
        const r = await fetch(FILES[k]); if (!r.ok) throw new Error('missing ' + FILES[k]); const ab = await r.arrayBuffer();
        this.buf[k] = await new Promise((res, rej) => c.decodeAudioData(ab, res, rej));
      } catch (e) { console.warn('audio', k, e); }
      onProgress && onProgress(++n / keys.length);
    }));
    // procedural track synth; the mp3 loop stays as fallback where AudioWorklet is missing
    try { if (c.audioWorklet) { await c.audioWorklet.addModule(new URL('./tracksynth.worklet.js', import.meta.url)); this.synth = true; } } catch (e) { console.warn('track synth unavailable', e); }
    this.ready = true;
  }
  resume() {
    if (this.bg) return;
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    if (this.bgmWant) this.bgmApply();
    if (this.resumeEls) { for (const e of this.resumeEls) e.play().catch(() => {}); this.resumeEls = null; }
  }
  // app sent to the background (home button, other app, screen off): every sound stops. Back in front, sound
  // returns through resume(): at once in the menus, on unpause in a battle (the game pauses itself)
  setBackground(bg) {
    if (bg === !!this.bg) return; this.bg = bg;
    const els = [...Object.values(this.bgmTracks || {}).map(T => T.el), this.musicEl].filter(Boolean);
    if (bg) { this.resumeEls = (this.resumeEls || []).concat(els.filter(e => !e.paused)); for (const e of els) e.pause(); if (this.ctx) this.ctx.suspend().catch(() => {}); }
  }
  // ---------- background music: crossfades between the menu and battle tracks; off when the user plays their own file
  bgm(kind) {
    // coming back to a screen whose music had stopped (e.g. a new battle): start the next track of its playlist
    const T = this.bgmTracks && this.bgmTracks[kind];
    if (kind && kind !== this.bgmWant && T && T.el.paused && !this.bg) this.bgmNext(kind);
    this.bgmWant = kind || null; this.bgmApply();
  }
  bgmApply() {
    if (this.bg) return; // in the background: picked up again by resume()
    if (!this.ctx) return;
    const want = S.bgm && !this.userMusic ? this.bgmWant : null, t = this.ctx.currentTime;
    this.bgmTracks = this.bgmTracks || {};
    for (const [k, list] of Object.entries(BGM)) {
      let T = this.bgmTracks[k];
      if (k === want && !T) {
        const el = new window.Audio(); el.loop = false; el.preload = 'auto';
        const g = this.ctx.createGain(); g.gain.value = 0;
        try { this.ctx.createMediaElementSource(el).connect(g); g.connect(this.musicGain); } catch (e) { console.warn('bgm', e); continue; }
        T = this.bgmTracks[k] = { el, g, i: -1, order: [] };
        // a track that ends (or fails to load) hands over to the next one of the shuffled playlist
        const next = () => { this.bgmNext(k); if (this.bgmWant === k && S.bgm && !this.userMusic && !this.bg) T.el.play().catch(() => {}); };
        el.addEventListener('ended', next); el.addEventListener('error', () => { if (T.order.length > 1 && !T.err) { T.err = true; setTimeout(() => { T.err = false; next(); }, 500); } });
        this.bgmNext(k);
      }
      if (!T) continue;
      if (k === want) { T.g.gain.setTargetAtTime(list[T.i].level, t, 0.6); if (T.el.paused) T.el.play().catch(() => {}); clearTimeout(T.stopT); }
      else { T.g.gain.setTargetAtTime(0, t, 0.5); clearTimeout(T.stopT); T.stopT = setTimeout(() => { if (this.bgmWant !== k || !S.bgm || this.userMusic) T.el.pause(); }, 3000); }
    }
  }
  // next track of a screen's playlist: shuffled, never the same one twice in a row
  bgmNext(k) {
    const T = this.bgmTracks[k], list = BGM[k];
    if (!T.order.length) { const o = list.map((_, i) => i).sort(() => Math.random() - 0.5); if (o[0] === T.i && o.length > 1) o.push(o.shift()); T.order = o; }
    T.i = T.order.shift(); T.el.src = list[T.i].url;
    if (this.ctx) T.g.gain.setTargetAtTime(this.bgmWant === k && S.bgm && !this.userMusic ? list[T.i].level : 0, this.ctx.currentTime, 0.3);
  }
  setVolumes() { if (!this.ctx) return; this.master.gain.value = S.mute ? 0 : S.vol; this.musicGain.gain.value = S.mute ? 0 : S.music; }
  setInterior(on) {
    if (!this.ctx || this.interior === on) return; this.interior = on;
    const t = this.ctx.currentTime;
    this.lp.frequency.setTargetAtTime(on ? 700 : 20000, t, 0.08);
    this.ownLp.frequency.setTargetAtTime(on ? 1800 : 20000, t, 0.08); this.gunLp.frequency.setTargetAtTime(on ? 2400 : 20000, t, 0.08);
  }
  setListener(cam) {
    if (!this.ctx) return; const L = this.ctx.listener; const p = cam.position;
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    // Set directly, about 30 times a second and only when the camera moved: a ramp running on the listener makes every
    // sound in the world work out its direction and distance per sample
    const w = performance.now(), Q = this.lq || (this.lq = { t: 0, p: new THREE.Vector3(1e9, 0, 0), f: new THREE.Vector3() }); if (w - Q.t < 30) return;
    if (Q.p.distanceToSquared(p) < 0.0025 && Q.f.distanceToSquared(f) < 1e-5) return; Q.t = w; Q.p.copy(p); Q.f.copy(f);
    if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z; }
    else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
    this.listenerPos = p.clone();
  }
  panner(pos, ref = 15, roll = 1) {
    const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 3000;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
    return p;
  }
  delayFor(pos) { return this.listenerPos ? this.listenerPos.distanceTo(pos) / 343 : 0; }
  // ---------- one-shots ----------
  // is there room for another sound? In a 20-tank battle dozens overlap; the ones nobody would hear (far away or
  // drowned by nearer ones) are left out so the sound thread keeps up. Crew voices do not go through here.
  room(pos, vol, ref, own) {
    if (own || !pos || !this.listenerPos) return this.live < 60;
    const d = this.listenerPos.distanceTo(pos), loud = vol * ref / (ref + Math.max(0, d - ref));
    return loud > (this.live < 14 ? 0.015 : this.live < 24 ? 0.06 : this.live < 36 ? 0.2 : 0.6);
  }
  count(s) { this.live++; s.onended = () => { this.live--; }; }
  play(name, pos, { vol = 1, rate = 1, ref = 15, own = false, delay = true, from = 0, bus = this.own } = {}) {
    if (!this.ready || !this.buf[name] || !this.room(pos, vol, ref, own)) return;
    const c = this.ctx, s = c.createBufferSource(); this.count(s); s.buffer = this.buf[name]; s.playbackRate.value = rate;
    const g = c.createGain(); g.gain.value = vol; s.connect(g);
    if (pos && !own) { const p = this.panner(pos, ref); g.connect(p); p.connect(this.world); } else g.connect(own ? bus : this.world);
    s.start(c.currentTime + (delay && pos && !own ? this.delayFor(pos) : 0), from);
    return s;
  }
  noise(pos, { dur = 1, f0 = 800, f1 = 100, q = 0.7, vol = 1, attack = 0.005, type = 'lowpass', own = false, ref = 20, bus = this.own } = {}) {
    if (!this.ctx || !this.room(pos, vol, ref, own)) return; const c = this.ctx, t = c.currentTime + (pos && !own ? this.delayFor(pos) : 0);
    const s = c.createBufferSource(); this.count(s); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g);
    if (pos && !own) { const p = this.panner(pos, ref); g.connect(p); p.connect(this.world); } else g.connect(own ? bus : this.world);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  tone(pos, { freqs = [440], dur = 0.5, vol = 0.3, type = 'sine', sweep = 1, own = false, ref = 15 } = {}) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + (pos && !own ? this.delayFor(pos) : 0);
    const out = c.createGain(); out.gain.setValueAtTime(vol, t); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (pos && !own) { const p = this.panner(pos, ref); out.connect(p); p.connect(this.world); } else out.connect(own ? this.own : this.world);
    for (const fq of freqs) { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(fq, t); o.frequency.exponentialRampToValueAtTime(fq * sweep, t + dur); o.connect(out); o.start(t); o.stop(t + dur + 0.05); }
  }
  // ---------- game sounds ----------
  // big: a 155 mm howitzer: deeper, louder and longer than the tank's gun, with a heavy blast rolling after the crack
  cannon(pos, own, big = false) {
    const bus = this.gun;
    if (big) {
      const o = { own, bus, ref: 95 };
      this.play('cannon', pos, { ...o, vol: own ? 4.5 : 2.2, rate: 0.8 });
      this.sfx('expl', pos, { ...o, vol: own ? 3.2 : 1.3, rate: 0.68 }); this.sfx('boom_low', pos, { ...o, vol: own ? 1.3 : 1.6, rate: 0.75 });
      this.noise(pos, { ...o, dur: 1.2, f0: 2600, f1: 220, vol: own ? 3.2 : 1.2 });
      if (own) this.noise(null, { ...o, dur: 2.2, f0: 260, f1: 30, vol: 1.0 });
      return;
    }
    this.play('cannon', pos, { vol: own ? 1.7 : 1.6, ref: 60, own, bus });
    this.noise(pos, { dur: 0.6, f0: 3000, f1: 60, vol: own ? 1.0 : 0.8, own, ref: 60, bus });
    if (own) this.noise(null, { dur: 1.4, f0: 220, f1: 30, vol: 0.9, own: true, bus }); // recoil rumble in hull
  }
  // a rocket leaving its rail: a recorded launch (CC0) with a howl that slides down as it flies away
  // s: size of the rocket (1 = M-13): small ones hiss higher and softer, big ones roar deeper
  rocket(pos, own, s = 1) {
    const r = Math.pow(s, -0.35), v = Math.min(1.25, Math.pow(s, 0.45));
    this.sfx('rocket', pos, { vol: (own ? 0.75 : 1.5) * v, rate: r, ref: 55, own });
    this.noise(pos, { dur: 1.3 * (s < 1 ? 0.7 : 1), f0: 1500 * r, f1: 420 * r, q: 9, type: 'bandpass', vol: (own ? 0.5 : 0.9) * v, own, ref: 55, attack: 0.05 });
    if (own) this.noise(null, { dur: 0.7, f0: 260, f1: 40, vol: 0.45 * v, own: true });
  }
  // one recorded M240 shot (0.38 s with its short echo) per round: the sound stops as soon as the gun stops firing
  mg(pos, own) { this.play('mg', pos, { vol: (own ? 0.45 : 0.7) * (0.9 + Math.random() * 0.2), rate: 0.94 + Math.random() * 0.12, ref: 25, own }); }
  // a 30 mm automatic cannon: the same shot deeper, with a thump under it
  autoCannon(pos, own) { this.play('mg', pos, { vol: (own ? 0.8 : 1.25) * (0.92 + Math.random() * 0.16), rate: 0.56 + Math.random() * 0.05, ref: 45, own }); this.noise(pos, { dur: 0.16, f0: 420, f1: 70, vol: own ? 0.4 : 0.7, own, ref: 45 }); }
  // random variation of a recorded group; returns false when nothing is loaded (synth fallback)
  sfx(group, pos, o = {}) {
    const n = SFX[group]; let name = group;
    if (n) { const last = this['_l' + group]; let i; do i = 1 + Math.floor(Math.random() * n); while (n > 1 && i === last); this['_l' + group] = i; name = group + '_' + i; }
    if (!this.ready || !this.buf[name]) return false;
    const r = o.rate || 1; this.play(name, pos, { ...o, rate: r * rnd(0.94, 1.06) }); return true;
  }
  explosion(pos, size = 1) {
    const big = size >= 1.5, ref = 30 * Math.max(0.6, size);
    if (this.sfx('expl', pos, { vol: Math.min(2, 0.9 + size * 0.45), rate: big ? 0.72 : size < 0.7 ? 1.08 : 0.9, ref })) {
      this.sfx('boom_low', pos, { vol: Math.min(2, 0.7 + size * 0.5), rate: big ? 0.8 : 1, ref: ref * 1.4 });
      if (size >= 0.8) this.sfx('pebble', pos, { vol: 0.35, ref: 15, delay: true }); // debris rain
      return;
    }
    this.noise(pos, { dur: 1.6 * size, f0: 1800, f1: 40, vol: 1.2, ref: 30 * size });
    this.noise(pos, { dur: 3.2 * size, f0: 300, f1: 25, vol: 0.9, ref: 40 * size, attack: 0.02 });
  }
  // a tank destroyed. Ammunition explosion (cook-off / catastrophic): real recorded big blast with debris rain
  // (CC0, craigsmith / qubodup) over a deep low boom (SamsterBirdies), steel parts clattering down, then a few
  // secondary detonations as the remaining rounds go up over the next seconds. Knocked out without an ammo
  // explosion: a muffled internal blast and one or two later pops from the fire inside.
  tankDeath(pos, cook) {
    if (!this.ready || !this.buf.kill_1) { this.explosion(pos, cook ? 2.5 : 1); return; }
    const later = (ms, f) => setTimeout(() => { if (!this.bg) f(); }, ms);
    if (cook) {
      this.sfx('kill', pos, { vol: 2, rate: rnd(0.85, 0.95), ref: 70 });
      this.play('kill_low', pos, { vol: 1.8, rate: rnd(0.8, 0.9), ref: 90 });
      later(250, () => this.sfx('metal_fall', pos, { vol: 0.9, rate: rnd(0.5, 0.65), ref: 25 }));
      later(900, () => this.sfx('metal_fall', pos, { vol: 0.7, rate: rnd(0.55, 0.7), ref: 22 }));
      later(1300, () => this.sfx('pebble', pos, { vol: 0.5, ref: 18 }));
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) later(1800 + i * 1400 + Math.random() * 1600, () => this.sfx('cook', pos, { vol: rnd(0.7, 1.1), rate: rnd(0.85, 1.05), ref: 45 }));
    } else {
      this.sfx('cook', pos, { vol: 1.1, rate: 0.8, ref: 40 });
      this.sfx('boom_low', pos, { vol: 1.1, rate: 0.75, ref: 40 });
      later(3000 + Math.random() * 4000, () => this.sfx('cook', pos, { vol: 0.6, rate: rnd(0.9, 1.1), ref: 35 }));
    }
  }
  // shell striking armour: heavy dull steel collision pitched down for a thick plate, a ringing
  // clang layer and a low body thump; a penetration adds a muffled internal blast
  impact(pos, pen, k = 1) {
    if (this.sfx('hit_heavy', pos, { vol: 1.3 * k, rate: rnd(0.62, 0.78), ref: 30 })) {
      this.sfx('hit_clang', pos, { vol: pen ? 0.45 : 0.8, rate: rnd(0.55, 0.7), ref: 25 });
      this.sfx('thump', pos, { vol: 1.1, rate: 0.8, ref: 35 });
      if (pen) this.sfx('boom_low', pos, { vol: 0.9, rate: 1.2, ref: 30 });
      return;
    }
    this.tone(pos, { freqs: [180, 377, 611, 1240], dur: pen ? 0.5 : 1.0, vol: 0.4, type: 'triangle', sweep: 0.92, ref: 25 });
    this.noise(pos, { dur: 0.35, f0: 6000, f1: 400, vol: 0.8, type: 'bandpass', q: 0.6, ref: 25 });
  }
  // light clank for loose parts / tank-to-tank bumps
  clank(pos, vol = 0.7) { if (!this.sfx('metal_fall', pos, { vol, rate: rnd(0.6, 0.8), ref: 18 })) this.impact(pos, false); }
  // shell burying itself in soil
  ground(pos) { if (!this.sfx('thump', pos, { vol: 1, rate: 0.7, ref: 25 })) this.noise(pos, { dur: 0.6, f0: 900, f1: 80, vol: 0.7 }); else this.sfx('pebble', pos, { vol: 0.45, rate: 0.8, ref: 18 }); }
  ricochet(pos, ground = false) {
    if (ground && this.sfx('thump', pos, { vol: 0.8, rate: 0.85, ref: 25 })) { this.sfx('pebble', pos, { vol: 0.5, ref: 18 }); this.noise(pos, { dur: 0.6, f0: 3500, f1: 500, vol: 0.4, type: 'bandpass', q: 1.2, ref: 25 }); return; }
    if (this.sfx('hit_heavy', pos, { vol: 0.9, rate: rnd(0.8, 0.95), ref: 25 })) {
      this.sfx('ric', pos, { vol: 0.75, rate: rnd(0.75, 0.95), ref: 25 });
      this.noise(pos, { dur: 0.45, f0: 5000, f1: 900, vol: 0.35, type: 'bandpass', q: 1.2, ref: 25 }); // deflected shell whoosh
      return;
    }
    this.tone(pos, { freqs: [2400], dur: 0.7, vol: 0.25, type: 'sine', sweep: 0.35, ref: 25 });
    this.noise(pos, { dur: 0.2, f0: 7000, f1: 2000, vol: 0.6, type: 'bandpass', q: 1, ref: 25 });
  }
  crumble(pos, mat = 'concrete') {
    const wood = mat === 'wood';
    if (this.sfx(wood ? 'wood' : 'rock', pos, { vol: 1.1, rate: wood ? 0.8 : 0.75, ref: 25 })) {
      if (!wood) this.sfx('thump', pos, { vol: 0.6, rate: 0.7, ref: 25 });
      for (let i = 0; i < 3; i++) setTimeout(() => this.sfx(wood ? 'wood' : 'pebble', pos, { vol: 0.4, rate: rnd(0.8, 1), ref: 18 }), 150 + i * 170 + Math.random() * 120);
      return;
    }
    const f = wood ? 1600 : mat === 'brick' ? 900 : 700;
    this.noise(pos, { dur: 1.8, f0: f, f1: 80, vol: 0.9, attack: 0.03, ref: 25 });
    for (let i = 0; i < 4; i++) setTimeout(() => this.noise(pos, { dur: 0.25, f0: f * 2, f1: 200, vol: 0.4, type: 'bandpass', q: 0.8, ref: 20 }), 80 + i * 140 + Math.random() * 100);
  }
  splash(pos) { if (!this.sfx('splash', pos, { vol: 1, rate: 0.75, ref: 20 })) this.noise(pos, { dur: 0.9, f0: 2400, f1: 300, vol: 0.7, type: 'bandpass', q: 0.4, ref: 20 }); }
  // loader cycle heard inside the turret: 0 = breech lever + block drops, 1 = round slides in and seats, 2 = breech slams shut
  reload(stage) {
    const o = (v, r = 1) => ({ vol: v, rate: r * rnd(0.97, 1.03), own: true });
    if (stage === 0 && this.buf.breech_open) { this.play('breech_lever', null, o(0.5, 0.8)); setTimeout(() => this.play('breech_open', null, o(0.7, 0.7)), 180); return; }
    if (stage === 1 && this.buf.shell_slide) { this.play('shell_slide', null, o(0.55, 0.85)); setTimeout(() => this.play('shell_seat', null, o(0.8, 0.7)), 620); return; }
    if (stage === 2 && this.buf.breech_close) { this.play('breech_close', null, o(0.9, 0.65)); this.sfx('thump', null, o(0.5, 0.9)); return; }
    if (stage === 0) this.tone(null, { freqs: [140, 290, 515], dur: 0.25, vol: 0.25, type: 'square', sweep: 0.8, own: true });
    if (stage === 1) { this.noise(null, { dur: 0.4, f0: 1500, f1: 300, vol: 0.4, type: 'bandpass', own: true }); }
    if (stage === 2) this.tone(null, { freqs: [95, 210, 430, 990], dur: 0.45, vol: 0.4, type: 'triangle', sweep: 0.9, own: true });
  }
  gearShift() { if (!this.sfx('gear', null, { vol: 0.35, rate: 0.6, own: true })) { this.tone(null, { freqs: [70, 150], dur: 0.18, vol: 0.25, type: 'square', sweep: 0.6, own: true }); this.noise(null, { dur: 0.3, f0: 3000, f1: 1000, vol: 0.15, type: 'highpass', own: true }); } }
  // crew intercom callout: one line at a time. A more important line cuts a less important one; others wait in a
  // short queue (a line that has waited more than 2.5 s is stale and dropped), so the crew answer each other in
  // turn: "On the way!" - "Target hit!" - "Up!"
  voice(kind) {
    if (!this.ready || !S.voice || this.hush) return false;
    const n = VOICE[kind]; if (!n) return false;
    const t = this.ctx.currentTime, V = this.vState || (this.vState = { last: {}, cur: null, pri: 0, end: 0, q: [] });
    const grp = kind.startsWith('clk') ? 'enemy' : kind;
    if (kind === 'fire') { // the call that goes with our own shot: at once or not at all. It breaks into chatter and laying
      // calls (which used to keep it silent), and only gives way to a damage report or a result being spoken
      if (t - (V.last.fire ?? -99) < VGAP.fire || (t < V.end && V.pri >= 4)) return false;
      V.last.fire = t; V.seq = null; V.q = V.q.filter(e => VPRI[e.k] >= 4); return this.sayNow('fire', 0.02); // (with the shot itself: the bang is louder than the call, which carries on over its tail)
    }
    if (t - (V.last[grp] ?? -99) < (VGAP[grp] ?? 2)) return false;
    if (CHATTER(kind) && t < V.end + (kind.startsWith('dir_') ? 0.6 : QUIET)) return false; // the intercom was busy just now: let it go (laying calls follow each other closely)
    V.last[grp] = t;
    if (kind === 'kill') V.q = V.q.filter(e => e.k !== 'thit'); // (no "Target hit!" after "Target destroyed!")
    if (t < V.end && VPRI[kind] <= V.pri) { // busy: wait for the current line
      V.q = V.q.filter(e => e.k !== kind && t - e.t < 2.5); V.q.push({ k: kind, t }); V.q.sort((a, b) => VPRI[b.k] - VPRI[a.k]); V.q.length = Math.min(V.q.length, 3);
      return true;
    }
    return this.sayNow(kind);
  }
  // lines spoken one after another (each after the previous ends): a crew drill
  voiceSeq(kinds) {
    if (!this.ready || !S.voice || this.hush) return false;
    const L = kinds.filter(k => VOICE[k]); if (!L.length) return false;
    const t = this.ctx.currentTime, V = this.vState || (this.vState = { last: {}, cur: null, pri: 0, end: 0, q: [] });
    if (L.every(CHATTER) && t < V.end + QUIET) return false; // a drill / report only on a quiet intercom
    const first = L.shift(); V.seq = L; V.seqT = t;
    if (t < V.end) { V.seq = [first, ...L]; return true; } // after the current line
    for (const k of kinds) V.last[k.startsWith('clk') ? 'enemy' : k] = t;
    return this.sayNow(first);
  }
  // seconds of near-silence before the voice starts in a recording
  onset(b) {
    if (b._on !== undefined) return b._on; const d = b.getChannelData(0); let p = 0, i = 0; for (let k = 0; k < d.length; k += 4) p = Math.max(p, Math.abs(d[k]));
    while (i < d.length && Math.abs(d[i]) < p * 0.12) i++; return (b._on = Math.max(0, i / b.sampleRate - 0.008));
  }
  setRadio(on) { this.radio = on; this.voiceIn = on ? this.radioIn : this.cleanIn; }
  // radio: carrier hiss for the whole transmission and the squelch "kssh" when the key is let go
  radioNoise(at, end) {
    const c = this.ctx, mk = (t0, dur, vol, f, fade) => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const g = c.createGain(), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.7;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol * S.voice, t0 + 0.01); if (fade) g.gain.setTargetAtTime(0, t0 + 0.03, fade); else g.gain.setValueAtTime(vol * S.voice, t0 + dur - 0.01);
      g.gain.linearRampToValueAtTime(0, t0 + dur); s.connect(bp); bp.connect(g); g.connect(this.radioFx); s.start(t0, Math.random()); s.stop(t0 + dur + 0.02); };
    mk(at - 0.07, end - at + 0.2, 0.035, 1700, 0);  // carrier
    mk(end + 0.1, 0.18, 0.28, 2600, 0.05);          // squelch tail
  }
  // silence the crew at once (garage / workshop open): the line being spoken fades and nothing waits in the queue
  setHush(on) {
    on = !!on; if (on === !!this.hush) return; this.hush = on; const V = this.vState; if (!on || !V) return;
    V.q = []; V.seq = null; if (V.cur && this.ctx.currentTime < V.end) { const t = this.ctx.currentTime; try { V.cur.g.gain.setTargetAtTime(0, t, 0.03); V.cur.s.stop(t + 0.15); } catch (e) { /* ended */ }
      for (const n of [this.duck, this.musicDuck]) if (n) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(1, t, 0.15); } V.end = t; }
  }
  // a crew member is killed: he falls silent in the middle of the word, and nothing of his (or an answer to him) waits any more
  silence(role) {
    const V = this.vState; if (!V || !this.ctx) return; const t = this.ctx.currentTime, his = k => VROLE[k] === role;
    V.q = V.q.filter(e => !his(e.k)); if (V.seq && (V.seq.some(his) || his(V.kind))) V.seq = null;
    if (V.cur && t < V.end && his(V.kind)) { try { V.cur.g.gain.cancelScheduledValues(t); V.cur.g.gain.setTargetAtTime(0, t, 0.02); V.cur.s.stop(t + 0.1); } catch (e) { /* ended */ }
      for (const n of [this.duck, this.musicDuck]) if (n) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(1, t, 0.15); } V.end = t; V.pri = 0; }
  }
  sayNow(kind, lead = 0.08) {
    if (this.hush || this.mute && this.mute(kind)) return false; // (mute: set by the game, true for a man who is dead)
    const md = MOODS[this.mood || 't'][kind] ? (this.mood || 't') + '_' : '', id = md + kind, n = md ? MOODS[md[0]][kind] : VOICE[kind], t = this.ctx.currentTime, V = this.vState;
    let i = 1 + Math.floor(Math.random() * n); if (n > 1 && i === V.lastI?.[id]) i = i % n + 1; if (kind === 'thit' && V.seq && V.seq.length) i = md === 'p_' ? 2 : 1; // a result follows: just "Target hit!"
    const b = this.buf['v_' + id + '_' + i]; if (!b) return false;
    if (V.cur && t < V.end) { try { V.cur.g.gain.setTargetAtTime(0, t, 0.02); V.cur.s.stop(t + 0.1); } catch (e) { /* ended */ } }
    const c = this.ctx, s = c.createBufferSource(); s.buffer = b; const g = c.createGain(); g.gain.value = 1.0 * S.voice;
    const alt = this.alt && kind !== 'fire' && this.alt(kind) ? 0.9 : 1; if (alt !== 1) { s.playbackRate.value = alt; lead += SLOW.call; } // another man at his post: a deeper voice, and he takes a moment longer
    const shot = kind === 'fire', skip = shot ? this.onset(b) : 0, vg = this.voiceBus.gain; vg.cancelScheduledValues(t); vg.setValueAtTime(shot ? 0.85 : 1.9, t); // (the call with the shot stays under the bang)
    s.connect(g); g.connect(this.voiceIn || this.master); const at = t + lead; s.start(at, skip);
    if (this.radio && this.noiseBuf) try { this.radioNoise(at, at + b.duration / alt - skip); } catch (e) { /* no noise */ }
    // duck the battle (-6 dB) and the music (-9 dB) while the line plays, then bring them back smoothly
    const end = at + b.duration / alt - skip;
    for (const [node, lv] of [[this.duck, 0.5], [this.musicDuck, 0.35]]) if (node) { node.gain.cancelScheduledValues(t); node.gain.setTargetAtTime(lv, at - 0.05, 0.04); node.gain.setTargetAtTime(1, end + 0.05, 0.25); }
    V.cur = { s, g }; V.kind = kind; V.pri = kind === 'fire' ? 6 : VPRI[kind]; /* (what follows a shot waits for the short call to end) */ V.end = end; (V.lastI = V.lastI || {})[id] = i;
    s.onended = () => { // the next queued line, after a short breath
      if (V.cur?.s !== s || this.vState !== V) return;
      const now = c.currentTime;
      // a drill in progress ("Gunner! Sabot! Tank!" -> "Identified!") goes first, in order
      if (V.seq && V.seq.length && now - V.seqT < 6) { const k = V.seq.shift(); setTimeout(() => { if (c.currentTime >= V.end) this.sayNow(k); }, 180); return; }
      V.q = V.q.filter(e => now - e.t < 2.5); const nx = V.q.shift();
      if (nx) setTimeout(() => { if (c.currentTime >= V.end) this.sayNow(nx.k); }, 120);
    };
    return true;
  }
  click() { this.tone(null, { freqs: [1200], dur: 0.05, vol: 0.12, type: 'square', own: true }); }
  // our own tank damaged: heard from inside the hull: a heavy steel bang (CC0 recording, pitched down and muffled)
  // with loose debris rattling, plus a low body thump. No synthetic beeps. Rate limited so several modules at once = one bang
  alarm() {
    const t = this.ctx ? this.ctx.currentTime : 0; if (t - (this.dmgT ?? -9) < 0.4) return; this.dmgT = t;
    if (this.sfx('dmg', null, { vol: 0.95, rate: rnd(0.9, 1.05), own: true })) { this.sfx('thump', null, { vol: 0.6, rate: 0.6, own: true }); return; }
    this.sfx('metal_fall', null, { vol: 0.8, rate: 0.6, own: true });
  }
  // ---------- loops (engine / tracks / turret motor / ambience) ----------
  // the recordings of one kind of engine, loaded when a vehicle with it is first heard: null while loading, [] when they cannot be had
  engBuf(k) {
    const E = this.engB || (this.engB = {}); if (k in E) return E[k]; E[k] = null;
    Promise.all(filesOf(k).map(async f => { const r = await fetch(f); if (!r.ok) throw new Error('missing ' + f); const ab = await r.arrayBuffer(); return new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)); })).then(b => { E[k] = b; }, e => { console.warn('engine', k, e); E[k] = []; });
    return null;
  }
  loop(id, name, pos, kind) {
    if (!this.ready) return null;
    let L = this.loops.get(id); if (L) return L;
    const c = this.ctx; const g = c.createGain(); g.gain.value = 0;
    let src;
    if (name === 'motor' && this.buf.motor) { src = c.createBufferSource(); src.buffer = this.buf.motor; src.loop = true; src.connect(g); }
    else if (name === 'motor') { src = c.createOscillator(); src.type = 'sawtooth'; src.frequency.value = 90; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; src.connect(f); f.connect(g); }
    else if (name === 'wind' || name === 'rain') { src = c.createBufferSource(); src.buffer = name === 'wind' ? this.windBuf : this.noiseBuf; src.loop = true; const f = c.createBiquadFilter(); f.type = name === 'rain' ? 'highpass' : 'lowpass'; f.frequency.value = name === 'rain' ? 1800 : 520; src.connect(f); f.connect(g); }
    else if (name === 'track' && (this.buf.trackRec || this.synth)) {
      // recorded crawler rattle (rate follows speed) + the synth underneath for surface / skid detail
      src = { stop: () => { for (const q of extra) try { q.stop ? q.stop() : q.disconnect(); } catch (e) { /* stopped */ } } };
      var extra = [], rec = null, syn = null;
      if (this.buf.trackRec) { const s = c.createBufferSource(); s.buffer = this.buf.trackRec; s.loop = true; const gg = c.createGain(); gg.gain.value = 0; s.connect(gg); gg.connect(g); s.start(0, Math.random() * 8); extra.push(s); rec = { src: s, g: gg }; }
      // (the synth costs far more than a recording: only for the player's own tank)
      if (this.synth && (!rec || id.startsWith('own'))) { const n = new AudioWorkletNode(c, 'track-synth', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { seed: 1 + this.loops.size * 7 + Math.floor(Math.random() * 1000) } }); const gg = c.createGain(); gg.gain.value = rec ? 0.4 : 1; n.connect(gg); gg.connect(g); extra.push(n); syn = n; }
      g.gain.value = 0; src.parts = { rec, syn };
    }
    else if (name === 'engine' && this.buf.engine) {
      // two real recordings of that kind of engine: idle and running, crossfaded and pitched with RPM (see setEngine), then the engine's own bass and tone
      const S = soundOf(kind); let [bl, bh] = [this.buf.engine, this.buf.engineHi]; if (S.k !== 'leo') { const q = this.engBuf(S.k); if (!q) return null; if (q.length) [bl, bh] = q; } // (null: still loading, asked for again next time)
      const sh = c.createBiquadFilter(), pk = c.createBiquadFilter(); sh.type = 'lowshelf'; sh.frequency.value = 170; sh.gain.value = S.b; pk.type = 'peaking'; pk.frequency.value = S.hz; pk.Q.value = 0.9; pk.gain.value = S.t; const lv = c.createGain(); lv.gain.value = Math.pow(10, -(Math.max(0, S.b) * 0.35 + S.t * 0.4) / 20); sh.connect(pk); pk.connect(lv); lv.connect(g);
      const mk = b => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const gg = c.createGain(); gg.gain.value = 0; s.connect(gg); gg.connect(sh); s.start(0, Math.random() * b.duration); return { src: s, g: gg }; };
      const lo = mk(bl), hi = bh ? mk(bh) : null;
      src = { stop: () => { lo.src.stop(); hi && hi.src.stop(); }, parts: { lo, hi }, S: bl === this.buf.engine ? { ...S, k: 'leo' } : S }; src.G = gainOf(src.S.k);
    }
    else { src = c.createBufferSource(); src.buffer = this.buf[name]; src.loop = true; src.connect(g); if (!this.buf[name]) return null; }
    let p = null;
    if (pos) { p = this.panner(pos, 25); g.connect(p); p.connect(this.world); }
    else g.connect(id.startsWith('own') ? this.own : this.master);
    if (src.start) src.start(0, name === 'engine' || name === 'track' ? Math.random() * 3 : 0);
    L = { src, g, p, name, kind, S: src.S, G: src.G, synth: src.parameters ? src : src.parts && src.parts.syn ? src.parts.syn : null, parts: src.parts || null }; this.loops.set(id, L); return L;
  }
  setLoop(id, vol, rate, pos) {
    const L = this.loops.get(id); if (!L) return; const t = this.ctx.currentTime;
    L.g.gain.setTargetAtTime(vol, t, 0.05);
    if (rate != null && !L.synth) { if (L.src.playbackRate) L.src.playbackRate.setTargetAtTime(rate, t, 0.05); else L.src.frequency.setTargetAtTime(rate, t, 0.05); }
    if (pos && L.p) { if (L.p.positionX) { L.p.positionX.value = pos.x; L.p.positionY.value = pos.y; L.p.positionZ.value = pos.z; } else L.p.setPosition(pos.x, pos.y, pos.z); }
  }
  // engine: vol 0..1, rpm 0..1 (idle .. governed max). Low RPM = idle recording, high = running recording
  setEngine(id, vol, rpm, pos) {
    vol = fin(vol); rpm = fin(rpm, 0.3);
    const L = this.loops.get(id); if (!L) return;
    if (!L.parts) { this.setLoop(id, vol, 0.72 + rpm * 0.55, pos); return; }
    const t = this.ctx.currentTime, { lo, hi } = L.parts;
    const [x, rl, rh] = mixOf(L.S, rpm), a = hi ? x * Math.PI / 2 : 0;
    lo.g.gain.setTargetAtTime(Math.cos(a) * L.G[0], t, 0.08); lo.src.playbackRate.setTargetAtTime(rl, t, 0.06);
    if (hi) { hi.g.gain.setTargetAtTime(Math.sin(a) * 1.05 * L.G[1], t, 0.08); hi.src.playbackRate.setTargetAtTime(rh, t, 0.06); }
    this.setLoop(id, vol, null, pos);
  }
  // turret traverse / elevation drive: recorded loop (fallback: filtered saw). s = drive effort 0..1
  // Recording: hydraulic turret traverse (qubodup, Freesound #171657, CC0), low-passed and looped. Starting from rest it spins up from a low pitch;
  // when the turret stops after a real traverse, the recorded run-down plays (motor whine dropping to silence).
  setMotor(id, s, pos) {
    const L = this.loops.get(id); if (!L) return;
    if (!L.src.playbackRate) { this.setLoop(id, s * 0.06, 70 + s * 50, pos); return; }
    const t = this.ctx.currentTime, on = s > 0.03, own = id.startsWith('own');
    if (on && !L.on) { L.on = true; L.onT = t; L.peak = 0; L.src.playbackRate.cancelScheduledValues(t); L.src.playbackRate.setValueAtTime(0.72, t); L.g.gain.cancelScheduledValues(t); }
    if (on) L.peak = Math.max(L.peak, s);
    if (!on && L.on) {
      L.on = false;
      if (t - L.onT > 0.35 && L.peak > 0.2) { this.play('motorStop', pos, { vol: (own ? 0.18 : 0.35) * (0.5 + L.peak * 0.5), rate: 0.9 + L.peak * 0.15, own, ref: 12 }); L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(0, t, 0.08); if (pos && L.p) this.setLoop(id, 0, null, pos); return; }
    }
    const tc = on && t - L.onT < 0.5 ? 0.12 : 0.05; // slower spin-up right after starting
    // hydraulic traverse drive: a soft hum that rises a little with the traverse rate; kept well under the engine
    const gv = on ? (own ? 0.09 + s * 0.17 : 0.16 + s * 0.3) : 0;
    L.g.gain.setTargetAtTime(gv, t, on ? 0.09 : 0.12); // gentle fade in/out, no clicks
    L.src.playbackRate.setTargetAtTime(on ? 0.88 + s * 0.2 : 0.7, t, tc);
    if (pos && L.p) this.setLoop(id, gv, null, pos);
  }
  // the workshop: the chosen engine started, revved up and let down again
  tryEngine(kind) {
    if (!this.ready) return; this.resume(); clearInterval(this.tryT); this.stopLoop('own-try'); let u = 0, w = 0; const at = [[0, 0.3], [0.7, 0.32], [2, 0.98], [2.9, 0.98], [4, 0.3], [4.8, 0.3]];
    const step = () => { if (!this.loops.has('own-try')) { if (!this.loop('own-try', 'engine', null, kind)) { if ((w += 0.05) > 6) clearInterval(this.tryT); return; } }
      u += 0.05; let i = 1; while (i < at.length - 1 && u > at[i][0]) i++; const [a, b] = [at[i - 1], at[i]], r = a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0]))); this.setEngine('own-try', u > 4.4 ? 0 : 0.4 + r * 0.4, r);
      if (u > 5 || this.bg) { clearInterval(this.tryT); this.stopLoop('own-try'); } };
    this.tryT = setInterval(step, 50); step();
  }
  stopLoop(id) { const L = this.loops.get(id); if (!L) return; try { L.src.stop ? L.src.stop() : L.src.disconnect(); } catch (e) { /* already stopped */ } L.g.disconnect(); this.loops.delete(id); }
  // track loop: synth parameters (speed m/s, load 0-1, surface hardness 0-1, skid 0-1) or mp3 fallback (rate)
  setTrack(id, v, load, hard, skid, vol, pos) {
    const L = this.loops.get(id); if (!L) return;
    v = fin(v); load = fin(load); hard = fin(hard, 0.3); skid = fin(skid); vol = fin(vol);
    const t = this.ctx.currentTime, rec = L.parts && L.parts.rec;
    if (!L.synth && !rec) { this.setLoop(id, Math.min(1, v / 7) * vol, 0.6 + v / 18, pos); return; }
    if (rec) { // the rattle speeds up with the track; louder under load / on hard ground
      rec.g.gain.setTargetAtTime(Math.pow(Math.min(1, v / 6), 0.7) * (0.8 + hard * 0.25 + load * 0.15), t, 0.08);
      rec.src.playbackRate.setTargetAtTime(Math.min(1.7, 0.6 + v / 12), t, 0.08);
    }
    if (L.synth) { const P = L.synth.parameters; P.get('speed').setValueAtTime(v, t); P.get('load').setValueAtTime(load, t); P.get('hard').setValueAtTime(hard, t); P.get('skid').setValueAtTime(skid, t); }
    this.setLoop(id, Math.min(1, v / 0.8) * vol, null, pos);
  }
  stopAll() { for (const id of [...this.loops.keys()]) this.stopLoop(id); }
  // ---------- user music ----------
  setMusicFile(file) {
    if (!this.ctx) return;
    this.userMusic = true; this.bgmApply(); // the player's own music replaces the built-in tracks
    if (this.musicEl) { this.musicEl.pause(); URL.revokeObjectURL(this.musicEl.src); }
    const el = new window.Audio(); el.src = URL.createObjectURL(file); el.loop = true; el.crossOrigin = 'anonymous';
    if (!this.musicNode) { this.musicNode = this.ctx.createMediaElementSource(el); this.musicNode.connect(this.musicGain); this.musicEl = el; }
    else { this.musicEl.src = el.src; }
    this.musicEl.play().catch(() => {});
  }
}
