import * as THREE from 'three';
import fs from 'fs';
// --- DOM stubs ---
const ctxStub = new Proxy({}, { get: (t, k) => k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} , set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ctxStub, width: 0, height: 0 }) };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node', getGamepads: () => [] }, configurable: true });
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.__sfMap = globalThis.__sfMap || 'lembah'; // (the tests' places are on this map unless a test names another)
const { Terrain, riverX, WATER_Y, BRIDGE, FORD } = await import('../js/terrain.js');
const { World } = await import('../js/world.js');
const { FX } = await import('../js/fx.js');
const { Tank, prepareModel, AMMO, collideTanks } = await import('../js/tank.js');
const { Ballistics } = await import('../js/ballistics.js');
const { AI } = await import('../js/ai.js');

// --- GLB -> fake gltf ---
function loadGLB(path) {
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
const audio = new Proxy({ loops: new Map(), ready: false }, { get: (t, k) => k in t ? t[k] : () => {} });
const logs = [];
export async function setup() {
  let t0 = Date.now();
  const terrain = new Terrain(); const tTerr = Date.now() - t0;
  terrain.buildMesh(1, 1);
  const scene = new THREE.Scene();
  const fx = new FX(scene, 1);
  t0 = Date.now();
  const gfx = { debris: 150, pixel: 1 };
  const world = new World(scene, terrain, fx, audio, gfx); const tWorld = Date.now() - t0;
  const model = prepareModel(loadGLB('/mnt/user-data/uploads/7e1c04fc-21_Tank_M1_Abrams.glb'));
  const game = { scene, world, fx, audio, tanks: [], ais: [], stats: { shots: 0 }, dtLast: 1 / 60, msgs: [],
    msg(t) { this.msgs.push(t); }, hitReport(r) { logs.push(['REPORT', r.result, r.zone, Math.round(r.eff || 0), Math.round(r.pen || 0), Math.round(r.angle || 0), (r.modules || []).join('|')].join(' ')); },
    playerHit(r) { logs.push('PLAYERHIT ' + r.result + ' ' + r.zone + ' ' + (r.modules || []).join('|')); }, isOwnView: () => false,
    onTankDestroyed(t, r) { logs.push('DESTROYED ' + t.name + ' ' + r); } };
  game.ballistics = new Ballistics(game);
  game.spawn = (o) => { const t = new Tank(game, model, o); t.y = world.groundAt(o.x, o.z, 200); t.sync(); scene.add(t.root); game.tanks.push(t); return t; };
  game.step = (sec) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { for (const a of game.ais) a.update(1 / 60); for (const t of game.tanks) t.update(1 / 60); collideTanks(game.tanks, audio); game.ballistics.update(1 / 60); world.update(1 / 60); fx.update(1 / 60, new THREE.Vector3()); } };
  return { terrain, world, model, game, tTerr, tWorld, logs, riverX, WATER_Y, BRIDGE, FORD, AMMO, AI, THREE };
}
