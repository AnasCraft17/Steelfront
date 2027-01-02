// Loading the gun, seen from outside: the spent case thrown out through a small ejection port in the turret, and the
// open howitzer's breech, loading tray and rammer at work. The port is put on the turret by itself wherever its wall is
// flat and free (findPort) and is as wide as the gun's calibre asks for; the case it throws is that calibre's too.
import { DKL, poseBig, setupBig } from './bigload.js';
import { IN_RACK, poseST } from './stload.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TILT } from './spg2.js';

const S = 0.92, D2R = Math.PI / 180;
const BRASS = [0.52, 0.34, 0.1], STEEL = [0.22, 0.21, 0.19], DARK = [0.02, 0.02, 0.018], OLIVE = [0.09, 0.105, 0.045];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sm = (f, a, b) => { const t = Math.max(0, Math.min(1, (f - a) / (b - a))); return t * t * (3 - 2 * t); };
export function tint(g, col) {
  g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv');
  const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const turn = (prof, col, seg = 20) => { const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg); g.rotateX(Math.PI / 2); return tint(g, col); }; // (axis along z)

// ---------------------------------------------------------------- the round's case, from the gun's calibre (mm)
// Guns up to the 1950s fire fixed rounds with a long brass case; the big smoothbores burn theirs up and leave a short steel
// stub; the howitzer's charge comes in a short brass case.
export function casingOf(g) {
  const cal = g.cal / 1000, full = g.era === 'ww2' || g.era === 'cold' || g.cal <= 105;
  return { cal, full, r: cal * 0.6, len: g.howitzer || cal > 0.15 ? cal * 3.2 : full ? Math.min(0.85, cal * 6.6) : cal * 1.7, brass: full || !!g.howitzer };
}

// ---------------------------------------------------------------- where the port goes
// all: positions (metres, three per corner) of everything on the turret; wall: only its armour. Each side is looked at from outside as a
// map of depths; a place is good when the armour is flat there and nothing hangs in front of it.
const G = 0.04; export const GRID = G;
export function depth(list, A, min = -1e9) { // (min: nothing further in than this)
  const m = new Map(), key = (a, b) => (a + 500) * 2000 + b + 500, P = [0, 0, 0], q = i => i;
  for (const p of list) for (let i = 0; i + 8 < p.length; i += 9) {
    const a = [], b = [], d = []; for (let j = 0; j < 3; j++) { P[0] = p[i + j * 3]; P[1] = p[i + j * 3 + 1]; P[2] = p[i + j * 3 + 2]; a.push(P[A.a]); b.push(P[A.b]); d.push(P[A.d] * A.s); }
    if (d[0] < min && d[1] < min && d[2] < min) continue; const D = (b[1] - b[2]) * (a[0] - a[2]) + (a[2] - a[1]) * (b[0] - b[2]); if (Math.abs(D) < 1e-9) continue;
    const x0 = Math.ceil(Math.min(...a) / G), x1 = Math.floor(Math.max(...a) / G), y0 = Math.ceil(Math.min(...b) / G), y1 = Math.floor(Math.max(...b) / G);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const u = ((b[1] - b[2]) * (x * G - a[2]) + (a[2] - a[1]) * (y * G - b[2])) / D, v = ((b[2] - b[0]) * (x * G - a[2]) + (a[0] - a[2]) * (y * G - b[2])) / D; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const z = u * d[0] + v * d[1] + (1 - u - v) * d[2], k = key(x, y), o = m.get(k); if (o === undefined || z > o) m.set(k, z);
    }
  }
  return (x, y) => m.get(key(q(x), y));
}
const SIDES = [{ a: 2, b: 1, d: 0, s: 1, c: 0 }, { a: 2, b: 1, d: 0, s: -1, c: 0.35 }, { a: 0, b: 1, d: 2, s: -1, c: 0.6 }, { a: 0, b: 2, d: 1, s: 1, c: 1.6 }]; // left (the loader's), right, rear, roof
export function findPort(all, wall, cal, want, { sides = SIDES, r = 0, tol: most = 0.07, maps = null } = {}) {
  const ro = r || Math.max(0.05, cal * 0.74), R = ro + 0.045, n = Math.ceil(R / G); let best = null;
  for (const A of sides) {
    const W = maps ? maps[0] : depth(wall, A), T = maps ? maps[1] : wall === all ? W : depth(all, A), roof = A.d === 1, p0 = [want.x || 0, want.y, want.z], ca = A.a === 0 ? 0 : Math.round(p0[2] / G), cb = roof ? Math.round(p0[2] / G) : Math.round(p0[1] / G);
    for (let x = ca - 60; x <= ca + 60; x++) for (let y = cb - 60; y <= cb + 60; y++) {
      const h = W(x, y); if (h === undefined || (maps ? h : h * A.s) < (A.d === 2 ? -1e9 : 0) && !roof && A.d === 0) continue;
      const score = A.c + Math.abs(x * G - (A.a === 0 ? 0 : p0[2])) + 1.5 * Math.abs(y * G - (roof ? p0[2] : p0[1])); if (best && score >= best.score) continue;
      const e = [W(x + n, y), W(x - n, y), W(x, y + n), W(x, y - n)]; if (e.some(v => v === undefined)) continue;
      const gx = (e[0] - e[1]) / (2 * n * G), gy = (e[2] - e[3]) / (2 * n * G), c0 = (e[0] + e[1] + e[2] + e[3] + h * 2) / 6; let tol = 0, ok = Math.abs(gx) < 0.9 && Math.abs(gy) < 1.2;
      for (let i = -n; i <= n && ok; i++) for (let j = -n; j <= n; j++) { if (i * i + j * j > n * n + 1) continue; const w = W(x + i, y + j), t = T(x + i, y + j); if (w === undefined || t - w > 0.012) { ok = false; break; } tol = Math.max(tol, Math.abs(w - c0 - gx * i * G - gy * j * G)); if (tol > most) { ok = false; break; } }
      if (!ok || best && score + tol * 8 >= best.score) continue;
      const P = [0, 0, 0], N = [0, 0, 0]; P[A.a] = x * G; P[A.b] = y * G; P[A.d] = c0 * A.s; N[A.a] = -gx; N[A.b] = -gy; N[A.d] = A.s;
      best = { score: score + tol * 8, p: V(...P), n: V(...N).normalize(), tol, r: ro, roof };
    }
  }
  return best;
}
// the port itself: a welded collar round a dark opening, and its hinged flap (metres; paint, metal: vertex colours)
export function portGeo(o, paint, metal) {
  const r = o.r, h = o.tol + 0.022, up = o.roof ? V(0, 0, -1) : V(0, 1, 0), u = up.addScaledVector(o.n, -up.dot(o.n)).normalize(), s = u.clone().cross(o.n), hs = o.roof ? 1 : s.z > 0.3 ? 1 : s.z < -0.3 ? -1 : 1;
  const M = new THREE.Matrix4().makeBasis(s, u, o.n).setPosition(o.p), at = gs => gs.map(g => g.applyMatrix4(M)), box = (w, l, t, x, y, z, c) => { const g = new THREE.BoxGeometry(w, l, t); g.translate(x, y, z); return tint(g, c); };
  const disc = new THREE.CircleGeometry(r + 0.004, 24); disc.translate(0, 0, o.tol + 0.006);
  const fix = [turn([[r + 0.04, -o.tol - 0.01], [r + 0.036, h - 0.008], [r + 0.028, h], [r, h], [r, 0]], paint, 28), tint(disc, DARK)], k = r / 0.09;
  for (const y of [-0.5, 0.5]) fix.push(box(0.05, 0.035 * k, 0.03, hs * (r + 0.045), y * r, h - 0.002, metal)); // hinge lugs on the collar
  const flap = [turn([[0.001, h + 0.026], [r * 0.8, h + 0.026], [r + 0.016, h + 0.018], [r + 0.02, h + 0.002], [0.001, h + 0.002]], paint, 28), box(0.05, r * 0.62, 0.02, hs * (r + 0.032), 0, h + 0.012, paint)];
  const pin = new THREE.CylinderGeometry(0.012, 0.012, r * 1.3, 8); pin.translate(hs * (r + 0.052), 0, h + 0.012); flap.push(tint(pin, metal));
  flap.push(box(0.018, r * 0.9, 0.014, -hs * r * 0.45, 0, h + 0.045, metal), box(0.018, 0.016, 0.03, -hs * r * 0.45, r * 0.4, h + 0.032, metal), box(0.018, 0.016, 0.03, -hs * r * 0.45, -r * 0.4, h + 0.032, metal)); // handle
  return { fix: at(fix), flap: at(flap), hinge: V(hs * (r + 0.052), 0, h + 0.012).applyMatrix4(M), axis: u, sign: hs };
}
// port for a finished turret mesh (the standard tank, model units)
export function addPort(parts, prof, g, want, paint, metal) {
  const K = 1 / S, geos = parts.turret.geos, all = geos.map(q => Float32Array.from((q.geo.index ? q.geo.toNonIndexed() : q.geo).attributes.position.array, v => v * S)), cs = casingOf(g), P = findPort(all, all, cs.cal, want); if (!P) return;
  const q = portGeo(P, paint, metal), mk = l => { const o = mergeGeometries(l, false); o.scale(K, K, K); return o; };
  geos.push({ geo: mk(q.fix), mat: geos[0].mat, mi: 0 }); parts.port = { geos: [{ geo: mk(q.flap), mat: geos[0].mat, mi: 0 }] };
  prof.port = { p: P.p.multiplyScalar(K), n: P.n, r: P.r, roof: P.roof, hinge: q.hinge.multiplyScalar(K), axis: q.axis, sign: q.sign }; prof.casing = cs;
}

// ---------------------------------------------------------------- the howitzer's breech (metres from the trunnions: x left, y up, z forward)
export function howitzerGeo(cal, paint, metal, rb) {
  const B = (w, h, l, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(x, y, z); return tint(g, c); }, b = Math.max(0.09, cal * 0.72), o = b + 0.15, r = cal / 2;
  const tube = new THREE.CylinderGeometry(rb, rb, 1.6, 24, 1, true); tube.rotateX(Math.PI / 2); tube.translate(0, 0, 0.55);
  const bore = new THREE.CylinderGeometry(b, b, 0.34, 20, 1, true); bore.rotateX(Math.PI / 2); bore.scale(-1, 1, 1); bore.translate(0, 0, -0.32); const back = new THREE.CircleGeometry(b * 1.5, 20); back.rotateY(Math.PI); back.translate(0, 0, -0.16);
  const wall = o - b, m = b + wall / 2;
  return {
    ring: [tint(tube, metal), tint(bore, DARK), tint(back, DARK), B(2 * o, wall, 0.5, 0, m, -0.42, metal), B(2 * o, wall, 0.5, 0, -m, -0.42, metal), B(wall, 2 * b, 0.5, -m, 0, -0.42, metal), B(wall, 2 * b, 0.3, m, 0, -0.32, metal), B(0.05, 0.12, 0.2, -o - 0.02, o * 0.5, -0.5, DARK)],
    block: [B(b * 2 + wall - 0.004, 2 * b - 0.006, 0.19, wall / 2, 0, -0.573, STEEL.map(v => v * 1.35)), B(b * 1.1, b * 1.1, 0.03, 0, 0, -0.68, metal), B(0.05, 0.05, 0.12, b + wall * 0.6, 0, -0.71, DARK)],
    tray: (() => { const t = new THREE.CylinderGeometry(r + 0.022, r + 0.022, 0.8, 16, 1, true, Math.PI * 0.5 + 0.35 - Math.PI, Math.PI - 0.7), i = t.clone(); i.scale(0.93, 1, 0.93); { const x = i.index.array; for (let k = 0; k < x.length; k += 3) { const w = x[k]; x[k] = x[k + 1]; x[k + 1] = w; } const N = i.attributes.normal.array; for (let k = 0; k < N.length; k++) N[k] *= -1; }
      for (const g of [t, i]) { g.rotateX(Math.PI / 2); g.translate(0, 0, -1.12); } // (the open side up)
      const arm = (z, l = [-0.34, -0.3], c = [-0.03, -r - 0.03]) => { const d = Math.hypot(c[0] - l[0], c[1] - l[1]), g = new THREE.BoxGeometry(d, 0.045, 0.05); g.rotateZ(Math.atan2(c[1] - l[1], c[0] - l[0])); g.translate((l[0] + c[0]) / 2, (l[1] + c[1]) / 2, z); return tint(g, paint); }, pin = new THREE.CylinderGeometry(0.03, 0.03, 0.75, 10); pin.rotateX(Math.PI / 2); pin.translate(-0.34, -0.3, -1.12);
      return [tint(t, paint), tint(i, metal), arm(-0.85), arm(-1.38), tint(pin, metal), B(0.08, 0.1, 0.1, 0, -r * 0.2, -1.54, paint)]; })(),
  };
}
// ---------------------------------------------------------------- the drum autoloader (after the FV4005 Stage I)
// A revolving drum of rounds hangs beside the breech. It turns the next round to its inner side, a cradle carries that across
// to the bore, a rammer drives it in. All in metres from the trunnions; the drum's rounds are drawn by setupReload.
export function drumDims(cal) { const n = cal > 0.14 ? 8 : 10, s = Math.max(0.06, cal * 0.66), Rp = s * 1.03 / Math.sin(Math.PI / n), o = Math.max(0.09, cal * 0.72) + 0.15, len = Math.min(1, cal * 5.4), z1 = -0.8; return { n, s, Rp, R: Rp + s + 0.03, x: -(o + 0.06 + 2 * s * 0.2 + Rp + s), y: 0, len, z1, zc: z1 - len / 2 }; }
// the rack of propellant charges on the other side: three by three tubes, open at the rear (from the turntable's middle, on the ring)
export function rackDims(cal, xc) { const D = drumDims(cal), r = D.s, p = 2 * r + 0.045, L = Math.max(0.6, D.len * 0.72); return { r, p, L, x: xc + 0.04 + p * 1.5, y: 0.3 + p * 1.5, z: -0.72, e: -0.72 - L / 2 + 0.005 }; }
// The picker that brings a charge from its tube to the bore: two rails slide to the rear on the rack's roof and carry a bridge; a boom
// runs out of the bridge towards the gun, on it a trolley with a telescopic mast, at whose foot three jaws grip the rim of the case.
// up: from the ring to the boom; lift: how high over the bore a charge crosses; pull: out of its tube; stand: jaws before the tube
export function pickDims(cal, gy) { const D = drumDims(cal), R = rackDims(cal, 0), lift = 2 * D.s + 0.06; return { lift, up: Math.max(R.y + R.p * 1.5 + 0.34, gy + lift + D.s + 0.25), top: R.y + R.p * 1.5, w: R.p * 1.5 + 0.02, stand: 0.12, back: 0.1 }; }
const drumCase = cal => cal * 3.2; // (length of a charge's case at most: casingOf)
export function drumGeo(what, cal, paint, metal, q = {}) {
  const D = drumDims(cal), B = (w, h, l, x, y, z, c = paint) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(x, y, z); return tint(g, c); }, T = (prof, c, x = 0, y = 0, z = 0, seg = 28) => { const g = turn(prof, c, seg); g.translate(x, y, z); return g; }, z0 = D.z1 - D.len - 0.06, zE = D.z1 + 0.06, r = D.s, o = Math.max(0.09, cal * 0.72) + 0.15;
  const rod = (rr, l, x, y, z, c = metal, ax = 'z') => { const g = new THREE.CylinderGeometry(rr, rr, l, 10); if (ax === 'z') g.rotateX(Math.PI / 2); else if (ax === 'x') g.rotateZ(Math.PI / 2); g.translate(x, y, z); return tint(g, c); };
  if (what === 'cradle') { // the thick jacket round the breech end of the tube, trunnions, the recoil gear, the arms that carry the drum
    const j = cal * 2, out = [T([[0.001, -0.17], [j * 0.86, -0.17], [j, -0.1], [j, 0.52], [j * 1.05, 0.54], [j * 1.05, 0.62], [j * 0.97, 0.64], [j * 0.9, 1.0], [j * 0.72, 1.24], [j * 0.72, 1.3], [0.001, 1.3]], paint)];
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; out.push(rod(0.016, 0.03, Math.sin(a) * j * 0.97, Math.cos(a) * j * 0.97, 0.645)); }
    for (const s of [1, -1]) out.push(rod(0.06, 1.1, s * 0.14, j + 0.05, 0.42, paint), rod(0.035, 0.3, s * 0.14, j + 0.05, 1.08), B(0.05, 0.12, 0.08, s * 0.14, j - 0.01, 0.1, paint), B(0.05, 0.12, 0.08, s * 0.14, j - 0.01, 0.8, paint));
    out.push(rod(0.12, 1.16, 0, 0, 0, metal, 'x'));
    const yb = -o - 0.09; out.push(B(0.12, 0.16, 0.9, 0.18, yb, -0.4), B(0.12, 0.16, 0.9, -0.18, yb, -0.4), B(0.1, 0.12, 1.5, -0.18, yb, zE - 0.75), B(0.1, 0.12, 1.5, 0.18, yb, zE - 0.75)); // two girders to the rear
    for (const z of [zE - 0.2, z0 + 0.22]) { const w = D.R * 2 - D.x - D.R + 0.3; out.push(B(w, 0.05, 0.09, 0.26 - w / 2, yb + 0.085, z, metal), B(w, 0.02, 0.05, 0.26 - w / 2, yb + 0.12, z, metal)); } // rails across for the loading cradle
    for (const z of [zE + 0.05, z0 - 0.05]) { out.push(B(0.1, Math.abs(yb) + 0.06, 0.05, D.x, yb / 2, z), B(0.24, 0.24, 0.05, D.x, D.y, z), rod(0.07, 0.1, D.x, D.y, z)); const h = new THREE.BoxGeometry(0.09, 0.5, 0.045); h.rotateZ(-0.75); h.translate(D.x + 0.2, yb + 0.2, z); out.push(tint(h, paint)); }
    out.push(B(0.2, 0.2, 0.26, D.x - 0.02, D.y + 0.02, zE + 0.2), rod(0.05, 0.2, D.x + 0.14, D.y, zE + 0.18), rod(0.02, 0.7, D.x + 0.3, yb + 0.16, zE - 0.1, DARK)); // the motor that turns the drum
    return out;
  }
  if (what === 'drum') { // rings, spokes, the shaft and the bars between the rounds (about the drum's own axis, put in its place)
    const out = [rod(0.05, D.len + 0.2, D.x, D.y, D.zc)], hub = Math.max(0.09, D.Rp - r - 0.02);
    for (const z of [zE, D.zc, z0]) { out.push(T([[D.R - 0.045, z - 0.025], [D.R, z - 0.025], [D.R, z + 0.025], [D.R - 0.045, z + 0.025], [D.R - 0.045, z - 0.025]], paint, D.x, D.y, 0, 36), T([[0.001, z - 0.022], [hub, z - 0.022], [hub, z + 0.022], [0.001, z + 0.022]], z === D.zc ? metal : paint, D.x, D.y, 0, 24)); }
    for (let i = 0; i < D.n; i++) { const a = (i + 0.5) / D.n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); // (a slot lies at angle i/n, the bars half-way)
      const bar = new THREE.BoxGeometry(0.03, 0.055, D.len + 0.12); bar.rotateZ(a); bar.translate(D.x + c * (D.R - 0.015), D.y + s * (D.R - 0.015), D.zc); out.push(tint(bar, paint));
      for (const z of [zE, z0]) { const l = D.R - hub, sp = new THREE.BoxGeometry(l, 0.045, 0.03); sp.rotateZ(a); sp.translate(D.x + c * (hub + l / 2 - 0.01), D.y + s * (hub + l / 2 - 0.01), z); out.push(tint(sp, metal)); }
      const rail = new THREE.BoxGeometry(0.02, 0.03, D.len + 0.08); rail.rotateZ(a); rail.translate(D.x + c * hub, D.y + s * hub, D.zc); out.push(tint(rail, metal)); }
    return out;
  }
  if (what === 'slide') { // the picker's rails and bridge (from the middle of the bridge)
    const k = pickDims(cal, 1), l = drumCase(cal) + 0.44, out = []; for (const s of [1, -1]) out.push(B(0.045, 0.05, l, s * k.w, 0, l / 2, metal), B(0.09, 0.13, 0.13, s * k.w, 0, 0), B(k.w * 2, 0.11, 0.022, 0, 0, s * 0.046));
    out.push(B(k.w * 2, 0.02, 0.115, 0, 0.062, 0), rod(0.022, l * 0.7, k.w - 0.07, 0.02, l * 0.35, metal)); return out;
  }
  if (what === 'tray') { // drawn with its trough under the bore; two claws, the rammer's housing behind it
    const R = r + 0.018, t = new THREE.CylinderGeometry(R, R, D.len * 0.92, 16, 1, true, Math.PI * 0.5 + 0.55 - Math.PI, Math.PI - 1.1), i = t.clone(); i.scale(0.94, 1, 0.94); { const x = i.index.array; for (let k = 0; k < x.length; k += 3) { const w = x[k]; x[k] = x[k + 1]; x[k + 1] = w; } const N = i.attributes.normal.array; for (let k = 0; k < N.length; k++) N[k] *= -1; }
    for (const g of [t, i]) { g.rotateX(Math.PI / 2); g.translate(0, 0, D.zc); } const yb = -o - 0.09, h = -R - yb - 0.1, out = [tint(t, paint), tint(i, metal)];
    for (const z of [zE - 0.2, z0 + 0.22]) out.push(B(0.24, 0.05, 0.16, 0, yb + 0.15, z, metal), B(0.1, h, 0.07, 0, yb + 0.12 + h / 2, z));
    out.push(B(0.06, 0.05, 0.5, 0, -R - 0.03, z0 - 0.05), B(0.24, 0.26, 0.3, 0, 0.02, z0 - 0.3), rod(cal * 0.3, 0.12, 0, 0, z0 - 0.12, metal), rod(0.045, 0.36, 0.15, 0.06, z0 - 0.28, paint), rod(0.045, 0.36, -0.15, 0.06, z0 - 0.28, paint));
    return out;
  }
  if (what === 'table') { // on the turntable (from its middle, on the ring): the platform behind, the rack of spare rounds, the gunner's seat and sight
    const w = Math.max(1.5, q.ring), zb = -q.ring / 2 - 0.35, x0 = q.xc + 0.1, out = [B(w * 0.62, 0.04, 1.15, 0.12, 0.2, zb - 0.15, metal), B(w * 0.64, 0.05, 0.05, 0.12, 0.19, zb - 0.72), B(0.05, 0.05, 1.15, 0.12 + w * 0.31, 0.19, zb - 0.15), B(0.05, 0.05, 1.15, 0.12 - w * 0.31, 0.19, zb - 0.15)];
    for (let a = 0; a < 9; a++) for (let b = 0; b < 8; b++) { const g = new THREE.CircleGeometry(0.022, 6); g.rotateX(-Math.PI / 2); g.translate(0.12 + (a - 4) * w * 0.062, 0.222, zb + 0.32 - b * 0.13); out.push(tint(g, DARK)); } // chequered with holes
    const { p, L, x: rx, y: ry, z: rz, e } = rackDims(cal, q.xc); // three by three tubes, the charges in them are drawn by setupReload
    out.push(B(p * 3 + 0.03, 0.03, L, rx, ry + p * 1.5, rz), B(p * 3 + 0.03, 0.03, L, rx, ry - p * 1.5, rz), B(0.03, p * 3, L, rx - p * 1.5, ry, rz), B(0.03, p * 3, L, rx + p * 1.5, ry, rz), B(p * 3, p * 3, 0.03, rx, ry, rz + L / 2), B(p * 3, p * 3, 0.02, rx, ry, rz - L / 2 + 0.09), B(0.3, 0.12, 0.5, rx - 0.1, 0.24, rz + 0.05));
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { out.push(T([[r * 1.0, 0.075], [r * 1.0, 0], [r * 1.1, 0], [r * 1.1, 0.075]], metal, rx + a * p, ry + b * p, e, 18)); const g = new THREE.CircleGeometry(r, 18); g.rotateY(Math.PI); g.translate(rx + a * p, ry + b * p, e + 0.07); out.push(tint(g, DARK)); }
    { const k = pickDims(cal, q.gy), zr = rz - L / 2; // the slides on the roof that hold the picker's rails
      for (const s of [1, -1]) { for (const z of [zr + 0.05, zr + 0.3]) out.push(B(0.05, k.up - k.top - 0.02, 0.07, rx + s * k.w, (k.up + k.top) / 2 - 0.02, z), B(0.09, 0.03, 0.1, rx + s * k.w, k.up - 0.042, z, metal), B(0.09, 0.03, 0.1, rx + s * k.w, k.up + 0.042, z, metal), B(0.02, 0.1, 0.1, rx + s * (k.w + 0.036), k.up, z, metal));
        out.push(rod(0.02, 0.36, rx + s * k.w, k.top + 0.06, zr + 0.175)); }
      out.push(B(k.w * 2, 0.05, 0.05, rx, k.top + 0.05, zr + 0.3), B(0.16, 0.13, 0.22, rx + k.w - 0.14, k.top + 0.07, zr + 0.42), rod(0.05, 0.14, rx + k.w - 0.29, k.top + 0.08, zr + 0.42, metal, 'x')); } // (its motor)
    out.push(B(0.3, 0.4, 0.26, x0 + 0.2, 0.5, 0.42), B(0.24, 0.16, 0.02, x0 + 0.2, 0.58, 0.28, DARK), B(0.32, 0.06, 0.3, x0 + 0.2, 0.42, 0, DARK), B(0.32, 0.3, 0.05, x0 + 0.2, 0.6, -0.17, DARK), rod(0.03, 0.24, x0 + 0.2, 0.3, 0, metal, 'y'), B(0.46, 0.04, 0.85, x0 + 0.18, 0.2, 0.14, metal)); // the gunner beside the gun
    return out;
  }
}
export const FREE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 }), FREE_IN = FREE.clone(); // (its own for the instanced ones: see roadside.js)
const GEO = new Map(), geo = (k, f) => GEO.get(k) || (GEO.set(k, f()), GEO.get(k));
const caseGeo = c => geo('c' + [c.r, c.len, c.brass], () => { const { r, len } = c, col = c.brass ? BRASS : STEEL, h = len / 2, neck = c.full ? c.cal * 0.52 : r * 0.96, sh = c.full ? h - len * 0.24 : h - 0.01;
  const inner = turn([[neck * 0.93, h], [neck * 0.93, h - Math.min(0.16, len * 0.5)], [0.001, h - Math.min(0.16, len * 0.5)]], DARK);
  return mergeGeometries([turn([[0.001, -h], [r * 0.3, -h], [r * 0.32, -h + 0.004], [r * 1.08, -h], [r * 1.08, -h + r * 0.12], [r * 0.97, -h + r * 0.18], [r, -h + r * 0.3], [r * 0.95, sh], [neck, sh + len * (c.full ? 0.08 : 0.01)], [neck, h], [neck * 0.93, h]], col), inner], false); }); // base at -z
const shellGeo = cal => geo('s' + cal, () => { const r = cal / 2, P = [[0.001, -0.39], [r * 0.88, -0.39], [r * 0.97, -0.32], [r, -0.3], [r, 0.02]]; for (let i = 1; i <= 8; i++) { const t = i / 8; P.push([r * (1 - 0.78 * Math.pow(t, 1.9)), 0.02 + 0.33 * t]); }
  return mergeGeometries([turn(P, OLIVE, 22), turn([[r * 1.012, -0.31], [r * 1.02, -0.305], [r * 1.02, -0.275], [r * 1.012, -0.27]], BRASS.map(v => v * 0.8), 22), turn([[r * 1.006, 0.01], [r * 1.008, 0.012], [r * 1.008, 0.03], [r, 0.032]], [0.5, 0.36, 0.03], 22), turn([[r * 0.22, 0.35], [r * 0.24, 0.36], [r * 0.14, 0.43], [0.001, 0.44]], [0.35, 0.33, 0.28], 14)], false); });

// ---------------------------------------------------------------- on a tank
export function setupReload(t, model, mk) {
  const P = t.M.port, H = t.M.hbr; t.rl = null;
  if (P && model.parts.port) { const g = new THREE.Group(), par = t.M.portHull ? t.body : t.turretMesh; g.position.copy(P.hinge); par.add(g); mk('port', g).position.copy(P.hinge).negate(); t.portFlap = g; t.portAt = par; }
  if (t.M.laying) { t.hw = t.M.laying.map((w, i) => { const g = new THREE.Group(); g.position.set(...w.p).multiplyScalar(1 / S); if (w.ax === 'x') g.quaternion.setFromAxisAngle(V(0, 1, 0), w.out ? Math.PI / 2 : -Math.PI / 2); else g.quaternion.setFromAxisAngle(V(1, 0, 0), TILT); const s = new THREE.Group(); g.add(s); t.turretMesh.add(g); mk('lw' + i, s); return { w, g, s }; }); }
  if (H && H.drum) { setupDrum(t, H, mk); poseReload(t, 1); return; }
  if (H && t.M.loadAt) setupBox(t, mk);
  if (H && !model.parts.htray) { t.hbr.block = model.parts.hblock ? (() => { const g = new THREE.Group(); t.barrelRecoil.add(g); mk('hblock', g); return g; })() : new THREE.Group(); }
  else if (H && model.parts.hblock) { // block and barrel recoil together, the tray hangs on the cradle
    const K = 1 / S, o = t.M.gunPivot, part = (k, par) => { const g = new THREE.Group(); par.add(g); mk(k, g); return g; }, free = g => { const m = new THREE.Mesh(g, FREE); m.scale.setScalar(K); m.castShadow = m.receiveShadow = true; m.userData.extra = true; m.visible = false; return m; };
    const h = Object.assign(t.hbr = t.hbr || {}, { block: part('hblock', t.barrelRecoil), swing: new THREE.Group(), K });
    h.swing.position.set(o.x - 0.34 * K, o.y - 0.3 * K, o.z); t.gunFrame.add(h.swing); const tr = part('htray', h.swing); tr.position.copy(h.swing.position).negate();
    h.shell = free(shellGeo(H.cal)); h.charge = free(caseGeo(t.M.casing)); const rod = new THREE.CylinderGeometry(0.018, 0.018, 1, 8); rod.rotateX(Math.PI / 2); rod.translate(0, 0, -0.5); h.rod = free(tint(rod, STEEL)); const hd = new THREE.CylinderGeometry(H.cal * 0.36, H.cal * 0.36, 0.05, 14); hd.rotateX(Math.PI / 2); h.head = free(tint(hd, DARK));
    for (const m of [h.rod, h.head]) { h.swing.add(m); m.position.set(0.34 * K, 0.3 * K, 0); } t.gunFrame.add(h.shell, h.charge);
  }
  poseReload(t, 1);
}
// ---- rounds the loader handles by hand: standing in their crate (or lying in their rack), one of each in his hands
const roundGeo = c => geo('r' + c.cal, () => { const r = c.cal / 2, h = c.len / 2, k = c.cal, P = [[r, h - 0.03], [r, h + k * 0.9]]; for (let i = 1; i <= 7; i++) { const t = i / 7; P.push([r * (1 - 0.66 * Math.pow(t, 1.9)), h + k * (0.9 + 1.75 * t)]); }
  const b = r * 0.34, z = h + k * 2.65; return mergeGeometries([caseGeo(c), turn(P, OLIVE, 18), turn([[r * 1.01, h + k * 0.1], [r * 1.03, h + k * 0.13], [r * 1.03, h + k * 0.25], [r * 1.01, h + k * 0.28]], BRASS, 18), turn([[r * 1.004, h + k * 0.78], [r * 1.006, h + k * 0.79], [r * 1.006, h + k * 0.92], [r, h + k * 0.93]], [0.5, 0.36, 0.03], 18), turn([[b * 1.06, z - 0.002], [b * 1.06, z + k * 0.08], [b * 0.96, z + k * 0.1], [b * 0.6, z + k * 0.45], [b * 0.42, z + k * 0.58], [0.001, z + k * 0.59]], [0.35, 0.33, 0.28], 14)], false); }); // a fixed round, its case about the middle: driving band, painted ring, fuse
const UP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
function setupBox(t, mk) {
  const F = t.M.loadAt.hull ? t.body : t.turretMesh, A = t.M.loadAt, H = t.M.hbr, c = t.M.casing, K = 1 / S, h = t.hbr = { K, A, took: 0, f0: 1, pkS: false, pkC: false, key: -1 }, free = g => { const m = new THREE.Mesh(g, FREE); m.scale.setScalar(K); m.castShadow = m.receiveShadow = true; m.userData.extra = true; m.visible = false; F.add(m); return m; };
  const gS = A.kind === 'hand' || A.kind === 'shelf' ? roundGeo(c) : shellGeo(H.cal), gC = caseGeo(c); h.cs = free(gS); h.cc = free(gC); h.halfC = c.len / 2;
  if (A.kind === 'karl') { setupCrane(t, h, mk); h.cs.scale.set(K, K, K * 2); h.cc.scale.set(K * 0.76, K * 0.76, K * 0.42); const rod = new THREE.CylinderGeometry(0.05, 0.05, 1, 10); rod.rotateX(Math.PI / 2); rod.translate(0, 0, -0.5); h.rod = free(tint(rod, STEEL)); const hd = new THREE.CylinderGeometry(0.24, 0.24, 0.07, 20); hd.rotateX(Math.PI / 2); h.head = free(tint(hd, DARK)); return; }
  h.n = A.S.length; const inst = (g, L) => { if (!L.length) return null; const I = new THREE.InstancedMesh(g, FREE_IN, L.length); I.scale.setScalar(K); I.frustumCulled = false; I.castShadow = I.receiveShadow = true; I.userData.extra = true; F.add(I); return I; };
  if (A.kind === 'shelf') setupShelf(t, h);
  h.boxS = inst(gS, A.S); h.boxC = inst(gC, A.C);
}
// a gun served from behind: the wedge that closes its breech, and the step that comes out from under the platform for the loader
function setupShelf(t, h) {
  const A = h.A, K = h.K, [sx, sy, sz, w] = A.step, l = 0.95, o = t.M.gunPivot, B = (a, b, c, x, y, z, q = STEEL) => { const g = new THREE.BoxGeometry(a, b, c); g.translate(x, y, z); return tint(g, q); }, mesh = L => { const m = new THREE.Mesh(mergeGeometries(L, false), FREE); m.scale.setScalar(K); m.castShadow = m.receiveShadow = true; m.userData.extra = true; return m; };
  const ribs = [B(w, 0.014, l, 0, 0, 0)]; for (let i = 0; i < 9; i++) ribs.push(B(w - 0.04, 0.006, 0.018, 0, 0.009, -l / 2 + 0.06 + i * 0.104, [0.12, 0.115, 0.1])); for (const s of [1, -1]) ribs.push(B(0.035, 0.05, l, s * (w / 2 - 0.02), -0.028, 0), B(0.035, 0.05, l, s * 0.3, -0.03, 0));
  h.step = mesh(ribs); h.step.position.set(sx, sy, sz).multiplyScalar(K); h.stepZ = sz * K; h.stepL = l - 0.03; t.body.add(h.step);
  h.wedge = mesh([B(0.17, 0.22, 0.05, 0, 0, 0), B(0.03, 0.05, 0.02, 0.05, 0.03, -0.03, DARK), B(0.05, 0.012, 0.03, -0.06, -0.06, -0.03, DARK)]); h.wedge.position.set(o.x, o.y, o.z + (A.rear - 0.02) * K); t.barrelRecoil.add(h.wedge);
}
// the racks hold what the tank still has: a round is gone from its place as soon as the loader has drawn it, and stays gone
function poseShelf(t, f) {
  const h = t.hbr, A = h.A, load = t.puppet ? f < 1 : !!t.loading, all = t.puppet || !t.ammo ? 99 : stock(t, 99) + (t.loading ? 1 : 0);
  if (h.pkS && (f >= 1 || f < h.f0 - 1e-6 && h.f0 > 0.8)) h.took++; if (h.all < h.n && all > h.all) h.took = Math.max(0, h.n - all); h.all = all; if (h.took >= h.n) h.took = 0; // (filled up again from outside; with more on board than fit the racks they are refilled when they are empty)
  const pk = h.pkS = load && f < 1 && f >= PICKS.shelf[0], left = Math.min(h.n - h.took, all); h.f0 = f; h.slot = Math.min(h.n - 1, h.n - left); h.cs.visible &&= pk && f < HOME + 0.03; h.cc.visible = false;
  h.step.position.z = h.stepZ - h.stepL * h.K * (load ? sm(f, 0, 0.09) * (1 - sm(f, 0.95, 1)) : 0); h.wedge.position.x = t.M.gunPivot.x - 0.17 * h.K * sm(f, 0.04, 0.09) * (1 - sm(f, HOME + 0.01, HOME + 0.05));
  const key = left * 2 + (pk ? 1 : 0); if (key === h.key) return; h.key = key;
  for (let i = 0; i < h.n; i++) { const [p, q] = roundAt(t, 'S', i); h.boxS.setMatrixAt(i, _m.compose(p, q, _a.setScalar(i >= h.n - left + (pk ? 1 : 0) ? 1 : 0))); } h.boxS.instanceMatrix.needsUpdate = true;
}
// where round i rests (metres, the middle of its mesh) -> [place, turn]
export const roundAt = (t, k, i) => { const A = t.hbr.A, p = (k === 'C' ? A.C : A.S)[i]; return A.kind === 'hand' || A.kind === 'shelf' ? [V(...p), new THREE.Quaternion()] : [V(p[0], p[1] + (k === 'C' ? t.hbr.halfC : 0.39), p[2]), UP]; };
// when (part of the loading time) the loader's hands close on a round and let go of it: [shell, charge]
export const PICKS = { tray: [0.13, 0.435], hand: [0.12, 9], karl: [9, 9], shelf: [0.2, 9] }, LAID = [0.28, 0.585], PUSHED = 0.55, HOME = 0.62; // (PUSHED, HOME: a fixed round is home in the breech, taken from a crate or from a rack)
// a point of the gun (metres from the trunnions) in the turret's frame, and where the tray holds a round now -> [place, turn]
export const gunPoint = (t, v) => v.applyQuaternion(t.gun.quaternion).addScaledVector(t.M.gunPivot, S);
export const turnQ = t => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), t.turretYaw || 0); // (seen from the hull: with the mounting's traverse)
export const gunFromHull = (t, v) => { const c = t.M.turretPivot.clone().multiplyScalar(S); return gunPoint(t, v).sub(c).applyQuaternion(turnQ(t)).add(c); };
export const trayAt = (t, k) => { const m = k === 'C' ? t.hbr.charge : t.hbr.shell; return [gunPoint(t, m.position.clone().sub(t.M.gunPivot).multiplyScalar(S)), t.gun.quaternion.clone().multiply(m.quaternion)]; };
// the layer's handwheels follow the gun; gripOf: where the handle of one is (metres, turret's frame)
export function layWheels(t) { if (t.hw) for (const { w, s } of t.hw) s.rotation.z = (w.by === 'yaw' ? t.turretYaw || 0 : t.gunElev || 0) * w.k; }
export const gripOf = ({ w, g, s }) => V(w.r, 0, w.out ? -0.105 : -0.065).applyQuaternion(s.quaternion).applyQuaternion(g.quaternion).add(V(...w.p));
// the crate empties by one shell and one charge a loading; when the last is gone it is filled up from the vehicle's supply
function poseBox(t, f) {
  const h = t.hbr, A = h.A; if (!h.boxS) return; const [a, b] = PICKS[A.kind];
  if (f < h.f0 - 1e-6) { if (h.pkS && h.f0 < 0.8) { h.pkS = h.pkC = false; } else if (h.pkS) h.took++; h.pkS = h.pkC = false; if (h.took >= h.n) h.took = 0; }
  const load = t.puppet ? f < 1 : !!t.loading; if (load && f >= a) h.pkS = true; if (load && f >= b) h.pkC = true;
  if (f >= 1 && h.pkS) { h.pkS = h.pkC = false; h.took++; if (h.took >= h.n) h.took = 0; } h.f0 = f; h.slot = h.took;
  h.cs.visible &&= h.pkS && f < (A.kind === 'hand' ? PUSHED + 0.05 : LAID[0]); h.cc.visible &&= h.pkC && f < LAID[1]; // (moved by the man who carries them: crew.js)
  const left = t.puppet || !t.ammo ? 99 : stock(t, 99) + (t.loading ? 1 : 0), key = h.took * 100 + (h.pkS ? 10 : 0) + (h.pkC ? 20 : 0) + Math.min(left, 9) / 10; if (key === h.key) return; h.key = key;
  for (const [I, k, pk] of [[h.boxS, 'S', h.pkS], [h.boxC, 'C', h.pkC]]) if (I) { for (let i = 0; i < h.n; i++) { const on = i >= h.took + (pk ? 1 : 0) && i < h.took + left, [p, q] = roundAt(t, k, i); I.setMatrixAt(i, _m.compose(p, q, _a.setScalar(on ? 1 : 0))); } I.instanceMatrix.needsUpdate = true; }
}
// the time table of the loading with a man at the tray: his ways to the crate, the gear's own movements in between
const TIMES = [[0, 0], [0.06, 0.12], [0.12, 0.21], [0.285, 0.212], [0.52, 0.44], [0.56, 0.49], [0.6, 0.5], [1, 1]], HAND = [[0, 0], [0.2, 0.2], [0.57, 0.7], [0.63, 0.76], [1, 1]];
const warp = (L, f) => { let i = 1; while (i < L.length - 1 && f > L[i][0]) i++; const [a, b] = L[i - 1], [c, d] = L[i]; return b + (d - b) * Math.max(0, Math.min(1, (f - a) / (c - a))); };
// Karl: a crane on the rear deck lifts the shell, then the charge, out of their hatches, swings them over the loading rail and lets them down on
// it; there they are pushed into the breech. Everything follows from the hook's way: [time, yaw, reach, height of the hook over the deck, 0 shell .. 1 charge]
const KA = [0.92, 0.5], KL = [0.78, 0.4], KR = [0.3, 0.27]; // the stirrup's length over the round's middle; half length; radius
const KS = { S: [0.055, 0.13, 0.19, 0.24, 0.27, 0.46], C: [0.43, 0.49, 0.55, 0.6, 0.63, 0.76] }; // hooked on, lifted, over the rail, laid down, pushed off, in the breech
const deckY = A => A.y - 0.17, rest = k => k ? 0.32 : -0.25; // (how deep the rounds stand in their hatches)
function craneKeys(A) {
  if (A.keys) return A.keys; const [mx, mz] = A.mast, to = (x, z) => [Math.atan2(x - mx, z - mz), Math.hypot(x - mx, z - mz)], s = to(A.tub[0], A.tub[2]), c = to(A.cht[0], A.cht[1]), r = to(0, A.tub[2] + 0.35), l = A.rail - deckY(A), w = [Math.PI, A.jib * 0.997], S = KS.S, C = KS.C;
  return A.keys = [[0, ...w, 1.55, 0], [0.035, ...s, 1.5, 0], [S[0], ...s, rest(0) + KA[0], 0], [S[1], ...s, 2.95, 0], [S[2], ...r, 2.95, 0], [S[3], ...r, l + KR[0] + KA[0], 0], [0.265, ...r, 2.8, 0], [0.37, ...c, 2.1, 1], [C[0], ...c, rest(1) + KA[1], 1], [C[1], ...c, 2.2, 1], [C[2], ...r, 2.2, 1], [C[3], ...r, l + KR[1] + KA[1], 1], [0.625, ...r, 2.35, 1], [0.75, ...w, 1.55, 0.5], [1, ...w, 1.55, 0]];
}
export function craneAt(t, f) { // -> { yaw, reach, y (hook, metres), k, turn (of the crank) }
  const L = craneKeys(t.hbr.A); let i = 1; while (i < L.length - 1 && f > L[i][0]) i++; const a = L[i - 1], b = L[i], u = sm(f, a[0], b[0]), q = a.map((v, n) => v + (b[n] - v) * u); let turn = 0; for (let n = 1; n <= i; n++) { const w = Math.abs(L[n][1] - L[n - 1][1]) * 4 + Math.abs(L[n][3] - L[n - 1][3]) * 9 + Math.abs(L[n][2] - L[n - 1][2]) * 4; turn += n < i ? w : w * u; }
  return { yaw: q[1], reach: q[2], y: deckY(t.hbr.A) + q[3], k: q[4], turn };
}
// a round at f -> [place, turn, on the way in 0..1, half its length, its radius] or null when it is in the gun
export function karlRound(t, k, f) {
  const A = t.hbr.A, n = k === 'S' ? 0 : 1, [a, , b, c, d, e] = KS[k], x = n ? A.cht[0] : A.tub[0], z = n ? A.cht[1] : A.tub[2]; if (f > e + 0.01 && f < 0.86) return null;
  if (f <= a || f >= 0.86) return [V(x, deckY(A) + rest(n) - (f > a ? 2.2 * KL[n] * (1 - sm(f, 0.86, 0.98)) : 0), z), UP.clone(), 0, KL[n], KR[n]]; // (the next one comes up from below)
  if (f <= c) { const q = craneAt(t, f), v = sm(f, b - 0.005, c - 0.006); return [V(A.mast[0] + Math.sin(q.yaw) * q.reach, q.y - KA[n], A.mast[1] + Math.cos(q.yaw) * q.reach), UP.clone().slerp(_i.identity(), v), 0, KL[n], KR[n]]; }
  const y = t.M.gunPivot.y * S, g = sm(f, d, e), hl = KL[n], r = KR[n], z0 = A.tub[2] + 0.35, z1 = A.pz - 1.9 + hl + 0.05, zz = z0 + (z1 - z0) * g, ry = A.rail + r, near = sm(zz + hl, A.pz - 2.6, A.pz - 1.95); return [V(0, ry + (y - ry) * near, zz), new THREE.Quaternion(), g, hl, r];
}
function setupCrane(t, h, mk) { // parts of the builder: crM turning head, crJ jib (along z), crK the operator's crank, crH hook with the stirrup (one metre long, a metre between its arms)
  const A = h.A, K = h.K, grp = (k, par, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z).multiplyScalar(K); par.add(g); if (k) mk(k, g); return g; }, d = deckY(A), T = t.turretMesh;
  h.crM = grp('crM', T, A.mast[0], d + A.mastH, A.mast[1]); h.crJ = grp('crJ', h.crM, 0, 0, 0); h.crK = grp('crK', T, ...A.crank); h.crK.rotation.y = -Math.PI / 2; h.crH = grp('crH', T, 0, 0, 0); h.crA = grp('crA', h.crH, 0, 0, 0);
  const rope = new THREE.CylinderGeometry(0.012, 0.012, 1, 6); rope.translate(0, -0.5, 0); h.rope = new THREE.Mesh(tint(rope, DARK), FREE); h.rope.userData.extra = true; h.rope.castShadow = true; T.add(h.rope); h.strut = new THREE.Mesh(h.rope.geometry, FREE); h.strut.userData.extra = true; T.add(h.strut);
  h.gate = grp('crG', t.barrelRecoil, ...A.gate);
}
function poseCrane(t, f) {
  const h = t.hbr, A = h.A, K = h.K, q = craneAt(t, f), d = deckY(A), e = Math.acos(Math.min(1, q.reach / A.jib)), tip = V(A.mast[0] + Math.sin(q.yaw) * q.reach, d + A.mastH + Math.sin(e) * A.jib, A.mast[1] + Math.cos(q.yaw) * q.reach);
  h.crM.rotation.y = q.yaw; h.crJ.rotation.x = -e; h.crK.children.forEach(m => { m.rotation.z = -q.turn; }); h.rope.position.copy(tip).multiplyScalar(K); h.rope.scale.set(K, Math.max(0.02, tip.y - q.y) * K, K); h.crH.position.set(tip.x, q.y, tip.z).multiplyScalar(K);
  h.crA.scale.set(2 * (KR[0] + (KR[1] - KR[0]) * q.k) + 0.04, KA[0] + (KA[1] - KA[0]) * q.k, 1); const top = V(A.mast[0], d + A.mastH + 0.42, A.mast[1]), l = tip.distanceTo(top); h.strut.position.copy(top).multiplyScalar(K); h.strut.scale.set(K, l * K, K); h.strut.quaternion.setFromUnitVectors(V(0, -1, 0), tip.clone().sub(top).normalize());
  h.gate.rotation.y = -1.9 * sm(f, 0.01, 0.06) * (1 - sm(f, 0.79, 0.85));
}
export const crankGrip = (t, i) => { const h = t.hbr, r = h.A.crankR, a = -craneAt(t, t.rlF === undefined ? 1 : t.rlF).turn + i * Math.PI; return V(Math.cos(a) * r, Math.sin(a) * r, i ? 0.065 : -0.065).applyQuaternion(h.crK.quaternion).add(V(...h.A.crank)); };
function poseKarl(t, f) {
  const h = t.hbr, K = h.K, low = t.gunElev < 0.04, more = t.puppet || stock(t, 1) > 0, at = k => { const q = f < 0.86 || more ? karlRound(t, k, f) : null; return q && (low || !q[2]) ? q : null; }, s = at('S'), c = at('C'); poseCrane(t, f);
  for (const [m, q] of [[h.cs, s], [h.cc, c]]) { m.visible = !!q; if (q) { m.position.copy(q[0]).multiplyScalar(K); m.quaternion.copy(q[1]); } }
  const e = s && s[2] > 0 ? s : c && c[2] > 0 ? c : null; h.rod.visible = h.head.visible = !!e; if (e) { const z = e[0].z - e[3] - 0.04, zr = Math.min(h.A.tub[2] - 1.0, z - 0.1); h.head.position.set(0, e[0].y, z).multiplyScalar(K); h.rod.position.copy(h.head.position); h.rod.scale.set(K, K, (z - zr) * K); }
}
// separate loading, as on the real gun: the drum holds the shells, the rack the propellant charges in their cases
const shellLen = (c, D) => Math.min(D.len * 0.92, c.cal * 4.3), chargeLen = c => Math.max(c.len, c.cal * 3);
const drumShell = (c, D) => geo('ds' + c.cal, () => { const q = c.cal / 2, l = shellLen(c, D), h = l / 2, P = [[q, -h + l * 0.1], [q, l * 0.08]]; for (let i = 1; i <= 7; i++) { const t = i / 7; P.push([q * (1 - 0.8 * Math.pow(t, 1.9)), l * (0.08 + 0.38 * t)]); }
  return mergeGeometries([turn([[0.001, -h + 0.012], [q * 0.5, -h + 0.012], [q * 0.52, -h], [q * 0.86, -h], [q, -h + l * 0.1]], OLIVE, 18), turn(P, OLIVE, 18), turn([[q * 1.02, -h + l * 0.12], [q * 1.035, -h + l * 0.13], [q * 1.035, -h + l * 0.18], [q * 1.02, -h + l * 0.19]], BRASS, 18), turn([[q * 1.008, l * 0.02], [q * 1.008, l * 0.06]], [0.5, 0.38, 0.06], 18), turn([[q * 0.2, l * 0.46], [q * 0.12, h], [0.001, h]], [0.35, 0.33, 0.28], 10)], false); });
const drumCharge = c => geo('dp' + c.cal, () => { const r = c.r * 0.97, h = chargeLen(c) / 2, col = c.brass ? BRASS : [0.3, 0.22, 0.11];
  return mergeGeometries([turn([[0.001, -h + 0.006], [r * 0.3, -h + 0.006], [r * 0.32, -h], [r * 0.9, -h], [r * 1.07, -h], [r * 1.07, -h + 0.014], [r * 0.95, -h + 0.02], [r, -h + 0.035], [r * 0.96, h - 0.02], [r * 0.93, h]], col, 18), turn([[r * 0.93, h - 0.006], [0.001, h - 0.012]], [0.34, 0.27, 0.16], 18)], false); });
function setupDrum(t, H, mk) {
  const K = 1 / S, D = H.drum, o = t.M.gunPivot, grp = (k, par) => { const g = new THREE.Group(); par.add(g); mk(k, g); return g; }, h = t.hbr = { D, K, block: grp('hblock', t.barrelRecoil), tray: grp('htray', t.gunFrame), drum: new THREE.Group(), step: 0, F: -1 };
  h.drum.position.set(o.x + D.x * K, o.y + D.y * K, o.z); t.gunFrame.add(h.drum); grp('hdrum', h.drum).children.forEach(m => m.position.copy(h.drum.position).negate());
  const c = t.M.casing, g = drumShell(c, D), I = h.rounds = new THREE.InstancedMesh(g, FREE_IN, D.n); I.scale.setScalar(K); I.frustumCulled = false; I.castShadow = I.receiveShadow = true; I.userData.extra = true; h.drum.add(I);
  const free = (q, par) => { const m = new THREE.Mesh(q, FREE); m.scale.setScalar(K); m.castShadow = m.receiveShadow = true; m.userData.extra = true; m.visible = false; par.add(m); return m; }; h.round = free(g, t.gunFrame);
  const q = drumCharge(c), R = h.R = H.rack; h.Ls = shellLen(c, D); h.Lc = chargeLen(c); h.charge = free(q, t.turretMesh); // (the rack stands on the turntable, it does not follow the gun up and down)
  const J = h.charges = new THREE.InstancedMesh(q, FREE_IN, 9); J.scale.setScalar(K); J.frustumCulled = false; J.receiveShadow = true; J.userData.extra = true; t.turretMesh.add(J); h.tube = i => V(R.x + (i % 3 - 1) * R.p, R.y + (1 - (i / 3 | 0)) * R.p, R.e + 0.045 + h.Lc / 2); // (tube 0..8 from the top)
  { const k = R.pick, box = (w, H2, l, x, y, z, c = STEEL) => { const m = new THREE.BoxGeometry(w, H2, l); m.translate(x, y, z); return tint(m, c); }, bar = (rr, l, x, y, z, ax, c = STEEL) => { const m = new THREE.CylinderGeometry(rr, rr, l, 12); if (ax === 'x') m.rotateZ(Math.PI / 2); if (ax === 'z') m.rotateX(Math.PI / 2); m.translate(x, y, z); return tint(m, c); }, all = (key, l) => { const m = free(geo(key + c.cal, () => mergeGeometries(l(), false)), t.turretMesh); m.visible = true; return m; }, rr = c.r * 1.04, YEL = [0.55, 0.36, 0.03], w = Math.max(k.w * 2, R.x - k.w + 0.08);
    const slide = new THREE.Group(); t.turretMesh.add(slide); mk('hslide', slide); h.p = { k, slide, w, // (each from its own origin: the boom from its inner end, the mast from the boom, the head from the middle of the case's base)
      boom: all('pb', () => [box(w, 0.075, 0.05, w / 2, 0, 0), box(w, 0.02, 0.062, w / 2, 0.03, 0, DARK), box(0.03, 0.095, 0.06, 0.0, 0, 0, YEL)]),
      trolley: all('pt', () => [box(0.13, 0.03, 0.15, 0, -0.07, 0), box(0.13, 0.15, 0.025, 0, 0, -0.072), box(0.13, 0.03, 0.15, 0, 0.066, 0), bar(0.045, 0.1, 0.0, 0.09, -0.11, 'x', DARK), bar(0.036, 0.2, 0, -0.15, 0), bar(0.044, 0.03, 0, -0.25, 0, 'y', YEL)]),
      mast: all('pm', () => [bar(0.025, 1, 0, -0.5, 0)]),
      head: all('ph', () => [bar(rr * 0.62, 0.03, 0, 0, -0.03, 'z', DARK), bar(rr * 0.8, 0.03, 0, 0, -0.055, 'z'), box(0.075, 0.085, 0.06, 0, 0, -0.095), bar(0.03, 0.11, 0, 0, -0.1, 'x', DARK), ...[0, 1, 2].map(i => { const m = box(0.03, rr * 0.75, 0.024, 0, rr * 0.6, -0.055); m.rotateZ(i * 1.92); return m; })]),
      jaws: all('pj', () => [0, 1.92, -1.92].flatMap(a => [box(0.05, 0.02, 0.085, 0, rr * 1.03 + 0.012, -0.018, YEL), box(0.05, 0.03, 0.014, 0, rr * 1.0, -0.055, YEL)].map(m => m.rotateZ(a)))) }; }
  const rod = new THREE.CylinderGeometry(0.03, 0.03, 1, 8); rod.rotateX(Math.PI / 2); rod.translate(0, 0, -0.5); h.rod = free(tint(rod, STEEL), t.gunFrame); const hd = new THREE.CylinderGeometry(H.cal * 0.4, H.cal * 0.4, 0.05, 14); hd.rotateX(Math.PI / 2); h.head = free(tint(hd, DARK), t.gunFrame);
}
const _m = new THREE.Matrix4();
const stock = (t, n) => t.puppet || !t.ammo ? n : Math.min(n, Object.values(t.ammo).reduce((a, b) => a + b, 0) + Object.values(t.hullAmmo || {}).reduce((a, b) => a + b, 0));
// Every loading turns the drum on by one slot and takes its shell, then a charge out of the rack. Once the last slot is empty,
// drum and rack are filled again from the tank's supply, one after the other.
const PICK = 0.33, FILL = 0.84, _a = new THREE.Vector3(), _b = new THREE.Vector3(), _i = new THREE.Quaternion();
// what the picker does, in parts of the loading time
export const PICKER = { over: [0.03, 0.12], on: [0.13, 0.17], grip: [0.17, 0.195], pull: [0.2, 0.31], lift: [0.31, 0.385], cross: [0.385, 0.5], down: [0.56, 0.6], open: [0.602, 0.612], up: [0.613, 0.648], home: [0.65, 0.75] };
function posePicker(t, f, w, zq, rear, r2) {
  const h = t.hbr, K = h.K, P = h.p, k = P.k, o = t.M.gunPivot, g = t.gun.quaternion, at = n => sm(f, ...PICKER[n]) * w, T = h.tube(h.rk), base = h.R.e + 0.045, yT = k.y - 0.27; // (all in metres; H: the middle of the case's base)
  const zPark = base - k.stand, zOut = base - h.Lc - 0.12, bore = z => _b.set(0, 0, z * K).applyQuaternion(g).add(o).divideScalar(K);
  bore(zq); const hi = Math.max(yT - 0.12, Math.min(yT, _b.y + k.lift)), H = P.H || (P.H = new THREE.Vector3()), q = P.q || (P.q = new THREE.Quaternion()), c = at('cross');
  H.set(h.R.x + (T.x - h.R.x) * at('over'), yT + (T.y - yT) * at('over'), zPark + (base - zPark) * at('on') + (zOut - base) * at('pull')); H.y += (hi - H.y) * at('lift'); // out of the tube, up
  H.x += (_b.x - H.x) * c; H.z += (_b.z - H.z) * c; H.y += (_b.y - H.y) * at('down'); q.copy(_i.identity()).slerp(g, c); // over the bore, down into the trough
  if (h.charge.visible) { _a.set(0, 0, h.Lc / 2).applyQuaternion(q); h.charge.position.copy(H).add(_a).multiplyScalar(K); h.charge.quaternion.copy(q);
    if (r2 > 0) h.charge.position.set(0, 0, (zq + (rear - zq) * r2 + h.Lc / 2) * K).applyQuaternion(g).add(o); }
  const u = at('up'), b = at('home'); _a.set(0, 0, -0.06 * at('open')).applyQuaternion(q); H.add(_a); H.y += (Math.min(hi, _b.y + k.lift) - H.y) * u; H.x += (h.R.x - H.x) * b; H.y += (yT - H.y) * b; H.z += (zPark - H.z) * b; q.slerp(_i, b); // and home
  const put = (m, x, y, z) => m.position.set(x, y, z).multiplyScalar(K), open = 1 - at('grip') * (1 - at('open')); _a.set(0, 0, -0.1).applyQuaternion(q).add(H); const zb = _a.z, xt = _a.x;
  put(P.slide, h.R.x, k.y, zb); put(P.boom, Math.min(h.R.x - k.w, xt), k.y, zb); put(P.trolley, xt, k.y, zb); put(P.mast, xt, k.y - 0.24, zb); P.mast.scale.set(K, Math.max(0.01, k.y - 0.24 - _a.y) * K, K);
  put(P.head, H.x, H.y, H.z); P.head.quaternion.copy(q); P.jaws.position.copy(P.head.position); P.jaws.quaternion.copy(q); P.jaws.scale.set(K * (1 + 0.16 * open), K * (1 + 0.16 * open), K);
}
function poseDrum(t, f) {
  const h = t.hbr, K = h.K, D = h.D, n = D.n, o = t.M.gunPivot, fed = t.puppet || !!t.loading || !!t.loaded, da = Math.PI * 2 / n, slot = k => ((-k) % n + n) % n;
  if (!h.full) { h.full = Array(n).fill(false); for (let j = 0, s = stock(t, n); j < s; j++) h.full[slot(1 + j)] = true; h.rack = Array.from({ length: 9 }, (_, i) => i >= 9 - stock(t, 9)); h.from = h.step = 0; h.took = h.got = h.idle = true; h.rk = 0; h.f0 = 1; }
  if (f < h.f0) { if (h.f0 < 0.8 && !h.idle) { if (h.took) h.full[slot(h.step)] = true; if (h.got) h.rack[h.rk] = true; } h.need = true; h.took = h.got = h.refill = false; h.idle = true; h.from = h.step; } h.f0 = f; // (broken off half-way: shell and charge go back)
  if (h.need && fed) { h.need = h.idle = false; if (!h.full.some(Boolean)) h.full.fill(true); if (!h.rack.some(Boolean)) h.rack.fill(true); let k = h.step + 1; while (!h.full[slot(k)]) k++; h.step = k; h.rk = h.rack.indexOf(true); }
  const at = slot(h.step), w = h.idle ? 0 : 1;
  if (w && !h.got && f >= PICKER.grip[1]) { h.got = true; h.rack[h.rk] = false; }
  if (w && !h.took && f >= PICK) { h.took = true; h.full[at] = false; h.refill = !h.full.some(Boolean); }
  h.block.position.x = 0.3 * K * Math.max(1, t.M.hbr.cal / 0.155) * sm(f, 0.03, 0.07) * (1 - sm(f, 0.78, 0.82));
  const p = h.refill ? sm(f, FILL, 0.99) : 0; h.drum.rotation.z = (h.from + (h.step - h.from) * sm(f, 0.16, PICK - 0.01)) * da;
  if (h.refill && f > FILL) { const s = stock(t, n), s9 = stock(t, 9); for (let j = 0; j < s; j++) if ((j + 0.5) / n <= p) h.full[slot(h.step + 1 + j)] = true; for (let i = 0; i < 9; i++) if (8 - i < s9 && (8.5 - i) / 9 <= p) h.rack[i] = true; if (f >= 1) h.refill = false; }
  let key = 0; for (let i = 0; i < n; i++) if (h.full[i]) key |= 1 << i; for (let i = 0; i < 9; i++) if (h.rack[i]) key |= 1 << i + 12;
  if (h.F !== key) { h.F = key; const zs = D.zc - (D.len - h.Ls) / 2 + 0.02;
    for (let i = 0; i < n; i++) { const a = i * da, s = h.full[i] ? 1 : 0; h.rounds.setMatrixAt(i, _m.makeScale(s, s, s).setPosition(Math.cos(a) * D.Rp, Math.sin(a) * D.Rp, zs)); } h.rounds.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 9; i++) { const s = h.rack[i] ? 1 : 0; h.charges.setMatrixAt(i, _m.makeScale(s, s, s).setPosition(h.tube(i))); } h.charges.instanceMatrix.needsUpdate = true; }
  const x = (D.x + D.Rp) * (1 - sm(f, 0.35, 0.44) * (1 - sm(f, 0.72, 0.78)) * w); h.tray.position.x = x * K;
  // the shell on the cradle and into the bore; then the charge behind it
  const rear = -0.42, back = D.zc - D.len / 2 + 0.02, r1 = sm(f, 0.45, 0.52), r2 = sm(f, 0.635, 0.685), o1 = sm(f, 0.525, 0.56), o2 = sm(f, 0.69, 0.718), on = h.took && w, e1 = rear + h.Lc + 0.01, zq = D.zc - h.Lc / 2;
  h.round.visible = on && f < 0.7; h.round.position.set(o.x + (f < 0.45 ? x : 0) * K, o.y, o.z + (back + (e1 - back) * r1 + h.Ls / 2) * K);
  h.charge.visible = !!(h.got && w) && f < 0.82; posePicker(t, f, w, zq, rear, r2); // the picker fetches the charge and lays it in the trough, the rammer drives it in
  h.rod.visible = h.head.visible = !!w && (f > 0.445 && f < 0.56 || f > 0.62 && f < 0.718); const z = f < 0.58 ? back - 0.03 + (e1 - back) * r1 * (1 - o1) : back - 0.03 + (rear - back) * r2 * (1 - o2), zr = back - 0.2;
  h.head.position.set(o.x, o.y, o.z + z * K); h.rod.position.copy(h.head.position); h.rod.scale.set(K, K, Math.max(0.02, z - zr) * K);
}
// f: 0 the gun has just fired .. 1 loaded
function poseReload(t, f) {
  if (t.bl) poseBig(t, f);
  if (t.portFlap) { const P = t.M.port, a = sm(f, 0.1, 0.16) * (1 - sm(f, 0.3, 0.38)); t.portFlap.quaternion.setFromAxisAngle(P.axis, P.sign * a * 1.95); }
  const h = t.hbr; if (!h) return; if (h.D) return poseDrum(t, f); if (h.A) { if (h.A.kind === 'karl') return poseKarl(t, f); if (h.A.kind === 'shelf') return poseShelf(t, f); poseBox(t, f); if (h.A.kind === 'hand') { const g = warp(HAND, f); h.block.position.x = 0.3 * h.K * sm(g, 0.05, 0.1) * (1 - sm(g, 0.71, 0.75)); return; } }
  const u = f; f = warp(TIMES, f); const K = h.K, fed = t.puppet || !!t.loading || !!t.loaded;
  h.block.position.x = 0.3 * K * sm(f, 0.05, 0.1) * (1 - sm(f, 0.71, 0.75));
  // the tray: back along the gun, then over to the bore; half out again to take the charge; away once the rammer is back
  const e = t.gunElev / D2R, low = Math.max(0, Math.min(1, (34 - e) / 10)), w = fed ? low : 0, back = sm(f, 0.14, 0.22) * (1 - sm(f, 0.75, 0.82)) * w, over = sm(f, 0.21, 0.29) * (1 - sm(f, 0.69, 0.76)) * (1 - 0.75 * sm(f, 0.44, 0.49) * (1 - sm(f, 0.5, 0.56))) * w;
  const o = t.M.gunPivot, an = (1 - over) * 115 * D2R, dz = 0.67 * (1 - back); h.swing.rotation.z = an; h.swing.position.z = o.z + dz * K;
  // shell and charge ride on the tray only until they are pushed: from then on they belong to the gun and stay in it
  const REAR = -0.47, c = t.M.casing, r1 = sm(f, 0.31, 0.4), r2 = sm(f, 0.57, 0.65), s1 = REAR + c.len + 0.01 + 1.53, s2 = REAR + 1.48;
  const put = (m, z, free) => { const q = free ? 0 : an, C = Math.cos(q), N = Math.sin(q); m.position.set(h.swing.position.x + (0.34 * C - 0.3 * N) * K, h.swing.position.y + (0.34 * N + 0.3 * C) * K, o.z + (z + (free ? 0 : dz)) * K); m.rotation.z = q; };
  h.shell.visible = u >= LAID[0] && f < 0.44 && w > 0.5; h.charge.visible = u >= LAID[1] && f < 0.76 && w > 0.5; h.low = w > 0.5; // (the shell is far up the bore by then, the block has closed behind the charge)
  put(h.shell, -1.14 + s1 * r1, f >= 0.31); put(h.charge, -1.48 + c.len / 2 + s2 * r2, f >= 0.57);
  const ram = f < 0.44 ? s1 * r1 * (1 - sm(f, 0.4, 0.435)) : s2 * r2 * (1 - sm(f, 0.65, 0.685)), on = f > 0.3 && f < 0.44 || f > 0.56 && f < 0.69, z = (f < 0.44 ? -1.56 : -1.51) + ram;
  h.rod.visible = h.head.visible = on && w > 0.5; h.head.position.z = z * K; h.rod.position.z = z * K; h.rod.scale.set(K, K, Math.max(0.02, z + 1.58) * K);
}
// the howitzer's crew loads at a low angle; the gun is raised again behind the charge
export const loadElev = t => t.bl && t.bl.kind === 'dkm44' ? t.loading && t.rlF > 0 && t.rlF < DKL.level ? 0 : null : t.hbr && !t.hbr.D && t.M.howitzer && t.loading && t.rlF > 0.02 && t.rlF < 0.77 ? (t.M.hbr.karl ? 0 : 8 * D2R) : null;
export const startCycle = t => { t.rl = { t: 0, out: false }; t.rlF = 0; if (t.puppet && t.st) t.fromHull = (t.shotN = (t.shotN || 0) + 1) >= IN_RACK; };
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion();
export function updateReload(t, dt) {
  if (!t.portFlap && !t.hbr && !t.st && !t.bl) return; if (!t.alive) { if (t.st && t.rlF < 1) { t.rlF = 1; poseST(t, 1, dt); } return; }
  const R = t.rl, load = !t.puppet && t.loading; if (!R && !load) { if (t.rlF !== 1) { t.rlF = 1; poseReload(t, 1); poseST(t, 1, dt); } else if (t.hbr && t.hbr.wedge) poseShelf(t, 1); return; }
  const T = t.puppet ? t.M.reload || 6 : t.reloadDuration(); if (R) R.t += dt;
  const f = t.rlF = load ? Math.max(0, Math.min(1, 1 - t.reloadT / T)) : R ? Math.min(1, R.t / T) : 1;
  const cam = t.game.camera; if (!cam || cam.position.distanceToSquared(t.root.position) < (t.bl ? 90000 : 25600) || f >= 1) { poseReload(t, f); poseST(t, f, dt); }
  if (R && !R.out && f > (t.hbr ? t.hbr.D ? 0.072 : 0.105 : 0.17)) { R.out = true; if (t.game.casings && !t.st && !t.bl) t.game.casings.throwOut(t); }
  if (f >= 1) t.rl = null;
}

// ---------------------------------------------------------------- spent cases on the ground
const MAX = 24, LIFE = 60;
export class Casings {
  constructor(game) { this.game = game; this.list = []; }
  // o: {back: out of an open breech, roof: up through the roof}
  throwOut(t) {
    const c = t.M.casing, g = this.game, cam = g.camera; if (!c || !g.scene || cam && cam.position.distanceToSquared(t.root.position) > 220 * 220) return;
    const p = new THREE.Vector3(), n = new THREE.Vector3(), H = t.hbr;
    if (H) { const m = t.gunFrame; m.updateWorldMatrix(true, false); p.copy(t.M.gunPivot); p.z -= (H.karl ? 2 : 0.3 - (H.bz || 0)) / S; m.localToWorld(p); n.set(0, 0, -1).transformDirection(m.matrixWorld); }
    else { const P = t.M.port, m = t.portAt; m.updateWorldMatrix(true, false); m.localToWorld(p.copy(P.p)); n.copy(P.n).transformDirection(m.matrixWorld); p.addScaledVector(n, -c.len / 2); }
    this.toss(t, c, p, n, { back: !!H, roof: !H && !!t.M.port.roof });
  }
  toss(t, c, p, n, { back: H = false, roof = false } = {}) {
    const g = this.game, cam = g.camera; if (!g.scene || cam && cam.position.distanceToSquared(t.root.position) > 220 * 220) return;
    const m = new THREE.Mesh(caseGeo(c), FREE), sp = H ? 3.4 : c.full ? 3 : 2.6; m.castShadow = true; m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 0, H ? -1 : 1), n); if (H) m.quaternion.multiply(_q.setFromAxisAngle(V(0, 1, 0), 0));
    const right = V(0, 1, 0).cross(n).normalize(), v = n.clone().multiplyScalar(sp * (0.9 + Math.random() * 0.25)); if (roof) v.addScaledVector(_n.set(1, 0, 0).transformDirection((t.portAt || t.turret).matrixWorld), 2.8); if (t.forward) v.addScaledVector(t.forward, t.v || 0);
    g.scene.add(m); this.list.push({ m, v, w: right.multiplyScalar((H ? 5 : 3.5) * (0.6 + Math.random() * 0.7)).add(V(0, (Math.random() - 0.5) * 3, 0)), c, t: 0, free: (c.len + (H ? 0.45 : 0.05)) / sp, own: t, hits: 0, rest: false });
    while (this.list.length > MAX) g.scene.remove(this.list.shift().m);
    if (g.fx && g.fx.wisp) for (let i = 0; i < 3; i++) g.fx.wisp(p.clone().addScaledVector(n, c.len / 2 + 0.1 + i * 0.12), 0.75);
  }
  floor(b) { // the ground, or the deck of the tank it came from
    const W = this.game.world, p = b.m.position, y = W.groundAt(p.x, p.z, p.y + 0.6), t = b.own; b.deck = 0; if (!t || !t.root.parent) return y;
    const dx = p.x - t.pos.x, dz = p.z - t.pos.z, s = Math.sin(t.yaw), c = Math.cos(t.yaw), lz = dx * s + dz * c, lx = dx * c - dz * s, top = t.root.position.y + t.M.turretPivot.y * S;
    if (Math.abs(lx) < (t.M.hw || 1.95) * S && Math.abs(lz) < (t.M.hl || 4) * S && p.y > top - 0.25) { b.deck = lx < 0 ? -1 : 1; b.out = [c * b.deck, -s * b.deck]; return Math.max(y, top); } return y;
  }
  update(dt) {
    dt = Math.min(dt, 0.05);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i], m = b.m; b.t += dt; if (b.t > LIFE) { this.game.scene.remove(m); this.list.splice(i, 1); continue; } if (b.rest) continue;
      m.position.addScaledVector(b.v, dt); if (b.t < b.free) continue; // still in the port / the breech
      b.v.y -= 9.81 * dt; const wl = b.w.length(); if (wl > 1e-3) m.quaternion.premultiply(_q.setFromAxisAngle(_n.copy(b.w).divideScalar(wl), wl * dt));
      const y = this.floor(b), ax = _p.set(0, 0, 1).applyQuaternion(m.quaternion), need = y + b.c.r + (b.hits ? 0 : Math.abs(ax.y) * b.c.len * 0.3);
      if (m.position.y > need) continue; m.position.y = need;
      if (b.v.y < -0.9) { const k = b.c.cal, a = this.game.audio; b.hits++; if (b.hits < 4 && a && a.sfx) a.sfx('metal_fall', m.position, { vol: Math.min(0.75, 0.16 + k * 3.5) * Math.min(1, -b.v.y / 4), rate: (b.c.brass ? 2.3 : 1.7) - k * 6, ref: 9 }); b.v.y *= -0.32; b.v.x *= 0.7; b.v.z *= 0.7; b.w.multiplyScalar(0.55); }
      else b.v.y = 0;
      const drag = Math.exp(-dt * 2.2); b.v.x *= drag; b.v.z *= drag; if (b.deck) { const o = b.v.x * b.out[0] + b.v.z * b.out[1]; if (o < 1.1) { b.v.x += b.out[0] * (1.1 - o) * dt * 9; b.v.z += b.out[1] * (1.1 - o) * dt * 9; } }
      // it comes to lie on its side and rolls out
      const flat = _n.set(ax.x, 0, ax.z); if (flat.lengthSq() < 1e-3) flat.set(1, 0, 0); flat.normalize(); m.quaternion.premultiply(_q.identity().slerp(new THREE.Quaternion().setFromUnitVectors(ax, flat), Math.min(1, dt * 9))); b.w.multiplyScalar(Math.exp(-dt * 6));
      const roll = b.v.x * -flat.z + b.v.z * flat.x; m.quaternion.premultiply(_q.setFromAxisAngle(flat, -roll / b.c.r * dt));
      if (!b.deck && b.t > 1 && Math.hypot(b.v.x, b.v.z) < 0.12 && Math.abs(ax.y) < 0.06) b.rest = true;
    }
  }
  clear() { for (const b of this.list) this.game.scene.remove(b.m); this.list = []; }
}
