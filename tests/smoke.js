// DOM-less smoke test of the real main.js
import fs from 'fs';
const ctxStub = new Proxy({}, { get: (t, k) => k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}, set: () => true });
const els = new Map();
globalThis.__els = els;
function mkEl(id) {
  const t = { id, style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, dataset: {}, children: [], value: '13', checked: false, width: 800, height: 400,
    addEventListener(n, f) { (this._l ||= {})[n] = f; }, removeEventListener() {}, querySelectorAll: () => [], querySelector() { return (this._q ||= mkEl()); }, appendChild(c) { this.children.push(c); }, prepend(c) { this.children.unshift(c); }, remove() {},
    getContext: () => ctxStub, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 }), setPointerCapture() {}, requestPointerLock() {}, lastChild: { remove() {} } };
  return t;
}
const doc = { getElementById: id => { if (!els.has(id)) els.set(id, mkEl(id)); return els.get(id); }, createElement: () => mkEl(), querySelectorAll: () => [], addEventListener() {}, exitPointerLock() {}, pointerLockElement: null };
globalThis.document = doc; globalThis.window = globalThis; globalThis.innerWidth = 800; globalThis.innerHeight = 400; globalThis.devicePixelRatio = 2;
globalThis.addEventListener = () => {}; globalThis.matchMedia = () => ({ matches: true }); globalThis.requestAnimationFrame = f => setTimeout(f, 0);
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Android', getGamepads: () => [], deviceMemory: 4 }, configurable: true });
globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.atob = s => Buffer.from(s, 'base64').toString('binary');
globalThis.setInterval = () => 0;

const THREE = await import('three');

// build fake gltf via the harness' loader (re-export by running setup once is heavy; instead parse here)

const loadGLB = (await import('./glb.js')).loadGLB;
globalThis.__fakeGLTF = () => loadGLB('/mnt/user-data/uploads/7e1c04fc-21_Tank_M1_Abrams.glb');
await import('../tankgame/js/main.js');
const g = globalThis.__game;
for (let i = 0; i < 200 && !g.renderer?.loop; i++) await new Promise(r => setTimeout(r, 50));
const R = g.renderer; let t = 1000; const run = (n) => { for (let i = 0; i < n; i++) { t += 16.7; R.loop(t); } };
run(30); console.log('menu frames ok, menuTank', !!g.menuTank);
for (const mode of ['training', 'free', 'combat', 'survival']) {
  g.startMode(mode); run(60);
  g.input.drive.y = 1; g.input.drive.x = 0.3; run(120);
  for (const e of ['sight', 'lase', 'fire', 'zoom', 'cam', 'cam', 'cam', 'cam', 'cam', 'cam', 'view', 'ammo', 'reload', 'mg', 'ext', 'engine', 'engine', 'gearUp']) { g.input.press(e); run(10); }
  g.input.held.mg = true; run(60); g.input.held.mg = false;
  g.input.aim.dx = 50; g.input.aim.dy = -20; run(400);
  console.log(mode, 'ok: player alive', g.player.alive, 'speed', g.player.speedKmh().toFixed(1), 'view', g.view, 'tanks', g.tanks.length, 'shots', g.stats.shots, 'msg', els.get('msg')?.textContent);
}
g.startMode('combat'); run(480); g.setView('gunner'); g.input.press('lase'); run(5); g.input.press('fire'); run(200); console.log('fired after reload: shots', g.stats.shots, 'lased', g.lasedRange, 'hitlog', els.get('hitlog').children.map(c=>c.textContent).join(' / '));
g.startMode('campaign'); console.log('briefing shown'); g.startMode('campaign', 0); run(200); console.log('campaign m1 ok, enemies', g.enemiesAlive());
g.startMode('campaign', 1); run(600); console.log('campaign m2 wave', g.wave, 'enemies', g.enemiesAlive());
g.player.cookOff(true); run(400); console.log('player destroyed handled, running', g.running);
g.finish(true); g.endGame(); run(20);
g.openGarage(); run(10); for (const m of ['armor', 'modules', 'interior', 'normal']) { g.setInspect(m); run(5); } g.closeGarage(); run(10);
g.setTime(22); g.setWeather('rain'); g.startMode('free'); g.setView('gunner'); run(100); console.log('night rain gunner ok, thermal', g.thermal);
g.selectShell('HE'); g.selectShell('HE'); run(30); console.log('shell select ok', g.player.selAmmo, g.player.loading); g.hud.drawShells(); console.log('mg label', JSON.stringify(g.input.btnEls.mg.textContent));
console.log('frames rendered', THREE.WebGLRenderer.frames);
process.exit(0);
