// Object 279, four tracks under any tracked vehicle, rams that hold the gun at every elevation. Run: node tests/t35_quad.mjs
import { setup } from './harness.js';
const { game } = await setup(), THREE = await import('three'), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'); let bad = 0, n = 0; const ok = (c, m) => { if (!c) { bad++; process.exitCode = 1; if (bad < 25) console.log('FAIL', m); } };
const check = (bp, tag) => { n++; let V; try { V = B.builderModel(B.sanitizeBP(bp)); } catch (e) { ok(false, tag + ' ' + e.stack.slice(0, 400)); return null; }
  for (const k in V.parts) for (const { geo } of V.parts[k].geos) for (const a of ['position', 'normal']) ok(geo.attributes[a].array.every(Number.isFinite), `${tag} ${k} ${a}`);
  for (const m of V.prof.modules) ok([...m.min, ...m.max].every(isFinite) && m.min.every((v, i) => v < m.max[i]), tag + ' module ' + m.id); return V; };
const put = V => { const t = new Tank(game, V, { team: 0, x: 400, z: 300, yaw: 0, player: true, load: { APFSDS: 10, HEAT: 5, HE: 5 } }); t.y = game.world.groundAt(400, 300, 200); t.sync(); game.scene.add(t.root); game.tanks.push(t); return t; }, off = t => { game.tanks.splice(game.tanks.indexOf(t), 1); game.scene.remove(t.root); };
{ const id = 'o279', V = check(B.newBlueprint(id), id), p = V.prof, s = p.design.stats; console.log(id, 'mass', s.massT.toFixed(1), 'hp/t', s.hpT.toFixed(1), 'width', (p.hw * 2 * 0.92).toFixed(2), 'reload', s.reload);
  ok(s.massT > 57 && s.massT < 63, id + ' mass'); ok(p.trackX2, id + ' four tracks'); ok(p.modules.filter(m => m.crew).length === 4, id + ' crew'); ok(p.lid && p.crewAt.commander, id + ' hatch'); ok(!B.NO_AI.includes(id) && B.OWNED.includes(id), id + ' lists');
  const a = B.sanitizeBP(B.newBlueprint(id)); ok(JSON.stringify(a) === JSON.stringify(B.sanitizeBP(a)), id + ' stable');
  for (const [k, [x, y]] of Object.entries(B.LIMITS)) for (const v of [x, y]) { const bp = B.newBlueprint(id); B.setK(bp, k, v); check(bp, id + ' ' + k + ' ' + v); }
  for (const add of [{ era: 'k1' }, { era: 'k5' }, { slat: true }, { app: 60 }, { spare: true, det: true, mg: true, smoke: true }, { rk: 'm13' }]) { const bp = B.newBlueprint(id); bp.add = add; check(bp, id + JSON.stringify(add)); }
  for (const part of ['hull', 'tur']) { const bp = B.newBlueprint(id); bp[part].free = B.toFree(bp, part); check(bp, id + ' free ' + part); }
  const t = put(V); game.step(3); t.input.throttle = 1; t.shift(1); game.step(5); const v = t.v; t.input.throttle = 0; t.input.brake = true; game.step(3); t.fireMain(); game.step(1); ok(v > 1.5 && !t.loaded, `${id} drives and fires: ${v.toFixed(1)}`);
  t.breakTrack('L'); game.step(1); ok(!t.tracks.L.g && t.tracks.R.g, 'both belts of one side come off together'); off(t); }
// four tracks under the others
{ let q = 0; for (const id of Object.keys(B.PRESETS)) { const two = B.sanitizeBP(B.newBlueprint(id)), b = B.newBlueprint(id); b.run.quad = true; const s = B.sanitizeBP(b); ok(JSON.stringify(s) === JSON.stringify(B.sanitizeBP(s)), id + ' quad stable'); ok(!!s.run.quad === B.quadFits(s), id + ' quad only where it fits'); if (!s.run.quad) continue; q++;
    const V = check(b, id + ' quad'); if (!V || two.run.quad) continue; const A = B.builderModel(two).prof.design.stats; ok(V.prof.trackX2 && V.prof.design.stats.massT > A.massT, id + ' quad heavier'); ok((V.prof.hw - B.builderModel(two).prof.hw) < 0.05, id + ' not wider'); }
  ok(q >= 10, q + ' take four tracks'); }
// the rams: from the lower pin to the cradle's pin at every elevation, no tube pulled out of the next one
{ const at = new THREE.Vector3(), e = new THREE.Vector3(); let m = 0; for (const id of ['arty', 'drum183', 'katyusha', 'bm8', 'bm31', 'koksan', 'malka', 'm107']) { const V = B.builderModel(B.sanitizeBP(B.newBlueprint(id))), t = put(V); ok(t.rams && t.rams.length >= 2, id + ' has rams'); if (t.rams) for (let i = 0; i <= 10; i++) { t.gunElev = (V.prof.elev[0] + (V.prof.elev[1] - V.prof.elev[0]) * i / 10) * (Math.abs(V.prof.elev[1]) > 3 ? Math.PI / 180 : 1); t.sync(); t.root.updateMatrixWorld(true);
      for (const { R, g, t: T } of t.rams) { m++; T[T.length - 1].localToWorld(at.set(0, 0, 0)); t.gun.localToWorld(e.copy(R.e)); ok(at.distanceTo(e) < 0.004, `${id} ${i} the rod's end misses its pin by ${at.distanceTo(e).toFixed(3)}`); for (let j = 0; j < T.length; j++) { const out = T[j].position.y - (j ? T[j - 1].position.y : R.len); ok(out >= -1e-6 && out < R.len * 0.95, `${id} ${i} tube ${j} out ${(out / R.len).toFixed(2)}`); } } } off(t); }
  ok(m > 100, m + ' ram positions'); }
console.log(n, 'designs'); if (!bad) console.log('ok quad');
