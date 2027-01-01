// How wheeled vehicles handle, and how far their roof guns dip. Run: node tests/t65_handling.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js'), W = game.world, D = 57.3;
let surf = 1; W.groundAt = () => 60; W.tankContacts = () => []; W.T.surfaceAt = () => surf; // a flat, empty road
const make = id => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { team: 0, x: 300, z: 100, yaw: 0 }); t.y = 60; t.sync(); game.scene.add(t.root); game.tanks.push(t); return t; };
const go = (t, s, thr, steer, brake, each) => { Object.assign(t.input, { throttle: thr, steer, brake: !!brake }); for (let i = 0; i < s * 60; i++) { game.step(1 / 60); each && each(t); } };
const roll = (id, on) => { surf = on; const t = make(id); go(t, 12, 1, 0); return t; }, done = t => game.tanks.splice(game.tanks.indexOf(t), 1);
for (const id of ['anoa', 'g6']) {
  const t = roll(id, 1), v0 = t.v; let jump = 0, a0 = t.steerAng; go(t, 3, 1, 1, false, q => { jump = Math.max(jump, Math.abs(q.steerAng - a0)); a0 = q.steerAng; });
  const lat = Math.abs(t.yawRate * t.v); ok(jump * D < 3, `${id}: the wheels turn, they do not jump (${(jump * D).toFixed(2)} deg a frame)`);
  ok(lat > 4 && lat < 7.3, `${id}: ${(v0 * 3.6).toFixed(0)} km/h, full lock: ${lat.toFixed(1)} m/s2 sideways`); { const v = t.v, q = roll(id, 1); go(q, 3, 1, 0); ok(v < q.v - 0.8, `${id}: the bend costs speed: ${(v * 3.6).toFixed(0)} km/h, straight on ${(q.v * 3.6).toFixed(0)}`); done(q); }
  ok(Math.abs(t.roll) * D > 0.8 && Math.abs(t.roll) * D < 9, `${id}: leans ${(Math.abs(t.roll) * D).toFixed(1)} deg out of the bend`);
  go(t, 1.5, 1, 0); ok(Math.abs(t.steerAng) < 0.005 && Math.abs(t.yawRate) < 0.03, `${id}: straight again after letting go`); done(t);
  const hard = b => { const q = roll(id, 1); go(q, 1, b ? 0 : 0.6, 1, b); const r = Math.abs(q.yawRate * q.v); done(q); return r; }, free = hard(false), br = hard(true); ok(br < free, `${id}: braking hard leaves less grip for the bend (${br.toFixed(1)} against ${free.toFixed(1)} m/s2)`);
  const k = on => { const q = roll(id, on); go(q, 2, 1, 1); const r = Math.abs(q.yawRate * q.v); done(q); return r; }, road = k(1), mud = k(3); ok(mud < road * 0.65, `${id}: mud holds ${mud.toFixed(1)}, a road ${road.toFixed(1)} m/s2`);
}
{ surf = 1; const t = make('anoa'); go(t, 1.2, 0.5, 0); go(t, 2, 0.12, 1); const r = Math.abs(t.v / t.yawRate); ok(r < 9, `anoa turns tightly at walking pace: ${r.toFixed(1)} m`); done(t); }
for (const [id, want] of [['anoa', -20], ['kalajengking', -18]]) { const t = make(id); for (const a of [0, 0.8, 1.57]) ok(t.depressionAt(a) * D < want, `${id}: gun dips to ${(t.depressionAt(a) * D).toFixed(0)} deg at ${(a * D).toFixed(0)}`); done(t); }
process.exit();
