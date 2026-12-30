// Tech tree: every vehicle of the garage is in it and can be reached; paying, starting afresh and starting with old progress.
import assert from 'node:assert'; import { readFileSync } from 'node:fs';
import { NODES, START, GIFT, has, stateOf, unlock, openNow, begin } from '../js/tech.js';
const { PACK } = await import('../js/pack.js'); const src = readFileSync(new URL('../js/builder.js', import.meta.url), 'utf8'), list = n => [...src.match(new RegExp(`${n} = \\[([^\\]]*)\\]`))[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
const owned = [...new Set([...list('LORRIES'), ...list('HALVES'), ...list('FLEET'), ...list('OWNED'), ...Object.keys(PACK)])]; assert.deepEqual(Object.keys(NODES).sort(), owned.sort());
const at = new Set(); for (const n of Object.values(NODES)) {
  const k = n.col + ',' + n.row; assert(!at.has(k), 'two at ' + k); at.add(k);
  if (!n.from) { assert(START.includes(n.id) && !n.xp && !n.cr); continue; } const p = NODES[n.from]; assert(p.col < n.col && n.xp > 0 && n.cr > 0, n.id);
  // the line from the one before runs along its row up to the next column: nothing may stand in the way
  for (const o of Object.values(NODES)) assert(o === n || o.row !== n.row || o.col <= p.col || o.col >= n.col, `${o.id} between ${p.id} and ${n.id}`);
}
const S = p => ({ profile: { xp: 0, cr: 1500, matches: 0, kills: 0, ...p }, tech: null });
let a = S(); assert.equal(begin(a, 'm1'), false); assert.deepEqual(a.tech.own, START); assert.equal(a.profile.xp, 0); assert(!has(a, 'm1') && has(a, 'sov'));
assert.equal(stateOf(a, 'kv2'), 'poor'); assert.equal(stateOf(a, 'o279'), 'locked'); assert(!unlock(a, 'kv2') && !unlock(a, 'o279')); assert.equal(a.profile.cr, 1500);
Object.assign(a.profile, { xp: 400, cr: 2000 }); assert(openNow(a).includes('kv2')); assert(unlock(a, 'kv2')); assert.deepEqual([a.profile.xp, a.profile.cr], [50, 200]); assert.equal(stateOf(a, 'o279'), 'poor'); assert(!unlock(a, 'kv2'));
let b = S({ xp: 900, matches: 25 }); assert.equal(begin(b, 'm1'), true); assert(has(b, 'm1') && !has(b, 'leo2')); assert.deepEqual([b.profile.xp, b.profile.cr], [900 + GIFT.xp, 1500 + GIFT.cr]);
let c = S({ xp: 1e6, cr: 1e7 }); c.tech = { own: [...START] }; let n = 0; for (let l; (l = openNow(c)).length;) for (const id of l) { assert(unlock(c, id)); n++; } assert.equal(n, owned.length - START.length); // all of them can be had
begin(b = S({ kills: 3 }), null); assert.deepEqual(b.tech.own, START);
console.log('t55 ok');
