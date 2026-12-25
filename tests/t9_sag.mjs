// slack top run of the track: it hangs, rests on the wheels, tightens and loosens the right way, and never blows up
import { TrackSag, SAG_N } from '../js/tracksag.js';
const ST = [{ z: -3, y: 0.68, rr: 0.34, kind: 'idler' }, ...[-2.3, -1.15, 0, 1.15, 2.3].map(z => ({ z, y: 0.53, r: 0.45, road: true })), { z: 3, y: 0.73, rr: 0.36, kind: 'sprocket' }];
const W = t => ST.filter(s => s.road).map(s => [s.z, s.y + t, s.r]), low = (S, t) => S.low(ST.filter(s => s.road).map(s => [s.z, 0.08 + t]));
const min = S => Math.min(...S.d), ok = (n, c, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n, x); if (!c) process.exitCode = 1; };
const run = (S, t, f, v, n = 200) => { let m = 0; for (let i = 0; i < n; i++) { S.step(0.0167, W(t), low(S, t), f, v); if (i > n / 2) m += min(S); } return m / (n / 2 - 1); };
const S = new TrackSag(ST, [], 0.014); S.settle(W(0), low(S, 0)); const rest = min(S);
ok('hangs 3-20 cm at rest', rest < -0.03 && rest > -0.2, rest.toFixed(3)); ok('keeps its length', Math.abs(S.excess / S.slack - 1) < 0.15, (S.excess / S.slack).toFixed(2));
ok('lies on the wheels, not in them', W(0).every(([z, y, r]) => { const i = Math.round((z - S.z0) / S.dz); return S.y0[i] + S.d[i] > y + r - 0.02; }), '');
const acc = run(S, 0, 1, 0), brk = run(S, 0, -1, 0); ok('front drive: tight accelerating, loose braking', acc > rest + 0.01 && brk < rest - 0.005, [acc, brk].map(v => v.toFixed(3)));
ok('hard pull takes most of the sag away', acc > rest * 0.45, (acc / rest).toFixed(2));
const up = run(S, 0.1, 0, 0); ok('wheels up: belt never inside a wheel', S.d.every((d, i) => d >= S.lo[i] - 1e-6), up.toFixed(3));
const R = new TrackSag(ST.map(s => s.kind === 'idler' ? { ...s, kind: 'sprocket' } : s), [-1, 1], 0.014); R.settle([], low(R, 0)); ok('rear drive: loose accelerating', run(R, 0, 1, 0) < run(R, 0, -1, 0), ''); ok('rollers hold it up', R.fix.every(i => R.d[i] >= 0), '');
let bad = 0, far = 0; for (let i = 0; i < 20000; i++) { S.step(0.003 + Math.random() * 0.1, W(Math.random() * 0.8 - 0.4), low(S, Math.random() * 0.8 - 0.4), Math.random() * 4 - 2, Math.random() * 40 - 20, Math.random() * 100 - 50, Math.random() * 100 - 50); for (const d of S.d) { if (!isFinite(d)) bad++; far = Math.min(far, d); } }
ok('20,000 wild steps stay finite', !bad && far > -0.6, far.toFixed(2)); const c = performance.now(); for (let i = 0; i < 5000; i++) S.step(0.0167, W(0), 6, 0, 5); console.log('ms per track and frame', ((performance.now() - c) / 5000).toFixed(4));
// rollers standing proud of the line between the ends: the taut line goes over them, and the belt rests on every one
const P = new TrackSag(ST, [[-1.2, 1.2], [1.2, 1.22]], 0.01); P.settle([], 0);
ok('taut line goes over raised rollers', P.fix.every((i, k) => Math.abs(P.y0[i] - [1.2, 1.22][k]) < 0.04 && P.d[i] >= 0), P.fix.map(i => P.y0[i].toFixed(2)));
const deep = n => { const Q = new TrackSag(ST, Array.from({ length: n }, (_, i) => -3 + 6 * (i + 1) / (n + 1)), 0.01); Q.settle([], 0); return min(Q); };
ok('fewer rollers hang deeper', deep(1) < deep(3) && deep(3) < deep(6), [1, 3, 6].map(n => deep(n).toFixed(2)));
