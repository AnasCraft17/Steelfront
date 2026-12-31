// The tech tree's screen: pictures of all vehicles in columns, joined by lines; a panel beside it with what the chosen one can do and costs.
import { S as CFG, save } from './config.js';
import { NODES, COLS, ROWS, stateOf, unlock } from './tech.js';
import { AMMO } from './tank.js';
import { builderModel, sanitizeBP, newBlueprint } from './builder.js';
import { askConfirm } from './confirm.js';
const $ = id => document.getElementById(id), W = 128, H = 105, GX = 30, GY = 10, num = n => n.toLocaleString(CFG.lang === 'en' ? 'en-GB' : CFG.lang === 'ru' ? 'ru-RU' : 'id-ID');
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };

export class TechTree {
  constructor(g) { this.g = g; this.sel = null; this.facts = new Map(); }
  get open() { return !$('scrTech').classList.contains('hidden'); }
  show() {
    const V = this.g.allTanks(); this.V = Object.fromEntries(V.map(v => [v.id, v])); const cur = V.find(v => v.on);
    if (!NODES[this.sel]) this.sel = cur && NODES[cur.id] ? cur.id : 't34';
    this.draw(); const b = $('techMap').querySelector('.sel'); if (b) b.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  draw() {
    const map = $('techMap'), pos = n => [n.col * (W + GX), n.row * (H + GY)], w = COLS * (W + GX) - GX, h = ROWS * (H + GY) - GY, pics = [];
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
    map.replaceChildren(box); this.pics(pics); this.side();
  }
  // the pictures: all at once, those in the player's own paint follow one at a time where they are not there yet (tankpics.js)
  pics(L) { const id = this.run = {}, w = v => v.id === this.sel ? 0 : v.on ? 1 : stateOf(CFG, v.id) === 'own' ? 2 : 3; L.sort((a, b) => w(a[0]) - w(b[0])); /* (the player's own first) */ this.g.pics.fill(L, () => this.run === id && this.open, k => { if (k === this.sel) this.sidePic(); }); }
  sidePic() { this.g.pics.put(this.V[this.sel], $('techSide').querySelector('.pic')); }
  // the figures of the vehicle as it comes, from its blueprint
  fact(id) {
    if (this.facts.has(id)) return this.facts.get(id); let l = [];
    try {
      const m = builderModel(sanitizeBP(newBlueprint(id)), this.g.models.b.parts.hull.geos[0].mat).prof, s = m.design.stats, f1 = x => num(Math.round(x * 10) / 10), gun = !s.noGun && !m.rocket && !m.howitzer;
      l = [['Massa', f1(s.massT) + ' t'], ['Tenaga', `${num(Math.round(s.kW * 1.36))} hp`], ['Senjata', s.gunName], ...(gun ? [['Tembus', `${num(Math.round(AMMO.APFSDS.pen(0, 1650) * s.penMul.APFSDS))} mm`]] : []), ...(s.noGun ? [] : [['Isi ulang', f1(s.reload) + ' s']]), ['Armor depan', `${num(s.losHull)} mm`]];
    } catch (e) { console.warn('figures of ' + id, e); }
    this.facts.set(id, l); return l;
  }
  side() {
    const n = NODES[this.sel], v = this.V[n.id], st = stateOf(CFG, n.id), S = $('techSide'), tb = el('div', 'facts'), act = el('div', 'act');
    const fill = () => { for (const [k, t] of this.fact(n.id)) tb.append(el('span', '', k), el('b', '', t)); }; if (this.facts.has(n.id)) fill(); else setTimeout(() => { if (this.open && tb.isConnected) fill(); }, 40); // (worked out from its blueprint: after the page stands)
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
