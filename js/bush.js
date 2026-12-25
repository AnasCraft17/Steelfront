// Bush camouflage: leafy branches the player places anywhere on the hull or turret in the garage.
// Each bush is a bundle of cut boughs: woody stems with small sprays of photographed leaves (alpha-tested, casts leafy shadows).
// Concealment: enemy crews see a bush-covered side much later, and not at all while the tank holds still,
// has not fired for a few seconds and shows them a side that is well covered with bushes.
import { LUX, LUX_PARS, translucent } from './lux.js';
import * as THREE from 'three';

export const MAX_BUSHES = 24;
const VARIANTS = 4;
let MAT = null; const GEOS = [];

function leafTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // twigs
  g.strokeStyle = '#3b2e1c'; g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    let x = S / 2 + (rnd() - 0.5) * 40, y = S - 4, a = -Math.PI / 2 + (rnd() - 0.5) * 1.3; g.lineWidth = 4 + rnd() * 3; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 7; k++) { a += (rnd() - 0.5) * 0.5; x += Math.cos(a) * 28; y += Math.sin(a) * 28; g.lineTo(x, y); g.lineWidth *= 0.8; }
    g.stroke();
  }
  // leaves / needles in mixed greens, denser towards the middle
  const cols = ['#2f4a1c', '#3d5a22', '#4b6a2a', '#5a7a33', '#36521f', '#6b7d3a', '#283f18', '#55602b'];
  for (let i = 0; i < 900; i++) {
    const r = Math.pow(rnd(), 0.7) * S * 0.47, a = rnd() * Math.PI * 2;
    const x = S / 2 + Math.cos(a) * r, y = S * 0.52 + Math.sin(a) * r * 0.95;
    g.save(); g.translate(x, y); g.rotate(rnd() * Math.PI * 2);
    g.fillStyle = cols[(rnd() * cols.length) | 0]; const l = 7 + rnd() * 10, w = 2.5 + rnd() * 3.5;
    g.beginPath(); g.ellipse(0, 0, l, w, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(20,30,10,.5)'; g.lineWidth = 0.8; g.stroke(); g.restore();
  }
  const at = document.createElement('canvas'); at.width = at.height = 2 * S; const ag = at.getContext('2d'); for (let i = 0; i < 4; i++) ag.drawImage(c, (i % 2) * S, (i >> 1) * S);
  const t = new THREE.CanvasTexture(at); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// the leaf atlas is baked from CC0 photo leaves (ambientCG LeafSet024 beech, LeafSet019 conifer) by tools/make_bush_atlas.py;
// the procedural canvas above stands in until it has loaded, or if it fails to load
export function bushMaterial() {
  if (MAT) return MAT;
  MAT = new THREE.MeshStandardMaterial({ map: leafTexture(), vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.78, metalness: 0 });
  MAT.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, LUX);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
{ float r = dot(position, position), t = uLTime * 2.4 + modelMatrix[3].x * 0.5; transformed += vec3(sin(t + position.z * 7.0), 0.6 * sin(t * 1.3 + position.x * 8.0), cos(t * 0.9 + position.x * 6.0)) * 0.014 * r; } // the wind stirs the tips`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + LUX_PARS).replace('#include <lights_fragment_end>', translucent(0.4, 0.4))
      // far away the leaves melt together in the small mip levels: keep as much of the bush covered as close by, with crisp edges
      .replace('#include <alphatest_fragment>', `{ vec2 q = vMapUv * 1024.0; float lod = max(0.0, 0.5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))))); diffuseColor.a *= 1.0 + lod * 0.22; }
#include <alphatest_fragment>`)
      // both sides of a leaf take the light of the place it has in the bush (the normals point out of the bush)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  new THREE.TextureLoader().load('assets/tex/bush.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const old = MAT.map; MAT.map = t; MAT.needsUpdate = true; old.dispose(); });
  return MAT;
}

// Atlas (assets/tex/bush.webp, 2x2 cells): cut sprays from the base (left edge) to the tip (right edge): 0 beech, 1 beech with some
// dry leaves, 2 and 3 conifer; the middle of the picture is bark.
const CELL = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]]; // u0, v0 of each cell (v up)
// the variants: which sprays they are made of, how many boughs, how far they reach up and out
const KIND = [{ c: [0, 0, 1], n: 12, up: 1 }, { c: [2, 3, 2], n: 12, up: 0.8 }, { c: [1, 0, 1], n: 11, up: 1.15 }, { c: [0, 2, 1, 3], n: 12, up: 0.85 }];
// A bush of cut boughs, base at y = 0, radius ~0.95 m, height ~0.95 m (before scaling): woody stems (thin tapering tubes) that
// rise from one spot, arch outwards and carry small sprays of leaves of true size. Each spray is folded along its twig
// and hangs a little. Vertex colours darken what lies deep inside and tint every spray a little differently.
function bushGeometry(v) {
  if (GEOS[v]) return GEOS[v];
  let seed = 101 + v * 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const pos = [], uv = [], nor = [], col = [], idx = [], K = KIND[v], V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), MIDP = V(0, 0.22, 0);
  const vert = (p, u, w, n, c) => { pos.push(p.x, p.y, p.z); uv.push(u, w); nor.push(n.x, n.y, n.z); col.push(c[0], c[1], c[2]); return pos.length / 3 - 1; };
  // light that reaches a point: little in the heart of the bush and near the ground, all of it at the outside
  const light = p => { const o = Math.hypot(p.x / 0.9, (p.y - 0.15) / 0.75, p.z / 0.9), k = Math.max(0, Math.min(1, (o - 0.2) / 0.65)); return (0.42 + 0.78 * k * k * (3 - 2 * k)) * (0.72 + 0.28 * Math.min(1, Math.max(0, p.y) / 0.45)); };
  const stem = (pts, r) => { // three-sided tube
    let last = null; pts.forEach((p, i) => {
      const t = (pts[i + 1] || p).clone().sub(pts[i - 1] || p).normalize(), a = V(t.z, 0, -t.x); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); const b = t.clone().cross(a), R = r * (1 - 0.75 * i / (pts.length - 1)), ring = [], l = 0.35 + 0.65 * light(p);
      for (let k = 0; k < 3; k++) { const q = k * Math.PI * 2 / 3, n = a.clone().multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q)); ring.push(vert(p.clone().addScaledVector(n, R), 0.485 + 0.03 * (i % 2), 0.485 + 0.015 * k, n, [l, l, l])); }
      if (last) for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; idx.push(last[k], ring[k], ring[m], last[k], ring[m], last[m]); } last = ring;
    });
  };
  const spray = (p0, dir, L) => { // 3 rows x (edge, twig, edge), folded along the twig
    const [u0, v0] = CELL[K.c[(rnd() * K.c.length) | 0]], flip = rnd() < 0.5, W = L * rr(0.85, 1.05), d = dir.clone().normalize(), p = p0.clone(), roll = rr(-0.8, 0.8), fold = rr(0.12, 0.4), hang = rr(0.05, 0.3), br = rr(0.78, 1.16), warm = rr(-0.07, 0.09), rows = [];
    let side = d.clone().cross(Y); if (side.lengthSq() < 0.02) side.set(1, 0, 0); side.normalize().applyAxisAngle(d, roll);
    for (let i = 0; i < 3; i++) {
      const up = side.clone().cross(d).normalize(), row = [];
      for (const s of [-1, 0, 1]) {
        const q = p.clone().addScaledVector(side, s * W / 2 * Math.cos(fold)).addScaledVector(up, Math.abs(s) * W / 2 * Math.sin(fold) * 0.8);
        const n = q.clone().sub(MIDP).normalize().lerp(up.y < 0 ? up.clone().negate() : up, 0.35); n.y += 0.25; n.normalize(); const l = light(q) * br;
        row.push(vert(q, u0 + 0.5 * i / 2, v0 + 0.25 + (flip ? -s : s) * 0.244, n, [l * (1.06 + warm), l, l * (0.86 - warm * 1.5)]));
      }
      rows.push(row); p.addScaledVector(d, L / 2); d.y -= hang; d.normalize();
    }
    for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], e = rows[i + 1][k + 1]; idx.push(a, c, e, a, e, b); }
  };
  for (let i = 0; i < K.n; i++) {
    const mid = i >= K.n - 3, az = i * 2.4 + rr(-0.25, 0.25), H = V(Math.sin(az), 0, Math.cos(az)), LEN = mid ? rr(0.45, 0.62) : rr(0.5, 0.86); // the last three stand up in the middle
    let el = mid ? rr(1.0, 1.35) : rr(0.15, 1.0) * K.up; const sagK = rr(0.1, 0.22), pts = [], p = V(rr(-0.09, 0.09), -0.02, rr(-0.09, 0.09)), S = 4, dirs = [];
    for (let k = 0; k <= S; k++) { pts.push(p.clone()); const d = H.clone().multiplyScalar(Math.cos(el)).addScaledVector(Y, Math.sin(el)); dirs.push(d); p.addScaledVector(d, LEN / S); el -= sagK * (mid ? 0.6 : 1); }
    stem(pts, rr(0.009, 0.014));
    for (let k = 1; k <= S; k++) for (const s of k === S ? [0] : [-1, 1]) { // sprays left and right, and one at the tip
      const d = dirs[k].clone().applyAxisAngle(Y, s * rr(0.6, 1.3)); d.y += rr(-0.1, 0.45); spray(pts[k], d, rr(0.36, 0.55) * (k === 1 ? 0.85 : 1));
    }
  }
  // a skirt of short sprays round the foot, lying on the plate, so the stems do not stand on it bare
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + rr(-0.3, 0.3); spray(V(Math.sin(a) * 0.05, 0.06, Math.cos(a) * 0.05), V(Math.sin(a), rr(0.05, 0.3), Math.cos(a)), rr(0.34, 0.48)); }
  // the plate it lies on: nothing dips into it near the foot, farther out the tips hang down over edges; dust on what lies low
  for (let i = 0; i < pos.length; i += 3) { const r = Math.hypot(pos[i], pos[i + 2]), lo = 0.012 + (i % 7) * 0.002 - Math.max(0, r - 0.55) * 0.6, y = pos[i + 1]; if (nor[i + 1] > -2 && r > 0.03 && y < lo) pos[i + 1] = lo; const d = Math.max(0, 1 - Math.max(0, pos[i + 1]) / 0.22) * 0.5; col[i] *= 1 + 0.22 * d; col[i + 2] *= 1 - 0.22 * d; }
  const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', F(pos, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('color', F(col, 3));
  g.setIndex(idx); g.computeBoundingSphere(); GEOS[v] = g; return g;
}

const UP = new THREE.Vector3(0, 1, 0);
// one bush as a mesh in its frame (model coordinates of the hull or the turret)
export function makeBush(b) {
  const m = new THREE.Mesh(bushGeometry((b.v || 0) % VARIANTS), bushMaterial());
  m.castShadow = true; m.receiveShadow = true; m.userData.bush = b; m.userData.extra = true;
  placeBush(m, b); return m;
}
export function placeBush(m, b) {
  m.position.set(b.x, b.y, b.z);
  const nrm = new THREE.Vector3(b.nx || 0, b.ny ?? 1, b.nz || 0).normalize();
  const up = UP.clone().lerp(nrm, 0.6).normalize(); // leans with the surface but keeps growing roughly upwards
  m.quaternion.setFromUnitVectors(UP, up).multiply(new THREE.Quaternion().setFromAxisAngle(UP, b.r || 0));
  m.scale.setScalar(b.s || 1);
}

// attach the bush list to a tank (Tank instance with frames.hull / frames.turret); returns the meshes
export function attachBushes(tank, list) {
  if (tank.bushMeshes) for (const m of tank.bushMeshes) m.parent && m.parent.remove(m);
  tank.bushMeshes = []; const U = tank.camoU; let n = 0; // (the paint shader darkens the plate under every bush)
  for (const b of (list || []).slice(0, MAX_BUSHES)) {
    const fr = tank.frames[b.p === 'turret' ? 'turret' : 'hull']; if (!fr) continue;
    if (U && U.uBush && n < 24) U.uBush.value[n++].set(b.x, b.y, b.z, (b.p === 'turret' ? -1 : 1) * 0.85 * (b.s || 1));
    const m = makeBush(b); fr.add(m); tank.bushMeshes.push(m);
  }
  if (U && U.uBushN) U.uBushN.value = n;
  return tank.bushMeshes;
}

// 0..1: how well the bushes hide the tank from an observer at world position `from`
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
export function concealment(tank, from) {
  const L = tank.bushMeshes; if (!L || !L.length) return 0;
  const ctr = _a.copy(tank.root.position); ctr.y += 1.5;
  const dir = _b.subVectors(from, ctr); dir.y *= 0.5; dir.normalize();
  let side = 0, all = 0;
  for (const m of L) {
    m.getWorldPosition(_c); _c.sub(ctr); _c.y *= 0.35; const len = _c.length(); if (len < 1e-3) continue; _c.divideScalar(len);
    const w = (m.userData.bush.s || 1) * 0.3;
    side += w * Math.pow(Math.max(0, _c.dot(dir)), 1.5); // bushes on the side that faces the observer
    all += w * 0.06;                                       // every bush breaks up the silhouette a little
  }
  return Math.min(1, side + all);
}
