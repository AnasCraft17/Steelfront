// Light and surface effects shared by the materials and the post chain. Quality is the "lux" graphics setting:
//   0 off, 1 in the materials only (soft contact-hardening shadows, light through leaves, rim light, caustics, relief),
//   2 also a half-resolution pass for ambient occlusion and sun shafts in the haze, 3 the same with more samples.
import * as THREE from 'three';

// uniforms shared by reference by every patched material
export const LUX = { uLux: { value: 1 }, uLTime: { value: 0 }, uWet: { value: 0 }, uSunK: { value: 1 } };
export const WATER_LEVEL = -1.2; // = WATER_Y in terrain.js

// ---------------------------------------------------------------- soft shadows
// The PCF branch of three's shadow lookup becomes a contact-hardening one (PCSS): the farther the shadow falls from what
// throws it, the wider its edge. The scatter of the samples is fixed to the ground, not to the screen (a pattern that
// repeats every NOISE texels, by which steps the shadow map moves: see snapSun), or shadows crawl and blink as the camera
// moves. Grass takes one steady value per tuft (gfx.js), with fewer samples. shadowRadius carries the penumbra per unit of depth (see setShadow).
const NOISE = 16;
export function installLux() {
  // What a cut-out picture (leaves, nets, signs) leaves blank must not reach the depth buffer either: some phones keep the depth of a discarded pixel in the
  // picture the light pass reads, and every tree stood in a dark box. A shader that writes the depth itself is not tested before it has run.
  const D = 'dithering_fragment'; if (!THREE.ShaderChunk[D].includes('gl_FragDepth')) THREE.ShaderChunk[D] += '\n#if defined( USE_ALPHATEST ) && __VERSION__ >= 300\n\tgl_FragDepth = gl_FragCoord.z;\n#endif\n';
  const C = THREE.ShaderChunk, k = 'shadowmap_pars_fragment', a = C[k].indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = C[k].indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
  if (a < 0 || b < 0) return;
  C[k] = C[k].slice(0, a) + `#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texel = vec2( 1.0 ) / shadowMapSize;
#ifdef LUX_GRASS
			shadow = 0.25 * ( texture2DCompare( shadowMap, shadowCoord.xy + texel * vec2( 0.7, 1.7 ), shadowCoord.z ) + texture2DCompare( shadowMap, shadowCoord.xy + texel * vec2( -1.7, 0.7 ), shadowCoord.z )
				+ texture2DCompare( shadowMap, shadowCoord.xy + texel * vec2( -0.7, -1.7 ), shadowCoord.z ) + texture2DCompare( shadowMap, shadowCoord.xy + texel * vec2( 1.7, -0.7 ), shadowCoord.z ) );
#else
			vec2 nc = mod( floor( shadowCoord.xy * shadowMapSize * 3.0 ), ${(NOISE * 3).toFixed(1)} );
			float ang = 6.2831853 * fract( 52.9829189 * fract( dot( nc, vec2( 0.06711056, 0.00583715 ) ) ) );
			float zSum = 0.0, zN = 0.0;
			for ( int i = 0; i < 6; i ++ ) {
				float r = sqrt( ( float( i ) + 0.5 ) / 6.0 ), t = float( i ) * 2.3999632 + ang;
				float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + vec2( cos( t ), sin( t ) ) * r * texel * 7.0 ) );
				if ( d < shadowCoord.z ) { zSum += d; zN += 1.0; }
			}
			if ( zN > 0.0 ) {
				vec2 pen = clamp( vec2( ( shadowCoord.z - zSum / zN ) * shadowRadius ), texel * 1.1, texel * 9.0 );
				shadow = 0.0;
				for ( int i = 0; i < 12; i ++ ) {
					float r = sqrt( ( float( i ) + 0.5 ) / 12.0 ), t = float( i ) * 2.3999632 + ang;
					shadow += texture2DCompare( shadowMap, shadowCoord.xy + vec2( cos( t ), sin( t ) ) * r * pen, shadowCoord.z );
				}
				shadow /= 12.0;
			}
#endif
		` + C[k].slice(b);
}
export function setShadow(renderer, sun, g) {
  const soft = g.lux >= 1 && g.shadows >= 2; renderer.shadowMap.type = soft ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  const c = sun.shadow.camera; sun.shadow.radius = soft ? (c.far - c.near) * 0.045 / (c.right - c.left) : 1;
}

// The shadow map follows the tank in whole steps of its own grid (seen from the sun), so the same spot of ground always falls
// on the same texel: a map that slides along makes every shadow edge shimmer while driving.
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _o = new THREE.Vector3();
export function snapSun(sun, focus, dir) {
  const c = sun.shadow.camera, st = (c.right - c.left) / sun.shadow.mapSize.x * NOISE; _x.crossVectors(sun.up, dir); if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(dir, _x);
  const q = (v, s) => Math.round(focus.dot(v) / s) * s; _o.copy(_x).multiplyScalar(q(_x, st)).addScaledVector(_y, q(_y, st)).addScaledVector(dir, q(dir, 4));
  sun.target.position.copy(_o); sun.position.copy(_o).addScaledVector(dir, 400);
}

// ---------------------------------------------------------------- GLSL snippets
export const LUX_PARS = 'uniform float uLux, uLTime, uWet, uSunK;\n';
// net of light focused by the waves onto what lies under water (p in metres)
export const CAUSTICS = `float caustic(vec2 p) {
  vec2 q = mod(p * 1.7, 6.2831853) - 250.0, i = q; float c = 1.0, t = uLTime * 0.55 + 23.0;
  for (int n = 0; n < 3; n++) { float a = t * (1.0 - 3.5 / float(n + 1)); i = q + vec2(cos(a - i.x) + sin(a + i.y), sin(a - i.y) + cos(a + i.x)); c += 1.0 / length(vec2(q.x / (sin(i.x + a) / 0.005), q.y / (cos(i.y + a) / 0.005))); }
  c = 1.17 - pow(c / 3.0, 1.4); return min(pow(abs(c), 8.0), 3.0); }
`;
// light through leaves and blades: brightest looking towards the sun, a soft glow on the side away from it
export const translucent = (k, self) => `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{ vec3 L = directionalLights[0].direction; float sh = directLight.color.g / max(directionalLights[0].color.g, 1e-4);
  float back = pow(saturate(dot(geometryViewDir, -normalize(L + geometryNormal * 0.35))), 3.0), thin = saturate(-dot(geometryNormal, L)) * 0.45;
  reflectedLight.directDiffuse += uLux * directionalLights[0].color * mix(${self.toFixed(2)}, 1.0, sh) * material.diffuseColor * vec3(1.15, 1.25, 0.4) * (back * 1.3 + thin) * ${k.toFixed(2)}; }
#endif`;
// the sky's rim on edges turned away from the eye, stronger against the light
export const RIM = `#include <lights_fragment_end>
{ float rim = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.5), up = saturate((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).y * geometryNormal.y * 0.5 + 0.6);
  vec3 rl = irradiance * 0.3 * up;
#if NUM_DIR_LIGHTS > 0
  rl += directLight.color * saturate(0.5 - 0.5 * dot(geometryViewDir, directLight.direction)) * 0.12;
#endif
  reflectedLight.indirectSpecular += uLux * rim * rl; }`;

// ---------------------------------------------------------------- relief maps out of a colour texture
// one RGBA8 image per texture: x and y of the normal, roughness, cavity occlusion. Rows run upwards like the flipped canvas.
export function reliefPixels(c, { bump = 2, rough = 0.9, vary = 0.3 } = {}) {
  const s = c.width, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, s, s).data, L = new Float32Array(s * s), B = new Float32Array(s * s), T = new Float32Array(s * s), out = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const o = ((s - 1 - y) * s + x) * 4; L[y * s + x] = (d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11) / 255; }
  const R = Math.max(2, s >> 6), W = 2 * R + 1, m = s - 1; // wrapped box blur = the coarse height
  for (let y = 0; y < s; y++) { let a = 0; for (let k = -R; k <= R; k++) a += L[y * s + (k & m)]; for (let x = 0; x < s; x++) { T[y * s + x] = a / W; a += L[y * s + ((x + R + 1) & m)] - L[y * s + ((x - R) & m)]; } }
  for (let x = 0; x < s; x++) { let a = 0; for (let k = -R; k <= R; k++) a += T[(k & m) * s + x]; for (let y = 0; y < s; y++) { B[y * s + x] = a / W; a += T[((y + R + 1) & m) * s + x] - T[((y - R) & m) * s + x]; } }
  const H = (x, y) => { const i = (y & m) * s + (x & m); return L[i] * 0.6 + B[i] * 2.2; }, u8 = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * bump, dy = (H(x, y - 1) - H(x, y + 1)) * bump, l = Math.hypot(dx, dy, 1), i = y * s + x, cav = L[i] - B[i];
    out[i * 4] = u8(dx / l * 0.5 + 0.5); out[i * 4 + 1] = u8(dy / l * 0.5 + 0.5); out[i * 4 + 2] = u8(rough + (0.45 - L[i]) * vary); out[i * 4 + 3] = u8(1 + Math.min(0, cav) * 4.5);
  }
  return out;
}
export function reliefTexture(layers, s) { // several textures as layers of one array texture (one sampler)
  const t = new THREE.DataArrayTexture(new Uint8Array(s * s * 4 * layers), s, s, layers); for (let i = 0; i < t.image.data.length; i += 4) { t.image.data[i] = t.image.data[i + 1] = 128; t.image.data[i + 2] = 235; t.image.data[i + 3] = 255; }
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------------------------------------------------------------- planar reflection of the river
// The scene once more from below the water line, small, every second frame, and only while water is in view.
export class PlanarReflection {
  constructor(level) { this.y = level; this.cam = new THREE.PerspectiveCamera(); this.cam.userData.low = true; this.matrix = new THREE.Matrix4(); this.on = false; this.tick = 0; this.rt = null; }
  render(r, scene, cam, height, hide) {
    if (cam.position.y < this.y + 0.2) { this.on = false; return; }
    const w = Math.round(height * cam.aspect); if (!this.rt || this.rt.height !== height || this.rt.width !== w) { if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(w, height, { type: THREE.HalfFloatType }); this.on = false; }
    if (this.on && (this.tick ^= 1)) return;
    const c = this.cam, p = cam.position, f = _a.set(0, 0, -1).applyQuaternion(cam.quaternion), u = _b.set(0, 1, 0).applyQuaternion(cam.quaternion);
    c.position.set(p.x, 2 * this.y - p.y, p.z); c.up.set(-u.x, u.y, -u.z); f.y = -f.y; c.up.set(u.x, -u.y, u.z).negate(); c.lookAt(_c.copy(c.position).add(f)); c.near = cam.near; c.far = Math.min(cam.far, 900);
    c.fov = cam.fov; c.aspect = cam.aspect; c.updateProjectionMatrix(); c.updateMatrixWorld();
    // near plane = the water surface, so nothing below it shows (Lengyel's oblique frustum)
    const P = c.projectionMatrix, pl = _p.setFromNormalAndCoplanarPoint(_a.set(0, 1, 0), _c.set(0, this.y - 0.05, 0)).applyMatrix4(c.matrixWorldInverse), v = _v.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = P.elements;
    _q.set((Math.sign(v.x) + e[8]) / e[0], (Math.sign(v.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v.multiplyScalar(2 / v.dot(_q)); e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w;
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(P).multiply(c.matrixWorldInverse);
    const was = hide.map(o => o && o.visible); hide.forEach(o => { if (o) o.visible = false; });
    const su = r.shadowMap.autoUpdate, rt = r.getRenderTarget(); r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(rt); r.shadowMap.autoUpdate = su;
    hide.forEach((o, i) => { if (o) o.visible = was[i]; }); this.on = true;
  }
  dispose() { if (this.rt) this.rt.dispose(); this.rt = null; this.on = false; }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _p = new THREE.Plane(), _v = new THREE.Vector4(), _q = new THREE.Vector4();

// ---------------------------------------------------------------- half-resolution light pass
// Grass is marked by alpha 0 in the picture (gfx.js) and left out of the occlusion, both as receiver and as occluder: blades are
// thinner than a pixel, and what the resolved depth buffer holds of them changes from frame to frame on phones, so the whole
// meadow blinked. It gets a steady GRASS_AO instead.
// red: ambient occlusion from the depth buffer; green: sunlight scattered by the haze along the view ray, marched through
// the shadow map so buildings, trees and tanks cut shafts into it; blue: distance, for the edge-aware blur and upsampling
const VS = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const MARCH = `#include <packing>
varying vec2 vUv; uniform sampler2D tC, tDepth, tShadow, tNoise; uniform mat4 uPI, uCW, uSM; uniform vec3 uSun; uniform vec2 uPx; uniform float uP11, uDen, uTime, uHasS, uFar;
vec3 vp(vec2 uv) { vec4 p = uPI * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main() {
  vec3 P = vp(vUv); float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), ao = 1.0, dist = length(P);
  if (-P.z < 110.0 && texture2D(tC, vUv).a > 0.5) {
    vec3 r = vp(vUv + vec2(uPx.x, 0.0)) - P, l = P - vp(vUv - vec2(uPx.x, 0.0)), t = vp(vUv + vec2(0.0, uPx.y)) - P, b = P - vp(vUv - vec2(0.0, uPx.y));
    vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
    float R = 1.1 + 0.012 * -P.z, rad = min(R * uP11 / (2.0 * -P.z), 0.16), s = 0.0;
    for (int i = 0; i < AO_N; i++) { float k = (float(i) + ign) / float(AO_N), a = float(i) * 2.3999632 + ign * 6.2831853;
      vec2 q = vUv + vec2(cos(a) * uPx.x / uPx.y, sin(a)) * rad * k; vec3 v = vp(q) - P; float d2 = dot(v, v), f = max(1.0 - d2 / (R * R), 0.0); s += texture2D(tC, q).a * f * max((dot(v, N) - 0.02 - 0.0025 * -P.z) / (sqrt(d2) + 0.05), 0.0); }
    ao = mix(clamp(1.0 - s * 2.3 / float(AO_N), 0.0, 1.0), 1.0, smoothstep(60.0, 110.0, -P.z)); }
  float sc = 0.0;
  if (uDen > 0.0) {
    vec3 o = uCW[3].xyz, d = (uCW * vec4(P / dist, 0.0)).xyz; float L = min(dist, 130.0), st = L / float(VOL_N), mu = dot(d, uSun);
    for (int i = 0; i < VOL_N; i++) { vec3 x = o + d * (float(i) + ign) * st; float lit = 1.0;
      if (uHasS > 0.5) { vec3 c = (uSM * vec4(x, 1.0)).xyz; if (c.x > 0.0 && c.x < 1.0 && c.y > 0.0 && c.y < 1.0 && c.z < 1.0) lit = step(c.z - 0.0008, unpackRGBAToDepth(texture2D(tShadow, c.xy))); }
      float n = texture2D(tNoise, x.xz * 0.011 + vec2(uTime * 0.004, x.y * 0.02)).r; sc += lit * (0.45 + 1.1 * n) * exp(-max(x.y, 0.0) * 0.035); }
    float g = 0.72, ph = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) * 0.2 + 0.12; sc *= st * uDen * ph * (dist > 1500.0 ? 0.45 : 1.0); }
  gl_FragColor = vec4(ao, sc, min(dist, 1000.0), 1.0); }`;
const BLUR = `varying vec2 vUv; uniform sampler2D tL; uniform vec2 uPx;
void main() { vec3 c = texture2D(tL, vUv).rgb; vec2 s = vec2(0.0); float w = 0.0;
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec3 q = texture2D(tL, vUv + (vec2(float(x), float(y)) + 0.5) * uPx).rgb; float k = max(0.0, 1.0 - abs(q.z - c.z) / (0.25 + c.z * 0.03)); s += q.xy * k; w += k; }
  gl_FragColor = vec4(w > 0.0 ? s / w : c.xy, c.z, 1.0); }`;
const GRASS_AO = '0.9';
const COMP = `varying vec2 vUv; uniform sampler2D tC, tL, tDepth; uniform mat4 uPI; uniform vec2 uPx; uniform vec3 uCol; uniform float uShow;
void main() { vec4 c = texture2D(tC, vUv); vec4 p = uPI * vec4(vec3(vUv, texture2D(tDepth, vUv).x) * 2.0 - 1.0, 1.0); float z = min(length(p.xyz / p.w), 1000.0), w = 1e-4; vec2 s = texture2D(tL, vUv).xy * 1e-4;
  for (int i = 0; i < 4; i++) { vec3 q = texture2D(tL, vUv + (vec2(float(i & 1), float(i >> 1)) - 0.5) * uPx).rgb; float k = 1.0 / (0.02 + abs(q.z - z) / (0.1 + z * 0.02)); s += q.xy * k; w += k; } s /= w;
  float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)), ao = mix(s.x, 1.0, smoothstep(1.2, 3.5, l) * 0.8); ao = mix(${GRASS_AO}, ao, clamp(c.a, 0.0, 1.0));
  gl_FragColor = vec4(uShow > 0.5 ? (uShow > 1.5 ? vec3(s.y) * uCol * 2.0 : vec3(ao)) : c.rgb * ao + uCol * s.y, c.a); }`;

export class LightPass {
  constructor(camera, sun, noise, level, w, h) {
    Object.assign(this, { camera, sun, enabled: true, needsSwap: true, clear: false, renderToScreen: false, density: 0, time: 0 });
    const m = (fs, u, defines) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), defines, depthTest: false, depthWrite: false, toneMapped: false });
    const M4 = () => new THREE.Matrix4(), px = () => new THREE.Vector2();
    this.march = m(MARCH, { tC: null, tDepth: null, tShadow: null, tNoise: noise, uPI: M4(), uCW: M4(), uSM: M4(), uSun: new THREE.Vector3(), uPx: px(), uP11: 1, uDen: 0, uTime: 0, uHasS: 0, uFar: 1 }, { AO_N: level >= 3 ? 14 : 8, VOL_N: level >= 3 ? 20 : 11 });
    this.blur = m(BLUR, { tL: null, uPx: px() }); this.comp = m(COMP, { tC: null, tL: null, tDepth: null, uPI: M4(), uPx: px(), uCol: new THREE.Color(), uShow: 0 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g, this.march); this.quad.frustumCulled = false; this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.a = new THREE.WebGLRenderTarget(1, 1, o); this.b = new THREE.WebGLRenderTarget(1, 1, o); this.setSize(w, h);
  }
  setSize(w, h) { const x = Math.max(1, w >> 1), y = Math.max(1, h >> 1); this.a.setSize(x, y); this.b.setSize(x, y); for (const m of [this.march, this.blur, this.comp]) m.uniforms.uPx.value.set(1 / x, 1 / y); }
  draw(r, m, rt) { this.quad.material = m; r.setRenderTarget(rt); r.render(this.quad, this.oc); }
  render(r, write, read, dt) {
    const u = this.march.uniforms, c = this.camera, S = this.sun.shadow, d = read.depthTexture, su = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; this.time += dt || 0;
    u.tC.value = read.texture; u.tDepth.value = d; u.uPI.value.copy(c.projectionMatrixInverse); u.uCW.value.copy(c.matrixWorld); u.uP11.value = c.projectionMatrix.elements[5]; u.uTime.value = this.time;
    u.uSun.value.copy(this.sun.position).sub(this.sun.target.position).normalize(); u.uDen.value = this.density; const has = this.sun.castShadow && S.map; u.uHasS.value = has ? 1 : 0; if (has) { u.tShadow.value = S.map.texture; u.uSM.value.copy(S.matrix); }
    this.draw(r, this.march, this.a); this.blur.uniforms.tL.value = this.a.texture; this.draw(r, this.blur, this.b);
    const v = this.comp.uniforms; v.tC.value = read.texture; v.tL.value = this.b.texture; v.tDepth.value = d; v.uPI.value.copy(c.projectionMatrixInverse); v.uCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity);
    this.draw(r, this.comp, this.renderToScreen ? null : write); r.shadowMap.autoUpdate = su;
  }
  dispose() { this.a.dispose(); this.b.dispose(); this.march.dispose(); this.blur.dispose(); this.comp.dispose(); this.quad.geometry.dispose(); }
}
