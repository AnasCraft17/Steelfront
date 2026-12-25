// "What is new" in the GitHub release text: written by tools/changelog_notes.mjs (CI), read by the in-app update prompt.
// One block per language: a heading, then one "- item" per line. Indonesian comes LAST and nothing may follow it:
// versions up to 0.1.135 take every "- " line after "Yang baru:".
export const HEADS = { en: "What's new:", ru: 'Что нового:', id: 'Yang baru:' };
export function writeNotes(entry, tr) { // tr(text, lang) -> translated text
  return ['en', 'ru', 'id'].map(l => { const f = x => l === 'id' ? x : tr(x, l); return `${HEADS[l]} ${f(entry.title)}\n${entry.items.map(i => '- ' + f(i)).join('\n')}\n`; }).join('\n');
}
export function readNotes(body, lang) { // the items in that language; Indonesian when there is no such block
  const L = String(body || '').split(/\r?\n/).map(l => l.trim()), get = h => { const i = L.findIndex(l => l.startsWith(h)); if (i < 0) return []; const out = []; for (let j = i + 1; j < L.length && L[j].startsWith('- '); j++) out.push(L[j].slice(2)); return out; };
  const a = get(HEADS[lang] || HEADS.id); return a.length ? a : get(HEADS.id);
}
