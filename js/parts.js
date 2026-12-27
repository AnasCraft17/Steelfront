// Loose tank parts (snapped tracks, blown-off side skirts): simple rigid bodies that fall,
// bounce once or twice and then stay on the ground. The oldest are removed past MAX.
import * as THREE from 'three';

const MAX = 48;
const dbl = new WeakMap(); // single-sided tank material -> double-sided copy (loose parts are seen from behind)
const G = 9.81;

export class LooseParts {
  constructor(game) { this.game = game; this.list = []; }
  // obj: an Object3D currently inside a tank. It keeps its world transform and becomes a free body.
  detach(obj, o = {}) {
    const g = this.game, wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
    obj.updateWorldMatrix(true, true); obj.matrixWorld.decompose(wp, wq, ws);
    // pivot at the part's own centre so it spins around itself, not around the tank origin
    // (snapped tracks keep the tank origin: it sits at ground level under the track run)
    let local = new THREE.Vector3();
    if (!o.flatten) { const c = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()); local = obj.worldToLocal(c.clone()); wp.copy(c); }
    obj.parent && obj.parent.remove(obj);
    const pivot = new THREE.Group(); pivot.position.copy(wp); pivot.quaternion.copy(wq); pivot.scale.copy(ws);
    pivot.add(obj); obj.position.copy(local).negate(); obj.quaternion.identity(); obj.scale.set(1, 1, 1);
    pivot.traverse(m => { if (m.isMesh && m.material.side !== THREE.DoubleSide) { let d = dbl.get(m.material); if (!d) { d = m.material.clone(); d.side = THREE.DoubleSide; dbl.set(m.material, d); } m.material = d; } });
    g.scene.add(pivot);
    const p = { obj: pivot, v: (o.v || new THREE.Vector3()).clone(), w: (o.w || new THREE.Vector3()).clone(), rest: false, t: 0,
      flatten: o.flatten || 0, side: o.side || 0, sy: ws.y, sx: ws.x, base: wp.y, out: o.out || 1, small: !!o.small };
    if (p.flatten) { // a snapped track: no throw, it just collapses where it lies and slips a little sideways
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(wq); p.slide = right.multiplyScalar(p.side);
    }
    this.list.push(p);
    while (this.list.length > MAX) { const q = this.list.shift(); g.scene.remove(q.obj); }
    return p;
  }
  // a body with its own animation (e.g. an unrolling track): strip.obj is in world space, strip.update(dt) -> finished
  addCustom(strip) {
    this.game.scene.add(strip.obj);
    const p = { obj: strip.obj, custom: strip, rest: false, t: 0 };
    this.list.push(p);
    while (this.list.length > MAX) { const q = this.list.shift(); this.game.scene.remove(q.obj); if (q.custom && q.custom.dispose) q.custom.dispose(); }
    return p;
  }
  // take a loose part away (e.g. a snapped track once a new one has been fitted)
  remove(p) {
    if (!p) return; const i = this.list.indexOf(p); if (i >= 0) this.list.splice(i, 1);
    if (p.obj.parent) p.obj.parent.remove(p.obj); if (p.custom && p.custom.dispose) p.custom.dispose();
  }
  update(dt) {
    const W = this.game.world;
    for (const p of this.list) {
      if (p.rest) continue;
      p.t += dt; const o = p.obj;
      if (p.custom) { if (p.custom.update(dt)) p.rest = true; continue; }
      if (p.flatten) {
        const k = Math.min(1, p.t / 0.45), e = k * k;
        o.scale.y = p.sy * (1 - (1 - p.flatten) * e);
        if (p.slide) o.position.addScaledVector(p.slide, dt / 0.45);
        // keep the bottom of the run on the ground
        const gy = W.groundAt(o.position.x, o.position.z, p.base + 2);
        o.position.y += (gy - o.position.y) * Math.min(1, dt * 8);
        if (k >= 1) { p.rest = true; o.position.y = gy + 0.02; }
        continue;
      }
      p.v.y -= G * dt; o.position.addScaledVector(p.v, dt);
      const wl = p.w.length(); if (wl > 1e-4) o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(p.w.clone().divideScalar(wl), wl * dt));
      const gy = W.groundAt(o.position.x, o.position.z, o.position.y + 1) + (p.small ? 0.08 : 0.18); // panel centre above the ground when lying flat
      if (o.position.y < gy) {
        o.position.y = gy;
        if (p.v.y < -2.5) { p.v.multiplyScalar(0.35); p.v.y = -p.v.y * 0.3; p.w.multiplyScalar(0.4); this.game.audio.clank && this.game.audio.clank(o.position, 0.6); }
        else { // settle flat-ish on the ground
          p.v.set(0, 0, 0); p.w.set(0, 0, 0); p.rest = true;
          // lie on its broad face with the painted outer side up (the model's skirt faces are single-sided)
          const side = new THREE.Vector3(p.out, 0, 0).applyQuaternion(o.quaternion);
          const target = new THREE.Quaternion().setFromUnitVectors(side, new THREE.Vector3(0, 1, 0)).multiply(o.quaternion);
          o.quaternion.copy(target);
        }
      }
      if (p.t > 12) p.rest = true;
    }
  }
  clear() { for (const p of this.list) { this.game.scene.remove(p.obj); if (p.custom && p.custom.dispose) p.custom.dispose(); } this.list = []; }
}
