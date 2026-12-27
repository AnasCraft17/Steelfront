// View culling shared by every system: an object is drawn (and rendered into the shadow map) only while
// it, or the shadow it throws, can reach the camera's view frustum. Hidden objects stay in the scene and
// keep simulating; they simply skip both render passes and pop back the frame they come into view.
import * as THREE from 'three';

const MAXOCC = 12, SLACK = 0.6; // buildings used as screens at once; metres an object must be inside a screen's cover
// the 12 edges of a box as pairs of its faces (0 -x, 1 +x, 2 -y, 3 +y, 4 -z, 5 +z)
const EDGES = [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [2, 5], [3, 4], [3, 5]];
const MARGIN = 2; // metres of slack so edges never flicker

export class ViewCull {
  constructor() {
    this.fr = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.s = new THREE.Sphere(); this.b = new THREE.Box3();
    this.sh = new THREE.Vector3(); this.k = 0; this.cam = new THREE.Vector3(); this.on = true; this.hidden = 0; this.tested = 0;
    this.screens = []; this.covers = 0;
  }
  // lightDir points from the scene towards the sun; shadows = whether the sun casts shadows this frame
  update(cam, lightDir, shadows) {
    cam.updateMatrixWorld(); this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.m);
    this.cam.copy(cam.position);
    // a shadow is thrown away from the sun: horizontal length per metre of object height
    this.k = 0;
    if (shadows && lightDir && lightDir.y > 0.05) { this.sh.set(-lightDir.x, 0, -lightDir.z); const l = this.sh.length(); if (l > 1e-3) { this.sh.divideScalar(l); this.k = Math.min(4, l / lightDir.y); } }
    this.hidden = 0; this.tested = 0; this.screens.length = 0; this.covers = 0;
  }
  // Buildings as screens: what is completely behind one of them is not drawn. boxes: [x0, z0, x1, z1, y0, y1] closed boxes
  // inside the walls. Each becomes the planes that bound the space it hides from the camera: behind its faces that look at
  // the camera and inside the planes through the camera and its outline. Never hides anything that could be seen.
  screen(boxes) {
    const c = this.cam, L = []; this.screens.length = 0; if (!this.on) return;
    for (const b of boxes) {
      const dx = Math.max(b[0] - c.x, 0, c.x - b[2]), dz = Math.max(b[1] - c.z, 0, c.z - b[3]), dy = Math.max(0, c.y - b[5]), d = Math.hypot(dx, dy, dz);
      if (d < 0.5 || d > 450) continue; const k = Math.max(b[2] - b[0], b[3] - b[1]) * (b[5] - b[4]) / (d * d); if (k < 0.004) continue;
      this.b.min.set(b[0], b[4], b[1]); this.b.max.set(b[2], b[5], b[3]); if (this.fr.intersectsBox(this.b)) L.push([k, b]);
    }
    L.sort((p, q) => q[0] - p[0]);
    for (let i = 0; i < L.length && i < MAXOCC; i++) {
      const b = L[i][1], lo = [b[0], b[4] - 40, b[1]], hi = [b[2], b[5], b[3]], C = [c.x, c.y, c.z], P = []; // (below the walls is earth)
      const front = [C[0] < lo[0], C[0] > hi[0], C[1] < lo[1], C[1] > hi[1], C[2] < lo[2], C[2] > hi[2]];
      for (let f = 0; f < 6; f++) if (front[f]) { const a = f >> 1, n = [0, 0, 0], s = f & 1 ? 1 : -1; n[a] = s; P.push(n[0], n[1], n[2], -s * (f & 1 ? hi[a] : lo[a])); }
      for (const [f, g] of EDGES) if (front[f] !== front[g]) {
        const a = f >> 1, e = g >> 1, r = 3 - a - e, p = [0, 0, 0]; p[a] = (f & 1 ? hi[a] : lo[a]) - C[a]; p[e] = (g & 1 ? hi[e] : lo[e]) - C[e]; // plane through the camera, containing axis r and p
        const n = [0, 0, 0]; n[a] = p[e]; n[e] = -p[a]; const l = Math.hypot(n[a], n[e]); if (l < 1e-6) { P.length = 0; break; } let w = 0, m = 0; for (let j = 0; j < 3; j++) { n[j] /= l; w -= n[j] * C[j]; m += n[j] * (lo[j] + hi[j]) / 2; }
        const s = m + w > 0 ? -1 : 1; P.push(n[0] * s, n[1] * s, n[2] * s, w * s); // the box is on the negative side
      }
      if (P.length) this.screens.push(P);
    }
  }
  // a sphere and the shadow it throws (h: height that casts it), both behind the same building
  covered(x, y, z, r, h = 0) {
    r += SLACK; const L = this.k > 0 ? Math.min(80, h * this.k) + 1 : 0, sx = this.sh.x * L, sz = this.sh.z * L, sy = L ? h * 0.5 : 0;
    next: for (const P of this.screens) {
      for (let i = 0; i < P.length; i += 4) { const d = P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3]; if (d > -r) continue next; if (L && d + P[i] * sx - P[i + 1] * sy + P[i + 2] * sz > -r) continue next; }
      this.covers++; return true;
    }
    return false;
  }
  // is it on the screen itself, not only its shadow?
  seen(c, r) { const s = this.s; s.center.copy(c); s.radius = r + MARGIN; return this.fr.intersectsSphere(s) && !(this.screens.length && this.covered(c.x, c.y, c.z, r)); }
  // c: centre, r: radius, h: height above the ground that can cast a shadow (defaults to the diameter)
  sphere(c, r, h = r * 2) {
    if (!this.on) return true;
    this.tested++; if (this.screens.length && this.covered(c.x, c.y, c.z, r, h)) { this.hidden++; return false; }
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
