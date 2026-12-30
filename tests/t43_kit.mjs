// The buildings made in code (js/ruinkit.js): inside their size, ground plans that match their walls, all standing on the second map (the farm things stand on the third: t52_wild);
// a shell flies over a yard's low wall and stops at the house. Run: node tests/t43_kit.mjs
globalThis.__sfMap = 'kota';
const { setup } = await import('./harness.js'); const { world } = await setup(); const THREE = await import('three'), { KIT, Kit } = await import('../js/ruinkit.js'), { rayAABB } = await import('../js/world.js'), { FARMKIT } = await import('../js/farmkit.js');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
let tris = 0; for (const k in KIT) { const q = new Kit(1 + Object.keys(KIT).indexOf(k) * 977), { size: s, solid } = KIT[k], bb = new THREE.Box3(), bad = []; KIT[k].make(q); let n = 0;
  for (const m in q.l) for (const g of q.l[m]) { g.computeBoundingBox(); bb.union(g.boundingBox); n += g.attributes.position.count / 3; for (const a of ['position', 'normal', 'uv', 'color']) if (!g.attributes[a] || g.attributes[a].array.some(v => !Number.isFinite(v))) bad.push(m + ' ' + a); }
  const e = 0.25; if (bb.max.x > s.sx / 2 + e || bb.min.x < -s.sx / 2 - e || bb.max.z > s.sz / 2 + e || bb.min.z < -s.sz / 2 - e || bb.max.y > s.h + 0.1 || bb.min.y < (KIT[k].enter ? -1.5 : -0.6)) bad.push('size ' + [bb.min.x, bb.max.x, bb.min.z, bb.max.z, bb.min.y, bb.max.y].map(v => v.toFixed(1)));
  for (const [x0, z0, x1, z1, h] of solid) if (!(x0 < x1 && z0 < z1 && h > 0 && h <= s.h) || x0 < bb.min.x - 0.1 || x1 > bb.max.x + 0.1 || z0 < bb.min.z - 0.1 || z1 > bb.max.z + 0.1) bad.push('plan ' + [x0, z0, x1, z1, h]);
  const there = world.mb.list.filter(o => o.key === k).length; tris += n * there; ok(!bad.length && n < 12000 && (there > 0 || k in FARMKIT), `${k}: ${n} triangles, ${there} on the map ${bad}`); }
console.log('triangles of them all', tris);
const o = world.mb.list.find(o => o.key === 'k-depot'); o.boxes = KIT['k-depot'].solid.map(([x0, z0, x1, z1, h]) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, h }));
const at = (u, v, y) => new THREE.Vector3(o.x + u * o.c0 + v * o.s0, o.y + y, o.z - u * o.s0 + v * o.c0), dir = new THREE.Vector3(-o.s0, 0, -o.c0), t = (u, y) => world.mb.ray(o, at(u, 40, y), dir, 100, rayAABB).t;
ok(Math.abs(t(-18.5, 1) - 24) < 0.1 && Math.abs(t(-16, 5) - 31) < 0.1, `a low shell stops at the wall (${t(-18.5, 1).toFixed(1)} m), a higher one at the hall (${t(-16, 5).toFixed(1)} m)`);
process.exit();
