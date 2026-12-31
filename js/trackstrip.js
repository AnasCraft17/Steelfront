// A snapped track, link by link: the belt opens where it was hit and from then on is a heavy chain. It drops off the top of
// the wheels or stays draped over them, the turning wheels carry it along, the road wheels run over it, and while the tank
// rolls on it is paid out behind it and stays lying on the ground.
// The chain is worked out on the processor (a hundred points or so); the phone's graphics chip places the links from a small
// texture with every point's position, direction and sideways axis, so the thousands of corners never have to be moved here.
import * as THREE from 'three';
import { freshGeo } from './lod.js';

const BEND = [0, 0, 1.7, 2.2, 2.4]; // least distance of points 2, 3, 4 links apart, in links
const G = 9.81, BIND = new WeakMap(); // model -> { L, R }

// convex hull (Andrew's monotone chain), counter-clockwise, of points [z, y]
function hull2(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop(); return lo.concat(up);
}
// arc position, tangent and distance on a closed outline
function outline(H) {
  const n = H.length, cum = [0]; for (let i = 0; i < n; i++) { const a = H[i], b = H[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  return { L: cum[n],
    near(z, y) { let best = Infinity, s = 0, tz = 1, ty = 0;
      for (let i = 0; i < n; i++) { const a = H[i], b = H[(i + 1) % n], ez = b[0] - a[0], ey = b[1] - a[1], l2 = ez * ez + ey * ey || 1e-9, t = Math.max(0, Math.min(1, ((z - a[0]) * ez + (y - a[1]) * ey) / l2)), d2 = (z - a[0] - ez * t) ** 2 + (y - a[1] - ey * t) ** 2;
        if (d2 < best) { best = d2; const l = Math.sqrt(l2); s = cum[i] + t * l; tz = ez / l; ty = ey / l; } }
      return { s, tz, ty, d: Math.sqrt(best) }; },
    at(s, c) { s = (s % cum[n] + cum[n]) % cum[n]; let i = 0; while (i < n - 1 && cum[i + 1] < s) i++; const a = H[i], b = H[(i + 1) % n], l = cum[i + 1] - cum[i] || 1, t = (s - cum[i]) / l, tz = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l; return [a[0] + (b[0] - a[0]) * t - ty * c, a[1] + (b[1] - a[1]) * t + tz * c]; } };
}

// is wheel station s the driven one? (one end wheel is, the other is the idler; at the back unless the model says otherwise)
export function isSprocket(M, s) { const st = M.stations; if (st[s].road || st[s].kind === 'idler') return false; if (st[s].kind) return true; const i = st.findIndex(q => !q.road); return s === i || st[i].kind === 'idler'; }

// The track's meshes taken apart into (sideways, inward, along) round points of the loop; once per model and side.
// loop: N points [z, y] round the belt (body units), link k lies between point k and k + 1
export function bindTrack(tank, side) {
  let C = BIND.get(tank.model); if (!C) BIND.set(tank.model, C = {}); if (C[side] !== undefined) return C[side];
  C[side] = null; const P = tank.model.parts['track' + side]; if (!P || tank.M.tandem) return null;
  const S = tank.body.scale.x, links = P.geos.every(q => q.geo.attributes._lc0), pts = []; let x0 = 1e9, x1 = -1e9, yBot = 1e9;
  for (const { geo } of P.geos) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (x < x0) x0 = x; if (x > x1) x1 = x; yBot = Math.min(yBot, p.getY(i)); if (!links) pts.push([p.getZ(i), p.getY(i)]); } }
  const xc = (x0 + x1) / 2, B = { S, xc, hw: (x1 - x0) / 2 * S, rig: links ? 1 : 0, out: 0, inn: 0, flow: 0 };
  const parts = [], geoOf = (g, pos, nor, aC, A) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); q.setAttribute('aC', new THREE.BufferAttribute(aC, 2)); for (const k of ['uv', 'color']) if (A[k]) q.setAttribute(k, A[k]); if (g.index) q.setIndex(g.index); return q; };
  if (links) {
    const M = new Map(), key = (a, i) => a.getX(i).toFixed(3) + ',' + a.getY(i).toFixed(3);
    for (const { geo } of P.geos) { const a = geo.attributes._lc0, b = geo.attributes._lc1; for (let i = 0; i < a.count; i++) { const k = key(a, i); if (!M.has(k)) M.set(k, { z: a.getX(i), y: a.getY(i), a: a.getZ(i), nx: key(b, i) }); } }
    const l = [...M.values()]; if (l.length < 20) return null; const O = outline(hull2(l.map(q => [q.z, q.y]))); for (const q of l) { const r = O.near(q.z, q.y); q.s = r.s; q.d = Math.cos(q.a) * r.tz + Math.sin(q.a) * r.ty < 0 ? -1 : 1; } l.sort((a, b) => a.s - b.s); l.forEach((q, i) => { q.i = i; });
    const N = l.length; B.N = N; const nx = M.get(l[0].nx); B.flow = nx ? (nx.i === N - 1 ? -1 : 1) : 0;
    B.loop = l.map((q, i) => { const p = l[(i + N - 1) % N]; return [(q.z + p.z) / 2, (q.y + p.y) / 2]; });
    for (const { geo } of P.geos) {
      const D = freshGeo(geo), g = D ? D.g : geo, A = g.attributes, n = A.position.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), aC = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { const q = M.get(key(A._lc0, i)), tz = Math.cos(q.a) * q.d, ty = Math.sin(q.a) * q.d, z = A.position.getZ(i) - q.z, y = A.position.getY(i) - q.y, nz = A.normal.getZ(i), ny = A.normal.getY(i), d = -z * ty + y * tz;
        pos.set([(A.position.getX(i) - xc) * S, d * S, (z * tz + y * ty) * S], i * 3); nor.set([A.normal.getX(i), -nz * ty + ny * tz, nz * tz + ny * ty], i * 3); aC[i * 2] = q.i + 0.5; B.out = Math.max(B.out, -d * S); B.inn = Math.max(B.inn, d * S); }
      const q = geoOf(g, pos, nor, aC, A); if (D) q.setDrawRange(...D.r[0]); parts.push(q);
    }
    B.inn = Math.min(B.inn, B.out * 1.6);
  } else {
    const O = outline(hull2(pts)); let T = 0.08; for (const w of tank.wheels) if (w.side === side && w.road) { T = Math.max(0.03, Math.min(0.16, w.rest.y + w.seat - w.spinR - yBot)); break; }
    const c = T / 2, N = B.N = Math.max(40, Math.round(O.L * S / 0.16)); B.out = B.inn = c * S; B.loop = Array.from({ length: N }, (_, i) => O.at(i / N * O.L, c));
    for (const { geo } of P.geos) {
      const g = geo.index ? geo.toNonIndexed() : geo, A = g.attributes, n = A.position.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), aC = new Float32Array(n * 2), s = new Float32Array(n);
      for (let i = 0; i < n; i++) { const z = A.position.getZ(i), y = A.position.getY(i), q = O.near(z, y); s[i] = q.s / O.L * N; pos.set([(A.position.getX(i) - xc) * S, (q.d - c) * S, 0], i * 3); const nz = A.normal.getZ(i), ny = A.normal.getY(i); nor.set([A.normal.getX(i), -nz * q.ty + ny * q.tz, nz * q.tz + ny * q.ty], i * 3); }
      for (let t = 0; t + 2 < n; t += 3) { for (let k = 1; k < 3; k++) { const d = s[t + k] - s[t]; if (d > N / 2) s[t + k] -= N; else if (d < -N / 2) s[t + k] += N; } const m = (s[t] + s[t + 1] + s[t + 2]) / 3; for (let k = 0; k < 3; k++) { aC[(t + k) * 2] = m; aC[(t + k) * 2 + 1] = s[t + k] - m; } }
      parts.push(geoOf(g, pos, nor, aC, A));
    }
  }
  // how far the belt's middle line keeps from the centre of every wheel and return roller it lies on
  const N = B.N, Lp = B.loop, dist = (z, y) => { let b = 1e9; for (let i = 0; i < N; i++) { const p = Lp[i], q = Lp[(i + 1) % N], ez = q[0] - p[0], ey = q[1] - p[1], t = Math.max(0, Math.min(1, ((z - p[0]) * ez + (y - p[1]) * ey) / (ez * ez + ey * ey || 1e-9))); b = Math.min(b, Math.hypot(z - p[0] - ez * t, y - p[1] - ey * t)); } return b; };
  B.wheels = []; for (const w of tank.wheels) if (w.side === side) { const d = dist(w.rest.z, w.rest.y + w.seat); if (d < w.spinR + 0.2) B.wheels.push({ i: w.s, R: d * S, k: isSprocket(tank.M, w.s) ? 1 : 0 }); }
  B.yTop = Math.max(...Lp.map(p => p[1])) * S; B.yMid = (Math.min(...Lp.map(p => p[1])) + Math.max(...Lp.map(p => p[1]))) / 2;
  B.roll = []; for (const r of tank.M.rollers || []) { const z = Array.isArray(r) ? r[0] : r; let y = Array.isArray(r) ? r[1] - 0.09 : -1e9; if (y < -1e8) { for (const p of Lp) if (Math.abs(p[0] - z) < 0.3) y = Math.max(y, p[1]); y -= 0.12; } const R = Math.min(0.24, dist(z, y)); B.roll.push([y * S, z * S, R * S]); }
  let len = 0; for (let i = 0; i < N; i++) len += Math.hypot(Lp[(i + 1) % N][0] - Lp[i][0], Lp[(i + 1) % N][1] - Lp[i][1]); B.h = len / N * S;
  B.parts = parts; return (C[side] = B);
}

const PARS = `uniform highp sampler2D uCh; uniform vec4 uCq; attribute vec2 aC;
vec3 chAt(float u, int r) { float w = clamp(u, 0.0, uCq.x); int i = int(min(floor(w), uCq.x - 1.0)); return mix(texelFetch(uCh, ivec2(i, r), 0).xyz, texelFetch(uCh, ivec2(i + 1, r), 0).xyz, w - float(i)); }
`; // uCq: links, the one after the break, size of a link
const FRAME = `float chU = mod(aC.x - uCq.y, uCq.x) + aC.y; vec3 chT = normalize(chAt(chU, 1)), chA = chAt(chU, 2); chA = normalize(chA - chT * dot(chA, chT)); vec3 chI = cross(chT, chA);
`;
const PLACE = `vec3 transformed = chAt(chU, 0) + chT * ((chU - clamp(chU, 0.0, uCq.x)) * uCq.z + position.z) + chA * position.x + chI * position.y;`;
function chainShader(m, U, steel, scale) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uCh = U.uCh; sh.uniforms.uCq = U.uCq; let v = sh.vertexShader.replace('#include <common>', '#include <common>\n' + PARS + (steel ? 'varying vec3 vSt;\n' : ''));
    if (v.includes('#include <beginnormal_vertex>') && steel !== undefined) v = v.replace('#include <beginnormal_vertex>', FRAME + 'vec3 objectNormal = chA * normal.x + chI * normal.y + chT * normal.z;').replace('#include <begin_vertex>', PLACE + (steel ? `\nvSt = vec3(position.x, -position.y, position.z) / ${scale.toFixed(3)};` : ''));
    else v = v.replace('#include <begin_vertex>', FRAME + PLACE);
    sh.vertexShader = v; if (steel) sh.fragmentShader = steel(sh.fragmentShader, true);
  };
}
// the meshes of a chain: materials as the track wears them now. steel(fragment, links): the worn steel look of link tracks
function chainMeshes(B, group, steel) {
  const mats = []; group.traverse(o => { if (o.isMesh) mats.push(o.material); });
  const n = B.N + 1, data = new Float32Array(n * 3 * 4), tex = new THREE.DataTexture(data, n, 3, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const U = { uCh: { value: tex }, uCq: { value: new THREE.Vector4(B.N, 0, B.h, 0) } }, obj = new THREE.Group(); obj.name = 'snappedTrack';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); chainShader(depth, U); depth.customProgramCacheKey = () => 'chainDepth';
  B.parts.forEach((g, i) => { const src = mats[Math.min(i, mats.length - 1)], m = src.clone(), lk = !!B.rig; m.side = THREE.DoubleSide; chainShader(m, U, lk ? steel : steel && null, B.S); const sc = B.S.toFixed(3); m.customProgramCacheKey = () => 'chain' + (lk ? 'L' + sc : '');
    const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.customDepthMaterial = depth; o.userData.extra = true; obj.add(o); });
  return { obj, U, data, tex, dispose() { tex.dispose(); depth.dispose(); obj.traverse(o => { if (o.isMesh) o.material.dispose(); }); } };
}
// the model is let go (main.js dropModels): so are its links
export function dropTrack(model) { const C = BIND.get(model); if (!C) return; for (const s in C) if (C[s] && C[s].parts) for (const g of C[s].parts) g.dispose(); BIND.delete(model); }
// one for the shader warm-up (warm.js): lying straight
export function chainSample(tank, side, steel) {
  const g = tank.tracks[side] && tank.tracks[side].g, B = g && bindTrack(tank, side); if (!B) return null; const c = chainMeshes(B, g, steel);
  for (let i = 0; i <= B.N; i++) { c.data.set([0, 0, i * B.h, 0], i * 4); c.data.set([0, 0, 1, 0], (B.N + 1 + i) * 4); c.data.set([1, 0, 0, 0], ((B.N + 1) * 2 + i) * 4); } c.obj.children.tex = c.tex; return c.obj.children;
}

const _m = new THREE.Matrix4(), _n = new THREE.Vector3(), _c = new THREE.Vector3();
// group: the track's Object3D as it hangs on the tank; breakZ: where along the hull (metres) it snapped.
// Returns { obj, update(dt) -> finished for good }
export function snapTrack(tank, side, group, breakZ, steel) {
  const B = bindTrack(tank, side); if (!B) return null;
  const { N, S, h, hw, loop } = B, n = N + 1, W = tank.game.world, body = tank.body, U0 = tank.tracks[side].U, C = chainMeshes(B, group, steel), D = C.data, sg = side === 'L' ? 1 : -1;
  const X = new Float64Array(n * 3), Q = new Float64Array(n * 3), V = new Float64Array(n * 3), A = new Float64Array(n * 3), T = new Float64Array(n * 3), gy = new Float64Array(n), low = new Float64Array(n), on = new Uint8Array(n), grd = new Uint8Array(n), lie = new Float64Array(n);
  // the cut: the lower run at the hit; on a tank that stands still the nearer end wheel, where nothing holds the ends
  const still = Math.abs(tank.v || 0) < 1.5; let cut = 0, best = 1e9; const zb = still ? (breakZ >= 0 ? 99 : -99) : breakZ / S, yb = still ? B.yMid + 0.12 : 0;
  loop.forEach((p, i) => { const d = Math.abs(p[0] - zb) + (still ? Math.abs(p[1] - yb) * 3 : p[1] > B.yMid ? 5 : 0); if (d < best) { best = d; cut = i; } });
  C.U.uCq.value.y = cut;
  // where every point of the running belt is right now: moved on by the belt, on its wheels' travel, with the slack of the top run
  const f = B.flow ? U0.uF.value * B.flow : 0, st = tank.M.stations, zA = st[0].z, K = U0.uTrD.value.length, dz = (st[st.length - 1].z - zA) / (K - 1), bf = tank.M.beltFade || [tank.M.trackTop + 0.1, tank.M.trackTop + 0.53], sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  body.updateWorldMatrix(true, false); const E = body.matrixWorld.elements, pose = () => { const e = body.matrixWorld.elements; return [e[12], e[13], e[14], e[0] / S, e[1] / S, e[2] / S, e[4] / S, e[5] / S, e[6] / S, e[8] / S, e[9] / S, e[10] / S]; };
  for (let i = 0; i < n; i++) {
    const u = ((cut + i + f) % N + N) % N, a = Math.floor(u), p = loop[a % N], q = loop[(a + 1) % N], z = p[0] + (q[0] - p[0]) * (u - a); let y = p[1] + (q[1] - p[1]) * (u - a), w = (z - zA) / dz, tr = 0, sag = 0;
    if (w >= 0 && w <= K - 1) { const j = Math.min(K - 2, Math.floor(w)), d = U0.uTrD.value; tr = d[j] + (d[j + 1] - d[j]) * (w - j); }
    const P = U0.uSagP.value, s = U0.uSag.value; w = (z - P.x) * P.y; if (P.w > 0.5 && w > 0 && w < s.length - 1) { const j = Math.floor(w); sag = (s[j] + (s[j + 1] - s[j]) * (w - j)) * sm(P.z - 0.05, P.z + 0.1, y); }
    y += tr * (1 - sm(bf[0], bf[1], y)) + sag; _n.set(B.xc, y, z).applyMatrix4(body.matrixWorld); X.set([_n.x, _n.y, _n.z], i * 3); A.set([E[0] / S, E[1] / S, E[2] / S], i * 3);
  }
  // it runs with the tank (nought on the ground, twice the speed on top); the two ends whip apart
  const v0 = side === 'L' ? tank.vL || 0 : tank.vR || 0, P0 = pose();
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, j = i * 3; let tx = X[b] - X[a], ty = X[b + 1] - X[a + 1], tz = X[b + 2] - X[a + 2]; const l = Math.hypot(tx, ty, tz) || 1, k = -v0 / l;
    V[j] = P0[9] * v0 + tx * k; V[j + 1] = P0[10] * v0 + ty * k; V[j + 2] = P0[11] * v0 + tz * k; const e = Math.min(i, n - 1 - i); if (e < 7) { const q = 1 - e / 7, o = i < n / 2 ? 1 : -1; V[j] += (tx / l * o * 2.2 + P0[3] * sg * 0.9) * q; V[j + 1] += 1.8 * q; V[j + 2] += (tz / l * o * 2.2 + P0[5] * sg * 0.9) * q; } }
  // with the throttle open the sprocket still turns, with nothing to pull: it hauls the loose belt off the wheels
  let spin = 0;
  const drive = dt => { const i = tank.input, th = !tank.puppet && tank.alive && tank.engineOn && i && !i.brake ? i.throttle || 0 : 0; spin += (Math.max(-1, Math.min(1, th)) * 4.5 - spin) * Math.min(1, dt * 2.5); if (Math.abs(spin) < 0.02) spin = 0; return spin; };
  let quiet = 0, drag = 0.35, last = P0, calm = 0, asleep = false, t = 0, noise = 0, frame = 0;
  const dirs = () => { for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, j = i * 3; const x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], l = Math.hypot(x, y, z) || 1; T[j] = x / l; T[j + 1] = y / l; T[j + 2] = z / l; } };
  // is the belt's outer side down (as under the wheels) or up (thrown over)? The clearance above the ground follows
  const clear = i => { const j = i * 3; return (T[j + 2] * A[j] - T[j] * A[j + 2]) > 0 ? B.out : B.inn; };
  const draw = () => {
    dirs(); let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < n; i++) { const j = i * 3; x0 = Math.min(x0, X[j]); x1 = Math.max(x1, X[j]); y0 = Math.min(y0, X[j + 1]); y1 = Math.max(y1, X[j + 1]); z0 = Math.min(z0, X[j + 2]); z1 = Math.max(z1, X[j + 2]); }
    const o = C.obj.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); C.obj.userData.cullR = Math.max(3, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 1);
    for (let i = 0; i < n; i++) { const j = i * 3, k = i * 4; D[k] = X[j] - o.x; D[k + 1] = X[j + 1] - o.y; D[k + 2] = X[j + 2] - o.z; for (let c = 0; c < 3; c++) { D[n * 4 + k + c] = T[j + c]; D[n * 8 + k + c] = A[j + c]; } }
    C.tex.needsUpdate = true;
  };
  draw();
  const wl = [];
  const step = (dt, H, vh, vr, vd) => { // H: hull [origin, right, up, forward]; vh: its speed; vr, vd: speed of this side's wheels and of its sprocket
    for (let i = 0; i < n * 3; i++) Q[i] = X[i];
    for (let i = 0; i < n; i++) { const j = i * 3; V[j + 1] -= G * dt; X[j] += V[j] * dt; X[j + 1] += V[j + 1] * dt; X[j + 2] += V[j + 2] * dt; on[i] = 0; grd[i] = 0; }
    for (let it = 0; it < 5; it++) {
      for (let q = 0; q < N; q++) { const i = it & 1 ? N - 1 - q : q, a = i * 3, b = a + 3, x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], l = Math.hypot(x, y, z) || 1e-6, k = (l - h) / l * 0.5; X[a] += x * k; X[a + 1] += y * k; X[a + 2] += z * k; X[b] -= x * k; X[b + 1] -= y * k; X[b + 2] -= z * k; }
      // sideways the pins let it curve only gently
      for (let i = 2; i < n - 2; i++) { const j = i * 3, a = j - 6, b = j + 6, c = (X[a] + X[b] - 2 * X[j]) * A[j] + (X[a + 1] + X[b + 1] - 2 * X[j + 1]) * A[j + 1] + (X[a + 2] + X[b + 2] - 2 * X[j + 2]) * A[j + 2], e = c > side2 ? c - side2 : c < -side2 ? c + side2 : 0;
        if (e) { const k = e * 0.16; for (let q = 0; q < 3; q++) { const w = A[j + q] * k; X[j + q] += w * 2; X[a + q] -= w; X[b + q] -= w; } } }
      // links do not fold flat on each other: no bend tighter than round a small wheel
      for (let g = 2; g < 5; g++) for (let i = 0, r2 = BEND[g] * h; i <= N - g; i++) { const a = i * 3, b = a + g * 3, x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], l = Math.hypot(x, y, z) || 1e-6; if (l < r2) { const k = (l - r2) / l * 0.4; X[a] += x * k; X[a + 1] += y * k; X[a + 2] += z * k; X[b] -= x * k; X[b + 1] -= y * k; X[b + 2] -= z * k; } }
      for (let i = 0; i < n; i++) {
        const j = i * 3; if (wl.length) { const dx = X[j] - H[0], dy = X[j + 1] - H[1], dz = X[j + 2] - H[2], la = dx * H[3] + dy * H[4] + dz * H[5] - B.xc * S;
          if (Math.abs(la) < hw) { let y = dx * H[6] + dy * H[7] + dz * H[8], z = dx * H[9] + dy * H[10] + dz * H[11]; const y0 = y, z0 = z;
            // (what is pressed into the ground under a road wheel stays there)
            for (let w = 0; w < wl.length; w++) { const q = wl[w], b = z - q[1]; if (b > q[2] || b < -q[2]) continue; const a = y - q[0], d2 = a * a + b * b; if (d2 < q[2] * q[2]) { on[i] = w + 1; const d = Math.sqrt(d2) || 1e-6; if (grd[i] && a < 0 && d > q[2] - 0.09) continue; const k = Math.min(0.05, q[2] - d) / d; y += a * k; z += b * k; } }
            
            if (y > B.yTop + 0.1 && z > zLo - 0.9 && z < zHi + 0.9) y = B.yTop + 0.1; // (under the fenders)
            const dl = on[i] ? -la * 0.06 : 0, ey = y - y0, ez = z - z0; if (ey || ez || dl) { X[j] += H[3] * dl + H[6] * ey + H[9] * ez; X[j + 1] += H[4] * dl + H[7] * ey + H[10] * ez; X[j + 2] += H[5] * dl + H[8] * ey + H[11] * ez; } } }
        const g = gy[i] + low[i]; if (X[j + 1] < g) { X[j + 1] = g; grd[i] = 1; }
      }
    }
    const id = 1 / dt, vMax = 5 + 2.2 * Math.max(Math.abs(vr), Math.abs(vd), Math.hypot(vh[0], vh[1], vh[2])); let hit = 0, at = 0;
    for (let q = 0; q < N * 2; q++) { const a = (q < N ? q : 2 * N - 1 - q) * 3, b = a + 3, x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], l = Math.hypot(x, y, z) || 1e-6, k = l > h ? (l - h) / l * 0.5 : 0; X[a] += x * k; X[a + 1] += y * k; X[a + 2] += z * k; X[b] -= x * k; X[b + 1] -= y * k; X[b + 2] -= z * k; } // steel does not stretch
    for (let i = 0; i < n; i++) {
      const j = i * 3, vy0 = V[j + 1]; let x = (X[j] - Q[j]) * id, y = (X[j + 1] - Q[j + 1]) * id, z = (X[j + 2] - Q[j + 2]) * id;
      if (on[i]) { // carried by the wheel: the sprocket's teeth hold it, the others only rub
        const q = wl[on[i] - 1], vs = q[3] ? vd : vr, dx = X[j] - H[0], dy = X[j + 1] - H[1], dz = X[j + 2] - H[2], a = (dx * H[6] + dy * H[7] + dz * H[8] - q[0]) / q[2], b = (dx * H[9] + dy * H[10] + dz * H[11] - q[1]) / q[2];
        const sy = -b * vs, sz = a * vs, ex = vh[0] + H[6] * sy + H[9] * sz - x, ey = vh[1] + H[7] * sy + H[10] * sz - y, ez = vh[2] + H[8] * sy + H[11] * sz - z, l = Math.hypot(ex, ey, ez), k = l > 1e-6 ? Math.min(1, (q[3] ? 90 : 26) * dt / l) : 0; x += ex * k; y += ey * k; z += ez * k;
      }
      if (grd[i]) { if (vy0 < -2.2 && lie[i] === 0) { hit++; at = i; } if (!lie[i]) lie[i] = t + 1e-3; const l = Math.hypot(x, z), k = l > 1e-6 ? Math.max(0, 1 - (on[i] ? 200 : 13) * dt / l) : 0; x *= k; z *= k; if (y > 0.4) y = 0.4; }
      const l = Math.hypot(x, y, z), k = (l > vMax ? vMax / l : 1) * (1 - drag * dt); if (y > 3.5) y = 3.5; V[j] = x * k; V[j + 1] = y * k; V[j + 2] = z * k;
    }
    if (hit && t > noise) { noise = t + 0.11 + Math.random() * 0.08; _c.set(X[at * 3], X[at * 3 + 1], X[at * 3 + 2]); const g = tank.game; if (g.audio && g.audio.clank) g.audio.clank(_c, Math.min(0.55, 0.18 + hit * 0.06)); if (g.fx && g.fx.dust && hit > 2) g.fx.dust(_c, [0.5, 0.46, 0.38], 2, 0.8, 0.9, 0.9); }
  };
  const side2 = 0.22 * h; // (over four links)
  const zs = loop.map(p => p[0] * S), zLo = Math.min(...zs), zHi = Math.max(...zs);
  return {
    obj: C.obj, length: N * h, X, A, n, // (X, A, n: for the tests)
    dispose() { C.dispose(); },
    update(dt) {
      if (dt <= 0) return false; const here = !!tank.root.parent, sp0 = drive(dt); if (tank.tracks[side]) tank.tracks[side].spin = here ? spin : 0;
      const H1 = pose(); let mv = 0; for (let c = 0; c < 12; c++) mv = Math.max(mv, Math.abs(H1[c] - last[c]) * (c < 3 ? 1 : 3));
      if (asleep) { if (here && mv < 0.004 && !sp0) return false; asleep = false; calm = 0; }
      t += dt; frame++; const vs = side === 'L' ? tank.vL || 0 : tank.vR || 0; if (mv > 3) last = H1; // (put somewhere else)
      quiet = mv < 0.004 && !spin ? quiet + dt : 0; drag = quiet > 1.5 ? Math.min(25, 0.35 + (quiet - 1.5) * 8) : 0.35; // (the tank has stopped: it swings itself out)
      wl.length = 0; if (here) { for (const w of B.wheels) { const q = tank.wheels.find(o => o.side === side && o.s === w.i); if (q && !q.gone) wl.push([q.pivot.position.y * S, q.pivot.position.z * S, w.R, w.k]); } for (const r of B.roll) wl.push([r[0], r[1], r[2], 0]); }
      dirs(); let top = 0;
      for (let i = 0; i < n; i++) { const j = i * 3, sp = Math.abs(V[j]) + Math.abs(V[j + 1]) + Math.abs(V[j + 2]); top = Math.max(top, sp); if (!frame || sp > 0.02 || frame < 3) gy[i] = W.groundAt(X[j], X[j + 2], X[j + 1] + 0.7);
        // what comes down on a part that already lies there rests on top of it
        let up = 0; if (sp > 0.05 && X[j + 1] < gy[i] + 0.6) for (let k = 0; k < n; k++) { if (Math.abs(k - i) < 5 || !lie[k] || (lie[i] && lie[k] >= lie[i])) continue; const a = X[j] - X[k * 3], b = X[j + 2] - X[k * 3 + 2]; if (a * a + b * b < h * h * 0.6) { up = B.out + B.inn; break; } }
        low[i] = clear(i) + 0.01 + (sp > 0.05 ? up : Math.max(0, low[i] - clear(i) - 0.01)); }
      const m = Math.max(2, Math.min(12, Math.ceil(dt * 180))), s = dt / m, H = new Array(12), vh = [0, 1, 2].map(c => (H1[c] - last[c]) / dt);
      for (let q = 1; q <= m; q++) { const k = q / m; for (let c = 0; c < 12; c++) H[c] = last[c] + (H1[c] - last[c]) * k; step(s, H, vh, vs, vs + spin); }
      last = H1;
      // the sideways axis: square to the wheels while on them, even along the chain, flat on the ground where it lies
      let held = 0; for (let i = 0; i < n; i++) { const j = i * 3; let x = A[j], y = A[j + 1], z = A[j + 2]; if (on[i]) { held++; x += (H1[3] - x) * 0.3; y += (H1[4] - y) * 0.3; z += (H1[5] - z) * 0.3; } const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3; x += ((A[a] + A[b]) / 2 - x) * 0.25; y += ((A[a + 1] + A[b + 1]) / 2 - y) * 0.25; z += ((A[a + 2] + A[b + 2]) / 2 - z) * 0.25;
        if (!on[i]) y *= X[j + 1] - gy[i] < 0.6 ? 0.6 : 0.88; // (heavy and wide: it comes down flat, not on its edge)
        if (grd[i] && W.T.normalAt) { W.T.normalAt(X[j], X[j + 2], _n); const d = (x * _n.x + y * _n.y + z * _n.z) * 0.8; x -= _n.x * d; y -= _n.y * d; z -= _n.z * d; } const d = (x * T[j] + y * T[j + 1] + z * T[j + 2]) * 0.5; x -= T[j] * d; y -= T[j + 1] * d; z -= T[j + 2] * d; const l = Math.hypot(x, y, z) || 1; A[j] = x / l; A[j + 1] = y / l; A[j + 2] = z / l; }
      draw(); calm = top < 0.12 && mv < 0.004 && !spin ? calm + dt : 0;
      if (calm > 0.5 || quiet > 5) { V.fill(0); if (!held) return true; asleep = true; } // (still on the wheels: it goes on when the tank moves)
      if (!held && t > 2 && top < 0.12) return true;
      return false;
    },
  };
}
