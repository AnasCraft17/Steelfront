// Where the opened map goes: the largest free square of the screen's right half (else of all of it), as far to the right as possible, over no button, bar or the aim point.
// `taken`: [left, top, right, bottom] in px of everything that must stay free; `now`: where it is already (kept while that is still free)
const over = (x, y, s, L, g) => L.some(q => x < q[2] + g && x + s > q[0] - g && y < q[3] + g && y + s > q[1] - g);
export function freeSquare(W, H, taken, max, min, edge = [6, 6, 6, 6], now = null, gap = 5) {
  if (now && now.s <= max && now.s >= min && now.x >= 0 && now.y >= 0 && now.x + now.s <= W && now.y + now.s <= H && !over(now.x, now.y, now.s, taken, gap)) return now;
  for (const x0 of [Math.max(edge[0], W / 2), edge[0]]) for (let s = Math.floor(max); s >= min; s -= 6) for (let x = W - edge[2] - s; x >= x0; x -= 6) for (let y = edge[1]; y + s <= H - edge[3]; y += 6) if (!over(x, y, s, taken, gap)) return { x, y, s };
  return null;
}
const BARS = '#sysBar,#joyBase,#consBar,#shells,#compass,#topbar>*,#score,#supply,#dmg,#tele';
// what is on the screen just now: every button that can be pressed, the bars, and the aim point with its texts (u: px per unit of the HUD's drawing)
export function takenNow(buttons, W, H, u) {
  const L = [[W / 2 - 78 * u, H / 2 - 62 * u, W / 2 + 78 * u, H / 2 + 78 * u]], add = e => { if (!e || e.classList.contains('hid') || e.closest('.hidden')) return; const r = e.getBoundingClientRect(); if (r.width > 1 && r.height > 1) L.push([r.left, r.top, r.right, r.bottom]); };
  Object.values(buttons || {}).forEach(add); document.querySelectorAll(BARS).forEach(add); return L;
}
