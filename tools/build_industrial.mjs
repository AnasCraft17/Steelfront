// Builds assets/models/industrial.glb: destructible industrial buildings from two CC0 packs
//   Kenney "City Kit (Industrial) 2.0"  https://opengameart.org/content/city-kit-industrial
//   "Warehouse building, low poly"      https://opengameart.org/content/warehouse-building-low-poly
// Kenney's bright palette texture is recoloured to concrete / steel / rust beforehand (colormap.png, done with
// PIL), the warehouse texture is downsized to 1024 px JPEG. Each source model becomes one named node.
// usage: node tools/build_industrial.mjs <kenney GLB dir> <warehouse02.glb> <recoloured colormap.png> <wh.jpg> <out.glb>
// (needs @gltf-transform/core, /functions, /extensions)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, dedup, prune, weld } from '@gltf-transform/functions';
import fs from 'fs';
const [kdir, whFile, cmapFile, whJpg, out] = process.argv.slice(2);
const KEEP = ['building-a', 'building-b', 'building-c', 'building-e', 'building-f', 'building-g', 'building-l', 'building-m', 'building-n', 'building-q', 'building-r', 'building-t',
  'detail-tank-large', 'water-tower', 'chimney-large', 'shipping-container-a', 'shipping-container-b'];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const cmap = fs.readFileSync(cmapFile), whImg = fs.readFileSync(whJpg);
const docOut = await io.read(`${kdir}/${KEEP[0]}.glb`);
const prep = (doc, name, img, mime) => {
  for (const t of doc.getRoot().listTextures()) { t.setImage(img).setMimeType(mime).setURI(''); }
  const sc = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  const kids = sc.listChildren(); kids.forEach(n => n.setName(name));
};
prep(docOut, KEEP[0], cmap, 'image/png');
for (const k of KEEP.slice(1)) { const d = await io.read(`${kdir}/${k}.glb`); prep(d, k, cmap, 'image/png'); mergeDocuments(docOut, d); }
{ const d = await io.read(whFile); prep(d, 'warehouse', whImg, 'image/jpeg'); mergeDocuments(docOut, d); }
// all models into the first scene
const root = docOut.getRoot(), [s0, ...rest] = root.listScenes();
for (const s of rest) { for (const n of s.listChildren()) { s.removeChild(n); s0.addChild(n); } s.dispose(); }
root.setDefaultScene(s0);
// one buffer for the GLB
const [b0, ...bs] = root.listBuffers(); for (const a of root.listAccessors()) a.setBuffer(b0); for (const b of bs) b.dispose();
await docOut.transform(dedup(), prune());
await io.write(out, docOut);
console.log('wrote', out, fs.statSync(out).size, 'bytes,', s0.listChildren().map(n => n.getName()).join(' '));
