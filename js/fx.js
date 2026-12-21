// Visual effects: pooled GPU point particles, flashes, tracers, decals.
import * as THREE from 'three';
import { puffSprite } from './gfx.js';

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
const FS = `uniform sampler2D map; varying vec4 vC; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC.rgb,vC.a*t.a); if(gl_FragColor.a<0.01) discard; }`;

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
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, scale: { value: 400 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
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
  copy(from, to) {
    for (let k = 0; k < 3; k++) { this.p[to * 3 + k] = this.p[from * 3 + k]; this.v[to * 3 + k] = this.v[from * 3 + k]; }
    for (let k = 0; k < 4; k++) this.c[to * 4 + k] = this.c[from * 4 + k];
    this.sz[to] = this.sz[from]; this.life[to] = this.life[from]; this.ttl[to] = this.ttl[from]; this.grow[to] = this.grow[from];
    this.drag[to] = this.drag[from]; this.grav[to] = this.grav[from]; this.a0[to] = this.a0[from]; this.fadeIn[to] = this.fadeIn[from];
  }
}

export class FX {
  constructor(scene, quality) {
    this.scene = scene; this.q = quality;
    const tex = puffSprite();
    this.smoke = new PointPool(scene, Math.round(2600 * quality), false, tex);
    this.glow = new PointPool(scene, Math.round(1400 * quality), true, tex);
    this.wind = new THREE.Vector3(1.2, 0, 0.6);
    this.lights = [];
    for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffb060, 0, 60, 2); scene.add(l); this.lights.push({ l, t: 0, d: 0.1 }); }
    this.tracers = [];
    const tg = new THREE.CylinderGeometry(0.05, 0.05, 1, 5, 1, true); tg.rotateX(Math.PI / 2);
    this.tracerGeo = tg;
    this.decalGeo = new THREE.CircleGeometry(1, 12);
    this.decalMat = new THREE.MeshBasicMaterial({ color: 0x0b0a08, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    this.burnMat = new THREE.MeshBasicMaterial({ color: 0xff7a20, transparent: true, opacity: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, blending: THREE.AdditiveBlending });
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
      this.smoke.emit(pos.x, pos.y + Math.random(), pos.z, Math.cos(th) * sp, 2 + Math.random() * 7 * Math.sqrt(p), Math.sin(th) * sp, (2 + Math.random() * 3) * Math.sqrt(p), c[0], c[1], c[2], 0.7, 3 + Math.random() * 4 * p, 2.2, 1.1, -0.15);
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
  exhaust(pos, dir, load) {
    this.smoke.emit(pos.x, pos.y, pos.z, dir.x * 3 + (Math.random() - .5), 0.6 + Math.random(), dir.z * 3 + (Math.random() - .5), 0.7, 0.2, 0.2, 0.2, 0.12 + load * 0.2, 1.2 + Math.random(), 1.6, 1.5, -0.2, 0.1);
  }
  splash(pos, n = 4, strength = 1) {
    for (let i = 0; i < this.n(n); i++) this.smoke.emit(pos.x + (Math.random() - .5) * 2, pos.y, pos.z + (Math.random() - .5) * 2, (Math.random() - .5) * 5 * strength, (2 + Math.random() * 5) * strength, (Math.random() - .5) * 5 * strength, 0.8 + Math.random(), 0.85, 0.9, 0.95, 0.6, 0.6 + Math.random() * 0.6, 1.2, 0.4, 9.8);
  }
  waterColumn(pos) {
    for (let i = 0; i < this.n(40); i++) this.smoke.emit(pos.x + (Math.random() - .5) * 2, pos.y, pos.z + (Math.random() - .5) * 2, (Math.random() - .5) * 6, 10 + Math.random() * 14, (Math.random() - .5) * 6, 1 + Math.random() * 1.5, 0.85, 0.9, 0.95, 0.7, 1.2 + Math.random() * 0.8, 1.5, 0.3, 9.8);
  }
  smokeScreen(pos) {
    const f = { pos: pos.clone(), t: 0, ttl: 28, kind: 'screen', r: 0 };
    this.fires.push(f); return f;
  }
  fire(obj, local, ttl = 20, scale = 1) { // attached fire emitter (obj may be null for world)
    const f = { obj, local: local.clone(), t: 0, ttl, kind: 'fire', scale };
    this.fires.push(f); return f;
  }
  tracer(color = 0xffaa55, len = 14, w = 1) {
    const m = new THREE.Mesh(this.tracerGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.scale.set(w, w, len); this.scene.add(m); return m;
  }
  removeTracer(m) { this.scene.remove(m); m.material.dispose(); }
  decal(parent, worldPos, worldNormal, size, burn = false) {
    const local = parent.worldToLocal(worldPos.clone());
    const m = new THREE.Mesh(this.decalGeo, this.decalMat);
    const wq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), worldNormal);
    const pq = parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    m.quaternion.copy(pq.multiply(wq));
    const ps = parent.getWorldScale(new THREE.Vector3()).x;
    m.position.copy(local).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(m.quaternion), 0.02 / ps);
    m.scale.setScalar(size / ps);
    parent.add(m);
    if (burn) {
      const b = new THREE.Mesh(this.decalGeo, this.burnMat.clone());
      b.position.copy(m.position); b.quaternion.copy(m.quaternion); b.scale.setScalar(size * 0.6 / ps);
      parent.add(b); this.burns.push({ m: b, t: 0 });
    }
    return m;
  }
  update(dt, camPos) {
    this.dustBudget = Math.min(40, (this.dustBudget ?? 40) + dt * 30);
    for (const L of this.lights) if (L.t > 0) { L.t -= dt; L.l.intensity = Math.max(0, L.base * L.t / L.d); }
    for (let i = this.burns.length - 1; i >= 0; i--) { const b = this.burns[i]; b.t += dt; b.m.material.opacity = Math.max(0, 1 - b.t / 4); if (b.t > 4) { b.m.parent && b.m.parent.remove(b.m); b.m.material.dispose(); this.burns.splice(i, 1); } }
    const tmp = new THREE.Vector3();
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i]; f.t += dt;
      if (f.t > f.ttl) { this.fires.splice(i, 1); continue; }
      if (f.kind === 'screen') {
        const grow = Math.min(1, f.t / 3); f.r = 14 * grow;
        if (Math.random() < 0.9) for (let k = 0; k < this.n(3); k++) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * f.r;
          this.smoke.emit(f.pos.x + Math.cos(a) * r, f.pos.y + Math.random() * 6 * grow, f.pos.z + Math.sin(a) * r, 0, 0.3, 0, 7 + Math.random() * 5, 0.86, 0.86, 0.84, 0.5 * (1 - f.t / f.ttl), 5 + Math.random() * 3, 1.5, 0.3, -0.05, 1);
        }
        continue;
      }
      if (f.obj) f.obj.localToWorld(tmp.copy(f.local)); else tmp.copy(f.local);
      const s = f.scale;
      if (Math.random() < 0.8) this.glow.emit(tmp.x + (Math.random() - .5) * s, tmp.y, tmp.z + (Math.random() - .5) * s, 0, 2 + Math.random() * 3, 0, 1.4 * s + Math.random() * s, 1, 0.45 + Math.random() * 0.25, 0.12, 0.9, 0.4 + Math.random() * 0.4, -1, 0.5, -1);
      if (Math.random() < 0.6) this.smoke.emit(tmp.x, tmp.y + 1, tmp.z, 0, 3 + Math.random() * 2, 0, 1.5 * s, 0.09, 0.085, 0.08, 0.6, 4 + Math.random() * 3, 2.2 * s, 0.6, -0.4, 0.3);
    }
    this.smoke.update(dt, this.wind); this.glow.update(dt, this.wind);
  }
  // smoke screens block line of sight (used by AI)
  blocksSight(a, b) {
    for (const f of this.fires) {
      if (f.kind !== 'screen' || f.r < 4) continue;
      const ab = tmpV.subVectors(b, a); const l = ab.length(); ab.divideScalar(l);
      const t = Math.max(0, Math.min(l, tmpV2.subVectors(f.pos, a).dot(ab)));
      const cx = a.x + ab.x * t - f.pos.x, cz = a.z + ab.z * t - f.pos.z;
      if (cx * cx + cz * cz < f.r * f.r) return true;
    }
    return false;
  }
}
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
