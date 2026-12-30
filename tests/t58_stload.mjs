// The Sturmtiger's loading by crane (js/stload.js): the rocket goes from the ground through the hatch in the roof on to the tray without
// passing through armour, the holes are really open, loading waits while the vehicle moves, and all is put away at the end.
// Run: node tests/t58_stload.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game, THREE } = await setup(), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js'), L = await import('../js/stload.js'), { LEN, RAD } = await import('../js/stkit.js');
const mk = id => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { load: { HE: 6 }, team: 0, x: 60, z: -250, yaw: 0, player: true }); t.y = game.world.groundAt(60, -250, 200); t.sync(); t.root.updateMatrixWorld(true); return t; };
ok(!mk('tiger1').st, 'other tanks have no crane'); const t = mk('sturmtiger'), s = t.st, A = s.A, D = A.door; ok(s && s.play, 'the Sturmtiger has');
let bad = 0, through = 0, jump = 0, last = null; for (let f = 0.4; f < 0.9; f += 0.0005) { const r = L.rocketAt(A, f, 0), tail = r.nose.clone().addScaledVector(r.ax, -LEN); if (last && last.distanceTo(r.nose) > 0.06) jump++; last = r.nose.clone();
  if (!r.inside && r.nose.y > A.roof && tail.y < A.roof) { through++; const u = (A.roof - tail.y) / (r.nose.y - tail.y), p = tail.clone().lerp(r.nose, u); if (Math.abs(p.x - D.x) > D.w / 2 - RAD || Math.abs(p.z - D.z) > D.l / 2 - RAD) { if (Math.abs(p.x) < 1.2 && p.z > A.rear.z0) bad++; } }
  if (r.inside && (tail.z < A.room.z0 - 0.02 || r.nose.y > A.roof)) bad++; }
ok(through > 50 && !bad, `the rocket passes the roof only at the hatch (${through} steps, ${bad} bad)`); ok(!jump, `it never jumps (${jump})`);
const g0 = L.rocketAt(A, 0.2, 0); ok(Math.abs(g0.nose.y - 0.1 - RAD) < 1e-6 && g0.ax.z > 0.99 && Math.abs(g0.nose.x) - RAD > 1.9, 'before that it lies beside the track');
// the holes: a ray down through the loading hatch, and one through the rear plate, meet no armour
const K = 1 / 0.92, ray = (o, d) => { const c = new THREE.Raycaster(new THREE.Vector3(...o).multiplyScalar(K), new THREE.Vector3(...d), 0, 1.0 * K), L = []; for (const m of [t.hullMesh, t.turretMesh]) m && m.traverse(q => { if (q.isMesh && q.geometry.attributes.position.count) { const w = new THREE.Mesh(q.geometry, new THREE.MeshBasicMaterial({ side: 2 })); if (m === t.turretMesh) w.position.copy(m.position); w.updateMatrixWorld(true); c.intersectObject(w, false, L); } }); return L.length; };
for (const [x, z] of [[0, 0], [0.25, 0.22], [-0.25, -0.22]]) ok(!ray([D.x + x, A.roof + 0.5, D.z + z], [0, -1, 0]), `the roof is open at ${x}, ${z}`); ok(ray([D.x + 0.5, A.roof + 0.5, D.z], [0, -1, 0]) > 0, 'and closed beside the hatch'); ok(!ray([0, (A.rear.y0 + A.rear.y1) / 2, A.rear.z0 - 0.4], [0, 0, 1]), 'the rear plate is open');
// the whole loading
t.loaded = null; t.loading = 'HE'; t.reloadT = t.reloadDuration(); const T = t.reloadT; const { updateReload } = await import('../js/breech.js'); let sec = 0, seen = 0, held = false; const run = n => { for (let i = 0; i < n; i++) { t.weaponUpdate(1 / 30); updateReload(t, 1 / 30); sec += 1 / 30; if (s.shell.visible) seen++; if (t.loaded) break; } };
run(120); const a = t.reloadT; t.v = 5; run(60); held = Math.abs(t.reloadT - a) < 1e-6; t.v = 0; ok(held, 'loading waits while the vehicle moves'); run(30 * 40); ok(t.loaded === 'HE' && Math.abs(sec - T - 2) < 0.2, `loaded after ${sec.toFixed(1)} s (${T.toFixed(0)} s and 2 s of driving)`); updateReload(t, 1 / 30);
ok(seen > 300 && !s.shell.visible && !s.blocks[0].visible && !s.room.visible && Math.abs(s.lid.rotation.x) < 1e-6, 'the rocket was seen; at the end the hatches are shut and all is put away');
