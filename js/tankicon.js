// The tank in the HUD's status ring, seen from above: drawn from the vehicle's own 3D model (any stock tank or workshop
// design), so hull, turret, gun, tracks and wheels have their real shape and place. Drawn once into small canvases and
// again only when a part is lost, refitted or changes colour.
const Q = 2; // sprite pixels per HUD canvas pixel

function meshes(grp) { const o = []; if (grp) grp.traverse(m => { if (m.isMesh && m.geometry && m.geometry.attributes.position) o.push(m); }); return o; }
// triangles seen from above: [ax, az, bx, bz, cx, cz, height, shade], in model units
function tris(list) {
  const out = [];
  for (const m of list) {
    const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count;
    for (let i = 0; i + 2 < n; i += 3) {
      const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2;
      const ax = P.getX(a), ay = P.getY(a), az = P.getZ(a), bx = P.getX(b), by = P.getY(b), bz = P.getZ(b), cx = P.getX(c), cy = P.getY(c), cz = P.getZ(c);
      const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const l = Math.hypot(nx, ny, nz); if (!(l > 0) || Math.abs(ny) < 2e-4 || Math.abs(ny) / l < 0.04) continue; // too small, or on edge
      const s = ny < 0 ? -1 : 1; // light from ahead and to the left
      out.push([ax, az, bx, bz, cx, cz, Math.max(ay, by, cy), Math.max(0, Math.min(7, Math.round((Math.abs(ny) * 0.8 + s * nz * 0.35 + s * nx * 0.2) / l * 7)))]);
    }
  }
  return out.sort((p, q) => p[6] - q[6]);
}
function bounds(T) { const b = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; for (const t of T) for (let i = 0; i < 6; i += 2) { b.x0 = Math.min(b.x0, t[i]); b.x1 = Math.max(b.x1, t[i]); b.z0 = Math.min(b.z0, t[i + 1]); b.z1 = Math.max(b.z1, t[i + 1]); } return b; }
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
// a sprite: { cv, x, y, w, h } in HUD canvas pixels, model origin at 0,0 (left side of the tank to the left, front up)
function sprite(T, k, { flat = null, line = 'rgba(240,245,230,.85)' } = {}) {
  if (!T.length) return null;
  const b = bounds(T), pad = 4, x = -b.x1 * k - pad, y = -b.z1 * k - pad, w = (b.x1 - b.x0) * k + 2 * pad, h = (b.z1 - b.z0) * k + 2 * pad, W = Math.ceil(w * Q), H = Math.ceil(h * Q);
  const m = canvas(W, H), g = m.getContext('2d'); g.scale(Q, Q); g.translate(-x, -y); g.lineWidth = 0.4; g.lineJoin = 'round';
  for (const t of T) { const v = 92 + t[7] * 18; g.fillStyle = g.strokeStyle = flat || `rgb(${v},${v + 5},${v - 8})`; g.beginPath(); g.moveTo(-t[0] * k, -t[1] * k); g.lineTo(-t[2] * k, -t[3] * k); g.lineTo(-t[4] * k, -t[5] * k); g.closePath(); g.fill(); g.stroke(); }
  if (!line) return { cv: m, x, y, w: W / Q, h: H / Q };
  // outline: the silhouette grown by a pixel, minus itself
  const o = canvas(W, H), e = o.getContext('2d'); for (let a = 0; a < 8; a++) e.drawImage(m, Math.cos(a * Math.PI / 4) * 2, Math.sin(a * Math.PI / 4) * 2);
  e.globalCompositeOperation = 'source-in'; e.fillStyle = line; e.fillRect(0, 0, W, H); e.globalCompositeOperation = 'destination-out'; e.drawImage(m, 0, 0);
  e.globalCompositeOperation = 'source-over'; e.globalAlpha = 0.5; e.drawImage(m, 0, 0);
  return { cv: o, x, y, w: W / Q, h: H / Q };
}

const hullOf = t => t.sp ? t.sp.ch.reduce((a, c) => a.concat(meshes(c.g.children[0])), meshes(t.hullMesh)) : meshes(t.hullMesh); // (two chassis, as on the road)
export class TankIcon {
  constructor(tank, R, Rg = R) { // R: room for the hull all round, Rg: room for the gun
    this.t = tank; this.tint = {};
    const M = tank.M, ring = M.turretPivot.z, hull = tris(hullOf(tank)), run = tris(this.runMeshes('L').concat(this.runMeshes('R'))), gun = tris(meshes(tank.barrelMesh));
    // scale: the hull may turn all the way round inside the ring, and the gun should fit too (a very long one is cut off)
    const b = bounds(hull.concat(run)), far = Math.hypot(Math.max(b.x1, -b.x0), Math.max(b.z1 - ring, ring - b.z0));
    const kh = (R - 8) / Math.max(1, far), kg = gun.length ? (Rg - 6) / Math.max(1, bounds(gun).z1 - ring) : kh;
    this.k = Math.min(kh, Math.max(kg, kh * 0.72)); this.turret = sprite(tris(meshes(tank.turretMesh)), this.k);
    this.mantlet = sprite(tris(meshes(tank.mantletMesh)), this.k); this.gunT = gun;
  }
  runMeshes(side) { const t = this.t; let o = meshes(t.tracks[side] && t.tracks[side].g); for (const w of t.wheels) if (w.side === side && !w.gone && t.M.stations[w.s].kind === 'tyre') o = o.concat(meshes(w.inner)); return o; }
  hull() {
    const t = this.t; let key = ''; for (const id in t.skirts) key += t.skirts[id].gone ? 1 : 0;
    if (key !== this.hullKey) { this.hullKey = key; let l = hullOf(t); for (const id in t.skirts) if (!t.skirts[id].gone) l = l.concat(meshes(t.skirts[id].g)); this.hullS = sprite(tris(l), this.k); }
    return this.hullS;
  }
  // tracks and tyres of one side, and the barrel, filled with their damage colour
  running(side, color) { const key = color + (this.t.wheelMask ? this.t.wheelMask() : 0) + !!(this.t.tracks[side] && this.t.tracks[side].g), c = this.tint[side]; if (c && c.key === key) return c.s; return (this.tint[side] = { key, s: sprite(tris(this.runMeshes(side)), this.k, { flat: color, line: null }) }).s; }
  barrel(color) { const c = this.tint.gun; if (c && c.key === color) return c.s; return (this.tint.gun = { key: color, s: sprite(this.gunT, this.k, { flat: color, line: null }) }).s; }
}
export function drawSprite(c, s, alpha = 1) { if (!s) return; c.globalAlpha = alpha; c.drawImage(s.cv, s.x, s.y, s.w, s.h); c.globalAlpha = 1; }
