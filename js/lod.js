// Lighter geometry for drawing, never for playing: hits, decals and torn-off parts keep working on the original meshes.
//  * the triangles of a model share their corners again (the source files store three separate ones for each), so the phone
//    works out every corner once: the picture is the same to the last pixel
//  * four coarser versions, picked by how large a centimetre is on the screen, with details below about one pixel left out.
//    What is behind the camera and only throws its shadow into the picture is always drawn with the coarsest.
// All three live in one index buffer over the same corners, chosen by drawRange, so changing the level costs nothing.
import * as THREE from 'three';
import { Governor } from './lite.js';
import { upload } from './diet.js';

export const CELLS = [0, 0.018, 0.045, 0.11, 0.22]; // size of the details left out per level (m)
const CACHE = new WeakMap(), MIN = 600; // (corners: smaller meshes are not worth it)
const SOFT = new Set(['position', 'normal', 'uv', 'uv1', 'uv2', 'color', 'tangent']); // may differ between corners that are joined; anything else (which wheel, which link) may not

function table(n) { let s = 16; while (s < n * 2) s *= 2; return new Int32Array(s).fill(-1); }

// { g: geometry to draw, r: [[start, count] per level] } or null
// (unit 0: only if it is there already)
export function drawGeo(geo, unit = 1) {
  let L = CACHE.get(geo); if (L !== undefined || !unit) return L; L = null;
  const A = geo.attributes, P = A.position, names = Object.keys(A);
  if (P && P.count >= MIN && !geo.isInstancedBufferGeometry && !Object.keys(geo.morphAttributes).length && (geo.groups || []).length < 2 && names.every(k => A[k].isBufferAttribute && A[k].count === P.count)) { L = build(geo, A, P, names, unit); upload(L.g, () => build(geo, geo.attributes, geo.attributes.position, names, unit).g); }
  CACHE.set(geo, L); return L;
}
// the same with its arrays at hand, for whoever wants to look at the corners (the upper one's go to the graphics card)
export function freshGeo(geo) { const A = geo.attributes, P = A.position; return P.count >= MIN && Object.keys(A).every(k => A[k].isBufferAttribute && A[k].count === P.count) ? build(geo, A, P, Object.keys(A), 1) : null; }
// a geometry made only to be drawn (partbatch.js): just the lighter one is kept; make() works the full one out again
export function drawOnly(make) {
  const geo = make(), A = geo.attributes, names = Object.keys(A); if (A.position.count < MIN || !names.every(k => A[k].count === A.position.count)) return geo;
  const L = build(geo, A, A.position, names, 1); upload(L.g, () => { const q = make(); return build(q, q.attributes, q.attributes.position, names, 1).g; }); L.g.setDrawRange(...L.r[0]); CACHE.set(L.g, L); return L.g;
}

// how large the loose piece is that every corner belongs to (a bolt, a handle, a plate): pieces hang together where corners share a place
function sizes(a, src, m) {
  const up = new Int32Array(m), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, T = table(m), M = T.length - 1; for (let i = 0; i < m; i++) up[i] = i;
  for (let i = 0; i < m; i++) { const o = i * 3, x = Math.round(a[o] * 1e4), y = Math.round(a[o + 1] * 1e4), z = Math.round(a[o + 2] * 1e4), h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
    for (let q = (h ^ (h >>> 13)) & M; ; q = (q + 1) & M) { const j = T[q]; if (j < 0) { T[q] = i; break; } const u = j * 3; if (Math.round(a[u] * 1e4) === x && Math.round(a[u + 1] * 1e4) === y && Math.round(a[u + 2] * 1e4) === z) { up[find(i)] = find(j); break; } } }
  for (let t = 0; t < src.length; t += 3) { const r = find(src[t]); up[find(src[t + 1])] = r; up[find(src[t + 2])] = r; }
  const B = new Float32Array(m * 6); for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) { B[i * 6 + c] = Infinity; B[i * 6 + c + 3] = -Infinity; }
  for (let i = 0; i < m; i++) { const r = find(i) * 6; for (let c = 0; c < 3; c++) { const v = a[i * 3 + c]; if (v < B[r + c]) B[r + c] = v; if (v > B[r + c + 3]) B[r + c + 3] = v; } }
  const S = new Float32Array(m); for (let i = 0; i < m; i++) { const r = find(i) * 6; S[i] = Math.hypot(B[r + 3] - B[r], B[r + 4] - B[r + 1], B[r + 5] - B[r + 2]); } return S;
}

function build(geo, A, P, names, unit) {
  const n = P.count, I = geo.index, C = I ? I.count : n, map = new Int32Array(n), first = [];
  // corners that are equal in every attribute are one
  const cols = names.map(k => { const a = A[k].array; return { s: A[k].itemSize, a, b: a instanceof Float32Array ? new Uint32Array(a.buffer, a.byteOffset, a.length) : a }; });
  let T = table(n), M = T.length - 1;
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (const { s, b } of cols) for (let k = i * s, e = k + s; k < e; k++) h = Math.imul(h ^ b[k], 16777619) ^ (h >>> 15);
    for (let q = (h ^ (h >>> 13)) & M; ; q = (q + 1) & M) {
      const f = T[q]; if (f < 0) { T[q] = first.length; map[i] = first.length; first.push(i); break; }
      const j = first[f]; let same = true; for (const { s, b } of cols) { for (let k = 0; k < s; k++) if (b[i * s + k] !== b[j * s + k]) { same = false; break; } if (!same) break; }
      if (same) { map[i] = f; break; }
    }
  }
  const m = first.length, g = new THREE.BufferGeometry();
  for (const k of names) { const a = A[k], s = a.itemSize, out = new a.array.constructor(m * s); for (let i = 0; i < m; i++) for (let c = 0; c < s; c++) out[i * s + c] = a.array[first[i] * s + c]; g.setAttribute(k, new THREE.BufferAttribute(out, s, a.normalized)); }
  const idx = [], r = [], src = new Uint32Array(C); for (let i = 0; i < C; i++) src[i] = map[I ? I.getX(i) : i];
  for (let i = 0; i < C; i++) idx.push(src[i]); r.push([0, C]);
  const p = g.attributes.position, N = g.attributes.normal, hard = names.filter(k => !SOFT.has(k)).map(k => g.attributes[k]), to = new Int32Array(m), G = new Int32Array(m * 4);
  const pa = p.array instanceof Float32Array ? p.array : Float32Array.from({ length: m * 3 }, (_, i) => p.getComponent(Math.floor(i / 3), i % 3)), big = sizes(pa, src, m), side = new Uint8Array(m); // which of the six ways a corner looks
  if (N) for (let i = 0; i < m; i++) { const x = N.getX(i), y = N.getY(i), z = N.getZ(i), ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z); side[i] = ax > ay && ax > az ? (x > 0 ? 0 : 1) : ay > az ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5; }
  for (let l = 1; l < CELLS.length; l++) {
    const cell = CELLS[l] * unit, inv = 1 / cell; T = table(m); M = T.length - 1;
    for (let i = 0; i < m; i++) {
      if (big[i] < cell * 1.5) continue; const d = side[i], o = i * 4, e = i * 3; G[o] = Math.round(pa[e] * inv); G[o + 1] = Math.round(pa[e + 1] * inv); G[o + 2] = Math.round(pa[e + 2] * inv); G[o + 3] = d;
      let h = Math.imul(G[o], 73856093) ^ Math.imul(G[o + 1], 19349663) ^ Math.imul(G[o + 2], 83492791) ^ Math.imul(d, 50331653);
      for (let q = (h ^ (h >>> 13)) & M; ; q = (q + 1) & M) {
        const j = T[q]; if (j < 0) { T[q] = i; to[i] = i; break; }
        const u = j * 4; if (G[u] !== G[o] || G[u + 1] !== G[o + 1] || G[u + 2] !== G[o + 2] || G[u + 3] !== d) continue;
        let same = true; for (const a of hard) { const s = a.itemSize; for (let c = 0; c < s; c++) if (a.array[i * s + c] !== a.array[j * s + c]) { same = false; break; } if (!same) break; }
        if (same) { to[i] = j; break; }
      }
    }
    const s0 = idx.length, S = table(C / 3), SM = S.length - 1; // (S: the triangles kept so far, by their corners)
    for (let t = 0; t < C; t += 3) { if (big[src[t]] < cell * 1.5) continue; const a = to[src[t]], b = to[src[t + 1]], c = to[src[t + 2]]; if (a === b || b === c || a === c) continue;
      const lo = Math.min(a, b, c), q = lo === a ? [a, b, c] : lo === b ? [b, c, a] : [c, a, b], h = Math.imul(q[0], 73856093) ^ Math.imul(q[1], 19349663) ^ Math.imul(q[2], 83492791); let e = (h ^ (h >>> 13)) & SM; for (; S[e] >= 0; e = (e + 1) & SM) { const j = S[e]; if (idx[j] === q[0] && idx[j + 1] === q[1] && idx[j + 2] === q[2]) break; }
      if (S[e] >= 0) continue; S[e] = idx.length; idx.push(q[0], q[1], q[2]); }
    r.push([s0, idx.length - s0]);
  }
  g.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), 1));
  if (!geo.boundingSphere) geo.computeBoundingSphere(); g.boundingSphere = geo.boundingSphere; g.boundingBox = geo.boundingBox; g.userData.lod = r; return { g, r };
}
const pick = (o, l) => { const r = o.geometry.userData.lod; if (r) { const q = r[l]; o.geometry.drawRange.start = q[0]; o.geometry.drawRange.count = q[1]; } };

// the level for something `d` metres away: pixels per metre against the size of the details left out
export const levelAt = (ppm, d, was = 0) => { const p = ppm / Math.max(1, d); for (let l = CELLS.length - 1; l; l--) if (p * CELLS[l] < 0.75 * (was >= l ? 1.12 : 1)) return l; return 0; };

export class TankLod {
  constructor(game) { this.g = game; this.on = []; this.off = []; this.gov = new Governor(); const S = this; this.shown = function (r, s, cam) { pick(this, cam === S.g.camera ? this.userData.lv : cam.userData.low ? 3 : 0); }; this.shade = function () { pick(this, this.userData.lvS); }; }
  // every mesh of a tank that has a lighter version (built on first use; the game does it behind the loading screen)
  list(t) {
    if (t._lodL) return t._lodL; const l = t._lodL = [];
    t.root.traverse(o => { if (!o.isMesh || o.userData.decal && !o.userData.batch || o.userData.bush || o.userData.crew || !(o.layers.mask & 1)) return; const L = drawGeo(o.geometry); if (!L) return;
      o.userData.lv = o.userData.lvS = 0; o.userData.cs = o.castShadow; o.onBeforeRender = this.shown; o.onBeforeShadow = this.shade; l.push(o); });
    return l;
  }
  // its meshes with their size: what is smaller than about a pixel is left out (a mesh costs the phone a call, however small)
  parts(t) {
    if (t._lodP && t._lodP.n === t._nParts) return t._lodP; const l = t._lodP = []; l.n = t._nParts;
    t.root.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.userData.batch || o.userData.crew || !(o.layers.mask & 1) || !o.geometry.attributes.position) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere; if (s && s.radius < 0.5) l.push(o); }); return l;
  }
  // just before the picture is drawn / just after: swap the meshes in and out
  begin(focus) {
    const g = this.g, cam = g.camera, K = this.gov.k, ppm = g.renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)) / K, vc = g.vcull;
    for (const t of g.tanks) {
      if (!t.root.visible || t.netHidden) continue; const l = this.list(t), p = t.root.position, d = p.distanceTo(cam.position);
      const seen = !vc || !vc.on || vc.seen(p, 6.5), lv = t.isPlayer && K < 1.5 ? 0 : Math.min(t.isPlayer ? 1 : 9, levelAt(ppm, d - 5, t._lv || 0)), cast = Math.hypot(p.x - focus.x, p.z - focus.z) < 150; t._lv = lv;
      for (const o of l) { const L = drawGeo(o.geometry); if (!L) continue; const u = o.userData; u.lv = u.batch && (K > 1.5 ? d > 4 : K > 1.1 && d > 20) ? Math.min(4, lv + 1) : lv; /* (wheels: half hidden by the track and in the shade) */ u.lvS = t.isPlayer ? 2 : seen && d < 30 ? 3 : 4; o.castShadow = u.cs && cast; this.on.push(o, o.geometry); o.geometry = L.g; }
      if (d > 25 && !t.isPlayer) for (const o of this.parts(t)) if (o.visible && o.geometry.boundingSphere.radius * 2 * ppm < d * 0.9) { o.visible = false; this.off.push(o); }
    }
  }
  end() { const a = this.on; for (let i = 0; i < a.length; i += 2) { a[i].geometry = a[i + 1]; a[i].castShadow = a[i].userData.cs; } a.length = 0; for (const o of this.off) o.visible = true; this.off.length = 0; }
}
