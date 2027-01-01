// The lighter battle: one longer step a picture for far vehicles drives like three short ones; a man's bones are only worked out when his pose changes, and stand where three.js would put them;
// parts drawn by their batch are skipped while the picture is prepared, yet found when a hit looks for them. Run: node tests/t98_light.mjs
import { setup } from './harness.js';
const { game, THREE } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), { WALK } = await import('../js/partbatch.js'), C = await import('../js/crew.js'), { Man, POSES } = C;
import { readFileSync } from 'fs';
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', m); };
const hill = (x, z) => 10 + Math.sin(z / 14) * 0.7 + Math.sin(x / 9) * 0.3; game.world.groundAt = hill; game.world.T.surfaceAt = () => 1; game.world.tankContacts = () => [];
const make = (id, x) => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { yaw: 0, team: 0, x, z: 0 }); t.y = hill(x, 0) + 0.3; game.scene.add(t.root); return t; };
for (const id of ['t34', 'm3ht', 'm1025']) {
  const a = make(id, 400), b = make(id, 400); b.oneStep = true; let off = 0, lean = 0;
  for (let i = 0; i < 500; i++) { for (const t of [a, b]) { t.input.throttle = 1; t.input.steer = i > 300 ? 0.5 : 0; t.input.brake = false; } for (let k = 0; k < 3; k++) a.update(1 / 60); b.update(0.05); if (i > 40) { off = Math.max(off, Math.abs(b.y - hill(b.pos.x, b.pos.z))); lean = Math.max(lean, Math.abs(b.pitch), Math.abs(b.roll)); } }
  ok(Math.abs(a.v - b.v) < 0.6, `${id}: ${(a.v * 3.6).toFixed(1)} / ${(b.v * 3.6).toFixed(1)} km/h after 25 s`); const way = a.pos.length(), d = a.pos.distanceTo(b.pos); ok(d < way * 0.06, `${d.toFixed(1)} m apart after ${way.toFixed(0)} m`);
  ok(off < 0.6 && lean < 0.5, `keeps on the ground (${off.toFixed(2)} m, leans ${lean.toFixed(2)})`);
}
{ // the bones
  const f = readFileSync(new URL('../assets/models/crew.glb', import.meta.url)), x = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()).scenes[0].extras, g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['skinIndex', 4], ['skinWeight', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), n)); g.setIndex([0, 1, 2]);
  C.setRig(x, { near: g, far: g });
  const m = new Man(false, new THREE.MeshBasicMaterial()), G = new THREE.Group(); G.position.set(5, 1, 3); G.rotation.y = 0.7; G.add(m.m); G.updateMatrixWorld(true); m.set(POSES.commander); m.sk.update(); const was = m.sk.boneMatrices.slice();
  ok(was.some(v => v && v !== 1), 'bones placed'); let n = 0; const p0 = m.place; m.place = function () { n++; p0.call(this); }; for (let i = 0; i < 5; i++) m.sk.update(); ok(n === 0, 'unchanged pose: nothing worked out again');
  // as three.js itself does it: bones in the world, then back into the man's frame
  const at = (bone, v) => { let o = bone; const M = new THREE.Matrix4(); while (o !== m.m) { o.updateMatrix(); M.premultiply(o.matrix); o = o.parent; } return v.applyMatrix4(M); };
  m.set(POSES.bino); m.sk.update(); ok(n === 1, 'new pose: once'); let e = 0; for (const k in m.B) { const q = at(m.B[k], new THREE.Vector3()), w = new THREE.Vector3().setFromMatrixPosition(m.B[k].matrixWorld); e = Math.max(e, q.distanceTo(w)); } ok(e < 1e-5, `joints where they belong (${e.toExponential(1)} m)`);
  const v = new THREE.Vector3().setFromMatrixPosition(m.B.head.matrixWorld).applyMatrix4(G.matrixWorld); ok(v.distanceTo(G.position) < 3, 'his head goes with the vehicle');
}
{ // parts drawn by their batch
  const t = make('t34', 500); t.sync(); t.makeBatch(t.model); ok(!!t.batch, 'batch'); const p = t.batch.parts.find(q => q.wh), h = p.holder, x = () => h.matrixWorld.elements[12]; t.root.updateMatrixWorld(true); const x0 = x(); t.pos.x += 7; t.sync();
  WALK.on = true; t.root.updateMatrixWorld(true); WALK.on = false; ok(Math.abs(x() - x0) < 1e-6, 'skipped for the picture'); t.root.updateMatrixWorld(true); ok(Math.abs(x() - x0 - 7) < 1e-3, 'found by a hit');
  t.batch.free(p); t.pos.x += 3; t.sync(); WALK.on = true; t.root.updateMatrixWorld(true); WALK.on = false; ok(Math.abs(x() - x0 - 10) < 1e-3, 'torn off: drawn and moved by itself again');
}
console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
