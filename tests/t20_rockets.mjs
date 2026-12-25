// The Katyusha: its model, the rocket's fire solution, the salvo and the loading. Run: node tests/t20_rockets.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), B = await import('../js/builder.js'), { Tank, HR, HW, bigShell, RIPPLE } = await import('../js/tank.js');
const bp = B.sanitizeBP(B.newBlueprint('katyusha')), M = B.builderModel(bp);
ok(B.isLorry(bp) && B.isLorry(B.newBlueprint('arty')) && !B.isLorry(B.newBlueprint('mbt')), 'lorries are known');
ok(M.parts.rocket.pos.length === 16, '16 rockets on the rails');
const bad = B.newBlueprint('mbt'); bad.gun.id = 'm13'; ok(B.sanitizeBP(bad).gun.id !== 'm13', 'no rocket rails in a closed turret');
let prev = 0; for (let R = 175; R <= 2200; R += 25) { const s = game.ballistics.indirect(R, 0, 5, true); if (s.why) { ok(false, R + ' m: ' + s.why); break; } if (s.elev < 0.34 || s.elev > 0.53) ok(false, 'elevation at ' + R); prev = R; }
ok(prev === 2200, 'every distance from 175 to 2200 m has a solution');
const T = new Tank(game, M, { team: 0, x: 380, z: 520, yaw: 0, player: true, load: { HE: 48 } }); T.y = game.world.groundAt(380, 520, 200); T.sync(); game.scene.add(T.root); game.tanks.push(T); game.isOwnView = () => true;
{
  ok(T.rails === 16 && T.ammo.HE === 32 && T.loaded === 'HE', 'starts full: 16 + 32'); ok(bigShell(T) === HR && HR.crew < HW.crew, 'a rocket is weaker than a 155 mm shell');
  T.artyWait = () => null; T.artyAim = { v: 105, elev: 0.4, tof: 8, at: T.pos.clone() }; let n = 0; const sp = game.ballistics.spawn.bind(game.ballistics); game.ballistics.spawn = (...a) => { n++; return sp(...a); };
  T.fireMain(); ok(T.ripple, 'salvo runs'); for (let i = 0; i < 40 && n < 3; i++) T.ripUpdate(RIPPLE / 4); T.fireMain(); T.ripUpdate(1);
  ok(n === 3 && T.rails === 13 && !T.ripple, 'stopped after 3'); T.fireMain(); for (let i = 0; i < 100; i++) T.ripUpdate(RIPPLE / 4);
  ok(n === 16 && T.rails === 0 && T.loading === 'HE', '16 fired, loading'); const all = T.reloadT; for (let i = 0; i < 4000 && T.loading; i++) T.weaponUpdate(1 / 30);
  ok(all > 25 && T.rails === 16 && T.ammo.HE === 16 && T.loaded === 'HE', `rails full again after ${all.toFixed(0)} s, 16 in reserve`);
}
