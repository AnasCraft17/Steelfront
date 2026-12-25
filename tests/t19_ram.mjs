// Ramming damage, the longer hull of a lorry, and the refill at the base. Run: node tests/t19_ram.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), { ramDamage, collideTanks, RAM_MIN } = await import('../js/tank.js');
ok(ramDamage(RAM_MIN, 6e4, 6e4, 1) === 0, 'a slow bump does nothing');
ok(ramDamage(15, 6e4, 6e4, 1) > ramDamage(8, 6e4, 6e4, 1), 'faster = more');
ok(ramDamage(15, 6e4, 6e4, 1) > 2 * ramDamage(15, 6e4, 6e4, 0), 'the one that was hit takes more than the one that drove');
ok(ramDamage(12, 2e4, 6e4, 1) > ramDamage(12, 6e4, 2e4, 1), 'the light one takes more than the heavy one');
const A = game.spawn({ team: 0, x: 380, z: 520, yaw: 0, player: true, load: { APFSDS: 6, HEAT: 3, HE: 2, SMOKE: 1 } }), B = game.spawn({ team: 1, x: 380, z: 529, yaw: Math.PI / 2 }), quiet = new Proxy({}, { get: () => () => {} });
game.step(0.5); let seen = null; game.onRam = (a, b, at, da, db, sh) => { seen = { a, da, db, sh }; };
A.pos.set(380, A.pos.y, 520); B.pos.set(380, B.pos.y, 525.2); A.v = 14; A.vs = B.v = B.vs = 0; collideTanks([A, B], quiet);
ok(seen && seen.sh > 0.95 && seen.db > seen.da && A.v < 14, 'ram seen: ' + (seen && [seen.da, seen.db].map(Math.round)));
B.sync(); B.ramHit(B.pos.clone().addScaledVector(B.right, -1.79), 95, { modules: [] });
ok(Object.values(B.modules).some(m => m.hp < m.max), 'something is damaged');
for (const k in A.ammo) A.ammo[k] = 0; for (const k in A.hullAmmo) A.hullAmmo[k] = 0; A.loaded = A.loading = null;
ok(A.ammoShort() === 12, 'empty: 12 short'); let n = 0; while (A.resupply() && n < 50) n++;
ok(n === 12 && A.ammoShort() === 0 && A.loading, 'filled up again after ' + n + ' rounds, and reloading');
