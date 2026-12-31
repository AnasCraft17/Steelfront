// Keeping the game light on weak phones without touching the resolution: cheaper light in every material when post-processing
// is off, and a governor that lets details smaller than a pixel or two go sooner when the phone cannot keep up.
import * as THREE from 'three';
import { S as CFG } from './config.js';

const P = 'lights_physical_pars_fragment', D = 'dithering_fragment'; let FULL = null, now = null;
const between = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) return null; return [i, j]; };
// without a picture of the sky to mirror, the mirrored light is nought: not worked out at all (the same picture, always)
export function installLite() {
  const C = THREE.ShaderChunk, i = C[P].indexOf('void RE_IndirectSpecular_Physical'), j = i < 0 ? -1 : C[P].indexOf('{', i); if (j < 0) return;
  let d = 0, e = j; for (; e < C[P].length; e++) { if (C[P][e] === '{') d++; else if (C[P][e] === '}' && !--d) break; }
  C[P] = C[P].slice(0, j + 1) + '\n#if defined( USE_ENVMAP ) || defined( USE_CLEARCOAT ) || defined( USE_SHEEN )\n' + C[P].slice(j + 1, e) + '\n#endif\n' + C[P].slice(e);
}
// The sun's glint in one short sum instead of six dot products and two roots (the usual approximation on phones), and cut-out leaves no longer
// write the depth themselves (only the light pass needs that): the phone can again skip what lies hidden behind them.
// Goes with post-processing off: turning that on changes the tone mapping, so every shader is built anew and nothing stale stays.
export function setLite(on) {
  const C = THREE.ShaderChunk; if (!FULL) FULL = { [P]: C[P], [D]: C[D] }; if (on === now) return; now = on; C[P] = FULL[P]; C[D] = FULL[D]; if (!on) return;
  const r = between(C[P], 'vec3 BRDF_GGX(', 'vec2 LTC_Uv('); if (r) C[P] = C[P].slice(0, r[0]) + `vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	float nh = saturate( dot( normal, normalize( lightDir + viewDir ) ) ), r = material.roughness, a = r * r, a2 = a * a, d = nh * nh * ( a2 - 1.0 ) + 1.0;
	return material.specularColor * min( ( r * 0.25 + 0.25 ) * a2 * RECIPROCAL_PI / ( d * d ), 40.0 );
}
` + C[P].slice(r[1]);
  C[D] = C[D].replace(/\n#if defined\( USE_ALPHATEST \)[\s\S]*?gl_FragDepth[\s\S]*?#endif\n/, '\n');
}
// how much larger (in pixels) a detail may be before it is drawn: 1 = the finest
export class Governor {
  constructor() { this.x = 0; this.low = this.high = 0; this.fps = 0; }
  base() { const g = CFG.gfx; return g.post > 1 ? 1 : g.post ? 1.2 : g.texture ? 1.7 : 2.1; }
  get k() { return this.base() + this.x; }
  // el: seconds since the last picture
  tick(el, running) {
    if (!running || el > 0.5) { this.low = this.high = 0; return; } const want = CFG.gfx.fps === 30 ? 30 : 60; this.fps = this.fps ? this.fps + (1 / Math.max(el, 1e-3) - this.fps) * Math.min(1, el * 1.5) : want;
    if (this.fps < want * 0.85) { this.high = 0; if ((this.low += el) > 2) { this.low = 0; this.x = Math.min(1.4, this.x + 0.2); } }
    else if (this.fps > want * 0.96) { this.low = 0; if ((this.high += el) > 12) { this.high = 0; this.x = Math.max(0, this.x - 0.1); } } else this.low = this.high = 0;
  }
}
