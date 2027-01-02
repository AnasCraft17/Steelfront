// How each engine sounds. Eleven pairs of recordings (tools/build_engines.py), one per kind of engine, and per engine its own pitch, weight and tone:
// k = kind, p = pitch against the recording, hz = where its body rings, b = bass (dB), t = tone at hz (dB), r = how far the pitch climbs from idle to full speed
// (sources: cylinders and rated speed give the firing rate, cylinder size the bass). No DOM, no Web Audio here.
export const KINDS = { // hr: tone of the running recording against the idle one, r: usual climb of the pitch, g: loudness of the two recordings (dB)
  leo: { files: ['assets/audio/engine_idle.ogg', 'assets/audio/engine_run.ogg'] }, // Leopard 2, with the game's own old pitch rule
  radial: { hr: 1.80, r: 2.5, g: [4, 2] }, v12p: { hr: 1.48, r: 2.5, g: [1, -3] }, v8: { hr: 1.45, r: 2.6, g: [5, -2] }, i6: { hr: 1.95, r: 2.7, g: [-1, -1] }, boxer: { hr: 2.52, r: 3, g: [0, -1] }, d6: { hr: 1.95, r: 2.3, g: [3, 1] }, v2: { hr: 2.43, r: 2.5, g: [4, 2] }, two: { hr: 2.19, r: 2.4, g: [1, 1] }, air: { hr: 1.9, r: 2.2, g: [4, 3] }, small: { hr: 2, r: 2.8, g: [1, -1] }, turbine: { hr: 1.45, r: 1.5, g: [4, 2] },
};
const e = (k, p, hz, b, t, r) => ({ k, p, hz, b, t, r: r || KINDS[k].r });
export const ENGINE_SND = {
  p4hd: e('boxer', 1.12, 900, -4, 3), rootes: e('i6', 1.0, 700, -2, 2), gmc270: e('i6', 0.9, 480, 1, 4), vw5t: e('small', 1.2, 1300, -5, 3), horch35: e('v8', 1.18, 950, -4, 3), p12h: e('boxer', 1.3, 620, 0, 4),
  man220: e('d6', 1.06, 900, -1, 2), midr: e('d6', 1.18, 1250, -1, 4), c7: e('d6', 1.1, 1500, 0, 5), sy31: e('d6', 0.9, 620, 3, 3), white160: e('i6', 0.95, 560, 0, 3),
  bf12: e('air', 1.12, 1100, 1, 3), tatra103: e('air', 1.25, 1400, -3, 3), avds2: e('air', 0.88, 520, 4, 3), avds9: e('air', 0.95, 760, 4, 5),
  r975: e('radial', 1.0, 420, 2, 3), g200: e('radial', 0.86, 300, 5, 4),
  gm6046: e('two', 0.95, 700, 1, 3), dd8v71: e('two', 1.12, 1050, 1, 4),
  gaf: e('v8', 0.88, 420, 3, 4), gaa: e('v8', 0.92, 420, 3, 4), spa15tb: e('v8', 1.06, 640, 0, 2),
  v2: e('v2', 0.95, 480, 2, 3), v2k: e('v2', 1.0, 560, 2, 3), d12a: e('v2', 1.02, 700, 2, 3), v44: e('v2', 0.97, 660, 2, 3), v54: e('v2', 1.03, 760, 2, 3), v55: e('v2', 1.06, 880, 2, 4), v11: e('v2', 0.92, 600, 3, 4), v84b: e('v2', 1.1, 1100, 3, 5), v92: e('v2', 1.15, 1350, 4, 6), dg8m: e('v2', 1.24, 380, 4, 5), mb517: e('v2', 0.84, 330, 5, 5),
  b80: e('i6', 0.98, 560, 1, 3), gaz41: e('v8', 1.12, 820, -2, 3),
  gm87: e('i6', 1.26, 880, 1, 3), laf80: e('i6', 0.78, 380, 2, 3), bus80: e('i6', 1.04, 560, -1, 3),
  c13: e('d6', 1.0, 900, 1, 3), yamz238: e('d6', 1.05, 1100, -1, 4), d9b: e('d6', 1.1, 900, 1, 3), yamz8492: e('d6', 0.9, 760, 1, 4), kamaz740: e('d6', 1.02, 1000, 0, 3), tatra12: e('air', 0.92, 900, -2, 3),
  d6pick: e('d6', 1.22, 1050, 1, 3), d4pick: e('d6', 1.34, 1300, -2, 3),
  gm62: e('d6', 1.24, 1100, 0, 3),
  dd6v53: e('two', 1.2, 1200, -1, 4), zf10: e('air', 0.98, 640, 3, 4), ren307: e('i6', 0.82, 380, 4, 3),
  hl42: e('i6', 1.12, 820, -3, 3), hl62: e('i6', 1.06, 740, -2, 3), meteor: e('v12p', 1.0, 420, 3, 4), hl85: e('v12p', 1.3, 1000, -3, 3), hl108: e('v12p', 1.2, 820, -2, 3), hl120: e('v12p', 1.15, 700, -1, 3), hl230: e('v12p', 1.06, 520, 2, 4), hl230z: e('v12p', 0.98, 400, 4, 5), bedford: e('v12p', 0.84, 360, 3, 3, 2.1),
  hl116: e('i6', 1.08, 460, 3, 4), praga150: e('i6', 0.86, 420, 2, 3), praga: e('i6', 0.88, 420, 2, 3), hotch: e('i6', 1.04, 620, 0, 3),
  jxd: e('i6', 1.02, 640, -2, 3), l8v: e('v8', 1.1, 720, -1, 3), spa228: e('v8', 0.96, 480, 2, 3), mb503: e('v12p', 0.84, 320, 5, 4), k60gt: e('turbine', 0.86, 1300, 3, 3),
  k60: e('two', 1.06, 860, 0, 4), l12150: e('v2', 1.02, 740, 2, 3), v2is: e('v2', 0.96, 560, 3, 4),
  mtu8v: e('leo', 1.12, 1300, -1, 3), mb873: e('leo', 1, 800, 0, 0), agt1500: e('turbine', 1.0, 1800, 1, 3),
};
export const gainOf = k => (KINDS[k].g || [0, 0]).map(d => Math.pow(10, d / 20));
export const soundOf = id => ENGINE_SND[id] || ENGINE_SND.mb873;
export const filesOf = k => KINDS[k].files || [`assets/audio/engines/${k}_lo.ogg`, `assets/audio/engines/${k}_hi.ogg`];
// rpm 0..1 (0.3 = idle) -> [share of the running recording, speed of the idle one, speed of the running one]
export function mixOf(S, rpm) {
  const x = Math.min(1, Math.max(0, (rpm - 0.32) / 0.5)), K = KINDS[S.k]; if (!K.hr) return [x, S.p * (1 + (rpm - 0.3) * 0.7), S.p * (0.74 + rpm * 0.45)];
  const p = S.p * Math.max(0.55, 1 + (S.r - 1) * (rpm - 0.3) / 0.7); return [x, p, p / K.hr];
}
