// Destructible world: block-built structures with structural support, trees, fences,
// civilian vehicles, fuel tanks, a bridge, and a pooled rigid-body debris system.
import * as THREE from 'three';
import { AREAS, BRIDGE, HALF, riverX, roadDist, fbm, WATER_Y } from './terrain.js';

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
const C = 1.5;           // structural cell size
const HC = 8;            // spatial hash cell (m)
const hkey = (ix, iz) => (ix + 512) * 2048 + (iz + 512);

let seed = 1337;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

export class World {
  constructor(scene, terrain, fx, audio, gfx) {
    this.scene = scene; this.T = terrain; this.fx = fx; this.audio = audio; this.gfx = gfx;
    this.blocks = []; this.buildings = []; this.hash = new Map(); this.phash = new Map();
    this.trees = []; this.fences = []; this.cars = []; this.falling = [];
    this.group = new THREE.Group(); scene.add(this.group);
    seed = 1337;
    this.generate();
    this.buildMeshes();
    this.initDebris(gfx.debris);
  }
  // ---------------- generation ----------------
  generate() {
    const T = this.T;
    const dense = this.gfx.pixel >= 1 || this.gfx.debris >= 150;
    // City
    const step = dense ? 42 : 56;
    for (let x = -176; x <= 176; x += step) for (let z = -176; z <= 176; z += step) {
      if (Math.abs(x) < 24 || Math.abs(z) < 24) continue;
      const jx = x + (rnd() - 0.5) * 8, jz = z + (rnd() - 0.5) * 8;
      const d = Math.hypot(jx, jz);
      const floors = Math.max(1, Math.min(5, Math.round(4.6 - d / 55 + rnd() * 1.2)));
      const nx = 5 + Math.floor(rnd() * 5), nz = 5 + Math.floor(rnd() * 4);
      const mat = floors >= 3 ? (rnd() < 0.6 ? 'concrete' : 'brick') : (rnd() < 0.5 ? 'plaster' : 'brick');
      this.addBuilding(jx, jz, nx, nz, floors, mat, floors >= 3 ? 'concrete' : 'roof');
      if (rnd() < 0.55) this.addCar(jx + (nx * C / 2 + 4) * (rnd() < 0.5 ? 1 : -1), jz + (rnd() - 0.5) * 8, rnd() < 0.5 ? 0 : Math.PI / 2);
    }
    // cars parked along main roads
    for (let i = 0; i < 14; i++) { const a = -170 + i * 26; this.addCar(a, 10 + (i % 2) * -20, Math.PI / 2); }
    for (let i = 0; i < 8; i++) this.addCar(10 - (i % 2) * 20, -150 + i * 40, 0);
    // Village (low plaster houses with fences and gardens)
    const V = AREAS.find(a => a.id === 'village');
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + rnd() * 0.3, r = 30 + rnd() * 60;
      const x = V.x + Math.cos(a) * r, z = V.z + Math.sin(a) * r;
      if (roadDist(x, z).d < 9) continue;
      const nx = 4 + Math.floor(rnd() * 3), nz = 4 + Math.floor(rnd() * 2);
      this.addBuilding(x, z, nx, nz, rnd() < 0.3 ? 2 : 1, rnd() < 0.7 ? 'plaster' : 'brick', 'roof');
      this.addFenceRing(x, z, nx * C / 2 + 5, nz * C / 2 + 5);
      if (rnd() < 0.5) this.addCar(x + nx * C / 2 + 3, z, 0);
    }
    // Industrial: big steel/concrete halls and fuel tanks
    const I = AREAS.find(a => a.id === 'industry');
    for (let i = 0; i < 6; i++) {
      const x = I.x + ((i % 3) - 1) * 62 + (rnd() - 0.5) * 6, z = I.z + (Math.floor(i / 3) - 0.5) * 60;
      this.addBuilding(x, z, 12 + Math.floor(rnd() * 4), 8 + Math.floor(rnd() * 3), 2, i % 2 ? 'steel' : 'concrete', 'steel');
    }
    for (let i = 0; i < 5; i++) this.addFuelTank(I.x - 70 + i * 34, I.z + 75);
    // Military base: hangars, bunkers, sandbag positions, perimeter fence
    const B = AREAS.find(a => a.id === 'base');
    this.addBuilding(B.x - 40, B.z - 30, 14, 10, 2, 'concrete', 'concrete');
    this.addBuilding(B.x + 30, B.z - 40, 10, 8, 1, 'concrete', 'concrete');
    this.addBuilding(B.x + 40, B.z + 30, 6, 6, 1, 'concrete', 'concrete');
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2; this.addSandbagPit(B.x + Math.cos(a) * 85, B.z + Math.sin(a) * 85, a);
    }
    this.addFenceRing(B.x, B.z, 118, 118, 3.2);
    // Firing range target boards
    this.rangeBoards = [];
    // Bridge across the river on the main road
    this.addBridge();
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
    for (const a of [V]) for (let i = 0; i < 60; i++) { const ang = rnd() * 6.28, r = 20 + rnd() * 110; this.tryTree(a.x + Math.cos(ang) * r, a.z + Math.sin(ang) * r, 'leaf'); }
  }
  tryTree(x, z, kind) {
    const T = this.T; const s = T.surfaceAt(x, z);
    if (s === 1 || s === 5 || s === 6) return;
    if (roadDist(x, z).d < 6) return;
    if (Math.abs(x - riverX(z)) < 26) return;
    if (AREAS.some(a => a.id !== 'village' && Math.hypot(x - a.x, z - a.z) < a.r * 0.85)) return;
    if (this.queryBlocks(x, z, 4).length) return;
    const y = T.heightAt(x, z); if (y > 95) return;
    const t = { x, z, y, kind: 'tree', type: kind, h: kind === 'pine' ? 9 + rnd() * 7 : 6 + rnd() * 4, r: 0.35, alive: true, idx: this.trees.length, rot: rnd() * 6.28 };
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
  addBuilding(cx, cz, nx, nz, floors, mat, roofMat) {
    const T = this.T; let gy = 1e9;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) gy = Math.min(gy, T.heightAt(cx + dx * nx * C / 2, cz + dz * nz * C / 2));
    gy -= 0.3;
    const B = this.newBuilding(); B.kind = 'house';
    const x0 = cx - nx * C / 2, z0 = cz - nz * C / 2, Tw = 0.45, rows = floors * 2;
    const door = Math.floor(nx / 2);
    for (let j = 0; j < rows; j++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const edgeX = i === 0 || i === nx - 1, edgeZ = k === 0 || k === nz - 1;
      if (!edgeX && !edgeZ) continue;
      const along = edgeZ && !edgeX ? i : k;
      const corner = edgeX && edgeZ;
      if (!corner && j % 2 === 1 && along % 3 === 1) continue;                // windows
      if (k === 0 && i === door && j < 2) continue;                          // front door
      let x = x0 + (i + 0.5) * C, z = z0 + (k + 0.5) * C, hx = C / 2, hz = C / 2;
      if (!corner) {
        if (edgeZ) { hz = Tw / 2; z = k === 0 ? z0 + Tw / 2 : z0 + nz * C - Tw / 2; }
        else { hx = Tw / 2; x = i === 0 ? x0 + Tw / 2 : x0 + nx * C - Tw / 2; }
      }
      this.cell(B, { x, y: gy + (j + 0.5) * C, z, hx, hy: C / 2, hz, mat, slab: false }, i, j, k);
    }
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++)
      this.cell(B, { x: x0 + (i + 0.5) * C, y: gy + rows * C + 0.17, z: z0 + (k + 0.5) * C, hx: C / 2, hy: 0.17, hz: C / 2, mat: roofMat, slab: true }, i, rows, k);
    return B;
  }
  addSandbagPit(cx, cz, ang) {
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
  addBridge() {
    const T = this.T; const bx = BRIDGE.x, L = BRIDGE.len, W = BRIDGE.w;
    const nx = Math.round(L / C), nz = Math.round(W / C);
    const x0 = bx - nx * C / 2, z0 = -nz * C / 2;
    const yA = T.heightAt(x0 - 1, 0) + 0.05, yB = T.heightAt(x0 + nx * C + 1, 0) + 0.05;
    const deckAt = i => yA + (yB - yA) * (i + 0.5) / nx; // deck ramps between the two banks
    const B = this.newBuilding(3, 5); B.kind = 'bridge'; this.bridge = B;
    // deck: layer 100 (pillars connect upward into it)
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const deckY = deckAt(i); const b = { x: x0 + (i + 0.5) * C, y: deckY - 0.35, z: z0 + (k + 0.5) * C, hx: C / 2, hy: 0.35, hz: C / 2, mat: 'bridge', slab: true, deck: true };
      if (i === 0 || i === nx - 1) b.ground = true; // abutments
      this.cell(B, b, i, 100, k);
    }
    // railings
    for (let i = 0; i < nx; i++) for (const k of [0, nz - 1]) this.cell(B, { x: x0 + (i + 0.5) * C, y: deckAt(i) + 0.45, z: z0 + (k + 0.5) * C + (k ? 0.5 : -0.5), hx: C / 2, hy: 0.45, hz: 0.2, mat: 'bridge', slab: true, rail: true }, i, 101, k);
    // pillars down to the riverbed
    for (let i = 7; i < nx - 4; i += 9) for (const k of [1, nz - 2]) {
      const x = x0 + (i + 0.5) * C, z = z0 + (k + 0.5) * C, deckY = deckAt(i);
      const bed = T.heightAt(x, z) - 0.5;
      const n = Math.max(1, Math.ceil((deckY - 0.7 - bed) / C));
      for (let j = 0; j < n; j++) this.cell(B, { x, y: deckY - 0.7 - (n - j - 0.5) * C, z, hx: 0.7, hy: C / 2, hz: 0.7, mat: 'bridge', slab: false, ground: j === 0 }, i, 100 - n + j, k);
    }
  }
  addFenceRing(cx, cz, rx, rz, h = 1.3) {
    const seg = 2.6;
    const add = (x1, z1, x2, z2) => {
      const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / seg));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
        if (roadDist(x, z).d < 2) continue;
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
  // ---------------- meshes ----------------
  buildMeshes() {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    this.im = {};
    const counts = {}; for (const b of this.blocks) counts[b.mat] = (counts[b.mat] || 0) + 1;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    for (const k of Object.keys(counts)) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: k === 'steel' ? 0.55 : 0.92, metalness: k === 'steel' ? 0.45 : 0 });
      const im = new THREE.InstancedMesh(geo, mat, counts[k]); im.castShadow = true; im.receiveShadow = true;
      im.count = 0; this.im[k] = im; this.group.add(im);
    }
    for (const b of this.blocks) {
      const im = this.im[b.mat]; b.inst = im.count++;
      m4.compose(p.set(b.x, b.y, b.z), q, s.set(b.hx * 2, b.hy * 2, b.hz * 2)); im.setMatrixAt(b.inst, m4);
      const base = new THREE.Color(MATS[b.mat].col); const v = 0.88 + Math.random() * 0.2;
      c.setRGB(base.r * v, base.g * v, base.b * v); im.setColorAt(b.inst, c);
    }
    for (const im of Object.values(this.im)) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); }
    // trees
    const nt = this.trees.length;
    const trunkG = new THREE.CylinderGeometry(0.18, 0.3, 1, 6); trunkG.translate(0, 0.5, 0);
    const pineG = new THREE.ConeGeometry(1, 1, 7); pineG.translate(0, 0.5, 0);
    const leafG = new THREE.IcosahedronGeometry(1, 1);
    this.trunkIM = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 }), nt);
    this.pineIM = new THREE.InstancedMesh(pineG, new THREE.MeshStandardMaterial({ color: 0x2c4a22, roughness: 0.95, flatShading: true }), nt);
    this.leafIM = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ color: 0x3f5f27, roughness: 0.95, flatShading: true }), nt);
    for (const im of [this.trunkIM, this.pineIM, this.leafIM]) { im.castShadow = true; im.receiveShadow = false; this.group.add(im); }
    this.trunkIM.receiveShadow = true;
    for (const t of this.trees) this.setTree(t, true);
    for (const im of [this.trunkIM, this.pineIM, this.leafIM]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
    // fences
    const fg = new THREE.BoxGeometry(1, 1, 1); fg.translate(0, 0.5, 0);
    this.fenceIM = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ color: 0x7a5a38, roughness: 1 }), Math.max(1, this.fences.length));
    this.fenceIM.castShadow = true; this.group.add(this.fenceIM);
    for (const f of this.fences) { m4.compose(p.set(f.x, f.y, f.z), q.setFromAxisAngle(UP, f.rot), s.set(0.12, f.h, f.len)); this.fenceIM.setMatrixAt(f.idx, m4); }
    this.fenceIM.instanceMatrix.needsUpdate = true; this.fenceIM.computeBoundingSphere();
  }
  setTree(t, alive) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(UP, t.rot), s = new THREE.Vector3(), p = new THREE.Vector3();
    const k = alive ? 1 : 0;
    const trunkH = t.type === 'pine' ? t.h * 0.35 : t.h * 0.45;
    m4.compose(p.set(t.x, t.y - 0.2, t.z), q, s.set(k, trunkH * k + 1e-4, k)); this.trunkIM.setMatrixAt(t.idx, m4);
    if (t.type === 'pine') { m4.compose(p.set(t.x, t.y + t.h * 0.22, t.z), q, s.set(t.h * 0.24 * k, t.h * 0.8 * k + 1e-4, t.h * 0.24 * k)); this.pineIM.setMatrixAt(t.idx, m4); this.leafIM.setMatrixAt(t.idx, ZERO); }
    else { m4.compose(p.set(t.x, t.y + t.h * 0.62, t.z), q, s.set(t.h * 0.33 * k, t.h * 0.3 * k + 1e-4, t.h * 0.33 * k)); this.leafIM.setMatrixAt(t.idx, m4); this.pineIM.setMatrixAt(t.idx, ZERO); }
    if (!alive) { this.trunkIM.instanceMatrix.needsUpdate = this.pineIM.instanceMatrix.needsUpdate = this.leafIM.instanceMatrix.needsUpdate = true; }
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
    for (let i = x0; i <= x1; i++) for (let k = z0; k <= z1; k++) { const a = this.phash.get(hkey(i, k)); if (a) for (const o of a) if (o.alive) out.push(o); }
    return out;
  }
  // Highest walkable support (terrain or bridge deck / rubble-free slab) below refY + step
  groundAt(x, z, refY) {
    let h = this.T.heightAt(x, z);
    const a = this.hash.get(hkey(Math.floor(x / HC), Math.floor(z / HC)));
    if (a) for (const b of a) {
      if (!b.alive || !b.deck) continue;
      if (Math.abs(x - b.x) <= b.hx && Math.abs(z - b.z) <= b.hz) { const top = b.y + b.hy; if (top > h && top < refY + 1.2) h = top; }
    }
    return h;
  }
  // Segment raycast against blocks, trunks, vehicles, fences. Returns nearest hit.
  raycast(p0, p1, ignoreSmall = false) {
    const d = tmpD.subVectors(p1, p0); const L = d.length(); if (L < 1e-6) return null; d.divideScalar(L);
    let best = null, bt = L;
    const seen = new Set();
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
        if (o.kind === 'fence' && ignoreSmall) continue;
        let r;
        if (o.kind === 'tree') r = rayAABB(p0, d, o.x - 0.35, o.y - 1, o.z - 0.35, o.x + 0.35, o.y + o.h * 0.45, o.z + 0.35, bt);
        else if (o.kind === 'fence') r = rayAABB(p0, d, o.x - 0.6, o.y, o.z - 0.6, o.x + 0.6, o.y + o.h, o.z + 0.6, bt);
        else r = rayAABB(p0, d, o.x - o.hx, o.y, o.z - o.hz, o.x + o.hx, o.y + o.h, o.z + o.hz, bt);
        if (r && r.t < bt) { bt = r.t; best = { t: r.t, kind: o.kind, obj: o, normal: r.n.clone() }; }
      }
    }
    if (best) best.point = p0.clone().addScaledVector(d, best.t);
    return best;
  }
  // ---------------- damage ----------------
  damageBlock(b, dmg, dir) {
    if (!b.alive) return false;
    b.hp -= dmg;
    if (b.hp > 0) return false;
    this.removeBlock(b, dir, true);
    return true;
  }
  removeBlock(b, dir, burst) {
    b.alive = false;
    const im = this.im[b.mat]; im.setMatrixAt(b.inst, ZERO); im.instanceMatrix.needsUpdate = true;
    const M = MATS[b.mat];
    if (burst) {
      const n = Math.max(1, Math.round(3 * this.gfx.debris / 150));
      for (let i = 0; i < n; i++) {
        const sz = 0.2 + Math.random() * 0.45;
        this.spawnDebris(b.x + (Math.random() - .5) * b.hx * 2, b.y + (Math.random() - .5) * b.hy * 2, b.z + (Math.random() - .5) * b.hz * 2,
          (dir ? dir.x * 8 : 0) + (Math.random() - .5) * 9, 3 + Math.random() * 7, (dir ? dir.z * 8 : 0) + (Math.random() - .5) * 9,
          sz, sz * (0.5 + Math.random() * 0.5), sz, M.col);
      }
      this.fx.dust(new THREE.Vector3(b.x, b.y, b.z), M.dust, this.fx.n(3), 3, 2, 1.5);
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
    if (fell > 0) {
      const c = B.blocks.find(b => !b.alive) || B.blocks[0];
      this.audio.crumble(new THREE.Vector3(c.x, c.y, c.z), MATS[c.mat].snd);
      if (fell > 6) this.fx.explosion(new THREE.Vector3(c.x, c.y, c.z), 0.0001, MATS[c.mat].dust);
    }
    return fell;
  }
  collapse(b) {
    b.alive = false;
    const im = this.im[b.mat]; im.setMatrixAt(b.inst, ZERO); im.instanceMatrix.needsUpdate = true;
    // the block itself falls as a rigid body
    this.spawnDebris(b.x, b.y, b.z, (Math.random() - .5) * 2, -1, (Math.random() - .5) * 2, b.hx * 2, b.hy * 2, b.hz * 2, MATS[b.mat].col, 9);
    if (Math.random() < 0.5) this.fx.dust(new THREE.Vector3(b.x, b.y, b.z), MATS[b.mat].dust, 1, 4, 1.5, 2);
  }
  // explosion at pos: blast radius r, strength for blocks
  explode(pos, r, power, dir) {
    let n = 0;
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
      else if ((o.kind === 'car' || o.kind === 'fuel') && d < r + Math.max(o.hx, o.hz) && power > 80) this.blowCar(o);
    }
    this.flush();
    return n;
  }
  flush() { if (!this.dirty.size) return; const list = [...this.dirty]; this.dirty.clear(); for (const B of list) this.checkSupport(B); }
  fellTree(t, dir) {
    if (!t.alive) return; t.alive = false; this.setTree(t, false);
    dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0); dir.normalize();
    const g = new THREE.Group(); g.position.set(t.x, t.y - 0.2, t.z);
    const trunkH = t.type === 'pine' ? t.h * 0.35 : t.h * 0.45;
    const tr = new THREE.Mesh(this.trunkIM.geometry, this.trunkIM.material); tr.scale.set(1, trunkH, 1);
    const cr = t.type === 'pine' ? new THREE.Mesh(this.pineIM.geometry, this.pineIM.material) : new THREE.Mesh(this.leafIM.geometry, this.leafIM.material);
    if (t.type === 'pine') { cr.position.y = t.h * 0.42; cr.scale.set(t.h * 0.24, t.h * 0.8, t.h * 0.24); } else { cr.position.y = t.h * 0.82; cr.scale.set(t.h * 0.33, t.h * 0.3, t.h * 0.33); }
    tr.castShadow = cr.castShadow = true; g.add(tr, cr); this.group.add(g);
    const axis = new THREE.Vector3(dir.z, 0, -dir.x);
    this.falling.push({ g, axis, ang: 0, vel: 0.3, t: 0 });
    if (this.falling.length > 50) { const f = this.falling.shift(); this.group.remove(f.g); }
    this.audio.noise(new THREE.Vector3(t.x, t.y + 2, t.z), { dur: 1.2, f0: 1200, f1: 200, vol: 0.5, type: 'bandpass', q: 0.5 });
  }
  breakFence(f, dir) {
    if (!f.alive) return; f.alive = false; this.fenceIM.setMatrixAt(f.idx, ZERO); this.fenceIM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 2; i++) this.spawnDebris(f.x, f.y + 0.6, f.z, dir.x * 5 + (Math.random() - .5) * 3, 2 + Math.random() * 3, dir.z * 5 + (Math.random() - .5) * 3, 0.12, 0.8, f.len * 0.5, MATS.wood.col, 6);
  }
  blowCar(o, crushed = false) {
    if (!o.alive) return; o.alive = false;
    const p = new THREE.Vector3(o.x, o.y + 1, o.z);
    const big = o.kind === 'fuel';
    this.fx.explosion(p, big ? 3 : 1.2, [0.2, 0.18, 0.16]); this.audio.explosion(p, big ? 2 : 1);
    o.body.material.color.setHex(0x1b1715); o.body.material.metalness = 0.1;
    if (crushed) o.g.scale.y = 0.45;
    else { o.g.position.y += big ? 0 : 0.6; o.g.rotation.z = (Math.random() - .5) * 0.5; o.g.rotation.x = (Math.random() - .5) * 0.4; setTimeout(() => { o.g.position.y = o.y; }, 260); }
    this.fx.fire(null, p, big ? 40 : 14, big ? 4 : 1.3);
    for (let i = 0; i < (big ? 10 : 4); i++) this.spawnDebris(p.x, p.y, p.z, (Math.random() - .5) * 18, 6 + Math.random() * 10, (Math.random() - .5) * 18, 0.4 + Math.random() * 0.6, 0.1 + Math.random() * 0.3, 0.3 + Math.random() * 0.6, 0x2a2624, 8);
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
      else res = obbVsAabb(c.x, c.z, f.x, f.z, rx, rz, hl, hw, o.x, o.z, o.hx, o.hz);
      if (res) { res.obj = o; res.kind = o.kind; out.push(res); }
    }
    return out;
  }
  // ---------------- debris ----------------
  initDebris(n) {
    this.dmax = n;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    this.dIM = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), n);
    this.dIM.castShadow = true; this.dIM.receiveShadow = true; this.dIM.frustumCulled = false;
    for (let i = 0; i < n; i++) { this.dIM.setMatrixAt(i, ZERO); this.dIM.setColorAt(i, new THREE.Color(1, 1, 1)); }
    this.scene.add(this.dIM);
    this.deb = []; for (let i = 0; i < n; i++) this.deb.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: new THREE.Vector3(), life: 0, ttl: 0, sleep: 0 });
    this.dnext = 0; this.dirty = new Set();
  }
  spawnDebris(x, y, z, vx, vy, vz, sx, sy, sz, col, ttl = 7) {
    const i = this.dnext; this.dnext = (this.dnext + 1) % this.dmax;
    const d = this.deb[i]; d.on = true; d.p.set(x, y, z); d.v.set(vx, vy, vz); d.q.set(Math.random(), Math.random(), Math.random(), Math.random()).normalize();
    d.w.set((Math.random() - .5) * 8, (Math.random() - .5) * 8, (Math.random() - .5) * 8); d.s.set(sx, sy, sz); d.life = 0; d.ttl = ttl + Math.random() * 3; d.sleep = 0;
    const c = new THREE.Color(col).multiplyScalar(0.8 + Math.random() * 0.3); this.dIM.setColorAt(i, c); this.dIM.instanceColor.needsUpdate = true;
  }
  update(dt) {
    // falling trees
    for (const f of this.falling) {
      if (f.ang < Math.PI / 2 - 0.05) { f.vel += 2.2 * Math.sin(f.ang + 0.15) * dt * 2; f.ang = Math.min(Math.PI / 2 - 0.05, f.ang + f.vel * dt); f.g.quaternion.setFromAxisAngle(f.axis, f.ang); }
    }
    // debris rigid bodies
    const m4 = new THREE.Matrix4(), dq = new THREE.Quaternion(), s = new THREE.Vector3();
    let any = false;
    for (let i = 0; i < this.dmax; i++) {
      const d = this.deb[i]; if (!d.on) continue; any = true;
      d.life += dt;
      if (d.life > d.ttl) { d.on = false; this.dIM.setMatrixAt(i, ZERO); continue; }
      if (d.sleep < 1) {
        d.v.y -= 9.81 * dt;
        d.p.addScaledVector(d.v, dt);
        const half = Math.min(d.s.x, d.s.y, d.s.z) * 0.5;
        const gy = Math.max(this.groundAt(d.p.x, d.p.z, d.p.y), d.p.y < WATER_Y ? -50 : -1e9);
        if (d.p.y - half < gy) {
          d.p.y = gy + half;
          if (d.v.y < -2) { d.v.y *= -0.25; d.v.x *= 0.6; d.v.z *= 0.6; d.w.multiplyScalar(0.6); }
          else { d.v.y = 0; d.v.x *= 1 - 6 * dt; d.v.z *= 1 - 6 * dt; d.w.multiplyScalar(1 - 6 * dt); if (d.v.lengthSq() < 0.05) d.sleep += dt * 2; }
        }
        const wl = d.w.length();
        if (wl > 1e-3) { dq.setFromAxisAngle(s.copy(d.w).divideScalar(wl), wl * dt); d.q.premultiply(dq); }
      }
      const fade = d.ttl - d.life < 1.5 ? Math.max(0.01, (d.ttl - d.life) / 1.5) : 1;
      m4.compose(d.p, d.q, s.copy(d.s).multiplyScalar(fade)); this.dIM.setMatrixAt(i, m4);
    }
    if (any) this.dIM.instanceMatrix.needsUpdate = true;
    // burning wrecks
    this.flush();
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const NB = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]];
const tmpD = new THREE.Vector3();
const CAR_BODY = new THREE.BoxGeometry(1.8, 0.8, 4.4); CAR_BODY.translate(0, 0.65, 0);
const CAR_CAB = new THREE.BoxGeometry(1.6, 0.6, 2.2); CAR_CAB.translate(0, 1.35, -0.2);
const CAR_WHEEL = new THREE.CylinderGeometry(0.33, 0.33, 0.25, 10); CAR_WHEEL.rotateZ(Math.PI / 2);
const WHEEL_MAT = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });

export function rayAABB(o, d, x0, y0, z0, x1, y1, z1, tmax) {
  let tmin = 0, t1 = tmax, nAxis = -1, nSign = 0;
  const lo = [x0, y0, z0], hi = [x1, y1, z1], oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
  for (let a = 0; a < 3; a++) {
    if (Math.abs(dd[a]) < 1e-9) { if (oo[a] < lo[a] || oo[a] > hi[a]) return null; continue; }
    let ta = (lo[a] - oo[a]) / dd[a], tb = (hi[a] - oo[a]) / dd[a], s = -1;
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
