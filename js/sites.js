// The training places: what lies round the shooting range and the suspension course (testmode.js). Each is a ground colour and
// surface, perhaps hills, and scenery laid out from a fixed seed: buildings of the kit (ruinkit.js) one can shoot at and drive
// into, and trees. Plan coordinates: u = metres down the range / along the course from the start, w = metres to the side.
import * as THREE from 'three';
import { KIT, kitMake } from './ruinkit.js';
import { Trees } from './trees.js';

const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const TOWN = ['k-house1', 'k-house2', 'k-house3', 'k-shop', 'k-ruin1', 'k-house3', 'k-house1', 'k-office'], CITY = ['k-corner', 'k-office', 'k-barrack', 'k-shop', 'k-ruin2', 'k-office'], BASE = ['k-barrack', 'k-bays', 'k-shelter', 'k-barn', 'k-depot', 'k-bunker'];
// base: ground colour; surf: the terrain surface (terrain.js SURF); near / far: buildings beside the lane and between the
// distances; hill(u, w): height; every: metres between buildings along the lane; trees: how many, kind
export const SITES = [
  { id: 'grass', name: 'Padang rumput', short: 'Padang', base: [96, 104, 64], bank: 0x5c5a3e, surf: 0, trees: 260 },
  { id: 'desert', name: 'Gurun', short: 'Gurun', base: [186, 154, 104], bank: 0x9a7f55, surf: 2, kinds: TOWN, every: 42, trees: 0, hill: (u, w) => sm(150, 330, Math.abs(w)) * (5 + 3.5 * Math.sin(u / 47 + w / 90) + 3 * Math.sin(u / 83 - w / 61)) },
  { id: 'snow', name: 'Salju', short: 'Salju', base: [150, 156, 165], bank: 0x9aa2ab, surf: 8, kinds: ['k-house3', 'k-barn', 'k-house1', 'k-ruin2'], every: 95, trees: 520, pine: true, weather: 'overcast', snow: true },
  { id: 'city', name: 'Kota', short: 'Kota', base: [104, 103, 99], bank: 0x5a5a56, surf: 5, kinds: CITY, every: 56, trees: 40 },
  { id: 'base', name: 'Pangkalan', short: 'Markas', base: [128, 126, 116], bank: 0x77705a, surf: 5, kinds: BASE, every: 52, trees: 30, walls: true },
  { id: 'hills', name: 'Perbukitan', short: 'Bukit', base: [92, 104, 58], bank: 0x5c5a3e, surf: 0, trees: 420, only: 'range',
    // the firing line on a rise, the lane rolling gently, high ground on both sides
    hill: (u, w) => 4 * sm(95, 25, u) + sm(60, 260, u) * (u * u * 7e-6 + 1.1 * (1 - Math.cos(u / 40))) + sm(70, 330, Math.abs(w)) * (15 + 6 * Math.sin(u / 95 + w / 140) + 4 * Math.sin(u / 61 - w / 88)) },
];
const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
// is this spot clear of the lane and of the ground the target convoys drive over? r: the thing's own radius
export function siteFree(part, u, w, r, dists) {
  w = Math.abs(w); if (part === 'susp') return w > 34 + r;
  if (w < 32 + r) return false; // (the targets stay in sight 40 m to either side)
  return !dists.some(d => Math.hypot(u - d, w) < (d < 200 ? 104 : 118) + r); // the longest column at any angle, and the loop
}
// the plan: { blds: [key, u, w, deg], trees: [u, w] } for part 'range' | 'susp'; W, U0, U1: the ground's half width and ends
export function siteLayout(S, part, dists, W, U0, U1) {
  const rnd = rng(77 + SITES.indexOf(S) * 911 + (part === 'susp' ? 5 : 0)), blds = [], trees = [], R = k => Math.hypot(KIT[k].size.sx, KIT[k].size.sz) / 2;
  const add = (k, u, w, deg) => { const r = R(k); if (Math.abs(w) + r > W - 6 || u - r < U0 + 6 || u + r > U1 - 6 || !siteFree(part, u, w, r, dists) || blds.some(b => Math.hypot(b[1] - u, b[2] - w) < r + R(b[0]) + 1)) return false; blds.push([k, u, w, deg]); return true; };
  if (S.kinds) for (const side of [-1, 1]) for (let u = U0 + 20, n = side > 0 ? 0 : 3; u < Math.min(U1, 1950); u += S.every * (u > 900 ? 1.5 : 1) * (0.85 + rnd() * 0.3), n++) { // the nearest free place to the lane, then a second row behind it
    const k = S.kinds[(n + (rnd() * 2 | 0)) % S.kinds.length]; let w = 18; for (; w < W; w += 4) if (add(k, u, side * w, side > 0 ? -90 : 90)) break;
    if (u < 900 && rnd() < 0.55) { const k2 = S.kinds[(n + 2) % S.kinds.length]; for (w += 30; w < W; w += 5) if (add(k2, u + 4, side * w, side > 0 ? -90 : 90)) break; } }
  if (S.walls) for (const side of [-1, 1]) for (const [u, k] of [[-20, 'k-tower'], [205, 'k-tower'], [-60, 'k-post']]) for (let w = 34; w < W; w += 4) if (add(k, u, side * w, 0)) break;
  for (let i = 0; i < S.trees * 4 && trees.length < S.trees; i++) { const u = U0 + 8 + rnd() * (Math.min(U1, 2100) - U0 - 16), w = (rnd() * 2 - 1) * (W - 8); if (!siteFree(part, u, w, 5, dists) || blds.some(b => Math.hypot(b[1] - u, b[2] - w) < R(b[0]) + 4)) continue; trees.push([u, w]); }
  return { blds, trees };
}
const PARTS = {}; // the kit's geometry, made once
// builds a site's scenery into the group; at(u, w) -> [x, z, turn]; returns what the world must forget again when it goes
export function buildSite(S, part, dists, world, group, ends, at, gfx) {
  const L = siteLayout(S, part, dists, ...ends), T = world.T, put = [], by = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), HC = 8;
  const reg = (o, hx, hz) => { for (let i = Math.floor((o.x - hx) / HC); i <= Math.floor((o.x + hx) / HC); i++) for (let k = Math.floor((o.z - hz) / HC); k <= Math.floor((o.z + hz) / HC); k++) world.pinsert(o, i * HC + 4, k * HC + 4); put.push(o); };
  for (const [key, u, w, deg] of L.blds) {
    const [x, z, turn] = at(u, w), a = deg * Math.PI / 180 + turn, c0 = Math.cos(a), s0 = Math.sin(a), D = KIT[key].size, lx = D.sx / 2, lz = D.sz / 2, hx = lx * Math.abs(c0) + lz * Math.abs(s0), hz = lx * Math.abs(s0) + lz * Math.abs(c0);
    let y = 1e9; for (const [i, k] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) y = Math.min(y, T.heightAt(x + (i * lx * c0 + k * lz * s0), z + (-i * lx * s0 + k * lz * c0))); y -= 0.12;
    reg({ kind: 'bld', key, x, z, y, hx, hz, h: D.h, turned: true, a, c0, s0, lx, lz, alive: true, site: true, boxes: KIT[key].solid.map(([x0, z0, x1, z1, h]) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, h: h || D.h })) }, hx, hz);
    const id = key + '|' + Math.floor(u / 260); let l = by.get(id); if (!l) by.set(id, l = []); l.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(UP, a), new THREE.Vector3(1, 1, 1)));
  }
  for (const [id, l] of by) { const key = id.split('|')[0]; for (const p of PARTS[key] || (PARTS[key] = kitMake(key))) { // (one draw per kind, material and stretch of ground: what is out of view is skipped)
    const im = new THREE.InstancedMesh(p.g, p.m, l.length); l.forEach((M, i) => im.setMatrixAt(i, M)); im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true; im.userData.keep = true; group.add(im); } }
  let trees = null; if (L.trees.length) {
    const rnd = rng(4242), list = L.trees.map(([u, w], i) => { const [x, z] = at(u, w), pine = S.pine || rnd() < 0.35, v = 0.8 + rnd() * 0.4; return { kind: 'tree', type: pine ? 'pine' : 'oak', x, z, y: T.heightAt(x, z), h: pine ? 9 + rnd() * 7 : 6 + rnd() * 4, r: 0.35, alive: true, idx: i, rot: rnd() * 6.28, tint: new THREE.Color(v, v, v * 0.95), site: true }; });
    for (const t of list) reg(t, 0, 0); trees = new Trees(list, gfx, () => Math.min(gfx.view, 900) + 40); for (const t of list) t.im = trees; group.add(trees); world.siteTrees = trees; }
  return () => { for (const o of put) o.alive = false; for (const [k, a] of world.phash) if (a.some(o => o.site)) { const b = a.filter(o => !o.site); if (b.length) world.phash.set(k, b); else world.phash.delete(k); }
    if (trees) { if (world.siteTrees === trees) world.siteTrees = null; trees.traverse(o => o.isInstancedMesh && o.dispose()); } };
}
// falling snow: a box of flakes that stays round the camera
export class Snowfall {
  constructor(n) { const a = this.a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = Math.random() * 40; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.mesh = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.85, depthWrite: false })); this.mesh.frustumCulled = false; this.t = 0; }
  update(dt, cam) { const a = this.a; this.t += dt; for (let i = 0; i < a.length; i += 3) { a[i] += (0.8 + Math.sin(this.t + i)) * dt; a[i + 1] -= 1.7 * dt; if (a[i + 1] < 0) a[i + 1] += 40; if (a[i] > 40) a[i] -= 40; } this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.position.set(cam.x - 20, cam.y - 18, cam.z - 20); }
}
