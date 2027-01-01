// The update notice: each edition against its own source, nothing for the same or an older version, asked again later. Run: node tests/t88_update.mjs
import assert from 'assert';
const U = await import('../js/update.js'), { CHANGES } = await import('../js/changelog.js'), { writeNotes } = await import('../js/relnotes.js');
const note = writeNotes({ title: 'Judul baru', items: ['satu', 'dua'] }, (t, l) => l + ' ' + t), T = Date.parse('2027-01-02T12:00:00Z'), rel = (v, h = 24) => ({ body: `APK versionCode=${v} versionName=0.1.${v - 100}\n\n${note}`, published_at: new Date(T - h * 3600e3).toISOString() }), serve = x => async () => x;
const A = (v, store) => ({ Android: { versionCode: () => v, isStore: () => !!store, downloadUpdate() {} } });
assert.deepEqual(U.edition(A(345)), { kind: 'apk', mine: 345 }); assert.equal(U.edition(A(345, true)).kind, 'play'); assert.equal(U.edition({ location: { hostname: 'steelfront.localhost', protocol: 'http:' } }).kind, 'win'); assert.equal(U.edition({ location: { hostname: 'x.io', protocol: 'https:' } }).kind, 'web'); assert.equal(U.edition({ location: { hostname: 'localhost', protocol: 'http:' } }).kind, null);
const apk = { kind: 'apk', mine: 345 }, play = { kind: 'play', mine: 345 }, win = { kind: 'win', mine: 0 }, web = { kind: 'web', mine: 0 };
{ const u = await U.findUpdate(apk, serve(rel(346)), T); assert.equal(u.v, '0.1.246'); assert.deepEqual(u.items('en'), ['en satu', 'en dua']); assert.deepEqual(u.items('id'), ['satu', 'dua']); }
assert.equal(await U.findUpdate(apk, serve(rel(345)), T), null); assert.equal(await U.findUpdate(apk, serve(rel(340)), T), null); assert.equal(await U.findUpdate(apk, serve(null), T), null);
assert.equal(await U.findUpdate(play, serve(rel(346, 2)), T), null, 'Play: too early'); assert.equal((await U.findUpdate(play, serve(rel(346, 7)), T)).kind, 'play');
assert.equal((await U.findUpdate(win, serve(rel(1)), T)).key, 'Judul baru'); assert.equal(await U.findUpdate(win, serve({ body: writeNotes(CHANGES[0], t => t) }), T), null, 'Windows: the same notes');
{ const fs = await import('fs'), own = fs.readFileSync(new URL('../js/changelog.js', import.meta.url), 'utf8'), top = CHANGES[0].id; assert.equal(await U.findUpdate(web, serve(own), T), null); assert.equal((await U.findUpdate(web, serve(own.replace(`id: ${top}`, `id: ${top + 1}`)), T)).key, 'n' + (top + 1)); }
// the watch: told once for every version, quiet without a network, not asked too often
{ const now = Date.now; let clock = T; Date.now = () => clock; let tick = null, ans = rel(345), n = 0; const got = [], w = { ...A(345), setInterval: f => { tick = f; }, addEventListener() {}, document: { addEventListener() {}, hidden: false } }, later = async ms => { clock += ms; await tick(); await new Promise(r => setTimeout(r, 0)); };
  U.watchUpdate(w, u => got.push(u.v), async () => { n++; if (!ans) throw new Error('offline'); return ans; }); await new Promise(r => setTimeout(r, 0)); assert.equal(n, 1); await later(1000); assert.equal(n, 1, 'not again at once');
  ans = null; await later(U.EVERY); ans = rel(346); await later(U.EVERY); await later(U.EVERY); ans = rel(347); await later(U.EVERY); assert.deepEqual(got, ['0.1.246', '0.1.247']); Date.now = now; }
console.log('ok update'); process.exit(0);
