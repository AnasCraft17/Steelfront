// A-222 Bereg: weight, size, the barrel at rest in its channel, the turret all the way round, jacks that come down on the ground to fire and up to
// drive, shells on targets near and far. Run: node tests/t87_bereg.mjs
import { setup } from './harness.js';
const { game, THREE } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), C = await import('../js/classes.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', m); }, D = Math.PI / 180;
const M0 = B.builderModel(B.sanitizeBP(B.newBlueprint('bereg'))), s = M0.prof.design.stats; ok(s.massT > 40 && s.massT < 47, `weight ${s.massT.toFixed(1)} t (43.7 in the books)`); ok(C.classOf('bereg') === 'modern', 'its class');
game.world.groundAt = () => 10; game.world.T.surfaceAt = () => 1;
const make = (id, x, z, team, player) => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { yaw: 0, team, x, z, player }); t.y = 10; t.sync(); game.scene.add(t.root); game.tanks.push(t); return t; }, B0 = game.ballistics;
game.tanks.length = 0; const t = make('bereg', 400, 300, 0, true); game.player = t; const run = (n, f) => { for (let i = 0; i < n; i++) { f && f(i); t.update(1 / 60); } };
run(30); ok(Math.abs(t.gunElev) < 1.5 * D, `at rest the barrel lies in its channel (${(t.gunElev / D).toFixed(1)} deg)`); ok(t.jacks && t.spade === t.jacks, 'jacks');
const box = () => { t.sync(); t.root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(t.jacks).min.y - 10; };
ok(box() > 0.35, `drawn up ${box().toFixed(2)} m over the road`);
{ let v = 0; run(60 * 50, () => { t.input.throttle = 1; t.input.brake = false; v = Math.max(v, t.v); }); ok(v * 3.6 > 48 && v * 3.6 < 68, `drives ${(v * 3.6).toFixed(0)} km/h`); t.input.throttle = 0; t.input.brake = true; run(60 * 12); }
ok(Math.abs(t.v) < 0.3, 'stands'); ok(t.toggleSpade() !== 'x' && (run(200), t.deploy === 1), 'jacks let down by the button'); ok(Math.abs(box()) < 0.06, `feet on the ground (${box().toFixed(2)} m)`);
for (const a of [90, 180, -90, 0]) { t.aimYaw = t.yaw + a * D; t.aimPitch = 0.02; run(60 * 14); const e = Math.atan2(Math.sin(t.turretYaw - a * D), Math.cos(t.turretYaw - a * D)); ok(Math.abs(e) < 2 * D, `turns to ${a}: gun ${(t.gunElev / D).toFixed(0)} deg up`); }
t.toggleSpade(); run(200); ok(t.deploy === 0 && box() > 0.35, 'and drawn up again');
// shells: flat over the rear and the side, lofted over the cab
for (const [a, far] of [[180, 250], [90, 600], [0, 900]]) { game.tanks.length = 1; B0.list.length = 0; const b = t.yaw + a * D, e = make('t54', t.pos.x + Math.sin(b) * far, t.pos.z + Math.cos(b) * far, 1, false); e.y = 10; const L = B0.indirect ? null : null; void L; t.loaded = 'HE'; t.reloadT = 0; t.turretYaw = a * D; t.aimYaw = b; t.gunElev = Math.max(0, t.depressionAt(a * D)); t.sync(); t.root.updateMatrixWorld(true);
  const o = t.gun.getWorldPosition(new THREE.Vector3()), Lb = t.M.muzzle.clone().sub(t.M.gunPivot).length(), sol = B0.flat(far, 11.2 - o.y, Lb, -0.1, false), need = t.depressionAt(a * D), hi = sol.elev !== undefined && sol.elev >= need ? sol : B0.indirect(far, 11.2 - o.y, Lb, false, 50 * D); ok(!hi.why, `${far} m at ${a} deg: laid ${((hi.elev || 0) / D).toFixed(1)} deg up (cleared from ${(need / D).toFixed(1)})`); }
console.log(bad ? 'FAILED ' + bad : 'ok bereg'); process.exit(bad ? 1 : 0);
