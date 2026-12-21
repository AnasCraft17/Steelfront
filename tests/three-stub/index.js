// Minimal Three.js stand-in for headless logic tests (math is exact; rendering is stubbed).
export const MathUtils = { degToRad: d => d * Math.PI / 180, radToDeg: r => r * 180 / Math.PI, clamp: (v, a, b) => Math.max(a, Math.min(b, v)), lerp: (a, b, t) => a + (b - a) * t };
export class Vector2 { constructor(x = 0, y = 0) { this.x = x; this.y = y; } set(x, y) { this.x = x; this.y = y; return this; } }
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } setScalar(s) { this.x = this.y = this.z = s; return this; }
  setY(y) { this.y = y; return this; } setComponent(i, v) { this[['x', 'y', 'z'][i]] = v; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); } copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; } sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  addVectors(a, b) { return this.set(a.x + b.x, a.y + b.y, a.z + b.z); } subVectors(a, b) { return this.set(a.x - b.x, a.y - b.y, a.z - b.z); }
  addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; } divideScalar(s) { return this.multiplyScalar(1 / s); }
  negate() { return this.multiplyScalar(-1); } dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  lengthSq() { return this.dot(this); } length() { return Math.sqrt(this.lengthSq()); }
  normalize() { return this.divideScalar(this.length() || 1); }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  cross(v) { const { x, y, z } = this; return this.set(y * v.z - z * v.y, z * v.x - x * v.z, x * v.y - y * v.x); }
  reflect(n) { return this.addScaledVector(n, -2 * this.dot(n)); }
  applyMatrix4(m) { const e = m.elements, { x, y, z } = this; const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]); return this.set((e[0] * x + e[4] * y + e[8] * z + e[12]) * w, (e[1] * x + e[5] * y + e[9] * z + e[13]) * w, (e[2] * x + e[6] * y + e[10] * z + e[14]) * w); }
  transformDirection(m) { const e = m.elements, { x, y, z } = this; return this.set(e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z).normalize(); }
  applyQuaternion(q) { const vx = this.x, vy = this.y, vz = this.z, qx = q.x, qy = q.y, qz = q.z, qw = q.w; const tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx); return this.set(vx + qw * tx + qy * tz - qz * ty, vy + qw * ty + qz * tx - qx * tz, vz + qw * tz + qx * ty - qy * tx); }
  setFromSphericalCoords(r, phi, theta) { const s = Math.sin(phi) * r; return this.set(s * Math.sin(theta), Math.cos(phi) * r, s * Math.cos(theta)); }
  project() { return this; } unproject() { return this; }
}
export class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } clone() { return new Quaternion(this.x, this.y, this.z, this.w); }
  copy(q) { return this.set(q.x, q.y, q.z, q.w); } normalize() { const l = Math.hypot(this.x, this.y, this.z, this.w) || 1; return this.set(this.x / l, this.y / l, this.z / l, this.w / l); }
  invert() { return this.set(-this.x, -this.y, -this.z, this.w); }
  setFromAxisAngle(a, ang) { const s = Math.sin(ang / 2); return this.set(a.x * s, a.y * s, a.z * s, Math.cos(ang / 2)); }
  multiplyQuaternions(a, b) { const qax = a.x, qay = a.y, qaz = a.z, qaw = a.w, qbx = b.x, qby = b.y, qbz = b.z, qbw = b.w; return this.set(qax * qbw + qaw * qbx + qay * qbz - qaz * qby, qay * qbw + qaw * qby + qaz * qbx - qax * qbz, qaz * qbw + qaw * qbz + qax * qby - qay * qbx, qaw * qbw - qax * qbx - qay * qby - qaz * qbz); }
  multiply(q) { return this.multiplyQuaternions(this, q); } premultiply(q) { return this.multiplyQuaternions(q, this); }
  setFromUnitVectors(a, b) { let r = a.dot(b) + 1; let x, y, z, w; if (r < 1e-6) { r = 0; if (Math.abs(a.x) > Math.abs(a.z)) { x = -a.y; y = a.x; z = 0; } else { x = 0; y = -a.z; z = a.y; } w = r; } else { x = a.y * b.z - a.z * b.y; y = a.z * b.x - a.x * b.z; z = a.x * b.y - a.y * b.x; w = r; } return this.set(x, y, z, w).normalize(); }
  setFromEuler(e) { const c1 = Math.cos(e._x / 2), c2 = Math.cos(e._y / 2), c3 = Math.cos(e._z / 2), s1 = Math.sin(e._x / 2), s2 = Math.sin(e._y / 2), s3 = Math.sin(e._z / 2);
    if (e._order === 'YXZ') return this.set(s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3);
    return this.set(s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3); }
}
class Euler { constructor(o) { this._o = o; this._x = 0; this._y = 0; this._z = 0; this._order = 'XYZ'; }
  get x() { return this._x; } set x(v) { this._x = v; this._u(); } get y() { return this._y; } set y(v) { this._y = v; this._u(); } get z() { return this._z; } set z(v) { this._z = v; this._u(); }
  set(x, y, z, o) { this._x = x; this._y = y; this._z = z; if (o) this._order = o; this._u(); return this; } _u() { this._o.quaternion.setFromEuler(this); } }
export class Matrix4 {
  constructor() { this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  clone() { const m = new Matrix4(); m.elements = this.elements.slice(); return m; } copy(m) { this.elements = m.elements.slice(); return this; }
  makeScale(x, y, z) { this.elements = [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]; return this; }
  compose(p, q, s) { const e = this.elements, x = q.x, y = q.y, z = q.z, w = q.w, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2, sx = s.x, sy = s.y, sz = s.z;
    e[0] = (1 - (yy + zz)) * sx; e[1] = (xy + wz) * sx; e[2] = (xz - wy) * sx; e[3] = 0; e[4] = (xy - wz) * sy; e[5] = (1 - (xx + zz)) * sy; e[6] = (yz + wx) * sy; e[7] = 0; e[8] = (xz + wy) * sz; e[9] = (yz - wx) * sz; e[10] = (1 - (xx + yy)) * sz; e[11] = 0; e[12] = p.x; e[13] = p.y; e[14] = p.z; e[15] = 1; return this; }
  multiplyMatrices(a, b) { const ae = a.elements, be = b.elements, te = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += ae[k * 4 + i] * be[j * 4 + k]; te[j * 4 + i] = s; } this.elements = te; return this; }
  invert() { const m = this.elements, inv = new Array(16);
    inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
    inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
    inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
    inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
    inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
    inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
    inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
    inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
    inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
    inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
    inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
    inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
    inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
    inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
    inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
    inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];
    const det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12]; this.elements = inv.map(v => v / det); return this; }
  decompose(p, q, s) { const e = this.elements; const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]); p.set(e[12], e[13], e[14]); s.set(sx, sy, sz);
    const m11 = e[0] / sx, m12 = e[4] / sy, m13 = e[8] / sz, m21 = e[1] / sx, m22 = e[5] / sy, m23 = e[9] / sz, m31 = e[2] / sx, m32 = e[6] / sy, m33 = e[10] / sz, tr = m11 + m22 + m33;
    if (tr > 0) { const S = 0.5 / Math.sqrt(tr + 1); q.set((m32 - m23) * S, (m13 - m31) * S, (m21 - m12) * S, 0.25 / S); } else if (m11 > m22 && m11 > m33) { const S = 2 * Math.sqrt(1 + m11 - m22 - m33); q.set(0.25 * S, (m12 + m21) / S, (m13 + m31) / S, (m32 - m23) / S); } else if (m22 > m33) { const S = 2 * Math.sqrt(1 + m22 - m11 - m33); q.set((m12 + m21) / S, 0.25 * S, (m23 + m32) / S, (m13 - m31) / S); } else { const S = 2 * Math.sqrt(1 + m33 - m11 - m22); q.set((m13 + m31) / S, (m23 + m32) / S, 0.25 * S, (m21 - m12) / S); } return this; }
}
export class Color { constructor(r = 1, g, b) { if (g === undefined) this.setHex(typeof r === 'number' ? r : 0xffffff); else { this.r = r; this.g = g; this.b = b; } }
  setHex(h) { this.r = (h >> 16 & 255) / 255; this.g = (h >> 8 & 255) / 255; this.b = (h & 255) / 255; return this; } setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; return this; }
  setHSL() { return this; } clone() { return new Color(this.r, this.g, this.b); } copy(c) { return this.setRGB(c.r, c.g, c.b); } multiplyScalar(s) { this.r *= s; this.g *= s; this.b *= s; return this; } lerp() { return this; } }
export class Object3D {
  constructor() { this.position = new Vector3(); this.quaternion = new Quaternion(); this.rotation = new Euler(this); this.scale = new Vector3(1, 1, 1); this.children = []; this.parent = null; this.matrixWorld = new Matrix4(); this.matrix = new Matrix4(); this.visible = true; this.userData = {}; }
  add(...o) { for (const c of o) { if (c.parent) c.parent.remove(c); c.parent = this; this.children.push(c); } return this; }
  remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } return this; } clear() { for (const c of [...this.children]) this.remove(c); return this; }
  traverse(f) { f(this); for (const c of this.children) c.traverse(f); }
  updateMatrixWorld() { this.matrix.compose(this.position, this.quaternion, this.scale); this.matrixWorld = this.parent ? new Matrix4().multiplyMatrices(this.parent.matrixWorld, this.matrix) : this.matrix.clone(); for (const c of this.children) c.updateMatrixWorld(); }
  _upd() { let r = this; const chain = []; while (r) { chain.unshift(r); r = r.parent; } chain[0].updateMatrixWorld(); }
  localToWorld(v) { this._upd(); return v.applyMatrix4(this.matrixWorld); } worldToLocal(v) { this._upd(); return v.applyMatrix4(this.matrixWorld.clone().invert()); }
  getWorldPosition(v) { this._upd(); const e = this.matrixWorld.elements; return v.set(e[12], e[13], e[14]); }
  getWorldQuaternion(q) { this._upd(); this.matrixWorld.decompose(new Vector3(), q, new Vector3()); return q; }
  getWorldScale(s) { this._upd(); this.matrixWorld.decompose(new Vector3(), new Quaternion(), s); return s; }
  lookAt() {}
}
export class Group extends Object3D {} export class Scene extends Object3D {}
export class Mesh extends Object3D { constructor(g, m) { super(); this.geometry = g; this.material = m; this.isMesh = true; } }
export class Points extends Mesh {} export class LineSegments extends Mesh {}
export class InstancedMesh extends Mesh { constructor(g, m, n) { super(g, m); this.count = n; this.instanceMatrix = { needsUpdate: false }; this.instanceColor = null; } setMatrixAt() {} setColorAt() { this.instanceColor = this.instanceColor || { needsUpdate: false }; } computeBoundingSphere() {} }
export class BufferAttribute { constructor(a, s, n) { this.array = a; this.itemSize = s; this.normalized = !!n; this.count = a.length / s; } setUsage() { return this; } setXYZ(i, x, y, z) { const k = i * this.itemSize; this.array[k] = x; this.array[k + 1] = y; this.array[k + 2] = z; return this; } setX(i, v) { this.array[i * this.itemSize] = v; return this; } setY(i, v) { this.array[i * this.itemSize + 1] = v; return this; } setZ(i, v) { this.array[i * this.itemSize + 2] = v; return this; } setXY(i, x, y) { const k = i * this.itemSize; this.array[k] = x; this.array[k + 1] = y; return this; } setXYZW(i, x, y, z, w) { const k = i * this.itemSize; this.array[k] = x; this.array[k + 1] = y; this.array[k + 2] = z; this.array[k + 3] = w; return this; }
  getX(i) { return this.array[i * this.itemSize]; } getY(i) { return this.array[i * this.itemSize + 1]; } getZ(i) { return this.array[i * this.itemSize + 2]; } getW(i) { return this.array[i * this.itemSize + 3]; } }
export class Box3 { constructor() { this.min = new Vector3(1e9, 1e9, 1e9); this.max = new Vector3(-1e9, -1e9, -1e9); } union(b) { for (const k of 'xyz') { this.min[k] = Math.min(this.min[k], b.min[k]); this.max[k] = Math.max(this.max[k], b.max[k]); } return this; } getCenter(v) { return v.set((this.min.x + this.max.x) / 2, (this.min.y + this.max.y) / 2, (this.min.z + this.max.z) / 2); } }
export class BufferGeometry { constructor() { this.attributes = {}; this.index = null; } setAttribute(n, a) { this.attributes[n] = a; return this; } setIndex(i) { this.index = i; } setDrawRange() {} computeVertexNormals() {} rotateX() { return this; } rotateZ() { return this; } translate() { return this; }
  computeBoundingBox() { const p = this.attributes.position; const b = new Box3(); for (let i = 0; i < p.count; i++) for (const [k, f] of [['x', 'getX'], ['y', 'getY'], ['z', 'getZ']]) { const v = p[f](i); b.min[k] = Math.min(b.min[k], v); b.max[k] = Math.max(b.max[k], v); } this.boundingBox = b; }
  toNonIndexed() { if (!this.index) return this; const g = new BufferGeometry(); const idx = this.index.array; for (const [n, a] of Object.entries(this.attributes)) { const s = a.itemSize, out = new Float32Array(idx.length * s); for (let i = 0; i < idx.length; i++) for (let c = 0; c < s; c++) out[i * s + c] = a.array[idx[i] * s + c] * (a.normalized ? 1 / 65535 : 1); g.setAttribute(n, new BufferAttribute(out, s)); } return g; } }
const geo = () => class extends BufferGeometry { constructor() { super(); this.attributes.position = new BufferAttribute(new Float32Array(9), 3); this.attributes.normal = new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3); this.attributes.uv = new BufferAttribute(new Float32Array(6), 2); } };
export const BoxGeometry = geo(), CylinderGeometry = geo(), ConeGeometry = geo(), IcosahedronGeometry = geo(), CircleGeometry = geo(), PlaneGeometry = geo(), RingGeometry = geo(), EdgesGeometry = geo();
class Mat { constructor(o = {}) { Object.assign(this, o); this.color = new Color(o.color ?? 0xffffff); this.uniforms = o.uniforms; } clone() { const m = new this.constructor(); Object.assign(m, this); m.color = this.color.clone(); return m; } dispose() {} }
export class MeshStandardMaterial extends Mat {} export class MeshBasicMaterial extends Mat {} export class ShaderMaterial extends Mat {} export class LineBasicMaterial extends Mat {}
export class PointLight extends Object3D { constructor() { super(); this.color = new Color(); this.intensity = 0; } }
export class CanvasTexture { constructor() { this.offset = { x: 0, y: 0 }; } clone() { return new CanvasTexture(); } }
export const RepeatWrapping = 1, SRGBColorSpace = 'srgb', AdditiveBlending = 2, NormalBlending = 1, DynamicDrawUsage = 1;
export class PerspectiveCamera extends Object3D { constructor(fov, aspect, near, far) { super(); this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; } updateProjectionMatrix() {} lookAt() {} getWorldDirection(v) { return v.set(0, 0, -1); } }
export class DirectionalLight extends Object3D { constructor() { super(); this.color = new Color(); this.intensity = 1; this.target = new Object3D(); this.shadow = { mapSize: { set() {} }, camera: { updateProjectionMatrix() {} }, map: null }; } }
export class HemisphereLight extends DirectionalLight {}
export class FogExp2 { constructor(c, d) { this.color = new Color(c); this.density = d; } }
export class WebGLRenderer { constructor(o) { this.domElement = o.canvas; this.shadowMap = {}; } setPixelRatio() {} setSize() {} render() { WebGLRenderer.frames = (WebGLRenderer.frames || 0) + 1; } setAnimationLoop(f) { this.loop = f; } }
export class PMREMGenerator { fromScene() { return { texture: {}, dispose() {} }; } }
export const UniformsUtils = { clone: u => JSON.parse(JSON.stringify(u, (k, v) => v)) };
export const ACESFilmicToneMapping = 4, PCFSoftShadowMap = 2;
// --- additions for gfx.js / new world rendering (logic tests only) ---
Quaternion.prototype.identity = function () { return this.set(0, 0, 0, 1); };
export const DodecahedronGeometry = geo();
export class InstancedBufferGeometry extends BufferGeometry {}
export class InstancedBufferAttribute extends BufferAttribute {}
export class MeshLambertMaterial extends Mat {}
export class DataTexture { constructor(d, w, h) { this.image = { data: d, width: w, height: h }; this.offset = { x: 0, y: 0, set() {} }; this.repeat = { set() {} }; } }
export class WebGLRenderTarget { constructor() { this.texture = {}; } setSize() {} dispose() {} }
export const DataUtils = { toHalfFloat: v => v, fromHalfFloat: v => v };
export const DoubleSide = 2, ClampToEdgeWrapping = 1001, HalfFloatType = 1016, FloatType = 1015, LinearFilter = 1006, LinearMipmapLinearFilter = 1008, RGBAFormat = 1023, UnsignedByteType = 1009;
BufferGeometry.prototype.addGroup = function () {}; BufferGeometry.prototype.clearGroups = function () {}; BufferGeometry.prototype.scale = function () { return this; }; BufferGeometry.prototype.rotateY = BufferGeometry.prototype.rotateY || function () { return this; }; BufferGeometry.prototype.dispose = function () {};
BufferGeometry.prototype.translate = BufferGeometry.prototype.translate || function () { return this; };
