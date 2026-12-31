// The lighter drawing for weak phones: detail levels, the governor, parked wrecks drawn together, cheap light. Run: node tests/t62_light.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log(' ok', m); };
const { game, world } = await setup(), THREE = await import('three'), L = await import('../js/lod.js'), T = await import('../js/lite.js'), { S } = await import('../js/config.js'), F = await import('../js/fleet.js');
// ---- levels: ever fewer triangles, the first one untouched, small loose pieces go, large ones stay
const body = new THREE.SphereGeometry(1, 48, 32).toNonIndexed(), P = [...body.attributes.position.array], N = [...body.attributes.normal.array];
const bolt = new THREE.BoxGeometry(0.03, 0.03, 0.03).toNonIndexed().translate(3, 0, 0); P.push(...bolt.attributes.position.array); N.push(...bolt.attributes.normal.array);
const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
const D = L.drawGeo(g), n = D.r.map(q => q[1] / 3); console.log(' levels', n.join(' / ')); ok(D.r.length === L.CELLS.length && n[0] === P.length / 9, 'finest level is the model itself'); ok(n.every((v, i) => !i || v <= n[i - 1]) && n[4] < n[0] * 0.35 && n[4] > 40, 'each level lighter');
const boltAt = l => { const [s, c] = D.r[l], I = D.g.index.array, p = D.g.attributes.position; for (let i = s; i < s + c; i++) if (p.getX(I[i]) > 2) return true; return false; }; ok(boltAt(0) && !boltAt(2) && !boltAt(4), 'a bolt goes once it is smaller than the detail left out');
{ let far = 0; const p = D.g.attributes.position, I = D.g.index.array, [s, c] = D.r[4]; for (let i = s; i < s + c; i++) far = Math.max(far, Math.abs(Math.hypot(p.getX(I[i]), p.getY(I[i]), p.getZ(I[i])) - 1)); ok(far < 1e-3, 'the outline stays where it was'); }
ok([5, 40, 90, 250, 900].map(d => L.levelAt(500, d)).every((v, i, a) => !i || v >= a[i - 1]), 'further off, coarser'); ok(L.levelAt(500, 1) === 0, 'close by: everything');
// ---- governor: only gives way when the phone is too slow, and takes it back
const was = { ...S.gfx }; S.gfx.post = 2; S.gfx.fps = 60; const G = new T.Governor(); ok(G.k === 1, 'high settings: finest details'); for (let i = 0; i < 600; i++) G.tick(1 / 60, true); ok(G.k === 1, 'fast enough: nothing changes');
for (let i = 0; i < 300; i++) G.tick(1 / 25, true); const lo = G.k; ok(lo > 1.4 && lo <= 2.4, 'too slow: gives way ' + lo.toFixed(2)); for (let i = 0; i < 12000; i++) G.tick(1 / 60, true); ok(G.k === 1, 'and back again'); S.gfx.post = 0; S.gfx.texture = 1; ok(G.k > 1.5, 'low settings start lighter'); Object.assign(S.gfx, was);
// ---- shaders: braces still match, and full quality comes back
{ const C = THREE.ShaderChunk, k = 'lights_physical_pars_fragment'; if (C[k]) { const n0 = s => s.split('{').length - s.split('}').length; const b0 = n0(C[k]); T.installLite(); const full = C[k]; T.setLite(true); ok(n0(C[k]) === b0 && C[k].length < full.length && /vec3 BRDF_GGX\(/.test(C[k]) && /LTC_Uv/.test(C[k]) && /RE_Direct_Physical/.test(C[k]), 'cheap light'); T.setLite(false); ok(C[k] === full, 'full light again'); } }
// ---- burnt-out cars standing about are drawn together, and one that is hit goes by itself
{ const geo = new THREE.BoxGeometry(1, 1, 1), cars = [], par = new THREE.Group(); for (let i = 0; i < 4; i++) { const q = new THREE.Group(); q.position.set(i * 5, 0, 0); q.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x3b2c22 }))); par.add(q); cars.push({ kind: 'car', alive: false, wreck: true, rust: true, g: q }); }
  const f = new F.Fleet(par, cars); f.update({ x: 0, z: 0 }); ok(f.cars.length === 4 && f.sets.length === 1 && f.sets[0].ims[0].count === 4, 'four wrecks in one draw'); cars[1].rust = false; cars[1].wreck = false; f.update({ x: 0, z: 0 }); ok(f.sets[0].ims[0].count === 3 && cars[1].g.children[0].visible, 'a moved one by itself'); }
console.log(process.exitCode ? 'FAILED' : 'ok light');
