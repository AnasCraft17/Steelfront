import { setup } from './harness.js';
const E = await setup(); const { game, world, THREE } = E;
// the bridge deck shrugs off a heavy HE hit and a HEAT jet
const BR = world.bridge, n0 = BR.blocks.filter(b => b.alive).length, b = BR.blocks.find(b => b.deck);
world.explode(new THREE.Vector3(b.x, b.y, b.z), 7, 480); world.explode(new THREE.Vector3(b.x, b.y, b.z), 3, 220);
console.log('HE + HEAT on the bridge deck: blocks', n0, '->', BR.blocks.filter(b => b.alive).length);
// perf: 8 tanks stepping 600 frames
for (let i = 0; i < 8; i++) { const t = game.spawn({ team: i % 2, x: 100 + i * 20, z: 200, yaw: 0 }); t.input.throttle = 0.7; t.input.steer = 0.2; }
let t0 = performance.now(); game.step(10); console.log('8 tanks, 600 frames ms/frame', ((performance.now() - t0) / 600).toFixed(3));
