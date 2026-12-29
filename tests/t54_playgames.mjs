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
console.log('t54 ok');
