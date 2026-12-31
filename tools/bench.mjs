// How heavy the game is, in numbers that can be compared between two versions: same random numbers, same clock, same battle.
// node tools/bench.mjs <port> <preset> <mode> [frames] [profile]   (a web server on that port must serve the game's folder)
//   cpu     time the game's own script needs per picture (drawing left out): average, 95th and 99th percentile, worst
//   draw    calls and triangles per picture, average and worst over the camera's turn round the tank
//   gpu     time of whole pictures drawn by the software renderer (a stand-in for a phone's GPU: compare, do not read as FPS)
//   mem     script heap after collection, bytes handed to the graphics card (buffers, textures, render targets), garbage per picture
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const [port = 8080, preset = 'Low', mode = 'b10', F = 240, prof = ''] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'] }), ctx = await b.newContext({ viewport: { width: 860, height: 390 }, hasTouch: true, serviceWorkers: 'block' }), p = await ctx.newPage(), err = [];
p.setDefaultTimeout(120000); p.on('pageerror', e => err.push(e.message)); p.on('console', m => /shader|GL_|WebGL|program/i.test(m.text()) && m.type() !== 'log' && err.push(m.text().slice(0, 300)));
const { PRESETS } = await import(new URL('../js/config.js', import.meta.url)).catch(() => ({}));
await p.addInitScript(([preset, gfx]) => {
  if (!localStorage.getItem('steelfront.v1')) localStorage.setItem('steelfront.v1', JSON.stringify({ preset, gfx, ammoV: 2, hudV: 2 })); // (as a player's own settings: some things are decided while loading)
  let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const M = window.__mem = { buf: 0, tex: 0, rb: 0 }, G = WebGL2RenderingContext.prototype, size = new WeakMap(), bound = {}; // bytes on the graphics card
  const put = (k, o, n) => { if (!o) return; const w = size.get(o) || 0; size.set(o, n); M[k] += n - w; }, w = (n, f) => { const o = G[n]; G[n] = function (...a) { f.call(this, a); return o.apply(this, a); }; };
  w('bufferData', function (a) { const o = this.getParameter(a[0] === this.ARRAY_BUFFER ? this.ARRAY_BUFFER_BINDING : a[0] === this.ELEMENT_ARRAY_BUFFER ? this.ELEMENT_ARRAY_BUFFER_BINDING : this.UNIFORM_BUFFER_BINDING); put('buf', o, typeof a[1] === 'number' ? a[1] : a[1] ? a[1].byteLength : 0); });
  const bpp = { 0x8058: 4, 0x8c43: 4, 0x881a: 8, 0x8814: 16, 0x8229: 1, 0x8c3a: 4, 0x822b: 2, 0x81a6: 4, 0x88f0: 4, 0x81a5: 2 }, curT = g => g.getParameter(g.TEXTURE_BINDING_2D);
  w('texStorage2D', function (a) { if (a[0] !== this.TEXTURE_2D) return; let n = 0; for (let l = 0; l < a[1]; l++) n += Math.max(1, a[3] >> l) * Math.max(1, a[4] >> l) * (bpp[a[2]] || 4); put('tex', curT(this), n); });
  w('texStorage3D', function (a) { let n = 0; for (let l = 0; l < a[1]; l++) n += Math.max(1, a[3] >> l) * Math.max(1, a[4] >> l) * a[5] * (bpp[a[2]] || 4); put('tex', this.getParameter(this.TEXTURE_BINDING_2D_ARRAY), n); });
  w('texImage2D', function (a) { if (a.length < 9 || a[1] || a[0] !== this.TEXTURE_2D) return; put('tex', curT(this), a[3] * a[4] * (bpp[a[2]] || 4)); });
  w('renderbufferStorage', function (a) { put('rb', this.getParameter(this.RENDERBUFFER_BINDING), a[2] * a[3] * (bpp[a[1]] || 4)); });
  for (const [n, k] of [['deleteBuffer', 'buf'], ['deleteTexture', 'tex'], ['deleteRenderbuffer', 'rb']]) w(n, a => put(k, a[0], 0));
}, [preset, PRESETS && { ...PRESETS[preset], pixel: 1, fps: 0 }]);
const t0 = Date.now(); await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => window.__game && document.getElementById('boot').classList.contains('hidden')); const load = Date.now() - t0;
const start = await p.evaluate(async ([preset, mode]) => { const g = __game; g.renderer.setAnimationLoop(null); const C = await import('/js/config.js'); C.S.preset = preset; C.S.gfx = { ...C.PRESETS[preset], pixel: 1, fps: 0 }; g.applyGfx();
  const a = performance.now(); g.startMode(mode); const st = performance.now() - a; let N = performance.now(); window.pic = () => g.frame(N += 1000 / 30); const R = g.renderer, r = R.render; window.dry = on => { R.render = on ? () => {} : r; };
  dry(true); for (let i = 0; i < 150; i++) pic(); dry(false); for (let i = 0; i < 6; i++) pic(); return st; }, [preset, mode]);
const cdp = await ctx.newCDPSession(p); if (prof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 400 }); }
// the script's share: every command to the graphics card is dropped, the rest runs as it does on a phone
const cpu = async (n) => p.evaluate(n => { const g = __game, gl = g.renderer.getContext(), old = {}; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { old[k] = gl[k]; gl[k] = () => {}; }
  const T = []; let calls = 0, tris = 0, mc = 0, mt = 0; const I = g.renderer.info; I.autoReset = false; gc(); const h0 = performance.memory.usedJSHeapSize; let hp = h0, junk = 0;
  for (let i = 0; i < n; i++) { if (g.player && g.orbit !== undefined) g.orbit += 0.026; if (g.cam && g.cam.yaw !== undefined) g.cam.yaw += 0.026; I.reset(); const a = performance.now(); pic(); T.push(performance.now() - a); calls += I.render.calls; tris += I.render.triangles; mc = Math.max(mc, I.render.calls); mt = Math.max(mt, I.render.triangles); const h = performance.memory.usedJSHeapSize; if (h > hp) junk += h - hp; hp = h; }
  I.autoReset = true; for (const k in old) delete gl[k]; const S = T.slice().sort((a, b) => a - b), q = f => +S[Math.min(n - 1, n * f | 0)].toFixed(2); return { avg: +(T.reduce((a, b) => a + b) / n).toFixed(2), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1), calls: Math.round(calls / n), maxCalls: mc, trisK: Math.round(tris / n / 1e3), maxTrisK: Math.round(mt / 1e3), junkKB: +(junk / n / 1024).toFixed(0) }; }, n);
await cpu(40); if (prof) await cdp.send('Profiler.start'); const c = await cpu(+F);
if (prof) { const { profile } = await cdp.send('Profiler.stop'), N = new Map(profile.nodes.map(n => [n.id, n])), par = new Map(), self = {}, tot = {}; for (const n of profile.nodes) for (const k of n.children || []) par.set(k, n.id); const nm = n => n.callFrame.functionName + ' ' + n.callFrame.url.split('/').pop() + ':' + (n.callFrame.lineNumber + 1);
  profile.samples.forEach((id, i) => { const d = profile.timeDeltas[i] / 1000 / F, k = nm(N.get(id)); self[k] = (self[k] || 0) + d; const seen = new Set(); for (let q = id; q; q = par.get(q)) { const k = nm(N.get(q)); if (!seen.has(k)) { seen.add(k); tot[k] = (tot[k] || 0) + d; } } }); const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => v.toFixed(2) + ' ' + k).join('\n'); console.log('--self\n' + top(self, 30) + '\n--total\n' + top(tot, 60)); }
const gpu = await p.evaluate(() => { const gl = __game.renderer.getContext(), x = new Uint8Array(4), T = []; for (let i = 0; i < 12; i++) { const a = performance.now(); pic(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, x); T.push(performance.now() - a); } T.sort((a, b) => a - b); return +T[6].toFixed(0); });
const mem = await p.evaluate(() => { gc(); gc(); const I = __game.renderer.info, M = __mem, f = v => +(v / 1048576).toFixed(1); return { heapMB: f(performance.memory.usedJSHeapSize), bufMB: f(M.buf), texMB: f(M.tex), rbMB: f(M.rb), geometries: I.memory.geometries, textures: I.memory.textures, programs: I.programs.length }; });
console.log(JSON.stringify({ port, preset, mode, loadMs: load, startMs: Math.round(start), cpu: c, gpuMs: gpu, mem })); if (err.length) console.log('errors', [...new Set(err)].slice(0, 3)); await b.close();
