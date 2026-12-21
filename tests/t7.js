import { setup } from './harness.js';
const E = await setup(); const { game, world, THREE } = E;
const B = world.buildings.find(b => b.kind === 'house' && b.blocks.length > 150 && b.blocks[0].x > 20);
const n0 = B.blocks.filter(b => b.alive).length;
const b = B.blocks.find(b => b.gj === 1 && b.gk === 0 && b.gi === 2);
world.explode(new THREE.Vector3(b.x, b.y, b.z - 0.5), 7, 480);
console.log('single HE on wall: blocks', n0, '->', B.blocks.filter(b => b.alive).length);
world.explode(new THREE.Vector3(b.x, b.y, b.z - 0.5), 3, 220);
console.log('+HEAT: ', B.blocks.filter(b => b.alive).length);
// perf: 8 tanks stepping 600 frames
for (let i = 0; i < 8; i++) { const t = game.spawn({ team: i % 2, x: 100 + i * 20, z: 200, yaw: 0 }); t.input.throttle = 0.7; t.input.steer = 0.2; }
let t0 = performance.now(); game.step(10); console.log('8 tanks, 600 frames ms/frame', ((performance.now() - t0) / 600).toFixed(3));
