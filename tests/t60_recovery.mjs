// The recovery vehicles (js/recokit.js, js/recovery.js): shapes and weights, the workshop's choices, the crane lifting and putting down,
// field repair, a wreck wound in and towed, the plough, what others see over the network. Run: node tests/t60_recovery.mjs [id]
import { setup } from './harness.js';
const { game, THREE } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), K = await import('../js/recokit.js'), R = await import('../js/recovery.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('BAD', m); } else console.log(' ok', m); };
Object.assign(game, { mode: 'x', running: true, coop: {}, clock: 0, home: null, removeTank(t) { game.tanks.splice(game.tanks.indexOf(t), 1); } }); const rec = game.recovery = new R.Recovery(game);
const step = s => { for (let i = 0; i < Math.round(s * 60); i++) { for (const t of game.tanks) if (!t.puppet) t.update(1 / 60); rec.update(1 / 60); game.clock += 1 / 60; } };
const make = (bp, x, z, o = {}) => { const V = B.builderModel(B.sanitizeBP(bp)), t = new Tank(game, V, { team: 0, x, z, yaw: 0, load: { APFSDS: 2 }, ...o }); t.y = game.world.groundAt(x, z, 200); t.id = t.id ?? game.tanks.length + 1; t.sync(); game.scene.add(t.root); game.tanks.push(t); return t; };
for (const [id, a, b] of [['bergepz4', 21, 28], ['sdkfz9', 18, 26]].filter(q => !process.argv[2] || q[0] === process.argv[2])) {
  const bp = B.newBlueprint(id), V = B.builderModel(B.sanitizeBP(bp)), m = V.prof.design.stats.massT; ok(m > a && m < b, `${id} ${m.toFixed(1)} t`); ok(V.prof.reco && V.prof.mgun && !V.prof.howitzer, id + ' kind');
  ok(V.prof.crewAt.gunner && V.prof.modules.filter(q => q.crew).length >= 3, id + ' crew'); const s = B.sanitizeBP(bp); ok(JSON.stringify(s) === JSON.stringify(B.sanitizeBP(s)), id + ' stable');
  for (const v of [0, 1]) for (const blade of Object.keys(K.BLADES)) { const q = B.newBlueprint(id); for (const k in K.RECO_LIM) B.setK(q, 'reco.' + k, K.RECO_LIM[k][v]); B.setK(q, 'reco.blade', blade); const W = B.builderModel(B.sanitizeBP(q)); for (const k in W.parts) for (const { geo } of W.parts[k].geos) if (!geo.attributes.position.array.every(Number.isFinite)) ok(false, id + k); if (v && (W.prof.reco.cap !== K.BASE_CAP[id] * 3 || W.prof.design.stats.massT <= m)) ok(false, id + ' options'); if (id === 'bergepz4' && !W.parts.rc_blade !== (blade === 'none')) ok(false, 'plough'); }
  for (const [k, [x, y]] of Object.entries(B.LIMITS)) for (const v of [x, y]) { const q = B.newBlueprint(id); B.setK(q, k, v); try { const W = B.builderModel(B.sanitizeBP(q)); if (!W.prof.reco) ok(false, id + ' lost its crane at ' + k); } catch (e) { ok(false, `${id} ${k} ${v} ${e.message}`); } }
  // --- crane
  const t = make(bp, 400, 300, { player: true }); game.player = t; step(1); const r = t.rc, side = id === 'sdkfz9' ? 0 : 1, at = (x, z) => t.body.localToWorld(new THREE.Vector3(x, 0, z).multiplyScalar(1 / 0.92)), p = side ? at(3.2, 0.6) : at(0.4, -5.4);
  const l = rec.addLoad('engine', p.x, p.z), y0 = l.o.position.y; rec.toggleCrane(t); t.input.throttle = 1; step(9); ok(r.up === 1 && Math.abs(t.v) < 0.1, id + ' crane up, stands still'); t.input.throttle = 0;
  rec.hookKey(t); let hi = 0; for (let i = 0; i < 40; i++) { step(0.5); hi = Math.max(hi, l.o.position.y - y0); } ok(r.load === l && hi > 0.8, `${id} lifts the engine: ${hi.toFixed(2)} m`); r.in.slew = 1; step(2); r.in.slew = 0; ok(Math.hypot(l.o.position.x - p.x, l.o.position.z - p.z) > 1, id + ' swings it round');
  rec.hookKey(t); step(6); ok(!r.load && Math.abs(l.o.position.y - game.world.groundAt(l.o.position.x, l.o.position.z, l.o.position.y + 1)) < 0.05, id + ' puts it down'); rec.loads.length = 0;
  const h = rec.addLoad('weight', p.x, p.z); game.msgs.length = 0; rec.hookKey(t); if (id === 'bergepz4') ok(!r.auto && /Terlalu berat/.test(game.msgs.at(-1)), 'too heavy for 2 t'); else { step(16); ok(r.load === h, 'lifts 4 t'); rec.hookKey(t); step(6); } rec.loads.length = 0;
  // --- repair of a friend within reach
  const f = make(B.newBlueprint('stug3g'), side ? 400 + 3.6 : 400, side ? 302.2 : 300 - 6.9, { yaw: 0 }); f.modules.engine.hp = 0; f.modules.trackL.hp = 0; step(0.5); rec.hookKey(t); ok(!!r.job, id + ' takes the job'); step(30); ok(f.modules.engine.hp > 60 && f.modules.trackL.hp > 60 && !r.job, id + ' friend repaired');
  rec.toggleCrane(t); step(16); ok(r.up === 0 && r.l < 0.4, id + ' crane stowed'); game.tanks.splice(game.tanks.indexOf(f), 1);
  // --- a wreck behind it
  const w = make(B.newBlueprint('tiger1'), 400, 300 - 26, { team: 1, yaw: 0.6 }); w.knockOut('x'); step(0.5); rec.towKey(t); ok(r.tow && r.tow.t === w, id + ' cable on'); step(45); ok(r.tow && r.tow.state === 'tow', `${id} wound in: ${r.tow && r.tow.L.toFixed(1)} m`); const x0 = w.pos.clone(), z0 = t.pos.z; if (t.shift) t.shift(1); t.input.brake = false; t.input.throttle = 1; step(20); t.input.throttle = 0; const gap = r.tow ? rec.stern(t).distanceTo(rec.end(w, r.tow.end)) : 99;
  ok(t.pos.z - z0 > 30 && w.pos.distanceTo(x0) > 30 && gap < 4, `${id} hauls 57 t: ${(t.pos.z - z0).toFixed(0)} m in 20 s, wreck ${w.pos.distanceTo(x0).toFixed(0)} m, gap ${gap.toFixed(1)} m`);
  // --- the network
  const s1 = R.packReco(t), o = make(bp, 420, 300, { team: 0, puppet: true }); o.puppet = true; R.readReco(o, s1, q => game.tanks.find(e => e.id === q)); ok(o.rc.tow && o.rc.tow.t === w, id + ' cable seen by others'); r.want = true; r.up = 1; r.e = 0.9; R.readReco(o, R.packReco(t), () => null); step(2); ok(o.rc.up > 0.9 && Math.abs(o.rc.e - 0.9) < 0.1, id + ' crane seen by others'); for (const s of ['', 'x,y', '1,2', null, '1,1,1,1,1,1,NaN']) R.readReco(o, s, () => null);
  for (const q of [...game.tanks]) q.dispose(); game.tanks.length = 0; rec.clear();
}
console.log(bad ? bad + ' failed' : 'ok recovery'); process.exit(bad ? 1 : 0);
