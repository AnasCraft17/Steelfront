// What keeps the game light (js/diet.js, js/device.js): equal arrays kept once without changing a corner, models let go, the AI's types in one
// battle, phones told apart, and nothing about the picture's quality decided by the phone. Run: node tests/t70_diet.mjs
import { readFileSync } from 'fs';
import { setup } from './harness.js';
const { THREE } = await setup(), B = await import('../js/builder.js'), D = await import('../js/diet.js'), V = await import('../js/device.js'), W = await import('../js/world.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('BAD', m); } };
const geo = a => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(a), 3)); return g; }, run = k => Array.from({ length: 300 }, (_, i) => i * 0.5 + k);
{ const a = geo(run(0)), b = geo(run(0)), c = geo(run(1)), d = geo(run(0).map((v, i) => i === 299 ? 9 : v)), n = D.share({ x: { geos: [{ geo: a }, { geo: b }] }, y: { geos: [{ geo: c }, { geo: d }] } }), P = g => g.attributes.position.array;
  ok(P(a) === P(b) && n === 1200, 'equal ones shared ' + n); ok(P(c) !== P(a) && P(c)[0] === 1 && P(d) !== P(a) && P(d)[299] === 9, 'different ones kept'); }
{ const M = B.builderModel(B.sanitizeBP(B.newBlueprint('tiger1'))), all = new Set(); let sum = 0, one = 0; for (const k in M.parts) for (const { geo } of M.parts[k].geos) for (const n in geo.attributes) { const A = geo.attributes[n].array; if (!A) continue; sum += A.byteLength; if (!all.has(A)) { all.add(A); one += A.byteLength; } }
  ok(one < sum * 0.9, `a Tiger holds ${(one / 1e6).toFixed(1)} of ${(sum / 1e6).toFixed(1)} MB`); B.forgetModel(M); ok(B.builderModel(B.sanitizeBP(B.newBlueprint('tiger1'))) !== M, 'forgotten'); }
{ const ids = Array.from({ length: 30 }, (_, i) => 'v' + i), r = D.roster(ids, 12), seen = new Set(); ok(r.length === 12 && new Set(r).size === 12 && r.every(k => ids.includes(k)), 'a dozen different types'); ok(D.roster(ids.slice(0, 5), 12).length === 5, 'few types: all of them');
  for (let i = 0; i < 60; i++) for (const k of D.roster(ids, 12)) seen.add(k); ok(seen.size === 30, 'every type has its turn'); }
for (const [n, c] of [['Adreno (TM) 740', 2], ['Adreno (TM) 830', 2], ['Adreno (TM) 660', 1], ['Adreno (TM) 506', 0], ['Mali-G78 MC14', 2], ['Mali-G715', 2], ['Mali-G57 MC2', 0], ['Mali-G68 MC4', 1], ['Mali-G52 MC2', 0], ['Mali-T830', 0], ['Immortalis-G720', 2], ['PowerVR Rogue GE8320', 0], ['', 1]]) ok(V.gpuClass(n) === c, `${n} is ${V.gpuClass(n)}`);
ok(V.rosterSize({ mem: 3 }) === 12 && V.rosterSize({ mem: 8 }) === 20, 'types by memory');
ok(V.startPreset(true, 8, 0) === 'Low' && V.startPreset(true, 4, 0) === 'Very Low' && V.startPreset(true, 8, 1) === 'Medium' && V.startPreset(false, 8, 0) === 'High', 'a small GPU starts on Low, whatever the memory');
{ const C = { post: 0, shadows: 0, grass: 0, terrainStep: 2 }; ok(!V.tooHeavy(C, { cls: 0 }) && V.tooHeavy({ ...C, post: 1 }, { cls: 0 }) && !V.tooHeavy({ ...C, post: 1 }, { cls: 1 }), 'only a small GPU under heavy graphics is asked'); }
ok(!/CFG|gfx|setPixelRatio/.test(readFileSync(new URL('../js/device.js', import.meta.url), 'utf8')), 'the phone decides nothing about the settings');
{ const v = (x, y, z) => new THREE.Vector3(x, y, z), r = W.rayAABB(v(0, 0, -5), v(0, 0, 1), -1, -1, -1, 1, 1, 1, 10); ok(r && r.t === 4 && r.n.z === -1, 'ray hits'); ok(!W.rayAABB(v(2, 0, -5), v(0, 0, 1), -1, -1, -1, 1, 1, 1, 10) && !W.rayAABB(v(0, 0, 0), v(0, 0, 1), -1, -1, -1, 1, 1, 1, 10) && !W.rayAABB(v(0, 0, -5), v(0, 0, 1), -1, -1, -1, 1, 1, 1, 3), 'ray misses, starts inside, falls short'); }
console.log(bad ? 'FAILED ' + bad : 'ok light'); process.exit(bad ? 1 : 0);
