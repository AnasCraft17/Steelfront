// The crew's legs and the driver at his controls. Run: node tests/t52_legs.mjs [-v]
//  * the loader steps: a foot on the ground stays where it is, none goes through the floor, the leg really ends at its foot
//  * the driver's hands keep to the wheel's rim or the gear lever, his feet to the pedals, on every vehicle where he can be seen
import { readFileSync } from 'fs'; import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); }, cm = v => (v * 100).toFixed(1);
const { game } = await setup(), THREE = await import('three'), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js'), C = await import('../js/crew.js'), R = await import('../js/breech.js'), { driverLimbs } = await import('../js/controls.js');
const f = readFileSync(new URL('../assets/models/crew.glb', import.meta.url)), x = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()).scenes[0].extras; C.setRig(x, { near: new THREE.BufferGeometry(), far: new THREE.BufferGeometry() });
Tank.prototype.depressionAt = () => -0.1; let now = 1000; performance.now = () => now; const K = 1 / 0.92, V = (...a) => new THREE.Vector3(...a);
const mk = id => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { team: 0, x: 380, z: 520, yaw: 0, player: true, load: { APFSDS: 6, HEAT: 0, HE: 12 } }); t.y = game.world.groundAt(380, 520, 200); t.sync(); return t; };
const at = (c, p) => { const v = p.clone(); return v.multiplyScalar(K * c.q.s).applyEuler(c.m.rotation).add(c.m.position).divideScalar(K); }; // the man's frame -> his part's, metres
const joint = (c, n) => { const p = c.o.P[n].clone(); p.y += c.o.dy; return at(c, p); };
for (const id of ['koksan', 'malka', 'm107', 'bufla', 'karl']) {
  const t = mk(id), ld = t.crewV.list.find(c => c.q.id === 'loader'); t.loading = null; t.loaded = null; t.selAmmo = 'HE'; t.startReload(); R.startCycle(t); t.recoil = 0;
  const T = t.reloadDuration(), n = Math.round(T * 30); let slide = 0, low = 9, off = 0, steps = 0, both = 0, fast = 0, hip = 0; const last = [null, null], u0 = [1, 1]; let a0 = null, h0 = null;
  for (let i = 0; i <= n + 30; i++) { now += 1000 / 30; const want = R.loadElev(t); t.gunElev += Math.max(-0.0135, Math.min(0.0135, (want === null ? 0.3 : want) - t.gunElev)); if (t.reloadT > 0) { t.reloadT -= 1 / 30; if (t.reloadT <= 0) { t.loaded = t.loading; t.loading = null; } } R.updateReload(t, 1 / 30); t.sync();
    const F = ld.ft, floor = ld.q.p[1] / K; if (a0) fast = Math.max(fast, ld.at.distanceTo(a0) * 30); a0 = ld.at.clone(); { const h = joint(ld, 'root'); if (h0) { if (process.argv[2] && Math.abs(h.y - h0) > 0.05) console.log(id, 'f', t.rlF.toFixed(3), h0.toFixed(2), h.y.toFixed(2), 'bend', ld.bend, 'hands', ld.o.hands.map(q => q.y.toFixed(2)).join()); hip = Math.max(hip, Math.abs(h.y - h0)); } h0 = h.y; }
    if (F.L.every(q => q.u < 1)) both++;
    F.L.forEach((q, j) => { const e = j ? '.R' : '.L', toe = joint(ld, 'ft' + e).add(at(ld, V(0, 0, 0)).negate()).add(at(ld, V(0, 0, 0))), foot = V(q.x, floor, q.z); if (q.u < u0[j]) steps++; u0[j] = q.u; if (q.u === 1 && last[j]) slide = Math.max(slide, last[j].distanceTo(foot)); last[j] = q.u === 1 ? foot : null; low = Math.min(low, toe.y - floor); off = Math.max(off, q.u === 1 ? Math.hypot(toe.x - q.x, toe.z - q.z) : 0); }); }
  ok(slide < 1e-6 && steps >= 4 && low > 0.07 && off < 0.09 && both < n * 0.12 && hip < 0.12, `${id}: ${steps} steps, feet on the ground stay put, ankle ${cm(low)} cm over the floor at least, leg ends ${cm(off)} cm from its foot at most, both up ${both} of ${n} frames, hips ${cm(hip)} cm a frame, he goes ${fast.toFixed(1)} m/s`); }
// the driver
let seen = 0; for (const id in B.PRESETS) {
  const t = mk(id), dr = t.crewV.list.find(c => c.q.id === 'driver'); if (!dr) continue; const c0 = !!t.ctl; seen++; t.game.camera = undefined; let rim = 0, ped = 0, foot = 0, turn = 0, lever = 0, brake = 0, gas = 0, clutch = 0, stretch = 0; if (!c0) { ok(id === 'malka' || !dr.q.cab, id + ': steering levers'); continue; }
  t.engineOn = true; const G = t.ctl, C0 = G.C; let g = t.NI + 1;
  for (let i = 0; i < 600; i++) { now += 1000 / 30; const s = i / 30; t.steerAng = 0.55 * Math.sin(s * 0.9); t.input.throttle = s % 6 < 4 ? 1 : 0; t.input.brake = s % 6 > 4.4; t.v = 6; if (i % 90 === 40) t.gear = g = g === t.NI + 1 ? t.NI + 2 : t.NI + 1; t.sync(); if (i < 5) continue;
    const L = driverLimbs(t); L.hands.forEach((h, j) => { const w = joint(dr, j ? 'ha.R' : 'ha.L'); const e = w.distanceTo(h.w); if (e > 0.05 && process.argv[2]) console.log(id, j, (e * 100) | 0, 'phi', (G.hand[j].phi * 57) | 0, 'sh', G.sh.toFixed(2)); stretch = Math.max(stretch, e); }); L.feet.forEach((h, j) => { foot = Math.max(foot, joint(dr, j ? 'ft.R' : 'ft.L').distanceTo(h.p)); });
    turn = Math.max(turn, Math.abs(G.a)); clutch = Math.max(clutch, G.ped[0]); brake = Math.max(brake, G.ped[1]); gas = Math.max(gas, G.ped[2]); lever = Math.max(lever, Math.abs(G.lv.z)); }
  ok(turn > 2 && clutch > 0.9 && brake > 0.9 && gas > 0.9 && lever > 0.15 && stretch < 0.03 && foot < 0.035, `${id}: wheel ${(turn * 57.3).toFixed(0)} deg, pedals and lever used, hands ${cm(stretch)} cm and feet ${cm(foot)} cm off at most`);
}
ok(seen >= 8, seen + ' vehicles with a driver who can be seen');
process.exit();
