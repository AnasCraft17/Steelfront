// The Panzer IV Ausf. H as drawn on one sheet, four times: the same tank with other side plates, numbers and gaps. The hull, turret and gear are
// those of pz4j (pack-de.js) and its pixels; what the sheet shows is turned from its own pixels into those. x: [front, rear], u / l: [front, rear] heights
import { GERMAN } from './pack-de.js';
import { V } from './packkit.js';
const J = GERMAN.pz4j, S = 86.6, X = x => 190 + (x - 264) / 0.9476, Y4 = y => 288 + (y - 252) / 0.9476;
const plates = L => { const cut = [], panels = L.map(([x, u, l]) => { const top = Math.min(...u), low = Math.max(...l); cut.push(l.map(v => (low - v) / S)); return [X(x[0]), X(x[1]), Y4(top), Y4(low), (u[0] - top) / S, (u[1] - top) / S]; }); return { t: 5, x: 1.57, panels, cut }; };
// a mark on the plates round the turret: their course is that of the curtain in pz4j.turret
const round = [[1.0, 330], [1.26, 372], [1.33, 422], [1.33, 490]];
const onTurret = (k, kind, x, y, h) => { const z = X(x), i = z < 372 ? 0 : z < 422 ? 1 : 2, [a, b] = [round[i], round[i + 1]], u = (z - a[1]) / (b[1] - a[1]); for (const s of [1, -1]) { const p = V(s * a[0], 0, k.Z(a[1])), q = V(s * b[0], 0, k.Z(b[1])), d = q.clone().sub(p).normalize(), n = V(s * Math.abs(d.z), 0, Math.abs(d.x)), c = p.lerp(q, u).addScaledVector(n, 0.008); c.y = k.Y(Y4(y)); k.mark(kind, c, n, h); } };
const make = (name, L, marks, slots) => ({ ...J, name, h4: true, numbered: marks.some(m => m[0][0] === 'n'), sk: plates(L), tur: { ...J.tur, gun: 115, cup: [0, 476], sec: J.tur.sec.map(q => [...q.slice(0, 6), q[6] + 6]) }, // (the roof and the gun lie lower than on the drawing of the J)
  barrel: [[420, 0.14], [281, 0.14], [280, 0.112], [229, 0.106], [227, 0.076], [74, 0.06]], mant: k => J.mant({ ...k, Y: y => k.Y(y + 8.5) }),
  hull(k, o) { J.hull(k, o); if (!o.skirt) return; const { Z, Y, both, box, add, METAL, DARK } = k, x = 1.57;
    for (const [[a, b], [u, w]] of L) both(s => { for (const q of [a + 9, b - 9]) { const y = Y(Y4(u + (w - u) * (q - a) / (b - a))) - 0.05; add(box(0.05, 0.07, 0.03, s * (x - 0.02), y, Z(X(q)), METAL)); k.rod(V(s * 1.44, Y(X(q) < 212 ? 177 : 143), Z(X(q))), V(s * (x - 0.01), X(q) < 212 ? Y(168) : y, Z(X(q))), 0.011, METAL, 6); k.hex(V(s * (x + 0.012), y, Z(X(q))), V(s, 0, 0), 0.014); } }); // hooks and stays that hold the plates
    for (const [q, y] of slots || []) both(s => add(box(0.016, 0.03, 0.075, s * (x + 0.006), Y(Y4(y)), Z(X(q)), DARK))); },
  turret(k) { J.turret(k); for (const m of marks) onTurret(k, ...m); } });
export const GERMAN3 = {
  pz4h: make('Panzer IV Ausf. H', [[[286, 357], [113, 104.5], [200, 209]], [[361, 446], [104, 100], [210, 214]], [[529, 609], [99, 98], [214, 210]], [[612, 694], [101, 109], [209.5, 190]]], [['cross', 407, 86, 0.3]]),
  pz4h333: make('Panzer IV Ausf. H (333)', [[[243, 286], [144, 115], [164, 197]], [[286.8, 357], [115, 105], [197, 208]], [[357.8, 446], [105, 99], [208, 213]], [[447, 527], [99, 98], [213, 213]], [[528, 610], [98, 98], [213, 211]], [[611, 693], [99, 108], [211, 190]]], [['n333:white', 446, 84, 0.25]]),
  pz4h722: make('Panzer IV Ausf. H (722)', [[[361, 445], [104, 98], [213, 213]], [[529, 612], [98, 98], [211, 211]], [[614, 693], [100, 108], [210, 194]]], [['n722:yellow', 446, 83, 0.25]]),
  pz4h712: make('Panzer IV Ausf. H (712)', [[[234, 284.5], [146, 124], [160, 198]], [[285.5, 357], [123, 112], [201, 211]], [[358, 443], [112, 99], [212, 215]], [[444, 526], [99, 99], [215, 215]], [[527, 609], [99, 102], [215, 212]], [[610, 693], [103, 115], [212, 190]]], [['cross', 396, 87, 0.29], ['n712:edge', 446, 86, 0.23]], [[279, 156], [316, 156], [403, 156], [488, 156], [569, 156], [634, 156], [284, 127], [356, 115], [441, 106], [525, 106], [608, 107]]),
};
