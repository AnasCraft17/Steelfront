// Static model buildings (indestructible, so they cost nothing at runtime: one mesh per material, view-culled).
// Models: CC0 packs from OpenGameArt, combined by tools/build_buildings.py into assets/models/buildings.glb
// (credits in the README): half-timbered houses (Daniel Andersson), a 9-storey Soviet panel block (ggbotnet),
// a 16-storey Moscow apartment block, a brick/stone warehouse in three skins, and the industrial set from
// rubberduck's pack (PBR edit): silos, Quonset sheds, smokestack, water tower, gas capsule, shipping container.
// The layout is planned from the size table below while the world is generated (before the GLB arrives), so it
// is the same on every co-op peer and the roadside props and parked cars already keep clear of the footprints.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// footprint (x, z) and height in metres, as built (footprint centred on the origin, base at y = 0)
export const BLD_TYPES = {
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
};

export class ModelBuildings {
  constructor(world) { this.w = world; this.list = []; this.T = {}; this.mounds = []; }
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
    if (y1 - y > Math.max(2.5, D.h * 0.25)) return null;
    const o = { kind: 'bld', key, x, z, y: y - 0.15, hx, hz, h: D.h, q, g: null, alive: true };
    this.list.push(o);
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
      this.T[n.name] = { parts };
    }
    for (const o of this.list) if (!o.g) this.build(o);
    return this.list.length;
  }
  build(o) {
    const T = this.T[o.key]; if (!T) return;
    const g = new THREE.Group(); g.position.set(o.x, o.y, o.z); g.rotation.y = o.q * Math.PI / 2;
    for (const p of T.parts) { const m = new THREE.Mesh(p.g, p.m); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.userData.cullR = Math.hypot(o.hx, o.hz, o.h) + 2; // culling tests a sphere at the pivot (the base): radius covers the full height
    this.w.group.add(g); g.updateMatrixWorld(true); o.g = g;
  }
  // a shell or a ray against one building: its box (they are solid and never break)
  ray(o, p0, d, max, rayAABB) {
    const r = rayAABB(p0, d, o.x - o.hx, o.y, o.z - o.hz, o.x + o.hx, o.y + o.h, o.z + o.hz, max); if (!r) return null;
    return { t: r.t, n: r.n, chunk: null };
  }
  hit() {} // indestructible: the shell leaves dust and sparks only (ballistics.js)
  blast() {}
  update() {}
  heightAt() { return -Infinity; }
  cull(vc) { for (const o of this.list) if (o.g) vc.object(o.g); }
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
  n.color = new THREE.Color(0.97, 0.95, 0.92); // a touch of weathering
  if (/window/i.test(m.name || '')) { n.color = new THREE.Color(0.32, 0.36, 0.4); n.roughness = 0.25; n.envMapIntensity = 1; }
  return n;
}
