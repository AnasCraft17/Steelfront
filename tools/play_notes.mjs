// Newest changelog entry as JSON {id, en, ru} for Google Play's "What's new" (at most 500 characters each).
import { readFileSync } from 'node:fs';
const load = f => import('data:text/javascript;base64,' + Buffer.from(readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')).toString('base64'));
const { CHANGES } = await load('changelog.js'), { NOTES } = await load('changelog-i18n.js'), tr = new Map(NOTES.map(e => [e[0], { en: e[1], ru: e[2] }])), C = CHANGES[0], o = {};
for (const l of ['id', 'en', 'ru']) {
  const t = x => tr.get(x)?.[l] || x; let s = t(C.title);
  for (const i of C.items) { const n = s + '\n• ' + t(i); if (n.length > 500) break; s = n; }
  o[l] = s.slice(0, 500);
}
console.log(JSON.stringify(o));
