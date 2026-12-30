// Hit camera: after one of the player's shells strikes a tank, a small window (top right) shows the target in
// x-ray: its hull see-through, the internal modules and crew as boxes coloured by their state (grey intact,
// yellow damaged, red destroyed), the shell's path into the armour and, on a penetration, the spall cone.
// The view is rendered into the main canvas under the window's frame (scissor), from the side the shell came
// When the shot killed a man or the whole tank it becomes the kill camera: a larger window, the shell flying in slowly, the
// fragments spreading behind the plate and everybody turning red as they reach him; the crew's own tank is shown when it dies.
// from, slowly circling; it uses its own render layer so terrain, buildings and other tanks are not drawn.
import * as THREE from 'three';
import { crewInner, crewState, crewFall, crewWarm, crewSink } from './crew.js';
import { sinkAt } from './hatch.js';
import { HitFilm } from './hitfilm.js';
import { roundInfo } from './rounds.js';

const LAYER = 5, LIFE = 4.2, KILL = 6.6, T_IN = 1.3, T_THRU = 1.1; // KILL: the kill camera's length; T_IN the shell's flight, T_THRU its way through (s); hitfilm.js adds the time the shell needs for the plate
const COL = { ok: 0x9aa4a8, dmg: 0xffc23a, dead: 0xff3b2f, crew: 0x6fb6ff };

export class HitCam {
  constructor(game) {
    this.g = game; this.t = 0; this.T = null; this.group = null;
    this.cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 120); this.cam.layers.set(LAYER);
    this.el = document.getElementById('hitCam'); this.txt = document.getElementById('hitCamTxt');
    this.mats = {}; for (const [k, c] of Object.entries(COL)) this.mats[k] = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: k === 'ok' ? 0.28 : 0.62, depthWrite: false });
    this.edge = {}; for (const [k, c] of Object.entries(COL)) this.edge[k] = new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.9 });
    this.edgeFaint = {}; for (const [k, c] of Object.entries(COL)) this.edgeFaint[k] = new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.3 });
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
    grp.add(...HitFilm.warm());
    const mats = [this.ghost, this.ricMat, this.shellMat, this.spallMat, ...Object.values(this.mats)];
    for (const m of mats) grp.add(new THREE.Mesh(box, m));
    for (const m of [...Object.values(this.edge), ...Object.values(this.edgeFaint)]) grp.add(new THREE.LineSegments(edges, m));
    const men = crewWarm(); grp.add(...men);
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
  // kill: a man or the tank died of it; by: who shot the player's own tank
  show(r, kill = false, by = null) {
    const T = r.target; if (!T || T === true || !T.root || !r.point || !r.dir || !this.el) return;
    if (this.kill && this.t > 2.9 && !kill && this.T && this.T.root.parent) return; // (a kill is shown to its end before an ordinary hit)
    this.clear(); this.kill = kill; this.e = 0; this.flips = []; this.fall = [];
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
      const k1 = st.hp <= 0 ? 'dead' : st.hp < 99 ? 'dmg' : M.crew ? 'crew' : 'ok', now = kill && r.dead && r.dead.includes(M0.id), k = now ? M.crew ? 'crew' : 'ok' : k1;
      const g = new THREE.BoxGeometry(M.max[0] - M.min[0], M.max[1] - M.min[1], M.max[2] - M.min[2]);
      let m;
      if (M.crew) { // a crew member: a figure in his state's colour, inside a faint outline of his station
        m = put(new THREE.LineSegments(new THREE.EdgesGeometry(g), this.edgeFaint[k])); g.dispose();
        const f = crewInner(T.M, M0.id, k); if (f && T.lid && M0.id === 'commander' && T.cmdF > 0.3) crewSink(f, sinkAt(T.cmdF)); if (f) { put(f); const q = f.userData.spot; (T.frames[q.part] || T.body).add(f); this.boxes.push(f); if (now) this.flips.push({ o: f, box: m, id: M0.id, man: true }); }
      } else {
        m = put(new THREE.Mesh(g, this.mats[k]));
        m.add(put(new THREE.LineSegments(new THREE.EdgesGeometry(g), this.edge[k])));
      }
      if (now && !M.crew) this.flips.push({ o: m, box: null, id: M0.id });
      m.position.set((M.min[0] + M.max[0]) / 2, (M.min[1] + M.max[1]) / 2, (M.min[2] + M.max[2]) / 2); m.renderOrder = 3;
      (T.frames[M.part] || T.body).add(m); this.boxes.push(m);
    }
    // the round's way through the plate, in slow motion (not for machine guns, blasts beside the tank and men in the open)
    this.ff = r.type !== 'MG' && r.type !== 'SMOKE' && r.th > 0 && /^(Tembus|Tidak tembus|Ricochet|Tertahan|Ledakan)/.test(r.result || '') ? new HitFilm(this, r, inv, kill) : null;
    this.tl = this.ff ? kill ? [1.0, 1.7, 1.0] : [0.45, 1.25, 0.8] : [T_IN, 0, T_THRU];
    // the shell: a bright rod from 4 m out to the impact, on through the armour when it penetrated
    const pen = r.result === 'Tembus', ric = r.result && r.result.startsWith('Ricochet');
    const rod = (a, b, rad, mat) => { const d = b.clone().sub(a), L = d.length(); if (L < 1e-3) return; const c = put(new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, L, 6), mat)); c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); c.renderOrder = 4; grp.add(c); return c; };
    this.rodIn = rod(this.lp.clone().addScaledVector(this.ld, -4), this.lp, 0.045, this.shellMat);
    if (pen) {
      const g0 = grp.children.length; this.rodOut = rod(this.lp, this.lp.clone().addScaledVector(this.ld, kill ? 3.4 : 2.6), 0.035, this.shellMat); this.inner0 = g0;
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
    this.outs = T.crewV ? T.crewV.list.map(c => c.m) : []; T.root.traverse(o => { if (o.userData.crew) return; this.all.push(o); if (o.isMesh && !o.userData.hc && !o.userData.crew && o.material && !o.material.isLineBasicMaterial && o.material !== this.shellMat && o.material !== this.spallMat && o.material !== this.ricMat) this.ghosted.push(o); });
    if (kill || this.ff) { // slowly: the shell flies in, then its way through and the fragments grow out of the hole
      const inn = this.inner = new THREE.Group(); inn.position.copy(this.lp); inn.layers.set(LAYER); for (const c of grp.children.slice(1)) { inn.add(c); c.position.sub(this.lp); } inn.scale.setScalar(1e-3); grp.add(inn);
      const sh = this.shell = put(new THREE.Group()), body = put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 10), this.ricMat)), tip = put(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 10), this.shellMat)); tip.position.y = 0.33; sh.add(body, tip); if (r.type === 'MG') sh.scale.setScalar(0.35); sh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.ld); grp.add(sh); if (this.ff) { sh.visible = false; this.ff.build(grp, put, pen, ric); this.all = this.all.filter(o => o !== this.rodIn); if (this.rodIn) this.rodIn.scale.set(0.4, 1, 0.4); }
      const w = new THREE.Vector3(), w0 = this.lp.clone().applyMatrix4(T.root.matrixWorld); for (const f of this.flips) { f.o.getWorldPosition(w); if (f.man) w.y += 0.6; f.at = this.tl[0] + this.tl[1] + 0.08 + Math.min(1, w.distanceTo(w0) / 3.4) * this.tl[2] * 0.85; }
      this.flips.sort((a, b) => a.at - b.at);
    }
    // caption
    const col = pen ? '#7dff8a' : ric ? '#ffd24a' : '#ff8a6a';
    const title = pen ? 'TEMBUS' : ric ? 'RICOCHET' : r.result === 'Meleset' ? 'MELESET' : 'TIDAK TEMBUS';
    const rnd = r.shot ? `<small>${roundInfo(r.shot).name}</small>` : ''; // the round's own kind and calibre
    const mods = (r.modules || []).slice(0, 4).map(m => `<div>${m}</div>`).join('');
    this.txt.innerHTML = `<b style="color:${col}">${title}</b><small>${r.zone || ''}${r.eff ? ' · ' + Math.round(r.eff) + ' mm' : ''}${r.pen > 0 ? ' / pen ' + Math.round(r.pen) + ' mm' : ''}</small>${rnd}${mods}`;
    this.el.classList.remove('hidden'); this.el.style.opacity = 1;
    this.el.classList.toggle('kill', !!kill); this.el.classList.toggle('own', !!kill && !!T.isPlayer && !T.alive);
    if (kill) { const men = r.men || [], gone = !T.alive, who = by && by !== T && by.name ? by.name : '';
      this.cap = [`<b style="color:#ff5a48">${gone ? 'TANK HANCUR' : 'KRU TEWAS'}</b><small>${r.zone || ''}${gone && T.knockReason ? ' · ' + T.knockReason : ''}</small>${T.isPlayer && who ? `<div>Ditembak oleh ${String(who).replace(/[<>&]/g, '')}</div>` : ''}`, men]; this.txt.innerHTML = `<b style="color:${pen || r.result === 'Kru tertembak' ? '#7dff8a' : col}">${r.type === 'MG' ? 'SENAPAN MESIN' : pen ? 'TEMBUS' : title}</b>${rnd}`; }
    this.t = kill ? KILL + (this.ff ? 1.4 : 0) : this.ff ? 5 : LIFE; if (this.ff && !kill) { this.cap = [this.txt.innerHTML, []]; this.txt.innerHTML = rnd; } this.ang = 0; this.side = ric; // a ricochet is seen from the side, so the bounce shows
  }
  // the kill camera's film: called with the seconds since its start
  film(e) {
    const [tIn, tArm, tThru] = this.tl, T1 = tIn + tArm; if (this.ff) this.ff.step(e, tIn, tArm, tThru);
    const a = Math.min(1, e / tIn), u = a * a * (3 - 2 * a) * 0.55 + a * 0.45; this.shell.visible = !this.ff && e < tIn; this.shell.position.copy(this.lp).addScaledVector(this.ld, -11 * (1 - u) - 0.4); if (this.rodIn) this.rodIn.visible = e >= (this.ff ? T1 + 0.25 : tIn * 0.98);
    const q = Math.min(1, Math.max(0, (e - T1) / tThru)); this.inner.visible = q > 0; this.inner.scale.setScalar(Math.max(1e-3, 1 - (1 - q) ** 2));
    while (this.flips.length && e >= this.flips[0].at) { const f = this.flips.shift(); if (f.man) { crewState(f.o, 'dead'); this.fall.push({ o: f.o, at: e }); if (f.box) f.box.material = this.edgeFaint.dead; } else { f.o.material = this.mats.dead; f.o.traverse(o => { if (o.isLineSegments) o.material = this.edge.dead; }); } }
    for (const f of this.fall) if (f.u !== 1) { f.u = Math.min(1, (e - f.at) / 0.7); crewFall(f.o, f.u); }
    if (this.cap && e > (this.kill ? T1 + tThru : T1 - 0.3)) { this.txt.innerHTML = this.cap[0] + this.cap[1].map(m => `<div style="color:#ff9a8a">✕ ${m}</div>`).join(''); this.cap = null; }
  }
  clear() {
    if (this.T) this.T.root.traverse(o => o.layers.disable(LAYER));
    if (this.group) { this.group.parent && this.group.parent.remove(this.group); this.group.traverse(o => o.geometry && o.geometry.dispose()); } this.inner = this.shell = this.ff = null; this.flips = []; this.fall = []; this.cap = null; this.kill = false;
    if (this.boxes) for (const m of this.boxes) { m.parent && m.parent.remove(m); m.traverse(o => o.geometry && !o.userData.shared && o.geometry.dispose()); if (m.userData.man) m.userData.man.dispose(); }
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
    this.e += dt; if (this.shell) this.film(this.e);
    const T = this.T; T.root.updateMatrixWorld(true);
    this.ang += dt * 0.35;
    const back = this.side ? new THREE.Vector3().crossVectors(this.ld, new THREE.Vector3(0, 1, 0)).add(this.ld.clone().multiplyScalar(-0.35)) : this.ld.clone().negate();
    back.y = Math.max(0.25, back.y + 0.35); back.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(this.ang) * 0.6);
    const focus = this.lp.clone().lerp(new THREE.Vector3(0, 1.6, 0), 0.5);
    const near = this.kill ? 13.5 - 5.5 * Math.min(1, Math.max(0, (this.e - 0.3) / 2.2)) : this.side ? 14 : 13, eye = focus.clone().addScaledVector(back, near); if (this.kill) eye.addScaledVector(new THREE.Vector3().crossVectors(this.ld, new THREE.Vector3(0, 1, 0)).normalize(), 0.55 * near); // (the kill camera stands to one side of the shot)
    if (this.ff) this.ff.camera(this.e, this.tl, eye, focus); // (close to the plate while the round works on it)
    this.cam.position.copy(eye.applyMatrix4(T.root.matrixWorld)); this.cam.lookAt(focus.applyMatrix4(T.root.matrixWorld));
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    // x-ray: the tank's own meshes see-through for this render only (their materials are put back after)
    const saved = this.ghosted.map(o => o.material); for (const o of this.ghosted) o.material = this.ghost;
    const hid = this.outs.filter(o => o.visible); for (const o of hid) o.visible = false; // (they are drawn as figures)
    const vis = []; for (const o of this.all) if (!o.visible) { vis.push(o); o.visible = true; } // the view culling may have hidden parts
    this.draw(renderer, T.root, x, y, w, h);
    for (const o of vis) o.visible = false; for (const o of hid) o.visible = true;
    this.ghosted.forEach((o, i) => { o.material = saved[i]; });
  }
}
