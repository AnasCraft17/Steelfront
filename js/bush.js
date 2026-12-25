// Bush camouflage: leafy branches the player places anywhere on the hull or turret in the garage.
// Each bush is a clump of crossed leaf cards (alpha-tested canvas texture, casts leafy shadows).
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

// the leaf atlas is baked from CC0 photo leaf sets (ambientCG LeafSet019 spruce twigs, LeafSet005 / LeafSet013 leaves);
// the procedural canvas above stands in until it has loaded, or if it fails to load
export function bushMaterial() {
  if (MAT) return MAT;
  MAT = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, metalness: 0 });
  MAT.onBeforeCompile = sh => { Object.assign(sh.uniforms, LUX); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + LUX_PARS).replace('#include <lights_fragment_end>', translucent(0.5, 0.4)); };
  new THREE.TextureLoader().load('assets/tex/bush.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const old = MAT.map; MAT.map = t; MAT.needsUpdate = true; old.dispose(); });
  return MAT;
}

// a clump of leaf cards around the origin, base at y = 0, radius ~0.6 m, height ~0.8 m (before scaling)
// Atlas cells (assets/tex/bush.webp, 2x2): 0 spruce branch, 1 leafy twig, 2 round clump, 3 spruce + leaves.
// Branch cells run from the base (left edge) to the tip (right edge).
const CELL = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]]; // u0, v0 of each cell (v up)
// A bush like real cut camouflage: a dense clump of foliage in the middle and 16-20 cut branches that
// stick out from it in all directions, each a 3-segment strip that droops towards its tip and lies at its
// own roll angle (mostly flat, some on edge), so the outline is ragged instead of a ball.
function bushGeometry(v) {
  if (GEOS[v]) return GEOS[v];
  let seed = 101 + v * 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pos = [], uv = [], nor = [], idx = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), D = new THREE.Vector3(), H = new THREE.Vector3(), SD = new THREE.Vector3(), N = new THREE.Vector3(), UPv = new THREE.Vector3(0, 1, 0);
  const vert = (p, u, vv, n) => { pos.push(p.x, p.y, p.z); uv.push(u, vv); nor.push(n.x, n.y, n.z); };
  // core: three crossed upright clump cards and one lying on top
  for (let k = 0; k < 6; k++) {
    const [u0, v0] = CELL[2], w = 0.8 + rnd() * 0.3, top = k >= 4, ang = k * Math.PI / 4 + rnd() * 0.3, b0 = pos.length / 3;
    const ax = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)), up = top ? new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang)) : UPv.clone();
    const c = new THREE.Vector3((rnd() - 0.5) * 0.2, top ? 0.42 + (k - 4) * 0.12 : 0.32, (rnd() - 0.5) * 0.2);
    for (const [su, sv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.copy(c).addScaledVector(ax, (su - 0.5) * w).addScaledVector(up, (sv - 0.5) * w * (top ? 1 : 0.8)); N.set(P.x, 0.8, P.z).normalize(); vert(P, u0 + su * 0.5, v0 + sv * 0.5, N); }
    idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
  }
  // smaller leafy clumps around the core so the bush looks full, not like a star of single fronds
  for (let k = 0; k < 7; k++) {
    const [u0, v0] = CELL[2], w = 0.45 + rnd() * 0.3, a = rnd() * Math.PI * 2, r = 0.3 + rnd() * 0.35, b0 = pos.length / 3;
    const c = new THREE.Vector3(Math.cos(a) * r, 0.12 + rnd() * 0.35, Math.sin(a) * r), ang = rnd() * Math.PI;
    const ax = new THREE.Vector3(Math.cos(ang), (rnd() - 0.5) * 0.6, Math.sin(ang)).normalize(), up = new THREE.Vector3(-Math.sin(ang) * 0.5, 1, Math.cos(ang) * 0.5).normalize();
    for (const [su, sv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.copy(c).addScaledVector(ax, (su - 0.5) * w).addScaledVector(up, (sv - 0.5) * w); N.set(c.x, 0.7, c.z).normalize(); vert(P, u0 + su * 0.5, v0 + sv * 0.5, N); }
    idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
  }
  // cut branches
  const NB = 16 + Math.floor(rnd() * 5);
  for (let i = 0; i < NB; i++) {
    const [u0, v0] = CELL[[0, 1, 3, 0, 3][Math.floor(rnd() * 5)]];
    const inner = i % 2 === 1; // every other branch is a shorter one closer in, to fill the bush
    const az = (i / NB) * Math.PI * 2 * 2 + (rnd() - 0.5) * 0.7, len = (inner ? 0.5 : 0.8) + rnd() * 0.55, w = 0.55 + rnd() * 0.3;
    let pitch = -0.15 + rnd() * 0.75; const droop = 0.18 + rnd() * 0.3;
    const roll = rnd() < 0.7 ? (rnd() - 0.5) * 1.0 : (rnd() < 0.5 ? 1 : -1) * (1.0 + rnd() * 0.5);
    D.set(Math.sin(az), 0, Math.cos(az)); H.set(Math.cos(az), 0, -Math.sin(az));
    SD.copy(H).multiplyScalar(Math.cos(roll)).addScaledVector(UPv, Math.sin(roll)); // width direction of the strip
    P.set((rnd() - 0.5) * 0.25, 0.15 + rnd() * 0.3, (rnd() - 0.5) * 0.25);
    const b0 = pos.length / 3, SEG = 3;
    for (let k = 0; k <= SEG; k++) {
      T.copy(D).multiplyScalar(Math.cos(pitch)).addScaledVector(UPv, Math.sin(pitch));
      N.crossVectors(T, SD).normalize(); if (N.y < 0) N.negate(); N.lerp(new THREE.Vector3(D.x * 0.4, 0.7, D.z * 0.4), 0.5).normalize();
      const u = u0 + 0.5 * k / SEG, half = w * 0.5 * (1 - 0.25 * k / SEG);
      vert(P.clone().addScaledVector(SD, -half), u, v0, N); vert(P.clone().addScaledVector(SD, half), u, v0 + 0.5, N);
      if (k < SEG) { P.addScaledVector(T, len / SEG); pitch -= droop; }
    }
    for (let k = 0; k < SEG; k++) { const a0 = b0 + k * 2; idx.push(a0, a0 + 2, a0 + 3, a0, a0 + 3, a0 + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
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
  tank.bushMeshes = [];
  for (const b of (list || []).slice(0, MAX_BUSHES)) {
    const fr = tank.frames[b.p === 'turret' ? 'turret' : 'hull']; if (!fr) continue;
    const m = makeBush(b); fr.add(m); tank.bushMeshes.push(m);
  }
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
