// Drivetrain check on the flat firing-range corridor: acceleration, top speed, torque readouts, reverse.
import { setup } from './harness.js';
const E = await setup(); const { game } = E;
const t = game.spawn({ team: 0, x: -180, z: 520, yaw: Math.PI / 2, player: true });
game.step(1); t.input.throttle = 1;
let t32 = null, maxT = 0;
for (let i = 1; i <= 60 * 40; i++) {
  game.step(1 / 60); maxT = Math.max(maxT, t.engTorque);
  if (t32 === null && t.speedKmh() >= 32) t32 = i / 60;
  if ([60, 180, 300, 600, 1200, 2400].includes(i)) console.log(`t=${i / 60}s v=${t.speedKmh().toFixed(1)} km/h gear=${t.gear} rpm=${Math.round(t.rpm * 3000)} engT=${Math.round(t.engTorque)} N·m sprocketT=${Math.round(t.sprocketTorque)} N·m F=${Math.round(t.tractive / 1000)} kN tc=${t.tcRatio.toFixed(2)} x=${t.pos.x.toFixed(0)}`);
}
console.log('0-32 km/h', t32 && t32.toFixed(1), 's; max engine torque', Math.round(maxT), 'N·m; top', t.speedKmh().toFixed(1), 'km/h');
t.input.throttle = 0; t.input.brake = true; game.step(6); t.input.brake = false;
t.input.throttle = -1; game.step(8); console.log('reverse after 8 s', t.speedKmh().toFixed(1), 'km/h gear', t.gear);
t.input.throttle = 0; game.step(4); console.log('idle rpm', Math.round(t.rpm * 3000), 'torque', Math.round(t.engTorque));
