// A snapped track: the belt loop opens at the break and unrolls into a straight strip lying on the ground.
// The lower run behind the break stays where it is; the rest (sprocket wrap, top run, idler wrap and the
// lower run in front of the break) is paid out behind the tank, upside down like a thrown track.
import * as THREE from 'three';

// convex hull (Andrew's monotone chain), counter-clockwise, of points [z, y]
function hull2(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop(); return lo.concat(up);
}

// group: the track's Object3D (still inside the tank). root: the tank root (unscaled, y up, z forward).
// breakZ: where along the hull (root frame, metres) the track snapped. Returns { obj, update(dt) -> done }.
export function unrollTrack(group, root, world, breakZ, opts = {}) {
  root.updateMatrixWorld(true); group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const src = [];
  group.traverse(o => { if (o.isMesh && o.geometry.attributes.position) src.push(o); });
  if (!src.length) return null;
  // all vertices in the root frame
  const geos = src.map(m => {
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    if (!g.attributes.normal) g.computeVertexNormals();
    return { m, g };
  });
  const pts = [];
  for (const { g } of geos) { const p = g.attributes.position; for (let i = 0; i < p.count; i += 2) pts.push([p.getZ(i), p.getY(i)]); }
  const H = hull2(pts), nH = H.length;
  const cum = [0]; for (let i = 0; i < nH; i++) { const a = H[i], b = H[(i + 1) % nH]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cum[nH];
  let yBot = Infinity; for (const p of H) yBot = Math.min(yBot, p[1]);
  // nearest point on the hull outline: arc position s, tangent, inward depth d
  const near = (z, y) => {
    let best = Infinity, s = 0, tz = 1, ty = 0;
    for (let i = 0; i < nH; i++) {
      const a = H[i], b = H[(i + 1) % nH], ez = b[0] - a[0], ey = b[1] - a[1], l2 = ez * ez + ey * ey || 1e-9;
      const t = Math.max(0, Math.min(1, ((z - a[0]) * ez + (y - a[1]) * ey) / l2));
      const qz = a[0] + ez * t, qy = a[1] + ey * t, d2 = (z - qz) ** 2 + (y - qy) ** 2;
      if (d2 < best) { best = d2; const l = Math.sqrt(l2); s = cum[i] + t * l; tz = ez / l; ty = ey / l; }
    }
    // every vertex lies inside the (convex) outline, so the distance to it is the depth inward
    return { s, tz, ty, d: Math.sqrt(best) };
  };
  let zMin = Infinity, zMax = -Infinity; for (const p of H) { zMin = Math.min(zMin, p[0]); zMax = Math.max(zMax, p[0]); }
  breakZ = Math.max(zMin + 0.6, Math.min(zMax - 0.6, breakZ));
  const sB = near(breakZ, yBot).s;
  const m4 = root.matrixWorld, tmp = new THREE.Vector3();
  const out = new THREE.Group(); out.name = 'snappedTrack';
  const anim = [];
  const centre = new THREE.Vector3(), lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (const { m, g } of geos) {
    const P = g.attributes.position, N = g.attributes.normal, n = P.count;
    const A0 = new Float32Array(n * 3), A1 = new Float32Array(n * 3), N0 = new Float32Array(n * 3), N1 = new Float32Array(n * 3), U = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const q = near(z, y);
      const u = ((sB - q.s) % L + L) % L; // distance paid out behind the break
      const yU = yBot + q.d, zU = breakZ - u;
      // rotate the normal so the local tangent maps to +z and the inward normal to +y
      const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      const nzU = nz * q.tz + ny * q.ty, nyU = -nz * q.ty + ny * q.tz;
      tmp.set(x, y, z).applyMatrix4(m4); A0[i * 3] = tmp.x; A0[i * 3 + 1] = tmp.y; A0[i * 3 + 2] = tmp.z;
      tmp.set(x, yU, zU).applyMatrix4(m4);
      tmp.y = world.groundAt(tmp.x, tmp.z, tmp.y + 2) + (yU - yBot) + 0.015;
      A1[i * 3] = tmp.x; A1[i * 3 + 1] = tmp.y; A1[i * 3 + 2] = tmp.z;
      lo.min(tmp); hi.max(tmp);
      tmp.set(nx, ny, nz).transformDirection(m4); N0[i * 3] = tmp.x; N0[i * 3 + 1] = tmp.y; N0[i * 3 + 2] = tmp.z;
      tmp.set(nx, nyU, nzU).transformDirection(m4); N1[i * 3] = tmp.x; N1[i * 3 + 1] = tmp.y; N1[i * 3 + 2] = tmp.z;
      U[i] = u;
    }
    // triangles across the cut would stretch over the whole strip: collapse them
    for (let t = 0; t < n; t += 3) {
      const a = U[t], b = U[t + 1], c = U[t + 2];
      if (Math.max(a, b, c) - Math.min(a, b, c) > L * 0.5) for (let k = 0; k < 3; k++) { for (const A of [A0, A1]) { A[(t + k) * 3] = A[t * 3]; A[(t + k) * 3 + 1] = A[t * 3 + 1]; A[(t + k) * 3 + 2] = A[t * 3 + 2]; } }
    }
    anim.push({ g, A0, A1, N0, N1, U, n });
    const mat = m.material.clone(); // the clone drops the belt-bending shader
    mat.side = THREE.DoubleSide; if (mat.vertexColors) { mat.color.multiplyScalar(3); mat.roughness = 0.6; mat.metalness = 0.4; } // (bare steel, as the belt shader shows it)
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    out.add(mesh);
  }
  centre.addVectors(lo, hi).multiplyScalar(0.5);
  out.position.copy(centre);
  out.userData.cullR = Math.max(3, lo.distanceTo(hi) * 0.5 + 1);
  for (const a of anim) for (const A of [a.A0, a.A1]) for (let i = 0; i < a.n; i++) { A[i * 3] -= centre.x; A[i * 3 + 1] -= centre.y; A[i * 3 + 2] -= centre.z; }
  // animation: the strip pays out from the break, the far end last
  const DUR = opts.instant ? 0 : 0.55, SPREAD = opts.instant ? 0 : 1.1;
  let t = 0;
  const pose = () => {
    let done = true;
    for (const a of anim) {
      const P = a.g.attributes.position.array, N = a.g.attributes.normal.array;
      for (let i = 0; i < a.n; i++) {
        let k = DUR ? (t - (a.U[i] / L) * SPREAD) / DUR : 1; if (k < 1) done = false; k = Math.max(0, Math.min(1, k));
        const e = k * k * (3 - 2 * k), j = i * 3;
        const dx = a.A1[j] - a.A0[j], dy = a.A1[j + 1] - a.A0[j + 1], dz = a.A1[j + 2] - a.A0[j + 2];
        const lift = Math.sin(Math.PI * e) * Math.min(0.6, Math.sqrt(dx * dx + dz * dz) * 0.12);
        P[j] = a.A0[j] + dx * e; P[j + 1] = a.A0[j + 1] + dy * e + lift; P[j + 2] = a.A0[j + 2] + dz * e;
        for (let c = 0; c < 3; c++) N[j + c] = a.N0[j + c] + (a.N1[j + c] - a.N0[j + c]) * e;
      }
      a.g.attributes.position.needsUpdate = true; a.g.attributes.normal.needsUpdate = true;
    }
    return done;
  };
  pose();
  return {
    obj: out, length: L,
    update(dt) {
      t += dt; const done = pose();
      if (done) for (const a of anim) { a.g.computeBoundingSphere(); a.g.computeBoundingBox(); }
      for (const mm of out.children) mm.frustumCulled = done;
      return done;
    },
  };
}
