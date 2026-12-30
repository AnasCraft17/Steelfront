// The second map's own pieces: where its buildings, trees and wrecks stand (plan in map_kota.js), its two small concrete
// bridges, the broken footbridge in the ford, and two things made in code: a riveted oil tank and a gantry crane.
import { oldSites } from './oldsites.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYOUT as K, ROADS, HALF, WATER_Y, DECKS, fbm, roadDist, riverDist } from './terrain.js';
import { ModelBuildings, nearBld } from './modelbld.js';
import { onBridge } from './roads.js';

const box = (sx, sy, sz, x, y, z, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g.toNonIndexed(); };
const mesh = (geos, m, name) => { const o = new THREE.Mesh(mergeGeometries(geos, false), m); o.castShadow = o.receiveShadow = true; o.name = name; return o; };
const mat = (color, roughness = 0.9, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

export const MADE = {
  'oil-tank'() {
    const R = 7.6, H = 8.4, wall = [], rim = [], cyl = (r0, r1, h, y, seg = 28) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(0, y, 0); return g.toNonIndexed(); };
    wall.push(cyl(R, R, H, H / 2), cyl(0.4, R, 0.9, H + 0.45));
    for (let i = 0; i <= 4; i++) rim.push(cyl(R + 0.06, R + 0.06, 0.12, 0.15 + i * (H - 0.2) / 4)); // seams of the plate rings
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; rim.push(box(0.12, H, 0.22, Math.sin(a) * R, H / 2, Math.cos(a) * R, a)); }
    for (const s of [-0.28, 0.28]) rim.push(box(0.06, H + 1, 0.06, s, H / 2 + 0.5, R + 0.4)); for (let y = 0.4; y < H + 0.9; y += 0.4) rim.push(box(0.56, 0.04, 0.04, 0, y, R + 0.4)); // ladder
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; rim.push(box(0.05, 1, 0.05, Math.sin(a) * (R - 0.2), H + 0.6, Math.cos(a) * (R - 0.2))); } { const g = new THREE.TorusGeometry(R - 0.2, 0.04, 4, 40); g.rotateX(Math.PI / 2); g.translate(0, H + 1.1, 0); rim.push(g.toNonIndexed()); }
    rim.push(cyl(0.45, 0.45, 1.2, H + 1.0, 10), box(1.4, 0.5, 0.5, R + 0.3, 0.6, 2));
    return [{ g: mergeGeometries(wall, false), m: mat(0x7a4630, 0.85, 0.25) }, { g: mergeGeometries(rim, false), m: mat(0x5b3526, 0.85, 0.3) }];
  },
  gantry() {
    const L = 24, H = 12, a = [], b = [];
    for (const x of [-L / 2, L / 2]) { for (const s of [-1, 1]) a.push(box(0.6, H, 0.6, x, H / 2, s * 1.9, 0, 0)); a.push(box(0.5, 0.5, 8, x, 0.9, 0), box(0.4, 0.4, 3.8, x, H * 0.55, 0)); for (const s of [-3.2, 3.2]) b.push(box(0.7, 0.8, 1.2, x, 0.4, s)); }
    for (const z of [-1.3, 1.3]) { a.push(box(L + 3, 0.3, 0.3, 0, H + 0.2, z), box(L + 3, 0.3, 0.3, 0, H + 1.6, z)); const n = 14; for (let i = 0; i < n; i++) { const w = (L + 3) / n; a.push(box(Math.hypot(w, 1.4), 0.16, 0.16, -(L + 3) / 2 + (i + 0.5) * w, H + 0.9, z, 0, (i % 2 ? 1 : -1) * Math.atan2(1.4, w))); } }
    b.push(box(2.4, 1.2, 3.2, 3.5, H + 0.6, 0), box(0.08, 5, 0.08, 3.5, H - 2.5, 0), box(0.6, 0.9, 0.5, 3.5, H - 5.3, 0), box(1.8, 2, 1.8, -L / 2 + 1.6, H - 1.2, 0));
    return [{ g: mergeGeometries(a, false), m: mat(0x8a6a2c, 0.75, 0.35) }, { g: mergeGeometries(b, false), m: mat(0x4a4640, 0.8, 0.35) }];
  },
};

// plan name -> model; long: its long side runs along z in the model's own frame; sunk: metres of it below the ground
const KIND = { p9: ['panel-9'], p5: ['panel-9', 0, 12.7], flats: ['flats-16'], brick: ['clinic'], redbrick: ['clinic'], hall: ['warehouse-a', 1], hall2: ['warehouse-b', 1], hall3: ['warehouse-c', 1], quonset: ['ind-garage', 1], garage: ['ind-garage2', 1], shed: ['shed', 1], box: ['container'], oil: ['oil-tank'], stack: ['smokestack'], water: ['water-tower'], gantry: ['gantry'] };
export function cityLayout(world, rnd) {
  const mb = world.mb = new ModelBuildings(world); world.lost = [];
  let fl = 0;
  for (const [k, x, y, deg] of K.BLD) {
    if (k === 'garages') { for (let i = 0; i < 16; i++) { const [X, Z] = K.P([x, y]); mb.place('garage-row', X, Z + (i - 7.5) * 3.35, Math.PI / 2, { gap: 0, R: 0 }); } continue; }
    const [key, long, sunk = 0] = KIND[k] || [k], [X, Z] = K.P([x, y]), t = deg * Math.PI / 180;
    // every other long slab is a nine-storey one
    const o = mb.place(key, X, Z, long ? Math.PI / 2 - t : -t, { sunk: k === 'flats' && fl++ % 2 ? 20.5 : sunk, ...(k === 'flats' ? { R: 26 } : k.startsWith('h-') ? { R: 70 } : 0), gap: k === 'k-wall' || k === 'k-hesco' ? 0 : k === 'box' || k === 'oil' || k === 'gantry' ? 0.6 : 1.2, ...(k === 'k-wall' || k === 'k-hesco' || k === 'k-block' ? { R: 0 } : 0) });
    if (!o) world.lost.push([k, x, y]);
  }
  oldSites(world);
  // trees and scrub in every green space of the town, then the woods round it
  const C = K.CITY;
  for (let i = 0; i < 16000 && world.trees.length < 2500; i++) { const x = C.x0 - 60 + rnd() * (C.x1 - C.x0 + 120), z = C.z0 - 60 + rnd() * (C.z1 - C.z0 + 120); if (fbm(x / 45 + 11, z / 45, 2) < 0.36) continue; world.tryTree(x, z, rnd() < 0.14 ? 'pine' : 'leaf'); }
  for (let i = 0, n = world.trees.length; i < 15000 && world.trees.length < n + 3600; i++) {
    const x = (rnd() - 0.5) * 2 * (HALF - 230), z = (rnd() - 0.5) * 2 * (HALF - 230), k = rnd(); if (x > C.x0 - 60 && x < C.x1 + 60 && z > C.z0 - 60 && z < C.z1 + 60) continue; if (K.DUST.some(d => x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1) && rnd() < 0.93) continue; // (hardly a tree in the dusty quarters)
    const near = Math.abs(x) < 800 && z > -1300 && z < 900; if (fbm(x / 130 + 5, z / 130, 2) < (near ? 0.36 : 0.46)) continue; world.tryTree(x, z, k < 0.45 ? 'pine' : 'leaf');
  }
}
export function cityDecks(world) {
  const Y = K.DECK_Y, conc = [], top = [], steel = []; world.pads = (world.pads || []).slice();
  for (const q of DECKS) {
    const L = q.len, W = q.w, turn = q.ux ? 0 : Math.PI / 2, at = (a, b) => [q.x + q.ux * a + q.uz * b, q.z + q.uz * a - q.ux * b];
    const put = (l, sx, sy, sz, a, y, b) => { const [x, z] = at(a, b); l.push(box(sx, sy, sz, x, y, z, turn)); };
    put(conc, L, 0.7, W, 0, Y - 0.4, 0); put(top, L + 1, 0.06, W - 1.2, 0, Y - 0.03, 0);
    for (const s of [-1, 1]) { put(conc, L, 0.28, 0.6, 0, Y + 0.09, s * (W / 2 - 0.3)); put(steel, L, 0.1, 0.1, 0, Y + 1.05, s * (W / 2 - 0.25)); put(steel, L, 0.07, 0.07, 0, Y + 0.65, s * (W / 2 - 0.25)); for (let a = -L / 2 + 0.5; a < L / 2; a += 2.5) put(steel, 0.1, 1, 0.1, a, Y + 0.6, s * (W / 2 - 0.25)); put(conc, L, 0.7, 0.5, 0, Y - 1, s * W * 0.3); }
    for (const a of [-13, 0, 13]) { put(conc, 1.1, 6.5, W - 1.5, a, Y - 4, 0); put(conc, 1.5, 0.5, W - 0.6, a, Y - 1.2, 0); } for (const s of [-1, 1]) put(conc, 1.2, 5, W + 1, s * (L / 2 - 0.4), Y - 3, 0);
    // the kerbs hold a tank on the deck; the deck itself is a raised pad (World.groundAt)
    const B = world.newBuilding(3, 5); B.kind = 'bridge'; const n = Math.round(L / 1.5);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const [x, z] = at(-L / 2 + (i + 0.5) * L / n, s * (W / 2 - 0.25)); world.cell(B, { x, y: Y + 0.45, z, hx: q.ux ? 0.75 : 0.2, hy: 0.45, hz: q.ux ? 0.2 : 0.75, mat: 'bridge', ground: true }, i, 1, s); }
    world.pads.push({ x: q.x, z: q.z, hx: q.ux ? L / 2 + 0.5 : W / 2, hz: q.ux ? W / 2 : L / 2 + 0.5, top: Y, deck: true });
  }
  // the broken footbridge: a stub on each bank and its middle lying in the shallows, beside the lane of the ford
  if (!K.WILD) { const F = K.FORD, x = F.x + 10, T = world.T, y0 = T.heightAt(x, F.z - 25), y1 = T.heightAt(x, F.z + 25);
    conc.push(box(3, 0.4, 14, x, y0 + 0.1, F.z - 22), box(3, 0.4, 11, x, y1 + 0.1, F.z + 23), box(1, 5, 1, x, y0 - 2.4, F.z - 16), box(1, 5, 1, x, y1 - 2.4, F.z + 18));
    for (const [dz, r, h] of [[-9.5, 0.33, -0.1], [3, -0.12, -1.0], [12.5, -0.3, 0]]) { const g = new THREE.BoxGeometry(3, 0.4, 11); g.rotateX(r); g.rotateY(0.08 * dz / 9); g.translate(x + dz * 0.06, h, F.z + dz); conc.push(g.toNonIndexed()); }
    for (let i = -3; i <= 3; i++) steel.push(box(0.05, 0.9, 0.05, x - 1.4, y0 + 0.7, F.z - 22 + i * 2), box(0.05, 0.9, 0.05, x + 1.4, y0 + 0.7, F.z - 22 + i * 2)); }
  world.group.add(mesh(conc, mat(0x6e6b63), 'cityDecks'), mesh(top, mat(0x2c2c2d, 0.93), 'cityDeckTops'), mesh(steel, mat(0x5a4a3e, 0.8, 0.4), 'cityRails'));
}
// burnt-out cars at the kerbs, and where heaps of rubble lie at the foot of the blocks (drawn by vehicles.js)
export function cityWrecks(world, rnd) {
  const T = world.T, free = (x, z, m) => T.heightAt(x, z) > WATER_Y + 1.4 && !onBridge(x, z) && !world.queryProps(x, z, 8).some(o => o.kind === 'bld' ? nearBld(o, x, z, m) : Math.hypot(o.x - x, o.z - z) < 4), heaps = [];
  for (const r of ROADS) { let s = 20 + rnd() * 30;
    for (let i = 0; i < r.pts.length - 1; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az) || 1; if (Math.abs(ax) > 330 || az < -850 || az > 420) continue;
      for (; s < L; s += 34 + rnd() * 70) { const dx = (bx - ax) / L, dz = (bz - az) / L, sd = rnd() < 0.5 ? -1 : 1, o = r.w + 0.4, x = ax + dx * s - dz * sd * o, z = az + dz * s + dx * sd * o;
        if (roadDist(x, z, true).d < 0.2 || !free(x, z, 2)) continue; const rot = Math.atan2(dx, dz) + (rnd() - 0.5) * 0.5, n = world.cars.length; world.addCar(x, z, rot); const c = world.cars[n]; if (!c) continue;
        const a = Math.abs(Math.cos(rot)) > 0.7; c.hx = a ? 0.95 : 2.3; c.hz = a ? 2.3 : 0.95; world.wreckCar(c, rnd); }
      s -= L; } }
  for (const o of world.mb.list) { if (o.lx < 8 || heaps.length >= 46 || rnd() > 0.42) continue; const s = rnd() < 0.5 ? -1 : 1, u = (rnd() - 0.5) * 1.7 * o.lx, v = s * (o.lz + 1.2), x = o.x + u * o.c0 + v * o.s0, z = o.z - u * o.s0 + v * o.c0;
    if (roadDist(x, z, true).d < 2.5 || riverDist(x, z) < 26 || !free(x, z, 0.2)) continue; heaps.push({ x, z, y: T.heightAt(x, z), s: 0.8 + rnd() * 0.6 }); }
  return heaps;
}
