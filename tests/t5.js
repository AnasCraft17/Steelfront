import { setup } from './harness.js';
const E = await setup(); const { game, world, logs, THREE } = E;
function duel(type, range, targetYaw, aimOffset = [0, 1.2, 0], label = '') {
  game.tanks.length = 0; logs.length = 0; game.ballistics.list.length = 0;
  const sh = game.spawn({ team: 0, x: 380, z: 520, yaw: -Math.PI / 2, player: true });
  const tg = game.spawn({ team: 1, x: 380 - range, z: 520, yaw: targetYaw, name: 'Target' });
  game.step(0.5);
  for (let k = 0; k < 2; k++) {
    const mz = sh.muzzleWorld(); const to = tg.root.position.clone().add(new THREE.Vector3(...aimOffset));
    const d = to.clone().sub(mz), hd = Math.hypot(d.x, d.z);
    sh.aimYaw = Math.atan2(d.x, d.z); sh.aimPitch = Math.atan2(d.y, hd) + game.ballistics.superelevation(type, hd);
    game.step(2.5);
  }
  sh.ammo[type] = 5; sh.selAmmo = type; sh.loaded = type; sh.reloadT = 0;
  sh.input.fire = true; game.step(3);
  const mods = Object.values(tg.modules).filter(m => m.hp < m.max).map(m => m.id + ':' + Math.round(m.hp)).join(' ');
  console.log(`${label.padEnd(28)} ${type.padEnd(6)} ${String(range).padStart(5)}m | ${logs.filter(l => l.startsWith('REPORT')).map(l => l.slice(7)).join(' ;; ')} | dmg: ${mods} | alive=${tg.alive}`);
}
duel('APFSDS', 500, Math.PI / 2, [0, 1.3, 0], 'front hull (facing shooter)');
duel('APFSDS', 500, Math.PI / 2, [0, 2.4, 0], 'front turret');
duel('APFSDS', 600, 0, [0, 1.0, 0], 'side hull 90deg');
duel('APFSDS', 800, 0, [0, 2.4, -1.5], 'side turret/bustle');
duel('HEAT', 500, 0, [0, 1.0, 1.5], 'side hull HEAT');
duel('APFSDS', 300, Math.PI / 2, [0, 1.6, 0], 'upper glacis');
duel('HEAT', 500, Math.PI / 2, [0, 2.4, 0], 'front turret HEAT');
duel('HE', 400, 0, [0, 0.6, 0], 'side track HE');
duel('HE', 400, Math.PI / 2, [0, 2.4, 0], 'front turret HE');
duel('APFSDS', 500, -Math.PI / 2, [0, 1.2, 0], 'rear hull (engine)');
duel('APFSDS', 500, Math.PI / 2 + 1.25, [0, 1.2, 0], 'hull angled 72deg');
duel('SMOKE', 300, 0, [0, 1, 0], 'smoke');
// ballistic accuracy: time of flight and drop at 2000m
console.log('superelev mrad 1000/2000/3000 AP', [1000, 2000, 3000].map(r => (game.ballistics.superelevation('APFSDS', r) * 1000).toFixed(2)).join(' '), 'HE', [1000, 2000].map(r => (game.ballistics.superelevation('HE', r) * 1000).toFixed(1)).join(' '), 'TOF 2000m AP', game.ballistics.timeOfFlight('APFSDS', 2000).toFixed(2));
