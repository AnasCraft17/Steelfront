// Play Games sign-in: the request sent to Firebase, the stored session, and the project id switch of the Play edition
import assert from 'assert'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process';
const mem = {}; globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; } };
let sent; globalThis.fetch = async (u, o) => { sent = { u, b: JSON.parse(o.body) }; return { ok: true, json: async () => ({ localId: 'u1', idToken: 't', refreshToken: 'r', expiresIn: '3600' }) }; };
const { Cloud } = await import('../js/cloud.js'); const c = new Cloud();
await c.playGames('4/ab+c&d', 'Budi');
assert(sent.u.includes('accounts:signInWithIdp')); const q = new URLSearchParams(sent.b.postBody);
assert.equal(q.get('providerId'), 'playgames.google.com'); assert.equal(q.get('code'), '4/ab+c&d');
assert.deepEqual([c.auth.uid, c.auth.name, c.auth.email, c.auth.provider], ['u1', 'Budi', '', 'playgames']); assert(new Cloud().signedIn);
const root = new URL('..', import.meta.url).pathname, files = ['tools/play_id.sh', 'android/app/build.gradle.kts', 'android/app/src/main/res/values/games.xml', 'js/main.js', 'js/i18n-dict.js'];
for (const id of ['', '123456789012']) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-'));
  for (const f of files) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.copyFileSync(path.join(root, f), path.join(d, f)); }
  execFileSync('bash', [path.join(d, 'tools/play_id.sh')], { env: { ...process.env, GAMES_ID: id } });
  const x = fs.readFileSync(path.join(d, files[2]), 'utf8'); if (id) assert(x.includes('>' + id + '<'));
  fs.rmSync(d, { recursive: true });
}
assert(fs.readFileSync(path.join(root, files[2]), 'utf8').includes('>000000000000<'), 'off in the GitHub version');
// what a failed sign-in tells the player
const { playGamesFail: F } = await import('../js/pgsfail.js'), { CLOUD } = await import('../js/cloudcfg.js'), { DICT } = await import('../js/i18n-dict.js'), S = CLOUD.playSha1, known = new Set(DICT.map(r => r[0]));
assert(S.length === 3 && S.every(v => /^([0-9A-F]{2}:){19}[0-9A-F]{2}$/.test(v)));
for (const v of S) assert.match(F({ step: 'signin', app: true, sha1: v }, S).text, /penguji/);
const said = [[{ step: 'signin', app: true, sha1: S[1] }, /penguji/], [{ step: 'signin', app: false, sha1: S[1] }, /Pasang/], [{ step: 'signin', app: true, sha1: 'AA:BB' }, /Tanda tangan/], [{ step: 'code', code: 10, err: '10', app: true, sha1: S[1] }, /Server game/], [{ step: 'gms' }, /Layanan/], [{ step: 'signin', code: 7 }, /internet/], [undefined, /./]];
for (const [r, re] of said) { const f = F(r, S); assert.match(f.text, re); assert(known.has(f.text), 'translated: ' + f.text); }
assert(F({ step: 'signin', sha1: 'AA:BB', pkg: 'x.y' }, S).detail.includes('AA:BB'));
console.log('t54 ok');
