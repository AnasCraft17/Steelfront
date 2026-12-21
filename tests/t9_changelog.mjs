// Changelog sanity: ids unique and newest first, every entry has a title and items. Run: node tests/t9_changelog.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../js/changelog.js', import.meta.url), 'utf8');
const { CHANGES, unseen } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const fail = m => { console.error('FAIL ' + m); process.exit(1); };
CHANGES.forEach((c, i) => { if (!c.title || !c.items.length) fail('empty entry ' + c.id); if (i && c.id >= CHANGES[i - 1].id) fail('ids not descending at ' + c.id); });
if (unseen(CHANGES[0].id).length) fail('nothing should be new after seeing the newest');
if (unseen(CHANGES[0].id - 1).length !== 1) fail('one new entry expected');
console.log('ok changelog', CHANGES.length, 'entries');
