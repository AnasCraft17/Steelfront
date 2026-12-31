// The third map's own pieces: where its houses, trees, scrub, fences and wrecks stand (plan in map_danau.js), and the
// snowy mountain range along the horizon.
import { oldSites } from './oldsites.js';
import * as THREE from 'three';
import { LAYOUT as K, OPEN, CELL, ROADS, DIRT_ROADS, AREAS, HALF, WATER_Y, DECKS, fbm, roadDist, dirtDist, riverDist, fieldAt, woodAt } from './terrain.js';
import { ModelBuildings, nearBld, BLD_TYPES } from './modelbld.js';

const at = id => AREAS.find(a => a.id === id);
export function wildLayout(world, rnd) {
  const mb = world.mb = new ModelBuildings(world); world.lost = [];
  const put = (k, x, z, a = 0, o = {}) => { const b = mb.place(k, x, z, a, { gap: 2, R: 25, ...o }); if (!b) world.lost.push([k, x, z]); return b; };
  // the farm: two barns, a dwelling, sheds, a yard fence (one side of it down)
  const F = at('farm'); put('h-barn', F.x + 34, F.z + 14, 0.25, { R: 45 }); put('h-barn', F.x - 42, F.z - 26, 1.75, { R: 45 }); put('house-c', F.x + 42, F.z - 34, 0.1); put('shed', F.x - 22, F.z + 34, 0.4); put('shed', F.x - 14, F.z + 40, 0.5); put('k-barn', F.x + 6, F.z + 62, 0.9, { R: 40 }); put('water-tower', F.x + 66, F.z + 40, 0);
  // the sawmill: halls, sheds and stacks of logs
  const S = at('sawmill'); put('h-factory', S.x + 38, S.z + 34, 0.2, { R: 50 }); put('warehouse-b', S.x - 46, S.z + 26, 0.1, { R: 40 }); put('ind-garage2', S.x - 34, S.z - 44, 1.3, { R: 40 }); put('shed', S.x + 14, S.z - 34, 0); put('container', S.x + 30, S.z - 48, 0.4);
  for (let i = 0; i < 12; i++) put('k-logs', S.x + 58 - (i % 4) * 11, S.z - 22 - Math.floor(i / 4) * 7, 0.12, { gap: 0.5, R: 28, ok: () => true }); // (not in front of a gate)
  // the mill on its hill, the ruined hamlet in the west, a watch post
  const M = at('mill'); put('k-mill', M.x + 16, M.z + 18, -2.4); put('house-b', M.x - 24, M.z + 20, 0.6); put('shed', M.x + 2, M.z + 30, 0.7);
  const U = at('ruin'); put('k-ruin1', U.x + 24, U.z - 12, 0.4); put('k-ruin2', U.x - 26, U.z + 14, 1.2); put('k-ruin1', U.x + 26, U.z + 34, 2.2); put('h-ruin', U.x - 22, U.z - 30, 0.3, { R: 90 });
  put('k-tower', -560, 700, 0.3); put('k-tower', 86, -350, 0);
  // village and hamlet: homes facing the dirt streets, sheds behind, fenced plots
  const HOMES = ['house-a', 'fam-1', 'stucco-house', 'house-b', 'fam-2', 'fam-4', 'house-d', 'fam-3', 'stucco-house', 'fam-5'], homes = []; let hk = 0;
  for (const V of AREAS.filter(a => a.village && a.id !== 'farm' && a.id !== 'ruin')) for (const r of DIRT_ROADS) { let acc = 10;
    for (let i = 0; i < r.pts.length - 1; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 1e-3) continue; const dx = (bx - ax) / L, dz = (bz - az) / L; let t = acc;
      for (; t < L; t += 31) { const px = ax + dx * t, pz = az + dz * t; if (Math.hypot(px - V.x, pz - V.z) > V.r * 1.05) continue;
        for (const s of [-1, 1]) { if (rnd() < 0.14) continue; const key = HOMES[hk % HOMES.length], D = BLD_TYPES[key], off = r.w + 6 + D.sz / 2 + rnd() * 4, nx = -dz * s, nz = dx * s, x = px + nx * off, z = pz + nz * off; if (homes.some(h => Math.hypot(h.x - x, h.z - z) < 25)) continue;
          const a = Math.atan2(-nx, -nz) + (rnd() - 0.5) * 0.12, o = mb.place(key, x, z, a, { gap: 4, R: 5 }); if (!o) continue; homes.push(o); hk++;
          mb.place((rnd(), 'shed'), x + nx * (D.sz / 2 + 9) + dx * 5, z + nz * (D.sz / 2 + 9) + dz * 5, a, { gap: 2, R: 6 });
          if (hk % 2) world.addFenceRing(x + nx * 5, z + nz * 5, o.hx + 6, o.hz + 8, 1.2); } }
      acc = t - L; } }
  world.homes = homes.length; put('clinic', at('village').x - 62, at('village').z + 66, 0.05, { R: 40 });
  oldSites(world);
  // round bales on the stubble, boulders at the edge of the woods, pasture fences
  for (const f of K.FIELDS) { const c = Math.cos(f[4]), s = Math.sin(f[4]), P = (u, v) => [f[0] + u * f[2] * c - v * f[3] * s, f[1] + u * f[2] * s + v * f[3] * c];
    if (f[5] === 3) for (let i = 0; i < 13; i++) { const [x, z] = P((rnd() - 0.5) * 1.8, (rnd() - 0.5) * 1.8); if (roadDist(x, z).d > 4 && dirtDist(x, z) > 4) mb.place('k-bale', x, z, rnd() * 6, { gap: 3, R: 4 }); }
    if (f[5] === 4) world.addFenceRing(f[0], f[1], f[2] * 0.97, f[3] * 0.97, 1.2); }
  for (let i = 0, n = 0; i < 900 && n < 64; i++) { const x = (rnd() - 0.5) * 1700, z = -1000 + rnd() * 1850, w = woodAt(x, z); if (w > 0.8 && rnd() < 0.7 || fieldAt(x, z) || dirtDist(x, z) < 5 || roadDist(x, z).d < 5 || riverDist(x, z) < 31) continue; if (mb.place(rnd() < 0.62 ? 'k-rock1' : 'k-rock2', x, z, rnd() * 6, { gap: 3, R: 0 })) n++; }
  world.noTrees = (x, z) => !!fieldAt(x, z);
  // trees: thick forest near the trails, thinner far out; broadleaf trees and scrub along its edges, the shores and the lanes
  const kind = (x, z) => { const q = fbm(x / 90 + 31, z / 90, 2), e = woodAt(x, z); return e < 0.75 ? rnd() < 0.62 ? 'leaf' : 'pine' : q > 0.52 ? rnd() < 0.9 ? 'scots' : 'leaf' : q > 0.4 ? rnd() < 0.75 ? 'pine' : 'scots' : rnd() < 0.9 ? 'pine' : 'leaf'; };
  const plant = (n, gen, thick) => { for (let i = 0, m = world.trees.length; i < n * 9 && world.trees.length < m + n; i++) { const [x, z] = gen(), w = woodAt(x, z); if (rnd() > w * thick || fieldAt(x, z)) continue; world.tryTree(x, z, kind(x, z)); } };
  plant(7600, () => [(rnd() - 0.5) * 1640, -980 + rnd() * 1800], 1); plant(1500, () => [(rnd() - 0.5) * 2 * (HALF - 190), (rnd() - 0.5) * 2 * (HALF - 190)], 0.8);
  for (let i = 0, m = world.trees.length; i < 9000 && world.trees.length < m + 420; i++) { const x = (rnd() - 0.5) * 1700, z = -900 + rnd() * 1800, d = Math.min(dirtDist(x, z) + 14, riverDist(x, z)); if (d > 46 || fieldAt(x, z) || fbm(x / 34, z / 34, 2) < 0.45) continue; world.tryTree(x, z, 'leaf'); }
  for (let i = 0, m = world.trees.length; i < 16000 && world.trees.length < m + 1300; i++) { const x = (rnd() - 0.5) * 1700, z = -950 + rnd() * 1850, w = woodAt(x, z); if (fieldAt(x, z) || fbm(x / 22 + 3, z / 22, 2) < (w > 0.2 ? 0.44 : 0.56)) continue; world.tryTree(x, z, 'bush'); }
}
// The desert (map_gurun.js): boulders alone and in groups, most of them below the table mountains, and dry scrub in the hollows. Everything a tank
// can hide behind out there; the starting places stay clear
export function openLayout(world, rnd) {
  const mb = world.mb = new ModelBuildings(world), T = world.T, S = K.START, R = HALF - 260; world.lost = []; world.homes = 0;
  const free = [S.free, S.survival, S.menu, ...S.teams, ...S.combat.flat()], ok = (x, z, r) => Math.abs(x) < R && Math.abs(z) < R && !free.some(p => Math.hypot(p[0] - x, p[1] - z) < r) && T.slopeIdx(Math.round((x + HALF) / CELL), Math.round((z + HALF) / CELL)) < 0.4;
  const rock = (x, z) => ok(x, z, 24) && mb.place(rnd() < 0.6 ? 'k-rock3' : 'k-rock4', x, z, rnd() * 6, { gap: 2.5, R: 0, flat: 3 });
  for (const [cx, cz, r] of K.MASSIFS) for (let i = 0; i < 16; i++) { const a = rnd() * 6.28, d = r * (0.95 + rnd() * 0.75); rock(cx + Math.cos(a) * d, cz + Math.sin(a) * d); }
  for (let i = 0; i < 46; i++) { const x = (rnd() - 0.5) * 3600, z = (rnd() - 0.5) * 3600, n = 1 + Math.floor(rnd() * 4); for (let j = 0; j < n; j++) rock(x + (rnd() - 0.5) * 34, z + (rnd() - 0.5) * 34); }
  for (let i = 0; i < 9000 && world.trees.length < 1500; i++) { const x = (rnd() - 0.5) * 4400, z = (rnd() - 0.5) * 4400; if (fbm(x / 95 + 3, z / 95, 3) < 0.5 || !ok(x, z, 10)) continue; const n = world.trees.length; world.tryTree(x, z, 'bush'); const t = world.trees[n]; if (t) { t.y += t.h * 0.26; t.h *= 0.55; t.y -= t.h * 0.26; } }
}
// how a tree of this map is coloured (its picture is a summer tree): gold, orange, rust and late green
const AUTUMN = [[2.3, 1.42, 0.5], [2.45, 1.15, 0.42], [2.0, 0.86, 0.45], [1.7, 1.35, 0.6], [1.15, 1.1, 0.7], [1.35, 1.2, 0.6]];
export function wildTint(t, rnd) {
  if (OPEN) { const v = 0.8 + rnd() * 0.4; return [v * 1.9, v * 1.35, v * 0.78]; } // (parched)
  const v = 0.82 + rnd() * 0.34; if (t.type === 'pine') return [v * (0.8 + rnd() * 0.12), v * 0.9, v * 0.86]; if (t.type === 'scots') return [v * 1.08, v * 1.02, v * 0.86];
  const c = AUTUMN[Math.floor(rnd() * AUTUMN.length)]; return c.map(q => q * v * 0.86);
}
// burnt-out cars left on the dirt roads
export function wildWrecks(world, rnd) {
  const T = world.T; let n = 0;
  for (const r of [...DIRT_ROADS, ...ROADS]) { let s = 60 + rnd() * 90;
    for (let i = 0; i < r.pts.length - 1; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az) || 1; if (Math.max(Math.abs(ax), Math.abs(az)) > 900) continue;
      for (; s < L; s += 150 + rnd() * 190) { const dx = (bx - ax) / L, dz = (bz - az) / L, q = rnd() < 0.5 ? -1 : 1, o = r.w + 0.7, x = ax + dx * s - dz * q * o, z = az + dz * s + dx * q * o;
        if (n > 26 || riverDist(x, z) < 34 || T.heightAt(x, z) < WATER_Y + 1.4 || DECKS.some(d => Math.hypot(d.x - x, d.z - z) < 50) || world.queryProps(x, z, 8).some(p => p.kind === 'bld' ? nearBld(p, x, z, 2) : Math.hypot(p.x - x, p.z - z) < 4)) continue;
        const rot = Math.atan2(dx, dz) + (rnd() - 0.5) * 0.9, m = world.cars.length; world.addCar(x, z, rot); const c = world.cars[m]; if (!c) continue; const a = Math.abs(Math.cos(rot)) > 0.7; c.hx = a ? 0.95 : 2.3; c.hz = a ? 2.3 : 0.95; world.wreckCar(c, rnd); n++; }
      s -= L; } }
  return [];
}
// The range on the horizon: a ring of modelled ridges that goes with the camera, drawn only where the sky shows, its feet in the haze
export class Range extends THREE.Mesh {
  constructor() {
    const A = 420, R = 13, pos = new Float32Array(A * R * 3), idx = [];
    const ridge = (x, z) => { let s = 0, a = 0.55, f = 1; for (let i = 0; i < 5; i++) { const n = 1 - Math.abs(fbm(x * f + 11 * i, z * f, 1) * 4 - 1); s += a * Math.max(0, n) ** 1.6; f *= 2.05; a *= 0.48; } return s; };
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = i / A * Math.PI * 2, u = j / (R - 1), r = 1 + u * 1.15, x = Math.sin(a) * r, z = Math.cos(a) * r, big = 0.5 + 0.9 * fbm(x * 1.3 + 40, z * 1.3, 2), k = j * A + i;
      pos[k * 3] = x; pos[k * 3 + 1] = j ? -0.03 + Math.sin(Math.min(1, u * 1.35) * Math.PI / 2) ** 1.5 * ridge(x * 3.1 + 7, z * 3.1) * 0.3 * big : -0.7; pos[k * 3 + 2] = z; }
    for (let j = R - 2; j >= 0; j--) for (let i = 0; i < A; i++) { const n = (i + 1) % A, a = j * A + i, b = j * A + n, c = a + A, d = b + A; idx.push(a, b, c, b, d, c); } // far ones first: no depth among themselves
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    super(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthWrite: false, uniforms: { haze: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, lit: { value: new THREE.Color(1, 1, 1) }, far: { value: 0.5 }, dry: { value: OPEN ? 1 : 0 } },
      vertexShader: 'varying vec3 vN; varying vec3 vP; void main() { vN = normal; vP = position; vec4 p = projectionMatrix * viewMatrix * vec4(position * 300.0 + cameraPosition, 1.0); gl_Position = vec4(p.xy, p.w * 0.999995, p.w); }',
      fragmentShader: `uniform vec3 haze, sun, lit; uniform float far, dry; varying vec3 vN; varying vec3 vP;
void main() { vec3 n = normalize(vN); if (n.y < 0.0) n = -n; float r = length(vP.xz), h = vP.y, up = n.y;
  float snow = smoothstep(0.05, 0.1, h + (up - 0.6) * 0.09 + 0.012 * sin(vP.x * 41.0) * sin(vP.z * 37.0)); float d = max(0.0, dot(n, sun));
  vec3 c = mix(mix(vec3(0.045, 0.06, 0.05), vec3(0.13, 0.125, 0.12), smoothstep(0.03, 0.08, h)), vec3(0.8, 0.85, 0.92), snow); c = mix(c, vec3(0.36, 0.25, 0.16) * (0.85 + 0.15 * sin(h * 160.0)), dry); c *= lit * (0.32 + 0.95 * d);
  float f = clamp(far + 0.16 * (r - 1.0) + 0.8 * (1.0 - smoothstep(0.0, 0.115, h)), 0.0, 1.0); gl_FragColor = vec4(mix(c, haze, f), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }));
    this.frustumCulled = false; this.renderOrder = 6; this.name = 'range'; this.matrixAutoUpdate = false;
  }
  env(fog, sun, elev, night, weather) { const U = this.material.uniforms, k = night ? 0.03 : 0.25 + 0.75 * Math.min(1, Math.max(0, (elev + 4) / 20)); U.haze.value.copy(fog); U.sun.value.copy(sun); U.lit.value.setRGB(k, k * (elev < 12 ? 0.82 : 0.97), k * (elev < 12 ? 0.68 : 0.93)); U.far.value = weather === 'fog' ? 1 : weather === 'rain' ? 0.86 : weather === 'overcast' ? 0.66 : 0.3; this.visible = weather !== 'fog'; }
}
