// Four old town houses made in code (they replace the half-timbered ones of the medieval pack): plastered walls on a stone plinth,
// windows set back in their reveals with frames, sills and shutters, tiled roofs with dormers, gutters and chimneys. Same names and
// sizes as before, so the towns are laid out exactly as they were. One mesh per material: wall, roof, stone, trim (painted wood and metal), glass.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const WHITE = 0xd8d3c4, IRON = 0x2b2d2c, ZINC = 0x6f7675, STONE = 0xb9b4a8, OAK = 0x6a4a30;

// ---------------------------------------------------------------- materials
let MATS = null;
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
const tx = (c, col = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (col) t.colorSpace = THREE.SRGBColorSpace; return t; };
// a soft spot or streak that repeats over the edges
function spot(g, n, x, y, rx, ry, col, a) { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const X = x + i * n, Y = y + j * n; if (X + rx < 0 || X - rx > n || Y + ry < 0 || Y - ry > n) continue; g.save(); g.translate(X, Y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); } }
export const TILES = [12, 10]; // columns and rows of pantiles in the roof texture (2.6 x 3.2 m)
const CELL = { plain: [0, 0, 128, 128], shutter: [128, 0, 256, 256], door: [256, 0, 384, 256], board: [384, 0, 512, 256], garage: [0, 128, 128, 256] }; // (pixels of the 512 x 256 trim sheet)
function materials() {
  if (MATS) return MATS; const R = rnd(4711), N = 512;
  // plaster: the photo, with stains and rain streaks painted over it once it has loaded
  const wall = canvas(N, N, () => {}), dress = img => { const g = wall.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#d9d5ce'; g.fillRect(0, 0, N, N); if (img) for (const i of [0, 1]) for (const j of [0, 1]) g.drawImage(img, i * N / 2, j * N / 2, N / 2, N / 2);
    const r = rnd(99); g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 34; i++) spot(g, N, r() * N, r() * N, 30 + r() * 90, 25 + r() * 70, r() < 0.5 ? '150,138,118' : '176,170,160', 0.12 + r() * 0.16); for (let i = 0; i < 46; i++) spot(g, N, r() * N, r() * N, 2 + r() * 7, 40 + r() * 130, '110,102,90', 0.1 + r() * 0.2);
    g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 9; i++) spot(g, N, r() * N, r() * N, 14 + r() * 34, 10 + r() * 22, '236,232,222', 0.35); // patched places
    g.strokeStyle = 'rgba(70,62,52,.32)'; g.lineWidth = 0.8; for (let i = 0; i < 7; i++) { let x = r() * N, y = r() * N; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += (r() - 0.5) * 16, y += 5 + r() * 11); g.stroke(); } };
  dress(null); const wallT = tx(wall); { const im = new Image(); im.onload = () => { dress(im); wallT.needsUpdate = true; }; im.src = 'assets/tex/plaster.jpg'; }
  // pantiles: every tile a little different, its round back lit, the row above throwing a shadow on it
  const [cx, cy] = TILES, tw = N / cx, th = N / cy, tone = Array.from({ length: cx * cy }, R);
  const paint = bump => canvas(N, N, g => { const I = g.createImageData(N, N), D = I.data, r = rnd(5); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = Math.floor(x / tw), j = Math.floor(y / th), u = x / tw - i, v = y / th - j, q = tone[j * cx + i], w = u < 0.7 ? Math.sin(u / 0.7 * Math.PI) : -0.55 * Math.sin((u - 0.7) / 0.3 * Math.PI), k = (y * N + x) * 4; // v: 0 at the row above, 1 at the tile's lower edge
      if (bump) { const h = 105 + w * 70 + v * 62; D[k] = D[k + 1] = D[k + 2] = h; } else { const l = (0.8 + w * 0.2) * (v < 0.13 ? 0.52 + v * 3 : v > 0.94 ? 1.13 : 0.92) * (0.74 + q * 0.42) * (0.94 + r() * 0.12), old = tone[(j * cx + i + 37) % (cx * cy)] > 0.86 ? 0.72 : 1; D[k] = 176 * l * old; D[k + 1] = (92 + q * 16) * l * old; D[k + 2] = (66 + q * 14) * l * old; } D[k + 3] = 255; } g.putImageData(I, 0, 0);
    if (!bump) { const r = rnd(31); g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 26; i++) spot(g, N, r() * N, r() * N, 20 + r() * 70, 30 + r() * 90, r() < 0.45 ? '128,134,96' : '130,116,104', 0.25 + r() * 0.3); } });
  // the trim sheet: painted wood, a louvred shutter, a panelled door, boarding, a garage door
  const trim = canvas(N, N / 2, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, N, N / 2); const r = rnd(8), sh = (x, y, w, h, a) => { g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(x, y, w, h); }, li = (x, y, w, h, a) => { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, y, w, h); };
    g.fillStyle = '#e4e4e4'; g.fillRect(128, 0, 384, 256); g.fillRect(0, 128, 128, 128);
    for (const [y0, y1] of [[14, 118], [138, 242]]) { sh(140, y0, 104, y1 - y0, 0.34); for (let y = y0 + 2; y < y1 - 5; y += 8) { li(142, y, 100, 4, 0.72); sh(142, y + 5, 100, 2.5, 0.35); } } sh(128, 0, 2, 256, 0.4); sh(254, 0, 2, 256, 0.4); for (const y of [40, 214]) sh(128, y, 10, 5, 0.5);
    for (const x of [268, 326]) for (const [y0, y1] of [[14, 96], [112, 176], [190, 242]]) { sh(x, y0, 46, y1 - y0, 0.42); g.fillStyle = y0 < 20 ? '#3b4546' : '#dcdcdc'; g.fillRect(x + 4, y0 + 4, 40, y1 - y0 - 6); if (y0 >= 20) { li(x + 9, y0 + 9, 30, 2, 0.6); sh(x + 9, y1 - 9, 30, 2, 0.3); } } sh(319, 0, 2, 256, 0.55); sh(324, 128, 5, 12, 0.7);
    for (let x = 384; x < 512; x += 16) { sh(x, 0, 2, 256, 0.5); li(x + 3, 0, 2, 256, 0.3); sh(x + 2, 0, 14, 256, r() * 0.2); for (let i = 0; i < 4; i++) sh(x + 3 + r() * 10, r() * 200, 1, 20 + r() * 50, 0.18); }
    for (let y = 128; y < 256; y += 21) { sh(0, y, 128, 2.5, 0.5); li(0, y + 3, 128, 1.5, 0.4); }
    for (let i = 0; i < 260; i++) sh(r() * N, r() * 256, 1 + r() * 1.5, 2 + r() * 9, 0.05 + r() * 0.12); });
  // panes, four sorts: dark room, net curtains, drawn curtain, blind; every one with the sky in its upper part
  const glass = canvas(N, 128, g => { for (let i = 0; i < 4; i++) { const x = i * 128, q = g.createLinearGradient(x, 0, x + 50, 128); q.addColorStop(0, '#5d6a70'); q.addColorStop(0.45, '#2c3436'); q.addColorStop(1, '#171b1c'); g.fillStyle = q; g.fillRect(x, 0, 128, 128);
      if (i === 1 || i === 2) { const w = i === 1 ? 34 : 56; for (const s of [0, 1]) for (let k = 0; k < w; k += 5) { g.fillStyle = `rgba(${k % 10 ? '172,166,150' : '134,128,114'},${i === 1 ? 0.62 : 0.8})`; g.fillRect(s ? x + 127 - k : x + k, 0, 5, 128); } } if (i === 3) for (let y = 0; y < 62; y += 5) { g.fillStyle = y % 10 ? 'rgba(168,158,132,.85)' : 'rgba(126,118,98,.85)'; g.fillRect(x, y, 128, 5); }
      g.fillStyle = 'rgba(190,205,212,.10)'; g.beginPath(); g.moveTo(x + 14, 0); g.lineTo(x + 60, 0); g.lineTo(x + 8, 128); g.lineTo(x, 128); g.lineTo(x, 34); g.fill(); } });
  const std = (o, name, env = 0.35) => Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, shadowSide: THREE.DoubleSide, ...o }), { envMapIntensity: env, name });
  const stone = new THREE.TextureLoader().load('assets/tex/stone.jpg'); stone.colorSpace = THREE.SRGBColorSpace; stone.wrapS = stone.wrapT = THREE.RepeatWrapping; stone.anisotropy = 4;
  const T = tx(trim), gl = tx(glass), rf = tx(paint(false)), rb = tx(paint(true), false);
  return (MATS = { wall: std({ map: wallT, bumpMap: wallT, bumpScale: 1.2 }, 'house-wall'), roof: std({ map: rf, bumpMap: rb, bumpScale: 5, roughness: 0.86 }, 'house-roof'), stone: std({ map: stone, bumpMap: stone, bumpScale: 2 }, 'house-stone'), trim: std({ map: T, roughness: 0.68 }, 'house-trim'), glass: std({ map: gl, roughness: 0.12 }, 'house-glass', 1.1) });
}

// ---------------------------------------------------------------- the kit
const SCALE = { wall: [6, 6], stone: [2.4, 2.4], roof: [2.6, 3.2] };
class House {
  constructor(seed, tiles = 0xffffff) { this.l = {}; this.R = rnd(seed); this.tiles = tiles; }
  push(m, pos, uv, col) { const L = this.l[m] || (this.l[m] = { p: [], u: [], c: [] }); L.p.push(...pos); L.u.push(...uv); L.c.push(...col); return this; }
  // a flat polygon (corners counter-clockwise seen from outside); uv(p): texture place; shade(p): 0..1
  poly(m, c, pts, uv, shade = () => 1, holes = []) {
    const [r, g, b] = Array.isArray(c) ? c : rgb(c), n = pts[1].clone().sub(pts[0]).cross(pts[pts.length - 1].clone().sub(pts[0])).normalize(), x = pts[1].clone().sub(pts[0]).normalize(), y = n.clone().cross(x), f = p => new THREE.Vector2(p.clone().sub(pts[0]).dot(x), p.clone().sub(pts[0]).dot(y));
    const A = [...pts, ...holes.flat()], T = A.length === 4 ? [[0, 1, 2], [0, 2, 3]] : A.length === 3 ? [[0, 1, 2]] : THREE.ShapeUtils.triangulateShape(pts.map(f), holes.map(h => h.map(f))), P = [], U = [], C = [];
    for (const t of T) for (const i of t) { const p = A[i], s = shade(p); P.push(p.x, p.y, p.z); U.push(...uv(p, i)); C.push(r * s, g * s, b * s); } return this.push(m, P, U, C);
  }
  // one side of the house: F = { o, u, n } a point on the ground, the way to the right seen from outside, the way out. All that is put on it is given as u, y and d (out of the wall)
  at(F, u, y, d = 0) { return V(F.o.x + F.u.x * u + F.n.x * d, y, F.o.z + F.u.z * u + F.n.z * d); }
  uvm(m, F) { const [a, b] = SCALE[m] || [1, 1]; return p => [(p.x * F.u.x + p.z * F.u.z + (F.k || 0)) / a, p.y / b]; }
  // dirt: darker at the foot, under the eaves and round the openings' lower corners
  grime(top) { return p => Math.min(1, 0.7 + 0.3 * Math.min(1, Math.max(0, p.y - 0.4) / 1.5)) * (top && p.y > top - 0.05 ? 0.8 : 1); }
  // a wall with openings: line = outline as [u, y], holes = [{ u, y, w, h, arch }]; reveals r deep
  wall(F, c, line, holes = [], { m = 'wall', r = 0.2, top = 0 } = {}) {
    const sh = this.grime(top), O = holes.map(h => this.ring(h)), uv = this.uvm(m, F); this.poly(m, c, line.map(([u, y]) => this.at(F, u, y)), uv, sh, O.map(q => q.map(([u, y]) => this.at(F, u, y)).reverse()));
    for (const q of O) q.forEach(([u, y], i) => { const [v, z] = q[(i + 1) % q.length], a = this.at(F, u, y), b = this.at(F, v, z), a1 = this.at(F, u, y, -r), b1 = this.at(F, v, z, -r); this.poly(m, c, [a, b, b1, a1], p => [(p.x + p.z) / 6, p.y / 6], () => z > y + 0.01 || z < y - 0.01 ? 0.72 : u > v ? 0.5 : 0.9); }); return this;
  }
  ring({ u, y, w, h, arch = 0 }) { const a = w / 2, q = [[u - a, y], [u + a, y], [u + a, y + h - arch]]; if (arch) for (let i = 1; i < 6; i++) { const t = i / 6 * Math.PI; q.push([u + Math.cos(t) * a, y + h - arch + Math.sin(t) * arch]); } q.push([u - a, y + h - arch]); return q; }
  // a box on the wall from d0 to d1 (its back is left out). cell: part of the trim sheet, or null
  bar(F, m, c, u0, u1, y0, y1, d0, d1, cell = 'plain', sides = true) {
    const A = (u, y, d) => this.at(F, u, y, d), k = CELL[cell], fr = m === 'trim' ? (cell === 'plain' ? (p, i) => [0.05 + 0.1 * (i % 2), 0.7 + 0.1 * (i >> 1)] : (p, i) => [[k[0], k[2], k[2], k[0]][i] / 512, 1 - [k[3], k[3], k[1], k[1]][i] / 256]) : this.uvm(m, F), pl = m === 'trim' ? (p, i) => [0.05 + 0.1 * (i % 2), 0.7 + 0.1 * (i >> 1)] : p => [(p.x + p.z) / 2.4, p.y / 2.4], g = m === 'trim' ? () => 1 : this.grime(0), q = f => p => g(p) * f;
    this.poly(m, c, [A(u0, y0, d1), A(u1, y0, d1), A(u1, y1, d1), A(u0, y1, d1)], fr, g); if (!sides) return this;
    this.poly(m, c, [A(u1, y0, d1), A(u1, y0, d0), A(u1, y1, d0), A(u1, y1, d1)], pl, q(0.86)); this.poly(m, c, [A(u0, y0, d0), A(u0, y0, d1), A(u0, y1, d1), A(u0, y1, d0)], pl, q(0.86));
    this.poly(m, c, [A(u0, y1, d1), A(u1, y1, d1), A(u1, y1, d0), A(u0, y1, d0)], pl, g); return this.poly(m, c, [A(u0, y0, d0), A(u1, y0, d0), A(u1, y0, d1), A(u0, y0, d1)], pl, q(0.6));
  }
  box(m, c, x0, x1, y0, y1, z0, z1, cell) { return this.bar({ o: V(0, 0, 0), u: V(1, 0, 0), n: V(0, 0, 1) }, m, c, x0, x1, y0, y1, z0, z1, cell).poly(m, c, [V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0)], m === 'trim' ? (p, i) => [0.05 + 0.1 * (i % 2), 0.8] : p => [p.x / 2.4, p.y / 2.4], () => 0.9); }
  pane(F, h, d = -0.17) { const s = Math.floor(this.R() * 4) / 4, { u, y, w } = h, a = w / 2; return this.poly('glass', 0xffffff, [this.at(F, u - a, y, d), this.at(F, u + a, y, d), this.at(F, u + a, y + h.h, d), this.at(F, u - a, y + h.h, d)], (p, i) => [s + (i === 1 || i === 2 ? 0.247 : 0.003), i > 1 ? 0.99 : 0.01], () => 0.95 + this.R() * 0.05); }
  // what goes into an opening: pane, frame, bars, sill, a moulded surround, shutters
  window(F, h, { frame = WHITE, shut = 0, sur = 0, sill = STONE, bars = 1, cross = 0.68, key = 0 } = {}) {
    const { u, y, w, h: H, arch = 0 } = h, a = w / 2, t = 0.07, D = -0.17, E = -0.1; this.pane(F, h, D);
    this.bar(F, 'trim', frame, u - a, u - a + t, y, y + H, D, E).bar(F, 'trim', frame, u + a - t, u + a, y, y + H, D, E).bar(F, 'trim', frame, u - a, u + a, y, y + t, D, E).bar(F, 'trim', frame, u - a, u + a, y + H - t - arch * 0.12, y + H, D, E);
    for (let i = 1; i <= bars; i++) this.bar(F, 'trim', frame, u - a + i * w / (bars + 1) - 0.035, u - a + i * w / (bars + 1) + 0.035, y + t, y + H - t, D, E + 0.015); if (cross) this.bar(F, 'trim', frame, u - a + t, u + a - t, y + H * cross - 0.03, y + H * cross + 0.03, D, E);
    if (sill) this.bar(F, 'trim', sill, u - a - 0.12, u + a + 0.12, y - 0.1, y, -0.1, 0.12);
    if (sur) { const b = 0.15; for (const s of [-1, 1]) this.bar(F, 'trim', sur, s < 0 ? u - a - b : u + a, s < 0 ? u - a : u + a + b, y, y + H, 0, 0.045); this.bar(F, 'trim', sur, u - a - b, u + a + b, y + H, y + H + 0.18, 0, 0.055); if (key) this.bar(F, 'trim', sur, u - a - b - 0.06, u + a + b + 0.06, y + H + 0.18, y + H + 0.27, 0, 0.16); }
    if (shut) { const o = a + (sur ? 0.17 : 0.03), W = a + 0.02; for (const s of [-1, 1]) this.bar(F, 'trim', shut, s < 0 ? u - o - W : u + o, s < 0 ? u - o : u + o + W, y - 0.02, y + H + 0.02, 0.05, 0.095, 'shutter'); } return this;
  }
  door(F, h, c, { sur = STONE, steps = 2, base = 0.6, light = 0.45 } = {}) { const { u, y, w, h: H } = h, a = w / 2, y1 = y + H - light; this.bar(F, 'trim', c, u - a, u + a, y, y1, -0.2, -0.12, 'door', false); if (light) { this.pane(F, { u, y: y1, w, h: light }).bar(F, 'trim', c, u - a, u + a, y1, y1 + 0.08, -0.18, -0.07); }
    const b = 0.22; for (const s of [-1, 1]) this.bar(F, 'trim', sur, s < 0 ? u - a - b : u + a, s < 0 ? u - a : u + a + b, y - base, y + H, 0, 0.07); this.bar(F, 'trim', sur, u - a - b - 0.06, u + a + b + 0.06, y + H, y + H + 0.26, 0, 0.12);
    for (let i = 0; i < steps; i++) this.bar(F, 'trim', STONE, u - a - 0.3, u + a + 0.3, i * base / steps, (i + 1) * base / steps, -0.2, 0.18 + 0.27 * (steps - 1 - i)); return this; }
  // a roof surface: outer corners from the eave (left, right) up; tiles run up the slope. A board of thickness t under it
  slope(pts, c = this.tiles, t = 0.14) {
    const n = pts[1].clone().sub(pts[0]).cross(pts[pts.length - 1].clone().sub(pts[0])).normalize(), e = V(0, 1, 0).cross(n).normalize(), up = n.clone().cross(e), y0 = Math.min(...pts.map(p => p.y)), h = Math.max(...pts.map(p => p.y)) - y0;
    this.poly('roof', c, pts, p => [p.dot(e) / SCALE.roof[0], p.dot(up) / SCALE.roof[1]], p => 0.86 + 0.14 * (p.y - y0) / (h || 1)); const Q = pts.map(p => p.clone().addScaledVector(n, -t)), pl = (p, i) => [0.05 + 0.1 * (i % 2), 0.8];
    this.poly('trim', 0x4a3b2c, Q.slice().reverse(), pl, () => 0.8); pts.forEach((p, i) => { const j = (i + 1) % pts.length; this.poly('trim', 0x5b4a38, [Q[i], Q[j], pts[j], p], pl); }); return this;
  }
  ridge(a, b, r = 0.13) { const d = b.clone().sub(a), L = d.length(); d.normalize(); const s = V(0, 1, 0).cross(d).normalize(), up = d.clone().cross(s), P = [0, 1, 2, 3, 4].map(i => { const t = i / 4 * Math.PI; return s.clone().multiplyScalar(Math.cos(t) * r * 1.35).addScaledVector(up, Math.sin(t) * r - 0.03); });
    for (let i = 0; i < 4; i++) this.poly('roof', this.tiles, [a.clone().add(P[i]), a.clone().add(P[i + 1]), b.clone().add(P[i + 1]), b.clone().add(P[i])], (p, k) => [(i + (k === 1 || k === 2 ? 1 : 0)) / 24, (k > 1 ? L : 0) / 3.2], () => 0.8 + 0.1 * i); for (const [q, o] of [[a, 1], [b, 0]]) { const l = P.map(p => q.clone().add(p)); this.poly('roof', 0xa89080, o ? l.reverse() : l, p => [p.y / 9, p.x / 9]); } return this; }
  // round pipe between two points
  pipe(c, a, b, r = 0.055, n = 6) { const d = b.clone().sub(a).normalize(), s = (Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).cross(d).normalize(), t = d.clone().cross(s), P = Array.from({ length: n }, (_, i) => s.clone().multiplyScalar(Math.cos(i / n * 6.2832) * r).addScaledVector(t, Math.sin(i / n * 6.2832) * r)); for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.poly('trim', c, [a.clone().add(P[i]), a.clone().add(P[j]), b.clone().add(P[j]), b.clone().add(P[i])], (p, k) => [0.05 + 0.1 * (k % 2), 0.8]); } return this; }
  gutter(a, b, down = [], y0 = 0) { this.pipe(ZINC, a, b, 0.075); for (const [p, q] of down) this.pipe(ZINC, p, q, 0.055).pipe(ZINC, q, V(q.x, y0 + 0.15, q.z), 0.055); return this; }
  chimney(x, z, y0, y1, w = 0.8, d = 0.6, pots = 2) { this.box('wall', 0xa8705a, x - w / 2, x + w / 2, y0, y1 - 0.5, z - d / 2, z + d / 2).box('trim', STONE, x - w / 2 - 0.08, x + w / 2 + 0.08, y1 - 0.5, y1 - 0.38, z - d / 2 - 0.08, z + d / 2 + 0.08); for (let i = 0; i < pots; i++) { const X = x + (i - (pots - 1) / 2) * w / pots; this.pipe(0x9a5a40, V(X, y1 - 0.4, z), V(X, y1, z), 0.12, 8); } return this; }
  rail(F, u0, u1, y, d, h = 0.95) { const c = IRON; for (const [a, b, s] of [[u0, u1, 0], [u0, u0, 1], [u1, u1, 1]]) if (!s) { this.bar(F, 'trim', c, a, b, y + h - 0.05, y + h, d - 0.05, d).bar(F, 'trim', c, a, b, y + 0.06, y + 0.1, d - 0.04, d); const n = Math.round((b - a) / 0.16); for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; this.bar(F, 'trim', c, u - 0.012, u + 0.012, y + 0.08, y + h, d - 0.03, d - 0.005, 'plain', false).poly('trim', c, [this.at(F, u + 0.012, y + 0.08, d - 0.03), this.at(F, u - 0.012, y + 0.08, d - 0.03), this.at(F, u - 0.012, y + h, d - 0.03), this.at(F, u + 0.012, y + h, d - 0.03)], () => [0.1, 0.8]); } } else this.bar(F, 'trim', c, a - 0.025, a + 0.025, y + h - 0.05, y + h, 0, d).bar(F, 'trim', c, a - 0.02, a + 0.02, y, y + h, d - 0.04, d).bar(F, 'trim', c, a - 0.015, a + 0.015, y + 0.06, y + 0.1, 0, d); return this; }
  // a dormer with its own gable: x its middle, zf its face, y0 its foot, w wide, hw to its eaves; back: the way in to the main roof; s: +1 front, -1 rear
  dormer(x, zf, y0, w, hw, back, s, c, o) { const a = w / 2, F = { o: V(x, 0, zf), u: V(s, 0, 0), n: V(0, 0, s) }, rise = a * 0.85, W = { u: 0, y: y0 + 0.32, w: w - 0.62, h: hw - 0.42 }, z1 = zf - s * back;
    this.wall(F, c, [[-a, y0], [a, y0], [a, y0 + hw], [0, y0 + hw + rise], [-a, y0 + hw]], [W]).window(F, W, { ...o, shut: 0, sill: STONE, cross: 0 });
    for (const q of [1, -1]) { const G = { o: V(x + q * a, 0, 0), u: V(0, 0, -q), n: V(q, 0, 0) }, L = [zf, z1].map(z => -q * z).sort((m, n) => m - n); this.wall(G, c, [[L[0], y0 - 0.6], [L[1], y0 - 0.6], [L[1], y0 + hw], [L[0], y0 + hw]]); }
    const e = 0.16, k = 0.85, E = zf + s * 0.2, l = V(x - a - e, y0 + hw - e * k + 0.1, 0), r = V(x + a + e, l.y, 0), t = V(x, y0 + hw + rise + 0.1, 0), z = (p, q) => V(p.x, p.y, q), lo = Math.min(E, z1), hi = Math.max(E, z1);
    return this.slope([z(l, lo), z(l, hi), z(t, hi), z(t, lo)], undefined, 0.09).slope([z(r, hi), z(r, lo), z(t, lo), z(t, hi)], undefined, 0.09).ridge(z(t, lo), z(t, hi), 0.09); }
  quoins(x, z, y0, y1, c) { for (const s of [1, -1]) for (const t of [1, -1]) { const Fz = { o: V(s * x, 0, t > 0 ? z[1] : z[0]), u: V(t, 0, 0), n: V(0, 0, t) }, Fx = { o: V(s * x, 0, t > 0 ? z[1] : z[0]), u: V(0, 0, -s), n: V(s, 0, 0) }; for (let y = y0, i = 0; y < y1 - 0.2; y += 0.42, i++) { const w = i % 2 ? 0.3 : 0.55, v = i % 2 ? 0.55 : 0.3, a = s * t > 0 ? [-w, 0.04] : [-0.04, w], b = s * t > 0 ? [-0.04, v] : [-v, 0.04]; this.bar(Fz, 'trim', c, a[0], a[1], y, y + 0.38, 0, 0.045).bar(Fx, 'trim', c, b[0], b[1], y, y + 0.38, 0, 0.045); } } return this; }
  out() { const M = materials(); return Object.keys(this.l).map(k => { const g = new THREE.BufferGeometry(), L = this.l[k]; g.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(L.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(L.c, 3)); g.computeVertexNormals(); return { g, m: M[k] }; }); }
}
// the four sides of a box-shaped house
const sides = (x, z0, z1) => ({ f: { o: V(0, 0, z1), u: V(1, 0, 0), n: V(0, 0, 1) }, b: { o: V(0, 0, z0), u: V(-1, 0, 0), n: V(0, 0, -1), k: 1.7 }, r: { o: V(x, 0, 0), u: V(0, 0, -1), n: V(1, 0, 0), k: 3.1 }, l: { o: V(-x, 0, 0), u: V(0, 0, 1), n: V(-1, 0, 0), k: 4.4 } });
// roof over x -X..X: ridge along x. zr its place, e how far the eaves reach past the walls z0..z1; k rise per metre
function gabled(H, x, z0, z1, eave, k, { ez = 0.45, ex = 0.35 } = {}) { const zr = (z0 + z1) / 2, half = (z1 - z0) / 2, top = eave + half * k + 0.16, lo = eave - ez * k + 0.16, X = x + ex; H.slope([V(-X, lo, z1 + ez), V(X, lo, z1 + ez), V(X, top, zr), V(-X, top, zr)]).slope([V(X, lo, z0 - ez), V(-X, lo, z0 - ez), V(-X, top, zr), V(X, top, zr)]).ridge(V(-X, top, zr), V(X, top, zr)); return top; }
const plinth = (H, S, hx, z0, z1, h, skip = []) => { for (const [k, a] of [['f', hx], ['b', hx], ['r', 0], ['l', 0]]) { const F = S[k], u0 = a ? -a - 0.06 : k === 'r' ? -z1 - 0.06 : z0 - 0.06, u1 = a ? a + 0.06 : k === 'r' ? -z0 + 0.06 : z1 + 0.06; let u = u0; for (const [p, q] of k === 'f' ? skip : []) { H.bar(F, 'stone', STONE, u, p, 0, h, 0, 0.06); u = q; } H.bar(F, 'stone', STONE, u, u1, 0, h, 0, 0.06); } };
const band = (H, S, hx, z0, z1, y0, y1, d, c) => { for (const [k, a] of [['f', 1], ['b', 1], ['r', 0], ['l', 0]]) H.bar(S[k], 'trim', c, a ? -hx - d : k === 'r' ? -z1 - d : z0 - d, a ? hx + d : k === 'r' ? -z0 + d : z1 + d, y0, y1, 0, d); };

export const HOUSES = {
  // a long two-storey house with dormers, ochre plaster, green shutters
  'house-a': { solid: [[-7.8, -3.7, 7.8, 3.7, 7], [-1.1, 3.7, 1.1, 4.2, 0.6]], make() {
    const H = new House(11, 0xe6d6ca), x = 7.8, z0 = -3.7, z1 = 3.7, S = sides(x, z0, z1), C = 0xd2b27c, T = 0xd9cfb8, SH = 0x4d6350, e = 6.5, k = 1.05, U = [-6.2, -3.5, 0, 3.5, 6.2], w = (u, y, h, W = 1.05) => ({ u, y, w: W, h }), D = { u: 0, y: 0.6, w: 1.2, h: 2.65 };
    const lo = U.filter(u => u).map(u => w(u, 1.35, 1.65)), hi = U.map(u => w(u, 4.35, 1.6)), bk = [-5.6, -1.9, 1.9, 5.6].flatMap(u => [w(u, 1.35, 1.55), w(u, 4.35, 1.5)]), box = X => [[-X, 0], [X, 0], [X, e], [-X, e]];
    H.wall(S.f, C, box(x), [...lo, ...hi, D]).door(S.f, D, 0x5a3a28); for (const q of [...lo, ...hi]) H.window(S.f, q, { shut: SH, sur: T }); H.wall(S.b, C, box(x), bk); for (const q of bk) H.window(S.b, q, { sur: T });
    for (const s of ['r', 'l']) { const g = [w(0, 7.3, 1.35, 0.95), w(-1.7, 4.35, 1.5), w(1.7, 4.35, 1.5), w(1.7, 1.35, 1.55)]; H.wall(S[s], C, [[z0, 0], [z1, 0], [z1, e], [0, e + 3.7 * k], [z0, e]], g); for (const q of g) H.window(S[s], q, { sur: T }); }
    plinth(H, S, x, z0, z1, 0.6, [[-0.82, 0.82]]); band(H, S, x, z0, z1, 3.72, 3.92, 0.07, T); for (const s of ['f', 'b']) H.bar(S[s], 'trim', T, -x, x, e - 0.42, e - 0.12, 0, 0.14);
    const top = gabled(H, x, z0, z1, e, k); for (const u of [-4.6, 0, 4.6]) H.dormer(u, 2.75, 7.45, 1.5, 1.35, 2.4, 1, C, { sur: 0 }); for (const u of [-3.4, 3.4]) H.dormer(u, -2.75, 7.45, 1.5, 1.35, 2.4, -1, C, { sur: 0 });
    const g = e - 0.45 * k + 0.06; for (const s of [1, -1]) H.gutter(V(-x - 0.3, g, s * 4.2), V(x + 0.3, g, s * 4.2), [-1, 1].map(q => [V(q * (x - 0.15), g, s * 4.2), V(q * (x - 0.15), g - 0.6, s * 3.82)]));
    H.bar(S.f, 'trim', IRON, -1.15, 1.15, 3.42, 3.5, 0, 0.5); return H.chimney(-5.9, 0.7, 9, 12.3).chimney(5.9, -0.7, 9, 12.2).out(); } },
  // a low family house: stone ground floor, big front gable with boarding
  'house-b': { solid: [[-6.35, -4.2, 6.35, 4.2, 6], [2.6, 4.2, 4.6, 4.6, 0.4]], make() {
    const H = new House(23, 0xc9b0a4), x = 6.35, z0 = -4.2, z1 = 4.2, S = sides(x, z0, z1), C = 0xd8d2c2, T = 0xcfc8b8, SH = 0x7a3b30, e = 3.3, k = 1.0, w = (u, y, h, W = 1.15) => ({ u, y, w: W, h }), D = { u: 3.6, y: 0.4, w: 1.15, h: 2.4 };
    const f = [w(-2.6, 1.15, 1.45, 1.5), w(-0.2, 1.15, 1.45, 1.5), w(5.5, 1.35, 1.0, 0.75)], fg = [w(-2.2, 4.0, 1.4, 1.05), w(-0.6, 4.0, 1.4, 1.05), { u: -1.4, y: 5.95, w: 0.7, h: 0.75, arch: 0.35 }], b = [-4.7, -1.6, 1.6, 4.7].map(u => w(u, 1.15, 1.4));
    H.wall(S.f, C, [[-x, 0], [x, 0], [x, e], [1.1, e], [1.1, 5.1], [-1.4, 7.5], [-3.9, 5.1], [-3.9, e], [-x, e]], [...f, ...fg, D]).door(S.f, D, 0x3f5147, { base: 0.4, light: 0 }); for (const q of f) H.window(S.f, q, { shut: q.u < 5 ? SH : 0, bars: q.w > 1.2 ? 2 : 1 }); for (const q of fg) H.window(S.f, q, { shut: q.arch ? 0 : SH, cross: q.arch ? 0 : 0.68 });
    for (let i = 0; i < 12; i++) { const u0 = -3.5 + i * 0.35, u1 = u0 + 0.35, Y = u => 7.5 - Math.abs(u + 1.4) * 0.96 - 0.25; if (Math.abs(u0 + 1.4 + 0.17) < 0.55) continue; const a = 5.62; if (Math.min(Y(u0), Y(u1)) < a) continue; H.poly('trim', OAK, [H.at(S.f, u0, a, 0.05), H.at(S.f, u1, a, 0.05), H.at(S.f, u1, Y(u1), 0.05), H.at(S.f, u0, Y(u0), 0.05)], (p, q) => [(390 + i % 7 * 16 + (q === 1 || q === 2 ? 15 : 0)) / 512, q > 1 ? 0.95 : 0.1]); } H.bar(S.f, 'trim', OAK, -3.85, 1.05, 5.45, 5.62, 0, 0.1);
    H.wall(S.b, C, [[-x, 0], [x, 0], [x, e], [-x, e]], b); for (const q of b) H.window(S.b, q);
    for (const s of ['r', 'l']) { const g = [w(-1.6, 1.15, 1.4), w(1.6, 1.15, 1.4), w(-1.0, 4.0, 1.35, 0.95), w(1.0, 4.0, 1.35, 0.95)]; H.wall(S[s], C, [[z0, 0], [z1, 0], [z1, e], [0, e + 4.2 * k], [z0, e]], g); for (const q of g) H.window(S[s], q, { shut: q.y > 3 ? 0 : SH }); }
    plinth(H, S, x, z0, z1, 0.75, [[2.8, 4.4]]); const top = gabled(H, x, z0, z1, e, k, { ez: 0.5, ex: 0.38 });
    for (const q of [1, -1]) { const X = -1.4 + q * 2.5, G = { o: V(X, 0, 0), u: V(0, 0, -q), n: V(q, 0, 0) }; H.wall(G, C, q > 0 ? [[-z1, 3], [-1.2, 3], [-1.2, 5.1], [-z1, 5.1]] : [[1.2, 3], [z1, 3], [z1, 5.1], [1.2, 5.1]]); }
    { const Y = 7.5 + 0.14, lo = 5.1 - 0.35 * 0.96 + 0.14, zf = z1 + 0.42, zb = 0.1, a = -1.4 - 2.85, r = -1.4 + 2.85; H.slope([V(a, lo, zb), V(a, lo, zf), V(-1.4, Y, zf), V(-1.4, Y, zb)]).slope([V(r, lo, zf), V(r, lo, zb), V(-1.4, Y, zb), V(-1.4, Y, zf)]).ridge(V(-1.4, Y, zb), V(-1.4, Y, zf)); }
    H.dormer(4.1, 2.6, 5.0, 1.5, 1.3, 2.4, 1, C, {}); for (const u of [-3.2, 0, 3.2]) H.dormer(u, -2.6, 5.0, 1.5, 1.3, 2.4, -1, C, {});
    H.slope([V(2.6, 2.95, 4.72), V(4.6, 2.95, 4.72), V(4.6, 3.35, z1), V(2.6, 3.35, z1)], undefined, 0.08); for (const u of [2.75, 4.45]) H.bar(S.f, 'trim', OAK, u - 0.05, u + 0.05, 2.35, 3, 0, 0.42);
    const g = e - 0.5 * k + 0.06; H.gutter(V(-x - 0.3, g, -4.7), V(x + 0.3, g, -4.7), [-1, 1].map(q => [V(q * (x - 0.15), g, -4.7), V(q * (x - 0.15), g - 0.6, -4.32)])).gutter(V(1.5, g, 4.7), V(x + 0.3, g, 4.7), [[V(x - 0.15, g, 4.7), V(x - 0.15, g - 0.6, 4.32)]]).gutter(V(-x - 0.3, g, 4.7), V(-4.2, g, 4.7), [[V(-x + 0.15, g, 4.7), V(-x + 0.15, g - 0.6, 4.32)]]);
    return H.chimney(3.6, -0.6, 6, 8.9, 0.9, 0.6).out(); } },
  // a three-storey town house: rusticated ground floor, moulded windows, balcony, cornice
  'house-c': { solid: [[-6.15, -3.75, 6.15, 3.75, 10.5]], make() {
    const H = new House(37, 0xa08f8a), x = 6.15, z0 = -3.75, z1 = 3.75, S = sides(x, z0, z1), C = 0xb9826a, T = 0xddd4c0, e = 10.1, k = 0.95, U = [-4.6, -2.3, 0, 2.3, 4.6], w = (u, y, h, W = 1.05) => ({ u, y, w: W, h }), D = { u: 0, y: 0.45, w: 1.4, h: 2.9 };
    const g0 = U.filter(u => u).map(u => ({ u, y: 1.05, w: 1.25, h: 2.1, arch: 0.4 })), g1 = U.map(u => u ? w(u, 4.55, 1.9) : w(0, 4.12, 2.33, 1.2)), g2 = U.map(u => w(u, 7.65, 1.6)), box = (X, a, b) => [[-X, a], [X, a], [X, b], [-X, b]];
    H.wall(S.f, T, box(x, 0, 3.75), [...g0, D]).door(S.f, D, 0x2f4238, { base: 0.45, light: 0.6 }); for (const q of g0) H.window(S.f, q, { cross: 0.6, frame: 0x54483a }); for (let y = 0.95; y < 3.6; y += 0.45) for (const [a, b] of [[-x, -5.4], [-3.8, -3.1], [-1.5, -1.05], [1.05, 1.5], [3.1, 3.8], [5.4, x]]) H.bar(S.f, 'trim', 0x8d8676, a, b, y, y + 0.035, 0, 0.012, 'plain', false);
    H.wall(S.f, C, box(x, 3.75, e), [...g1, ...g2]); for (const q of g1) H.window(S.f, q, { sur: T, key: 1, sill: q.u ? STONE : 0 }); for (const q of g2) H.window(S.f, q, { sur: T });
    const b = [-4.4, -1.5, 1.5, 4.4].flatMap(u => [w(u, 1.2, 1.7), w(u, 4.55, 1.7), w(u, 7.65, 1.55)]); H.wall(S.b, C, box(x, 0, e), b); for (const q of b) H.window(S.b, q);
    for (const s of ['r', 'l']) { const g = [w(0, 10.6, 1.3, 0.9), w(-1.7, 7.65, 1.5, 0.95), w(1.7, 7.65, 1.5, 0.95), w(-1.7, 4.55, 1.7, 0.95), w(1.7, 4.55, 1.7, 0.95), w(0, 1.2, 1.7, 0.95)]; H.wall(S[s], C, [[z0, 0], [z1, 0], [z1, e], [0, e + 3.75 * k], [z0, e]], g); for (const q of g) H.window(S[s], q, { sur: T }); }
    plinth(H, S, x, z0, z1, 0.45, [[-0.92, 0.92]]); band(H, S, x, z0, z1, 3.6, 3.85, 0.1, T); H.bar(S.f, 'trim', T, -x, x, 7.0, 7.14, 0, 0.07).bar(S.f, 'trim', T, -x - 0.05, x + 0.05, e - 0.55, e - 0.3, 0, 0.13).bar(S.f, 'trim', T, -x - 0.1, x + 0.1, e - 0.3, e - 0.12, 0, 0.27).bar(S.b, 'trim', T, -x, x, e - 0.4, e - 0.12, 0, 0.14); for (let u = -x + 0.2; u < x; u += 0.47) H.bar(S.f, 'trim', T, u, u + 0.2, e - 0.5, e - 0.32, 0.12, 0.22);
    H.bar(S.f, 'trim', STONE, -1.25, 1.25, 3.92, 4.1, 0, 0.46).rail(S.f, -1.2, 1.2, 4.1, 0.44); for (const u of [-0.95, 0.95]) H.bar(S.f, 'trim', STONE, u - 0.1, u + 0.1, 3.5, 3.92, 0, 0.3); for (const s of [-1, 1]) for (const f of ['f']) H.bar(S[f], 'trim', T, s < 0 ? -x - 0.03 : x - 0.42, s < 0 ? -x + 0.42 : x + 0.03, 3.85, e - 0.55, 0, 0.06);
    gabled(H, x, z0, z1, e, k, { ez: 0.48, ex: 0.36 }); for (const u of [-3.4, 0, 3.4]) H.dormer(u, 2.75, 11.0, 1.45, 1.3, 2.5, 1, C, { frame: WHITE }); for (const u of [-3, 3]) H.dormer(u, -2.75, 11.0, 1.45, 1.3, 2.5, -1, C, {});
    const g = e - 0.48 * k + 0.06; for (const s of [1, -1]) H.gutter(V(-x - 0.3, g, s * 4.18), V(x + 0.3, g, s * 4.18), [[V(s * (x - 0.12), g, s * 4.18), V(s * (x - 0.12), g - 0.8, s * 3.88)]]);
    return H.chimney(-4.6, -0.7, 12, 14.7, 1.1, 0.6, 3).chimney(4.6, -0.7, 12, 14.7, 1.1, 0.6, 3).out(); } },
  // a villa with a hipped roof, corner stones and a pillared porch that carries a balcony
  'house-d': { solid: [[-7.05, -4.55, 7.05, 3.7, 6.5], [-1.9, 3.7, 1.9, 4.9, 3.6]], make() {
    const H = new House(53, 0xf0e0cc), x = 7.05, z0 = -4.55, z1 = 3.7, S = sides(x, z0, z1), C = 0xc9c3ac, T = 0xe0dac8, SH = 0x52636b, e = 6.3, w = (u, y, h, W = 1.1) => ({ u, y, w: W, h }), D = { u: 0, y: 0.6, w: 1.4, h: 2.65 };
    const f0 = [-5.3, -3, 3, 5.3].map(u => w(u, 1.35, 1.75)), f1 = [-5.3, -3, 3, 5.3].map(u => w(u, 4.2, 1.5)), bd = w(0, 3.62, 2.25, 1.5), b = [-5.2, -1.8, 1.8, 5.2].flatMap(u => [w(u, 1.35, 1.6), w(u, 4.2, 1.45)]), box = (a, q) => [[a, 0], [q, 0], [q, e], [a, e]];
    H.wall(S.f, C, box(-x, x), [...f0, ...f1, bd, D]).door(S.f, D, 0x4b3324, { steps: 0 }).window(S.f, bd, { sur: T, sill: 0, bars: 1 }); for (const q of [...f0, ...f1]) H.window(S.f, q, { shut: SH, sur: 0, sill: STONE }); H.wall(S.b, C, box(-x, x), b); for (const q of b) H.window(S.b, q, { shut: SH });
    for (const s of ['r', 'l']) { const m = s === 'r' ? 0.425 : -0.425, g = [-2.1, 2.1].flatMap(u => [w(u + m, 1.35, 1.6), w(u + m, 4.2, 1.45)]); H.wall(S[s], C, s === 'r' ? box(-z1, -z0) : box(z0, z1), g); for (const q of g) H.window(S[s], q, { shut: SH }); }
    plinth(H, S, x, z0, z1, 0.6, [[-1.9, 1.9]]); H.quoins(x, [z0, z1], 0.65, e - 0.5, T); band(H, S, x, z0, z1, e - 0.42, e - 0.12, 0.16, T); band(H, S, x, z0, z1, 3.45, 3.58, 0.05, T);
    // porch: floor with steps to both sides, pillars, a beam, the balcony
    H.box('stone', STONE, -1.9, 1.9, 0, 0.6, z1 - 0.1, 4.95); for (const s of [1, -1]) for (let i = 0; i < 2; i++) H.box('trim', STONE, s > 0 ? 1.9 + i * 0.32 : -2.22 - i * 0.32, s > 0 ? 2.22 + i * 0.32 : -1.9 - i * 0.32, 0, 0.4 - i * 0.2, z1, 4.85);
    for (const u of [-1.65, 1.65]) { H.box('trim', T, u - 0.2, u + 0.2, 0.6, 0.82, 4.5, 4.9).pipe(T, V(u, 0.82, 4.7), V(u, 3.15, 4.7), 0.145, 12).box('trim', T, u - 0.2, u + 0.2, 3.12, 3.28, 4.5, 4.9); } H.box('trim', T, -1.95, 1.95, 3.28, 3.6, z1 - 0.05, 4.95); H.rail(S.f, -1.88, 1.88, 3.6, 1.22);
    // hipped roof
    const E = 0.48, X = x + E, a = z0 - E, c = z1 + E, k = 0.68, y = e - E * k + 0.16, half = (c - a) / 2, Y = y + half * k, zr = (a + c) / 2, R = X - half; H.slope([V(-X, y, c), V(X, y, c), V(R, Y, zr), V(-R, Y, zr)]).slope([V(X, y, a), V(-X, y, a), V(-R, Y, zr), V(R, Y, zr)]).slope([V(X, y, c), V(X, y, a), V(R, Y, zr)]).slope([V(-X, y, a), V(-X, y, c), V(-R, Y, zr)]).ridge(V(-R, Y, zr), V(R, Y, zr)); for (const s of [1, -1]) for (const q of [a, c]) H.ridge(V(s * X, y, q), V(s * R, Y, zr), 0.1);
    H.dormer(-2.6, 2.2, 7.35, 1.5, 1.05, 2.4, 1, C, {}).dormer(2.6, 2.2, 7.35, 1.5, 1.05, 2.4, 1, C, {});
    for (const [p, q] of [[V(-X, y - 0.1, c), V(X, y - 0.1, c)], [V(-X, y - 0.1, a), V(X, y - 0.1, a)], [V(X, y - 0.1, a), V(X, y - 0.1, c)], [V(-X, y - 0.1, a), V(-X, y - 0.1, c)]]) H.pipe(ZINC, p, q, 0.07); for (const s of [1, -1]) { H.gutter(V(s * (x - 0.75), y - 0.1, c), V(s * (x - 0.7), y - 0.1, c), [[V(s * (x - 0.75), y - 0.1, c), V(s * (x - 0.75), y - 0.7, z1 + 0.12)]]); H.gutter(V(s * (x - 0.75), y - 0.1, a), V(s * (x - 0.7), y - 0.1, a), [[V(s * (x - 0.75), y - 0.1, a), V(s * (x - 0.75), y - 0.7, z0 - 0.12)]]); }
    return H.chimney(-3.4, zr - 0.9, 7.6, 9.8, 0.8, 0.6).chimney(3.4, zr - 0.9, 7.6, 9.8, 0.8, 0.6).out(); } },
};
