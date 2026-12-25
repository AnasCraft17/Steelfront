// The slack top run of a track. Between the sprocket and the idler the belt is a heavy string of fixed length: it hangs
// under its own weight, lies on the return rollers and road wheels it touches, and one tension runs through all of it.
//   more slack above  : wheels pushed up (the lower run gets shorter), or the sprocket pulling the lower run (rear drive
//                       accelerating, front drive braking)
//   pulled tight      : wheels hanging, or the sprocket pulling the top run
// Solved as a wave equation (implicit, projected Gauss-Seidel for the contacts) on N points along the hull. Everything is
// in body units, d = height above the taut line. No THREE here, so it can be tested in Node.
export const SAG_N = 33;
const KP = 6, KD = 1.5; // how fast the tension answers, and its damping

// stations: the model's wheel stations; rollers: the return rollers, z or [z, y of their tops]; slack: spare length as a part of the run
export class TrackSag {
  constructor(stations, rollers = [], slack = 0.008, scale = 0.92) {
    const ends = stations.map((s, i) => [s, i]).filter(([s]) => !s.road), a = ends[0][0], b = ends[ends.length - 1][0], N = SAG_N;
    this.z0 = a.z; this.z1 = b.z; this.dz = (b.z - a.z) / (N - 1); this.yc = Math.min(a.y, b.y); this.L = b.z - a.z; this.g = 9.81 / scale; this.base = slack * this.L;
    this.rearDrive = a.kind !== 'idler'; // the sprocket is at the back (the M1's ends carry no kind: rear)
    this.y0 = new Float32Array(N);
    // the taut line runs over the ends and every roller that stands proud of it (upper hull)
    const H = []; for (const p of [[a.z, a.y + a.rr], ...rollers.filter(Array.isArray).sort((p, q) => p[0] - q[0]), [b.z, b.y + b.rr]]) { while (H.length > 1) { const [o, q] = H.slice(-2); if ((q[0] - o[0]) * (p[1] - o[1]) - (q[1] - o[1]) * (p[0] - o[0]) >= 0) H.pop(); else break; } H.push(p); }
    for (let i = 0, k = 0; i < N; i++) { const z = a.z + this.dz * i; while (k < H.length - 2 && z > H[k + 1][0]) k++; const [p, q] = [H[k], H[k + 1]]; this.y0[i] = p[1] + (q[1] - p[1]) * (z - p[0]) / (q[0] - p[0]); }
    this.fix = rollers.map(q => Array.isArray(q) ? q[0] : q).map(z => Math.round((z - this.z0) / this.dz)).filter(i => i > 0 && i < N - 1);
    this.d = new Float32Array(N); this.v = new Float32Array(N); this.lo = new Float32Array(N); this.old = new Float32Array(N); this.c2 = 40; this.pull = 0; this.hi = 0.045; this.ready = false;
    this.lowRest = 0; this.excess = 0; this.ends = [a, b];
  }
  // length of the lower run through the road wheels: pts = [[z, y]...] of their undersides, rear to front
  low(pts) { let [a, b] = this.ends, z = a.z, y = a.y - a.rr, l = 0; for (const p of pts) { l += Math.hypot(p[0] - z, p[1] - y); z = p[0]; y = p[1]; } return l + Math.hypot(b.z - z, b.y - b.rr - y); }
  // wheels: [[z, centre y, r]...] now; force: drive force on this side in units of ~0.3 g (+ forward); speed: belt speed;
  // acc: upward acceleration of the hull at the rear and front end
  step(dt, wheels, lowLen, force, speed, accR = 0, accF = 0, quiet = false) {
    const N = SAG_N, { d, v, lo, y0, old, dz } = this;
    lo.fill(-1); for (const i of this.fix) lo[i] = 0;
    for (const [z, y, r] of wheels) { const i0 = Math.max(1, Math.ceil((z - r - this.z0) / dz)), i1 = Math.min(N - 2, Math.floor((z + r - this.z0) / dz));
      for (let i = i0; i <= i1; i++) { const q = this.z0 + i * dz - z; lo[i] = Math.max(lo[i], Math.min(this.hi, y + Math.sqrt(Math.max(0, r * r - q * q)) - y0[i])); } }
    this.pull += (Math.max(-1, Math.min(1, force)) * (this.rearDrive ? 1 : -1) - this.pull) * Math.min(1, dt * 11);
    if (!this.lowRest) this.lowRest = lowLen;
    // the sprocket hauling on the top run takes nearly all its slack away (it is then a straight line from roller to roller)
    const free = this.pull < 0 ? 1 + this.pull * 0.98 : 1;
    const s = this.slack = Math.max(this.base * 0.02, Math.min(this.base * 2.6, (this.base * (1 + 0.9 * Math.max(0, this.pull)) + (this.lowRest - lowLen) * 0.6) * free));
    const n = Math.max(1, Math.min(3, Math.ceil(dt / 0.012))), h = Math.min(dt, 0.036) / n, damp = Math.exp(-4 * h), kick = quiet ? 0 : 0.25 * Math.min(12, Math.abs(speed)) * Math.sqrt(h) * Math.sqrt(free);
    for (let m = 0; m < n; m++) {
      const a = h * h * this.c2 / (dz * dz), k = 1 / (1 + 2 * a); old.set(d);
      for (let i = 1; i < N - 1; i++) { const ac = accR + (accF - accR) * i / (N - 1); v[i] = v[i] * damp + (kick ? (Math.random() - 0.5) * kick : 0) - h * Math.max(-10, Math.min(45, this.g + ac)); }
      for (let it = 0; it < 9; it++) for (let j = 1; j < N - 1; j++) { const i = it & 1 ? N - 1 - j : j, w = (old[i] + h * v[i] + a * (d[i - 1] + d[i + 1])) * k; d[i] = Math.max(lo[i], Math.min(this.hi, d[i] + 1.35 * (w - d[i]))); }
      let e = 0; for (let i = 1; i < N; i++) { const p = (d[i] - d[i - 1] + y0[i] - y0[i - 1]) / dz, q = (y0[i] - y0[i - 1]) / dz; e += (p * p - q * q) * 0.5 * dz; }
      for (let i = 1; i < N - 1; i++) v[i] = (d[i] - old[i]) / h;
      // the tension that keeps the length: grows while the string is too long or getting longer (the second part damps it)
      const r = e / s, dr = (e - this.excess) / (Math.max(s, e, this.base * 0.3) * h); this.excess = e; this.c2 = Math.max(4, Math.min(3000, this.c2 * Math.exp(h * (KP * Math.max(-0.8, Math.min(2, r - 1)) + KD * Math.max(-12, Math.min(12, dr))))));
    }
  }
  settle(wheels, lowLen) { for (let i = 0; i < 160; i++) this.step(0.03, wheels, lowLen, 0, 0, 0, 0, true); this.v.fill(0); this.ready = true; }
}

// GLSL: height and slope of the top run at z; uSagP = (z of the first point, points per unit, height that parts top from bottom, on)
export const SAG_PARS = `uniform float uSag[${SAG_N}]; uniform vec4 uSagP;
vec2 sagAt(float z, float y) { float u = (z - uSagP.x) * uSagP.y; if (uSagP.w < 0.5 || u <= 0.0 || u >= ${(SAG_N - 1).toFixed(1)}) return vec2(0.0);
  int i = int(min(floor(u), ${(SAG_N - 2).toFixed(1)})); float a = uSag[i], b = uSag[i + 1]; return vec2(mix(a, b, u - float(i)), (b - a) * uSagP.y) * smoothstep(uSagP.z - 0.05, uSagP.z + 0.1, y); }
`;
