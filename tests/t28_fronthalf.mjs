// A half-track's front wheel, the side plates, a lorry's bumper and the driver's hatch follow their settings and stay sound. Run: node tests/t28_fronthalf.mjs
import { setup } from './harness.js';
await setup(); const B = await import('../js/builder.js'); let n = 0, bad = 0, wings = 0; const S = 1 / B.UNIT, fail = (...a) => { bad++; if (bad < 12) console.log('FAIL', ...a); };
const build = bp => { n++; const M = B.builderModel(bp); for (const k in M.parts) for (const g of M.parts[k].geos) { const a = g.geo.attributes.position.array; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { fail('not a number in', k); return M; } } return M; };
const front = M => M.prof.stations[M.prof.stations.length - 1];
for (const id of ['half', 'bm31', 'katyusha', 'mbt', 'wheel8', 'arty']) for (const fw of [null, { D: 0.6 }, { D: 1.4, w: 0.6 }, { z: -4 }, { z: 4, x: 0.5 }, { D: 1.4, z: -4, x: -0.4 }, { D: 'x', w: null, z: NaN }]) {
  const bp = B.newBlueprint(id); bp.drive = 'half'; if (fw) bp.run.fw = fw; const M = build(bp), q = B.sanitizeBP(bp), w = B.frontWheel(q), s = front(M), R = B.rollerLayout(q);
  if (s.kind !== 'tyre' || Math.abs(s.r * S - w.r) > 1e-6 || Math.abs(s.z * S - w.z) > 1e-6 || Math.abs(s.y - s.r) > 1e-6) fail(id, JSON.stringify(fw), 'front wheel is not where it was put');
  if (w.z - w.r < R.zF + R.circ[0].r + (w.dz >= 0 && !fw ? -9 : 0)) if (w.dz !== 0) fail(id, JSON.stringify(fw), 'front wheel in the track', (w.z - w.r).toFixed(2), (R.zF + R.circ[0].r).toFixed(2));
  if (w.x - w.w / 2 < q.hull.W / 2 + 0.03) fail(id, JSON.stringify(fw), 'front wheel in the hull');
}
// plates: never through the front tyre, ends where they were set
for (const f of [0, 0.5, 3, -2]) for (const r of [0, 1.5, -0.3]) for (const y of [0, 0.2, 0.5]) for (const k of Object.keys(B.PLATES)) {
  const bp = B.newBlueprint('bm31'); bp.drive = 'half'; bp.run.pl = { k, f, r, y, w: 0.2, t: 40 }; build(bp); const q = B.sanitizeBP(bp), w = B.frontWheel(q), p = B.sidePlate(q, 0.75);
  if (p.at < 2 * w.r) for (const [a, b] of p.parts) if (b > w.z - w.r - 0.05 && a < w.z + w.r + 0.05) fail('plate through the tyre', f, r, y, a, b);
}
// shaped ends stay off the belt's sprocket and idler and off the front tyre
for (const id of ['bm31', 'half', 'mbt', 'ww2heavy', 'ww2med']) for (const drive of ['half', 'track']) for (const e of ['slope', 'round']) for (const d of [0.08, 0.3, 0.6]) for (const f of [0, 3, -2]) for (const y of [0, 0.4]) {
  const bp = B.newBlueprint(id); bp.drive = drive; bp.hull.spon = false; bp.run.pl = { k: 'step', ef: e, er: e, d, f, r: -f / 2, y, ed: 0.3, w: 0.1 }; build(bp); const q = B.sanitizeBP(bp), p = B.sidePlate(q, B.beltTop(q)), R = B.rollerLayout(q), w = drive === 'half' ? B.frontWheel(q) : null;
  if (p.wing) { wings++; for (const [z, yy] of p.wing) if (Math.hypot(z - w.z, yy - w.r) < w.r + 0.1) fail(id, e, d, f, y, 'wing in the front tyre'); }
  for (const E of p.ends) for (let i = 0; i + 1 < E.pts.length; i++) for (let u = 0; u <= 1; u += 0.25) { const z = E.pts[i][0] + (E.pts[i + 1][0] - E.pts[i][0]) * u, yy = E.pts[i][1] + (E.pts[i + 1][1] - E.pts[i][1]) * u;
    for (const c of R.circ) if (Math.hypot(z - c.z, yy - c.y) < c.r + 0.075 + 0.01) fail(id, drive, e, d, f, y, 'fender end in the track');
    if (w && Math.hypot(z - w.z, yy - w.r) < w.r + 0.02) fail(id, drive, e, d, f, y, 'fender end in the front tyre'); } }
for (const k of Object.keys(B.BUMPERS)) for (const wg of Object.keys(B.WINGS)) for (const [w, h, y, z] of [[0, 0.19, 0, 0], [0.6, 0.5, 0.5, 0.6], [-1.2, 0.1, -0.25, 0.3]]) for (const drive of ['wheel', 'half']) { const bp = B.newBlueprint('katyusha'); bp.drive = drive; bp.run.bm = { k, wg, w, h, y, z }; build(bp); }
for (const id of Object.keys(B.PRESETS)) for (const add of [{}, { era: 'k1' }, { era: 'k5' }, { app: 60 }, { spare: true }]) { const bp = B.newBlueprint(id); bp.add = { ...bp.add, ...add }; build(bp); }
// old saves: unknown or missing fields give the usual vehicle
const a = B.newBlueprint('half'), b = B.newBlueprint('half'); b.run.fw = 5; b.run.pl = 'x'; b.run.bm = null; if (['fw', 'pl', 'bm'].some(k => JSON.stringify(B.sanitizeBP(a).run[k]) !== JSON.stringify(B.sanitizeBP(b).run[k]))) fail('broken fields change the vehicle');
{ const h = B.newBlueprint('bm31'); h.drive = 'half'; const w0 = B.frontWheel(B.sanitizeBP(h)); h.run.fw = { D: 0.92, w: 0.28, z: 0, x: 0 }; if (B.frontWheel(B.sanitizeBP(h)).D !== w0.D) fail('untouched wheels of 0.1.174 kept'); h.run.fw = { D: 0.92 }; if (B.frontWheel(B.sanitizeBP(B.sanitizeBP(h))).D !== 0.92) fail('chosen wheel lost'); h.drive = 'wheel'; build(h); }
console.log(n, 'designs,', wings, 'with the wing joined'); if (!wings) bad++; if (bad || !n) process.exitCode = 1; else console.log('ok front wheel, plates, bumper, hatch');
