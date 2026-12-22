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
  'detail-tank-large': { s: 11, hp: 260, boom: true, steel: true }, 'water-tower': { s: 10, hp: 200, steel: true, slender: true }, 'chimney-large': { s: 11, hp: 300, slender: true },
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
  // chunks use a double-sided copy: the models are hollow shells, a broken piece must not look see-through
  for (const [m, list] of byMat) { const mg = mergeGeometries(list, false); mg.computeBoundingBox(); full.push({ m: tune(m, def), m2: tune(m, def, true), g: mg }); }
  const bb = new THREE.Box3(); for (const f of full) bb.union(f.g.boundingBox);
  // re-centre: footprint centred on the origin, base at y = 0 (some models have their pivot at a corner)
  const c0 = bb.getCenter(new THREE.Vector3()); for (const f of full) { f.g.translate(-c0.x, -bb.min.y, -c0.z); f.g.computeBoundingBox(); }
  bb.translate(new THREE.Vector3(-c0.x, -bb.min.y, -c0.z));
  const size = bb.getSize(new THREE.Vector3());
  // grid of ~5 m (horizontal) x ~4.5 m (a storey); at most ~60 chunks
  let hs = 5; const vs = def.slender ? 4 : 4.5;
  const dims = () => [THREE.MathUtils.clamp(Math.round(size.x / hs), 1, 7), THREE.MathUtils.clamp(Math.round(size.y / vs), 1, 6), THREE.MathUtils.clamp(Math.round(size.z / hs), 1, 10)];
  let [nx, ny, nz] = dims(); while (nx * ny * nz > 60 && hs < 20) { hs *= 1.2; [nx, ny, nz] = dims(); }
  const cs = [size.x / nx, size.y / ny, size.z / nz], mn = [bb.min.x, bb.min.y, bb.min.z], nn = [nx, ny, nz];
  // triangles are CLIPPED at the grid planes (a tall wall or a tower leg is cut into its storeys, not kept whole)
  const cells = new Map(); // key -> { ix,iy,iz, parts: Map(f -> {p:[], n:[], uv:[]}) }
  const range = (lo, hi, ax) => { let i0 = Math.floor((lo - mn[ax]) / cs[ax] + 1e-4), i1 = Math.floor((hi - mn[ax]) / cs[ax] - 1e-4); i0 = THREE.MathUtils.clamp(i0, 0, nn[ax] - 1); i1 = THREE.MathUtils.clamp(i1, 0, nn[ax] - 1); if (i1 < i0) i1 = i0; return [i0, i1]; };
  for (const f of full) {
    const P = f.g.attributes.position, N = f.g.attributes.normal, U = f.g.attributes.uv, n = P.count / 3;
    for (let t = 0; t < n; t++) {
      const tri = []; for (let v = 0; v < 3; v++) { const i = t * 3 + v; tri.push({ p: [P.getX(i), P.getY(i), P.getZ(i)], n: N ? [N.getX(i), N.getY(i), N.getZ(i)] : [0, 1, 0], uv: U ? [U.getX(i), U.getY(i)] : [0, 0] }); }
      const r = [0, 1, 2].map(ax => range(Math.min(tri[0].p[ax], tri[1].p[ax], tri[2].p[ax]), Math.max(tri[0].p[ax], tri[1].p[ax], tri[2].p[ax]), ax));
      for (let ix = r[0][0]; ix <= r[0][1]; ix++) for (let iy = r[1][0]; iy <= r[1][1]; iy++) for (let iz = r[2][0]; iz <= r[2][1]; iz++) {
        let poly = tri; const id = [ix, iy, iz];
        for (let ax = 0; ax < 3 && poly.length >= 3; ax++) {
          if (r[ax][0] === r[ax][1]) continue; // whole triangle inside this slab
          if (id[ax] > 0) poly = clip(poly, ax, mn[ax] + id[ax] * cs[ax], 1);
          if (id[ax] < nn[ax] - 1 && poly.length >= 3) poly = clip(poly, ax, mn[ax] + (id[ax] + 1) * cs[ax], -1);
        }
        if (poly.length < 3) continue;
        const key = ix + ',' + iy + ',' + iz; let c = cells.get(key); if (!c) cells.set(key, c = { ix, iy, iz, parts: new Map() });
        let l = c.parts.get(f); if (!l) c.parts.set(f, l = { p: [], n: [], uv: [] });
        for (let k = 1; k < poly.length - 1; k++) for (const v of [poly[0], poly[k], poly[k + 1]]) { l.p.push(...v.p); l.n.push(...v.n); l.uv.push(...v.uv); }
      }
    }
  }
  const chunks = [];
  for (const c of cells.values()) {
    const parts = []; const cb = new THREE.Box3();
    for (const [f, l] of c.parts) {
      if (l.p.length < 9) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(l.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(l.uv, 2));
      g.computeBoundingBox(); cb.union(g.boundingBox); parts.push({ m: f.m2, g });
    }
    if (!parts.length) continue;
    const ctr = cb.getCenter(new THREE.Vector3());
    for (const pt of parts) pt.g.translate(-ctr.x, -ctr.y, -ctr.z); // chunk pivot at its centre (for tumbling)
    chunks.push({ ix: c.ix, iy: c.iy, iz: c.iz, ctr, box: cb, parts });
  }
  // structure: the chunk under each one (nearest existing in the column) and the side neighbours
  for (const c of chunks) {
    c.below = chunks.filter(k => k.ix === c.ix && k.iz === c.iz && k.iy < c.iy).sort((a, b) => b.iy - a.iy)[0] || null;
    c.nb = chunks.filter(k => k.iy === c.iy && Math.abs(k.ix - c.ix) + Math.abs(k.iz - c.iz) === 1);
  }
  return { def, full, bb, chunks };
}
// Sutherland-Hodgman: keep the part of poly with sign * (p[ax] - v) >= 0
function clip(poly, ax, v, sign) {
  const out = [], L = poly.length;
  const lerp = (a, b, t) => ({ p: a.p.map((x, i) => x + (b.p[i] - x) * t), n: a.n.map((x, i) => x + (b.n[i] - x) * t), uv: a.uv.map((x, i) => x + (b.uv[i] - x) * t) });
  for (let i = 0; i < L; i++) {
    const a = poly[i], b = poly[(i + 1) % L], da = sign * (a.p[ax] - v), db = sign * (b.p[ax] - v);
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) out.push(lerp(a, b, da / (da - db)));
  }
  return out;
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
function tune(m, def, two = false) {
  const n = m.clone(); if (two) n.side = THREE.DoubleSide; n.roughness = def.steel ? 0.6 : 0.92; n.metalness = def.steel ? 0.35 : 0.0;
  n.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvBW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vBW; float bH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bH(i), bH(i + vec2(1, 0)), f.x), mix(bH(i + vec2(0, 1)), bH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float g = bN(vBW.xz * 0.35 + vBW.y * 0.1) * 0.6 + bN(vBW.xy * 1.7 + vBW.zy * 1.3) * 0.4; float streak = bN(vec2(vBW.x * 2.3 + vBW.z * 2.3, vBW.y * 0.25));
  diffuseColor.rgb *= 0.82 + 0.26 * g - 0.1 * smoothstep(0.55, 0.9, streak); }`);
  };
  n.customProgramCacheKey = () => 'bldgrime' + (def.steel ? 's' : 'c') + (two ? '2' : '');
  return n;
}

export class ModelBuildings {
  constructor(world, gltf) {
    this.w = world; this.T = {}; this.list = []; this.fall = []; this.pending = []; this.tops = []; this.mounds = [];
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
    o.byTc = new Map(o.chunks.map(c => [c.tc, c]));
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
    if (!chunk || !chunk.alive) chunk = this.nearest(o, pt);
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
    const at = pt && pt.clone ? pt.clone() : new THREE.Vector3(o.x, o.y + 4, o.z);
    this.w.audio.crumble(at, o.T.def.steel ? 'metal' : 'concrete');
    // towers / chimneys: a broken storey takes everything above it down, tipping over towards the break
    if (o.T.def.slender) { this.topple(o, dir); return; }
    // support, storey by storey from the ground: a chunk stands on the one below it, or hangs between >= 2
    // standing neighbours (beams / slabs carry it); everything else falls
    const lv = [...new Set(o.chunks.map(c => c.tc.iy))].sort((a, b) => a - b);
    for (const y of lv) {
      const row = o.chunks.filter(c => c.tc.iy === y);
      for (const c of row) c.sup = c.alive && (!c.tc.below || this.byTc(o, c.tc.below).sup);
      for (const c of row) if (c.alive && !c.sup) c.sup2 = c.tc.nb.filter(k => this.byTc(o, k).sup).length >= 2;
      for (const c of row) if (c.alive && !c.sup) { if (c.sup2) c.sup = true; else this.drop(o, c, dir, 0.25); }
    }
    const n0 = o.chunks.length, alive = o.chunks.filter(c => c.alive).length;
    const base = o.chunks.filter(c => !c.tc.below), baseGone = base.filter(c => !c.alive).length;
    if (alive < n0 * 0.45 || baseGone >= Math.ceil(base.length * 0.55)) this.collapse(o, dir);
  }
  byTc(o, tc) { return o.byTc.get(tc); }
  // one chunk breaks off: a short shove away from the hit, then it falls
  drop(o, c, dir, kick, vel) {
    if (!c.alive) return; c.alive = false; o.nAlive--;
    const wp = c.grp.getWorldPosition(new THREE.Vector3());
    this.w.group.attach(c.grp);
    const sz = c.box.getSize(new THREE.Vector3());
    const v = vel ? vel.clone() : new THREE.Vector3((dir.x || 0) * 2.5 * kick + (Math.random() - .5) * 1.2 * kick, Math.random() * kick, (dir.z || 0) * 2.5 * kick + (Math.random() - .5) * 1.2 * kick);
    this.fall.push({ g: c.grp, v, w: new THREE.Vector3((Math.random() - .5), (Math.random() - .5) * 0.3, (Math.random() - .5)).multiplyScalar(0.3 + kick * 0.9), sz, half: Math.min(sz.x, sz.y, sz.z) * 0.25, t: 0, o, landed: false });
    const fx = this.w.fx; fx.dust(wp, DUST, fx.n(6), Math.max(2.5, sz.x * 0.35), 2, 2);
  }
  // building gives way: storeys drop in quick succession onto each other (pancake), lots of dust, a heap of rubble
  collapse(o, dir) {
    if (!o.alive) return; o.alive = false;
    const ctr = new THREE.Vector3(o.x, o.y + o.h * 0.4, o.z), d = dir || new THREE.Vector3();
    for (const c of o.chunks) if (c.alive) this.pending.push({ t: c.tc.iy * 0.16 + Math.random() * 0.25, fn: () => this.drop(o, c, d, 0.12, new THREE.Vector3(d.x * 0.8 + (Math.random() - .5), -1, d.z * 0.8 + (Math.random() - .5))) });
    this.dustCloud(o, ctr);
    this.w.audio.crumble(ctr, 'concrete'); this.w.audio.explosion(ctr, 0.6);
    this.pending.push({ t: 0.5, fn: () => this.w.audio.crumble(ctr, 'concrete') });
    this.mound(o, Math.min(4.5, o.h * 0.24), 1);
    if (o.boom) { this.w.fx.explosion(ctr, 3, [0.2, 0.18, 0.16]); this.w.audio.explosion(ctr, 2); this.w.fx.fire(null, ctr.clone().setY(o.y + 1), 40, 4); this.w.explode(ctr, 14, 400); }
    if (this.w.onPropDestroyed) this.w.onPropDestroyed(o);
  }
  dustCloud(o, ctr) {
    const fx = this.w.fx, R = Math.max(o.hx, o.hz);
    for (let i = 0; i < 4; i++) this.pending.push({ t: i * 0.35, fn: () => { fx.dust(new THREE.Vector3(o.x + (Math.random() - .5) * o.hx, o.y + 1 + i * 0.5, o.z + (Math.random() - .5) * o.hz), DUST, fx.n(18), R * 0.8 + 3, 3 + i, R * 0.5 + 2); } });
  }
  // tower / chimney: everything from the lowest broken storey up turns as one body about the break, falls over
  topple(o, dir) {
    if (!o.alive) return;
    const dead = o.chunks.filter(c => !c.alive); if (!dead.length) return;
    const lvl = Math.min(...dead.map(c => c.tc.iy)), up = o.chunks.filter(c => c.alive && c.tc.iy >= lvl);
    o.alive = false;
    // tips towards the broken side (centre of the dead chunks at that storey), else away from the shot
    const dc = new THREE.Vector3(); let n = 0; for (const c of dead) if (c.tc.iy === lvl) { dc.add(c.box.getCenter(new THREE.Vector3())); n++; }
    dc.divideScalar(n); let tip = new THREE.Vector3(dc.x - o.x, 0, dc.z - o.z);
    if (tip.lengthSq() < 0.25) tip.set(dir.x || 1, 0, dir.z || 0); tip.normalize();
    const hingeY = o.y + Math.min(...o.chunks.filter(c => c.tc.iy === lvl).map(c => c.box.min.y - o.y)) + 0.1;
    const piv = new THREE.Group(); piv.position.set(o.x + tip.x * Math.min(o.hx, o.hz) * 0.8, hingeY, o.z + tip.z * Math.min(o.hx, o.hz) * 0.8); this.w.group.add(piv); piv.updateMatrixWorld(true);
    for (const c of up) { c.alive = false; o.nAlive--; piv.attach(c.grp); }
    const L = Math.max(3, o.y + o.h - hingeY);
    this.tops.push({ o, piv, list: up, axis: new THREE.Vector3(tip.z, 0, -tip.x), ang: 0.06, w: 0.3, L, tip, t: 0 });
    for (const c of o.chunks) if (c.alive) this.drop(o, c, dir, 0.3); // what is left of the broken storey
    this.w.audio.crumble(piv.position.clone(), 'metal');
    this.mound(o, Math.min(2, o.h * 0.08), 0.6);
    if (this.w.onPropDestroyed) this.w.onPropDestroyed(o);
  }
  // rubble heap on the footprint (grows while the building comes down); tanks drive over it (see heightAt)
  mound(o, H, k) {
    const geo = new THREE.PlaneGeometry(2, 2, 14, 14); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, col = [], c = new THREE.Color(), base = o.T.def.steel ? [0.42, 0.42, 0.41] : [0.55, 0.53, 0.5];
    const hx = o.hx * 1.15 * k + 1.5, hz = o.hz * 1.15 * k + 1.5;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.pow(Math.pow(Math.abs(x), 3) + Math.pow(Math.abs(z), 3), 1 / 3);
      const h = Math.max(0, 1 - r * r) * (0.55 + 0.9 * Math.random()) - (r > 0.97 ? 0.25 : 0);
      p.setXYZ(i, x * hx, h * H, z * hz);
      const s = 0.8 + Math.random() * 0.35; c.setRGB(base[0] * s, base[1] * s * 0.98, base[2] * s * 0.95); col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, this.moundMat || (this.moundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })));
    m.position.set(o.x, o.y - 0.15, o.z); m.scale.y = 0.01; m.receiveShadow = true; m.castShadow = true; this.w.group.add(m);
    const md = { m, x: o.x, z: o.z, y: o.y, hx, hz, H, g: 0 }; this.mounds.push(md); o.mound = md;
  }
  // height of the rubble heaps above the terrain at x, z (smooth version of the heap's shape)
  heightAt(x, z) {
    let h = 0;
    for (const md of this.mounds) {
      const ax = Math.abs(x - md.x) / md.hx, az = Math.abs(z - md.z) / md.hz; if (ax >= 1 || az >= 1) continue;
      const r = Math.pow(ax * ax * ax + az * az * az, 1 / 3); h = Math.max(h, md.y - 0.15 + Math.max(0, 1 - r * r) * md.H * 0.85 * md.g);
    }
    return h;
  }
  // a fallen chunk hits the ground: it breaks up (pieces + dust) and settles half buried in its own rubble
  land(f) {
    f.landed = true; f.crush = 0;
    const p = f.g.position, sz = f.sz, steel = f.o.T.def.steel, fx = this.w.fx;
    const vol = sz.x * sz.y * sz.z, n = Math.round(THREE.MathUtils.clamp(vol / 25, 2, 7) * (this.w.gfx.bdebris ?? 2) / 2);
    for (let i = 0; i < n; i++) {
      const s = 0.35 + Math.random() * 0.9;
      this.w.spawnDebris(p.x + (Math.random() - .5) * sz.x * 0.7, p.y + 0.5, p.z + (Math.random() - .5) * sz.z * 0.7, (Math.random() - .5) * 5, 1 + Math.random() * 3, (Math.random() - .5) * 5,
        s, s * (0.4 + Math.random() * 0.5), s * (0.6 + Math.random() * 0.6), steel ? 0x55585a : (Math.random() < 0.5 ? 0x7a776f : 0x6a665e), 0, true, s > 0.9);
    }
    fx.dust(p.clone(), DUST, fx.n(8), Math.max(2.5, Math.max(sz.x, sz.z) * 0.5), 2.5, 2.5);
    if (Math.random() < 0.5) this.w.audio.crumble(p.clone(), steel ? 'metal' : 'concrete');
  }
  update(dt) {
    const T = this.w.T;
    for (let i = this.pending.length - 1; i >= 0; i--) { const e = this.pending[i]; e.t -= dt; if (e.t <= 0) { this.pending.splice(i, 1); e.fn(); } }
    for (const md of this.mounds) if (md.g < 1) { md.g = Math.min(1, md.g + dt / 2.5); md.m.scale.y = 0.01 + md.g; }
    // toppling towers: pendulum about the hinge, until the top hits the ground
    for (let i = this.tops.length - 1; i >= 0; i--) {
      const tp = this.tops[i]; tp.t += dt;
      tp.w += 1.5 * G / tp.L * (Math.sin(tp.ang) + 0.05) * dt; tp.ang += tp.w * dt; // + 0.05: the broken side giving way
      tp.piv.quaternion.setFromAxisAngle(tp.axis, tp.ang); tp.piv.updateMatrixWorld(true);
      const top = new THREE.Vector3(0, tp.L, 0).applyQuaternion(tp.piv.quaternion).add(tp.piv.position);
      if (top.y > T.heightAt(top.x, top.z) + 1 && tp.ang < 1.6 && tp.t < 8) continue;
      // impact: pieces carry on with the speed they had (w x r), break up on the ground
      this.tops.splice(i, 1);
      for (const c of tp.list) {
        const wp = c.grp.getWorldPosition(new THREE.Vector3()), r = wp.clone().sub(tp.piv.position);
        const v = new THREE.Vector3().crossVectors(tp.axis, r).multiplyScalar(tp.w * 0.35); v.y = Math.min(v.y, -2);
        this.w.group.attach(c.grp);
        const sz = c.box.getSize(new THREE.Vector3());
        this.fall.push({ g: c.grp, v, w: new THREE.Vector3((Math.random() - .5), 0, (Math.random() - .5)).multiplyScalar(0.8), sz, half: Math.min(sz.x, sz.y, sz.z) * 0.25, t: 0, o: tp.o, landed: false });
      }
      this.w.group.remove(tp.piv);
      const fx = this.w.fx, mid = tp.piv.position.clone().addScaledVector(tp.tip, tp.L * 0.6);
      fx.dust(mid, DUST, fx.n(30), tp.L * 0.4, 5, tp.L * 0.25); this.w.audio.explosion(mid, 0.7); this.w.audio.crumble(mid, 'metal');
      if (tp.o.key === 'water-tower' && fx.splash) fx.splash(top.clone().setY(T.heightAt(top.x, top.z) + 0.5), 10, 2.5); // its water spills out
    }
    for (let i = this.fall.length - 1; i >= 0; i--) {
      const f = this.fall[i]; f.t += dt;
      if (f.landed) { // crushed into the heap: settle lower and a bit smaller, then stop
        f.crush += dt / 1.2; const k = Math.min(1, f.crush);
        f.g.scale.setScalar(1 - 0.3 * k); f.g.position.y -= f.half * 1.2 * dt / 1.2;
        if (f.crush >= 1) this.fall.splice(i, 1);
        continue;
      }
      f.v.y -= G * dt; f.g.position.addScaledVector(f.v, dt);
      f.g.rotation.x += f.w.x * dt; f.g.rotation.y += f.w.y * dt; f.g.rotation.z += f.w.z * dt;
      const gy = Math.max(T.heightAt(f.g.position.x, f.g.position.z), this.heightAt(f.g.position.x, f.g.position.z)) + f.half;
      if (f.g.position.y <= gy || f.t > 8) { f.g.position.y = Math.max(f.g.position.y, gy); this.land(f); }
    }
  }
  cull(vc) { for (const o of this.list) vc.object(o.g); }
}
