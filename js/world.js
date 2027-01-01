// Destructible world: block-built structures with structural support, trees, fences,
// civilian vehicles, fuel tanks, a bridge, and a pooled rigid-body debris system.
import { platePicture } from './plate.js';
import { oldSites } from './oldsites.js';
import { plankFence } from './oldkit.js';
import * as THREE from 'three';
import { Trees } from './trees.js';
import { Fleet } from './fleet.js';
import { RubbleField } from './rubble.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ModelBuildings, BLD_TYPES, mergedClone, nearBld } from './modelbld.js';
import { cityLayout, cityDecks } from './citybits.js';
import { asphaltTexture } from './roads.js';
import { wildLayout, openLayout, wildTint } from './wild.js';
import { AREAS, BRIDGE, HALF, desertAt, riverX, roadDist, fbm, WATER_Y, DIRT_ROADS, dirtDist, ROADS, LAYOUT, OPEN, riverDist } from './terrain.js';
import { facadeTextures, worldMappedMaterial, wedgeGeometry, chunkGeometry, CellIM, TRAMPLE, TRAMPLE_N } from './gfx.js';
import { onBridge as onBridgeXZ } from './roads.js';

export const MATS = {
  concrete: { col: 0x8b8b86, hp: 340, dust: [0.62, 0.61, 0.58], snd: 'concrete' },
  brick:    { col: 0x8f4c33, hp: 230, dust: [0.55, 0.38, 0.30], snd: 'brick' },
  plaster:  { col: 0xcdbd9c, hp: 170, dust: [0.74, 0.70, 0.62], snd: 'brick' },
  roof:     { col: 0x6a3d2e, hp: 150, dust: [0.45, 0.32, 0.26], snd: 'brick' },
  sandbag:  { col: 0x9e8b5d, hp: 150, dust: [0.66, 0.58, 0.42], snd: 'wood' },
  wood:     { col: 0x6d4b2c, hp: 50, dust: [0.45, 0.36, 0.25], snd: 'wood' },
  steel:    { col: 0x5e656a, hp: 450, dust: [0.40, 0.40, 0.40], snd: 'concrete' },
  bridge:   { col: 0x9a978e, hp: 380, dust: [0.62, 0.61, 0.58], snd: 'concrete' },
};
// facade texture + world-space scale (texture repeats per metre) per render material
const RENDER = { concrete: ['concrete', [0.5, 0.5], 0.9], brick: ['brick', [0.5, 1.0], 0.92], plaster: ['plaster', [0.33, 0.33], 0.95], roof: ['roof', [0.5, 0.6], 0.8],
  sandbag: ['sandbag', [0.5, 1.0], 1], wood: ['wood', [0.5, 0.5], 0.9], steel: ['steel', [0.25, 0.25], 0.55], bridge: ['bridge', [0.33, 0.33], 0.9] };
const PLASTER_TINTS = [[1, 1, 1], [1, 0.95, 0.84], [0.96, 0.9, 0.76], [0.9, 0.93, 0.96], [1, 0.9, 0.8], [0.93, 0.96, 0.88]];
const ROOF_SLOPE = Math.tan(32 * Math.PI / 180);
const C = 1.5;           // structural cell size
const HC = 8;            // spatial hash cell (m)
const hkey = (ix, iz) => (ix + 512) * 2048 + (iz + 512);

let seed = 1337;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

const PATH_LIFT = 0.07; // house paths: cobbles above the terrain (m)
export class World {
  constructor(scene, terrain, fx, audio, gfx) {
    this.scene = scene; this.T = terrain; this.fx = fx; this.audio = audio; this.gfx = gfx;
    this.blocks = []; this.buildings = []; this.hash = new Map(); this.phash = new Map(); this.decor = []; this.decorOf = new Map();
    this.trees = []; this.fences = []; this.cars = []; this.falling = [];
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; scene.add(this.group); // (at the origin for good: see main.js)
    seed = 1337;
    this.generate();
    this.buildMeshes();
    this.initDebris(gfx.debris);
  }
  // ---------------- generation ----------------
  generate() {
    const T = this.T;
    if (OPEN) { this.rangeBoards = []; openLayout(this, rnd); return; } // the desert
    if (LAYOUT) { this.rangeBoards = []; this.addBridge(); cityDecks(this); if (LAYOUT.WILD) wildLayout(this, rnd); else cityLayout(this, rnd); return; } // the second map
    const dense = true; // layout must not depend on graphics settings (co-op peers share block ids)
    const B = AREAS.find(a => a.id === 'base');
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2; this.addSandbagPit(B.x + Math.cos(a) * 85, B.z + Math.sin(a) * 85, a);
    }
    this.addFenceRing(B.x, B.z, 118, 118, 3.2);
    { const F = AREAS.find(a => a.id === 'airfield'); for (let i = 0; i < 6; i++) this.addSandbagPit(F.x - 200 + i * 85, F.z + 140, Math.PI / 2); }
    // Firing range target boards
    this.rangeBoards = [];
    // Bridge across the river on the main road
    this.addBridge();
    // Buildings: static models (see modelbld.js / layoutBuildings); fences, sandbag pits and the bridge stay voxel
    this.layoutBuildings();
    this.housePaths(); // cobbled paths around the houses (raised pads: tanks drive on them)
    // Trees
    for (let i = 0; i < 2600 && this.trees.length < (dense ? 1500 : 900); i++) {
      const x = -560 + rnd() * 800, z = -560 + rnd() * 310; // northern forest
      this.tryTree(x, z, 'pine');
    }
    for (let i = 0; i < 900 && this.trees.length < (dense ? 1850 : 1100); i++) {
      const x = (rnd() - 0.5) * 1200, z = (rnd() - 0.5) * 1200;
      const desert = x > 300 && z > -150;
      if (desert || fbm(x / 80, z / 80, 2) < 0.52) continue;
      this.tryTree(x, z, rnd() < 0.5 ? 'pine' : 'leaf');
    }
    // the outer country: the northern forest carries on, mixed woods in patches elsewhere, none in the desert
    for (let i = 0, n0 = this.trees.length; i < 15000 && this.trees.length < n0 + 4600; i++) {
      const x = (rnd() - 0.5) * 2 * (HALF - 230), z = (rnd() - 0.5) * 2 * (HALF - 230), k = rnd();
      if (Math.max(Math.abs(x), Math.abs(z)) < 600 || desertAt(x, z) > 0.2) continue;
      const north = z < -500; if (fbm(x / 130 + 5, z / 130, 2) < (north ? 0.34 : 0.5)) continue;
      this.tryTree(x, z, k < (north ? 0.85 : 0.35) ? 'pine' : 'leaf');
    }
    for (const a of AREAS.filter(a => a.village)) for (let i = 0; i < 60; i++) { const ang = rnd() * 6.28, r = 20 + rnd() * 110; this.tryTree(a.x + Math.cos(ang) * r, a.z + Math.sin(ang) * r, 'leaf'); }
  }
  tryTree(x, z, kind) {
    const T = this.T; const s = T.surfaceAt(x, z);
    if (s === 1 || s === 5 || s === 6) return;
    if (roadDist(x, z).d < (LAYOUT ? 3.4 : 6) || dirtDist(x, z) < (LAYOUT ? 1.5 : 2.5)) return;
    if (riverDist(x, z) < (LAYOUT ? 24 : 26)) return;
    if (AREAS.some(a => !a.village && Math.hypot(x - a.x, z - a.z) < a.r * 0.85)) return;
    if (this.queryBlocks(x, z, 4).length) return;
    if (this.queryProps(x, z, 6).some(o => o.kind === 'bld' && nearBld(o, x, z, 2))) return;
    const y = T.heightAt(x, z); if (y > 95) return;
    const t = { x, z, y, kind: 'tree', type: kind, h: kind === 'pine' ? 9 + rnd() * 7 : kind === 'scots' ? 15 + rnd() * 7 : kind === 'bush' ? 2.2 + rnd() * 2.2 : 6 + rnd() * 4, r: 0.35, alive: true, idx: this.trees.length, rot: rnd() * 6.28 };
    if (kind === 'bush') { t.y -= t.h * 0.26; t.r = 0.2; } // scrub: only the crown of a small tree
    this.trees.push(t); this.pinsert(t, x, z);
  }
  pinsert(o, x, z) { const k = hkey(Math.floor(x / HC), Math.floor(z / HC)); let a = this.phash.get(k); if (!a) this.phash.set(k, a = []); a.push(o); }
  addBlock(b) {
    b.alive = true; b.hp = MATS[b.mat].hp * (b.hpMul || 1); b.id = this.blocks.length;
    this.blocks.push(b);
    const x0 = Math.floor((b.x - b.hx) / HC), x1 = Math.floor((b.x + b.hx) / HC), z0 = Math.floor((b.z - b.hz) / HC), z1 = Math.floor((b.z + b.hz) / HC);
    for (let i = x0; i <= x1; i++) for (let k = z0; k <= z1; k++) { const key = hkey(i, k); let a = this.hash.get(key); if (!a) this.hash.set(key, a = []); a.push(b); }
    return b;
  }
  newBuilding(limitWall = 3, limitSlab = 5) { const B = { cells: new Map(), blocks: [], limitWall, limitSlab, id: this.buildings.length }; this.buildings.push(B); return B; }
  cell(B, b, i, j, k) { b.bld = B; b.gi = i; b.gj = j; b.gk = k; B.cells.set(`${i},${j},${k}`, b); B.blocks.push(b); this.addBlock(b); }
  // decorative instance owned by a block: hidden when that block is destroyed
  addDecor(type, owner, x, y, z, sx, sy, sz, rotY = 0, color = null) {
    if (!owner) return;
    const d = { type, owner, x, y, z, sx, sy, sz, rotY, color, idx: -1 };
    this.decor.push(d); let l = this.decorOf.get(owner); if (!l) this.decorOf.set(owner, l = []); l.push(d);
    return d;
  }
  // a door / window also hangs on the wall around its opening: it goes as soon as any of those blocks goes,
  // so no pane, frame or door is left standing in the air once its wall is shot away
  decorAlso(list, blocks) {
    for (const b of blocks) { if (!b) continue; let l = this.decorOf.get(b); if (!l) this.decorOf.set(b, l = []); for (const d of list) if (d && !l.includes(d)) l.push(d); }
  }
  // footprint (half sizes hx, hz) keeps ≥ margin metres off every paved road (incl. the diagonal minor roads)
  clearOfRoads(cx, cz, hx, hz, margin = 2) {
    for (let i = -1; i <= 1.001; i += 0.25) for (let k = -1; k <= 1.001; k += 0.25) { const x = cx + i * hx, z = cz + k * hz; if (roadDist(x, z, true).d < margin || dirtDist(x, z) < Math.min(margin, 2)) return false; }
    return this.dry(cx, cz, hx, hz);
  }
  // whole footprint on dry land, well above the river (no buildings standing in the water or on the river bank)
  dry(cx, cz, hx, hz) {
    for (let i = -1; i <= 1.001; i += 0.25) for (let k = -1; k <= 1.001; k += 0.25) if (this.T.heightAt(cx + i * hx, cz + k * hz) < WATER_Y + 1.2) return false;
    return true;
  }
  // move a footprint that lands on a road to the nearest free spot (no random numbers used: the rest of the map stays put)
  offRoad(cx, cz, hx, hz) {
    if (this.clearOfRoads(cx, cz, hx, hz)) return [cx, cz];
    for (let r = 2; r <= 40; r += 2) for (let a = 0; a < 16; a++) {
      const x = cx + Math.cos(a / 16 * Math.PI * 2) * r, z = cz + Math.sin(a / 16 * Math.PI * 2) * r;
      if (this.clearOfRoads(x, z, hx, hz) && !this.queryBlocks(x, z, Math.max(hx, hz) + 2).some(b => Math.abs(b.x - x) < b.hx + hx + 1.5 && Math.abs(b.z - z) < b.hz + hz + 1.5)) return [x, z];
    }
    return [cx, cz];
  }
  addBuilding(cx, cz, nx, nz, floors, mat, roofMat) {
    [cx, cz] = this.offRoad(cx, cz, nx * C / 2, nz * C / 2);
    const T = this.T; let gy = 1e9;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) gy = Math.min(gy, T.heightAt(cx + dx * nx * C / 2, cz + dz * nz * C / 2));
    gy -= 0.3;
    const B = this.newBuilding(); B.kind = 'house';
    const tv = 0.9 + rnd() * 0.18;
    B.tint = mat === 'plaster' ? PLASTER_TINTS[Math.floor(rnd() * PLASTER_TINTS.length)] : mat === 'brick' ? [tv, tv * (0.96 + rnd() * 0.06), tv * (0.94 + rnd() * 0.08)] : [tv, tv, tv * (0.97 + rnd() * 0.05)];
    const pitched = roofMat === 'roof';
    const x0 = cx - nx * C / 2, z0 = cz - nz * C / 2, Tw = 0.45, rows = floors * 2;
    const door = Math.floor(nx / 2);
    const windows = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const edgeX = i === 0 || i === nx - 1, edgeZ = k === 0 || k === nz - 1;
      if (!edgeX && !edgeZ) continue;
      const along = edgeZ && !edgeX ? i : k;
      const corner = edgeX && edgeZ;
      if (!corner && j % 2 === 1 && along % 3 === 1) { windows.push([i, j, k, edgeZ]); continue; } // window opening
      if (k === 0 && i === door && j < 2) continue;                          // front door
      let x = x0 + (i + 0.5) * C, z = z0 + (k + 0.5) * C, hx = C / 2, hz = C / 2;
      if (!corner) {
        if (edgeZ) { hz = Tw / 2; z = k === 0 ? z0 + Tw / 2 : z0 + nz * C - Tw / 2; }
        else { hx = Tw / 2; x = i === 0 ? x0 + Tw / 2 : x0 + nx * C - Tw / 2; }
      }
      this.cell(B, { x, y: gy + (j + 0.5) * C, z, hx, hy: C / 2, hz, mat, slab: false }, i, j, k);
    }
    // glazing: dark reflective pane, white frame bar and a sill, all owned by the block under the opening
    const frameCol = mat === 'plaster' ? 0xe8e4da : mat === 'brick' ? 0xd8d2c4 : 0x3a3d40;
    for (const [i, j, k, edgeZ] of windows) {
      const owner = B.cells.get(`${i},${j - 1},${k}`); if (!owner) continue;
      const y = gy + (j + 0.5) * C;
      let x = x0 + (i + 0.5) * C, z = z0 + (k + 0.5) * C;
      let ds;
      if (edgeZ) { z = k === 0 ? z0 + Tw / 2 : z0 + nz * C - Tw / 2; const out = k === 0 ? -1 : 1;
        ds = [this.addDecor('glass', owner, x, y + 0.05, z, C * 0.86, C * 0.82, 0.04),
        this.addDecor('frame', owner, x, y + 0.05, z + out * 0.03, 0.07, C * 0.82, 0.06, 0, frameCol),
        this.addDecor('frame', owner, x, y - C * 0.43, z + out * 0.16, C * 0.96, 0.08, 0.3, 0, frameCol)];
      } else { x = i === 0 ? x0 + Tw / 2 : x0 + nx * C - Tw / 2; const out = i === 0 ? -1 : 1;
        ds = [this.addDecor('glass', owner, x, y + 0.05, z, 0.04, C * 0.82, C * 0.86),
        this.addDecor('frame', owner, x + out * 0.03, y + 0.05, z, 0.06, C * 0.82, 0.07, 0, frameCol),
        this.addDecor('frame', owner, x + out * 0.16, y - C * 0.43, z, 0.3, 0.08, C * 0.96, 0, frameCol)];
      }
      const cg = (a, b, c) => B.cells.get(`${a},${b},${c}`);
      this.decorAlso(ds, edgeZ ? [cg(i, j + 1, k), cg(i - 1, j, k), cg(i + 1, j, k)] : [cg(i, j + 1, k), cg(i, j, k - 1), cg(i, j, k + 1)]);
    }
    { const lintel = B.cells.get(`${door},2,0`) || B.cells.get(`${door + 1},0,0`);
      const dd = this.addDecor('door', lintel, x0 + (door + 0.5) * C, gy + C * 0.95, z0 + Tw / 2, C * 0.8, C * 1.9, 0.06, 0, mat === 'concrete' || mat === 'steel' ? 0x4a5054 : 0x5b3a24);
      const cg = (a, b, c) => B.cells.get(`${a},${b},${c}`);
      this.decorAlso([dd], [cg(door, 2, 0), cg(door - 1, 0, 0), cg(door - 1, 1, 0), cg(door + 1, 0, 0), cg(door + 1, 1, 0)]); }
    // intermediate floors (so a breached building shows storeys and pancakes when it falls)
    if (floors >= 2 && nx <= 9 && nz <= 9) {
      const fm = pitched ? 'wood' : 'concrete';
      for (let f = 1; f < floors; f++) for (let i = 1; i < nx - 1; i++) for (let k = 1; k < nz - 1; k++)
        this.cell(B, { x: x0 + (i + 0.5) * C, y: gy + f * 2 * C + 0.12, z: z0 + (k + 0.5) * C, hx: C / 2, hy: 0.12, hz: C / 2, mat: fm, slab: true, floor: true, hpMul: fm === 'wood' ? 4 : 1 }, i, f * 2, k);
    }
    const top = gy + rows * C;
    if (pitched) {
      // gable roof: ridge along the longer side; each roof cell = solid box (attic/gable wall) + tiled wedge on top
      const ridgeX = nx >= nz, na = ridgeX ? nx : nz, nb = ridgeX ? nz : nx;
      for (let a = 0; a < na; a++) for (let b = 0; b < nb; b++) {
        const i = ridgeX ? a : b, k = ridgeX ? b : a;
        const e = Math.min(b, nb - 1 - b), peak = nb % 2 === 1 && b === (nb - 1) / 2;
        const h0 = e * C * ROOF_SLOPE, dh = (peak ? C / 2 : C) * ROOF_SLOPE;
        const x = x0 + (i + 0.5) * C, z = z0 + (k + 0.5) * C;
        const blk = { x, y: top + (h0 + dh) / 2, z, hx: C / 2, hy: (h0 + dh) / 2, hz: C / 2, mat: 'roof', rmat: mat, slab: true, vis: { y: top + h0 / 2, hy: h0 / 2 } };
        this.cell(B, blk, i, rows, k);
        const rising = b < (nb - 1) / 2;
        const rot = peak ? (ridgeX ? 0 : Math.PI / 2) : ridgeX ? (rising ? 0 : Math.PI) : (rising ? Math.PI / 2 : -Math.PI / 2);
        const over = (a === 0 || a === na - 1) ? 0.25 : 0; // small overhang at the gable ends
        const sAlong = C + over, sAcross = C + (e === 0 && !peak ? 0.0 : 0);
        const ox = ridgeX ? (a === 0 ? -over / 2 : a === na - 1 ? over / 2 : 0) : 0, oz = !ridgeX ? (a === 0 ? -over / 2 : a === na - 1 ? over / 2 : 0) : 0;
        this.addDecor((peak ? 'peak:' : 'wedge:') + mat, blk, x + ox, top + h0 + dh / 2, z + oz, sAlong, dh, sAcross, rot); // local x = along ridge
      }
      if (rnd() < 0.7) { const cb = B.cells.get(`${Math.floor(nx / 3)},${rows},${Math.floor(nz / 2)}`); if (cb) this.addDecor('chimney', cb, cb.x, top + (Math.floor(nb / 2)) * C * ROOF_SLOPE + 0.4, cb.z, 0.55, 1.6, 0.55); }
    } else {
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++)
        this.cell(B, { x: x0 + (i + 0.5) * C, y: top + 0.17, z: z0 + (k + 0.5) * C, hx: C / 2, hy: 0.17, hz: C / 2, mat: roofMat, slab: true }, i, rows, k);
      // parapet around the flat roof
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        const edgeX = i === 0 || i === nx - 1, edgeZ = k === 0 || k === nz - 1; if (!edgeX && !edgeZ) continue;
        let x = x0 + (i + 0.5) * C, z = z0 + (k + 0.5) * C, hx = C / 2, hz = C / 2;
        if (!(edgeX && edgeZ)) { if (edgeZ) { hz = 0.12; z = k === 0 ? z0 + 0.12 : z0 + nz * C - 0.12; } else { hx = 0.12; x = i === 0 ? x0 + 0.12 : x0 + nx * C - 0.12; } }
        this.cell(B, { x, y: top + 0.34 + 0.4, z, hx, hy: 0.4, hz, mat, slab: true, parapet: true }, i, rows + 1, k);
      }
      // rooftop plant: AC units, water tank, stair hut
      const nUnits = 1 + Math.floor(rnd() * 3);
      for (let u = 0; u < nUnits; u++) { const i = 1 + Math.floor(rnd() * Math.max(1, nx - 2)), k = 1 + Math.floor(rnd() * Math.max(1, nz - 2)); const o = B.cells.get(`${i},${rows},${k}`); if (!o) continue;
        const r = rnd(); if (r < 0.5) this.addDecor('ac', o, o.x, top + 0.34 + 0.45, o.z, 1.1, 0.9, 0.8, rnd() < 0.5 ? 0 : Math.PI / 2);
        else if (r < 0.8) this.addDecor('tank', o, o.x, top + 0.34 + 0.9, o.z, 1.2, 1.8, 1.2);
        else this.addDecor('hut', o, o.x, top + 0.34 + 1.2, o.z, 1.4, 2.4, 1.4, 0, 0xffffff); }
    }
    for (const b of B.blocks) b.tint = B.tint;
    return B;
  }
  addSandbagPit(cx, cz, ang) {
    [cx, cz] = this.offRoad(cx, cz, 4, 4);
    const B = this.newBuilding(2, 2); B.kind = 'sandbag';
    const gy = this.T.heightAt(cx, cz) - 0.1;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    // U-shaped wall of sandbags facing outwards; axis-aligned blocks approximated per cell
    const pts = [];
    for (let s = -3; s <= 3; s++) pts.push([3, s]);
    for (let s = 0; s < 3; s++) { pts.push([s, -3]); pts.push([s, 3]); }
    for (const [u, v] of pts) for (let j = 0; j < 2; j++) {
      const x = cx + (ca * u - sa * v) * 0.9, z = cz + (sa * u + ca * v) * 0.9;
      this.cell(B, { x, y: gy + 0.3 + j * 0.6, z, hx: 0.5, hy: 0.3, hz: 0.5, mat: 'sandbag', slab: false }, Math.round(u * 2), j, Math.round(v * 2));
    }
  }
  // Concrete girder bridge on the main road: 19.5 m wide (14 m carriageway like the road, raised footways, concrete
  // parapets with a steel handrail), deck on 5 precast I-girders, piers every 13.5 m made of 3 round columns under a
  // pier-cap beam. Deck, parapets and columns are destructible blocks; the surfacing, kerbs, markings, girders and
  // caps are drawn on top (instanced) and disappear together with the deck cell they sit on.
  addBridge() {
    const T = this.T; const bx = BRIDGE.x, L = BRIDGE.len, W = BRIDGE.w;
    const nx = Math.round(L / C), nz = Math.round(W / C);
    const x0 = bx - nx * C / 2, z0 = -nz * C / 2;
    const yA = T.heightAt(x0 - 1, 0) + 0.05, yB = T.heightAt(x0 + nx * C + 1, 0) + 0.05;
    const deckAt = i => yA + (yB - yA) * (i + 0.5) / nx; // deck ramps between the two banks
    const B = this.newBuilding(3, 5); B.kind = 'bridge'; this.bridge = B;
    const deck = [];
    // deck: layer 100 (pillars connect upward into it)
    for (let i = 0; i < nx; i++) { deck.push([]); for (let k = 0; k < nz; k++) {
      const deckY = deckAt(i); const b = { x: x0 + (i + 0.5) * C, y: deckY - 0.35, z: z0 + (k + 0.5) * C, hx: C / 2, hy: 0.35, hz: C / 2, mat: 'bridge', slab: true, deck: true };
      if (i === 0 || i === nx - 1) b.ground = true; // abutments
      this.cell(B, b, i, 100, k); deck[i].push(b);
      b.hp *= 3; // reinforced concrete deck slab: a stray shell chips it, it takes several heavy hits to hole it
    } }
    // parapets (concrete, 0.9 m)
    for (let i = 0; i < nx; i++) for (const k of [0, nz - 1]) this.cell(B, { x: x0 + (i + 0.5) * C, y: deckAt(i) + 0.45, z: z0 + (k + 0.5) * C + (k ? 0.45 : -0.45), hx: C / 2, hy: 0.45, hz: 0.25, mat: 'bridge', slab: true, rail: true }, i, 101, k);
    // piers: stone, every 9 cells (drawn by bridgeDressing; the bridge is indestructible so they need no blocks)
    const piers = []; for (let i = 7; i < nx - 4; i += 9) piers.push(i);
    this.bridgeDressing(deck, nx, nz, x0, z0, deckAt, piers, W);
  }
  bridgeDressing(deck, nx, nz, x0, z0, deckAt, piers, W) {
    const half = W / 2, cw = 7, items = []; // {i, k (deck cell it rests on), kind, x, y, z, sx, sy, sz}
    const kOf = z => Math.max(0, Math.min(nz - 1, Math.floor((z - z0) / C)));
    const put = (i, kind, z, y, sx, sy, sz, x = x0 + (i + 0.5) * C, rot = 0) => items.push({ i, k: kOf(z), kind, x, y, z, sx, sy, sz, rot });
    for (let i = 0; i < nx; i++) {
      const y = deckAt(i);
      for (let k = 0; k < nz; k++) { const z = z0 + (k + 0.5) * C; if (Math.abs(z) < cw) put(i, 'asph', z, y + 0.03, C + 0.01, 0.06, C + 0.01); }
      for (const s of [-1, 1]) {
        put(i, 'line', s * (cw - 0.475), y + 0.065, C + 0.01, 0.01, 0.15);                                  // edge lines (as on the road)
        put(i, 'line', s * 0.175, y + 0.065, C + 0.01, 0.01, 0.15);                                          // double centre line
        put(i, 'walk', s * (cw + 1.15), y + 0.11, C + 0.01, 0.22, 2.3);                                      // raised footway
        put(i, 'kerb', s * (cw + 0.1), y + 0.12, C + 0.01, 0.24, 0.2);                                       // kerb stone
        put(i, 'rail', s * (half - 0.2), y + 1.12, C + 0.01, 0.08, 0.1);                                    // steel handrail on the parapet
        if (i % 2 === 0) put(i, 'post', s * (half - 0.2), y + 1.0, 0.08, 0.2, 0.08);
      }
      for (const z of [-7, -3, 3, 7]) put(i, 'steel', z, y - 0.7 - 0.3, C + 0.01, 0.6, 0.3); // steel stringers under the deck
    }
    // approach slabs: the carriageway, markings, footways and kerbs run on 10 m past each end, sloping from the deck
    // down to the road, footways and kerbs ramping into the ground; parapets end in a sloped concrete wing
    const L = 10, T = this.T; this.approach = [];
    for (const [i, xe, dir] of [[0, x0, -1], [nx - 1, x0 + nx * C, 1]]) {
      const yd = deckAt(i), xf = xe + dir * L, yr = T.heightAt(xf, 0) + 0.07 - 0.03;
      this.approach.push({ xe, xf, dir, yd, yr, yg: Math.min(T.heightAt(xf, cw + 1.15), T.heightAt(xf, -cw - 1.15), yr), cw, half });
      const ang = Math.atan2(yr - yd, L) * dir, xm = (xe + xf) / 2 - dir * 0.3, ym = (yd + yr) / 2, len = L + 0.6;
      for (let k = 0; k < nz; k++) { const z = z0 + (k + 0.5) * C; if (Math.abs(z) < cw) put(i, 'asph', z, ym + 0.03, len, 0.06, C + 0.01, xm, ang); }
      for (const s of [-1, 1]) {
        put(i, 'line', s * (cw - 0.475), ym + 0.065, len, 0.01, 0.15, xm, ang); put(i, 'line', s * 0.175, ym + 0.065, len, 0.01, 0.15, xm, ang);
        const yg = Math.min(T.heightAt(xf, s * (cw + 1.15)), yr), wa = Math.atan2(yg + 0.02 - (yd + 0.22), L) * dir;
        put(i, 'walk', s * (cw + 1.15), (yd + 0.22 + yg + 0.02) / 2 - 0.4, len, 0.8, 2.3, xm, wa);                  // footway ramps into the verge
        put(i, 'kerb', s * (cw + 0.1), (yd + 0.24 + yg + 0.02) / 2 - 0.4, len, 0.8, 0.2, xm, wa);
        const pl = 5, ph = yd + 0.9, pa = Math.atan2(-0.75, pl) * dir;                                            // parapet wing, sloping down
        put(i, 'gird', s * (half - 0.3), ph - 0.375 - 0.6, pl, 1.2, 0.5, xe + dir * (pl / 2 - 0.2), pa);
      }
    }
    // Through truss (Warren with verticals) on both sides, riveted steel: bottom chord along the deck edge, top chord
    // 6.5 m up, end posts sloping down to the abutments, diagonals and verticals, cross beams overhead and under the deck
    { const xs = x0 + 1.2, xe = x0 + nx * C - 1.2, np = Math.round((xe - xs) / 6.2), P = (xe - xs) / np, Ht = 6.5, zt = half + 0.45;
      const yAt = x => deckAt(Math.max(0, Math.min(nx - 1, (x - x0) / C - 0.5))) + 0.25, iOf = x => Math.max(0, Math.min(nx - 1, Math.floor((x - x0) / C)));
      const bar = (ax, ay, bx, by, z, t, d) => { const L = Math.hypot(bx - ax, by - ay); put(iOf((ax + bx) / 2), 'steel', z, (ay + by) / 2, L + t * 0.5, t, d, (ax + bx) / 2, Math.atan2(by - ay, bx - ax)); };
      for (const z of [-zt, zt]) {
        for (let j = 0; j < np; j++) {
          const xa = xs + j * P, xb = xa + P, ya = yAt(xa), yb = yAt(xb);
          bar(xa, ya, xb, yb, z, 0.55, 0.5);                                                       // bottom chord
          if (j > 0 && j < np - 1) bar(xa, ya + Ht, xb, yb + Ht, z, 0.55, 0.55);                   // top chord
          if (j === 0) bar(xa, ya, xb, yb + Ht, z, 0.55, 0.55);                                    // end posts
          else if (j === np - 1) bar(xa, ya + Ht, xb, yb, z, 0.55, 0.55);
          else if (j % 2) bar(xa, ya + Ht, xb, yb, z, 0.32, 0.4); else bar(xa, ya, xb, yb + Ht, z, 0.32, 0.4); // diagonals
          if (j > 0) bar(xa, ya, xa, ya + Ht, z, 0.26, 0.36);                                      // verticals
        }
      }
      for (let j = 1; j < np; j++) {
        const x = xs + j * P, y = yAt(x);
        put(iOf(x), 'steel', 0, y + Ht + 0.05, 0.4, 0.45, 2 * zt + 0.5, x);                         // top lateral strut
        if (j === 1 || j === np - 1) put(iOf(x), 'steel', 0, y + Ht - 1.1, 0.35, 0.9, 2 * zt, x); // portal beam
        put(iOf(x), 'steel', 0, y - 0.25 - 0.7 - 0.45, 0.45, 0.9, 2 * zt + 0.4, x);                // floor beam under the deck
      }
    }
    // stone piers with pointed cutwaters (the river runs along z) and stone abutment walls under the deck ends
    this.bridgeStone(x0, z0, nx, C, W, deckAt, piers);
    const mats = {
      asph: this.bridgeAsphalt(), line: new THREE.MeshStandardMaterial({ color: 0xe8e6dc, roughness: 0.6 }),
      walk: new THREE.MeshStandardMaterial({ color: 0xa8a59c, roughness: 0.95 }), kerb: new THREE.MeshStandardMaterial({ color: 0xc4c1b8, roughness: 0.85 }),
      rail: new THREE.MeshStandardMaterial({ color: 0x8e969a, roughness: 0.4, metalness: 0.75 }), gird: new THREE.MeshStandardMaterial({ color: 0x8a877f, roughness: 0.9 }),
      steel: new THREE.MeshStandardMaterial({ color: 0x55605a, roughness: 0.62, metalness: 0.45, envMapIntensity: 0.6 }) };
    mats.post = mats.rail;
    const box = new THREE.BoxGeometry(1, 1, 1), M = new THREE.Matrix4(), q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3();
    const kinds = {}; for (const it of items) (kinds[it.kind] = kinds[it.kind] || []).push(it);
    this.bridgeDress = [];
    for (const [kind, list] of Object.entries(kinds)) {
      const im = new THREE.InstancedMesh(box, mats[kind], list.length); im.receiveShadow = true; im.castShadow = kind === 'gird' || kind === 'steel' || kind === 'rail';
      list.forEach((it, n) => { M.compose(V.set(it.x, it.y, it.z), q.setFromAxisAngle(V.set(0, 0, 1), it.rot), Sc.set(it.sx, it.sy, it.sz)); M.setPosition(it.x, it.y, it.z); im.setMatrixAt(n, M); it.cell = deck[it.i][it.k]; it.n = n; });
      im.computeBoundingSphere(); this.group.add(im); this.bridgeDress.push({ im, list });
    }
    this.bridgeT = 0;
  }
  bridgeStone(x0, z0, nx, C, W, deckAt, piers) {
    const T = this.T, geos = [];
    const box = (x, y, z, sx, sy, sz, ry = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (ry) g.rotateY(ry); g.translate(x, y, z); geos.push(g); };
    for (const i of piers) {
      const x = x0 + (i + 0.5) * C, top = deckAt(i) - 0.7 - 0.9 - 0.2, bed = Math.min(T.heightAt(x, 0), T.heightAt(x, W / 2), T.heightAt(x, -W / 2)) - 1.5;
      const h = top - bed, L = W + 1.5, wd = 2.8;
      box(x, bed + h / 2, 0, wd, h, L);                                                         // shaft
      for (const s of [-1, 1]) box(x, bed + h / 2, s * L / 2, wd / Math.SQRT2, h, wd / Math.SQRT2, Math.PI / 4); // cutwaters
      box(x, top - 0.3, 0, wd + 0.6, 0.6, L + 1.2);                                               // capping course
    }
    for (const [xe, i, dir] of [[x0, 0, 1], [x0 + nx * C, nx - 1, -1]]) {                         // abutments
      const top = deckAt(i) - 0.7, bed = Math.min(T.heightAt(xe, 0), T.heightAt(xe, W / 2), T.heightAt(xe, -W / 2)) - 2;
      box(xe + dir * 1.0, (top + bed) / 2, 0, 3.0, top - bed, W + 2.2);
    }
    const g = mergeGeometries(geos.map(g => g.toNonIndexed()), false);
    let tex = null; // (no image loading in the Node test harness)
    if (typeof document !== 'undefined' && document.createElementNS) { tex = new THREE.TextureLoader().load('assets/tex/stone.jpg'); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4; }
    const m = new THREE.Mesh(g, worldMappedMaterial(tex, [0.3, 0.3], { roughness: 0.95, env: 0.3 })); m.castShadow = m.receiveShadow = true;
    this.group.add(m); this.bridgeStoneMesh = m;
  }
  // the road's own asphalt texture, mapped in world space at the road's scale (14 m across, 16 m along) so the
  // surface continues across the joint without a seam
  bridgeAsphalt() {
    const map = asphaltTexture(), m = new THREE.MeshStandardMaterial({ map, color: map ? 0xffffff : 0x3b3b3d, roughness: 0.93 });
    if (!map) return m;
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
 { vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vMapUv = vec2((wp.z + 7.0) / 14.0, wp.x / 16.0); }
#endif`);
    };
    return m;
  }
  // hide dressing whose deck cell has been shot away
  updateBridge(dt) {
    if (!this.bridgeDress || (this.bridgeT += dt) < 0.3) return; this.bridgeT = 0;
    const Z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const { im, list } of this.bridgeDress) { let ch = false; for (const it of list) if (!it.gone && !it.cell.alive) { it.gone = true; im.setMatrixAt(it.n, Z); ch = true; } if (ch) im.instanceMatrix.needsUpdate = true; }
  }
  addFenceRing(cx, cz, rx, rz, h = 1.3) {
    const seg = 2.6;
    const add = (x1, z1, x2, z2) => {
      const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / seg));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
        if (roadDist(x, z).d < 2 || dirtDist(x, z) < 0.8) continue;
        const f = { x, z, y: this.T.heightAt(x, z), rot: Math.atan2(x2 - x1, z2 - z1), len: L / n, h, alive: true, idx: this.fences.length, kind: 'fence' };
        this.fences.push(f); this.pinsert(f, x, z);
      }
    };
    add(cx - rx, cz - rz, cx + rx, cz - rz); add(cx + rx, cz - rz, cx + rx, cz + rz); add(cx + rx, cz + rz, cx - rx, cz + rz); add(cx - rx, cz + rz, cx - rx, cz - rz);
  }
  addCar(x, z, rot) {
    const s = this.T.surfaceAt(x, z); if (s === 6) return;
    if (this.queryBlocks(x, z, 3).length) return;
    const colors = [0x8a1c1c, 0x1d3f73, 0xd8d8d2, 0x2b2b2b, 0x6f7a3a, 0xc49a2a];
    const col = colors[Math.floor(rnd() * colors.length)];
    const g = new THREE.Group();
    const body = new THREE.Mesh(CAR_BODY, new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.5 }));
    const cab = new THREE.Mesh(CAR_CAB, new THREE.MeshStandardMaterial({ color: 0x1a2228, roughness: 0.1, metalness: 0.8 }));
    body.castShadow = cab.castShadow = true;
    g.add(body, cab);
    for (const [wx, wz] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) { const w = new THREE.Mesh(CAR_WHEEL, WHEEL_MAT); w.position.set(wx, 0.33, wz); g.add(w); }
    g.position.set(x, this.T.heightAt(x, z), z); g.rotation.y = rot;
    this.group.add(g);
    const car = { x, z, y: g.position.y, rot, g, body, alive: true, kind: 'car', hx: rot ? 2.3 : 0.95, hz: rot ? 0.95 : 2.3, h: 1.5, burn: 0 };
    this.cars.push(car); this.pinsert(car, x, z);
  }
  addFuelTank(x, z) {
    const y = this.T.heightAt(x, z);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 9, 24), new THREE.MeshStandardMaterial({ color: 0xd0d2cc, roughness: 0.5, metalness: 0.4 }));
    m.position.set(x, y + 4.5, z); m.castShadow = m.receiveShadow = true; this.group.add(m);
    const car = { x, z, y, g: m, body: m, alive: true, kind: 'fuel', hx: 7, hz: 7, h: 9, burn: 0 };
    this.cars.push(car); this.pinsert(car, x, z);
  }
  // low-poly realistic street cars (CC0, Kayque Rotondo; tools/build_cars.mjs) replace the placeholder boxes.
  // ~3,100 triangles each, real proportions, several materials (paint, glass, chrome, tyres); every car gets
  // its own material copies so a burnt wreck can turn black on its own.
  setCarModels(gltf) {
    const T = [];
    for (const n of gltf.scene.children) {
      if (!n.name.startsWith('street_')) continue;
      const bb = new THREE.Box3().setFromObject(n), sz = bb.getSize(new THREE.Vector3());
      const s = 4.3 / Math.max(sz.z, 0.1) * (n.name.includes('minivan') || n.name.includes('wagon') ? 1.06 : 1); // model is in metres; normalise ~4.3 m
      T.push({ slug: n.name, src: n, s, y: -bb.min.y * s });
    }
    if (!T.length) return 0;
    let k = 0;
    for (const car of this.cars) {
      if (car.kind !== 'car' || car.mil) continue; // military vehicles keep their own models
      const t = T[(k++ * 5 + 3) % T.length], g = mergedClone(t.src), mats = new Map();
      g.traverse(o => { if (!o.isMesh) return; o.castShadow = !o.material.transparent; o.receiveShadow = true;
        if (!mats.has(o.material)) { const m = o.material.clone(); if (m.name === 'Plate') m.map = platePicture(THREE) || m.map; if (!m.transparent) m.roughness = Math.max(m.roughness, 0.45); mats.set(o.material, m); } o.material = mats.get(o.material); });
      g.scale.setScalar(t.s); g.position.y = t.y;
      for (const c of [...car.g.children]) car.g.remove(c);
      car.g.add(g); car.mats = [...mats.values()]; car.body = { material: car.mats[0] }; car.model = t.slug;
      if (car.wreck) { this.burnMats(car); for (const m of car.mats) if (!m.transparent) m.color.setHex(m.map ? 0x4a3a30 : 0x3b2c22); }
    }
    this.newCars = true; return k;
  }
  // destructible model buildings (loaded after the world is generated; see modelbld.js)
  // where every building stands (deterministic: same on all co-op peers); the meshes come with the GLB (attach)
  // A cobbled path (2 m) along every side of each house, as round a real house, and paths linking neighbouring
  // houses. The paving is draped over the ground (it slopes with it, no steps) 7 cm above the terrain; World.groundAt
  // lifts anything standing on it by the same 7 cm, so tanks and debris ride on the stones and never sink in.
  // Pieces that would run onto a road, into water or another building are left out.
  housePaths() {
    if (!this.mb) return 0;
    const T = this.T, W = 2.0, SEGL = 4, pads = [], HOUSE = /^(house-|fam-|town-house|stucco-house|clinic)/;
    const others = this.mb.list;
    const free = (x, z, hx, hz, self) => {
      for (let i = -1; i <= 1.001; i += 0.5) for (let k = -1; k <= 1.001; k += 0.5) { const px = x + i * hx, pz = z + k * hz;
        if (T.surfaceAt(px, pz) === 6 || roadDist(px, pz, true).d < 0.15 || dirtDist(px, pz) < 0.3 || onBridgeXZ(px, pz)) return false; }
      for (const o of others) if (o !== self && Math.abs(o.x - x) < o.hx + hx && Math.abs(o.z - z) < o.hz + hz) return false;
      if (this.queryBlocks(x, z, Math.max(hx, hz) + 2).some(b => Math.abs(b.x - x) < b.hx + hx && Math.abs(b.z - z) < b.hz + hz)) return false;
      return true; };
    for (const o of others) {
      if (!HOUSE.test(o.key)) continue;
      // two long runs along x (corners included), two along z between them
      const runs = [[o.x, o.z - o.hz - W / 2, o.hx + W, W / 2, 'x'], [o.x, o.z + o.hz + W / 2, o.hx + W, W / 2, 'x'],
        [o.x - o.hx - W / 2, o.z, W / 2, o.hz, 'z'], [o.x + o.hx + W / 2, o.z, W / 2, o.hz, 'z']];
      for (const [cx, cz, hx, hz, ax] of runs) {
        const L = (ax === 'x' ? hx : hz) * 2, n = Math.max(1, Math.round(L / SEGL));
        for (let i = 0; i < n; i++) {
          const t = -L / 2 + (i + 0.5) * L / n, x = ax === 'x' ? cx + t : cx, z = ax === 'x' ? cz : cz + t;
          const phx = ax === 'x' ? L / n / 2 : hx, phz = ax === 'x' ? hz : L / n / 2;
          if (!free(x, z, phx, phz, o)) continue;
          pads.push({ x, z, hx: phx, hz: phz });
        }
      }
    }
    // connecting paths between neighbouring houses: a minimum spanning tree over the houses (links up to 55 m),
    // each link an L of 2 m slabs; pieces that would cross a house, a road, water or an existing path are left out
    const hs = others.filter(o => HOUSE.test(o.key));
    const run = (x0, z0, x1, z1) => { // axis-aligned centreline from (x0,z0) to (x1,z1), 2 m wide, checked per metre
      const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0); if (L < 0.5) return;
      const n = Math.max(1, Math.round(L)), sl = L / n, ok = [];
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = alongX ? x0 + (x1 - x0) * t : x0, z = alongX ? z0 : z0 + (z1 - z0) * t;
        ok.push(free(x, z, alongX ? sl / 2 : W / 2, alongX ? W / 2 : sl / 2, null)); }
      // consecutive free metres become one piece (it may overlap a house's ring path: same stones, same height)
      for (let i = 0; i < n;) { if (!ok[i]) { i++; continue; } let e = i; while (e < n && ok[e]) e++;
        const ta = i / n, tb = e / n, cx = alongX ? x0 + (x1 - x0) * (ta + tb) / 2 : x0, cz = alongX ? z0 : z0 + (z1 - z0) * (ta + tb) / 2, hl = (tb - ta) * L / 2;
        pads.push(alongX ? { x: cx, z: cz, hx: hl, hz: W / 2 } : { x: cx, z: cz, hx: W / 2, hz: hl }); i = e; } };
    const par = hs.map((_, i) => i), root = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, join = (a, b) => { par[root(a)] = root(b); };
    const Lpath = (ax, az, bx, bz, lastAlongZ) => { // L from a to b; the last leg along z (or x)
      const cx = lastAlongZ ? bx : ax, cz = lastAlongZ ? az : bz;
      const ext = (fx, fz, tx, tz) => [tx + Math.sign(tx - fx) * W / 2, tz + Math.sign(tz - fz) * W / 2];
      const [ex, ez] = ext(ax, az, cx, cz), [sx, sz] = ext(bx, bz, cx, cz); run(ax, az, ex, ez); run(sx, sz, bx, bz); };
    if (hs.length > 1) {
      const inT = new Uint8Array(hs.length), best = hs.map(() => [Infinity, -1]); inT[0] = 1;
      const d2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
      for (let j = 1; j < hs.length; j++) best[j] = [d2(hs[0], hs[j]), 0];
      for (let step = 1; step < hs.length; step++) {
        let k = -1; for (let j = 0; j < hs.length; j++) if (!inT[j] && (k < 0 || best[j][0] < best[k][0])) k = j;
        if (k < 0) break; inT[k] = 1;
        const A = hs[best[k][1]], B = hs[k];
        if (best[k][0] < 55 * 55) { join(best[k][1], k); // L-shaped link via the free corner
          const c1 = [B.x, A.z], c2 = [A.x, B.z];
          const inside = ([x, z]) => hs.some(o => Math.abs(o.x - x) < o.hx + W && Math.abs(o.z - z) < o.hz + W);
          const [cx, cz] = inside(c1) && !inside(c2) ? c2 : c1;
          // both legs run W/2 past the corner so it is paved fully
          const ext = (fx, fz, tx, tz) => [tx + Math.sign(tx - fx) * W / 2, tz + Math.sign(tz - fz) * W / 2];
          const [ex, ez] = ext(A.x, A.z, cx, cz), [sx, sz] = ext(B.x, B.z, cx, cz);
          run(A.x, A.z, ex, ez); run(sx, sz, B.x, B.z);
        }
        for (let j = 0; j < hs.length; j++) if (!inT[j]) { const d = d2(B, hs[j]); if (d < best[j][0]) best[j] = [d, k]; }
      }
    }
    // every group of linked houses gets one path out to the nearest paved road (from its house closest to one,
    // up to 90 m away); the last leg meets the road square on and stops at the asphalt's edge
    const nearRoad = (x, z) => { let best = null;
      for (const r of ROADS) { if (r.surf < 0) continue;
        for (let i = 0; i + 1 < r.pts.length; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(px - x, pz - z) - r.w;
          if (!best || d < best.d) best = { d, x: px, z: pz, alongX: Math.abs(dx) >= Math.abs(dz) }; } }
      return best; };
    // ... and every house within 40 m of a road has its own way out to it, like a real front path / driveway
    const groups = new Map(); hs.forEach((o, i) => { const g = root(i), q = nearRoad(o.x, o.z); if (!q) return;
      if (q.d < 40 && q.d > 1) { Lpath(o.x, o.z, q.x, q.z, q.alongX); q.done = true; }
      const cur = groups.get(g); if (!cur || q.d < cur.q.d) groups.set(g, { o, q }); });
    for (const { o, q } of groups.values()) if (!q.done && q.d < 90 && q.d > 1) Lpath(o.x, o.z, q.x, q.z, q.alongX);
    if (!pads.length) return 0;
    this.paths = pads.map(p => ({ x: p.x, z: p.z, hx: p.hx + 0.01, hz: p.hz + 0.01 })); this.pathG = null;
    // flatten the 3D grass under the paths
    const d = TRAMPLE.image.data, k = TRAMPLE_N / (2 * HALF);
    for (const p of pads) for (let x = p.x - p.hx; x <= p.x + p.hx; x += 0.8) for (let z = p.z - p.hz; z <= p.z + p.hz; z += 0.8) {
      const i = Math.floor((x + HALF) * k), j = Math.floor((z + HALF) * k); if (i >= 0 && j >= 0 && i < TRAMPLE_N && j < TRAMPLE_N) d[j * TRAMPLE_N + i] = 255; }
    TRAMPLE.needsUpdate = true;
    // each piece a grid (~1 m cells) laid on the terrain + 7 cm, cobbles mapped in world metres
    let gs; const cells = new Map();
    for (const p of pads) {
      const nx = Math.max(1, Math.ceil(p.hx * 2 / 1.0)), nz = Math.max(1, Math.ceil(p.hz * 2 / 1.0));
      const g = new THREE.PlaneGeometry(p.hx * 2, p.hz * 2, nx, nz); g.rotateX(-Math.PI / 2); g.translate(p.x, 0, p.z);
      const P = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, T.heightAt(x, z) + PATH_LIFT); uv.setXY(i, x / 1.4, z / 1.4); }
      g.computeVertexNormals(); const k = Math.floor(p.x / 200) + ',' + Math.floor(p.z / 200); if (!cells.has(k)) cells.set(k, gs = []); else gs = cells.get(k); gs.push(g);
    }
    const mat = new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    if (typeof document !== 'undefined' && document.createElementNS) new THREE.TextureLoader().load('assets/tex/paving.jpg', t => {
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; mat.map = t; mat.needsUpdate = true; });
    for (const l of cells.values()) { const m = new THREE.Mesh(mergeGeometries(l), mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'housePaths'; m.renderOrder = 0.4; this.group.add(m); l.forEach(g => g.dispose()); } // in squares: only those on screen are drawn
    return pads.length;
  }
  layoutBuildings() {
    const mb = this.mb = new ModelBuildings(this);
    const near = (k, x, z, rot, R = 30) => { for (let i = 0; i < 28; i++) { const a = i * 2.4, d = i ? R * (0.15 + i / 28) : 0; const o = mb.add(k, x + Math.cos(a) * d, z + Math.sin(a) * d, rot); if (o) return o; } return null; };
    const HOUSES = ['house-a', 'house-b', 'house-c', 'house-d', 'town-house', 'fam-5', 'fam-6', 'town-house'];
    near('clinic', 66, -100, 0, 40); near('clinic', -110, 64, 1, 40); // brick public buildings (school / clinic)
    // rows of Soviet lock-up garages behind the tall blocks and the panel estate
    for (const [gx, gz, rot] of [[-150, 250, 0], [250, 150, 1], [-100, -205, 0]]) {
      for (let i = 0; i < 8; i++) mb.add('garage-row', gx + (rot ? 0 : i * 3.35), gz + (rot ? i * 3.35 : 0), rot + 2, 2);
    }
    // town: a grid of blocks; panel apartment blocks towards the centre, rows of houses further out
    const step = 42;
    for (let x = -176; x <= 176; x += step) for (let z = -176; z <= 176; z += step) {
      if (Math.abs(x) < 24 || Math.abs(z) < 24) continue;
      const jx = x + (rnd() - 0.5) * 6, jz = z + (rnd() - 0.5) * 6, d = Math.hypot(jx, jz), r = rnd();
      if (d < 150 && r < 0.6 - d / 400 && mb.add('panel-9', jx, jz, rnd() < 0.5 ? 0 : 1)) continue;
      const rot = rnd() < 0.5 ? 0 : 1; // a block of four houses: two rows back to back, each row facing its street
      for (const s of [-1, 1]) for (const t of [-1, 1]) { const o = rot ? [t * 9, s * 10] : [s * 10, t * 9]; mb.add(HOUSES[Math.floor(rnd() * HOUSES.length)], jx + o[0], jz + o[1], rot + (t > 0 ? 0 : 2)); }
    }
    // two tall blocks on the edge of town
    for (const [x, z, rot] of [[-150, 215, 0], [215, 120, 1]]) near('flats-16', x, z, rot, 50);
    // village: farmsteads along the dirt streets (DIRT_ROADS), each house facing its street with a fenced yard and a
    // shed or garage behind; old town houses, family houses and a stucco cottage, ≥ 30 m apart along a street
    const VS = AREAS.filter(a => a.village);
    const VH = ['house-a', 'fam-1', 'house-b', 'fam-2', 'stucco-house', 'house-c', 'fam-3', 'house-d', 'fam-4'];
    const homes = []; let hk = 0;
    for (const r of DIRT_ROADS) {
      let acc = 14;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 1e-3) continue;
        const dx = (bx - ax) / L, dz = (bz - az) / L;
        let t = acc;
        for (; t < L; t += 34) {
          const px = ax + dx * t, pz = az + dz * t;
          if (!VS.some(V => Math.hypot(px - V.x, pz - V.z) < 165)) continue;
          const along = Math.abs(dx) > Math.abs(dz); // street runs along x: houses face it with their long side (rot 0)
          for (const side of [-1, 1]) {
            if (rnd() < 0.18) continue; // an empty plot / meadow
            const key = VH[hk % VH.length], D = BLD_TYPES[key], hd = (along ? D.sz : D.sx) / 2; // half depth, away from the street
            const off = r.w + 7 + hd, nx = -dz * side, nz = dx * side, x = px + nx * off, z = pz + nz * off;
            if (homes.some(h => Math.hypot(h.x - x, h.z - z) < 30)) continue;
            const o = mb.add(key, x, z, (along ? 0 : 1) + (side > 0 ? 0 : 2), 3); if (!o) continue; homes.push(o); hk++;
            // yard: fence from the front garden to behind the outbuilding
            const back = 9 + rnd() * 5, ox = x + nx * back, oz = z + nz * back;
            mb.add(rnd() < 0.6 ? 'shed' : 'garage-row', ox + nx * (hd + 1), oz + nz * (hd + 1), (along ? 0 : 1) + (side > 0 ? 0 : 2), 1);
            const cx = x + nx * back / 2, cz = z + nz * back / 2;
            this.addFenceRing(cx, cz, o.hx + 5 + (along ? 0 : back / 2 + 2), o.hz + 5 + (along ? back / 2 + 2 : 0));
          }
        }
        acc = t - L; // carry the spacing over the polyline's corners
      }
    }
    // industrial estate: brick halls, a tank farm, smokestack and water tower, sheds, containers
    const I = AREAS.find(a => a.id === 'industry');
    for (let i = 0; i < 6; i++) near(['warehouse-a', 'warehouse-b', 'warehouse-c'][i % 3], I.x + ((i % 3) - 1) * 62, I.z + (Math.floor(i / 3) - 0.5) * 60, 1, 14);
    ['ind-tank', 'smokestack', 'ind-tank', 'water-tower', 'ind-tank'].forEach((k, i) => near(k, I.x - 70 + i * 34, I.z + 85, 0, 12));
    for (let i = 0; i < 4; i++) near('ind-capsule', I.x + 70 + (i % 2) * 9, I.z + 60 + Math.floor(i / 2) * 9, 0, 8);
    for (let i = 0; i < 6; i++) near('container', I.x + 105 + (i % 2) * 8, I.z - 40 + Math.floor(i / 2) * 18, 1, 10);
    near('ind-garage', I.x - 120, I.z - 20, 0, 30); near('ind-garage2', I.x - 120, I.z + 30, 0, 30); near('warehouse-a', I.x + 20, I.z - 110, 1, 30);
    // military base: Quonset sheds, a hall, water tower, containers
    const B = AREAS.find(a => a.id === 'base');
    near('ind-garage2', B.x - 50, B.z - 30, 0, 20); near('ind-garage2', B.x - 28, B.z - 30, 0, 20); near('ind-garage', B.x - 6, B.z - 30, 0, 20);
    near('warehouse-c', B.x + 35, B.z - 40, 1, 25); near('ind-garage', B.x + 40, B.z + 30, 1, 25); near('water-tower', B.x - 45, B.z + 40, 0, 20);
    for (let i = 0; i < 4; i++) near('container', B.x + 10 + i * 7, B.z - 75, 1, 15);
    // the outer towns: blocks of houses round the crossroads, a few panel blocks, a clinic, a water tower
    for (const A of AREAS.filter(a => a.town)) {
      near('clinic', A.x + 62, A.z - 62, 0, 40); near('water-tower', A.x - 110, A.z + 92, 0, 30);
      for (let x = -134; x <= 134; x += step) for (let z = -134; z <= 134; z += step) {
        if (Math.hypot(x, z) > 150) continue; const jx = A.x + x + (rnd() - 0.5) * 6, jz = A.z + z + (rnd() - 0.5) * 6;
        if (rnd() < 0.2 && mb.add('panel-9', jx, jz, rnd() < 0.5 ? 0 : 1)) continue;
        const rot = rnd() < 0.5 ? 0 : 1;
        for (const s of [-1, 1]) for (const t of [-1, 1]) { const o = rot ? [t * 9, s * 10] : [s * 10, t * 9], k = HOUSES[Math.floor(rnd() * HOUSES.length)]; if (rnd() < 0.12) continue; mb.add(k, jx + o[0], jz + o[1], rot + (t > 0 ? 0 : 2)); }
      }
    }
    // airfield: hangars and halls along the apron, stores, a water tower
    const F = AREAS.find(a => a.id === 'airfield');
    for (let i = 0; i < 5; i++) near(i % 2 ? 'ind-garage' : 'ind-garage2', F.x - 80 + i * 24, F.z - 40, 0, 12);
    near('warehouse-c', F.x + 70, F.z - 30, 0, 25); near('water-tower', F.x - 115, F.z + 5, 0, 20); near('clinic', F.x - 20, F.z - 95, 0, 25);
    for (let i = 0; i < 5; i++) near('container', F.x + 100 + (i % 2) * 8, F.z + 10 + Math.floor(i / 2) * 16, 1, 12);
    // buildings a tank can drive into (halls.js), where the ground is level enough and their doors stay free: last, so that all the rest keeps its place
    const hall = (k, x, z, R = 60) => { for (let i = 0; i < 90; i++) { const a = i * 2.4, d = R * Math.sqrt(i / 90), o = mb.add(k, x + Math.cos(a) * d, z + Math.sin(a) * d, i % 4); if (o) return o; } return null; };
    hall('h-factory', I.x + 20, I.z + 20, 110); hall('h-factory', I.x - 40, I.z - 60, 130); hall('h-garage', I.x + 90, I.z + 20, 110); hall('h-ruin', I.x - 60, I.z + 120, 110);
    hall('h-garage', B.x + 5, B.z + 25); hall('h-garage', B.x - 60, B.z + 70, 90); hall('h-garage', F.x - 30, F.z + 5, 90); hall('h-factory', F.x + 60, F.z + 60, 120); hall('h-ruin', F.x - 110, F.z + 90, 100);
    for (const V of VS) for (const s of [-1, 1]) hall('h-barn', V.x + s * 60, V.z + s * 45, 100);
    for (const [x, z] of [[-215, -120], [205, -150], [-120, 230], [230, 60]]) hall(x < 0 ? 'h-ruin' : 'h-garage', x, z, 90);
    for (const A of AREAS.filter(a => a.town)) { hall('h-factory', A.x - 150, A.z - 60, 110); hall('h-ruin', A.x + 150, A.z + 60, 110); }
    oldSites(this); // the old houses, hangars and ruins
    return mb.list.length;
  }
  addModelBuildings(gltf) { return this.mb.attach(gltf); }
  // ---------------- meshes ----------------
  buildMeshes() {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    this.im = {}; this.mats = {};
    const FT = facadeTextures(this.gfx.texture);
    const matFor = k => this.mats[k] || (this.mats[k] = worldMappedMaterial(FT[RENDER[k][0]], RENDER[k][1], { roughness: RENDER[k][2], metalness: k === 'steel' ? 0.4 : 0, relief: FT.relief && FT.relief[RENDER[k][0]] }));
    const counts = {}; for (const b of this.blocks) { b.rmat = b.rmat || b.mat; counts[b.rmat] = (counts[b.rmat] || 0) + 1; }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    for (const k of Object.keys(counts)) {
      const im = new CellIM(geo, matFor(k), 64, () => this.gfx.view + 60); im.castShadow = true; im.receiveShadow = true;
      this.im[k] = im; this.group.add(im);
    }
    for (const b of this.blocks) b.inst = this.im[b.rmat].alloc(b.x, b.z);
    for (const im of Object.values(this.im)) im.build();
    for (const b of this.blocks) {
      const im = this.im[b.rmat];
      const vy = b.vis ? b.vis.y : b.y, vhy = b.vis ? b.vis.hy : b.hy;
      m4.compose(p.set(b.x, vy, b.z), q.identity(), s.set(b.hx * 2, Math.max(1e-4, vhy * 2), b.hz * 2)); im.setMatrixAt(b.inst, m4);
      const t = b.tint || [1, 1, 1], v = 0.93 + Math.random() * 0.1;
      c.setRGB(t[0] * v, t[1] * v, t[2] * v); im.setColorAt(b.inst, c);
    }
    for (const im of Object.values(this.im)) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); }
    // decor (glass, frames, doors, gable roof wedges, rooftop plant)
    const dcount = {}; for (const d of this.decor) dcount[d.type] = (dcount[d.type] || 0) + 1;
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1c262c, roughness: 0.06, metalness: 0.85, envMapIntensity: 1.4 });
    const plain = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.45, metalness: 0.6 });
    const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14), wedge = wedgeGeometry(false), peak = wedgeGeometry(true);
    this.dIMs = {};
    for (const [type, n] of Object.entries(dcount)) {
      let g = geo, m = plain;
      if (type === 'glass') m = glassMat;
      else if (type === 'ac' || type === 'tank') { m = metal; if (type === 'tank') g = cyl; }
      else if (type === 'chimney') m = matFor('brick');
      else if (type === 'hut') m = matFor('concrete');
      else if (type.startsWith('wedge:') || type.startsWith('peak:')) { g = type.startsWith('peak:') ? peak : wedge; m = [matFor('roof'), matFor(type.split(':')[1])]; }
      // small details (glass, frames, rooftop plant) are not drawn far away; roofs follow the view distance
      const far = type.startsWith('wedge:') || type.startsWith('peak:') || type === 'chimney' ? () => this.gfx.view + 60 : () => Math.min(this.gfx.view, 320);
      const im = new CellIM(g, m, 64, far); im.castShadow = type !== 'glass' && type !== 'frame'; im.receiveShadow = true;
      this.dIMs[type] = im; this.group.add(im);
    }
    for (const d of this.decor) d.idx = this.dIMs[d.type].alloc(d.x, d.z);
    for (const im of Object.values(this.dIMs)) im.build();
    for (const d of this.decor) {
      const im = this.dIMs[d.type];
      m4.compose(p.set(d.x, d.y, d.z), q.setFromAxisAngle(UP, d.rotY), s.set(d.sx, d.sy, d.sz)); im.setMatrixAt(d.idx, m4);
      const t = d.type.startsWith('wedge:') || d.type.startsWith('peak:') ? (d.owner.tint || [1, 1, 1]) : null;
      if (d.color !== null) c.setHex(d.color); else if (t) c.setRGB(t[0], t[1], t[2]); else c.setRGB(1, 1, 1);
      im.setColorAt(d.idx, c);
    }
    for (const im of Object.values(this.dIMs)) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); }
    // trees
    for (const t of this.trees) { const v = 0.8 + rnd() * 0.4, y = rnd() * 0.15; t.tint = LAYOUT && LAYOUT.WILD ? new THREE.Color().setRGB(...wildTint(t, rnd)) : new THREE.Color().setRGB(v * (1 + y), v * (1 + y * 0.6), v * (1 - y * 0.5)); } // every tree has a colour of its own
    this.treeIM = new Trees(this.trees, this.gfx, () => Math.min(this.gfx.view, 700) + 40); this.group.add(this.treeIM); this.windT = this.treeIM.time;
    // fences
    this.fenceIM = new CellIM(plankFence(), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1 }), 64, () => Math.min(this.gfx.view, 350));
    this.fenceIM.castShadow = true; this.group.add(this.fenceIM);
    for (const f of this.fences) f.idx = this.fenceIM.alloc(f.x, f.z); this.fenceIM.build();
    for (const f of this.fences) { m4.compose(p.set(f.x, f.y, f.z), q.setFromAxisAngle(UP, f.rot), s.set(0.12, f.h, f.len)); this.fenceIM.setMatrixAt(f.idx, m4); }
    this.fenceIM.instanceMatrix.needsUpdate = true; this.fenceIM.computeBoundingSphere();
  }
  // per-frame: hide instance cells past their draw distance (frustum culling of cells is done by three.js)
  cull(cam, vc, fov) {
    if (this.treeIM) this.treeIM.cull(cam, vc, fov); if (this.siteTrees) this.siteTrees.cull(cam, vc, fov); // (a training place's own)
    for (const im of [...Object.values(this.im), ...Object.values(this.dIMs), this.fenceIM]) im && im.cull(cam, vc);
    if (!vc) return;
    if (this.mb) this.mb.cull(vc);
    const far = (this.px || 1080) / (2 * Math.tan(fov * Math.PI / 360)) * 1.8; // (a car lower than a pixel is not drawn)
    for (const c of this.cars) if (c.kind === 'car') { if (Math.hypot(c.g.position.x - cam.x, c.g.position.z - cam.z) > far) c.g.visible = false; else vc.object(c.g, 3); }
    if (this.newCars) { this.newCars = false; if (this.fleet) this.fleet.dispose(); this.fleet = new Fleet(this.group, this.cars); } if (this.fleet) this.fleet.update(cam, Math.tan(fov * Math.PI / 360) / 0.466);
    // settled rubble: per-cell instanced meshes
    if (this.rCells) for (const c of this.rCells.values()) c.im.visible = c.n > 0 && vc.sphere(c.bs.center, c.bs.radius, 2);
    // flying debris: one mesh whose bounds are refitted every frame in update()
    if (this.dIM) this.dIM.visible = this.dLive > 0 && vc.sphere(this.dIM.boundingSphere.center, this.dIM.boundingSphere.radius);
    // trees falling / fallen
    for (const f of this.falling) vc.object(f.g, 9);
  }
  // ---------------- queries ----------------
  queryBlocks(x, z, r) {
    const out = new Set();
    const x0 = Math.floor((x - r) / HC), x1 = Math.floor((x + r) / HC), z0 = Math.floor((z - r) / HC), z1 = Math.floor((z + r) / HC);
    for (let i = x0; i <= x1; i++) for (let k = z0; k <= z1; k++) { const a = this.hash.get(hkey(i, k)); if (a) for (const b of a) if (b.alive) out.add(b); }
    return [...out];
  }
  queryProps(x, z, r) {
    const out = [];
    const x0 = Math.floor((x - r) / HC), x1 = Math.floor((x + r) / HC), z0 = Math.floor((z - r) / HC), z1 = Math.floor((z + r) / HC);
    const seen = new Set(); // big model buildings sit in several cells
    for (let i = x0; i <= x1; i++) for (let k = z0; k <= z1; k++) { const a = this.phash.get(hkey(i, k)); if (a) for (const o of a) if (o.alive && !seen.has(o)) { seen.add(o); out.push(o); } }
    return out;
  }
  // 1 for every 8 m cell a road, path, pad, deck or bridge approach reaches into (see groundAt)
  builtGrid() {
    const GN = 2 * HALF / HC, B = this._built = new Uint8Array(GN * GN); this._builtP = this.pads; this._builtA = this.approach; this._builtR = this.T.roadAt; this._builtH = this.paths;
    const mark = (x0, x1, z0, z1) => { for (let k = Math.max(0, Math.floor((z0 + HALF) / HC)); k <= Math.min(GN - 1, Math.floor((z1 + HALF) / HC)); k++) for (let i = Math.max(0, Math.floor((x0 + HALF) / HC)); i <= Math.min(GN - 1, Math.floor((x1 + HALF) / HC)); i++) B[k * GN + i] = 1; };
    for (const l of [this.paths, this.pads]) if (l) for (const p of l) mark(p.x - p.hx, p.x + p.hx, p.z - p.hz, p.z + p.hz);
    for (const o of this.mb ? this.mb.halls : []) mark(o.x - o.hx, o.x + o.hx, o.z - o.hz, o.z + o.hz);
    if (this.approach) for (const a of this.approach) mark(Math.min(a.xe, a.xf), Math.max(a.xe, a.xf), BRIDGE.z - a.half, BRIDGE.z + a.half);
    if (this.T.roadCells) this.T.roadCells((x, z, s) => mark(x, x + s - 0.01, z, z + s - 0.01));
    for (const l of this.hash.values()) for (const b of l) if (b.deck) mark(b.x - b.hx, b.x + b.hx, b.z - b.hz, b.z + b.hz);
    return B;
  }
  // Highest walkable support (terrain or bridge deck / rubble-free slab) below refY + step
  // bare: without the rubble lying on it (where falling pieces come to rest)
  groundAt(x, z, refY, bare = false) {
    let h = this.T.heightAt(x, z);
    // most of the map is bare ground: one look at an 8 m grid tells whether anything built can lie here at all
    const gi = Math.floor((x + HALF) / HC), gk = Math.floor((z + HALF) / HC), GN = 2 * HALF / HC;
    if (!this.testCourse && gi >= 0 && gk >= 0 && gi < GN && gk < GN && !(this._built && this._builtP === this.pads && this._builtA === this.approach && this._builtR === this.T.roadAt && this._builtH === this.paths ? this._built : this.builtGrid())[gk * GN + gi]) return !bare && this.rub ? h + this.rub.at(x, z) : h;
    if (this.T.roadAt) { const r = this.T.roadAt(x, z); if (r > h) h = r; } // the drawn road surface (see roads.js)
    if (this.mb && this.mb.mounds.length) { const m = this.mb.heightAt(x, z); if (m > h) h = m; } // rubble heaps
    if (this.paths) { // house paths: the stones lie PATH_LIFT above the terrain, sloping with it
      if (!this.pathG) { const G = this.pathG = new Map();
        for (const p of this.paths) for (let i = Math.floor((p.x - p.hx) / 8); i <= Math.floor((p.x + p.hx) / 8); i++) for (let k = Math.floor((p.z - p.hz) / 8); k <= Math.floor((p.z + p.hz) / 8); k++) { const key = i * 4096 + k; let l = G.get(key); if (!l) G.set(key, l = []); l.push(p); } }
      const l = this.pathG.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8));
      if (l) for (const p of l) if (Math.abs(x - p.x) <= p.hx && Math.abs(z - p.z) <= p.hz) { const t = this.T.heightAt(x, z) + PATH_LIFT; if (t > h) h = t; break; } }
    if (this.pads) { // raised parking pads, looked up in an 8 m grid (there are hundreds)
      if (this._padN !== this.pads.length) { this._padN = this.pads.length; const G = this._padG = new Map();
        for (const p of this.pads) for (let i = Math.floor((p.x - p.hx) / 8); i <= Math.floor((p.x + p.hx) / 8); i++) for (let k = Math.floor((p.z - p.hz) / 8); k <= Math.floor((p.z + p.hz) / 8); k++) { const key = i * 4096 + k; let l = G.get(key); if (!l) G.set(key, l = []); l.push(p); } }
      const l = this._padG.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8));
      if (l) for (const p of l) if (Math.abs(x - p.x) <= p.hx && Math.abs(z - p.z) <= p.hz && p.top > h && !(p.deck && p.top > refY + 1.2)) h = p.top; }
    if (this.mb && this.mb.halls.length) { const f = this.mb.floorAt(x, z); if (f > h) h = f; } // the floor of a building one drives into, and its ramps
    if (this.testCourse) { const t = this.testCourse.heightAt(x, z); if (t > h) h = t; } // test mode: suspension course obstacles
    if (!bare && this.rub) h += this.rub.at(x, z); // rubble heaps and the remains of buildings (rubble.js)
    const a = this.hash.get(hkey(Math.floor(x / HC), Math.floor(z / HC)));
    if (a) for (const b of a) {
      if (!b.alive || !b.deck) continue;
      if (Math.abs(x - b.x) <= b.hx && Math.abs(z - b.z) <= b.hz) {
        // the bridge deck: stand on its asphalt layer (6 cm) or, outside the carriageway, on the raised footway (22 cm)
        const top = b.y + b.hy + (Math.abs(z - BRIDGE.z) > 7.0 ? 0.22 : 0.06); if (top > h && top < refY + 1.2) h = top;
      }
    }
    if (this.approach) for (const ap of this.approach) { // the sloping approach slabs at both ends of the bridge
      const t = (x - ap.xe) * ap.dir / Math.abs(ap.xf - ap.xe), az = Math.abs(z - BRIDGE.z);
      if (t < 0 || t > 1 || az > ap.half) continue;
      const top = az > ap.cw ? (ap.yd + 0.22) + (ap.yg + 0.02 - ap.yd - 0.22) * t : (ap.yd + 0.06) + (ap.yr + 0.06 - ap.yd - 0.06) * t;
      if (top > h && top < refY + 1.2) h = top;
    }
    return h;
  }
  // Segment raycast against blocks, trunks, vehicles, fences. Returns nearest hit.
  raycast(p0, p1, ignoreSmall = false, noTrees = false) {
    const d = tmpD.subVectors(p1, p0); const L = d.length(); if (L < 1e-6) return null; d.divideScalar(L);
    let best = null, bt = L;
    const seen = SEEN; seen.clear();
    const steps = Math.ceil(L / (HC * 0.5));
    for (let s = 0; s <= steps; s++) {
      const t = Math.min(L, s * HC * 0.5); const x = p0.x + d.x * t, z = p0.z + d.z * t;
      const k = hkey(Math.floor(x / HC), Math.floor(z / HC));
      if (seen.has(k)) continue; seen.add(k);
      const a = this.hash.get(k);
      if (a) for (const b of a) {
        if (!b.alive) continue;
        const r = rayAABB(p0, d, b.x - b.hx, b.y - b.hy, b.z - b.hz, b.x + b.hx, b.y + b.hy, b.z + b.hz, bt);
        if (r && r.t < bt) { bt = r.t; best = { t: r.t, kind: 'block', obj: b, normal: r.n.clone() }; }
      }
      const pa = this.phash.get(k);
      if (pa) for (const o of pa) {
        if (!o.alive) continue;
        if ((o.kind === 'fence' || o.kind === 'pole') && ignoreSmall || noTrees && o.kind === 'tree') continue;
        if (o.kind === 'bld') { const h = this.mb.ray(o, p0, d, bt, rayAABB); if (h && h.t < bt) { bt = h.t; best = { t: h.t, kind: 'bld', obj: o, chunk: h.chunk, normal: h.n.clone() }; } continue; }
        let r;
        if (o.kind === 'tree') r = rayAABB(p0, d, o.x - 0.35, o.y - 1, o.z - 0.35, o.x + 0.35, o.y + o.h * 0.45, o.z + 0.35, bt);
        else if (o.kind === 'fence') r = rayAABB(p0, d, o.x - 0.6, o.y, o.z - 0.6, o.x + 0.6, o.y + o.h, o.z + 0.6, bt);
        else r = rayAABB(p0, d, o.x - o.hx, o.y, o.z - o.hz, o.x + o.hx, o.y + o.h, o.z + o.hz, bt);
        if (r && r.t < bt) { bt = r.t; best = { t: r.t, kind: o.kind, obj: o, normal: r.n.clone() }; }
      }
    }
    if (this.rub) { const h = this.rub.ray(p0, d, bt); if (h) best = { t: h.t, kind: 'rubble', obj: null, normal: h.n }; } // rubble stops shells and blocks the view
    if (best) best.point = p0.clone().addScaledVector(d, best.t);
    return best;
  }
  // ---------------- damage ----------------
  damageBlock(b, dmg, dir) {
    if (!b.alive || (b.bld && b.bld.kind === 'bridge')) return false; // the bridge cannot be destroyed
    b.hp -= dmg;
    if (b.hp > 0) return false;
    this.removeBlock(b, dir, true);
    return true;
  }
  // debris colour: material colour x building tint, a bit darker (broken faces are dirtier than the facade)
  blockColor(b) { const c = new THREE.Color(MATS[b.mat].col), t = b.tint || [1, 1, 1]; return c.setRGB(c.r * t[0] * 0.6, c.g * t[1] * 0.6, c.b * t[2] * 0.6); }
  hideDecor(b) {
    const l = this.decorOf.get(b); if (!l) return; const bd = this.gfx.bdebris ?? 2;
    for (const d of l) {
      if (d.idx < 0 || d.gone) continue; d.gone = true; const im = this.dIMs[d.type]; im.setMatrixAt(d.idx, ZERO); im.instanceMatrix.needsUpdate = true;
      if (bd === 0) continue;
      if (d.type === 'glass') { // shattered pane: glints + a few shards that stay on the ground
        for (let i = 0; i < this.fx.n(6); i++) this.fx.glow.emit(d.x, d.y, d.z, (Math.random() - .5) * 5, Math.random() * 3, (Math.random() - .5) * 5, 0.12, 0.8, 0.9, 1, 0.9, 0.5 + Math.random() * 0.5, 0, 0.5, 9.8);
        for (let i = 0; i < 2; i++) this.spawnDebris(d.x, d.y, d.z, (Math.random() - .5) * 3, Math.random() * 2, (Math.random() - .5) * 3, 0.25, 0.02, 0.2, 0x2a3a44, 30, true);
      } else if (d.type.startsWith('wedge') || d.type.startsWith('peak')) {
        for (let i = 0; i < 2; i++) this.spawnDebris(d.x + (Math.random() - .5) * d.sx * 0.6, d.y, d.z + (Math.random() - .5) * d.sz * 0.6, (Math.random() - .5) * 3, 1 + Math.random() * 2, (Math.random() - .5) * 3, 0.5, 0.12, 0.4, MATS.roof.col, 30, true);
      }
    }
  }
  removeBlock(b, dir, burst) {
    if (b.bld && b.bld.kind === 'bridge') return;
    b.alive = false;
    const im = this.im[b.rmat]; im.setMatrixAt(b.inst, ZERO); im.instanceMatrix.needsUpdate = true;
    this.hideDecor(b);
    const M = MATS[b.mat], bc = this.blockColor(b), bd = this.gfx.bdebris ?? 2;
    if (burst && bd === 0) this.fx.dust(new THREE.Vector3(b.x, b.y, b.z), M.dust, 2, 2, 1.5, 1); // 'Mati': only a small puff
    else if (burst) {
      // chunks fly off and settle as permanent rubble; a low heap stays where the block stood
      const n = bd === 1 ? 1 : Math.max(2, Math.round(5 * Math.min(2, this.gfx.debris / 150)));
      for (let i = 0; i < n; i++) {
        const sz = 0.18 + Math.random() * 0.4;
        this.spawnDebris(b.x + (Math.random() - .5) * b.hx * 2, b.y + (Math.random() - .5) * b.hy * 2, b.z + (Math.random() - .5) * b.hz * 2,
          (dir ? dir.x * 2.2 : 0) + (Math.random() - .5) * 2.4, Math.random() * 1.6, (dir ? dir.z * 2.2 : 0) + (Math.random() - .5) * 2.4,
          sz, sz * (0.5 + Math.random() * 0.5), sz * (0.7 + Math.random() * 0.5), bc, 0, true);
      }
      const gy = this.groundAt(b.x, b.z, b.y, true);
      if (!b.floor && b.y - b.hy - gy < 12) for (let i = 0; i < (bd === 1 ? 1 : 2); i++) { const w = Math.min(1.6, Math.max(b.hx, b.hz) * 1.6) * (0.6 + Math.random() * 0.4);
        this.addRubble(b.x + (Math.random() - .5) * 1.2 + (dir ? dir.x : 0) * 0.8, gy + 0.08, b.z + (Math.random() - .5) * 1.2 + (dir ? dir.z : 0) * 0.8, w, w * 0.32, w * (0.7 + Math.random() * 0.4), bc.clone().multiplyScalar(0.8 + Math.random() * 0.2)); }
      // chips and a slow, lingering dust cloud
      if (bd === 2) for (let i = 0; i < this.fx.n(6); i++) { const v = 2 + Math.random() * 4; this.fx.smoke.emit(b.x, b.y, b.z, (dir ? dir.x * v : 0) + (Math.random() - .5) * v, Math.random() * v * 0.8, (dir ? dir.z * v : 0) + (Math.random() - .5) * v, 0.18 + Math.random() * 0.15, M.dust[0] * 0.7, M.dust[1] * 0.7, M.dust[2] * 0.7, 1, 0.9 + Math.random() * 0.8, 0, 0.3, 9.8); }
      this.fx.debrisDust(new THREE.Vector3(b.x, b.y, b.z), M.dust, bd === 1 ? 0.4 : 1);
    }
    if (b.bld) this.dirty.add(b.bld);
  }
  // Structural support: 0-1 BFS from grounded blocks. Vertical links are free, horizontal links cost 1.
  checkSupport(B) {
    let changed = true, iter = 0, fell = 0;
    while (changed && iter++ < 6) {
      changed = false;
      const cost = new Map(); const dq = [];
      for (const b of B.blocks) if (b.alive && (b.ground || b.gj === 0)) { cost.set(b, 0); dq.push(b); }
      let head = 0; const front = [];
      // deque emulation: two lists
      while (head < dq.length || front.length) {
        const b = front.length ? front.pop() : dq[head++];
        const c = cost.get(b);
        for (const [di, dj, dk] of NB) {
          const n = B.cells.get(`${b.gi + di},${b.gj + dj},${b.gk + dk}`);
          if (!n || !n.alive) continue;
          const nc = c + (dj === 0 ? 1 : 0);
          const lim = n.slab ? B.limitSlab : B.limitWall;
          if (nc > lim) continue;
          const old = cost.get(n);
          if (old === undefined || nc < old) { cost.set(n, nc); if (dj === 0) dq.push(n); else front.push(n); }
        }
      }
      for (const b of B.blocks) if (b.alive && !cost.has(b)) { this.collapse(b); changed = true; fell++; }
    }
    if (B.kind === 'house' && !B.falling) this.checkBase(B);
    if (fell > 0) {
      const c = B.blocks.find(b => !b.alive) || B.blocks[0];
      this.audio.crumble(new THREE.Vector3(c.x, c.y, c.z), MATS[c.mat].snd);
      if (fell > 6) this.fx.explosion(new THREE.Vector3(c.x, c.y, c.z), 0.0001, MATS[c.mat].dust);
    }
    return fell;
  }
  // Ground-storey walls carry the house. With a few holes it stands; once less than BASE_KEEP of them survive the
  // whole upper structure comes down, slowly when much wall is left (it sags and creaks first), fast when little is.
  baseWalls(B) { return B._base || (B._base = B.blocks.filter(b => !b.slab && b.gj <= 1)); }
  baseRatio(B) { const w = this.baseWalls(B); let a = 0; for (const b of w) if (b.alive) a++; return w.length ? a / w.length : 1; }
  checkBase(B) {
    const r = this.baseRatio(B); if (r >= BASE_KEEP) return false;
    const w = this.baseWalls(B); let cx = 0, cz = 0, n = 0;
    for (const b of w) if (!b.alive) { cx += b.x; cz += b.z; n++; } // the side that is shot away goes first
    if (n) { cx /= n; cz /= n; }
    const k = r / BASE_KEEP; // 0 = nothing left .. 1 = just at the limit
    const list = B.blocks.filter(b => b.alive && b.gj >= 2).map(b => ({ b, key: Math.hypot(b.x - cx, b.z - cz) - b.gj * 0.35 + Math.random() * 1.5 }));
    // ground-storey stubs: the upper half of what is left of the storey breaks too, the lowest course stays standing
    for (const b of w) if (b.alive && b.gj === 1) list.push({ b, key: Math.hypot(b.x - cx, b.z - cz) + 2 + Math.random() * 2 });
    list.sort((a, b) => a.key - b.key);
    B.falling = { t: 0, delay: 0.4 + k * 3.5, dur: 1.8 + k * 6, list: list.map(e => e.b), done: 0, cx, cz, creak: 0 };
    this.collapsing.push(B);
    const c = list[0] ? list[0].b : w[0]; if (c) this.audio.crumble(new THREE.Vector3(c.x, c.y, c.z), MATS[c.mat].snd);
    return true;
  }
  tickCollapse(dt) {
    for (let i = this.collapsing.length - 1; i >= 0; i--) {
      const B = this.collapsing[i], F = B.falling; F.t += dt;
      const top = F.list[F.list.length - 1] || F.list[0];
      if (F.t < F.delay) { // sagging: dust and grit trickle from the cracks
        F.creak -= dt; if (F.creak <= 0 && top) { F.creak = 0.35 + Math.random() * 0.4; const b = F.list[Math.floor(Math.random() * Math.min(F.list.length, 12))];
          if (b && b.alive) { this.fx.debrisDust(new THREE.Vector3(b.x, b.y - b.hy, b.z), MATS[b.mat].dust, 0.25); if (Math.random() < 0.5) this.spawnDebris(b.x, b.y - b.hy, b.z, 0, -0.5, 0, 0.15, 0.1, 0.12, this.blockColor(b), 0, true); } }
        continue;
      }
      const u = Math.min(1, (F.t - F.delay) / F.dur), want = Math.floor(F.list.length * u * u * (3 - 2 * u)); // eases in and out
      let fell = 0;
      while (F.done < want) { const b = F.list[F.done++]; if (b.alive) { this.collapse(b); fell++; } }
      if (fell) { if (Math.random() < 0.25 + fell * 0.05) { const b = F.list[F.done - 1]; this.audio.crumble(new THREE.Vector3(b.x, b.y, b.z), MATS[b.mat].snd); this.fx.debrisDust(new THREE.Vector3(b.x, b.y, b.z), MATS[b.mat].dust, 0.8); } }
      if (u >= 1) { this.collapsing.splice(i, 1); this.dirty.add(B); }
    }
  }
  collapse(b) {
    b.alive = false;
    const im = this.im[b.rmat]; im.setMatrixAt(b.inst, ZERO); im.instanceMatrix.needsUpdate = true;
    this.hideDecor(b);
    const bd = this.gfx.bdebris ?? 2;
    if (bd === 0) return; // 'Mati': the block simply disappears
    if (bd === 1 && Math.random() < 0.5) { const gy = this.groundAt(b.x, b.z, b.y, true); if (Math.random() < 0.5) this.addRubble(b.x, gy + 0.1, b.z, b.hx * 1.6, 0.4, b.hz * 1.6, this.blockColor(b)); return; }
    // the block itself falls as a rigid body
    this.spawnDebris(b.x, b.y, b.z, (Math.random() - .5) * 2, -1, (Math.random() - .5) * 2, b.hx * 2, b.hy * 2, b.hz * 2, this.blockColor(b), 0, true, true);
    if (Math.random() < 0.35) this.fx.debrisDust(new THREE.Vector3(b.x, b.y, b.z), MATS[b.mat].dust, 0.7);
  }
  // explosion at pos: blast radius r, strength for blocks
  explode(pos, r, power, dir) {
    let n = 0;
    if (this.mb) this.mb.blast(pos, r, power);
    for (const b of this.queryBlocks(pos.x, pos.z, r + 2)) {
      const dx = Math.max(Math.abs(pos.x - b.x) - b.hx, 0), dy = Math.max(Math.abs(pos.y - b.y) - b.hy, 0), dz = Math.max(Math.abs(pos.z - b.z) - b.hz, 0);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > r) continue;
      const out = new THREE.Vector3(b.x - pos.x, 0.3, b.z - pos.z).normalize();
      if (this.damageBlock(b, power * (1 - d / r) * (0.8 + Math.random() * 0.4), out)) n++;
    }
    for (const o of this.queryProps(pos.x, pos.z, r + 3)) {
      const d = Math.hypot(o.x - pos.x, o.z - pos.z);
      if (o.kind === 'tree' && d < r * 0.6 + 0.6 && power > 120) this.fellTree(o, new THREE.Vector3(o.x - pos.x, 0, o.z - pos.z));
      else if (o.kind === 'fence' && d < r + 1) this.breakFence(o, new THREE.Vector3(o.x - pos.x, 0, o.z - pos.z).normalize());
      else if (o.kind === 'pole' && d < r * 0.7 + 0.5 && power > 60) o.knock(new THREE.Vector3(o.x - pos.x, 0, o.z - pos.z));
      else if ((o.kind === 'car' || o.kind === 'fuel') && d < r + Math.max(o.hx, o.hz) && power > 80) this.blowCar(o);
    }
    this.flush();
    return n;
  }
  flush() { if (!this.dirty.size) return; const list = [...this.dirty]; this.dirty.clear(); for (const B of list) this.checkSupport(B); }
  fellTree(t, dir) {
    if (!t.alive) return; t.alive = false; const IM = t.im || this.treeIM; IM.fell(t);
    dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0); dir.normalize();
    const g = new THREE.Group(); g.position.set(t.x, t.y - 0.2, t.z);
    g.add(IM.single(t)); this.group.add(g);
    const axis = new THREE.Vector3(dir.z, 0, -dir.x);
    this.falling.push({ g, axis, ang: 0, vel: 0.3, t: 0 });
    if (this.falling.length > 50) { const f = this.falling.shift(); this.group.remove(f.g); }
    this.audio.crumble(new THREE.Vector3(t.x, t.y + 2, t.z), 'wood');
  }
  breakFence(f, dir) {
    if (!f.alive) return; f.alive = false; this.fenceIM.setMatrixAt(f.idx, ZERO); this.fenceIM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 2; i++) this.spawnDebris(f.x, f.y + 0.6, f.z, dir.x * 5 + (Math.random() - .5) * 3, 2 + Math.random() * 3, dir.z * 5 + (Math.random() - .5) * 3, 0.12, 0.8, f.len * 0.5, MATS.wood.col, 0, true);
  }
  // a car that burnt out long ago (placed as such): black shell, no glass, low on its rims; no fire, no blast
  wreckCar(o, rnd = Math.random) {
    o.wreck = true; o.alive = false; o.dead = true;
    o.g.position.y = o.y - 0.14; o.g.rotation.z = (rnd() - 0.5) * 0.08; o.g.rotation.x = (rnd() - 0.5) * 0.06;
    this.burnMats(o);
    // years-old wreck: rusted, ash-grey rather than the fresh soot black
    if (o.mats) for (const m of o.mats) if (!m.transparent) m.color.setHex(m.map ? 0x4a3a30 : ((o.x * 7 + o.z * 3) | 0) % 2 ? 0x3b2c22 : 0x2f2924);
    else if (o.body && o.body.material) o.body.material.color.setHex(0x3b2c22);
    o.rust = true;
  }
  burnMats(o) {
    if (o.mats) for (const m of o.mats) { if (m.transparent) { m.opacity = 0; m.visible = false; continue; } // glass shattered
      m.color.setHex(0x0d0b0a); if (m.map) m.color.setHex(0x1a1614); m.metalness = 0.1; m.roughness = 1; m.envMapIntensity = 0.15; if (m.emissive) m.emissive.setHex(0); } // burnt out
    else if (o.body && o.body.material) { o.body.material.color.setHex(0x1b1715); o.body.material.metalness = 0.1; o.body.material.roughness = 1; }
  }
  blowCar(o, crushed = false) {
    if (!o.alive) return; o.alive = false;
    const p = new THREE.Vector3(o.x, o.y + 1, o.z);
    const big = o.kind === 'fuel';
    this.fx.explosion(p, big ? 3 : 1.2, [0.2, 0.18, 0.16]); this.audio.explosion(p, big ? 2 : 1);
    this.burnMats(o);
    if (crushed) o.g.scale.y = 0.45;
    else { o.g.position.y += big ? 0 : 0.6; o.g.rotation.z = (Math.random() - .5) * 0.5; o.g.rotation.x = (Math.random() - .5) * 0.4; setTimeout(() => { o.g.position.y = o.y; }, 260); }
    this.fx.fire(null, p, big ? 40 : 14, big ? 4 : 1.3);
    for (let i = 0; i < (big ? 10 : 4); i++) this.spawnDebris(p.x, p.y, p.z, (Math.random() - .5) * 18, 6 + Math.random() * 10, (Math.random() - .5) * 18, 0.4 + Math.random() * 0.6, 0.1 + Math.random() * 0.3, 0.3 + Math.random() * 0.6, 0x2a2624, 0, true);
    if (big) this.explode(p, 14, 400);
    o.dead = true;
    if (this.onPropDestroyed) this.onPropDestroyed(o);
  }
  // ---------------- tank contact ----------------
  // tank footprint: center c, forward f (unit, xz), half length hl, half width hw, bottom y0, top y1
  tankContacts(c, f, hl, hw, y0, y1, speed, mass, out) {
    out.length = 0;
    const r = Math.hypot(hl, hw) + 1;
    const rx = -f.z, rz = f.x; // right vector
    const over = (o, b) => b.floor || b.y0 && o.y + b.y0 > y1; // the floor it stands on; lintels and roofs it drives under
    for (const b of this.queryBlocks(c.x, c.z, r)) {
      if (b.y - b.hy > y1 || b.y + b.hy < y0 + 0.65) continue;
      if (b.deck) continue;
      const res = obbVsAabb(c.x, c.z, f.x, f.z, rx, rz, hl, hw, b.x, b.z, b.hx, b.hz);
      if (res) { res.obj = b; res.kind = 'block'; out.push(res); }
    }
    for (const o of this.queryProps(c.x, c.z, r + 3)) {
      let res;
      if (o.kind === 'tree') res = obbVsAabb(c.x, c.z, f.x, f.z, rx, rz, hl, hw, o.x, o.z, 0.35, 0.35);
      else if (o.kind === 'fence') res = obbVsAabb(c.x, c.z, f.x, f.z, rx, rz, hl, hw, o.x, o.z, 0.5, 0.5);
      else if (o.kind === 'bld' && o.boxes) { // model building: its real ground plan, block by block
        if (o.turned) { // turned on the plan: the tank is taken into the building's own frame, and the push back out
          const X = c.x - o.x, Z = c.z - o.z, C0 = o.c0, S0 = o.s0, gx = f.x * C0 - f.z * S0, gz = f.x * S0 + f.z * C0;
          for (const b of o.boxes) { if (over(o, b)) continue; const q = obbVsAabb(X * C0 - Z * S0, X * S0 + Z * C0, gx, gz, -gz, gx, hl, hw, b.x, b.z, b.hx, b.hz); if (q && (!res || q.pen > res.pen)) res = q; }
          if (res) { const nx = res.nx * C0 + res.nz * S0, nz = -res.nx * S0 + res.nz * C0; res.nx = nx; res.nz = nz; }
        } else for (const b of o.boxes) { if (over(o, b)) continue; const q = obbVsAabb(c.x, c.z, f.x, f.z, rx, rz, hl, hw, b.x, b.z, b.hx, b.hz); if (q && (!res || q.pen > res.pen)) res = q; } }
      else res = obbVsAabb(c.x, c.z, f.x, f.z, rx, rz, hl, hw, o.x, o.z, o.hx, o.hz);
      if (res) { res.obj = o; res.kind = o.kind; out.push(res); }
    }
    return out;
  }
  // ---------------- gun barrel contact ----------------
  // what a barrel reaching r metres round (x, z) could touch: walls and buildings
  gunSolids(x, z, r) { return [...this.queryBlocks(x, z, r).filter(b => !b.deck), ...this.queryProps(x, z, r).filter(o => o.kind === 'bld' && nearBld(o, x, z, r))]; }
  // the barrel from p0 to p1, k metres thick: the deepest contact { nx, nz, pen, s: how far out along it (level), obj }, or null
  gunHit(list, p0, p1, k) {
    let best = null; const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z, L = Math.hypot(dx, dz); if (L < 0.3) return null;
    for (const o of list) {
      if (!o.alive) continue; const bld = o.kind === 'bld', T = bld && o.turned, C = T ? o.c0 : 1, S0 = T ? o.s0 : 0, X = T ? p0.x - o.x : p0.x, Z = T ? p0.z - o.z : p0.z;
      const ax = X * C - Z * S0, az = X * S0 + Z * C, ux = (dx * C - dz * S0) / L, uz = (dx * S0 + dz * C) / L;
      for (const b of bld && o.boxes || (T ? [{ x: 0, z: 0, hx: o.lx, hz: o.lz }] : [o])) {
        if (b.roof || b.floor) continue; // (a roof does not push the barrel aside: Tank.turretUpdate keeps it down)
        const y0 = bld ? o.y + (b !== o && b.y0 || 0) : o.y - o.hy, y1 = bld ? o.y + (b.h && b !== o ? b.h : o.h) : o.y + o.hy; let a = 0, e = 1; // the part of it between the wall's foot and its top
        if (Math.abs(dy) < 1e-4) { if (p0.y < y0 - k || p0.y > y1 + k) continue; } else { const t0 = (y0 - k - p0.y) / dy, t1 = (y1 + k - p0.y) / dy; a = Math.max(0, Math.min(t0, t1)); e = Math.min(1, Math.max(t0, t1)); if (a >= e) continue; }
        const m = (a + e) / 2 * L, q = obbVsAabb(ax + ux * m, az + uz * m, ux, uz, -uz, ux, (e - a) / 2 * L, k, b.x, b.z, b.hx, b.hz); if (!q || best && q.pen <= best.pen) continue;
        const s = Math.max(a * L, Math.min(e * L, (b.x - ax) * ux + (b.z - az) * uz)); best = { nx: q.nx * C + q.nz * S0, nz: -q.nx * S0 + q.nz * C, pen: q.pen, s, obj: o };
      }
    }
    return best;
  }
  // ---------------- debris ----------------
  initDebris(n) {
    this.dmax = n;
    const chunk = chunkGeometry();
    this.dIM = new THREE.InstancedMesh(chunk, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), n);
    this.dIM.castShadow = true; this.dIM.receiveShadow = true; this.dIM.frustumCulled = false;
    for (let i = 0; i < n; i++) { this.dIM.setMatrixAt(i, ZERO); this.dIM.setColorAt(i, new THREE.Color(1, 1, 1)); }
    this.scene.add(this.dIM);
    this.deb = []; for (let i = 0; i < n; i++) this.deb.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color(), life: 0, ttl: 0, sleep: 0, persist: false, big: false, born: 0 });
    this.dnext = 0; this.dirty = new Set(); this.dserial = 0; this.collapsing = [];
    // settled rubble is static and permanent (ring buffer large enough that old pieces are far away when reused)
    // bucketed into 40 m cells (one InstancedMesh each, growing on demand) so rubble out of view is culled
    this.rmax = Math.max(1500, n * 12); this.rChunk = chunk; this.rMat = this.dIM.material;
    this.rCells = new Map(); this.rRef = new Array(this.rmax); this.rnext = 0; this.dLive = 0;
    this.dIM.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); this.dIM.frustumCulled = true;
  }
  get rubble() { return this.rub || (this.rub = new RubbleField(this)); }
  rubbleCell(x, z) {
    const CS = 40, k = Math.floor(x / CS) + ',' + Math.floor(z / CS); let c = this.rCells.get(k);
    if (!c) { c = { n: 0, cap: 0, im: null, g: [], box: new THREE.Box3(), bs: new THREE.Sphere() }; this.rCells.set(k, c); this.growCell(c, 32); }
    return c;
  }
  growCell(c, cap) {
    const im = new THREE.InstancedMesh(this.rChunk, this.rMat, cap); im.castShadow = im.receiveShadow = true; im.count = c.n; im.name = 'rubble';
    im.setColorAt(0, new THREE.Color(1, 1, 1));
    if (c.im) { const m = new THREE.Matrix4(), col = new THREE.Color(); for (let i = 0; i < c.n; i++) { c.im.getMatrixAt(i, m); im.setMatrixAt(i, m); c.im.getColorAt(i, col); im.setColorAt(i, col); } this.scene.remove(c.im); c.im.dispose(); }
    im.boundingSphere = c.bs; im.frustumCulled = true; c.im = im; c.cap = cap; this.scene.add(im);
  }
  dropRubble(i) { // take a settled piece out of the picture (swap-remove inside its cell)
    const old = this.rRef[i], c = old.c, last = c.n - 1, m = new THREE.Matrix4(), cl = new THREE.Color(); this.rRef[i] = null;
    if (old.l !== last) { c.im.getMatrixAt(last, m); c.im.setMatrixAt(old.l, m); c.im.getColorAt(last, cl); c.im.setColorAt(old.l, cl); const gi = c.g[last]; c.g[old.l] = gi; this.rRef[gi].l = old.l; }
    c.g.pop(); c.n--; c.im.count = c.n; c.im.instanceMatrix.needsUpdate = true; c.im.instanceColor.needsUpdate = true;
  }
  // an HE shell smashes the rubble within r of the burst: street heaps and the remains of buildings alike
  blastRubble(pos, r, quiet = false) {
    const list = this.rubble.loose(this.rubble.within(pos, r, quiet ? Infinity : this.rubT || 0)); if (!list.length) return 0;
    const bd = this.gfx.bdebris ?? 2, col = new THREE.Color(), sm = this.streetRubble, cap = bd === 2 ? 16 : 6; let dirty = false, n = 0;
    const hide = v => { const A = sm.geometry.attributes.position.array; for (let k = v[0] * 3 + 3; k < (v[0] + v[1]) * 3; k++) A[k] = A[k - 3]; dirty = true; }; // its triangles shrink to a point
    for (const P of list) {
      if (P.ref !== undefined && this.rRef[P.ref] && this.rRef[P.ref].pc === P) { const o = this.rRef[P.ref]; o.c.im.getColorAt(o.l, col); this.dropRubble(P.ref); }
      else if (P.vr && sm) { const c = sm.geometry.attributes.color; col.setRGB(c.getX(P.vr[0]), c.getY(P.vr[0]), c.getZ(P.vr[0])); hide(P.vr); }
      if (!quiet && bd > 0 && n < cap && (list.length <= cap || Math.random() < cap / list.length)) { n++; // chips fly off and are gone after a few seconds
        const dx = P.x - pos.x, dz = P.z - pos.z, d = Math.hypot(dx, dz) || 1, v = 2 + Math.random() * 4, s = 0.1 + Math.random() * 0.16;
        this.spawnDebris(P.x, P.y + 0.2, P.z, dx / d * v + Math.random() - .5, 2.5 + Math.random() * 4, dz / d * v + Math.random() - .5, s, s * 0.7, s * 0.9, col.clone(), 4); }
    }
    this.rubble.remove(...list);
    for (const h of new Set(list.map(P => P.heap).filter(Boolean))) if (h.bars && h.s.filter(P => P.tiles.length).length < h.s.length / 2) { for (const v of h.bars) hide(v); h.bars = null; } // the bent rebars go with the heap
    if (dirty) sm.geometry.attributes.position.needsUpdate = true;
    if (!quiet) this.fx.debrisDust(new THREE.Vector3(pos.x, pos.y, pos.z), MATS.concrete.dust, bd === 2 ? 1 : 0.4);
    return list.length;
  }
  addRubble(x, y, z, sx, sy, sz, col, q) {
    const i = this.rnext; this.rnext = (this.rnext + 1) % this.rmax;
    if (this.rRef[i]) { const P = this.rRef[i].pc; this.dropRubble(i); if (P) this.rubble.remove(P); } // ring buffer wrapped: the oldest piece goes
    const c = this.rubbleCell(x, z); if (c.n >= c.cap) this.growCell(c, c.cap * 2);
    const m4 = new THREE.Matrix4(); const qq = q || new THREE.Quaternion().setFromAxisAngle(UP, Math.random() * 6.28);
    const pc = this.rubble.chunk(x, y, z, qq, sx, sy, sz); y -= pc.over; if (y - this.groundAt(x, z, -1e3, true) < 3) this.rubble.add(pc); // solid ground for the tanks (not up on a bridge deck)
    m4.compose(new THREE.Vector3(x, y, z), qq, new THREE.Vector3(sx, sy, sz)); c.im.setMatrixAt(c.n, m4);
    const cc = col && col.isColor ? col : new THREE.Color(col).multiplyScalar(0.75 + Math.random() * 0.3); c.im.setColorAt(c.n, cc);
    const e = Math.max(sx, sy, sz); c.box.expandByPoint(new THREE.Vector3(x - e, y - e, z - e)); c.box.expandByPoint(new THREE.Vector3(x + e, y + e, z + e)); c.box.getBoundingSphere(c.bs);
    c.g[c.n] = i; pc.ref = i; pc.born = this.rubT || 0; this.rRef[i] = { c, l: c.n, pc: pc.tiles.length ? pc : null }; c.n++; c.im.count = c.n;
    c.im.instanceMatrix.needsUpdate = true; c.im.instanceColor.needsUpdate = true;
  }
  settle(i) { // dynamic piece -> permanent rubble, always resting on the ground (never left hanging in the air)
    const d = this.deb[i]; d.on = false; this.dIM.setMatrixAt(i, ZERO);
    d.p.y = this.groundAt(d.p.x, d.p.z, d.p.y, true) + Math.min(d.s.x, d.s.y, d.s.z) * 0.4;
    if (d.persist) this.addRubble(d.p.x, d.p.y, d.p.z, d.s.x, d.s.y, d.s.z, d.c.clone(), d.q.clone());
  }
  spawnDebris(x, y, z, vx, vy, vz, sx, sy, sz, col, ttl = 7, persist = false, big = false) {
    // free slot first; if the pool is full the oldest piece is frozen in place as rubble (it never just vanishes)
    let i = -1;
    for (let k = 0; k < this.dmax; k++) { const j = (this.dnext + k) % this.dmax; if (!this.deb[j].on) { i = j; break; } }
    if (i < 0) { let old = 0, ob = Infinity; for (let k = 0; k < this.dmax; k++) if (this.deb[k].born < ob) { ob = this.deb[k].born; old = k; } this.settle(old); i = old; }
    this.dnext = (i + 1) % this.dmax;
    const d = this.deb[i]; d.on = true; d.p.set(x, y, z); d.v.set(vx, vy, vz); d.q.set(Math.random(), Math.random(), Math.random(), Math.random()).normalize();
    d.w.set((Math.random() - .5) * 8, (Math.random() - .5) * 8, (Math.random() - .5) * 8); d.s.set(sx, sy, sz); d.life = 0; d.ttl = persist ? 1e9 : ttl + Math.random() * 3; d.sleep = 0;
    d.persist = persist; d.big = big; d.born = ++this.dserial;
    (col && col.isColor ? d.c.copy(col) : d.c.set(col)).multiplyScalar(0.8 + Math.random() * 0.3); this.dIM.setColorAt(i, d.c); this.dIM.instanceColor.needsUpdate = true;
  }
  update(dt) {
    if (this.windT) this.windT.value += dt;
    this.updateBridge(dt);
    if (this.mb) this.mb.update(dt);
    this.rubT = (this.rubT || 0) + dt;
    if (this.rub && this.rub.live.size) this.rub.update(dt);
    // falling trees
    for (const f of this.falling) {
      if (f.ang < Math.PI / 2 - 0.05) { f.vel += 2.2 * Math.sin(f.ang + 0.15) * dt * 2; f.ang = Math.min(Math.PI / 2 - 0.05, f.ang + f.vel * dt); f.g.quaternion.setFromAxisAngle(f.axis, f.ang); }
    }
    // debris rigid bodies
    const m4 = new THREE.Matrix4(), dq = new THREE.Quaternion(), s = new THREE.Vector3();
    let any = false, live = 0; const bx = this._dbb || (this._dbb = new THREE.Box3()); bx.makeEmpty();
    for (let i = 0; i < this.dmax; i++) {
      const d = this.deb[i]; if (!d.on) continue; any = true;
      d.life += dt;
      if (d.life > d.ttl) { d.on = false; this.dIM.setMatrixAt(i, ZERO); continue; }
      d.v.y -= 9.81 * dt;
      d.p.addScaledVector(d.v, dt);
      const half = Math.min(d.s.x, d.s.y, d.s.z) * 0.45;
      const gy = Math.max(this.groundAt(d.p.x, d.p.z, d.p.y, true), d.p.y < WATER_Y ? -50 : -1e9);
      if (d.p.y - half < gy) {
        d.p.y = gy + half;
        if (d.big && d.v.y < -3) { // a falling wall section breaks apart on impact
          d.big = false; const n = 3 + Math.floor(Math.random() * 3), base = d.c.clone();
          for (let k = 0; k < n; k++) { const f = 0.45 + Math.random() * 0.25; this.spawnDebris(d.p.x + (Math.random() - .5) * d.s.x, d.p.y + 0.3, d.p.z + (Math.random() - .5) * d.s.z, (Math.random() - .5) * 2.5, 0.5 + Math.random() * 1.5, (Math.random() - .5) * 2.5, d.s.x * f, d.s.y * f * 0.7, d.s.z * f, base, 0, true); }
          if (Math.random() < 0.5) this.fx.debrisDust(d.p.clone(), [base.r * 1.2, base.g * 1.2, base.b * 1.2], 0.6);
          this.settle(i); d.p.y = gy; this.addRubble(d.p.x, gy + d.s.y * 0.12, d.p.z, d.s.x * 0.8, d.s.y * 0.3, d.s.z * 0.8, base.clone());
          continue;
        }
        if (d.v.y < -2) { d.v.y *= -0.25; d.v.x *= 0.6; d.v.z *= 0.6; d.w.multiplyScalar(0.6); }
        else { d.v.y = 0; d.v.x *= 1 - 6 * dt; d.v.z *= 1 - 6 * dt; d.w.multiplyScalar(1 - 6 * dt); if (d.v.lengthSq() < 0.05) d.sleep += dt * 2; }
      }
      if (d.sleep >= 1 || d.life > 25) { if (d.persist) { this.settle(i); continue; } d.v.set(0, 0, 0); d.w.set(0, 0, 0); }
      const wl = d.w.length();
      if (wl > 1e-3) { dq.setFromAxisAngle(s.copy(d.w).divideScalar(wl), wl * dt); d.q.premultiply(dq); }
      const fade = !d.persist && d.ttl - d.life < 1.5 ? Math.max(0.01, (d.ttl - d.life) / 1.5) : 1;
      m4.compose(d.p, d.q, s.copy(d.s).multiplyScalar(fade)); this.dIM.setMatrixAt(i, m4);
      live++; bx.expandByPoint(d.p);
    }
    if (any) this.dIM.instanceMatrix.needsUpdate = true;
    this.dLive = live; if (live) { bx.getBoundingSphere(this.dIM.boundingSphere); this.dIM.boundingSphere.radius += 4; }
    // burning wrecks
    this.tickCollapse(dt);
    this.flush();
  }
}

const BASE_KEEP = 0.5; // share of the ground-storey walls a house needs to stay up
const UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const NB = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]];
const tmpD = new THREE.Vector3();
const CAR_BODY = new THREE.BoxGeometry(1.8, 0.8, 4.4); CAR_BODY.translate(0, 0.65, 0);
const CAR_CAB = new THREE.BoxGeometry(1.6, 0.6, 2.2); CAR_CAB.translate(0, 1.35, -0.2);
const CAR_WHEEL = new THREE.CylinderGeometry(0.33, 0.33, 0.25, 10); CAR_WHEEL.rotateZ(Math.PI / 2);
const WHEEL_MAT = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });

const SEEN = new Set(); // the cells a ray has looked at
// (asked for thousands of times a second: nothing is allocated unless the box is hit)
export function rayAABB(o, d, x0, y0, z0, x1, y1, z1, tmax) {
  let tmin = 0, t1 = tmax, nAxis = -1, nSign = 0;
  for (let a = 0; a < 3; a++) {
    const p = a === 0 ? o.x : a === 1 ? o.y : o.z, v = a === 0 ? d.x : a === 1 ? d.y : d.z, lo = a === 0 ? x0 : a === 1 ? y0 : z0, hi = a === 0 ? x1 : a === 1 ? y1 : z1;
    if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return null; continue; }
    let ta = (lo - p) / v, tb = (hi - p) / v, s = -1;
    if (ta > tb) { const t = ta; ta = tb; tb = t; s = 1; }
    if (ta > tmin) { tmin = ta; nAxis = a; nSign = s; }
    if (tb < t1) t1 = tb;
    if (tmin > t1) return null;
  }
  if (nAxis < 0) return null; // started inside
  const n = new THREE.Vector3(); n.setComponent(nAxis, nSign);
  return { t: tmin, n };
}

// 2D separating-axis test: oriented rectangle (tank) vs axis-aligned rectangle (block)
function obbVsAabb(cx, cz, fx, fz, rx, rz, hl, hw, bx, bz, bhx, bhz) {
  const dx = bx - cx, dz = bz - cz;
  const axes = [[1, 0], [0, 1], [fx, fz], [rx, rz]];
  let minPen = 1e9, nx = 0, nz = 0;
  for (const [ax, az] of axes) {
    const ra = hl * Math.abs(fx * ax + fz * az) + hw * Math.abs(rx * ax + rz * az);
    const rb = bhx * Math.abs(ax) + bhz * Math.abs(az);
    const dist = dx * ax + dz * az;
    const pen = ra + rb - Math.abs(dist);
    if (pen <= 0) return null;
    if (pen < minPen) { minPen = pen; const s = dist > 0 ? -1 : 1; nx = ax * s; nz = az * s; }
  }
  return { pen: minPen, nx, nz }; // normal pushes tank away from block
}
