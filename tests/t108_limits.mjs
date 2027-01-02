// Strikes are limited in a battle (not in the sandbox), also for the players on the host's machine; a machine gun fired without a pause gets too hot and then
// waits. Run: node tests/t108_limits.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game, THREE } = await setup(), B = await import('../js/builder.js'), { Tank, MG_WAIT, MG_COOL, mgWarm } = await import('../js/tank.js'), { Support, LIMIT } = await import('../js/support.js'); globalThis.document.getElementById = () => null;
const said = []; Object.assign(game, { running: true, clock: 0, msg: t => said.push(t), spotted: new Set(), playerName: () => 'A', crewVoice() {}, view: 'third', terrain: game.world.T, coop: null, sandboxMode: false });
const mk = (id, o) => { const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { load: { APFSDS: 9, HE: 9 }, x: 60, z: -250, yaw: 0, ...o }); t.y = game.world.groundAt(60, -250, 200); t.sync(); game.scene.add(t.root); return t; };
const P = game.player = mk('tiger1', { team: 0, player: true }); game.tanks.push(P); const S = game.support = new Support(game); game.aimPoint = new THREE.Vector3(60, game.world.groundAt(60, -80, 300), -80);
for (const k of ['art', 'air']) { let n = 0; for (let i = 0; i < 6; i++) { S.cd = {}; S.jobs = []; S.use(k); if (S.jobs.length) n++; } ok(n === LIMIT[k] && S.left(k) === 0 && said.at(-1).includes('habis'), `${k}: ${n} in a battle`); }
game.sandboxMode = true; S.cd = {}; S.jobs = []; S.use('art'); ok(S.jobs.length && S.left('art') === null, 'the sandbox has no limit'); game.sandboxMode = false;
const q = Array.from({ length: 5 }, () => S.peerUse(7, 'art')).filter(Boolean).length; ok(q === LIMIT.art && S.peerUse(8, 'art'), 'the host counts for every player'); S.reset(); ok(S.left('art') === LIMIT.art && S.peerUse(7, 'art'), 'a new battle starts afresh');
// without a pause: how long until it is too hot, and how long it then waits
const { GUNS } = await import('../js/design.js'), has = g => Object.keys(B.PRESETS).find(k => B.PRESETS[k].gun && B.PRESETS[k].gun.id === g);
for (const [id, lo, hi] of [['tiger1', 10, 14], ['m3ht', 9, 13], ...['pkt', 'dshk', 'zu23', 'zpu2'].map(g => [has(g), 7, 10])].filter(x => x[0])) for (const fps of [60, 24]) { const t = mk(id, { team: 0 }); let hot = 0, n = 0, wait = 0; for (let i = 0; i < fps * 24; i++) { t.input.mg = true; const was = t.mgAmmo = 2000; t.update(1 / fps); const shot = t.mgAmmo < was; if (!hot && t.mgOver) hot = i / fps; if (!hot && shot) n++; if (hot && !wait && i / fps > hot + 0.3 && shot) wait = i / fps - hot; } ok(hot > lo && hot < hi && Math.abs(wait - MG_WAIT) < 0.5, `${id}, ${fps} pictures a second: too hot after ${hot.toFixed(1)} s (${n} rounds), then ${wait.toFixed(1)} s of waiting`); }
let m = 0; for (const [id, q] of Object.entries(GUNS)) { const r = q.rap; if (!r || r.rk) continue; m++; const net = mgWarm(r.rpm) - MG_COOL; if (net > 1 / 7.5) ok(false, `${id}: too hot after ${(1 / net).toFixed(1)} s`); } ok(m > 10, `${m} automatic guns fire 8 s and more`);
process.exit(process.exitCode || 0);
