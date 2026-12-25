// Steering in reverse: wheels turn like a car (the tail goes where the wheel is turned), a tank's nose follows the stick.
// Run: node tests/t21_reverse.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js');
for (const id of ['mbt', 'half', 'wheel8', 'arty', 'katyusha']) for (const thr of [1, -1]) {
  const T = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { team: 0, x: 380, z: 520, yaw: 0 }); T.y = game.world.groundAt(380, 520, 200); T.sync(); game.scene.add(T.root); game.tanks.push(T);
  T.input.throttle = thr; T.input.steer = 0.6; let turn = 0, y = T.yaw; for (let i = 0; i < 210; i++) { game.step(1 / 60); let d = y - T.yaw; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; turn += d; y = T.yaw; } // + = the nose went right
  const want = thr < 0 && id !== 'mbt' ? -1 : 1; ok(turn * want > 0.15 && T.v * thr > 0.3, `${id} ${thr > 0 ? 'forward' : 'reverse'}: nose ${(turn * 57.3).toFixed(0)} deg, ${T.v.toFixed(1)} m/s`);
  game.tanks.splice(game.tanks.indexOf(T), 1);
}
