// The Jagdpanzer E-100 in its three shapes, and the machine gun against a gun barrel: every round scars it, a long burst wrecks it, a tank so disarmed
// cannot fire until it is repaired; the mantlet and the armour still stop rifle rounds. Run: node tests/t83_e100.mjs
import { setup } from './harness.js';
const { game, THREE } = await setup(), { Tank } = await import('../js/tank.js'), B = await import('../js/builder.js'), P = await import('../js/pack.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', m); };
const mk = (id, o) => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { yaw: 0, team: 1, ...o }); t.y = game.world.groundAt(o.x, o.z, 200); t.sync(); game.scene.add(t.root); game.tanks.push(t); t.root.updateMatrixWorld(true); return t; };
const drop = t => { game.tanks.splice(game.tanks.indexOf(t), 1); game.scene.remove(t.root); };
for (const id of ['jgpze100', 'jgpze100a', 'jgpze100b']) { const p = P.PACK[id], V = B.builderModel(B.sanitizeBP(B.newBlueprint(id))), s = V.prof.design.stats, t = P.PACK_T[id]; ok(s.massT > 105 && s.massT < 145, `${id} ${s.massT.toFixed(0)} t`); ok(p.gun === 'stuk170' && V.prof.travLim > 0, 'the 17 cm gun, traverse limited by the casemate'); const L = B.LIMITS; ok(t.Lf <= L['tur.Lf'][1] && t.Lr <= L['tur.Lr'][1] && t.H <= L['tur.H'][1], `casemate as drawn (${t.Lf}, ${t.Lr}, ${t.H})`); ok(V.parts.port, 'a port for the spent cases'); }
// a burst of the coaxial gun: rounds straight across the barrel
const me = mk('m1', { x: 440, z: 300, team: 0, player: true }); game.player = me;
const shoot = (t, own, at, n, pen = 14) => { let k = 0, said = 0; for (; k < n && t.modules.barrel.hp > 0; k++) { const from = at.clone().add(new THREE.Vector3(6, 0, 0)), dir = at.clone().sub(from).normalize(), h = t.raycastPlates(from, dir, 80)[0], r = h && t.shellHit({ type: 'MG', pen, owner: own, vel: dir.clone().multiplyScalar(800), pos: from }, from, dir, h); if (r && r.report && r.report.mgTrack) said++; } return { k, said }; };
const onBarrel = t => t.muzzleWorld().addScaledVector(t.gunDirWorld(), -1.2);
for (const id of ['t72', 'jgpze100', 'tiger1']) { const t = mk(id, { x: 400, z: 300, load: { APFSDS: 10, HE: 10 } }), a = onBarrel(t); let r = shoot(t, me, a, 10); const h = t.modules.barrel.hp; ok(h < 100 && h > 75, `${id}: ten rounds leave the barrel at ${h.toFixed(0)}%`); ok(t.canFire() || !t.loaded, 'it still fires');
  r = shoot(t, me, a, 300); ok(t.modules.barrel.hp <= 0 && r.k > 50 && r.k < 120, `${r.k + 10} rounds wreck it`); ok(r.said >= 3 && r.said <= 5, `reported in steps (${r.said})`); t.loaded = 'APFSDS'; ok(!t.canFire(), 'it cannot fire'); ok(t.alive && t.modules.breech.hp === 100, 'nothing else is harmed'); t.finishRepair(); ok(t.modules.barrel.hp > 0 && t.canFire(), 'after repair it fires again'); drop(t); }
// armour stops them
{ const t = mk('t72', { x: 400, z: 300 }), side = t.root.localToWorld(new THREE.Vector3(0, 1.1, 0)); shoot(t, me, side, 60); ok(t.modules.barrel.hp === 100 && t.alive, 'rounds on the hull do nothing to the gun'); drop(t); }
if (!bad) console.log('ok e100'); process.exit(bad ? 1 : 0);
