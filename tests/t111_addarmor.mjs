// The add-on armour of the workshop on every vehicle that can carry it: it is hit before the old plates, weighs something, leaves the gun free. Run: node tests/t111_addarmor.mjs [part/parts] [id,id]
import { setup } from './harness.js';
const { game, THREE } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'); let bad = 0, n = 0; const ok = (c, m) => { if (!c) { bad++; console.log('BAD', m); } };
const [pt, of] = (process.argv[2] || '1/1').split('/').map(Number), only = process.argv[3] && process.argv[3].split(','), none = [];
for (const [i, id] of Object.keys(B.PRESETS).entries()) { if (i % of !== pt - 1 || only && !only.includes(id)) continue; const b0 = B.sanitizeBP(B.newBlueprint(id)), F = B.addFits(b0); if (!F.hull && !F.tur) { none.push(id); continue; }
  const mk = bp => new Tank(game, B.builderModel(B.sanitizeBP(bp)), { yaw: 0, team: 0, x: 0, z: 0 }).M, base = B.newBlueprint(id); base.add = { ...base.add, era: 'none', sideH: 'none', sideT: 'none' }; const m0 = mk(base).design.stats.massT;
  for (const k of ['sp', 'com']) { const bp = B.newBlueprint(id); bp.add = { ...bp.add, era: 'none', sideH: k, sideT: k }; let M; try { M = mk(bp); } catch (e) { ok(false, `${id} ${k} ${e.stack.slice(0, 300)}`); continue; } n++;
    const P = M.plates, h = P.some(p => /^(addH|amap[LR])/.test(p.id)), t = P.some(p => /^(addT|amapT)/.test(p.id)), dm = M.design.stats.massT - m0, nan = P.some(p => p.tris && [...p.tris.P].some(v => !Number.isFinite(v)));
    console.log(`${id} ${k}: hull ${h ? 'yes' : 'NO'} turret ${t ? 'yes' : 'NO'} +${dm.toFixed(1)} t`); ok(h === F.hull && t === F.tur, `${id} ${k} hull ${h} turret ${t}`); ok(!nan, id + ' numbers'); ok(dm > 0 || !h && !t, id + ' weight'); ok(dm < (k === 'sp' ? 3.5 : 20), id + ' too heavy'); } }
console.log('not on:', none.join(' ')); console.log(bad ? 'FAILED ' + bad : `ok addarmor ${n}`); process.exit(bad ? 1 : 0);
