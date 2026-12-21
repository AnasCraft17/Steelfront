import * as THREE from 'three';
import fs from 'fs';
export function loadGLB(path) {
  const d = fs.readFileSync(path); const l = d.readUInt32LE(12); const j = JSON.parse(d.subarray(20, 20 + l)); const bo = 20 + l + 8;
  const acc = i => { const a = j.accessors[i], bv = j.bufferViews[a.bufferView]; const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType]; const off = bo + (bv.byteOffset || 0) + (a.byteOffset || 0);
    const st = bv.byteStride, sz = T.BYTES_PER_ELEMENT; const out = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) { const p = off + (st ? i * st : i * n * sz) + c * sz; let v = T === Float32Array ? d.readFloatLE(p) : T === Uint16Array ? d.readUInt16LE(p) : T === Uint32Array ? d.readUInt32LE(p) : d.readUInt8(p); if (a.normalized) v /= T === Uint16Array ? 65535 : 255; out[i * n + c] = v; }
    return { arr: out, n, isIdx: a.componentType !== 5126 && !a.normalized }; };
  const scene = new THREE.Group(); const grp = new THREE.Group(); scene.add(grp);
  for (const p of j.meshes[0].primitives) {
    const g = new THREE.BufferGeometry();
    const nm = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', COLOR_0: 'color' };
    for (const [k, v] of Object.entries(p.attributes)) { const a = acc(v); g.setAttribute(nm[k], new THREE.BufferAttribute(a.arr, a.n)); }
    if (p.indices !== undefined) { const a = acc(p.indices); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(a.arr), 1)); }
    const M = j.materials[p.material]; const mat = new THREE.MeshStandardMaterial({ transparent: M.alphaMode === 'BLEND' });
    if (M.pbrMetallicRoughness.baseColorTexture) mat.map = new THREE.CanvasTexture();
    grp.add(new THREE.Mesh(g, mat));
  }
  return { scene };
}
