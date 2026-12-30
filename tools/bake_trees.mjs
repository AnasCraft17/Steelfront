// Renders the tree models of js/trees.js from two sides, for the far pictures:
//   node tools/bake_trees.mjs <url of the running game> <folder> [map: danau has two more trees]   then   tools/make_tree_atlas.py far <folder> assets/tex/tree_far.webp
// Needs Playwright (NODE_PATH) and a server for the game with Three.js, like the other browser tools.
import { createRequire } from 'module'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright'); const [url, dir, map = 'lembah'] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch(), p = await b.newPage(); await p.addInitScript(m => localStorage.setItem('steelfront.map', m), map); await p.goto(url);
const out = await p.evaluate(async () => {
  const T = await import('three'), { treeGeometry, VARS, HALF_W, Y0, Y1 } = await import('/js/trees.js');
  const map = await new T.TextureLoader().loadAsync('assets/tex/tree.webp'); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const R = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(1024, 2048); R.setClearColor(0, 0); const res = [];
  for (let v = 0; v < VARS; v++) for (let s = 0; s < 2; s++) {
    const S = new T.Scene(), m = new T.Mesh(treeGeometry(v), new T.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.45, side: T.DoubleSide })), c = new T.OrthographicCamera(-HALF_W[v], HALF_W[v], Y1, Y0, 0.1, 10);
    m.rotation.y = s * 1.7; c.position.z = 5; S.add(m); R.render(S, c); res.push([v, s, R.domElement.toDataURL('image/png'), m.geometry.index.count / 3]);
  }
  return res;
});
for (const [v, s, u, n] of out) { fs.writeFileSync(`${dir}/v${v}_${s}.png`, Buffer.from(u.split(',')[1], 'base64')); if (!s) console.log('tree', v, n, 'triangles'); }
await b.close();
