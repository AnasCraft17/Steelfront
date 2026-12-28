// The rear support of the artillery is let down and taken up by hand. Run: node tests/t51_spade.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game, world } = await setup(), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js');
let X = 0, Z = 0; { let best = 1e9; for (let x = -900; x <= 900; x += 45) for (let z = -900; z <= 900; z += 45) { if (world.queryBlocks(x, z, 40).length || world.queryProps(x, z, 35).length) continue; const h = [[0, 0], [25, 0], [-25, 0], [0, 25], [0, -25]].map(([a, b]) => world.groundAt(x + a, z + b, 300)), s = Math.max(...h) - Math.min(...h); if (s < best && h[0] > 2) { best = s; X = x; Z = z; } } }
const run = (t, s, f) => { for (let i = 0; i < s * 60; i++) { t.input.brake = false; t.input.throttle = 0; f && f(); t.update(1 / 60); } };
let n = 0;
for (const id of Object.keys(B.PRESETS)) {
  const M = B.builderModel(B.sanitizeBP(B.newBlueprint(id))); if (!M.parts.spade) continue; n++;
  const t = new Tank(game, M, { team: 0, x: X, z: Z, yaw: 0, load: { HE: 20 } }); t.y = world.groundAt(X, Z, 300); t.engineOn = true; t.sync(); run(t, 1);
  const z0 = t.pos.z, go = () => { t.input.throttle = 1; };
  t.toggleSpade(); run(t, 3); const down = t.deploy === 1 && t.down && Math.abs(t.spade.rotation.x - t.spadeDown) < 0.01;
  run(t, 2, go); const held = Math.abs(t.pos.z - z0) < 0.3 && t.deploy === 1;
  t.deployWant = true; run(t, 0.2); t.deployWant = false; run(t, 1); const stays = t.deploy === 1; // (into the view from above and back)
  t.toggleSpade(); run(t, 2.2); const up = t.deploy === 0 && !t.down; run(t, 4, go); const drives = t.pos.z - z0 > 1.5; run(t, 5, () => { t.input.brake = true; });
  t.deployWant = true; t.spadeOff = false; run(t, 3); const auto = t.deploy === 1; t.toggleSpade(); run(t, 2.2); const off = t.deploy === 0 && t.spadeOff;
  t.artyAim = { dir: t.forward.clone(), yaw: 0, elev: 0 }; const why = t.artyWait(); t.toggleSpade(); run(t, 3);
  ok(down && held && stays && up && drives && auto && off && (t.M.rocket ? !/kaki/i.test(why || '') : /terangkat/.test(why)) && t.deploy === 1, `${id}: down by hand, holds the vehicle, stays down, up again, drives off ${JSON.stringify({ down, held, stays, up, drives, auto, off, why })}`);
}
ok(n >= 7, n + ' vehicles with a rear support');
process.exit();
