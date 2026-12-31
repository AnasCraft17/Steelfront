// Redeem codes (js/redeem.js): the fingerprint is a real SHA-256, a code pays once per profile, no code stands in the source as text.
// Run: node tests/t72_redeem.mjs
import { createHash } from 'crypto';
import { CODES, sha256, hex, mark, redeem, clean } from '../js/redeem.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('BAD', m); } };
for (const n of [0, 1, 3, 55, 56, 63, 64, 65, 119, 120, 1000]) { const b = Uint8Array.from({ length: n }, (_, i) => i * 7 + n & 255); ok(hex(sha256(b)) === createHash('sha256').update(b).digest('hex'), 'sha256 of ' + n + ' bytes'); }
ok(CODES.length && CODES.every(c => /^[0-9a-f]{64}$/.test(c.h) && c.xp >= 0 && c.cr >= 0 && Object.keys(c).join() === 'h,xp,cr'), 'only fingerprints'); ok(new Set(CODES.map(c => c.h.slice(0, 12))).size === CODES.length, 'all different');
const L = [{ h: mark('test code 1'), xp: 100, cr: 700 }, { h: mark('second'), xp: 5, cr: 0 }], S = { profile: { xp: 10, cr: 20 } }, r = t => redeem(S, t, L);
ok(r('  ').why === 'empty' && r('nothing').why === 'unknown' && S.profile.xp === 10 && S.profile.cr === 20, 'a wrong code pays nothing'); const a = r(' TestCode1\n'); ok(a.ok && a.xp === 100 && a.cr === 700 && S.profile.xp === 110 && S.profile.cr === 720, 'pays; capitals and blanks do not matter');
ok(r('test code 1').why === 'used' && S.profile.xp === 110, 'only once'); ok(r('second').ok && S.profile.xp === 115, 'another one'); const S2 = JSON.parse(JSON.stringify(S)); ok(redeem(S2, 'second', L).why === 'used', 'remembered with the profile'); ok(redeem({ profile: { xp: 0, cr: 0 } }, 'second', L).ok, 'another profile'); ok(clean('A b\u200bC') === 'abc', 'clean');
console.log(bad ? 'FAILED ' + bad : 'ok redeem'); process.exit(bad ? 1 : 0);
