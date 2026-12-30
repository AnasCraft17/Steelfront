// The slow-motion part of the hit camera: the round flies in, the armour plate is shown cut open where it strikes, and the round
// works its way through it - a full-calibre shell bores in, a dart wears down as it goes, a shaped charge goes off on the surface
// and its jet burns a narrow hole - or it is stopped, shatters or glances off. Everything is unlit, in the struck tank's own frame.
import * as THREE from 'three';
import { buildRound, shade, roundMats, SCALE } from './rounds.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = v => { v = cl(v); return v * v * (3 - 2 * v); };
const solid = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide }), plateMat = solid.clone();
const hot = new THREE.MeshBasicMaterial({ color: 0xff7a22, transparent: true, side: THREE.DoubleSide }), dark = new THREE.MeshBasicMaterial({ color: 0x140c08, transparent: true, side: THREE.DoubleSide }), jetMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true });
const flashMat = new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.6, depthWrite: false }), tail = new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.35, depthWrite: false }), line = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), hatch = new THREE.LineBasicMaterial({ color: 0x59626a, transparent: true });
export class HitFilm {
  static warm() { const g = shade(new THREE.BoxGeometry(1, 1, 1), 0xffffff), l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0], 3)); l.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1], 3)); const M = roundMats(); return [new THREE.Mesh(g, solid), new THREE.Mesh(g, M.paint), ...buildRound({ t: 'HE' }).g.children.filter(o => o.isMesh && o.userData.over), new THREE.LineSegments(l, line)]; }
  constructor(cam, r, inv, kill) {
    this.lp = cam.lp; this.d = cam.ld; const d = this.d, n = this.n = r.nrm ? r.nrm.clone().transformDirection(inv).normalize() : d.clone().negate(); if (n.dot(d) > -0.03) n.copy(d).negate();
    this.R = buildRound(r.shot || { t: r.type }); const k = this.R.info.k; this.kind = k === 'dart' || k === 'ap' ? k : k === 'heat' || k === 'heatfs' ? 'heat' : 'he'; const cos = Math.max(0.12, -n.dot(d));
    this.th = cl(r.th * SCALE / 1000, 0.05, 0.48); this.L = Math.min(1.5, this.th / cos); this.part = r.eff > 0 ? cl(r.pen / r.eff, 0.12, 0.85) : 0.4;
    // the cut runs through the shot and the plate's normal; its open side faces the camera
    const side = V().crossVectors(d, UP), s = this.s = V().crossVectors(n, d); if (s.length() < 0.12) s.copy(side.lengthSq() > 0.01 ? side : V(1, 0, 0)); s.addScaledVector(n, -s.dot(n)).normalize(); if (Math.abs(s.dot(side)) > 0.2 ? s.dot(side) < 0 : s.y < 0) s.negate(); this.x = V().crossVectors(s, n).normalize();
    this.out = r.rdir ? r.rdir.clone().transformDirection(inv).normalize() : d.clone().addScaledVector(n, 2 * cos).normalize();
  }
  build(grp, put, pen, ric) {
    this.pen = pen; this.ric = ric; const { n, s, x, d, th, L } = this, all = this.all = new THREE.Group(); all.position.copy(this.lp); grp.add(all);
    const mid = d.dot(x) * L / 2, W = this.W = Math.max(0.62, this.R.r * 3), a = mid - W, b = mid + W, at = (u, v, w) => V().addScaledVector(x, u).addScaledVector(s, v).addScaledVector(n, w), P = [], C = [], quad = (p, col) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...p[i].toArray()); const c = new THREE.Color(col); C.push(c.r, c.g, c.b); } };
    // the plate, cut open: section, outer and inner face, ends
    quad([at(a, 0, 0), at(b, 0, 0), at(b, 0, -th), at(a, 0, -th)], 0x99a3aa); quad([at(a, 0, 0), at(b, 0, 0), at(b, -W, 0), at(a, -W, 0)], 0x55604c); quad([at(a, 0, -th), at(b, 0, -th), at(b, -W, -th), at(a, -W, -th)], 0x3c4238); quad([at(a, 0, 0), at(a, -W, 0), at(a, -W, -th), at(a, 0, -th)], 0x6d767c); quad([at(b, 0, 0), at(b, -W, 0), at(b, -W, -th), at(b, 0, -th)], 0x6d767c);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); all.add(this.plate = new THREE.Mesh(g, plateMat)); this.plate.renderOrder = 6;
    const H = []; for (let u = a - th; u < b; u += 0.07) { const u0 = Math.max(a, u), u1 = Math.min(b, u + th); if (u1 > u0) H.push(...at(u0, 0.002, -th + (u0 - u)).toArray(), ...at(u1, 0.002, -th + (u1 - u)).toArray()); } const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(H, 3)); all.add(this.lines = new THREE.LineSegments(hg, hatch)); this.lines.renderOrder = 6;
    // the hole on the cut: a dark channel with glowing edges, a unit strip from its mouth along the shot
    const R = this.R; this.hw = R.hole; this.hole = new THREE.Group(); const m = new THREE.Matrix4(), y = ric ? x.clone().multiplyScalar(Math.sign(d.dot(x)) || 1) : d.clone(), px = V().crossVectors(y, s).normalize(); m.makeBasis(px, y, s); this.hole.quaternion.setFromRotationMatrix(m);
    for (const [mat, k, off] of [[hot, 1.35, 0.004], [dark, 1, 0.007]]) { const q = new THREE.PlaneGeometry(1, 1), o = new THREE.Mesh(q, mat); o.frustumCulled = false; o.renderOrder = 7; o.userData.w = k * this.hw; o.userData.z = off; this.hole.add(o); }
    const c = x.dot(px); this.skew = ric ? 0 : cl(x.dot(d) / (Math.abs(c) < 0.2 ? 0.2 * (Math.sign(c) || 1) : c), -9, 9); this.inn = -Math.sign(px.dot(n)); this.hole.visible = false; all.add(this.hole);
    R.g.quaternion.setFromUnitVectors(UP, d); R.g.traverse(o => { o.renderOrder = o.userData.over ? 8.5 : 8; }); all.add(R.g); const tg = new THREE.CylinderGeometry(R.r * 0.25, R.r * 0.7, 1, 8); tg.translate(0, -0.5, 0); this.tail = new THREE.Mesh(tg, tail); this.tail.position.y = -R.len; this.tail.scale.y = 3; this.tail.rotation.x = 0; this.tail.renderOrder = 5; R.g.add(this.tail);
    const jg = new THREE.CylinderGeometry(0.008, 0.016, 1, 8); jg.translate(0, 0.5, 0); this.jet = new THREE.Mesh(jg, jetMat); this.jet.quaternion.copy(R.g.quaternion); this.jet.visible = false; this.jet.renderOrder = 8; all.add(this.jet);
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), flashMat.clone()); this.flash.visible = false; this.flash.renderOrder = 9; all.add(this.flash);
    // sparks thrown back out of the mouth, splinters off the back of the plate
    this.sp = []; const rnd = () => V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), end = d.clone().multiplyScalar(L);
    for (let i = 0; i < 70; i++) { const back = i < 34; if (!back && !pen) break; this.sp.push({ back, t: back ? 0.16 + 0.6 * i / 34 : 0.8 + Math.random() * 0.12, o: back ? V() : end.clone(), v: back ? n.clone().multiplyScalar(0.7).add(ric ? this.out.clone().multiplyScalar(0.8) : V()).addScaledVector(rnd(), 0.75).normalize().multiplyScalar(0.7 + Math.random() * 0.8) : d.clone().addScaledVector(rnd(), 0.62).normalize().multiplyScalar(1.6 + Math.random() * 2.2), k: 0.05 + Math.random() * 0.07 }); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.sp.length * 6), 3)); sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.sp.length * 6), 3)); this.sparks = new THREE.LineSegments(sg, line); this.sparks.frustumCulled = false; this.sparks.renderOrder = 9; all.add(this.sparks);
    all.traverse(o => put(o)); this.step(0, 1, 1, 1);
  }
  // the channel, so deep; its mouth (and its far end, once through) lie along the faces of the plate
  dig(depth, k = 1) {
    this.hole.visible = depth > 0; if (depth <= 0) return; const f = this.skew, slim = Math.min(1, 0.42 * this.W / Math.max(1e-6, Math.abs(f) * this.hw)); // (a very slanting hit: the mouth stays on the plate)
    for (const o of this.hole.children) { const w = o.userData.w * k * slim, z = o.userData.z, P = o.geometry.attributes.position, a = this.ric ? 0 : -w, b = this.ric ? this.inn * w * 0.8 : w; P.setXYZ(0, a, depth + a * f, z); P.setXYZ(1, b, depth + b * f, z); P.setXYZ(2, a, a * f, z); P.setXYZ(3, b, b * f, z); P.needsUpdate = true; }
  }
  boom(q, size, at) { const f = this.flash; f.visible = q > 0 && q < 1; if (f.visible) { f.position.copy(at); f.scale.setScalar(size * (0.25 + 0.75 * Math.sqrt(q))); f.material.opacity = 0.75 * (1 - q); } }
  // e: seconds since the start; the flight, the plate, the way on inside
  step(e, tIn, tArm, tThru) {
    const { d, L, R, pen, ric, kind } = this, q = cl((e - tIn) / tArm), q3 = cl((e - tIn - tArm) / tThru), G = R.g, bore = cl((q - 0.15) / 0.65), burst = kind === 'heat' || kind === 'he', deep = pen ? L : L * this.part;
    this.plate.visible = this.lines.visible = e > tIn - 0.4; plateMat.opacity = Math.min(sm((e - tIn + 0.4) / 0.3), 1 - 0.75 * sm(q3 * 1.6)); hatch.opacity = 0.7 * plateMat.opacity;
    let tip = 0; if (e < tIn) { const u = e / tIn; tip = -12 * (1 - u) ** 1.5 - 0.35; } else tip = q < 0.15 ? -0.35 * (1 - q / 0.15) : 0;
    G.visible = true; this.tail.visible = q < 0.15; this.jet.visible = false; let depth = 0;
    if (ric) { // glances off, leaving a groove
      if (q > 0.15) { const u = (q - 0.15) / 0.85, dir = d.clone().lerp(this.out, sm(u * 4)).normalize(); G.quaternion.setFromUnitVectors(UP, dir); G.position.copy(this.out).multiplyScalar(u * u * 1.6 + u * 0.35 + q3 * 7).addScaledVector(this.n, 0.05); depth = Math.min(0.34, u * 1.2); } else { G.quaternion.setFromUnitVectors(UP, d); G.position.copy(d).multiplyScalar(tip); }
      this.dig(depth, 0.5); this.boom((q - 0.14) / 0.3, 0.16, this.n.clone().multiplyScalar(0.05));
    } else if (burst) { // goes off on the surface; a shaped charge sends its jet in
      G.position.copy(d).multiplyScalar(tip); G.visible = q < 0.17; depth = kind === 'heat' ? deep * cl((q - 0.2) / 0.5) : deep * cl((q - 0.17) / 0.2) * (pen ? 1 : 0.5);
      if (kind === 'heat' && q > 0.2 && q3 < 1) { this.jet.visible = true; const a = -0.25 + 0.25 * sm((q - 0.6) / 0.3) + q3 * 2.2 * (pen ? 1 : 0), b = pen ? depth + (depth >= L ? sm((q - 0.7) / 0.3) * 0.5 + q3 * 2.8 : 0) : depth; if (!pen && q > 0.95) this.jet.visible = false; this.jet.position.copy(d).multiplyScalar(Math.min(a, b)); this.jet.scale.y = Math.max(1e-3, b - a); }
      this.dig(depth); this.boom((q - 0.16) / 0.4, R.burst, this.n.clone().multiplyScalar(0.06));
    } else { // bores through or gets stuck and breaks up
      depth = deep * (pen ? bore : 1 - (1 - bore) ** 2); if (q >= 0.15) tip = depth; if (pen && q > 0.8) tip = L + (q - 0.8) * 1.2 + q3 * 3; const wear = kind === 'dart' ? 1 - 0.55 * bore : 1; G.scale.set(1, wear, 1); R.cap.scale.set(1 + 0.25 * cl(bore * 9), 1 - cl(bore * 9), 1 + 0.25 * cl(bore * 9)); R.cap.position.y = -R.fold * cl(bore * 9); R.cap.visible = bore < 0.11;
      G.position.copy(d).multiplyScalar(tip); G.visible = pen ? q3 < 0.96 : q < 0.82; this.dig(depth);
      if (pen) this.boom((q - 0.78) / 0.22, 0.2, d.clone().multiplyScalar(L + 0.05)); else this.boom((q - 0.8) / 0.2, 0.24, V());
    }
    const A = this.sparks.geometry.attributes, P = A.position.array, C = A.color.array, life = tArm + tThru; this.sp.forEach((f, i) => {
      const t = e - tIn - f.t * tArm, on = t > 0 && t < (f.back ? 0.55 : 1.1), o = i * 6; if (!on) { P.fill(0, o, o + 6); C.fill(0, o, o + 6); return; }
      const u = 1 - t / (f.back ? 0.55 : 1.1), v = f.v.length(); for (let k = 0; k < 2; k++) { const w = Math.max(0, t - k * f.k / v); P[o + k * 3] = f.o.x + f.v.x * w; P[o + k * 3 + 1] = f.o.y + f.v.y * w - 0.6 * w * w; P[o + k * 3 + 2] = f.o.z + f.v.z * w; C[o + k * 3] = 1; C[o + k * 3 + 1] = 0.45 + 0.5 * u; C[o + k * 3 + 2] = 0.15 + 0.5 * u * u; }
    }); A.position.needsUpdate = A.color.needsUpdate = true;
  }
  // near the plate, looking on the open cut, while the round works on it (eye and focus in the tank's frame are moved)
  camera(e, [tIn, tArm], eye, focus) {
    const w = sm((e - tIn + 0.45) / 0.45) * (1 - sm((e - tIn - tArm) / 0.7)); if (w <= 0) return; const f = this.lp.clone().addScaledVector(this.d, this.L * 0.4), c = f.clone().addScaledVector(V().addScaledVector(this.s, 0.93).addScaledVector(this.n, 0.36).addScaledVector(UP, 0.12).normalize(), Math.max(2.3, 3.4 * this.W, 1.5 + this.R.len * 0.7)); eye.lerp(c, w); focus.lerp(f, w);
  }
}
