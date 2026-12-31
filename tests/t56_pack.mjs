// Vehicles traced from blueprints (js/pack*.js): each builds, keeps its values, weighs about what it weighed, has its crew and stands in its class,
// survives every limit of the workshop, drives and fires. Run: node tests/t56_pack.mjs [id]
// (all at once: every fifth limit on each vehicle, all of them between the vehicles; with an id: every limit on that one)
// (without a turret: t60_recovery.mjs, t61_wheeled.mjs)
import { setup } from './harness.js';
const { game } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), P = await import('../js/pack.js'), { classOf } = await import('../js/classes.js');
let bad = 0, n = 0; const ok = (c, m) => { if (!c) { bad++; console.log('BAD', m); } };
const REAL = { m4a1: 30.3, m4sh: 30.3, m4a2: 31.8, m4a3105: 31.5, m4a176: 32, m4a276: 33.3, m4a3e2: 38.1, m4a3e276: 38.5, m4a3e8: 33.7, calliope: 32, t44: 32, t54: 36, semovente90: 17, grant: 27.2, tiger1: 57, hetzer: 16, sturmtiger: 65, jagdtiger: 72, brummbar: 28, maus: 188, stug3g: 24, pz3n: 23, pz4j: 25, sturer: 35, lefh39h: 12.5, puma: 11.7, churchill: 40, cromwell: 28, m6: 57, m36: 28.6, is3: 46, su100: 31.6, g6: 46.5, ebr90: 15, aml60: 5.5, sanca: 20, tiger2p: 69, grille17: 58, sdkfz222: 4.8, sdkfz221: 4, humber: 7.1, staghound: 13.9, t3485: 32.2, t3440: 26.5, pz4h: 25, pz4h333: 25, pz4h722: 25, pz4h712: 25 }, NEW = ['g6', 'sanca'], all = Object.keys(P.PACK).filter(k => !P.PACK[k].nt), [part, parts] = (process.argv[2] || '').split('/').map(Number), ids = parts ? all.filter((_, i) => i % parts === part - 1) : process.argv[2] ? [process.argv[2]] : all; // (one id, or 1/3 2/3 3/3: a third each)
ok(Object.keys(P.PACK).every(id => REAL[id] || P.PACK[id].nt), 'a weight for every vehicle');
// the weight factor of the running gear (mk) must leave the shape alone (it once squashed the gun shields of every light vehicle)
if (/^(1\/.*)?$/.test(process.argv[2] || '')) for (const id of ['aml60', 'grille17', 'sdkfz222', 'g6']) { const box = () => { const g = B.builderModel(B.sanitizeBP(B.newBlueprint(id))).parts.mantlet.geos[0].geo; g.computeBoundingBox(); return [...g.boundingBox.min.toArray(), ...g.boundingBox.max.toArray()].map(v => v.toFixed(4)).join(); }, p = P.PACK[id], a = box(), mk = p.mk; p.mk = 1; const b = box(); p.mk = mk; ok(mk && a === b, id + ' gun shield changes with the weight factor'); }
const check = (bp, tag) => { n++; let V; try { V = B.builderModel(B.sanitizeBP(bp)); } catch (e) { ok(false, tag + ' ' + e.stack.slice(0, 400)); return null; }
  for (const k in V.parts) for (const { geo } of V.parts[k].geos) for (const a of ['position', 'normal']) ok(geo.attributes[a].array.every(Number.isFinite), `${tag} ${k} ${a}`);
  for (const m of V.prof.modules) ok([...m.min, ...m.max].every(isFinite) && m.min.every((v, i) => v < m.max[i]), tag + ' module ' + m.id); return V; };
for (const id of ids) {
  const V = check(B.newBlueprint(id), id); if (!V) continue; const p = V.prof, s = p.design.stats, a = B.sanitizeBP(B.newBlueprint(id)), r = s.massT / REAL[id];
  ok(r > 0.75 && r < 1.3, `${id} mass ${s.massT.toFixed(1)} t, really ${REAL[id]} t`); ok(classOf(id) === (NEW.includes(id) ? 'modern' : 'old'), id + ' class'); ok(p.modules.filter(m => m.crew).length >= 3, id + ' crew'); ok(p.crewAt && (p.crewAt.commander || id === 'calliope' || P.PACK[id].tur?.shelf), id + ' commander');
  ok(JSON.stringify(a) === JSON.stringify(B.sanitizeBP(a)), id + ' stable'); ok(a.tur.type === id && a.hull.cab === id, id + ' own hull and turret'); ok(p.plates.length > 3 && p.plates.some(q => q.part === (P.PACK[id].tur.cas ? 'hull' : 'turret')), id + ' plates');
  let tris = 0; for (const k in V.parts) for (const { geo } of V.parts[k].geos) tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3; ok(tris < 160000, id + ' triangles ' + tris);
  for (const [i, [k, [x, y]]] of Object.entries(B.LIMITS).entries()) if (process.argv[2] && !parts || (i + ids.indexOf(id)) % 5 === 0) for (const v of [x, y]) { const bp = B.newBlueprint(id); B.setK(bp, k, v); check(bp, id + ' ' + k + ' ' + v); }
  for (const add of [{ era: 'k1' }, { slat: true }, { app: 60 }, { spare: true, det: true, mg: true, smoke: true }, { noGun: true }]) { const bp = B.newBlueprint(id); bp.add = add; check(bp, id + ' ' + JSON.stringify(add)); }
  for (const g of ['m8', 'kwk40', 'm256']) { const bp = B.newBlueprint(id); if (bp.gun.id === g) continue; bp.gun.id = g; check(bp, id + ' gun ' + g); }
  const t = new Tank(game, V, { team: 0, x: 400, z: 300, yaw: 0, player: true, load: { APFSDS: 10, HEAT: 5, HE: 5 } }); t.y = game.world.groundAt(400, 300, 200); t.sync(); game.scene.add(t.root); game.tanks.push(t); game.player = t; game.step(1);
  t.input.throttle = 1; t.shift(1); game.step(6); const v = t.v; t.input.throttle = 0; t.input.brake = true; game.step(3); const a0 = t.mgAmmo; t.fireMain(); t.input.mg = !!t.M.rap; game.step(1); t.input.mg = false; ok(v > 1.2 && t.alive && (t.M.rap ? t.mgAmmo < a0 : !t.loaded), `${id} drives and fires: v ${v.toFixed(1)} loaded ${t.loaded}`);
  game.tanks.splice(game.tanks.indexOf(t), 1); game.scene.remove(t.root); if (t.dispose) t.dispose();
}
console.log(n, 'designs'); if (!bad) console.log('ok pack'); process.exit(bad ? 1 : 0);
