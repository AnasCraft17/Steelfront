// Aerials: found on the models, no obstacle for the gun, bent aside by a passing barrel and springing back; straight on low graphics.
// Run: node tests/t102_aerial.mjs
import { setup } from './harness.js';
const { game, THREE } = await setup(), { Tank, S: SC } = await import('../js/tank.js'), B = await import('../js/builder.js'), { S } = await import('../js/config.js'), A = await import('../js/aerial.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('BAD', m); } else console.log(' ok', m); };
game.world.groundAt = () => 60; game.world.T.heightAt = () => 60;
const make = id => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { team: 0, x: 0, z: 0, yaw: 0 }); t.y = 60; t.sync(); return t; };
// ---- the shape of a bent rod
for (const m of [0.2, 0.9, 1.6, 2.2]) { const r = A.reach(m, 0.3, 1.8); ok(r > 0 && r < 1.8, `bent by ${m}: ${r.toFixed(2)} m aside at 0.3 m`); } ok(A.reach(2.2, 1.7, 1.8) === Infinity, 'a rod bent far does not reach its full height');
{ const m = A.bendFor(0.3, 0.9, 1.8); ok(Math.abs(A.reach(m, 0.9, 1.8) - 0.3) < 0.01, 'the bend for 30 cm'); ok(A.bendFor(1.7, 0.9, 1.8) === null, 'too far: it slips past'); }
// ---- found on the vehicles
let n = 0, all = 0; for (const id of Object.keys(B.PRESETS)) { const M = B.builderModel(B.sanitizeBP(B.newBlueprint(id))), L = A.aerialsOf(M.prof, M.parts, 1 / SC); all++; if (L.length) n++; if (L.some(q => !(q.L > 0.2 && q.L < 4) || !Number.isFinite(q.x + q.y + q.z))) ok(false, id + ' ' + JSON.stringify(L)); B.forgetModel(M); }
ok(n > 60, `${n} of ${all} vehicles have whip aerials`);
// ---- a turret turning over its own hull's aerial
S.gfx.aerial = 1; let used = 0;
for (const id of ['katyusha', 'sdkfz222', 'stuart', 'pz2', 'type97', 'chiha', 'm1025', 'bereg', 'archer', 'bohdana', 'koalksh', 'koalkamaz', 'half', 'lvk181', 'staghound', 'puma', 'wheel8'].filter(k => B.PRESETS[k])) {
  const t = make(id), H = (t.aer || []).filter(e => e.q.part === 'hull'); if (!H.length) continue; let max = 0, hits = 0, nan = false; const back = [];
  for (let i = 0; i < 720; i++) { t.turretYaw = i / 720 * 12.566; t.gunElev = Math.max(0, t.depressionAt(t.turretYaw)); t.sync(); A.stepAerials(t, 1 / 60); for (const e of H) { const m = Math.hypot(e.bx, e.bz); max = Math.max(max, m); if (e.hit) hits++; if (!Number.isFinite(m)) nan = true; } }
  for (let i = 0; i < 400; i++) { t.turretYaw = Math.PI; t.sync(); A.stepAerials(t, 1 / 60); } for (const e of H) if (!e.hit) back.push(Math.hypot(e.bx, e.bz));
  ok(!nan && max <= 2.51 && back.every(m => m < 0.03), `${id}: ${H.length} on the hull, touched on ${hits} steps, bent up to ${max.toFixed(2)}, straight again`); if (hits) used++;
  if (hits) { S.gfx.aerial = 0; A.stepAerials(t, 1 / 60); ok(t.camoU.uAerN.value === 0, id + ': low graphics: straight, the gun passes through'); S.gfx.aerial = 1; }
}
ok(used >= 1, used + ' of them touch one while turning');
{ const t = make('puma'); if (t.aer) { for (let i = 0; i < 60; i++) A.stepAerials(t, 1 / 60); ok(t.camoU.uAerN.value === 0, 'at rest: no work for the shader'); t.v = 12; A.stepAerials(t, 1 / 60); for (let i = 0; i < 15; i++) { t.v -= 0.2; A.stepAerials(t, 1 / 60); } ok(t.camoU.uAerN.value > 0, 'sways when braking'); } }
// ---- no aerial lifts a gun: the same vehicle with its aerials taken out of the mesh may point just as low
for (const id of ['sdkfz232', 'sdkfz250']) { const t = make(id); let low = 0; for (let a = 0; a < 36; a++) if (t.depressionAt(a / 36 * 6.2832) < 0.02) low++; ok(low >= 32, `${id}: level on ${low} of 36 bearings`); }
console.log(bad ? bad + ' failed' : 'ok aerial'); process.exit(bad ? 1 : 0);
