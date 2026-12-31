// What kind of phone this is: read once from the browser. It sets inner budgets only (how many vehicle models are held at once);
// resolution, textures, shadows and the models' detail stay as the player's own settings say, whatever the phone.
let D = null;
const gpuOf = R => { try { const gl = R.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch (e) { return ''; } };
// 0 weak, 1 middling or unknown, 2 strong: by the maker's own numbering
export function gpuClass(name) {
  const a = /Adreno\D*(\d{3})/i.exec(name); if (a) { const n = +a[1]; return n >= 730 || n >= 800 ? 2 : n < 612 ? 0 : 1; }
  const m = /Mali-([GT])(\d+)/i.exec(name); if (m) { const n = +m[2]; return m[1].toUpperCase() === 'T' ? 0 : n >= 610 || n === 78 || n === 77 ? 2 : n <= 52 ? 0 : 1; }
  if (/Immortalis|Xclipse/i.test(name)) return 2; if (/PowerVR|GE8\d{3}/i.test(name)) return 0; return 1;
}
export function detect(renderer) {
  const n = typeof navigator !== 'undefined' ? navigator : {}, gpu = renderer ? gpuOf(renderer) : '';
  D = { gpu, cls: gpuClass(gpu), mem: n.deviceMemory || 4, cores: n.hardwareConcurrency || 4, maxTex: renderer ? renderer.capabilities.maxTextureSize : 0, webgl2: renderer ? renderer.capabilities.isWebGL2 : true, w: typeof screen !== 'undefined' ? screen.width : 0, h: typeof screen !== 'undefined' ? screen.height : 0 };
  return D;
}
export const device = () => D || detect(null);
// vehicle types the AI brings to one battle. (a browser never tells more than 8 GB)
export const rosterSize = (d = device()) => d.mem >= 8 ? 20 : d.mem >= 6 ? 16 : 12;
