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
// realistic seated crewman (CC0 "Low Poly Modern Soldier (rigged)" by erik90mx, posed seated in Blender:
// tools/build_crewman.py). Until it has loaded (or if it fails) the simple procedural figure below is used.
let crewGeo = null;
export function setCrewModel(gltf) {
  let geo = null; gltf.scene.updateMatrixWorld(true);
  let mw = null; gltf.scene.traverse(o => { if (o.isMesh && !geo) { geo = o.geometry.clone(); mw = o.matrixWorld; } });
  if (!geo) return;
  for (const k of Object.keys(geo.attributes)) if (k !== 'position') geo.deleteAttribute(k);
  // meshopt stores positions quantized: de-quantize to floats before transforming
  const a = geo.attributes.position; if (a.normalized || !(a.array instanceof Float32Array)) { const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } geo.setAttribute('position', new THREE.BufferAttribute(f, 3)); }
  geo.applyMatrix4(mw);
  geo.computeBoundingBox(); const b = geo.boundingBox, c = b.getCenter(new THREE.Vector3());
  geo.translate(-c.x, -b.min.y, -c.z); const s = 1 / (b.max.y - b.min.y); geo.scale(s, s, s); // unit height, feet at y = 0
  geo.computeVertexNormals(); geo.computeBoundingBox(); crewGeo = geo;
}
export function crewFigure(mat, w, h, d) {
  if (crewGeo) {
    // seated height ~1.15 m (helmet to boots), shrunk if the crew compartment is smaller; boots on the floor
    const bs = crewGeo.boundingBox.getSize(new THREE.Vector3()), H = Math.min(h * 0.98, 1.15, w / bs.x, d / bs.z);
    const m = new THREE.Mesh(crewGeo, mat); m.scale.setScalar(H); m.position.y = -h / 2; m.renderOrder = 3;
    const g = new THREE.Group(); g.add(m); return g;
  }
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
    this.ricMat = new THREE.MeshBasicMaterial({ color: 0xffd24a });
    this.shellMat = new THREE.MeshBasicMaterial({ color: 0xff5a2a }); this.spallMat = new THREE.MeshBasicMaterial({ color: 0xffd06a, transparent: true, opacity: 0.8 });
    // the tank itself in the x-ray: one cheap see-through material for every part (instead of switching the
    // tank's own PBR materials to transparent, which made the GPU compile a set of new shaders on the first hit)
    this.ghost = new THREE.MeshBasicMaterial({ color: 0xb4bcc0, transparent: true, opacity: 0.12, depthWrite: false });
    this.warmed = false;
  }
  // compile every shader the hit camera uses ahead of time (call when a battle starts), so its first
  // appearance does not freeze the game for the shader compile
  warm(renderer) {
    if (this.warmed) return; this.warmed = true;
    const grp = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), edges = new THREE.EdgesGeometry(box);
    const mats = [this.ghost, this.ricMat, this.shellMat, this.spallMat, ...Object.values(this.mats), ...Object.values(this.fig)];
    for (const m of mats) grp.add(new THREE.Mesh(box, m));
    for (const m of [...Object.values(this.edge), ...Object.values(this.edgeFaint)]) grp.add(new THREE.LineSegments(edges, m));
    grp.add(crewFigure(this.fig.crew, 1, 1.2, 1));
    grp.traverse(o => o.layers.set(LAYER)); grp.position.z = -4;
    this.draw(renderer, grp, 0, 0, 1, 1);
    box.dispose(); edges.dispose();
  }
  // render obj (an Object3D: the target tank, or the warm-up group) on its own, without the world and its
  // lights (everything the hit camera draws is unlit), into the screen rectangle x, y, w, h
  draw(renderer, obj, x, y, w, h) {
    const au = renderer.autoClear, sh = renderer.shadowMap.autoUpdate, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
    renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
    renderer.setScissorTest(true); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h);
    renderer.setClearColor(0x15191b, 0.92); renderer.clear(true, true, false);
    renderer.render(obj, this.cam);
    renderer.setScissorTest(false); const s = renderer.getSize(new THREE.Vector2()); renderer.setViewport(0, 0, s.x, s.y);
    renderer.setClearColor(cc, ca); renderer.autoClear = au; renderer.shadowMap.autoUpdate = sh;
  }
  // r: a hit report of the player's shell (Tank.shellHit) with .target, .point and .dir (world)
  show(r) {
    const T = r.target; if (!T || T === true || !T.root || !r.point || !r.dir || !this.el) return;
    this.clear();
    T.root.updateMatrixWorld(true);
    const inv = T.root.matrixWorld.clone().invert();
    this.T = T; this.lp = r.point.clone().applyMatrix4(inv); this.ld = r.dir.clone().transformDirection(inv).normalize();
    T.root.traverse(o => { if (!o.userData.batch) o.layers.enable(LAYER); }); // (wheels and panels as their own meshes)
    const grp = this.group = new THREE.Group(); grp.layers.set(LAYER); T.root.add(grp);
    const put = o => { o.layers.set(LAYER); o.userData.hc = true; return o; };
    // modules / crew as boxes in their part's frame (model units, like the garage's module view)
    this.boxes = [];
    for (const M0 of T.M.modules) {
      const st = T.modules[M0.id]; if (!st) continue;
      const M = T.moduleBox ? T.moduleBox(M0) : M0; if (!M) continue; // empty ammo racks are not drawn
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
    this.rodIn = rod(this.lp.clone().addScaledVector(this.ld, -4), this.lp, 0.045, this.shellMat);
    if (pen) {
      this.rodOut = rod(this.lp, this.lp.clone().addScaledVector(this.ld, 2.6), 0.035, this.shellMat);
      const up = Math.abs(this.ld.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), a = new THREE.Vector3().crossVectors(this.ld, up).normalize(), b = new THREE.Vector3().crossVectors(this.ld, a);
      for (let i = 0; i < 14; i++) { // spall: fragments fanning out behind the plate
        const ang = Math.random() * Math.PI * 2, s = 0.25 + Math.random() * 0.45, dir = this.ld.clone().addScaledVector(a, Math.cos(ang) * s).addScaledVector(b, Math.sin(ang) * s).normalize();
        rod(this.lp.clone().addScaledVector(this.ld, 0.15), this.lp.clone().addScaledVector(dir, 1.2 + Math.random() * 1.4), 0.012, this.spallMat);
      }
    } else if (ric) {
      const n = r.rdir ? r.rdir.clone().transformDirection(inv).normalize() : (() => { const v = this.ld.clone(); v.y = Math.abs(v.y) + 0.35; return v.normalize(); })();
      rod(this.lp, this.lp.clone().addScaledVector(n, 5), 0.08, this.ricMat); // the bounce, in yellow
      const m = put(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), this.ricMat)); m.position.copy(this.lp); m.renderOrder = 4; grp.add(m);
    }
    // the tank's own meshes, drawn with the ghost material; and every object, for the visibility fix in render()
    this.ghosted = []; this.all = [];
    T.root.traverse(o => { this.all.push(o); if (o.isMesh && !o.userData.hc && o.material && !o.material.isLineBasicMaterial && o.material !== this.shellMat && o.material !== this.spallMat && o.material !== this.ricMat) this.ghosted.push(o); });
    // caption
    const col = pen ? '#7dff8a' : ric ? '#ffd24a' : '#ff8a6a';
    const title = pen ? 'TEMBUS' : ric ? 'RICOCHET' : r.result === 'Meleset' ? 'MELESET' : 'TIDAK TEMBUS';
    const mods = (r.modules || []).slice(0, 4).map(m => `<div>${m}</div>`).join('');
    this.txt.innerHTML = `<b style="color:${col}">${title}</b><small>${r.zone || ''}${r.eff ? ' · ' + Math.round(r.eff) + ' mm' : ''}${r.pen > 0 ? ' / pen ' + Math.round(r.pen) + ' mm' : ''}</small>${mods}`;
    this.el.classList.remove('hidden'); this.el.style.opacity = 1;
    this.t = LIFE; this.ang = 0; this.side = ric; // a ricochet is seen from the side, so the bounce shows
  }
  clear() {
    if (this.T) this.T.root.traverse(o => o.layers.disable(LAYER));
    if (this.group) { this.group.parent && this.group.parent.remove(this.group); this.group.traverse(o => o.geometry && o.geometry.dispose()); }
    if (this.boxes) for (const m of this.boxes) { m.parent && m.parent.remove(m); m.traverse(o => o.geometry && o.geometry.dispose()); }
    this.group = null; this.boxes = null; this.T = null; this.ghosted = this.all = null;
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
    const back = this.side ? new THREE.Vector3().crossVectors(this.ld, new THREE.Vector3(0, 1, 0)).add(this.ld.clone().multiplyScalar(-0.35)) : this.ld.clone().negate();
    back.y = Math.max(0.25, back.y + 0.35); back.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(this.ang) * 0.6);
    const focus = this.lp.clone().lerp(new THREE.Vector3(0, 1.6, 0), 0.5);
    const eye = focus.clone().addScaledVector(back, this.side ? 14 : 13);
    this.cam.position.copy(eye.applyMatrix4(T.root.matrixWorld)); this.cam.lookAt(focus.applyMatrix4(T.root.matrixWorld));
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    // x-ray: the tank's own meshes see-through for this render only (their materials are put back after)
    const saved = this.ghosted.map(o => o.material); for (const o of this.ghosted) o.material = this.ghost;
    const vis = []; for (const o of this.all) if (!o.visible) { vis.push(o); o.visible = true; } // the view culling may have hidden parts
    this.draw(renderer, T.root, x, y, w, h);
    for (const o of vis) o.visible = false;
    this.ghosted.forEach((o, i) => { o.material = saved[i]; });
  }
}
