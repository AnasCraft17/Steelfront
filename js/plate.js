// Number plates of pressed steel, rusty, with "K17 PROJECT" on them: the only plate any vehicle of the game carries. Metres
import { V } from './packkit.js';
const PI = Math.PI, WHITE = [0.62, 0.62, 0.58], BLACK = [0.012, 0.012, 0.012], DARK2 = [0.02, 0.018, 0.016], UP = V(0, 1, 0);
// a point on a plate: a to the reader's right, b up along it, d off it
export const face = f => { const n = f.n, u = UP.clone().addScaledVector(n, -n.y).normalize(), x = u.clone().cross(n).normalize(); return (a, b, d = 0) => f.c.clone().addScaledVector(x, a).addScaledVector(u, b).addScaledVector(n, d); };
// a painted line of letters: strokes on a 1 x 1 grid, h = height of the capitals, w = their width against it
const ABC = { K: [[0, 0, 0, 1], [0, 0.4, 1, 1], [0.32, 0.6, 1, 0]], 1: [[0.6, 0, 0.6, 1], [0.6, 1, 0.12, 0.74]], 7: [[0, 1, 1, 1, 0.36, 0]], P: [[0, 0, 0, 1, 0.74, 1, 1, 0.84, 1, 0.6, 0.74, 0.44, 0, 0.44]], R: [[0, 0, 0, 1, 0.74, 1, 1, 0.84, 1, 0.6, 0.74, 0.44, 0, 0.44], [0.5, 0.44, 1, 0]], O: [[0.26, 0, 0, 0.2, 0, 0.8, 0.26, 1, 0.74, 1, 1, 0.8, 1, 0.2, 0.74, 0, 0.26, 0]], J: [[1, 1, 1, 0.2, 0.74, 0, 0.26, 0, 0, 0.22]], E: [[1, 1, 0, 1, 0, 0, 1, 0], [0, 0.5, 0.82, 0.5]], C: [[1, 0.78, 0.74, 1, 0.26, 1, 0, 0.8, 0, 0.2, 0.26, 0, 0.74, 0, 1, 0.22]], T: [[0, 1, 1, 1], [0.5, 1, 0.5, 0]],
  D: [[0, 0, 0, 1, 0.68, 1, 1, 0.78, 1, 0.22, 0.68, 0, 0, 0]], M: [[0, 0, 0, 1, 0.5, 0.4, 1, 1, 1, 0]], U: [[0, 1, 0, 0.2, 0.26, 0, 0.74, 0, 1, 0.2, 1, 1]],
  A: [[0, 0, 0.5, 1, 1, 0], [0.2, 0.36, 0.8, 0.36]], L: [[0, 1, 0, 0, 1, 0]], G: [[1, 0.8, 0.74, 1, 0.26, 1, 0, 0.8, 0, 0.2, 0.26, 0, 0.74, 0, 1, 0.2, 1, 0.46, 0.56, 0.46]], I: [[0.5, 0, 0.5, 1]], N: [[0, 0, 0, 1, 1, 0, 1, 1]], V: [[0, 1, 0.5, 0, 1, 1]], 0: [[0.26, 0, 0, 0.2, 0, 0.8, 0.26, 1, 0.74, 1, 1, 0.8, 1, 0.2, 0.74, 0, 0.26, 0]], '-': [[0.15, 0.5, 0.85, 0.5]] };
export function letters(k, f, txt, h, { w = 0.56, t = 0.17, gap = 0.2, up = 0, col = BLACK } = {}) {
  const at = face(f), n = txt.length, P = [], T = h * t / 2, cw = w * h - 2 * T, ch = h - 2 * T, st = (w + gap) * h;
  for (const [i, c] of [...txt].entries()) for (const L of ABC[c] || []) for (let j = 0; j + 3 < L.length; j += 2) {
    const x0 = (i - (n - 1) / 2) * st - cw / 2, a = [x0 + L[j] * cw, (L[j + 1] - 0.5) * ch], b = [x0 + L[j + 2] * cw, (L[j + 3] - 0.5) * ch], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l * T, dy = (b[1] - a[1]) / l * T, e = up ? 0.45 : 0.8;
    const q = [[a[0] - dx * e + dy, a[1] - dy * e - dx], [b[0] + dx * e + dy, b[1] + dy * e - dx], [b[0] + dx * e - dy, b[1] + dy * e + dx], [a[0] - dx * e - dy, a[1] - dy * e + dx]].map(([x, y]) => at(x, y, up || 0.004)); P.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    if (up) { const d = q.map(v => v.clone().addScaledVector(f.n, -up)); for (let m = 0; m < 4; m++) { const o = (m + 1) % 4; P.push(d[m], d[o], q[o], d[m], q[o], q[m]); } } } // (pressed out of the sheet)
  k.tris(P, col);
}
// a number plate of pressed steel: rounded corners, raised black rim, letters standing out, four screws; rust creeps in from
// the edges, runs down from the screws and shows where the enamel has chipped off. rows: [[text, height above the middle, letter height, options]]
export const noise = (x, y) => { const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, RUST1 = [0.1, 0.034, 0.012], RUST2 = [0.26, 0.095, 0.026];
export function numberPlate(k, f, W, H, rows, seed = 0) {
  const at = face(f), r = 0.02, line = (L, n) => { const e = [0, 0.0035, 0.006, 0.0095, 0.013], m = L - 0.026; return [...e, ...Array.from({ length: n - 1 }, (_, i) => 0.013 + m * (i + 1) / n), ...e.map(v => L - v).reverse()].map(v => v - L / 2); };
  const X = line(W, Math.round(W / 0.0062)), Y = line(H, Math.round(H / 0.0055)), screws = [1, -1].flatMap(a => [1, -1].map(b => [a * (W / 2 - 0.022), b * (H / 2 - 0.022)]));
  const pt = (x, y) => { const cx = W / 2 - r, cy = H / 2 - r, ax = Math.abs(x) - cx, ay = Math.abs(y) - cy; let d = Math.min(W / 2 - Math.abs(x), H / 2 - Math.abs(y)); if (ax > 0 && ay > 0) { const m = Math.max(ax, ay), l = Math.hypot(ax, ay), s = m / l; x = Math.sign(x) * (cx + ax * s); y = Math.sign(y) * (cy + ay * s); d = r - m; } // (the square corner drawn in to a round one)
    const up = d < 0.003 ? 0 : d < 0.007 ? 0.0035 : 0, n = noise(x * 55 + seed, y * 55) * 0.6 + noise(x * 150, y * 150 + seed) * 0.4; let ru = step(0.024, -0.004, d) * 0.5 + n - 0.74;
    for (const [i, [a, b]] of screws.entries()) { const q = Math.hypot(x - a, y - b); ru = Math.max(ru, step(0.017, 0.006, q) * 0.75 + n - 0.62); const run = b - y, l = 0.035 + 0.04 * noise(i * 7.3 + seed, 2); if (run > 0 && run < l) ru = Math.max(ru, (1 - run / l) * step(0.0085, 0.001, Math.abs(x - a + 0.0025 * Math.sin(run * 160 + i))) * 0.5 + n * 0.22 - 0.14); }
    const t = step(0.02, 0.24, ru), grime = 0.72 + 0.28 * noise(x * 24 + 9, y * 16 + seed), base = up ? BLACK : WHITE.map((v, i) => v * grime * [1, 0.96, 0.86][i]); return { p: at(x, y, 0.006 + up), c: mix3(mix3(base, RUST2, step(0, 0.55, t) * 0.9), RUST1, step(0.45, 1, t) * (0.5 + 0.5 * n)) }; };
  const P = [], C = [], G = Y.map(y => X.map(x => pt(x, y))); for (let j = 0; j + 1 < Y.length; j++) for (let i = 0; i + 1 < X.length; i++) for (const q of [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j][i], G[j + 1][i + 1], G[j + 1][i]]) { P.push(q.p); C.push(q.c); }
  k.tris(P, C); k.add(k.ob(W - 0.014, H - 0.014, 0.011, at(0, 0, 0), f.n, RUST1)); // (the sheet, and the bracket behind it)
  for (const [t, y, h, o] of rows) letters(k, { c: at(0, y, 0.006), n: f.n }, t, h, { ...o, up: 0.0028 });
  for (const [a, b] of screws) { k.cylN(at(a, b, 0.0075), f.n, 0.0062, 0.005, [0.2, 0.17, 0.14], 10); k.add(k.ob(0.0095, 0.0018, 0.002, at(a, b, 0.0098), f.n, DARK2)); }
  // chipped enamel: dark rust with a lighter heart, over the letters too
  const CP = [], CC = []; for (let i = 0; i < Math.round(W * H * 420) + 5; i++) { const R = q => noise(i * 3.17 + q * 11.3 + seed, q * 5.1), x = (R(1) - 0.5) * (W - 0.05), y = (R(2) - 0.5) * (H - 0.04), s = 0.0022 + 0.0052 * R(3) ** 2, n = 8; for (const [z, d, c] of [[1, 0.0094, RUST1], [0.62, 0.0099, RUST2]]) { const ring = Array.from({ length: n }, (_, j) => { const a = j / n * PI * 2, q = s * z * (0.65 + 0.7 * noise(j * 2.3 + i, i * 1.7 + seed)); return at(x + Math.cos(a) * q * 1.25, y + Math.sin(a) * q, d); }); for (let j = 0; j < n; j++) { CP.push(at(x, y, d), ring[j], ring[(j + 1) % n]); CC.push(c, c, c); } } }
  k.tris(CP, CC);
}
// the two shapes in use: one line (bumpers, bow plates) and two lines (mudguards, tail doors); W = width
export const plateLong = (k, f, seed = 0, W = 0.58) => numberPlate(k, f, W, W * 0.205, [['K17 PROJECT', 0, W * 0.12, { w: 0.44, gap: 0.2 }]], seed);
export const plateTwo = (k, f, seed = 0, W = 0.27) => numberPlate(k, f, W, W * 0.574, [['K17', W * 0.13, W * 0.2, {}], ['PROJECT', -W * 0.115, W * 0.178, { gap: 0.14, w: 0.52 }]], seed);
// the same plate as a picture (128 : 40), for the street cars' models: drawn once
let pic = null;
export function platePicture(THREE) {
  if (pic || typeof document === 'undefined') return pic; const W = 512, H = 160, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), M = Math.min;
  g.fillStyle = '#15130f'; g.fillRect(0, 0, W, H); g.fillStyle = '#c9c7bd'; g.beginPath(); g.roundRect(14, 14, W - 28, H - 28, 16); g.fill();
  const txt = 'K17 PROJECT', h = 72, w = 24, st = 36.5; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [dx, dy, col, lw] of [[2, 3, '#77746a', 11], [0, 0, '#100f0d', 11]]) { g.strokeStyle = col; g.lineWidth = lw; for (const [i, q] of [...txt].entries()) for (const L of ABC[q] || []) { const x0 = W / 2 + (i - (txt.length - 1) / 2) * st - w / 2; g.beginPath(); for (let j = 0; j < L.length; j += 2) g[j ? 'lineTo' : 'moveTo'](x0 + L[j] * w + dx, H / 2 + (0.5 - L[j + 1]) * h + dy); g.stroke(); } }
  // rust: from the rim inwards, down from the screws, in spots
  const im = g.getImageData(0, 0, W, H), D = im.data, sc = [[36, 34], [W - 36, 34], [36, H - 34], [W - 36, H - 34]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = M(x, y, W - 1 - x, H - 1 - y), n = noise(x / 15, y / 15) * 0.6 + noise(x / 4.5, y / 4.5) * 0.4; let r = step(34, 4, d) * 0.5 + n - 0.82; r = Math.max(r, noise(x / 38 + 7, y / 38) + n * 0.7 - 1.2);
    for (const [i, [a, b]] of sc.entries()) { const run = y - b, l = 40 + 30 * noise(i * 7.3, 2); r = Math.max(r, step(20, 7, Math.hypot(x - a, y - b)) * 0.75 + n - 0.62); if (run > 0 && run < l) r = Math.max(r, (1 - run / l) * step(8, 1, Math.abs(x - a)) * 0.5 + n * 0.22 - 0.14); }
    const t = step(0.02, 0.24, r), k = (y * W + x) * 4, gr = 0.8 + 0.2 * noise(x / 40, y / 30); for (let q = 0; q < 3; q++) { const v = D[k + q] * gr, u = [138, 78, 36][q], s = [72, 38, 20][q]; D[k + q] = (v + (u - v) * step(0, 0.55, t) * 0.9) * (1 - step(0.45, 1, t) * n) + s * step(0.45, 1, t) * n; } }
  g.putImageData(im, 0, 0); for (const [a, b] of sc) { g.fillStyle = '#6e675d'; g.beginPath(); g.arc(a, b, 6.5, 0, 7); g.fill(); g.strokeStyle = '#2a2520'; g.lineWidth = 2; g.beginPath(); g.moveTo(a - 5, b); g.lineTo(a + 5, b); g.stroke(); }
  pic = new THREE.CanvasTexture(c); pic.flipY = false; pic.colorSpace = THREE.SRGBColorSpace; pic.anisotropy = 4; return pic;
}
