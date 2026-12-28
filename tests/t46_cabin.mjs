// The inside of a lorry's cab: drawn from close by, hidden by the setting; the windows are real openings either way closed by glass or a pane
import { setup } from './harness.js';
const { game } = await setup(), THREE = await import('three'), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js'), { S: CFG, PRESETS } = await import('../js/config.js'), { stepCab } = await import('../js/cabin.js');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
ok(Object.values(PRESETS).every(p => p.cabin === 0 || p.cabin === 1) && !PRESETS['Very Low'].cabin && !PRESETS.Low.cabin && PRESETS.High.cabin, 'the light presets hide it');
const vis = t => [t.cab.in.visible, t.cab.glass.visible, t.cab.shut.visible].map(Number).join('');
for (const id of ['arty', 'katyusha', 'bm8', 'bm31', 'malka']) {
  const m = B.builderModel(B.sanitizeBP(B.newBlueprint(id))), t = new Tank(game, m, { team: 0, x: 380, z: 520, yaw: 0, player: true });
  CFG.gfx.cabin = 1; stepCab(t, 10); const a = vis(t); stepCab(t, 200); const b = vis(t); CFG.gfx.cabin = 0; stepCab(t, 10); const c = vis(t); ok(a === '110' && b === '001' && c === '001', id + ' near / far / switched off ' + [a, b, c]);
  // a ray through every window: free in the hull itself, stopped by the pane
  t.root.updateMatrixWorld(true); const R = new THREE.Raycaster(), g = m.parts.cabGlass.geos[0].geo, P = g.attributes.position, N = g.attributes.normal, I = g.index, sh = new THREE.Mesh(m.parts.cabShut.geos[0].geo), hu = new THREE.Mesh(m.parts.hull.geos[0].geo); let n = 0, open = 0, pane = 0, per = (I ? I.count : P.count) / 36;
  const at = i => I ? I.getX(i) : i; for (let w = 0; w < per; w++) { const c0 = new THREE.Vector3(), q = new THREE.Vector3(); for (let i = 0; i < 36; i++) c0.add(q.fromBufferAttribute(P, at(w * 36 + i))); c0.divideScalar(36); const nn = new THREE.Vector3().fromBufferAttribute(N, at(w * 36 + 24)); n++; const tx = new THREE.Vector3(0, 1, 0).cross(nn).normalize(); let f = 0, d = 0; for (const u of [-0.12, 0, 0.12]) { R.set(c0.clone().addScaledVector(nn, 0.04).addScaledVector(tx, u), nn.clone().negate()); R.far = 0.09; if (!R.intersectObject(hu).length) f++; if (R.intersectObject(sh).length) d++; } if (f >= 2) open++; if (d === 3) pane++; } // (a wiper may cross one of the three)
  ok(n >= 4 && open === n && pane === n, id + ' windows ' + [n, open, pane]);
}
process.exit(process.exitCode || 0);
