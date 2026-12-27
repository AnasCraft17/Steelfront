// The crew when a man falls. His post is taken over by another one after a few seconds, who does it more slowly (he
// has two jobs, or not his own), until a replacement arrives and everything is back to normal. A first-aid kit is the
// quicker way. State on the tank: swap[post] < 0 on his way, 0 nobody, 1 covered; sub[post] = who covers it.
export const TAKE = 5, RELIEF = 45; // seconds until another man has taken over / until a replacement is there
// posts by importance and who can take them over, best first
const POSTS = {
  driver: ['loader', 'radio', 'load2', 'crane', 'commander'],
  gunner: ['commander', 'loader', 'radio', 'load2'],
  loader: ['load2', 'radio', 'commander'],
  commander: ['radio', 'gunner', 'loader'],
};
const IDS = Object.keys(POSTS), LABEL = { driver: 'pengemudi', gunner: 'penembak', loader: 'pengisi', commander: 'komandan' };
export const SLOW = { drive: 0.6, turret: 0.55, double: 0.85, load: 1.9, alone: 2.6, call: 0.7 };

const up = (t, id) => { const m = t.modules[id]; return !!m && m.hp > 0 && t.isCrew(id); };
export const manned = (t, id) => !!t.modules[id] && (t.modules[id].hp > 0 || t.swap[id] > 0);
export const coveredBy = (t, id) => t.modules[id] && t.modules[id].hp <= 0 && t.swap[id] > 0 ? t.sub[id] : null;
const busyWith = (t, id) => IDS.find(p => t.sub[p] === id) || null;
export const freshCrew = () => ({ driver: 0, gunner: 0, loader: 0, commander: 0 });

// how much longer loading takes / how fast the turret turns / how well it is driven with the crew as it is now
export function loadFactor(t) {
  let k = 1; const m = t.modules.loader;
  if (m && t.isCrew('loader') && m.hp <= 0) k = t.swap.loader > 0 ? SLOW.load : SLOW.alone;
  else { const b = m && t.isCrew('loader') && busyWith(t, 'loader'); if (b) k = b === 'commander' ? 1 / SLOW.double : SLOW.alone; }
  return k;
}
export const turretFactor = t => !manned(t, 'gunner') ? 0 : t.modules.gunner.hp <= 0 ? SLOW.turret : busyWith(t, 'gunner') ? SLOW.double : 1;
export const driveFactor = t => t.modules.driver.hp <= 0 ? SLOW.drive : 1;

export function backAtPost(t, id) { if (id in t.swap) { t.swap[id] = 0; t.sub[id] = null; } }

export function crewStep(t, dt) {
  if (!t.alive) return; const say = s => { if (t.isPlayer) t.game.msg(s, 2.5); };
  for (let i = 0; i < IDS.length; i++) {
    const p = IDS[i]; if (!t.modules[p] || !t.isCrew(p)) continue;
    if (t.modules[p].hp > 0) { if (t.sub[p] || t.swap[p]) backAtPost(t, p); continue; }
    if (t.sub[p] && !up(t, t.sub[p])) backAtPost(t, p); // the one who covered it has fallen too
    if (!t.sub[p]) { // a free man, else one from a less important post
      const at = id => { const b = busyWith(t, id); return b ? IDS.indexOf(b) : 9; }, C = POSTS[p].filter(id => up(t, id)), who = C.find(id => at(id) === 9) || C.find(id => at(id) > i);
      if (!who) continue; const b = busyWith(t, who); if (b) backAtPost(t, b); t.sub[p] = who; t.swap[p] = -TAKE;
    }
    if (t.swap[p] < 0 && (t.swap[p] += dt) >= 0) { t.swap[p] = 1; say(`${t.modules[t.sub[p]].name} menggantikan ${LABEL[p]}`); }
  }
  // the replacements come one at a time, the most important post first; not into a burning tank
  const lost = [...IDS, ...t.crewIds()].find(id => t.modules[id] && t.isCrew(id) && t.modules[id].hp <= 0);
  if (!lost) t.reliefT = 0;
  else if (!t.fire && (t.reliefT = (t.reliefT || 0) + dt) >= RELIEF) {
    t.reliefT = 0; const m = t.modules[lost]; m.hp = m.max || 100; backAtPost(t, lost); say(`Kru pengganti tiba: ${m.name}`); if (t.isPlayer && t.game.crewVoice) t.game.crewVoice('back');
  }
  // a round half way in goes on at the new pace
  const k = loadFactor(t); if (t._loadK && k !== t._loadK && t.reloadT > 0) t.reloadT *= k / t._loadK; t._loadK = k;
}
// seconds until the next replacement, 0 = nobody is missing
export const reliefIn = t => t.alive && t.crewIds().some(id => t.modules[id].hp <= 0) ? Math.max(1, Math.ceil(RELIEF - (t.reliefT || 0))) : 0;
