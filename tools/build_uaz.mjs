// Builds assets/models/uaz.glb: "Soviet military off-road vehicle" (UAZ-469 style) low-poly model by
// TheFrostedSpirit, CC0 (opengameart.org/content/soviet-military-off-road-vehicle). The source .fbx is converted
// with FBX2glTF (npm fbx2gltf: FBX2glTF --binary --input uaz.fbx --output uaz), then this script names the root
// node 'mil_uaz', drops unused data and meshopt-compresses it.
// Usage (folder with @gltf-transform/{core,extensions,functions} and meshoptimizer installed):
//   node build_uaz.mjs <uaz.glb from FBX2glTF> <out.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, meshopt, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
const [src, out] = process.argv.slice(2);
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(src);
const scene = doc.getRoot().listScenes()[0], root = doc.createNode('mil_uaz');
for (const n of scene.listChildren()) { scene.removeChild(n); root.addChild(n); } scene.addChild(root);
await doc.transform(weld(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, doc);
