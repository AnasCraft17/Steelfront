// The eight armed pick-ups: weight, class, wheels on the ground, speed, the gun goes all round (or as far as it may), clears the cab, fires, the number stands on the
// bed's side on both sides, texts in three languages. Run: node tests/t99_technicals.mjs [id]
import { readFileSync } from 'fs'; import { setup } from './harness.js';
const { game, THREE } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), C = await import('../js/classes.js'), { GUNS, ENGINES } = { ...await import('../js/design.js'), ...B }, CR = await import('../js/crew.js'), N = await import('../js/number.js'), { PICKUPS } = await import('../js/pack-pick.js'), { NODES: TECH } = await import('../js/tech.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', m); }, D = Math.PI / 180, K = 1 / 0.92;
const f = readFileSync(new URL('../assets/models/crew.glb', import.meta.url)); CR.setRig(JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()).scenes[0].extras, { near: new THREE.BufferGeometry(), far: new THREE.BufferGeometry() });
const LIST = { tekzpu2: [180, 4], tek106: [180, 4], tek106b: [180, 4], tekzuf: [70, 4], tekzur: [180, 4], tekdshk: [40, 3], tekzpu1: [180, 3], tekub32: [30, 3, 195] }, BACK = new Set(['tekzpu2', 'tekzur', 'tekzpu1', 'tekub32']), dict = readFileSync(new URL('../js/i18n-dict.js', import.meta.url), 'utf8');
ok(Object.keys(PICKUPS).sort().join() === Object.keys(LIST).sort().join(), 'eight of them'); game.world.groundAt = () => 10; game.world.T.surfaceAt = () => 1; const B0 = game.ballistics;
const turn = a => Math.atan2(Math.sin(a), Math.cos(a)) / D;
for (const id of Object.keys(LIST).filter(i => !process.argv[2] || i === process.argv[2])) {
  const [swing, men, mid] = LIST[id], bp = B.sanitizeBP(B.newBlueprint(id)), M = B.builderModel(bp), s = M.prof.design.stats, g = GUNS[bp.gun.id]; console.log('-- ' + id);
  ok(s.massT > 2.2 && s.massT < 4.6, `${s.massT.toFixed(2)} t, class ${C.classOf(id)}`); ok(TECH[id], 'on the tree');
  for (const q of [PICKUPS[id].name, g.name, g.note, ENGINES[bp.eng.id || bp.eng].name, ENGINES[bp.eng.id || bp.eng].note]) ok(dict.includes(JSON.stringify(q)), `translated: ${String(q).slice(0, 40)}`);
  const num = N.numberPlaces(M), bed = num.map(n => { n.geo.computeBoundingBox(); return n.geo.boundingBox; }); ok(num.length === 2 && num[0].side !== num[1].side && num.every(n => n.part === 'hull') && bed.every(b => b.max.z < -1), 'the number on both sides of the bed');
  game.tanks.length = 0; B0.list.length = 0; const t = new Tank(game, M, { yaw: 0, team: 0, x: 400, z: 300, player: true }); t.y = 10; t.sync(); game.scene.add(t.root); game.tanks.push(t); game.player = t; const run = (n, f) => { for (let i = 0; i < n; i++) { f && f(i); t.update(1 / 60); } }; run(90);
  ok(t.crewV.list.length === men, `${t.crewV.list.length} men aboard`);
  // nobody stands in another
  { let near = 9; const L = t.crewV.list; t.sync(); t.root.updateMatrixWorld(true); const P = L.map(c => { const v = c.o.P.head.clone(); v.y += c.o.dy; return c.m.localToWorld(v); }); P.forEach((a, i) => P.forEach((b, j) => { if (j > i) near = Math.min(near, Math.hypot(a.x - b.x, a.z - b.z)); })); ok(near > 0.42, `heads ${near.toFixed(2)} m apart`); }
  for (const a of swing > 120 ? [90, 180, -90, 0] : [swing - 3, 3 - swing, 0]) { const want = (mid || (BACK.has(id) ? 180 : 0)) + a; t.aimYaw = t.yaw + want * D; t.aimPitch = 0.35; run(60 * 12); ok(Math.abs(turn(t.turretYaw - want * D)) < 2, `gun to ${want}: ${turn(t.turretYaw).toFixed(0)} deg, ${(t.gunElev / D).toFixed(0)} up`); }
  { t.aimPitch = -0.02; run(240); const need = t.depressionAt(t.turretYaw); ok(t.gunElev > need - 0.01, `level: ${(t.gunElev / D).toFixed(1)} deg, may go down to ${(need / D).toFixed(1)}`); t.aimPitch = 0.3; run(120); }
  { const n0 = B0.list.length; t.reloadT = 0; if (!t.loaded) t.loaded = Object.keys(t.ammo || { AP: 1 })[0]; let most = 0; run(90, () => { t.input[g.mg ? 'mg' : 'fire'] = true; most = Math.max(most, B0.list.length - n0); }); t.input.fire = t.input.mg = false; ok(most > 0, `fires, ${most} in the air`); const p = B0.list[B0.list.length - 1], v = p && (p.vel || p.v); if (v) ok(Math.abs(turn(Math.atan2(v.x, v.z) - t.yaw - t.turretYaw)) < 4, 'where the barrel points'); }
  { let v = 0, x0 = t.pos.x, z0 = t.pos.z; run(60 * 30, () => { t.input.throttle = 1; t.input.brake = false; v = Math.max(v, t.v); }); ok(v * 3.6 > 65 && v * 3.6 < 140, `drives ${(v * 3.6).toFixed(0)} km/h`); ok(Math.hypot(t.pos.x - x0, t.pos.z - z0) > 200 && Math.abs(t.y - 10) < 0.4, `stays on the ground ${(t.y - 10).toFixed(2)}`); t.input.throttle = 0; t.input.brake = true; run(60 * 8); ok(Math.abs(t.v) < 0.3, 'stands'); }
  game.scene.remove(t.root);
}
void K; void ENGINES; console.log(bad ? 'FAILED ' + bad : 'ok technicals'); process.exit(bad ? 1 : 0);
