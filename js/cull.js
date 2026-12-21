// View culling shared by every system: an object is drawn (and rendered into the shadow map) only while
// it, or the shadow it throws, can reach the camera's view frustum. Hidden objects stay in the scene and
// keep simulating; they simply skip both render passes and pop back the frame they come into view.
import * as THREE from 'three';

const MARGIN = 2; // metres of slack so edges never flicker

export class ViewCull {
  constructor() {
    this.fr = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.s = new THREE.Sphere(); this.b = new THREE.Box3();
    this.sh = new THREE.Vector3(); this.k = 0; this.cam = new THREE.Vector3(); this.on = true; this.hidden = 0; this.tested = 0;
  }
  // lightDir points from the scene towards the sun; shadows = whether the sun casts shadows this frame
  update(cam, lightDir, shadows) {
    cam.updateMatrixWorld(); this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.m);
    this.cam.copy(cam.position);
    // a shadow is thrown away from the sun: horizontal length per metre of object height
    this.k = 0;
    if (shadows && lightDir && lightDir.y > 0.05) { this.sh.set(-lightDir.x, 0, -lightDir.z); const l = this.sh.length(); if (l > 1e-3) { this.sh.divideScalar(l); this.k = Math.min(4, l / lightDir.y); } }
    this.hidden = 0; this.tested = 0;
  }
  // c: centre, r: radius, h: height above the ground that can cast a shadow (defaults to the diameter)
  sphere(c, r, h = r * 2) {
    if (!this.on) return true;
    this.tested++;
    const s = this.s; s.center.copy(c); s.radius = r + MARGIN;
    if (this.fr.intersectsSphere(s)) return true;
    if (this.k > 0) { const L = Math.min(80, h * this.k); s.center.addScaledVector(this.sh, L * 0.5); s.radius = r + L * 0.5 + MARGIN; if (this.fr.intersectsSphere(s)) return true; }
    this.hidden++; return false;
  }
  box(x0, y0, z0, x1, y1, z1) { if (!this.on) return true; this.b.min.set(x0, y0, z0); this.b.max.set(x1, y1, z1); return this.fr.intersectsBox(this.b); }
  // Object3D helper: toggles .visible, radius cached on the object (computed from its bounds once)
  object(o, r) {
    if (r == null) { r = o.userData.cullR; if (r == null) { const bb = new THREE.Box3().setFromObject(o); const sz = bb.getSize(new THREE.Vector3()); r = o.userData.cullR = Math.max(0.5, sz.length() * 0.5); } }
    const v = this.sphere(o.position, r); o.visible = v; return v;
  }
}
