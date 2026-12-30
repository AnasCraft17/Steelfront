// Where the old buildings of oldkit.js stand on the three maps: [model, x, z, turn in degrees, how far (m) the spot may move].
// They are placed after everything else, so that nothing that stood there before has to move for them.
import { AREAS, LAYOUT, fieldAt } from './terrain.js';
import { MAP_ID } from './maps.js';
const at = id => AREAS.find(a => a.id === id), near = (id, ...L) => { const A = at(id); return L.map(([k, x, z, a, R]) => [k, A.x + x, A.z + z, a, R]); };
const SITES = {
  lembah: () => [
    ...near('industry', ['o-works', -90, 110, 0, 150], ['h-frame', 110, 90, 90, 140], ['o-plant', 60, -140, 180, 170], ['h-hangar3', -130, -30, 90, 220]),
    ...near('base', ['h-hangar1', 70, 95, 180, 120], ['h-power', -120, 40, 0, 150]), ...near('airfield', ['h-hangar2', -20, -75, 0, 130], ['h-hangar1', 80, -60, 0, 130], ['h-hangar2', -80, 80, 180, 150]),
    ...near('city', ['o-school', -150, 160, 0, 170], ['o-shop1', 60, 130, 0, 150], ['o-shop2', -130, -60, 90, 170], ['h-frame', 200, 150, 0, 170], ['o-shop1', -60, -140, 180, 150]),
    ...near('east', ['o-school', -150, 170, 0, 260], ['o-shop2', -60, 60, 0, 150], ['h-power', -210, -150, 0, 260], ['o-shop1', 70, -50, 90, 150]), ...near('south', ['o-plant', -140, 100, 0, 170], ['o-works', 140, -90, 90, 170], ['o-shop1', -50, -60, 0, 150], ['o-shop2', 70, 60, 180, 150]),
    ...near('village', ['o-cottage', 40, 60, 0, 90], ['o-cottage', -60, -30, 90, 90], ['h-hangar3', 100, -80, 0, 240]), ...near('village2', ['o-cottage', 30, -50, 180, 90], ['o-cottage', -40, 50, 0, 90], ['h-frame', 100, 90, 90, 130]), ...near('village3', ['o-cottage', 40, 40, 90, 90], ['o-cottage', -50, -40, 0, 90], ['o-works', -110, 80, 0, 150])],
  kota: () => [
    ...near('works', ['o-works', -60, 60, 0, 170], ['h-hangar3', 20, -110, 90, 200], ['o-plant', 110, 90, 0, 200]), ...near('base', ['h-frame', 60, 70, 0, 170], ['h-power', 90, -60, 0, 200]), ...near('west', ['o-school', -110, 60, 90, 200], ['o-cottage', -150, -60, 0, 170], ['o-cottage', -170, 90, 90, 170], ['h-frame', -160, 160, 0, 190]),
    ...near('city', ['o-shop1', -40, 30, 0, 170], ['o-shop2', 60, -50, 90, 190], ['o-shop1', 90, 110, 90, 190]), ...near('east', ['h-power', 130, 60, 0, 200], ['o-shop2', 40, 60, 0, 190], ['o-school', 160, -110, 0, 200], ['h-hangar3', 140, 170, 0, 200]), ...near('southtown', ['o-shop2', -60, 70, 0, 190], ['o-works', 110, 120, 90, 200], ['o-plant', 170, 30, 90, 220]),
    ['h-hangar2', 560, 250, 0, 330], ['h-hangar1', 560, 380, 90, 330], ['h-hangar2', 640, 80, 0, 330], ['h-hangar1', -520, 160, 0, 330], ['o-cottage', -560, 40, 90, 250], ['o-cottage', -430, 330, 0, 250], ['h-hangar3', -600, 260, 90, 330]],
  danau: () => [
    ...near('village', ['o-cottage', 60, -70, 15, 90], ['o-cottage', -80, 40, 100, 90], ['o-shop1', -40, -60, 5, 120], ['o-shop2', 90, 60, 95, 150], ['o-school', -120, -40, 10, 190]), ...near('farm', ['o-cottage', -40, 70, -20, 90], ['h-hangar3', 90, 60, 60, 170]),
    ...near('sawmill', ['o-works', 70, -70, 12, 180], ['h-frame', -90, 60, 95, 180], ['h-garage', 80, 20, 100, 200], ['h-power', 110, 60, 20, 220]), ...near('mill', ['o-cottage', -50, 60, 40, 90]), ...near('ruin', ['o-plant', 70, 90, 25, 220], ['o-school', -90, 80, -15, 220]),
    ['h-hangar2', -480, 30, 15, 260], ['h-hangar1', -400, 90, 110, 260], ['h-hangar1', 640, -30, 70, 260], ['h-hangar2', 430, 10, 0, 260], ['h-frame', -480, 40, 30, 300], ['h-hangar3', 560, 530, 75, 230], ['o-works', -150, -480, 40, 230], ['o-shop1', -90, 735, 5, 200], ['o-cottage', 262, 560, -30, 160], ['o-cottage', 300, -720, 60, 160]],
};
export function oldSites(world) {
  const S = LAYOUT ? LAYOUT.START : null, keep = S ? [S.free, S.survival, S.menu, ...S.teams, ...S.combat.flat()] : [[14, 30], [430, 12], [-480, -24], [12, -440], [-14, 440], [60, 40]], lost = world.oldLost = [];
  for (const [k, x, z, deg, R] of (SITES[MAP_ID] || SITES.lembah)()) {
    const o = world.mb.place(k, x, z, deg * Math.PI / 180, { gap: 5, R, road: 2.5, flat: 1.7, ok: (X, Z, r) => !keep.some(p => p && Math.hypot(p[0] - X, p[1] - Z) < r + 22) && !(LAYOUT && LAYOUT.WILD && fieldAt(X, Z)) }); if (!o) lost.push([k, x, z]);
  }
}
