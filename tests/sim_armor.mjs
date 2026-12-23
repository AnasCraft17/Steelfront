// Penetration survey: shots at a stationary M1 from 120 m, front / 45° / side / rear, aimed over the silhouette.
import { setup } from './harness.js';
const E = await setup(); const { game, THREE, AMMO } = E;
const out = {};
for (const type of ['APFSDS', 'HEAT', 'HE']) for (const [nm, az] of [['depan', 0], ['45°', Math.PI / 4], ['samping', Math.PI / 2], ['belakang', Math.PI]]) {
  const tally = {}; let kills = 0, n = 0, crewKO = 0;
  for (let k = 0; k < 60; k++) {
    game.tanks.length = 0;
    const T = game.spawn({ team: 1, x: 300, z: 520, yaw: 0, name: 'T' }); T.update(1 / 60);
    const h = (k % 6) / 5, w = Math.floor(k / 6) / 9; // grid over the silhouette
    const loc = new THREE.Vector3(Math.sin(az) * 30, 1.0 + h * 1.4, Math.cos(az) * 30);
    const aim = new THREE.Vector3(Math.cos(az) * (w - 0.5) * 6 * (Math.abs(Math.sin(az)) > 0.9 ? 0 : 1), 0.6 + h * 1.6, -Math.sin(az) * (w - 0.5) * 7 + (Math.abs(Math.sin(az)) > 0.9 ? 0 : 0));
    if (Math.abs(Math.sin(az)) > 0.9) aim.z = (w - 0.5) * 7; else if (az === 0 || az === Math.PI) aim.x = (w - 0.5) * 3.2; else { aim.x = (w - 0.5) * 3.2 * 0.7; aim.z = -(w - 0.5) * 5 * 0.7; }
    const p0 = T.body.localToWorld(loc.clone()), tgt = T.body.localToWorld(aim.clone()), d = tgt.clone().sub(p0).normalize();
    const hits = T.raycastPlates(p0, d, 200); if (!hits.length) continue; n++;
    const r = T.shellHit({ type, pen: AMMO[type].pen(120), owner: null, hitTanks: new Set() }, p0, d, hits[0]);
    const key = r.report.result.split(' ')[0]; tally[key] = (tally[key] || 0) + 1;
    for (let s = 0; s < 300; s++) T.update(1 / 30); // 10 s: fires and cook-offs run their course
    if (!T.alive) kills++; if (['driver', 'gunner', 'commander', 'loader'].filter(c => T.modules[c] && T.modules[c].hp <= 0).length) crewKO++;
  }
  out[type + ' ' + nm] = { n, ...tally, kruKO: crewKO, hancur: kills };
}
for (const [k, v] of Object.entries(out)) console.log(k.padEnd(18), JSON.stringify(v));
