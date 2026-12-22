// Builds assets/models/cars.glb from the CC0 car models of mint.gg (https://mint.gg/free-cc0-3d-models, as
// collected in github.com/kitreaksa78-debug/CityDrive-KH assets/vehicles): each car is welded and simplified
// to ~30 % of its triangles (they stand by the hundreds on a phone), its root node named by its slug, all cars
// put in one file, compressed with meshopt (decoded in the game by three's MeshoptDecoder). Textures kept (webp).
// Usage (from a folder with @gltf-transform/{core,extensions,functions} and meshoptimizer installed):
//   node build_cars.mjs <vehicles dir> <out.glb> [ratio]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, prune, meshopt, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import path from 'path';

const [dir, out, ratioArg] = process.argv.slice(2);
const ratio = +(ratioArg || 0.3);
const CARS = ['black-sedan-car', 'blue-sedan-car', 'champagne-luxury-sedan', 'black-city-taxi', 'brown-suv', 'green-city-car', 'white-sports-car'];
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
let doc = null;
for (const slug of CARS) {
  const d = await io.read(path.join(dir, slug + '.glb'));
  await d.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.02, lockBorder: false }));
  const scene = d.getRoot().getDefaultScene() || d.getRoot().listScenes()[0];
  const root = d.createNode(slug); for (const n of scene.listChildren()) { scene.removeChild(n); root.addChild(n); } scene.addChild(root);
  for (const m of d.getRoot().listMaterials()) m.setName(slug);
  // far LOD: 'sloppy' simplification ignores UV seams, ~1000 triangles; same material and vertices
  for (const me of d.getRoot().listMeshes()) {
    const lod = d.createMesh(slug + '-lod1');
    for (const p of me.listPrimitives()) {
      const pos = p.getAttribute('POSITION'), idx = p.getIndices();
      const P = new Float32Array(pos.getCount() * 3); for (let i = 0; i < pos.getCount(); i++) { const v = pos.getElement(i, [0, 0, 0]); P.set(v, i * 3); }
      const I = new Uint32Array(idx.getArray());
      // weld by position only (ignores UV / normal seams, fine at a distance), then simplify hard
      const key = new Map(), remap = new Uint32Array(pos.getCount());
      for (let i = 0; i < pos.getCount(); i++) { const k = P[i * 3].toFixed(4) + ',' + P[i * 3 + 1].toFixed(4) + ',' + P[i * 3 + 2].toFixed(4); if (!key.has(k)) key.set(k, i); remap[i] = key.get(k); }
      const I2 = I.map(i => remap[i]);
      const [J] = MeshoptSimplifier.simplifySloppy(I2, P, 3, null, 3000, 0.08);
      const q = p.clone(); q.setIndices(d.createAccessor().setType('SCALAR').setArray(new Uint32Array(J)).setBuffer(idx.getBuffer()));
      lod.addPrimitive(q);
      console.log('  lod1 tris', J.length / 3);
    }
    root.addChild(d.createNode(slug + '-lod1').setMesh(lod));
  }
  let t = 0; for (const me of d.getRoot().listMeshes()) for (const p of me.listPrimitives()) t += p.getIndices() ? p.getIndices().getCount() / 3 : 0;
  console.log(slug, 'tris', t);
  if (!doc) doc = d; else { mergeDocuments(doc, d); }
}
// one scene with every car
const scenes = doc.getRoot().listScenes(), s0 = scenes[0];
for (const s of scenes.slice(1)) { for (const n of s.listChildren()) { s.removeChild(n); s0.addChild(n); } s.dispose(); }
await doc.transform(unpartition(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, doc);
console.log('wrote', out);
