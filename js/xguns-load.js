// How an additional gun (xguns.js) is loaded: a rack of ready rounds stands beside its breech. After the shot the wedge slides aside, the spent
// case flies out, a tray carries the lowest round of the rack across to the bore, it is pushed in and the wedge shuts; then the rounds above sink
// down by one place. The rack is filled again from the store in the vehicle only when the gun has been quiet for a while
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FREE, FREE_IN, casingOf, tint } from './breech.js';
import { gunOf } from './design.js';
const K = 1 / 0.92, V = (x, y, z) => new THREE.Vector3(x, y, z), sm = (f, a, b) => { const t = Math.max(0, Math.min(1, (f - a) / (b - a))); return t * t * (3 - 2 * t); };
// the measures (metres, from the trunnions: z forward), for a calibre in metres; sd: the side the rack stands on, rp: its plates [mm]
export function loadDims(c, sd, rp = 0) {
  const hw = c * 1.3 + 0.025, hh = c * 1.35 + 0.025, bl = 0.16 + c * 4.2, zb = -bl - 0.03, wd = c * 0.75 + 0.03, rl = Math.max(0.22, Math.min(1.05, c * 8.2)), rr = c * 0.6, tt = rp > 0 ? Math.max(0.006, Math.min(0.1, rp / 1000)) : 0, pitch = rr * 2 + 0.008, n = c <= 0.06 ? 6 : c <= 0.095 ? 5 : 4;
  return { c, sd, rp, hw, hh, bl, zb, wd, rl, rr, tt, pitch, n, za: zb - wd - 0.05 - rl / 2, mx: sd * (hw + 0.05 + tt + rr + 0.02), top: (n - 1) * pitch + rr };
}
// its still parts (Q: the builder's parts): [what is fixed to the gun, the wedge, the tray]
export function loadGeo(D, { boxM, cylX, cylZ, PAINT, METAL, DARK }) {
  const { c, sd, hw, hh, bl, zb, wd, rl, rr, tt, pitch, n, za, mx, top, rp } = D, G = [], low = -rr - 0.05, h2 = hh - c * 0.75, mid = (top - rr) / 2;
  G.push(boxM(hw * 2, hh * 2, bl, 0, 0, -bl / 2 - 0.03, METAL), cylZ(c * 0.56, 0.008, 0, 0, zb - 0.002, DARK, 20)); for (const s of [1, -1]) G.push(boxM(hw * 2, h2, wd, 0, s * (c * 0.75 + h2 / 2), zb - wd / 2, METAL), cylZ(0.016 + c * 0.05, rl * 0.9 + wd, s * hw * 0.8, low, (zb + 0.1 + za - rl * 0.35) / 2, METAL, 10));
  for (const k of [0.27, -0.27]) { const l = Math.abs(mx) + rr * 2 + 0.06; G.push(cylX(0.012, l, mx / 2, low, za + rl * k, METAL, 10)); } // the rails the tray runs on
  for (const k of [0.34, -0.34]) { for (const s of [1, -1]) G.push(boxM(0.012, top - low, 0.045, mx + s * (rr + 0.011), (top + low) / 2, za + rl * k, PAINT)); G.push(boxM(rr * 2 + 0.034, 0.012, 0.045, mx, top + 0.008, za + rl * k, PAINT)); }
  if (rp > 0) { const H = top - low + 0.03, y = (top + low) / 2 + 0.015, ox = mx + sd * (rr + 0.018 + tt / 2), up = top - rr * 1.25, w = rr * 2 + 0.036; // armour plates in front, outside, above and (over the tray's way) on the inner side; open behind
    G.push(boxM(tt, H, rl + 0.03, ox, y, za, PAINT), boxM(w + tt * 2, H, tt, mx, y, za + rl / 2 + 0.018 + tt / 2, PAINT), boxM(w + tt * 2, tt, rl + 0.03, mx, top + 0.016 + tt / 2, za, PAINT)); if (up > 0.02) G.push(boxM(tt, up, rl + 0.03, mx - sd * (rr + 0.018 + tt / 2), top + 0.015 - up / 2, za, PAINT));
    for (const a of [0.42, 0, -0.42]) for (const b of [0.07, 0.93]) G.push(cylX(0.012, 0.014, ox + sd * (tt / 2 + 0.004), low + H * b, za + rl * a, METAL, 6)); }
  const W = [boxM(hw * 1.94, c * 1.48, wd * 0.84, 0, 0, zb - wd * 0.5, METAL), boxM(0.02, c * 0.5 + 0.02, wd * 0.5, -sd * (hw + 0.008), 0, zb - wd * 0.5, DARK)];
  const C = [boxM(rr * 1.7, 0.012, rl * 0.8, 0, -rr - 0.008, za, METAL), boxM(rr, 0.03, rl * 0.62, 0, -rr - 0.03, za, PAINT)]; for (const s of [1, -1]) C.push(boxM(0.006, rr * 0.75, rl * 0.8, s * (rr + 0.001), -rr * 0.68, za, METAL));
  return [G, W, C];
}
const ROUNDS = new Map();
// a whole round, pointing forward, its middle at the origin
export function roundGeo(c, kind) {
  const id = c + kind; if (ROUNDS.has(id)) return ROUNDS.get(id); const { rl, rr } = loadDims(c, 1), h = rl / 2, q = c / 2, full = c <= 0.105, cl = rl * 0.6 - h, turn = (P, col) => { const g = new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), 18); g.rotateX(Math.PI / 2); return tint(g, col); };
  const nose = []; for (let i = 0; i <= 7; i++) { const t = i / 7; nose.push([Math.max(0.001, q * (1 - (kind === 'HE' ? 0.8 : 0.94) * Math.pow(t, 1.9))), cl + rl * 0.12 + (h - cl - rl * 0.12) * t]); } if (kind === 'HE') nose.push([0.001, h]);
  const g = mergeGeometries([turn([[0.001, -h + 0.005], [rr * 0.3, -h + 0.005], [rr * 0.32, -h], [rr, -h], [rr, -h + 0.012], [rr * 0.92, -h + 0.018], [rr * 0.96, -h + 0.03], [full ? rr * 0.9 : rr * 0.94, cl - rl * 0.1], [q * 1.05, cl - rl * 0.03], [q * 1.05, cl]], full ? [0.52, 0.34, 0.1] : [0.24, 0.21, 0.15]), turn([[q, cl - 0.005], [q, cl + rl * 0.02], [q * 1.03, cl + rl * 0.022], [q * 1.03, cl + rl * 0.045], [q, cl + rl * 0.047]], [0.42, 0.2, 0.08]), turn([[q, cl + rl * 0.045], ...nose], kind === 'HE' ? [0.16, 0.17, 0.06] : [0.055, 0.06, 0.065])], false);
  ROUNDS.set(id, g); return g;
}
const own = s => s.ammo.APFSDS + s.ammo.HE, kindOf = s => s.loading || s.loaded || (s.ammo.APFSDS > 0 ? 'APFSDS' : 'HE');
export function setupLoad(s, mk, parent) {
  const G = s.G, D = G.D, grp = (k, to) => { const g = new THREE.Group(); to.add(g); mk(G.key + k, g); return g; }; s.gear = new THREE.Group(); s.E.add(s.gear); grp('G', s.gear); s.wedge = grp('W', s.gear); s.tray = grp('C', s.gear); s.cs = casingOf(gunOf(G.gun));
  const one = m => { m.scale.setScalar(K); m.castShadow = m.receiveShadow = true; m.userData.extra = true; m.frustumCulled = false; s.gear.add(m); return m; }; s.round = one(new THREE.Mesh(roundGeo(D.c, 'APFSDS'), FREE)); s.rack = one(new THREE.InstancedMesh(roundGeo(D.c, 'APFSDS'), FREE_IN, D.n));
  s.mag = Math.min(D.n, own(s)); s.calm = 0; s.f = 1; s.took = false; s.out = true; s.gear.visible = G.see;
  if (G.port) { const P = G.port, q = new THREE.Group(); q.position.copy(P.p).multiplyScalar(K); if (G.part === 'turret') q.position.sub(s.tp); q.quaternion.setFromUnitVectors(V(0, 0, 1), P.n); parent.add(q); s.flap = new THREE.Group(); s.flap.position.set(0, P.r * K, 0); q.add(s.flap); mk(G.key + 'P', s.flap); }
  poseLoad(s, 1);
}
// one round is taken for loading: out of the rack, or from the store when that is empty (slower)
export const takeRound = s => { s.calm = 0; s.out = false; s.took = s.mag > 0; if (s.took) s.mag--; return s.took; };
const M4 = new THREE.Matrix4();
export function poseLoad(s, f) { // f 0..1: how far the loading has come
  const { zb, rl, za, mx, pitch, hw, c, sd, n } = s.G.D, x = mx * (1 - sm(f, 0.2, 0.42) + sm(f, 0.76, 0.9)), on = f < 0.74 && (s.took || f > 0.2), fall = s.took ? 1 - sm(f, 0.91, 0.98) : 0, k = kindOf(s); s.f = f;
  s.wedge.position.x = -sd * (hw + c * 0.75) * K * (sm(f, 0.04, 0.11) - sm(f, 0.67, 0.74)); s.tray.position.x = x * K; if (s.flap) s.flap.rotation.x = -1.9 * (sm(f, 0.05, 0.1) - sm(f, 0.28, 0.36)); if (!s.gear.visible) return;
  s.round.visible = on && f < 0.74 && (!!s.loading || s.demo); if (s.round.visible) { s.round.geometry = roundGeo(c, k); s.round.position.set(x, 0, za + (zb + rl / 2 - za) * sm(f, 0.47, 0.64)).multiplyScalar(K); }
  s.rack.geometry = roundGeo(c, k); s.rack.count = Math.min(n, s.mag); s.rack.visible = s.mag > 0; for (let i = 0; i < s.rack.count; i++) s.rack.setMatrixAt(i, M4.makeTranslation(mx, (i + fall) * pitch, za)); s.rack.instanceMatrix.needsUpdate = true;
}
const P0 = new THREE.Vector3(), N0 = new THREE.Vector3();
function eject(t, s) { // out of the breech, or through the port in the armour where the gun stands inside
  s.out = true; const C = t.game.casings; if (!C || !C.toss || t.show) return; const P = s.G.port;
  if (P) { const m = s.flap.parent; m.updateWorldMatrix(true, false); m.localToWorld(P0.set(0, 0, 0)); N0.set(0, 0, 1).transformDirection(m.matrixWorld); C.toss(t, s.cs, P0.addScaledVector(N0, -s.cs.len / 2), N0, { roof: P.n.y > 0.7 }); }
  else { s.E.updateWorldMatrix(true, false); s.E.localToWorld(P0.set(0, 0, s.G.D.zb * K)); N0.set(0, 0, -1).transformDirection(s.E.matrixWorld); C.toss(t, s.cs, P0, N0, { back: true }); }
}
export function updateLoad(t, s, dt) {
  const D = s.G.D, r = t.modules[s.G.rack], f = t.puppet ? Math.min(1, s.rt / s.G.reload) : s.loading ? Math.max(0, 1 - s.reloadT / s.dur) : s.loaded ? 1 : s.out ? Math.min(0.15, s.f + dt) : Math.min(0.15, s.f + dt); // (no rounds left: the breech stays open)
  if (!s.out && f > 0.09 && f < 0.5) eject(t, s); if (r && r.hp <= 0) s.mag = 0;
  else if (f >= 1 && s.mag < Math.min(D.n, t.puppet ? 99 : own(s))) { s.calm += dt; if (s.calm > 5) { s.calm -= 0.8; s.mag++; s.f = -1; } } // (a quiet moment: a man puts a round back into the rack)
  if (f === s.f && f >= 1) return; const cam = t.game.camera; if (cam && f < 1 && cam.position.distanceToSquared(t.root.position) > 130 * 130) { s.f = f; return; } poseLoad(s, f);
}
// shown in the workshop: one loading of every gun
export function demoLoad(t, dt) { if (!t || !t.xg || !(t.xgDemo >= 0)) return false; for (const s of t.xg) { if (t.xgDemo === 0) { s.demo = true; if (s.mag <= 0) s.mag = s.G.D.n; takeRound(s); } poseLoad(s, Math.min(1, t.xgDemo / 4 + 1e-4)); if (t.xgDemo + dt >= 4) { s.demo = false; poseLoad(s, 1); } } t.xgDemo = t.xgDemo + dt >= 4 ? -1 : t.xgDemo + Math.max(dt, 1e-3); return true; }
export const seeLoad = (t, all) => { for (const s of t.xg || []) { s.gear.visible = all || s.G.see; poseLoad(s, s.f < 0 ? 1 : s.f); } };
// the rack is struck: fragments and shells may set its rounds off. Plates round a rack inside the vehicle stop the smaller fragments (outside they are armour of their own)
export function rackHit(t, id, m, dmg, destroyed, report) {
  const s = t.xg && t.xg.find(q => q.G.rack === id); if (!s || t.puppet) return; const n = s.mag; if (n <= 0 || !(destroyed || dmg > 20 && Math.random() < Math.min(0.7, dmg / 130) * (0.3 + 0.7 * n / s.G.D.n))) return;
  m.hp = 0; for (let i = 0; i < n; i++) { const k = s.ammo.APFSDS > 0 && (i % 3 < 2 || s.ammo.HE <= 0) ? 'APFSDS' : 'HE'; if (s.ammo[k] > 0) s.ammo[k]--; } s.mag = 0; poseLoad(s, s.f < 0 ? 1 : s.f); const p = s.E.localToWorld(V(s.G.D.mx, 0.1, s.G.D.za).multiplyScalar(K)); if (report) report.modules.push('Rak amunisi meledak');
  t.game.fx.explosion(p, 0.9); t.game.audio.explosion(p, 0.9); if (s.G.inside) { t.cookOff(true); return; } const g = t.modules[s.G.id]; if (g) g.hp = 0; if (t.isPlayer) t.game.msg(`Rak amunisi ${s.G.name.toLowerCase()} meledak`, 3.5);
}
