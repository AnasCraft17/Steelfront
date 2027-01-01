// A tank's road wheels and side panels in one draw per material instead of one per part (18 + 18 on the MBT). The merged
// geometry is built once per model and shared by its tanks; every vertex knows which part it belongs to, and a small
// uniform array places the parts on the GPU (travel, trailing arm, spin, steering). The parts' own meshes stay in the
// tank, on a layer no camera draws, for hit rays, decals and tearing off: free(part) hands one back to be drawn by itself.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { drawOnly } from './lod.js';
import { simpleWheel } from './wheelsimple.js';

export const WALK = { on: false }; // the places are being worked out for the picture (main.js): parts drawn by their batch need none then, only when something looks for them
const MAX = 48, OFF = 7; // parts per tank; the layer of the parts drawn by their batch
const PARS = `attribute vec4 aWh; attribute float aPi; uniform vec4 uPp[${MAX}];
vec2 ptRot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }\n`; // (y, z) about x by a
const NRM = `#include <beginnormal_vertex>
{ vec4 q = uPp[int(aPi + 0.5)]; if (aWh.z > 0.0 && q.w < 5.0) { objectNormal.yz = ptRot(objectNormal.yz, q.z); if (q.w != 0.0) objectNormal.zx = ptRot(objectNormal.zx, q.w); } }`;
const POS = `
{ vec4 q = uPp[int(aPi + 0.5)]; if (q.w > 5.0) transformed = vec3(0.0); else if (aWh.z > 0.0) { vec3 c = vec3(aWh.w, aWh.xy), r = transformed - c;
  r.yz = ptRot(r.yz, q.z); if (q.w != 0.0) r.zx = ptRot(r.zx, q.w); transformed = c + r; transformed.yz += q.xy; } }`;

// the merged geometry of a model's parts, per material: [{ geo, mat, mi, shadow }]
function build(model, keys, plain) { return group(model, keys, plain).map((e, i) => ({ geo: drawOnly(() => mergeGeometries(group(model, keys, plain)[i].gs)), mat: e.mat, mi: e.mi, shadow: e.shadow })); }
function group(model, keys, plain) {
  const by = new Map();
  keys.forEach((key, pi) => {
    const P = model.parts[key], wh = key.startsWith('wheel') && P.pivot ? [P.pivot.y, P.pivot.z, P.rad || 0.4, P.pivot.x] : [0, 0, 0, 0];
    for (const { geo, mat, mi, noShadow } of plain && key.startsWith('wheel') && simpleWheel(P, model.parts) || P.geos) {
      const names = Object.keys(geo.attributes).sort(), k = [mat.uuid, mi, !!noShadow, !!geo.index, ...names.map(n => { const a = geo.attributes[n]; return n + a.itemSize + a.normalized + a.array.constructor.name; })].join();
      let e = by.get(k); if (!e) by.set(k, e = { gs: [], mat, mi, shadow: !noShadow });
      const g = new THREE.BufferGeometry(), n = geo.attributes.position.count, w = new Float32Array(n * 4), id = new Float32Array(n).fill(pi); for (let i = 0; i < n; i++) w.set(wh, i * 4);
      for (const a of names) g.setAttribute(a, geo.attributes[a]); if (geo.index) g.setIndex(geo.index);
      g.setAttribute('aWh', new THREE.BufferAttribute(w, 4)); g.setAttribute('aPi', new THREE.BufferAttribute(id, 1)); e.gs.push(g);
    }
  });
  return [...by.values()];
}
const DEPTH = new WeakMap(); // uniform array -> its shadow material

export class PartBatch {
  // parts: [{ key, holder (the group that moves), wh (Tank.wheels entry) or null }]; paint(mat) adds the tank's own shader
  constructor(tank, model, parts, paint, parent = tank.body, plain = false) { // plain: the simple wheels (wheelsimple.js)
    this.t = tank; this.parts = parts; this.u = { value: Array.from({ length: MAX }, () => new THREE.Vector4()) }; this.meshes = [];
    const key = (plain ? 'plain,' : '') + parts.map(p => p.key).join(), C = model._batch || (model._batch = new Map()); let L = C.get(key); if (!L) C.set(key, L = build(model, parts.map(p => p.key), plain));
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); this.patch(depth, 'partDepth', false); DEPTH.set(this.u, depth);
    for (const { geo, mat, mi, shadow } of L) {
      const m = mat.clone(); paint(m); this.patch(m, 'tankcamoBatch', true);
      const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false; o.matrixAutoUpdate = false; o.customDepthMaterial = depth;
      o.userData.extra = o.userData.decal = o.userData.batch = true; this.meshes.push(o); parent.add(o);
      // its own part's meshes carry the colours in use (paint, burnt, hot): the batch is one more entry of the same kind
      const like = tank.mats.find(e => e.mi === mi && e.key === mat.uuid); if (like) { m.color.copy(like.m.color); if (m.emissive && like.m.emissive) { m.emissive.copy(like.m.emissive); m.emissiveIntensity = like.m.emissiveIntensity; } }
      tank.mats.push({ m, mi, base: mat.color.clone(), track: false, key: mat.uuid, em: like && like.em && like.em.clone() });
    }
    parts.forEach(p => { p.on = true; p.holder.matrixWorldAutoUpdate = false; p.holder.updateMatrixWorld = function (f) { if (!WALK.on) THREE.Object3D.prototype.updateMatrixWorld.call(this, f); }; p.holder.traverse(o => { if (o.isMesh) { o.layers.set(OFF); o.userData.free = () => this.free(p); } }); });
  }
  patch(m, key, look) {
    const f = look && m.onBeforeCompile, u = this.u;
    m.onBeforeCompile = (sh, r) => { if (f) f.call(m, sh, r); sh.uniforms.uPp = u;
      sh.vertexShader = PARS + (look ? 'flat varying vec4 vWh;\n' : '') + sh.vertexShader.replace('#include <beginnormal_vertex>', NRM).replace('#include <begin_vertex>', '#include <begin_vertex>' + (look ? '\nvWh = aWh;' : '') + POS);
      if (look) sh.fragmentShader = 'flat varying vec4 vWh;\n' + sh.fragmentShader.replace(/uniform vec4 uWheel, /, 'uniform vec4 ').replace(/\buWheel\b/g, 'vWh'); };
    m.customProgramCacheKey = () => key;
  }
  // where every part is now (after Tank.sync moved the wheels' own pivots)
  update() {
    const A = this.u.value;
    for (let i = 0; i < this.parts.length; i++) { const p = this.parts[i], q = A[i]; if (!p.on) { q.w = 9; continue; } if (!p.wh) continue;
      const o = p.wh.pivot, r = p.wh.rest; q.set(o.position.y - r.y, o.position.z - r.z, o.rotation.x % (Math.PI * 2), o.rotation.y); }
  }
  // the part is drawn by itself again (torn off, or marked by a hit)
  free(p) {
    if (!p || !p.on) return; p.on = false; this.u.value[this.parts.indexOf(p)].w = 9; p.holder.matrixWorldAutoUpdate = true; delete p.holder.updateMatrixWorld;
    p.holder.traverse(o => { if (o.isMesh) { o.layers.disable(OFF); o.layers.enable(0); delete o.userData.free; } });
  }
  dispose() { for (const o of this.meshes) o.material.dispose(); const d = DEPTH.get(this.u); if (d) d.dispose(); }
}
PartBatch.MAX = MAX; PartBatch.LAYER = OFF;
