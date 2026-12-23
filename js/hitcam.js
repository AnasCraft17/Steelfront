// Hit camera: after one of the player's shells strikes a tank, a small window (top right) shows the target in
// x-ray: its hull see-through, the internal modules and crew as boxes coloured by their state (grey intact,
// yellow damaged, red destroyed), the shell's path into the armour and, on a penetration, the spall cone.
// The view is rendered into the main canvas under the window's frame (scissor), from the side the shell came
// from, slowly circling; it uses its own render layer so terrain, buildings and other tanks are not drawn.
import * as THREE from 'three';

const LAYER = 5, LIFE = 4.2;
const COL = { ok: 0x9aa4a8, dmg: 0xffc23a, dead: 0xff3b2f, crew: 0x6fb6ff };

// a crew member as a simple seated figure (head, torso, arms, thighs, shins) filling his station's box,
// facing the front of the tank (+z); w/h/d are the box's width, height and depth in model units
function crewFigure(mat, w, h, d) {
  const g = new THREE.Group(), add = (geo, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.renderOrder = 3; g.add(m); return m; };
  const H = Math.min(h, 1.15), r = H * 0.1, hipY = -h / 2 + H * 0.3, shY = hipY + H * 0.4, z0 = -d * 0.15;
  add(new THREE.SphereGeometry(r, 12, 9), 0, shY + r * 1.45, z0 + 0.03);                               // head
  add(new THREE.SphereGeometry(r * 1.08, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, shY + r * 1.6, z0 + 0.03); // helmet
  add(new THREE.CapsuleGeometry(H * 0.12, shY - hipY - H * 0.12, 4, 10), 0, (hipY + shY) / 2, z0, -0.12);   // torso
  const leg = new THREE.CapsuleGeometry(H * 0.055, H * 0.26, 3, 8), arm = new THREE.CapsuleGeometry(H * 0.04, H * 0.24, 3, 8);
  for (const sx of [-1, 1]) {
    add(leg, sx * H * 0.075, hipY, z0 + H * 0.17, Math.PI / 2);                    // thigh, forward
    add(leg, sx * H * 0.075, hipY - H * 0.16, z0 + H * 0.33, 0.2);                 // shin, down
    add(arm, sx * H * 0.16, shY - H * 0.12, z0 + H * 0.08, 0.9);                   // upper arm, reaching forward
    add(arm, sx * H * 0.14, shY - H * 0.2, z0 + H * 0.24, 1.5);                    // forearm to the controls
  }
  g.scale.setScalar(Math.min(1, w / (H * 0.42), d / (H * 0.62)));
  return g;
}

export class HitCam {
  constructor(game) {
    this.g = game; this.t = 0; this.T = null; this.group = null;
    this.cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 120); this.cam.layers.set(LAYER);
    this.el = document.getElementById('hitCam'); this.txt = document.getElementById('hitCamTxt');
    this.mats = {}; for (const [k, c] of Object.entries(COL)) this.mats[k] = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: k === 'ok' ? 0.28 : 0.62, depthWrite: false });
    this.edge = {}; for (const [k, c] of Object.entries(COL)) this.edge[k] = new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.9 });
    this.edgeFaint = {}; for (const [k, c] of Object.entries(COL)) this.edgeFaint[k] = new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.3 });
    this.fig = {}; for (const [k, c] of Object.entries(COL)) this.fig[k] = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false });
    this.shellMat = new THREE.MeshBasicMaterial({ color: 0xff5a2a }); this.spallMat = new THREE.MeshBasicMaterial({ color: 0xffd06a, transparent: true, opacity: 0.8 });
    this.lit = false;
  }
  // r: a hit report of the player's shell (Tank.shellHit) with .target, .point and .dir (world)
  show(r) {
    const T = r.target; if (!T || T === true || !T.root || !r.point || !r.dir || !this.el) return;
    if (!this.lit) { this.g.scene.traverse(o => { if (o.isLight) o.layers.enable(LAYER); }); this.lit = true; }
    this.clear();
    T.root.updateMatrixWorld(true);
    const inv = T.root.matrixWorld.clone().invert();
    this.T = T; this.lp = r.point.clone().applyMatrix4(inv); this.ld = r.dir.clone().transformDirection(inv).normalize();
    T.root.traverse(o => o.layers.enable(LAYER));
    const grp = this.group = new THREE.Group(); grp.layers.set(LAYER); T.root.add(grp);
    const put = o => { o.layers.set(LAYER); o.userData.hc = true; return o; };
    // modules / crew as boxes in their part's frame (model units, like the garage's module view)
    this.boxes = [];
    for (const M of T.M.modules) {
      const st = T.modules[M.id]; if (!st) continue;
      const k = st.hp <= 0 ? 'dead' : st.hp < 99 ? 'dmg' : M.crew ? 'crew' : 'ok';
      const g = new THREE.BoxGeometry(M.max[0] - M.min[0], M.max[1] - M.min[1], M.max[2] - M.min[2]);
      let m;
      if (M.crew) { // a crew member: a figure in his state's colour, inside a faint outline of his station
        m = put(new THREE.LineSegments(new THREE.EdgesGeometry(g), this.edgeFaint[k])); g.dispose();
        const f = crewFigure(this.fig[k], M.max[0] - M.min[0], M.max[1] - M.min[1], M.max[2] - M.min[2]); f.traverse(put); m.add(f);
      } else {
        m = put(new THREE.Mesh(g, this.mats[k]));
        m.add(put(new THREE.LineSegments(new THREE.EdgesGeometry(g), this.edge[k])));
      }
      m.position.set((M.min[0] + M.max[0]) / 2, (M.min[1] + M.max[1]) / 2, (M.min[2] + M.max[2]) / 2); m.renderOrder = 3;
      (T.frames[M.part] || T.body).add(m); this.boxes.push(m);
    }
    // the shell: a bright rod from 4 m out to the impact, on through the armour when it penetrated
    const pen = r.result === 'Tembus', ric = r.result && r.result.startsWith('Ricochet');
    const rod = (a, b, rad, mat) => { const d = b.clone().sub(a), L = d.length(); if (L < 1e-3) return; const c = put(new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, L, 6), mat)); c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); c.renderOrder = 4; grp.add(c); return c; };
    if (r.miss) { // the shell went past: its path through the point of closest approach, and where it landed
      rod(this.lp.clone().addScaledVector(this.ld, -8), this.lp.clone().addScaledVector(this.ld, r.short ? 0 : 8), 0.045, this.shellMat);
      if (r.landed) { const m = put(new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), this.spallMat)); m.position.copy(r.landed.clone().applyMatrix4(inv)); m.renderOrder = 4; grp.add(m); }
    } else this.rodIn = rod(this.lp.clone().addScaledVector(this.ld, -4), this.lp, 0.045, this.shellMat);
    if (r.miss) { /* no armour contact */ } else if (pen) {
      this.rodOut = rod(this.lp, this.lp.clone().addScaledVector(this.ld, 2.6), 0.035, this.shellMat);
      const up = Math.abs(this.ld.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), a = new THREE.Vector3().crossVectors(this.ld, up).normalize(), b = new THREE.Vector3().crossVectors(this.ld, a);
      for (let i = 0; i < 14; i++) { // spall: fragments fanning out behind the plate
        const ang = Math.random() * Math.PI * 2, s = 0.25 + Math.random() * 0.45, dir = this.ld.clone().addScaledVector(a, Math.cos(ang) * s).addScaledVector(b, Math.sin(ang) * s).normalize();
        rod(this.lp.clone().addScaledVector(this.ld, 0.15), this.lp.clone().addScaledVector(dir, 1.2 + Math.random() * 1.4), 0.012, this.spallMat);
      }
    } else if (ric) {
      const n = this.ld.clone(); n.y = Math.abs(n.y) + 0.35; rod(this.lp, this.lp.clone().addScaledVector(n.normalize(), 3), 0.03, this.shellMat);
    }
    // caption
    const col = r.miss ? '#cfd6cc' : pen ? '#7dff8a' : ric ? '#ffd24a' : '#ff8a6a';
    const title = r.miss ? 'MELESET' : pen ? 'TEMBUS' : ric ? 'RICOCHET' : r.result === 'Meleset' ? 'MELESET' : 'TIDAK TEMBUS';
    const mods = (r.modules || []).slice(0, 4).map(m => `<div>${m}</div>`).join('');
    this.txt.innerHTML = `<b style="color:${col}">${title}</b><small>${r.zone || ''}${r.eff ? ' · ' + Math.round(r.eff) + ' mm' : ''}${r.pen > 0 ? ' / pen ' + Math.round(r.pen) + ' mm' : ''}</small>${mods}`;
    this.el.classList.remove('hidden'); this.el.style.opacity = 1;
    this.t = LIFE; this.ang = 0; this.miss = !!r.miss;
  }
  // a shell that hit no tank (ground, water, a building, or flew on): show the enemy tank its path came closest
  // to, with the path going past it, how far off it was and in which direction (as seen by the gunner)
  showMiss(r) {
    if (!r.point || !r.dir || !r.from) return;
    // the enemy the shot was aimed at: the one nearest to the line of fire (extended past where the shell landed,
    // so a shell that fell short still finds its target), in front of the gun and within 35 m of the line
    const P = this.g.player, a = r.from, dir = r.dir.clone().normalize(), flown = r.point.distanceTo(a);
    let best = null, bd = 35, bc = null;
    for (const t of this.g.tanks) {
      if (t === P || (P && t.team === P.team) || !t.alive && !t.root || !t.root || !t.root.parent) continue;
      const c = new THREE.Vector3(t.pos.x, t.y + 1.4, t.pos.z), k = c.clone().sub(a).dot(dir); if (k < 5) continue;
      const q = a.clone().addScaledVector(dir, k), d = q.distanceTo(c);
      if (d < bd && d < Math.max(6, k * 0.06)) { bd = d; best = t; bc = { q, c, k }; }
    }
    if (!best) return;
    const short = flown < bc.k - 3; // landed before reaching the tank
    const off = bc.q.clone().sub(bc.c), right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const up = off.y, side = off.dot(right), words = [];
    if (short) words.push(`jatuh ${Math.round(bc.k - flown)} m terlalu pendek`); else { if (up > 1.2) words.push('terlalu tinggi'); else if (up < -1.2) words.push('terlalu rendah'); }
    if (side > 1.2) words.push('terlalu ke kanan'); else if (side < -1.2) words.push('terlalu ke kiri');
    const gap = Math.max(0, bd - 1.9);
    this.show({ ...r, target: best, point: short ? bc.q.clone().addScaledVector(dir, -Math.min(10, bc.k - flown)) : bc.q, miss: true, short, landed: r.point.distanceTo(bc.c) < 16 ? r.point.clone() : null, modules: [],
      zone: short ? `${best.name || 'Tank'} · ${words.join(', ')}` : `Lewat ±${gap.toFixed(1).replace('.', ',')} m dari ${best.name || 'tank'}${words.length ? ' · ' + words.join(', ') : ''}`, eff: 0, pen: 0 });
  }
  clear() {
    if (this.T) this.T.root.traverse(o => o.layers.disable(LAYER));
    if (this.group) { this.group.parent && this.group.parent.remove(this.group); this.group.traverse(o => o.geometry && o.geometry.dispose()); }
    if (this.boxes) for (const m of this.boxes) { m.parent && m.parent.remove(m); m.traverse(o => o.geometry && o.geometry.dispose()); }
    this.group = null; this.boxes = null; this.T = null;
  }
  hide() { this.t = 0; this.clear(); if (this.el) this.el.classList.add('hidden'); }
  render(renderer, dt) {
    if (this.t <= 0 || !this.T) return;
    this.t -= dt; if (this.t <= 0 || !this.T.root.parent) { this.hide(); return; }
    this.el.style.opacity = Math.min(1, this.t / 0.4);
    const rect = this.el.getBoundingClientRect(), cv = renderer.domElement.getBoundingClientRect();
    if (rect.width < 10) return;
    const x = rect.left - cv.left, y = cv.bottom - rect.bottom, w = rect.width, h = rect.height;
    // camera: on the side the shell came from, a little above, circling slowly around the impact
    const T = this.T; T.root.updateMatrixWorld(true);
    this.ang += dt * 0.35;
    const back = this.miss ? new THREE.Vector3().crossVectors(this.ld, new THREE.Vector3(0, 1, 0)).add(this.ld.clone().multiplyScalar(-0.35)) : this.ld.clone().negate(); // a miss is seen from the side, so the path past the tank shows
    back.y = Math.max(0.25, back.y + 0.35); back.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(this.ang) * 0.6);
    const focus = this.lp.clone().lerp(new THREE.Vector3(0, 1.6, 0), this.miss ? 0.7 : 0.5);
    const eye = focus.clone().addScaledVector(back, this.miss ? 17 : 13);
    this.cam.position.copy(eye.applyMatrix4(T.root.matrixWorld)); this.cam.lookAt(focus.applyMatrix4(T.root.matrixWorld));
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    // x-ray: the tank's own meshes see-through for this render only (materials are shared, so restore after)
    const saved = [];
    T.root.traverse(o => { if (o.isMesh && o.layers.isEnabled(LAYER) && !o.userData.hc && o.parent !== this.group && o.material && !o.material.isLineBasicMaterial && o.material !== this.shellMat && o.material !== this.spallMat) { const m = o.material; if (saved.find(s => s.m === m)) return; saved.push({ m, tr: m.transparent, op: m.opacity, dw: m.depthWrite }); m.transparent = true; m.opacity = Math.min(m.opacity, 0.16); m.depthWrite = false; } });
    const vis = []; T.root.traverse(o => { if (!o.visible) { vis.push(o); o.visible = true; } }); // the view culling may have hidden parts
    const sc = this.g.scene, bg = sc.background, fog = sc.fog, au = renderer.autoClear, sh = renderer.shadowMap.autoUpdate, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
    sc.background = null; sc.fog = null; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
    renderer.setScissorTest(true); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h);
    renderer.setClearColor(0x15191b, 0.92); renderer.clear(true, true, false);
    renderer.render(sc, this.cam);
    renderer.setScissorTest(false); const s = renderer.getSize(new THREE.Vector2()); renderer.setViewport(0, 0, s.x, s.y);
    renderer.setClearColor(cc, ca); renderer.autoClear = au; renderer.shadowMap.autoUpdate = sh; sc.background = bg; sc.fog = fog;
    for (const o of vis) o.visible = false;
    for (const s of saved) { s.m.transparent = s.tr; s.m.opacity = s.op; s.m.depthWrite = s.dw; }
  }
}
