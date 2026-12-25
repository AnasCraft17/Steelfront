// 10 vs 10 rules: places, joining, three tanks each, and who wins. Run: node tests/t18_battle10.mjs
import assert from 'node:assert'; import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../js/battle10.js', import.meta.url), 'utf8').replace(/^import .*$/gm, '');
const { newPlaces, tanksLeft, teamToJoin, placeToJoin, result, SIZE, LIVES } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const S = newPlaces(); assert.equal(S.length, 20); assert.deepEqual([tanksLeft(S, 0), tanksLeft(S, 1)], [SIZE * LIVES, SIZE * LIVES]);
S[0].who = 'me';
const n = [1, 0]; for (let i = 0; i < 19; i++) { const t = teamToJoin(S), s = placeToJoin(S, t); assert(s && s.team === t && s.who === 'ai'); s.who = i; n[t]++; assert(Math.abs(n[0] - n[1]) <= 1); }
assert.deepEqual(n, [10, 10]); assert.equal(placeToJoin(S, 0), null);
const Q = newPlaces(); Q[12].who = 5; Q[10].lives = 1; assert.equal(placeToJoin(Q, 1), Q[11]);
assert.equal(result(Q, [0, 0], false), null); assert.equal(result(Q, [0, 0], true), 0); Q[0].lives = 1; assert.equal(result(Q, [1, 2], true), 1); assert.equal(result(Q, [2, 2], true), -1);
for (const s of Q) if (s.team) s.lives = 0; assert.equal(result(Q, [0, 9], false), 0);
console.log('ok battle10');
