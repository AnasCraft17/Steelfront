// Contact shadows: a soft dark ellipse under every tank and vehicle, multiplied onto the ground. Two instanced
// draws in all (parked vehicles, tanks). With shadow maps off (the low-end presets) they are what keeps the
// vehicles from floating; with shadow maps on they are fainter and act as ambient occlusion under the hull.
import * as THREE from 'three';
import { chassisWorld } from './emplace.js';

function blobTexture() {
  const s = 64, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  const im = g.createImageData(s, s), d = im.data;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    // rounded-rectangle falloff (a hull is boxy, not round), soft edge
    const u = Math.abs((x + 0.5) / s * 2 - 1), v = Math.abs((y + 0.5) / s * 2 - 1);
    const r = Math.pow(Math.pow(u, 4) + Math.pow(v, 4), 0.25), a = 1 - THREE.MathUtils.smoothstep(r, 0.45, 1.0);
    const l = Math.round(255 * a), o = (y * s + x) * 4; d[o] = d[o + 1] = d[o + 2] = l; d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _qy = new THREE.Quaternion(), _c = new THREE.Color();

export class ContactShadows {
  constructor(scene, terrain) {
    this.T = terrain; this.strength = 0.6;
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    // multiply blending: the ground colour is scaled by the texture (white = unchanged), so fog and lighting stay right
    this.mat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: false,
      depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    // the texture holds darkness (white = darkest) times the per-instance strength; output 1 - that for the multiply
    this.mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n\tgl_FragColor.rgb = vec3(1.0) - gl_FragColor.rgb;'); };
    this.tanks = new THREE.InstancedMesh(geo, this.mat, 48); this.tanks.count = 0; this.tanks.frustumCulled = false; this.tanks.renderOrder = 1;
    this.tanks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tanks.setColorAt(0, _c.setRGB(1, 1, 1));
    scene.add(this.tanks);
    this.cars = null; this.scene = scene; this.geo = geo;
  }
  // blob strength 0..1 as a per-instance colour (scales the darkness)
  tint(k) { return _c.setRGB(k, k, k); }
  place(mesh, i, x, z, yaw, L, W, k) {
    const y = this.T.heightAt(x, z) + 0.06; this.T.normalAt(x, z, _n);
    _qy.setFromAxisAngle(_up, yaw); _q.setFromUnitVectors(_up, _n).multiply(_qy);
    _m.compose(_p.set(x, y, z), _q, _s.set(W, 1, L)); mesh.setMatrixAt(i, _m); mesh.setColorAt(i, this.tint(k));
  }
  // parked / civilian vehicles: placed once (they only move when a tank shoves or crushes them)
  setVehicles(list) {
    if (this.cars) { this.scene.remove(this.cars); this.cars.dispose(); }
    const n = list.length; if (!n) return;
    this.cars = new THREE.InstancedMesh(this.geo, this.mat, n); this.cars.frustumCulled = false; this.cars.renderOrder = 1;
    this.vehicles = list; this.refreshVehicles(); this.scene.add(this.cars);
  }
  refreshVehicles() {
    const k = this.strength; let i = 0;
    for (const o of this.vehicles) {
      const along = o.hz >= o.hx, L = 2 * Math.max(o.hx, o.hz) + 0.9, W = 2 * Math.min(o.hx, o.hz) + 0.8;
      const yaw = o.g ? o.g.rotation.y : o.rot || 0;
      this.place(this.cars, i++, o.g ? o.g.position.x : o.x, o.g ? o.g.position.z : o.z, yaw + (along ? 0 : 0), along ? L : W, along ? W : L, o.alive === false ? k * 0.6 : k * 0.85);
    }
    this.cars.count = i; this.cars.instanceMatrix.needsUpdate = true; if (this.cars.instanceColor) this.cars.instanceColor.needsUpdate = true;
  }
  setStrength(shadowMaps) { this.strength = shadowMaps ? 0.35 : 0.75; if (this.cars) this.refreshVehicles(); }
  // hull footprint in the tank's own frame, measured once from its meshes
  dims(t) {
    if (t._blob) return t._blob;
    const root = t.root || t.body; root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), bb = new THREE.Box3(), tmp = new THREE.Box3();
    (t.body || root).traverse(m => { if (!m.isMesh || !m.geometry) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); tmp.copy(m.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(inv, m.matrixWorld)); bb.union(tmp); });
    const sz = bb.getSize(new THREE.Vector3());
    const ok = sz.x > 1 && sz.z > 1 && sz.x < 20 && sz.z < 20;
    return (t._blob = ok ? { L: sz.z + 1.2, W: sz.x + 0.9, cz: (bb.min.z + bb.max.z) / 2 } : { L: 9, W: 4.6, cz: 0 });
  }
  update(tanks) {
    let i = 0; const mesh = this.tanks, k = this.strength;
    for (const t of tanks) {
      if (i >= 48 || !t.root || !t.root.visible) continue;
      if (t.sp && (t.deploy > 0.09 || Math.abs(t.sp.bend) > 0.04) && i < 46) { for (const c of t.sp.ch) { const q = chassisWorld(t, c); this.place(mesh, i++, q.x, q.z, q.yaw, 8, 4.4, k); } this.place(mesh, i++, t.pos.x, t.pos.z, t.yaw, 6.5, 3.6, k); continue; }
      const d = this.dims(t), yaw = t.yaw || 0, cx = t.pos.x + Math.sin(yaw) * d.cz, cz = t.pos.z + Math.cos(yaw) * d.cz;
      // a lifted hull (jump, recoil rear-up) casts a softer, fainter shadow
      const lift = Math.max(0, (t.y || 0) - this.T.heightAt(t.pos.x, t.pos.z)), f = Math.max(0, 1 - lift / 3);
      this.place(mesh, i++, cx, cz, yaw, d.L * (1 + (1 - f) * 0.3), d.W * (1 + (1 - f) * 0.3), k * (t.alive ? 1 : 0.8) * f);
    }
    mesh.count = i; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
