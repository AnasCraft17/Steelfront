// A fallen crewman's post is taken over (slower), later a replacement comes. Run: node tests/t38_relief.mjs
import { setup } from './harness.js';
const { game } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), R = await import('../js/relief.js'); let bad = 0; const ok = (c, m) => { if (!c) { bad++; process.exitCode = 1; console.log('FAIL', m); } };
const put = (id, player = true) => { const V = B.builderModel(B.sanitizeBP(B.newBlueprint(id))), t = new Tank(game, V, { team: 0, x: 400, z: 300, yaw: 0, player, load: { APFSDS: 10, HEAT: 5, HE: 5 } }); t.y = game.world.groundAt(400, 300, 200); t.sync(); game.scene.add(t.root); game.tanks.push(t); return t; }, off = t => { game.tanks.splice(game.tanks.indexOf(t), 1); t.dispose(); };
const run = (t, s) => { for (let i = 0; i < s * 20; i++) R.crewStep(t, 0.05); }, kill = (t, id) => t.damageModule(id, 999, null), near = (a, b) => Math.abs(a - b) < 1e-6;
{ const t = put('sov'), r0 = t.reloadDuration(); ok(R.reliefIn(t) === 0, 'nobody missing');
  kill(t, 'gunner'); ok(!t.canFire() && R.turretFactor(t) === 0, 'no gunner: the gun is silent'); run(t, 5.2); ok(t.sub.gunner && t.swap.gunner === 1 && near(R.turretFactor(t), R.SLOW.turret), 'covered, slower: ' + t.sub.gunner); ok(R.reliefIn(t) > 35, 'countdown ' + R.reliefIn(t));
  run(t, 41); ok(t.modules.gunner.hp === 100 && !t.sub.gunner && R.turretFactor(t) === 1 && R.reliefIn(t) === 0, 'the replacement is there'); ok(near(t.reloadDuration(), r0), 'normal reload'); off(t); }
let n = 0; for (const id of Object.keys(B.PRESETS)) { let t; try { t = put(id); } catch (e) { ok(false, id + e.stack.slice(0, 200)); continue; } n++;
  const crew = t.crewIds(), r0 = t.reloadDuration();
  for (const p of ['driver', 'gunner', 'loader', 'commander']) { if (!crew.includes(p) || t.crewAlive() <= 2) continue; kill(t, p); if (!t.alive) { ok(false, `${id} knocked out by one man (${p})`); break; } run(t, 5.2); const free = crew.some(c => c !== p && t.modules[c].hp > 0);
    ok(R.manned(t, p) || p === 'loader' || p === 'commander' || !free, `${id} ${p} not covered`); ok(!t.sub[p] || t.sub[p] !== p && t.modules[t.sub[p]].hp > 0, `${id} ${p} covered by a dead man`); if (p === 'loader') ok(t.reloadDuration() > r0 * 1.5, id + ' slower reload'); if (p === 'driver') ok(t.canDrive() && R.driveFactor(t) < 1, id + ' driven slower');
    run(t, 41); ok(t.modules[p].hp > 0 && near(t.reloadDuration(), r0) && R.driveFactor(t) === 1, `${id} ${p} replaced`); }
  off(t); }
{ const t = put('sov'), c = t.crewIds(); if (c.length >= 4) { kill(t, 'commander'); run(t, 6); ok(R.coveredBy(t, 'commander'), 'the commander is covered'); const who = R.coveredBy(t, 'commander'); if (t.crewAlive() > 2) { kill(t, who); run(t, 0.1); ok(t.sub.commander !== who, 'the stand-in fell too'); run(t, 5.2); ok(new Set(Object.values(t.sub).filter(Boolean)).size === Object.values(t.sub).filter(Boolean).length, 'one man, one extra post'); } } off(t); }
{ const t = put('sov'); if (t.crewIds().includes('loader')) { t.loaded = null; t.startReload(); const f = t.reloadT / t.reloadDuration(); kill(t, 'loader'); run(t, 0.05); ok(Math.abs(t.reloadT / t.reloadDuration() - f) < 0.02, 'the round half way in keeps its place'); } off(t); }
{ const t = put('sov', false); kill(t, 'commander'); t.fire = { t: 0, fx: {} }; run(t, 60); ok(t.modules.commander.hp <= 0, 'nobody climbs into a burning tank'); t.fire = null; run(t, 46); ok(t.modules.commander.hp > 0, 'then he comes'); off(t); }
{ const t = put('sov'); kill(t, 'driver'); run(t, 6); t.medkits = 1; ok(t.startMed() === 'ok', 'kit'); t.finishMed(); ok(t.modules.driver.hp > 0 && !t.sub.driver && t.swap.driver === 0, 'first aid brings him back'); off(t); }
console.log(n, 'vehicles'); if (!bad) console.log('ok relief');
