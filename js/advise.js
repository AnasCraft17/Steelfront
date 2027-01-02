// A weak graphics chip (Helio G100 and below, and the like) under graphics too heavy for it: the lobby asks once whether to change to Low.
// Nothing is changed without the player's yes.
import { S, save, applyPreset } from './config.js';
import { tooHeavy } from './device.js';

export function adviseGfx() {
  if (S.gfxAsked || S.langAsk || !tooHeavy(S.gfx)) return false;
  const el = document.createElement('div'); el.id = 'langPick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Grafik untuk HP ini');
  el.innerHTML = '<div class="box"><h3>Grafik untuk HP ini</h3><p>Chip HP ini lebih lancar dengan grafik Low. Pilihan ini bisa diubah kapan saja di Pengaturan.</p><div class="row"><button class="on" data-a="1"><b>Pakai Low</b><small>Lebih lancar · game dimuat ulang</small></button><button data-a="0"><b>Tetap seperti sekarang</b><small>Gambar lebih bagus, bisa tersendat</small></button></div></div>';
  for (const b of el.querySelectorAll('button')) b.onclick = () => { S.gfxAsked = 1; if (b.dataset.a === '1') { applyPreset('Low'); location.reload(); } else { save(); el.remove(); } };
  document.body.append(el); el.querySelector('.on').focus({ preventScroll: true }); return true;
}
