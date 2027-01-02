// The small pictures of the tech tree out of the big ones: assets/ui/tt/<id>.webp, and <id>-l.webp dark and grey for a locked vehicle.
// Run it after tools/tank_pics.mjs: node tools/tank_thumbs.mjs <port> (a web server on that port must serve the game's folder)
import { createRequire } from 'module'; import fs from 'fs'; const { chromium } = createRequire(import.meta.url)('playwright');
const port = process.argv[2] || 8080, from = new URL('../assets/ui/tanks/', import.meta.url), to = new URL('../assets/ui/tt/', import.meta.url); fs.mkdirSync(to, { recursive: true });
const b = await chromium.launch(), p = await b.newPage(); await p.goto(`http://localhost:${port}/privacy.html`); let sum = 0;
const ids = fs.readdirSync(from).filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5));
for (const id of ids) {
  const L = await p.evaluate(async id => { const i = new Image(); i.src = `/assets/ui/tanks/${id}.webp`; await i.decode(); return ['none', 'grayscale(1) brightness(.5)'].map(f => { const c = document.createElement('canvas'); c.width = 240; c.height = 125; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.filter = f; x.drawImage(i, 0, 0, 240, 125); return c.toDataURL('image/webp', 0.82); }); }, id);
  L.forEach((u, k) => { const B = Buffer.from(u.split(',')[1], 'base64'); sum += B.length; fs.writeFileSync(new URL(id + (k ? '-l' : '') + '.webp', to), B); });
}
console.log(ids.length * 2, 'pictures', (sum / 1024).toFixed(0), 'KB'); await b.close();
