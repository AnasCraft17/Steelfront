// Prints the newest changelog entry in every language for the GitHub release notes (format: js/relnotes.js);
// the in-app update prompt reads these lines. Usage: node tools/changelog_notes.mjs
// (loaded as data: URLs so they are ES modules on any Node version, without a package.json "type")
import { readFileSync } from 'node:fs';
const load = f => import('data:text/javascript;base64,' + Buffer.from(readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')).toString('base64'));
const { CHANGES } = await load('changelog.js'), { NOTES } = await load('changelog-i18n.js'), { writeNotes } = await load('relnotes.js');
const tr = new Map(NOTES.map(e => [e[0], { en: e[1], ru: e[2] }]));
console.log(writeNotes(CHANGES[0], (x, l) => tr.get(x)?.[l] || x));
