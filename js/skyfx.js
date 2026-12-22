// Sky extras on top of three's physical (Preetham) sky: a drifting cloud layer and a sun flare.
// Clouds: a dome drawn at the far plane; each view ray is projected onto a cloud deck ~1.5 km up and shaded
// with fractal noise: thick cores darker underneath, sunlit silver edges, warmer at sunrise / sunset, more and
// greyer cover when overcast. Flare: a glare and a row of ghosts on the line sun -> screen centre (DOM layer,
// screen blend), only while the sun is on screen and not hidden by terrain, buildings, trees or the cloud deck.
import * as THREE from 'three';

const CLOUD_VS = `
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // at the far plane, behind everything
}`;
const CLOUD_FS = `
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uTint; uniform float uCover; uniform float uTime; uniform float uDark; uniform float uOn;
varying vec3 vDir;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + vec2(17.1, 9.3); a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  if (d.y < 0.01 || uOn < 0.5) discard;
  vec2 uv = d.xz / (d.y + 0.08) * 0.9 + vec2(uTime * 0.006, uTime * 0.0025);
  float warp = fbm(uv * 0.6 + 3.1);
  float c = fbm(uv + warp * 0.6);
  float dens = smoothstep(1.0 - uCover, 1.0 - uCover + 0.32, c);
  if (dens < 0.003) discard;
  // light through the cloud: sample a little toward the sun; thicker there = darker base
  float c2 = fbm(uv + warp * 0.6 + normalize(uSun.xz + 1e-4) * 0.18 * clamp(uSun.y + 0.3, 0.2, 1.0));
  float shade = clamp(1.0 - (c2 - c) * 2.4 - dens * 0.35, 0.35, 1.15);
  float toSun = max(dot(d, uSun), 0.0);
  float silver = pow(toSun, 12.0) * (1.0 - dens) * 1.6;
  vec3 base = mix(vec3(0.62, 0.66, 0.72), vec3(1.0), shade) * uTint;
  base = mix(base, base * vec3(0.55, 0.57, 0.6), uDark);           // overcast: grey cover
  vec3 col = base * (0.55 + 0.6 * uSunCol) + uSunCol * silver;
  float horizon = smoothstep(0.01, 0.14, d.y);                       // fade into the haze at the horizon
  gl_FragColor = vec4(col, dens * horizon * 0.92);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class SkyFX {
  constructor(game) {
    this.g = game;
    this.u = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uTint: { value: new THREE.Color(1, 1, 1) },
      uCover: { value: 0.45 }, uTime: { value: 0 }, uDark: { value: 0 }, uOn: { value: 1 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m);
    this.dome.frustumCulled = false; this.dome.renderOrder = -1; this.dome.scale.setScalar(100);
    game.scene.add(this.dome);
    // the physical sky is calibrated in raw radiance: under the battle exposure it came out washed-out white, so
    // the clouds vanished into it. Scale its brightness and restore saturation (deep blue zenith, pale horizon).
    const sm = game.sky.material; sm.uniforms.uK = { value: 0.45 }; sm.uniforms.uSat = { value: 1.5 };
    sm.fragmentShader = sm.fragmentShader.replace('uniform vec3 up;', 'uniform vec3 up; uniform float uK; uniform float uSat;')
      .replace('gl_FragColor = vec4( retColor, 1.0 );', 'retColor *= uK; float lum = dot(retColor, vec3(0.2126, 0.7152, 0.0722)); retColor = max(mix(vec3(lum), retColor, uSat), 0.0);\n\t\t\tgl_FragColor = vec4( retColor, 1.0 );');
    sm.needsUpdate = true; this.skyU = sm.uniforms;
    this.makeFlare();
    this.vis = 0; this.occT = 0; this.occ = 1;
  }
  // called from setTime: sun direction, sunset tint, cloud cover per weather
  setEnv(sunDir, elev, weather, night) {
    const u = this.u; u.uSun.value.copy(sunDir);
    const low = THREE.MathUtils.clamp(1 - elev / 18, 0, 1);
    u.uSunCol.value.setRGB(1, 1 - low * 0.35, 1 - low * 0.6);
    u.uTint.value.setRGB(1, 1 - low * 0.12, 1 - low * 0.25);
    u.uCover.value = weather === 'clear' ? 0.5 : weather === 'fog' ? 0.6 : 0.9;
    const over = weather === 'overcast' || weather === 'rain';
    this.skyU.uK.value = over ? 0.6 : weather === 'fog' ? 0.6 : 0.45; this.skyU.uSat.value = over ? 0.9 : weather === 'fog' ? 1.1 : 1.5;
    u.uDark.value = weather === 'overcast' || weather === 'rain' ? 0.8 : weather === 'fog' ? 0.4 : 0;
    u.uOn.value = night ? 0 : 1;
    this.flareOK = !night && elev > -1 && (weather === 'clear' || weather === 'fog');
    this.flareK = weather === 'fog' ? 0.35 : 1;
  }
  makeFlare() {
    const box = document.createElement('div');
    box.id = 'sunflare';
    box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;mix-blend-mode:screen;overflow:hidden;opacity:0';
    // [distance along sun->centre (0 = sun, 1 = centre, 2 = mirrored), size (fraction of screen height), colour, shape]
    this.parts = [[0, 0.9, '255,236,200', 'glow', 0.6], [0, 0.18, '255,250,235', 'core', 0.95], [0, 1.8, '255,215,160', 'streak', 0.7],
      [0.45, 0.07, '160,220,255', 'hex', 0.5], [0.7, 0.12, '120,255,180', 'hex', 0.28], [1.15, 0.05, '255,200,120', 'disc', 0.45],
      [1.35, 0.17, '140,170,255', 'hex', 0.3], [1.7, 0.09, '255,150,120', 'disc', 0.35], [2.0, 0.32, '200,230,255', 'ring', 0.3]].map(([t, s, c, k, a]) => {
      const e = document.createElement('div'); e.style.cssText = 'position:absolute;left:0;top:0;border-radius:50%;will-change:transform';
      if (k === 'glow') e.style.background = `radial-gradient(circle, rgba(${c},.75) 0%, rgba(${c},.25) 18%, rgba(${c},0) 60%)`;
      else if (k === 'core') e.style.background = `radial-gradient(circle, rgba(${c},1) 0%, rgba(${c},.6) 30%, rgba(${c},0) 70%)`;
      else if (k === 'streak') { e.style.borderRadius = '50%'; e.style.background = `radial-gradient(ellipse 50% 2.5%, rgba(${c},.9) 0%, rgba(${c},.35) 40%, rgba(${c},0) 100%)`; }
      else if (k === 'ring') e.style.background = `radial-gradient(circle, rgba(${c},0) 55%, rgba(${c},.5) 62%, rgba(${c},0) 70%)`;
      else if (k === 'hex') { e.style.borderRadius = '0'; e.style.clipPath = 'polygon(25% 5%,75% 5%,100% 50%,75% 95%,25% 95%,0 50%)'; e.style.background = `radial-gradient(circle, rgba(${c},.35) 0%, rgba(${c},.8) 85%, rgba(${c},.2) 100%)`; }
      else e.style.background = `radial-gradient(circle, rgba(${c},.9) 0%, rgba(${c},.4) 60%, rgba(${c},0) 72%)`;
      box.appendChild(e); return { e, t, s, a, k };
    });
    document.body.appendChild(box); this.box = box;
  }
  // is the sun hidden behind something solid? (terrain, buildings, model buildings, trees) - cheap, twice a second
  occluded() {
    const g = this.g, cam = g.camera.position, d = g.sunDir, w = g.world;
    if (!w) return false;
    const T = w.T; for (let s = 4; s < 900; s += s < 60 ? 4 : 15) { const x = cam.x + d.x * s, y = cam.y + d.y * s, z = cam.z + d.z * s; if (y < T.heightAt(x, z)) return true; if (y > 260) break; }
    const far = cam.clone().addScaledVector(d, Math.min(600, 200 / Math.max(0.05, d.y)));
    const hit = w.raycast(cam, far); return !!hit;
  }
  update(dt, cam, active) {
    this.u.uTime.value += dt; this.dome.position.copy(cam.position);
    const g = this.g; let want = 0, sx = 0, sy = 0;
    if (active && this.flareOK && g.sunDir) {
      const p = cam.position.clone().addScaledVector(g.sunDir, 1000).project(cam);
      if (p.z < 1 && Math.abs(p.x) < 1.25 && Math.abs(p.y) < 1.25) {
        this.occT -= dt; if (this.occT <= 0) { this.occT = 0.25; this.occ = this.occluded() ? 0 : 1; }
        const edge = Math.max(Math.abs(p.x), Math.abs(p.y)); // fades as the sun leaves the frame
        want = this.occ * THREE.MathUtils.clamp((1.2 - edge) / 0.35, 0, 1) * this.flareK * (g.view === 'gunner' ? 0.6 : 1);
        sx = p.x; sy = p.y;
      }
    }
    this.vis += (want - this.vis) * Math.min(1, dt * 6);
    if (this.vis < 0.01) { if (this.box.style.opacity !== '0') this.box.style.opacity = '0'; return; }
    this.box.style.opacity = this.vis.toFixed(3);
    const W = innerWidth, H = innerHeight, x0 = (sx * 0.5 + 0.5) * W, y0 = (-sy * 0.5 + 0.5) * H, cx = W / 2, cy = H / 2;
    const toC = Math.hypot(cx - x0, cy - y0) / Math.hypot(cx, cy); // ghosts brighter when the sun is near the centre
    for (const f of this.parts) {
      const x = x0 + (cx - x0) * f.t, y = y0 + (cy - y0) * f.t, s = f.s * H * (f.k === 'streak' ? 1 : 1);
      const a = f.t === 0 ? f.a : f.a * (1 - toC * 0.6);
      f.e.style.width = s + 'px'; f.e.style.height = (f.k === 'streak' ? s : s) + 'px'; f.e.style.opacity = a.toFixed(3);
      f.e.style.transform = `translate(${(x - s / 2).toFixed(1)}px,${(y - s / 2).toFixed(1)}px)`;
    }
  }
}
