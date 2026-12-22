// armour panels: hits knock panels off one by one; a bare spot is then easy to penetrate. A repaired track
// takes the snapped one off the ground.
import { setup } from './harness.js';
const E = await setup(); const { game, THREE } = E; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { LooseParts } = await import('../js/parts.js'); if (!game.parts) game.parts = new LooseParts(game);
const T = game.spawn({ team: 1, x: -180, z: 520, yaw: 0 }); T.root.updateMatrixWorld(true);
const shoot = (type, pen, ox, oy) => { // from straight ahead at the turret front
  const p0 = T.body.localToWorld(new THREE.Vector3(ox, oy, 30)), dir = T.body.localToWorld(new THREE.Vector3(ox, oy, 0)).sub(p0).normalize();
  const hits = T.raycastPlates(p0, dir, 80); if (!hits.length) return null;
  return T.shellHit({ type, pen }, p0, dir, hits[0]).report;
};
// HEAT 600 mm cannot go through the 750 mm cheek ...
let r = shoot('HEAT', 600, 1.35, 2.3); ok(r && r.result === 'Tidak tembus', 'first HEAT on cheek: ' + (r && r.result));
// ... a couple more hits knock that panel off, and then the same round goes through
let lost = 0; for (let i = 0; i < 4 && !lost; i++) { r = shoot('HEAT', 600, 1.35, 2.3); if (r.modules.includes('Panel armor terlepas')) lost = i + 2; }
ok(lost > 0, 'panel lost after ' + lost + ' hits');
r = shoot('HEAT', 600, 1.35, 2.3); ok(/armor lepas/.test(r.zone) && r.result === 'Tembus', 'bare spot penetrated: ' + r.zone + ' ' + r.result + ' eff ' + Math.round(r.eff));
// a panel next to it is still whole
r = shoot('HEAT', 600, -1.35, 2.3); ok(r.result === 'Tidak tembus' && !/armor lepas/.test(r.zone), 'other cheek intact: ' + r.result);
console.log('tiles', [...T.tiles.values()].map(t => t.key + ':' + Math.round(t.hp)).join(' '));
// co-op: the lost panels travel in the pose and are knocked off the copy on the other machine, at the same spot
const mask = T.tileMask(); ok(mask.split(';').length === [...T.tiles.values()].filter(t => t.gone).length && mask.length > 0, 'tile mask ' + mask);
const C = game.spawn({ team: 1, x: -180, z: 520, yaw: 0 }); C.root.updateMatrixWorld(true);
const nDec = C.decals.length; C.applyTileMask(mask); C.applyTileMask(mask); // twice: no second panel
ok([...C.tiles.values()].filter(t => t.gone).map(t => t.key).join() === [...T.tiles.values()].filter(t => t.gone).map(t => t.key).join(), 'copy has the same panels off');
const p0 = C.body.localToWorld(new THREE.Vector3(1.35, 2.3, 30)), d0 = C.body.localToWorld(new THREE.Vector3(1.35, 2.3, 0)).sub(p0).normalize();
r = C.shellHit({ type: 'HEAT', pen: 600 }, p0, d0, C.raycastPlates(p0, d0, 80)[0]).report; ok(/armor lepas/.test(r.zone) && r.result === 'Tembus', 'copy weak there too: ' + r.zone + ' ' + r.result);
// track: snapped track lies on the ground until it is repaired
const n0 = game.parts.list.length; T.breakTrack('L', true); ok(T.tracks.L.dropped && game.parts.list.length === n0 + 1, 'snapped track on the ground');
T.restoreTrack('L'); ok(!T.tracks.L.dropped && game.parts.list.length === n0 && !T.tracks.L.dropped, 'snapped track removed after repair');
console.log(bad ? 'FAIL ' + bad : 'ok armour panels'); process.exit(bad ? 1 : 0);
