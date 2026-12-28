// A gun that turns all the way round takes its shield and its crew with it: nothing of them may pass through the cab or the load.
// For every height the farthest point of the turning part is compared with the nearest point of the hull. Run: node tests/t50_sweep.mjs [id]
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), THREE = await import('three'), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js');
const V = THREE.Vector3, STEP = 0.1;
for (const id of (process.argv[2] ? [process.argv[2]] : ['bufla'])) {
  const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { team: 0, x: 0, z: 0, yaw: 0, load: { APFSDS: 9, HE: 9 } }); t.root.position.set(0, 0, 0); t.root.rotation.set(0, 0, 0); t.turret.rotation.set(0, 0, 0); if (t.crewUpdate) t.crewUpdate(1 / 60); t.root.updateMatrixWorld(true);
  const inv = t.turret.matrixWorld.clone().invert(), seen = {}, far = new Map(), near = new Map();
  const walk = (o, tur, name) => { if (o === t.turret) tur = true; if (!o.visible) return; const n = o.name || name;
    if (o.isMesh && o.geometry.attributes.position) { const P = o.geometry.attributes.position, I = o.geometry.index, m = inv.clone().multiply(o.matrixWorld), c = I ? I.count : P.count, q = [new V(), new V(), new V()], p = new V(); seen[(tur ? 'T ' : 'H ') + n] = (seen[(tur ? 'T ' : 'H ') + n] || 0) + c / 3;
      for (let i = 0; i + 2 < c; i += 3) { for (let k = 0; k < 3; k++) q[k].fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(m); const d = Math.max(q[0].distanceTo(q[1]), q[1].distanceTo(q[2]), q[2].distanceTo(q[0])), N = tur ? 1 : Math.min(40, Math.ceil(d / 0.06));
        for (let a = 0; a <= N; a++) for (let b = 0; a + b <= N; b++) { p.copy(q[0]).multiplyScalar(a / N).addScaledVector(q[1], b / N).addScaledVector(q[2], (N - a - b) / N); const r = Math.hypot(p.x, p.z), y = Math.floor(p.y / STEP), M = tur ? far : near, e = M.get(y); if (!e || (tur ? r > e.r : r < e.r)) M.set(y, { r, n, p: p.clone() }); } } }
    for (const k of o.children) if (k !== t.gun) walk(k, tur, n); }; // (the barrel is lifted over the cab: Tank.depressionAt)
  walk(t.root, false, 'root'); if (process.argv[2]) console.log(seen);
  const bad = []; for (const [y, f] of [...far].sort((a, b) => a[0] - b[0])) { const n = near.get(y); if (process.argv[2]) console.log((y * STEP).toFixed(1), 'turns', f.r.toFixed(2), f.n, f.p.toArray().map(v => v.toFixed(2)).join(), '| hull', n ? n.r.toFixed(2) + ' ' + n.p.toArray().map(v => v.toFixed(2)).join() : '-'); if (y * STEP >= 0.1 && n && n.r < f.r) bad.push(`${(y * STEP).toFixed(1)} m: ${f.r.toFixed(2)} > ${n.r.toFixed(2)}`); }
  ok(!bad.length, `${id}: shield and crew turn clear of cab and load ${bad.join(', ')}`); t.dispose();
}
// the loader keeps within that circle through the whole loading cycle, at every bearing; an old saved design gets the new place of the mount
{ const { readFileSync } = await import('fs'), C = await import('../js/crew.js'), R = await import('../js/breech.js'), f = readFileSync(new URL('../assets/models/crew.glb', import.meta.url)), K = 1 / 0.92;
  C.setRig(JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()).scenes[0].extras, { near: new THREE.BufferGeometry(), far: new THREE.BufferGeometry() }); let now = 1000; performance.now = () => now;
  const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint('bufla'))), { team: 0, x: 380, z: 520, yaw: 0, player: true, load: { APFSDS: 6, HE: 12 } }); t.y = game.world.groundAt(380, 520, 200); t.sync(); const ld = t.crewV.list.find(c => c.q.id === 'loader'), tp = t.M.turretPivot; let far = 0;
  t.loading = null; t.loaded = null; t.selAmmo = 'HE'; t.startReload(); R.startCycle(t); const n = Math.round(t.reloadDuration() * 30); for (let i = 0; i < n; i++) { now += 1000 / 30; t.turretYaw = Math.PI; t.reloadT -= 1 / 30; R.updateReload(t, 1 / 30); t.sync(); const p = ld.m.position; far = Math.max(far, Math.hypot(p.x - (ld.q.part === 'turret' ? tp.x : 0), p.z - tp.z) / K); }
  ok(far > 0.9 && far + 0.22 < 1.8, `loading, he comes ${far.toFixed(2)} m from the middle of the mount, the cab stands 1.8 m off`);
  const old = B.newBlueprint('bufla'); old.tur.z = -0.86; ok(B.sanitizeBP(old).tur.z === B.newBlueprint('bufla').tur.z, 'a design saved earlier is put right'); old.tur.z = -1.2; ok(B.sanitizeBP(old).tur.z === -1.2, 'a place the player chose stays'); }
process.exit();
