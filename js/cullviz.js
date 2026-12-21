// Debug overlay for view culling (Settings > Grafis > Debug culling).
//  1 = Peta 2D: top-down map around the camera, view direction up, every culling unit green (drawn) or red
//      (hidden), the view cone and the sun's shadow direction.
//  2 = 3D: an observer camera above and behind the player renders the scene: the player's view frustum as a
//      yellow pyramid, what the player's renderer draws shown normally, and everything culled for the player
//      shown as a blue x-ray wireframe ghost (rendered only for this debug view).
// Both modes list FPS, draw calls and triangles of the player's frame (shadow pass included) and per-category
// drawn/hidden counts, so the effect can be checked live on the device.
import * as THREE from 'three';

const RANGE = 220;  // 2D map: metres from the camera to the edge
const GHOST = 5;    // render layer used for the ghost pass
const FR_DIST = 140; // length of the drawn frustum (m)

export class CullViz {
  constructor(game) {
    this.g = game; this.cv = document.createElement('canvas'); this.cv.id = 'cullViz';
    Object.assign(this.cv.style, { position: 'fixed', left: '178px', top: '8px', zIndex: 120, pointerEvents: 'none', borderRadius: '6px' });
    document.body.appendChild(this.cv); this.c = this.cv.getContext('2d'); this.stats = { calls: 0, tris: 0 }; this.f = new THREE.Vector3();
    this.mode = 1; this.setOn(false);
  }
  setOn(on) { this.on = on; this.cv.style.display = on ? 'block' : 'none'; if (!on && this.frG) this.frG.visible = false; }
  // wrap the frame's render so draw calls / triangles of every pass (shadow, scene, post) are summed
  begin(renderer) { if (!this.on) return; renderer.info.autoReset = false; renderer.info.reset(); }
  end(renderer) { if (!this.on) return; this.stats.calls = renderer.info.render.calls; this.stats.tris = renderer.info.render.triangles; renderer.info.autoReset = true; }
  size(w, h) { const dpr = Math.min(2, window.devicePixelRatio || 1); if (this.cv.width !== Math.round(w * dpr) || this.cv.height !== Math.round(h * dpr)) { this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px'; } this.c.setTransform(dpr, 0, 0, dpr, 0, 0); return dpr; }
  // every culling unit of this frame: { o: Object3D whose .visible the culler sets, x, z, r, cat, sq }
  units() {
    const g = this.g, W = g.world, U = [];
    const cells = (list, cat) => { for (const im of list) if (im && im.list) for (const cl of im.list) { if (!cl.n || !cl.im) continue; const s = cl.im.boundingSphere; U.push({ o: cl.im, x: s ? s.center.x : cl.x, z: s ? s.center.z : cl.z, r: s ? Math.min(s.radius, 40) : 20, cat }); } };
    cells(Object.values(W.im || {}), 'build');
    cells([...Object.values(W.dIMs || {}), W.trunkIM, W.pineIM, W.leafIM, W.fenceIM], 'veg');
    if (W.rCells) for (const cl of W.rCells.values()) if (cl.n) U.push({ o: cl.im, x: cl.bs.center.x, z: cl.bs.center.z, r: Math.min(cl.bs.radius, 25), cat: 'rubble', sq: true });
    if (W.dIM && W.dLive) U.push({ o: W.dIM, x: W.dIM.boundingSphere.center.x, z: W.dIM.boundingSphere.center.z, r: 4, cat: 'debris' });
    for (const fl of W.falling || []) U.push({ o: fl.g, x: fl.g.position.x, z: fl.g.position.z, r: 3, cat: 'veg' });
    for (const p of g.parts ? g.parts.list : []) U.push({ o: p.obj, x: p.obj.position.x, z: p.obj.position.z, r: 1.5, cat: 'parts', sq: true });
    for (const t of g.tanks) { if (t === g.player || t.netHidden) continue; U.push({ o: t.root, x: t.root.position.x, z: t.root.position.z, r: 4, cat: 'tank', sq: true }); if (t.flyingTurret) U.push({ o: t.flyingTurret.obj, x: t.flyingTurret.obj.position.x, z: t.flyingTurret.obj.position.z, r: 2, cat: 'parts', sq: true }); }
    return U;
  }
  count(U) {
    const cnt = {}; const tally = (cat, vis) => { const e = cnt[cat] || (cnt[cat] = [0, 0]); e[vis ? 0 : 1]++; };
    for (const u of U) tally(u.cat, u.o.visible);
    const gr = this.g.grass; if (gr && gr.tiles) for (const t of gr.tiles) tally('grass', t.m.visible);
    return cnt;
  }
  draw() {
    if (!this.on) return;
    if (this.mode === 2) return this.drawPanel3D();
    const g = this.g, cam = g.camera, w = 250, h = 386;
    this.size(w, h); const c = this.c; c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(8,12,10,.82)'; c.fillRect(0, 0, w, h);
    const M = 125, cx = w / 2, cy = 125, k = (M - 6) / RANGE;
    const f = this.f.set(0, 0, -1).applyQuaternion(cam.quaternion); let fx = f.x, fz = f.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    const P = cam.position, map = (x, z) => { const dx = x - P.x, dz = z - P.z; return [cx + (dx * -fz + dz * fx) * k, cy - (dx * fx + dz * fz) * k]; };
    c.save(); c.beginPath(); c.rect(0, 0, w, 2 * M); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1; for (const r of [50, 100, 200]) { c.beginPath(); c.arc(cx, cy, r * k, 0, 7); c.stroke(); }
    // grass tiles (outlined squares of the wrapping patch)
    if (g.grass && g.grass.tiles) for (const t of g.grass.tiles) {
      if (!t.wb) continue;
      const a = map(t.wb[0], t.wb[1]), b = map(t.wb[2], t.wb[1]), d = map(t.wb[2], t.wb[3]), e = map(t.wb[0], t.wb[3]);
      c.strokeStyle = t.m.visible ? 'rgba(160,230,90,.7)' : 'rgba(240,70,60,.3)'; c.fillStyle = t.m.visible ? 'rgba(160,230,90,.12)' : 'rgba(0,0,0,0)';
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill(); c.stroke();
    }
    const U = this.units();
    for (const u of U) {
      const vis = u.o.visible, [sx, sy] = map(u.x, u.z), rr = Math.max(1.5, u.r * k);
      if (sx < -rr || sx > w + rr || sy < -rr || sy > 2 * M + rr) continue;
      c.fillStyle = vis ? 'rgba(70,220,110,.55)' : 'rgba(240,70,60,.35)'; c.strokeStyle = vis ? '#4fe07a' : '#f0463c';
      c.beginPath(); if (u.sq) c.rect(sx - rr, sy - rr, rr * 2, rr * 2); else c.arc(sx, sy, rr, 0, 7); c.fill(); c.stroke();
    }
    // view cone
    const hh = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
    c.fillStyle = 'rgba(255,255,255,.07)'; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(-hh) * 400, cy - Math.cos(hh) * 400); c.lineTo(cx + Math.sin(hh) * 400, cy - Math.cos(hh) * 400); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(cx + Math.sin(-hh) * 400, cy - Math.cos(hh) * 400); c.lineTo(cx, cy); c.lineTo(cx + Math.sin(hh) * 400, cy - Math.cos(hh) * 400); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '600 10px sans-serif'; c.textAlign = 'center'; c.fillText('pandangan', cx, cy - 22); c.textAlign = 'left';
    const vc = g.vcull;
    if (vc && vc.k > 0) { const [ax, ay] = map(P.x + vc.sh.x * 40, P.z + vc.sh.z * 40); c.strokeStyle = '#ffd24a'; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(ax, ay); c.stroke(); c.setLineDash([]); c.fillStyle = '#ffd24a'; c.font = '600 10px sans-serif'; c.fillText('bayangan', ax + 3, ay); }
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx, cy - 7); c.lineTo(cx - 5, cy + 5); c.lineTo(cx + 5, cy + 5); c.closePath(); c.fill();
    c.restore();
    // ---- stats
    const cnt = this.count(U), sum = (a) => a ? a : [0, 0], on = !vc || vc.on;
    let y = 2 * M + 15; c.font = '700 12px "Barlow Condensed",sans-serif'; c.fillStyle = on ? '#4fe07a' : '#f0a03c';
    c.fillText(`CULLING ${on ? 'AKTIF' : 'MATI'}   ${(g.fps || 0).toFixed(0)} FPS   ${this.stats.calls} draw call   ${(this.stats.tris / 1000).toFixed(0)} rb segitiga`, 8, y);
    c.font = '600 11px "Barlow Condensed",sans-serif';
    const row = (lbl, cat) => { const [a, b] = sum(cnt[cat]); y += 14; c.fillStyle = '#d8e0d8'; c.fillText(lbl, 8, y); c.fillStyle = '#4fe07a'; c.fillText(`${a} digambar`, 112, y); c.fillStyle = '#f0463c'; c.fillText(`${b} disembunyikan`, 170, y); };
    row('Bangunan (sel)', 'build'); row('Pohon & dekorasi (sel)', 'veg'); row('Rumput (petak)', 'grass'); row('Puing (sel)', 'rubble'); row('Tank lain', 'tank'); row('Part lepas', 'parts');
    let A = 0, B = 0; for (const e of Object.values(cnt)) { A += e[0]; B += e[1]; }
    y += 16; c.font = '700 12px "Barlow Condensed",sans-serif'; c.fillStyle = '#fff';
    c.fillText(`Total: ${A} digambar · ${B} disembunyikan (${A + B ? Math.round(B / (A + B) * 100) : 0}%)`, 8, y);
    y += 13; c.font = '500 10px sans-serif'; c.fillStyle = '#9aa59a'; c.fillText('hijau = digambar · merah = disembunyikan', 8, y);
  }
  // ------------------------------------------------------------------ 3D observer view
  setup3D() {
    if (this.obs) return;
    this.obs = new THREE.PerspectiveCamera(55, 1.6, 1, 3000); this.obsPos = null;
    this.ghostMat = new THREE.MeshBasicMaterial({ color: 0x38a8ff, wireframe: true, transparent: true, opacity: 0.38, depthTest: false, depthWrite: false, fog: false });
    // frustum: apex at the player camera, 4 edges, near-ish and far rectangles, translucent side walls
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 2 * 3), 3));
    this.frLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.95, depthTest: false, fog: false }));
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 3 * 3), 3));
    this.frFaces = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    this.camDot = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, depthTest: false }));
    this.frG = new THREE.Group(); this.frG.add(this.frFaces, this.frLines, this.camDot); this.frG.visible = false; this.frG.renderOrder = 10;
    for (const o of [this.frLines, this.frFaces, this.camDot]) { o.frustumCulled = false; o.renderOrder = 10; }
    this.g.scene.add(this.frG);
  }
  updateFrustum(cam) {
    const P = cam.position, f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), v = new THREE.Vector3();
    const corner = (nx, ny, d) => { v.set(nx, ny, 0.5).unproject(cam).sub(P).normalize(); return P.clone().addScaledVector(v, d / Math.max(0.05, v.dot(f))); };
    const far = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => corner(x, y, FR_DIST)), mid = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => corner(x, y, 12));
    const L = this.frLines.geometry.attributes.position, a = L.array; let i = 0; const seg = (p, q) => { a.set([p.x, p.y, p.z, q.x, q.y, q.z], i); i += 6; };
    for (let k = 0; k < 4; k++) { seg(P, far[k]); seg(far[k], far[(k + 1) % 4]); seg(mid[k], mid[(k + 1) % 4]); }
    for (; i < a.length; i += 3) a.set([P.x, P.y, P.z], i);
    L.needsUpdate = true; this.frLines.geometry.computeBoundingSphere();
    const F = this.frFaces.geometry.attributes.position, b = F.array; let j = 0;
    for (let k = 0; k < 4; k++) { const q = far[k], r = far[(k + 1) % 4]; b.set([P.x, P.y, P.z, q.x, q.y, q.z, r.x, r.y, r.z], j); j += 9; }
    F.needsUpdate = true; this.camDot.position.copy(P);
  }
  render3D(renderer, scene, cam) {
    if (!this.on || this.mode !== 2) { if (this.frG) this.frG.visible = false; return; }
    this.setup3D();
    const dom = renderer.domElement, cw = dom.clientWidth || innerWidth, ch = dom.clientHeight || innerHeight, pr = dom.width / cw;
    const w3 = Math.round(Math.min(cw - 190, Math.max(320, cw * 0.46))), h3 = Math.round(w3 * 0.58), L = 178, T = 8;
    this.w3 = w3; this.h3 = h3;
    // observer: above, behind and to the left of the player camera, looking at the middle of the frustum
    const P = cam.position, f = this.f.set(0, 0, -1).applyQuaternion(cam.quaternion); let fx = f.x, fz = f.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    const want = new THREE.Vector3(P.x - fx * 70 + fz * 55, P.y + 75, P.z - fz * 70 - fx * 55);
    this.obsPos = this.obsPos ? this.obsPos.lerp(want, 0.2) : want.clone();
    this.obs.position.copy(this.obsPos); this.obs.aspect = w3 / h3; this.obs.updateProjectionMatrix(); this.obs.lookAt(P.x + fx * 45, P.y - 5, P.z + fz * 45); this.obs.updateMatrixWorld();
    this.updateFrustum(cam);
    const pl = this.g.player, plVis = pl && pl.root.visible; if (pl) pl.root.visible = true;
    const ac = renderer.autoClear, su = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    renderer.setScissorTest(true); renderer.setViewport(L, ch - T - h3, w3, h3); renderer.setScissor(L, ch - T - h3, w3, h3);
    renderer.clear();
    // pass 1: the scene exactly as culled for the player + the frustum
    this.frG.visible = true; renderer.render(scene, this.obs); this.frG.visible = false;
    // pass 2: ghosts = units hidden for the player (within 450 m), x-ray wireframe on a dedicated layer
    const U = this.units(), saved = U.map(u => u.o.visible);
    U.forEach((u, i) => {
      if (!u.o.userData.ghostL) { u.o.traverse(o => o.layers.enable(GHOST)); u.o.userData.ghostL = true; }
      const dx = u.x - P.x, dz = u.z - P.z; u.o.visible = !saved[i] && dx * dx + dz * dz < 450 * 450;
    });
    const ov = scene.overrideMaterial; scene.overrideMaterial = this.ghostMat; this.obs.layers.set(GHOST);
    renderer.render(scene, this.obs);
    scene.overrideMaterial = ov; this.obs.layers.set(0);
    U.forEach((u, i) => { u.o.visible = saved[i]; });
    if (pl) pl.root.visible = plVis;
    renderer.setScissorTest(false); renderer.setViewport(0, 0, cw, ch);
    renderer.autoClear = ac; renderer.shadowMap.autoUpdate = su;
    // copy the inset into the overlay canvas right away (same task, so the drawing buffer is still valid)
    const H = h3 + 74; this.size(w3, H); const c = this.c; c.clearRect(0, 0, w3, H);
    try { c.drawImage(dom, L * pr, T * pr, w3 * pr, h3 * pr, 0, 0, w3, h3); } catch (e) { /* canvas not readable */ }
    this.cnt = this.count(U);
  }
  drawPanel3D() {
    const g = this.g, w = this.w3 || 360, h3 = this.h3 || 210, c = this.c, cnt = this.cnt || {}, vc = g.vcull, on = !vc || vc.on;
    c.strokeStyle = 'rgba(255,216,74,.8)'; c.lineWidth = 1.5; c.strokeRect(0.75, 0.75, w - 1.5, h3 - 1.5);
    c.font = '700 12px "Barlow Condensed",sans-serif'; c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(6, 6, 148, 18); c.fillStyle = '#ffd84a'; c.fillText('FRUSTUM KAMERA PEMAIN', 11, 19);
    c.fillStyle = 'rgba(8,12,10,.86)'; c.fillRect(0, h3, w, 74);
    let y = h3 + 15; c.fillStyle = on ? '#4fe07a' : '#f0a03c';
    c.fillText(`CULLING ${on ? 'AKTIF' : 'MATI'}   ${(g.fps || 0).toFixed(0)} FPS   ${this.stats.calls} draw call   ${(this.stats.tris / 1000).toFixed(0)} rb segitiga`, 8, y);
    let A = 0, B = 0; for (const e of Object.values(cnt)) { A += e[0]; B += e[1]; }
    y += 15; c.fillStyle = '#fff'; c.fillText(`Digambar ${A} · disembunyikan ${B} (${A + B ? Math.round(B / (A + B) * 100) : 0}%)`, 8, y);
    const s = (k) => (cnt[k] || [0, 0]).join('/');
    y += 14; c.font = '600 11px "Barlow Condensed",sans-serif'; c.fillStyle = '#c8d0c8';
    c.fillText(`Bangunan ${s('build')} · Pohon ${s('veg')} · Rumput ${s('grass')} · Tank ${s('tank')} · Puing ${s('rubble')} · Part ${s('parts')}  (digambar/sembunyi)`, 8, y);
    y += 14; c.font = '500 10px sans-serif';
    c.fillStyle = '#ffd84a'; c.fillText('kuning = frustum', 8, y); c.fillStyle = '#e8ece8'; c.fillText('normal = digambar', 92, y); c.fillStyle = '#38a8ff'; c.fillText('biru wireframe = disembunyikan', 186, y);
  }
}
