// Bush camouflage: leafy branches the player places anywhere on the hull or turret in the garage.
// Each bush is a bundle of cut boughs laid along the plates it is put on and tied down: woody stems with small sprays of
// photographed leaves (alpha-tested, casts leafy shadows).
// Concealment: enemy crews see a bush-covered side much later, and not at all while the tank holds still,
// has not fired for a few seconds and shows them a side that is well covered with bushes.
import { LUX, LUX_PARS, translucent } from './lux.js';
import * as THREE from 'three';

export const MAX_BUSHES = 24;
const VARIANTS = 4;
let MAT = null, STILL = null; const GEOS = new Map();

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
  const patch = wind => sh => {
    Object.assign(sh.uniforms, LUX);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLTime;').replace('#include <begin_vertex>', !wind ? '#include <begin_vertex>' : `#include <begin_vertex>
{ float r = dot(position, position), t = uLTime * 2.4 + modelMatrix[3].x * 0.5; transformed += vec3(sin(t + position.z * 7.0), 0.4 + 0.4 * sin(t * 1.3 + position.x * 8.0), cos(t * 0.9 + position.x * 6.0)) * 0.009 * r; } // the wind stirs the tips`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + LUX_PARS).replace('#include <lights_fragment_end>', translucent(0.4, 0.4))
      // far away the leaves melt together in the small mip levels: keep as much of the bush covered as close by, with crisp edges
      .replace('#include <alphatest_fragment>', `{ vec2 q = vMapUv * 1024.0; float lod = max(0.0, 0.5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))))); diffuseColor.a *= 1.0 + lod * 0.22; }
#include <alphatest_fragment>`)
      // both sides of a leaf take the light of the place it has in the bush (the normals point out of the bush)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  MAT.onBeforeCompile = patch(true);
  STILL = MAT.clone(); STILL.onBeforeCompile = patch(false); STILL.customProgramCacheKey = () => 'still'; // leaves woven into a net: the wind does not move them
  new THREE.TextureLoader().load('assets/tex/bush.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const old = MAT.map; MAT.map = STILL.map = t; MAT.needsUpdate = STILL.needsUpdate = true; old.dispose(); });
  return MAT;
}

// Atlas (assets/tex/bush.webp, 2x2 cells): cut sprays from the base (left edge) to the tip (right edge): 0 beech, 1 beech with some
// dry leaves, 2 and 3 conifer; the middle of the picture is bark.
const CELL = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]]; // u0, v0 of each cell (v up)
// the variants: which sprays they are made of, how many boughs, how far they reach up and out
const KIND = [{ c: [0, 0, 1], n: 12, up: 1 }, { c: [2, 3, 2], n: 12, up: 0.8 }, { c: [1, 0, 1], n: 11, up: 1.15 }, { c: [0, 2, 1, 3], n: 12, up: 0.85 }];
// ---- the surface a bush lies on
// Height of the tank's plates above the bush's foot, along the plate's own normal, on a grid round the foot. It never drops or rises
// steeper than STEEP: boughs laid on it bridge gaps, climb over boxes and hang down over an edge.
const GN = 33, GR = 1.3, CS = 2 * GR / (GN - 1), STEEP = 1.1, TALL = 0.42, _q = new THREE.Vector3();
function surface(meshes, frame) {
  const H = new Float32Array(GN * GN).fill(-9), e = frame.clone().invert().elements, P = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const m of meshes) {
    const A = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : A.count;
    const bs = m.geometry.boundingSphere || (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere), k = Math.hypot(e[0], e[1], e[2]); _q.copy(bs.center).applyMatrix4(frame.clone().invert());
    if (_q.length() > bs.radius * k + GR * 1.6) continue;
    for (let i = 0; i < n; i += 3) {
      for (let j = 0; j < 3; j++) { const v = I ? I.getX(i + j) : i + j, x = A.getX(v), y = A.getY(v), z = A.getZ(v); P[j * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[j * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[j * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
      const x0 = Math.min(P[0], P[3], P[6]), x1 = Math.max(P[0], P[3], P[6]), z0 = Math.min(P[2], P[5], P[8]), z1 = Math.max(P[2], P[5], P[8]); if (x1 < -GR || x0 > GR || z1 < -GR || z0 > GR) continue;
      const D = (P[5] - P[8]) * (P[0] - P[6]) + (P[6] - P[3]) * (P[2] - P[8]); if (Math.abs(D) < 1e-7) continue;
      for (let gz = Math.max(0, Math.ceil((z0 + GR) / CS)), zE = Math.min(GN - 1, Math.floor((z1 + GR) / CS)); gz <= zE; gz++) for (let gx = Math.max(0, Math.ceil((x0 + GR) / CS)), xE = Math.min(GN - 1, Math.floor((x1 + GR) / CS)); gx <= xE; gx++) {
        const x = gx * CS - GR, z = gz * CS - GR, a = ((P[5] - P[8]) * (x - P[6]) + (P[6] - P[3]) * (z - P[8])) / D, b = ((P[8] - P[2]) * (x - P[6]) + (P[0] - P[6]) * (z - P[8])) / D; if (a < -1e-4 || b < -1e-4 || a + b > 1.0001) continue;
        const y = a * P[1] + b * P[4] + (1 - a - b) * P[7], c = gz * GN + gx; if (y < TALL && y > H[c]) H[c] = y; // (aerials and guns stand above the bush)
      }
    }
  }
  const c0 = (GN * GN) >> 1; if (H[c0] < 0) H[c0] = 0; const d1 = STEEP * CS, d2 = d1 * Math.SQRT2;
  const rel = (c, gx, gz, s) => { let h = H[c]; if (gx * s > (s > 0 ? 0 : 1 - GN)) h = Math.max(h, H[c - s] - d1); if (gz * s > (s > 0 ? 0 : 1 - GN)) { h = Math.max(h, H[c - s * GN] - d1); if (gx > 0) h = Math.max(h, H[c - s * GN - 1] - d2); if (gx < GN - 1) h = Math.max(h, H[c - s * GN + 1] - d2); } H[c] = h; };
  for (let z = 0; z < GN; z++) for (let x = 0; x < GN; x++) rel(z * GN + x, x, z, 1);
  for (let z = GN - 1; z >= 0; z--) for (let x = GN - 1; x >= 0; x--) rel(z * GN + x, x, z, -1);
  return (x, z) => { const u = Math.max(0, Math.min(GN - 1.001, (x + GR) / CS)), w = Math.max(0, Math.min(GN - 1.001, (z + GR) / CS)), i = u | 0, j = w | 0, f = u - i, g = w - j, c = j * GN + i; return (H[c] * (1 - f) + H[c + 1] * f) * (1 - g) + (H[c + GN] * (1 - f) + H[c + GN + 1] * f) * g; };
}

// Cut boughs laid on the tank the way crews do it: a fan of branches lying along the plates (h: their height), more on top of them
// standing off a little, tied down with cord. In the frame of the bush: y away from the plate, (dx, dz) = where "down" pulls the
// boughs on a sloping or upright plate. Vertex colours: dark near the plate, sunlit on top, dusty where it touches the tank.
function bushGeometry(v, h, dx, dz) {
  let seed = 101 + v * 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const pos = [], uv = [], nor = [], col = [], idx = [], K = KIND[v], V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
  const vert = (p, u, w, n, c) => { pos.push(p.x, p.y, p.z); uv.push(u, w); nor.push(n.x, n.y, n.z); col.push(c[0], c[1], c[2]); return pos.length / 3 - 1; };
  const slope = (x, z) => V(h(x - 0.08, z) - h(x + 0.08, z), 0.16, h(x, z - 0.08) - h(x, z + 0.08)).normalize();
  const tube = (pts, r, tip, c) => { // three-sided
    let last = null; pts.forEach((p, i) => {
      const t = (pts[i + 1] || p).clone().sub(pts[i - 1] || p).normalize(), a = V(t.z, 0, -t.x); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); const b = t.clone().cross(a), R = r * (1 - (1 - tip) * i / (pts.length - 1)), ring = [];
      for (let k = 0; k < 3; k++) { const q = k * Math.PI * 2 / 3, n = a.clone().multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q)); ring.push(vert(p.clone().addScaledVector(n, R), 0.485 + 0.03 * (i % 2), 0.485 + 0.015 * k, n, c)); }
      if (last) for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; idx.push(last[k], ring[k], ring[m], last[k], ring[m], last[m]); } last = ring;
    });
  };
  // a spray of leaves: 3 rows x (edge, twig, edge). Every point keeps its height above the plate below it, so the spray follows the tank's
  // shape; the edges and the tip sag towards the plate
  const spray = (p0, az, L, lift, rise) => {
    const [u0, v0] = CELL[K.c[(rnd() * K.c.length) | 0]], flip = rnd() < 0.5, W = L * rr(0.85, 1.05), br = rr(0.8, 1.15), warm = rr(-0.05, 0.1), rows = [], roll = rr(-0.45, 0.45) * (0.25 + rise), sag = rr(0.02, 0.07);
    for (let i = 0; i < 3; i++) {
      const row = [], f = i / 2, cx = p0.x + Math.sin(az) * L * f, cz = p0.z + Math.cos(az) * L * f;
      for (const s of [-1, 0, 1]) {
        const x = cx + Math.cos(az) * s * W / 2, z = cz - Math.sin(az) * s * W / 2, hh = h(x, z), up = lift + rise * L * f - sag * (f * f + 0.7 * Math.abs(s)) + s * W / 2 * roll, y = Math.max(0.01 + 0.012 * rnd(), up);
        const n = slope(x, z); n.x += (x * 0.5 + Math.cos(az) * s * 0.35); n.z += (z * 0.5 - Math.sin(az) * s * 0.35); n.normalize();
        const k = Math.min(1, y / 0.3), l = (0.4 + 0.8 * k) * br, d = 0.55 * (1 - k); // d: dust of the tank
        row.push(vert(V(x, hh + y, z), u0 + 0.5 * f, v0 + 0.25 + (flip ? -s : s) * 0.244, n, [l * (1.06 + warm + 0.3 * d), l * (1 + 0.06 * d), l * (0.86 - warm * 1.5 + 0.1 * d)]));
      }
      rows.push(row);
    }
    for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], e = rows[i + 1][k + 1]; idx.push(a, c, e, a, e, b); }
  };
  const g = Math.hypot(dx, dz), ax = dx * 2.5, az = 1 - Math.min(1, g) * 0.75 + dz * 2.5, A = Math.atan2(ax, az), ux = Math.sin(A), uz = Math.cos(A), wide = 1.15 - 0.5 * Math.min(1, g), N = 15;
  for (let i = 0; i < N; i++) {
    const top = i >= 8, back = !top && i % 4 === 3; // 8 boughs lie on the plate (two of them the other way round), 7 on top of them
    let a = A + (top ? rr(-0.9, 0.9) : ((i * 0.382) % 1 * 2 - 1) * wide + rr(-0.15, 0.15)) + (back ? Math.PI * (g > 0.5 ? 0.6 : 1) : 0); const LEN = top ? rr(0.45, 0.7) : rr(0.7, 1.0), bend = rr(-0.35, 0.35), S = 4;
    const o = back ? 0.05 : top ? -0.28 : -0.42, sd = rr(-0.16, 0.16), p = V(ux * o + uz * sd, 0, uz * o - ux * sd), rise = top ? rr(0.2, 0.62) * K.up * (1 - 0.4 * Math.min(1, g)) : 0, base = top ? rr(0.06, 0.13) : rr(0.015, 0.045), pts = [];
    for (let k = 0; k <= S; k++) {
      const t = k / S, lift = base + rise * LEN * t * (1 - 0.35 * t) + (top ? 0 : 0.05 * Math.sin(Math.PI * t)); pts.push(V(p.x, h(p.x, p.z) + lift, p.z));
      if (k) for (const s of k === S ? [0] : [-1, 1]) spray(V(p.x, 0, p.z), a + s * rr(0.45, 1.05), rr(0.34, 0.5) * (k === 1 ? 0.9 : 1), lift, rise * rr(0.3, 1));
      p.x += Math.sin(a) * LEN / S; p.z += Math.cos(a) * LEN / S; a += bend / S;
    }
    tube(pts, rr(0.008, 0.013), 0.3, [0.85, 0.8, 0.72]);
  }
  // cord across the bundle, down to the plate on both sides
  for (const o of [-0.24, 0.2]) { const pts = [], w = rr(0.36, 0.44), sk = rr(-0.2, 0.2); for (let k = 0; k <= 8; k++) { const s = k / 4 - 1, x = ux * (o + sk * s) + uz * s * w, z = uz * (o + sk * s) - ux * s * w; pts.push(V(x, h(x, z) + 0.008 + 0.13 * (1 - s * s), z)); } tube(pts, 0.006, 1, [1.5, 1.62, 1.6]); }
  const geo = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
  geo.setAttribute('position', F(pos, 3)); geo.setAttribute('uv', F(uv, 2)); geo.setAttribute('normal', F(nor, 3)); geo.setAttribute('color', F(col, 3));
  geo.setIndex(idx); geo.computeBoundingSphere(); return geo;
}

// ---------------------------------------------------------------- the camouflage net round the gun barrel
// What is put on the barrel is not a bush (it would hang under the tube) but what crews use there: a net garnished with leaf-cut
// cloth, wrapped round the tube, tied every half metre, with fresh sprays pushed into its meshes. It sits on the recoiling barrel.
const NETS = [
  { cloth: ['#33421f', '#485a2b', '#5d6b38', '#4a3d25'], cell: [0, 0, 1], n: 1 }, { cloth: ['#4c4a26', '#6a5f35', '#3c4422', '#57452a'], cell: [1, 0, 1], n: 0.8 },
  { cloth: ['#2b3a22', '#3b4d2c', '#2f3320', '#4d5a35'], cell: [2, 3], n: 1 }, { cloth: ['#8a7646', '#a08a58', '#6d5f38', '#7d7a4a'], cell: [], n: 0 }], NMAT = [];
function netMaterial(v) {
  if (NMAT[v]) return NMAT[v];
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); let seed = 31 + v * 613; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, C = NETS[v].cloth;
  const wrap = (x, y, f) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { if (x + dx < -90 || x + dx > S + 90 || y + dy < -90 || y + dy > S + 90) continue; g.save(); g.translate(x + dx, y + dy); f(); g.restore(); } }; // (tiles)
  g.strokeStyle = '#4a4630'; g.lineWidth = 4; for (let k = -S; k <= S * 2; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + S, S); g.moveTo(k, 0); g.lineTo(k - S, S); g.stroke(); } // the meshes
  // garnish: strips of cloth cut into leaves along both edges, threaded through the meshes
  for (let i = 0; i < 74; i++) {
    const x = rnd() * S, y = rnd() * S, a = (rnd() < 0.5 ? 1 : -1) * Math.PI / 4 + (rnd() - 0.5) * 0.9, L = 60 + rnd() * 60, col = C[(rnd() * C.length) | 0], q = 0.78 + rnd() * 0.4, lv = Array.from({ length: 7 }, () => [rnd(), rnd(), rnd()]);
    wrap(x, y, () => { g.rotate(a); lv.forEach(([p, r, s], j) => { const u = (j / 6 - 0.5) * L, sd = j % 2 ? 1 : -1; g.save(); g.translate(u, sd * 6); g.rotate(sd * (0.7 + p * 0.7)); g.fillStyle = 'rgba(12,14,6,1)'; g.beginPath(); g.ellipse(15, 2, 21 + r * 8, 9 + s * 4, 0, 0, 7); g.fill();
      g.fillStyle = col; g.filter = `brightness(${q * (0.85 + s * 0.3)})`; g.beginPath(); g.moveTo(-4, -4); g.quadraticCurveTo(14, -15 - s * 5, 34 + r * 9, 0); g.quadraticCurveTo(14, 12 + s * 5, -4, 4); g.fill(); g.filter = 'none'; g.restore(); }); });
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', '{ vec2 q = vMapUv * 512.0; float lod = max(0.0, 0.5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))))); diffuseColor.a *= 1.0 + lod * 0.25; }\n#include <alphatest_fragment>').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  return NMAT[v] = m;
}
// the barrel as radii along its axis, from the mantlet to the muzzle (model units, gun frame)
const BP = 0.06;
export function barrelProfile(tank) {
  if (tank._bprof !== undefined) return tank._bprof; const M = tank.M; if (M.rocket || M.noGun || !tank.barrelMesh) return tank._bprof = null;
  const ax = M.gunPivot.x, ay = M.gunPivot.y, r = []; let zm = M.gunPivot.z + 0.3, z1 = M.muzzle.z; if (tank.mantletMesh) tank.mantletMesh.traverse(o => { if (o.isMesh) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); zm = Math.max(zm, o.geometry.boundingBox.max.z); } });
  const n = Math.ceil((z1 - zm) / BP) + 1; if (n < 6) return tank._bprof = null; const P = [0, 0, 0].map(() => new THREE.Vector3()), q = new THREE.Vector3();
  tank.barrelMesh.traverse(o => { if (!o.isMesh || o.userData.bush) return; const A = o.geometry.attributes.position, I = o.geometry.index, N = I ? I.count : A.count;
    for (let i = 0; i < N; i += 3) { for (let j = 0; j < 3; j++) P[j].fromBufferAttribute(A, I ? I.getX(i + j) : i + j); for (let e = 0; e < 3; e++) { const a = P[e], b = P[(e + 1) % 3], k = Math.max(1, Math.ceil(Math.abs(a.z - b.z) / BP)); for (let s = 0; s <= k; s++) { q.lerpVectors(a, b, s / k); const c = Math.round((q.z - zm) / BP); if (c >= 0 && c < n) r[c] = Math.max(r[c] || 0, Math.hypot(q.x - ax, q.y - ay)); } } } });
  let last = 0.08; for (let i = 0; i < n; i++) last = r[i] = Math.min(0.42, r[i] || last); return tank._bprof = { ax, ay, z0: zm, z1, r };
}
const NET_LEN = 1.5, NET_ALL = 1.75; // model units at size 1; from this size on it covers the whole barrel
export const netSize = NET_ALL + 0.05;
function netSpan(pr, b) { const a = pr.z0 + 0.04, e = pr.z1 - 0.3, s = b.s || 1; if (s >= NET_ALL) return [a, e]; const h = Math.min((e - a) / 2, NET_LEN * s / 2), c = Math.max(a + h, Math.min(e - h, b.z)); return [c - h, c + h]; }
// is this bush meant for the barrel? (a bush put on the tube in an older version is stored as one on the turret)
export function onBarrel(tank, b) {
  if (b.p === 'gun') return !!barrelProfile(tank); if (b.p !== 'turret') return false;
  const p = barrelProfile(tank); if (!p || b.z < p.z0 + 0.15) return false; const i = Math.max(0, Math.min(p.r.length - 1, Math.round((b.z - p.z0) / BP))); return Math.hypot(b.x - p.ax, b.y - p.ay) < p.r[i] + 0.16;
}
function makeNet(b, tank) {
  const pr = barrelProfile(tank), v = (b.v || 0) % VARIANTS, [za, zb] = netSpan(pr, b), key = ['net', tank.barrelMesh.children[0].geometry.uuid, v, za.toFixed(2), zb.toFixed(2), b.r || 0].join(); let G = GEOS.get(key);
  if (!G) {
    let seed = 77 + v * 131 + Math.round((b.r || 0) * 100); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, c) => a + rnd() * (c - a), zc = (za + zb) / 2, L = zb - za, SEG = 16, NZ = Math.max(4, Math.round(L / 0.075)), ties = Math.max(1, Math.round(L / 0.55)), ph = rr(0, 6), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    const tube = z => { let m = 0; const c = (z - pr.z0) / BP; for (let k = -2; k <= 2; k++) m = Math.max(m, pr.r[Math.max(0, Math.min(pr.r.length - 1, Math.round(c + k)))]); return m; };
    const tied = z => { const u = (z - za) / L * ties, f = u - Math.floor(u); return Math.sin(Math.PI * f); }; // 0 at a cord, 1 half-way between two
    // height of the net over the tube's axis: loose folds, sagging between the cords
    const R = (z, a) => { const k = tied(z), d = Math.max(0, -Math.cos(a)); return tube(z) + 0.014 + k * (0.024 + 0.014 * Math.sin(a * 3 + z * 7 + ph) + 0.012 * Math.sin(a * 5 - z * 11) + 0.06 * d * d) + 0.006 * Math.sin(z * 23 + a * 2); };
    const at = (z, a, h) => { const r = R(z, a) + h; return [Math.sin(a) * r, Math.cos(a) * r, z - zc]; }; // (a: 0 on top)
    { const pos = [], uv = [], nor = [], col = [], idx = [], tw = rr(0, 1), rounds = Math.max(1, Math.round(2 * Math.PI * (tube(zc) + 0.05) / 0.62));
      for (let i = 0; i <= NZ; i++) for (let j = 0; j <= SEG; j++) { const a = j / SEG * Math.PI * 2, ed = i === 0 ? -1 : i === NZ ? 1 : 0, z = za + L * i / NZ + ed * 0.05 * (0.5 + 0.5 * Math.sin(a * 4 + ph)), p = at(Math.max(za, Math.min(zb, z)), a, ed ? 0.01 : 0); p[2] = z - zc; pos.push(...p); uv.push((z - za) / 0.62 + tw, j / SEG * rounds);
        const sl = (R(Math.min(zb, z + 0.03), a) - R(Math.max(za, z - 0.03), a)) / 0.06, q = (R(z, a + 0.1) - R(z, a - 0.1)) / (0.2 * R(z, a)), n = new THREE.Vector3(Math.sin(a) - q * Math.cos(a), Math.cos(a) + q * Math.sin(a), -sl).normalize(), l = 1.3 * (0.66 + 0.34 * tied(z)) * (1 + 0.12 * Math.cos(a)); nor.push(n.x, n.y, n.z); col.push(l, l, l); }
      for (let i = 0; i < NZ; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, c = a + SEG + 1; idx.push(a, c, c + 1, a, c + 1, a + 1); }
      G = new THREE.BufferGeometry(); G.setAttribute('position', F(pos, 3)); G.setAttribute('uv', F(uv, 2)); G.setAttribute('normal', F(nor, 3)); G.setAttribute('color', F(col, 3)); G.setIndex(idx); G.computeBoundingSphere(); }
    { // sprays of leaves lying along the tube, and the cords
      const pos = [], uv = [], nor = [], col = [], idx = [], N = NETS[v], cnt = Math.round(L / 0.075 * N.n);
      for (let i = 0; i < cnt; i++) { const c = CELL[N.cell[i % N.cell.length]], z0 = za + L * ((i + rnd()) / cnt), dir = rnd() < 0.5 ? 1 : -1, a0 = i * 2.4 + rr(-0.5, 0.5), len = rr(0.24, 0.36), wd = len * 0.8, skew = rr(-0.5, 0.5), rise = rr(0.01, 0.07), br = rr(0.75, 1.1), s0 = pos.length / 3;
        for (let u = 0; u < 3; u++) for (let w = -1; w <= 1; w++) { const f = u / 2, z = Math.max(za - 0.08, Math.min(zb + 0.08, z0 + dir * (f - 0.4) * len)), r = tube(z) + 0.06, a = a0 + (w * wd / 2 + skew * f * len) / r * (r < 0.16 ? 0.75 : 1), h = 0.012 + rise * f + (w ? -0.004 : 0.014) + 0.004 * (i % 3), p = at(Math.max(za, Math.min(zb, z)), a, h); p[2] = z - zc; if (Math.cos(a) < -0.3) p[1] -= 0.05 * f; pos.push(...p); uv.push(c[0] + 0.5 * f, c[1] + 0.25 + w * 0.244); nor.push(Math.sin(a), Math.cos(a), dir * 0.2); const l = 1.45 * br * (0.65 + 0.35 * f) * (1 + 0.1 * Math.cos(a)); col.push(l * 1.05, l, l * 0.85); }
        for (let u = 0; u < 2; u++) for (let w = 0; w < 2; w++) { const a = s0 + u * 3 + w; idx.push(a, a + 3, a + 4, a, a + 4, a + 1); } }
      for (let k = 0; k <= ties; k++) { const z = Math.max(za + 0.03, Math.min(zb - 0.03, za + L * k / ties)), s0 = pos.length / 3; for (let j = 0; j <= 14; j++) for (const s of [-1, 0, 1]) { const a = j / 14 * Math.PI * 2, p = at(z, a, s ? 0.004 : 0.012); p[2] = z - zc + s * 0.011; pos.push(...p); uv.push(0.49 + 0.01 * s, 0.49 + 0.02 * (j % 2)); nor.push(Math.sin(a), Math.cos(a), s * 0.4); col.push(1.2, 1.15, 0.95); } for (let j = 0; j < 14; j++) for (let s = 0; s < 2; s++) { const a = s0 + j * 3 + s; idx.push(a, a + 3, a + 4, a, a + 4, a + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', F(pos, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('color', F(col, 3)); g.setIndex(idx); g.computeBoundingSphere(); G.userData.leaves = g; }
    G.userData.z = zc; G.addEventListener('dispose', () => G.userData.leaves.dispose()); GEOS.set(key, G);
  } else { GEOS.delete(key); GEOS.set(key, G); }
  bushMaterial(); const m = new THREE.Mesh(G, netMaterial(v)), l = new THREE.Mesh(G.userData.leaves, STILL); m.position.set(pr.ax, pr.ay, G.userData.z);
  for (const o of [m, l]) { o.castShadow = o.receiveShadow = true; o.userData.extra = true; o.userData.bush = b; } m.add(l); m.userData.net = true; return m;
}

const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3();
// one bush as a mesh in its frame (model coordinates of the hull or the turret); meshes: the plates it lies on
function makeBush(b, meshes) {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(b.nx || 0, b.ny ?? 1, b.nz || 0).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, b.r || 0)), s = b.s || 1, v = (b.v || 0) % VARIANTS;
  const key = [meshes.length ? meshes[0].geometry.uuid : 0, v, s, b.r || 0, b.x, b.y, b.z, b.nx, b.ny, b.nz].join(); let g = GEOS.get(key);
  if (g) GEOS.delete(key); else { const d = new THREE.Vector3(0, -1, 0).applyQuaternion(q.clone().invert()); g = bushGeometry(v, surface(meshes, new THREE.Matrix4().compose(new THREE.Vector3(b.x, b.y, b.z), q, ONE.setScalar(s))), d.x, d.z); }
  GEOS.set(key, g); if (GEOS.size > 160) { const [k, o] = GEOS.entries().next().value; GEOS.delete(k); o.dispose(); } // (one still in use is simply uploaded again)
  const m = new THREE.Mesh(g, bushMaterial()); m.position.set(b.x, b.y, b.z); m.quaternion.copy(q); m.scale.setScalar(s);
  m.castShadow = true; m.receiveShadow = true; m.userData.bush = b; m.userData.extra = true; return m;
}

// attach the bush list to a tank (Tank instance with frames.hull / frames.turret); returns the meshes
export function attachBushes(tank, list) {
  if (tank.bushMeshes) for (const m of tank.bushMeshes) m.parent && m.parent.remove(m);
  tank.bushMeshes = []; const U = tank.camoU; let n = 0; // (the paint shader darkens the plate under every bush)
  const own = gs => { const L = []; for (const g of gs) if (g) g.traverse(o => { if (o.isMesh && !o.userData.bush && !o.userData.extra && !o.userData.decal && !o.material.transparent && o.geometry.attributes.position) L.push(o); }); return L; };
  const plates = list && list.length ? { hull: own([tank.hullMesh, ...Object.values(tank.skirts || {}).filter(s => !s.gone).map(s => s.g)]), turret: own([tank.turretMesh]) } : null;
  for (const b of (list || []).slice(0, MAX_BUSHES)) {
    if (onBarrel(tank, b)) { const m = makeNet(b, tank); tank.barrelRecoil.add(m); tank.bushMeshes.push(m); continue; } if (b.p === 'gun') continue; // (a net for a gun this vehicle does not have)
    const fr = tank.frames[b.p === 'turret' ? 'turret' : 'hull']; if (!fr) continue;
    if (U && U.uBush && n < 24) U.uBush.value[n++].set(b.x, b.y, b.z, (b.p === 'turret' ? -1 : 1) * 0.85 * (b.s || 1));
    const m = makeBush(b, plates[b.p === 'turret' ? 'turret' : 'hull']); fr.add(m); tank.bushMeshes.push(m);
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
