// The town houses made in code (js/houses.js): inside the footprint the town is planned with, sound meshes, a light enough
// triangle count, ground plans inside their walls, and a shell that passes over a porch but stops at the house. Run: node tests/t47_houses.mjs
import fs from 'fs';
const { setup } = await import('./harness.js'); const { world } = await setup(); const THREE = await import('three'), { HOUSES } = await import('../js/houses.js'), { BLD_TYPES } = await import('../js/modelbld.js'), { rayAABB } = await import('../js/world.js');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const L = world.mb.list;
if (!globalThis.Image) globalThis.Image = class { set src(v) {} };
globalThis.document = { ...globalThis.document, createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : /Gradient/.test(k) ? () => ({ addColorStop() {} }) : () => {}, set: () => true }) }), createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
for (const k in HOUSES) { const D = BLD_TYPES[k], P = HOUSES[k].make(), bb = new THREE.Box3(), bad = []; let n = 0;
  for (const { g, m } of P) { g.computeBoundingBox(); bb.union(g.boundingBox); n += g.attributes.position.count / 3; if (!m) bad.push('no material'); for (const a of ['position', 'normal', 'uv', 'color']) if (g.attributes[a].array.some(v => !Number.isFinite(v))) bad.push(a); }
  const e = 0.12; if (bb.max.x > D.sx / 2 + e || bb.min.x < -D.sx / 2 - e || bb.max.z > D.sz / 2 + e || bb.min.z < -D.sz / 2 - e || Math.abs(bb.max.y - D.h) > 0.1 || bb.min.y < -0.01) bad.push('size ' + [...bb.min.toArray(), ...bb.max.toArray()].map(v => v.toFixed(2)));
  for (const [x0, z0, x1, z1, h] of HOUSES[k].solid) if (!(x0 < x1 && z0 < z1 && h <= D.h) || x0 < bb.min.x || x1 > bb.max.x || z0 < bb.min.z || z1 > bb.max.z) bad.push('plan');
  const there = L.filter(o => o.key === k).length; ok(!bad.length && n < 6000 && P.length <= 5 && there > 0, `${k}: ${n} triangles, ${P.length} materials, ${there} on the map ${bad}`); }
const buf = fs.readFileSync(new URL('../assets/models/buildings.glb', import.meta.url)), names = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12))).nodes.map(n => n.name || ''); ok(!names.some(n => /^house-|Handle/.test(n)), 'the old half-timbered houses are out of the model file');
const o = L.find(o => o.key === 'house-d' && !o.turned); world.mb.T['house-d'] = { parts: [], solid: HOUSES['house-d'].solid }; world.mb.build(o);
const a = o.q * Math.PI / 2, d = new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)), t = y => world.mb.ray(o, new THREE.Vector3(o.x, o.y + y, o.z).addScaledVector(d, -30), d, 60, rayAABB).t;
ok(Math.abs(t(2) - 25.1) < 0.1 && Math.abs(t(5) - 26.3) < 0.1, `a low shell stops at the porch (${t(2).toFixed(1)} m), a higher one at the wall (${t(5).toFixed(1)} m)`);
