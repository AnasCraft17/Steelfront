// Visual effects: pooled GPU point particles, flashes, tracers, decals.
import * as THREE from 'three';
import { rocketGeo } from './design.js';
import { puffSprite } from './gfx.js';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';

// ---- impact decal textures (canvas, generated once). Alpha carries the shape; all three wrap the hit mesh.
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function blot(g, r, cx, cy, rad, n, col, jit) { // irregular soft blob
  for (let i = 0; i < n; i++) { const a = r() * 6.283, d = r() * rad * jit, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, rr = rad * (0.35 + r() * 0.5);
    const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); }
}
function decalTex(kind, seed) {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = rng(seed * 7919 + 13), m = N / 2;
  if (kind === 'bare') { // armour panel torn off: dark bare backing plate, torn bright edge, bolt holes, soot
    const pts = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), rr = N * (0.36 + r() * 0.06) * Math.min(sq, 1.35); pts.push([m + Math.cos(a) * rr, m + Math.sin(a) * rr]); }
    const poly = (k, st) => { g.fillStyle = st; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](m + (x - m) * k, m + (y - m) * k)); g.fill(); };
    poly(1.06, 'rgba(170,165,152,0.95)'); poly(0.97, 'rgba(58,58,54,1)'); poly(0.9, 'rgba(46,46,43,1)');
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${80 + r() * 40},${78 + r() * 36},${70 + r() * 30},0.35)`; g.fillRect(m - N * 0.3 + r() * N * 0.6, m - N * 0.3 + r() * N * 0.6, 2 + r() * 8, 1 + r() * 3); }
    g.fillStyle = 'rgba(10,10,9,0.9)'; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) { g.beginPath(); g.arc(m + x * N * 0.27, m + y * N * 0.27, 2.6, 0, 7); g.fill(); }
    blot(g, r, m, m, N * 0.2, 12, 'rgba(12,11,10,0.35)', 0.6);
  } else if (kind === 'he') { // HE blast: patchy soot splash, scorched centre, no hole
    blot(g, r, m, m, N * 0.3, 26, 'rgba(18,16,14,0.38)', 0.9);
    blot(g, r, m, m, N * 0.16, 10, 'rgba(8,7,6,0.6)', 0.6);
    for (let i = 0; i < 30; i++) { const a = r() * 6.283, d = N * (0.1 + r() * 0.36); g.fillStyle = `rgba(160,150,135,${0.25 + r() * 0.35})`; g.beginPath(); g.arc(m + Math.cos(a) * d, m + Math.sin(a) * d, 0.8 + r() * 1.8, 0, 7); g.fill(); } // fragment pits
  } else {
    // soot ring and radial scorch streaks
    blot(g, r, m, m, N * 0.26, 14, 'rgba(20,18,15,0.32)', 0.5);
    g.strokeStyle = 'rgba(25,22,18,0.35)'; g.lineCap = 'round';
    for (let i = 0; i < 18; i++) { const a = r() * 6.283, l = N * (0.18 + r() * 0.24); g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(m + Math.cos(a) * N * 0.08, m + Math.sin(a) * N * 0.08); g.lineTo(m + Math.cos(a) * l, m + Math.sin(a) * l); g.stroke(); }
    // bright scraped bare steel around the impact
    const sc = g.createRadialGradient(m, m, N * 0.04, m, m, N * 0.17); sc.addColorStop(0, 'rgba(190,188,180,0.95)'); sc.addColorStop(0.6, 'rgba(150,146,138,0.7)'); sc.addColorStop(1, 'rgba(120,115,105,0)');
    g.fillStyle = sc; g.beginPath(); for (let i = 0; i <= 20; i++) { const a = i / 20 * 6.283, rr = N * (0.13 + r() * 0.05); g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * rr, m + Math.sin(a) * rr); } g.fill();
    if (kind === 'pen') { // the hole: jagged black core with a darker burnt lip
      g.fillStyle = 'rgba(40,30,22,0.95)'; g.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.283, rr = N * (0.085 + r() * 0.02); g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * rr, m + Math.sin(a) * rr); } g.fill();
      g.fillStyle = 'rgba(2,2,2,1)'; g.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.283, rr = N * (0.058 + r() * 0.016); g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * rr, m + Math.sin(a) * rr); } g.fill();
    } else { // dent / gouge: shaded crater without a hole
      const d = g.createRadialGradient(m - N * 0.015, m - N * 0.015, 0, m, m, N * 0.07); d.addColorStop(0, 'rgba(70,66,60,0.9)'); d.addColorStop(0.7, 'rgba(120,116,108,0.85)'); d.addColorStop(1, 'rgba(210,206,198,0.8)');
      g.fillStyle = d; g.beginPath(); g.arc(m, m, N * 0.07, 0, 7); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.18, 'rgba(255,150,40,0.9)'); gr.addColorStop(0.45, 'rgba(200,60,10,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

function softSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const VS = `attribute float size; attribute vec4 rgba; varying vec4 vC; uniform float scale;
void main(){ vC=rgba; vec4 mv=modelViewMatrix*vec4(position,1.0); float d=-mv.z;
  // a puff right at the lens would become a screen-sized square: fade it out over the last few metres and cap the size
  vC.a*=smoothstep(1.0,4.0,d); gl_PointSize=min(size*scale/max(0.1,d), scale*0.9); gl_Position=projectionMatrix*mv; }`;
const FS = `uniform float hdr; uniform sampler2D map; varying vec4 vC; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC.rgb*hdr,vC.a*t.a); if(gl_FragColor.a<0.01) discard; }`;

// smoke trails of rockets in the air: one soft band per rocket that starts at its nozzle and follows its whole path, turned to
// the camera, spreading and thinning with age. All of them are one mesh (48 rockets in the air: one draw call)
// (vE: how far a place is from the band's two ends, in band widths: it thins out there, and never ends in a straight cut)
const RVS = `attribute vec4 rgba; attribute vec2 ends; varying vec4 vC; varying vec2 vU, vE; void main(){ vC=rgba; vU=uv; vE=ends; vec4 mv=modelViewMatrix*vec4(position,1.0); vC.a*=smoothstep(0.6,3.0,-mv.z); gl_Position=projectionMatrix*mv; }`;
// (the pattern is read from a small picture: worked out with sin and fract in the shader it failed on some phones, whose bands were then black slabs)
const RFS = `uniform sampler2D noise; varying vec4 vC; varying vec2 vU, vE;
void main(){ float b=texture2D(noise,vec2(vU.x*0.07,vU.y*0.16+0.2)).r, s=texture2D(noise,vec2(vU.x*0.17+0.55,vU.y*0.31)).r, e=abs(vU.y*2.0-1.0)+(b-0.5)*0.55;
 float a=(1.0-smoothstep(0.25,0.95,e))*(0.62+0.6*s)*smoothstep(0.0,1.0,vE.x+(b-0.5)*0.5)*smoothstep(0.0,1.0,vE.y+(s-0.5)*0.5);
 float A=clamp(vC.a*a,0.0,1.0); if(A<0.01) discard; gl_FragColor=vec4(vC.rgb*(0.86+0.24*s),A); }`;
function noiseTex() { // smooth random pattern, 16 x 16 cells, repeating
  const N = 64, C = 16, r = rng(4711), v = Array.from({ length: C * C }, r), d = new Uint8Array(N * N * 4), k = t => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * C / N, w = y * C / N, i = Math.floor(u), j = Math.floor(w), f = k(u - i), g = k(w - j), at = (a, b) => v[(b % C) * C + a % C], o = (y * N + x) * 4;
    d[o] = d[o + 1] = d[o + 2] = 255 * ((at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g); d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const RP = 30, RT = 72, RLIFE = 2.8; // points in a trail, trails at once, how long smoke stays (s)
class Ribbons {
  constructor(scene) {
    this.list = []; const n = RP * RT * 2, g = this.geo = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.pa = at('position', 3); this.ca = at('rgba', 4); this.ua = at('uv', 2); this.ea = at('ends', 2); const ix = [];
    for (let t = 0; t < RT; t++) for (let i = 0; i + 1 < RP; i++) { const a = (t * RP + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix); g.setDrawRange(0, 0);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { noise: { value: noiseTex() } }, vertexShader: RVS, fragmentShader: RFS, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = 2; scene.add(this.m);
  }
  add(s) { if (this.list.length >= RT) this.list.shift(); const r = { s, pts: [], d: 0, live: true, t: 0 }; this.list.push(r); return r; }
  // the nozzle is at (x, y, z) now; a = how thick the smoke leaves it
  head(r, x, y, z, a, dt) {
    const L = r.pts, q = L[L.length - 1]; r.live = true; if (q) r.d += Math.hypot(x - q.x, y - q.y, z - q.z);
    if (L.length > 1 && r.t < RLIFE / (RP - 4)) { q.x = x; q.y = y; q.z = z; q.d = r.d; q.a = a; q.age = 0; r.t += dt; } else { r.t = 0; L.push({ x, y, z, d: r.d, a, age: 0, vx: (Math.random() - 0.5) * 0.7, vy: 0.25 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.7 }); if (L.length > RP) L.shift(); }
  }
  update(dt, wind, cam) {
    let k = 0; const P = this.pa.array, C = this.ca.array, U = this.ua.array, E = this.ea.array;
    for (let i = this.list.length - 1; i >= 0; i--) { const r = this.list[i], L = r.pts; for (const q of L) { q.age += dt; const w = Math.min(1, q.age); q.x += (wind.x * 0.6 + q.vx) * w * dt; q.y += q.vy * w * dt; q.z += (wind.z * 0.6 + q.vz) * w * dt; } while (L.length && L[0].age > RLIFE) L.shift(); if (L.length < 2 && !r.live) this.list.splice(i, 1); r.live = false; }
    for (const r of this.list) { const L = r.pts, n = L.length; if (n < 2 || k >= RT) continue; const d0 = L[0].d, d1 = L[n - 1].d, far = Math.min(1, Math.max(0, (r.d - 12) / 28)); if (far <= 0) continue; let sx = 1, sy = 0, sz = 0;
      for (let i = 0; i < RP; i++) { const q = L[Math.min(i, n - 1)], a = L[Math.max(0, Math.min(i, n - 1) - 1)], b = L[Math.min(n - 1, i + 1)], tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z, cx = cam.x - q.x, cy = cam.y - q.y, cz = cam.z - q.z;
        let x = ty * cz - tz * cy, y = tz * cx - tx * cz, z = tx * cy - ty * cx; const l = Math.hypot(x, y, z); if (l > 1e-5) { sx = x / l; sy = y / l; sz = z / l; }
        const f = Math.min(1, q.age / RLIFE), w = Math.max(r.s * (0.13 + 0.95 * Math.pow(f, 0.55)), Math.hypot(cx, cy, cz) * 0.0011), o = (k * RP + i) * 2, al = far * q.a * Math.pow(1 - f, 1.25) * (i < n ? 1 : 0), c = 0.8 - 0.14 * f;
        for (let e = 0; e < 2; e++) { const g = e ? 1 : -1, j = (o + e) * 3, m = (o + e) * 4, u = (o + e) * 2; P[j] = q.x + sx * w * g; P[j + 1] = q.y + sy * w * g; P[j + 2] = q.z + sz * w * g; C[m] = c; C[m + 1] = c * 0.98; C[m + 2] = c * 0.95; C[m + 3] = al; U[u] = q.d / (2.4 * r.s); U[u + 1] = e; E[u] = (q.d - d0) / (2 * w); E[u + 1] = (d1 - q.d) / (2 * w); } }
      k++; }
    this.geo.setDrawRange(0, k * (RP - 1) * 6); this.m.visible = k > 0; if (k) this.pa.needsUpdate = this.ca.needsUpdate = this.ua.needsUpdate = this.ea.needsUpdate = true;
  }
}

class PointPool {
  constructor(scene, max, additive, tex) {
    this.max = max; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3);
    this.c = new Float32Array(max * 4); this.sz = new Float32Array(max);
    this.life = new Float32Array(max); this.ttl = new Float32Array(max);
    this.grow = new Float32Array(max); this.drag = new Float32Array(max); this.grav = new Float32Array(max);
    this.a0 = new Float32Array(max); this.fadeIn = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    this.pa = new THREE.BufferAttribute(this.p, 3); this.pa.setUsage(THREE.DynamicDrawUsage);
    this.ca = new THREE.BufferAttribute(this.c, 4); this.ca.setUsage(THREE.DynamicDrawUsage);
    this.sa = new THREE.BufferAttribute(this.sz, 1); this.sa.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.pa); geo.setAttribute('rgba', this.ca); geo.setAttribute('size', this.sa);
    geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, scale: { value: 400 }, hdr: { value: additive ? 2.4 : 1 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.pts = new THREE.Points(geo, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = additive ? 3 : 2;
    scene.add(this.pts); this.geo = geo;
  }
  emit(x, y, z, vx, vy, vz, size, r, g, b, a, ttl, grow = 0, drag = 0, grav = 0, fadeIn = 0) {
    let i;
    if (this.n < this.max) i = this.n++;
    else { // replace the oldest particle
      let best = 0, bl = -1; for (let k = 0; k < this.max; k += 7) { const f = this.life[k] / this.ttl[k]; if (f > bl) { bl = f; best = k; } } i = best;
    }
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.c[i * 4] = r; this.c[i * 4 + 1] = g; this.c[i * 4 + 2] = b; this.c[i * 4 + 3] = a; this.a0[i] = a;
    this.sz[i] = size; this.life[i] = 0; this.ttl[i] = ttl; this.grow[i] = grow; this.drag[i] = drag; this.grav[i] = grav; this.fadeIn[i] = fadeIn;
  }
  update(dt, wind) {
    let n = this.n;
    for (let i = 0; i < n; i++) {
      this.life[i] += dt;
      if (this.life[i] >= this.ttl[i]) { // swap-remove
        n--; this.copy(n, i); i--; continue;
      }
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.v[i * 3] = this.v[i * 3] * d + wind.x * this.drag[i] * dt; this.v[i * 3 + 1] = this.v[i * 3 + 1] * d - this.grav[i] * dt; this.v[i * 3 + 2] = this.v[i * 3 + 2] * d + wind.z * this.drag[i] * dt;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      this.sz[i] += this.grow[i] * dt;
      const f = this.life[i] / this.ttl[i];
      const fi = this.fadeIn[i] > 0 ? Math.min(1, this.life[i] / this.fadeIn[i]) : 1;
      this.c[i * 4 + 3] = this.a0[i] * (1 - f) * fi;
    }
    this.n = n;
    this.geo.setDrawRange(0, n);
    this.pa.needsUpdate = this.ca.needsUpdate = this.sa.needsUpdate = true;
  }
  // everything within r metres (on the map) of x, z is gone a moment later
  clear(x, z, r) { for (let i = 0; i < this.n; i++) if (Math.hypot(this.p[i * 3] - x, this.p[i * 3 + 2] - z) < r) this.ttl[i] = Math.min(this.ttl[i], this.life[i] + 0.15); }
  copy(from, to) {
    for (let k = 0; k < 3; k++) { this.p[to * 3 + k] = this.p[from * 3 + k]; this.v[to * 3 + k] = this.v[from * 3 + k]; }
    for (let k = 0; k < 4; k++) this.c[to * 4 + k] = this.c[from * 4 + k];
    this.sz[to] = this.sz[from]; this.life[to] = this.life[from]; this.ttl[to] = this.ttl[from]; this.grow[to] = this.grow[from];
    this.drag[to] = this.drag[from]; this.grav[to] = this.grav[from]; this.a0[to] = this.a0[from]; this.fadeIn[to] = this.fadeIn[from];
  }
}

export class FX {
  constructor(scene, quality) {
    this.scene = scene; this.q = quality; this.flames = true; // (false: what burns only smokes, the setting "Efek api")
    const tex = puffSprite();
    this.smoke = new PointPool(scene, Math.round(2600 * quality), false, tex);
    this.glow = new PointPool(scene, Math.round(1400 * quality), true, tex); this.rib = new Ribbons(scene);
    this.wind = new THREE.Vector3(1.2, 0, 0.6);
    this.lights = [];
    for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffb060, 0, 60, 2); scene.add(l); this.lights.push({ l, t: 0, d: 0.1 }); }
    this.tracers = [];
    const tg = new THREE.CylinderGeometry(0.05, 0.05, 1, 5, 1, true); tg.rotateX(Math.PI / 2);
    this.tracerGeo = tg;
    // impact decals: 3 variants of each kind, lit like the hull so they sit in the same light
    const dm = map => new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 0.75, metalness: 0.25 });
    this.decalMats = {}; for (const k of ['hit', 'pen', 'he', 'bare']) this.decalMats[k] = [0, 1, 2].map(i => dm(decalTex(k, i + (k === 'pen' ? 10 : k === 'he' ? 20 : k === 'bare' ? 30 : 0))));
    // penetration holes: a real CC0 bullet-hole photo decal (OpenGameArt, see README) once it has loaded
    if (typeof window !== 'undefined' && typeof Image !== 'undefined') new THREE.TextureLoader().load('assets/tex/bullethole.png', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; for (const m of this.decalMats.pen) { m.map = t; m.needsUpdate = true; } }, undefined, () => {});
    this.burnMat = new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, opacity: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, blending: THREE.AdditiveBlending });
    this.burns = [];
    this.fires = []; // persistent emitters
  }
  setScale(h, fov) { const s = h * 0.5 / Math.tan(fov * Math.PI / 360); this.smoke.mat.uniforms.scale.value = s; this.glow.mat.uniforms.scale.value = s; }
  n(c) { return Math.max(1, Math.round(c * this.q)); }

  flash(pos, intensity = 30, dur = 0.12, color = 0xffb060) {
    const L = this.lights.reduce((a, b) => (a.t > b.t ? b : a)); // dimmest
    L.l.position.copy(pos); L.l.color.setHex(color); L.l.intensity = intensity; L.t = dur; L.d = dur; L.base = intensity;
  }
  muzzle(pos, dir, big = true, aim = false) { // aim: own shot seen through the sight -> brief, thin smoke
    const s = big ? 1 : 0.25;
    for (let i = 0; i < this.n(big ? 22 : 3); i++) {
      const sp = (0.3 + Math.random()) * 30 * s;
      this.glow.emit(pos.x, pos.y, pos.z, dir.x * sp + (Math.random() - .5) * 8 * s, dir.y * sp + (Math.random() - .5) * 8 * s, dir.z * sp + (Math.random() - .5) * 8 * s, (2 + Math.random() * 3) * s, 1, 0.65, 0.25, 1, 0.12 + Math.random() * 0.08, 6 * s, 6);
    }
    if (big) {
      if (aim) { // only a short, thin puff that clears in well under a second
        for (let i = 0; i < this.n(6); i++) { const ang = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 6;
          this.smoke.emit(pos.x, pos.y, pos.z, dir.x * sp + Math.cos(ang) * 5, dir.y * sp + Math.random(), dir.z * sp + Math.sin(ang) * 5, 0.8 + Math.random() * 0.6, 0.78, 0.76, 0.73, 0.25, 0.5 + Math.random() * 0.3, 2.5, 2.5, -0.2); }
        this.flash(pos, 60, 0.1); return;
      }
      for (let i = 0; i < this.n(26); i++) {
        const sp = Math.random() * 14; const ang = Math.random() * Math.PI * 2;
        this.smoke.emit(pos.x, pos.y, pos.z, dir.x * sp + Math.cos(ang) * 4, dir.y * sp + Math.random() * 2, dir.z * sp + Math.sin(ang) * 4, 2 + Math.random() * 2, 0.75, 0.73, 0.7, 0.55, 2.5 + Math.random() * 2, 2.5, 1.4, -0.2);
      }
      // the blast leaves the muzzle as a ring that rolls outward beside the barrel, plus two strong side jets
      const up = Math.abs(dir.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const s1 = new THREE.Vector3().crossVectors(dir, up).normalize(), s2 = new THREE.Vector3().crossVectors(s1, dir).normalize();
      const ring = this.n(24);
      for (let i = 0; i < ring; i++) {
        const a = (i / ring) * Math.PI * 2 + Math.random() * 0.2, sp = 7 + Math.random() * 5, fw = 1 + Math.random() * 4;
        const vx = (s1.x * Math.cos(a) + s2.x * Math.sin(a)) * sp + dir.x * fw, vy = (s1.y * Math.cos(a) + s2.y * Math.sin(a)) * sp * 0.6 + dir.y * fw + 0.4, vz = (s1.z * Math.cos(a) + s2.z * Math.sin(a)) * sp + dir.z * fw;
        const c = 0.68 + Math.random() * 0.1;
        this.smoke.emit(pos.x - dir.x * 0.3, pos.y - dir.y * 0.3, pos.z - dir.z * 0.3, vx, vy, vz, 1.2 + Math.random() * 1.2, c, c * 0.98, c * 0.95, 0.6, 4 + Math.random() * 3, 1.6, 2.2, -0.12, 0.05);
      }
      for (const sgn of [1, -1]) for (let i = 0; i < this.n(10); i++) { // side jets, slightly behind the muzzle
        const sp = 9 + Math.random() * 10, back = -1 - Math.random() * 3;
        this.smoke.emit(pos.x, pos.y, pos.z, s1.x * sp * sgn + dir.x * back + (Math.random() - .5) * 2, 0.5 + Math.random() * 1.5, s1.z * sp * sgn + dir.z * back + (Math.random() - .5) * 2,
          1 + Math.random() * 1.4, 0.74, 0.72, 0.69, 0.55, 3.5 + Math.random() * 3, 1.8, 2.4, -0.1, 0.05);
      }
      this.flash(pos, 60, 0.1);
    }
  }
  // thin smoke still drifting out of the bore (and the bore evacuator) for a few seconds after a shot
  wisp(pos, k = 1) {
    this.smoke.emit(pos.x + (Math.random() - .5) * 0.15, pos.y, pos.z + (Math.random() - .5) * 0.15, (Math.random() - .5) * 0.5, 0.5 + Math.random() * 0.7, (Math.random() - .5) * 0.5,
      0.35 + Math.random() * 0.35, 0.72, 0.71, 0.7, 0.32 * k, 1.8 + Math.random() * 1.4, 1.5, 1.0, -0.25, 0.15);
  }
  explosion(pos, power = 1, dustCol = [0.45, 0.4, 0.33]) {
    const p = power;
    for (let i = 0; i < this.n(30 * p); i++) {
      const th = Math.random() * Math.PI * 2, u = Math.random(), sp = (4 + Math.random() * 16) * Math.sqrt(p);
      this.glow.emit(pos.x, pos.y, pos.z, Math.cos(th) * sp * (1 - u), u * sp * 1.2, Math.sin(th) * sp * (1 - u), (1.5 + Math.random() * 3) * Math.sqrt(p), 1, 0.55 + Math.random() * 0.2, 0.2, 1, 0.25 + Math.random() * 0.35, 3, 3, 2);
    }
    for (let i = 0; i < this.n(16 * p); i++) { // sparks/fragments
      const v = new THREE.Vector3(Math.random() - .5, Math.random() * 0.9, Math.random() - .5).normalize().multiplyScalar(20 + Math.random() * 30);
      this.glow.emit(pos.x, pos.y, pos.z, v.x, v.y, v.z, 0.35, 1, 0.8, 0.45, 1, 0.5 + Math.random() * 0.6, 0, 0.5, 9.8);
    }
    for (let i = 0; i < this.n(34 * p); i++) {
      const th = Math.random() * Math.PI * 2, sp = Math.random() * 9 * Math.sqrt(p);
      const dark = Math.random() < 0.5; const c = dark ? [0.16, 0.15, 0.14] : dustCol;
      this.smoke.emit(pos.x, pos.y + Math.random(), pos.z, Math.cos(th) * sp, 2 + Math.random() * 7 * Math.sqrt(p), Math.sin(th) * sp, (2 + Math.random() * 3) * Math.sqrt(p), c[0], c[1], c[2], 0.7, (3 + Math.random() * 4 * p) * (p < 0.35 ? 0.4 : 1), 2.2, 1.1, -0.15); // (a grenade's puff is soon gone)
    }
    this.flash(pos, 80 * p, 0.25);
  }
  sparks(pos, n = 12, normal) {
    for (let i = 0; i < this.n(n); i++) {
      const v = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
      if (normal && v.dot(normal) < 0) v.reflect(normal);
      v.multiplyScalar(10 + Math.random() * 25);
      this.glow.emit(pos.x, pos.y, pos.z, v.x, v.y, v.z, 0.25 + Math.random() * 0.2, 1, 0.85, 0.5, 1, 0.25 + Math.random() * 0.4, 0, 1, 9.8);
    }
    this.flash(pos, 15, 0.06, 0xffe0a0);
  }
  dust(pos, col, n = 1, size = 2, up = 1.5, spread = 1.2) {
    for (let i = 0; i < n; i++) this.smoke.emit(pos.x + (Math.random() - .5) * spread, pos.y, pos.z + (Math.random() - .5) * spread, (Math.random() - .5) * 2, Math.random() * up, (Math.random() - .5) * 2, size * (0.6 + Math.random() * 0.6), col[0], col[1], col[2], 0.38, 1.6 + Math.random() * 1.6, size * 0.9, 1.2, 0, 0.15);
  }
  // heavy, slow dust from crumbling masonry: large puffs that billow out and hang for several seconds
  debrisDust(pos, col, k = 1) {
    // shared budget so a whole building coming down doesn't flood the screen with overdraw
    const want = Math.max(1, Math.round(this.n(6 * k))); const n = Math.min(want, Math.floor(this.dustBudget ?? 40)); if (n <= 0) return; this.dustBudget = (this.dustBudget ?? 40) - n;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 3;
      this.smoke.emit(pos.x + (Math.random() - .5) * 2, pos.y + (Math.random() - .5) * 1.5, pos.z + (Math.random() - .5) * 2, Math.cos(a) * sp, Math.random() * 1.2, Math.sin(a) * sp,
        2.5 + Math.random() * 2.5, col[0] * (0.9 + Math.random() * 0.15), col[1] * (0.9 + Math.random() * 0.15), col[2] * (0.9 + Math.random() * 0.15), 0.5, 6 + Math.random() * 5, 1.1, 0.9, 0.12, 0.3);
    }
  }
  // one puff at a pipe's mouth: it leaves as wide as the pipe, fast and along it, then slows, widens and drifts off
  exhaust(p, d, e) {
    const j = () => Math.random() - 0.5, t = e.type === 'turbine', s = t ? 6 + 6 * e.load : 2.2 + 3.5 * e.rpm + 2.5 * e.puff, k = e.puff;
    const c = t ? 0.42 : e.type === 'diesel' ? 0.2 - 0.14 * k : 0.36 - 0.12 * k, a = t ? 0.05 + 0.05 * e.load : e.type === 'diesel' ? 0.16 + 0.14 * e.load + 0.42 * k : 0.11 + 0.08 * e.load + 0.25 * k;
    this.smoke.emit(p.x, p.y, p.z, e.vx * 0.75 + d.x * s + j() * 0.5, d.y * s + 0.25 + j() * 0.3, e.vz * 0.75 + d.z * s + j() * 0.5,
      e.r * 2.6, c, c * (e.type === 'petrol' ? 1.02 : 0.98), c * (e.type === 'petrol' ? 1.05 : 0.95), a, (t ? 0.7 : 1.1 + k) + Math.random() * 0.8, t ? 1.7 : 0.85 + 0.7 * k, 2.2, -0.35, 0.03);
  }
  splash(pos, n = 4, strength = 1) {
    for (let i = 0; i < this.n(n); i++) this.smoke.emit(pos.x + (Math.random() - .5) * 2, pos.y, pos.z + (Math.random() - .5) * 2, (Math.random() - .5) * 5 * strength, (2 + Math.random() * 5) * strength, (Math.random() - .5) * 5 * strength, 0.8 + Math.random(), 0.85, 0.9, 0.95, 0.6, 0.6 + Math.random() * 0.6, 1.2, 0.4, 9.8);
  }
  waterColumn(pos) {
    for (let i = 0; i < this.n(40); i++) this.smoke.emit(pos.x + (Math.random() - .5) * 2, pos.y, pos.z + (Math.random() - .5) * 2, (Math.random() - .5) * 6, 10 + Math.random() * 14, (Math.random() - .5) * 6, 1 + Math.random() * 1.5, 0.85, 0.9, 0.95, 0.7, 1.2 + Math.random() * 0.8, 1.5, 0.3, 9.8);
  }
  smokeScreen(pos, R = 14, ttl = 28) { // (a grenade's cloud is smaller and spreads faster than a shell's)
    const f = { pos: pos.clone(), t: 0, ttl, kind: 'screen', r: 0, R, em: 0 };
    this.fires.push(f); return f;
  }
  // a wreck is taken away: its flames (on the hull, the turret, the blown-off turret) and the smoke over it go with it
  clearWreck(t) {
    const own = o => { for (; o; o = o.parent) if (o === t.root || (t.flyingTurret && o === t.flyingTurret.obj)) return true; return false; }, P = t.pos;
    this.fires = this.fires.filter(f => f.kind !== 'fire' || !(f.obj ? own(f.obj) : Math.hypot(f.local.x - P.x, f.local.z - P.z) < 10));
    if (!t.alive || t.fire) { this.smoke.clear(P.x, P.z, 22); this.glow.clear(P.x, P.z, 22); }
  }
  fire(obj, local, ttl = 20, scale = 1) { // attached fire emitter (obj may be null for world)
    const f = { obj, local: local.clone(), t: 0, ttl, kind: 'fire', scale };
    this.fires.push(f); return f;
  }
  // burning propellant: a tall flame that shoots up, and the smoke thrown up with it
  jet(obj, local, ttl = 5, scale = 1) { const f = this.fire(obj, local, ttl, scale); f.jet = true; f.em = f.es = 0; return f; }
  // only smoke, from a wrecked gun
  plume(obj, local, ttl = 8, scale = 0.5) { const f = this.fire(obj, local, ttl, scale); f.thin = true; return f; }
  // everything that burns on a vehicle goes out (the smoke already in the air drifts away)
  douse(root) { let n = 0; for (const f of this.fires) { if (f.kind !== 'fire' || !f.obj) continue; let o = f.obj; while (o && o !== root) o = o.parent; if (o) { f.ttl = 0; n++; } } return n; }
  tracer(color = 0xffaa55, len = 14, w = 1) {
    const m = new THREE.Mesh(this.tracerGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.5), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.scale.set(w, w, len); this.scene.add(m); return m;
  }
  removeTracer(m) { this.scene.remove(m); if (m.material) m.material.dispose(); }
  // a rocket in flight: its body and the flame behind it (shared geometry and materials)
  rocket(rk) {
    if (!this.rkMat) { this.rkGeo = new Map(); this.rkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.2 });
      const f = this.rkFl = new THREE.ConeGeometry(0.16, 1, 10, 1, true); f.translate(0, -0.5, 0); f.rotateX(Math.PI / 2); f.scale(1, 1, 1); this.rkFm = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.7, 0.6), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); }
    if (!this.rkGeo.has(rk)) this.rkGeo.set(rk, rocketGeo(rk || undefined)); const g = new THREE.Group(); g.userData.s = rk ? rk.fx : 1;
    const b = new THREE.Mesh(this.rkGeo.get(rk), this.rkMat), f = new THREE.Mesh(this.rkFl, this.rkFm); b.castShadow = true; g.add(b, f); g.userData.f = f; this.scene.add(g); return g;
  }
  // the motor burns for a second and a half, then only a glow is left. Its smoke is a band from the nozzle back along the path
  // (Ribbons), thick while the motor burns and thin after it, as wide as the rocket is big; a few puffs give it body near by
  rocketFly(p, dt = 0.016) {
    const burn = p.life < 1.5, f = p.tracer.userData.f, cam = this.camAt, d = cam ? cam.distanceTo(p.pos) : 100, Q = p.tracer.userData.s || 1, z1 = Math.sqrt(Q), k = Math.max(1, d / 160) * Q; // (kept visible from afar)
    f.scale.set(k * (burn ? 1 + Math.random() * 0.3 : 0.6), k * (burn ? 1 + Math.random() * 0.3 : 0.6), k * (burn ? 3.2 + Math.random() * 1.6 : 0.9));
    const N = p.tracer.position; if (!p.rib) { p.rib = this.rib.add(z1); this.rib.head(p.rib, p.start.x, p.start.y, p.start.z, 0.75, 0); } this.rib.head(p.rib, N.x, N.y, N.z, burn ? 0.8 : Math.max(0.3, 0.8 - (p.life - 1.5) * 1.2), dt);
    if (!burn) return; const step = 4.5 / this.q * (Q < 1 ? 2 : 1), // (48 small ones in the air: half as many puffs)
      sp = Math.max(1, p.vel.length()); p.smk = p.smk === undefined ? step : p.smk; let u = p.traveled - p.smk;
    for (let i = 0; u >= 0 && i < 6; i++, u -= step) { p.smk += step; const q = u / sp, x = p.pos.x - p.vel.x * q, y = p.pos.y - p.vel.y * q, z = p.pos.z - p.vel.z * q, c = 0.62 + Math.random() * 0.12, j = () => (Math.random() - 0.5) * 1.2;
      this.smoke.emit(x, y, z, p.vel.x * 0.03 + j(), p.vel.y * 0.03 + j(), p.vel.z * 0.03 + j(), (0.35 + Math.random() * 0.3) * z1, c, c * 0.98, c * 0.95, 0.32, 2 + Math.random() * 0.8, 0.9 * z1, 1.2, -0.08, 0.04);
      if (u < 6) this.glow.emit(x, y, z, j(), j(), j(), 0.6 * z1, 1, 0.6, 0.25, 0.8, 0.12, 2, 2); }
  }
  // one rocket leaves the rail: fire and smoke blown out behind the launcher, dust from the ground under it
  launch(pos, dir, tail, s = 1) {
    const z = Math.sqrt(s); // size of the cloud: a small rocket's is small, an M-31's big
    for (let i = 0; i < this.n(12 * s); i++) { const sp = 6 + Math.random() * 22; this.glow.emit(tail.x, tail.y, tail.z, -dir.x * sp + (Math.random() - .5) * 5, -dir.y * sp + (Math.random() - .5) * 5, -dir.z * sp + (Math.random() - .5) * 5, (1 + Math.random() * 1.6) * z, 1, 0.62, 0.25, 1, 0.12 + Math.random() * 0.12, 5, 5); }
    for (let i = 0; i < this.n(11 * s); i++) { const sp = 3 + Math.random() * 13, c = 0.6 + Math.random() * 0.14; this.smoke.emit(tail.x, tail.y, tail.z, -dir.x * sp + (Math.random() - .5) * 5, -dir.y * sp * 0.5 + Math.random() * 1.6, -dir.z * sp + (Math.random() - .5) * 5, (1 + Math.random()) * z, c, c * 0.96, c * 0.9, 0.5, 2.6 + Math.random() * 2.4, 1.8 * z, 1.6, -0.1, 0.05); }
    this.flash(tail, 45 * s, 0.14, 0xffa050);
  }
  // glowing trail behind a main-gun round: a line through its last ~40 positions, brightest at the head, that
  // fades out after impact (the arc of the bullet drop stays visible for a moment)
  trail(color) {
    const N = 40, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setDrawRange(0, 0);
    const m = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.frustumCulled = false; this.scene.add(m);
    // a 1-pixel line is lost at range, so glowing dots of a fixed screen size run along it
    const pt = new THREE.Points(g, new THREE.PointsMaterial({ vertexColors: true, size: 3 * Math.min(2, globalThis.devicePixelRatio || 1), sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    pt.frustumCulled = false; m.add(pt);
    const tr = { m, pt, n: 0, N, c: new THREE.Color(color), fade: -1, step: 0 }; (this.trails || (this.trails = [])).push(tr); return tr;
  }
  trailPush(tr, p) {
    if ((tr.step++ & 1) && tr.n > 1) { const a = tr.m.geometry.attributes.position.array, i = (tr.n - 1) * 3; a[i] = p.x; a[i + 1] = p.y; a[i + 2] = p.z; } // move the head between samples
    else {
      const a = tr.m.geometry.attributes.position.array;
      if (tr.n === tr.N) { a.copyWithin(0, 3); tr.n--; }
      a[tr.n * 3] = p.x; a[tr.n * 3 + 1] = p.y; a[tr.n * 3 + 2] = p.z; tr.n++;
    }
    this.trailColor(tr, 1);
    tr.m.geometry.attributes.position.needsUpdate = true; tr.m.geometry.setDrawRange(0, tr.n);
  }
  trailColor(tr, k) {
    const c = tr.m.geometry.attributes.color.array;
    for (let i = 0; i < tr.n; i++) { const f = Math.pow((i + 1) / tr.n, 1.6) * k; c[i * 3] = tr.c.r * f; c[i * 3 + 1] = tr.c.g * f; c[i * 3 + 2] = tr.c.b * f; }
    tr.m.geometry.attributes.color.needsUpdate = true;
  }
  endTrail(tr, p) { if (p) this.trailPush(tr, p); tr.fade = 1.6; }
  updateTrails(dt) {
    if (!this.trails) return;
    for (let i = this.trails.length - 1; i >= 0; i--) { const tr = this.trails[i]; if (tr.fade < 0) continue;
      tr.fade -= dt; if (tr.fade <= 0) { this.scene.remove(tr.m); tr.m.geometry.dispose(); tr.m.material.dispose(); tr.pt.material.dispose(); this.trails.splice(i, 1); continue; }
      this.trailColor(tr, tr.fade / 1.6); }
  }
  // projected decal: wraps the actual surface of `mesh` (plate edges, wheel rims, turret curves) and is
  // parented to that mesh so it follows wheels, turret, gun and panels that fall off. kind: hit | pen | he
  decal(mesh, worldPos, worldNormal, size, kind = 'hit', burn = false) {
    const o = this._dh || (this._dh = new THREE.Object3D());
    o.position.copy(worldPos); o.lookAt(worldPos.clone().add(worldNormal)); o.rotateZ(kind === 'bare' ? (Math.random() - .5) * 0.25 : Math.random() * Math.PI * 2);
    mesh.updateMatrixWorld(true);
    let geo;
    try { geo = new DecalGeometry(mesh, worldPos, o.rotation, new THREE.Vector3(size, size, Math.max(0.35, size))); } catch (e) { return null; }
    if (!geo.attributes.position || geo.attributes.position.count === 0) { geo.dispose(); return null; }
    geo.applyMatrix4(new THREE.Matrix4().copy(mesh.matrixWorld).invert()); // into the mesh's own space
    const mats = this.decalMats[kind] || this.decalMats.hit;
    const m = new THREE.Mesh(geo, mats[Math.floor(Math.random() * mats.length)]); m.userData.decal = true; m.renderOrder = 1; m.receiveShadow = true;
    if (mesh.userData.free) mesh.userData.free(); // a wheel or side panel drawn in its tank's batch: by itself from now on
    mesh.add(m);
    if (burn) {
      const b = new THREE.Mesh(geo, this.burnMat.clone()); b.userData.decal = true; b.renderOrder = 2; b.scale.setScalar(1); mesh.add(b); this.burns.push({ m: b, t: 0 });
    }
    return m;
  }
  update(dt, camPos) {
    this.camAt = camPos;
    this.dustBudget = Math.min(40, (this.dustBudget ?? 40) + dt * 30);
    for (const L of this.lights) if (L.t > 0) { L.t -= dt; L.l.intensity = Math.max(0, L.base * L.t / L.d); }
    for (let i = this.burns.length - 1; i >= 0; i--) { const b = this.burns[i]; b.t += dt; b.m.material.opacity = Math.max(0, 1 - b.t / 4); if (b.t > 4) { b.m.parent && b.m.parent.remove(b.m); b.m.material.dispose(); this.burns.splice(i, 1); } }
    const tmp = new THREE.Vector3();
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i]; f.t += dt;
      if (f.t > f.ttl) { this.fires.splice(i, 1); continue; }
      if (f.kind === 'screen') {
        const grow = Math.min(1, f.t / (f.R < 14 ? 1.2 : 3)); f.r = f.R * grow;
        if (f.R < 14) { f.em += dt * this.n(12); for (; f.em >= 1; f.em--) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * f.r;
          this.smoke.emit(f.pos.x + Math.cos(a) * r, f.pos.y + Math.random() * 5 * grow, f.pos.z + Math.sin(a) * r, 0, 0.25, 0, 6 + Math.random() * 3, 0.87, 0.87, 0.85, 0.62 * Math.sqrt(1 - f.t / f.ttl), 4 + Math.random() * 2, 1.1, 0.3, -0.04, 0.8); } continue; }
        if (Math.random() < 0.9) for (let k = 0; k < this.n(3); k++) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * f.r;
          this.smoke.emit(f.pos.x + Math.cos(a) * r, f.pos.y + Math.random() * 6 * grow, f.pos.z + Math.sin(a) * r, 0, 0.3, 0, 7 + Math.random() * 5, 0.86, 0.86, 0.84, 0.5 * (1 - f.t / f.ttl), 5 + Math.random() * 3, 1.5, 0.3, -0.05, 1);
        }
        continue;
      }
      if (f.obj) f.obj.localToWorld(tmp.copy(f.local)); else tmp.copy(f.local);
      const s = f.scale;
      if (f.vents) { const R = Math.random, pick = () => { let r = R() * f.sum; for (const v of f.vents) if ((r -= v.w) <= 0) return v; return f.vents[0]; }, at = this._va || (this._va = new THREE.Vector3()), to = this._vd || (this._vd = new THREE.Vector3()), from = v => { v.obj.localToWorld(at.copy(v.p)); v.obj.localToWorld(to.copy(v.p).add(v.d)).sub(at).normalize(); };
        // flames lick out of the opening and turn upwards; the smoke rolls out after them, thick and close to the wall, and then rises
        const up = Math.min(1, f.t / 1.5); f.ef += this.flames ? dt * this.n(80) * up : 0; for (; f.ef >= 1; f.ef--) { from(pick()); const v = 1.5 + R() * 2.2; this.glow.emit(at.x + (R() - .5) * 0.3, at.y + (R() - .5) * 0.15, at.z + (R() - .5) * 0.3, to.x * v, to.y * v + 0.4, to.z * v, (0.3 + R() * 0.42) * s, 1, 0.24 + R() * 0.17, 0.05, 0.75, 0.3 + R() * 0.4, -0.55 * s, 0.9, -8); }
        f.es += dt * this.n(this.flames ? 30 : 16) * (0.3 + 0.7 * up); for (; f.es >= 1; f.es--) { from(pick()); const v = 1.2 + R() * 1.6, g = 0.07 + R() * 0.05; this.smoke.emit(at.x + to.x * 0.3, at.y + to.y * 0.3, at.z + to.z * 0.3, to.x * v, to.y * v + 0.5, to.z * v, (0.5 + R() * 0.4) * s, g, g * 0.95, g * 0.9, 0.62, 3.5 + R() * 3, 1.25 * s, 0.55, -1.5, 0.25); }
        continue; }
      if (f.thin) { if (Math.random() < dt * 14 * (1 - f.t / f.ttl)) this.smoke.emit(tmp.x, tmp.y, tmp.z, 0, 1.2 + Math.random(), 0, 0.5 * s, 0.16, 0.155, 0.15, 0.5, 2 + Math.random() * 1.5, 1.1 * s, 0.7, -0.2, 0.2); continue; }
      if (f.jet) { const u = f.t / f.ttl, p = Math.min(1, f.t / 0.12) * (1 - u * u) * (0.85 + 0.15 * Math.sin(f.t * 31)), R = Math.random;
        f.em += this.flames ? dt * this.n(95) * (0.4 + 0.6 * p) : 0; for (; f.em >= 1; f.em--) { const v = (13 + 13 * R()) * p * Math.sqrt(s); this.glow.emit(tmp.x + (R() - .5) * 0.5 * s, tmp.y + R() * 0.6, tmp.z + (R() - .5) * 0.5 * s, (R() - .5) * 1.6, v, (R() - .5) * 1.6, (0.55 + R() * 0.6) * s, 1, 0.2 + R() * 0.16, 0.05, 0.6, 0.28 + R() * 0.34, 1.1 * s, 0.9, 0); }
        f.es += dt * this.n(20); for (; f.es >= 1; f.es--) this.smoke.emit(tmp.x + (R() - .5) * s, tmp.y + (4 + 4 * R()) * p * s, tmp.z + (R() - .5) * s, (R() - .5), (8 + 6 * R()) * (0.4 + 0.6 * p), (R() - .5), 1.1 * s, 0.1, 0.095, 0.09, 0.6, 3 + R() * 2, 1.3 * s, 0.45, -0.2, 0.25);
        if (this.flames && R() < dt * 30 * p) this.glow.emit(tmp.x, tmp.y + 1, tmp.z, (R() - .5) * 9, 14 + R() * 12, (R() - .5) * 9, 0.22, 1, 0.8, 0.4, 1, 0.8 + R() * 0.7, 0, 0.4, 9.8); continue; }
      if (this.flames && Math.random() < 0.8) this.glow.emit(tmp.x + (Math.random() - .5) * s, tmp.y, tmp.z + (Math.random() - .5) * s, 0, 2 + Math.random() * 3, 0, 1.4 * s + Math.random() * s, 1, 0.45 + Math.random() * 0.25, 0.12, 0.9, 0.4 + Math.random() * 0.4, -1, 0.5, -1);
      if (Math.random() < 0.6) this.smoke.emit(tmp.x, tmp.y + 1, tmp.z, 0, 3 + Math.random() * 2, 0, 1.5 * s, 0.09, 0.085, 0.08, 0.6, 4 + Math.random() * 3, 2.2 * s, 0.6, -0.4, 0.3);
    }
    this.rib.update(dt, this.wind, camPos || tmp.set(0, 0, 0)); this.smoke.update(dt, this.wind); this.glow.update(dt, this.wind);
  }
  // smoke screens block line of sight (used by AI)
  blocksSight(a, b) {
    for (const f of this.fires) {
      if (f.kind !== 'screen' || f.r < 4) continue;
      const ab = tmpV.subVectors(b, a); const l = ab.length(); ab.divideScalar(l);
      const t = Math.max(0, Math.min(l, tmpV2.subVectors(f.pos, a).dot(ab)));
      const cx = a.x + ab.x * t - f.pos.x, cz = a.z + ab.z * t - f.pos.z;
      if (cx * cx + cz * cz < f.r * f.r && a.y + ab.y * t < f.pos.y + (f.R < 14 ? 7 : 12)) return true; // (a look from high up passes over it)
    }
    return false;
  }
}
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
