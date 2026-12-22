// Ammo racks (bustle / hull), loading from the hull, hull->bustle transfer, first-aid kit, spare MG belt.
import { setup } from './harness.js';
const E = await setup(); const { game } = E;
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const P = game.spawn({ team: 0, x: 380, z: 520, yaw: 0, player: true, load: { APFSDS: 18, HEAT: 10, HE: 8, SMOKE: 4 }, rack: { APFSDS: 14, HEAT: 8, HE: 5, SMOKE: 3 }, extra: { med: 1, belt: 1 } });
game.step(1);
ok(P.readyCount() + (P.loading || P.loaded ? 1 : 0) === 30 && P.hullCount() === 10, 'split 30 bustle / 10 hull: ' + JSON.stringify(P.ammo) + JSON.stringify(P.hullAmmo));
P.damageModule('ammoRack', 300, null);
ok(P.readyCount() === 0 && P.hullCount() === 10, 'bustle rounds lost, hull kept');
game.step(8); P.selAmmo = 'HEAT'; P.manualReload();
ok(P.fromHull && P.reloadT > P.reloadTime * 2, 'reload from hull is slow: ' + P.reloadT.toFixed(1) + ' s');
P.modules.ammoRack.hp = 100; game.step(16);
const r0 = P.readyCount(); game.step(12);
ok(P.readyCount() > r0, 'transfer hull -> bustle while standing: ' + r0 + ' -> ' + P.readyCount());
P.damageModule('gunner', 300, null); ok(P.modules.gunner.hp <= 0, 'gunner KO');
ok(P.startMed() === 'ok', 'first-aid started'); game.step(7);
ok(P.modules.gunner.hp > 0 && P.swap.gunner === 0, 'gunner back: hp ' + P.modules.gunner.hp);
P.mgAmmo = 0; game.step(0.2); ok(P.mgAmmo === 800 && P.mgBelts === 0, 'spare MG belt fitted');
