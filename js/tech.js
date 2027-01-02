// The tech tree: which vehicles the player has, what the next ones cost and what has to come before them (no DOM, no three.js).
// XP and credits are paid together, once. Workshop designs of the player's own are not part of it.
export const START = ['t34', 'm3ht'];
export const GIFT = { xp: 2500, cr: 12000 }; // for those who played before there was a tree
// id: [column, row, parent, XP, credits, country]
const N = {
  t34: [0, 0, null, 0, 0, 'Uni Soviet'], t3485: [1, 0, 't34', 300, 1500, 'Uni Soviet'], t62: [2, 0, 't3485', 700, 3500, 'Uni Soviet'], t72: [3, 0, 't62', 1400, 7500, 'Rusia'], t44: [1, 17, 't34', 500, 2500, 'Uni Soviet'], t54: [2, 17, 't44', 900, 4500, 'Uni Soviet'],
  kv2: [1, 1, 't34', 350, 1800, 'Uni Soviet'], o279: [2, 1, 'kv2', 1000, 5000, 'Uni Soviet'],
  su100: [1, 2, 't34', 600, 3000, 'Uni Soviet'], is3: [2, 2, 'su100', 1300, 6500, 'Uni Soviet'],
  bm8: [1, 3, 't34', 250, 1200, 'Uni Soviet'], katyusha: [2, 3, 'bm8', 450, 2200, 'Uni Soviet'], bm31: [3, 3, 'katyusha', 800, 4000, 'Uni Soviet'], koksan: [4, 3, 'bm31', 1800, 9000, 'Korea Utara'], malka: [5, 3, 'koksan', 3000, 15000, 'Rusia'],
  pz3n: [1, 4, 'm3ht', 200, 1000, 'Jerman'], pz4j: [2, 4, 'pz3n', 400, 2000, 'Jerman'], tiger1: [3, 4, 'pz4j', 900, 4500, 'Jerman'], maus: [4, 4, 'tiger1', 2500, 12500, 'Jerman'],
  stug3g: [2, 5, 'pz3n', 400, 2000, 'Jerman'], hetzer: [3, 5, 'stug3g', 500, 2500, 'Jerman'], jagdtiger: [4, 5, 'hetzer', 1800, 9000, 'Jerman'], tiger2p: [5, 5, 'jagdtiger', 2000, 10000, 'Jerman'], loewe: [6, 5, 'tiger2p', 2800, 14000, 'Jerman'],
  lefh39h: [2, 6, 'pz3n', 300, 1500, 'Jerman'], brummbar: [3, 6, 'lefh39h', 600, 3000, 'Jerman'], sturmtiger: [4, 6, 'brummbar', 1800, 9000, 'Jerman'], grilleh: [3, 34, 'lefh39h', 450, 2300, 'Jerman'], grille17: [5, 6, 'sturmtiger', 2200, 11000, 'Jerman'],
  sdkfz222: [1, 7, 'm3ht', 250, 1200, 'Jerman'], puma: [2, 7, 'pz3n', 300, 1500, 'Jerman'], sturer: [3, 7, 'puma', 1100, 5500, 'Jerman'], wt128: [4, 7, 'sturer', 1600, 8000, 'Jerman'], sdkfz221: [1, 6, 'm3ht', 200, 1000, 'Jerman'],
  bufla: [1, 8, 'm3ht', 400, 2000, 'Jerman'], strv103: [2, 8, 'bufla', 1000, 5000, 'Swedia'], leo2: [3, 8, 'strv103', 1600, 8000, 'Jerman Barat'], m1: [4, 8, 'leo2', 2500, 12000, 'Amerika Serikat'],
  sdkfz9: [2, 9, 'bufla', 400, 2000, 'Jerman'], bergepz4: [3, 9, 'sdkfz9', 500, 2500, 'Jerman'], karl: [4, 9, 'bergepz4', 2000, 10000, 'Jerman'],
  laffly80: [1, 31, 'm3ht', 200, 1000, 'Prancis'], lvk181: [2, 31, 'laffly80', 350, 1800, 'Swedia'], eland90: [3, 31, 'lvk181', 800, 4000, 'Afrika Selatan'],
  jgpze100a: [5, 33, 'jagdtiger', 2300, 11500, 'Jerman'], jgpze100b: [6, 33, 'jgpze100a', 2300, 11500, 'Jerman'], jgpze100: [7, 33, 'jgpze100b', 2600, 13000, 'Jerman'],
  strela10: [2, 32, 'brdm2', 1000, 5000, 'Uni Soviet'], scud: [3, 32, 'strela10', 3000, 15000, 'Uni Soviet'], bereg: [4, 32, 'scud', 2600, 13000, 'Uni Soviet'], beregmob: [5, 34, 'bereg', 900, 4500, 'Uni Soviet'], beregcp: [6, 34, 'beregmob', 1100, 5500, 'Uni Soviet'], malva: [5, 32, 'bereg', 2400, 12000, 'Rusia'], koalksh: [6, 32, 'malva', 3000, 15000, 'Rusia'], koalkamaz: [7, 32, 'koalksh', 3000, 15000, 'Rusia'],
  tekdshk: [2, 36, 'brdm2', 350, 1800, 'Modern'], tekzpu1: [3, 36, 'tekdshk', 450, 2300, 'Modern'], tekzpu2: [4, 36, 'tekzpu1', 600, 3000, 'Modern'], tekub32: [5, 36, 'tekzpu2', 900, 4500, 'Modern'],
  tekzur: [3, 37, 'tekdshk', 700, 3500, 'Modern'], tekzuf: [4, 37, 'tekzur', 700, 3500, 'Modern'], tek106: [5, 37, 'tekzuf', 1000, 5000, 'Modern'], tek106b: [6, 37, 'tek106', 1100, 5500, 'Modern'],
  m1025: [4, 16, 'lav25', 600, 3000, 'Amerika Serikat'],
  charb1: [1, 29, 'm3ht', 450, 2300, 'Prancis'], type74: [3, 30, 'm4a1', 1400, 7000, 'Jepang'], lav25: [3, 16, 'staghound', 900, 4500, 'Amerika Serikat'], ac100: [3, 28, 'saladin', 700, 3500, 'Modern'],
  isu152: [2, 27, 'su100', 1100, 5500, 'Uni Soviet'], isu152bl: [3, 27, 'isu152', 1500, 7500, 'Uni Soviet'], brdm2: [1, 27, 't34', 350, 1800, 'Uni Soviet'], saladin: [2, 28, 'humber', 600, 3000, 'Britania Raya'],
  rheintochter: [6, 24, 'pz4h712', 2500, 12000, 'Jerman'], dkm44: [7, 24, 'rheintochter', 4000, 20000, 'Jerman'],
  sdkfz250: [1, 26, 'm3ht', 200, 1000, 'Jerman'], pzsptrop: [2, 26, 'sdkfz250', 300, 1500, 'Jerman'], sdkfz232: [3, 26, 'pzsptrop', 350, 1800, 'Jerman'],
  sdkfz72: [1, 25, 'm3ht', 250, 1200, 'Jerman'], sws: [2, 25, 'sdkfz72', 350, 1800, 'Jerman'], sdkfz71: [3, 25, 'sws', 350, 1800, 'Jerman'], sdkfz9flak: [4, 25, 'sdkfz71', 700, 3500, 'Jerman'],
  t3440: [1, 23, 't34', 150, 800, 'Uni Soviet'], pz4h: [2, 24, 'pz3n', 350, 1800, 'Jerman'], pz4h722: [3, 24, 'pz4h', 200, 1000, 'Jerman'], pz4h333: [4, 24, 'pz4h722', 200, 1000, 'Jerman'], pz4h712: [5, 24, 'pz4h333', 200, 1000, 'Jerman'],
  m3ht: [0, 10, null, 0, 0, 'Amerika Serikat'], m2ht: [1, 10, 'm3ht', 100, 500, 'Amerika Serikat'], m3a1: [2, 10, 'm2ht', 150, 800, 'Amerika Serikat'], arty: [3, 10, 'm3a1', 1200, 6000, 'Modern'],
  m107: [3, 11, 'm3a1', 1000, 5000, 'Amerika Serikat'], type99: [4, 11, 'm107', 2200, 11000, 'Jepang'],
  t28: [4, 35, 'm6', 2400, 12000, 'Amerika Serikat'], m36: [1, 12, 'm3ht', 450, 2300, 'Amerika Serikat'], m6: [2, 12, 'm36', 700, 3500, 'Amerika Serikat'],
  grant: [1, 18, 'm3ht', 200, 1000, 'Britania Raya'], m4a1: [2, 18, 'grant', 300, 1500, 'Amerika Serikat'], m4a176: [3, 18, 'm4a1', 600, 3000, 'Amerika Serikat'],
  m4sh: [3, 19, 'm4a1', 350, 1800, 'Amerika Serikat'], calliope: [4, 19, 'm4sh', 1000, 5000, 'Amerika Serikat'],
  m4a2: [3, 20, 'm4a1', 350, 1800, 'Amerika Serikat'], m4a276: [4, 20, 'm4a2', 650, 3300, 'Amerika Serikat'],
  m4a3105: [3, 21, 'm4a1', 500, 2500, 'Amerika Serikat'], m4a3e8: [4, 21, 'm4a3105', 800, 4000, 'Amerika Serikat'],
  m4a3e2: [3, 22, 'm4a1', 700, 3500, 'Amerika Serikat'], m4a3e276: [4, 22, 'm4a3e2', 900, 4500, 'Amerika Serikat'], semovente90: [1, 19, 'm3ht', 700, 3500, 'Italia'], sm149: [2, 19, 'semovente90', 1200, 6000, 'Italia'],
  cromwell: [1, 13, 'm3ht', 350, 1800, 'Britania Raya'], churchill: [2, 13, 'cromwell', 500, 2500, 'Britania Raya'], humber: [1, 16, 'm3ht', 200, 1000, 'Britania Raya'], staghound: [2, 16, 'humber', 350, 1800, 'Amerika Serikat'],
  aml60: [1, 14, 'm3ht', 300, 1500, 'Prancis'], ebr90: [2, 14, 'aml60', 700, 3500, 'Prancis'], vab: [3, 14, 'ebr90', 500, 2500, 'Prancis'], wiesel: [4, 14, 'vab', 900, 4500, 'Jerman Barat'],
  anoa: [1, 15, 'm3ht', 400, 2000, 'Indonesia'], sanca: [2, 15, 'anoa', 1200, 6000, 'Indonesia'], kalajengking: [3, 15, 'sanca', 1500, 7500, 'Indonesia'], harimau: [4, 15, 'kalajengking', 2200, 11000, 'Indonesia'], leo2ri: [5, 15, 'harimau', 2600, 13000, 'Indonesia'],
  g6: [4, 10, 'arty', 2400, 12000, 'Afrika Selatan'], archer: [5, 10, 'g6', 2700, 13500, 'Swedia'], bohdana: [5, 11, 'g6', 2300, 11500, 'Ukraina'],
};
export const NODES = Object.fromEntries(Object.entries(N).map(([id, [col, row, from, xp, cr, land]]) => [id, { id, col, row, from, xp, cr, land }]));
export const COLS = 1 + Math.max(...Object.values(NODES).map(n => n.col)), ROWS = 1 + Math.max(...Object.values(NODES).map(n => n.row));
export const has = (S, id) => !NODES[id] || !!(S.tech && S.tech.own.includes(id)); // (what is not in the tree is free)
// 'own' | 'open' (can be paid) | 'poor' (next in line, not enough XP or credits) | 'locked' (the one before it is missing)
export function stateOf(S, id) {
  if (has(S, id)) return 'own'; const n = NODES[id]; if (!has(S, n.from)) return 'locked';
  return S.profile.xp >= n.xp && (S.profile.cr || 0) >= n.cr ? 'open' : 'poor';
}
export const openNow = S => Object.keys(NODES).filter(id => stateOf(S, id) === 'open');
export function unlock(S, id) {
  if (stateOf(S, id) !== 'open') return false; const n = NODES[id];
  S.profile.xp -= n.xp; S.profile.cr -= n.cr; S.tech.own.push(id); return true;
}
// The first start with a tree. cur: the vehicle in use (null: a workshop design). Returns true for a player from before the tree.
export function begin(S, cur) {
  const p = S.profile, vet = !!(p.matches || p.xp || p.kills); S.tech = { own: [...START] };
  if (vet) { p.xp += GIFT.xp; p.cr = (p.cr || 0) + GIFT.cr; if (NODES[cur] && !S.tech.own.includes(cur)) S.tech.own.push(cur); }
  return vet;
}
