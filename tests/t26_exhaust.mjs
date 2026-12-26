// Exhausts stay below the hull roof wherever the engine is, so a turning turret and gun never meet them. Run: node tests/t26_exhaust.mjs
import { setup } from './harness.js';
await setup(); const B = await import('../js/builder.js'); let n = 0, bad = 0;
for (const id of Object.keys(B.PRESETS)) for (const eng of [false, true]) for (const engZ of [0, 1.2, -1.2]) for (const exh of [null, [0, 1.5], [0, -1.5]]) for (const free of [false, true]) {
  const bp = B.newBlueprint(id); if (bp.hull.cab === 'truck' || bp.hull.cab === 'bonnet') continue; // lorries: a stack behind the cab
  bp.hull.engFront = eng; bp.hull.engZ = engZ; if (exh) bp.off = { ...(bp.off || {}), exh }; const q = B.sanitizeBP(bp); if (free) { const f = B.toFree(q, 'hull'); if (f && f.sec) q.hull.free = f; }
  const M = B.builderModel(q).prof;
  const e = M.design.exh; n++;
  const top = Math.max(e.top, 0), okv = [e.top, e.x, e.y, e.r].every(isFinite) && M.exhausts.every(o => isFinite(o.p.x + o.p.y + o.p.z));
  if (!okv || top > e.roof + 0.021 || (e.deck && e.x - e.r < e.xw)) { bad++; if (bad < 12) console.log('FAIL', id, JSON.stringify({ eng, engZ, exh, free }), JSON.stringify(e)); }
}
console.log(n, 'designs'); if (bad || !n) process.exitCode = 1; else console.log('ok exhausts below the roof');
