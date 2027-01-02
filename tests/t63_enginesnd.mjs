// every engine has its own sound: recordings there, no two engines alike, the pitch rises without a jump between the two recordings
import { existsSync } from 'fs';
import { setup } from './harness.js';
await setup(); const { ENGINES } = await import('../js/builder.js'), { ENGINE_SND, KINDS, soundOf, filesOf, mixOf } = await import('../js/enginesnd.js'); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const seen = new Map(), used = new Set();
for (const id in ENGINES) { const S = ENGINE_SND[id]; ok(S, 'no sound for ' + id); if (!S) continue; used.add(S.k); const key = [S.k, S.p, S.hz, S.b, S.t].join(); ok(!seen.has(key), id + ' sounds like ' + seen.get(key)); seen.set(key, id);
  for (const f of filesOf(S.k)) ok(existsSync(new URL('../' + f, import.meta.url)), 'missing ' + f); ok((ENGINES[id].type === 'turbine') === (S.k === 'turbine'), id + ' turbine');
  if (ENGINES[id].type === 'diesel') ok(['leo', 'd6', 'v2', 'two', 'air', 'small'].includes(S.k), id + ' is a diesel'); if (ENGINES[id].type === 'petrol') ok(['radial', 'v12p', 'v8', 'i6', 'boxer'].includes(S.k), id + ' is a petrol engine');
  let last = 0; for (let r = 0; r <= 1.001; r += 0.02) { const [x, a, b] = mixOf(S, r), K = KINDS[S.k]; ok(x >= 0 && x <= 1 && a > 0.4 && b > 0.15 && a < 6 && b < 3, `${id} ${r} ${a} ${b}`); if (K.hr) ok(Math.abs(b * K.hr / a - 1) < 1e-6, id + ' joined'); ok(a >= last, id + ' rises'); last = a; } }
// the vehicles carry the engines of the real ones; the M1 without a workshop design sounds like its turbine
{ const { PRESETS } = await import('../js/builder.js'), { readFileSync } = await import('fs'), W = { m1: 'agt1500', katyusha: 'jxd', bm8: 'jxd', bm31: 'jxd', koksan: 'l12150', karl: 'mb503', strv103: 'k60gt', isu152: 'v2is', isu152bl: 'v2is', sdkfz232: 'l8v', sm149: 'spa228', lvk181: 'bus80', leo2: 'mb873', t34: 'v2' };
  for (const k in W) ok(PRESETS[k].eng === W[k], `${k} has ${PRESETS[k].eng}`); ok(/const engOf = .*: 'agt1500';/.test(readFileSync(new URL('../js/main.js', import.meta.url), 'utf8')), 'the M1 sounds like a turbine'); }
for (const id in ENGINE_SND) ok(ENGINES[id], id + ' is no engine'); ok(used.size >= 11, 'kinds ' + used.size); ok(soundOf('nothing').k === 'leo', 'fallback');
console.log(bad ? bad + ' failed' : `ok: ${seen.size} engines, ${used.size} kinds`); process.exit(bad ? 1 : 0);
