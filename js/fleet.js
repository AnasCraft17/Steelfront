// Parked cars, trucks and jeeps: every intact copy of a model is drawn together, one instanced draw per material, instead
// of ~10 draws for each vehicle. A vehicle that is hit goes back to its own meshes, which burn and bend as before.
import * as THREE from 'three';

export class Fleet {
  constructor(parent, cars) {
    this.parent = parent; this.cars = []; this.sets = [];
    const by = new Map();
    for (const o of cars) {
      if (o.kind !== 'car' || !o.alive || o.wreck || !o.g) continue; o.g.updateMatrixWorld(true); const ms = [];
      o.g.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.material.isMeshStandardMaterial && !m.material.transparent) ms.push(m); });
      for (const m of ms) { const q = m.material, k = [m.geometry.uuid, q.map ? q.map.uuid : 0, q.roughness, q.metalness, q.side, m.castShadow, m.receiveShadow].join(); let l = by.get(k); if (!l) by.set(k, l = []); l.push({ o, m }); }
    }
    const used = new Map();
    for (const l of by.values()) {
      if (l.length < 2) continue;
      const m = l[0].m, mat = m.material.clone(); mat.color.setRGB(1, 1, 1); // the vehicle's own shade comes with the instance
      const im = new THREE.InstancedMesh(m.geometry, mat, l.length); im.castShadow = m.castShadow; im.receiveShadow = m.receiveShadow; im.frustumCulled = false; im.count = 0; im.name = 'fleet';
      im.setColorAt(0, m.material.color); parent.add(im); this.sets.push({ im, l });
      for (const { o, m } of l) { m.visible = false; let a = used.get(o); if (!a) used.set(o, a = []); a.push(m); }
    }
    for (const [o, ms] of used) { o.g.matrixWorldAutoUpdate = false; this.cars.push({ o, ms }); }
    this.sig = '';
  }
  // after the culling set each vehicle's visibility: the intact ones on screen
  update() {
    let sig = '';
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i];
      if (!c.o.alive) { this.free(c); this.cars.splice(i, 1); sig += '-'; continue; } // hit: by itself from now on
      sig += c.o.g.visible ? '1' : '0'; }
    if (sig === this.sig) return; this.sig = sig;
    for (const { im, l } of this.sets) { let n = 0;
      for (const { o, m } of l) if (o.alive && o.g.visible) { im.setMatrixAt(n, m.matrixWorld); im.setColorAt(n++, m.material.color); }
      im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
  }
  free(c) { c.o.g.matrixWorldAutoUpdate = true; for (const m of c.ms) m.visible = true; }
  dispose() { for (const c of this.cars) this.free(c); for (const { im } of this.sets) { this.parent.remove(im); im.material.dispose(); im.dispose(); } }
}
