// The crew in the hall of the main menu (js/lobbycrew.js, js/lobbyammo.js): nobody walks into the vehicle, the pallet goes round, every round is loaded.
// Run: node tests/t106_lobbycrew.mjs
import fs from 'fs'; import { setup } from './harness.js';
const { game, THREE } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), C = await import('../js/crew.js'), L = await import('../js/lobbycrew.js'), { S: CFG } = await import('../js/config.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', m); };
if (!C.crewReady()) { // (the men's skeleton, out of the model file itself; their surface is not needed here)
  const b = fs.readFileSync(new URL('../assets/models/crew.glb', import.meta.url)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), x = (j.scenes[j.scene || 0].extras) || j.nodes.find(n => n.extras && n.extras.joints).extras; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)); C.setRig({ ...x, groups: null }, { near: g, far: g }); }
ok(C.crewReady(), 'the men are there');
const crew = new L.LobbyCrew(new THREE.Scene()), A = crew.ammo; let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const make = id => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { yaw: 0, team: 0, x: 0, z: 0 }); t.pos.set(0, 0, 0); t.y = 0; t.root.position.set(0, 0, 0); t.root.rotation.set(0, 0, 0); return t; };
CFG.preset = 'Very Low'; CFG.gfx.texture = 0; ok(L.crewCount() === 1, 'one man on the weakest phones'); CFG.preset = 'Low'; CFG.gfx.texture = 1; CFG.gfx.pixel = 0.75; ok(L.crewCount() === 2, 'two on Low'); CFG.preset = 'Medium'; CFG.gfx.pixel = 1;
for (const [id, n] of [['t54', 3], ['beregcp', 2], ['tekzu', 4], ['karl', 3]]) {
  CFG.gfx.texture = n === 4 ? 2 : 1; CFG.preset = n === 2 ? 'Low' : 'Medium'; const t = make(id), acts = new Set(), states = new Set(); let inside = 0, cart = 0, far = 0, loaded = 0, was = null, fast = 0, prev = [];
  for (let i = 0; i < 30 * 400; i++) { crew.update(t, 1 / 30, true); states.add(A.state); if (A.state === 'load' && was !== null && A.left < was) loaded++; was = A.state === 'load' ? A.left : null; const a = A.a; if (Math.abs(a.x) < crew.R.x + 0.4 && a.z > crew.R.z0 - 0.5 && a.z < crew.R.z1 + 0.5) cart++;
    crew.men.forEach((m, k) => { acts.add(m.act); if (crew.inside(m.at, 0.3)) inside++; if (Math.abs(m.at.x) > 13 || Math.abs(m.at.z) > 23 || !Number.isFinite(m.at.x + m.o.m.position.x)) far++; const p = prev[k]; if (p && Math.hypot(p.x - m.at.x, p.z - m.at.z) * 30 > 3) fast++; prev[k] = m.at.clone(); }); }
  ok(crew.men.length === n && !inside && !cart && !far && fast < 3, `${id}: ${n} men, nobody in the vehicle or out of the hall, no jumps (${inside} ${cart} ${far} ${fast})`); ok(['load', 'tow', 'fill', 'ride'].every(s => states.has(s)) && loaded >= 8, `${id}: the pallet goes round, ${loaded} rounds loaded`); if (n > 2) ok(acts.has('squat') && acts.has('touch'), `${id}: somebody checks the vehicle`);
}
crew.update(null, 0.03, false); ok(!crew.g.visible, 'not in the garage');
console.log(bad ? 'FAILED ' + bad : 'ok lobbycrew'); process.exit(bad ? 1 : 0);
