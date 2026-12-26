// Languages: every dictionary row is complete, placeholders match, and lookups work on composed texts.
import assert from 'node:assert';
import { DICT } from '../js/i18n-dict.js';
const cnt = (s, c) => s.split(c).length - 1, seen = new Set();
for (const e of DICT) {
  assert(e.length === 3 && e.every(x => x), 'row ' + e[0]); assert(!seen.has(e[0]), 'double ' + e[0]); seen.add(e[0]);
  if (!e[0].includes('P#K')) for (const c of ['#', '{}']) for (const i of [1, 2]) assert.equal(cnt(e[i], c), cnt(e[0], c), `${c} in "${e[0]}" -> "${e[i]}"`);
}
globalThis.MutationObserver ??= class { observe() {} };
globalThis.document = { documentElement: {}, body: { nodeType: 9 } };
const { t, setLang } = await import('../js/i18n.js');
setLang('en');
assert.equal(t('Terbang 1,5 s'), 'Flight 1,5 s');
assert.equal(t('Sisa'), 'Sisa');
assert.equal(t('Gelombang 2/5 · musuh 3'), 'Wave 2/5 · enemies 3');
assert.equal(t('Diesel 550 L'), 'Diesel 550 L');
assert.equal(t('Cross-drive M1: kemudi, rem dan gigi dalam satu unit. Konverter torsi: tarikan kuat dari diam.'), 'M1 cross-drive: steering, brakes and gears in one unit. Torque converter: strong pull from standstill.');
assert.equal(t('Kena Track kiri (hancur)'), 'Hit Left track (destroyed)');
assert.equal(t('GARASI · MBT MODERN'), 'GARAGE · MODERN MBT');
setLang('ru');
assert.equal(t('Target tersisa: 3/8 · amunisi tak terbatas'), 'Осталось целей: 3/8 · боекомплект не ограничен');
assert.equal(t('120 mm'), '120 мм');
// every row without {} is found when its text comes along (also one written with a number in it: "K17", "3D")
for (const [c, l] of [[1, 'en'], [2, 'ru']]) { setLang(l); for (const e of DICT) if (!e[0].includes('{}') && !/[\n]|#\.#/.test(e[0]) && e[c] !== e[0]) { let k = 20; const s = e[0].replace(/#/g, () => ++k); assert(t(s) !== s, l + ': ' + s); } }
assert.equal((setLang('en'), t('PD II: Laras 6,3 m (L/71), Pzgr. 39/43: 1.000 m/s (Tiger II).')).slice(0, 6), 'WWII: ');
setLang('id'); assert.equal(t('Gelombang 2'), 'Gelombang 2');
const { CHANGES } = await import('../js/changelog.js');
for (const l of ['en', 'ru']) { setLang(l); for (const c of CHANGES) for (const x of [c.title, ...c.items]) { const y = t(x); assert(y !== x || /^(Culling|Logo)/.test(x), l + ': ' + x); if (l === 'ru') assert(/[а-я]/i.test(y), y); } }
// release text: every language is read back, and versions up to 0.1.135 still get the Indonesian list only
const { execFileSync } = await import('node:child_process'), { readNotes } = await import('../js/relnotes.js');
const body = 'APK x. versionCode=1 versionName=0.1.1\n\n' + execFileSync('node', [new URL('../tools/changelog_notes.mjs', import.meta.url).pathname], { encoding: 'utf8' }), top = CHANGES[0].items;
for (const l of ['id', 'en', 'ru']) { setLang(l); assert.deepEqual(readNotes(body.replace(/\n/g, '\r\n'), l), top.map(t)); }
assert.deepEqual(body.split('Yang baru:')[1].split('\n').map(l => l.trim()).filter(l => l.startsWith('- ')).map(l => l.slice(2)), top);
assert.deepEqual(readNotes('Yang baru: a\n- satu\n- dua\n', 'ru'), ['satu', 'dua']); assert.deepEqual(readNotes('', 'en'), []);
console.log('i18n ok', DICT.length);
