// The light tech tree: small pictures for every vehicle, its figures ready made and right, no CSS filters, nothing drawn while the map moves.
// Run: node tests/t103_techlight.mjs
import fs from 'fs'; import { setup } from './harness.js'; await setup();
const { NODES } = await import('../js/tech.js'), { rawFacts } = await import('../js/techtree.js'), { FACTS } = await import('../js/techfacts.js'), { TankPics } = await import('../js/tankpics.js'), html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('BAD', m); } }, dir = new URL('../assets/ui/tt/', import.meta.url);
for (const id of Object.keys(NODES)) {
  for (const s of ['', '-l']) { const f = new URL(id + s + '.webp', dir), n = fs.existsSync(f) ? fs.statSync(f).size : 0; ok(n > 300 && n < 16000, `${id}${s}: picture ${n} bytes (tools/tank_thumbs.mjs)`); }
  ok(JSON.stringify(FACTS[id]) === JSON.stringify(rawFacts(id)), `${id}: figures ${JSON.stringify(FACTS[id])}, now ${JSON.stringify(rawFacts(id))} (tools/techfacts.mjs)`);
}
ok(!/\.tn[^{}]*\{[^}]*filter:/.test(html), 'no CSS filters on the vehicles'); ok(/#scrTech\{[^}]*background:#[0-9a-f]{6}\b/.test(html), 'opaque page');
// a moving finger holds the drawing back
{ const P = Object.create(TankPics.prototype); let drawn = 0, busy = true; P.put = () => false; P.draw = () => drawn++; const e = { getBoundingClientRect: () => ({ left: 0, top: 0, right: 5, bottom: 5, width: 5 }), closest: () => null }; globalThis.innerWidth ??= 100; globalThis.innerHeight ??= 100;
  P.fill([[{ id: 'a' }, e], [{ id: 'b' }, e]], () => true, null, () => busy, true); await new Promise(r => setTimeout(r, 900)); ok(drawn === 0, 'waits while the map moves'); busy = false; await new Promise(r => setTimeout(r, 900)); ok(drawn === 2, 'then draws: ' + drawn); }
console.log(bad ? bad + ' failed' : 'ok techlight'); process.exit(bad ? 1 : 0);
