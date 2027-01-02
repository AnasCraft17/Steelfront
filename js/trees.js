// The trees of the map. Near ones are real models (tapering trunk, limbs, boughs of photographed leaves and needles);
// farther ones are one picture each of the very same model (assets/tex/tree_far.webp, baked by tools/bake_trees.mjs),
// turned towards the camera. Between the two a tree dissolves from one into the other, so nothing pops.
// All geometry has height 1 with the foot at y = 0; an instance is scaled by the tree's height.
import * as THREE from 'three';
import { LUX, LUX_PARS, translucent } from './lux.js';
import { CellIM } from './gfx.js';
import { LAYOUT } from './terrain.js';

const WILD = !!(LAYOUT && LAYOUT.WILD);
export const VARS = WILD ? 6 : 4;            // 0, 1 conifer, 2, 3 broadleaf, 4, 5 tall pine with a bare red trunk (third map only)
export const HALF_W = [0.3, 0.3, 0.46, 0.46, 0.2, 0.2]; // half the width of a far picture, in tree heights
export const Y0 = -0.02, Y1 = 1.04;
const FADE = 0.14;                           // the last part of the near range is the crossing
// near range (m) and most near trees, by texture quality
const NEAR = [[42, 34], [62, 70], [90, 130]];
export const treeVar = t => (t.type === 'pine' ? 0 : t.type === 'scots' ? 4 : 2) + (t.v || 0);

// ---------------------------------------------------------------- models
const GEO = [];
export function treeGeometry(v) {
  if (GEO[v]) return GEO[v];
  let seed = 71 + v * 613; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const pos = [], uv = [], nor = [], col = [], idx = [], V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), scots = v > 3, pine = v < 2 || scots;
  const vert = (p, u, w, n, l, warm = 0) => { pos.push(p.x, p.y, p.z); uv.push(u, w); nor.push(n.x, n.y, n.z); col.push(l * (1 + warm), l, l * (1 - warm)); return pos.length / 3 - 1; };
  // trunk or limb: the bark picture is mirrored from ring to ring and round the trunk, so it never shows a seam
  const bu = pine ? 0.5 : 0.75, tube = (pts, r0, r1, sides, light) => {
    let last = null; pts.forEach((p, i) => {
      const t = (pts[i + 1] || p).clone().sub(pts[i - 1] || p).normalize(), a = V(1, 0, 0).addScaledVector(t, -t.x).normalize(), b = t.clone().cross(a), f = i / (pts.length - 1), R = r0 + (r1 - r0) * f, ring = [];
      for (let k = 0; k < sides; k++) { const q = k * Math.PI * 2 / sides, n = a.clone().multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q)), foot = p.y < 0.02 && i === 0 ? 1.45 : 1; ring.push(vert(p.clone().addScaledVector(n, R * foot), bu + 0.01 + 0.23 * Math.abs(1 - 2 * k / sides), 0.26 + 0.23 * (i % 2), n, light(p), scots ? 0.46 * Math.min(1, p.y * 2.4) : 0)); }
      if (last) for (let k = 0; k < sides; k++) { const m = (k + 1) % sides; idx.push(last[k], ring[m], ring[k], last[k], last[m], ring[m]); } last = ring;
    });
  };
  // a bough: 3 rows x (edge, middle, edge), folded along the middle and bending on its way out
  const card = (p0, dir, L, W, cell, o) => {
    const d = dir.clone().normalize(), p = p0.clone(), rows = [], [u0, v0, us, vs] = cell, flip = rnd() < 0.5, br = rr(0.85, 1.12), warm = rr(-0.04, 0.06);
    let side = d.clone().cross(Y); if (side.lengthSq() < 0.02) side.set(1, 0, 0); side.normalize().applyAxisAngle(d, o.roll); if (o.side) side.copy(o.side);
    for (let i = 0; i < 3; i++) {
      const up = side.clone().cross(d).normalize(); if (up.y < 0 && pine) up.negate(); const row = [];
      for (const s of [-1, 0, 1]) { const q = p.clone().addScaledVector(side, s * W / 2 * Math.cos(o.fold)).addScaledVector(up, -Math.abs(s) * W / 2 * Math.sin(o.fold)); row.push(vert(q, u0 + us * i / 2, v0 + vs * (0.5 + (flip ? -s : s) * 0.49), o.nrm(q, up), o.light(q) * br, warm)); }
      rows.push(row); p.addScaledVector(d, L / 2); d.y += o.bend; d.normalize();
    }
    for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], e = rows[i + 1][k + 1]; idx.push(a, c, e, a, e, b); }
  };
  if (scots) {
    // a tall trunk, bare for more than half its height, grey at the foot and red above; a loose crown of upturned boughs
    const bend = v === 5 ? 0.02 : -0.014, at = y => V(Math.sin(y * 3.1) * bend, y, Math.cos(y * 2.3) * bend * 0.6 - bend * 0.6), base = v === 5 ? 0.6 : 0.54;
    tube([at(-0.02), at(0.12), at(0.32), at(0.52), at(0.72), at(0.88), at(0.97)], 0.0145, 0.003, 6, p => 0.85 + 0.75 * Math.min(1, p.y * 1.8) - 0.5 * Math.max(0, p.y - 0.6));
    for (let i = 0; i < 5; i++) { const y = 0.3 + i * 0.055, a = i * 2.4, p = at(y); tube([p, p.clone().add(V(Math.sin(a) * 0.035, 0.004, Math.cos(a) * 0.035))], 0.0028, 0.001, 3, () => 0.55); } // dead stubs
    const R = y => 0.165 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * (y - base) / (1.02 - base)))), 0.7), light = q => (0.55 + 0.85 * Math.min(1, Math.hypot(q.x, q.z) / 0.15)) * (0.62 + 0.5 * (q.y - base) / (1 - base));
    const nrm = (q, up) => V(q.x, 0, q.z).normalize().multiplyScalar(0.7).addScaledVector(Y, 0.6).addScaledVector(up, 0.3).normalize();
    let az = v; for (let k = 0, y = base; y < 0.97; k++, y += 0.045) { az += 0.9; const n = 6; for (let i = 0; i < n; i++) { if (rnd() < 0.12) continue; const a = az + i / n * Math.PI * 2 + rr(-0.4, 0.4), L = R(y) * rr(0.75, 1.25) + 0.02, el = rr(-0.05, 0.55), p = at(y + rr(-0.02, 0.02));
      card(p.addScaledVector(V(Math.sin(a), 0, Math.cos(a)), L * 0.15), V(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)), L, L * 0.95 + 0.03, i % 2 ? [0, 0, 0.5, 0.5] : [0.5, 0, 0.5, 0.25], { roll: rr(-0.6, 0.6), fold: rr(0.3, 0.8), bend: rr(0.05, 0.3), light, nrm }); } }
  } else if (pine) {
    const slim = v === 1, RM = slim ? 0.19 : 0.235, base = slim ? 0.13 : 0.17, R = y => RM * Math.pow(Math.max(0, 1 - (y - base) / (1 - base)), 0.82) * (y < base + 0.08 ? 0.86 : 1) + 0.012;
    tube([V(0, -0.02, 0), V(0.003, 0.09, 0.002), V(-0.004, 0.25, 0.004), V(0.002, 0.5, -0.003), V(0, 0.75, 0), V(0, 0.985, 0)], 0.0165, 0.002, 6, p => 0.75 - 0.3 * Math.min(1, Math.max(0, p.y - 0.1) * 5));
    const light = q => { const r = Math.hypot(q.x, q.z) / (R(q.y) + 0.01); return (0.5 + 1.0 * Math.min(1, r * r)) * (0.8 + 0.38 * q.y); };
    const nrm = (q, up) => V(q.x, 0, q.z).normalize().multiplyScalar(0.8).addScaledVector(Y, 0.45).addScaledVector(up, 0.4).normalize();
    let y = base, az = 0; for (let k = 0; y < 0.955; k++) { // whorls, closer together towards the top
      const f = (y - base) / (1 - base), n = f > 0.8 ? 5 : f > 0.5 ? 6 : 7; az += 0.55;
      for (let i = 0; i < n; i++) { const a = az + i / n * Math.PI * 2 + rr(-0.22, 0.22), L = R(y) * rr(0.86, 1.2), el = -0.28 + 0.95 * f * f + rr(-0.1, 0.1), big = rnd() < 0.6;
        card(V(0, y + rr(-0.03, 0.03), 0), V(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)), L, L * (big ? 0.95 : 1.05) + 0.02, big ? [0, 0, 0.5, 0.5] : [0.5, 0, 0.5, 0.25], { roll: rr(-0.45, 0.45), fold: rr(0.45, 0.95), bend: rr(-0.02, 0.16), light, nrm }); }
      y += 0.062 - 0.028 * f;
    }
    for (let i = 0; i < 3; i++) { const a = i * 2.1; card(V(0, 0.9, 0), V(Math.sin(a) * 0.12, 1, Math.cos(a) * 0.12), 0.115, 0.05, [0.5, 0, 0.5, 0.25], { roll: a, fold: 0.2, bend: 0, light, nrm }); }
  } else {
    // a crown of several rounded masses of leaves, each on a limb of its own
    const tall = v === 3, lobes = tall
      ? [[0, 0.8, 0.02, 0.2], [0.17, 0.62, 0.06, 0.19], [-0.15, 0.64, 0.1, 0.18], [0.02, 0.6, -0.18, 0.19], [0.06, 0.5, 0.17, 0.17], [-0.14, 0.47, -0.06, 0.16], [0, 0.62, 0, 0.17]]
      : [[0.03, 0.77, -0.03, 0.22], [0.23, 0.6, 0.05, 0.2], [-0.21, 0.63, 0.09, 0.21], [0.02, 0.57, 0.23, 0.19], [-0.05, 0.59, -0.23, 0.2], [0.15, 0.5, -0.15, 0.16], [0, 0.6, 0, 0.19]];
    const fork = V(0.012, 0.33, -0.008), mid = V(0, 0.6, 0);
    tube([V(0, -0.02, 0), V(0.006, 0.1, 0.004), V(-0.004, 0.22, 0.002), fork], 0.031, 0.021, 7, () => 0.8);
    const light = q => { let o = 9; for (const l of lobes) o = Math.min(o, Math.hypot(q.x - l[0], q.y - l[1], q.z - l[2]) / l[3]); const e = Math.hypot(q.x / 0.38, (q.y - 0.6) / 0.38, q.z / 0.38); return (0.52 + 0.86 * Math.min(1, e * e)) * (0.72 + 0.28 * Math.min(1, o)) * (0.72 + 0.4 * Math.max(0, Math.min(1, (q.y - 0.3) / 0.6))); };
    lobes.forEach((l, li) => {
      const c = V(l[0], l[1], l[2]), out = V(l[0], l[1] - 0.5, l[2]); if (li < 6) tube([fork.clone(), fork.clone().lerp(c, 0.5).add(V(0, -0.03, 0)), c.clone().addScaledVector(out.normalize(), l[3] * 0.4)], 0.015, 0.003, 4, p => 0.6);
      const nrm = (q, up) => q.clone().sub(c).normalize().multiplyScalar(0.6).add(q.clone().sub(mid).normalize().multiplyScalar(0.6)).addScaledVector(Y, 0.2).normalize();
      const N = li === 6 ? 7 : 14; for (let i = 0; i < N; i++) { // spread evenly over the ball (golden angle)
        const y = 1 - (i + 0.5) / N * 1.75, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4 + li, d = V(Math.cos(a) * r, y, Math.sin(a) * r), L = l[3] * rr(1.1, 1.4);
        // two of three lie on the ball like shingles, the third sticks out of it
        const flat = i % 3 < 2, tan = V(-d.y * Math.cos(a), r + 0.2, -d.y * Math.sin(a)).normalize().applyAxisAngle(d, rr(-1.6, 1.6)), at = flat ? c.clone().addScaledVector(d, l[3] * rr(0.62, 0.85)).addScaledVector(tan, -L * 0.5) : c.clone().addScaledVector(d, l[3] * rr(-0.1, 0.05));
        const side = flat ? tan.clone().cross(d.clone().addScaledVector(V(rr(-1, 1), rr(-1, 1), rr(-1, 1)), 0.35)).normalize() : null;
        card(at, flat ? tan : d.clone().addScaledVector(V(rr(-1, 1), rr(-1, 1), rr(-1, 1)), 0.4), L, L * rr(1.05, 1.3), [rnd() < 0.5 ? 0 : 0.5, 0.5, 0.45, 0.5], { side, roll: rr(-1.5, 1.5), fold: rr(0.15, 0.5) * (flat ? 1 : rnd() < 0.5 ? 1 : -1), bend: rr(-0.25, 0), light, nrm });
      }
    });
  }
  const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', F(pos, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('color', F(col, 3));
  g.setIndex(idx); g.computeBoundingSphere(); return GEO[v] = g;
}

// ---------------------------------------------------------------- materials
const U = { uCam: { value: new THREE.Vector3() }, uNear: { value: 60 }, uTime: { value: 0 } };
const FADE_FRAG = far => `{ float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (${far ? 'vFade <= n' : 'vFade > n'}) discard; }`;
const FADE_VERT = `float d = distance(ip.xz, uCam.xz); vFade = clamp((d - uNear * ${(1 - FADE).toFixed(2)}) / (uNear * ${FADE.toFixed(2)}), 0.0, 1.0);`;
const LEAF_ALPHA = size => `{ vec2 q = vMapUv * ${size}; float lod = max(0.0, 0.5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))))); diffuseColor.a *= 1.0 + lod * 0.25; }
#include <alphatest_fragment>`;
function patchNear(sh) {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uCam; uniform float uNear, uTime; varying float vFade;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
vFade = 0.0;
#ifdef USE_INSTANCING
{ vec3 ip = instanceMatrix[3].xyz; ${FADE_VERT}
  // the wind bends the tree a little, more towards the top, and stirs every bough on its own
  float sw = sin(uTime * 1.1 + ip.x * 0.11 + ip.z * 0.07) * 0.6 + sin(uTime * 2.1 + ip.z * 0.3) * 0.25, h = position.y * position.y, r = length(position.xz);
  transformed.x += sw * 0.012 * h + sin(uTime * 2.7 + position.y * 23.0 + position.z * 17.0 + ip.x) * 0.012 * r; transformed.z += sw * 0.008 * h; transformed.y += sin(uTime * 2.2 + position.x * 21.0 + position.z * 15.0 + ip.z) * 0.02 * r; }
#endif`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('#include <alphatest_fragment>', LEAF_ALPHA('1024.0') + '\n' + FADE_FRAG(false));
}
// far picture: instanceMatrix holds the foot in its last column, the height in [1][1] and the picture (0..2 VARS - 1, + 2 VARS mirrored) in [2][0]
function patchFar(sh) {
  Object.assign(sh.uniforms, U);
  const hw = HALF_W.map(w => w.toFixed(3));
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uCam; uniform float uNear, uTime; varying float vFade; vec3 tW, tN;')
    .replace('#include <uv_vertex>', `
{ vec3 ip = instanceMatrix[3].xyz; float h = instanceMatrix[1][1], k = floor(instanceMatrix[2][0] + 0.5), mir = step(${(VARS * 2 - 0.5).toFixed(1)}, k); k -= mir * ${(VARS * 2).toFixed(1)}; float c = mod(k, ${VARS.toFixed(1)}), row = floor(k / ${VARS.toFixed(1)});
  ${FADE_VERT}
  vec2 f = normalize(uCam.xz - ip.xz + vec2(1e-3, 0.0)); vec3 rt = vec3(f.y, 0.0, -f.x);
  float hw = c < 1.5 ? ${hw[0]} : c < 3.5 ? ${hw[2]} : ${hw[4]}, sw = sin(uTime * 1.1 + ip.x * 0.11 + ip.z * 0.07) * 0.007 * position.y * position.y;
  tW = ip + rt * (position.x * hw + sw) * h + vec3(0.0, mix(${Y0.toFixed(3)}, ${Y1.toFixed(3)}, position.y) * h, 0.0);
  tN = normalize(rt * position.x * 0.85 + vec3(f.x, 0.0, f.y) * 0.55 + vec3(0.0, 0.25 + 0.35 * position.y, 0.0));
  float uu = position.x * (1.0 - 2.0 * mir) * 0.5 + 0.5; vMapUv = vec2((c + 0.004 + uu * 0.992) / ${VARS.toFixed(1)}, 0.5 * (1.0 - row) + (0.004 + position.y * 0.992) * 0.5); }`)
    .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize((viewMatrix * vec4(tN, 0.0)).xyz);')
    .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(tW, 1.0); gl_Position = projectionMatrix * mvPosition;')
    .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(tW, 1.0);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('#include <alphatest_fragment>', LEAF_ALPHA('vec2(1024.0)') + '\n' + FADE_FRAG(true));
}
function load(file, mats) {
  const px = new THREE.DataTexture(new Uint8Array([40, 48, 28, 255]), 1, 1); px.colorSpace = THREE.SRGBColorSpace; px.needsUpdate = true; for (const m of mats) m.map = px; // until it has loaded
  if (typeof Image === 'undefined') return;
  new THREE.TextureLoader().load(file, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; for (const m of mats) { m.map = t; m.needsUpdate = true; } });
}
let MATS = null;
export function treeMaterials() {
  if (MATS) return MATS;
  const make = (patch, key, vc) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: vc, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.88, metalness: 0 });
    m.onBeforeCompile = sh => { patch(sh); Object.assign(sh.uniforms, LUX);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + LUX_PARS).replace('#include <lights_fragment_end>', translucent(0.5, 0.5))
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal + vec3(0.0, 0.0, 1e-4)); vec3 nonPerturbedNormal = normal;'); };
    m.customProgramCacheKey = () => key;
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.45, side: THREE.DoubleSide }); d.onBeforeCompile = patch; d.customProgramCacheKey = () => key + 'D';
    return [m, d];
  };
  const [near, nearD] = make(patchNear, 'treeN', true), [far, farD] = make(patchFar, 'treeF', false);
  load('assets/tex/tree.webp', [near, nearD]); load(WILD ? 'assets/tex/tree_far6.webp' : 'assets/tex/tree_far.webp', [far, farD]);
  return MATS = { near, nearD, far, farD };
}

// ---------------------------------------------------------------- all trees of a world
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), SINK = 0.15;
export class Trees extends THREE.Group {
  constructor(trees, gfx, maxDist) {
    super(); this.trees = trees; this.gfx = gfx; this.time = U.uTime; const M = treeMaterials(), q = new THREE.PlaneGeometry(2, 1); q.translate(0, 0.5, 0);
    for (const t of trees) t.v = (t.idx * 7 + (t.rot * 10 | 0)) % 2;
    this.far = new CellIM(q, M.far, gfx.shadows ? 96 : 192, maxDist); for (const t of trees) t.fidx = this.far.alloc(t.x, t.z); this.far.build(); this.far.castShadow = true;
    for (const c of this.far.list) c.im.customDepthMaterial = M.farD;
    for (const t of trees) { this.far.setColorAt(t.fidx, t.tint); this.place(t, true); }
    this.far.instanceMatrix.needsUpdate = true; this.far.computeBoundingSphere(); for (const c of this.far.list) if (c.im.boundingSphere) c.im.boundingSphere.radius += 6; this.add(this.far);
    const cap = NEAR[2][1]; this.near = Array.from({ length: VARS }, (_, v) => { const im = new THREE.InstancedMesh(treeGeometry(v), M.near, cap); im.setColorAt(0, new THREE.Color(1, 1, 1)); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.customDepthMaterial = M.nearD; this.add(im); return im; });
    this.pick = [];
  }
  place(t, alive) { _m.makeScale(alive ? t.h : 0, alive ? t.h : 0, alive ? 1 : 0); _m.elements[8] = alive ? treeVar(t) + ((t.idx >> 1) % 2) * VARS + ((t.idx >> 2) % 2) * VARS * 2 : 0; _m.elements[10] = 0; _m.setPosition(t.x, t.y - SINK, t.z); this.far.setMatrixAt(t.fidx, _m); }
  fell(t) { this.place(t, false); this.far.instanceMatrix.needsUpdate = true; }
  // the same tree as a mesh of its own (one that falls), foot at the origin
  single(t) { const M = treeMaterials(), m = new THREE.Mesh(treeGeometry(treeVar(t)), M.near); m.customDepthMaterial = M.nearD; m.scale.setScalar(t.h); m.rotation.y = t.rot; m.castShadow = true; m.receiveShadow = true; return m; }
  cull(cam, vc, fov = 50) {
    this.far.cull(cam, vc);
    const [R0, CAP] = NEAR[Math.max(0, Math.min(2, this.gfx.texture | 0))], zoom = Math.max(1, 0.4663 / Math.tan(fov * Math.PI / 360)); // a sight brings trees closer
    let R = Math.min(420, R0 * zoom); const L = this.pick; L.length = 0;
    const c0 = this.cand; if (!c0 || Math.abs(c0.x - cam.x) + Math.abs(c0.z - cam.z) > 24 || c0.R < R || c0.n !== this.trees.length) { const q = R + 26, l = []; for (const t of this.trees) { const dx = t.x - cam.x, dz = t.z - cam.z; if (dx * dx + dz * dz < q * q) l.push(t); } this.cand = { x: cam.x, z: cam.z, R, n: this.trees.length, l }; } // (the trees of the neighbourhood, looked up anew every 24 m)
    for (const t of this.cand.l) { if (!t.alive) continue; const dx = t.x - cam.x, dz = t.z - cam.z, d = dx * dx + dz * dz; if (d < R * R && (!vc || vc.sphere(_p.set(t.x, t.y + t.h / 2, t.z), t.h * 0.55, t.h))) { t._d = d; L.push(t); } }
    if (L.length > CAP) { L.sort((a, b) => a._d - b._d); R = Math.sqrt(L[CAP]._d); L.length = CAP; }
    U.uCam.value.copy(cam); U.uNear.value = R;
    for (const im of this.near) im.count = 0;
    for (const t of L) { const im = this.near[treeVar(t)], i = im.count++; im.setMatrixAt(i, _m.compose(_p.set(t.x, t.y - SINK, t.z), _q.setFromAxisAngle(UP, t.rot), _s.setScalar(t.h))); im.setColorAt(i, t.tint); }
    for (const im of this.near) { im.visible = im.count > 0; if (im.count) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } }
  }
}
