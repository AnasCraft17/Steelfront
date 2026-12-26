// Renders the menu tank alone (scene hidden) on black and on white for tools/build_logo.py.
// Usage (game served on localhost:8080): node render_logo_tank.mjs <outBase> <angle> <camY> <lookY> <dist> <turretYaw> <fov>
// The current logo: node render_logo_tank.mjs t 0.304 0.606 1.476 15.257 -0.002 29.46
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const [,, outBase, ax, ay, az, dist, ty, fov] = process.argv;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.addInitScript(() => localStorage.setItem('steelfront.v1', JSON.stringify({ preset: 'Medium', gfx: { pixel: 1, shadows: 2, view: 900, particles: 1, debris: 40, texture: 1, reflection: 1, terrainStep: 1, aa: 1, fps: 30, grass: 0, post: 0, bdebris: 0 }, seenChanges: 999 })));
await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__game && document.getElementById('boot').classList.contains('hidden'), null, { timeout: 300000 });
await p.evaluate(([ax, ay, az, dist, ty, fov]) => {
  const g = window.__game; document.getElementById('whatsNew').classList.add('hidden'); g.hideScreens();
  for (const el of document.querySelectorAll('body > *')) if (el.tagName !== 'SCRIPT' && !el.querySelector('canvas') && el.tagName !== 'CANVAS') el.style.visibility = 'hidden';
  g.setTime(15);
  const t = g.menuTank; t.turretYaw = +ty; t.sync && t.sync();
  const T = window.__game.camera.constructor; // THREE via instances
  const keep = new Set([t.root]);
  for (const o of g.scene.children) { if (keep.has(o) || o.isLight) continue; o.visible = false; }
  g.scene.fog = null; g.sky && (g.sky.visible = false);
  const DL = g.sun.constructor;
  const rim = new DL(0xff9a50, 9); const fill = new DL(0x8aa6d0, 0.8); const key = new DL(0xffe6c8, 3.2);
  const c = t.root.position;
  rim.position.set(c.x - Math.sin(t.yaw) * 20, c.y + 8, c.z - Math.cos(t.yaw) * 20); rim.target.position.copy(c);
  key.position.set(c.x + Math.sin(t.yaw + 1.2) * 20, c.y + 14, c.z + Math.cos(t.yaw + 1.2) * 20); key.target.position.copy(c);
  fill.position.set(c.x + Math.sin(t.yaw - 0.9) * 20, c.y + 3, c.z + Math.cos(t.yaw - 0.9) * 20); fill.target.position.copy(c);
  for (const l of [rim, key, fill]) { g.scene.add(l); g.scene.add(l.target); }
  g.sun.intensity = 0.0; g.hemi.intensity = 0.12; g.renderer.toneMappingExposure = 0.42;
  window.__setBG = col => { g.scene.background = new g.sun.color.constructor(col); };
  window.__setBG(0x000000);
  g.updateCamera = function () { const cam = this.camera; const a = +ax;
    cam.position.set(c.x + Math.sin(t.yaw + a) * +dist, c.y + +ay, c.z + Math.cos(t.yaw + a) * +dist); cam.lookAt(c.x, c.y + +az, c.z); cam.fov = +fov; cam.updateProjectionMatrix(); };
}, [ax, ay, az, dist, ty, fov]);
await p.waitForTimeout(5000);
await p.screenshot({ path: outBase + '_k.png' });
await p.evaluate(() => window.__setBG(0xffffff)); await p.waitForTimeout(3000);
await p.screenshot({ path: outBase + '_w.png' });
await b.close();
