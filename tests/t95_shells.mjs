// Kinds of rounds (js/shells.js): what each gun may fire, and that they really act differently on a tank
import { setup } from './harness.js';
const { game, terrain } = await setup(), THREE = await import('three'), B = await import('../js/builder.js'), { Tank, AMMO } = await import('../js/tank.js'), K = await import('../js/shells.js'), { GUNS } = await import('../js/design.js'), { roundInfo, buildRound } = await import('../js/rounds.js');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
terrain.h.fill(20); game.hitReport = () => {}; game.playerHit = () => {};
const mk = (id, kinds, x = 380, f) => { const bp = B.newBlueprint(id); if (f) f(bp); const g = bp.gun.id; const t = new Tank(game, B.builderModel(B.sanitizeBP(bp)), { team: x > 400 ? 1 : 0, x, z: 520, yaw: 0, player: x <= 400, kinds: kinds && { [g]: kinds } }); t.y = game.world.groundAt(x, 520); t.sync(); t.root.updateMatrixWorld(true); return t; };
const ids = (M, k) => K.kindsFor(M, k).map(e => e.id || '-').join(' ');
const tiger = mk('tiger1'), har = mk('harimau'), abr = mk('abrams2000'), bm = mk('katyusha'), how = mk('arty');
for (const [n, t] of Object.entries({ tiger, har, abr, bm, how })) console.log(n, K.gunIdOf(t.M), ['APFSDS', 'HEAT', 'HE', 'SMOKE'].map(k => ids(t.M, k)).join(' | '));
ok(/apcr/.test(ids(tiger.M, 'APFSDS')) && !/du|rod/.test(ids(tiger.M, 'APFSDS')), 'an old gun fires APCR, no darts'); ok(/du rod/.test(ids(abr.M, 'APFSDS')) && !/apcr/.test(ids(abr.M, 'APFSDS')), 'a smooth-bore fires darts'); ok(['APFSDS', 'HEAT', 'HE'].every(k => ids(bm.M, k) === '-'), 'rocket lorry: no choice');
ok(K.validKind(tiger.M, 'APFSDS', 'du') === '' && K.validKind(tiger.M, 'APFSDS', 'xx') === '', 'a kind the gun has not is refused');
// numbers
const A = (t, k, id) => { t.kinds[k] = id; t.loaded = t.loading = null; const a = t.ammoNow(k); return { a, v: t.vMul(k), p: d => a.pen(d) }; };
{ const s = A(tiger, 'APFSDS', ''), c = A(tiger, 'APFSDS', 'apcr'); ok(s.a === AMMO.APFSDS, 'standard = unchanged'); ok(c.v > s.v * 1.15 && c.p(100) > s.p(100) * 1.3 && c.p(2000) / c.p(100) < s.p(2000) / s.p(100) * 0.75, 'APCR: faster, pierces near, fades far'); }
// the breech: the kind stays what was loaded; loading time
{ const t = mk('abrams2000', { APFSDS: 'du' }); ok(t.shIn === 'du' && t.loading === 'APFSDS', 'chosen kind is loaded first'); const r0 = t.reloadDuration(); t.shIn = ''; ok(r0 > t.reloadDuration() * 1.05, 'uranium takes longer'); t.shIn = 'du'; t.loaded = 'APFSDS'; t.loading = null; t.kinds.APFSDS = ''; ok(t.kindNow('APFSDS') === 'du', 'what is in the gun stays');
}
for (const [type, kind] of [['APFSDS', 'apcr'], ['HE', 'can'], ['HE', 'air'], ['HE', 'hesh']]) { const t = mk('tiger1', { [type]: kind }), L = game.ballistics.list; game.tanks.length = 0; game.tanks.push(t); game.player = t; game.lasedRange = 300; L.length = 0; t.selAmmo = type; t.manualReload(); t.reloadT = 0.01; const seen = []; for (let i = 0; i < 90 && !seen.length; i++) { t.input.fire = i > 20; t.update(1 / 60); seen.push(...L); }
  ok(kind === 'can' ? seen.length >= 10 && seen.every(p => p.type === 'MG') : seen.length === 1 && seen[0].sh.startsWith(kind) && (kind !== 'air' || seen[0].fuse === 298), kind + ' leaves the real gun (' + seen.length + ', ' + (seen[0] && seen[0].sh) + ')'); }
game.lasedRange = 0;
// flight and strike: the real shell against a real side
const shoot = (tgt, type, sh, cal, o = {}) => { const c = tgt.root.position, from = new THREE.Vector3(c.x + (o.r || 60), c.y + (o.y || 1.25), c.z + (o.z || 0)), own = o.own || har, p = game.ballistics.spawn(own, type, from, new THREE.Vector3(c.x - from.x, c.y + (o.y || 1.25) - from.y, 0).normalize().multiplyScalar(AMMO[type].v0 * (K.kindOf(type, sh)?.v || 1)), false, sh); let n = 0; while (p.alive && n++ < 400) game.ballistics.step(p, 1 / 120); return p; };
const sum = t => Object.values(t.modules).reduce((a, m) => a + Math.max(0, m.hp), 0);
const many = (id, type, sh, n = 14, o = {}) => { let dmg = 0, fire = 0, trk = 0; for (let i = 0; i < n; i++) { game.tanks.length = 0; const t = mk(id, null, 420, o.f); game.tanks.push(t); const h0 = sum(t); shoot(t, type, sh, 0, o); dmg += h0 - sum(t); if (t.fire) fire++; trk += 200 - Math.max(0, t.modules.trackL.hp) - Math.max(0, t.modules.trackR.hp); } return { dmg: Math.round(dmg / n), fire, trk: Math.round(trk / n) }; };
const R = {}; for (const [k, type, sh] of [['ap', 'APFSDS', 'ap'], ['std', 'APFSDS', ''], ['aphe', 'APFSDS', 'aphe'], ['apds', 'APFSDS', 'apds'], ['hesh', 'HE', 'hesh'], ['he', 'HE', ''], ['delay', 'HE', 'delay'], ['air', 'HE', 'air'], ['wp', 'SMOKE', 'wp']]) R[k] = many('tiger1', type, sh, 12, { own: tiger });
for (const k of ['hesh', '']) R['tur_' + (k || 'he')] = many('tiger1', 'HE', k, 10, { own: tiger, y: 2.3, z: 0.1 });
console.log(JSON.stringify(R)); ok(R.tur_hesh.dmg > R.tur_he.dmg * 1.3, 'a squash head hurts the men behind the turret wall'); ok(R.aphe.dmg > R.apds.dmg, 'APHE does more harm inside than APDS'); ok(R.wp.dmg > 20, 'phosphorus scorches'); ok(R.air.trk > 0, 'air burst harms the tracks');
// what a howitzer, a rocket lorry or a stored choice for another gun gets: nothing odd
ok(Object.values(K.chosen(bm.M, { m13: { HE: 'air' } })).every(v => v === ''), 'rocket lorry ignores a stored kind'); ok(how.kinds.HE === '' && K.chosen(how.M, { how155: { HE: 'air', APFSDS: 'ap' } }).HE === 'air' && K.chosen(how.M, { how155: { APFSDS: 'ap' } }).APFSDS === '', 'howitzer: only HE and smoke kinds');
// every kind has a picture for the hit camera and a name
let n = 0; for (const [type, L] of Object.entries(K.KINDS)) for (const id of Object.keys(L)) { if (type === 'SMOKE' || id === 'can') continue; const g = Object.keys(GUNS).find(q => GUNS[q].cal >= 15 && !GUNS[q].base && !GUNS[q].rk && !GUNS[q].mis && L[id].ok({ ...GUNS[q], era: GUNS[q].era || '' })); const s = { g, t: type, s: id }, b = buildRound(s); ok(g && b.len > 0 && roundInfo(s).name.includes(L[id].s), id + ' ' + g + ' ' + roundInfo(s).name); n++; }
// network: what is sent is what flies
{ const ev = []; game.coop = { active: true, client: true, onSpawnProjectile: (...a) => ev.push(a) }; game.ballistics.spawn(tiger, 'APFSDS', new THREE.Vector3(380, 50, 520), new THREE.Vector3(0, 0, 700), true, 'aphe'); ok(ev[0] && ev[0][5] === 'aphe', 'kind goes over the network'); game.coop = null; }
process.exit(process.exitCode || 0);
