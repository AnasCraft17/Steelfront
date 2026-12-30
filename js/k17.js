// The office of K17 Project Studio: one of the map's panel blocks (same place, walls and height as before, so nothing changes for driving,
// shells or online players) in white and charcoal, with the studio's name on the roof, its mark on both end walls and lights behind the windows at night.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const S = 512, uNight = { value: 0 };
export const k17Night = (on, k = 1) => { uNight.value = on ? k : 0; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const texOf = (c, from) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (from) { t.flipY = from.flipY; t.wrapS = from.wrapS; t.wrapT = from.wrapT; } return t; };

// the facade's own picture: brick red, orange and brown become charcoal, the panels a clean white; and a second one with only the windows
function facade(m) {
  const n = m.clone(), im = m.map.image, [c, X] = canvas(S, S), [e, Y] = canvas(S, S); X.drawImage(im, 0, 0, S, S);
  Y.fillStyle = '#000'; Y.fillRect(0, 0, S, S);
  for (const y of [120, 170, 374, 418, 470]) for (let k = 0; k < 9; k++) { const x = 41 + k * 39.2; Y.drawImage(c, x, y, 22, 28, x, y, 22, 28); } // (where the windows are in the picture)
  const D = X.getImageData(0, 0, S, S), d = D.data;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], l = 0.3 * r + 0.59 * g + 0.11 * b, q = Math.min(1, Math.max(0, (r - b * 1.12) / 26)); // how reddish
    d[i] = r + (l * 0.34 + 14 - r) * q; d[i + 1] = g + (l * 0.35 + 15 - g) * q; d[i + 2] = b + (l * 0.38 + 18 - b) * q; }
  X.putImageData(D, 0, 0);
  n.map = texOf(c, m.map); if (n.bumpMap) n.bumpMap = n.map; n.color = new THREE.Color(0.92, 0.93, 0.95); n.roughness = 0.8; n.emissiveMap = texOf(e, m.map); n.emissive = new THREE.Color(1, 1, 1);
  n.onBeforeCompile = sh => { sh.uniforms.uNight = uNight;
    // a window's number: the storey (the picture lies on its side: its nine columns are the storeys), its row in the picture, and the side of the house
    sh.vertexShader = 'varying vec4 vWin;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = vec4(uv * 512.0, position.xz);');
    sh.fragmentShader = 'uniform float uNight; varying vec4 vWin; float winH(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float v = vWin.y, c = v < 160.0 ? 1.0 : v < 300.0 ? 2.0 : v < 408.0 ? 3.0 : v < 456.0 ? 4.0 : 5.0; vec3 q = vec3(floor((vWin.x - 32.0) / 39.2), c, (vWin.z > 0.0 ? 1.0 : 0.0) + (vWin.w > 0.0 ? 2.0 : 0.0)); float r = winH(q), s = winH(q + 5.0);
        totalEmissiveRadiance *= (s > 0.86 ? vec3(0.45, 0.65, 1.0) : s > 0.45 ? vec3(1.0, 0.8, 0.55) : vec3(1.0, 0.64, 0.34)) * step(0.42, r) * (1.0 + 2.2 * winH(q + 9.0)) * uNight; }`); };
  n.customProgramCacheKey = () => 'k17'; return n;
}
// a board with white writing on black, lit from inside at night
function board(w, h) {
  const [c, X] = canvas(w, h); X.fillStyle = '#0b0c0e'; X.fillRect(0, 0, w, h); const t = texOf(c);
  const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, roughness: 0.55, metalness: 0.1 });
  m.onBeforeCompile = sh => { sh.uniforms.uNight = uNight; sh.fragmentShader = 'uniform float uNight;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.15 * uNight;'); };
  m.customProgramCacheKey = () => 'k17b'; return { m, X, t, w, h };
}
const plain = g => { const q = g.index ? g.toNonIndexed() : g; return q; };
// parts: the block's own { g, m } list. Returns the list of the office
export function k17Parts(parts) {
  const out = parts.map(p => ({ g: p.g, m: p.m.map ? facade(p.m) : p.m })), bb = new THREE.Box3(); for (const p of parts) { p.g.computeBoundingBox(); bb.union(p.g.boundingBox); }
  const name = board(2048, 256), mark = board(512, 512), steel = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.6, metalness: 0.5 }), top = roofY(parts), L = 25, H = L / 8, y = top + 1.9 + H / 2, zc = -1.3, fr = [];
  // the name: a box on posts, to be read from both sides
  const a = new THREE.PlaneGeometry(L, H), b = a.clone(); a.translate(0, y, zc + 0.36); b.rotateY(Math.PI); b.translate(0, y, zc - 0.36); out.push({ g: merge([a, b]), m: name.m });
  const box = (w, h, d, x, Y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, Y, z); fr.push(g); };
  box(L + 0.3, H + 0.3, 0.68, 0, y, zc); for (let i = -3; i <= 3; i++) { box(0.18, 2.4, 0.18, i * 3.8, top + 0.9, zc); }
  // the mark high on both blind end walls
  const M = 7.4, my = 23, ends = []; for (const s of [-1, 1]) { const x = s > 0 ? bb.max.x : bb.min.x, g = new THREE.PlaneGeometry(M, M); g.rotateY(s * Math.PI / 2); g.translate(x + s * 0.32, my, zc); ends.push(g); box(0.3, M + 0.3, M + 0.3, x + s * 0.15, my, zc); }
  out.push({ g: merge(ends), m: mark.m }, { g: merge(fr), m: steel });
  const im = new Image(); im.onload = () => { // the logo picture (640 px): the mark above, the name below
    name.X.drawImage(im, 12, 484, 616, 58, 64, 128 - 90, 1920, 180); mark.X.drawImage(im, 128, 34, 384, 384, 24, 24, 464, 464); name.t.needsUpdate = mark.t.needsUpdate = true; }; im.src = 'assets/ui/k17.webp';
  for (const p of out) p.g.computeBoundingSphere(); return out;
}
const merge = l => mergeGeometries(l.map(plain), false);
// the height of the flat roof: of the level surfaces above 20 m the one with the largest area
function roofY(parts) {
  const A = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const { g } of parts) { const P = g.attributes.position; for (let i = 0; i + 2 < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); n.subVectors(b, a).cross(c.sub(a)); const s = n.length();
    if (a.y > 20 && s && n.y / s > 0.98) { const k = Math.round(a.y * 5) / 5; A.set(k, (A.get(k) || 0) + s); } } }
  let y = 28, m = 0; for (const [k, s] of A) if (s > m) { m = s; y = k; } return y;
}
