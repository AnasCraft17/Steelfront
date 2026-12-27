// Track marks: each moving tank leaves two strips of track imprints behind it. Every ~0.6 m per track a short
// segment (link-plate imprint: transverse grouser bars every 0.19 m, edge guide-horn pits, pushed-up soil at the
// borders) is laid on the ground along the path, tilted to the terrain. Dark compressed earth on grass/soil/sand,
// faint rubber-pad scuffs on asphalt/concrete, none in water. Marks fade out after a few minutes; a ring buffer of
// instances (one draw call) keeps the newest ones.
import * as THREE from 'three';
import { S } from './tank.js';
import { roadDist, HALF } from './terrain.js';
import { TRAMPLE, TRAMPLE_N, uploadTrample } from './gfx.js';

const MAX = 3600, SEG = 0.6, LIFE = 240; // instances, metres per segment, seconds until gone
const TRACK_W = 0.635;                   // M1 track width (m)

function markTexture() {
  const W = 64, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); if (!g || !g.createImageData) return null;
  const im = g.createImageData(W, H), d = im.data; let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / (W - 1), v = y / H, o = (y * W + x) * 4;
    const edge = Math.min(u, 1 - u);                                    // 0 at the borders
    const bar = Math.pow(Math.abs(Math.sin(v * Math.PI * 4)), 6);   // grouser bars: 4 per tile (0.19 m pitch at 0.76 m/tile)
    const horn = Math.abs(u - 0.5) < 0.06 && (v * 4) % 1 < 0.35 ? 1 : 0;  // centre guide-horn pits
    // brightness of the pressed soil: grouser bars cut deeper (darker), the borders are pushed-up loose soil (lighter)
    const berm = edge < 0.1 ? (0.1 - edge) / 0.1 : 0;
    let L01 = 0.62 - bar * 0.38 - horn * 0.18 + berm * 0.3 + (rnd() - 0.5) * 0.14;
    let a = Math.min(1, edge / 0.05) * (0.8 + rnd() * 0.2);
    const L = Math.max(0, Math.min(255, 255 * L01));
    d[o] = L; d[o + 1] = L * 0.93; d[o + 2] = L * 0.82; d[o + 3] = Math.max(0, Math.min(255, a * 255));
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class TrackMarks {
  constructor(game) {
    this.g = game; this.T = game.terrain; this.next = 0; this.time = 0;
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2); // unit quad on the ground, length along z
    this.birth = new THREE.InstancedBufferAttribute(new Float32Array(MAX).fill(-1e4), 1); this.birth.setUsage(THREE.DynamicDrawUsage);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2); this.tint.setUsage(THREE.DynamicDrawUsage); // (strength, v offset)
    geo.setAttribute('aBirth', this.birth); geo.setAttribute('aTint', this.tint);
    const map = markTexture();
    this.uTime = { value: 0 };
    const mat = new THREE.MeshStandardMaterial({ map, color: 0x7a5f44, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = this.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aBirth; attribute vec2 aTint; varying float vFade; uniform float uTime;`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
 vMapUv.y = vMapUv.y * ${(SEG / 0.76).toFixed(4)} + aTint.y;
#endif
 float age = uTime - aBirth; vFade = aTint.x * (1.0 - smoothstep(${(LIFE * 0.6).toFixed(1)}, ${LIFE.toFixed(1)}, age));`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= vFade;');
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1;
    const Z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < MAX; i++) this.mesh.setMatrixAt(i, Z);
    game.scene.add(this.mesh);
    this.cap = MAX; this.lo = MAX; this.hi = -1; this.level = 2;
    this.last = new WeakMap(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion(); this._n = new THREE.Vector3(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  // ground height and normal (from the terrain field)
  ground(x, z) {
    const T = this.T, h = T.heightAt(x, z), e = 0.6;
    this._n.set(T.heightAt(x - e, z) - T.heightAt(x + e, z), 2 * e, T.heightAt(x, z - e) - T.heightAt(x, z + e)).normalize();
    return h;
  }
  lay(a, b, side, tank) {
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L < 0.05) return;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, T = this.T;
    const surf = T.surfaceAt(mx, mz); if (surf === 6) return;              // water
    const paved = roadDist(mx, mz, true).d < 0.2 || surf === 5;           // road ribbon or concrete
    const deck = this.g.world.groundAt(mx, mz, tank.y + 1);              // bridge deck / rubble
    let y = this.ground(mx, mz);
    if (deck > y + 0.3) { y = deck; this._n.set(0, 1, 0); }
    if (paved) { // the road ribbon sits on the highest ground within ~1 m (+7 cm): stay above it
      for (const [ox, oz] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) y = Math.max(y, T.heightAt(mx + ox, mz + oz));
      y += 0.13;
    } else y += 0.04;
    const strength = paved ? 0.22 : surf === 2 ? 0.6 : surf === 4 ? 0.35 : 0.85; // asphalt scuffs .. soft soil
    const i = this.next; this.next = (this.next + 1) % this.cap;
    this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i);
    this._q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this._n);
    this._q2.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dx, dz)); this._q.multiply(this._q2);
    this._m.compose(this._p.set(mx, y, mz), this._q, this._s.set(TRACK_W, 1, L + 0.04));
    this.mesh.setMatrixAt(i, this._m);
    this.birth.array[i] = this.time; this.tint.array[i * 2] = strength; this.tint.array[i * 2 + 1] = (tank._markV = ((tank._markV || 0) + L / 0.76 * (side > 0 ? 1 : 1)) % 1);
    this.dirty = true;
    if (!paved && surf !== 4) this.trample(a, b);
  }
  // flatten the grass along the segment (1.56 m cells, so a track crushes a ~1.5 m band)
  trample(a, b) {
    const d = TRAMPLE.image.data, k = TRAMPLE_N / (2 * HALF);
    for (let t = 0; t <= 1; t += 0.5) {
      const x = Math.floor((a.x + (b.x - a.x) * t + HALF) * k), z = Math.floor((a.z + (b.z - a.z) * t + HALF) * k);
      if (x < 0 || z < 0 || x >= TRAMPLE_N || z >= TRAMPLE_N) continue;
      const i = z * TRAMPLE_N + x; if (d[i] !== 255) { d[i] = 255; this.tDirty = true; (this.tTiles || (this.tTiles = new Set())).add((z >> 6) * 32 + (x >> 6)); }
    }
  }
  // graphics setting 'tracks': 0 off (nothing laid or drawn, grass not flattened), 1 short (700 segments: the
  // newest ~200 m behind each track), 2 normal (3600). Fewer instances = fewer quads drawn every frame.
  setLevel(l) {
    l = l ?? 2; if (l === this.level) return; this.level = l;
    const cap = l === 1 ? 700 : MAX;
    if (cap !== this.cap) { const Z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < MAX; i++) this.mesh.setMatrixAt(i, Z);
      this.birth.array.fill(-1e4); this.cap = cap; this.next = 0; this.lo = 0; this.hi = MAX - 1; this.dirty = true; }
    this.mesh.count = cap; this.mesh.visible = l > 0;
  }
  update(tanks, dt) {
    this.time += dt; this.uTime.value = this.time;
    if (this.level === 0) return;
    for (const t of tanks) {
      if (!t.root || (t.inWater > 0.5)) continue;
      const M = t.M, lx = M.trackX * S, back = (M.stations[1].z) * S; // under the rearmost road wheel
      let st = this.last.get(t);
      const pts = (M.trackX2 ? [-lx, lx, -M.trackX2 * S, M.trackX2 * S] : [-lx, lx]).map(x => t.root.localToWorld(new THREE.Vector3(x, 0, back)));
      if (!st) { this.last.set(t, st = pts); continue; }
      if (Math.abs(t.y - (st.y ?? t.y)) > 3) { this.last.set(t, pts); continue; } // teleported / respawned
      for (let k = 0; k < pts.length; k++) {
        const a = st[k], b = pts[k], d = Math.hypot(b.x - a.x, b.z - a.z);
        if (d > 8) { st[k] = b; continue; }
        if (d >= SEG) { if (t.alive || t.puppet) this.lay(a, b, k % 2 ? 1 : -1, t); st[k] = b; }
      }
      st.y = t.y;
    }
    this.tT = (this.tT || 0) + dt;
    if (this.tDirty && this.tT > 0.5) { this.tDirty = false; this.tT = 0; uploadTrample(this.g && this.g.renderer, this.tTiles); this.tTiles.clear(); } // re-upload at most twice a second
    if (this.dirty) { // upload only the slots written since the last frame (not the whole 3600-instance buffer)
      this.dirty = false; const lo = this.lo, n = this.hi - lo + 1; this.lo = MAX; this.hi = -1;
      const im = this.mesh.instanceMatrix;
      if (n > 0 && im.addUpdateRange) { im.clearUpdateRanges(); im.addUpdateRange(lo * 16, n * 16); this.birth.clearUpdateRanges(); this.birth.addUpdateRange(lo, n); this.tint.clearUpdateRanges(); this.tint.addUpdateRange(lo * 2, n * 2); }
      im.needsUpdate = true; this.birth.needsUpdate = true; this.tint.needsUpdate = true; }
  }
}
