// The Panzer VII Löwe: weight, turret in the middle of the hull (its deck rises behind the ring), round turret under its sections, outer wheels in the
// second place, the long gun's reach all round. Run: node tests/t85_loewe.mjs
import { setup } from './harness.js';
const { game } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), P = await import('../js/pack.js'), C = await import('../js/classes.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', m); }, D = 180 / Math.PI;
const bp = B.sanitizeBP(B.newBlueprint('loewe')), V = B.builderModel(bp), s = V.prof.design.stats, t = P.PACK_T.loewe, L = B.LIMITS;
ok(s.massT > 72 && s.massT < 95, `weight ${s.massT.toFixed(1)} t (76 to 90 on paper)`); ok(C.classOf('loewe') === 'old', 'a tank of its time');
ok(t.Lf <= L['tur.Lf'][1] && t.Lr <= L['tur.Lr'][1] && t.H <= L['tur.H'][1], `turret as drawn (${t.Lf}, ${t.Lr}, ${t.H})`); ok(V.parts.port, 'a port for the spent cases');
const z = V.prof.turretPivot.z / B.UNIT; ok(Math.abs(z - P.PACK.loewe.tz) < 0.05, `the turret stands where it is drawn (${z.toFixed(2)} m, ${P.PACK.loewe.tz.toFixed(2)})`);
{ const P0 = V.parts.arms && V.parts.arms.geos[0].geo, A = P0 && P0.attributes.aArm, n = new Set(); let lo = 1, hi = 0; for (let i = 0; A && i < A.count; i++) { n.add(A.getX(i)); lo = Math.min(lo, A.getY(i)); hi = Math.max(hi, A.getY(i)); }
  ok(n.size === 18 && lo === 0 && hi === 1 && Math.max(...n) < 20, `${n.size} suspension arms, from the hull (${lo}) to the axle (${hi})`); }
const k = new Tank(game, V, { yaw: 0, team: 0, x: 400, z: 300, player: true }); k.y = game.world.groundAt(400, 300, 200); k.sync(); game.scene.add(k.root); game.tanks.push(k); game.player = k; k.root.updateMatrixWorld(true);
for (const [a, lim] of [[0, -5], [0.5, -4], [1.57, -5], [3.14, 2]]) ok(k.depressionAt(a) * D < lim, `gun dips to ${(k.depressionAt(a) * D).toFixed(0)} deg at ${(a * D).toFixed(0)}`);
ok(k.M.reload > 9 && k.M.reload < 16, `ready again after ${k.M.reload.toFixed(1)} s`); k.loaded = 'APFSDS'; ok(k.canFire(), 'it fires');
game.world.groundAt = () => 10; game.world.T.surfaceAt = () => 1; k.y = 10;
{ k.input.throttle = 1; let v = 0; for (let i = 0; i < 60 * 40; i++) { k.update(1 / 60); v = Math.max(v, k.v); } ok(v * 3.6 > 26 && v * 3.6 < 36, `reaches ${(v * 3.6).toFixed(0)} km/h`); }
if (!bad) console.log('ok loewe'); process.exit(bad ? 1 : 0);
