import { setup } from './harness.js';
const E = await setup(); const { game, world } = E; const f = (v, n = 1) => v.toFixed(n);
let t = game.spawn({ team: 0, x: 30, z: 0, yaw: Math.PI / 2, player: true }); t.input.throttle = 1;
for (let s = 1; s <= 14; s++) { game.step(1); if ([1, 2, 4, 7, 10, 14].includes(s)) console.log(`t=${s}s v=${f(t.speedKmh())} gear=${t.gear} rpm=${f(t.rpm, 2)} x=${f(t.pos.x)} y=${f(t.y)} pitch=${f(t.pitch * 57.3, 2)} roll=${f(t.roll * 57.3, 2)}`); }
t.input.throttle = 0; t.input.brake = true; let d0 = t.pos.x, tt = 0; while (Math.abs(t.v) > 0.1 && tt < 20) { game.step(0.1); tt += 0.1; } console.log('brake from speed: time', f(tt), 'dist', f(t.pos.x - d0)); t.input.brake = false;
game.tanks.length = 0; t = game.spawn({ team: 0, x: 100, z: 20, yaw: 0, player: true });
t.input.steer = 1; game.step(1); const y0 = t.yaw; game.step(4); console.log('pivot deg/s', f((y0 - t.yaw) * 57.3 / 4), 'drift', f(Math.hypot(t.pos.x - 100, t.pos.z - 20), 2));
t.input.steer = 0; game.step(2);
game.tanks.length = 0; t = game.spawn({ team: 0, x: 60, z: -12, yaw: Math.PI / 2, player: true }); t.input.throttle = 1; game.step(5); const v1 = t.speedKmh(); const y1 = t.yaw; t.input.steer = 0.6; game.step(3);
console.log('turn at', f(v1), 'km/h -> deg/s', f((y1 - t.yaw) * 57.3 / 3), 'speed after', f(t.speedKmh()), 'roll', f(t.roll * 57.3, 2));
// gun stabilisation: aim fixed world point while driving bumpy
game.tanks.length = 0; t = game.spawn({ team: 0, x: 420, z: 150, yaw: 0, player: true }); t.aimYaw = 1.0; t.aimPitch = 0.02; t.input.throttle = 1; t.input.steer = 0.3; game.step(6);
const gd = t.gunDirWorld(); console.log('stab: gun world yaw', f(Math.atan2(gd.x, gd.z), 3), 'pitch', f(Math.asin(gd.y), 3), 'target 1.000 0.020', 'hull yaw', f(t.yaw, 2));
