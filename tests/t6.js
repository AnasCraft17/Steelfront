import { setup } from './harness.js';
const E = await setup(); const { game, world, logs, THREE, AI } = E;
// AI vs stationary player at 700 m on the range corridor
const P = game.spawn({ team: 0, x: 300, z: 520, yaw: -Math.PI / 2, player: true, name: 'Player' });
const en = []; for (const [x, z] of [[-350, 515], [-380, 470], [-300, 560]]) { const t = game.spawn({ team: 1, x, z, yaw: Math.PI / 2, name: 'AI' }); const ai = new AI(game, t, { skill: 1 }); game.ais.push(ai); en.push(t); }
let shots = 0; game.onShot = () => shots++;
for (let s = 0; s < 120; s++) { game.step(1); if (s % 20 === 19) console.log(`t=${s + 1}s enemies at`, en.map(t => `${t.pos.x.toFixed(0)},${t.pos.z.toFixed(0)} v${t.v.toFixed(1)} los${t.ai ? '' : ''}`).join(' | '), 'player alive', P.alive, 'reports', logs.length); if (!P.alive) break; }
console.log(logs.slice(0, 12).join('\n'));
console.log('player modules', Object.values(P.modules).filter(m => m.hp < m.max).map(m => m.id + ':' + Math.round(m.hp)).join(' '));
// HE on building => progressive collapse
const B = world.buildings.find(b => b.kind === 'house' && b.blocks.length > 150 && b.blocks[0].x > 20);
const wall = B.blocks.filter(b => b.gj === 0 && b.alive);
const before = B.blocks.filter(b => b.alive).length;
for (let i = 0; i < 6; i++) { const b = wall[i * 3]; world.explode(new THREE.Vector3(b.x, b.y, b.z), 7, 480); }
console.log('building blocks', before, '->', B.blocks.filter(b => b.alive).length, 'debris active', world.deb.filter(d => d.on).length);
// bridge demolition
const BR = world.bridge; const piers = BR.blocks.filter(b => !b.deck && !b.rail && b.alive);
const deck0 = BR.blocks.filter(b => b.deck && b.alive).length;
for (const b of piers.filter((_, i) => i % 6 < 3).slice(0, 18)) world.explode(new THREE.Vector3(b.x, b.y, b.z), 3, 500);
console.log('bridge deck', deck0, '->', BR.blocks.filter(b => b.deck && b.alive).length);
