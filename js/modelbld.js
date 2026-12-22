// Destructible model buildings (CC0: Kenney City Kit Industrial, low-poly warehouse; see README credits).
// Each model is cut once into a grid of chunks (whole triangles, by centroid). An intact building is drawn as
// one mesh per material; the first hit swaps it for its chunks. A chunk loses hp to shells / blast; at 0 it
// breaks off and falls, chunks left without anything under them fall too, and when half the building is gone
// (or most of its ground floor) the rest collapses into a heap of rubble with dust. Fuel tanks blow up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const G = 9.81;
// template list: model node, scale, chunk hp, rubble/dust colour, explosive
export const BLD_TYPES = {
  'building-a': { s: 11 }, 'building-b': { s: 11 }, 'building-c': { s: 11 }, 'building-e': { s: 11 }, 'building-f': { s: 11 }, 'building-g': { s: 11 },
  'building-l': { s: 11 }, 'building-m': { s: 11 }, 'building-n': { s: 11 }, 'building-q': { s: 11 }, 'building-r': { s: 11 }, 'building-t': { s: 11 },
  'detail-tank-large': { s: 11, hp: 260, boom: true, steel: true }, 'water-tower': { s: 10, hp: 220, steel: true }, 'chimney-large': { s: 11, hp: 300 },
  'shipping-container-a': { s: 3.6, hp: 160, steel: true }, 'shipping-container-b': { s: 3.6, hp: 160, steel: true }, warehouse: { s: 1, hp: 380 },
};
const DUST = [0.6, 0.59, 0.56];

// ---- templates: geometry baked in model space, merged per material, plus chunk geometries ----
function buildTemplate(node, def) {
  node.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(node.matrixWorld).invert(), sc = new THREE.Matrix4().makeScale(def.s, def.s, def.s);
  const byMat = new Map();
  node.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(sc, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (g.groups.length && mats.length > 1) { for (const gr of g.groups) { const sub = sliceTris(g, gr.start / 3, gr.count / 3); push(byMat, mats[gr.materialIndex], sub); } }
    else push(byMat, mats[0], g);
  });
  const full = [];
  for (const [m, list] of byMat) { const mg = mergeGeometries(list, false); mg.computeBoundingBox(); full.push({ m: tune(m, def), g: mg }); }
  const bb = new THREE.Box3(); for (const f of full) bb.union(f.g.boundingBox);
  // re-centre: footprint centred on the origin, base at y = 0 (some models have their pivot at a corner)
  const c0 = bb.getCenter(new THREE.Vector3()); for (const f of full) { f.g.translate(-c0.x, -bb.min.y, -c0.z); f.g.computeBoundingBox(); }
  bb.translate(new THREE.Vector3(-c0.x, -bb.min.y, -c0.z));
  const size = bb.getSize(new THREE.Vector3());
  const nx = THREE.MathUtils.clamp(Math.round(size.x / 8), 1, 4), nz = THREE.MathUtils.clamp(Math.round(size.z / 8), 1, 5), ny = THREE.MathUtils.clamp(Math.round(size.y / 6), 1, 3);
  const cells = new Map(); // key -> { ix,iy,iz, parts: [{m, tris: []}] }
  const pos = new THREE.Vector3();
  for (const f of full) {
    const p = f.g.attributes.position, n = p.count / 3;
    for (let t = 0; t < n; t++) {
      pos.set(0, 0, 0); for (let v = 0; v < 3; v++) pos.x += p.getX(t * 3 + v) / 3, pos.y += p.getY(t * 3 + v) / 3, pos.z += p.getZ(t * 3 + v) / 3;
      const ix = Math.min(nx - 1, Math.floor((pos.x - bb.min.x) / size.x * nx)), iy = Math.min(ny - 1, Math.floor((pos.y - bb.min.y) / Math.max(0.01, size.y) * ny)), iz = Math.min(nz - 1, Math.floor((pos.z - bb.min.z) / size.z * nz));
      const key = ix + ',' + iy + ',' + iz; let c = cells.get(key); if (!c) cells.set(key, c = { ix, iy, iz, parts: new Map() });
      let l = c.parts.get(f); if (!l) c.parts.set(f, l = []); l.push(t);
    }
  }
  const chunks = [];
  for (const c of cells.values()) {
    const parts = []; const cb = new THREE.Box3();
    for (const [f, tris] of c.parts) { const g = pickTris(f.g, tris); g.computeBoundingBox(); cb.union(g.boundingBox); parts.push({ m: f.m, g }); }
    const ctr = cb.getCenter(new THREE.Vector3());
    for (const pt of parts) pt.g.translate(-ctr.x, -ctr.y, -ctr.z); // chunk pivot at its centre (for tumbling)
    chunks.push({ ix: c.ix, iy: c.iy, iz: c.iz, ctr, box: cb, parts });
  }
  return { def, full, bb, chunks };
}
function push(map, m, g) { let l = map.get(m); if (!l) map.set(m, l = []); l.push(g); }
function sliceTris(g, t0, n) { const idx = []; for (let t = 0; t < n; t++) idx.push(t0 + t); return pickTris(g, idx); }
function pickTris(g, tris) {
  const out = new THREE.BufferGeometry();
  for (const k of Object.keys(g.attributes)) {
    const a = g.attributes[k], is = a.itemSize, arr = new Float32Array(tris.length * 3 * is);
    for (let i = 0; i < tris.length; i++) for (let v = 0; v < 3; v++) for (let c = 0; c < is; c++) arr[(i * 3 + v) * is + c] = a.array[(tris[i] * 3 + v) * is + c];
    out.setAttribute(k, new THREE.BufferAttribute(arr, is));
  }
  return out;
}
// realistic surface: matte, a world-space grime / streak layer so the flat palette colours read as weathered
function tune(m, def) {
  const n = m.clone(); n.roughness = def.steel ? 0.6 : 0.92; n.metalness = def.steel ? 0.35 : 0.0;
  n.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvBW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vBW; float bH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bH(i), bH(i + vec2(1, 0)), f.x), mix(bH(i + vec2(0, 1)), bH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float g = bN(vBW.xz * 0.35 + vBW.y * 0.1) * 0.6 + bN(vBW.xy * 1.7 + vBW.zy * 1.3) * 0.4; float streak = bN(vec2(vBW.x * 2.3 + vBW.z * 2.3, vBW.y * 0.25));
  diffuseColor.rgb *= 0.82 + 0.26 * g - 0.1 * smoothstep(0.55, 0.9, streak); }`);
  };
  n.customProgramCacheKey = () => 'bldgrime' + (def.steel ? 's' : 'c');
  return n;
}

export class ModelBuildings {
  constructor(world, gltf) {
    this.w = world; this.T = {}; this.list = []; this.fall = [];
    const root = gltf.scene;
    // models are the scene's direct children, one per name (a deep search can return a wrapper with everything)
    for (const [k, def] of Object.entries(BLD_TYPES)) { const n = root.children.find(c => c.name === k) || root.children.find(c => c.name.startsWith(k)); if (n) this.T[k] = buildTemplate(n, def); }
  }
  // place a building: x, z ground position, rot in quarter turns; skipped if it would overlap blocks / others
  add(key, x, z, rot = 0) {
    const T = this.T[key]; if (!T) return null;
    const q = ((rot % 4) + 4) % 4, sw = q % 2 === 1;
    const sx = T.bb.max.x - T.bb.min.x, sz = T.bb.max.z - T.bb.min.z, hx = (sw ? sz : sx) / 2, hz = (sw ? sx : sz) / 2;
    const W = this.w;
    if (W.queryBlocks(x, z, Math.max(hx, hz) + 2).some(b => Math.abs(b.x - x) < hx + b.hx + 2 && Math.abs(b.z - z) < hz + b.hz + 2)) return null;
    if (this.list.some(o => Math.abs(o.x - x) < hx + o.hx + 4 && Math.abs(o.z - z) < hz + o.hz + 4)) return null;
    // sit on the lowest ground under the footprint (a plinth hides the gap on a slope)
    let y = 1e9; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) y = Math.min(y, W.T.heightAt(x + a * hx * 0.9, z + b * hz * 0.9));
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = q * Math.PI / 2; W.group.add(g);
    for (const f of T.full) { const m = new THREE.Mesh(f.g, f.m); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.updateMatrixWorld(true);
    const o = { kind: 'bld', key, T, x, z, y, hx, hz, h: T.bb.max.y, g, alive: true, split: false, chunks: null, nAlive: T.chunks.length, boom: !!T.def.boom };
    g.userData.cullR = Math.hypot(hx, hz, o.h / 2) + 2;
    this.list.push(o);
    // into every hash cell the footprint covers (big halls span many)
    const HC = 8, seen = new Set();
    for (let i = Math.floor((x - hx) / HC); i <= Math.floor((x + hx) / HC); i++) for (let k = Math.floor((z - hz) / HC); k <= Math.floor((z + hz) / HC); k++) {
      const key2 = i + ',' + k; if (seen.has(key2)) continue; seen.add(key2); W.pinsert(o, i * HC + HC / 2, k * HC + HC / 2);
    }
    return o;
  }
  // first damage: replace the merged meshes by the chunks
  split(o) {
    if (o.split) return; o.split = true;
    for (const c of [...o.g.children]) o.g.remove(c);
    o.chunks = o.T.chunks.map(tc => {
      const grp = new THREE.Group(); grp.position.copy(tc.ctr);
      for (const p of tc.parts) { const m = new THREE.Mesh(p.g, p.m); m.castShadow = m.receiveShadow = true; grp.add(m); }
      o.g.add(grp);
      const box = tc.box.clone().applyMatrix4(o.g.matrixWorld);
      return { tc, grp, box, hp: (o.T.def.hp || 340) * (0.8 + Math.random() * 0.4), alive: true };
    });
  }
  // ray against one building: whole box first, then the standing chunks
  ray(o, p0, d, max, rayAABB) {
    const r0 = rayAABB(p0, d, o.x - o.hx, o.y, o.z - o.hz, o.x + o.hx, o.y + o.h, o.z + o.hz, max); if (!r0) return null;
    if (!o.split) return { t: r0.t, n: r0.n, chunk: null };
    let best = null;
    for (const c of o.chunks) { if (!c.alive) continue; const b = c.box, r = rayAABB(p0, d, b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z, best ? best.t : max); if (r && (!best || r.t < best.t)) best = { t: r.t, n: r.n, chunk: c }; }
    return best;
  }
  // damage at a point (shell hit) or from a blast centre within radius r
  hit(o, chunk, dmg, dir, pt) {
    if (!o.alive) return; this.split(o);
    if (!chunk) chunk = this.nearest(o, pt);
    if (!chunk) return;
    chunk.hp -= dmg;
    // neighbours take a share (cracks spread)
    for (const c of o.chunks) if (c !== chunk && c.alive && Math.abs(c.tc.ix - chunk.tc.ix) + Math.abs(c.tc.iy - chunk.tc.iy) + Math.abs(c.tc.iz - chunk.tc.iz) === 1) c.hp -= dmg * 0.18;
    this.resolve(o, dir, pt);
  }
  blast(pos, r, power) {
    for (const o of this.list) {
      if (!o.alive) continue;
      const dx = Math.max(Math.abs(pos.x - o.x) - o.hx, 0), dz = Math.max(Math.abs(pos.z - o.z) - o.hz, 0); if (Math.hypot(dx, dz) > r) continue;
      this.split(o); let any = false;
      for (const c of o.chunks) {
        if (!c.alive) continue; const b = c.box;
        const ex = Math.max(b.min.x - pos.x, 0, pos.x - b.max.x), ey = Math.max(b.min.y - pos.y, 0, pos.y - b.max.y), ez = Math.max(b.min.z - pos.z, 0, pos.z - b.max.z), d = Math.hypot(ex, ey, ez);
        if (d < r) { c.hp -= power * (1 - d / r) * (0.8 + Math.random() * 0.4); any = true; }
      }
      if (any) this.resolve(o, new THREE.Vector3(o.x - pos.x, 0, o.z - pos.z).normalize(), pos);
    }
  }
  nearest(o, pt) { let best = null, bd = 1e9; for (const c of o.chunks) { if (!c.alive) continue; const d = c.box.distanceToPoint(pt); if (d < bd) { bd = d; best = c; } } return best; }
  resolve(o, dir, pt) {
    let broke = false;
    for (const c of o.chunks) if (c.alive && c.hp <= 0) { this.drop(o, c, dir, 1); broke = true; }
    if (!broke) return;
    // unsupported chunks: nothing standing below them in their column
    let again = true;
    while (again) { again = false; for (const c of o.chunks) { if (!c.alive) continue; const col = o.chunks.filter(k => k.tc.ix === c.tc.ix && k.tc.iz === c.tc.iz); const low = Math.min(...col.map(k => k.tc.iy)); if (c.tc.iy === low) continue; if (!col.some(k => k.alive && k.tc.iy < c.tc.iy)) { this.drop(o, c, dir, 0.4); again = true; } } }
    const n0 = o.chunks.length, alive = o.chunks.filter(c => c.alive);
    const base = o.chunks.filter(c => c.tc.iy === 0), baseGone = base.filter(c => !c.alive).length;
    this.w.audio.crumble(pt.clone ? pt.clone() : new THREE.Vector3(o.x, o.y + 4, o.z), o.T.def.steel ? 'metal' : 'concrete');
    if (alive.length < n0 * 0.5 || baseGone >= Math.ceil(base.length * 0.6)) this.collapse(o, dir);
  }
  drop(o, c, dir, kick) {
    c.alive = false; o.nAlive--;
    const wp = c.grp.getWorldPosition(new THREE.Vector3()), wq = c.grp.getWorldQuaternion(new THREE.Quaternion());
    o.g.remove(c.grp); this.w.group.add(c.grp); c.grp.position.copy(wp); c.grp.quaternion.copy(wq);
    const sz = c.box.getSize(new THREE.Vector3());
    this.fall.push({ g: c.grp, v: new THREE.Vector3((dir.x || 0) * 4 * kick + (Math.random() - .5) * 3, Math.random() * 2 * kick, (dir.z || 0) * 4 * kick + (Math.random() - .5) * 3),
      w: new THREE.Vector3((Math.random() - .5) * 1.6, (Math.random() - .5) * 0.6, (Math.random() - .5) * 1.6), half: Math.min(sz.x, sz.y, sz.z) * 0.3, t: 0 });
    // dust + a few small pieces
    const fx = this.w.fx; fx.dust(wp, DUST, fx.n(10), Math.max(3, sz.x * 0.4), 4, 3);
    for (let i = 0; i < 3; i++) this.w.spawnDebris(wp.x, wp.y, wp.z, (Math.random() - .5) * 8, 2 + Math.random() * 4, (Math.random() - .5) * 8, 0.3 + Math.random() * 0.5, 0.2 + Math.random() * 0.3, 0.3 + Math.random() * 0.5, o.T.def.steel ? 0x55585a : 0x77746d, 0, true);
  }
  collapse(o, dir) {
    if (!o.alive) return; o.alive = false;
    const ctr = new THREE.Vector3(o.x, o.y + o.h * 0.4, o.z);
    for (const c of o.chunks) if (c.alive) this.drop(o, c, dir || new THREE.Vector3(), 0.25);
    this.w.fx.dust(ctr, DUST, this.w.fx.n(40), Math.max(o.hx, o.hz) * 1.2, 10, 8);
    this.w.audio.crumble(ctr, 'concrete'); this.w.audio.explosion(ctr, 0.6);
    if (o.boom) { this.w.fx.explosion(ctr, 3, [0.2, 0.18, 0.16]); this.w.audio.explosion(ctr, 2); this.w.fx.fire(null, ctr.clone().setY(o.y + 1), 40, 4); this.w.explode(ctr, 14, 400); }
    if (this.w.onPropDestroyed) this.w.onPropDestroyed(o);
  }
  update(dt) {
    const T = this.w.T;
    for (let i = this.fall.length - 1; i >= 0; i--) {
      const f = this.fall[i]; f.t += dt;
      f.v.y -= G * dt; f.g.position.addScaledVector(f.v, dt);
      f.g.rotation.x += f.w.x * dt; f.g.rotation.y += f.w.y * dt; f.g.rotation.z += f.w.z * dt;
      const gy = T.heightAt(f.g.position.x, f.g.position.z) + f.half;
      if (f.g.position.y <= gy) { f.g.position.y = gy; if (Math.abs(f.v.y) < 2.5 || f.t > 6) { this.fall.splice(i, 1); continue; } f.v.y *= -0.2; f.v.x *= 0.4; f.v.z *= 0.4; f.w.multiplyScalar(0.4); }
    }
  }
  cull(vc) { for (const o of this.list) vc.object(o.g); }
}
