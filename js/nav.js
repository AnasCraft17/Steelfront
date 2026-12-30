// The way through the town (second map): AI crews look for a path on a 6 m plan of the ground: streets are preferred,
// buildings, deep water and steep banks are closed, and the river is open only on its crossings. A* once per goal, then
// the tank steers for the farthest point of the path that it can reach in a straight line.
import * as THREE from 'three';
import { CROSSINGS, WATER_Y, riverDist, roadDist, dirtDist, LAYOUT } from './terrain.js';
import { nearBld } from './modelbld.js';

const C = 6, X0 = -900, Z0 = -1300, W = 300, H = 368, NC = W * H;
let G = null, forWorld = null;               // cost per cell (0 = closed)
const gs = new Float32Array(NC), came = new Int32Array(NC), seen = new Int32Array(NC), shut = new Int32Array(NC); let run = 0;
const ci = x => Math.max(0, Math.min(W - 1, Math.floor((x - X0) / C))), cj = z => Math.max(0, Math.min(H - 1, Math.floor((z - Z0) / C)));
const cx = k => X0 + (k % W + 0.5) * C, cz = k => Z0 + (Math.floor(k / W) + 0.5) * C;
const lane = (x, z) => CROSSINGS.some(c => { const X = x - c.x, Z = z - c.z; return Math.abs(X * c.ux + Z * c.uz) < c.hl + 8 && Math.abs(X * c.uz - Z * c.ux) < Math.max(c.lane, C * 0.75); });

export function plan(world) {
  if (forWorld === world) return G; forWorld = world; G = new Uint8Array(NC); const T = world.T;
  for (let k = 0; k < NC; k++) {
    const x = cx(k), z = cz(k);
    if (riverDist(x, z) < 24) { if (lane(x, z)) G[k] = 3; continue; }
    const h = T.heightAt(x, z); if (h < WATER_Y + 0.2 || h > 60) continue;
    const sl = Math.max(Math.abs(T.heightAt(x + 4, z) - T.heightAt(x - 4, z)), Math.abs(T.heightAt(x, z + 4) - T.heightAt(x, z - 4))) / 8; if (sl > 0.5) continue;
    G[k] = roadDist(x, z, true).d < 0.5 ? 3 : dirtDist(x, z) < 1.5 ? 4 : 5;
  }
  for (const o of world.mb ? world.mb.list : []) for (let i = ci(o.x - o.hx - 7); i <= ci(o.x + o.hx + 7); i++) for (let j = cj(o.z - o.hz - 7); j <= cj(o.z + o.hz + 7); j++) {
    const k = j * W + i; if (!G[k]) continue; if (nearBld(o, cx(k), cz(k), 3.1)) G[k] = 0; else if (nearBld(o, cx(k), cz(k), 6) && G[k] < 9) G[k] += 3; }
  if (LAYOUT && LAYOUT.WILD) for (const t of world.trees) { const k = cj(t.z) * W + ci(t.x); if (G[k] && G[k] < 40 && t.type !== 'bush') G[k] += 5; } // round the trees rather than through them
  return G;
}
const open = (k, r = 7) => { if (G[k]) return k; const i0 = k % W, j0 = Math.floor(k / W); for (let d = 1; d <= r; d++) { let b = -1, bd = 1e9; for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== d) continue; const a = i0 + i, c = j0 + j; if (a < 0 || c < 0 || a >= W || c >= H) continue; const n = c * W + a, q = i * i + j * j; if (G[n] && q < bd) { bd = q; b = n; } } if (b >= 0) return b; } return -1; };
const heapK = [], heapF = [];
const push = (k, f) => { let i = heapK.length; heapK.push(k); heapF.push(f); while (i) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapK[i] = heapK[p]; heapF[i] = heapF[p]; i = p; } heapK[i] = k; heapF[i] = f; };
const pop = () => { const k = heapK[0], lk = heapK.pop(), lf = heapF.pop(), n = heapK.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= lf) break; heapK[i] = heapK[c]; heapF[i] = heapF[c]; i = c; } heapK[i] = lk; heapF[i] = lf; } return k; };
const DIR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
export function findWay(world, ax, az, bx, bz) {
  plan(world); const s = open(cj(az) * W + ci(ax)), e = open(cj(bz) * W + ci(bx)); if (s < 0 || e < 0) return null;
  run++; heapK.length = heapF.length = 0; const ei = e % W, ej = Math.floor(e / W), h = k => { const a = Math.abs(k % W - ei), b = Math.abs(Math.floor(k / W) - ej); return (Math.max(a, b) + 0.414 * Math.min(a, b)) * 3.6; };
  gs[s] = 0; seen[s] = run; came[s] = -1; push(s, h(s));
  while (heapK.length) {
    const k = pop(); if (shut[k] === run) continue; shut[k] = run; if (k === e) break;
    const i = k % W, j = Math.floor(k / W);
    for (const [di, dj, d] of DIR) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= H) continue; const n = b * W + a; if (!G[n] || shut[n] === run) continue;
      if (di && dj && (!G[j * W + a] || !G[b * W + i])) continue; // not across a corner
      const g = gs[k] + d * G[n]; if (seen[n] !== run || g < gs[n]) { seen[n] = run; gs[n] = g; came[n] = k; push(n, g + h(n)); } }
  }
  if (shut[e] !== run) return null;
  const out = []; for (let k = e; k >= 0; k = came[k]) out.push(cx(k), cz(k)); const p = []; for (let i = out.length - 2; i >= 0; i -= 2) p.push([out[i], out[i + 1]]); p[p.length - 1] = G[cj(bz) * W + ci(bx)] ? [bx, bz] : p[p.length - 1]; return p;
}
const clear = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 2.5); for (let i = 1; i <= n; i++) if (!G[cj(az + (bz - az) * i / n) * W + ci(ax + (bx - ax) * i / n)]) return false; return true; };
let lastSearch = 0;
// where a crew steers now on its way to a goal; cross: the river crossing it has reached
export function nextOnWay(ai, from, to) {
  const now = (ai.clk || 0) * 1000, real = performance.now(); let w = ai.way;
  const stale = !w || Math.hypot(w.gx - to.x, w.gz - to.z) > (w.d > 300 ? 60 : 25) || now > w.until;
  if (stale && real - lastSearch < 14) { if (!w) return { p: to, cross: null }; } // (a whole wave does not search in the same picture)
  else if (stale) {
    const p = findWay(ai.g.world, from.x, from.z, to.x, to.z);
    w = ai.way = { p, i: 0, gx: to.x, gz: to.z, d: Math.hypot(to.x - from.x, to.z - from.z), until: now + 9000 + Math.random() * 6000, next: 0, at: null, cross: null }; lastSearch = performance.now();
  }
  if (!w.p) return { p: to, cross: null };
  if (w.at && now < w.next) return { p: w.at, cross: w.cross };
  w.next = now + 200; const P = w.p;
  // the nearest point of the path, from the last one on
  let bi = w.i, bd = 1e9; for (let i = w.i; i < Math.min(P.length, w.i + 14); i++) { const d = Math.hypot(P[i][0] - from.x, P[i][1] - from.z); if (d < bd) { bd = d; bi = i; } } w.i = bi; if (bd > 30) w.until = 0;
  // a crossing close ahead on the path?
  w.cross = null; for (let i = bi, run2 = 0; i < P.length && run2 < 75; i++) { if (i > bi) run2 += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    const c = CROSSINGS.find(c => { const X = P[i][0] - c.x, Z = P[i][1] - c.z; return Math.abs(X * c.ux + Z * c.uz) < 5 && Math.abs(X * c.uz - Z * c.ux) < 6; });
    if (c) { if (run2 < c.hl + 26) w.cross = c; break; } }
  let j = Math.min(P.length - 1, bi + 1); for (let i = j; i < Math.min(P.length, bi + 9); i++) if (clear(from.x, from.z, P[i][0], P[i][1])) j = i;
  let x = P[j][0], z = P[j][1]; const d = Math.hypot(x - from.x, z - from.z); if (d < 15 && j < P.length - 1) { const k = 15.5 / Math.max(d, 0.5); x = from.x + (x - from.x) * k; z = from.z + (z - from.z) * k; }
  w.at = new THREE.Vector3(x, 0, z); return { p: w.at, cross: w.cross };
}
