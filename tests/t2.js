import { setup } from './harness.js';
const E = await setup(); const { game, world, riverX, BRIDGE } = E;
const f = (v, n = 1) => v.toFixed(n);
// 1. straight acceleration on the east road (facing +x)
let t = game.spawn({ team: 0, x: 250, z: 0, yaw: Math.PI / 2, player: true });
t.input.throttle = 1;
for (let s = 1; s <= 25; s++) { game.step(1); if ([1, 3, 5, 8, 12, 18, 25].includes(s)) console.log(`t=${s}s v=${f(t.speedKmh())}km/h gear=${t.gear} rpm=${f(t.rpm, 2)} x=${f(t.pos.x)} z=${f(t.pos.z)} y=${f(t.y)} pitch=${f(t.pitch * 57.3)} roll=${f(t.roll * 57.3)}`); }
// braking
t.input.throttle = 0; t.input.brake = true; let d0 = t.pos.x; let tt = 0; while (Math.abs(t.v) > 0.1 && tt < 20) { game.step(0.1); tt += 0.1; } console.log('brake stop time', f(tt), 'dist', f(t.pos.x - d0));
t.input.brake = false;
// pivot turn in place
t.input.steer = 1; game.step(4); console.log('pivot 4s yaw deg change', f((t.yaw - Math.PI / 2) * 57.3), 'v', f(t.v, 2), 'pos', f(t.pos.x), f(t.pos.z));
t.input.steer = 0; game.step(2);
// moving turn
t.yaw = Math.PI / 2; t.input.throttle = 1; game.step(6); const y0 = t.yaw; t.input.steer = 0.5; game.step(4); console.log('turn at speed: yaw change deg', f((t.yaw - y0) * 57.3), 'speed', f(t.speedKmh()), 'roll', f(t.roll * 57.3, 2));
// reverse
t.input.steer = 0; t.input.throttle = -1; game.step(6); console.log('reverse v', f(t.speedKmh()), 'gear', t.gear);
t.input.throttle = 0; game.step(3);
// 2. bridge crossing from east bank heading west along z=0
game.tanks.length = 0;
const bx = riverX(0);
t = game.spawn({ team: 0, x: bx + 90, z: 0, yaw: -Math.PI / 2, player: true }); t.input.throttle = 0.8;
let minY = 1e9, maxY = -1e9; for (let s = 0; s < 40; s++) { game.step(0.5); minY = Math.min(minY, t.y); maxY = Math.max(maxY, t.y); if (t.pos.x < bx - 80) break; }
console.log('bridge: final x', f(t.pos.x), 'bx', f(bx), 'minY', f(minY), 'maxY', f(maxY), 'drowned', t.drowned, 'water depth', f(t.inWater));
// 3. drive into river (north of bridge) -> should drown
game.tanks.length = 0;
t = game.spawn({ team: 0, x: riverX(-200) + 70, z: -200, yaw: -Math.PI / 2, player: true }); t.input.throttle = 1;
for (let s = 0; s < 40; s++) { game.step(0.5); if (t.drowned) break; }
console.log('river: drowned', t.drowned, 'x', f(t.pos.x), 'riverX', f(riverX(-200)), 'y', f(t.y), 'msgs', game.msgs.slice(-2).join(' / '));
// 4. ford crossing
game.tanks.length = 0;
t = game.spawn({ team: 0, x: riverX(272) + 70, z: 272, yaw: -Math.PI / 2, player: true }); t.input.throttle = 0.7;
let maxDepth = 0; for (let s = 0; s < 60; s++) { game.step(0.5); maxDepth = Math.max(maxDepth, t.inWater); if (t.pos.x < riverX(272) - 60) break; }
console.log('ford: crossed', t.pos.x < riverX(272) - 40, 'maxDepth', f(maxDepth, 2), 'drowned', t.drowned, 'z', f(t.pos.z));
// 5. ram into a building in the city: model buildings are solid and indestructible, the tank stops at the wall
game.tanks.length = 0;
const B = world.mb.list.find(o => o.key.startsWith('house') && Math.abs(o.x) < 200 && Math.abs(o.z) < 200);
console.log('target building', B.key, 'at', f(B.x), f(B.z), 'half', f(B.hx), f(B.hz));
t = game.spawn({ team: 0, x: B.x - B.hx - 30, z: B.z, yaw: Math.PI / 2, player: true }); t.input.throttle = 1;
const n0 = world.mb.list.length;
game.step(12);
console.log('ram: buildings', n0, '->', world.mb.list.filter(o => o.alive).length, 'tank front x', f(t.pos.x + 3.7), 'wall x', f(B.x - B.hx), 'stopped', t.pos.x + 3.7 < B.x - B.hx + 0.8, 'v', f(t.speedKmh()));
