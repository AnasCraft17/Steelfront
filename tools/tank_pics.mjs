// Draws the pictures of all vehicles that the game brings along (assets/ui/tanks/<id>.webp, see js/tankpics.js) with the game itself, in
// the plain paint. Run it after a vehicle has been added or its shape changed: node tools/tank_pics.mjs <port> [id,id…]
// (a web server on that port must serve the game's folder)
import { createRequire } from 'module'; import fs from 'fs'; const { chromium } = createRequire(import.meta.url)('playwright');
const [port = 8080, only = ''] = process.argv.slice(2), dir = new URL('../assets/ui/tanks/', import.meta.url); fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: 1040, height: 560 }, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(110000);
p.on('pageerror', e => console.log('ERR', e.message)); await p.addInitScript(() => localStorage.setItem('steelfront.v1', JSON.stringify({ preset: 'Low', ammoV: 2, hudV: 2 })));
await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => window.__game && document.getElementById('boot').classList.contains('hidden'));
const ids = await p.evaluate(async () => { const g = __game, C = await import('/js/config.js'); g.renderer.setAnimationLoop(null); Object.assign(C.S, { camo: 'desert', useBp: false, bp: null }); C.S.paint.pattern = 'none'; g.renderer.setPixelRatio(1); g.renderer.setSize(1040, 560, false); g.picW = 1000; window.L = Object.fromEntries(g.allTanks().map(v => [v.id, v])); return Object.keys(L); });
let sum = 0; const l = only ? only.split(',') : ids;
for (const id of l) { // drawn at twice the size and made smaller: smooth edges
  const u = await p.evaluate(id => { const g = __game, cv = g.tankPic(L[id]); g._pics.clear(); const o = document.createElement('canvas'); o.width = 500; o.height = 260; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, 500, 260); return o.toDataURL('image/webp', 0.86); }, id);
  const B = Buffer.from(u.split(',')[1], 'base64'); sum += B.length; fs.writeFileSync(new URL(id + '.webp', dir), B);
}
console.log(l.length, 'pictures', (sum / 1024).toFixed(0), 'KB'); await b.close();
