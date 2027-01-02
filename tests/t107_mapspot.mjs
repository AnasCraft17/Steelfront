// The opened map takes the largest free place of the screen: over no button, near the right edge, and it stays there while it can. Run: node tests/t107_mapspot.mjs
import assert from 'node:assert'; import { freeSquare } from '../js/mapspot.js';
const hit = (q, L) => L.some(r => q.x < r[2] && q.x + q.s > r[0] && q.y < r[3] && q.y + q.s > r[1]);
// the artillery view of a phone of 873 x 393
const L = [[385, 150, 490, 250], [750, 130, 864, 163], [755, 175, 800, 221], [688, 215, 735, 262], [788, 228, 834, 276], [652, 268, 698, 315], [594, 278, 640, 326], [766, 288, 858, 380], [355, 35, 520, 55], [370, 5, 505, 30], [463, 347, 629, 386]];
const a = freeSquare(873, 393, L, 244, 114); assert(a && !hit(a, L) && a.s > 170 && a.x + a.s < 873 && a.x > 490, JSON.stringify(a)); assert.equal(freeSquare(873, 393, L, 244, 114, undefined, a), a);
const M = [...L, [a.x + 20, a.y + 20, a.x + 60, a.y + 60]], b = freeSquare(873, 393, M, 244, 100, undefined, a); assert(b && b !== a && !hit(b, M));
for (let i = 0; i < 400; i++) { let s = i * 7919; const r = n => (s = (s * 1103515245 + 12345) % 2147483648) % n, W = 560 + r(900), H = 320 + r(500), K = Array.from({ length: 24 }, () => { const x = r(W), y = r(H); return [x, y, x + 40, y + 40]; }), q = freeSquare(W, H, K, H * 0.62, 60); if (q) assert(!hit(q, K) && q.x >= 0 && q.y >= 0 && q.x + q.s <= W && q.y + q.s <= H); }
assert.equal(freeSquare(300, 300, [[0, 0, 300, 300]], 200, 100), null); console.log('ok map place');
