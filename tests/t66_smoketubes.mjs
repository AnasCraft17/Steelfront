// The smoke tubes stand clear of each other. Run: node tests/t66_smoketubes.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
await setup(); const THREE = await import('three'), { smokeBank } = await import('../js/mounts.js'), V = (x, y, z) => new THREE.Vector3(x, y, z);
for (const [name, s, o] of [['Anoa station', 1, {}], ['Anoa station, other side', -1, {}], ['Anoa roof', 1, { len: 0.19 }], ['Kalajengking', -1, { n: 4 }]]) {
  const R = []; smokeBank({ PAINT: 0, METAL: 1, DARK: 2, add() {}, ob() {}, hex() {}, rod(a, b, r) { R.push([a, b, r]); }, cylN() {} }, V(0, 0, 0), s, o);
  let gap = 9; for (let i = 0; i < R.length; i++) for (let j = 0; j < i; j++) for (let p = 0; p <= 20; p++) for (let q = 0; q <= 20; q++) gap = Math.min(gap, R[i][0].clone().lerp(R[i][1], p / 20).distanceTo(R[j][0].clone().lerp(R[j][1], q / 20)) - 2 * (R[i][2] + 0.007));
  ok(R.length === (o.n || 3) && gap > 0.001, `${name}: ${R.length} tubes, ${(gap * 100).toFixed(1)} cm of air between their bands`);
  ok(R.every(([a, b]) => b.y > a.y && b.z > a.z && (b.x - a.x) * s > 0), `${name}: all point forward, up and outward`);
}
process.exit();
