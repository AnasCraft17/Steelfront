// Parked cars, trucks and jeeps: every intact copy of a model is drawn together, one instanced draw per material, instead
// of ~10 draws for each vehicle. A vehicle that is hit goes back to its own meshes, which burn and bend as before.
import * as THREE from 'three';
import { drawGeo } from './lod.js';
const NEAR = 140; // beyond this the vehicles are drawn without details that are smaller than a pixel, and throw no shadow (the shadow map ends before that)

const stands = o => o.alive ? !o.wreck : !!(o.wreck && o.rust); // whole, or burnt out long ago: it does not move
export class Fleet {
  constructor(parent, cars) {
    this.parent = parent; this.cars = []; this.sets = []; this.far = new Set();
    const by = new Map();
    for (const o of cars) {
      if (o.kind !== 'car' || !stands(o) || !o.g) continue; o.g.updateMatrixWorld(true); const ms = [];
      o.g.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.material.isMeshStandardMaterial && !m.material.transparent && m.visible) ms.push(m); });
      for (const m of ms) { const q = m.material, k = [m.geometry.uuid, q.map ? q.map.uuid : 0, q.roughness, q.metalness, q.side, m.castShadow, m.receiveShadow].join(); let l = by.get(k); if (!l) by.set(k, l = []); l.push({ o, m }); }
    }
    const used = new Map();
    for (const l of by.values()) {
      if (l.length < 2) continue;
      const m = l[0].m, mat = m.material.clone(); mat.color.setRGB(1, 1, 1); // the vehicle's own shade comes with the instance
      const e = m.matrixWorld.elements, L = drawGeo(m.geometry, 1 / Math.hypot(e[0], e[1], e[2])); let G = [m.geometry, m.geometry];
      if (L) G = [L.g, (() => { const q = new THREE.BufferGeometry(); for (const k in L.g.attributes) q.setAttribute(k, L.g.attributes[k]); q.setIndex(L.g.index); q.boundingSphere = L.g.boundingSphere; q.setDrawRange(...L.r[3]); return q; })()], L.g.setDrawRange(...L.r[0]);
      const ims = G.map((geo, far) => { const im = new THREE.InstancedMesh(geo, mat, l.length); im.castShadow = m.castShadow && !far; im.receiveShadow = m.receiveShadow; im.frustumCulled = false; im.count = 0; im.name = 'fleet'; im.matrixAutoUpdate = im.matrixWorldAutoUpdate = false; im.setColorAt(0, m.material.color); parent.add(im); return im; });
      this.sets.push({ ims, l });
      for (const { o, m } of l) { m.visible = false; let a = used.get(o); if (!a) used.set(o, a = []); a.push(m); }
    }
    for (const [o, ms] of used) { o.g.matrixWorldAutoUpdate = false; this.cars.push({ o, ms }); }
    this.sig = '';
  }
  // after the culling set each vehicle's visibility: the intact ones on screen
  update(cam, zoom = 1) {
    let sig = '';
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i];
      if (!stands(c.o)) { this.free(c); this.cars.splice(i, 1); sig += '-'; continue; } // hit: by itself from now on
      
      if (cam) { const p = c.o.g.position, d = Math.hypot(p.x - cam.x, p.z - cam.z), z = d * zoom; if (z > NEAR && d > NEAR) this.far.add(c.o); else if (z < NEAR - 8 || d < NEAR - 8) this.far.delete(c.o); }
      sig += c.o.g.visible ? (this.far.has(c.o) ? '2' : '1') : '0'; }
    if (sig === this.sig) return; this.sig = sig;
    for (const { ims, l } of this.sets) for (let f = 0; f < 2; f++) { let n = 0; const im = ims[f];
      for (const { o, m } of l) if (stands(o) && o.g.visible && this.far.has(o) === !!f) { im.setMatrixAt(n, m.matrixWorld); im.setColorAt(n++, m.material.color); }
      im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
  }
  free(c) { c.o.g.matrixWorldAutoUpdate = true; for (const m of c.ms) m.visible = true; }
  dispose() { for (const c of this.cars) this.free(c); for (const { ims } of this.sets) { for (const im of ims) { this.parent.remove(im); im.dispose(); } ims[0].material.dispose(); } }
}
