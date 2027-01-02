// Procedural look: tileable surface textures, splatted terrain material, GPU grass, better trees,
// animated water, smoke sprite and an optional post-processing chain. Everything is generated at boot,
// so the APK needs no extra image files.
import * as THREE from 'three';
import { LUX, LUX_PARS, CAUSTICS, WATER_LEVEL, translucent, reliefPixels, reliefTexture, LightPass } from './lux.js';

// ---------------------------------------------------------------- tileable noise
const PERM = new Uint8Array(512);
{ let s = 977; const p = []; for (let i = 0; i < 256; i++) p.push(i); for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
const fade = t => t * t * (3 - 2 * t);
function tnoise(x, y, per) { // value noise that repeats every `per` lattice cells
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const a0 = ((xi % per) + per) % per, b0 = ((yi % per) + per) % per, a1 = (a0 + 1) % per, b1 = (b0 + 1) % per;
  const h = (a, b) => PERM[PERM[a & 255] + (b & 255)] / 255;
  const u = fade(xf), v = fade(yf);
  const A = h(a0, b0), B = h(a1, b0), C = h(a0, b1), D = h(a1, b1);
  return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v;
}
export function tfbm(x, y, per, oct = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * tnoise(x * f, y * f, per * f); n += a; f *= 2; a *= 0.5; } return s / n; }
let rs = 12345; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;

function canvas(s) { const c = document.createElement('canvas'); c.width = c.height = s; return c; }
function toTex(c, srgb = true, aniso = 4) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
// fill a canvas pixel by pixel from f(u,v) -> [r,g,b] (0..255)
function paint(s, f) {
  const c = canvas(s), g = c.getContext('2d'), im = g.createImageData(s, s), d = im.data;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const o = (y * s + x) * 4, col = f(x / s, y / s, x, y); d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = col[3] === undefined ? 255 : col[3]; }
  g.putImageData(im, 0, 0); return c;
}
const clamp255 = v => Math.max(0, Math.min(255, v));
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// strokes drawn with wrap-around so the texture tiles
function wrapDraw(g, s, fn) { for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) { g.save(); g.translate(dx, dy); fn(g); g.restore(); } }

// draw a photo into a texture canvas, scaled to it, with each colour channel's mean matched to what was there
function meanRGB(g, s) { const d = g.getImageData(0, 0, s, s).data, m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; } const n = d.length / 4; return m.map(v => v / n); }
function photoInto(c, url, done) {
  if (typeof Image === 'undefined') return;
  const img = new Image();
  img.onload = () => {
    const s = c.width, g = c.getContext('2d', { willReadFrequently: true }), want = meanRGB(g, s);
    g.drawImage(img, 0, 0, s, s);
    const im = g.getImageData(0, 0, s, s), d = im.data, have = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) { have[0] += d[i]; have[1] += d[i + 1]; have[2] += d[i + 2]; }
    const k = have.map((v, i) => want[i] / Math.max(1, v / (d.length / 4)));
    for (let i = 0; i < d.length; i += 4) { d[i] = Math.min(255, d[i] * k[0]); d[i + 1] = Math.min(255, d[i + 1] * k[1]); d[i + 2] = Math.min(255, d[i + 2] * k[2]); }
    g.putImageData(im, 0, 0); done();
  };
  img.onerror = () => done();
  img.src = url;
}

// ---------------------------------------------------------------- surface textures
const TEX = {};
export function surfaceTextures(q) {
  const s = [256, 512, 512][q] || 512, key = 'surf' + s;
  if (TEX[key]) return TEX[key];
  rs = 4242;
  // grass: mottled greens with blade strokes and a few dry patches
  const grass = paint(s, (u, v) => {
    const n = tfbm(u * 8, v * 8, 8, 5), m = tfbm(u * 3 + 7, v * 3, 3, 3), dry = Math.max(0, tfbm(u * 5 + 3, v * 5 + 9, 5, 3) - 0.58) * 3;
    const c = mixc(mixc([58, 74, 34], [96, 110, 50], n), [128, 112, 70], Math.min(1, dry));
    const k = 0.85 + m * 0.3 + (rnd() - 0.5) * 0.12; return [c[0] * k, c[1] * k, c[2] * k].map(clamp255);
  });
  { const g = grass.getContext('2d'); g.lineCap = 'round';
    for (let i = 0; i < s * 9; i++) { const x = rnd() * s, y = rnd() * s, l = (2 + rnd() * 5) * s / 256, a = -Math.PI / 2 + (rnd() - 0.5) * 1.2, li = rnd();
      const col = li < 0.5 ? `rgba(${40 + rnd() * 30},${60 + rnd() * 30},${20 + rnd() * 15},.55)` : `rgba(${110 + rnd() * 40},${130 + rnd() * 30},${55 + rnd() * 20},.45)`;
      wrapDraw(g, s, gg => { gg.strokeStyle = col; gg.lineWidth = Math.max(0.6, s / 400); gg.beginPath(); gg.moveTo(x, y); gg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); gg.stroke(); }); } }
  // soil: sand / dirt with grains and pebbles (tinted per surface by vertex colour)
  const soil = paint(s, (u, v) => {
    const n = tfbm(u * 10, v * 10, 10, 5), r = tfbm(u * 40, v * 40, 40, 2);
    const c = mixc([120, 100, 72], [160, 138, 104], n); const k = 0.82 + r * 0.32 + (rnd() - 0.5) * 0.18; return [c[0] * k, c[1] * k, c[2] * k].map(clamp255);
  });
  { const g = soil.getContext('2d'); for (let i = 0; i < s * 1.2; i++) { const x = rnd() * s, y = rnd() * s, r = (0.6 + rnd() * 1.8) * s / 256, l = 70 + rnd() * 80;
    wrapDraw(g, s, gg => { gg.fillStyle = `rgba(${l},${l * 0.9},${l * 0.75},.7)`; gg.beginPath(); gg.ellipse(x, y, r, r * 0.8, rnd() * 3, 0, 7); gg.fill(); gg.fillStyle = 'rgba(0,0,0,.25)'; gg.beginPath(); gg.ellipse(x + r * 0.3, y + r * 0.4, r, r * 0.6, 0, 0, 7); gg.fill(); }); } }
  // asphalt: dark aggregate with cracks and tyre polish
  const asphalt = paint(s, (u, v) => {
    const n = tfbm(u * 6, v * 6, 6, 4), sp = rnd(); let l = 52 + n * 26 + (sp > 0.93 ? 40 : sp < 0.08 ? -18 : (sp - 0.5) * 14); return [l, l, l * 1.03].map(clamp255);
  });
  { const g = asphalt.getContext('2d'); g.strokeStyle = 'rgba(15,15,15,.6)'; g.lineWidth = Math.max(1, s / 300);
    for (let i = 0; i < 14; i++) { let x = rnd() * s, y = rnd() * s, a = rnd() * 6.28; const pts = [[x, y]]; for (let k = 0; k < 9; k++) { a += (rnd() - 0.5) * 1.4; x += Math.cos(a) * s / 40; y += Math.sin(a) * s / 40; pts.push([x, y]); }
      wrapDraw(g, s, gg => { gg.beginPath(); gg.moveTo(...pts[0]); for (const p of pts) gg.lineTo(...p); gg.stroke(); }); } }
  // rock: layered grey stone with dark fractures
  const rock = paint(s, (u, v) => {
    const n = tfbm(u * 5, v * 5, 5, 6), st = Math.sin((v * 14 + tfbm(u * 4, v * 4, 4, 3) * 4) * Math.PI) * 0.5 + 0.5;
    const l = 88 + n * 70 + st * 16 + (rnd() - 0.5) * 12; return [l * 1.02, l, l * 0.94].map(clamp255);
  });
  { const g = rock.getContext('2d'); g.strokeStyle = 'rgba(25,24,22,.55)'; g.lineWidth = Math.max(1, s / 256);
    for (let i = 0; i < 22; i++) { let x = rnd() * s, y = rnd() * s, a = rnd() * 6.28; const pts = [[x, y]]; for (let k = 0; k < 6; k++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * s / 18; y += Math.sin(a) * s / 18; pts.push([x, y]); }
      wrapDraw(g, s, gg => { gg.beginPath(); gg.moveTo(...pts[0]); for (const p of pts) gg.lineTo(...p); gg.stroke(); }); } }
  // concrete slabs with expansion joints and stains
  const concrete = paint(s, (u, v) => {
    const n = tfbm(u * 8, v * 8, 8, 5), st = Math.max(0, tfbm(u * 3 + 2, v * 3, 3, 3) - 0.55) * 2.5;
    let l = 128 + n * 40 - st * 40 + (rnd() - 0.5) * 10; const jx = (u * 4) % 1, jy = (v * 4) % 1; if (jx < 0.012 || jy < 0.012) l *= 0.55; return [l, l * 0.99, l * 0.95].map(clamp255);
  });
  // fine bump noise shared by all surfaces
  const bump = paint(s, (u, v) => { const l = (tfbm(u * 32, v * 32, 32, 3) * 0.6 + rnd() * 0.4) * 255; return [l, l, l]; });
  const a = q >= 2 ? 8 : 4;
  // real CC0 photo textures (ambientCG, see README) replace the procedural ones once loaded; their average colour
  // is matched to the procedural texture so the map's colour balance and the vertex tints stay the same
  const list = [['grass', grass], ['soil', soil], ['asphalt', asphalt], ['rock', rock], ['concrete', concrete]];
  // relief of all five in one array texture: normal, roughness and cavity occlusion derived from the final colours
  const REL = [{ bump: 1.6, rough: 0.9, vary: 0.25 }, { bump: 2.2, rough: 0.95, vary: 0.3 }, { bump: 1.6, rough: 0.8, vary: 0.45 }, { bump: 3, rough: 0.82, vary: 0.35 }, { bump: 2, rough: 0.84, vary: 0.4 }];
  const relief = q > 0 && typeof Image !== 'undefined' && THREE.DataArrayTexture ? reliefTexture(5, s) : null; let left = 5;
  list.forEach(([name, c], i) => photoInto(c, 'assets/tex/' + name + '.jpg', () => { if (TEX[key] && TEX[key][name]) TEX[key][name].needsUpdate = true;
    if (relief) { relief.image.data.set(reliefPixels(c, REL[i]), i * s * s * 4); if (!--left) relief.needsUpdate = true; } }));
  return (TEX[key] = { grass: toTex(grass, true, a), soil: toTex(soil, true, a), asphalt: toTex(asphalt, true, a), rock: toTex(rock, true, a), concrete: toTex(concrete, true, a), bump: toTex(bump, false, a), relief,
    macro: toTex(paint(128, (u, v) => { const l = tfbm(u * 4, v * 4, 4, 5) * 255; return [l, l, l]; }), false, 1) });
}

// Splatted terrain: grass / soil / paved (asphalt or concrete) / rock, sampled at two scales to hide tiling
export function terrainMaterial(q, rows = false) { // rows: ploughed and sown fields have furrows (third map)
  const T = surfaceTextures(q);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, envMapIntensity: 0.3 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tGrass: { value: T.grass }, tSoil: { value: T.soil }, tAsph: { value: T.asphalt }, tRock: { value: T.rock }, tConc: { value: T.concrete }, tMacro: { value: T.macro }, tRel: { value: T.relief } }, LUX);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 splat; attribute float paved; varying vec4 vSplat; varying float vPaved; varying vec3 vWPos;' + (rows ? ' attribute vec2 row; varying vec2 vRow;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (rows ? 'vRow = row; ' : '') + 'vSplat = splat; vPaved = paved; vWPos = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tGrass, tSoil, tAsph, tRock, tConc, tMacro; varying vec4 vSplat; varying float vPaved; varying vec3 vWPos;${rows ? ' varying vec2 vRow;' : ''}
${LUX_PARS}${CAUSTICS}
#if TQ > 0
uniform sampler2DArray tRel;
#endif
vec4 gRel = vec4(0.0, 0.0, 0.93, 1.0); // relief here: normal x z, roughness, cavity
void rel(float w, float layer, vec2 uv, vec2 dx, vec2 dy, float k, inout vec4 s) {
#if TQ > 0
  if (w > 0.02) { vec4 t = textureGrad(tRel, vec3(uv, layer), dx, dy); s += w * vec4((t.xy * 2.0 - 1.0) * k, t.zw); }
#endif
}
// gradients are taken outside the branches so skipped layers don't break mip selection
vec3 tri2(sampler2D t, vec2 a, vec2 b, float k){
  vec2 ax = dFdx(a), ay = dFdy(a), bx = dFdx(b), by = dFdy(b);
#if TQ < 3
  return texture2D(t, a).rgb; // one detail layer (macro texture breaks up tiling far away); dual-scale blend kept for a future ultra tier
#endif
  if (k < 0.02) return textureGrad(t, a, ax, ay).rgb;
  if (k > 0.98) return textureGrad(t, b, bx, by).rgb;
  return mix(textureGrad(t, a, ax, ay).rgb, textureGrad(t, b, bx, by).rgb, k); }`)
      .replace('#include <map_fragment>', `
{ float far = smoothstep(40.0, 85.0, length(vViewPosition));
  vec2 ua = vWPos.xz / 4.5, ub = vWPos.xz / 31.0 + 0.37;
  vec4 w = vSplat / max(0.001, dot(vSplat, vec4(1.0)));
#if TQ == 0
  // low: one texture; surface colour comes from the vertex colours
  vec3 alb = texture2D(tGrass, ua).rgb * (w.x + w.y * 0.85 + w.w * 0.9) + vec3(0.42) * w.z;
#else
  vec3 alb = vec3(0.0); // only layers that actually contribute are sampled
  if (w.x > 0.01) { vec3 gr = texture2D(tGrass, ua).rgb;
#if TQ > 1
    // a second, turned and larger copy mixed in by slow noise breaks up the mown-lawn rows of the repeating tile
    vec2 ug = mat2(0.8, 0.6, -0.6, 0.8) * vWPos.xz / 13.0; gr = mix(gr, texture2D(tGrass, ug).rgb, 0.35 + 0.45 * far) * (0.86 + 0.28 * texture2D(tMacro, vWPos.zx / 37.0).r);
#endif
    alb += w.x * gr; }
  if (w.y > 0.01) alb += w.y * tri2(tSoil, ua * 1.3, ub, far);
  if (w.z > 0.01) alb += w.z * (vPaved < 0.01 ? tri2(tAsph, ua, ub, far) : vPaved > 0.99 ? tri2(tConc, vWPos.xz / 9.0, ub, far) : mix(tri2(tAsph, ua, ub, far), tri2(tConc, vWPos.xz / 9.0, ub, far), vPaved));
  if (w.w > 0.01) alb += w.w * tri2(tRock, vec2(vWPos.x + vWPos.y, vWPos.z) / 7.0, ub, far * 0.7);
#endif
  float m = texture2D(tMacro, vWPos.xz / 420.0).r;
  alb *= 0.78 + 0.44 * m;
${rows ? `  { float a = length(vRow); if (a > 0.05) { vec2 d = vRow / a; float u = dot(vWPos.xz, d), v = dot(vWPos.xz, vec2(-d.y, d.x)), fw = fwidth(u); u += 0.35 * sin(v * 0.13);
      float fine = sin(u * 5.7) * (1.0 - smoothstep(0.25, 0.7, fw)), wide = sin(u * 0.62 + 1.7 * sin(v * 0.011)) * sin(u * 0.17) , tram = smoothstep(0.93, 0.985, cos(mod(u, 18.0) * 6.2832 / 1.9)) * step(mod(u, 18.0), 2.9) * (1.0 - smoothstep(0.5, 2.0, fw));
      alb *= 1.0 + a * (0.3 * fine + 0.12 * wide) - tram * 0.34 * step(a, 0.5); } }
` : ''}#if TQ > 0
  vec2 dx = dFdx(vWPos.xz), dy = dFdy(vWPos.xz); float vd = length(vViewPosition);
  if (uLux > 0.0 && vd < 95.0) { // close by: the real relief of each layer
    vec4 s = vec4(0.0); float k = 1.0 - smoothstep(45.0, 95.0, vd); vec2 pc = vWPos.xz / 9.0;
    rel(w.x, 0.0, ua, dx / 4.5, dy / 4.5, 1.0, s); rel(w.y, 1.0, ua * 1.3, dx / 3.46, dy / 3.46, 1.0, s); rel(w.z * (1.0 - vPaved), 2.0, ua, dx / 4.5, dy / 4.5, 0.8, s); rel(w.z * vPaved, 4.0, pc, dx / 9.0, dy / 9.0, 0.8, s);
    rel(w.w, 3.0, vec2(vWPos.x + vWPos.y, vWPos.z) / 7.0, dx / 7.0, dy / 7.0, 1.0, s); gRel = mix(gRel, s, k); alb *= mix(1.0, gRel.w, 0.45); }
#endif
  // wet banks and rain: darker and glossier
  float wet = max(1.0 - smoothstep(${(WATER_LEVEL + 0.05).toFixed(2)}, ${(WATER_LEVEL + 0.8).toFixed(2)}, vWPos.y + (m - 0.5) * 0.6), uWet * (0.55 + 0.45 * m)); alb *= 1.0 - 0.42 * wet; gRel.z = mix(gRel.z, 0.32, wet * 0.8);
  float dep = ${WATER_LEVEL.toFixed(2)} - vWPos.y; if (uLux > 0.0 && dep > 0.0 && dep < 3.0) alb *= 1.0 + 1.5 * uSunK * caustic(vWPos.xz * 0.6) * smoothstep(0.0, 0.25, dep) * exp(-dep * 0.7);
  diffuseColor.rgb *= alb * 1.55; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(gRel.z, 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(gRel.x, 0.0, -gRel.y, 0.0)).xyz * 0.9);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= gRel.w; reflectedLight.indirectSpecular *= gRel.w;');
  };
  mat.defines = { TQ: q };
  mat.customProgramCacheKey = () => 'terrainSplat' + q + (rows ? 'r' : '');
  return mat;
}

// ---------------------------------------------------------------- terrain data texture (height + grass density) for GPU grass
export function terrainDataTexture(T, N, SURFIDX_GRASS = 0) { // r ground height, g grass density, b ripe corn / dry grass, a height of the blades
  const d = new Uint16Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i; let gsum = 0, cnt = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = Math.min(N - 1, Math.max(0, i + di)), jj = Math.min(N - 1, Math.max(0, j + dj)); gsum += T.s[jj * N + ii] === SURFIDX_GRASS ? 1 : 0; cnt++; }
    d[k * 4] = THREE.DataUtils.toHalfFloat(T.h[k]); d[k * 4 + 1] = THREE.DataUtils.toHalfFloat(gsum / cnt); { const f = T.f ? T.f[k] : 0; d[k * 4 + 2] = THREE.DataUtils.toHalfFloat(!T.f ? 0 : [0.5, 1, 0, 0.85, 0.2, 0.45][f]); d[k * 4 + 3] = THREE.DataUtils.toHalfFloat(!T.f ? 1 : [1.1, 1.75, 1, 0.5, 0.9, 0.8][f]); if (f === 5) d[k * 4 + 1] = THREE.DataUtils.toHalfFloat(0.66 * gsum / cnt); }
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  return t;
}

// no grass tufts under paved lots and buildings: zero the grass density of every 4 m terrain cell a rect covers
export function clearGrass(tex, N, half, cell, rects) {
  const d = tex.image.data, z0 = THREE.DataUtils.toHalfFloat(0);
  for (const r of rects) {
    const i0 = Math.max(0, Math.floor((r.x - r.hx + half) / cell)), i1 = Math.min(N - 1, Math.ceil((r.x + r.hx + half) / cell));
    const j0 = Math.max(0, Math.floor((r.z - r.hz + half) / cell)), j1 = Math.min(N - 1, Math.ceil((r.z + r.hz + half) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) d[(j * N + i) * 4 + 1] = z0;
  }
  tex.needsUpdate = true;
}
// grass trampled by tank tracks: one byte per 1.56 m cell over the whole map (written by trackmarks.js)
export const TRAMPLE_N = 2048;
export const TRAMPLE = new THREE.DataTexture(new Uint8Array(TRAMPLE_N * TRAMPLE_N), TRAMPLE_N, TRAMPLE_N, THREE.RedFormat, THREE.UnsignedByteType);
TRAMPLE.magFilter = TRAMPLE.minFilter = THREE.LinearFilter; TRAMPLE.needsUpdate = true;
// upload only the 64 x 64 squares that changed (keys k = row * 32 + column) instead of the whole 4 MB texture
export function uploadTrample(renderer, tiles) {
  const p = renderer && renderer.properties && renderer.properties.get(TRAMPLE), tex = p && p.__webglTexture; if (!tex || TRAMPLE.version !== p.__version) { TRAMPLE.needsUpdate = true; return; }
  const gl = renderer.getContext(); renderer.state.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, TRAMPLE_N);
  for (const k of tiles) { const x = (k % 32) * 64, y = Math.floor(k / 32) * 64; gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, 64, 64, gl.RED, gl.UNSIGNED_BYTE, TRAMPLE.image.data, y * TRAMPLE_N + x); }
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
}

// ---------------------------------------------------------------- GPU grass: a fixed grid of tufts that wraps around the camera
export class Grass {
  constructor(scene, dataTex, world, half, quality) {
    const R = quality >= 2 ? 46 : 32, n = quality >= 2 ? 26000 : 12000;
    // one tuft = 5 curved blades; further off with fewer bends in each (see LV)
    const pos = [], up = [], idx = [];
    const lvl = [[], [], []];
    for (let b = 0; b < 5; b++) {
      const a = b / 5 * Math.PI + rnd() * 0.5, ox = (rnd() - 0.5) * 0.35, oz = (rnd() - 0.5) * 0.35, w = 0.035 + rnd() * 0.025, h = 0.32 + rnd() * 0.36, lean = (rnd() - 0.5) * 0.5;
      const cx = Math.cos(a), cz = Math.sin(a), base = pos.length / 3;
      for (let s = 0; s <= 3; s++) { const t = s / 3, ww = w * (1 - t * 0.6), bend = lean * t * t;
        pos.push(ox - cz * ww + cx * bend, h * t, oz + cx * ww + cz * bend, ox + cz * ww + cx * bend, h * t, oz - cx * ww + cz * bend); up.push(t, t); }
      [[0, 1, 2, 3], [0, 2, 3], [0, 3]].forEach((L, l) => { for (let s = 0; s < L.length - 1; s++) { const q = base + L[s] * 2, r = base + L[s + 1] * 2; lvl[l].push(q, q + 1, r, q + 1, r + 1, r); } });
    }
    this.lv = lvl.map(l => { const s = idx.length; idx.push(...l); return [s, l.length]; });
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('h', new THREE.Float32BufferAttribute(up, 1));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    geo.setIndex(idx);
    const off = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { off[i * 3] = (rnd() * 2 - 1) * R; off[i * 3 + 1] = (rnd() * 2 - 1) * R; off[i * 3 + 2] = rnd(); }
    // bucket the tufts into G x G tiles of the wrapping patch; each tile is its own draw so tiles out of view
    // are skipped entirely (no vertex work at all)
    const G = 6, T = 2 * R / G, buckets = Array.from({ length: G * G }, () => []);
    for (let i = 0; i < n; i++) { const tx = Math.min(G - 1, Math.floor((off[i * 3] + R) / T)), tz = Math.min(G - 1, Math.floor((off[i * 3 + 1] + R) / T)); buckets[tz * G + tx].push(i); }
    this.tiles = []; this.R = R;
    buckets.forEach((b, k) => {
      if (!b.length) return;
      const o = new Float32Array(b.length * 3); b.forEach((i, j) => o.set(off.subarray(i * 3, i * 3 + 3), j * 3));
      const tg = new THREE.InstancedBufferGeometry(); for (const a of ['position', 'h', 'normal']) tg.setAttribute(a, geo.getAttribute(a)); tg.setIndex(geo.index);
      tg.setAttribute('ofs', new THREE.InstancedBufferAttribute(o, 3)); tg.instanceCount = b.length;
      tg.setDrawRange(...this.lv[0]); const tx = k % G, tz = Math.floor(k / G); this.tiles.push({ geo: tg, x0: -R + tx * T, x1: -R + (tx + 1) * T, z0: -R + tz * T, z1: -R + (tz + 1) * T });
    });
    this.uniforms = { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uData: { value: dataTex }, uHalf: { value: half }, uR: { value: R }, uFwd: { value: new THREE.Vector2(0, 1) }, uCosV: { value: -1 }, uTrample: { value: TRAMPLE } };
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.uniforms, LUX);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform vec3 uCam; uniform vec2 uFwd; uniform float uTime, uHalf, uR, uCosV; uniform sampler2D uData, uTrample; attribute vec3 ofs; attribute float h; varying float vH; varying float vTint; varying float vGold;`)
        .replace('#include <begin_vertex>', `
vec2 p = ofs.xy + 2.0 * uR * floor((uCam.xz - ofs.xy) / (2.0 * uR) + 0.5);
vec4 dat = texture2D(uData, (p + uHalf) / (2.0 * uHalf));
float d = length(p - uCam.xz);
float keep = step(ofs.z, clamp((dat.g - 0.55) * 2.4, 0.0, 1.0)) * (1.0 - smoothstep(uR * 0.6, uR, d));
// tufts outside the camera's horizontal view cone collapse to nothing (no fragments, no overdraw)
keep *= step(d, 3.0) + step(3.0, d) * step(uCosV, dot((p - uCam.xz) / max(d, 1e-3), uFwd));
float sc = keep * dat.a * (0.55 + 0.7 * fract(ofs.z * 13.7)) * (1.0 - 0.92 * texture2D(uTrample, (p + uHalf) / (2.0 * uHalf)).r); // flattened by tracks
float ang = ofs.z * 40.0;
vec3 tr = vec3(position.x * cos(ang) - position.z * sin(ang), position.y, position.x * sin(ang) + position.z * cos(ang)) * sc;
float wv = sin(uTime * 1.7 + p.x * 0.21 + p.y * 0.17) * 0.5 + sin(uTime * 3.1 + p.x * 0.7) * 0.18;
tr.xz += vec2(0.18, 0.1) * wv * h * h * sc;
vec3 transformed = vec3(p.x, dat.r - 0.04, p.y) + tr;
vH = h; vTint = fract(ofs.z * 7.31); vGold = dat.b;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        // the whole tuft takes the shadow of the ground it stands on: blades that sway in and out of a shadow blink
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined(USE_SHADOWMAP)\nworldPosition = vec4(p.x, dat.r + 0.1, p.y, 1.0);\n#endif');
      sh.fragmentShader = '#define LUX_GRASS\n' + sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying float vTint; varying float vGold;\n' + LUX_PARS).replace('#include <lights_fragment_end>', translucent(0.55, 0.05) + `
// a blade in the shade still gets the light of the sky and of the lit grass around it, as the ground does: without it the shade
// was pitch black, and every tip swaying across its edge blinked. In full sun nothing is added
#if NUM_DIR_LIGHTS > 0
{ float sd = 1.0 - saturate(directLight.color.g / max(directionalLights[0].color.g, 1e-4)); reflectedLight.indirectDiffuse += sd * directionalLights[0].color * material.diffuseColor * vec3(0.95, 1.0, 1.0) * 0.105; }
#endif`)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);') // blades lit the same from both sides
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.0;') // marks grass for the light pass (lux.js)
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4(mix(vec3(0.10,0.13,0.04), mix(vec3(0.14,0.21,0.06), vec3(0.2,0.24,0.08), vTint), sqrt(max(vH, 0.0))), 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.19,0.14,0.05), mix(vec3(0.46,0.34,0.12), vec3(0.6,0.45,0.19), vTint), sqrt(max(vH, 0.0))), vGold * (0.55 + 0.45 * vTint));');
    };
    mat.customProgramCacheKey = () => 'grassTufts';
    this.mesh = new THREE.Group(); this.mesh.name = 'grass'; this.mat = mat;
    for (const t of this.tiles) { t.m = new THREE.Mesh(t.geo, mat); t.m.frustumCulled = false; t.m.receiveShadow = quality >= 2; t.m.name = 'grassTile'; this.mesh.add(t.m); }
    scene.add(this.mesh);
  }
  update(dt, cam, vc) {
    this.uniforms.uTime.value += dt;
    if (cam.isCamera) { // view-cone culling: forward on the ground plane and half the horizontal FOV (+ margin)
      this.uniforms.uCam.value.copy(cam.position); const f = (this._f || (this._f = new THREE.Vector3())).set(0, 0, -1).applyQuaternion(cam.quaternion); const fx = f.x, fz = f.z, l = Math.hypot(fx, fz);
      if (l > 0.2) { this.uniforms.uFwd.value.set(fx / l, fz / l); const hh = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect); this.uniforms.uCosV.value = Math.cos(Math.min(Math.PI, hh + 0.35)); }
      else this.uniforms.uCosV.value = -1; // looking straight down: keep all
    } else this.uniforms.uCam.value.copy(cam);
    if (vc) this.cullTiles(this.uniforms.uCam.value, vc, cam.isCamera ? Math.tan(cam.fov * Math.PI / 360) / 0.466 : 1);
  }
  // world image of a tile under the shader's wrap p = o + 2R*floor((cam - o)/2R + 0.5): along each axis the
  // tile lands at one shift or, when the wrap seam crosses it, at two; test every image against the frustum
  cullTiles(c, vc, zoom = 1) {
    const R = this.R, P = 2 * R, sh = (o, cc) => Math.floor((cc - o) / P + 0.5) * P;
    const span = (a0, a1, cc) => { const s0 = sh(a0, cc), s1 = sh(a1, cc); return s0 === s1 ? [s0] : [s0, s1]; };
    for (const t of this.tiles) {
      let vis = false, near = 1e9; t.wb = null;
      for (const sx of span(t.x0, t.x1, c.x)) {
        const x0 = Math.max(t.x0 + sx, c.x - R), x1 = Math.min(t.x1 + sx, c.x + R); if (x0 > x1) continue;
        for (const sz of span(t.z0, t.z1, c.z)) {
          const z0 = Math.max(t.z0 + sz, c.z - R), z1 = Math.min(t.z1 + sz, c.z + R); if (z0 > z1) continue;
          const dx = Math.max(x0 - c.x, 0, c.x - x1), dz = Math.max(z0 - c.z, 0, c.z - z1); if (dx * dx + dz * dz > R * R) continue; // beyond the fade radius
          near = Math.min(near, dx * dx + dz * dz);
          t.wb = [x0, z0, x1, z1];
          if (vc.box(x0, -60, z0, x1, 400, z1)) { vis = true; t.wb = [x0, z0, x1, z1]; }
        }
      }
      t.m.visible = vis; const d = Math.sqrt(near) * zoom, L = this.lv[d > 20 ? 2 : d > 9 ? 1 : 0]; t.geo.setDrawRange(L[0], L[1]);
    }
  }
  dispose() { this.mesh.parent && this.mesh.parent.remove(this.mesh); for (const t of this.tiles) t.geo.dispose(); this.mat.dispose(); }
}

// ---------------------------------------------------------------- water with scrolling normal map
// Real depth (from the terrain's height texture) decides how far one sees into it: clear and foaming at the bank, dark
// green in the middle. Reflection by Fresnel: the mirrored scene when the planar reflection is on, else the sky.
export function waterMaterial(world, cells) {
  rs = 99;
  const s = 256;
  const h = (u, v) => tfbm(u * 6, v * 6, 6, 4);
  const nm = paint(s, (u, v) => { const e = 1 / s, dx = (h(u + e, v) - h(u - e, v)) * 6, dy = (h(u, v + e) - h(u, v - e)) * 6; const l = Math.hypot(dx, dy, 1); return [(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255]; });
  const U = { tWave: { value: toTex(nm, false, 4) }, uData: { value: null }, tRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uPlanar: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0, transparent: true, envMapIntensity: 1 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, LUX);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; uniform sampler2D tWave, uData, tRefl; uniform mat4 uReflM; uniform float uPlanar; ${LUX_PARS}
vec3 wN; float wF, wDep, wFoam; vec2 wv(vec2 uv) { return texture2D(tWave, uv).xy * 2.0 - 1.0; }`)
      .replace('#include <map_fragment>', `
{ vec2 p = vWp.xz; float t = uLTime, d = length(vViewPosition);
  wDep = ${WATER_LEVEL.toFixed(2)} - texture2D(uData, (p / ${(world / (cells - 1)).toFixed(4)} + ${((cells - 1) / 2 + 0.5).toFixed(2)}) / ${cells.toFixed(1)}).r;
  vec2 sl = wv(p * 0.045 + t * vec2(0.012, 0.035)) + wv(p.yx * 0.021 + t * vec2(0.02, -0.009)) * 1.1 + wv(p * 0.16 + t * vec2(-0.03, 0.05)) * 0.7 * (1.0 - smoothstep(20.0, 120.0, d));
  wN = normalize(vec3(sl.x * 0.2, 1.0, sl.y * 0.2));
  wFoam = smoothstep(0.34, 0.0, wDep + sl.x * 0.22 + 0.05 * sin(t * 0.9 + p.y * 0.4)) * (0.45 + 0.55 * smoothstep(-0.1, 0.5, sl.y + sl.x));
  float deep = 1.0 - exp(-max(wDep, 0.0) * 0.85);
  diffuseColor.rgb = mix(mix(vec3(0.075, 0.105, 0.07), vec3(0.018, 0.042, 0.038), deep), vec3(0.75, 0.78, 0.76), wFoam * 0.7);
  float nv = saturate(dot(normalize(cameraPosition - vWp), wN)); wF = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
  diffuseColor.a = clamp(max(max(0.1 + 0.88 * (1.0 - exp(-max(wDep, 0.0) * 1.25)), wF), wFoam * 0.8), 0.0, 1.0) * smoothstep(-0.12, 0.03, wDep); }`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);')
      .replace('#include <opaque_fragment>', `
{ vec3 V = normalize(cameraPosition - vWp), R = reflect(-V, wN), sky = vec3(0.4);
#ifdef USE_FOG
  sky = mix(fogColor, fogColor * vec3(0.42, 0.66, 0.95), pow(saturate(abs(R.y)), 0.45)); // the sky as the haze's colour says it is
#endif
  if (uPlanar > 0.5) { vec4 q = uReflM * vec4(vWp, 1.0); vec2 u = clamp(q.xy / q.w + wN.xz * vec2(0.22, 0.3), 0.002, 0.998); sky = texture2D(tRefl, u).rgb; }
  outgoingLight = mix(totalDiffuse, sky, wF * (1.0 - 0.6 * wFoam)) + reflectedLight.directSpecular; }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'river';
  m.userData.u = U; return m;
}

// ---------------------------------------------------------------- particle sprite: soft, lumpy puff instead of a plain radial gradient
export function puffSprite() {
  const s = 128; rs = 7;
  return toTex(paint(s, (u, v) => {
    const dx = u - 0.5, dy = v - 0.5, r = Math.hypot(dx, dy) * 2;
    const n = tfbm(u * 5, v * 5, 5, 4);
    const a = Math.max(0, Math.min(1, (1 - r) * 1.6 - 0.25 + (n - 0.5) * 0.9));
    return [255, 255, 255, a * a * (3 - 2 * a) * 255];
  }), true, 1);
}

// ---------------------------------------------------------------- building facade textures (world-space mapped in world.js)
export function facadeTextures(q) {
  const s = [256, 512, 512][q] || 512, key = 'fac' + s; if (TEX[key]) return TEX[key];
  rs = 515;
  // brick: running bond, mortar joints, colour variation per brick
  const brick = paint(s, (u, v) => {
    const rows = 16, cols = 8, ry = v * rows, row = Math.floor(ry), rx = u * cols + (row % 2) * 0.5, col = Math.floor(rx);
    const fy = ry - row, fx = rx - col, mortar = fy < 0.1 || fx < 0.05;
    const id = PERM[(PERM[col & 255] + row) & 511] / 255, n = tfbm(u * 30, v * 30, 30, 3);
    if (mortar) { const l = 150 + n * 30; return [l, l * 0.96, l * 0.9]; }
    const base = mixc([132, 62, 42], [170, 92, 62], id); const k = 0.85 + n * 0.3; return [base[0] * k, base[1] * k, base[2] * k].map(clamp255);
  });
  // plaster: lime render with stains, cracks and a dirty plinth band
  const plaster = paint(s, (u, v) => {
    const n = tfbm(u * 6, v * 6, 6, 5), st = Math.max(0, tfbm(u * 2 + 4, v * 2, 2, 4) - 0.5) * 1.6, streak = Math.max(0, tfbm(u * 24, v * 1.5, 24, 2) - 0.55) * 1.2;
    const l = 205 + n * 30 - st * 50 - streak * 40; return [l, l * 0.95, l * 0.84].map(clamp255);
  });
  // concrete wall: formwork panels with tie holes and rain streaks
  const conc = paint(s, (u, v) => {
    const n = tfbm(u * 8, v * 8, 8, 5), streak = Math.max(0, tfbm(u * 30, v * 2, 30, 2) - 0.5) * 1.4;
    let l = 150 + n * 40 - streak * 45; if ((u * 2) % 1 < 0.008 || (v * 4) % 1 < 0.008) l *= 0.7;
    const hx = (u * 8) % 1, hy = (v * 8) % 1; if (Math.hypot(hx - 0.5, hy - 0.5) < 0.04) l *= 0.5; return [l, l * 0.99, l * 0.96].map(clamp255);
  });
  // roof tiles: overlapping clay rows
  const tiles = paint(s, (u, v) => {
    const rows = 12, ry = v * rows, row = Math.floor(ry), fy = ry - row, rx = u * 10 + (row % 2) * 0.5, fx = rx - Math.floor(rx);
    const shade = 0.6 + 0.4 * fy - (fx < 0.06 ? 0.25 : 0) - Math.abs(fx - 0.5) * 0.25, id = PERM[(Math.floor(rx) & 255) + row % 255] / 255, n = tfbm(u * 20, v * 20, 20, 2);
    const base = mixc([120, 52, 36], [150, 74, 46], id); const k = shade * (0.85 + n * 0.3); return [base[0] * k, base[1] * k, base[2] * k].map(clamp255);
  });
  // corrugated steel cladding
  const steel = paint(s, (u, v) => { const r = Math.sin(u * Math.PI * 48) * 0.5 + 0.5, n = tfbm(u * 4, v * 4, 4, 4), rust = Math.max(0, tfbm(u * 6 + 3, v * 6, 6, 4) - 0.6) * 2.5;
    const c = mixc([120, 126, 130], [120, 72, 44], Math.min(1, rust)); const k = 0.75 + r * 0.3 + n * 0.15; return [c[0] * k, c[1] * k, c[2] * k].map(clamp255); });
  const sand = paint(s, (u, v) => { const row = Math.floor(v * 8), fx = (u * 4 + (row % 2) * 0.5) % 1, fy = (v * 8) % 1; const edge = Math.min(fx, 1 - fx) * 2, ey = Math.min(fy, 1 - fy) * 2; const k = Math.min(1, edge * 4) * Math.min(1, ey * 5); const n = tfbm(u * 16, v * 16, 16, 3); const l = (110 + n * 40) * (0.5 + 0.5 * k); return [l * 1.15, l * 1.02, l * 0.72].map(clamp255); });
  const wood = paint(s, (u, v) => { const g = Math.sin((u * 40 + tfbm(u * 3, v * 8, 3, 3) * 6) * Math.PI) * 0.5 + 0.5; const pl = (u * 6) % 1 < 0.03 ? 0.5 : 1; const l = (90 + g * 40) * pl; return [l * 1.1, l * 0.78, l * 0.5].map(clamp255); });
  const a = q >= 2 ? 8 : 4;
  // relief (normal, roughness, cavity) of each wall texture, made again once its photo has loaded
  const relief = {}, rels = q > 0 && typeof Image !== 'undefined', rel = (name, c) => { if (!rels) return; const px = reliefPixels(c, { bump: name === 'steel' ? 1.5 : 2.2, rough: 0.9, vary: 0.3 }), t = relief[name]; if (t) { t.image.data.set(px); t.needsUpdate = true; return; }
    const n = relief[name] = new THREE.DataTexture(px, s, s); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.magFilter = THREE.LinearFilter; n.minFilter = THREE.LinearMipmapLinearFilter; n.generateMipmaps = true; n.anisotropy = 4; n.needsUpdate = true; };
  rel('concrete', conc); relief.bridge = relief.concrete; rel('sandbag', sand);
  for (const [name, c] of [['brick', brick], ['plaster', plaster], ['roof', tiles], ['steel', steel], ['wood', wood]]) { if (name === 'wood' || name === 'steel' || name === 'brick') rel(name, c); photoInto(c, 'assets/tex/' + name + '.jpg', () => { if (TEX[key] && TEX[key][name]) TEX[key][name].needsUpdate = true; if (relief[name]) rel(name, c); }); }
  return (TEX[key] = { brick: toTex(brick, true, a), plaster: toTex(plaster, true, a), concrete: toTex(conc, true, a), roof: toTex(tiles, true, a), steel: toTex(steel, true, a), sandbag: toTex(sand, true, a), wood: toTex(wood, true, a), bridge: toTex(conc, true, a), relief });
}

// ---------------------------------------------------------------- post-processing (loaded on demand, falls back silently)
export class PostFX {
  constructor(renderer, scene, camera, sun) { this.sun = sun; this.lux = 0; this.r = renderer; this.scene = scene; this.camera = camera; this.level = 0; this.ready = false; }
  async setLevel(level) {
    this.level = level;
    if (level <= 0) { this.disposeChain(); return; }
    try {
      if (!this.mods) {
        const base = 'three/addons/postprocessing/';
        const [EC, RP, BP, OP, SP, SM, GT] = await Promise.all(['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass', 'ShaderPass', 'SMAAPass', 'GTAOPass'].map(n => import(base + n + '.js')));
        this.mods = { EffectComposer: EC.EffectComposer, RenderPass: RP.RenderPass, UnrealBloomPass: BP.UnrealBloomPass, OutputPass: OP.OutputPass, ShaderPass: SP.ShaderPass, SMAAPass: SM.SMAAPass, GTAOPass: GT.GTAOPass };
      }
      this.build();
    } catch (e) { console.warn('post-processing unavailable', e); this.disposeChain(); this.level = 0; }
  }
  build() {
    this.disposeChain();
    const M = this.mods, r = this.r, L = this.level;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const lit = this.lux >= 2 && !!this.sun, phone = lit && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent); // (phones: the depth put together from four samples is not reliable round leaves; SMAA smooths the edges there)
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: L >= 2 && r.capabilities.isWebGL2 && !phone ? 4 : 0 });
    if (lit) rt.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType);
    const c = new M.EffectComposer(r, rt); if (lit) c.renderTarget2.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType); /* (a clone shares the first one's image: read and written at once) */ c.setPixelRatio(1); c.setSize(size.x, size.y);
    c.addPass(new M.RenderPass(this.scene, this.camera));
    if (lit) { this.light = new LightPass(this.camera, this.sun, surfaceTextures(1).macro, this.lux, size.x, size.y); c.addPass(this.light); }
    else if (L >= 3) { const ao = new M.GTAOPass(this.scene, this.camera, size.x, size.y); ao.output = M.GTAOPass.OUTPUT.Default; ao.blendIntensity = 0.8; ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1, thickness: 1, scale: 1 }); c.addPass(ao); this.ao = ao; }
    if (L >= 2) { const b = new M.UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.35, 0.55, 1); b.highPassUniforms.smoothWidth.value = 0.9; /* a wide knee: no visible edge where the sky passes the threshold */ const hp = b.materialHighPassFilter; // one broken pixel must not be blurred into a black square over the screen
      hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); if (!(texel.r + texel.g + texel.b >= 0.0 && texel.r + texel.g + texel.b < 1e5)) texel = vec4(0.0, 0.0, 0.0, 1.0);\n  vec2 px = vec2(dFdx(vUv.x), dFdy(vUv.y)) * 1.5; vec3 nb = max(min(texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb, texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb), min(texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb, texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb)); if (max(texel.r, max(texel.g, texel.b)) > 6.0) texel.rgb = min(texel.rgb, max(vec3(6.0), nb)); // a stray pixel or two of enormous brightness must not fog the picture'); hp.extensions = { derivatives: true }; c.addPass(b); this.bloom = b; }
    c.addPass(new M.OutputPass());
    // colour grade + vignette + subtle grain (after tone mapping, in display space)
    this.grade = new M.ShaderPass({
      uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uSat: { value: 1.08 }, uContrast: { value: 1.06 }, uWarm: { value: 0.02 }, uVig: { value: 0.32 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uSat, uContrast, uWarm, uVig; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat); c = (c - 0.5) * uContrast + 0.5; c += vec3(uWarm, uWarm * 0.4, -uWarm);
  vec2 d = vUv - 0.5; c *= 1.0 - uVig * dot(d, d) * 1.6; c += (h(vUv * 731.0) - 0.5) * 0.018;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`,
    });
    c.addPass(this.grade);
    if (L >= 2) { const sm = new M.SMAAPass(size.x, size.y); c.addPass(sm); }
    this.composer = c; this.rt = rt; this.ready = true;
  }
  resize() { if (this.composer) { const s = this.r.getDrawingBufferSize(new THREE.Vector2()); this.composer.setSize(s.x, s.y); if (this.ao) this.ao.setSize(s.x, s.y); } }
  disposeChain() { if (this.composer) { this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose(); this.composer = null; } if (this.light) this.light.dispose(); this.light = this.ao = this.bloom = null; this.ready = false; }
  render(dt, night) {
    if (!this.ready) return false;
    if (this.grade) { this.grade.uniforms.uTime.value = (this.grade.uniforms.uTime.value + dt) % 100; this.grade.uniforms.uWarm.value = night ? -0.02 : 0.02; this.grade.uniforms.uSat.value = this.drone ? 0.72 : 1.08; this.grade.uniforms.uContrast.value = this.drone ? 1.16 : 1.06; }
    if (this.bloom) this.bloom.strength = night ? 0.65 : 0.38;
    this.composer.render(dt); return true;
  }
}

// ---------------------------------------------------------------- world-space mapped material for instanced blocks
// Each block of a wall samples the facade texture by its world position, so bricks and panels run continuously
// across neighbouring blocks and stay put when blocks are knocked out.
export function worldMappedMaterial(tex, scale, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: opts.roughness ?? 0.9, metalness: opts.metalness ?? 0, envMapIntensity: opts.env ?? 0.5 }), rel = opts.relief || null;
  if (rel) m.defines = { RELIEF: 1 };
  m.onBeforeCompile = sh => {
    sh.uniforms.uScale = { value: new THREE.Vector2(scale[0], scale[1]) }; Object.assign(sh.uniforms, LUX); if (rel) sh.uniforms.tRel = { value: rel };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vWP = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
#else
  vWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * normal);
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uScale; varying vec3 vWP; varying vec3 vWN; vec3 gN = vec3(0.0); vec2 gRA = vec2(-1.0, 1.0);\n#ifdef RELIEF\nuniform sampler2D tRel;\n#endif\n' + LUX_PARS + CAUSTICS)
      .replace('#include <map_fragment>', `
{ vec3 an = abs(vWN); vec2 w;
  if (an.y > 0.97) w = vWP.xz;
  else if (an.y > 0.4) w = an.x > an.z ? vec2(vWP.z, -vWP.x) : vec2(vWP.x, -vWP.z); // sloped roof: rows run along the ridge
  else w = an.x > an.z ? vec2(vWP.z, vWP.y) : vec2(vWP.x, vWP.y);
  diffuseColor *= texture2D(map, w * uScale);
#ifdef RELIEF
  if (uLux > 0.0) { vec4 r = texture2D(tRel, w * uScale); vec2 n = (r.xy * 2.0 - 1.0) * (1.0 - smoothstep(60.0, 140.0, length(vViewPosition)));
    gN = an.y > 0.4 ? (an.y > 0.97 || an.x <= an.z ? vec3(n.x, 0.0, an.y > 0.97 ? n.y : -n.y) : vec3(-n.y, 0.0, n.x)) : an.x > an.z ? vec3(0.0, n.y, n.x) : vec3(n.x, n.y, 0.0); gRA = r.zw; diffuseColor.rgb *= mix(1.0, r.w, 0.4); }
#endif
  // light thrown up by the river onto the underside and the piers of the bridge, and focused under water
  if (uLux > 0.0 && vWP.y < 7.0 && vWN.y < 0.3) diffuseColor.rgb *= 1.0 + 0.5 * uSunK * caustic(vWP.xz * 0.45 + vWP.y * 0.4) * exp(-abs(vWP.y + 1.2) * 0.28); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (gRA.x >= 0.0) roughnessFactor = clamp(roughnessFactor + gRA.x - 0.88, 0.1, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(gN, 0.0)).xyz * 0.8);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= gRA.y;');
  };
  m.customProgramCacheKey = () => 'wmap' + scale.join('x') + (rel ? 'r' : '');
  return m;
}

// gable roof pieces in unit space: wedge rises from z=-0.5 (eave) to z=+0.5; peak has its apex at z=0.
// group 0 = roof surface, group 1 = gable ends / back / bottom
export function wedgeGeometry(peak = false) {
  const P = [], G0 = [], G1 = [];
  const v = (x, y, z) => [x, y, z];
  const tri = (a, b, c, grp) => (grp ? G1 : G0).push(a, c, b); // listed clockwise below; pushed CCW (outward)
  let pts;
  if (!peak) {
    const A = v(-.5, -.5, -.5), B = v(.5, -.5, -.5), C = v(.5, -.5, .5), D = v(-.5, -.5, .5), E = v(-.5, .5, .5), F = v(.5, .5, .5);
    tri(A, B, F, 0); tri(A, F, E, 0);            // slope
    tri(D, E, F, 1); tri(D, F, C, 1);            // back (vertical)
    tri(A, E, D, 1); tri(B, C, F, 1);            // gable triangles
    tri(A, D, C, 1); tri(A, C, B, 1);            // bottom
  } else {
    const A = v(-.5, -.5, -.5), B = v(.5, -.5, -.5), C = v(.5, -.5, .5), D = v(-.5, -.5, .5), E = v(-.5, .5, 0), F = v(.5, .5, 0);
    tri(A, B, F, 0); tri(A, F, E, 0); tri(C, D, E, 0); tri(C, E, F, 0);
    tri(A, E, D, 1); tri(B, C, F, 1); tri(A, D, C, 1); tri(A, C, B, 1);
  }
  const all = [...G0, ...G1]; const pos = new Float32Array(all.length * 3); all.forEach((p, i) => pos.set(p, i * 3));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(all.length * 2), 2));
  g.addGroup(0, G0.length, 0); g.addGroup(G0.length, G1.length, 1); g.computeVertexNormals();
  return g;
}

// irregular rubble chunk (unit size) for debris and settled rubble
export function chunkGeometry() {
  const g = new THREE.DodecahedronGeometry(0.62, 0); const p = g.attributes.position;
  const seen = new Map();
  for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3); let f = seen.get(k); if (f === undefined) { f = 0.7 + rnd() * 0.5; seen.set(k, f); } p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.8, p.getZ(i) * f); }
  g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- spatially chunked instancing
// Drop-in for InstancedMesh: instances are bucketed into square cells, one InstancedMesh per cell with a
// tight bounding sphere, so three.js frustum-culls whole cells that are off camera, and cull() hides cells
// beyond a draw distance. Usage: alloc(x, z) for every instance -> build() -> setMatrixAt/setColorAt.
export class CellIM extends THREE.Group {
  constructor(geometry, material, cellSize = 64, maxDist = Infinity) {
    super(); this.geometry = geometry; this.material = material; this.cs = cellSize; this.maxDist = maxDist;
    this.cellOf = []; this.local = []; this.cells = new Map(); this.list = []; this._cast = false; this._recv = false; this.count = 0;
    const self = this, dirtyM = new Set(), dirtyC = new Set(); this._dm = dirtyM; this._dc = dirtyC;
    this.instanceMatrix = { set needsUpdate(v) { if (v) { for (const c of dirtyM) c.im.instanceMatrix.needsUpdate = true; dirtyM.clear(); } }, get needsUpdate() { return false; } };
    this.instanceColor = { set needsUpdate(v) { if (v) { for (const c of dirtyC) if (c.im.instanceColor) c.im.instanceColor.needsUpdate = true; dirtyC.clear(); } }, get needsUpdate() { return false; } };
  }
  alloc(x, z) {
    const k = Math.floor(x / this.cs) + ',' + Math.floor(z / this.cs); let c = this.cells.get(k);
    if (!c) { c = { n: 0, im: null, x: (Math.floor(x / this.cs) + 0.5) * this.cs, z: (Math.floor(z / this.cs) + 0.5) * this.cs }; this.cells.set(k, c); this.list.push(c); }
    const i = this.count++; this.cellOf[i] = c; this.local[i] = c.n++; return i;
  }
  build() {
    // every cell has a geometry object of its own over the same buffers: with one for all, each cell drawn makes WebGL point every attribute anew
    const G = this.geometry; if (!G.boundingSphere) G.computeBoundingSphere(); if (!G.boundingBox) G.computeBoundingBox();
    const own = () => { const g = new THREE.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]); g.setIndex(G.index); g.groups = G.groups; g.boundingSphere = G.boundingSphere; g.boundingBox = G.boundingBox; return g; };
    for (const c of this.list) { c.im = new THREE.InstancedMesh(own(), this.material, c.n); c.im.castShadow = this._cast; c.im.receiveShadow = this._recv; c.im.matrixAutoUpdate = c.im.matrixWorldAutoUpdate = false; this.add(c.im); }
    return this;
  }
  get castShadow() { return this._cast; } set castShadow(v) { this._cast = v; for (const c of this.list || []) if (c.im) c.im.castShadow = v; }
  get receiveShadow() { return this._recv; } set receiveShadow(v) { this._recv = v; for (const c of this.list || []) if (c.im) c.im.receiveShadow = v; }
  setMatrixAt(i, m) { const c = this.cellOf[i]; c.im.setMatrixAt(this.local[i], m); this._dm.add(c); }
  setColorAt(i, col) { const c = this.cellOf[i]; c.im.setColorAt(this.local[i], col); this._dc.add(c); }
  getMatrixAt(i, m) { this.cellOf[i].im.getMatrixAt(this.local[i], m); return m; }
  computeBoundingSphere() { for (const c of this.list) { c.im.computeBoundingSphere(); c.im.frustumCulled = true; } }
  // distance culling (draw distance + half a cell) and, with a ViewCull, view culling: a cell outside the
  // camera frustum (and whose shadow cannot reach it) is hidden, so it also leaves the shadow pass
  cull(cam, vc) {
    const md = typeof this.maxDist === 'function' ? this.maxDist() : this.maxDist; const r = md === Infinity ? Infinity : md + this.cs * 0.71;
    for (const c of this.list) {
      const s = c.im.boundingSphere; const dx = (s ? s.center.x : c.x) - cam.x, dz = (s ? s.center.z : c.z) - cam.z;
      c.im.visible = c.n > 0 && dx * dx + dz * dz < r * r && (!vc || !s || vc.sphere(s.center, s.radius));
    }
  }
}

// ---------------------------------------------------------------- picture of an analogue drone camera
// One screen-sized quad multiplied over the finished frame: tint, soft scan lines, light snow, a slow hum bar and the
// dark corners in a single cheap pass (they used to be a CSS filter plus three full-screen 2D canvas fills per frame)
export class DroneLook {
  constructor() {
    const N = 128, d = new Uint8Array(N * N * 4); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 256;
    const tx = new THREE.DataTexture(d, N, N); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uN: { value: tx }, uOff: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, uGain: { value: 1 }, uSnow: { value: 0.1 }, uTint: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      // the frame becomes frame * (rgb + a), so up to twice as bright
      fragmentShader: `uniform sampler2D uN; uniform vec2 uOff, uRes; uniform float uT, uGain, uSnow; uniform vec3 uTint; varying vec2 vUv;
void main(){ vec2 d = vUv - 0.5; float n = texture2D(uN, vUv * uRes / 256.0 + uOff).r - 0.5;
  float f = uGain * (1.0 - 0.17 * step(2.0, mod(gl_FragCoord.y, 3.0))) * (1.0 + n * uSnow) * (1.0 - 0.9 * smoothstep(0.1, 0.6, dot(d, d)));
  float b = fract(vUv.y + uT * 0.09) - 0.5; f *= 1.0 + 0.05 * exp(-b * b * 260.0);
  gl_FragColor = vec4(uTint * f * 0.5, f * 0.5); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); q.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(q); this.cam = new THREE.Camera(); this.nT = 0;
  }
  render(r, dt, night) {
    const u = this.mat.uniforms, ac = r.autoClear, sh = r.shadowMap.autoUpdate; u.uT.value = (u.uT.value + dt) % 1000; u.uGain.value = night ? 2 : 1; u.uSnow.value = night ? 0.45 : 0.2; if (night) u.uTint.value.set(1, 0.88, 0.94); else u.uTint.value.set(1, 0.95, 0.86);
    if ((this.nT -= dt) <= 0) { this.nT = 0.04; u.uOff.value.set(Math.random(), Math.random()); }
    r.getDrawingBufferSize(u.uRes.value); r.setRenderTarget(null); r.autoClear = false; r.shadowMap.autoUpdate = false; r.render(this.scene, this.cam); r.autoClear = ac; r.shadowMap.autoUpdate = sh;
  }
}
