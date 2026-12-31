// Languages. The game is written in Indonesian; English and Russian are put over it where text reaches the screen:
// the page (a MutationObserver) and canvases (fillText / measureText). Game logic and co-op messages never see a translation.
// js/i18n-dict.js holds [Indonesian, English, Russian]: '#' = a number, '{}' = any text (itself translated when known).
import { S, save } from './config.js';
import { DICT } from './i18n-dict.js';
import { NOTES } from './changelog-i18n.js';

export const LANGS = [['id', 'Indonesia'], ['en', 'English'], ['ru', 'Русский']];
const NUM = /\d+(?:[.,]\d+)?/g, TOK = /[\uE000-\uE0FF]/g; // a number stands in the text as one private character
let col = 0, exact = new Map(), upper = new Map(), notes = new Map(), pats = [], cache = new Map(), lit = new Map();
export const lang = () => LANGS[col][0];
export const pick = (id, en, ru) => col === 1 ? en : col === 2 ? ru : id; // for single letters and the like

function build() {
  exact = new Map(); upper = new Map(); pats = []; cache = new Map(); notes = new Map(); lit = new Map(); if (!col) return;
  for (const e of NOTES) notes.set(e[0], e[col]);
  for (const e of DICT) {
    if (!e[0].includes('{}')) { exact.set(e[0], e[col]); upper.set(e[0].toUpperCase(), e[col]);
      const k = e[0].replace(NUM, '#'); if (k !== e[0] && !exact.has(k)) { let i = 0; const n = e[0].match(new RegExp(NUM.source + '|#', 'g')), v = e[col].replace(new RegExp(NUM.source + '|#', 'g'), m => { const j = n.indexOf(m, i); if (j < 0) return m; i = j + 1; return '#'; }); if ((v.match(/#/g) || []).length === n.length) { exact.set(k, v); upper.set(k.toUpperCase(), v); } else lit.set(k, e); } // a row written with its numbers in it
      continue; }
    const src = e[0].split('{}').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/#/g, '[\\uE000-\\uE0FF]')).join('([\\s\\S]*?)');
    pats.push({ re: new RegExp('^' + src + '$'), to: e[col], n: e[0].replace(/\{\}/g, '').length, h: e[0] });
  }
  pats.sort((a, b) => b.n - a.n); // the most specific first
}
const fill = (to, nums, caps) => { let i = 0, j = 0; return to.replace(/#|\{\}/g, m => m === '#' ? nums[i++] ?? '' : caps[j++] ?? ''); };
// s: text with number characters. Returns null when nothing is known about it
function known(s) {
  const hit = exact.get(s.replace(TOK, '#')); if (hit !== undefined) return fill(hit, s.match(TOK) || [], []);
  const L0 = lit.get(s.replace(TOK, '#')); if (L0) return L0[col];
  for (const p of pats) {
    const m = p.re.exec(s); if (!m) continue;
    const nums = []; let k = 0, at = 0; const parts = p.h.split('{}'); // numbers outside the captures, in order
    for (let i = 0; i < parts.length; i++) { const L = parts[i].length; nums.push(...(s.slice(at, at + L).match(TOK) || [])); at += L; if (i < parts.length - 1) at += m[++k].length; }
    return fill(p.to, nums, m.slice(1).map(c => piece(c) ?? c));
  }
  return null;
}
function piece(s, deep = 0) {
  if (!/[A-Za-z]{2}|P[\uE000-\uE0FF]K|^[\uE000-\uE0FF] [a-z]$/.test(s)) return null;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2].replace(/\s+/g, ' '); let r = known(core);
  if (r === null && core === core.toUpperCase()) { const y = upper.get(core.replace(TOK, '#')); if (y !== undefined) r = fill(y, core.match(TOK) || [], []).toUpperCase(); } // titles in capitals
  if (r === null) { const i = core.indexOf(': '); if (i > 0) { const a = known(core.slice(0, i)), z = known(core.slice(i + 2)); if (a !== null && z !== null) r = a + ': ' + z; } } // a heading before a known text
  if (r === null && deep < 4) {
    for (const sep of ['\n', '. ', ' · ', ' — ', ' (', ', ', ': ']) if (m[2].includes(sep)) { // unknown as a whole: piece by piece (a sentence keeps its full stop)
      let any = false; const a = (sep === '. ' ? m[2].replace(/([.!?]) /g, '$1\n').split('\n') : m[2].split(sep)).map(x => { const y = piece(x, deep + 1); if (y !== null) any = true; return y ?? x; }); if (any) { r = a.join(sep === '. ' ? ' ' : sep); break; }
    }
    if (r === null) { const q = /^([^A-Za-z]*)([\s\S]*?)([^A-Za-z]*)$/.exec(core); if (q && (q[1] || q[3]) && q[2]) { const y = known(q[2]); if (y !== null) r = q[1] + y + q[3]; } }
  }
  return r === null ? null : m[1] + r + m[3];
}
export function t(s) {
  if (!col || typeof s !== 'string' || s.length < 2) return s;
  const nt = s.length > 7 && notes.get(s); if (nt) return nt; // update notes: whole texts
  const nums = [], key = s.replace(NUM, m => { nums.push(m); return String.fromCharCode(0xE000 + Math.min(nums.length - 1, 255)); }); if (nums.length > 255) return s;
  let r = cache.get(key); if (r === undefined) { r = piece(key); if (cache.size > 4000) cache.clear(); cache.set(key, r); }
  return r === null ? s : r.replace(TOK, c => nums[c.charCodeAt(0) - 0xE000]);
}

// ---- the page
const was = new WeakMap(), ATTR = ['title', 'placeholder', 'aria-label']; // node -> { o: Indonesian, n: what stands there now }
function text(n) {
  const q = was.get(n), d = n.data; if (q && q.n === d && q.c === col) return; const o = q && q.n === d ? q.o : d, v = t(o);
  if (v !== o || q) was.set(n, { o, n: v, c: col }); if (v !== d) n.data = v;
}
function attrs(el) {
  for (const a of ATTR) { const d = el.getAttribute(a); if (!d) continue; let q = was.get(el); const e = q && q[a], o = e && e.n === d ? e.o : d, v = t(o); if (v === d && !e) continue; if (!q) was.set(el, q = {}); q[a] = { o, n: v }; if (v !== d) el.setAttribute(a, v); }
}
const own = n => n.nodeType === 1 && n.getAttribute && n.getAttribute('translate') === 'no'; // stays as it is written (names of languages)
function walk(root) {
  for (let p = root; p; p = p.parentNode) if (own(p)) return;
  if (root.nodeType === 3) { if (!/^(SCRIPT|STYLE)$/.test(root.parentNode?.nodeName || '')) text(root); return; } if (root.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(root.nodeName)) return;
  attrs(root); const w = document.createTreeWalker(root, 5, { acceptNode: n => /^(SCRIPT|STYLE)$/.test(n.nodeName) || own(n) ? 2 : 1 });
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? text(n) : attrs(n);
}
let obs = null;
export const langHooks = []; // called after another language has been chosen (signs painted on textures)
export function setLang(code, keep) {
  const i = Math.max(0, LANGS.findIndex(l => l[0] === code)), first = !obs; if (!first && i === col) return; col = i; build();
  if (keep) { S.lang = LANGS[i][0]; save(); }
  document.documentElement.lang = LANGS[i][0];
  if (!first || col) walk(document.body);
  if (col && document.fonts) for (const w of [600, 700]) document.fonts.load(`${w} 16px "Barlow Condensed"`, 'Ж').catch(() => {});
  if (!first) { for (const f of langHooks) f(); return; }
  obs = new MutationObserver(L => { if (!col) return; for (const r of L) { if (r.type === 'characterData') text(r.target); else if (r.type === 'attributes') attrs(r.target); else for (const n of r.addedNodes) walk(n); } });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  const P = globalThis.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype; // HUD, map, signs
  if (P) for (const f of ['fillText', 'strokeText', 'measureText']) { const g = P[f]; P[f] = function (s, ...a) { return g.call(this, col ? t(String(s)) : s, ...a); }; }
}
