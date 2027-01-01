// How well a tank's paint matches the ground it stands on (0 = stands out, 1 = blends in). The AI uses it: a
// well matched, still tank that has not fired is spotted later and from closer. The garage shows it per terrain.
// typical colour of each surface as seen from a distance (sRGB 0..1); index = SURF index in terrain.js
export const GROUND = [
  { name: 'Rumput/hutan', c: [0.36, 0.42, 0.24] }, { name: 'Aspal', c: [0.29, 0.29, 0.28] }, { name: 'Pasir', c: [0.76, 0.67, 0.49] },
  { name: 'Lumpur', c: [0.35, 0.29, 0.21] }, { name: 'Batu', c: [0.48, 0.46, 0.43] }, { name: 'Beton/kota', c: [0.64, 0.63, 0.61] }, null,
  { name: 'Jalan tanah', c: [0.47, 0.40, 0.30] },
];
const PLAIN = { desert: '#93805a', nato: '#62704a', urban: '#7d7f80', winter: '#c8ccce', enemy: '#5c5f48' };
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
// colours of the paint with their share of the surface (pattern colour A covers most of it)
export function paintColours(paint, camo) {
  const l = Math.min(1.6, Math.max(0.5, +(paint && paint.lum) || 1)); if (l !== 1) { const k = Math.pow(l, 1 / 2.2); return paintColours({ ...paint, lum: 1 }, camo).map(([c, w]) => [c.map(v => Math.min(1, v * k)), w]); } // (lightened or darkened in the garage)
  if (paint && paint.pattern && paint.pattern !== 'none' && paint.cols) return paint.cols.map((c, i) => [hex(c), [0.5, 0.28, 0.22][i]]);
  return [[hex(PLAIN[camo] || PLAIN.desert), 1]];
}
// match of a paint against one ground colour: colour distance (weighted RGB) of each paint colour, plus a bonus
// when the pattern's light/dark spread breaks up the outline (a plain coat gets none)
export function matchColour(cols, g) {
  // at spotting distances the pattern blends into its mean colour: compare that (mostly), and each colour a little
  const m = [0, 0, 0]; for (const [c, w] of cols) for (let k = 0; k < 3; k++) m[k] += c[k] * w;
  const dist = c => { const dr = c[0] - g[0], dg = c[1] - g[1], db = c[2] - g[2]; return Math.sqrt(2 * dr * dr + 4 * dg * dg + 3 * db * db) / 3; };
  let d = dist(m) * 0.75; for (const [c, w] of cols) d += w * dist(c) * 0.25;
  const lum = cols.map(([c]) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11), spread = cols.length > 1 ? Math.max(...lum) - Math.min(...lum) : 0;
  return Math.max(0, Math.min(1, 1 - d / 0.22 + Math.min(0.15, spread * 0.5)));
}
// per-terrain list for the garage
export function matchTable(paint, camo) { const cols = paintColours(paint, camo); return GROUND.map((g, i) => g && [g.name, matchColour(cols, g.c), i]).filter(Boolean); }
// match where the tank is now: ground sampled in a 12 m ring, cached for a second
export function camoMatch(tank, world) {
  const now = performance.now();
  if (tank._cm && now - tank._cm.t < 1000) return tank._cm.v;
  const T = world.T, cols = paintColours(tank.paint, tank.camo), acc = [0, 0, 0]; let n = 0;
  for (let k = 0; k < 9; k++) {
    const a = k * 0.698, r = k ? 12 : 0, s = T.surfaceAt(tank.pos.x + Math.cos(a) * r, tank.pos.z + Math.sin(a) * r), g = GROUND[s]; if (!g) continue;
    acc[0] += g.c[0]; acc[1] += g.c[1]; acc[2] += g.c[2]; n++;
  }
  const v = n ? matchColour(cols, acc.map(x => x / n)) : 0;
  tank._cm = { t: now, v }; return v;
}
