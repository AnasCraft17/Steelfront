// model 'b' (the game's own tank, tools/build_mbt.mjs): parts, profile, link tracks, damage on its own armour layout
import { setup } from './harness.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const E = await setup(); const { game, world, THREE, logs } = E;
const { Tank, prepareModelB, SKIRT_IDS } = await import('../js/tank.js');
const b64 = (await import('../assets/models/mbt_glb.js')).default, buf = Buffer.from(b64, 'base64');
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), '', res, rej));
const M = prepareModelB(gltf); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const keys = Object.keys(M.parts);
ok(keys.includes('hull') && keys.includes('turret') && keys.includes('barrel') && keys.includes('mantlet'), 'main parts');
for (const s of ['L', 'R']) { ok(keys.includes('track' + s), 'track ' + s); for (let i = 0; i < 9; i++) { ok(keys.includes('wheel' + s + i), 'wheel ' + s + i); ok(keys.includes('skirt' + s + i), 'skirt ' + s + i); } }
const tg = M.parts.trackL.geos[0].geo; ok(tg.attributes._lc0 && tg.attributes._lc1, 'link attributes');
ok(M.prof.stations.length === 9 && M.prof.links.pitch > 0.1, 'profile');
const x = 400, z = 300; const T = new Tank(game, M, { team: 1, x, z, yaw: 0 }); T.y = world.groundAt(x, z, 200); T.sync(); game.scene.add(T.root); game.tanks.push(T);
ok(T.modelId === 'b' && T.wheels.length === 18, 'tank wheels ' + T.wheels.length);
ok(SKIRT_IDS.filter(id => T.skirts[id].g).length === 18 && !T.skirts.fendrL0.g, 'skirts');
// drive: links move, wheels spin
T.input.throttle = 1; T.shift(1); game.step(3); ok(T.v > 1 && T.tracks.L.U.uF.value >= 0 && T.tracks.L.U.uF.value < 1, 'drives v=' + T.v.toFixed(2));
T.input.throttle = 0;
// a side shot through skirt and hull, a shot at the turret front, a track break, a skirt knocked off, a turret toss
const SHOOTER = { isPlayer: true, id: -1, team: 0 };
const sh = (from, to, type) => { T.root.updateMatrixWorld(true); const a = T.root.localToWorld(new THREE.Vector3(...from)), b = T.root.localToWorld(new THREE.Vector3(...to)); game.ballistics.spawn(SHOOTER, type, a, b.sub(a).normalize().multiplyScalar(1600), false); game.step(0.3); };
{ T.root.updateMatrixWorld(true); const a = T.root.localToWorld(new THREE.Vector3(40, 1.0, 0.3)), d = T.root.localToWorld(new THREE.Vector3(0, 1.0, 0.3)).sub(a).normalize();
  const hp = T.raycastPlates(a, d, 80).map(h => h.plate.id); ok(hp[0] === 'skirtL5' && hp.includes('hull'), 'side ray ' + hp.join(','));
  const a2 = T.root.localToWorld(new THREE.Vector3(1.2, 2.0, 40)), d2 = T.root.localToWorld(new THREE.Vector3(1.2, 2.0, 1.5)).sub(a2).normalize();
  const h2 = T.raycastPlates(a2, d2, 80).map(h => h.plate.id); ok(h2[0] === 'cheekL', 'front ray ' + h2.join(',')); }
{ // the sloping glacis: a level shot meets the plate where it is seen, one just over the nose is not stopped by thin air
  T.root.updateMatrixWorld(true); const S = T.body.scale.x, at = (x, y, z) => T.body.localToWorld(new THREE.Vector3(x, y, z));
  for (const y of [1.25, 1.4, 1.55]) { const a = at(0.8, y, 20), h = T.raycastPlates(a, at(0.8, y, 0).sub(a).normalize(), 80)[0], z = 4.02 - (y - 1.2) * 2.07 / 0.455;
    ok(h && h.plate.id === 'glacis' && Math.abs(h.lp.z - z) < 0.02 && h.nW.y > 0.9, 'glacis at y ' + y + ' ' + (h && h.plate.id + ' ' + h.lp.z.toFixed(2))); }
  const a = at(0.8, 1.6, 4.0), h = T.raycastPlates(a, at(0.8, 1.6, 0).sub(a).normalize(), 2 * S * 0.8); ok(!h.length, 'free air over the nose'); }
const before = logs.length; sh([12, 1.0, 0.3], [0, 1.0, 0.3], 'APFSDS'); sh([1.2, 2.0, 12], [1.2, 2.0, 1.5], 'APFSDS');
ok(logs.length > before, 'shell reports');
const r = { modules: [] }; T._hitZ = 0; T.damageModule('trackR', 200, r); T.damageSkirt('skirtR4', 120, r); game.step(1);
ok(!T.tracks.R.g && T.skirts.skirtR4.gone, 'track/skirt off');
T.restoreTrack('R'); ok(!!T.tracks.R.g, 'track restored');
T.cookOff(true); game.step(1); ok(!!T.flyingTurret, 'turret thrown');
console.log(logs.filter(l => String(l).startsWith('REPORT')).join('\n'));
console.log(bad ? 'model b: ' + bad + ' FAILED' : 'ok model b');
if (bad) process.exit(1);
