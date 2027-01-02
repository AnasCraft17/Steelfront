// The gunners standing on a pick-up's bed while their weapon goes all round: they stand on something (floor, wheel tub, box, rim), never outside the bed or in the cab, a foot
// that stands does not slide, and the leg on something high bends. And the liveries, the rust and what comes of wrong settings. Run: node tests/t100_pickup_bed.mjs
import { readFileSync } from 'fs'; import { setup } from './harness.js';
const { game, THREE } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), CR = await import('../js/crew.js'), L = await import('../js/livery.js'), { PICKUPS } = await import('../js/pack-pick.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', m); };
const f = readFileSync(new URL('../assets/models/crew.glb', import.meta.url)); CR.setRig(JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()).scenes[0].extras, { near: new THREE.BufferGeometry(), far: new THREE.BufferGeometry() });
game.world.groundAt = () => 0; game.world.T.surfaceAt = () => 1; let now = 1000; performance.now = () => now;
for (const id of ['tekdshk', 'tekub32']) {
  const M = B.builderModel(B.sanitizeBP(B.newBlueprint(id))), F = M.footing || M.prof.footing, t = new Tank(game, M, { yaw: 0, team: 0, x: 0, z: 0, player: true }); t.y = 0; t.sync(); const c = t.crewV.list.find(q => q.q.id === 'gunner'); ok(!!F && !!c, `${id}: a bed to stand on`); const on = {}; let slide = 0, out = 0, steps = 0, high = 0, apart = 9, wall = -99, last = null;
  for (let a = 0; a <= 720; a += 1.2) { now += 33; t.turretYaw = a * Math.PI / 180; t.gunElev = Math.max(0.05, t.depressionAt(t.turretYaw)); t.sync(); t.crewV.update(); if (!c.ft || !c.bed) continue; const S = c.ft.L.map(q => ({ x: q.x, z: q.z, y: c.bed.at.y + (q.y || 0), u: q.u, on: q.on }));
    S.forEach((q, i) => { if (q.u < 1) { if (last && last[i].u >= 1) steps++; return; } on[q.on] = 1; high = Math.max(high, q.y - F.y); if (last && last[i].u >= 1) slide = Math.max(slide, Math.hypot(q.x - last[i].x, q.z - last[i].z)); if (Math.abs(q.x) > F.x + 0.12 || q.z < F.z0 - 0.2 || q.z > F.z1 + 0.02) out++; if (q.y < F.y - 0.02) out++; });
    if (S.every(q => q.u >= 1)) apart = Math.min(apart, Math.hypot(S[0].x - S[1].x, S[0].z - S[1].z)); wall = Math.max(wall, c.bed.at.z); last = S; }
  ok(slide < 0.002, `${id}: standing feet do not slide (${slide.toFixed(4)} m)`); ok(!out, `${id}: always on the bed (${out} times not)`); ok(steps > 12, `${id}: ${steps} steps in two turns`); ok(high > 0.2, `${id}: a foot goes up ${high.toFixed(2)} m (${Object.keys(on)})`); ok(apart > 0.13, `${id}: feet apart ${apart.toFixed(2)} m`); ok(wall < F.back[0][1] - 0.08, `${id}: clear of the cab (${(F.back[0][1] - wall).toFixed(2)} m)`);
  ok(id === 'tekub32' ? on.rim : on['0'] && on['1'], `${id}: on the ${id === 'tekub32' ? 'rim' : 'wheel tubs'}`);
}
for (const id of Object.keys(PICKUPS)) { const M = B.builderModel(B.sanitizeBP(B.newBlueprint(id))), d = L.liveryOf(id); ok(d[0] === 'none' && d[2] > 0 && !L.liveryGeo(M), `${id}: plain and rusty as it comes`);
  for (const [k] of L.LIVERIES) { if (k === 'none') continue; const g = L.liveryGeo(M, { liv: { [id]: [k, 'red', 2] } }); g.computeBoundingBox(); const b = g.boundingBox, n = g.attributes.position.count, P = g.attributes.position.array; if (!(n > 60 && P.every(Number.isFinite) && b.max.x < 1.25 && b.max.x > 0.7 && b.min.y > 0.3)) ok(false, `${id} ${k}: ${n} ${JSON.stringify(b)}`); } }
ok(L.liveryOf('tekub32', { liv: { tekub32: ['<x>', 5, 99] } }).join() === L.liveryOf('tekub32').join() && L.liveryOf('tekub32', { liv: { tekub32: 'x' } }).length === 3, 'wrong settings of another player change nothing');
console.log(bad ? 'FAILED ' + bad : 'ok bed and liveries'); process.exit(bad ? 1 : 0);
