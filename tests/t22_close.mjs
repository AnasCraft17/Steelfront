// Artillery lorries over their sights: the flat-fire solver, the launcher's arc, and recoil by direction. Run: node tests/t22_close.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js'), D = Math.PI / 180, F = game.ballistics;
for (const rk of [true, false]) {
  let bad = 0; for (let R = 40; R <= 400; R += 20) { const s = F.flat(R, -3, 5, -6 * D, rk); if (s.why || s.elev < -6.1 * D || s.elev > 10 * D) bad++; } ok(!bad, 'abeam: flat fire from 40 to 400 m, rockets ' + rk);
  bad = 0; for (let R = 100; R <= 400; R += 20) { const s = F.flat(R, -3, 5, 11 * D, rk); if (s.why || s.elev < 10.9 * D) bad++; } ok(!bad, 'over the cab: 100 to 400 m, never below the limit, rockets ' + rk);
  ok(/samping/.test(F.flat(35, -3, 5, 11 * D, rk).why || ''), 'too close over the cab');
}
const mk = id => { const T = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { team: 0, x: 380, z: 520, yaw: 0, player: true, load: { HE: 48 } }); T.pv = T.rv = 0; return T; };
const K = mk('katyusha'), A = mk('arty'); ok(K.M.travLim > 100 * D && !A.M.travLim, 'both reach abeam');
K.turretYaw = 100 * D; K.artyAim = null; K.aimYaw = K.yaw - 100 * D; K.turretUpdate(1 / 30); ok(K.turretYaw < 100 * D && K.turretRate <= 0, 'a limited mount goes back over the front');
const kick = (T, a) => { T.pv = T.rv = 0; T.turretYaw = a * D; T.gunElev = 0; T.recoilImpulse(); return [Math.abs(T.pv), Math.abs(T.rv)]; }, f = kick(A, 0), s = kick(A, 90);
ok(f[0] > 0.3 && f[1] < 0.05 && s[1] > 0.8 && s[0] < 0.05, `howitzer: ahead pitches ${f[0].toFixed(2)}, abeam rolls ${s[1].toFixed(2)}`);
