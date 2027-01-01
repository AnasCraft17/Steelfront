// The buttons of the recovery vehicles, bottom centre: crane up / down, cable, plough; with the crane up also the hook, the jib and take / put.
// Keys: L crane, I cable, 9 plough, 0 take / put, [ ] hook, Page Up / Down jib
const CSS = `#reco{position:absolute;left:calc(50% - 276*var(--u));bottom:calc(var(--si-b) + 10*var(--u));display:flex;flex-direction:column;align-items:flex-start;gap:calc(5*var(--u));z-index:6;pointer-events:none}
#reco.hidden{display:none}#reco .st{font-size:calc(13*var(--u));color:#e8e6da;text-shadow:0 1px 2px #000,0 0 4px #000;min-height:calc(16*var(--u));white-space:nowrap}
#reco .rw{display:flex;gap:calc(6*var(--u))}#reco button{pointer-events:auto;touch-action:none;min-width:calc(62*var(--u));height:calc(46*var(--u));padding:0 calc(7*var(--u));font-family:inherit;font-weight:600;font-size:calc(14*var(--u));line-height:1.1;color:#eceade;background:rgba(18,21,18,.62);border:1px solid rgba(255,255,255,.28);border-radius:calc(4*var(--u));white-space:nowrap}
#reco button.on{background:rgba(160,128,42,.8);border-color:#e4c873}#reco button.gone{display:none}`;
const B = [['up', 'spade', 'Derek'], ['tow', 'tow', 'Kabel'], ['blade', 'blade', 'Bilah'], ['hu', 0, 'Kait ▲', 'hoist', 1], ['hd', 0, 'Kait ▼', 'hoist', -1], ['xo', 0, 'Lengan +', 'ext', 1], ['xi', 0, 'Lengan −', 'ext', -1], ['grab', 'grab', 'Ambil'], ['ag', 'autogun', 'Gunner otomatis']];
import { S as CFG } from './config.js';
const KEYS = { BracketRight: ['hoist', 1], BracketLeft: ['hoist', -1], PageUp: ['ext', 1], PageDown: ['ext', -1] };
export class RecoPanel {
  constructor(g) {
    this.g = g; this.held = {}; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); const r = this.el = document.createElement('div'); r.id = 'reco'; r.className = 'hidden'; r.innerHTML = '<div class="st"></div><div class="rw a"></div><div class="rw b"></div>'; document.getElementById('ctl').appendChild(r); this.st = r.firstChild; this.b = {};
    for (const [id, act, name, ax, v] of B) { const e = document.createElement('button'); e.textContent = name; e.dataset.reco = id; r.children[ax ? 1 : 2].appendChild(e); this.b[id] = e;
      e.addEventListener('pointerdown', q => { q.preventDefault(); q.stopPropagation(); try { e.setPointerCapture(q.pointerId); } catch (_) { /* a made-up pointer */ } if (act) g.input.press(act); else { this.held[id] = [ax, v]; e.classList.add('on'); } }); const up = () => { if (!act) { delete this.held[id]; e.classList.remove('on'); } }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, up); }
  }
  update() {
    const g = this.g, P = g.player, r = P && P.rc, on = !!(r && P.alive && g.running && g.view !== 'free'); if (this.on !== on) { this.on = on; this.el.classList.toggle('hidden', !on); if (!on) this.held = {}; } if (!on) { if (r) Object.assign(r.in, { slew: 0, luff: 0, hoist: 0, ext: 0 }); return; }
    const I = r.in, up = r.want && r.up >= 1, d = g.input.driveOut; I.hoist = I.ext = 0; for (const [a, v] of [...Object.values(this.held), ...Object.entries(KEYS).filter(([k]) => g.input.keys.has(k)).map(e => e[1])]) I[a] = v; I.slew = up && Math.abs(d.x) > 0.12 ? d.x : 0; I.luff = up && Math.abs(d.y) > 0.12 ? d.y : 0;
    if ((this.t = (this.t || 0) - 1) > 0) return; this.t = 6; const s = g.recovery.text(P); if (this.s !== s) this.st.textContent = this.s = s; const set = (k, t, act, vis) => { const e = this.b[k], q = t + act + vis; if (e._q === q) return; e._q = q; e.textContent = t; e.classList.toggle('on', !!act); e.classList.toggle('gone', !vis); };
    set('up', r.want ? 'Bereskan derek' : 'Pasang derek', r.want, true); set('tow', r.tow ? 'Lepas kabel' : 'Kaitkan kabel', !!r.tow, !r.want); set('blade', r.bladeWant ? 'Naikkan bilah' : 'Turunkan bilah', r.bladeWant, !!r.A.blade && !r.want); set('grab', r.load ? 'Turunkan muatan' : r.job ? 'Hentikan' : 'Ambil / perbaiki', !!r.load, up); set('ag', 'Gunner otomatis', CFG.autoGun !== false, (r.want || !!r.tow) && !!P.M.mgun); for (const k of ['hu', 'hd']) set(k, this.b[k].textContent, this.b[k].classList.contains('on'), up); for (const k of ['xo', 'xi']) set(k, this.b[k].textContent, this.b[k].classList.contains('on'), up && r.A.ext > 0);
  }
}
