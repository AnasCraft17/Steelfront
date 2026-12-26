// At full lock no point of a steered tyre may be inside the hull. Checked against the wells the builder cuts out of the hull. Run: node tests/t27_wheelwells.mjs
import { setup } from './harness.js';
await setup(); const B = await import('../js/builder.js'); let n = 0, bad = 0;
const S = 1 / B.UNIT; // model units to metres
for (const id of ['wheel8', 'arty', 'katyusha', 'half']) for (const st of ['auto', 'all', 'crab']) for (const change of [{}, { side: 0.2 }, { D: 1.3 }, { tw: 0.6 }]) for (const free of [false, true]) {
  const bp = B.newBlueprint(id), N = id === 'half' ? 1 : bp.run.n; Object.assign(bp.run, change); if (st !== 'auto') bp.run.st = Array.from({ length: N }, (_, i) => st === 'crab' ? 1 : i === 0 ? 1 : i === N - 1 ? -1 : 0);
  const q = B.sanitizeBP(bp); if (free) { if (bp.hull.cab === 'truck' || bp.hull.cab === 'bonnet') continue; q.hull.free = B.toFree(q, 'hull'); }
  const D = B.builderModel(q).prof, W = D.design.wells, tw = id === 'half' ? 0.28 : q.run.tw, X = D.trackX * S; n++; let worst = 0;
  const cut = (x, y, z) => W.some(w => w.cut && x > w.xw - 1e-6 && x < w.xo + 0.02 && z > w.z0 && z < w.z1 && y < w.yt + 1e-6);
  for (const s0 of D.stations) { const s = { ...s0, y: s0.y * S, z: s0.z * S, r: s0.r * S }; if (s.kind !== 'tyre' || !s.steer) continue;
    for (let a = 0; a <= 1.001; a += 0.125) for (const sg of [1, -1]) { const t = sg * a * 0.6 * Math.abs(s.steer), c = Math.cos(t), si = Math.sin(t);
      for (let k = 0; k < 24; k++) { const u = k / 24 * 2 * Math.PI, ly = Math.cos(u) * s.r, lz = Math.sin(u) * s.r; for (const lx of [-tw / 2, tw / 2]) { const x = X + lx * c + lz * si, z = s.z - lx * si + lz * c, y = s.y + ly;
        if (x < q.hull.W / 2 - 0.005 && y > q.hull.clr && !cut(x, y, z)) worst = Math.max(worst, q.hull.W / 2 - x); } } } }
  if (worst > 0.01) { bad++; if (bad < 10) console.log('FAIL', id, st, JSON.stringify(change), free, 'tyre', worst.toFixed(3), 'm inside', JSON.stringify(W.map(w => [w.xw, w.xo, w.z0, w.z1, w.yt].map(v => +v.toFixed(2))))); }
}
console.log(n, 'designs'); if (bad || !n) process.exitCode = 1; else console.log('ok no tyre in the hull at full lock');
