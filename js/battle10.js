// 10 vs 10: two teams of ten. Every place not taken by a player is driven by the AI, and every place (player or AI)
// has three tanks. A player picks one of the owned vehicles for each of them; artillery starts far behind the line.
// The host (or the single player) runs the places; a client only keeps its own number of tanks left and the panel.
import { classTabs, noTabs } from './classes.js';
import { AI } from './ai.js';
import { save } from './config.js';
export const SIZE = 10, LIVES = 3, TIME = 15 * 60;
const BOT_RESPAWN = 10, PICK_WAIT = 5, PICK_AUTO = 20;
const NAMES = ['Alfa', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliett', 'Kilo', 'Lima', 'Mike', 'November', 'Oscar', 'Papa', 'Quebec', 'Romeo', 'Sierra', 'Tango'];
const $ = id => document.getElementById(id);
export const newPlaces = () => Array.from({ length: SIZE * 2 }, (_, i) => ({ team: i < SIZE ? 0 : 1, lives: LIVES, who: 'ai', tank: null, wait: 0, name: NAMES[i] + ' AI' }));
export const tanksLeft = (S, team) => S.reduce((a, s) => a + (s.team === team ? s.lives : 0), 0);
// the team with fewer players; the place a new player takes over: the AI place with the most tanks left
export const teamToJoin = S => { const n = [0, 0]; for (const s of S) if (s.who !== 'ai') n[s.team]++; return n[1] < n[0] ? 1 : 0; };
export function placeToJoin(S, team) { let b = null; for (const s of S) if (s.team === team && s.who === 'ai' && (!b || s.lives > b.lives)) b = s; return b; }
// 0 / 1: that team has won, -1: draw, null: goes on. Out of tanks loses; at the end of the time more tanks left wins, then more kills
export function result(S, score, timeUp) {
  const a = tanksLeft(S, 0), b = tanksLeft(S, 1);
  if (!a || !b) return a ? 0 : b ? 1 : -1;
  return !timeUp ? null : a !== b ? (a > b ? 0 : 1) : score[0] !== score[1] ? (score[0] > score[1] ? 0 : 1) : -1;
}

export class Battle10 {
  constructor(g, client) {
    this.g = g; this.client = client; this.S = client ? [] : newPlaces(); this.lives = LIVES; this.seen = new Map(); this.pickT = 0; this.downT = 0; this.specT = null; this.fillT = 0;
    this.hide();
  }
  // ------------- host
  start() { const s = this.S[0]; s.who = 'me'; s.tank = this.g.player; this.fill(true); }
  slotOf(t) { return this.S.find(s => s.tank === t); }
  peerSlot(peer) { return this.S.find(s => s.who === peer); }
  fill(now) { // an AI crew for every free place; at most one new tank per call while the battle runs (no stutter)
    for (const s of this.S) {
      if (s.who !== 'ai' || s.lives <= 0 || (s.tank && s.tank.alive) || s.wait > 0) continue;
      if (s.tank) this.g.removeTank(s.tank);
      const g = this.g, b = g.teamBase(s.team, 0), kind = g.enemyType(), pre = kind !== 'b' ? kind : null;
      const t = s.tank = g.spawnTank({ team: s.team, x: b.x, z: b.z, yaw: b.yaw, camo: s.team ? 'enemy' : 'nato', model: pre ? 'c' : 'b', preset: pre || undefined, name: s.name, load: { APFSDS: 24, HEAT: 10, HE: 6, SMOKE: 0 } });
      t.manual = false; const ai = new AI(g, t, { skill: s.team || g.coop.active ? g.diff : 1 }); t.ai = ai; g.ais.push(ai);
      if (!now) return;
    }
  }
  down(t) { // a tank is lost
    const s = this.slotOf(t); if (!s) return;
    s.lives--; s.wait = BOT_RESPAWN; if (s.who === 'me') this.lives = s.lives; else if (s.who !== 'ai') { this.g.coop.send(s.who, { t: 'lives', n: s.lives }); }
    this.check(false);
  }
  check(timeUp) { const g = this.g; if (g.ended) return; const r = result(this.S, g.pvpState.score, timeUp); if (r !== null) { this.hide(); g.pvpEnd(r); } }
  join(peer, name) { // a player takes over an AI place; one who comes back gets the same place, with what is left of it
    const old = this.seen.get(name), back = old && old.who === 'ai' ? old : null, s = back || placeToJoin(this.S, teamToJoin(this.S)); if (!s || (back && !s.lives)) return null;
    this.seen.delete(name);
    if (s.tank) this.g.removeTank(s.tank);
    Object.assign(s, { who: peer, tank: null, wait: 0, bot: s.bot || s.name, name, lives: back ? s.lives : LIVES }); return s;
  }
  leave(peer) { const s = this.peerSlot(peer); if (!s) return; this.seen.set(s.name, s); Object.assign(s, { who: 'ai', name: s.bot, tank: null, wait: 3 }); this.check(false); }
  bind(peer, t) { const s = peer === 'me' ? this.S[0] : this.peerSlot(peer); if (s) s.tank = t; }
  score() { const g = this.g, S = g.pvpState; return [S.score[0], S.score[1], 0, Math.max(0, Math.round(S.end - g.clock)), tanksLeft(this.S, 0), tanksLeft(this.S, 1)]; }
  text() {
    const c = this.g.coop, m = this.client ? c.myTeam : 0, q = this.client ? c.score : this.score(); if (!q || q.length < 6) return '10 vs 10';
    return `${m ? 'Tim Merah' : 'Tim Biru'} (Anda) ${q[m]} – ${q[1 - m]} · tank tersisa ${q[4 + m]} – ${q[5 - m]} · kesempatan Anda ${Math.max(0, this.lives)} · ${Math.floor(q[3] / 60)}:${String(q[3] % 60).padStart(2, '0')}`;
  }
  // ------------- the player's own tanks (host and client)
  playerDown() { if (this.client) this.lives--; this.downT = PICK_WAIT; this.pickT = this.lives > 0 ? PICK_AUTO : 0; this.showIn = 2.5; }
  hide() { const p = $('pick10'); if (p) p.classList.add('hidden'); this.pickT = 0; this.specT = null; this.pics = null; }
  show() {
    const g = this.g, p = $('pick10'); if (!g.running || g.ended) return; document.exitPointerLock && document.exitPointerLock();
    const btn = (txt, fn, on) => { const b = document.createElement('button'); b.className = 'mbtn' + (on ? ' pri' : ''); b.textContent = txt; b.onclick = fn; return b; };
    if (this.lives > 0) {
      $('pick10T').textContent = `Pilih tank berikutnya · kesempatan tersisa ${this.lives}`;
      this.pics = [];
      const own = g.ownTanks(), cur = own.find(v => v.on) || own[0]; $('pick10B').previousElementSibling._sel = null; classTabs($('pick10B'), own.map(v => { const b = btn('', () => { g.pickVehicle(v.id); save(); this.pickT = 0; this.hide(); g.respawnT = Math.max(0.05, this.downT); }, v.on), el = (tag, txt) => { const e = document.createElement(tag); e.textContent = txt; return e; }, pic = el('span', '');
        pic.className = 'pic'; b.append(pic, el('b', v.name), el('small', v.far ? 'mulai paling belakang' : '')); if (!g.pics.put(v, pic)) this.pics.push([v, pic]); b.dataset.cls = v.cls; return b; }), cur.id, cur.cls);
    } else {
      this.nextSpec(); noTabs($('pick10B')); $('pick10B').replaceChildren(btn('Tank berikutnya ▸', () => this.nextSpec()), btn('Menu utama', () => { this.hide(); g.endGame(); }));
    }
    p.classList.toggle('spec', this.lives <= 0); p.classList.remove('hidden');
  }
  nextSpec() { // all three tanks lost: watch the team
    const P = this.g.player, L = this.g.tanks.filter(t => t !== P && t.alive && t.team === P.team && !t.netHidden); this.specT = L[(L.indexOf(this.specT) + 1) % L.length] || null;
    $('pick10T').textContent = this.specT ? 'Kesempatan habis · menonton ' + this.specT.name : 'Kesempatan habis';
  }
  update(dt) {
    const g = this.g; if (g.ended) return;
    if (this.pics && this.pics.length) { const [v, e] = this.pics.shift(); try { g.pics.draw(v, e); } catch (x) { console.warn('picture of ' + v.id, x); } } // one picture a frame
    if (this.showIn > 0 && (this.showIn -= dt) <= 0) this.show();
    this.downT = Math.max(0, this.downT - dt);
    if (this.pickT > 0) { this.pickT -= dt; $('pick10N').textContent = `Otomatis dalam ${Math.max(0, Math.ceil(this.pickT))} detik`; if (this.pickT <= 0) { this.hide(); g.respawnT = 0.05; } } else $('pick10N').textContent = '';
    if (this.specT && !this.specT.alive) this.nextSpec();
    if (this.client) return;
    if (!g.coop.active) { const S = g.pvpState; S.left = (S.left === undefined ? TIME : S.left) - dt; S.end = g.clock + S.left; } // (pausing alone stops the clock)
    for (const s of this.S) if (s.wait > 0) s.wait -= dt;
    if ((this.fillT -= dt) <= 0) { this.fillT = 0.5; this.fill(false); }
    if (g.clock >= g.pvpState.end) this.check(true);
  }
}
