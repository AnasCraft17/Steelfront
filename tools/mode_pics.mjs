// Takes the pictures of the game modes (assets/ui/modes/<id>.webp, shown on the cards of "Pilih mode") with the game itself: every one is a
// small scene of its own. node tools/mode_pics.mjs <port> [id,id…] [folder] (a web server on that port must serve the game's folder)
import { createRequire } from 'module'; import fs from 'fs'; const { chromium } = createRequire(import.meta.url)('playwright');
const [port = 8080, only = '', out = ''] = process.argv.slice(2), dir = out ? new URL('file://' + out + '/') : new URL('../assets/ui/modes/', import.meta.url); fs.mkdirSync(dir, { recursive: true });
// at: [x, z, heading]; the vehicles and the camera stand around it: r to the right, f ahead (metres). V: [vehicle, r, f, turned, turret, gun up, what it does]
// (doing: fire, rockets, burn, wreck). cam: [r, height, f], look: [r, height, f]. boom: explosions [r, f, power, seconds ago]
const PI = Math.PI, W = {
  tutor: { map: 'lembah', hour: 9, at: [-470, 60, PI], V: [['t34', 0, 0, 0.75, -0.35, 0.03]], cam: [-2.2, 1.7, 7.6], look: [0.4, 1.2, 0], fov: 42, drive: 4 },
  training: { map: 'lembah', hour: 11, at: [-370, 380, PI / 2], V: [['leo2', 0, 0, 0, 0, 0.02, 'fire'], ['t54', -5, 46, 1.4, 0.3], ['t62', 9, 75, 1.7, 0.2]], cam: [4.4, 3.3, -8], look: [-0.6, 1.9, 9], fov: 46, boom: [[-5, 46, 0.8, 0.12]] },
  free: { map: 'danau', hour: 15.5, at: null, V: [['puma', 0, 0, 0.5, 0.2]], cam: [-3, 2, 7.5], look: [0.5, 1.6, 0], fov: 54, drive: 9 },
  combat: { map: 'lembah', hour: 15, at: [-470, 60, PI], V: [['m1', 0, 0, 0.5, -0.3, 0.02], ['t72', -12, 48, PI + 0.4, -0.2, 0, 'burn'], ['t72', 10, 60, PI - 0.3, 0.1, 0, 'fire']], cam: [-6.2, 2.6, -8], look: [0.6, 1.6, 6], fov: 50, boom: [[6, 14, 0.8, 0.2]] },
  b10: { map: 'gurun', hour: 16.3, at: [0, 0, PI], V: [['tiger1', 0, 0, 0.45, -0.1, 0.02], ['leo2', 6.5, -7, 0.4, 0.1, 0.02], ['t3485', -7, -8, 0.4, -0.1, 0.02], ['is3', 13, -17, 0.4, 0, 0.02, 'fire'], ['m1', -4, -19, 0.4, 0, 0.02]], cam: [-2.6, 2.4, 9.6], look: [0.4, 1.5, -4], fov: 50, boom: [[-15, -24, 1.1, 0.25]], drive: 6 },
  lt10: { map: 'gurun', hour: 15.5, at: [300, 200, PI], V: [['tekzpu1', 0, 0, 0.55, 0, 0.12], ['puma', 6, -5, 0.5, 0.1, 0.03], ['m3ht', -6, -7, 0.5, 0, 0.05], ['tekub32', 2, -14, 0.5, 0, 0.1], ['sdkfz222', 13, -16, 0.5, 0, 0.03, 'fire']], cam: [-2, 2, 8], look: [0.2, 1.3, -3], fov: 48, drive: 11, boom: [[-14, -20, 0.8, 0.2]] },
  ltw: { map: 'danau', hour: 15.8, at: [60, 40, 0], V: [['tekdshk', 0, 0, 0.3, 0, 0.06, 'fire'], ['sdkfz222', -10, 40, PI, 0, 0.02, 'burn'], ['half', 2, 34, PI + 0.5, 0, 0.02], ['sdkfz232', -18, 36, PI - 0.2, 0, 0.02, 'fire']], cam: [3.6, 2.9, -6.6], look: [-1.6, 1.8, 6], fov: 52, boom: [[-3, 24, 0.7, 0.15]] },
  rescue: { map: 'lembah', hour: 10, at: [-470, 60, PI], V: [['sdkfz9', 0, 0, 0.6, 0], ['tiger1', -5.6, -8.2, 0.6, 0.4, 0.02, 'burn'], ['pz4h', 12, -9, 0.5, 0.3, 0.02]], cam: [-3, 2.6, 9.5], look: [-0.6, 1.5, -3], fov: 50, drive: 3 },
  artm: { map: 'gurun', hour: 16, at: [0, 0, PI], V: [['katyusha', 0, 0, 0.9, 0, 0.45, 'rockets'], ['bm31', 9, -9, 0.9, 0, 0.45, 'rockets'], ['archer', -10, -14, 0.9, 0, 0.5]], cam: [-3, 1.8, 10], look: [-0.5, 2.7, -1], fov: 50 },
  survival: { map: 'lembah', hour: 17.3, weather: 'overcast', at: [-470, 60, PI], V: [['tiger2p', 0, 0, 0.2, 0.3, 0.01, 'fire'], ['t3485', -9, 28, PI + 0.5, 0.2, 0, 'burn'], ['t3485', 8, 34, PI - 0.6, 0.2, 0, 'burn'], ['is3', -1, 50, PI, 0, 0], ['t3485', 16, 46, PI, 0, 0, 'fire']], cam: [6, 3.2, -9.5], look: [-1, 1.8, 7], fov: 52, boom: [[4, 16, 0.9, 0.15]] },
  test: { mode: 'test', hour: 15, at: [3984.6, 0, PI / 2], V: [['t72', 0, 0, 0, 0.35, 0.05]], cam: [-6.4, 1.5, 6.6], look: [0, 1.35, 0.9], fov: 46, calm: true },
  range: { mode: 'range', hour: 11, at: [0, 4000, 0], V: [['tiger1', 0, 0, 0, 0, 0.01, 'fire'], ['t3485', -6, 24, 1.57, 1, 0], ['is3', 4.5, 30, 2.4, 0.4, 0], ['t72', -7, 44, 0.6, 0.3, 0], ['m1', 5.5, 52, 1.57, -0.5, 0]], cam: [5, 3.6, -8.6], look: [-0.8, 1.7, 9], fov: 46 },
  campaign: { map: 'kota', hour: 10.5, weather: 'overcast', at: null, V: [['t72', 0, 0, 0.5, 0.2, 0.05], ['t62', 7, -11, 0.4, -0.2, 0.02], ['t54', -8, -26, 2, 0.3, 0, 'burn']], cam: [-3, 2, 9], look: [0.3, 1.8, -2], fov: 50 },
};
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const id of only ? only.split(',') : Object.keys(W)) {
  const s = W[id], c = await b.newContext({ viewport: { width: 1120, height: 560 }, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(110000); p.on('pageerror', e => console.log(id, 'ERR', e.message, (e.stack || '').split('\n')[1]));
  await p.addInitScript(m => { localStorage.setItem('steelfront.mainmap', m); localStorage.setItem('steelfront.map', m); localStorage.setItem('steelfront.v1', JSON.stringify({ lang: 'id', preset: 'High', ammoV: 2, hudV: 2 })); }, s.map || 'lembah');
  await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => window.__game && document.getElementById('boot').classList.contains('hidden'));
  const u = await p.evaluate(async s => {
    const g = __game, { S } = await import('/js/config.js'), T3 = await import('three'), B = await import('/js/builder.js'), V3 = (x, y, z) => new T3.Vector3(x, y, z); g.renderer.setAnimationLoop(null); g.setHour = 0;
    if (s.V[0]) { S.camo = 'desert'; S.tech.own = Object.keys(B.PRESETS); g.pickVehicle(s.V[0][0]); }
    await g.launch(s.mode || 'free'); for (let i = 0; i < 400 && !g.running; i++) await new Promise(r => setTimeout(r, 100)); g.opening = null; document.getElementById('boot').classList.add('hidden'); g.renderer.setAnimationLoop(null);
    g.setWeather(s.weather || 'clear'); g.setTime(s.hour); g.handleInput = () => {}; g.ais.length = 0; g.audio.setHush && g.audio.setHush(true);
    const P = g.player, A = s.at || [P.pos.x, P.pos.z, P.yaw], [ax, az, h] = A, at = (r, f) => [ax + Math.sin(h) * f - Math.cos(h) * r, az + Math.cos(h) * f + Math.sin(h) * r], L = [];
    if (!s.mode) for (const t of [...g.tanks]) if (t !== P) g.removeTank(t);
    s.V.forEach(([v, r, f, a, ty, e], i) => { const [x, z] = at(r, f); let t = P; if (i) t = g.spawnTank({ team: 1, x, z, yaw: h + a, camo: 'desert', model: 'c', preset: v }); t.pos.x = x; t.pos.z = z; t.yaw = h + a; t.y = g.world.groundAt(x, z) + 0.3; L.push(t); }); if (!L.length) L.push(P);
    const pose = () => L.forEach((t, i) => { const q = s.V[i]; if (!q) return; if (q[4] !== undefined) t.turretYaw = q[4]; if (q[5] !== undefined) t.gunElev = Math.max(q[5], t.depressionAt(t.turretYaw)); t.input.throttle = 0; t.v = s.drive && !/burn|wreck/.test(q[6] || '') ? s.drive : 0; });
    const gy = (x, z) => g.world.groundAt(x, z), cam = g.camera, R = g.renderer.render, no = () => {};
    g.updateCamera = () => { const [cx, cz] = at(s.cam[0], s.cam[2]), [lx, lz] = at(s.look[0], s.look[2]), y0 = L[0].root.position.y; cam.position.set(cx, Math.max(y0 + s.cam[1], gy(cx, cz) + 0.7), cz); cam.up.set(0, 1, 0); cam.lookAt(lx, y0 + s.look[1], lz); cam.fov = s.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); };
    let now = performance.now(); const step = (n, hold) => { for (let i = 0; i < n; i++) { const X = L.map(t => [t.pos.x, t.pos.z, t.yaw]); g.paused = false; pose(); now += 34; g.last = now - 34; g.frame(now); if (hold) L.forEach((t, k) => { t.pos.x = X[k][0]; t.pos.z = X[k][1]; t.yaw = X[k][2]; }); } };
    if (s.calm) g.fx.dust = no;
    const post = g.post; g.post = null; g.renderer.render = no; step(45, true); pose(); L.forEach(t => t.sync());
    L.forEach((t, i) => { const d = (s.V[i] || [])[6]; if (d === 'burn') { g.fx.fire(t.root, V3(0, 2, -0.6), 60, 1.5); } }); step(40, true); // (the smoke of the burning ones has risen)
    const boom = (s.boom || []).map(q => ({ q, k: Math.round(q[3] / 0.034) })), N = 9; for (let k = N; k > 0; k--) {
      for (const o of boom) if (o.k === k) { const [x, z] = at(o.q[0], o.q[1]); g.fx.explosion(V3(x, gy(x, z) + 0.8, z), o.q[2]); }
      L.forEach((t, i) => { const d = (s.V[i] || [])[6] || (s.fire ? 'fire' : ''), E = t.gunFrame, mz = E.localToWorld(V3().copy(t.M.muzzle)), dir = mz.clone().sub(E.localToWorld(V3().copy(t.M.gunPivot))).normalize();
        if (d === 'fire' && k === 4) g.fx.muzzle(mz, dir, !t.M.mgun); if (d === 'rockets' && (k === 9 || k === 5)) g.fx.launch(mz, dir, mz.clone().addScaledVector(dir, -4), 1); });
      if (k === 1) { g.renderer.render = R; g.post = post; } step(1, true); }
    const cv = g.renderer.domElement; step(1, true); const o = document.createElement('canvas'); o.width = 560; o.height = 280; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.filter = 'brightness(1.18) saturate(1.08)'; x.drawImage(cv, 0, 0, 560, 280); return o.toDataURL('image/webp', 0.84);
  }, s).catch(e => { console.log(id, 'failed', e.message.slice(0, 500)); return ''; });
  if (u) { const B = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(new URL(id + '.webp', dir), B); console.log(id, (B.length / 1024).toFixed(0), 'KB'); } await c.close();
}
await b.close();
