// Loading by hand: the loader's hands are on the rounds he carries, the crate empties and is filled again, the layer's hands stay on his
// turning handwheels, Karl's crane and extra men; the number on every vehicle. Run: node tests/t32_loading.mjs
import { readFileSync } from 'fs'; import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), THREE = await import('three'), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js'), C = await import('../js/crew.js'), R = await import('../js/breech.js'), E = await import('../js/number.js');
const f = readFileSync(new URL('../assets/models/crew.glb', import.meta.url)), x = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()).scenes[0].extras; C.setRig(x, { near: new THREE.BufferGeometry(), far: new THREE.BufferGeometry() });
let now = 1000; performance.now = () => now; const K = 1 / 0.92, V = (...a) => new THREE.Vector3(...a);
const mk = id => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { team: 0, x: 380, z: 520, yaw: 0, player: true, load: { APFSDS: 6, HEAT: 0, HE: 12 } }); t.y = game.world.groundAt(380, 520, 200); t.sync(); return t; };
const count = I => { let n = 0; for (let i = 0; i < I.count; i++) { const a = I.instanceMatrix.array; if (Math.abs(a[i * 16]) > 0.5) n++; } return n; };
const tip = (c, i) => c.o.hands[i].clone().multiplyScalar(K * c.q.s).applyEuler(c.m.rotation).add(c.m.position).divideScalar(K); // (metres, turret's frame)
for (const id of ['koksan', 'malka', 'm107', 'bufla', 'karl']) {
  const t = mk(id), h = t.hbr, L = t.crewV.list, ld = L.find(c => c.q.id === 'loader'), gn = L.find(c => c.q.id === 'gunner'); t.loading = null; t.loaded = null; t.selAmmo = 'HE'; let worst = 0, wheel = 0, seen = 0, step = 0, last = null, left = [], jump = 0, lr = null, lk = null; const N = id === 'karl' ? 1 : 5, total = () => t.ammo.HE + t.ammo.APFSDS + t.ammo.HEAT; t.recoil = 0;
  for (let k = 0; k < N; k++) { t.startReload(); R.startCycle(t); lr = null; const T = t.reloadDuration(), n = Math.round(T * 30);
    for (let i = 0; i <= n + 6; i++) { now += 1000 / 30; t.turretYaw = 0.05 * Math.sin(i * 0.02) * (id === 'karl' ? 0.2 : 1); const want = R.loadElev(t), g0 = 0.3; t.gunElev += Math.max(-0.0135, Math.min(0.0135, (want === null ? g0 : want) - t.gunElev)); if (t.reloadT > 0) { t.reloadT -= 1 / 30; if (t.reloadT <= 0) { t.loaded = t.loading; t.loading = null; } } R.updateReload(t, 1 / 30); t.sync();
      const m = h.cs.visible ? h.cs : h.cc.visible ? h.cc : null, at = ld.m.position.clone(); if (last) step = Math.max(step, at.distanceTo(last)); last = at;
      if (id !== 'karl' && m && t.rlF < (id === 'bufla' ? R.PUSHED : 1)) { seen++; const ax = V(0, 0, 1).applyQuaternion(m.quaternion), p = m.position.clone().divideScalar(K), r = m === h.cs ? (id === 'bufla' ? t.M.casing.r : t.M.hbr.cal / 2) : t.M.casing.r; if (lr && lk === m) jump = Math.max(jump, p.distanceTo(lr)); lr = p; lk = m;
        const late = id === 'bufla' && t.rlF > 0.42; for (const j of late ? [1] : [0, 1]) { const q = tip(ld, j).sub(p), a = q.dot(ax), d = q.addScaledVector(ax, -a).length() - r; worst = Math.max(worst, late ? Math.abs(a) - h.halfC : d); } }
      for (let j = 0; j < 2; j++) wheel = Math.max(wheel, tip(gn, j).distanceTo(R.gripOf(t.hw[j]))); }
    if (h.boxS) left.push(count(h.boxS)); }
  if (id !== 'karl') { ok(seen > 40 && worst < 0.14, `${id}: hands on the round, at most ${(worst * 100).toFixed(1)} cm off (${seen} frames)`); ok(jump < 0.25, `${id}: rounds move without jumps, ${(jump * 100).toFixed(1)} cm a frame`); const n = h.n; ok(left[0] === n - 1 && left[1] === n - 2 && Math.max(...left) === (N >= n ? n : left[0]), `${id}: crate ${n} -> ${left}`); }
  ok(wheel < 0.13, `${id}: the layer's hands stay on the handwheels, ${(wheel * 100).toFixed(1)} cm`); ok(step / K < 0.16, `${id}: the loader walks, ${(step / K * 100).toFixed(1)} cm a frame`); ok(t.loaded, id + ': loaded');
  if (id === 'karl') { ok(L.length === 4, 'karl: gunner, two loaders, crane operator'); const d0 = t.reloadDuration(); ok(!t.needsRepair() && !t.needsMed(), 'karl: all well'); t.damageModule('crane', 999, null); ok(t.alive && t.reloadDuration() > d0 && t.needsMed() && !t.needsRepair(), 'karl: slower without the crane operator'); t.healing = 0; t.finishMed(); ok(t.modules.crane.hp > 0, 'karl: patched up'); ok(t.M.travLim < 0.02 && t.M.hullTurn, 'karl: the hull turns to the target'); ok(new Set(C.crewBoxes(t.M).map(b => b.id)).size === 4, 'karl: all four can be hit'); }
}
{ const bad = []; for (const id in B.PRESETS) { const M = B.builderModel(B.sanitizeBP(B.newBlueprint(id))), N = E.numberPlaces(M); if (N.length !== 2 || N[0].side === N[1].side) bad.push(id); }
  ok(!bad.length, 'the number on both sides of every vehicle ' + bad); }
