// Debug overlay for view culling (Settings > Grafis > Debug culling). A top-down map around the camera,
// rotated so the view direction points up: the camera's view cone, the sun's shadow direction and every
// culling unit coloured by what the renderer did with it this frame (green = drawn, red = hidden).
// Below the map: FPS, draw calls and triangles of the whole frame (shadow pass included) and per-category
// drawn/hidden counts, so the effect can be checked live on the device.
import * as THREE from 'three';

const RANGE = 220; // metres from the camera to the map edge

export class CullViz {
  constructor(game) {
    this.g = game; this.cv = document.createElement('canvas'); this.cv.id = 'cullViz';
    Object.assign(this.cv.style, { position: 'fixed', left: '178px', top: '8px', width: '250px', height: '386px', zIndex: 60, pointerEvents: 'none', borderRadius: '6px' });
    document.body.appendChild(this.cv); this.c = this.cv.getContext('2d'); this.stats = { calls: 0, tris: 0 }; this.f = new THREE.Vector3();
    this.setOn(false);
  }
  setOn(on) { this.on = on; this.cv.style.display = on ? 'block' : 'none'; }
  // wrap the frame's render so draw calls / triangles of every pass (shadow, scene, post) are summed
  begin(renderer) { if (!this.on) return; renderer.info.autoReset = false; renderer.info.reset(); }
  end(renderer) { if (!this.on) return; this.stats.calls = renderer.info.render.calls; this.stats.tris = renderer.info.render.triangles; renderer.info.autoReset = true; }
  draw() {
    if (!this.on) return;
    const g = this.g, W = g.world, cam = g.camera, dpr = Math.min(2, window.devicePixelRatio || 1), w = 250, h = 386;
    if (this.cv.width !== w * dpr) { this.cv.width = w * dpr; this.cv.height = h * dpr; }
    const c = this.c; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(8,12,10,.82)'; c.fillRect(0, 0, w, h);
    const M = 125, cx = w / 2, cy = 125, k = (M - 6) / RANGE;
    const f = this.f.set(0, 0, -1).applyQuaternion(cam.quaternion); let fx = f.x, fz = f.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    const P = cam.position, map = (x, z) => { const dx = x - P.x, dz = z - P.z; return [cx + (dx * -fz + dz * fx) * k, cy - (dx * fx + dz * fz) * k]; };
    c.save(); c.beginPath(); c.rect(0, 0, w, 2 * M); c.clip();
    // range rings
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1; for (const r of [50, 100, 200]) { c.beginPath(); c.arc(cx, cy, r * k, 0, 7); c.stroke(); }
    const cnt = {}; const tally = (cat, vis) => { const e = cnt[cat] || (cnt[cat] = [0, 0]); e[vis ? 0 : 1]++; };
    const dot = (x, z, r, vis, cat, shape) => {
      tally(cat, vis); const [sx, sy] = map(x, z); const rr = Math.max(1.5, r * k);
      if (sx < -rr || sx > w + rr || sy < -rr || sy > 2 * M + rr) return;
      c.fillStyle = vis ? 'rgba(70,220,110,.55)' : 'rgba(240,70,60,.35)'; c.strokeStyle = vis ? '#4fe07a' : '#f0463c';
      c.beginPath(); if (shape === 'sq') c.rect(sx - rr, sy - rr, rr * 2, rr * 2); else c.arc(sx, sy, rr, 0, 7); c.fill(); c.stroke();
    };
    // grass tiles (outlined squares of the wrapping patch)
    if (g.grass && g.grass.tiles) for (const t of g.grass.tiles) {
      tally('grass', t.m.visible); if (!t.wb) continue;
      const a = map(t.wb[0], t.wb[1]), b = map(t.wb[2], t.wb[1]), d = map(t.wb[2], t.wb[3]), e = map(t.wb[0], t.wb[3]);
      c.strokeStyle = t.m.visible ? 'rgba(160,230,90,.7)' : 'rgba(240,70,60,.3)'; c.fillStyle = t.m.visible ? 'rgba(160,230,90,.12)' : 'rgba(0,0,0,0)';
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill(); c.stroke();
    }
    // world instance cells: buildings, then trees / fences / decorations
    const cells = (list, cat) => { for (const im of list) if (im && im.list) for (const cl of im.list) { if (!cl.n || !cl.im) continue; const s = cl.im.boundingSphere; dot(s ? s.center.x : cl.x, s ? s.center.z : cl.z, s ? Math.min(s.radius, 40) : 20, cl.im.visible, cat); } };
    c.lineWidth = 1;
    cells(Object.values(W.im || {}), 'build');
    cells([...Object.values(W.dIMs || {}), W.trunkIM, W.pineIM, W.leafIM, W.fenceIM], 'veg');
    if (W.rCells) for (const cl of W.rCells.values()) if (cl.n) dot(cl.bs.center.x, cl.bs.center.z, Math.min(cl.bs.radius, 25), cl.im.visible, 'rubble', 'sq');
    if (W.dIM && W.dLive) dot(W.dIM.boundingSphere.center.x, W.dIM.boundingSphere.center.z, 4, W.dIM.visible, 'debris');
    for (const fl of W.falling || []) dot(fl.g.position.x, fl.g.position.z, 3, fl.g.visible, 'veg');
    for (const p of g.parts ? g.parts.list : []) dot(p.obj.position.x, p.obj.position.z, 1.5, p.obj.visible, 'parts', 'sq');
    for (const t of g.tanks) { if (t === g.player) continue; dot(t.root.position.x, t.root.position.z, 4, t.root.visible, 'tank', 'sq'); }
    // view cone
    const hh = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
    c.fillStyle = 'rgba(255,255,255,.07)'; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(-hh) * 400, cy - Math.cos(hh) * 400); c.lineTo(cx + Math.sin(hh) * 400, cy - Math.cos(hh) * 400); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(cx + Math.sin(-hh) * 400, cy - Math.cos(hh) * 400); c.lineTo(cx, cy); c.lineTo(cx + Math.sin(hh) * 400, cy - Math.cos(hh) * 400); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '600 10px sans-serif'; c.textAlign = 'center'; c.fillText('pandangan', cx, cy - 22); c.textAlign = 'left';
    // shadow direction (where shadows fall)
    const vc = g.vcull;
    if (vc && vc.k > 0) { const [ax, ay] = map(P.x + vc.sh.x * 40, P.z + vc.sh.z * 40); c.strokeStyle = '#ffd24a'; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(ax, ay); c.stroke(); c.setLineDash([]); c.fillStyle = '#ffd24a'; c.font = '600 10px sans-serif'; c.fillText('bayangan', ax + 3, ay); }
    // camera
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx, cy - 7); c.lineTo(cx - 5, cy + 5); c.lineTo(cx + 5, cy + 5); c.closePath(); c.fill();
    c.restore();
    // ---- stats
    const sum = (a) => a ? a : [0, 0], on = !vc || vc.on;
    let y = 2 * M + 15; c.font = '700 12px "Barlow Condensed",sans-serif'; c.fillStyle = on ? '#4fe07a' : '#f0a03c';
    c.fillText(`CULLING ${on ? 'AKTIF' : 'MATI'}   ${(g.fps || 0).toFixed(0)} FPS   ${this.stats.calls} draw call   ${(this.stats.tris / 1000).toFixed(0)} rb segitiga`, 8, y);
    c.font = '600 11px "Barlow Condensed",sans-serif'; c.fillStyle = '#d8e0d8';
    const row = (lbl, cat, unit = '') => { const [a, b] = sum(cnt[cat]); y += 14; c.fillStyle = '#d8e0d8'; c.fillText(lbl, 8, y); c.fillStyle = '#4fe07a'; c.fillText(`${a} digambar`, 112, y); c.fillStyle = '#f0463c'; c.fillText(`${b} disembunyikan${unit}`, 170, y); };
    row('Bangunan (sel)', 'build'); row('Pohon & dekorasi (sel)', 'veg'); row('Rumput (petak)', 'grass'); row('Puing (sel)', 'rubble'); row('Tank lain', 'tank'); row('Part lepas', 'parts');
    let A = 0, B = 0; for (const e of Object.values(cnt)) { A += e[0]; B += e[1]; }
    y += 16; c.font = '700 12px "Barlow Condensed",sans-serif'; c.fillStyle = '#fff';
    c.fillText(`Total: ${A} digambar · ${B} disembunyikan (${A + B ? Math.round(B / (A + B) * 100) : 0}%)`, 8, y);
    y += 13; c.font = '500 10px sans-serif'; c.fillStyle = '#9aa59a'; c.fillText('hijau = digambar · merah = disembunyikan', 8, y);
  }
}
