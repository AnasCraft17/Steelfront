// Steering set axle by axle (bp.run.st, front to rear). Run: node tests/t25_steering.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js');
// drive for some seconds with the stick to the right: heading change (+ right), sideways way (+ right), radius
const run = (id, st, thr = 1) => {
  const bp = B.newBlueprint(id); bp.run.st = st; const T = new Tank(game, B.builderModel(B.sanitizeBP(bp)), { team: 0, x: 380, z: 520, yaw: 0 }); T.y = game.world.groundAt(380, 520, 200); T.sync(); game.scene.add(T.root); game.tanks.push(T);
  let turn = 0, y = T.yaw, way = 0, side = 0; T.input.throttle = thr; T.input.steer = 0.7;
  for (let i = 0; i < 240; i++) { const x0 = T.pos.x, z0 = T.pos.z, r = T.right.clone(), f = T.forward.clone(); game.step(1 / 60); let d = y - T.yaw; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; turn += d; y = T.yaw; const dx = T.pos.x - x0, dz = T.pos.z - z0; side += dx * r.x + dz * r.z; way += Math.abs(dx * f.x + dz * f.z); }
  game.tanks.splice(game.tanks.indexOf(T), 1); return { deg: turn * 57.3, k: turn / way, side: side / way, v: T.v, ang: T.steerAng, warn: T.M.design.stats.warn.join(), T };
};
const show = q => `${q.deg.toFixed(0)} deg, 1/${(1 / q.k).toFixed(1)} m, sideways ${q.side.toFixed(2)}`;
for (const [id, n] of [['wheel8', 4], ['arty', 3], ['katyusha', 3]]) {
  const f = g => Array.from({ length: n }, (_, i) => g(i)), auto = run(id, null), same = run(id, B.autoSteer(B.sanitizeBP(B.newBlueprint(id)))), both = run(id, f(i => i === 0 ? 1 : i === n - 1 ? -1 : 0)), one = run(id, f(i => i ? 0 : 1)), rear = run(id, f(i => i === n - 1 ? -1 : 0)), crab = run(id, f(() => 1)), rev = run(id, f(i => i ? 0 : -1)), none = run(id, f(() => 0)), back = run(id, f(i => i === 0 ? 1 : i === n - 1 ? -1 : 0), -1);
  ok(Math.abs(same.k / auto.k - 1) < 0.1, `${id} automatic ${show(auto)}; the same set by hand ${show(same)}`);
  ok(both.k > one.k * 1.4, `${id} front + reversed rear ${show(both)}; front only ${show(one)}`); ok(rear.k > 0.01, `${id} rear only ${show(rear)}`);
  ok(Math.abs(crab.deg) < 8 && crab.side > 0.12 && /menyamping/.test(crab.warn), `${id} crab ${show(crab)}`); ok(rev.k < -0.01 && /terbalik/.test(rev.warn), `${id} reversed front ${show(rev)}`);
  ok(Math.abs(none.deg) < 3 && Math.abs(none.side) < 0.05 && /lurus/.test(none.warn), `${id} fixed ${show(none)}`); ok(back.k < -0.01, `${id} in reverse ${show(back)}`);
}
{ const a = run('half', null), b = run('half', [-1]), c = run('half', [0]), T = run('wheel8', [1, 0, 0, -1]).T; ok(a.k > 0.01 && b.k < -0.01 && Math.abs(c.deg) < 3, `half-track ${show(a)}; reversed ${show(b)}; fixed ${show(c)}`);
  const st = T.M.stations.map(q => q.steer); ok(JSON.stringify(st) === '[-1,0,0,1]', 'wheels ' + st); T.steerAng = 0.4; T.sync(); const w = s => T.wheels.find(q => q.s === s).pivot.rotation.y; ok(w(3) < -0.3 && w(0) > 0.3 && !w(1), 'front and rear wheels stand opposite');
  const q = B.newBlueprint('mbt'); q.run.st = [1, 1]; ok(B.sanitizeBP(q).run.st === null, 'tracks: no axle steering'); }
