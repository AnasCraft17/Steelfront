// The tech tree's screen: pictures of all vehicles in columns, joined by lines; a panel beside it with what the chosen one can do and costs.
import { S as CFG, save } from './config.js';
import { NODES, COLS, ROWS, stateOf, unlock } from './tech.js';
import { AMMO } from './tank.js';
import { ENGINES, builderModel, sanitizeBP, newBlueprint } from './builder.js';
import { FACTS } from './techfacts.js';
import { askConfirm } from './confirm.js';
const $ = id => document.getElementById(id), W = 128, H = 105, GX = 30, GY = 10, num = n => n.toLocaleString(CFG.lang === 'en' ? 'en-GB' : CFG.lang === 'ru' ? 'ru-RU' : 'id-ID');
const ZMAX = 2;
// the raw figures of a vehicle as it comes: weight, power, gun, penetration, reload, front armour (js/techfacts.js holds them ready, made by tools/techfacts.mjs)
export function rawFacts(id, mat) { const m = builderModel(sanitizeBP(newBlueprint(id)), mat).prof, s = m.design.stats, gun = !s.noGun && !m.rocket && !m.howitzer; return [+s.massT.toFixed(2), Math.round(s.kW * 1.36), s.gunName, gun ? Math.round(AMMO.APFSDS.pen(0, 1650) * s.penMul.APFSDS) : null, s.noGun ? null : +s.reload.toFixed(2), s.losHull, m.design.bp.eng]; }
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };

export class TechTree {
  constructor(g) { this.g = g; this.sel = null; this.facts = new Map(); this.z = 1; this.touch(); }
  get open() { return !$('scrTech').classList.contains('hidden'); }
  show() {
    const V = this.g.allTanks(); this.V = Object.fromEntries(V.map(v => [v.id, v])); const cur = V.find(v => v.on);
    if (!NODES[this.sel]) this.sel = cur && NODES[cur.id] ? cur.id : 't34';
    this.stop(); this.z = +CFG.techZoom || 1; this.draw(); const b = $('techMap').querySelector('.sel'); if (b) b.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  // ---- zoom: two fingers, the buttons above, or Ctrl + wheel; the point under the fingers stays where it is ----
  // as far out as the whole tree fits in, but never so small that the pictures cannot be told apart
  get zMin() { const m = $('techMap'); return Math.min(1, Math.max(0.3, Math.min((m.clientWidth - 6) / this.w, (m.clientHeight - 20) / this.h))); }
  zoomTo(z, x, y) {
    const map = $('techMap'), box = $('techBox'); if (!box) return; const M = map.getBoundingClientRect(), a = box.getBoundingClientRect(); x ??= M.left + map.clientWidth / 2; y ??= M.top + map.clientHeight / 2;
    const u = (x - a.left) / this.z, v = (y - a.top) / this.z; this.size(z); const b = box.getBoundingClientRect(); map.scrollLeft += b.left + u * this.z - x; map.scrollTop += b.top + v * this.z - y;
  }
  size(z) {
    const box = $('techBox'), lo = this.zMin; z = Math.min(ZMAX, Math.max(lo, z)); if (Math.abs(z - 1) < 0.03) z = 1; this.z = z; box.style.transform = z === 1 ? '' : `scale(${z})`; box.parentNode.style.width = this.w * z + 'px'; box.parentNode.style.height = this.h * z + 'px';
    $('techPct').textContent = Math.round(z * 100) + '%'; $('techOut').disabled = z <= lo + 1e-3; $('techIn').disabled = z >= ZMAX - 1e-3;
  }
  keep() { if (CFG.techZoom !== this.z) { CFG.techZoom = this.z; save(); } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  // the map is moved here by hand: a browser that has begun to scroll with one finger does not hand over the second one
  touch() {
    const map = $('techMap'), F = new Map(), hold = on => { const b = $('techBox'); if (b) b.style.willChange = on ? 'transform' : ''; }; let want = 0, g = null, // (hold: while two fingers pull, the finished picture is stretched; it is drawn sharp when they let go)
      vx = 0, vy = 0, last = 0, moved = false;
    const begin = () => { const p = [...F.values()]; g = p.length ? { n: p.length, x: p[0].x, y: p[0].y, l: map.scrollLeft, t: map.scrollTop } : null; if (p.length > 1) { const r = $('techBox').getBoundingClientRect(), [a, b] = p; g.d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); g.z = this.z; g.u = ((a.x + b.x) / 2 - r.left) / this.z; g.v = ((a.y + b.y) / 2 - r.top) / this.z; } };
    map.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') moved = false; if (e.pointerType === 'mouse' || F.size > 1) return; this.stop(); vx = vy = 0; last = e.timeStamp; moved = F.size > 0; F.set(e.pointerId, { x: e.clientX, y: e.clientY }); begin(); });
    map.addEventListener('pointermove', e => {
      const q = F.get(e.pointerId); if (!q || !g) return; const dt = Math.max(1, e.timeStamp - last), k = Math.min(1, dt / 40);
      if (F.size === 1) { vx += ((q.x - e.clientX) / dt - vx) * k; vy += ((q.y - e.clientY) / dt - vy) * k; } last = e.timeStamp; q.x = e.clientX; q.y = e.clientY; if (Math.hypot(q.x - g.x, q.y - g.y) > 9) moved = true;
      this.busyT = performance.now(); if (!want) want = requestAnimationFrame(() => { want = 0; move(); }); // (a screen reports a finger more often than it shows a picture)
    });
    const move = () => {
      if (!g || !F.size) return; const q = [...F.values()][0]; if (F.size === 1) { map.scrollLeft = g.l + g.x - q.x; map.scrollTop = g.t + g.y - q.y; return; }
      if (g.d === undefined) return; hold(true); const [a, b] = [...F.values()], x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; this.size(g.z * Math.hypot(a.x - b.x, a.y - b.y) / g.d); const r = $('techBox').getBoundingClientRect(); map.scrollLeft += r.left + g.u * this.z - x; map.scrollTop += r.top + g.v * this.z - y;
    };
    const end = e => {
      if (!F.has(e.pointerId)) return; if (want) { cancelAnimationFrame(want); want = 0; move(); } F.delete(e.pointerId); this.busyT = performance.now(); if (F.size < 2) hold(false); const two = g && g.n > 1; begin(); if (two) { vx = vy = 0; this.keep(); return; } if (e.type !== 'pointerup' || e.timeStamp - last > 90 || Math.hypot(vx, vy) < 0.15) return;
      let t0 = performance.now(), x = map.scrollLeft, y = map.scrollTop; const run = t => { const h = Math.min(50, Math.max(0, t - t0)), f = Math.exp(-h / 325); t0 = t; this.busyT = performance.now(); map.scrollLeft = x += vx * h; map.scrollTop = y += vy * h; vx *= f; vy *= f; this.raf = this.open && Math.hypot(vx, vy) > 0.02 ? requestAnimationFrame(run) : 0; }; this.raf = requestAnimationFrame(run); // (runs on a little)
    };
    map.addEventListener('click', e => { if (moved && (e.detail || !e.isTrusted)) { e.stopPropagation(); e.preventDefault(); } }, true); // (the end of a drag or pinch picks no vehicle; input.js clicks for a second finger)
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, end);
    map.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); this.zoomTo(this.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004), e.clientX, e.clientY); this.keep(); }, { passive: false });
    for (const [id, f] of [['techOut', () => this.z / 1.25], ['techIn', () => this.z * 1.25], ['techPct', () => 1]]) $(id).onclick = () => { this.g.audio.click(); this.stop(); this.zoomTo(f()); this.keep(); };
    addEventListener('resize', () => { if (this.open) this.size(this.z); });
  }
  draw() {
    const map = $('techMap'), pos = n => [n.col * (W + GX), n.row * (H + GY)], w = COLS * (W + GX) - GX, h = ROWS * (H + GY) - GY, pics = []; this.w = w; this.h = h;
    $('techXp').textContent = num(CFG.profile.xp); $('techCr').textContent = num(CFG.profile.cr || 0);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('aria-hidden', 'true');
    for (const n of Object.values(NODES)) if (n.from) {
      const [x, y] = pos(n), [px, py] = pos(NODES[n.from]), p = document.createElementNS(svg.namespaceURI, 'path'), x0 = px + W, m = x0 + GX / 2; // along the row of the one before, then up or down in the gap
      p.setAttribute('d', `M${x0} ${py + H / 2}H${m}V${y + H / 2}H${x}`); p.setAttribute('class', stateOf(CFG, n.from) === 'own' ? 'on' : ''); svg.append(p);
    }
    const box = el('div'); box.id = 'techBox'; box.style.width = w + 'px'; box.style.height = h + 'px'; box.append(svg);
    for (const n of Object.values(NODES)) {
      const v = this.V[n.id], st = stateOf(CFG, n.id), b = el('button', 'tn ' + st + (this.sel === n.id ? ' sel' : '')), [x, y] = pos(n), pic = el('span', 'pic'); b.dataset.t = n.id;
      b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.width = W + 'px'; b.style.height = H + 'px';
      b.append(pic, el('b', '', v.name), el('small', '', st === 'own' ? (v.on ? 'Dipakai' : 'Dimiliki') : `${num(n.xp)} XP · ${num(n.cr)} Kr`));
      b.onclick = () => { this.g.audio.click(); this.sel = n.id; for (const e of box.querySelectorAll('.tn')) e.classList.toggle('sel', e === b); this.side(); };
      box.append(b); pics.push([v, pic]);
    }
    const pad = el('div'), sl = map.scrollLeft, st = map.scrollTop; pad.id = 'techPad'; pad.append(box); map.replaceChildren(pad); this.size(this.z); map.scrollLeft = sl; map.scrollTop = st; this.pics(pics); this.side();
  }
  // the pictures: all at once, those in the player's own paint follow one at a time where they are not there yet (tankpics.js)
  // Small ones, and the dark grey ones of the locked vehicles ready made: a hundred CSS filters were more than a small phone's graphics chip can do.
  // Drawing one builds a whole vehicle: only for those the player has, and never while a finger moves the map.
  pics(L) {
    const id = this.run = {}, own = L.filter(q => stateOf(CFG, q[0].id) === 'own'), w = v => v.id === this.sel ? 0 : v.on ? 1 : 2; for (const [v, e] of L) if (stateOf(CFG, v.id) !== 'own') this.g.pics.small(v.id, e, stateOf(CFG, v.id) === 'locked');
    this.g.pics.fill(own.sort((a, b) => w(a[0]) - w(b[0])), () => this.run === id && this.open, k => { if (k === this.sel) this.sidePic(); }, () => performance.now() - (this.busyT || 0) < 900, true);
  }
  sidePic() { this.g.pics.put(this.V[this.sel], $('techSide').querySelector('.pic')); }
  // the figures of the vehicle as it comes, from its blueprint
  fact(id) {
    if (this.facts.has(id)) return this.facts.get(id); let l = [];
    try {
      const [t, , name, pen, rel, los, eng] = FACTS[id] || rawFacts(id, this.g.models.b.parts.hull.geos[0].mat), f1 = x => num(Math.round(x * 10) / 10); // (building the vehicle just to read them held a small phone up for a second)
      l = [['Massa', f1(t) + ' t'], ['Mesin', ENGINES[eng].name], ['Massa mesin', `${/perkiraan/.test(ENGINES[eng].note) ? '± ' : ''}${Math.round(ENGINES[eng].t * 1000)} kg`], /* (its power stands in its name) */ ['Senjata', name], ...(pen === null ? [] : [['Tembus', `${num(pen)} mm`]]), ...(rel === null ? [] : [['Isi ulang', f1(rel) + ' s']]), ['Armor depan', `${num(los)} mm`]];
    } catch (e) { console.warn('figures of ' + id, e); }
    this.facts.set(id, l); return l;
  }
  side() {
    const n = NODES[this.sel], v = this.V[n.id], st = stateOf(CFG, n.id), S = $('techSide'), tb = el('div', 'facts'), act = el('div', 'act');
    const fill = () => { for (const [k, t] of this.fact(n.id)) tb.append(el('span', '', k), el('b', '', t)); }; if (FACTS[n.id] || this.facts.has(n.id)) fill(); else setTimeout(() => { if (this.open && tb.isConnected) fill(); }, 40); // (worked out from its blueprint: after the page stands)
    const btn = (t, fn, pri) => { const b = el('button', 'mbtn' + (pri ? ' pri' : ''), t); if (fn) b.onclick = fn; else b.disabled = true; act.append(b); };
    if (st === 'own') { if (v.on) btn('Sedang dipakai'); else btn('Pakai kendaraan ini', () => this.use(n.id), true); btn('Buka garasi', () => { if (!v.on) this.use(n.id); this.g.openGarage(); }); }
    else {
      const p = CFG.profile, miss = [p.xp < n.xp && `${num(n.xp - p.xp)} XP`, (p.cr || 0) < n.cr && `${num(n.cr - (p.cr || 0))} Kr`].filter(Boolean);
      act.append(el('p', 'note', st === 'locked' ? `Buka ${this.V[n.from].name} lebih dulu` : st === 'poor' ? `Masih kurang ${miss.join(' + ')}` : 'Siap dibuka'));
      btn(`Buka · ${num(n.xp)} XP + ${num(n.cr)} Kr`, st === 'open' ? () => this.buy(n.id) : null, true);
    }
    const pic = el('span', 'pic'); S.replaceChildren(pic, el('h3', '', v.name), el('p', 'note', n.land), act, tb); this.sidePic();
  }
  async buy(id) {
    const n = NODES[id]; if (!await askConfirm(`Buka ${this.V[id].name} dengan ${num(n.xp)} XP dan ${num(n.cr)} Kr?`, 'Buka') || !unlock(CFG, id)) return;
    save(); this.g.audio.click(); this.draw();
  }
  use(id) { this.g.pickVehicle(id); save(); this.g.audio.click(); this.V = Object.fromEntries(this.g.allTanks().map(v => [v.id, v])); this.draw(); }
}
