// The open weapons' own mounts, lent to any other vehicle: a ZU-23 taken from its pick-up stands on the same carriage on a lorry or a tank hull.
import * as THREE from 'three';
import { PACK } from './pack.js';
// whose mount it is where several vehicles carry the weapon
const FROM = { zu23: 'tekzuf', m40rr: 'tek106', hb50: 'vab' };
let KITS = null;
export function kitOf(gun) {
  if (!KITS) { KITS = {}; for (const id in PACK) { const n = PACK[id].nt; if (!n || !n.gun || n.f88 && n.gun !== 'm40rr' || !n.f88 && !n.geo) continue; if (!KITS[n.gun] || FROM[n.gun] === id) KITS[n.gun] = n; } }
  return KITS[gun] || null;
}
// how high its pivot stands over the floor it is bolted to (metres): from the mount itself
const HIGH = new Map(), B = new THREE.Box3();
export function mountH(Q, nt) {
  if (!nt.geo) return 0; if (HIGH.has(nt)) return HIGH.get(nt); let lo = 0; const M = nt.geo(Q, { kind: 'hatch', x: 0, y: 0, z: 0, r: nt.r || 0 }, -1);
  for (const g of [...(M.fixed || []), ...(M.turn || [])]) { B.setFromBufferAttribute(g.attributes.position); lo = Math.min(lo, B.min.y); } HIGH.set(nt, -lo); return -lo;
}
