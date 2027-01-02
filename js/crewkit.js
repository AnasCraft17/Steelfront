// What the men wear. The model (assets/models/crew.glb) holds a body in field dress and, as separate groups, helmets, caps, webbing, a vest;
// here they are put together by army, time and vehicle, and the cloth takes its colour: the texture sheet is painted in one set of colours (BASE)
// and every kind of thing (class letter) is multiplied to the one wanted.
import * as THREE from 'three';
import { GUNS } from './design.js';
import { NATION } from './rounds.js';
const BASE = { j: 0x5f655a, t: 0x57544a, c: 0x4e5349, h: 0x474c45, m: 0x5c5b49, p: 0x2b2925, v: 0x55523f, b: 0x241f1a, s: 0x272a33, k: 0xc79a7d, o: 0x3b443c, l: 0x29231d };
const TANK = ['base', 'chest', 'cap', 'phones', 'holster'];
export const KITS = {
  de: { on: [...TANK, 'board'], c: {} }, // field grey
  depz: { on: [...TANK, 'board', 'sc'], c: { j: 0x34353a, t: 0x33343a, c: 0x34353a, o: 0x2a2b2f, s: 0x55585c } }, // the black of the tank crews
  deinf: { on: ['base', 'chest', 'board', 'inf', 'steel', 'back'], c: {} },
  su: { on: ['base', 'chest', 'padded', 'holster'], c: { j: 0x665c41, t: 0x595440 } }, suinf: { on: ['base', 'chest', 'cap', 'holster', 'back'], c: { j: 0x6d6244, t: 0x625940, c: 0x6d6244 } },
  sumod: { on: ['base', 'padded', 'vest'], c: { j: 0x545a40, t: 0x51563e, v: 0x474a35 } },
  us: { on: ['base', 'chest', 'padded', 'holster'], c: { j: 0x6b6247, t: 0x5e593f, p: 0x573d29, b: 0x4d3423 } }, usinf: { on: ['base', 'chest', 'cap', 'holster'], c: { j: 0x676043, t: 0x5d583e, c: 0x5e593f, b: 0x4d3423 } },
  uk: { on: TANK, c: { j: 0x75644a, t: 0x705f45, c: 0x26272b } },
  nato: { on: ['base', 'chest', 'modern', 'holster'], c: { j: 0x5a5f43, t: 0x575c41, m: 0x4f543b } }, natomod: { on: ['base', 'modern', 'vest'], c: { j: 0x5c6146, t: 0x595e44, m: 0x545a3e, v: 0x4c5038 } },
  desert: { on: ['base', 'modern', 'vest'], c: { j: 0x9a8b6b, t: 0x978868, m: 0x92835f, v: 0x82745a, b: 0x7a6142 } },
  irr: { on: ['base', 'chest', 'cap'], c: { j: 0x6b5f49, t: 0x4b4a45, c: 0x5b5340, b: 0x4a3626 } }, // men of the armed pick-ups, in plain clothes
};
const SU = new Set(['t72', 'sov', 'koksan', 'malka', 'scud', 'bereg', 'beregcp', 'beregmob', 'malva', 'koalksh', 'koalkamaz', 't62', 'o279', 't44', 't54', 'isu152', 'isu152bl', 'brdm2']), MOD = new Set(['t72', 'sov', 'koksan', 'malka', 'scud', 'bereg', 'beregcp', 'beregmob', 'archer', 'bohdana', 'malva', 'koalksh', 'koalkamaz', 'leo2', 'leo2ri', 'type99', 'wheel8', 'arty']), PZ = new Set(['ww2heavy', 'tiger1', 'maus', 'pz3n', 'pz4j', 'pz4h', 'pz4h333', 'pz4h722', 'pz4h712', 'rheintochter', 'dkm44', 'sws', 'sdkfz72', 'sdkfz71', 'sdkfz9flak', 'wt128', 'puma', 'sturer', 'bergepz4', 'tiger2p', 'grille17', 'grilleh', 'sdkfz222', 'sdkfz221', 'pzsptrop', 'sdkfz250', 'sdkfz232']);
export function kitOf(M, id = 'commander') {
  const D = M && M.design, bp = D && D.bp, g = bp && bp.gun && bp.gun.id, G = GUNS[g] || {}, type = (bp && ((bp.tur && bp.tur.type) || bp.base)) || '', cab = (bp && bp.hull && bp.hull.cab) || '', open = !!(bp && /^(open|half|truck|lorry)/.test(cab)) || !!(M && M.crewAt && M.crewAt.loader && M.crewAt.loader.out);
  if (!bp) return M && M.id === 'a' ? 'desert' : 'natomod'; if (type === 'm1' || cab === 'm1') return 'desert';
  if (/^tek/.test(bp.base || '')) return 'irr';
  const n = NATION[g] || (G.era === 'ww2' || (G.base && (GUNS[G.base] || {}).era === 'ww2') ? 'de' : 'nato'), ww2 = G.era === 'ww2' || /^(m13|m8|m31|m2hb)$/.test(g) || g === 'karl60' || g === 'flak18';
  if (/^(m13|m8|m31)$/.test(g)) return 'suinf'; if (g === 'm2hb') return 'usinf'; if (g === 'karl60' || g === 'flak18' || g === 'mg34') return 'deinf';
  if (n === 'de') return open ? 'deinf' : /^kwk/.test(g) || type === 'maus' ? 'depz' : 'de';
  if (n === 'su') return ww2 ? (open ? 'suinf' : 'su') : G.era === 'cold' && g !== 'a46' ? 'su' : 'sumod';
  if (n === 'us') return ww2 && open ? 'usinf' : 'us'; if (n === 'uk') return 'uk'; return G.era === 'cold' ? 'nato' : 'natomod';
}
// ---- geometry: the groups worn, joined by their triangles' numbers; the points are shared by all
const lin = h => new THREE.Color(h), cache = new Map(); let SRC = null;
export function setKitModel(x, G) { SRC = { x, G }; cache.clear(); }
export const kitReady = () => !!(SRC && SRC.x.groups);
export function kitGeo(kit, far = false, back = true) {
  const g0 = far ? SRC.G.far : SRC.G.near; if (!SRC.x.groups || !g0.index) return g0; const key = kit + (far ? 1 : 0) + (back ? 1 : 0); if (cache.has(key)) return cache.get(key);
  const K = KITS[kit] || KITS.de, R = SRC.x.groups[far ? 'far' : 'near'], I = g0.index.array, on = K.on.filter(k => R[k] && (back || k !== 'back')), n = on.reduce((a, k) => a + R[k][1], 0), ix = new Uint16Array(n); let o = 0; for (const k of on) { ix.set(I.subarray(R[k][0], R[k][0] + R[k][1]), o); o += R[k][1]; }
  const C = g0.attributes.color, cl = SRC.x.classes, f = [...cl].map(c => { if (K.c[c] === undefined || !BASE[c]) return [1, 1, 1]; const a = lin(K.c[c]), b = lin(BASE[c]); return [a.r / b.r, a.g / b.g, a.b / b.b]; }), A = new Float32Array(C.count * 3); for (let i = 0; i < C.count; i++) { const q = f[Math.round(C.getW(i) * 255)] || f[0]; A[i * 3] = C.getX(i) * q[0]; A[i * 3 + 1] = C.getY(i) * q[1]; A[i * 3 + 2] = C.getZ(i) * q[2]; }
  const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) if (g0.attributes[k]) g.setAttribute(k, g0.attributes[k]); g.setAttribute('color', new THREE.BufferAttribute(A, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.userData.kit = key; cache.set(key, g); return g;
}
