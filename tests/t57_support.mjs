// The buttons of the battle HUD (js/support.js): artillery and bombs land where they were called, nitro and fuel give more power,
// marks and calls reach the AI crews, the commander never turns right round, and the sight's word on penetration agrees with the
// armour that shells really meet. Run: node tests/t57_support.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game, THREE, AI, AMMO } = await setup(), B = await import('../js/builder.js'), { Tank, AMMO_ORDER } = await import('../js/tank.js'), { Support, COOL, CHAT } = await import('../js/support.js');
globalThis.document.getElementById = () => null;
const feed = []; Object.assign(game, { running: true, clock: 0, hud: { feed: t => feed.push(t) }, spotted: new Set(), playerName: () => 'Anda', crewVoice() {}, view: 'third', aimScreenY: 0.45, terrain: game.world.T, camera: new THREE.PerspectiveCamera(60, 2, 0.1, 4000), hitReport() {}, coop: null });
const mk = (id, o) => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { load: { APFSDS: 9, HE: 9 }, ...o }); t.y = game.world.groundAt(o.x, o.z, 200); t.sync(); game.scene.add(t.root); game.tanks.push(t); return t; };
const P = game.player = mk('tiger1', { team: 0, x: 60, z: -250, yaw: 0, player: true }), F = mk('t34', { team: 0, x: 90, z: -330, yaw: 0 }), S = game.support = new Support(game);
// strikes
for (const k of ['art', 'air']) {
  const x = 60, z = -80, y = game.world.groundAt(x, z, 300), hit = []; game.aimPoint = new THREE.Vector3(x, y, z); S.cd = {};
  const im = game.ballistics.impact; game.ballistics.impact = function (p, h, d) { if (p.strike) hit.push(h.point.clone()); return im.call(this, p, h, d); };
  S.use(k); ok(S.cd[k] === COOL[k], `${k}: called, the button waits ${COOL[k]} s`); const n = S.jobs.length; S.use(k); ok(S.jobs.length === n, `${k}: not twice`);
  for (let i = 0; i < 60 * 12; i++) { S.update(1 / 60); game.ballistics.update(1 / 60); }
  const far = Math.max(...hit.map(q => Math.hypot(q.x - x, q.z - z))); ok(hit.length === (k === 'art' ? 8 : 4) && far < 34, `${k}: ${hit.length} rounds, the farthest ${far.toFixed(0)} m from the point`); game.ballistics.impact = im;
}
S.cd = {}; game.aimPoint = P.root.position.clone(); S.use('art'); ok(!S.cd.art && !S.jobs.some(j => j.fn), 'no strike on ourselves');
// more power
const run = f => { const t = mk('tiger1', { team: 0, x: 60, z: -250, yaw: 0 }); t.engineOn = true; f(t); t.input.throttle = 1; for (let i = 0; i < 60 * 4; i++) t.update(1 / 60); const v = t.v; game.tanks.pop(); return v; };
{ const a = run(() => {}), n = run(t => { t.nitroT = 5; }), b = run(t => { t.fuelT = 30; }); ok(n > a * 1.05 && b > a * 1.01 && n > b, `speed after 4 s: ${a.toFixed(2)}, with fuel ${b.toFixed(2)}, with nitro ${n.toFixed(2)} m/s`); }
// marks, calls, messages
const E = mk('pz4j', { team: 1, x: 80, z: -60, yaw: 3 }), ai = new AI(game, F); game.ais = [ai]; S.take(P, { k: 'mark', x: E.pos.x, z: E.pos.z, id: E.id }, 'Anda'); ok(S.foe(F) === E && !S.foe(E), 'a marked enemy is the first target of our crews only'); ok(game.spotted.has(E), 'and shows on the map');
S.take(P, { k: 'help', x: P.pos.x, z: P.pos.z }, 'Anda'); ok(ai.help && ai.help.t === P, 'a crew comes when called'); S.take(F, { k: 'chat', i: 2 }, '<b>x'); ok(feed.at(-1).includes(CHAT[2]) && !feed.at(-1).includes('<b>'), 'a message shows, the name is made harmless');
S.scoutT = 25; ok(S.sees(E), 'the drone sees 600 m round'); S.update(26); ok(!S.sees(E), 'then it is gone');
// cruise control and hull lock
P.v = 3; const I = P.input; S.setCruise(1); I.throttle = 0; S.drive(P, { x: 0, y: 0 }); ok(I.throttle === 1, 'cruise ahead'); S.drive(P, { x: 0, y: -1 }); ok(!S.cruise, 'the stick takes over'); S.setCruise(0); I.brake = false; S.drive(P, { x: 0, y: 0 }); ok(I.brake, 'brake until it stands');
S.toggleHull(); I.throttle = I.steer = 1; S.drive(P, { x: 1, y: 1 }); ok(!I.throttle && !I.steer && I.brake, 'the locked hull neither drives nor turns');
// the word on penetration against the real thing: rounds from many sides at several vehicles
let n = 0, good = 0; const cnt = [[0, 0], [0, 0], [0, 0]];
for (const id of ['pz4j', 't34', 'tiger1', 'churchill', 'm36']) for (let a = 0; a < 6.28; a += 0.33) for (const type of ['APFSDS', 'HEAT']) for (const pen of [70, 140, 230]) {
  const t = mk(id, { team: 1, x: 60, z: -250, yaw: 0 }), c = t.root.position.clone().setY(t.root.position.y + 1.25), d = new THREE.Vector3(Math.sin(a), -0.02, Math.cos(a)).normalize(), p0 = c.clone().addScaledVector(d, -12), w = t.penChance(type, pen, p0, d);
  if (w !== null) { const h = t.raycastPlates(p0, d, 80); if (h.length && h[0].plate.type !== 'crew') { const r = t.shellHit({ type, pen, pos: p0, vel: d.clone(), owner: P, hitTanks: new Set() }, p0, d, h[0]), through = r.report.result === 'Tembus' || !!r.report.men; cnt[w][through ? 1 : 0]++; } }
  game.tanks.pop();
}
ok(cnt[2][1] > 30 && cnt[2][0] <= cnt[2][1] * 0.05, `"tinggi": ${cnt[2][1]} through, ${cnt[2][0]} not`); ok(cnt[0][0] > 30 && cnt[0][1] <= cnt[0][0] * 0.05, `"rendah": ${cnt[0][0]} stopped, ${cnt[0][1]} through`); console.log('   "sedang":', cnt[1].join(' / '));
process.exit(process.exitCode || 0);
