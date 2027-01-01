// A broken gun looks broken, and how depends on what struck it and where: shot through and cut off (armour-piercing, the front end falls down), holed, burnt open
// by a shaped charge, burst at the muzzle or bent by high explosive, scarred by bullets, hanging when the breech is gone. The tube's own mesh is sliced and bent;
// the whole one is kept for the repair. Six bits tell the other players' machines: what (3), how far along the tube (2), which side (1).
import * as THREE from 'three';
export const WRECK = { cut: 1, hole: 2, jet: 3, burst: 4, bent: 5, hang: 6, scar: 7 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, u) => a + (b - a) * u;
const DARK = new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 1, metalness: 0, side: THREE.DoubleSide }), TORN = new THREE.MeshStandardMaterial({ color: 0x6b6762, roughness: 0.45, metalness: 0.7, side: THREE.DoubleSide });
const rnd = s => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
// the tube: from the mantlet to the muzzle, in the gun's own frame
export function tubeOf(t) { const M = t.M, p = M.plates.find(q => q.module === 'barrel' && q.type === 'ext'), m = M.muzzle, z1 = m.z, z0 = Math.min(p ? p.min[2] : M.gunPivot.z + 0.4, z1 - 0.3), rap = M.design && M.design.d && M.design.d.gun && M.design.d.gun.rap, k = 1 / (t.root.scale.x || 1), A = [[m.x, m.y]];
  if (rap && rap.side) { A[0] = [m.x - rap.side * k, m.y]; A.push([m.x + rap.side * k, m.y]); } else if (rap && rap.twin) { A[0] = [m.x, m.y - rap.twin * k / 2]; A.push([m.x, m.y + rap.twin * k / 2]); } return { z0, z1, A, k }; }
// { kind, how far along (0..3), side } of a hit: type KE/CE/HE/MG/RAM, z in the gun's frame, dx: the way the shot went across
export function wreckOf(t, h) {
  const T = tubeOf(t), f = Math.max(0, Math.min(0.999, (h.z - T.z0) / (T.z1 - T.z0))), zi = Math.floor(f * 4), R = Math.random(); let kind;
  if (h.k === 'KE') kind = f > 0.3 && R < 0.65 ? WRECK.cut : WRECK.hole; else if (h.k === 'CE') kind = f > 0.85 ? WRECK.burst : WRECK.jet; else if (h.k === 'HE') kind = h.big && R < 0.5 ? WRECK.cut : f > 0.6 && R < 0.6 ? WRECK.burst : WRECK.bent; else kind = h.k === 'MG' ? WRECK.scar : WRECK.bent;
  return kind | zi << 3 | (h.dx < 0 ? 32 : 0);
}
function flat(geo) { // all attributes side by side, three corners to a triangle
  const N = Object.keys(geo.attributes), A = N.map(k => geo.attributes[k]), w = A.reduce((s, a) => s + a.itemSize, 0), I = geo.index, n = I ? I.count : A[0].count, L = [];
  for (let i = 0; i < n; i++) { const j = I ? I.getX(i) : i, v = new Array(w); let o = 0; for (const a of A) for (let c = 0; c < a.itemSize; c++) v[o++] = a.getComponent(j, c); L.push(v); }
  const at = {}; let o = 0; N.forEach((k, i) => { at[k] = o; o += A[i].itemSize; }); return { L, N, size: A.map(a => a.itemSize), at };
}
function solid(F, L) { const g = new THREE.BufferGeometry(); F.N.forEach((k, i) => { const s = F.size[i], a = new Float32Array(L.length * s); L.forEach((v, j) => { for (let c = 0; c < s; c++) a[j * s + c] = v[F.at[k] + c]; }); g.setAttribute(k, new THREE.BufferAttribute(a, s)); }); return g; }
function slice(L, o, z) { // triangles across the plane are split there
  const out = []; for (let i = 0; i < L.length; i += 3) { const T = [L[i], L[i + 1], L[i + 2]], D = T.map(v => v[o + 2] - z); if (D.every(d => d >= -1e-5) || D.every(d => d <= 1e-5)) { out.push(...T); continue; }
    for (const s of [1, -1]) { const R = []; for (let k = 0; k < 3; k++) { const a = T[k], b = T[(k + 1) % 3], da = D[k] * s, db = D[(k + 1) % 3] * s; if (da >= 0) R.push(a); if (da * db < 0) { const u = da / (da - db); R.push(a.map((x, c) => x + (b[c] - x) * u)); } } for (let k = 1; k + 1 < R.length; k++) out.push(R[0].slice(), R[k].slice(), R[k + 1].slice()); } } return out;
}
export function mendGun(t) {
  const W = t.gunW; t.gunW = null; t.gunBits = 0; if (!W) return;
  for (const [m, g] of W.old) { const was = m.geometry; m.geometry = g; was.dispose(); } for (const m of W.add) { m.parent && m.parent.remove(m); m.geometry.dispose(); } for (const m of W.hid) m.visible = true;
  if (W.piece && t.game.parts) t.game.parts.remove(W.piece); t._lodL = null; t._nParts = (t._nParts || 0) + 1;
}
// heavy: the gun is out of action (else only marked). quiet: it was so before we looked
export function wreckGun(t, bits, heavy = true, quiet = false) {
  if (!t.barrelMesh || !(bits & 7)) return; if (t.gunW) mendGun(t); t.gunBits = bits;
  const own = t.M.rocket || t.M.mis, kind = own ? WRECK.hang : bits & 7, zi = bits >> 3 & 3, sd = bits & 32 ? -1 : 1, q = rnd(bits * 977 + 5), T = tubeOf(t), len = T.z1 - T.z0, k = T.k, zc = kind === WRECK.burst ? T.z1 - 0.5 * k : kind === WRECK.hang ? T.z0 : T.z0 + len * (zi + 0.3 + 0.4 * q()) / 4, W = t.gunW = { old: [], add: [], hid: [], piece: null, zc };
  const phi = kind === WRECK.bent ? 0.2 + 0.25 * q() : kind === WRECK.jet ? 0.1 + 0.12 * q() : kind === WRECK.hole ? 0.05 + 0.06 * q() : kind === WRECK.hang ? 0.06 : kind === WRECK.scar ? heavy ? 0.07 : 0.012 : 0, el = kind === WRECK.hang ? -Math.PI / 2 : -0.25 - 0.6 * q(), ex = Math.cos(el) * sd, ey = Math.sin(el), w = (kind === WRECK.hang ? 0.1 : 0.45) * k, [ax, ay] = [T.A.reduce((s, a) => s + a[0], 0) / T.A.length, T.A.reduce((s, a) => s + a[1], 0) / T.A.length];
  const planes = phi ? [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1].map(u => zc + u * w).concat(zc - 0.12 * k, zc + w + 0.3 * k) : kind === WRECK.burst ? [0, 0.2, 0.4, 0.55, 0.7, 0.85].map(u => zc + u * 0.5 * k) : [zc, zc - 0.05 * k, zc - 0.12 * k]; planes.push(zc - 0.5 * k, zc - 1.1 * k, zc + 1.1 * k);
  const near = (x, y) => T.A.reduce((b, a) => Math.hypot(x - a[0], y - a[1]) < Math.hypot(x - b[0], y - b[1]) ? a : b), R = [], far = [], ph = q() * 6, np = 4 + Math.floor(q() * 3);
  const jag = a => (Math.sin(a * np + ph) * 0.5 + Math.sin(a * (np * 2 + 1) + ph * 2) * 0.35) * 0.09 * k, turn = (v, i, c, s) => { const a = v[i] * ex + v[i + 1] * ey, na = a * c + v[i + 2] * s; v[i + 2] = v[i + 2] * c - a * s; v[i] += ex * (na - a); v[i + 1] += ey * (na - a); };
  const bend = v => { const s = v[2] - zc; if (s <= 0 || !phi) return 0; const th = phi * Math.min(1, s / w), r = w / phi, off = r * (1 - Math.cos(th)) + Math.max(0, s - w) * Math.sin(phi), zz = r * Math.sin(th) + Math.max(0, s - w) * Math.cos(phi), a0 = (v[0] - ax) * ex + (v[1] - ay) * ey, a = a0 * (kind === WRECK.hang ? 1 : 1 - 0.3 * Math.exp(-(((s - w / 2) / (0.3 * w)) ** 2))), na = off + a * Math.cos(th); v[0] += ex * (na - a0); v[1] += ey * (na - a0); v[2] = zc + zz - a * Math.sin(th); return th; };
  for (const m of [...t.barrelMesh.children]) { if (!m.isMesh || m.userData.decal || !m.geometry.attributes.position) continue;
    const F = flat(m.geometry), P = F.at.position, N = F.at.normal, C = F.at.color; let L = F.L; for (const z of planes) L = slice(L, P, z); const keep = [], cutOff = [];
    for (let i = 0; i < L.length; i += 3) { const T3 = [L[i].slice(), L[i + 1].slice(), L[i + 2].slice()], out = kind === WRECK.cut && T3[0][P + 2] + T3[1][P + 2] + T3[2][P + 2] > 3 * zc; for (const v of T3) { const A = near(v[P], v[P + 1]), x = v[P] - A[0], y = v[P + 1] - A[1], r = Math.hypot(x, y), an = Math.atan2(y, x), z = v[P + 2];
        if (Math.abs(z - zc) < 1e-4 && r > 0.02 * k && r < 0.3 * k) R.push(r);
        if (C !== undefined && kind !== WRECK.hang) { const d = Math.abs(z - zc) / k, f = lerp(heavy ? 0.22 : 0.5, 1, Math.min(1, d / 1.1)); v[C] *= f; v[C + 1] *= f; v[C + 2] *= f; } // soot
        if (kind === WRECK.cut && Math.abs(z - zc) < 1e-4) v[P + 2] += jag(an); // a torn edge, the same on both pieces
        else if (kind === WRECK.burst && z > zc) { const u = Math.min(1, (z - zc) / (T.z1 - zc)), g = 1 + 2.2 * u * u * (0.55 + 0.45 * Math.cos(np * an + ph)); v[P] = A[0] + x * g; v[P + 1] = A[1] + y * g; v[P + 2] = z - 0.3 * k * u * u * (0.6 + 0.4 * Math.cos(np * an + ph)); }
        else if (phi) { const p = [v[P], v[P + 1], v[P + 2]], th = bend(p); v[P] = p[0]; v[P + 1] = p[1]; v[P + 2] = p[2]; if (th && N !== undefined) turn(v, N, Math.cos(th), Math.sin(th)); } }
      (out ? cutOff : keep).push(...T3); }
    W.old.push([m, m.geometry]); m.geometry = solid(F, keep); if (cutOff.length) far.push(new THREE.Mesh(solid(F, cutOff), m.material)); }
  R.sort((a, b) => a - b); const r = R.length ? R[R.length >> 1] : 0.09 * k, put = (g, mat) => { const m = new THREE.Mesh(g, mat); m.castShadow = mat === TORN; m.userData.extra = m.userData.decal = true; t.barrelMesh.add(m); W.add.push(m); return m; };
  const bore = (A, z, l) => { const g = new THREE.CylinderGeometry(r * 0.62, r * 0.62, l, 14, 1, true); g.rotateX(Math.PI / 2); g.translate(A[0], A[1], z - l / 2); const d = new THREE.CircleGeometry(r * 0.62, 14); d.translate(A[0], A[1], z - l * 0.9); put(g, DARK); put(d, DARK); const e = new THREE.RingGeometry(r * 0.6, r * 1.0, 18); e.translate(A[0], A[1], z - 0.035 * k); put(e, TORN); };
  const petals = (c, nrm, r0, n, out, mat = TORN) => { const u = V(0, 0, 1), v = nrm.clone().cross(u).normalize(), pos = []; for (let i = 0; i < n; i++) { const a = (i + q() * 0.4) / n * 6.283, b = a + 5 / n, d = (x, rr, h) => c.clone().addScaledVector(u, Math.cos(x) * rr * 1.25).addScaledVector(v, Math.sin(x) * rr).addScaledVector(nrm, h); pos.push(...d(a, r0, 0).toArray(), ...d(b, r0, 0).toArray(), ...d((a + b) / 2, r0 * (1.25 + 0.5 * q()), out * (0.5 + q())).toArray()); } const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); put(g, mat); };
  const spot = (c, nrm, s, mat = DARK) => { const g = new THREE.CircleGeometry(s, 9); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), nrm)); g.translate(c.x, c.y, c.z); put(g, mat); };
  const Ax = T.A[sd < 0 ? T.A.length - 1 : 0], on = (an, z, h = 0.006) => { const n = V(Math.cos(an), Math.sin(an), 0), p = [Ax[0] + n.x * (r + h * k), Ax[1] + n.y * (r + h * k), z]; bend(p); return [V(...p), n]; }, hitA = sd > 0 ? Math.PI - 0.3 : 0.3; // (the side the shot came from)
  if (kind === WRECK.cut) for (const A of T.A) bore(A, zc, Math.min(0.5 * k, zc - T.z0 + 0.1 * k));
  else if (kind === WRECK.burst) for (const A of T.A) bore(A, zc + 0.12 * k, 0.4 * k);
  else if (kind === WRECK.hole) { const [c, n] = on(hitA, zc), [c2, n2] = on(hitA + Math.PI, zc + 0.03 * k); spot(c, n, r * 0.5); petals(c, n, r * 0.5, 7, 0.02 * k); spot(c2, n2, r * 0.62); petals(c2, n2, r * 0.6, 8, 0.09 * k); } // in small, out large and torn outwards
  else if (kind === WRECK.jet) { const [c, n] = on(hitA, zc); spot(c, n, r * 0.85); petals(c, n, r * 0.8, 9, 0.05 * k); const [c2, n2] = on(hitA + Math.PI, zc); spot(c2, n2, r * 0.35); }
  else if (kind === WRECK.scar) for (let i = 0; i < (heavy ? 16 : 6); i++) { const [c, n] = on(hitA + (q() - 0.5) * 2.2, zc + (q() - 0.5) * Math.min(1.3 * k, len * 0.3)); spot(c, n, (0.014 + 0.016 * q()) * k, i % 3 ? DARK : TORN); }
  if (kind === WRECK.cut) for (const m of t.barrelRecoil.children) if (m.userData.bush && m.visible) { m.visible = false; W.hid.push(m); } // (a net hung over the tube)
  if (far.length && !quiet && t.game.parts) { const g = new THREE.Group(); for (const m of far) { m.castShadow = true; g.add(m); } t.barrelRecoil.add(g); t.root.updateMatrixWorld(true); try { W.piece = t.game.parts.detach(g, { v: V((q() - 0.5) * 2, 1.5, (q() - 0.5) * 2), w: V((q() - 0.5) * 2, q() - 0.5, (q() - 0.5) * 2) }); } catch (e) { g.parent && g.parent.remove(g); console.warn('gun', e); } }
  if (!quiet && heavy && t.game.fx && t.game.fx.plume) t.game.fx.plume(t.barrelRecoil, V(ax, ay, Math.min(zc, T.z1)), kind === WRECK.hang ? 14 : 8, 0.5);
  t._lodL = null; t._nParts = (t._nParts || 0) + 1;
}
export function applyGun(t, bits, heavy) { const key = bits + (heavy ? 64 : 0); if (key === (t._gunKey || 0)) return; const quiet = t.puppetFresh === undefined; t._gunKey = key; if (bits) wreckGun(t, bits, heavy, quiet); else mendGun(t); }
