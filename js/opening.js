// The first pictures of a battle. A phone builds a shader program the first time something using it is drawn; a battle needs
// about a hundred of them, and all in one picture that stopped the game for many seconds, with the menu still on the screen and the
// loading screen already gone. So the loading screen stays and every picture shows only a few kinds of things more than the one
// before; the battle stands still until everything has been drawn once.
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap', 'bumpMap'];
const one = m => m.isShaderMaterial || m.isRawShaderMaterial ? m.uuid : [m.type, m.customProgramCacheKey(), MAPS.map(k => m[k] ? 1 : 0).join(''), m.alphaTest > 0, m.transparent, m.side, m.blending, m.vertexColors, m.flatShading, m.fog].join('|');
export const kindOf = o => { const m = o.material, A = o.geometry && o.geometry.attributes || {}, d = o.customDepthMaterial; return (Array.isArray(m) ? m.map(one).join('&') : one(m)) + [o.type, !!o.isInstancedMesh, !!o.instanceColor, A.color ? A.color.itemSize : 0, !!A.uv, !!A.normal, o.castShadow, d ? d.customProgramCacheKey() : ''].join('|'); };

export class Opening {
  constructor(now = () => performance.now()) { this.now = now; this.seen = new Set(); this.keys = new WeakMap(); this.n = 3; this.t0 = now(); this.f = 0; this.done = false; this.off = []; }
  // before the picture: what is not ready yet is left out of it
  hide(scene) {
    const fresh = new Set(), late = this.now() - this.t0 > 40000; let left = 0; const wait = new Set();
    scene.traverseVisible(o => { if (!o.material || !o.layers) return; let k = this.keys.get(o); if (!k) this.keys.set(o, k = kindOf(o)); if (this.seen.has(k)) return;
      if (fresh.has(k) || late || fresh.size < this.n) { fresh.add(k); return; } wait.add(k); this.off.push([o, o.layers.mask]); o.layers.mask = 0; });
    for (const k of fresh) this.seen.add(k); left = wait.size; this.f = Math.max(this.f, this.seen.size / (this.seen.size + left)); this.last = !left; this.t = this.now();
  }
  // after it: everything back as it was; more at a time where the phone is quick, fewer where it is slow
  show() {
    for (const [o, m] of this.off) o.layers.mask = m; this.off.length = 0; const d = this.now() - this.t;
    this.n = d < 50 ? Math.min(12, this.n + 1) : d > 250 ? Math.max(1, this.n >> 1) : this.n; if (this.last) this.done = true;
  }
}
