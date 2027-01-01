// Shader warm-up. The phone builds a shader program the first time something using it is drawn, which stops the picture for a
// moment, and three.js throws a program away with the last material that uses it: the glowing trail of a round was built
// anew for every shot. So while a battle loads, one invisibly small sample of everything that turns up later (tracers,
// trails, shot marks, broken tracks, falling trees and lamps, wrecked cars, rubble, the other tanks) is drawn once, together
// with the real picture (same lights, shadows and output), and the samples are kept so that their programs stay.
import * as THREE from 'three';
import { drawGeo } from './lod.js';
import { chainSample } from './trackstrip.js';
import { steelFrag } from './tank.js';

export class Warm {
  constructor(g) { this.g = g; this.n = 0; this.keep = []; }
  start() { // at the start of a battle
    this.stop(); for (const t of this.tex || []) t.dispose(); this.tex = []; const g = this.g, w = g.world, fx = g.fx, G = this.group = new THREE.Group(), seen = new Set(); G.name = 'warm'; G.scale.setScalar(1e-4);
    const add = (geo, mat, o = {}) => { const k = geo.uuid + mat.uuid + (o.col ? 'i' : ''); if (seen.has(k)) return; seen.add(k);
      const m = o.col ? new THREE.InstancedMesh(geo, mat, 1) : new THREE.Mesh(geo, mat); if (o.col) { m.setMatrixAt(0, new THREE.Matrix4()); if (o.col !== 'plain') m.setColorAt(0, new THREE.Color(1, 1, 1)); }
      m.castShadow = o.cast !== false; m.receiveShadow = true; if (o.depth) m.customDepthMaterial = o.depth; G.add(m); };
    const box = this.box || (this.box = new THREE.BoxGeometry(1, 1, 1));
    if (!this.fx) { // made once and never disposed of: what the effects throw away after every shot
      const tr = fx.trail(0xffffff), tc = fx.tracer(); fx.trails.splice(fx.trails.indexOf(tr), 1); fx.scene.remove(tr.m, tc); this.fx = [tr.m, tc]; }
    for (const m of this.fx) G.add(m);
    for (const l of Object.values(fx.decalMats)) for (const m of l) add(box, m, { cast: false }); add(box, fx.burnMat, { cast: false });
    const T = w.treeIM; if (T && T.near) for (const im of T.near) { add(im.geometry, im.material, { col: 1, depth: im.customDepthMaterial }); add(im.geometry, im.material, { depth: im.customDepthMaterial }); }
    if (w.dIM) add(w.dIM.geometry, w.dIM.material, { col: 1 });
    const R = g.roadside; if (R && R.mats) for (const m of [R.mats.steel, R.mats.dark, R.lensOne]) add(box, m);
    // one sample for every kind of program in the world and on the tanks, wherever they stand and whether shown or not
    const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap', 'bumpMap'], kinds = new Set();
    const kind = o => { const m = o.material, A = o.geometry.attributes; return [m.type, m.customProgramCacheKey(), MAPS.map(k => m[k] ? 1 : 0).join(''), m.alphaTest > 0, m.transparent, m.side, m.blending, m.vertexColors, m.flatShading, m.fog, o.isInstancedMesh, !!o.instanceColor, A.color ? A.color.itemSize : 0, !!A.uv, !!A.normal, o.castShadow, o.customDepthMaterial ? o.customDepthMaterial.customProgramCacheKey() : ''].join('|'); };
    const from = (root, geos) => root.traverse(o => { if (!o.isMesh || !o.material || o.material.isShaderMaterial || Array.isArray(o.material) || !o.geometry.attributes.position) return;
      const k = kind(o); if (kinds.has(k) && !(geos && !geos.has(o.geometry.uuid))) return; kinds.add(k); if (geos) geos.add(o.geometry.uuid);
      add(geos ? (drawGeo(o.geometry) || { g: o.geometry }).g : o.geometry, o.material, { cast: o.castShadow, depth: o.customDepthMaterial, col: o.isInstancedMesh ? (o.instanceColor ? 1 : 'plain') : 0 }); });
    const own = new Set(), done = new Set(g.tanks.map(t => t.root)); // (vehicles of one model share their geometry: sent to the phone's graphics memory now, too)
    for (const c of g.scene.children) if (!done.has(c)) from(c);
    for (const t of g.tanks) { from(t.root, own);
      for (const s of ['L', 'R']) { const l = chainSample(t, s, steelFrag); if (!l) continue; this.tex.push(l.tex); for (const m of l) add(m.geometry, m.material, { depth: m.customDepthMaterial }); } // (a broken track)
      for (const s of ['L', 'R']) { const q = t.tracks && t.tracks[s] && t.tracks[s].g; let m = null; if (q) q.traverse(o => { if (o.isMesh) m = m || o; }); if (m) (this.belts || (this.belts = new Map())).set(m.material.customProgramCacheKey(), m); } }
    // (vehicles that come with the later waves)
    if (g.waveDefs || g.mode === 'survival' || g.mode === 'coop') for (const id of g.roster || []) if (id !== 'b') g.readyModel(id, t => from(t.root, own));
    if (this.belts) for (const m of this.belts.values()) { add(m.geometry, m.material); }
    G.traverse(o => { o.frustumCulled = false; }); g.scene.add(G); this.n = 3;
  }
  // before every picture: the samples are in front of the camera (and in the shadow map) for the first ones only
  frame() {
    if (this.n <= 0) return; if (!this.g.opening && --this.n === 0) { this.stop(); return; }
    const g = this.g, P = g.player ? g.player.root.position : g.camera.position; this.group.position.set(P.x, P.y + 1, P.z); this.group.updateMatrixWorld(true);
  }
  stop() { if (this.group) { this.g.scene.remove(this.group); this.keep = this.group.children.slice(); this.group = null; } this.n = 0; }
}
