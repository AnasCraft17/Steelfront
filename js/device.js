// What kind of phone this is: read once from the browser. It sets inner budgets only (how many vehicle models are held at once);
// resolution, textures, shadows and the models' detail stay as the player's own settings say, whatever the phone.
let D = null;
const gpuOf = R => { try { const gl = R.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch (e) { return ''; } };
// 0 weak, 1 middling or unknown, 2 strong: by the maker's own numbering
export function gpuClass(name) {
  const a = /Adreno\D*(\d{3})/i.exec(name); if (a) { const n = +a[1]; return n >= 730 || n >= 800 ? 2 : n < 612 ? 0 : 1; }
  const m = /Mali-([GT])(\d+)/i.exec(name); if (m) { const n = +m[2]; return m[1].toUpperCase() === 'T' ? 0 : n >= 610 || n === 78 || n === 77 ? 2 : n <= 57 ? 0 : 1; } // (G57: Helio G96 to G100, two cores)
  if (/Immortalis|Xclipse/i.test(name)) return 2; if (/PowerVR|GE8\d{3}/i.test(name)) return 0; return 1;
}
export function detect(renderer) {
  const n = typeof navigator !== 'undefined' ? navigator : {}, gpu = renderer ? gpuOf(renderer) : '';
  D = { gpu, cls: gpuClass(gpu), mem: n.deviceMemory || 4, cores: n.hardwareConcurrency || 4, maxTex: renderer ? renderer.capabilities.maxTextureSize : 0, webgl2: renderer ? renderer.capabilities.isWebGL2 : true, w: typeof screen !== 'undefined' ? screen.width : 0, h: typeof screen !== 'undefined' ? screen.height : 0 };
  return D;
}
export const device = () => D || detect(null);
// the graphics a new player starts with. The memory says little: a Helio G99 often has 8 GB and a small GPU
export const startPreset = (mobile, mem, cls) => !mobile ? 'High' : cls === 0 ? mem >= 6 ? 'Low' : 'Very Low' : mem >= 6 ? 'Medium' : mem >= 4 ? 'Low' : 'Very Low';
export function probeGpu() { try { const c = document.createElement('canvas'); c.width = c.height = 1; const gl = c.getContext('webgl'), n = gpuOf({ getContext: () => gl }), x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return gpuClass(n); } catch (e) { return 1; } }
// a weak GPU under graphics too heavy for it: worth one question
export const tooHeavy = (g, d = device()) => d.cls === 0 && (g.post > 0 || g.shadows > 0 || g.grass > 0 || g.terrainStep < 2);
// vehicle types the AI brings to one battle. (a browser never tells more than 8 GB)
export const rosterSize = (d = device()) => d.mem >= 8 ? 20 : d.mem >= 6 ? 16 : 12;
