// Prints the newest changelog entry for the GitHub release notes ("Yang baru:" + one "- item" per line);
// the in-app update prompt reads these lines. Usage: node tools/changelog_notes.mjs
// (loaded as a data: URL so it is an ES module on any Node version, without a package.json "type")
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../js/changelog.js', import.meta.url), 'utf8');
const { CHANGES } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const c = CHANGES[0];
console.log(`Yang baru: ${c.title}\n` + c.items.map(i => '- ' + i).join('\n'));
