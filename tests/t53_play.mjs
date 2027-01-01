// Upload to Google Play (tools/play_upload.py) against a stand-in server: normal release, app never released (draft),
// review sent by hand, refusal; and the texts for "What's new".
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFile, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), D = fs.mkdtempSync(path.join(os.tmpdir(), 'play')); let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'ok  ' : 'FAIL', n, x); if (!c) bad++; };
const N = JSON.parse(execFileSync('node', [R + '/tools/play_notes.mjs'])); fs.writeFileSync(D + '/n.json', JSON.stringify(N)); fs.writeFileSync(D + '/a.aab', 'AAB!');
ok('notes in three languages, at most 500 characters', ['id', 'en', 'ru'].every(l => N[l] && N[l].length <= 500) && N.id !== N.en && N.en !== N.ru);
let mode = '', log = [], after = [];
const srv = http.createServer((q, s) => { let b = ''; q.on('data', d => b += d); q.on('end', () => {
  log.push([q.method, q.url, b, q.headers.authorization]); const send = (c, o) => { s.writeHead(c); s.end(JSON.stringify(o)); }, no = m => send(400, { error: { message: m } });
  if (q.url.endsWith('/edits')) return send(200, { id: 'E1' });
  if (q.url.startsWith('/upload/')) return mode === 'old' ? no('Version code 301 has already been used.') : send(200, { versionCode: 301 });
  if (q.url.endsWith('/listings')) return send(200, { listings: [{ language: 'id' }, { language: 'en-US' }, { language: 'ru-RU' }] });
  if (q.url.endsWith('/tracks')) return mode === 'blind' ? no('no right') : send(200, { tracks: [{ track: 'internal', releases: [{ versionCodes: ['120'], status: 'completed' }] }, { track: 'alpha', releases: [{ versionCodes: ['301'], status: 'completed' }] }] });
  if (q.url.includes('/countryAvailability/')) return send(200, { countries: [{ countryCode: q.url.endsWith('alpha') ? 'ID' : 'US' }] });
  if (q.url.includes('/tracks/')) return mode === 'draft' && b.includes('"completed"') ? no('Only releases with status draft may be created on draft app.') : send(200, {});
  if (q.url.includes(':commit')) return mode === 'hand' && !q.url.includes('?') ? no('Please set the query parameter changesNotSentForReview to true.') : send(200, {});
  send(404, {}); }); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const run = m => new Promise(r => { mode = m; log = []; execFile('python3', [R + '/tools/play_upload.py', 'com.x.y', D + '/a.aab', 'alpha', D + '/n.json'], { env: { ...process.env, PLAY_API: `http://127.0.0.1:${srv.address().port}`, PLAY_TOKEN: 'T', NO_PROXY: '*', no_proxy: '*' } }, (e, o, x) => { const i = log.findLastIndex(l => l[1].includes(':commit')); after = i < 0 ? [] : log.splice(i + 1); r({ e, o: o + x }); }); });
let r = await run('ok'); const tr = log.find(l => l[1].includes('/tracks/alpha')), rel = tr && JSON.parse(tr[2]).releases[0];
ok('bundle sent, released on the track, committed last', !r.e && log[1][2] === 'AAB!' && rel.status === 'completed' && rel.versionCodes[0] === '301' && log.at(-1)[1].endsWith('E1:commit') && log.every(l => l[3] === 'Bearer T'));
ok('notes in the languages of the store page', rel.releaseNotes.length === 3 && rel.releaseNotes[1].text === N.en && rel.releaseNotes[2].text === N.ru);
ok('tracks reported after the release, nothing changed by it', /Jalur internal: 120 completed \(1 negara, Indonesia TIDAK\)/.test(r.o) && /Jalur alpha: 301 completed \(1 negara, Indonesia ya\)/.test(r.o) && after.every(l => l[0] === 'GET' || l[1].includes('/edits')) && after.at(-1)[0] === 'DELETE');
r = await run('blind'); ok('an unreadable report does not spoil the release', !r.e && /tidak terbaca/.test(r.o));
r = await run('draft'); ok('app never released: kept as a draft', !r.e && /DRAF/.test(r.o) && JSON.parse(log.at(-2)[2]).releases[0].status === 'draft');
r = await run('hand'); ok('review sent by hand', !r.e && log.at(-1)[1].endsWith('changesNotSentForReview=true'));
r = await run('old'); ok('refusal is reported, nothing committed', !!r.e && /already been used/.test(r.o) && !log.some(l => l[1].includes(':commit')));
srv.close(); fs.rmSync(D, { recursive: true }); process.exit(bad ? 1 : 0);
