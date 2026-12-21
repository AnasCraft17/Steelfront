// Procedural tank-track sound (AudioWorklet). Driven per frame by speed, load, surface hardness and skid.
//  - link clanks: every 0.19 m of track travel a link hits the sprocket/road wheels; each impact excites a
//    bank of resonators (steel link + hull panel) with random level/timing jitter, so it never loops audibly
//  - road-wheel rumble: low noise, rises with speed
//  - crunch: grainy noise on soft/loose ground (gravel, dirt)
//  - squeal: narrow-band idler/sprocket squeal when the tracks skid in a turn
class Reson { // 2-pole resonator
  constructor(f, decay, sr) { this.set(f, decay, sr); this.y1 = 0; this.y2 = 0; }
  set(f, decay, sr) { const r = Math.exp(-1 / (decay * sr)); this.a1 = 2 * r * Math.cos(2 * Math.PI * f / sr); this.a2 = -r * r; this.g = (1 - r * r) * 0.5; }
  tick(x) { const y = this.g * x + this.a1 * this.y1 + this.a2 * this.y2; this.y2 = this.y1; this.y1 = y; return y; }
}
class TrackSynth extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'speed', defaultValue: 0, minValue: 0, maxValue: 40, automationRate: 'k-rate' },   // m/s
      { name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'hard', defaultValue: 0.5, minValue: 0, maxValue: 1, automationRate: 'k-rate' },   // 0 mud .. 1 concrete
      { name: 'skid', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }
  constructor(opts) {
    super();
    const sr = sampleRate, seed = (opts && opts.processorOptions && opts.processorOptions.seed) || 1;
    this.rs = seed * 9301 + 49297;
    const v = 0.94 + this.rnd() * 0.12; // each tank sounds slightly different
    this.bank = [new Reson(310 * v, 0.045, sr), new Reson(820 * v, 0.03, sr), new Reson(1730 * v, 0.018, sr), new Reson(3350 * v, 0.008, sr)];
    this.mix = [0.9, 0.75, 0.5, 0.28];
    this.thud = new Reson(95 * v, 0.06, sr);
    this.sq = new Reson(1350 * v, 0.25, sr); this.sqF = 1350 * v;
    this.phase = 0; this.nextJ = 1; this.exc = 0;
    this.lp1 = 0; this.lp2 = 0; this.hp = 0; this.hpx = 0; this.cr = 0;
    this.sv = 0; this.sh = 0.5; this.sl = 0; this.ss = 0; // smoothed params
  }
  rnd() { this.rs = (this.rs * 16807) % 2147483647; return this.rs / 2147483647; }
  process(_in, outputs, P) {
    const out = outputs[0][0]; if (!out) return true;
    const n = out.length, sr = sampleRate;
    const tv = P.speed[0], th = P.hard[0], tl = P.load[0], ts = P.skid[0];
    const sOut = outputs[0][1];
    for (let i = 0; i < n; i++) {
      // parameter smoothing (~20 ms)
      this.sv += (tv - this.sv) * 0.0012; this.sh += (th - this.sh) * 0.0012; this.sl += (tl - this.sl) * 0.0012; this.ss += (ts - this.ss) * 0.0012;
      const v = this.sv, hard = this.sh, mv = Math.min(1, v / 12);
      let x = 0;
      // link impacts
      this.phase += v / 0.19 / sr;
      if (this.phase >= this.nextJ) {
        this.phase -= this.nextJ; this.nextJ = 0.85 + this.rnd() * 0.3;
        const a = (0.55 + this.rnd() * 0.9) * (0.35 + 0.65 * Math.min(1, v / 3));
        this.exc = a; this.excT = 0;
      }
      if (this.exc > 0) { // short noisy strike (~1.2 ms)
        const e = this.exc * (this.rnd() * 2 - 1); this.excT++; if (this.excT > sr * 0.0012) this.exc = 0;
        const bright = 0.25 + 0.75 * hard;
        for (let k = 0; k < 4; k++) x += this.bank[k].tick(e) * this.mix[k] * (k >= 2 ? bright : 1);
        x += this.thud.tick(e) * (1.4 - hard * 0.6);
      } else { for (let k = 0; k < 4; k++) x += this.bank[k].tick(0) * this.mix[k] * (k >= 2 ? 0.25 + 0.75 * hard : 1); x += this.thud.tick(0) * (1.4 - hard * 0.6); }
      x *= 3.2;
      // road-wheel rumble: 2x low-passed noise
      const w = this.rnd() * 2 - 1; this.lp1 += (w - this.lp1) * 0.012; this.lp2 += (this.lp1 - this.lp2) * 0.012;
      x += this.lp2 * 9 * mv * (0.6 + this.sl * 0.5);
      // crunch on loose ground: sparse crackle, high-passed
      const soft = 1 - hard; let c = 0;
      if (this.rnd() < 0.004 * mv * soft * (1 + v / 6)) this.cr = 0.6 + this.rnd() * 0.6;
      if (this.cr > 0.001) { c = (this.rnd() * 2 - 1) * this.cr; this.cr *= 0.985; }
      this.hp = 0.9 * (this.hp + c - this.hpx); this.hpx = c; x += this.hp * 0.6 * soft;
      // skid squeal (wavering)
      if (this.ss > 0.02) { const e = (this.rnd() * 2 - 1) * this.ss * mv * (0.4 + hard * 0.6); x += this.sq.tick(e) * 2.2; }
      const y = Math.tanh(x * 0.9) * 0.8;
      out[i] = y; if (sOut) sOut[i] = y;
    }
    // slow squeal pitch wander
    if (this.ss > 0.02) { this.sqF += (1250 + this.rnd() * 300 - this.sqF) * 0.05; this.sq.set(this.sqF, 0.25, sr); }
    return true;
  }
}
registerProcessor('track-synth', TrackSynth);
