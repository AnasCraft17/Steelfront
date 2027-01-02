// Tool boxes keep out of the turret's circle. Exhausts stay below the hull roof wherever the engine is, so a turning turret and gun never meet them. Run: node tests/t26_exhaust.mjs
import { setup } from './harness.js';
await setup(); const B = await import('../js/builder.js'), { isPack } = await import('../js/pack.js'); let n = 0, bad = 0, C = { deck: 0, side: 0, none: 0 };
for (const id of Object.keys(B.PRESETS)) for (const eng of [false, true]) for (const engZ of [0, 1.2, -1.2]) for (const exh of [null, [0, 1.5], [0, -1.5]]) for (const free of [false, true]) {
  const bp = B.newBlueprint(id); if (bp.hull.cab === 'truck' || bp.hull.cab === 'bonnet' || B.isHalfCab(bp) || id === 'karl' || id === 'strv103' || ['o279', 't62', 't72', 'leo2', 'leo2ri'].includes(id) || isPack(id)) continue; // lorries: a stack behind the cab; the Karl-Gerät, the Strv 103, the Object 279, T-62, T-72B3, Leopard 2A4 and those of pack.js have fixed pipes of their own
  bp.hull.engFront = eng; bp.hull.engZ = engZ; if (exh) bp.off = { ...(bp.off || {}), exh }; const q = B.sanitizeBP(bp); if (free) { const f = B.toFree(q, 'hull'); if (f && f.sec) q.hull.free = f; }
  const M = B.builderModel(q).prof;
  if (id === 'm1' && !free) continue; // the M1's own hull blows out of its tail
  const e = M.design.exh; n++;
  const top = Math.max(e.top, 0), okv = [e.top, e.x, e.y, e.r].every(isFinite) && M.exhausts.every(o => isFinite(o.p.x + o.p.y + o.p.z));
  if (!okv || top > e.roof + 0.021 || (e.deck && e.x - e.r < e.xw)) { bad++; if (bad < 12) console.log('FAIL', id, JSON.stringify({ eng, engZ, exh, free }), JSON.stringify(e)); }
  // the boxes: against the real turret mesh, turned all the way round (highest radius of every vertex below their lids)
  const b = M.design.box; C[!b ? 'none' : b.side ? 'side' : 'deck']++;
  if (b && (b.side ? b.y > b.roof : !M.casemate && b.R && Math.hypot(b.x - 0.13, Math.max(0, Math.abs(b.z - b.tz) - 0.45)) < b.R - 1e-3)) { bad++; if (bad < 12) console.log('FAIL box', id, JSON.stringify({ eng, engZ, exh, free }), JSON.stringify(b)); }
}
for (const id of ['ww2med', 'mbt', 'half', 'wheel8', 'ww2heavy', 'sov']) { // a turret that sweeps the whole deck: boxes on the sides, under the roof
  const bp = B.newBlueprint(id); bp.hull.L = 5; Object.assign(bp.tur, { W: 3.6, Lf: 2.2, Lr: 2.4, bustle: 1.5, z: 0 }); const b = B.builderModel(B.sanitizeBP(bp)).prof.design.box; n++;
  console.log('big turret', id, b ? (b.side ? 'side' : 'deck') + ' z ' + b.z.toFixed(2) : 'none'); if (b && b.side && b.y > b.roof) bad++; if (b) C[b.side ? 'side' : 'deck']++; else C.none++; }
if (!C.side) { bad++; console.log('FAIL no design with side boxes'); }
console.log(JSON.stringify(C)); console.log(n, 'designs'); if (bad || !n) process.exitCode = 1; else console.log('ok exhausts below the roof');
