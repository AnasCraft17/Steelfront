// Builds assets/models/trucks.glb from two CC0 military cargo trucks from mint.gg ("Army Cargo Truck",
// mint.gg/free-3d-models/army-cargo-truck, and "Military Cargo Truck", mint.gg/free-3d-models/military-cargo-truck;
// both CC0, ~19,000 triangles, one 2048² colour texture each). Root nodes are named 'mil_truck_a' / 'mil_truck_b';
// textures are scaled to 1024² JPEG, geometry is kept as is (not simplified) and meshopt-compressed.
// Usage (folder with @gltf-transform/{core,extensions,functions}, meshoptimizer and sharp installed):
//   node build_trucks.mjs <army-cargo-truck.glb> <military-cargo-truck.glb> <out.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, meshopt, mergeDocuments, unpartition, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const [a, b, out] = process.argv.slice(2);
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
let doc = null;
for (const [f, id] of [[a, 'mil_truck_a'], [b, 'mil_truck_b']]) {
  const d = await io.read(f), scene = d.getRoot().listScenes()[0], root = d.createNode(id);
  for (const n of scene.listChildren()) { scene.removeChild(n); root.addChild(n); } scene.addChild(root);
  if (!doc) doc = d; else mergeDocuments(doc, d);
}
const scenes = doc.getRoot().listScenes(), s0 = scenes[0];
for (const s of scenes.slice(1)) { for (const n of s.listChildren()) { s.removeChild(n); s0.addChild(n); } s.dispose(); }
await doc.transform(unpartition(), dedup(), prune(), textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [1024, 1024], quality: 82 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, doc);
