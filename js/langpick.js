// The first start: the player chooses the language before anything else. Shown until a choice was made (S.langAsk, set in
// config.js when there is no saved game yet); later it is changed in the main menu or under Settings.
import { S, save } from './config.js';
import { LANGS, setLang } from './i18n.js';

const HELLO = { id: 'Selamat datang, Komandan!', en: 'Welcome, Commander!', ru: 'Добро пожаловать, командир!' };
export function pickLang(done) {
  if (!S.langAsk) return false;
  const el = document.createElement('div'); el.id = 'langPick'; el.setAttribute('translate', 'no'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Pilih bahasa / Choose your language / Выберите язык');
  el.innerHTML = `<div class="box"><h3>Pilih bahasa</h3><p>Choose your language · Выберите язык</p><div class="row">${LANGS.map(([k, n]) => `<button data-lang="${k}" lang="${k}"><b>${n}</b><small>${HELLO[k]}</small></button>`).join('')}</div></div>`;
  for (const b of el.querySelectorAll('button')) { b.classList.toggle('on', b.dataset.lang === S.lang); // the phone's language is marked
    b.onclick = () => { setLang(b.dataset.lang, true); S.lang = b.dataset.lang; S.langAsk = 0; save(); el.remove(); done && done(S.lang); }; }
  document.body.append(el); (el.querySelector('.on') || el.querySelector('button')).focus({ preventScroll: true }); return true;
}
