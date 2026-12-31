// The Katyusha family: every rocket on its launcher, its fire solution, salvo and strength. Run: node tests/t23_rockets.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), B = await import('../js/builder.js'), { GUNS } = await import('../js/design.js'), { Tank, BOOM, BOOMS, bigShell } = await import('../js/tank.js');
const base = { m13: 'katyusha', m13uk: 'katyusha', m20: 'katyusha', m8: 'bm8', m31: 'bm31' }, ids = Object.keys(GUNS).filter(k => GUNS[k].rocket && k !== 'm8us'); // (the Calliope's is no lorry's: t24_tankrockets.mjs)
ok(ids.sort().join() === Object.keys(base).sort().join(), 'five kinds of rocket');
for (const id of ids) {
  const bp = B.newBlueprint(base[id]); bp.gun.id = id; const g = GUNS[id], M = B.builderModel(B.sanitizeBP(bp)), pos = M.parts.rocket.pos, D = 2 * g.rk.geo[1];
  let near = 9; for (let i = 0; i < pos.length; i++) for (let j = 0; j < i; j++) near = Math.min(near, pos[i].distanceTo(pos[j])); const T0 = new Tank(game, M, { team: 0 }), s = pos[0].distanceTo(pos[1]) / near >= 1;
  ok(B.isLorry(bp) && pos.length === g.rocket && s && near > D, `${id}: ${g.rocket} rockets, ${near.toFixed(2)} apart (${D.toFixed(2)} thick), ${(T0.M.massKg / 1000).toFixed(1)} t`);
  let far = 0, hole = 0; for (let R = 175; R <= 2400; R += 25) { const q = game.ballistics.indirect(R, 0, 4, g.rk); if (!q.why) { if (far && R - far > 25) hole++; far = R; if (q.v > g.rk.vmax) hole++; } } ok(far >= 1000 && !hole, `${id}: reaches ${far} m without gaps`);
  const T = new Tank(game, M, { team: 0, x: 380, z: 520, yaw: 0, player: true, load: { HE: 48 } }); T.y = game.world.groundAt(380, 520, 200); T.sync(); game.isOwnView = () => true;
  T.artyWait = () => null; T.artyAim = { v: 105, elev: 0.4, tof: 8, at: T.pos.clone() }; let n = 0; const sp = game.ballistics.spawn; game.ballistics.spawn = (...a) => { n++; return null; }; T.fireMain(); let t = 0; for (; t < 60 && T.ripple; t += 1 / 60) T.ripUpdate(1 / 60); game.ballistics.spawn = sp;
  ok(n === g.rocket && T.rails === 0 && Math.abs(t - g.rk.ripple * (n - 1)) < 1, `${id}: salvo of ${n} in ${t.toFixed(1)} s`); ok(BOOMS.includes(bigShell(T)) && bigShell(T) === BOOM[g.rk.boom], id + ': its own warhead');
}
ok(BOOM.m8.crew < BOOM.m13.crew && BOOM.m13.crew < BOOM.m20.crew && BOOM.m20.crew < BOOM.m31.crew, 'bigger rockets hit harder');
