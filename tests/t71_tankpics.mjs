// The pictures of the vehicles the game brings along (js/tankpics.js): every vehicle has one, small and of the right kind; only the
// workshop's own design is drawn by the phone. Run: node tests/t71_tankpics.mjs
import { readFileSync, existsSync, readdirSync } from 'fs';
import { setup } from './harness.js';
await setup(); const { TankPics } = await import('../js/tankpics.js'), { NODES } = await import('../js/tech.js'), { S: CFG } = await import('../js/config.js'), B = await import('../js/builder.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('BAD', m); } }, dir = new URL('../assets/ui/tanks/', import.meta.url); let sum = 0;
for (const id of Object.keys(NODES)) { const f = new URL(id + '.webp', dir); ok(existsSync(f), `no picture of ${id}: node tools/tank_pics.mjs 8080 ${id}`); if (!existsSync(f)) continue; const b = readFileSync(f); sum += b.length; ok(b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' && b.length > 3000 && b.length < 60000, `${id} ${b.length} bytes`); }
for (const f of readdirSync(dir)) ok(NODES[f.slice(0, -5)], 'picture of nothing: ' + f); ok(sum < 2.5e6, 'all together ' + sum);
const T = new TankPics({}), v = { id: 'tiger1', bp: B.newBlueprint('tiger1') }; Object.assign(CFG, { camo: 'desert', bp: null, useBp: false }); CFG.paint.pattern = 'none';
ok(T.stock(v) && T.stock({ id: 'm1', bp: null }), 'as it comes'); CFG.bp = v.bp; B.setK(v.bp, Object.keys(B.LIMITS)[0], Object.values(B.LIMITS)[0][0]); ok(T.stock(v), 'a changed design: no vehicle is built for a picture');
const w = { id: 't34', bp: B.newBlueprint('t34') }, k = T.key(w); CFG.paint.cols = ['#111111', '#222222', '#333333']; ok(T.key(w) === k, 'colours of no pattern do not matter'); CFG.paint.pattern = 'blotch'; ok(T.stock(w) && T.key(w) !== k, 'painted: still the standard colour'); ok(!T.stock({ id: 'own', bp: w.bp }), "the workshop's design is drawn");
console.log(bad ? 'FAILED ' + bad : 'ok pictures'); process.exit(bad ? 1 : 0);
