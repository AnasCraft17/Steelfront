// The drum gun's picker: the jaws hold every charge from its tube to the trough, at any elevation. Run: node tests/t42_picker.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), THREE = await import('three'), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js'), R = await import('../js/breech.js');
const mk = () => new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint('drum183'))), { team: 0, x: 380, z: 520, yaw: 0, player: true, load: { APFSDS: 0, HEAT: 0, HE: 30 } }), P = R.PICKER;
const pose = (t, f) => { t.loaded = null; t.loading = 'HE'; t.reloadT = (1 - f) * t.reloadDuration(); R.updateReload(t, 0); };
for (const e of [-6, 0, 15]) {
  const t = mk(), h = t.hbr, K = h.K, k = h.p.k, v = new THREE.Vector3(), N = 400; t.gun.rotation.x = -e * Math.PI / 180; if (t.gunFrame !== t.gun) t.gun.updateMatrixWorld(true);
  let off = 0, jump = 0, step = 0, wall = 0, meet = 9, short = 9, low = 9, tubes = [], over = 0; pose(t, 0);
  for (let n = 0; n < 9; n++) { let last = null, lh = null; const full = h.rack.filter(Boolean).length;
    for (let i = 0; i <= N; i++) { const f = i / N; pose(t, f); const H = h.p.head.position.clone().divideScalar(K), C = h.charge;
      if (lh) step = Math.max(step, H.distanceTo(lh)); lh = H; short = Math.min(short, h.p.mast.scale.y / K); over = Math.max(over, h.R.x - k.w - H.x);
      if (C.visible && f < 0.7) { const base = v.set(0, 0, -h.Lc / 2).applyQuaternion(C.quaternion).add(C.position.clone().divideScalar(K)).clone(); if (last) jump = Math.max(jump, base.distanceTo(last)); last = base;
        if (f >= P.grip[1] && f <= P.open[0]) off = Math.max(off, base.distanceTo(H) + h.p.head.quaternion.angleTo(C.quaternion));
        if (f <= P.pull[1]) { const T = h.tube(h.rk); wall = Math.max(wall, Math.hypot(base.x - T.x, base.y - T.y)); }
        if (f > P.lift[1] && f < P.down[0]) { const g = t.gun.quaternion.clone().invert(), q = base.clone().multiplyScalar(K).sub(t.M.gunPivot).applyQuaternion(g).divideScalar(K); if (Math.abs(q.x) < 0.3) low = Math.min(low, Math.hypot(q.x, q.y)); } }
      if (h.head.visible && f > P.open[1]) { const g = t.gun.quaternion.clone().invert(), q = H.clone().multiplyScalar(K).sub(t.M.gunPivot).applyQuaternion(g).divideScalar(K), r = h.head.position.clone().sub(t.M.gunPivot).divideScalar(K); if (r.z > q.z - 0.13 && r.z < q.z + 0.06) meet = Math.min(meet, Math.hypot(q.x - r.x, q.y - r.y)); }
    }
    tubes.push(full - Math.min(full, h.rack.filter(Boolean).length)); }
  const c = t.M.casing;
  ok(off < 0.005, `${e} deg: the jaws hold the case's base, ${(off * 100).toFixed(2)} cm off`); ok(wall < 0.001, `${e} deg: drawn straight out of its tube`);
  ok(jump < 0.11 && step < 0.08, `${e} deg: no jumps, ${(jump * 100).toFixed(1)} / ${(step * 100).toFixed(1)} cm in 1/400 of a loading`); ok(low > c.r + c.cal / 2, `${e} deg: crosses clear over the bore, ${low.toFixed(2)} m`);
  ok(meet > c.r * 0.8 + c.cal * 0.4, `${e} deg: out of the rammer's way, ${meet.toFixed(2)} m`); ok(short > 0.01 && over < h.p.w, `${e} deg: mast ${short.toFixed(2)} m at least, boom out ${over.toFixed(2)} of ${h.p.w.toFixed(2)} m`);
  ok(tubes.slice(0, 7).every(n => n === 1), `${e} deg: one tube emptied a loading ${tubes}`);
}
{ const t = mk(), h = t.hbr, n = () => h.rack.filter(Boolean).length; pose(t, 0); const a = n(); for (let f = 0; f <= 0.45; f += 0.01) pose(t, f); const b = n(); pose(t, 0); ok(a === b + 1 && n() === a, `broken off half-way: the charge goes back (${a} ${b} ${n()})`); }
for (const cal of [0.1, 0.12, 0.155, 0.183]) { const k = R.pickDims(cal, 1.14), r = R.rackDims(cal, 0.62); ok(k.up > k.top + 0.3 && r.x - k.w > 0.4, `${cal * 1000} mm: room for the bridge and the boom`); }
process.exit();
