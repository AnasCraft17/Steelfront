// Vehicles traced from blueprints: each entry (pack-*.js) gives its hull and turret as sections read off the drawing, its running gear, the
// barrel's profile and the functions that draw its fittings. Here they are turned into blueprints (presets) and fitted into the builder
import { CELLS, RAD_Z } from './postkit.js';
import * as THREE from 'three';
import { brakeGeo, conv, hullSec, makeKit, topOf, V } from './packkit.js';
import { fineHull, fineTurret } from './packfine.js';
import { GERMAN } from './pack-de.js';
import { GERMAN2 } from './pack-de2.js';
import { GERMAN3 } from './pack-de3.js';
import { GERMAN4 } from './pack-de4.js';
import { ALLIED } from './pack-al.js';
import { ALLIED2 } from './pack-al2.js';
import { ALLIED3 } from './pack-al3.js';
import { SHERMANS } from './pack-us.js';
import { RECOVERY } from './pack-rec.js';
import { WHEELED } from './pack-whl.js';
import { TANDEM } from './pack-dkm.js';
import { HALFTRACKS } from './pack-half.js';
import { GUNCARRIERS } from './pack-gun.js';
import { RADIO } from './pack-rad.js';
import { COLDWAR } from './pack-cold.js';
import { IFVS } from './pack-ifv.js';
import { TRACKED } from './pack-mbt.js';
import { CARS } from './pack-car.js';
import { LIGHT } from './pack-hmv.js';
import { AIRDEF } from './pack-strela.js';
import { E100 } from './pack-e100.js';
import { HARIMAU } from './pack-harimau.js';
import { LOEWE } from './pack-loewe.js';
import { SCUD } from './pack-scud.js';
import { ARTY_T } from './pack-art.js';
import { SUPER } from './pack-t28.js';
import { BEREG } from './pack-bereg.js';
import { BEREGS } from './pack-beregs.js';
import { ARCHER } from './pack-archer.js';
import { MALVA } from './pack-malva.js';
import { BOHDANA } from './pack-bohdana.js';
import { KOAL } from './pack-koal.js';
import { KOALK } from './pack-koalk.js';
import { PICKUPS } from './pack-pick.js';
export { PACK_WHEELS, packDisc, packEnd } from './packkit.js';
const lerp = (a, b, u) => a + (b - a) * u, R3 = v => Math.round(v * 1000) / 1000;

// heights and widths of a body made of sections, without its triangles: sec = [{ z, p: [[x, y]...] }] from the front to the rear
export function surface(sec) {
  const z1 = sec[0].z, z0 = sec[sec.length - 1].z, at = z => { if (z > z1 || z < z0) return null; for (let i = 0; i + 1 < sec.length; i++) { const a = sec[i], b = sec[i + 1]; if (z >= b.z) { const u = a.z - b.z > 1e-6 ? (a.z - z) / (a.z - b.z) : 0; return a.p.map((q, j) => [lerp(q[0], b.p[j][0], u), lerp(q[1], b.p[j][1], u)]); } } return sec[sec.length - 1].p; };
  const wide = (P, y) => { let m = null; for (let j = 0; j + 1 < P.length; j++) { const [a, b] = [P[j], P[j + 1]], lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]); if (y < lo - 1e-6 || y > hi + 1e-6) continue; const x = hi - lo < 1e-6 ? Math.max(a[0], b[0]) : lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])); if (m === null || x > m) m = x; } return m; };
  const wall = (y, z) => { const P = at(z); return P && wide(P, y) || 0; };
  const roof = (x, z) => { const P = at(z); if (!P) return null; const X = Math.abs(x), e = P[P.length - 1]; if (X <= e[0]) return e[1]; let m = null; for (let j = 0; j + 1 < P.length; j++) { const [a, b] = [P[j], P[j + 1]], lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]); if (X < lo || X > hi || hi - lo < 1e-6) continue; const y = lerp(a[1], b[1], (X - a[0]) / (b[0] - a[0])); if (m === null || y > m) m = y; } return m; };
  const on = (x, z) => { const y = roof(x, z); if (y === null) return null; const e = 0.02, f = (a, b, d) => a === null || b === null ? 0 : (b - a) / d; const n = V(-f(roof(x - e, z), roof(x + e, z), 2 * e), 1, -f(roof(x, z - e), roof(x, z + e), 2 * e)).normalize(); return { y, n, c: V(x, y, z) }; };
  const end = (x, y, d) => { const inn = z => wall(y, z) >= Math.abs(x) - 1e-6 && wall(y, z) > 0; for (let i = 0; i <= 900; i++) { const z = d > 0 ? z1 - i * 0.01 : z0 + i * 0.01; if (z > z1 || z < z0) break; if (inn(z)) { let a = z + d * 0.01, b = z; for (let j = 0; j < 9; j++) { const m = (a + b) / 2; if (inn(m)) b = m; else a = m; } return b; } } return null; };
  const face = d => (x, y) => { const z = end(x, y, d); if (z === null) return { c: V(x, y, d > 0 ? z1 : z0), n: V(0, 0, d) }; const e = 0.03, g = (a, b) => { a = end(...a, d); b = end(...b, d); return a === null && b === null ? 0 : a === null ? (b - z) / e : b === null ? (z - a) / e : (b - a) / (2 * e); }, n = V(-g([x - e, y], [x + e, y]), -g([x, y - e], [x, y + e]), 1).multiplyScalar(d); return { c: V(x, y, z), n: n.normalize() }; };
  const side = (z, y, s = 1) => { const e = 0.03, x = wall(y, z), dy = (wall(y + e, z) || x) - (wall(y - e, z) || x), dz = (wall(y, z + e) || x) - (wall(y, z - e) || x); return { c: V(s * x, y, z), n: V(s, -dy / (2 * e), -dz / (2 * e)).normalize() }; };
  return { S: sec, at, wall, roof, on, front: face(1), rear: face(-1), side, z0, z1, top: z => { const P = at(Math.min(z1, Math.max(z0, z))); return P[P.length - 1][1]; } };
}
// the running gear read off the drawing: F, R = front and rear end wheel [px z, px y, radius m], w = [first, last road wheel]
function gearOf(p, G) {
  const { Z, Y } = conv(p.px), L = p.L, sf = G.sf === undefined ? 1 : G.sf, F = { z: Z(G.F[0]), y: Y(G.F[1]), r: G.F[2] }, B = { z: Z(G.R[0]), y: Y(G.R[1]), r: G.R[2] }, w = G.w.map(Z), rs = sf ? F.r : B.r, ri = sf ? B.r : F.r;
  const half = p.drive === 'half', zF0 = half ? L * 0.1 : L / 2 - 0.12 - rs * 0.4, zR0 = -(L / 2 - 0.12 - ri * 0.4); // (rollerLayout's own places, from which tl and tz count)
  const fw = half ? { fw: { D: G.fw.D, w: G.fw.w, z: R3(Z(G.fw.z) - L / 2 + Math.max(0.5, L * 0.13)), x: G.fw.x || 0 }, tt: G.fw.tt || 'block', tr: G.fw.tr || 'holes' } : {}; // (a half-track's front wheel: its middle read off the drawing)
  return { ...fw, n: G.n, D: G.D, tw: G.tw, susp: G.susp || 'torsion', steerAx: 1, halfLen: 0.6, lay: G.lay || 'single', wm: G.wm, rn: G.rn === undefined ? 0 : G.rn, ...(G.ro ? { ro: G.ro } : {}), ...(G.rgap ? { rgap: G.rgap } : {}), ...(G.rh ? { rh: G.rh } : {}), ...(G.bpair ? { bpair: G.bpair } : {}), ...(G.bgap ? { bgap: G.bgap } : {}), ...(G.bsz ? { bsz: G.bsz } : {}), ...(G.bk ? { bk: G.bk } : {}), ...(G.g1 ? { g1: G.g1 } : {}), ...(G.gm ? { gm: G.gm } : {}), ...(G.arms ? { arms: true } : {}), ...(G.flip ? { flip: true } : {}), ...(G.quad ? { quad: true } : {}), kit: 'none', fender: 'none', pl: { k: 'none', bx: 0 }, tl: R3(F.z - B.z), tz: R3((F.z + B.z) / 2 - (zF0 + zR0) / 2),
    se: { rs, ri, ys: R3(sf ? F.y : B.y), yi: R3(sf ? B.y : F.y), sf, f: R3(F.z - w[0]), r: R3(w[1] - B.z), ...(G.ov ? { ov: 1 } : {}) } };
}
const hullOf = (id, p, wheel) => ({ L: p.L, W: p.w, H: R3(p.yt - p.yb), clr: R3(p.yb), nose: 0.5, rnose: 0.5, ufA: 30, lfA: 30, urA: 10, lrA: 30, sideA: 0, spon: !wheel && !!p.spon, mat: 'rha', t: p.arm.hull, skirt: p.sk ? p.sk.t : 0, engFront: false, cab: id });
export const PACK = {}, PACK_T = {}, PACK_PRESETS = {};
for (const [id, p] of Object.entries({ ...GERMAN, ...GERMAN2, ...GERMAN3, ...GERMAN4, ...ALLIED, ...ALLIED2, ...SHERMANS, ...ALLIED3, ...RECOVERY, ...WHEELED, ...HALFTRACKS, ...GUNCARRIERS, ...RADIO, ...COLDWAR, ...IFVS, ...TRACKED, ...CARS, ...LIGHT, ...AIRDEF, ...E100, ...HARIMAU, ...LOEWE, ...SCUD, ...BEREG, ...BEREGS, ...ARCHER, ...MALVA, ...BOHDANA, ...KOAL, ...KOALK, ...PICKUPS, ...ARTY_T, ...SUPER, ...TANDEM })) {
  p.id = id; const px = p.px, { Z, Y } = conv(px), S = hullSec(px, p.sec), wheel = p.drive === 'wheel', sh = p.sq ? p.sq[0] : v => v, st = p.sq ? p.sq[1] : v => v; p.hs = S; p.surf = surface(S); p.hq = p.sq ? S.map(q => ({ ...q, p: q.p.map(([x, y]) => [x, sh(y)]) })) : S; // (sq: heights as drawn, for the hull and the turret, where the fittings are given in the real ones)
  const ys = p.hq.flatMap(q => q.p.map(v => v[1])); p.yb = Math.min(...ys); p.yt = Math.max(...ys); p.W = p.w; p.E = p.w / 2 + 0.04 + (wheel ? p.run.tw : p.gear.tw + (p.gear.quad ? p.gear.tw + p.gear.quad : 0));
  if (wheel && p.run.ax) { p.run = { kit: 'none', fender: 'none', ...p.run, az: p.run.ax.map(a => Math.round(Z(a) / p.L * 1e4) / 1e4) }; delete p.run.ax; } const run = wheel ? p.run : gearOf(p, p.gear);
  if (p.nt) { p.tz = p.nt.z; PACK[id] = p; PACK_PRESETS[id] = { name: p.name, drive: p.drive || 'track', hull: hullOf(id, p, wheel), run, eng: p.eng, trans: p.trans, vmax: p.vmax, tur: { type: 'open', ring: 1, W: 1.3, Lf: 0.6, Lr: 0.7, H: p.nt.H || 0.95, fA: 0, sA: 0, rA: 0, z: R3(p.tz), bustle: 0, mat: 'rha', t: { f: 6, s: 6, r: 6, u: 5 } },
    gun: { id: p.nt.gun, L: p.nt.L || 79, brake: 'none', evac: 'none', sleeve: false, mrs: false }, crew: p.crew, add: { mg: false, spare: false, det: false, smoke: false } }; continue; } // (no turret of its own: only a machine gun on the roof)
  const t = p.tur, tz = Z(t.z), ty = topOf(p.hq)(tz), TS = t.sec.map(([z, ...q]) => [Z(z) - tz, ...[0, 1, 2].map(i => [q[i * 2], st(Y(q[i * 2 + 1])) - ty])]).sort((a, b) => b[0] - a[0]), W = 2 * Math.max(...TS.flatMap(q => q.slice(1).map(v => v[0]))), H = Math.max(...TS.map(q => q[3][1]));
  const at = v => [v[0], Z(v[1]) - tz, v[2] === undefined ? 0.3 : v[2]], gy = Y(t.gun);
  PACK_T[id] = { W: R3(W), Lf: R3(TS[0][0]), Lr: R3(-TS[TS.length - 1][0]), H: R3(H), gun: (st(gy) - ty) / H, mw: t.mw, mh: t.mh, out: t.out, ...(t.ballZ ? { ballZ: t.ballZ } : {}), cast: !!t.cast, walk: true, cas: !!t.cas, open: !!t.open, ...(t.seal ? { seal: true } : {}), ...(t.back ? { back: true } : {}), ...(t.front ? { front: true } : {}), pack: id, ...(p.rounds ? { rounds: p.rounds } : {}), rim: t.rim || [0.31, 0.26, 0.09], cup: at(t.cup), hat: at(t.hat || t.cup), sgt: at(t.sgt || t.cup), sec: TS };
  p.tz = tz; p.ty = ty; p.gy = gy; p.tsurf = surface(t.sec.map(([z, ...q]) => ({ z: Z(z), p: [0, 1, 2].map(i => [q[i * 2], Y(q[i * 2 + 1])]) })).sort((a, b) => b.z - a.z));
  const O = PACK_T[id], a = p.arm;
  PACK_PRESETS[id] = { name: p.name, drive: p.drive || 'track', hull: hullOf(id, p, wheel), run, eng: p.eng, trans: p.trans, vmax: p.vmax,
    tur: { type: id, ring: t.ring || Math.min(2.2, R3(W * 0.76)), W: O.W, Lf: O.Lf, Lr: O.Lr, H: O.H, fA: 10, sA: 5, rA: 5, z: R3(tz), bustle: 0, mat: 'rha', t: a.tur },
    gun: { id: p.gun, L: p.gunL, brake: p.brk || 'none', evac: 'none', sleeve: false, mrs: false }, crew: p.crew || { auto: false, radio: false }, add: { mg: false, spare: false, det: false, smoke: false, ...(p.add || {}) }, ...(t.gx ? { off: { gun: [t.gx, 0, 0] } } : {}) };
  PACK[id] = p;
}
export const isPack = id => Object.hasOwn(PACK, id);
// what the workshop changed about the hull: factors from the drawn size to the present one
const hullMap = (p, h, E) => ({ kx: E / p.E, ky: h.H / R3(p.yt - p.yb), kz: h.L / p.L, y0: R3(p.yb), dy: h.clr });
export const packPlace = (id, h, E) => { const p = PACK[id], m = hullMap(p, h, E); return (x, y, z) => [x * m.kx, m.dy + (y - m.y0) * m.ky, z * m.kz]; }; // from the drawing's place to the present one
export function packSecs(id, h, E) { const p = PACK[id], m = hullMap(p, h, E); return { sec: p.hq.map(q => ({ z: q.z * m.kz, p: q.p.map(([x, y]) => [x * m.kx, m.dy + (y - m.y0) * m.ky]) })), ft: {} }; }
// heights as drawn: a big or long flat part point by point, any other as a whole (wheels stay round)
const squash = (G, sq) => { if (sq) for (const g of G) { const P = g.attributes.position; let a = 1e9, b = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = P.getZ(i); a = Math.min(a, y); b = Math.max(b, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const c = (a + b) / 2, d = sq(c) - c, long = b - a > 0.6 || z1 - z0 > 0.3 && b - a < (z1 - z0) * 0.6; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setY(i, long ? sq(y) : y + d); } } return G; };
const mapGeo = (G, f) => { for (const g of G) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const [x, y, z] = f(P.getX(i), P.getY(i), P.getZ(i)); P.setXYZ(i, x, y, z); } } return G; };
const kitOf = (Q, p, S) => { const k = makeKit(Q, { px: p.px, top: S.top, wall: S.wall, on: S.on }); k.S = S; k.front = S.front; k.rear = S.rear; k.side = S.side; k.p = p; k.roof = S.roof; return k; };
// the hull's fittings and exhausts; skirts are given back as boxes for their plates
export function packHull(Q, id, h, E, skirt) {
  const p = PACK[id], m = hullMap(p, h, E), k = kitOf(Q, p, p.surf), f = (x, y, z) => [x * m.kx, m.dy + (y - m.y0) * m.ky, z * m.kz]; p.hull(k, { skirt }); { const N = fineHull(k, p, { skirt }); if (N) { const [x, y, z] = f(N.c.x, N.c.y, N.c.z); Q.door = { x, y, z, n: N.n, h: N.h }; } } const n = k.o.length, boxes = [];
  if (skirt && p.sk) { const { Z, Y } = k, x = p.sk.x, t = 0.012; for (const [a, b, y0, y1, c0 = 0, c1 = 0, xx = x] of p.sk.panels) { const za = Z(a), zb = Z(b), l = Y(y1), u = Y(y0), fr = za > zb; // panel from a to b, y0 upper; c0, c1: its upper edge drops at the front / rear end
        const pts = [[za, l + (p.sk.cut && p.sk.cut[boxes.length] ? p.sk.cut[boxes.length][0] : 0)], [za, u - c0], [zb, u - c1], [zb, l + (p.sk.cut && p.sk.cut[boxes.length] ? p.sk.cut[boxes.length][1] : 0)]]; for (const s of [1, -1]) k.slab(pts, s * xx, s * (xx + t), k.PAINT); boxes.push([l, u, Math.min(za, zb), Math.max(za, zb), xx]); } }
  const sq = p.sq ? p.sq[0] : v => v; mapGeo(squash(k.o, p.sq && p.sq[0]), f); return { geo: k.o, outlets: k.outlets.map(o => ({ ...o, p: V(...f(o.p.x, sq(o.p.y), o.p.z)) })), boxes: boxes.map(([a, b, c, d, x]) => ({ y0: f(0, a, 0)[1], y1: f(0, b, 0)[1], z0: c * m.kz, z1: d * m.kz, x: x * m.kx })), n };
}
// the loose parts of a gun that is set down to fire (emplace.js), metres round their own hinges
export function packEmplace(Q, id) { const p = PACK[id]; return p.emplace.parts(kitOf(Q, p, p.surf)); }
// the parts of a bed that folds down (foldbed.js): { name: { geo round its hinge, p: the hinge, metres } }, in the present place
// a carrier's own rear spade, drawn folded up: its parts in the hull's frame, its hinge and how far it turns down
export function packSpade(Q, id, h, E) { const p = PACK[id], f = packPlace(id, h, E), k = kitOf(Q, p, p.surf), r = p.spade(k); return { g: mapGeo(k.o, f), at: f(...r.at), down: r.down, ...(r.foot ? { foot: { g: mapGeo(r.foot.g, f), at: f(...r.foot.at), flat: r.foot.flat, rams: (r.foot.rams || []).map(q => ({ ...q, b: f(...q.b), e: f(...q.e) })) } } : {}), rams: (r.rams || []).map(q => ({ ...q, b: f(...q.b), e: f(...q.e) })) }; } // (foot: a plate on a hinge at the spade's end, flat: how far it turns on it to lie on the ground)
// the command post's radar (round its foot) and the drones in its launcher (postkit.js)
export function packPost(Q, id, h, E) { const p = PACK[id], f = packPlace(id, h, E), part = d => { const k = kitOf(Q, p, p.surf); d(k); return mapGeo(k.o, f); }; return { radar: part(p.post.radar), at: f(0, p.post.y, RAD_Z), noses: CELLS.map((c, i) => part(k => p.post.nose(k, i))) }; }
// the legs of jacks that come down when the vehicle stands (tank.js): their parts drawn up, and how far they drop
// one leg at a time, drawn standing on the ground: its beam and its foot, and how it turns when it is laid along the side (quaternions)
export function packLegs(Q, id, h, E) { const p = PACK[id], f = packPlace(id, h, E), q = (A, B, C, D) => { const m = (x, y) => { const z = x.clone().cross(y).normalize(); return new THREE.Matrix4().makeBasis(x, y.clone().addScaledVector(x, -x.dot(y)).normalize(), z); }; return new THREE.Quaternion().setFromRotationMatrix(m(C, D).multiply(m(A, B).transpose())); }; return [0, 1, 2, 3].map(i => { const L = p.legs(kitOf(Q, p, p.surf), i), side = new THREE.Vector3(0, 1, 0), qL = q(L.dir, side, L.lie, side), qF = q(L.fn, new THREE.Vector3(L.dir.x, 0, L.dir.z).normalize(), L.flat, L.lie); return { leg: mapGeo(L.leg, f), foot: mapGeo(L.foot, f), at: f(L.at.x, L.at.y, L.at.z), end: f(L.end.x, L.end.y, L.end.z), q: qL, f: qL.clone().invert().multiply(qF) }; }); }
export function packJacks(Q, id, h, E) { const p = PACK[id], f = packPlace(id, h, E), k = kitOf(Q, p, p.surf), y = p.jacks(k); return { g: mapGeo(k.o, f), drop: f(0, y, 0)[1] }; }
export function packFold(Q, id, h, E) { const p = PACK[id], m = hullMap(p, h, E), f = (x, y, z) => [x * m.kx, m.dy + (y - m.y0) * m.ky, z * m.kz], P = p.fold(kitOf(Q, p, p.surf)), free = k => k === 'foot' || k === 'screw' || k === 'hinge'; for (const k in P) { const v = P[k]; if (k === 'hinge') mapGeo(v.geo, f); if (free(k)) continue; mapGeo(v.geo, f); v.p = f(...v.p); if (v.l) { v.l *= m.kz; v.drop *= m.ky; } for (const g of v.geo) g.translate(-v.p[0], -v.p[1], -v.p[2]); } return P; }
// the gun in the hull that moves by itself (gun2.js): what turns, what tips with the barrel, what runs back; and its two axes, in the present place
export function packGun2(Q, id, h, E) {
  const p = PACK[id], m = hullMap(p, h, E), G = p.gun2, f = (x, y, z) => [x * m.kx, m.dy + (y - m.y0) * m.ky, z * m.kz], part = d => { const k = kitOf(Q, p, p.surf); d(k); return mapGeo(k.o, f); }, { Z, Y } = conv(p.px), at = (x, y, z) => V(...f(x, Y(y), Z(z)));
  return { T: part(G.shield), E: part(G.rotor), B: part(G.tube), yawAt: at(G.x, G.y, G.zc), elAt: at(G.x, G.y, G.zt), muzzle: at(G.x, G.y, G.zm) };
}
export function packTurret(Q, tu, { ty0, tz }) {
  const p = PACK[tu.type], O = PACK_T[tu.type], k = kitOf(Q, p, p.tsurf); p.turret(k); fineTurret(k, p); if (k.tnum) { const N = k.tnum, [x, y, z] = packMap(tu, { ty0, tz })(N.c.x, N.c.y, N.c.z); Q.turNum = { part: 'turret', x, y, z, n: N.n, h: N.h }; } if (p.emplace) for (const g of k.o) g.userData.grp = 'up';
  return mapGeo(squash(k.o, p.sq && p.sq[1]), packMap(tu, { ty0, tz }));
}
// from the drawing's place to the present one
export function packMap(tu, { ty0, tz }) { const p = PACK[tu.type], O = PACK_T[tu.type], kx = tu.W / O.W, ky = tu.H / O.H, kf = tu.Lf / O.Lf, kr = tu.Lr / O.Lr; return (x, y, z) => [x * kx, ty0 + (y - p.ty) * ky, tz + (z - p.tz) * (z > p.tz ? kf : kr)]; }
// the gun's own part: mantlet and what tips with it. (gx, gy, z) = the present place of the bore in the front plate
// (mky: the mantlet's height against the drawing. Not mk, that is the weight of the running gear)
export function packMant(Q, type, { gx, gy, z, k: s }) { const p = PACK[type], k = kitOf(Q, p, p.tsurf), z0 = p.tsurf.front(0, p.gy).c.z; k.zf = z0; k.gy = p.gy; p.mant(k); return mapGeo(k.o, (x, y, zz) => [gx + x * s, gy + (y - p.gy) * s * (p.mky || 1), z + (zz - z0) * s]); }
// the barrel, from the drawing's profile: stretched when a longer or shorter one is chosen. null: the workshop has fitted another gun
export function packBarrel(Q, type, gunId, { gx, gy, z, from, cal, len }) {
  let p = PACK[type]; if (gunId !== p.gun) { if (!p.alt || !p.alt[gunId]) return null; p = { ...p, ...p.alt[gunId] }; } // (alt: the drawing's second gun)
  const k = kitOf(Q, p, p.tsurf), z0 = p.tsurf.front(0, p.gy).c.z, B = p.barrel, prof = B.map(([a, r]) => [k.Z(a) - z0 + z, r]), z9 = k.Z(p.muz) - z0 + z, f = len / p.gunL, c = cal / 1000;
  prof[0][0] = Math.min(prof[0][0], from); const L = prof.map(([a, r]) => [from + (a - from) * (a > from ? f : 1), r]), e = L[L.length - 1]; k.barrel(gx, gy, L, c); let m = e[0]; if (p.brk && p.brk !== 'none' && p.brake) m += brakeGeo(k, p.brake, gx, gy, e[0] - 0.02, c, p.bs) - 0.02; if (p.muzzle) p.muzzle(k, gx, gy, e[0], c);
  return { geo: k.o, muzzleZ: Math.max(m, from + (z9 - from) * f), rOut: Math.max(...L.map(q => q[1])) };
}
