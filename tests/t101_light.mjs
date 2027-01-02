// Battles for light vehicles only: which vehicles are light, the one the player drives (own or lent) and gets back, and an AI that fights
// with a machine gun. Run: node tests/t101_light.mjs
import { setup } from './harness.js';
const { game, THREE } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), { AI } = await import('../js/ai.js'), { S } = await import('../js/config.js'), L = await import('../js/lightmode.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('BAD', m); } else console.log(' ok', m); }, bp = B.newBlueprint;
// ---- what is light
ok(L.LIGHT_AI.length === 35 && L.LIGHT_AI.every(k => L.isLight(bp(k))), `${L.LIGHT_AI.length} vehicles for the AI, all light`);
for (const k of ['sdkfz9', 'aml60', 'wiesel']) ok(L.isLight(bp(k)), k + ' is light'); for (const k of ['m1', 't34', 'kv2', 'tiger1', 'katyusha', 'arty', 'leo2', 'bergepz4']) ok(!L.isLight(bp(k)), k + ' is not'); ok(!L.isLight(null) && !L.isLight({ base: 'tekdshk' }) && !L.isLight('x'), 'rubbish is not');
{ const q = bp('anoa'); q.hull.t.uf = 300; ok(!L.isLight(q), 'nor is an Anoa with 300 mm'); const r = bp('anoa'); r.gun.id = 'rh120'; ok(!L.isLight(r), 'nor one with a 120 mm gun'); const s = bp('anoa'); s.guns = [{ id: 'rh120' }]; ok(!L.isLight(s), 'nor one with a second 120 mm gun'); const u = bp('m1'); u.base = 'anoa'; ok(!L.isLight(u), 'nor an M1 that calls itself an Anoa'); }

// ---- the player's vehicle
const all = ['m1', 't34', 'm3ht', 'tekdshk', 'm2ht', 'humber'], mk = own => { const g = { own, hasOwn: k => own.includes(k), allTanks: () => all.map(id => ({ id, name: id, on: !!S.useBp && S.bp.base === id, bp: S.bp && S.bp.base === id ? S.bp : bp(id) })), pickVehicle(k) { if (g.light) S.light = k; S.bp = bp(k); S.useBp = true; } }; g.ownTanks = () => { const A = g.allTanks(), l = A.filter(v => own.includes(v.id)); return g.light ? L.lightOf(l, A, L.LOAN[0]) : l; }; return g; };
{ const g = mk(['m1', 't34']); g.pickVehicle('t34'); L.setLight(g, true); ok(S.bp.base === 'tekdshk' && /^Dipinjami /.test(g.lightSaid) && g.ownTanks().length === 1, 'without a light vehicle: one on loan'); L.setLight(g, true); ok(S.bp.base === 'tekdshk' && S.lightWas === 't34', 'asked twice: the same'); S.bp.hull.t.uf = 400; L.fitLight(g); ok(L.isLight(S.bp), 'rebuilt too heavy: put right'); L.setLight(g, false); ok(S.bp.base === 't34' && !S.lightWas, 'his own again afterwards'); }
{ const g = mk(['t34', 'm3ht', 'humber']); S.light = 'humber'; g.pickVehicle('t34'); L.setLight(g, true); ok(S.bp.base === 'humber' && g.ownTanks().length === 2, 'the light one used last, and only light ones to choose from'); g.pickVehicle('m3ht'); ok(S.light === 'm3ht', 'remembered'); g.light = false; L.giveBack(g); ok(S.bp.base === 't34', 'game closed in the middle: given back at the next start'); }
ok(L.isLt('lt10') && L.isLt('cooplt') && !L.isLt('pvp') && L.baseMode('pvplt') === 'b10' && L.baseMode('ltw') === 'survival' && L.baseMode('free') === 'free', 'modes');
// ---- a frame aerial does not stand in the gun's way
for (const id of ['sdkfz232', 'sdkfz250']) { const t = new Tank(game, B.builderModel(B.sanitizeBP(bp(id))), { team: 0, x: 0, z: 0, yaw: 0 }); let n = 0; for (let a = 0; a < 36; a++) if (t.depressionAt(a / 36 * 6.2832) < 0.02) n++; ok(n >= 30, `${id}: fires level on ${n} of 36 bearings`); }
// ---- the AI fights with it
Object.assign(game, { mode: 'x', running: true, coop: {}, clock: 0, home: null, view: 'third', light: true }); game.world.groundAt = () => 60; game.world.T.heightAt = () => 60; game.world.raycast = () => null; game.world.queryBlocks = () => []; game.world.queryProps = () => []; game.fx.blocksSight = () => false;
const make = (id, x, z, team) => { const t = new Tank(game, B.builderModel(B.sanitizeBP(bp(id))), { team, x, z, yaw: 0, load: { APFSDS: 20, HE: 5 } }); t.y = 60; t.sync(); game.scene.add(t.root); game.tanks.push(t); return t; };
for (const id of L.LIGHT_AI) { game.tanks.length = 0; const a = make(id, 200, 200, 1), b = make('m3ht', 330, 420, 0), ai = new AI(game, a, {}); let n = 0; const own = game.ballistics.spawn; game.ballistics.spawn = (o, type) => { if (o === a && (a.M.mgun || type !== 'MG')) n++; };
  for (let i = 0; i < 25 * 30; i++) { ai.update(1 / 30); a.update(1 / 30); } game.ballistics.spawn = own; ok(n >= (a.M.mgun ? 15 : 1), `${id}: ${n} rounds in 25 s`); }
console.log(bad ? bad + ' failed' : 'ok light'); process.exit(bad ? 1 : 0);
