// More guns on a workshop vehicle (bp.guns): up to six besides the main one, each of any kind, anywhere on the turret or the hull, pointing any way.
// A gun set inside the armour comes forward to the plate it points at and looks out of it in a ball mount; one outside stands on a post on the
// roof below it, or on an arm from the nearest wall. How they turn, load and fire: xguns.js
import * as THREE from 'three';
import { loadDims, loadGeo } from './xguns-load.js';
import { GUNS, buildBarrel, gunOf, gunStats } from './design.js';
export const XG_MAX = 6, XG_LIM = { x: [-2.2, 2.2, 0.02], y: [-0.6, 3.2, 0.02], z: [-5, 5, 0.02], r: [-180, 180, 5], lim: [0, 60, 5], rp: [0, 100, 5] };
export const xgKind = k => { const g = GUNS[k] && gunOf(k); return !!g && !g.rocket && !g.mis && !(g.rap && g.rap.rk); }; // (rockets and missiles leave from rails and tubes: they are main weapons, or the added launcher)
// machine guns and automatic cannon fire a burst each time, then a new belt goes in: { n rounds, dt between two, pen mm, v m/s, rap }
export const burstOf = k => { const g = GUNS[k] && gunOf(k); if (!g || !g.rap && !g.mg) return null; const r = g.rap || { rpm: 560, pen: g.ap }; return { n: Math.max(4, Math.min(16, Math.round(r.rpm / 60 * 1.5))), dt: 60 / r.rpm, pen: r.pen, v: r.gren || g.v[0], rap: g.rap || null }; };
const D = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
export function cleanGuns(bp) {
  const L = (Array.isArray(bp.guns) ? bp.guns : []).filter(g => g && typeof g === 'object' && xgKind(g.id)).slice(0, XG_MAX).map(g => {
    const q = gunOf(g.id), n = (k, d) => { const [a, b] = XG_LIM[k], v = Number.isFinite(+g[k]) && g[k] !== null && g[k] !== undefined ? +g[k] : d; return Math.round(clamp(v, a, b) * 100) / 100; };
    return { id: g.id, L: clamp(+g.L || q.L, q.Lmin, q.Lmax), on: g.on === 'hull' ? 'hull' : 'tur', x: n('x', 0), y: n('y', 0.5), z: n('z', 0), r: n('r', 0), lim: n('lim', 15), ...(n('rp', 0) > 0 ? { rp: n('rp', 0) } : {}), brake: ['baffle', 'multi'].includes(g.brake) ? g.brake : 'none' }; });
  if (L.length) bp.guns = L; else delete bp.guns; if (bp.gunsSeq && L.length) bp.gunsSeq = true; else delete bp.gunsSeq;
}
// rounds carried for a gun of this calibre (mm): [AP, HE]
export const roundsOf = cal => { const n = cal <= 40 ? 60 : cal <= 60 ? 40 : cal <= 80 ? 30 : cal <= 100 ? 20 : cal <= 130 ? 14 : cal <= 200 ? 8 : 5; return [Math.round(n * 0.6), Math.round(n * 0.4)]; };
const ray = new THREE.Ray(), hitP = V(0, 0, 0);
const cast = (tris, p, d, min = 1e-4) => { let best = null; ray.set(p, d); for (const t of tris) { const q = ray.intersectTriangle(t.a, t.b, t.c, false, hitP); if (!q) continue; const l = q.distanceTo(p); if (l > min && (!best || l < best.d)) best = { d: l, n: t.n }; } return best; };
// Q: the builder's small parts. o: what it knows of the vehicle (metres, design frame). Gives the guns for the profile (model units) and their parts
export function buildGuns(bp, Q, o) {
  const { K, boxM, cylX, cylY, cylZ, paint, merge, toModel, PAINT, DARK, METAL, mat, parts, hullG, turG, plates, modules, warn, mv } = o, out = [], all = [...o.hullTris, ...(o.casemate ? o.turTris : [])];
  (bp.guns || []).forEach((g, i) => {
    const gs = gunStats({ gun: g.id, L: g.L, brake: g.brake }), cal = gs.cal / 1000, tur = g.on === 'tur' && !o.casemate, own = tur ? (o.turTris.length ? o.turTris : o.hullTris) : all, no = i + 1;
    const p = V(g.x, g.y + (g.on === 'tur' ? o.ty0 : 0), g.z + (g.on === 'tur' ? o.tz : 0)), F = V(Math.sin(g.r * D), 0, Math.cos(g.r * D)), rb = 0.075 + cal * 1.45, fix = tur ? turG : hullG, put = (geo, m) => { geo.applyMatrix4(m); fix.push(geo); };
    const wall = cast(own, p, F), inside = !!wall && wall.n.dot(F) > 0; let n0 = null, len = gs.lengthM * 0.68;
    const look = d => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d)), turned = new THREE.Matrix4().makeRotationY(g.r * D);
    const T = [], E = [];
    if (inside) { // a ball in the plate
      n0 = wall.n.clone().normalize(); p.addScaledVector(F, wall.d - 0.03); const c = p.clone().addScaledVector(n0, 0.012), R = new THREE.TorusGeometry(rb * 1.12, rb * 0.2, 10, 30); put(paint(R, PAINT), look(n0).setPosition(c));
      const f = new THREE.CylinderGeometry(rb * 1.55, rb * 1.62, 0.05, 30); f.rotateX(Math.PI / 2); put(paint(f, PAINT), look(n0).setPosition(c.clone().addScaledVector(n0, -0.02)));
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832, b = cylZ(0.014, 0.02, Math.cos(a) * rb * 1.42, Math.sin(a) * rb * 1.42, 0.012, METAL, 6); put(b, look(n0).setPosition(c)); }
      E.push(paint(new THREE.SphereGeometry(rb, 26, 18), PAINT), cylZ(rb * 0.62, rb * 1.5, 0, 0, rb * 0.9, PAINT, 22), cylZ(rb * 0.7, 0.03, 0, 0, rb * 1.5, METAL, 22));
    } else { // on a post or an arm
      const h = rb * 1.05, W = rb * 2.3, ways = [V(0, -1, 0), ...(Math.abs(p.x) > 0.05 ? [V(-Math.sign(p.x), 0, 0)] : []), V(0, 0, -Math.sign(p.z - (tur ? o.tz : 0)) || -1)], tr = tur ? own : [...own, ...o.turTris];
      const hits = ways.map(d => ({ d, h: cast(tur ? own : tr, p, d) })).filter(q => q.h && q.h.n.dot(q.d) < 0).sort((a, b) => a.h.d - b.h.d), w = hits[0] || { d: V(-p.x, (tur ? o.ty0 + 0.3 : o.yt - 0.3) - p.y, (tur ? o.tz : 0) - p.z).normalize(), h: null }, l = w.h ? w.h.d : 1.2, rp = 0.05 + cal * 0.55, down = w.d.y < -0.9;
      const arm = new THREE.CylinderGeometry(rp, rp * 1.25, Math.max(0.04, l + 0.03), 18); arm.rotateX(-Math.PI / 2); arm.translate(0, 0, (l + 0.03) / 2); put(paint(arm, PAINT), look(w.d).setPosition(p)); // from the gun to the armour
      { const c = p.clone().addScaledVector(w.d, l - 0.02), m = look(w.h ? w.h.n.clone().normalize() : w.d).setPosition(c), f = new THREE.CylinderGeometry(rp * 2, rp * 2.15, 0.045, 24); f.rotateX(Math.PI / 2); put(paint(f, PAINT), m); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.2832; put(cylZ(0.013, 0.02, Math.cos(a) * rp * 1.65, Math.sin(a) * rp * 1.65, 0.03, METAL, 6), look(w.h ? w.h.n.clone().normalize() : w.d).setPosition(c)); } }
      T.push(cylY(rp * 1.5, 0.05, 0, -h - 0.05, 0, METAL, 22), boxM(W + 0.05, 0.035, rb * 1.9, 0, -h - 0.015, 0, PAINT)); for (const s of [1, -1]) T.push(boxM(0.03, h * 1.55, rb * 1.3, s * (W / 2 + 0.008), -h * 0.25, 0, PAINT), cylX(rb * 0.34, 0.05, s * (W / 2 + 0.02), 0, 0, METAL, 16)); if (!down) T.push(cylY(rp * 1.1, h, 0, -h / 2 - 0.02, 0, PAINT, 16));
      E.push(cylZ(rb * 0.72, 0.42 + cal * 3, 0, 0, 0.12 + cal * 0.9, PAINT, 22), cylZ(cal * 0.42 + 0.016, 0.55 + cal * 3, 0, rb * 0.95, 0.12 + cal, PAINT, 14), cylZ(cal * 0.3 + 0.012, 0.03, 0, rb * 0.95, 0.4 + cal * 2.5, METAL, 12), cylX(rb * 0.3, W, 0, 0, 0, PAINT, 16)); len = gs.lengthM * 0.78;
    }
    // how low it can look without its barrel going into the vehicle; a barrel that cannot get clear of it cannot fire
    const near = inside ? rb * 1.3 : 0.12, tr = tur ? own : [...o.hullTris, ...o.turTris], clear = e => [0, 1, -1].every(s => { const a = (g.r + s * g.lim) * D, d = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), h = cast(tr, p, d, near); return !h || h.d > len + 0.15; });
    let lo = -10; while (lo <= 20 && !clear(lo * D)) lo++; const shut = lo > 20; if (shut) { lo = 0; warn.push(`Laras meriam tambahan ${no} terhalang badan kendaraan: geser, naikkan, atau putar arahnya.`); } else if (lo > 0) warn.push(`Meriam tambahan ${no} hanya bisa menembak mulai ${lo}° ke atas: naikkan sedikit.`);
    // the breech, its rack of ready rounds and the tray between them (xguns-load.js), on the side with more room
    const R = V(Math.cos(g.r * D), 0, -Math.sin(g.r * D)), free = s => { const b = p.clone().addScaledVector(F, -0.5); const h = cast(tr, b, R.clone().multiplyScalar(s)); return h ? Math.min(h.d, 3) : 3; }, fa = free(1), fb = free(-1), DL = loadDims(cal, Math.abs(fa - fb) < 0.1 ? (p.x * R.x >= 0 === !inside ? 1 : -1) : fa > fb ? 1 : -1, g.rp || 0), [LG, LW, LC] = loadGeo(DL, { boxM, cylX, cylZ, PAINT, METAL, DARK });
    let hi = 20; if (!inside) { const zr = DL.za - DL.rl / 2, back = e => [0, 1, -1].every(s => { const a = (g.r + s * g.lim) * D, f = V(Math.sin(a), 0, Math.cos(a)), q = V(0, 0, 0).addScaledVector(f, zr * Math.cos(e) + (DL.rr + 0.06) * Math.sin(e)); q.y = zr * Math.sin(e) - (DL.rr + 0.06) * Math.cos(e); const l = q.length(), h = cast(tr, p, q.normalize(), 0.05); return !h || h.d > l; });
      while (hi > lo && !back(hi * D)) hi--; if (hi <= Math.max(2, lo)) { hi = Math.max(3, lo); warn.push(`Rak amunisi meriam tambahan ${no} mengenai badan kendaraan: naikkan atau geser ke depan.`); } }
    let port = null; if (inside && !(tur && o.openTop)) { // where the spent cases come out: a flap in the nearest free wall beside the breech, or in the deck above
      const rp = cal * 0.82 + 0.02, up = V(0, 1, 0), ways = tur ? [R.clone(), R.clone().negate(), up] : [up, R.clone(), R.clone().negate()]; let best = null;
      for (const [wi, d] of ways.entries()) for (const k of [0, 0.15, 0.3, 0.5, 0.7]) for (const m of [0, 0.25, -0.25]) { const b = p.clone().addScaledVector(F, -DL.bl - k); if (d === up) b.addScaledVector(R, m); else b.y += m * 0.4; const h = cast(own, b, d); if (!h || h.n.dot(d) < 0.6 || h.d > 2.5) continue; const c = b.addScaledVector(d, h.d), n = h.n.clone().normalize();
        if (!tur && cast(o.turTris, c.clone().addScaledVector(n, 0.02), up)) continue; const u = V(n.z, 0, -n.x); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); const w = n.clone().cross(u), flat = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([x, y]) => { const q = c.clone().addScaledVector(u, x * rp * 1.3).addScaledVector(w, y * rp * 1.3).addScaledVector(n, 0.05), g = cast(own, q, n.clone().negate()); return g && Math.abs(g.d - 0.05) < 0.02; }); if (!flat) continue;
        let busy = 0; for (const q of fix) { const a = q.attributes.position; for (let j = 0; j < a.count; j += 2) { const x = a.getX(j) - c.x, y = a.getY(j) - c.y, z = a.getZ(j) - c.z, e = x * n.x + y * n.y + z * n.z; if (e > 0.012 && e < 0.5 && x * x + y * y + z * z - e * e < rp * rp * 2) busy++; } } const sc = busy + k * 2 + Math.abs(m) + wi * 3; if (!best || sc < best.sc) best = { sc, p: c, n, r: rp }; }
      if (best) { port = best; const m = look(port.n).setPosition(port.p), f = new THREE.TorusGeometry(rp * 1.08, 0.014, 8, 24); put(paint(f, PAINT), m); put(cylZ(rp, 0.006, 0, 0, 0.004, DARK, 22), look(port.n).setPosition(port.p)); put(cylX(0.012, rp * 1.1, 0, rp * 1.05, 0.02, METAL, 8), look(port.n).setPosition(port.p)); parts[(tur ? 'gunx' : 'xg') + i + 'P'] = { geos: [{ geo: toModel(merge([cylZ(rp * 1.02, 0.014, 0, -rp, 0.018, PAINT, 22), cylZ(rp * 0.3, 0.02, 0, -rp, 0.024, METAL, 10)])), mat, mi: 0 }] }; } }
    const q = out.find(b => b.part === (tur ? 'turret' : 'hull') && b.p0.distanceTo(p) < (b.rb + rb) * 0.95); if (q) warn.push(`Meriam tambahan ${no} bertabrakan dengan meriam tambahan ${q.no}.`);
    const P0 = { gunPivot: V(0, 0, 0) }, br = buildBarrel({ gun: g.id, L: g.L, brake: g.brake, evac: 'auto', sleeve: false }, P0, rb * 0.55 * K, len), key = (tur ? 'gunx' : 'xg') + i, one = L => ({ geos: [{ geo: toModel(merge(L)), mat, mi: 0 }] });
    if (T.length) parts[key + 'T'] = one(T); parts[key + 'E'] = one(E); parts[key + 'B'] = { geos: [{ geo: br.geo, mat, mi: 0 }] };
    parts[key + 'G'] = one(LG); parts[key + 'W'] = one(LW); parts[key + 'C'] = one(LC);
    const s = rb * 1.25, a = [p.x - s, p.y - s, p.z - s], b = [p.x + s, p.y + s, p.z + s], id = 'xg' + i, name = `Meriam tambahan ${no}`;
    plates.push({ id, part: tur ? 'turret' : 'hull', min: a.map(v => v * K), max: b.map(v => v * K), t: { f: 50, b: 20, s: 35, u: 20, d: 20 }, type: 'ext', module: id, zone: name });
    // the rack as something to hit: its own module, behind its plates
    const rack = 'xr' + i, rn = `Rak amunisi meriam tambahan ${no}`, c8 = []; for (const x of [-1, 1]) for (const z of [-1, 1]) c8.push(p.clone().addScaledVector(R, DL.mx + x * (DL.rr + 0.015)).addScaledVector(F, DL.za + z * DL.rl / 2)); const xs = c8.map(v => v.x), zs = c8.map(v => v.z), rmin = [Math.min(...xs), p.y - DL.rr, Math.min(...zs)], rmax = [Math.max(...xs), p.y + DL.top, Math.max(...zs)], part = tur ? 'turret' : 'hull', km = L => L.map(v => v * K), e = DL.tt + 0.012;
    if (inside) modules.push({ id: rack, name: rn, part, min: km(rmin), max: km(rmax), hp: 60, guard: g.rp || 0, xr: i });
    else { plates.push({ id: rack, part, min: km(rmin), max: km(rmax), t: { f: 2, b: 2, s: 2, u: 2, d: 2 }, type: 'ext', module: rack, guard: g.rp || 0, zone: rn });
      if (g.rp) { const th = { f: g.rp, b: g.rp, s: g.rp, u: g.rp, d: 5 }, q = ((Math.round(g.r / 90) % 4) + 4) % 4; if (q === 0) th.b = 3; else if (q === 2) th.f = 3; plates.push({ id: rack + 'p', part, min: km(rmin.map(v => v - e)), max: km(rmax.map(v => v + e)), t: th, type: 'spaced', bolt: true, zone: 'Pelat rak amunisi' }); } } // (open behind; a rack across the vehicle counts as closed there)
    const ga = (DL.top + DL.rr) * (DL.rl * 1.8 + DL.rr * 2) + DL.rr * 2 * DL.rl;
    if (mv) mv[id] = { p: [p.x, p.y, p.z], v: [g.x, g.z, g.y], x: XG_LIM.x, z: XG_LIM.z, y: XG_LIM.y };
    const [ap, he] = roundsOf(gs.cal); out.push({ i, no, id, key, name, part: tur ? 'turret' : 'hull', D: DL, inside, see: !inside || tur && !!o.openTop, port, rack, rackName: rn, p0: p, rb, at: p.clone().multiplyScalar(K), yaw: g.r * D, lim: g.lim * D, lo: lo * D, hi: hi * D, shut, gun: g.id, stats: gs, muzzle: br.muzzleZ, ap, he, burst: burstOf(g.id), reload: burstOf(g.id) ? 4 : gs.reload * 1.25, short: gs.g.short, mass: gs.mass * 1.15 + 0.06 + ga * (g.rp || 0) * 0.00785, ammoT: (ap + he) * (0.004 + Math.pow(cal * 10, 3) * 0.012), len });
  });
  return out.length ? out : null;
}
