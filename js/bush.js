// Bush camouflage: leafy branches the player places anywhere on the hull or turret in the garage.
// Each bush is a clump of crossed leaf cards (alpha-tested canvas texture, casts leafy shadows).
// Concealment: enemy crews see a bush-covered side much later, and not at all while the tank holds still,
// has not fired for a few seconds and shows them a side that is well covered with bushes.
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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// the leaf texture is baked from CC0 photo leaf sets (ambientCG LeafSet005 / LeafSet019: spruce twigs + leaves);
// the procedural canvas above stands in until it has loaded, or if it fails to load
export function bushMaterial() {
  if (MAT) return MAT;
  MAT = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, metalness: 0 });
  new THREE.TextureLoader().load('assets/tex/bush.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const old = MAT.map; MAT.map = t; MAT.needsUpdate = true; old.dispose(); });
  return MAT;
}

// a clump of leaf cards around the origin, base at y = 0, radius ~0.6 m, height ~0.8 m (before scaling)
function bushGeometry(v) {
  if (GEOS[v]) return GEOS[v];
  let seed = 101 + v * 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pos = [], uv = [], nor = [], idx = []; const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), n = new THREE.Vector3();
  const N = 13;
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.42, h = 0.05 + rnd() * 0.4;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, w = 0.55 + rnd() * 0.45, ht = 0.5 + rnd() * 0.4;
    e.set((rnd() - 0.5) * 0.9, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.9 + Math.sign(cx || 1) * r * 0.6); q.setFromEuler(e);
    const base = pos.length / 3;
    for (const [u, vv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      p.set((u - 0.5) * w, (vv - 0.35) * ht, 0).applyQuaternion(q); pos.push(cx + p.x, h + p.y, cz + p.z); uv.push(u, vv);
      n.set(cx, 0.6, cz).normalize(); nor.push(n.x, n.y, n.z); // normals point out of the clump: soft, even lighting
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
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
