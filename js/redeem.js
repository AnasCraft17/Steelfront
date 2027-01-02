// Redeem codes: a gift of XP and credits, once per profile. This repository is public, so a code never stands here (or in the tests, the
// update notes or a commit) as text, only its fingerprint. A new one: node tools/redeem_code.mjs <code> <xp> <cr>, then add the row it prints.
export const CODES = [
  { h: '9dd47140141d70689af258afb97263df85795a65fe08529fa682533decb4d7dc', xp: 2500, cr: 12500 },
  { h: '5621abdb4faebfcafe3020b6cea8ebc009635377c592d88661c880feae4f1b48', xp: 10000000, cr: 10000000 },
  { h: '92b6c49fe45fb3c6d2ddc76c694d1f221841e161f4bee428464808069775ecf5', xp: 16000, cr: 80000 },
];
// capitals and blanks do not matter (phones write the first letter large), nor do brackets round the whole code
export const clean = t => String(t || '').normalize('NFKC').toLowerCase().replace(/[\s\u200b-\u200d\ufeff]+/g, '').replace(/^\((.*)\)$/, '$1');

const K = [], H0 = []; for (let n = 2; K.length < 64; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) { const f = x => (x - Math.floor(x)) * 4294967296 | 0; if (H0.length < 8) H0.push(f(Math.sqrt(n))); K.push(f(Math.cbrt(n))); } }
// SHA-256 of bytes (crypto.subtle is missing on pages served over plain http in a LAN)
export function sha256(b) {
  const L = b.length, m = new Uint8Array((L + 72) >> 6 << 6), v = new DataView(m.buffer), H = H0.slice(), w = new Int32Array(64), R = (x, n) => x >>> n | x << 32 - n; m.set(b); m[L] = 128; v.setUint32(m.length - 4, L * 8);
  for (let o = 0; o < m.length; o += 64) {
    for (let i = 0; i < 64; i++) w[i] = i < 16 ? v.getInt32(o + i * 4) : w[i - 16] + w[i - 7] + (R(w[i - 15], 7) ^ R(w[i - 15], 18) ^ w[i - 15] >>> 3) + (R(w[i - 2], 17) ^ R(w[i - 2], 19) ^ w[i - 2] >>> 10);
    let [a, c, d, e, f, g, h, j] = H;
    for (let i = 0; i < 64; i++) { const t = j + (R(f, 6) ^ R(f, 11) ^ R(f, 25)) + (f & g ^ ~f & h) + K[i] + w[i] | 0, u = (R(a, 2) ^ R(a, 13) ^ R(a, 22)) + (a & c ^ a & d ^ c & d) | 0; j = h; h = g; g = f; f = e + t | 0; e = d; d = c; c = a; a = t + u | 0; }
    [a, c, d, e, f, g, h, j].forEach((x, i) => { H[i] = H[i] + x | 0; });
  }
  const r = new Uint8Array(32); H.forEach((x, i) => new DataView(r.buffer).setInt32(i * 4, x)); return r;
}
export const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
// the fingerprint: many rounds, so that trying word lists against it is slow
export function mark(text) { let h = sha256(new TextEncoder().encode('steelfront-gift:' + clean(text))); for (let i = 0; i < 2000; i++) h = sha256(h); return hex(h); }
// -> { ok, xp, cr } or { ok: false, why: 'empty' | 'unknown' | 'used' }
export function redeem(S, text, list = CODES) {
  if (!clean(text)) return { ok: false, why: 'empty' }; const h = mark(text), c = list.find(x => x.h === h), p = S.profile; if (!c) return { ok: false, why: 'unknown' };
  const id = h.slice(0, 12); if (!Array.isArray(p.gifts)) p.gifts = []; if (p.gifts.includes(id)) return { ok: false, why: 'used' };
  p.gifts.push(id); p.xp += c.xp; p.cr = (p.cr || 0) + c.cr; return { ok: true, xp: c.xp, cr: c.cr };
}
