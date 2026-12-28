// Line icons for the on-screen buttons (24 x 24, drawn in the button's own colour)
const P = {
  cam: '<path d="M3 8.2h4l1.6-2.4h6.8L17 8.2h4v10.6H3z"/><circle cx="12" cy="13.2" r="3.4"/>',
  ir: '<path d="M8.6 13.6V5.2a2.1 2.1 0 0 1 4.2 0v8.4a4 4 0 1 1-4.2 0z"/><path d="M10.7 9v7.6"/><circle cx="10.7" cy="17" r="1.3" fill="currentColor"/><path d="M16.4 5.5h3.6M16.4 9h2.6M16.4 12.5h3.6"/>',
  drone: '<rect x="9" y="9.6" width="6" height="4.8" rx="1.2"/><path d="M9.3 10.3 5.5 7M14.7 10.3 18.5 7M9.3 13.7l-3.8 3.3M14.7 13.7l3.8 3.3"/><path d="M2.5 7h6M15.5 7h6M2.5 17h6M15.5 17h6"/>',
  sight: '<circle cx="12" cy="12" r="7"/><path d="M12 2.5v6M12 15.5v6M2.5 12h6M15.5 12h6"/><circle cx="12" cy="12" r=".9" fill="currentColor"/>',
  arty: '<path d="M3.5 18.5C5 8 13.5 4.5 18 12.5" stroke-dasharray="2.6 2"/><path d="m18.6 8.6-.4 4.3-4-1.5"/><ellipse cx="18" cy="18" rx="4" ry="2"/><path d="M18 14.8v3.2"/>',
  back: '<path d="M9 5 4 10l5 5"/><path d="M4 10h10a5.5 5.5 0 0 1 0 11h-4"/>',
  zoom: '<circle cx="10.3" cy="10.3" r="6.3"/><path d="m15 15 6 6M10.3 7.4v5.8M7.4 10.3h5.8"/>',
  engine: '<path d="M6.5 9h2.8l1.7-1.8h4.5L18 9.7v2h1.8V10H22v8h-2.2v-1.8H18V19H10l-2.3-2.5H6.5zM6.5 12.8H3M3 10v5.6M12.8 7.2V4.5M10 4.5h5.6"/>',
  cmdIn: '<circle cx="8.6" cy="6" r="2.6"/><path d="M3.8 16v-1.8a4.8 4.8 0 0 1 9.6 0V16"/><path d="M2 16.5h5M10.2 16.5h5M2 20h13.2"/><path d="M19 5v9M16 11.2l3 3 3-3"/>',
  cmdOut: '<circle cx="8.6" cy="6" r="2.6" stroke-dasharray="1.7 1.3"/><path d="M3.8 16v-1.8a4.8 4.8 0 0 1 9.6 0V16" stroke-dasharray="1.7 1.3"/><path d="M2 16.5h13.2M2 20h13.2"/><path d="M19 14V5M16 7.8l3-3 3 3"/>',
  spadeDn: '<path d="M2.5 6.5h11v5.5h-11z"/><circle cx="5.6" cy="15" r="2.4"/><circle cx="11" cy="15" r="2.4"/><path d="m13.5 10.5 4 8.5M14.8 20.5h6"/><path d="M19.5 4.5v7M17 9l2.5 2.5L22 9"/>',
  spadeUp: '<path d="M2.5 6.5h11v5.5h-11z"/><circle cx="5.6" cy="15" r="2.4"/><circle cx="11" cy="15" r="2.4"/><path d="m13.5 10.5 4 8.5M14.8 20.5h6" stroke-dasharray="1.7 1.3"/><path d="M19.5 12V4.5M17 7l2.5-2.5L22 7"/>',
  fire: '<path d="M12 2.4c2.3 2.2 3.4 5 3.4 8.1v6.3H8.6v-6.3c0-3.1 1.1-5.9 3.4-8.1z"/><path d="M8.6 10.6h6.8M7.6 16.8h8.8v3H7.6z"/><path d="M4.6 5.6 3 4M4 10H1.8M19.4 5.6 21 4M20 10h2.2"/>',
  mg: '<path d="M2.5 9.5h12v3.2h-12zM14.5 11.1H22M17 9.6v3M5 12.7l-1 4.8M9.5 12.7l-3 6.3M9.5 12.7l3 6.3M6.5 9.5V7h4v2.5"/>',
  look: '<path d="M2 12c2.7-4.3 6-6.4 10-6.4s7.3 2.1 10 6.4c-2.7 4.3-6 6.4-10 6.4S4.7 16.3 2 12z"/><circle cx="12" cy="12" r="3.1"/>',
  smoke: '<path d="M6.5 18.5a4 4 0 0 1-.4-8 5 5 0 0 1 9.3-2.1 4.3 4.3 0 0 1 2.4 8.2"/><path d="M9.5 18.5a2.8 2.8 0 1 1 3.8-3.8M13.5 20.5h5M10 21.5h.1M7 14.5h.1"/>',
  rocket: '<path d="M14 4.5c2-1.4 4.2-1.9 6-1.5.4 1.8-.1 4-1.5 6l-7.3 7.3-4.5-4.5z"/><path d="M9 9.5 5 10l-2 3 3.7-.8M14.5 15l-.5 4-3 2 .8-3.7M6 16l-3 5 5-3"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
  gearUp: '<circle cx="9" cy="13.5" r="3"/><path d="M9 7.5v2M9 17.5v2M3 13.5h2M13 13.5h2M4.8 9.3l1.4 1.4M11.8 16.3l1.4 1.4M4.8 17.7l1.4-1.4M11.8 10.7l1.4-1.4M18.5 4v7M15 7.5h7"/>',
  gearDown: '<circle cx="9" cy="13.5" r="3"/><path d="M9 7.5v2M9 17.5v2M3 13.5h2M13 13.5h2M4.8 9.3l1.4 1.4M11.8 16.3l1.4 1.4M4.8 17.7l1.4-1.4M11.8 10.7l1.4-1.4M15 7.5h7"/>',
  ext: '<path d="M8 10.5a3 3 0 0 1 6 0V21H8zM11 7.5V5M8.5 5H14l4 2.5M8 5C5.5 5.5 4.5 7.5 4.5 10.5M8 14h6M8 17.5h6"/>',
  repair: '<path d="M20.5 6.8a5 5 0 0 1-6.7 5.7L7 19.3a2 2 0 0 1-2.8-2.8L11 9.7A5 5 0 0 1 16.7 3L13.9 5.8l.6 3.2 3.2.6z"/>',
  med: '<rect x="3" y="6.5" width="18" height="13.5" rx="1.8"/><path d="M8.5 6.5V4h7v2.5M12 9.8v7M8.5 13.3h7"/>',
  home: '<path d="M4 11a8 8 0 1 1 1.5 6"/><path d="M3.5 5.5V11H9"/>',
  place: '<path d="M12 21c-4.5-5-6.5-8.3-6.5-11.3a6.5 6.5 0 0 1 13 0c0 3-2 6.3-6.5 11.3z"/><circle cx="12" cy="9.7" r="2.3"/>',
  target: '<path d="M2.5 13.5h19l-2 4.5h-15zM6.5 13.5l1.3-4.5h7l1.2 4.5M14.9 10.8H22"/><path d="M7 18v.1M12 18v.1M17 18v.1"/>',
  count: '<rect x="3" y="4" width="7" height="7" rx="1"/><rect x="14" y="4" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M17.5 14v7M14 17.5h7"/>',
  move: '<path d="M4 8h13M13.5 4.5 17 8l-3.5 3.5M20 16H7M10.5 12.5 7 16l3.5 3.5"/>',
  dist: '<path d="M3 6v12M21 6v12M3 12h18M7 8.5 3.5 12 7 15.5M17 8.5l3.5 3.5-3.5 3.5"/>',
  angle: '<path d="M20 19H4L15 5"/><path d="M12.5 19a8.5 8.5 0 0 0-3.2-6.6"/>',
  order: '<path d="m12 3 3 5H9zM5.5 13l3 5h-6zM18.5 13l3 5h-6z"/>',
  gap: '<path d="M12 3v18M8.5 6.5 12 3l3.5 3.5M8.5 17.5 12 21l3.5-3.5M4 12h4M16 12h4"/>',
  clear: '<path d="M4 6.5h16M9 6.5V4h6v2.5M6.5 6.5l1 14h9l1-14M10.3 10.5v6M13.7 10.5v6"/>',
  grip: '<path d="M9 6v.1M15 6v.1M9 12v.1M15 12v.1M9 18v.1M15 18v.1" stroke-width="3"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
};
// puts icon k into a button; name is what it does, for screen readers (translated by i18n.js)
export function setIcon(el, k, name, n = '') { // n: a count under it
  const t = k + '|' + n; if (el._t === t) return; el._t = t; el.classList.add('ic'); el.setAttribute('aria-label', name);
  el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>${n === '' ? '' : `<small>${n}</small>`}`;
}
