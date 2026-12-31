// The rounds in the open racks (Semovente 90/53): they go down with the ammunition, are filled up again, and only the mounting turns with a casemate's gun. Run: node tests/t64_racks.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js'), model = id => B.builderModel(B.sanitizeBP(B.newBlueprint(id)));
const t = new Tank(game, model('semovente90'), { team: 0, x: 400, z: 300, yaw: 0, player: true, load: { APFSDS: 5, HE: 3 } }); game.tanks.push(t); game.scene.add(t.root); game.player = t; game.step(1);
const h = t.hbr, seen = () => { let n = 0; for (let i = 0; i < h.n; i++) n += h.boxS.instanceMatrix.array[i * 16] > 0.1; return n; }, shot = () => { t.fireMain(); game.step(t.reloadDuration() * 1.1); return seen(); };
ok(h.n === 8 && seen() === 8, 'eight rounds, eight places'); game.step(t.reloadDuration()); const L = [seen()]; for (let i = 0; i < 7; i++) L.push(shot()); ok(L.join() === '7,6,5,4,3,2,1,0', 'one less with every loading: ' + L.join(' '));
shot(); t.ammo.APFSDS = 60; t.startReload(); game.step(t.reloadDuration() * 1.1); const M = [seen()]; for (let i = 0; i < 8; i++) M.push(shot()); ok(M.join() === '7,6,5,4,3,2,1,8,7', 'with plenty on board they are refilled once empty: ' + M.join(' '));
const wide = id => { let x = 0; for (const { geo } of model(id).parts.turret.geos) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) x = Math.max(x, Math.abs(P.getX(i))); } return x * 0.92; };
for (const id of ['hetzer', 'jagdtiger', 'stug3g']) ok(wide(id) < 0.5, `${id}: its roof stays with the hull (${wide(id).toFixed(2)} m)`);
process.exit();
