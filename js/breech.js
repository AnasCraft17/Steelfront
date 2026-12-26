// Loading the gun, seen from outside: the spent case thrown out through a small ejection port in the turret, and the
// open howitzer's breech, loading tray and rammer at work. The port is put on the turret by itself wherever its wall is
// flat and free (findPort) and is as wide as the gun's calibre asks for; the case it throws is that calibre's too.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const S = 0.92, D2R = Math.PI / 180;
const BRASS = [0.52, 0.34, 0.1], STEEL = [0.22, 0.21, 0.19], DARK = [0.02, 0.02, 0.018], OLIVE = [0.09, 0.105, 0.045];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sm = (f, a, b) => { const t = Math.max(0, Math.min(1, (f - a) / (b - a))); return t * t * (3 - 2 * t); };
function tint(g, col) {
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
  return { cal, full, r: cal * 0.6, len: g.howitzer ? cal * 3.2 : full ? Math.min(0.85, cal * 6.6) : cal * 1.7, brass: full || !!g.howitzer };
}

// ---------------------------------------------------------------- where the port goes
// all: positions (metres, three per corner) of everything on the turret; wall: only its armour. Each side is looked at from outside as a
// map of depths; a place is good when the armour is flat there and nothing hangs in front of it.
const G = 0.04;
function depth(list, A) {
  const m = new Map(), key = (a, b) => (a + 500) * 2000 + b + 500, P = [0, 0, 0], q = i => i;
  for (const p of list) for (let i = 0; i + 8 < p.length; i += 9) {
    const a = [], b = [], d = []; for (let j = 0; j < 3; j++) { P[0] = p[i + j * 3]; P[1] = p[i + j * 3 + 1]; P[2] = p[i + j * 3 + 2]; a.push(P[A.a]); b.push(P[A.b]); d.push(P[A.d] * A.s); }
    const D = (b[1] - b[2]) * (a[0] - a[2]) + (a[2] - a[1]) * (b[0] - b[2]); if (Math.abs(D) < 1e-9) continue;
    const x0 = Math.ceil(Math.min(...a) / G), x1 = Math.floor(Math.max(...a) / G), y0 = Math.ceil(Math.min(...b) / G), y1 = Math.floor(Math.max(...b) / G);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const u = ((b[1] - b[2]) * (x * G - a[2]) + (a[2] - a[1]) * (y * G - b[2])) / D, v = ((b[2] - b[0]) * (x * G - a[2]) + (a[0] - a[2]) * (y * G - b[2])) / D; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const z = u * d[0] + v * d[1] + (1 - u - v) * d[2], k = key(x, y), o = m.get(k); if (o === undefined || z > o) m.set(k, z);
    }
  }
  return (x, y) => m.get(key(q(x), y));
}
const SIDES = [{ a: 2, b: 1, d: 0, s: 1, c: 0 }, { a: 2, b: 1, d: 0, s: -1, c: 0.35 }, { a: 0, b: 1, d: 2, s: -1, c: 0.6 }, { a: 0, b: 2, d: 1, s: 1, c: 1.6 }]; // left (the loader's), right, rear, roof
export function findPort(all, wall, cal, want) {
  const ro = Math.max(0.05, cal * 0.74), R = ro + 0.045, n = Math.ceil(R / G); let best = null;
  for (const A of SIDES) {
    const W = depth(wall, A), T = wall === all ? W : depth(all, A), roof = A.d === 1, p0 = [want.x || 0, want.y, want.z], ca = A.a === 0 ? 0 : Math.round(p0[2] / G), cb = roof ? Math.round(p0[2] / G) : Math.round(p0[1] / G);
    for (let x = ca - 60; x <= ca + 60; x++) for (let y = cb - 60; y <= cb + 60; y++) {
      const h = W(x, y); if (h === undefined || h * A.s < (A.d === 2 ? -1e9 : 0) && !roof && A.d === 0) continue;
      const score = A.c + Math.abs(x * G - (A.a === 0 ? 0 : p0[2])) + 1.5 * Math.abs(y * G - (roof ? p0[2] : p0[1])); if (best && score >= best.score) continue;
      const e = [W(x + n, y), W(x - n, y), W(x, y + n), W(x, y - n)]; if (e.some(v => v === undefined)) continue;
      const gx = (e[0] - e[1]) / (2 * n * G), gy = (e[2] - e[3]) / (2 * n * G), c0 = (e[0] + e[1] + e[2] + e[3] + h * 2) / 6; let tol = 0, ok = Math.abs(gx) < 0.9 && Math.abs(gy) < 1.2;
      for (let i = -n; i <= n && ok; i++) for (let j = -n; j <= n; j++) { if (i * i + j * j > n * n + 1) continue; const w = W(x + i, y + j), t = T(x + i, y + j); if (w === undefined || t - w > 0.012) { ok = false; break; } tol = Math.max(tol, Math.abs(w - c0 - gx * i * G - gy * j * G)); if (tol > 0.07) { ok = false; break; } }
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
const FREE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 });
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
  if (H && model.parts.hblock) { // block and barrel recoil together, the tray hangs on the cradle
    const K = 1 / S, o = t.M.gunPivot, part = (k, par) => { const g = new THREE.Group(); par.add(g); mk(k, g); return g; }, free = g => { const m = new THREE.Mesh(g, FREE); m.scale.setScalar(K); m.castShadow = m.receiveShadow = true; m.userData.extra = true; m.visible = false; return m; };
    const h = t.hbr = { block: part('hblock', t.barrelRecoil), swing: new THREE.Group(), K };
    h.swing.position.set(o.x - 0.34 * K, o.y - 0.3 * K, o.z); t.gunFrame.add(h.swing); const tr = part('htray', h.swing); tr.position.copy(h.swing.position).negate();
    h.shell = free(shellGeo(H.cal)); h.charge = free(caseGeo(t.M.casing)); const rod = new THREE.CylinderGeometry(0.018, 0.018, 1, 8); rod.rotateX(Math.PI / 2); rod.translate(0, 0, -0.5); h.rod = free(tint(rod, STEEL)); const hd = new THREE.CylinderGeometry(H.cal * 0.36, H.cal * 0.36, 0.05, 14); hd.rotateX(Math.PI / 2); h.head = free(tint(hd, DARK));
    for (const m of [h.shell, h.charge, h.rod, h.head]) { h.swing.add(m); m.position.set(0.34 * K, 0.3 * K, 0); }
  }
  poseReload(t, 1);
}
// f: 0 the gun has just fired .. 1 loaded
function poseReload(t, f) {
  if (t.portFlap) { const P = t.M.port, a = sm(f, 0.1, 0.16) * (1 - sm(f, 0.3, 0.38)); t.portFlap.quaternion.setFromAxisAngle(P.axis, P.sign * a * 1.95); }
  const h = t.hbr; if (!h) return; const K = h.K, fed = t.puppet || !!t.loading || !!t.loaded;
  h.block.position.x = 0.3 * K * sm(f, 0.05, 0.1) * (1 - sm(f, 0.71, 0.75));
  // the tray: back along the gun, then over to the bore; half out again to take the charge
  const e = t.gunElev / D2R, low = Math.max(0, Math.min(1, (34 - e) / 10)), w = fed ? low : 0, back = sm(f, 0.14, 0.22) * (1 - sm(f, 0.72, 0.8)) * w, over = sm(f, 0.21, 0.29) * (1 - sm(f, 0.655, 0.73)) * (1 - 0.75 * sm(f, 0.44, 0.49) * (1 - sm(f, 0.5, 0.56))) * w;
  h.swing.rotation.z = (1 - over) * 115 * D2R; h.swing.position.z = t.M.gunPivot.z + 0.67 * K * (1 - back);
  const r1 = sm(f, 0.31, 0.4), r2 = sm(f, 0.57, 0.65), c = t.M.casing;
  h.shell.visible = f > 0.14 && f < 0.68 && w > 0.5; h.charge.visible = f > 0.465 && f < 0.75 && w > 0.5;
  h.shell.position.z = (-1.14 + 1.05 * r1) * K; h.charge.position.z = (-1.5 + 0.02 + c.len / 2 + (1.5 - 0.02 - c.len - 0.475) * r2) * K;
  const ram = f < 0.44 ? r1 * (1 - sm(f, 0.4, 0.435)) : r2 * (1 - sm(f, 0.65, 0.68)), on = f > 0.3 && f < 0.44 || f > 0.56 && f < 0.68, z = f < 0.44 ? -1.56 + 1.05 * ram : -1.51 + (1.505 - c.len - 0.475) * ram;
  h.rod.visible = h.head.visible = on && w > 0.5; h.head.position.z = z * K; h.rod.position.z = z * K; h.rod.scale.set(K, K, Math.max(0.02, z + 1.58) * K);
}
// the howitzer's crew loads at a low angle; the gun is raised again behind the charge
export const loadElev = t => t.hbr && t.loading && t.rlF > 0.03 && t.rlF < 0.7 ? 17 * D2R : null;
export const startCycle = t => { t.rl = { t: 0, out: false }; t.rlF = 0; };
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion();
export function updateReload(t, dt) {
  if (!t.portFlap && !t.hbr || !t.alive) return;
  const R = t.rl, load = !t.puppet && t.loading; if (!R && !load) { if (t.rlF !== 1) { t.rlF = 1; poseReload(t, 1); } return; }
  const T = t.puppet ? t.M.reload || 6 : t.reloadDuration(); if (R) R.t += dt;
  const f = t.rlF = load ? Math.max(0, Math.min(1, 1 - t.reloadT / T)) : R ? Math.min(1, R.t / T) : 1;
  const cam = t.game.camera; if (!cam || cam.position.distanceToSquared(t.root.position) < 160 * 160 || f >= 1) poseReload(t, f);
  if (R && !R.out && f > (t.hbr ? 0.105 : 0.17)) { R.out = true; if (t.game.casings) t.game.casings.throwOut(t); }
  if (f >= 1) t.rl = null;
}

// ---------------------------------------------------------------- spent cases on the ground
const MAX = 24, LIFE = 60;
export class Casings {
  constructor(game) { this.game = game; this.list = []; }
  throwOut(t) {
    const c = t.M.casing, g = this.game, cam = g.camera; if (!c || !g.scene || cam && cam.position.distanceToSquared(t.root.position) > 220 * 220) return;
    const p = new THREE.Vector3(), n = new THREE.Vector3(), H = t.hbr;
    if (H) { const m = t.gunFrame; m.updateWorldMatrix(true, false); p.copy(t.M.gunPivot); p.z -= 0.3 / S; m.localToWorld(p); n.set(0, 0, -1).transformDirection(m.matrixWorld); }
    else { const P = t.M.port, m = t.portAt; m.updateWorldMatrix(true, false); m.localToWorld(p.copy(P.p)); n.copy(P.n).transformDirection(m.matrixWorld); p.addScaledVector(n, -c.len / 2); }
    const m = new THREE.Mesh(caseGeo(c), FREE), sp = H ? 3.4 : c.full ? 3 : 2.6; m.castShadow = true; m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 0, H ? -1 : 1), n); if (H) m.quaternion.multiply(_q.setFromAxisAngle(V(0, 1, 0), 0));
    const right = V(0, 1, 0).cross(n).normalize(), v = n.clone().multiplyScalar(sp * (0.9 + Math.random() * 0.25)); if (!H && t.M.port.roof) v.addScaledVector(_n.set(1, 0, 0).transformDirection(t.portAt.matrixWorld), 2.8); if (t.forward) v.addScaledVector(t.forward, t.v || 0);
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
