// Rear and weak-spot shots: every shell type at the rear hull / rear turret / bustle, and at the gaps
// (turret ring, lower front plate, mantlet edges, driver's hatch). Prints the hit reports.
import { setup } from './harness.js';
const E = await setup(); const { game, logs, THREE } = E;
const res = [];
function duel(type, range, targetYaw, aimOffset, label) {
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
  const r = logs.filter(l => l.startsWith('REPORT')).map(l => l.slice(7)).join(' ;; ');
  res.push([label, type, r]);
  console.log(`${label.padEnd(26)} ${type.padEnd(6)} | ${r} | alive=${tg.alive}`);
}
const REAR = -Math.PI / 2, FRONT = Math.PI / 2;
// target at x = 380 - range, shooter looks -x. offsets are world: +x toward the shooter
for (const t of ['APFSDS', 'HEAT', 'HE']) {
  duel(t, 500, REAR, [0, 1.1, 0], 'belakang lambung');
  duel(t, 500, REAR, [0, 2.3, 0], 'belakang turret/bustle');
  duel(t, 500, REAR + 0.6, [0, 1.1, 0], 'belakang lambung 35deg');
  duel(t, 500, FRONT, [0, 0.75, 0], 'pelat depan bawah (LFP)');
  duel(t, 200, FRONT, [0, 1.5, 0.75], 'celah turret ring');
  duel(t, 500, FRONT, [0, 2.0, 0.62], 'celah mantlet');
}
