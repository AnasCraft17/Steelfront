// Street furniture along the paved roads: street lights and Indonesian-style traffic signs (traffic keeps left,
// so signs stand on the left verge facing oncoming drivers). Everything is instanced (a handful of draw calls
// for ~150 objects). Each post is a world prop (kind 'pole'): a tank driving into it or a shell / blast knocks
// it over (it falls like a felled tree). Lights switch on at dusk: a warm lens and a pool of light on the road.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROADS, WATER_Y, HALF, AREAS, LAYOUT } from './terrain.js';
import { nearBld } from './modelbld.js';
import { langHooks } from './i18n.js';
import { sampleRoad, inOtherRoad, onBridge, SHOULDER } from './roads.js';

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const LIGHT_EVERY = 38;     // m between street lights (alternating sides)
const POLE_H = 8.5, ARM = 2.4;

// ---------------------------------------------------------------- sign faces (atlas 4 x 2, 128 px cells)
// 0 STOP, 1 crossroad warning, 2 speed 40, 3 speed 60, 4 curve left, 5 curve right, 6 no parking, 7 direction
function signAtlas(back, old) {
  const C = 128, cv = old ? old.image : document.createElement('canvas'); cv.width = C * 4; cv.height = C * 2;
  const g = cv.getContext('2d'); if (!g || !g.beginPath) return null;
  const cell = (i, f) => { g.save(); g.translate((i % 4) * C, Math.floor(i / 4) * C); f(); g.restore(); };
  const poly = (n, r, rot) => { g.beginPath(); for (let k = 0; k < n; k++) { const a = rot + k / n * Math.PI * 2; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.closePath(); };
  const circle = r => { g.beginPath(); g.arc(64, 64, r, 0, Math.PI * 2); };
  const diamond = () => poly(4, 60, 0);
  const text = (t, size, col, y = 64) => { g.fillStyle = col; g.font = `bold ${size}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, y); };
  const grey = '#8a8c8e';
  const warn = (draw) => { diamond(); g.fillStyle = back ? grey : '#f2c200'; g.fill(); if (back) return; g.lineWidth = 5; g.strokeStyle = '#111'; poly(4, 53, 0); g.stroke(); draw(); };
  const ring = (draw) => { circle(58); g.fillStyle = back ? grey : '#d01818'; g.fill(); if (back) return; circle(45); g.fillStyle = '#fff'; g.fill(); draw(); };
  cell(0, () => { poly(8, 60, Math.PI / 8); g.fillStyle = back ? grey : '#c8141c'; g.fill(); if (back) return; g.lineWidth = 4; g.strokeStyle = '#fff'; poly(8, 54, Math.PI / 8); g.stroke(); text('STOP', 34, '#fff'); });
  cell(1, () => warn(() => { g.fillStyle = '#111'; g.fillRect(58, 30, 12, 68); g.fillRect(30, 58, 68, 12); }));
  cell(2, () => ring(() => text('40', 46, '#111', 67)));
  cell(3, () => ring(() => text('60', 46, '#111', 67)));
  for (const [i, s] of [[4, -1], [5, 1]]) cell(i, () => warn(() => { g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.moveTo(64 - s * 8, 96); g.lineTo(64 - s * 8, 62); g.quadraticCurveTo(64 - s * 8, 44, 64 + s * 12, 44); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.moveTo(64 + s * 30, 44); g.lineTo(64 + s * 10, 30); g.lineTo(64 + s * 10, 58); g.closePath(); g.fill(); }));
  cell(6, () => { circle(58); g.fillStyle = back ? grey : '#d01818'; g.fill(); if (back) return; circle(46); g.fillStyle = '#1e4fa0'; g.fill(); text('P', 52, '#fff', 67); g.strokeStyle = '#d01818'; g.lineWidth = 10; g.beginPath(); g.moveTo(32, 32); g.lineTo(96, 96); g.stroke(); });
  cell(7, () => { g.fillStyle = back ? grey : '#0c6b3a'; g.fillRect(2, 30, 124, 68); if (back) return; g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(7, 35, 114, 58); text('◄ KOTA', 22, '#fff', 52); text('MARKAS ►', 22, '#fff', 77); });
  if (old) { old.needsUpdate = true; return old; }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// per-instance atlas cell for an instanced plate
function cellMaterial(map, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.55, metalness: 0.2, ...extra });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vMapUv * vec2(0.25, 0.5) + aCell;\n#endif');
  };
  return m;
}
const cellOf = i => [(i % 4) * 0.25, 0.5 - Math.floor(i / 4) * 0.5]; // canvas row 0 is the top (v 0.5..1)

// ---------------------------------------------------------------- geometry (local frame: post at the origin,
// +x towards the road, +z = the way the sign faces)
function lampGeometries() {
  const pole = new THREE.CylinderGeometry(0.065, 0.11, POLE_H, 10); pole.translate(0, POLE_H / 2, 0);
  const base = new THREE.CylinderGeometry(0.2, 0.24, 0.5, 10); base.translate(0, 0.25, 0);
  const arm = new THREE.CylinderGeometry(0.045, 0.05, ARM, 8); arm.rotateZ(-Math.PI / 2 + 0.12); arm.translate(ARM / 2, POLE_H - 0.05 + Math.sin(0.12) * ARM / 2, 0);
  const metal = mergeGeometries([pole, base, arm].map(g => g.toNonIndexed()));
  const head = new THREE.BoxGeometry(0.75, 0.14, 0.32); head.translate(ARM + 0.25, POLE_H + 0.26, 0);
  const lens = new THREE.PlaneGeometry(0.6, 0.24); lens.rotateX(Math.PI / 2); lens.translate(ARM + 0.25, POLE_H + 0.185, 0);
  const pool = new THREE.PlaneGeometry(1, 1); pool.rotateX(-Math.PI / 2);
  return { metal, head, lens, pool };
}
function signGeometries() {
  const post = new THREE.CylinderGeometry(0.04, 0.045, 2.9, 8); post.translate(0, 1.45, 0);
  const front = new THREE.PlaneGeometry(0.8, 0.8); front.translate(0, 2.45, 0.05);
  const back = new THREE.PlaneGeometry(0.8, 0.8); back.rotateY(Math.PI); back.translate(0, 2.45, 0.04);
  return { post, front, back };
}
function poolTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); if (!g || !g.createRadialGradient) return null;
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, 'rgba(255,214,150,0.55)'); gr.addColorStop(0.45, 'rgba(255,200,130,0.22)'); gr.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Roadside {
  constructor(world, T, scene) {
    this.w = world; this.T = T; this.group = new THREE.Group(); this.group.name = 'roadside'; this.group.matrixAutoUpdate = false; scene.add(this.group);
    this.lamps = []; this.signs = [];
    this.place();
    this.build();
  }
  // ---------------- placement
  free(x, z, r = 1.3) { // nothing solid there (buildings, model buildings, other props), not in water, not on a road
    const w = this.w, T = this.T, y = T.heightAt(x, z);
    if (Math.abs(x) > HALF - 110 || Math.abs(z) > HALF - 110 || y < WATER_Y + 0.4 || onBridge(x, z)) return false;
    if (w.queryBlocks(x, z, r + 1).some(b => Math.abs(b.x - x) < b.hx + r && Math.abs(b.z - z) < b.hz + r)) return false;
    for (const o of w.queryProps(x, z, r + 8)) {
      if (o.kind === 'bld') { if (nearBld(o, x, z, r)) return false; } else if (o.kind === 'car' || o.kind === 'fuel') { if (Math.abs(o.x - x) < (o.hx || 2) + r && Math.abs(o.z - z) < (o.hz || 2) + r) return false; }
      else if (Math.hypot(o.x - x, o.z - z) < r + 0.5) return false;
    }
    if (inOtherRoad(x, z, null, 1.6)) return false;
    if (w.reserved && w.reserved.some(q => Math.abs(q.x - x) < q.hx + r && Math.abs(q.z - z) < q.hz + r)) return false; // parking bays, motor pool
    return true;
  }
  place() {
    const roads = ROADS.filter(r => r.surf >= 0 && !r.runway);
    const lit = LAYOUT && LAYOUT.WILD ? () => false : LAYOUT ? (x, z) => Math.abs(x) < 330 && z > -860 && z < 420 : (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 690 || AREAS.some(a => Math.hypot(x - a.x, z - a.z) < a.r * 1.1); // no street lights out in the country
    for (const r of roads) {
      const S = sampleRoad(r), off = r.w + SHOULDER + 0.75, end = S[S.length - 1].s;
      const dirAt = i => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / L, (b.z - a.z) / L]; };
      const at = s => { let i = 0; while (i < S.length - 1 && S[i].s < s) i++; return i; };
      // street lights: alternate sides, not within 10 m of a junction
      let side = 1, k = 0;
      for (let s = 20; s < end - 10; s += LIGHT_EVERY, k++) {
        const i = at(s), p = S[i]; if (!lit(p.x, p.z) || inOtherRoad(p.x, p.z, r, 10)) continue;
        side = k % 2 ? 1 : -1;
        const x = p.x + p.nx * off * side, z = p.z + p.nz * off * side;
        if (!this.free(x, z) || Math.abs(this.T.heightAt(x, z) - this.T.heightAt(p.x, p.z)) > 1.4) continue;
        this.lamps.push({ x, z, rot: Math.atan2(p.nz * side, -p.nx * side), road: r }); // local +x (the arm) points at the road
      }
      // junctions along this road: runs of samples inside another road's carriageway
      const J = []; let inJ = false, sa = 0;
      for (const p of S) { const j = inOtherRoad(p.x, p.z, r, 0); if (j && !inJ) sa = p.s; if (!j && inJ) J.push([sa, p.s]); inJ = j; }
      const minor = r.w < 7;
      // a sign at distance s, for traffic heading dir (+1 along the road, -1 against): on that driver's left
      const sign = (s, dir, type) => {
        if (s < 3 || s > end - 3) return;
        const i = at(s), p = S[i]; let [dx, dz] = dirAt(i); dx *= dir; dz *= dir;
        const lx = dz, lz = -dx; // driver's left (three.js: x right, z towards the viewer)
        const x = p.x + lx * off, z = p.z + lz * off;
        if (!this.free(x, z, 0.8)) return;
        this.signs.push({ x, z, rot: Math.atan2(-dx, -dz), type });
      };
      for (const [a, b] of J) {
        sign(a - 16, 1, minor ? 0 : 1); sign(b + 16, -1, minor ? 0 : 1);   // STOP on the minor road, else a crossroad warning
        sign(b + 30, 1, minor ? 2 : 3); sign(a - 30, -1, minor ? 2 : 3);   // speed limit after the junction
        if (!minor) { sign(a - 70, 1, 7); sign(b + 70, -1, 7); }           // direction board ahead of main-road junctions
      }
      // bends: the road is a chain of short straight pieces; consecutive turns the same way make one bend. A bend of
      // ≥ 20° gets a curve warning ~45 m ahead of it in both directions, the arrow pointing the way the road turns
      const segs = [];
      for (let v = 0, s0 = 0; v < r.pts.length - 1; v++) { const [ax, az] = r.pts[v], [bx, bz] = r.pts[v + 1], L = Math.hypot(bx - ax, bz - az); segs.push({ s: s0, L, h: Math.atan2(bx - ax, bz - az) }); s0 += L; }
      const bends = []; let cur = null;
      for (let v = 1; v < segs.length; v++) {
        let t = segs[v].h - segs[v - 1].h; t = Math.atan2(Math.sin(t), Math.cos(t));
        const sg = Math.abs(t) < 0.012 ? 0 : Math.sign(t), at0 = segs[v].s;
        if (sg && cur && cur.sg === sg && at0 - cur.s1 < 20) { cur.a += t; cur.s1 = at0; }
        else if (sg) { if (cur) bends.push(cur); cur = { sg, a: t, s0: at0, s1: at0 }; }
      }
      if (cur) bends.push(cur);
      this.bends = (this.bends || 0);
      for (const bd of bends) {
        if (Math.abs(bd.a) < 0.35) continue; // < 20°: hardly a bend
        const left = bd.a > 0;               // heading = atan2(dx, dz) grows when the road turns to the driver's left
        sign(bd.s0 - 45, 1, left ? 4 : 5); sign(bd.s1 + 45, -1, left ? 5 : 4);
        this.bends++;
      }
      // no-parking signs in the city stretch of the main roads
      if (!minor) for (let s = 0; s < end; s += 90) { const p = S[at(s)]; if (Math.hypot(p.x, p.z) < 180 && Math.hypot(p.x, p.z) > 30) sign(s, (s / 90) % 2 ? 1 : -1, 6); }
    }
    // keep signs apart from each other and from lights
    const keep = [];
    for (const s of this.signs) if (!keep.some(o => Math.hypot(o.x - s.x, o.z - s.z) < 4) && !this.lamps.some(l => Math.hypot(l.x - s.x, l.z - s.z) < 3)) keep.push(s);
    this.signs = keep;
  }
  // ---------------- meshes
  build() {
    const L = lampGeometries(), G = signGeometries(), atlas = signAtlas(false), atlasB = signAtlas(true); if (atlas) langHooks.push(() => signAtlas(false, atlas));
    const steel = new THREE.MeshStandardMaterial({ color: 0x8e9396, roughness: 0.45, metalness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.5, metalness: 0.6 });
    this.lensMat = new THREE.MeshStandardMaterial({ color: 0xfff4e0, emissive: 0xffc98a, emissiveIntensity: 0, roughness: 0.2 }); this.lensOne = this.lensMat.clone();
    this.poolMat = new THREE.MeshBasicMaterial({ map: poolTexture(), color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    const front = atlas ? cellMaterial(atlas) : new THREE.MeshStandardMaterial({ color: 0xc8141c });
    const back = atlasB ? cellMaterial(atlasB, { roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: 0x8a8c8e });
    // (a material drawn both instanced and by itself makes the renderer look up its program again at every change: the pieces
    // that were knocked over have their own)
    this.mats = { steel: steel.clone(), dark: dark.clone(), front, back, atlas, atlasB };
    this.geo = { L, G };
    const IM = (geo, mat, n, shadow) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = n; m.castShadow = !!shadow; m.receiveShadow = true; this.group.add(m); return m; };
    const nl = this.lamps.length, ns = this.signs.length;
    this.im = { metal: IM(L.metal, steel, nl, true), head: IM(L.head, dark, nl, true), lens: IM(L.lens, this.lensMat, nl), pool: IM(L.pool, this.poolMat, nl),
      post: IM(G.post, steel, ns, true), front: IM(G.front, front, ns, true), back: IM(G.back, back, ns) };
    this.im.pool.renderOrder = 2; this.im.pool.visible = false;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
    this.lamps.forEach((l, i) => {
      l.y = this.T.heightAt(l.x, l.z) - 0.1; q.setFromAxisAngle(UP, l.rot); m4.compose(p.set(l.x, l.y, l.z), q, s1);
      for (const k of ['metal', 'head', 'lens']) this.im[k].setMatrixAt(i, m4);
      // light pool on the road under the lamp head (tilted with the ground)
      const hx = l.x + Math.cos(l.rot) * (ARM + 0.25), hz = l.z - Math.sin(l.rot) * (ARM + 0.25);
      m4.compose(p.set(hx, this.T.heightAt(hx, hz) + 0.15, hz), q, new THREE.Vector3(15, 1, 15)); this.im.pool.setMatrixAt(i, m4);
      l.hx = hx; l.hz = hz; this.addProp(l, 'lamp', i, POLE_H + 0.3);
    });
    const cells = new Float32Array(Math.max(1, ns) * 2);
    this.signs.forEach((s, i) => {
      s.y = this.T.heightAt(s.x, s.z) - 0.05; q.setFromAxisAngle(UP, s.rot); m4.compose(p.set(s.x, s.y, s.z), q, s1);
      for (const k of ['post', 'front', 'back']) this.im[k].setMatrixAt(i, m4);
      const c = cellOf(s.type); cells[i * 2] = c[0]; cells[i * 2 + 1] = c[1];
      this.addProp(s, 'sign', i, 2.9);
    });
    const ca = new THREE.InstancedBufferAttribute(cells, 2); this.im.front.geometry.setAttribute('aCell', ca); this.im.back.geometry.setAttribute('aCell', ca);
    for (const m of Object.values(this.im)) { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; if (m.castShadow) { m.onBeforeShadow = () => { m.userData.n = m.count; m.count = m.userData.near ?? m.count; }; m.onAfterShadow = () => { m.count = m.userData.n; }; } }
  }
  // only the lamps and signs on the screen are drawn (or, near the tank, those whose shadow is); the nearest ones come first
  cull(cam, vc, view) {
    if (!vc) return; const c = this._c || (this._c = new THREE.Vector3());
    for (const [list, keys, h] of [[this.lamps, ['metal', 'head', 'lens', 'pool'], POLE_H], [this.signs, ['post', 'front', 'back'], 2.9]]) {
      const near = [], far = [], S = this.sets || (this.sets = {}); let sig = '';
      list.forEach((o, i) => { if (!o.alive) return; const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d > view || !vc.sphere(c.set(o.x, o.y + h / 2, o.z), h * 0.6 + (keys.length > 3 ? 9 : 0), h)) return; if (d < 140) { near.push(i); sig += i + ','; } else { far.push(i); sig += i + ';'; } });
      if (S[h] === sig) continue; S[h] = sig; const n = near.length; near.push(...far);
      for (const k of keys) { const im = this.im[k], M = im.userData.all || (im.userData.all = im.instanceMatrix.array.slice()), A = im.instanceMatrix.array;
        near.forEach((i, j) => { for (let q = 0; q < 16; q++) A[j * 16 + q] = M[i * 16 + q]; }); im.count = near.length; im.visible = near.length > 0; im.userData.near = n; im.instanceMatrix.needsUpdate = true; }
      if (keys.length === 3) { const a = this.im.front.geometry.attributes.aCell, C = this.cells || (this.cells = a.array.slice()); near.forEach((i, j) => { a.array[j * 2] = C[i * 2]; a.array[j * 2 + 1] = C[i * 2 + 1]; }); a.needsUpdate = true; }
    }
  }
  addProp(o, what, idx, h) {
    Object.assign(o, { kind: 'pole', what, idx, h, hx: 0.25, hz: 0.25, alive: true, knock: dir => this.knock(o, dir) });
    this.w.pinsert(o, o.x, o.z);
  }
  // ---------------- knocked over: hide the instance, drop a copy that falls like a felled tree
  knock(o, dir) {
    if (!o.alive) return; o.alive = false;
    const keys = o.what === 'lamp' ? ['metal', 'head', 'lens', 'pool'] : ['post', 'front', 'back'];
    if (!this.sets) for (const k of keys) { this.im[k].setMatrixAt(o.idx, ZERO); this.im[k].instanceMatrix.needsUpdate = true; } // (else cull leaves it out)
    const g = new THREE.Group(); g.position.set(o.x, o.y, o.z);
    const inner = new THREE.Group(); inner.rotation.y = o.rot; g.add(inner);
    if (o.what === 'lamp') {
      const L = this.geo.L; inner.add(new THREE.Mesh(L.metal, this.mats.steel), new THREE.Mesh(L.head, this.mats.dark), new THREE.Mesh(L.lens, this.lensOne));
    } else {
      const G = this.geo.G, c = cellOf(o.type), plate = (geo, atlas, col) => { const gg = geo.clone(); gg.deleteAttribute('aCell'); const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.25 + c[0], uv.getY(i) * 0.5 + c[1]); return new THREE.Mesh(gg, atlas ? new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.5, roughness: 0.55 }) : new THREE.MeshStandardMaterial({ color: col })); };
      inner.add(new THREE.Mesh(G.post, this.mats.steel), plate(G.front, this.mats.atlas, 0xc8141c), plate(G.back, this.mats.atlasB, 0x8a8c8e));
      // a sign post that is hit hard is bent and torn out rather than falling whole: give it a kink
      inner.rotation.z = (Math.random() - 0.5) * 0.3;
    }
    g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    this.w.group.add(g);
    const d = dir.clone(); d.y = 0; if (d.lengthSq() < 1e-4) d.set(1, 0, 0); d.normalize();
    this.w.falling.push({ g, axis: new THREE.Vector3(d.z, 0, -d.x), ang: 0, vel: o.what === 'lamp' ? 0.25 : 0.6, t: 0 });
    if (this.w.falling.length > 50) { const f = this.w.falling.shift(); this.w.group.remove(f.g); }
    this.w.audio.clank(new THREE.Vector3(o.x, o.y + 1, o.z), o.what === 'lamp' ? 1 : 0.6);
    if (o.what === 'lamp') setTimeout(() => this.w.audio.clank(new THREE.Vector3(o.x + d.x * 6, o.y, o.z + d.z * 6), 0.9), 1300);
  }
  // street lights on at dusk / night
  setNight(on, k = 1) {
    this.lensMat.emissiveIntensity = this.lensOne.emissiveIntensity = on ? 3.2 * k : 0;
    this.im.pool.visible = on; this.poolMat.opacity = Math.min(1, k);
  }
}
