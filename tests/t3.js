import { setup } from './harness.js';
const E = await setup(); const { game, world } = E;
const B = world.mb.list.find(o => o.key.startsWith('house') && Math.abs(o.x) < 200 && Math.abs(o.z) < 200); // a model building (solid)
const bcx = B.x, bcz = B.z;
const t = game.spawn({ team: 0, x: bcx - 40, z: bcz, yaw: Math.PI / 2, player: true }); t.input.throttle = 1;
console.log('spawn', t.pos.x.toFixed(1), t.pos.z.toFixed(1), 'ground', t.y.toFixed(2));
for (let i = 0; i < 24; i++) { game.step(0.5); const c = world.tankContacts(t.pos, t.forward, 3.68, 1.79, t.y, t.y + 2.76, t.v, t.mass, []); console.log((i/2).toFixed(1), 'x', t.pos.x.toFixed(1), 'v', t.v.toFixed(2), 'gear', t.gear, 'contacts', c.map(c => c.kind + (c.obj.mat || '') + '@' + c.obj.x.toFixed(1) + ',' + (c.obj.y||0).toFixed(1)).join(' ')); }
