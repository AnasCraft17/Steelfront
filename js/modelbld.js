// Static model buildings (indestructible, so they cost nothing at runtime: one mesh per material, view-culled).
// Models: CC0 packs from OpenGameArt, combined by tools/build_buildings.py into assets/models/buildings.glb
// (credits in the README): a 9-storey Soviet panel block (ggbotnet),
// a 16-storey Moscow apartment block, a brick/stone warehouse in three skins, and the industrial set from
// rubberduck's pack (PBR edit): silos, Quonset sheds, smokestack, water tower, gas capsule, shipping container.
// The layout is planned from the size table below while the world is generated (before the GLB arrives), so it
// is the same on every co-op peer and the roadside props and parked cars already keep clear of the footprints.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roadDist, dirtDist, riverDist, LAYOUT, WATER_Y, HALF } from './terrain.js';
import { MADE } from './citybits.js';
import { KIT, kitSizes, kitMake } from './ruinkit.js';
import { RAMP } from './halls.js';
import { HOUSES } from './houses.js';
import { k17Parts } from './k17.js';

// footprint (x, z) and height in metres, as built (footprint centred on the origin, base at y = 0)
export const BLD_TYPES = {
  // old town houses made in code (houses.js)
  'house-a': { sx: 16.5, sz: 8.5, h: 12.3 }, 'house-b': { sx: 13.5, sz: 9.5, h: 8.9 }, 'house-c': { sx: 13.1, sz: 8.5, h: 14.7 }, 'house-d': { sx: 15.1, sz: 10.1, h: 9.8 },
  'panel-9': { sx: 29.3, sz: 13.3, h: 31.5 }, 'flats-16': { sx: 72.0, sz: 23.2, h: 49.3 },
  'warehouse-a': { sx: 23.8, sz: 52.0, h: 8.2 }, 'warehouse-b': { sx: 23.8, sz: 52.0, h: 8.2 }, 'warehouse-c': { sx: 23.8, sz: 52.0, h: 8.2 },
  'ind-tank': { sx: 16.9, sz: 4.5, h: 17.7 }, 'ind-garage': { sx: 15.9, sz: 28.6, h: 6.9 }, 'ind-garage2': { sx: 15.9, sz: 28.6, h: 6.9 },
  smokestack: { sx: 4.8, sz: 5.1, h: 31.1 }, 'water-tower': { sx: 12.5, sz: 12.5, h: 25.7 }, 'ind-capsule': { sx: 4.7, sz: 4.6, h: 8.8 }, container: { sx: 14.0, sz: 5.1, h: 5.9 },
  // batch 2: European family houses, town house, shed, stucco house, Soviet garage, brick clinic
  'fam-1': { sx: 18.5, sz: 12.3, h: 8.4 }, 'fam-2': { sx: 13.3, sz: 12.7, h: 9.6 }, 'fam-3': { sx: 13.3, sz: 9.7, h: 7.7 },
  'fam-4': { sx: 10.6, sz: 11.5, h: 8.0 }, 'fam-5': { sx: 9.6, sz: 10.9, h: 7.5 }, 'fam-6': { sx: 9.1, sz: 10.1, h: 7.1 },
  'town-house': { sx: 10.4, sz: 8.4, h: 9.7 }, shed: { sx: 4.1, sz: 5.9, h: 2.7 }, 'stucco-house': { sx: 8.8, sz: 5.3, h: 6.2 },
  'garage-row': { sx: 3.3, sz: 5.9, h: 2.7 }, clinic: { sx: 39.6, sz: 19.1, h: 12.8 },
  // made in code (citybits.js): a riveted oil tank and a gantry crane
  'oil-tank': { sx: 16.6, sz: 16.6, h: 9.6 }, gantry: { sx: 27, sz: 9, h: 13.6 },
  ...kitSizes, // ruinkit.js
};
// Is (x, z) inside a building's footprint, or within m metres of it? (turned buildings: measured along their own walls)
export function nearBld(o, x, z, m = 0) {
  const dx = x - o.x, dz = z - o.z; if (!o.turned) return Math.abs(dx) < o.hx + m && Math.abs(dz) < o.hz + m;
  return Math.abs(dx * o.c0 - dz * o.s0) < o.lx + m && Math.abs(dx * o.s0 + dz * o.c0) < o.lz + m;
}
// do two footprints come closer than gap? (separating axes of two turned rectangles)
function apart(a, b, gap) {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const [ux, uz] of [[a.c0, -a.s0], [a.s0, a.c0], [b.c0, -b.s0], [b.s0, b.c0]]) {
    const e = o => o.lx * Math.abs(o.c0 * ux - o.s0 * uz) + o.lz * Math.abs(o.s0 * ux + o.c0 * uz);
    if (Math.abs(dx * ux + dz * uz) > e(a) + e(b) + gap) return true;
  }
  return false;
}

// Closed boxes inside the walls of each model [x0, z0, x1, z1, height], in its own frame: nothing can be seen through them,
// so what is behind is not drawn (cull.js). Worked out once from the models (0.3 m grid, flooded from outside, one cell in from
// the walls); sheds that are open at the ends, silos with gaps between them, the water tower and what is too small to hide anything have none.
const CLOSED = {
  clinic: [[-19.5, -9.3, 17.1, 4.5, 10.8]], container: [[-7, -2.3, 6.8, 2.5, 5.7]],
  'fam-1': [[-7.7, -3.7, 6.7, 3.2, 5.4], [-5.6, -1.3, 3.1, 0.5, 7.2]], 'fam-2': [[-5.4, -3.7, 4.8, 3.8, 6.3], [-5.7, -1, 4.8, 1.1, 8.4]], 'fam-3': [[-5.5, -3.6, 5.6, 1.8, 4.5], [-3.4, -1.8, 3.5, 1.8, 6]],
  'fam-4': [[-4.7, -3.6, 4.6, 1.8, 5.4]], 'fam-5': [[-4.2, -4.8, 4.2, 2.4, 6.3]], 'fam-6': [[-4.2, -1.7, 4.5, 2.8, 6.9]],
  'flats-16': [[-35.7, -1.4, 35.7, 8.5, 46.2]], 'garage-row': [[-1.3, -2.7, 1.4, 2.7, 2.1]], 'house-a': [[-7.5, -3.4, 7.5, 3.4, 6.3], [-7.5, -1, 7.5, 1, 8.7]], 'house-b': [[-6, -3.9, 6, 3.9, 3.1], [-6, -1, 6, 1, 6]], 'house-c': [[-5.8, -3.4, 5.8, 3.4, 9.9], [-5.8, -1, 5.8, 1, 12.3]],
  'house-d': [[-6.7, -4.2, 6.7, 3.4, 6]], 'panel-9': [[-14.3, -5.4, 14.5, 2.7, 30]], 'stucco-house': [[-3.5, -1.1, 3.7, 1.3, 4.8]],
  'town-house': [[-4, -1.8, 4.1, 1.2, 7.8]], 'warehouse-a': [[-8.9, -24.8, 8.8, 25, 6.6]], 'warehouse-b': [[-8.9, -24.8, 8.8, 25, 6.6]], 'warehouse-c': [[-8.9, -24.8, 8.8, 25, 6.6]],
};

// a building's solid boxes, for contact, guns and shells: in its own frame when it stands at an angle, else in the world's.
// h: top, y0: foot (a lintel or a roof one drives under), roof: overhead only, no barrel is pushed aside by it
function solidOf(o, solid) {
  const c = Math.round(Math.cos(o.q * Math.PI / 2)), sn = Math.round(Math.sin(o.q * Math.PI / 2));
  return solid.map(([x0, z0, x1, z1, h, y0 = 0, roof]) => { let ax = x0, bx = x1, az = z0, bz = z1;
    if (!o.turned) { const xs = [], zs = []; for (const [x, z] of [[x0, z0], [x1, z1]]) { xs.push(o.x + x * c + z * sn); zs.push(o.z - x * sn + z * c); } ax = Math.min(...xs); bx = Math.max(...xs); az = Math.min(...zs); bz = Math.max(...zs); }
    const b = { x: (ax + bx) / 2, z: (az + bz) / 2, hx: (bx - ax) / 2, hz: (bz - az) / 2, h: h || o.h }; if (y0) b.y0 = y0; if (roof) b.roof = true; return b; });
}
// a place on the map in the building's own frame [u, v]
export function inFrame(o, x, z) { const c = o.turned ? o.c0 : Math.round(Math.cos(o.q * Math.PI / 2)), s = o.turned ? o.s0 : Math.round(Math.sin(o.q * Math.PI / 2)), dx = x - o.x, dz = z - o.z; return [dx * c - dz * s, dx * s + dz * c]; }
// is (x, z) in or within m metres of one of the walls (or things) that stand on the floor of a building one can drive into?
export function nearWall(o, x, z, m) { if (o.turned) [x, z] = inFrame(o, x, z); return o.boxes.some(b => !b.y0 && Math.abs(x - b.x) < b.hx + m && Math.abs(z - b.z) < b.hz + m); }

export class ModelBuildings {
  constructor(world) { this.w = world; this.list = []; this.T = {}; this.mounds = []; this.screens = []; this.halls = []; }
  // reserve a footprint: x, z ground position, rot in quarter turns. Returns null when the spot is taken, on a road,
  // wet, too steep, or overlapping another building / block.
  add(key, x, z, rot = 0, margin = 3) {
    const D = BLD_TYPES[key]; if (!D) return null;
    const q = ((rot % 4) + 4) % 4, sw = q % 2 === 1, hx = (sw ? D.sz : D.sx) / 2, hz = (sw ? D.sx : D.sz) / 2, W = this.w;
    if (!W.clearOfRoads(x, z, hx + 1, hz + 1, margin)) return null;
    if (W.queryBlocks(x, z, Math.max(hx, hz) + 3).some(b => Math.abs(b.x - x) < hx + b.hx + 2 && Math.abs(b.z - z) < hz + b.hz + 2)) return null;
    const gap = o => o.key === key && key === 'garage-row' ? 0.02 : 3; // lock-up garages stand wall to wall in a row
    if (this.list.some(o => Math.abs(o.x - x) < hx + o.hx + gap(o) && Math.abs(o.z - z) < hz + o.hz + gap(o))) return null;
    if (W.queryProps(x, z, Math.max(hx, hz) + 4).some(o => o.kind !== 'tree' && o.kind !== 'bld' && Math.abs(o.x - x) < hx + (o.hx || 1) + 1 && Math.abs(o.z - z) < hz + (o.hz || 1) + 1)) return null;
    // sits on the lowest ground under the footprint (its plinth goes into the slope); a steep site is skipped
    let y = 1e9, y1 = -1e9;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const h = W.T.heightAt(x + a * hx, z + b * hz); y = Math.min(y, h); y1 = Math.max(y1, h); }
    const E = KIT[key] && KIT[key].enter; if (E) { [y, y1] = this.level(x, z, D, q * Math.PI / 2); if (y1 - y > 0.62 || !this.doorsFree(x, z, KIT[key], q * Math.PI / 2)) return null; } // (its floor is level: only on flat ground)
    if (y1 - y > Math.max(2.5, D.h * 0.25)) return null;
    const o = { kind: 'bld', key, x, z, y: E ? y1 + 0.05 : y - 0.15, hx, hz, h: D.h, q, g: null, alive: true };
    return this.reserve(o);
  }
  // the second map: at any angle (a, turn about y), sunk: metres of it below the ground (a lower block from a tall one).
  // gap: how close to its neighbours; the spot is moved up to R metres when a road, the river or another building is in the way
  place(key, x, z, a, { sunk = 0, gap = 1.5, R = 12, road = 0.8, flat = 99, ok = null } = {}) { // flat: metres of slope allowed under it; ok(x, z, r): may it stand there (then also clear of blocks, fences, lamps)
    const D = BLD_TYPES[key], W = this.w, c0 = Math.cos(a), s0 = Math.sin(a), lx = D.sx / 2, lz = D.sz / 2;
    const hx = lx * Math.abs(c0) + lz * Math.abs(s0), hz = lx * Math.abs(s0) + lz * Math.abs(c0);
    const at = (u, v) => [u * c0 + v * s0, -u * s0 + v * c0], P = [], nu = Math.ceil(lx / 2), nv = Math.ceil(lz / 2);
    for (let i = -nu; i <= nu; i++) for (let k = -nv; k <= nv; k++) if (Math.abs(i) === nu || Math.abs(k) === nv || !((i + k) % 3)) P.push(at(i / nu * lx, k / nv * lz));
    for (let n = 0; n < 1 + R * 8; n++) {
      const r = n ? R * Math.sqrt(n / (R * 8)) : 0, t = n * 2.4, o = { kind: 'bld', key, x: x + Math.cos(t) * r, z: z + Math.sin(t) * r, hx, hz, h: D.h, q: 0, turned: true, a, c0, s0, lx, lz, sunk, g: null, alive: true };
      if (this.list.some(b => Math.abs(b.x - o.x) < hx + b.hx + gap && Math.abs(b.z - o.z) < hz + b.hz + gap && !apart(b, o, gap))) continue;
      if (P.some(([u, v]) => roadDist(o.x + u, o.z + v, true).d < road || dirtDist(o.x + u, o.z + v) < 0.3 || riverDist(o.x + u, o.z + v) < 27)) continue;
      if (ok && (Math.max(Math.abs(o.x), Math.abs(o.z)) > HALF - 240 || !ok(o.x, o.z, Math.hypot(lx, lz)) || W.queryBlocks(o.x, o.z, Math.max(hx, hz) + 3).some(b => Math.abs(b.x - o.x) < hx + b.hx + 2 && Math.abs(b.z - o.z) < hz + b.hz + 2)
        || W.queryProps(o.x, o.z, Math.max(hx, hz) + 4).some(q => q.kind !== 'tree' && q.kind !== 'bld' && Math.abs(q.x - o.x) < hx + (q.hx || 1) + 1 && Math.abs(q.z - o.z) < hz + (q.hz || 1) + 1))) continue;
      let y = 1e9, y1 = -1e9; for (const [u, v] of P) { const h = W.T.heightAt(o.x + u, o.z + v); y = Math.min(y, h); y1 = Math.max(y1, h); } if (y1 - y > flat) continue;
      if (KIT[key] && KIT[key].enter) { const [l, u] = this.level(o.x, o.z, D, a); if (u - l > 0.62 || !this.doorsFree(o.x, o.z, KIT[key], a)) continue; o.y = u + 0.05; } else o.y = y - 0.15 - sunk;
      if (ok && !this.gatesFree(o)) continue;
      return this.reserve(o);
    }
    return null;
  }
  // is the way to o's own doors free of other buildings, and does o stand in front of nobody's door? (o turned, for the old buildings)
  gatesFree(o) {
    const way = b => KIT[b.key].ramps.flatMap(r => { const F = KIT[b.key].floor, c = b.turned ? b.c0 : Math.round(Math.cos(b.q * Math.PI / 2)), s = b.turned ? b.s0 : Math.round(Math.sin(b.q * Math.PI / 2)), u = (r[0] + r[2]) / 2, v = (r[1] + r[3]) / 2, du = r[0] >= F[2] - 0.01 ? 1 : r[2] <= F[0] + 0.01 ? -1 : 0, dv = du ? 0 : Math.sign(v); return [3, 8, 13, 18].map(d => { const U = du ? du * (F[2] + d) : u, V = dv ? dv * (F[3] + d) : v; return [b.x + U * c + V * s, b.z - U * s + V * c]; }); });
    const M = o.enter || KIT[o.key] && KIT[o.key].enter ? way(o) : []; if (M.some(([x, z]) => this.list.some(b => nearBld(b, x, z, 6.5)) || this.w.queryProps(x, z, 3).some(q => q.kind !== 'tree' && q.kind !== 'bld'))) return false;
    return !this.halls.some(b => Math.hypot(b.x - o.x, b.z - o.z) < 90 && way(b).some(([x, z]) => nearBld(o, x, z, 6.5)));
  }
  // lowest and highest ground under a building turned by a
  level(x, z, D, a) { const c = Math.cos(a), s = Math.sin(a); let l = 1e9, u = -1e9; for (let i = -D.sx / 2; i <= D.sx / 2; i += 1.5) for (let k = -D.sz / 2; k <= D.sz / 2; k += 1.5) { const h = this.w.T.heightAt(x + i * c + k * s, z - i * s + k * c); l = Math.min(l, h); u = Math.max(u, h); } return [l, u]; }
  // its walls and roof, and the slab of its floor (for shells)
  shell(o) { const K = KIT[o.key], F = solidOf(o, [[...K.floor, 0.01, -0.8]])[0]; F.floor = true; return [...solidOf(o, K.solid), F]; }
  // is there room to drive up to every door of a building turned by a?
  doorsFree(x, z, K, a) {
    const c = Math.cos(a), s = Math.sin(a), T = this.w.T, F = K.floor;
    return K.ramps.every(r => { const u = (r[0] + r[2]) / 2, v = (r[1] + r[3]) / 2, du = r[0] >= F[2] - 0.01 ? 1 : r[2] <= F[0] + 0.01 ? -1 : 0, dv = du ? 0 : Math.sign(v), h0 = T.heightAt(x + u * c + v * s, z - u * s + v * c);
      return [5, 9, 13].every(d => { const p = u + du * d, q = v + dv * d, X = x + p * c + q * s, Z = z - p * s + q * c; return Math.abs(T.heightAt(X, Z) - h0) < 0.8 + d * 0.12 && T.heightAt(X, Z) > WATER_Y + 1 && !this.list.some(o => nearBld(o, X, Z, 3)) && !this.w.queryBlocks(X, Z, 3.5).length; }); });
  }
  reserve(o) {
    if (KIT[o.key] && KIT[o.key].enter) { o.enter = true; o.boxes = this.shell(o); this.halls.push(o); } // (solid from the start, not only once its model is there)
    this.list.push(o); const { x, z, hx, hz, key } = o, W = this.w;
    // into every hash cell the footprint covers (big halls span many)
    const HC = 8, seen = new Set();
    for (let i = Math.floor((x - hx) / HC); i <= Math.floor((x + hx) / HC); i++) for (let k = Math.floor((z - hz) / HC); k <= Math.floor((z + hz) / HC); k++) {
      const key2 = i + ',' + k; if (seen.has(key2)) continue; seen.add(key2); W.pinsert(o, i * HC + HC / 2, k * HC + HC / 2);
    }
    if (this.T[key]) this.build(o);
    return o;
  }
  // the GLB arrived: merge each type's meshes per material, then dress every reserved footprint
  attach(gltf) {
    gltf.scene.updateMatrixWorld(true);
    for (const n of gltf.scene.children) {
      if (!BLD_TYPES[n.name]) continue;
      const inv = new THREE.Matrix4().copy(n.matrixWorld).invert(), byMat = new Map();
      n.traverse(o => {
        if (!o.isMesh) return;
        const g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k); else g.setAttribute(k, toFloat(g.attributes[k]));
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (!g.attributes.normal) g.computeVertexNormals();
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        const m = o.material; let l = byMat.get(m); if (!l) byMat.set(m, l = []); l.push(g.index ? g.toNonIndexed() : g);
      });
      const parts = [];
      for (const [m, list] of byMat) {
        const mg = mergeGeometries(list, false); if (!mg) continue;
        mg.computeBoundingSphere(); parts.push({ g: mg, m: tune(m) });
      }
      const bb = new THREE.Box3(); for (const p of parts) { p.g.computeBoundingBox(); bb.union(p.g.boundingBox); }
      const D = BLD_TYPES[n.name], s = bb.getSize(new THREE.Vector3());
      if (Math.abs(s.x - D.sx) > 0.6 || Math.abs(s.z - D.sz) > 0.6) console.warn('building size differs from table', n.name, s.toArray());
      this.T[n.name] = { parts, solid: solidBoxes(parts.map(p => p.g)) };
    }
    for (const k in MADE) if (this.list.some(o => o.key === k)) { const parts = MADE[k](); this.T[k] = { parts, solid: solidBoxes(parts.map(p => p.g)) }; }
    for (const k in HOUSES) if (this.list.some(o => o.key === k)) this.T[k] = { parts: HOUSES[k].make(), solid: HOUSES[k].solid };
    for (const k in KIT) if (this.list.some(o => o.key === k)) this.T[k] = { parts: kitMake(k), solid: KIT[k].solid };
    { // the studio's office: the whole nine-storey block nearest to the main avenue (on the big map: to the middle)
      const [X, Z] = LAYOUT ? [-10, 0] : [14, 30], P = this.T['panel-9'], d = o => Math.hypot(o.x - X, o.z - Z), k = this.list.filter(o => o.key === 'panel-9' && !o.sunk && !o.g).sort((a, b) => d(a) - d(b))[0];
      if (P && k) { k.look = 'k17'; this.k17 = k; this.T.k17 = { parts: k17Parts(P.parts) }; }
    }
    for (const o of this.list) if (!o.g) this.build(o);
    return this.list.length;
  }
  // Every building of one type is drawn by one InstancedMesh per material: a house is ~12 materials, so 85
  // houses cost ~100 draw calls instead of ~1,000, with the geometry stored once. o.g is only a transform
  // (never in the scene); cull() packs the buildings that are in view into the instance lists each frame.
  build(o) {
    const T = this.T[o.key]; if (!T) return;
    const g = new THREE.Object3D(); g.position.set(o.x, o.y, o.z); g.rotation.y = o.turned ? o.a : o.q * Math.PI / 2;
    g.userData.cullR = Math.hypot(o.hx, o.hz, o.h) + 2; // culling tests a sphere at the pivot (the base): radius covers the full height
    g.updateMatrixWorld(true); o.g = g; o.c = new THREE.Vector3(o.x, o.y + o.h / 2, o.z);
    // the real ground plan for tank contact and shells, instead of the whole bounding box
    if (!o.enter && T.solid && T.solid.length) o.boxes = solidOf(o, T.solid);
    if (o.turned) { // as a screen: squares inside its closed part
      for (const [x0, z0, x1, z1, h] of CLOSED[o.key] || []) {
        const sq = Math.abs(o.c0 * o.s0) < 0.04, w = x1 - x0, d = z1 - z0, n = sq ? 1 : Math.max(1, Math.round(w / d)), kk = Math.abs(o.c0) + Math.abs(o.s0);
        for (let i = 0; i < n; i++) { const u = x0 + (i + 0.5) * w / n, v = (z0 + z1) / 2, cx = o.x + u * o.c0 + v * o.s0, cz = o.z - u * o.s0 + v * o.c0; let ex, ez;
          if (sq) { const al = Math.abs(o.c0) > 0.7; ex = (al ? w : d) / 2; ez = (al ? d : w) / 2; } else ex = ez = Math.min(w / n, d) / 2 / kk;
          this.screens.push([cx - ex, cz - ez, cx + ex, cz + ez, o.y, o.y + h]); } }
    }
    if (!o.turned) for (const [x0, z0, x1, z1, h] of CLOSED[o.key] || []) { const c = Math.round(Math.cos(o.q * Math.PI / 2)), s = Math.round(Math.sin(o.q * Math.PI / 2)), a = [o.x + x0 * c + z0 * s, o.x + x1 * c + z1 * s], b = [o.z - x0 * s + z0 * c, o.z - x1 * s + z1 * c];
      this.screens.push([Math.min(...a), Math.min(...b), Math.max(...a), Math.max(...b), o.y, o.y + h]); }
    const V = o.look ? this.T[o.look] : T; if (!V.list) V.list = []; V.list.push(o); V.im = null; // (re)built on the next cull
  }
  instances(key) {
    const T = this.T[key]; if (T.im) return T.im;
    for (const m of T.ims || []) { m.parent && m.parent.remove(m); m.dispose(); }
    T.ims = T.parts.map(p => { const m = new THREE.InstancedMesh(p.g, p.m, T.list.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
      m.onBeforeShadow = () => { m.userData.all = m.count; m.count = m.userData.near || 0; }; m.onAfterShadow = () => { m.count = m.userData.all; }; this.w.group.add(m); return m; });
    T.sig = ''; return (T.im = T.ims);
  }
  // a shell or a ray against one building: its box (they are solid and never break)
  // (r: with every box that much bigger, for the camera)
  ray(o, p0, d, max, rayAABB, r = 0) {
    if (o.turned) { // the same in the building's own frame
      const X = p0.x - o.x, Z = p0.z - o.z, lp = { x: X * o.c0 - Z * o.s0, y: p0.y, z: X * o.s0 + Z * o.c0 }, ld = { x: d.x * o.c0 - d.z * o.s0, y: d.y, z: d.x * o.s0 + d.z * o.c0 };
      let best = null; const all = rayAABB(lp, ld, -o.lx, o.y, -o.lz, o.lx, o.y + o.h, o.lz, max); if (!all && !o.enter) return null; // (within its bounds one may stand)
      if (!o.boxes) best = all; else for (const b of o.boxes) { const q = rayAABB(lp, ld, b.x - b.hx - r, o.y + (b.y0 || 0) - r, b.z - b.hz - r, b.x + b.hx + r, o.y + (b.h || o.h) + r, b.z + b.hz + r, best ? best.t : max); if (q && (!best || q.t < best.t)) best = q; }
      if (!best) return null; const n = best.n, nx = n.x * o.c0 + n.z * o.s0, nz = -n.x * o.s0 + n.z * o.c0; n.x = nx; n.z = nz; return { t: best.t, n, chunk: null };
    }
    const all = rayAABB(p0, d, o.x - o.hx, o.y, o.z - o.hz, o.x + o.hx, o.y + o.h, o.z + o.hz, max); if (!all && !o.enter) return null;
    if (!o.boxes) return { t: all.t, n: all.n, chunk: null };
    let best = null; // inside the bounding box: the first of the real ground-plan blocks (up to its own height: a porch is lower than its house)
    for (const b of o.boxes) { const q = rayAABB(p0, d, b.x - b.hx - r, o.y + (b.y0 || 0) - r, b.z - b.hz - r, b.x + b.hx + r, o.y + (b.h || o.h) + r, b.z + b.hz + r, best ? best.t : max); if (q && (!best || q.t < best.t)) best = q; }
    return best ? { t: best.t, n: best.n, chunk: null } : null;
  }
  // ---- buildings one can drive into
  // the floor (or the ramp at a door) under (x, z), or -Infinity
  floorAt(x, z) {
    for (const o of this.halls) { if (Math.abs(x - o.x) > o.hx || Math.abs(z - o.z) > o.hz) continue; const K = KIT[o.key], F = K.floor, [u, v] = inFrame(o, x, z);
      if (u >= F[0] && u <= F[2] && v >= F[1] && v <= F[3]) return o.y;
      for (const r of K.ramps) if (u >= r[0] && u <= r[2] && v >= r[1] && v <= r[3]) return o.y - 0.02 - RAMP * Math.max(F[0] - u, u - F[2], F[1] - v, v - F[3], 0); }
    return -Infinity;
  }
  // the underside of the roof over a point, or Infinity in the open
  roofAt(x, y, z) {
    for (const o of this.halls) { if (Math.abs(x - o.x) > o.hx || Math.abs(z - o.z) > o.hz || y < o.y - 1 || y > o.y + o.h) continue; const [u, v] = o.turned ? inFrame(o, x, z) : [x, z];
      for (const b of o.boxes) if (b.roof && Math.abs(u - b.x) <= b.hx && Math.abs(v - b.z) <= b.hz && y < o.y + b.h) return o.y + b.y0; }
    return Infinity;
  }
  // how far along d (max metres) one can go from p before the walls or the roof of such a building; r: kept clear of them
  clearWay(p, d, max, r, rayAABB) {
    let t = max; for (const o of this.halls) if (Math.abs(p.x - o.x) < o.hx + max && Math.abs(p.z - o.z) < o.hz + max) { const h = this.ray(o, p, d, t, rayAABB, r); if (h && h.t < t) t = h.t; } return t;
  }
  hit() {} // indestructible: the shell leaves dust and sparks only (ballistics.js)
  blast() {}
  update() {}
  heightAt() { return -Infinity; }
  cull(vc) {
    const far = (this.w.gfx ? this.w.gfx.view : 1100) * 0.85; // small houses fade into the haze; tall blocks and towers stay in sight
    for (const key in this.T) {
      const T = this.T[key]; if (!T.list || !T.list.length) continue; const ims = this.instances(key);
      const vis = [], rest = []; let sig = '';
      for (let i = 0; i < T.list.length; i++) { const o = T.list[i], v = (o.h > 16 || Math.hypot(o.x - vc.cam.x, o.z - vc.cam.z) < far) && vc.sphere(o.c, Math.hypot(o.hx, o.hz, o.h / 2) + 1, o.h); o.g.visible = v; if (v) { const n = Math.hypot(o.x - vc.cam.x, o.z - vc.cam.z) < 270 + Math.max(o.hx, o.hz); (n ? vis : rest).push(o); sig += i + (n ? 'n,' : ','); } }
      const near = vis.length; vis.push(...rest); // near ones first: only those are drawn into the shadow map (it covers 90 m round the tank)
      if (sig === T.sig) continue; T.sig = sig; // same set as last frame: nothing to upload
      for (const m of ims) { vis.forEach((o, n) => m.setMatrixAt(n, o.g.matrixWorld)); m.count = vis.length; m.visible = vis.length > 0; /* (an empty one would still cost the phone a whole call) */ m.userData.near = near; m.instanceMatrix.needsUpdate = true; }
    }
  }
}

// A model made of many meshes -> one mesh per material (same look, far fewer draw calls: a street car
// drops from ~29 to ~6). The merged geometry is built once per source model and shared by every copy;
// the returned group carries the source's own transform, like src.clone() would.
const MERGED = new WeakMap();
export function mergedClone(src) {
  let parts = MERGED.get(src);
  if (!parts) {
    src.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(src.matrixWorld).invert(), byMat = new Map();
    src.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      const m = o.material, keep = ['position', 'normal', 'uv'].concat(m.vertexColors ? ['color'] : []);
      const g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k); else g.setAttribute(k, toFloat(g.attributes[k]));
      for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k];
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      if (m.vertexColors && !g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      let l = byMat.get(m); if (!l) byMat.set(m, l = []); l.push(g);
    });
    parts = [];
    for (const [m, list] of byMat) {
      const same = list.every(g => !!g.index) ? list : list.map(g => g.index ? g.toNonIndexed() : g);
      const mg = same.length === 1 ? same[0] : mergeGeometries(same, false);
      if (!mg) { for (const g of same) parts.push({ g, m }); continue; } // attribute mismatch: keep them apart
      mg.computeBoundingSphere(); mg.computeBoundingBox(); parts.push({ g: mg, m });
    }
    MERGED.set(src, parts);
  }
  const out = new THREE.Group(); out.name = src.name; out.position.copy(src.position); out.quaternion.copy(src.quaternion); out.scale.copy(src.scale);
  for (const p of parts) out.add(new THREE.Mesh(p.g, p.m));
  return out;
}

// meshopt-compressed GLBs store quantised (int, normalised) attributes: back to plain floats before transforming / merging
function toFloat(a) {
  if (a.array instanceof Float32Array && !a.normalized && !a.isInterleavedBufferAttribute) return a;
  const n = a.count, is = a.itemSize, f = new Float32Array(n * is), get = [a.getX, a.getY, a.getZ, a.getW];
  for (let i = 0; i < n; i++) for (let c = 0; c < is; c++) f[i * is + c] = get[c].call(a, i);
  return new THREE.BufferAttribute(f, is);
}
// matte facades; windows a darker, glossier glass (the house models' window textures are a vivid blue)
function tune(m) {
  const n = m.clone(); n.metalness = 0; n.roughness = 0.92; n.envMapIntensity = 0.35; // as the terrain: sky reflections only faintly
  n.color = LAYOUT && !LAYOUT.WILD ? new THREE.Color(0.6, 0.565, 0.5) : new THREE.Color(0.97, 0.95, 0.92); // a touch of weathering (the abandoned town: years of dirt)
  if (/window/i.test(m.name || '')) { n.color = LAYOUT && !LAYOUT.WILD ? new THREE.Color(0.2, 0.22, 0.23) : new THREE.Color(0.32, 0.36, 0.4); n.roughness = 0.25; n.envMapIntensity = 1; }
  if (n.map && !/window/i.test(m.name || '')) { n.bumpMap = n.map; n.bumpScale = 1.6; } // brick joints, tiles and boards stand out in low light
  return n;
}

// A building's solid ground plan, in its own frame: the walls, posts and steps between 0.4 m and 2.6 m (a tank's
// height) rasterised onto a 0.5 m grid, the enclosed rooms filled (flood fill from outside), then merged into a
// few rectangles. Roof overhangs, upper-floor balconies and the empty corner of an L-shaped house stay open.
// Returns [[x0, z0, x1, z1], ...].
function solidBoxes(geos) {
  const Y0 = 0.4, Y1 = 2.6, C = 0.5, bb = new THREE.Box3();
  for (const g of geos) { g.computeBoundingBox(); bb.union(g.boundingBox); }
  const ox = bb.min.x - C, oz = bb.min.z - C, nx = Math.ceil((bb.max.x - ox) / C) + 2, nz = Math.ceil((bb.max.z - oz) / C) + 2;
  if (nx * nz > 400000) return null;
  const G = new Uint8Array(nx * nz), cl = (v, n) => Math.max(0, Math.min(n - 1, v));
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
  for (const g of geos) { const P = g.attributes.position;
    for (let i = 0; i + 2 < P.count; i += 3) { A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); D.fromBufferAttribute(P, i + 2);
      const ylo = Math.min(A.y, B.y, D.y), yhi = Math.max(A.y, B.y, D.y); if (yhi < Y0 || ylo > Y1) continue;
      // the part of the triangle inside the band: clip its x/z extent by how far up the band reaches
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      const V = [A, B, D], add = (x, z) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); };
      for (let k = 0; k < 3; k++) { const p = V[k], q = V[(k + 1) % 3];
        if (p.y >= Y0 && p.y <= Y1) add(p.x, p.z);
        for (const yy of [Y0, Y1]) if ((p.y - yy) * (q.y - yy) < 0) { const t = (yy - p.y) / (q.y - p.y); add(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t); } }
      if (x0 > x1) continue;
      const i0 = cl(Math.floor((x0 - ox) / C), nx), i1 = cl(Math.floor((x1 - ox) / C), nx), k0 = cl(Math.floor((z0 - oz) / C), nz), k1 = cl(Math.floor((z1 - oz) / C), nz);
      if ((i1 - i0 + 1) * (k1 - k0 + 1) > 0.5 * nx * nz) continue; // a huge slanted face: skip rather than fill the whole plan
      for (let k = k0; k <= k1; k++) for (let j = i0; j <= i1; j++) G[k * nx + j] = 1; } }
  // fill what cannot be reached from outside (rooms behind the walls)
  const out = new Uint8Array(nx * nz), st = [0]; out[0] = 1;
  while (st.length) { const c = st.pop(), j = c % nx, k = (c - j) / nx;
    for (const [dj, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = j + dj, b = k + dk; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const n = b * nx + a; if (!out[n] && !G[n]) { out[n] = 1; st.push(n); } } }
  for (let i = 0; i < G.length; i++) G[i] = out[i] ? 0 : 1;
  // rows of runs, merged downwards when a run repeats exactly
  const boxes = [], open = new Map();
  for (let k = 0; k <= nz; k++) {
    const runs = new Map();
    if (k < nz) for (let j = 0; j < nx;) { if (!G[k * nx + j]) { j++; continue; } let e = j; while (e < nx && G[k * nx + e]) e++; runs.set(j + ',' + e, [j, e]); j = e; }
    for (const [key, b] of open) if (!runs.has(key)) { boxes.push([ox + b.j0 * C, oz + b.k0 * C, ox + b.j1 * C, oz + k * C]); open.delete(key); }
    for (const [key, [j0, j1]] of runs) if (!open.has(key)) open.set(key, { j0, j1, k0: k });
  }
  return boxes;
}
