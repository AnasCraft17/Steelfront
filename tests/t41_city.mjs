// The second map (Kota mati): ground, bridges, turned buildings, and AI crews finding their way across the river.
// Run: node tests/t41_city.mjs
globalThis.__sfMap = 'kota';
const { setup } = await import('./harness.js'); const { game, world, terrain } = await setup();
const THREE = await import('three'), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), { AI } = await import('../js/ai.js'), M = await import('../js/terrain.js'), K = await import('../js/map_kota.js'), nav = await import('../js/nav.js'), { nearBld } = await import('../js/modelbld.js');
const ok = (c, m) => { if (!c) { process.exitCode = 1; console.log('FAIL', m); } else console.log('ok', m); };
const L = world.mb.list; ok(L.length > 200 && world.lost.length < 10, `${L.length} buildings stand, ${world.lost.length} found no place`);
// nothing on a road or in the river
let bad = 0; for (const o of L) for (let u = -1; u <= 1; u += 0.25) for (const v of [-1, 0, 1]) { const x = o.x + u * o.lx * o.c0 + v * o.lz * o.s0, z = o.z - u * o.lx * o.s0 + v * o.lz * o.c0; if (M.roadDist(x, z, true).d < 0.2 || M.riverDist(x, z) < 26) bad++; } ok(!bad, 'no building on a road or in the river');
ok(M.riverSide(...K.P([300, 300])) === 1 && M.riverSide(...K.P([480, 600])) === 1 && M.riverSide(...K.P([227, 620])) === -1 && M.riverSide(...K.P([60, 440])) === -1, 'the two banks');
for (const c of M.CROSSINGS) { let lo = 9, hi = -9; for (let a = -c.hl - 6; a <= c.hl + 6; a += 1) { const h = world.groundAt(c.x + c.ux * a, c.z + c.uz * a, 4); lo = Math.min(lo, h); hi = Math.max(hi, h); } ok(lo > M.WATER_Y - 0.8, `crossing at ${Math.round(c.x)},${Math.round(c.z)}: ground ${lo.toFixed(1)}..${hi.toFixed(1)} m`); }
// a ray and a tank against a turned building
const o = L.find(o => Math.abs(o.c0 * o.s0) > 0.4); o.boxes = null; const out = new THREE.Vector3(o.s0, 0, o.c0), p0 = new THREE.Vector3(o.x, o.y + 15, o.z).addScaledVector(out, 60), hit = world.mb.ray(o, p0, out.clone().negate(), 100, (await import('../js/world.js')).rayAABB);
ok(hit && Math.abs(hit.t - (60 - o.lz)) < 0.01 && hit.n.dot(out) > 0.999, 'a shell meets the turned wall square on');
o.boxes = [{ x: 0, z: 0, hx: o.lx, hz: o.lz }]; const res = []; world.tankContacts(new THREE.Vector3(o.x, 0, o.z).addScaledVector(out, o.lz + 1), out, 3.5, 1.8, o.y + o.sunk, o.y + o.sunk + 3, 0, 60, res); const c0 = res.find(r => r.obj === o); ok(c0 && c0.nx * out.x + c0.nz * out.z > 0.999, 'and pushes a tank straight out');
for (const q of L) q.boxes = [{ x: 0, z: 0, hx: q.lx, hz: q.lz }];
// every start has a way to its opponent
const S = K.START, pairs = [S.teams, ...S.combat]; for (const [a, b] of pairs) { const w = nav.findWay(world, ...a, ...b); ok(w && w.every(([x, z]) => !L.some(o => nearBld(o, x, z, 2))), `way ${a.map(Math.round)} -> ${b.map(Math.round)}`); }
// AI crews drive it: from bank to bank, over every kind of crossing
game.smokes = null; const put = (team, x, z, yaw) => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint('t72'))), { team, x, z, yaw, load: { APFSDS: 30 } }); t.y = world.groundAt(x, z, 200); t.sync(); t.engineOn = true; game.tanks.push(t); return t; };
const Q = (x, y) => K.P([x, y]), runs = [['big bridge', Q(500, 696), Q(372, 696)], ['small bridge', Q(103, 497), Q(212, 445)], ['west bridge', Q(17, 280), Q(12, 400)], ['ford', Q(282, 480), Q(262, 577)], ['small bridge back', Q(212, 445), Q(103, 497)], ['west bridge back', Q(12, 400), Q(17, 280)], ['old quarter', Q(-300, 775), Q(-92, 610)], ['into the base', Q(640, 780), Q(690, 585)], ['through the town', Q(306, 240), Q(227, 640)]].slice(...(process.argv[2] ? [+process.argv[2], +process.argv[2] + 1] : []));
for (const [name, a, b] of runs) {
  game.tanks.length = 0; const e = put(1, ...a, Math.random() * 6), p = put(0, ...b, 0), ai = new AI(game, e, { skill: 1 }); ai.hasLOS = () => false; ai.lastSeen = p.pos.clone(); ai.passive = false; let t = 0, wet = 0;
  for (; t < 260 && e.pos.distanceTo(p.pos) > 16; t += 1 / 30) { ai.update(1 / 30); e.input.fire = false; e.update(1 / 30); wet = Math.max(wet, e.inWater || 0); }
  ok(e.pos.distanceTo(p.pos) <= 16 && e.alive && wet < 1.2, `${name}: there after ${Math.round(t)} s, ${wet.toFixed(1)} m of water, now at ${Math.round(e.pos.x)},${Math.round(e.pos.z)}`);
}
