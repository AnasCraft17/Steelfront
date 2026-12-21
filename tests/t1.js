import { setup } from './harness.js';
const E = await setup();
const { terrain, world, model, game, logs } = E;
console.log('terrain ms', E.tTerr, 'world ms', E.tWorld);
console.log('blocks', world.blocks.length, 'buildings', world.buildings.length, 'trees', world.trees.length, 'fences', world.fences.length, 'cars', world.cars.length);
const counts = {}; for (const s of terrain.s) counts[s] = (counts[s] || 0) + 1; console.log('surfaces', counts);
let mn = 1e9, mx = -1e9; for (const h of terrain.h) { mn = Math.min(mn, h); mx = Math.max(mx, h); } console.log('height range', mn.toFixed(1), mx.toFixed(1));
console.log('parts', Object.keys(model.parts).map(k => k + ':' + model.parts[k].geos.reduce((s, g) => s + g.geo.attributes.position.count / 3, 0)).join(' '));
console.log('trackUV', model.trackUV);
// initial structural stability: no building should collapse when checked untouched
let fell = 0; for (const B of world.buildings) fell += world.checkSupport(B); console.log('collapsed on untouched check', fell);
