// Whip aerials: they stand on a spring and never stop a gun. A barrel that sweeps over one bends it aside and lets it spring back past it, and it
// sways a little as the vehicle moves. On low graphics it stays straight and the barrel simply passes through it (graphics setting 'aerial').
// An aerial is part of the hull's (or turret's) one mesh; its corners carry a mark hidden in the last digits of their colour. The mark says
// which triangles are no obstacle for the gun (buildDepression, tank.js) and where the aerials stand; the paint's shader bends them.
import * as THREE from 'three';
import { S as CFG } from './config.js';
export const AER_MAX = 6, WHIP = 1, FRAME = 2; // FRAME: a rigid frame aerial: it does not bend, the gun turns under (or through) it
const fr = v => v * 1000 - Math.floor(v * 1000), near = (a, b) => Math.abs(a - b) < 0.004;
export const aerKind = (r, g, b) => !near(fr(r), 0.37) || !near(fr(b), 0.47) ? 0 : near(fr(g), 0.61) ? WHIP : near(fr(g), 0.83) ? FRAME : 0;
export function tagAer(geos, kind = WHIP) { for (const o of geos) { const c = o.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, Math.round(c.getX(i) * 1000) / 1000 + 0.00037, Math.round(c.getY(i) * 1000) / 1000 + (kind === WHIP ? 0.00061 : 0.00083), Math.round(c.getZ(i) * 1000) / 1000 + 0.00047); } return geos; }
// a thin rod in pieces, so that it can bend: lower end at y0
export function whipGeo(r, h, x, y0, z) { const g = new THREE.CylinderGeometry(r * 0.7, r, h, 5, 7); g.translate(x, y0 + h / 2, z); return g; }
// where the aerials of a model stand, in the frame of their part (model units): { part, x, z, y: the foot, L }
export function aerialsOf(M, parts, K) {
  if (M._aer) return M._aer; const out = [];
  for (const part of ['hull', 'turret']) { if (!parts[part]) continue; const C = [];
    for (const { geo } of parts[part].geos) { const p = geo.attributes.position, c = geo.attributes.color; if (!c) continue;
      for (let i = 0; i < p.count; i++) { if (aerKind(c.getX(i), c.getY(i), c.getZ(i)) !== WHIP) continue; const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        let q = C.find(q => Math.hypot(q.x0 - x, q.z0 - z) < 0.2 * K); if (!q) C.push(q = { x0: x, z0: z, y: 1e9, top: -1e9, P: [] }); q.y = Math.min(q.y, y); q.top = Math.max(q.top, y); q.P.push(x, y, z); } }
    for (const q of C) { if (q.top - q.y < 0.25 * K) continue; let x = 0, z = 0, n = 0; for (let i = 0; i < q.P.length; i += 3) if (q.P[i + 1] > q.top - 0.01 * K) { x += q.P[i]; z += q.P[i + 2]; n++; } out.push({ part, x: x / n, z: z / n, y: q.y + 0.03 * K, L: q.top - q.y - 0.03 * K }); } }
  return M._aer = out.sort((a, b) => b.L - a.L).slice(0, AER_MAX);
}
export const aerU = () => ({ uAer: { value: Array.from({ length: AER_MAX }, () => new THREE.Vector4()) }, uAerB: { value: Array.from({ length: AER_MAX }, () => new THREE.Vector2()) }, uAerN: { value: 0 }, uAerY: { value: 0 } });
// bend (angle over the whole length): first the rod curves, up to ARC, then the spring at its foot leans over as well
const ARC = 1.3, MAX = 2.5, TAU = Math.PI * 2;
export const AER_PARS = `uniform vec4 uAer[${AER_MAX}]; uniform vec2 uAerB[${AER_MAX}]; uniform int uAerN; uniform float uAerY;`;
export const aerMain = (K, part) => `if (uAerN > 0 && position.y > uAerY && uWheel.z <= 0.0) for (int i = 0; i < ${AER_MAX}; i++) { if (i >= uAerN) break; vec4 A = uAer[i]; if ((A.w < 0.0) != (${part} > 0.5)) continue; vec2 d = position.xz - A.xz; float h = position.y - A.y, m = length(uAerB[i]);
  if (h <= 0.0 || m < 0.002 || dot(d, d) > ${(0.0025 * K * K).toFixed(5)}) continue; vec2 n = uAerB[i] / m; float k = min(m, ${ARC.toFixed(1)}) / abs(A.w), a = max(0.0, m - ${ARC.toFixed(1)}), b = a + k * h, q = dot(d, n);
  transformed.xz = A.xz + n * ((cos(a) - cos(b)) / k + q * cos(b)) + (d - n * q); transformed.y = A.y + (sin(b) - sin(a)) / k - q * sin(b); break; }`;
// how far aside the rod is at height h, bent by m; Infinity: it does not reach that height
export function reach(m, h, L) { if (m < 0.002) return h <= L ? 0 : Infinity; const k = Math.min(m, ARC) / L, a = Math.max(0, m - ARC), s = k * h + Math.sin(a), e = a + k * L; if (s > 1) return Infinity; const b = Math.asin(s); return b > e ? Infinity : (Math.cos(a) - Math.cos(b)) / k; }
// the bend that brings it p aside at height h; null: it slips past
export function bendFor(p, h, L) { let lo = 0, hi = MAX; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (reach(m, h, L) >= p) hi = m; else lo = m; } return hi > MAX - 0.02 || reach(hi, h, L) === Infinity ? null : hi; }
const A = new THREE.Vector3(), B = new THREE.Vector3();
export function setupAerials(t, model, K) {
  t.aer = null; const L = aerialsOf(t.M, model.parts, K), U = t.camoU; if (!L.length) return;
  L.forEach((q, i) => U.uAer.value[i].set(q.x, q.y, q.z, q.part === 'turret' ? -q.L : q.L)); t.aer = L.map(q => ({ q, bx: 0, bz: 0, vx: 0, vz: 0, side: 0 })); t.aerK = K; U.uAerY.value = Math.min(...L.map(q => q.y));
}
export function stepAerials(t, dt) {
  if (!t.aer) return; const U = t.camoU, K = t.aerK; if (!CFG.gfx.aerial || !(dt > 0)) { U.uAerN.value = 0; return; } dt = Math.min(dt, 0.05);
  // the barrel as a line in the hull's frame, and what throws the aerials about: the vehicle's speeding up, braking and turning
  const M = t.M, gun = !M.noGun && !M.rocket && M.muzzle && t.gunFrame && t.turretFlown !== true; if (gun) { t.gunFrame.updateWorldMatrix(true, false); t.body.updateWorldMatrix(true, false); t.body.worldToLocal(t.gunFrame.localToWorld(A.copy(M.gunPivot))); t.body.worldToLocal(t.gunFrame.localToWorld(B.copy(M.muzzle))); }
  const v = t.v || 0, a0 = Math.max(-12, Math.min(12, (v - (t.aerV ?? v)) / dt)), w = Math.atan2(Math.sin(t.yaw - (t.aerY ?? t.yaw)), Math.cos(t.yaw - (t.aerY ?? t.yaw))) / dt; t.aerV = v; t.aerY = t.yaw; t.aerA = (t.aerA || 0) + (a0 - (t.aerA || 0)) * Math.min(1, dt * 10);
  const sz = -t.aerA * 0.035 - v * 0.006, sx = Math.max(-0.25, Math.min(0.25, v * w * 0.03)), ux = B.x - A.x, uz = B.z - A.z, H = Math.hypot(ux, uz), R = ((M.design && M.design.stats && M.design.stats.cal ? Math.min(0.12, M.design.stats.cal / 1000 * 0.7) : 0.07) + 0.03) * K;
  let bent = false; // (at rest the shader has nothing to do)
  t.aer.forEach((e, i) => {
    const q = e.q; let m = null, nx = 0, nz = 0;
    if (gun && q.part === 'hull' && H > 0.2 * K) { const X = ux / H, Z = uz / H, rx = q.x - A.x, rz = q.z - A.z, al = rx * X + rz * Z, s = rx * Z - rz * X, h = A.y + (B.y - A.y) * al / H - q.y;
      const over = al > 0.3 * K && al < H + R && h > -R && h < q.L; if (!over || !e.side || Math.abs(s) > R && Math.sign(s) !== e.side && !e.hit) e.side = Math.sign(s) || 1;
      if (over) { const p = R - e.side * s; if (p > 0) { m = bendFor(p, Math.max(h, 0.1 * K), q.L); if (m === null) e.side = -e.side; else { nx = Z * e.side; nz = -X * e.side; } } } } // (it slips off the barrel: now on the other side of it)
    e.hit = m !== null;
    if (e.hit) { const f = 1 - Math.exp(-dt * 30), x = e.bx, z = e.bz; e.bx += (nx * m - e.bx) * f; e.bz += (nz * m - e.bz) * f; e.vx = (e.bx - x) / dt * 0.5; e.vz = (e.bz - z) / dt * 0.5; }
    else { const W = TAU * 1.9 * Math.sqrt(1.6 * K / Math.max(q.L, 0.4 * K)), n = Math.max(1, Math.ceil(dt * 90)), d = dt / n; for (let j = 0; j < n; j++) { e.vx += (-(e.bx - (q.part === 'hull' ? sx : sx * Math.cos(t.turretYaw) - sz * Math.sin(t.turretYaw))) * W * W - e.vx * W * 0.24) * d; e.vz += (-(e.bz - (q.part === 'hull' ? sz : sz * Math.cos(t.turretYaw) + sx * Math.sin(t.turretYaw))) * W * W - e.vz * W * 0.24) * d; e.bx += e.vx * d; e.bz += e.vz * d; } }
    const l = Math.hypot(e.bx, e.bz); if (l > MAX) { e.bx *= MAX / l; e.bz *= MAX / l; } U.uAerB.value[i].set(e.bx, e.bz); if (l > 0.006) bent = true;
  });
  U.uAerN.value = bent ? t.aer.length : 0;
}
// the vehicles close to the camera; all others stand straight and cost nothing
export function flexAerials(tanks, dt, cam) { for (const t of tanks) { if (!t.aer) continue; if (cam && cam.position.distanceToSquared(t.root.position) > (t.isPlayer ? 60 : 30) ** 2) { t.camoU.uAerN.value = 0; continue; } stepAerials(t, dt); } }
