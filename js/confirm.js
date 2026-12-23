// In-game yes/no dialog. window.confirm() shows nothing in the Android WebView (no WebChromeClient dialog
// handler) and returns false at once, so every "are you sure?" button did nothing on the phone.
export function askConfirm(msg, yes = 'Ya', no = 'Batal') {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'cfmWrap';
    d.innerHTML = `<div class="cfm" role="dialog"><p></p><div class="cfmBtns"><button class="cfmNo"></button><button class="cfmYes"></button></div></div>`;
    d.querySelector('p').textContent = msg; d.querySelector('.cfmYes').textContent = yes; d.querySelector('.cfmNo').textContent = no;
    const done = v => { d.remove(); res(v); };
    d.querySelector('.cfmYes').onclick = () => done(true); d.querySelector('.cfmNo').onclick = () => done(false);
    d.onpointerdown = e => { if (e.target === d) done(false); };
    document.body.appendChild(d);
  });
}
