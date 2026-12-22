// Builds assets/models/cars.glb from the 12 stock street cars of "Rally Cars Low Poly 3D Models" by Kayque
// Rotondo (CC0 1.0, github.com/kayquer/rally-cars-low-poly-3d-models): low poly (~3,100 triangles) but true to
// real car proportions. Each car's root node is named by its id; the flat 'Shadow' plane is dropped (the game
// casts real shadows); everything merged into one file, deduplicated and meshopt-compressed.
// Usage (folder with @gltf-transform/{core,extensions,functions} and meshoptimizer installed):
//   node build_cars.mjs <models dir> <out.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, meshopt, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import path from 'path';

const [dir, out] = process.argv.slice(2);
const CARS = ['street_hatchback_bombom', 'street_coupe_dengo', 'street_wagon_rapadura', 'street_hatchback_cocada', 'street_minivan_pudim', 'street_hatchback_pirulito',
  'street_hatchback_brigadeiro', 'street_hatchback_jujuba', 'street_hatchback_fosforo', 'street_hatchback_rastilho', 'street_hatchback_lampejo', 'street_hatchback_polvora'];
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
let doc = null;
for (const id of CARS) {
  const d = await io.read(path.join(dir, id + '.glb'));
  const scene = d.getRoot().getDefaultScene() || d.getRoot().listScenes()[0];
  for (const n of d.getRoot().listNodes()) if (n.getName() === 'Shadow') n.dispose();
  const root = d.createNode(id); for (const n of scene.listChildren()) { scene.removeChild(n); root.addChild(n); } scene.addChild(root);
  for (const m of d.getRoot().listMaterials()) if (m.getName() === 'Shadow') m.dispose();
  if (!doc) doc = d; else mergeDocuments(doc, d);
}
const scenes = doc.getRoot().listScenes(), s0 = scenes[0];
for (const s of scenes.slice(1)) { for (const n of s.listChildren()) { s.removeChild(n); s0.addChild(n); } s.dispose(); }
await doc.transform(unpartition(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, doc);
console.log('wrote', out);
