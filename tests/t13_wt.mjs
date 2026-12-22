// War Thunder-like handling and ballistics: coasting, drift in fast turns, ramming by mass, striking-speed
// penetration, ricochet band.
import { setup } from './harness.js';
const E = await setup(); const { game } = E;
const { AMMO, ricochets } = await import('../js/tank.js');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const P = game.spawn({ team: 0, x: -180, z: 520, yaw: Math.PI / 2, player: true });
game.step(2);
P.input.throttle = 1; for (let i = 0; i < 40 && P.v < 12; i++) game.step(0.5);
const v0 = P.v; ok(v0 > 11, 'accelerates to ' + (v0 * 3.6).toFixed(0) + ' km/h');
P.input.throttle = 0; game.step(2);
const dec = (v0 - P.v) / 2; ok(dec > 0.4 && dec < 2.2, 'coasts, engine braking ' + dec.toFixed(2) + ' m/s²');
P.input.throttle = 1; game.step(4); P.input.steer = 1; let maxVs = 0, maxDrift = 0;
for (let i = 0; i < 40; i++) { game.step(0.1); maxVs = Math.max(maxVs, Math.abs(P.vs)); maxDrift = Math.max(maxDrift, P.drift || 0); }
console.log('  turn at', (P.v * 3.6).toFixed(0), 'km/h  yaw', (P.yawRate * 57.3).toFixed(1), '°/s  side slide', maxVs.toFixed(2), 'm/s  drift', maxDrift.toFixed(2));
P.input.steer = 0; P.input.throttle = 0; P.input.brake = true; game.step(5); P.input.brake = false;
// pen vs range
const pv = d => AMMO.APFSDS.pen(d).toFixed(0);
console.log('  APFSDS pen 0/1000/2000/3000 m:', pv(0), pv(1000), pv(2000), pv(3000), ' HEAT', AMMO.HEAT.pen(2000));
ok(+pv(2000) < +pv(0) && +pv(2000) > 600, 'APFSDS loses pen with range');
let n = 0; for (let i = 0; i < 1000; i++) n += ricochets(AMMO.APFSDS, 78.5, 100) ? 1 : 0;
ok(n > 300 && n < 700 && !ricochets(AMMO.APFSDS, 70, 100) && ricochets(AMMO.APFSDS, 84, 100), 'APFSDS ricochet band 75-82° (' + n / 10 + '% at 78.5°)');
// ramming: a moving tank hits a stationary one head-on
const A = game.spawn({ team: 1, x: -150, z: 560, yaw: Math.PI / 2 }), B = game.spawn({ team: 1, x: -132, z: 560, yaw: Math.PI / 2 });
game.step(1); A.input.throttle = 1; for (let i = 0; i < 60 && A.pos.distanceTo(B.pos) > 7.2; i++) game.step(0.1);
const va = A.v; const zB = B.pos.x; game.step(0.3);
console.log('  ram at', (va * 3.6).toFixed(0), 'km/h: A', (A.v * 3.6).toFixed(1), 'km/h, B', (B.v * 3.6).toFixed(1), 'km/h, B moved', (B.pos.x - zB).toFixed(2), 'm');
ok(B.v > 0.5 && B.pos.x - zB > 0.3 && A.pos.distanceTo(B.pos) > 6, 'ramming shoves the other tank, no overlap');
