// Archer, Bohdana, Malva and the two Koalitsiya lorries: weight, class, size, wipers' glass, legs and spades that reach the ground to fire and clear the road to drive, the barrel over the cab,
// lofted shells. Run: node tests/t97_trucks.mjs [1/2 | 2/2 | id]
import { setup } from './harness.js';
const { game, THREE } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), C = await import('../js/classes.js'), { GUNS } = await import('../js/design.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', m); }, D = Math.PI / 180, arg = process.argv[2] || '', [part, of] = arg.split('/').map(Number);
// weight (t), top speed (km/h), number of parts that stand on the ground, swing of the gun (deg, 180 = all round)
const LIST = { archer: [34, 70, 25], bohdana: [28, 80, 30], malva: [32, 80, 30], koalksh: [33, 80, 180], koalkamaz: [36, 80, 180] }, ids = Object.keys(LIST).filter((id, i) => of ? i % of === part - 1 : !arg || arg === id);
game.world.groundAt = () => 10; game.world.T.surfaceAt = () => 1; const B0 = game.ballistics;
const make = (id, x, z, team, player) => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { yaw: 0, team, x, z, player }); t.y = 10; t.sync(); game.scene.add(t.root); game.tanks.push(t); return t; };
for (const id of ids) {
  const [W, vmax, swing] = LIST[id], M = B.builderModel(B.sanitizeBP(B.newBlueprint(id))), s = M.prof.design.stats, g = GUNS[M.prof.design.bp ? M.prof.design.bp.gun.id : B.newBlueprint(id).gun.id];
  ok(Math.abs(s.massT - W) < W * 0.12, `${id}: ${s.massT.toFixed(1)} t`); ok(C.classOf(id) === 'art', 'artillery'); ok(g.howitzer, g.name);
  game.tanks.length = 0; const t = make(id, 400, 300, 0, true); game.player = t; const run = (n, f) => { for (let i = 0; i < n; i++) { f && f(i); t.update(1 / 60); } }; run(40);
  const box = o => { t.sync(); t.root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o, true).min.y - 10; }, feet = () => (t.legs ? t.legs.map(l => l.g) : [t.spade, t.jacks].filter(Boolean)).map(box), txt = () => feet().map(v => v.toFixed(2)).join(' ');
  ok(feet().length >= 1 && feet().every(v => v > 0.3), `on the road they hang ${txt()} m up`);
  { let v = 0; run(60 * 45, () => { t.input.throttle = 1; t.input.brake = false; v = Math.max(v, t.v); }); ok(v * 3.6 > vmax * 0.65 && v * 3.6 < vmax * 1.12, `drives ${(v * 3.6).toFixed(0)} km/h`); t.input.throttle = 0; t.input.brake = true; run(60 * 14); } ok(Math.abs(t.v) < 0.3, 'stands');
  t.toggleSpade(); run(420); ok(t.deploy === 1 && feet().every(v => v < 0.1 && v > -0.55), `let down: ${txt()} m`);
  if (t.spade && !t.legs && t.spade !== t.jacks) { const len = () => t.sRams.map(q => q.t[q.t.length - 1].position.y); const A = len(); t.toggleSpade(); run(420); const C2 = len(), c = t.sRams[0].c, cyl = t.sRams[0].R.len; ok(A.every((v, i) => Math.abs(v - C2[i]) > 0.15 && Math.min(v, C2[i]) > cyl * 0.98), `the cylinders work: rod end at ${C2[0].toFixed(2)} m raised, ${A[0].toFixed(2)} m let down, cylinder ${cyl.toFixed(2)} m`); void c; if (id === 'malva') { const f = t.fRams[0], up = f.t[f.t.length - 1].position.y; t.toggleSpade(); run(420); const dn = f.t[f.t.length - 1].position.y; ok(t.fRams.length === 2 && dn > up + 0.1 && up >= f.R.len * 0.98, `the small cylinders turn the blade: ${up.toFixed(2)} -> ${dn.toFixed(2)} m, cylinder ${f.R.len.toFixed(2)} m`); t.toggleSpade(); run(420); } t.toggleSpade(); run(420); ok(t.deploy === 1, 'down again'); }
  for (const a of swing > 90 ? [90, 180, -90, 0] : [swing - 3, 3 - swing, 0]) { t.aimYaw = t.yaw + a * D; t.aimPitch = 0.3; run(60 * 15); const e = Math.atan2(Math.sin(t.turretYaw - a * D), Math.cos(t.turretYaw - a * D)); ok(Math.abs(e) < 2 * D, `gun turns to ${a}, ${(t.gunElev / D).toFixed(0)} deg up`); }
  // a lofted shell on a target 1.5 km ahead, over the cab
  { const far = 1500; game.tanks.length = 1; B0.list.length = 0; const e = make('t54', t.pos.x + Math.sin(t.yaw) * far, t.pos.z + Math.cos(t.yaw) * far, 1, false); e.y = 10; t.sync(); t.root.updateMatrixWorld(true); const o = t.gun.getWorldPosition(new THREE.Vector3()), Lb = t.M.muzzle.clone().sub(t.M.gunPivot).length(), need = t.depressionAt(0), fl = B0.flat(far, 11.2 - o.y, Lb, -0.1, false), hi = fl.elev !== undefined && fl.elev >= need ? fl : B0.indirect(far, 11.2 - o.y, Lb, false, 50 * D); ok(!hi.why && hi.elev >= need - 0.01, `1500 m: laid ${((hi.elev || 0) / D).toFixed(1)} deg up, the cab is clear from ${(need / D).toFixed(1)}`);
    t.loaded = 'HE'; t.reloadT = 0; const n0 = B0.list.length, v0 = t.v; t.input.fire = true; run(2); t.input.fire = false; ok(B0.list.length > n0, 'fires'); run(200); ok(Math.abs(t.v) < 0.5 && Number.isFinite(t.pos.x) && Math.abs(t.v - v0) < 1, 'stays where it stands'); }
  t.toggleSpade(); run(420); ok(t.deploy === 0 && feet().every(v => v > 0.3), 'and drawn up again');
}
console.log(bad ? 'FAILED ' + bad : 'ok trucks'); process.exit(bad ? 1 : 0);
