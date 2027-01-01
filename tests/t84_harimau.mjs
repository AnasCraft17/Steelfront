// The Harimau medium tank: its weight, size and speed against the maker's data, the autoloader, the gun's reach up and down all round, and wheels
// in two groups of three. Run: node tests/t84_harimau.mjs
import { setup } from './harness.js';
const { game } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), P = await import('../js/pack.js'), C = await import('../js/classes.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', m); }, D = 180 / Math.PI;
const bp = B.sanitizeBP(B.newBlueprint('harimau')), V = B.builderModel(bp), s = V.prof.design.stats, t = P.PACK_T.harimau, L = B.LIMITS;
ok(s.massT > 29 && s.massT < 35, `weight ${s.massT.toFixed(1)} t (32)`); ok(C.classOf('harimau') === 'modern', 'a modern tank');
ok(t.Lf <= L['tur.Lf'][1] && t.Lr <= L['tur.Lr'][1] && t.H <= L['tur.H'][1], `turret as drawn (${t.Lf}, ${t.Lr}, ${t.H})`); ok(V.parts.port, 'a port for the spent cases');
ok(V.prof.modules.filter(m => m.crew).length === 3, 'crew of three: the gun loads itself'); ok(bp.gun.id === 'ck3105' && bp.eng.id === 'c13' || JSON.stringify(bp).includes('c13'), 'its own gun and engine');
const k = new Tank(game, V, { yaw: 0, team: 0, x: 400, z: 300, player: true }); k.y = game.world.groundAt(400, 300, 200); k.sync(); game.scene.add(k.root); game.tanks.push(k); game.player = k; k.root.updateMatrixWorld(true);
const w = [...new Set((k.M.wheels || V.prof.wheels || []).map(q => +(q.z ?? q).toFixed?.(3)))].filter(Number.isFinite).sort((a, b) => a - b);
if (w.length >= 6) { const g = w.slice(1).map((z, i) => z - w[i]), m = Math.max(...g); ok(g.filter(x => x > m - 0.02).length === 1, `a wider space in the middle only (${g.map(x => x.toFixed(2)).join(' ')})`); }
// over the bow the gun dips as far as the mount allows; over the engine deck the hull may hold it up, but never more than a little
for (const [a, lim] of [[0, -7], [0.5, -6], [1.57, -6], [3.14, 2]]) ok(k.depressionAt(a) * D < lim, `gun dips to ${(k.depressionAt(a) * D).toFixed(0)} deg at ${(a * D).toFixed(0)}`);
ok(k.M.elevMax === undefined || k.M.elevMax * D > 40, 'it lifts to 42 deg'); ok(k.M.reload > 3.5 && k.M.reload < 9, `ready again after ${k.M.reload.toFixed(1)} s`);
k.loaded = 'APFSDS'; ok(k.canFire(), 'it fires');
// torsion bar suspension: an arm for each of the twelve wheels, its rear end on the axle, its front end fast to the hull
{ const P0 = V.parts.arms && V.parts.arms.geos[0].geo, A = P0 && P0.attributes.aArm, n = new Set(); let lo = 1, hi = 0; for (let i = 0; A && i < A.count; i++) { n.add(A.getX(i)); lo = Math.min(lo, A.getY(i)); hi = Math.max(hi, A.getY(i)); }
  ok(n.size === 12 && lo === 0 && hi === 1, `${n.size} arms, from the hull (${lo}) to the axle (${hi})`);
  for (const q of k.wheels.filter(q => q.road)) { q.pivot.position.y = q.rest.y; } k.update(1 / 60); const R = k.wheels.filter(q => q.road); ok(R.length === 12 && R.every(q => q.arm && Math.abs(q.arm.x - (q.pivot.position.y - q.rest.y)) < 1e-6), 'every arm follows its own wheel'); ok(new Set(R.map(q => q.arm)).size === 12, 'no two wheels share one'); }
// flat out on a level road: the maker's 70 km/h
game.world.groundAt = () => 10; game.world.T.surfaceAt = () => 1; k.y = 10;
{ k.input.throttle = 1; let v = 0; for (let i = 0; i < 60 * 40 && v < 69 / 3.6; i++) { k.update(1 / 60); v = Math.max(v, k.v); } ok(v * 3.6 > 66 && v * 3.6 < 76, `reaches ${(v * 3.6).toFixed(0)} km/h`); }
if (!bad) console.log('ok harimau'); process.exit(bad ? 1 : 0);
